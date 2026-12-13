import {episodes,stamp,chronological,quantile,percentage,seconds,kinds} from './engine.mjs';

export const challengeDefaults={coverage:80,quality:54,minutes:30,prWeight:0};
export const round2=n=>Math.round(n*100)/100;
const average=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:null;
const rating=x=>({A:1,B:0.6,C:0.3,D:0,E:0})[x]??null;
const fraction=(value,goal)=>Number.isFinite(value)?Math.min(1,Math.max(0,value/goal)):null;
export function scoreEvidence(project,goals=challengeDefaults,end=Infinity) {
  const {final:f,series,points}=project;
  const buckets=new Map();
  for (const x of series) {
    if (!Number.isFinite(x.coverage)) continue;
    // Fenêtre fermée à droite. Le dernier relevé à 08:00 appartient à 07:00–08:00.
    const time=stamp(x.at);
    if (!Number.isFinite(time)||time>end) continue;
    const h=Math.floor((time===end?time-1:time)/3600000);
    if (!buckets.has(h)) buckets.set(h,[]);
    buckets.get(h).push(x.coverage);
  }
  const hours=[...buckets].map(([hour,values])=>({hour,median:quantile(values),count:values.length}));
  const achieved=points.filter(p=>p.quality>=goals.quality).length;
  const components=[];
  const add=(key,label,max,ratio)=>{
    components.push({key,label,max,value:Number.isFinite(ratio)?ratio*max:null});
  };
  add('gate','Gate final validé',15,f.gate==='pass'?1:f.gate==='fail'?0:null);
  add('maintainability','Maintenabilité',10,rating(f.maintainability));
  add('security','Sécurité',10,rating(f.security));
  add('coverage','Couverture finale',15,fraction(f.coverage,goals.coverage));
  add('supply','Trivy · critiques et élevées',5,
    f.critical>0||f.high>0?0:f.critical===0&&f.high===0?1:null);
  add('tests','Tests automatisés',5,f.tests==='passed'?1:f.tests==='failed'?0:null);
  add('quality','Objectif de qualité tenu',20,points.length>=2?achieved/points.length:null);
  add('sustained','Couverture dans la durée',20,
    hours.length>=2?average(hours.map(x=>fraction(x.median,goals.coverage))):null);
  const sum=parts=>parts.reduce((s,p)=>s+(p.value??0),0);
  const missing=components.filter(p=>p.value==null);
  const total=sum(components);
  return {components,hours,achieved,missing:missing.map(p=>p.key),
    delivery:round2(sum(components.slice(0,6))),history:round2(sum(components.slice(6))),
    low:round2(total),high:round2(total+missing.reduce((s,p)=>s+p.max,0))};
}

// Les événements d’une autre PR ou postérieurs à la fusion ne réparent jamais un rouge.
export function inspectPractice(activity,to,goals=challengeDefaults) {
  const counts=Object.fromEntries(Object.keys(kinds).map(k=>[k,0]));
  const incidents=[],values=[],cycles=[];
  let merged=0,validated=0,redAtMerge=0,events=0,withChecks=0;
  const pulls=activity.pulls.map(p=>{
    const limit=Math.min(to,stamp(p.merged||p.closed)||Infinity);
    const checks=p.checks.filter(c=>stamp(c.at)>=stamp(p.created)&&stamp(c.at)<=limit)
      .sort(chronological);
    const revisions=checks.map(c=>({sha:c.sha,parents:c.parents}));
    const problems=episodes(checks,{number:p.number,revisions},limit);
    for(const i of problems) incidents.push({...i,number:p.number,merged:p.merged});
    events+=checks.length;
    if(checks.length)withChecks++;
    const last=checks.filter(c=>c.sha===p.sha).at(-1);
    let value=null;
    if (p.merged && stamp(p.merged)<=to) {
      merged++;
      counts[p.type]++;
      cycles.push(seconds(p.created,p.merged));
      if (last && last===checks.at(-1)) {
        if (last.gate==='fail') {redAtMerge++;value=0;}
        else {
          validated++;
          value=problems.some(i=>i.duration>goals.minutes*60)?0.5:1;
        }
        values.push(value);
      }
    }
    return {...p,checks,value};
  });
  const restored=incidents.filter(i=>i.green);
  return {pulls,counts,merged,incidents,restored,events,withChecks,validated,redAtMerge,
    onTime:restored.filter(i=>i.duration<=goals.minutes*60).length,
    next:restored.filter(i=>i.next===true).length,median:quantile(restored.map(i=>i.duration)),
    cycle:quantile(cycles),evaluated:values.length,observed:percentage(values.length,merged),
    credited:values.reduce((a,b)=>a+b,0),protection:values.length?round2(average(values)*100):null};
}

