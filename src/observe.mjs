// Relire les fusions publiques d’une édition sans toucher aux contrôles de PR archivés.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {api,pages,atomicJSON} from './collect.mjs';
import {mergeIdentity,branchAnalyses,linkAnalyses} from './branch.mjs';

export const githubReader=()=>process.env.GITHUB_TOKEN?
  api('https://api.github.com/',process.env.GITHUB_TOKEN):
  async (path,params={})=>{
    const route=path+'?'+new URLSearchParams(params);
    const {stdout}=await promisify(execFile)('gh',['api',route],{windowsHide:true,maxBuffer:16000000,timeout:60000});
    return JSON.parse(stdout);
  };

export async function collectBranch(project,source,to,gh,read=branchAnalyses){
  if(!project.pulls.some(p=>p.merged))return;
  const keys=new Set([source.sonarKey||(source.sourceRepo||project.repo).replace('/','_'),project.repo.replace('/','_')]);
  // La clé déclarée au concours peut avoir changé. Relire celle d'un contrôle déjà attribué à cette PR.
  let lookup=true;
  for(const key of keys){
    try{
      const analyses=await read(key);
      project.sonar={key,available:true};
      linkAnalyses(project.pulls,analyses,to);
      return;
    }catch(e){
      project.sonar={key,available:false};
      if(e.status!==404)break;
      if(!lookup)continue;
      lookup=false;
      const check=project.pulls.find(p=>p.checks.length)?.checks[0];
      if(!check)continue;
      try{
        const event=await gh('repos/'+project.repo+'/check-runs/'+check.id);
        const link=new URL(event.details_url);
        const fallback=link.searchParams.get('id');
        if(event.head_sha===check.sha&&event.app?.slug==='sonarqubecloud'&&link.origin==='https://sonarcloud.io'&&fallback)keys.add(fallback);
      }catch{ /* Une source indisponible ne prouve pas l'absence de contrôle. */ }
    }
  }
  console.error(project.repo+' · historique Sonar indisponible');
}

export function enrichMerges(project,items){
  const found=new Map(items.map(item=>[item.number,item]));
  for(const p of project.pulls){
    if(!p.merged)continue;
    const item=found.get(p.number);
    if(!item||item.merged_at!==p.merged||item.head?.sha!==p.sha)continue;
    const identity=mergeIdentity(item,project.id);
    if(p.mergeSha && identity.mergeSha!==p.mergeSha)throw Error('Commit de fusion divergent · '+project.repo+' #'+p.number);
    Object.assign(p,identity);
  }
}

async function archive(){
  const edition=JSON.parse(await readFile('data/edition.json','utf8'));
  const github=JSON.parse(await readFile('data/github.json','utf8'));
  const gh=githubReader();
  const resume=process.argv.includes('--resume');
  const projects=[];
  for(const repo of github.projects){
    const file='data/replay/merges/'+repo.id+'.json';
    if(resume){
      try{
        const cached=JSON.parse(await readFile(file,'utf8'));
        if(cached.observed===github.observed&&cached.project?.id===repo.id&&cached.project.sonar?.available){
          projects.push(cached.project);
          continue;
        }
      }catch(e){if(e.code!=='ENOENT')throw e;}
    }
    const source=edition.projects.find(t=>t.id===repo.id);
    if(repo.pulls.some(p=>p.merged)){
      const items=await pages(gh,'repos/'+repo.repo+'/pulls',{state:'closed'});
      enrichMerges(repo,items);
      await collectBranch(repo,source,Date.parse(edition.to),gh);
      console.log(repo.repo,repo.pulls.filter(p=>p.mergeSha).length,'fusions ·',repo.pulls.filter(p=>p.after).length,'analyses');
      await atomicJSON(file,{observed:github.observed,project:repo});
    }
    projects.push(repo);
  }
  const output={...github,projects,integrationsAt:new Date().toISOString()};
  await atomicJSON('data/replay/observed.json',output);
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  archive().catch(e=>{console.error(e.message.split('\n')[0]);process.exitCode=1;});
}
