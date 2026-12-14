import {analyze,defaults,stamp} from './engine.mjs';
import {dayOf,period,shiftDay} from './period.mjs';

export const policyDefaults={target:80,coverage:80,checks:80,qualityDays:30,inventoryDays:2,windowDays:30};
export function validPolicy(policy={}) {
  return policy && Object.entries(policy).every(([k,v])=>Object.hasOwn(policyDefaults,k) && Number.isFinite(v) && v>0 &&
    (k.endsWith('Days')?Number.isInteger(v)&&v<=3650:v<=100));
}
const shortNumber=n=>Math.round(n*10)/10;
const fresh=(at,time,days)=>stamp(at)<=time&&time-stamp(at)<=days*86400000;
export const priorityLabels={urgent:'Alerte',action:'À corriger',verify:'À vérifier',ok:'Suivi normal'};
export const businessLabels={critical:'Système critique',noncritical:'Non critique',unknown:'Criticité inconnue'};
function businessOrder(a,b){
  const levels=Object.keys(businessLabels);
  return levels.indexOf(a.criticality)-levels.indexOf(b.criticality)||a.repo.localeCompare(b.repo);
}
// Une intervention dans le dépôt ne confirme jamais le redéploiement d'une application.
function affectedStacks(items){
  const stacks=new Map();
  for(const item of items){
    if(!stacks.has(item.stack))stacks.set(item.stack,{open:new Map(),first:null});
    const stack=stacks.get(item.stack);
    if(!item.closed)stack.open.set(item.repo,item.criticality);
    else if(item.stack&&item.scope==='production'&&(!stack.first||stamp(item.closed.at)<stamp(stack.first.at))){
      stack.first={repo:item.repo,contact:item.contact,at:item.closed.at,source:item.closed.source};
    }
  }
  return [...stacks].map(([stack,{open,first}])=>({stack,affected:open.size,first,
    critical:[...open.values()].filter(x=>x==='critical').length,
    unknown:[...open.values()].filter(x=>x==='unknown').length}));
}

function qualityStatus(project,end,policy) {
  const cutoff=dayOf(end);
  const window=period(shiftDay(cutoff,1-policy.windowDays),cutoff);
  const goals={...defaults,...project.goals};
  const analysis=analyze([project],{...window,to:end,goals});
  const ordered=list=>list.filter(x=>stamp(x.at)<=end).sort((a,b)=>stamp(a.at)-stamp(b.at));
  const last=ordered([...(project.sonarGate?[project.sonarGate]:[]),...(project.main||[])]).at(-1);
  const gate=last?{at:last.at,result:last.gate||'unknown',unresolved:last.unresolvedPaths||0,
    url:last.url||'https://github.com/'+project.repo+'/actions/runs/'+last.id+(last.job?'/job/'+last.job:'')}:null;
  const measures=ordered([...(project.measures||[])]
    .filter(x=>Number.isFinite(x.coverage)&&x.coverage>=0&&x.coverage<=100));
  const latest=measures.at(-1),start=measures.find(x=>stamp(x.at)>=window.from);
  const delta=start && start!==latest?shortNumber(latest.coverage-start.coverage):null;
  // Seul le dernier verdict du SHA effectivement fusionné est admissible.
  const final=analysis.merged.map(p=>({number:p.number,verdict:p.verdicts.findLast(c=>c.sha===p.sha)}));
  const checked=final.filter(x=>x.verdict);
  const failures=checked.filter(x=>x.verdict.gate==='fail').map(x=>x.number);
  const passed=checked.length-failures.length;
  const checks=final.length?checked.length*100/final.length:null;
  const sla=analysis.recoverySla;
  const current=gate && fresh(gate.at,end,policy.qualityDays) && ['pass','fail'].includes(gate.result);
  const measured=latest && fresh(latest.at,end,policy.qualityDays);
  const parts=[
    {label:'Quality Gate de la branche',weight:40,ratio:current?Number(gate.result==='pass'):null},
    {label:'Couverture globale',weight:30,ratio:measured?Math.min(1,latest.coverage/policy.coverage):null},
    {label:'Dernier SHA au vert',weight:20,ratio:checked.length?passed/checked.length:null},
    {label:'Retour au vert dans le délai',weight:10,ratio:sla.eligible?sla.timely.length/sla.eligible:null}
  ];
  const weight=parts.reduce((s,p)=>s+(p.ratio==null?0:p.weight),0);
  const earned=parts.reduce((s,p)=>s+p.weight*(p.ratio||0),0);
  const score=current&&measured?shortNumber(100*earned/weight):null;
  let interval=null;
  if(score!==null && final.length>checked.length){
    const rest=earned-20*(parts[2].ratio||0);
    const base=weight+(checked.length?0:20);
    interval=[passed,passed+final.length-checked.length].map(n=>shortNumber(100*(rest+20*n/final.length)/base));
  }
  const reasons=[];
  if(gate && latest?.sha && last.sha && latest.sha!==last.sha)reasons.push('Rapprocher le verdict et la couverture du même commit');
  if(!current)reasons.push('Vérifier le dernier verdict Sonar de la branche');
  if(!measured)reasons.push('Actualiser la couverture globale');
  if(gate?.unresolved)reasons.push('Vérifier les '+gate.unresolved+' chemins non résolus du rapport de couverture');
  if(checks!==null&&checks<policy.checks)reasons.push('Retrouver les contrôles de '+(final.length-checked.length)+' fusions sans verdict sur le dernier SHA');
  return {score,interval,weight,parts,gate,coverage:latest||null,start,delta,from:window.from,
    passed,checked:checked.length,merged:final.length,failures,checks,reasons,
    sla:{timely:sla.timely.length,eligible:sla.eligible,pending:sla.pending.length,seconds:goals.recovery},
    byType:Object.fromEntries(analysis.breakdown.map(b=>[b.type,b.items.length]))};
}

