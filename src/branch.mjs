// Une analyse de branche est une preuve distincte du contrôle de la PR.
import {api} from './collect.mjs';

const revisionPattern=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i;
export function mergeIdentity(item,id){
  if(!item.merged_at||!item.base?.ref||item.base.repo?.id!==id)return {};
  const identity={base:item.base.ref};
  if(revisionPattern.test(item.merge_commit_sha))identity.mergeSha=item.merge_commit_sha;
  return identity;
}

async function paged(request,path,params,read){
  const values=[];
  for(let p=1; ;p++){
    const response=await request(path,{...params,p});
    const {paging}=response;
    values.push(...read(response));
    if(!paging||p*paging.pageSize>=paging.total)return values;
    if(!paging.pageSize||paging.pageIndex!==p)throw Error('Pagination Sonar incomplète');
  }
}

// La série Sonar est datée à la seconde. Aucune association par date approximative.
export async function branchAnalyses(key,request=api('https://sonarcloud.io/',process.env.SONARCLOUD_TOKEN)){
  const analyses=await paged(request,'api/project_analyses/search',{project:key,ps:100},r=>r.analyses);
  const history=await paged(request,'api/measures/search_history',
    {component:key,metrics:'alert_status,quality_gate_details',ps:500},r=>
      r.measures.flatMap(m=>m.history.map(h=>({date:h.date,metric:m.metric,value:h.value}))));
  const byTime=new Map(),ambiguous=new Set(),seen=new Set();
  for(const a of analyses){
    const time=Date.parse(a.date);
    if(seen.has(time))ambiguous.add(time);
    seen.add(time);
  }
  for(const point of history){
    const time=Date.parse(point.date);
    if(!byTime.has(time))byTime.set(time,{});
    const item=byTime.get(time);
    if(Object.hasOwn(item,point.metric))ambiguous.add(time);
    item[point.metric]=point.value;
  }
  const results=[];
  for(const a of analyses){
    const time=Date.parse(a.date);
    if(!Number.isFinite(time)||!revisionPattern.test(a.revision)||!a.key)continue;
    const metrics=byTime.get(time);
    const result={sha:a.revision,at:new Date(time).toISOString(),analysis:a.key,gate:'unknown'};
    results.push(result);
    let status=metrics?.alert_status,conditions=[];
    if(ambiguous.has(time)){
      // Deux révisions peuvent avoir la même seconde. Ne jamais leur attribuer un point de série commun.
      try{
        const {projectStatus}=await request('api/qualitygates/project_status',{analysisId:a.key});
        status=projectStatus.status;
        conditions=(projectStatus.conditions||[]).map(c=>({metric:c.metricKey,level:c.status}));
      }catch{continue;}
    }else if(metrics?.quality_gate_details){
      let details;
      try{details=JSON.parse(metrics.quality_gate_details);}catch{continue;}
      if(details?.level&&details.level!==status)continue;
      conditions=details?.conditions||[];
    }
    if(status==='OK')result.gate='pass';
    if(status==='ERROR'){
      result.gate='fail';
      const reasons=conditions.filter(c=>c.level==='ERROR'&&/^[a-z0-9_]+$/.test(c.metric)).map(c=>c.metric);
      if(reasons?.length)result.reasons=[...new Set(reasons)];
    }
  }
  return results;
}

export function linkAnalyses(pulls,analyses,to){
  const bySha=new Map();
  for(const a of analyses){
    if(!revisionPattern.test(a.sha)||!(Date.parse(a.at)<=to))continue;
    if(!bySha.has(a.sha))bySha.set(a.sha,[]);
    bySha.get(a.sha).push(a);
  }
  for(const p of pulls){
    if(!p.merged||!p.mergeSha)continue;
    // Première analyse observée sur la révision exacte, après l'intégration.
    const candidates=(bySha.get(p.mergeSha)||[]).filter(a=>Date.parse(a.at)>Date.parse(p.merged))
      .sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
    if(!candidates.length)continue;
    const {sha,...first}=candidates[0];
    if(!p.after||Date.parse(first.at)<Date.parse(p.after.at)||
      (p.after.analysis===first.analysis&&p.after.gate==='unknown'))p.after=first;
  }
}
