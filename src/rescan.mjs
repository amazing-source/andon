import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {api,pages,atomicJSON} from './collect.mjs';
import {stamp,classify,chronological} from './engine.mjs';
import {challengeDefaults,inspectPractice} from './challenge.mjs';

export function checkEvent(check,from,to) {
  const match=/^quality gate (passed|failed)/i.exec(check.output?.title);
  const number=Number(/[?&]pullRequest=(\d+)/.exec(check.details_url)?.[1]);
  const time=stamp(check.completed_at);
  if(!number || !match || check.app?.slug!=='sonarqubecloud' || !(from<=time&&time<=to))return null;
  const coverage=/\[([\d.]+)% Coverage on New Code/i.exec(check.output.summary)?.[1];
  return {number,event:{sha:check.head_sha,id:check.id,at:check.completed_at,
    gate:match[1].toLowerCase()==='passed'?'pass':'fail',...(coverage?{coverage:Number(coverage)}:{})}};
}

export async function collectEditionRepo(request,id,window) {
  const {full_name:repo,id:current}=await request('repositories/'+id);
  if (current!==id || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('Identifiant de dépôt inattendu');
  const root='repos/'+repo+'/';
  const from=stamp(window.from),to=stamp(window.to);
  const during=t=>stamp(t)<=to?t:null;
  const pulls=new Map();
  for(const p of await pages(request,root+'pulls',{state:'all',sort:'created',direction:'desc'})) {
    if(!during(p.created_at)||stamp(p.closed_at)<from)continue;
    const {type,reason}=classify({title:p.title,labels:p.labels.map(l=>l.name)});
    pulls.set(p.number,{number:p.number,type,basis:type==='unknown'?null:reason.startsWith('Étiquette')?'label':'title',
      created:p.created_at,closed:during(p.closed_at),merged:during(p.merged_at),sha:p.head.sha,checks:[]});
  }
  const seen=new Set(),ids=new Set(),inspect=new Set();
  const heads=new Set([...pulls.values()].map(p=>p.sha));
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
      if(!heads.has(sha)&&parsed.event.gate==='fail')inspect.add(p.number);
    }
  }
  if(pulls.size) {
    const utc=t=>new Date(t).toISOString().replace('.000Z','Z');
    const actions=await pages(request,root+'actions/runs',
      {event:'pull_request',created:utc(from)+'..'+utc(to)},'workflow_runs');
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

async function main(){
  const edition=JSON.parse(await readFile('data/edition.json','utf8'));
  const github=JSON.parse(await readFile('data/github.json','utf8'));
  const request=api('https://api.github.com/',process.env.GITHUB_TOKEN);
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
