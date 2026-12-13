import {stamp} from './engine.mjs';
import {scoreEvidence,challengeDefaults,round2} from './challenge.mjs';

// Le calendrier se déduit de l'édition, jamais du premier envoi de l'équipe.
export function calendar(edition) {
  const from=stamp(edition.from),to=stamp(edition.to);
  const step=(edition.slotMinutes??15)*60000;
  const n=(to-from)/step;
  if(!Number.isSafeInteger(n)||n<1||n>100000||!(step>0))throw Error('Grille de suivi invalide');
  return {from,to,step,n};
}
export function evidenceBounds(states) {
  const total=states.length,pass=states.filter(x=>x===true).length,fail=states.filter(x=>x===false).length;
  return {total,pass,fail,unknown:total-pass-fail,low:total?pass/total:null,high:total?(total-fail)/total:null};
}
export function coverageGrid(series,grid,goal) {
  const ticks=Array.from({length:grid.n},(_,i)=>({at:grid.from+(i+1)*grid.step,state:null,sample:null}));
  for(const sample of series){
    const index=(stamp(sample.at)-grid.from)/grid.step-1;
    if(!Number.isInteger(index)||index<0||index>=grid.n)throw Error('Mesure hors grille');
    if(!Number.isFinite(sample.coverage)||sample.coverage<0||sample.coverage>100)throw Error('Couverture invalide');
    const tick=ticks[index];
    if(tick.sample && tick.sample.coverage!==sample.coverage)throw Error('Mesures contradictoires au même créneau');
    tick.sample=sample;
    tick.state=sample.coverage>=goal;
  }
  const stats=list=>evidenceBounds(list.map(x=>x.state));
  const size=4*3600000/grid.step;
  const blocks=[];
  if(Number.isInteger(size)&&size>0)for(let end=ticks.length;end>=size;end-=size){
    const part=ticks.slice(end-size,end);
    blocks.unshift({from:part[0].at-grid.step,to:part.at(-1).at,...stats(part)});
  }
  const first=blocks.at(-2),last=blocks.at(-1);
  const delta=first?{
    min:round2(100*(last.low-first.high)),max:round2(100*(last.high-first.low))
  }:null;
  return {...stats(ticks),ticks,blocks,delta};
}

const criterion=(state)=>state===true?[1,1]:state===false?[0,0]:[0,1];
const allValid=summary=>summary.fail?false:summary.total&&summary.pass===summary.total?true:null;
export function proofProfile(t,grid,goals=challengeDefaults) {
  // Les six conditions de livraison restent séparées, sans points compensatoires.
  const criteria=t.score.components.slice(0,6).map(c=>({
    key:c.key,label:c.label,state:c.value==null?null:c.value===c.max
  }));
  const delivery=evidenceBounds(criteria.map(x=>x.state));
  const history=coverageGrid(t.series,grid,goals.coverage);
  // Un verdict final rouge documenté ne peut être dilué par des PR faciles.
  const merges=evidenceBounds(t.pr.pulls.filter(p=>p.merged&&stamp(p.merged)<=grid.to)
    .map(p=>p.value==null?null:p.value>0));
  const mergeState=allValid(merges);
  const reaction={
    fast:t.pr.incidents.filter(x=>x.green&&!x.same&&x.duration<=goals.minutes*60).length,
    slow:t.pr.incidents.filter(x=>x.green&&!x.same&&x.duration>goals.minutes*60).length,
    rerun:t.pr.incidents.filter(x=>x.same).length,open:t.pr.incidents.filter(x=>!x.green).length,
    total:t.pr.incidents.length
  };
  return {id:t.id,team:t.team,repo:t.repo,criteria,delivery,history,merges,mergeState,reaction,
    ranges:[...criteria.map(c=>criterion(c.state)),[history.low,history.high],criterion(mergeState)]};
}

