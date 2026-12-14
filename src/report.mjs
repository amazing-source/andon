import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {ranking,challengeDefaults,compareHorizons,originalTiming} from './challenge.mjs';
import {scoreRows,fusionRows} from './results.mjs';
import {source} from './edition.mjs';
import {evaluateProof,proofRows} from './proof.mjs';
import {buildStandings,orderStandings,policies,standingRows,changeRows,challengePortfolioRows} from './standings.mjs';

const read=async n=>JSON.parse(await readFile('data/'+n+'.json','utf8'));
const live=process.argv.includes('--rescan');
const output=live?'data/replay/reports':'reports';
const [edition,github]=await Promise.all([read('edition'),read(live?'replay/github':'github')]);
const ranked=ranking(edition,github);
const rows=scoreRows(ranked);
const horizons=compareHorizons(edition,ranked);
const earlier=new Map(originalTiming(edition).map(t=>[t.id,t]));
const proof=evaluateProof(edition,ranked);
const tests=JSON.parse(await readFile('experiments/resultat.json','utf8'));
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
const standings=buildStandings(ranked,proof);
const eligible=orderStandings(standings,'standard','eligible');
const flagged=eligible.filter(x=>x.red.length);
const example=standings.find(t=>t.repo==='amazing-source/nuit-de-l-info');
const profile=example.scenarios.standard;
const podium=key=>orderStandings(standings,key,'eligible')
  .filter(t=>t.scenarios[key].eligible.rank<=3)
  .map(t=>'#'+t.scenarios[key].eligible.rank+' '+q(t.team)).join(' · ');
