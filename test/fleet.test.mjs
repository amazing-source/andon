import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {trivyReport,reconcile,summary,ingest} from '../src/inventory.mjs';
import {fleet} from '../src/fleet.mjs';
import {collectProject,collectSonar} from '../src/collect.mjs';
import {validData} from '../src/engine.mjs';
import {exposition} from '../src/prometheus.mjs';
import demo from '../data/snapshot.json' with {type:'json'};

// Cas fictifs strictement réservés aux tests. Aucun résultat de test n'alimente la démo.
const repo='test/alpha',source='https://example.invalid/job/1',deployment='https://example.invalid/deploy/1';
const version='registry.invalid/app@sha256:'+'1'.repeat(64);
const at=day=>'2025-01-'+String(day).padStart(2,'0')+'T10:00:00Z';
const id='CVE-2099-0001';
const hit={VulnerabilityID:id,Severity:'HIGH',PkgName:'example',InstalledVersion:'1',FixedVersion:'2',Description:'NE_PAS_COPIER'};
function raw(day=1,items=[hit]){
  return {SchemaVersion:2,CreatedAt:at(day),ArtifactType:'container_image',Metadata:{RepoDigests:[version]},
    Results:[{Packages:[{Identifier:{PURL:'pkg:npm/example@1'}}],Vulnerabilities:items,Secrets:[{Match:'NE_PAS_COPIER'}]}]};
}
function scan(day,items,option={}){
  return trivyReport(raw(day,items),{repo,version,source,deployment,scope:'production',complete:true,...option});
}
const project=(name=repo)=>({repo:name,team:'Tests',pulls:[],main:[],measures:[{coverage:80,at:at(1)}],
  sonarGate:{at:at(1),gate:'pass',url:source},deployments:[]});
const snapshot=(projects,day=2)=>({schema:1,capturedAt:at(day),projects});

test('parc réel, borne de traçabilité, seuils et absence de note sans Sonar',()=>{
  const [a,b]=fleet(demo).rows;
  const source=demo.projects[0];
  assert.equal(source.measures.length,68);
  assert.equal(new Set(source.measures.map(x=>x.sha)).size,68);
  assert.ok(source.measures.every(m=>m.analysis&&m.gateUrl&&source.main.some(x=>x.sha===m.sha&&x.gate===m.gate)));
  assert.deepEqual(['fail','pass','unknown'].map(g=>source.measures.filter(x=>x.gate===g).length),[38,29,1]);
  assert.equal(source.sonarGate.sha,source.measures.at(-1).sha);
  assert.equal(source.sonarGate.gate,a.gate.result);
  assert.equal(a.score,96.7);
  assert.deepEqual(a.interval,[83.9,96.7]);
  assert.deepEqual([a.delta,a.checked,a.merged,a.sla.eligible,a.sla.timely],[72.5,26,72,3,2]);
  assert.deepEqual([a.scans[0].count,a.scans[0].scope,a.covered],[144,'repository',false]);
  assert.equal(a.priority,'verify');
  assert.equal(b.score,null);
  assert.equal(fleet(demo,at(2)).rows[0].score,null);
  const x=project();
  x.policy={target:95,coverage:100};
  assert.equal(fleet(snapshot([x])).rows[0].priority,'action');
  x.policy={qualityDays:1};
  assert.equal(fleet(snapshot([x],3)).rows[0].score,null);
  x.policy={coverage:101};
  assert.throws(()=>fleet(snapshot([x])),/Seuils/);
});

