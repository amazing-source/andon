import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {ranking,challengeDefaults,compareHorizons,originalTiming} from './challenge.mjs';
import {scoreRows} from './results.mjs';
import {source} from './edition.mjs';

const read=async n=>JSON.parse(await readFile('data/'+n+'.json','utf8'));
const live=process.argv.includes('--rescan');
const output=live?'data/replay/reports':'reports';
const [edition,github]=await Promise.all([read('edition'),read(live?'replay/github':'github')]);
const ranked=ranking(edition,github);
const rows=scoreRows(ranked);
const horizons=compareHorizons(edition,ranked);
const earlier=new Map(originalTiming(edition).map(t=>[t.id,t]));
const variant={...challengeDefaults,prWeight:20};
const alternative=scoreRows(ranking(edition,github,variant),variant);
const evidence=ranked.flatMap(t=>t.pr.incidents.map(i=>{
  const check=c=>c?'https://github.com/'+t.repo+'/runs/'+c.id:null;
  return {equipe:t.team,repo:t.repo,pr:i.number,resilience_v2:t.published.resilience,
    premier_rouge:i.red.at,nb_rouges:i.failures.length,vert:i.green?.at??null,
    secondes:i.duration,delai_tenu:i.green?i.duration<=challengeDefaults.minutes*60:null,
    parent_direct:i.next,meme_sha:i.same??null,fusion:i.merged,
    couverture_rouge:i.red.coverage??null,couverture_verte:i.green?.coverage??null,
    sha_rouge:i.red.sha,sha_vert:i.green?.sha??null,
    lien_pr:`https://github.com/${t.repo}/pull/${i.number}`,rouge:check(i.red),vert_url:check(i.green)};
}));
const missed=evidence.filter(e=>e.resilience_v2===0&&e.vert&&e.fusion);
const q=s=>String(s??'').replaceAll('|','\\|').replace(/[\r\n]/g,' ');
const fmt=n=>n==null?'—':String(n).replace('.',',');
const duration=n=>Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' s';
const score=t=>fmt(t.score.low)+(t.score.missing.length?' à '+fmt(t.score.high):'');
const audit=[
  '# Sensibilité du classement à la période de suivi',
  '',
  `Le barème compare ${ranked.length} dépôts. ${ranked.filter(t=>t.score.delivery===60).length} atteignent le plafond de la livraison. Pour distinguer ces projets, le barème de base dépend donc du moment où la cible a été atteinte et de son maintien.`,
  '',
  'La simulation change uniquement la période observée pour les 40 points de suivi. Elle garde les 60 points de livraison et applique les mêmes règles à tous. Les fenêtres se terminent à 8 h, heure de Paris. Les rangs utilisent les points documentés. Les parenthèses indiquent le nombre total de dépôts à égalité. Les heures où la couverture manque ne sont pas imputées.',
  '',
  `L’évolution compare la première et la dernière médiane horaire disponibles. Elle est mesurable sur ${[...horizons.values()].filter(x=>x.growth!=null).length} dépôts. Un départ bas peut laisser davantage de marge de progression. Cette évolution descriptive ne rapporte aucun point supplémentaire.`,
  '',
  '## Effet de la durée',
  '',
  '| Équipe | Livraison /60 | Évolution de couverture en points | Défi entier | Dernières 8 h | Dernières 6 h | Dernières 4 h |',
  '|:---|---:|---:|---:|---:|---:|---:|',
  ...ranked.map(t=>{
    const {growth,windows}=horizons.get(t.id);
    const ranks=windows.map(w=>'#'+w.rank+(w.ties>1?' ('+w.ties+')':'')).join(' | ');
    return `| ${q(t.team)} | ${fmt(t.score.delivery)} | ${growth>0?'+':''}${fmt(growth)} | ${ranks} |`;
  }),
  '',
  '## Correction de la chronologie',
  '',
  `La version initiale regroupait les couvertures par heure de commit. La version corrigée utilise les créneaux du rescannage. À paramètres identiques, ce changement déplace ${ranked.filter(t=>earlier.get(t.id).rank!==t.rank).length} dépôts. La [méthode](../METHODE.md) détaille les horodatages et les limites des données.`,
  '',
  '| Équipe | Ancien score | Ancien rang | Score corrigé | Rang corrigé | Heures documentées |',
  '|:---|---:|---:|---:|---:|---:|',
  ...ranked.map(t=>{
    const old=earlier.get(t.id);
    return `| ${q(t.team)} | ${score(old)} | ${old.rank} | ${score(t)} | ${t.rank} | ${old.score.hours.length} → ${t.score.hours.length} |`;
  }),
  ''
].join('\n');
const doc=[
  '# Défi Toyota 2026 · relecture indépendante',
  '',
  `Les ${ranked.reduce((n,t)=>n+t.aliases.length,0)} inscriptions représentent **${ranked.length} dépôts**. Les lignes ci-dessous sont ordonnées par points documentés, ex æquo au centième. Une fourchette signale les composantes dont la valeur reste inconnue. Le rang possible tient compte des fourchettes de tous les dépôts. Les projets non éligibles dans la publication restent visibles.`,
  '',
  '[Lire le barème](../METHODE.md) · [Détail CSV](classement.csv) · [Tous les épisodes](episodes.csv) · [Classement publié](https://github.com/'+source.repository+'/blob/'+source.ref+'/'+source.files.board+')',
  '',
  '[Comparer les rangs selon la période de suivi et vérifier la correction des horodatages](sensibilite.md).',
  '',
  'La [simulation avec 20 points de protection sur PR](variante-pr.csv) garde un intervalle pour les fusions non observées. Les colonnes de livraison et de suivi de ce fichier restent sur leur échelle initiale, avant pondération.',
  '',
  '| Rang | Équipe et dépôt | Andon /100 | Rang possible | Livré /60 | Suivi /40 | Rang v2 | Score v2 | Éligible v2 | PR évaluées / fusions | Reprises / épisodes |',
  '|---:|:---|---:|---:|---:|---:|---:|---:|:---:|---:|---:|',
  ...ranked.map(t=>`| ${t.rank} | [${q(t.team)}](https://github.com/${t.repo}) | ${score(t)} | ${t.best===t.worst?t.best:t.best+'–'+t.worst} | ${fmt(t.score.delivery)} | ${fmt(t.score.history)} | ${t.published.rank} | ${fmt(t.published.score)} | ${t.published.eligible?'Oui':'Non'} | ${t.pr.evaluated} / ${t.pr.merged} | ${t.pr.restored.length} / ${t.pr.incidents.length} |`),
  '',
  'Les colonnes Livré et Suivi indiquent les seuls points documentés. Les reprises sur PR restent un diagnostic indépendant. Une absence de contrôle observable ne prouve rien sur le comportement de l’équipe.',
  '',
  '## Retours au vert avant fusion avec une résilience publiée nulle',
  '',
  `${missed.length} épisodes chez ${new Set(missed.map(e=>e.repo)).size} équipes. Le délai relie les horodatages des contrôles GitHub Sonar. La colonne suivante indique si la révision verte a pour seul parent le premier SHA rouge. Ces événements établissent une réaction sur PR sans trancher la décision du jury.`,
  '',
  '| Équipe | PR | Rouge | Vert | Délai | Parent direct |',
  '|:---|---:|:---|:---|---:|:---:|',
  ...missed.map(e=>`| ${q(e.equipe)} | [#${e.pr}](${e.lien_pr}) | [${e.sha_rouge.slice(0,7)}](${e.rouge}) | [${e.sha_vert.slice(0,7)}](${e.vert_url}) | ${duration(e.secondes)} | ${e.parent_direct==null?'—':e.parent_direct?'Oui':'Non'} |`),
  ''
].join('\n');

function csv(records) {
  const clean=x=>{
    let s=String(x??'');
    if (typeof x==='string' && /^\s*[-+=@]/.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  return '\uFEFF'+[Object.keys(records[0]),...records.map(r=>Object.values(r))]
    .map(values=>values.map(clean).join(';')).join('\r\n')+'\r\n';
}
await mkdir(output,{recursive:true});
await Promise.all([['README.md',doc],['sensibilite.md',audit],['classement.csv',csv(rows)],['episodes.csv',csv(evidence)],['variante-pr.csv',csv(alternative)],
  ['classement.json',JSON.stringify({source,from:edition.from,to:edition.to,goals:challengeDefaults,rows},null,2)+'\n']]
  .map(([file,body])=>writeFile(output+'/'+file,live&&file.endsWith('.md')?body.replace('../METHODE.md','../../../METHODE.md'):body)));
console.log(`${ranked.length} dépôts · ${evidence.length} épisodes · ${missed.length} reprises avant fusion avec résilience nulle`);