export function fleet(data,reference=data.capturedAt) {
  const time=new Date(reference).getTime();
  const alerts=new Map();
  const rows=data.projects.map(p=>{
    if(!validPolicy(p.policy))throw Error('Seuils de pilotage invalides · '+p.repo);
    const policy={...policyDefaults,...p.policy};
    const q=qualityStatus(p,time,policy);
    const inventory=p.inventory||{scans:[],issues:[]};
    const scans=inventory.scans.map(s=>({...s,fresh:fresh(s.at,time,policy.inventoryDays)}));
    const production=scans.find(s=>s.scope==='production');
    const failed=inventory.failed||[];
    const covered=Boolean(production?.fresh && production.complete && !failed.includes('production'));
    const issues=inventory.issues;
    const active=issues.filter(i=>!i.closed);
    const contact=p.contact||p.team;
    const context={stack:p.stack?.trim()||null,criticality:p.criticality||'unknown'};
    for(const i of issues){
      if(!alerts.has(i.id))alerts.set(i.id,{id:i.id,items:[]});
      alerts.get(i.id).items.push({...i,repo:p.repo,team:p.team,contact,...context});
    }
    const actions=[];
    if(q.gate?.result==='fail')actions.push('Corriger le Quality Gate de la branche');
    if(q.failures.length)actions.push('Revoir les fusions avec un dernier verdict rouge ('+q.failures.length+')');
    if(q.score!==null && q.score<policy.target)actions.push('Revoir '+q.parts.filter(x=>x.ratio!==null&&x.ratio<1).sort((a,b)=>
      b.weight*(1-b.ratio)-a.weight*(1-a.ratio))[0].label.toLowerCase());
    const verify=[...q.reasons];
    if(failed.length)verify.unshift('Rétablir la collecte des rapports Trivy');
    if(!covered)verify.push(!production?'Rattacher le scan de production':!production.fresh?'Relancer le scan de production':'Vérifier le scan de production');
    const urgent=active.length>0;
    const priority=urgent?'urgent':actions.length?'action':verify.length?'verify':'ok';
    const tasks=[...(urgent?[active.some(i=>i.scope==='production')?'Traiter les alertes en production':'Examiner les alertes du dépôt']:[]),...actions,...verify];
    return {repo:p.repo,team:p.team,contact,...context,policy,...q,scans,covered,failed,active:[...new Set(active.map(a=>a.id))],priority,tasks};
  });
  const sequence=Object.keys(priorityLabels);
  rows.sort((a,b)=>sequence.indexOf(a.priority)-sequence.indexOf(b.priority)||businessOrder(a,b));
  const groups=[...alerts.values()].map(({id,items})=>{
    items.sort((a,b)=>Number(!!a.closed)-Number(!!b.closed)||businessOrder(a,b));
    const open=items.filter(i=>!i.closed),relevant=open.length?open:items;
    return {id,severity:relevant.some(i=>i.severity==='CRITICAL')?'CRITICAL':'HIGH',
      affected:new Set(open.map(i=>i.repo)).size,production:new Set(open.filter(i=>i.scope==='production').map(i=>i.repo)).size,
      teams:[...new Set(open.map(i=>i.team))],stacks:affectedStacks(items),items};
  }).sort((a,b)=>Number(!a.affected)-Number(!b.affected)||a.severity.localeCompare(b.severity)||b.affected-a.affected||a.id.localeCompare(b.id));
  return {at:new Date(time).toISOString(),rows,groups};
}
