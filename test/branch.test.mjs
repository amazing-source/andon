import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {branchAnalyses,linkAnalyses,mergeIdentity} from '../src/branch.mjs';
import {collectBranch,enrichMerges} from '../src/observe.mjs';
import {observeWindow} from '../src/rescan.mjs';
import {ranking} from '../src/challenge.mjs';
import {evaluateProof} from '../src/proof.mjs';
import {buildStandings,standingRows} from '../src/standings.mjs';
import edition from '../data/edition.json' with {type:'json'};
import github from '../data/github.json' with {type:'json'};

const team=github.projects.find(t=>t.repo==='amazing-source/nuit-de-l-info');
const sample=team.pulls.find(p=>p.number===89);
const {mergeSha:sha,merged}=sample;
const end=Date.parse(edition.to);

test('lecture paginée de Sonar · deux analyses à la même seconde exigent leur propre identifiant',async()=>{
  const date=sample.after.at;
  const read=async(path,{p,analysisId})=>{
    if(path==='api/project_analyses/search')return {paging:{pageIndex:p,pageSize:1,total:2},
      analyses:[{revision:p===1?sha:sample.sha,key:String(p),date}]};
    if(path==='api/measures/search_history')return {measures:[{metric:'alert_status',history:[{date,value:'OK'}]}]};
    assert.equal(path,'api/qualitygates/project_status');
    if(analysisId==='2')throw Error('Indisponible');
    return {projectStatus:{status:'ERROR',conditions:[{status:'ERROR',metricKey:'new_coverage'}]}};
  };
  const rows=await branchAnalyses('test',read);
  assert.deepEqual(rows.map(a=>a.gate),['fail','unknown']);
  assert.deepEqual(rows[0].reasons,['new_coverage']);
});

test('la date proche, le SHA de la PR, une analyse tardive ou un autre dépôt ne suffisent pas',()=>{
  const p={merged,mergeSha:sha};
  const analysis={sha,at:sample.after.at,analysis:'1',gate:'fail'};
  linkAnalyses([p],[{...analysis,at:merged},{...analysis,sha:sample.sha},
    {...analysis,at:new Date(end+1).toISOString()}],end);
  assert.equal(p.after,undefined);
  linkAnalyses([p],[{...analysis,at:edition.to,gate:'pass'},analysis],end);
  assert.equal(p.after.gate,'fail');
  const raw={number:89,merged_at:merged,head:{sha:sample.sha},base:{ref:'main',repo:{id:team.id}},merge_commit_sha:sha};
  assert.deepEqual(mergeIdentity(raw,123),{});
  assert.deepEqual(mergeIdentity({...raw,merge_commit_sha:'abc'},team.id),{base:'main'});
  const copy={...sample,mergeSha:undefined};
  enrichMerges({id:team.id,pulls:[copy]},[{...raw,head:{sha}}]);
  assert.equal(copy.mergeSha,undefined);
});

test('un historique indisponible conserve les observations déjà établies',async()=>{
  const data={...team,pulls:[structuredClone(sample)]};
  await collectBranch(data,{},end,null,async()=>{throw Error('Indisponible');});
  assert.equal(data.sonar.available,false);
  assert.deepEqual(data.pulls[0].after,sample.after);
});

test('les preuves après fusion ne changent aucun score des 57 dépôts',()=>{
  const original=structuredClone(github);
  for(const t of original.projects){
    delete t.sonar;delete t.workflowIntro;
    for(const p of t.pulls){delete p.mergeSha;delete p.after;delete p.base;}
  }
  const scores=ranked=>standingRows(buildStandings(ranked,evaluateProof(edition,ranked)));
  const ranked=ranking(edition,github);
  assert.deepEqual(scores(ranked),scores(ranking(edition,original)));
  const rows=ranked.flatMap(t=>t.fusions.rows);
  assert.deepEqual(['both','before','after','neither'].map(g=>rows.filter(p=>p.group===g).length),[921,141,384,240]);
  assert.equal(rows.filter(p=>p.before?.gate==='pass'&&p.after?.gate==='fail').length,54);
  assert.equal(rows.filter(p=>p.after?.gate==='unknown').length,14);
  const own=ranked.find(t=>t.id===team.id).fusions;
  assert.deepEqual(own.counts,{both:26,before:0,after:41,neither:3});
  assert.deepEqual([own.workflow.prior,own.workflow.since,own.workflow.checked],[43,26,26]);
  assert.equal(own.rows.filter(p=>p.group==='after'&&String(p.after.reasons)==='new_coverage').length,38);
});

test('collecte planifiée · révision remplacée entre deux passages, puis fusion et relecture sans doublon',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'andon-pr-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const config={from:sample.created,to:sample.after.at,projects:[{id:team.id}]};
  const [red,green]=sample.checks;
  let closed=false;
  async function request(path){
    if(path==='repositories/'+team.id)return {id:team.id,full_name:team.repo};
    if(path.endsWith('/pulls'))return [{number:89,title:'PR',labels:[],head:{sha:closed?green.sha:red.sha},
      created_at:sample.created,merged_at:closed?merged:null,closed_at:closed?merged:null,
      base:{ref:'main',repo:{id:team.id}},merge_commit_sha:sha}];
    if(path.endsWith('/actions/runs'))return {total_count:0,workflow_runs:[]};
    if(path.endsWith('/commits'))return sample.checks.map(c=>({sha:c.sha,parents:c.parents.map(sha=>({sha})),commit:{committer:{date:c.at}}}));
    const check=closed?green:red;
    if(!path.endsWith('/'+check.sha+'/check-runs'))return {total_count:0,check_runs:[]};
    return {total_count:1,check_runs:[{id:check.id,head_sha:check.sha,app:{slug:'sonarqubecloud'},completed_at:check.at,
      details_url:'https://sonarcloud.io/dashboard?pullRequest=89',output:{title:'Quality Gate '+(closed?'passed':'failed')}}]};
  }
  const read=async()=>[{sha,...sample.after}];
  const run=now=>observeWindow(config,{now:Date.parse(now),dir,request,read});
  assert.equal((await run(red.at)).rows.length,0);
  closed=true;
  const before=await run(merged);
  assert.deepEqual([before.rows[0].avant,before.rows[0].apres],['pass',null]);
  const result=await run(config.to);
  assert.equal(result.rows[0].apres,'pass');
  assert.deepEqual((await run(edition.to)).rows,result.rows);
  const file=join(dir,Date.parse(config.from)+'-'+Date.parse(config.to),team.id+'.json');
  const cache=JSON.parse(await readFile(file,'utf8'));
  assert.deepEqual(cache.pulls[0].checks.map(c=>c.id),[red.id,green.id]);
  assert.equal(cache.to,config.to);
});