test('70 applications · 10 concernées · 1 bulletin, même avec deux périmètres et plusieurs composants',()=>{
  const projects=Array.from({length:70},(_,n)=>({...project('test/app-'+n),team:'team-'+n%3,contact:'Équipe « '+n+' »'}));
  const scans=projects.flatMap(({repo},i)=>[
    scan(1,i<10?[hit,hit,{...hit,Severity:'CRITICAL',PkgName:'another'}]:[],{repo}),
    scan(1,i<5?[hit]:[],{repo,scope:'repository'})]);
  const state=reconcile(undefined,scans);
  for(const p of projects)p.inventory=summary(state,p.repo);
  const data=snapshot(projects);
  assert.ok(validData(data));
  const {groups,rows}=fleet(data);
  assert.equal(rows.filter(r=>r.score===100&&r.priority==='urgent').length,10);
  assert.equal(rows.filter(r=>r.priority==='ok').length,60);
  assert.deepEqual([groups.length,groups[0].affected,groups[0].production,groups[0].severity],[1,10,10,'CRITICAL']);
  assert.equal(groups[0].items[0].components.length,2);
  assert.equal(groups[0].teams.length,3);
  assert.equal(groups[0].items[0].contact,projects[0].contact);
  assert.doesNotMatch(JSON.stringify(state),/NE_PAS_COPIER|pkg:npm/);
  const metrics=exposition(data,30,new Date(data.capturedAt));
  assert.equal(metrics.match(/^andon_dependency_alert\{/gm).length,15);
  assert.doesNotMatch(metrics,/registry.invalid|NE_PAS_COPIER|Équipe «|pkg:npm/);
});

test('criticité métier et stack explicites, y compris sans accès GitHub',async()=>{
  const p=await collectProject({repo,team:'Tests',github:false,criticality:'critical',stack:'Java / Spring Boot'});
  const data=snapshot([p]);
  assert.ok(validData(data));
  assert.equal(fleet(data).rows[0].criticality,'critical');
  assert.equal(fleet(data).rows[0].stack,'Java / Spring Boot');
  assert.equal(fleet(demo).rows[0].criticality,'unknown');
  assert.equal(fleet(demo).rows[0].stack,null);
  assert.ok(!validData(snapshot([{...p,criticality:'HIGH'}])));
  assert.ok(!validData(snapshot([{...p,stack:'   '}])));
});

test('70 applications dont 30 sur une stack · une clôture en production sert de point de contact',()=>{
  const stack='Java / Spring Boot';
  const projects=Array.from({length:70},(_,n)=>({...project('test/app-'+n),contact:'équipe '+n,
    stack:n<30?stack:'Autre',criticality:n===29?'critical':n===28?undefined:'noncritical'}));
  const scans=projects.map(({repo},i)=>scan(1,i<30?[hit]:[],{repo}));
  const before=reconcile(undefined,[...scans,scan(1,[hit],{repo:projects[29].repo,scope:'repository'}),
    scan(2,[],{repo:projects[29].repo,scope:'repository'})]);
  const read=state=>fleet(snapshot(projects.map(p=>({...p,inventory:summary(state,p.repo)})),4));
  const initial=read(before);
  assert.equal(initial.rows[0].repo,projects[29].repo);
  assert.equal(initial.groups[0].items[0].criticality,'critical');
  assert.deepEqual(initial.groups[0].stacks,[{stack,affected:30,first:null,critical:1,unknown:1}]);
  const first=reconcile(before,[scan(3,[],{repo:projects[29].repo})]);
  const g=read(first).groups[0];
  assert.equal(g.affected,29);
  assert.deepEqual(g.stacks[0].first,{repo:projects[29].repo,contact:'équipe 29',at:new Date(at(3)).toISOString(),source});
  const next=read(reconcile(first,[scan(4,[],{repo:projects[1].repo})])).groups[0];
  assert.equal(next.stacks[0].first.repo,projects[29].repo);
  assert.equal(next.stacks[0].affected,28);
});

test('nouveau constat sans commit, correction du dépôt puis confirmation distincte en production',()=>{
  const base=reconcile(undefined,[scan(1,[])]);
  const report=scan(2,[hit]);
  const both=reconcile(base,[report,scan(2,[hit],{scope:'repository'})]);
  assert.equal(base.scans[0].version,both.scans[0].version);
  assert.deepEqual(reconcile(both,[report]),both);
  assert.throws(()=>reconcile(both,[scan(1,[])]),/antérieur/);
  assert.throws(()=>reconcile(both,[scan(2,[])]),/contradictoire/);
  const updated=reconcile(both,[scan(3,[],{scope:'repository'}),scan(3,[],{complete:false})]);
  assert.ok(updated.issues.find(i=>i.scope==='repository').closed);
  assert.equal(updated.issues.find(i=>i.scope==='production').closed,undefined);
  const row=state=>fleet(snapshot([{...project(),inventory:summary(state,repo)}],5));
  assert.equal(row(updated).groups[0].production,1);
  const fixed=reconcile(updated,[scan(4,[])]);
  assert.equal(row(fixed).groups[0].affected,0);
  assert.equal(row(fixed).rows[0].priority,'ok');
  const again=reconcile(fixed,[scan(5)]);
  assert.equal(again.issues[0].since,again.scans[0].at);
});

test('rapport incomplet, version, dépôt, date et preuve de production contrôlés',()=>{
  const config={repo,version,source,deployment,scope:'production',complete:true};
  const item=raw();
  assert.throws(()=>trivyReport({...item,ArtifactType:'repository'},config),/image/);
  assert.throws(()=>trivyReport(item,{...config,deployment:null}),/source/);
  assert.throws(()=>trivyReport(item,{...config,version:'latest'}),/Digest/);
  assert.throws(()=>trivyReport({...item,Results:[]},config),/vide/);
  assert.throws(()=>trivyReport({...item,CreatedAt:'2099-01-01T00:00:00Z'},config),/futur/);
  assert.throws(()=>trivyReport(item,{...config,source:source+'?token=ABCD'}),/jeton/);
  assert.throws(()=>trivyReport({...item,Metadata:{RepoURL:'https://github.com/test/beta'}},config),/Dépôt/);
  item.Results[0].Packages.push({});
  assert.equal(trivyReport(item,config).complete,false);
  assert.equal(scan(1,[{...hit,Severity:'MEDIUM'}]).findings.length,0);
});

test('la panne d’une source conserve les alertes et laisse avancer le reste du parc',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'andon-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const output=join(dir,'out.json'),file=join(dir,'trivy.json'),config=join(dir,'config.json');
  const a={repo,version,file,source,scope:'production',deployment,complete:true};
  const write=(file,data)=>writeFile(file,JSON.stringify(data));
  await write(config,{output,reports:[a]});await write(file,raw());
  await ingest(config);
  await write(config,{output,reports:[{...a,file:join(dir,'absent.json')},{...a,repo:'test/beta'}]});
  await assert.rejects(ingest(config),/en défaut/);
  const state=JSON.parse(await readFile(output));
  assert.equal(state.scans.length,2);
  const view=fleet(snapshot([{...project(),inventory:summary(state,repo)}]));
  assert.equal(view.groups[0].affected,1);
  assert.equal(view.rows[0].covered,false);
});

