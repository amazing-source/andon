import {kinds,quantile,seconds,stamp} from './engine.mjs';
import {round2,challengeDefaults} from './challenge.mjs';

// Le profil principal et les trois tests de sensibilité sont communs à tous les dépôts.
export const policies={
  standard:{name:'Équilibre',weights:[60,20,20]},
  delivery:{name:'Livraison',weights:[80,10,10]},
  trajectory:{name:'Trajectoire',weights:[40,40,20]},
  flow:{name:'Fusions',weights:[40,20,40]}
};
const bound=(earned,unknown,total)=>total?
  {min:earned/total,max:(earned+unknown)/total}:{min:0,max:1};
const windowShare=ticks=>bound(ticks.filter(x=>x.state===true).length,ticks.filter(x=>x.state==null).length,ticks.length);
const roundedRange=(min,max)=>({low:round2(min),high:round2(max)});

// Un dépôt peut nécessiter plusieurs interventions. La première fixe sa catégorie dans le parc.
export const reviewLabels={
  trivy:'Alertes Trivy',delivery:'Tests ou gate en échec',red:'Fusion au rouge',security:'Sécurité Sonar',
  coverage:'Couverture sous la cible',maintenance:'Maintenabilité',delay:'Reprise hors délai',
  missing:'Livraison incomplètement mesurée',direct:'Aucune PR fusionnée',unchecked:'Fusion sans verdict',
  history:'Suivi incomplet',normal:'Suivi normal'
};
function reviewSignals(t,p,goals) {
  const f=t.final,signals=[];
  const add=(code,priority,reason,action)=>signals.push({code,priority,reason,action});
  if(f.critical>0||f.high>0)add('trivy','urgent',`Trivy · ${f.critical??'—'} CRITICAL · ${f.high??'—'} HIGH`,
    'Examiner les alertes Trivy élevées ou critiques avant la livraison.');
  if(f.tests==='failed'||f.gate==='fail')add('delivery','action',
    [f.tests==='failed'?'Tests en échec':'',f.gate==='fail'?'Quality Gate rouge':''].filter(Boolean).join(' · '),
    'Isoler le défaut qui bloque la livraison puis vérifier sa correction.');
  if(p.merges.fail)add('red','action',`Dernier verdict rouge sur ${p.merges.fail} PR`,
    'Comparer chaque dernier verdict rouge à la révision fusionnée et vérifier les contrôles requis.');
  if(f.security&&f.security!=='A')add('security','action','Sécurité Sonar · '+f.security,
    'Identifier les anomalies de sécurité Sonar encore ouvertes à la livraison.');
  if(Number.isFinite(f.coverage)&&f.coverage<goals.coverage)add('coverage','action','Couverture sous la cible de '+goals.coverage+' %',
    'Repérer les parcours non testés et vérifier les exclusions du rapport de couverture.');
  if(f.maintainability&&f.maintainability!=='A')add('maintenance','action','Maintenabilité · '+f.maintainability,
    'Examiner les sources de dette technique signalées par Sonar.');
  if(t.pr.credited<t.pr.validated)add('delay','action','Reprise au-delà de '+goals.minutes+' min',
    'Identifier les attentes dans les reprises dépassant '+goals.minutes+' min.');
  if(p.delivery.unknown)add('missing','verify',p.delivery.unknown+' / 6 critères inconnus',
    'Retrouver les critères de livraison absents et le SHA associé à chaque analyse.');
  if(!p.merges.total)add('direct','verify','Aucune PR fusionnée',
    'Examiner les intégrations directes et leurs contrôles avant de comparer ce dépôt à un flux de PR.');
  if(p.merges.unknown)add('unchecked','verify',`${p.merges.unknown} / ${p.merges.total} sans verdict avant fusion`,
    (p.merges.unknown===1?'Examiner la fusion':'Examiner les '+p.merges.unknown+' fusions')+' sans verdict avant intégration et vérifier quand le contrôle a été activé.');
  if(p.history.unknown)add('history','verify',`${p.history.unknown} / ${p.history.total} créneaux inconnus`,
    'Vérifier la collecte de couverture sur les '+p.history.unknown+' créneaux sans mesure.');
  if(!signals.length)add('normal','ok','Aucun écart actif observé','Vérifier que les tests détectent une régression sur les parcours critiques.');
  return signals;
}