// Test de dominance de Pareto pour toutes les réalisations des intervalles.
// Un conflit de priorités ou une lacune de mesure peut empêcher la comparaison.
export function compareProof(a,b,n=8){
  if(n===8&&(!a.merges.total||!b.merges.total))return 'not-applicable';
  const dominates=(x,y)=>x.ranges.slice(0,n).every(([lo],i)=>lo>=y.ranges[i][1]) &&
    x.ranges.slice(0,n).some(([lo],i)=>lo>y.ranges[i][1]);
  if(dominates(a,b))return 'ahead';
  if(dominates(b,a))return 'behind';
  return 'undecided';
}

export const trials=[
  {id:'late',label:'Conserver uniquement les quatre dernières heures'},
  {id:'favorable',label:'Masquer les relevés sous les cibles'},
  {id:'duplicate',label:'Répéter les relevés favorables'}
];
export function stressTest(t,grid,goals,original){
  const keepCoverage=x=>x.coverage>=goals.coverage,keepQuality=x=>x.quality>=goals.quality;
  const recent=x=>stamp(x.at)>grid.to-4*3600000;
  const before=scoreEvidence(t,goals,grid.to).low;
  const transform=(items,pass,id)=>id==='late'?items.filter(recent):
    id==='favorable'?items.filter(pass):[...items,...items.filter(pass)];
  return trials.map(({id})=>{
    const series=transform(t.series,keepCoverage,id),points=transform(t.points,keepQuality,id);
    const after=scoreEvidence({final:t.final,series,points},goals,grid.to).low;
    const history=coverageGrid(series,grid,goals.coverage);
    return {id,before,after,oldGain:round2(after-before),newGain:history.pass-original.pass,
      low:history.low,high:history.high,unknown:history.unknown};
  });
}
export function evaluateProof(edition,ranked,goals=challengeDefaults){
  const grid=calendar(edition);
  const profiles=ranked.map(t=>{
    const p=proofProfile(t,grid,goals);
    return {...p,trials:stressTest(t,grid,goals,p.history)};
  }).sort((a,b)=>a.team.localeCompare(b.team,'fr')||a.id-b.id);
  const relations=[];
  const comparisons=[6,7,8].map(n=>{
    let comparable=0,ordered=0;
    for(let i=0;i<profiles.length;i++)for(let j=i+1;j<profiles.length;j++){
      const a=profiles[i],b=profiles[j],result=compareProof(a,b,n);
      if(result==='not-applicable')continue;
      comparable++;
      if(result==='undecided')continue;
      ordered++;
      if(n===8)relations.push(result==='ahead'?[a.id,b.id]:[b.id,a.id]);
    }
    return {n,comparable,ordered};
  });
  const experiments=trials.map(({id,label},i)=>({id,label,
    raised:profiles.filter(p=>p.trials[i].oldGain>0).length,
    raisedMinimum:profiles.filter(p=>p.trials[i].newGain>0).length}));
  return {profiles,grid,comparisons,relations,experiments};
}

export const proofRows=(profiles,goals=challengeDefaults)=>profiles.map(p=>({
  equipe:p.team,depot:p.repo,cible_couverture:goals.coverage,cible_v2:goals.quality,delai_min:goals.minutes,
  livraison_valides:p.delivery.pass,livraison_ecarts:p.delivery.fail,
  livraison_inconnus:p.delivery.unknown,creneaux:p.history.total,cible_atteinte:p.history.pass,
  sous_cible:p.history.fail,indetermines:p.history.unknown,
  maintien_min_pct:round2(100*p.history.low),maintien_max_pct:round2(100*p.history.high),
  evolution_min_points:p.history.delta?.min??null,evolution_max_points:p.history.delta?.max??null,
  fusions:p.merges.total,vert:p.merges.pass,rouge:p.merges.fail,verdict_inconnu:p.merges.unknown,
  reprises_dans_le_delai:p.reaction.fast,reprises_tardives:p.reaction.slow,
  relances_meme_sha:p.reaction.rerun,sans_retour_observe:p.reaction.open,
  gain_v1_masquage:p.trials[1].oldGain,gain_creneaux_prouves_masquage:p.trials[1].newGain
}));