test('action CI · codes distincts pour alerte, succès et rapport périmé, sans détails sensibles dans les logs',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'andon-ci-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'trivy.json');
  async function check(items,at=new Date().toISOString()){
    await writeFile(file,JSON.stringify({...raw(1,items),ArtifactType:'repository',CreatedAt:at}));
    const res=spawnSync(process.execPath,['src/signal.mjs'],{encoding:'utf8',windowsHide:true,
      env:{...process.env,GITHUB_REPOSITORY:repo,GITHUB_RUN_ID:'1',GITHUB_SHA:'a'.repeat(40),
        GITHUB_STEP_SUMMARY:join(dir,'summary.md'),ANDON_SCOPE:'repository',ANDON_REPORT:file}});
    assert.doesNotMatch(res.stdout,/NE_PAS_COPIER|CVE-2099/);
    return res.status;
  }
  assert.equal(await check([hit,hit]),1);
  assert.equal(await check([]),0);
  assert.equal(await check([],at(1)),2);
  assert.match(await readFile(join(dir,'summary.md'),'utf8'),/1 alertes HIGH/);
});

test('mode Sonar seul et gate lié à une analyse datée, sans inventer un run GitHub',async()=>{
  const options={host:'https://example.invalid',key:'test',gate:true};
  const r=await collectSonar(options,async (path,params)=>{
    if(path.endsWith('search_history'))return {measures:[{metric:'coverage',history:[{date:at(1),value:'87.2'}]}]};
    if(path.endsWith('search'))return {analyses:[{key:'A1',date:at(1)}]};
    assert.equal(params.analysisId,'A1');
    return {projectStatus:{status:'ERROR'}};
  });
  assert.equal(r.sonarGate.gate,'fail');
  assert.equal(r.measures[0].coverage,87.2);
  const minimal=await collectProject({repo,team:'Equipe',github:false},null,()=>assert.fail());
  const view=fleet(snapshot([{...minimal,...r}]));
  assert.equal(view.rows[0].priority,'action');
  assert.equal(view.rows[0].checked,0);
  assert.equal(view.rows[0].weight,70);
});

test('historique Sonar · réutilisation des analyses connues et relecture de la plus récente',async()=>{
  const queries=[];
  const options={host:'https://example.invalid/',key:'test',gateHistory:true};
  const client=async (path,params)=>{
    if(path.endsWith('search_history'))return {measures:[{metric:'coverage',history:[1,2].map(n=>({date:at(n),value:55}))}]};
    if(path.endsWith('search'))return {paging:{total:2,pageSize:1},analyses:[{date:at(3-params.p),key:'A'+params.p,revision:'a'.repeat(40)}]};
    queries.push(params.analysisId);
    return {projectStatus:{status:params.analysisId==='A1'?'OK':'ERROR'}};
  };
  const first=await collectSonar(options,client);
  assert.deepEqual(first.measures.map(x=>x.gate),['fail','pass']);
  const second=await collectSonar(options,client,first);
  assert.deepEqual(second,first);
  assert.deepEqual(queries,['A1','A2','A1']);
});