const palmares=[
  '# Défi Toyota 2026 · classement Andon',
  '',
  `**Classement indépendant et provisoire.** On compare les ${eligible.length} dépôts distincts signalés éligibles dans le [tableau publié](https://github.com/${source.repository}/blob/${source.ref}/${source.files.board}). Le [CSV complet](palmares.csv) donne aussi les rangs sur les ${standings.length} dépôts. Les doublons sont regroupés par identifiant GitHub. Les décisions du jury restent indépendantes de ce calcul.`,
  '',
  'La livraison vaut 60 points, le maintien de la couverture cible 20 et les fusions validées 20. Le rang dépend des points prouvés, arrondis au centième. Les ex æquo conservent le même rang. La colonne « à vérifier » indique le maximum encore justifiable si toutes les observations absentes sont favorables. Un écart de rang peut donc être dû aux moyens de mesure.',
  '',
  '[Barème et limites](../METHODE.md) · [Changements par type](changements.csv) · [Diagnostic](diagnostic.md) · [Reprises et sources](episodes.csv) · [Simulation v1](README.md)',
  '',
  '## Classement des dépôts éligibles',
  '',
  '| Rang | Équipe | Prouvé /100 | Livraison /60 | Trajectoire /20 | Fusions /20 | À vérifier | PR évaluées / fusionnées | Verdicts rouges | Rang source |',
  '|---:|:---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...eligible.map(t=>{
    const s=t.scenarios.standard;
    return `| ${s.eligible.rank}${s.eligible.tied>1?' =':''} | [${q(t.team)}](https://github.com/${t.repo}) | **${fmt(s.low)}** | ${s.parts.map(x=>fmt(x.low)).join(' | ')} | ${fmt(s.unverified)} | ${t.evaluated} / ${t.merged} | ${t.red.length} | ${t.sourceRank} |`;
  }),
  '',
  '## Avant de décerner un prix',
  '',
  `Sur ${flagged.length} dépôts éligibles, ${flagged.reduce((n,t)=>n+t.red.length,0)} PR ont comme dernier contrôle Sonar observé un rouge sur la révision fusionnée. Vérifier la branche cible, le contrôle requis et les règles applicables. Aucune exclusion n’est automatique. Les liens pointent vers les PR et les contrôles archivés par GitHub.`,
  '',
  ...flagged.map(t=>`- **${q(t.team)}** · ${t.red.map(c=>`[#${c.number}](https://github.com/${t.repo}/pull/${c.number}) ([contrôle](https://github.com/${t.repo}/runs/${c.check}))`).join(' · ')}`),
  '',
  '## Influence des priorités',
  '',
  `À observations inchangées, on modifie les poids de livraison, trajectoire et fusions pour tous les dépôts. Le dernier rang de chaque ligne concerne le cas d’étude **${q(example.team)}**.`,
  '',
  '| Priorité | Poids | Podium | Rang du cas d’étude |',
  '|:---|:---:|:---|---:|',
  ...Object.entries(policies).map(([k,p])=>`| ${p.name} | ${p.weights.join(' / ')} | ${podium(k)} | ${example.scenarios[k].eligible.rank} |`),
  '',
  `**${q(example.team)}** obtient ${fmt(profile.parts[0].low)}/60 à la livraison. Avec ${example.earlyHit}/${example.earlyN} créneaux à la cible puis ${example.closingHit}/${example.closingN} en fin d’épreuve, la trajectoire rapporte ${fmt(profile.parts[1].low)}/20. Les ${example.green} verdicts verts sur ${example.merged} fusions et ${fmt(example.credit)} crédits donnent ${fmt(profile.parts[2].low)}/20.`,
  '',
  `Il manque ${example.earlyUnknown+example.closingUnknown} créneaux de couverture et ${example.merged-example.evaluated} verdicts de fusion. Le score va de ${fmt(profile.low)} points établis à un plafond de ${fmt(profile.high)}. En laissant varier toutes les données manquantes de toutes les équipes, le rang compatible va de ${profile.eligible.best} à ${profile.eligible.worst}. Cette borne extrême ne mesure aucune probabilité.`,
  '',
  '## Que vérifier ensuite ?',
  '',
  '1. Conserver le verdict du dernier SHA avant chaque fusion et le journal des contrôles requis. Les points inconnus les plus élevés indiquent où collecter davantage de preuves.',
  '2. Suivre la cible à intervalles fixes et conserver les échecs. Un créneau déjà observé ne peut rapporter de points supplémentaires par répétition.',
  '3. Comparer les temps d’ouverture à fusion des fonctionnalités et correctifs dans le [détail par type](changements.csv). Examiner les PR non qualifiées avant d’en tirer une conclusion. Le volume et la vitesse ne rapportent aucun point.',
  ''
].join('\n');
const diagnostic=[
  '# Comment interpréter les écarts entre équipes ?',
  '',
  `Le classement de simulation départage les équipes selon des poids choisis. Le diagnostic examine séparément la livraison, le maintien de la couverture, les fusions et les reprises. Les ${proof.profiles.length} dépôts sont présentés par ordre alphabétique.`,
  '',
  '[Classement Andon](palmares.md) · [Méthode](../METHODE.md) · [Données CSV](diagnostic.csv) · [Preuves des reprises](episodes.csv) · [Simulation v1](README.md)',
  '',
  '## Robustesse face à des données incomplètes',
  '',
  'Chaque scénario est simulé indépendamment sur les relevés déjà normalisés. La livraison et le code restent identiques. Les colonnes indiquent combien de dépôts améliorent respectivement le score historique et le nombre de créneaux prouvés à la cible. Ces simulations ne disent rien sur les intentions des équipes.',
  '',
  '| Scénario | Hausse des points historiques | Hausse du minimum de créneaux conformes |',
  '|:---|---:|---:|',
  ...proof.experiments.map(x=>`| ${x.label} | ${x.raised} | ${x.raisedMinimum} |`),
  '',
  '## Peut-on réellement départager les équipes ?',
  '',
  'Une équipe doit faire au moins aussi bien sur chaque critère, même dans le cas le plus défavorable pour elle et le plus favorable pour l’autre. Il faut au moins un avantage strict. Une comparaison indécidable peut venir des données absentes ou de priorités différentes.',
  '',
  '| Critères cumulés | Paires départagées | Paires concernées |',
  '|:---|---:|---:|',
  ...proof.comparisons.map((x,i)=>`| ${['Six exigences de livraison','Avec le maintien de la couverture','Avec la validation de toutes les fusions'][i]} | ${x.ordered} | ${x.comparable} |`),
  '',
  'Le dernier niveau exclut les paires dont un dépôt n’a aucune fusion. Un avantage selon ce test ne suffit pas pour conclure à une meilleure performance globale.',
  '',
  ...proof.relations.map(([a,b])=>`- ${q(proof.profiles.find(t=>t.id===a).team)} a un avantage documenté sur ${q(proof.profiles.find(t=>t.id===b).team)} selon les huit critères.`),
  '',
  '## Les tests détectent-ils un défaut ?',
  '',
  `Sur les [sources de l’intro](https://github.com/${tests.repo}/tree/${tests.revision}/${tests.folder}), les ${tests.control.assertions} tests des deux suites et les ${tests.control.witnesses} contrôles indépendants passent sur le témoin. Les défauts ci-dessous sont injectés un par un dans des copies temporaires. Ils ne décrivent pas des défauts présents dans le projet livré.`,
  '',
  '| Modification volontaire | Tests du dépôt en échec | Contrôle indépendant en échec |',
  '|:---|---:|---:|',
  ...tests.faults.map(f=>`| ${q(f.description)} | ${f.failed} | ${f.witnessFailures.includes(f.id)?'Oui':'Non'} |`),
  '',
  'Les contrôles indépendants sont écrits pour éprouver ces huit comportements. Aucun taux de qualité global ne peut en être déduit. [Résultats de l’expérience](../experiments/resultat.json) · [Contrôles réutilisables](../experiments/intro.contrat.ts)',
  '',
  '## Profils des dépôts',
  '',
  'Livraison et suivi donnent les comptes validés / en écart / inconnus. Le suivi porte sur 80 quarts d’heure. Les fusions donnent les comptes verts / rouges / sans preuve. Les reprises comptent les retours sur une autre révision en 30 minutes ou moins, parmi tous les épisodes. Un tiret signifie que l’événement ne se présente pas.',
  '',
  '| Équipe | Livraison | Suivi | Fusions | Reprises |',
  '|:---|---:|---:|---:|---:|',
  ...proof.profiles.map(p=>{
    const show=x=>x.total?[x.pass,x.fail,x.unknown].join(' / '):'—';
    const r=p.reaction;
    return `| [${q(p.team)}](https://github.com/${p.repo}) | ${show(p.delivery)} | ${show(p.history)} | ${show(p.merges)} | ${r.total?r.fast+' / '+r.total:'—'} |`;
  }),
  ''
].join('\n');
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
  '# Défi Toyota 2026 · simulation v1',
  '',
  '**[Ouvrir le classement Andon actuel](palmares.md)** · Le tableau ci-dessous conserve la simulation historique à 60 points de livraison et 40 de suivi pour reproduire les premiers calculs.',
  '',
  '[Ouvrir le diagnostic sans points, les simulations de données manquantes et l’expérience sur les tests](diagnostic.md).',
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
  ['diagnostic.md',diagnostic],['diagnostic.csv',csv(proofRows(proof.profiles))],['fusions.csv',csv(fusionRows(ranked))],
  ['palmares.md',palmares],['palmares.csv',csv(standingRows(standings))],['changements.csv',csv(changeRows(standings))],
  ['parc-toyota.csv',csv(challengePortfolioRows(standings))],
  ['classement.json',JSON.stringify({source,from:edition.from,to:edition.to,goals:challengeDefaults,rows},null,2)+'\n']]
  .map(([file,body])=>writeFile(output+'/'+file,live&&file.endsWith('.md')?body.replaceAll('](../','](../../../'):body)));
console.log(`${ranked.length} dépôts · ${evidence.length} épisodes · ${missed.length} reprises avant fusion avec résilience nulle`);