// Les deux verdicts portent sur des révisions et des périmètres différents.
// Ce diagnostic ne modifie ni les épisodes ni les points.
export function fusionEvidence(project,pr,to) {
  const counts={both:0,before:0,after:0,neither:0};
  const rows=pr.pulls.filter(p=>stamp(p.merged)<=to).map(p=>{
    const before=p.value==null?null:p.checks.at(-1);
    const a=p.after;
    const after=p.mergeSha&&a?.analysis&&stamp(a.at)>stamp(p.merged)&&stamp(a.at)<=to?a:null;
    const known=after?.gate==='pass'||after?.gate==='fail';
    const group=before?(known?'both':'before'):(known?'after':'neither');
    counts[group]++;
    return {number:p.number,base:p.base,merged:p.merged,sha:p.sha,mergeSha:p.mergeSha,
      earlierChecks:!before&&p.checks.length>0,before,after,group};
  }).sort((a,b)=>stamp(a.merged)-stamp(b.merged));
  const intro=project.workflowIntro;
  const added=intro?.sha&&rows.find(p=>p.number===intro.number&&p.mergeSha===intro.sha&&p.base==='main');
  let workflow=null;
  if(added){
    const main=rows.filter(p=>p.base==='main');
    const since=main.filter(p=>stamp(p.merged)>=stamp(added.merged));
    workflow={...intro,prior:main.length-since.length,since:since.length,checked:since.filter(p=>p.before).length};
  }
  const changed=rows.filter(p=>p.before?.gate==='pass'&&p.after?.gate==='fail').length;
  return {counts,rows,workflow,changed,sonar:project.sonar};
}

// Une fusion sans contrôle du SHA garde toute son amplitude dans la simulation.
export function includeProtection(base,pr,weight) {
  if (!Number.isInteger(weight)||weight<0||weight>100) throw Error('Poids des PR invalide');
  if (!weight) return base;
  const scale=1-weight/100;
  const low=pr.merged?weight*pr.credited/pr.merged:0;
  const high=pr.merged?weight*(pr.credited+pr.merged-pr.evaluated)/pr.merged:weight;
  const missing=scale?[...base.missing]:[];
  if(pr.merged===0||pr.evaluated<pr.merged) missing.push('protection');
  return {...base,missing,low:round2(scale*base.low+low),high:round2(scale*base.high+high),
    simulation:{weight,baseLow:base.low,baseHigh:base.high,low:round2(low),high:round2(high)}};
}

export function ranking(edition,github,goals=challengeDefaults) {
  for (const [key,max] of [['coverage',100],['quality',60],['minutes',1440]]) {
    if (!Number.isFinite(goals[key])||goals[key]<=0||goals[key]>max) throw Error('Seuil invalide · '+key);
  }
  const byId=new Map(github.projects.map(p=>[p.id,p]));
  const ranked=edition.projects.map(t=>{
    const activity=byId.get(t.id);
    if (!activity) throw Error('Dépôt absent du relevé GitHub · '+t.id);
    const pr=inspectPractice(activity,stamp(edition.to),goals);
    const score=includeProtection(scoreEvidence(t,goals,stamp(edition.to)),pr,goals.prWeight??0);
    return {...t,repo:activity.repo,score,pr,fusions:fusionEvidence(activity,pr,stamp(edition.to))};
  });
  return rankScores(ranked);
}