function changeMix(pulls,to) {
  return Object.entries(kinds).map(([key,label])=>{
    const group=pulls.filter(p=>p.merged&&stamp(p.merged)<=to&&p.type===key);
    const evaluated=group.filter(p=>p.value!=null);
    const green=evaluated.filter(p=>p.value>0).length;
    return {key,label,merged:group.length,evaluated:evaluated.length,green,
      red:evaluated.length-green,unknown:group.length-evaluated.length,
      slow:evaluated.filter(p=>p.value===0.5).length,
      medianSeconds:quantile(group.map(p=>seconds(p.created,p.merged)))};
  });
}
function evaluateAxes(t,p,grid) {
  const criteria=t.score.components.slice(0,6);
  const shipped=bound(criteria.reduce((sum,c)=>sum+(c.value??0),0),
    criteria.filter(c=>c.value==null).reduce((sum,c)=>sum+c.max,0),60);
  const lastFour=4*3600000/grid.step;
  if (!Number.isInteger(lastFour)||lastFour>=grid.n) throw Error('Fenêtre de suivi trop courte pour le barème');
  const before=windowShare(p.history.ticks.slice(0,-lastFour));
  const closing=windowShare(p.history.ticks.slice(-lastFour));
  const progress={min:(before.min+closing.min)/2,max:(before.max+closing.max)/2};
  const flow=bound(t.pr.credited,t.pr.merged-t.pr.evaluated,t.pr.merged);
  return [shipped,progress,flow];
}
function weigh(axes,weights) {
  const parts=axes.map((x,i)=>roundedRange(weights[i]*x.min,weights[i]*x.max));
  const sum=end=>axes.reduce((s,x,i)=>s+x[end]*weights[i],0);
  const {low,high}=roundedRange(sum('min'),sum('max'));
  return {low,high,parts,unverified:round2(high-low),shortfall:round2(100-high)};
}
function position(entry,pool,key){
  const current=entry.scenarios[key];
  const others=pool.filter(x=>x.id!==entry.id).map(x=>x.scenarios[key]);
  return {size:pool.length,rank:1+others.filter(x=>x.low>current.low).length,
    tied:1+others.filter(x=>x.low===current.low).length,
    best:1+others.filter(x=>x.low>current.high).length,worst:1+others.filter(x=>x.high>current.low).length};
}

export function buildStandings(ranked,proof,goals=challengeDefaults){
  const lookup=new Map(proof.profiles.map(p=>[p.id,p]));
  const list=ranked.map(t=>{
    const p=lookup.get(t.id),axes=evaluateAxes(t,p,proof.grid);
    const closing=p.history.blocks.at(-1);
    const red=t.pr.pulls.filter(x=>x.value===0).map(x=>({
      number:x.number,merged:x.merged,check:x.checks.at(-1).id,at:x.checks.at(-1).at
    }));
    const signals=reviewSignals(t,p,goals);
    return {id:t.id,team:t.team,repo:t.repo,eligible:t.published.eligible,sourceRank:t.published.rank,
      sourceScore:t.published.score,coverage:t.final.coverage,action:signals[0].action,
      signals,priority:signals[0].priority,high:t.final.high,critical:t.final.critical,finalAt:t.final.at,
      earlyHit:p.history.pass-closing.pass,earlyN:p.history.total-closing.total,
      earlyUnknown:p.history.unknown-closing.unknown,
      closingHit:closing.pass,closingN:closing.total,closingUnknown:closing.unknown,
      merged:t.pr.merged,evaluated:t.pr.evaluated,green:t.pr.validated,credit:t.pr.credited,red,
      mix:changeMix(t.pr.pulls,proof.grid.to),
      scenarios:Object.fromEntries(Object.entries(policies).map(([key,profile])=>[key,weigh(axes,profile.weights)]))};
  });
  const eligible=list.filter(t=>t.eligible);
  for(const entry of list)for(const key of Object.keys(policies)){
    entry.scenarios[key].all=position(entry,list,key);
    entry.scenarios[key].eligible=entry.eligible?position(entry,eligible,key):null;
  }
  return orderStandings(list);
}

