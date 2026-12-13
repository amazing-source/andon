import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {pages,atomicJSON} from './collect.mjs';
import {stamp,classify,chronological} from './engine.mjs';
import {challengeDefaults,inspectPractice,fusionEvidence} from './challenge.mjs';
import {fusionRows} from './results.mjs';
import {mergeIdentity} from './branch.mjs';
import {githubReader,collectBranch} from './observe.mjs';

export function checkEvent(check,from,to) {
  const match=/^quality gate (passed|failed)/i.exec(check.output?.title);
  const number=Number(/[?&]pullRequest=(\d+)/.exec(check.details_url)?.[1]);
  const time=stamp(check.completed_at);
  if(!number || !match || check.app?.slug!=='sonarqubecloud' || !(from<=time&&time<=to))return null;
  const coverage=/\[([\d.]+)% Coverage on New Code/i.exec(check.output.summary)?.[1];
  return {number,event:{sha:check.head_sha,id:check.id,at:check.completed_at,
    gate:match[1].toLowerCase()==='passed'?'pass':'fail',...(coverage?{coverage:Number(coverage)}:{})}};
}

async function* updatedPulls(request,path,since){
  for(let page=1; ;page++){
    const rows=await request(path,{state:'all',sort:'updated',direction:'desc',per_page:100,page});
    for(const p of rows){
      if(stamp(p.updated_at)<since)return;
      yield p;
    }
    if(rows.length<100)return;
  }
}

export async function collectEditionRepo(request,id,window,previous) {
  const {full_name:repo,id:current}=await request('repositories/'+id);
  if (current!==id || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('Identifiant de dépôt inattendu');
  const root='repos/'+repo+'/';
  const from=stamp(window.from),to=stamp(window.to);
  if(previous&&(previous.id!==id||previous.from!==window.from||!(stamp(previous.to)<=to)))throw Error('Période ou dépôt incompatible');
  // Recouvrement à chaque passage pour les contrôles publiés avec retard.
  const since=previous?Math.max(from,stamp(previous.to)-15*60000):from;
  const during=t=>stamp(t)<=to?t:null;
  const pulls=new Map(structuredClone(previous?.pulls??[]).map(p=>[p.number,p]));
  for await(const p of updatedPulls(request,root+'pulls',previous?since:-Infinity)) {
    if(!during(p.created_at)||stamp(p.closed_at)<from)continue;
    const {type,reason}=classify({title:p.title,labels:p.labels.map(l=>l.name)});
    const old=pulls.get(p.number);
    const identity=during(p.merged_at)?mergeIdentity(p,id):{};
    pulls.set(p.number,{number:p.number,type,basis:type==='unknown'?null:reason.startsWith('Étiquette')?'label':'title',
      created:p.created_at,closed:during(p.closed_at),merged:during(p.merged_at),sha:p.head.sha,checks:old?.checks??[],
      ...identity,...(old?.after&&identity.mergeSha===old.mergeSha?{after:old.after}:{})});
  }
  const seen=new Set(),ids=new Set(),inspect=new Set();
  const heads=new Set();
  for(const p of pulls.values()){
    if(!p.closed||stamp(p.closed)>=since)heads.add(p.sha);
    for(const c of p.checks){
      ids.add(c.id);
      if(c.sha!==p.sha&&c.gate==='fail'&&!c.parents)inspect.add(p.number);
    }
  }
  async function collectSha(sha){
    if (!sha||seen.has(sha))return;
    seen.add(sha);
    const runs=await pages(request,root+'commits/'+sha+'/check-runs',{filter:'all'},'check_runs');
    for(const run of runs){
      const parsed=checkEvent(run,from,to);
      if(!parsed || parsed.event.sha!==sha || ids.has(run.id))continue;
      const p=pulls.get(parsed.number);
      if(!p)continue;
      ids.add(run.id);
      p.checks.push(parsed.event);
      if(p.sha!==sha&&parsed.event.gate==='fail')inspect.add(p.number);
    }
  }
  if(heads.size) {
    const utc=t=>new Date(t).toISOString().replace('.000Z','Z');
    const actions=await pages(request,root+'actions/runs',
      {event:'pull_request',created:utc(since)+'..'+utc(to)},'workflow_runs');
    for(const run of actions)await collectSha(run.head_sha);
    for(const sha of heads)await collectSha(sha);
  }
  const parents=new Map();
  for(const n of inspect){
    const commits=await pages(request,root+'pulls/'+n+'/commits');
    for(const commit of commits) {
      parents.set(n+'/'+commit.sha,commit.parents.map(x=>x.sha));
      if(stamp(commit.commit.committer.date)<=to)await collectSha(commit.sha);
    }
  }
  for(const p of pulls.values()) {
    for(const c of p.checks) {
      const key=p.number+'/'+c.sha;
      if (parents.has(key)) c.parents=parents.get(key);
    }
    p.checks.sort((x,y)=>chronological(x,y)||x.id-y.id);
  }
  return {id,repo,pulls:[...pulls.values()].sort((x,y)=>x.number-y.number)};
}

// Un passage compatible avec un planificateur existant. Les preuves restent sur disque.
export async function observeWindow(config,{now=Date.now(),request=githubReader(),read,dir='data/observations'}={}){
  const {projects,from,to}=config;
  const start=stamp(from),end=stamp(to);
  if(!(start<end)||!Array.isArray(projects)||!projects.length||
    projects.some(p=>!Number.isSafeInteger(p.id)||p.id<=0)||new Set(projects.map(p=>p.id)).size!==projects.length)
    throw Error('Vérifier la période et les identifiants de dépôts uniques.');
  if(now<start)throw Error('La période n’a pas encore commencé.');
  const folder=dir+'/'+start+'-'+end;
  const window={from,to:new Date(Math.min(now,end)).toISOString()};
  const result={...window,observed:new Date(now).toISOString(),failed:[],rows:[]};
  for(const source of projects){
    const file=folder+'/'+source.id+'.json';
    try{
      let previous;
      try{previous=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
      const project=await collectEditionRepo(request,source.id,window,previous);
      await collectBranch(project,source,stamp(window.to),request,read);
      await atomicJSON(file,{...project,...window,capturedAt:result.observed});
      const pr=inspectPractice(project,stamp(window.to));
      const fusions=fusionEvidence(project,pr,stamp(window.to));
      result.rows.push(...fusionRows([{...project,team:source.team||project.repo,fusions}]));
      console.log(project.repo,'·',pr.events,'verdicts sur PR ·',pr.evaluated,'/',pr.merged,'fusions contrôlées avant intégration');
      if(project.sonar?.available===false)result.failed.push({id:source.id,source:'Sonar'});
    }catch(e){
      console.error(source.id,'·',e.message.split('\n')[0]);
      result.failed.push({id:source.id,source:'collecte'});
    }
  }
  await atomicJSON(folder+'/fusions.json',result);
  console.log(folder+'/fusions.json');
  return result;
}

async function main(){
  if(process.argv[2]==='--observe'){
    if(!process.argv[3])throw Error('Indiquer un fichier de configuration · npm run observe -- fichier.json');
    const result=await observeWindow(JSON.parse(await readFile(process.argv[3],'utf8')));
    if(result.failed.length)process.exitCode=1;
    return;
  }
  const edition=JSON.parse(await readFile('data/edition.json','utf8'));
  const github=JSON.parse(await readFile('data/github.json','utf8'));
  const request=githubReader();
  const slug=process.argv.find(s=>s.startsWith('--repo='))?.slice(7);
  const resume=process.argv.includes('--resume');
  const selected=github.projects.filter(t=>slug==null||t.repo===slug);
  if (!selected.length) throw Error('Aucun dépôt de l’édition pour ce nom.');
  const projects=[];
  for(const t of selected){
    const file=`data/replay/${t.id}.json`;
    let project;
    if(resume){
      try { project=JSON.parse(await readFile(file,'utf8')); }
      catch(e){if(e.code!=='ENOENT')throw e;}
      if(project && (project.id!==t.id || project.from!==edition.from || project.to!==edition.to))
        throw Error('Le point de reprise ne correspond pas à cette édition.');
    }
    if(!project){
      console.log('Collecte · '+t.repo);
      const data=await collectEditionRepo(request,t.id,edition);
      await collectBranch(data,edition.projects.find(e=>e.id===t.id),stamp(edition.to),request);
      if(t.workflowIntro)data.workflowIntro=t.workflowIntro;
      project={...data,from:edition.from,to:edition.to,capturedAt:new Date().toISOString()};
      await atomicJSON(file,project);
    }
    const p=inspectPractice(project,stamp(edition.to),challengeDefaults);
    console.log(project.repo,'·',p.merged,'fusions ·',p.events,'verdicts ·',p.restored.length,'reprises');
    projects.push(project);
  }
  if(slug==null){
    await atomicJSON('data/replay/github.json',{observed:new Date().toISOString(),projects});
    console.log('Collecte complète. Recalculer avec node src/report.mjs --rescan');
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
}