function rankScores(ranked) {
  ranked.sort((a,b)=>b.score.low-a.score.low||a.id-b.id);
  for (const row of ranked) {
    const rest=ranked.filter(t=>t!==row);
    row.rank=1+rest.filter(t=>t.score.low>row.score.low).length;
    row.best=1+rest.filter(t=>t.score.low>row.score.high).length;
    row.worst=1+rest.filter(t=>t.score.high>row.score.low).length;
  }
  return ranked;
}

// Le périmètre des PR et la photographie de livraison restent fixes.
// Seule la durée d'observation des deux composantes historiques varie.
export function compareHorizons(edition,ranked,goals=challengeDefaults) {
  const end=stamp(edition.to), duration=(end-stamp(edition.from))/3600000;
  const horizons=[duration,...[8,6,4].filter(h=>h<duration)];
  const byId=new Map(ranked.map(t=>{
    const h=t.score.hours;
    const growth=h.length>=2?round2(h.at(-1).median-h[0].median):null;
    return [t.id,{growth,windows:[]}];
  }));
  for (const hours of horizons) {
    const inside=x=>stamp(x.at)>=end-hours*3600000&&stamp(x.at)<=end;
    const results=hours===duration?ranked:rankScores(ranked.map(t=>{
      const points=t.points.filter(inside),series=t.series.filter(inside);
      const base=scoreEvidence({final:t.final,points,series},goals,end);
      return {id:t.id,points,score:includeProtection(base,t.pr,goals.prWeight??0)};
    }));
    for (const t of results) {
      const {low,high}=t.score;
      const ties=results.filter(x=>x.rank===t.rank).length;
      byId.get(t.id).windows.push({hours,low,high,rank:t.rank,best:t.best,worst:t.worst,ties,
        hoursObserved:t.score.hours.length,readings:t.points.length});
    }
  }
  return byId;
}

// Reconstitution de la version initiale pour mesurer l'effet de la correction d'horloge.
export function originalTiming(edition) {
  return rankScores(edition.projects.map(t=>({
    id:t.id,score:scoreEvidence({...t,series:t.series.map(x=>({...x,at:x.commitAt}))})
  })));
}

export function priority(row,goals) {
  const {score,final:f,pr}=row;
  if (f.critical>0 || f.high>0) return 'Examiner les alertes élevées ou critiques de Trivy.';
  if (f.tests==='failed') return 'Rétablir les tests en échec avant livraison.';
  if (pr.redAtMerge) return 'Vérifier le contrôle du dernier SHA sur les fusions au rouge.';
  if (score.missing.includes('gate')) return 'Archiver le verdict final et son SHA pour lever le doute.';
  if (f.security!=='A') return 'Examiner les problèmes de sécurité relevés par Sonar.';
  if (f.coverage!=null&&f.coverage<goals.coverage) return 'Cibler les parcours non testés pour atteindre '+goals.coverage+' % à la livraison.';
  if (score.missing.length) return 'Compléter les preuves du barème avant de comparer ce dépôt.';
  if (pr.onTime<pr.restored.length) return 'Examiner les reprises qui dépassent '+goals.minutes+' min.';
  if (pr.incidents.length>pr.restored.length) return 'Vérifier les épisodes sans retour au vert et les PR abandonnées.';
  if (pr.merged>pr.evaluated) return 'Tracer le verdict Sonar du dernier SHA avant chaque fusion.';
  if (score.history<40) return 'Examiner les premiers écarts à la cible pendant la nuit.';
  return 'Vérifier la pertinence des tests sur les parcours critiques.';
}