// Un tri alphabétique n'intervient que dans la présentation des ex æquo.
export function orderStandings(list,key='standard',scope='all'){
  if(!Object.hasOwn(policies,key)||!['eligible','all'].includes(scope))throw Error('Profil ou périmètre inconnu');
  return list.filter(x=>scope==='all'||x.eligible).sort((a,b)=>
    b.scenarios[key].low-a.scenarios[key].low||a.team.localeCompare(b.team,'fr')||a.id-b.id);
}

export function orderPortfolio(list){
  const order=['urgent','action','verify','ok'];
  return [...list].sort((a,b)=>order.indexOf(a.priority)-order.indexOf(b.priority)||
    a.team.localeCompare(b.team,'fr')||a.id-b.id);
}

export function challengePortfolioRows(list,key='standard',goals=challengeDefaults){
  return orderPortfolio(list).map(t=>{
    const score=t.scenarios[key];
    return {equipe:t.team,depot:t.repo,priorite:t.priority,motif:t.signals[0].reason,prochaine_action:t.action,
      autres_motifs:t.signals.slice(1).map(s=>s.reason).join(' | '),profil:policies[key].name,
      points_prouves:score.low,plafond:score.high,rang_global:score.all.rank,eligible_source:t.eligible,
      couverture:t.coverage,cible:goals.coverage,delai_min:goals.minutes,dernier_releve:t.finalAt,
      trivy_critical:t.critical,trivy_high:t.high,fusions:t.merged,verdicts_avant:t.evaluated,
      fusions_rouges:t.red.length,creneaux_conformes:t.earlyHit+t.closingHit,
      creneaux_inconnus:t.earlyUnknown+t.closingUnknown,lien:'https://github.com/'+t.repo};
  });
}

export function standingRows(list,key='standard',goals=challengeDefaults){
  return list.map(x=>{
    const s=x.scenarios[key];
    return {rang_eligibles:s.eligible?.rank??null,rang_global:s.all.rank,equipe:x.team,depot:x.repo,
      eligible_source:x.eligible,rang_source:x.sourceRank,score_source:x.sourceScore,
      meilleur_rang_eligibles:s.eligible?.best??null,pire_rang_eligibles:s.eligible?.worst??null,
      meilleur_rang_global:s.all.best,pire_rang_global:s.all.worst,prochaine_action:x.action,
      profil:policies[key].name,poids:policies[key].weights.join('/'),
      couverture_cible:goals.coverage,delai_min:goals.minutes,points_prouves:s.low,
      plafond:s.high,inconnus:s.unverified,ecarts:s.shortfall,
      livraison:s.parts[0].low,trajectoire:s.parts[1].low,fusions:s.parts[2].low,
      debut_conformes:x.earlyHit,debut_creneaux:x.earlyN,debut_inconnus:x.earlyUnknown,
      fin_conformes:x.closingHit,fin_creneaux:x.closingN,fin_inconnus:x.closingUnknown,
      pr_fusionnees:x.merged,sha_evalues:x.evaluated,dernier_sha_vert:x.green,dernier_sha_rouge:x.red.length,
      preuves_a_examiner:x.red.map(p=>'https://github.com/'+x.repo+'/runs/'+p.check).join(' '),
      ...Object.fromEntries(Object.keys(policies).map(k=>['rang_eligibles_'+k,x.scenarios[k].eligible?.rank??null]))};
  });
}
export const changeRows=list=>list.flatMap(t=>t.mix.map(m=>({
  equipe:t.team,depot:t.repo,type:m.label,fusions:m.merged,cycle_median_secondes:m.medianSeconds,
  dernier_sha_vert:m.green,dont_reprise_lente:m.slow,dernier_sha_rouge:m.red,inconnues:m.unknown
})));
