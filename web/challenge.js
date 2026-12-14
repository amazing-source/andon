const archive=JSON.parse(document.getElementById('contest').textContent);
const baseline=ranking(archive.edition,archive.github);
let horizons=compareHorizons(archive.edition,baseline);
let proofStudy=evaluateProof(archive.edition,baseline);
let decisionList=buildStandings(baseline,proofStudy);
const competitionView={rows:baseline,goals:{...challengeDefaults},query:'',scope:'all',tab:'standings',
  policy:'standard',rankScope:'eligible',rankSearch:''};
const fileProof=key=>'https://github.com/'+archive.source.repository+'/blob/'+archive.source.ref+'/'+(archive.source.files[key]||key);
const checkProof=(t,c)=>'https://github.com/'+t.repo+'/runs/'+c.id;
const sourcePull=(t,p)=>'https://github.com/'+t.repo+'/pull/'+p.number;
const scoreText=t=>number(t.score.low,2)+(t.score.missing.length?' – '+number(t.score.high,2):'');
const scopeNames={all:'Tous les dépôts',eligible:'Éligibles à la source',complete:'Résultats complets',partial:'Preuves manquantes',recovered:'Avec reprise sur PR',blind:'Reprises et résilience nulle',red:'Dernier SHA rouge',changed:'PR verte puis branche rouge'};
const uncounted=t=>t.published.resilience===0?t.pr.restored.filter(x=>x.merged).length:0;
const boardTabs={standings:'Classement',merges:'Avant / après fusion',proof:'Diagnostic',recovery:'Reprises sur PR',work:'Changements',ranking:'Simulation v1',compare:'Sources et v1'};
const renderTabs=()=>`<div class="board-tabs">${Object.entries(boardTabs).map(([k,label])=>`<button data-action="ctab:${k}" aria-pressed="${competitionView.tab===k}">${label}</button>`).join('')}</div>`;
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’']/g,'').toLowerCase();
function challenge() {
  const {rows,goals,tab,query,scope}=competitionView;
  if(tab==='standings')return standingsPage();
  const sum=f=>rows.reduce((n,t)=>n+f(t),0);
  const completed=rows.filter(t=>!t.score.missing.length).length;
  const hero=rows.find(t=>t.repo==='amazing-source/nuit-de-l-info');
  const top=`<div class="kpis">
    ${card('Dépôts étudiés',rows.length,`${sum(t=>t.aliases.length)} inscriptions · ${sum(t=>t.aliases.filter(x=>x.rank).length)} lignes publiées`,'users','rules','blue')}
    ${card('Barèmes complets',completed+' / '+rows.length,`${rows.length-completed} fourchettes à vérifier`,'quality','scope:partial')}
    ${card('Fusions observées',number(sum(t=>t.pr.evaluated),0),`sur ${number(sum(t=>t.pr.merged),0)} PR fusionnées · SHA vérifié`,'changes','ctab:recovery','purple')}
    ${card('Retours au vert',sum(t=>t.pr.restored.length),`${sum(t=>t.pr.onTime)} en ${goals.minutes} min ou moins sur PR`,'incidents','scope:recovered','amber')}
  </div>
  <div class="case-note">${icon('incidents',22)}<div><strong>${sum(uncounted)} retours au vert avant fusion chez ${rows.filter(uncounted).length} équipes à zéro en résilience</strong>
    <p>La ${tiny('PR #89','detail:'+hero.id+':recovery')} en est un exemple. Sa couverture du nouveau code passe de 63,5 % à 81,2 % au commit suivant.</p></div>
    ${action('Examiner ces équipes','scope:blind','right')}</div>`;
  return `${tab==='proof'?proofHeader():tab==='merges'?mergeHeader(rows):top}
  <section class="panel board">
    ${renderTabs()}
    <div class="filters"><label class="search">${icon('search',16)}<input type="search" id="teamSearch" placeholder="Rechercher une équipe ou un dépôt" aria-label="Équipe ou dépôt" value="${esc(query)}"></label>
      <label class="select"><select id="scope" aria-label="Filtrer les résultats">${Object.entries(scopeNames).map(([v,label])=>`<option value="${v}" ${scope===v?'selected':''}>${label}</option>`).join('')}</select>${icon('down',14)}</label>
      ${tiny(`Cibles · ${goals.coverage} % · ${goals.quality}/60 · ${goals.minutes} min · PR ${goals.prWeight} pts`,'rules')}
      ${tiny('Effacer les filtres','clearBoard')}</div>
    ${goals.prWeight&&!['proof','merges'].includes(tab)?`<div class="table-hint">Simulation en cours · ${100-goals.prWeight} % du barème de base + ${goals.prWeight} points de protection sur PR. Les colonnes Livré et Suivi sont affichées avant pondération. ${tiny('Réinitialiser','resetRules')}</div>`:''}
    <div id="boardResults">${competitionTable()}</div>
  </section>
  <p class="contest-foot">Fenêtre du 3 décembre à 12 h au 4 décembre à 8 h, heure de Paris. Les résultats techniques sont indépendants du jury.
    ${link(fileProof('board'),'Classement source')} · ${link(fileProof('scan'),'Relevés du 11 décembre')} · ${tiny('Comprendre les calculs','rules')}</p>`;
}
function filteredTeams() {
  const {rows,scope,query}=competitionView;
  return rows.filter(t=>({all:true,complete:!t.score.missing.length,eligible:t.published.eligible,partial:!!t.score.missing.length,
    recovered:t.pr.restored.length>0,blind:uncounted(t)>0,red:t.pr.redAtMerge>0,changed:t.fusions.changed>0})[scope] &&
    fold([t.repo,...t.aliases.flatMap(a=>[a.team,a.repo])].join(' ')).includes(fold(query.trim())));
}
function spark(t) {
  const {quality}=competitionView.goals;
  const width=Math.max(1,t.points.length)*5;
  return `<svg class="quality-trace" viewBox="0 0 ${width} 32" preserveAspectRatio="none" role="img" aria-label="${t.score.achieved} sur ${t.points.length} relevés à la cible">${t.points.map((x,i)=>{
    const height=Math.max(1,x.quality/2);
    return `<rect x="${i*5}" y="${31-height}" width="4" height="${height}" rx="0.8" fill="${x.quality>=quality?'#11967d':'#d99a37'}"><title>${when(x.at)} · ${number(x.quality,2)}/60</title></rect>`;
  }).join('')}</svg>`;
}
function competitionTable(){
  const {tab}=competitionView, list=filteredTeams();
  if(tab==='merges')return mergeTable(list);
  if(tab==='proof')return proofTable(list);
  const defs={
    ranking:['Points / 100','Livré / 60','Suivi / 40','Qualité dans la nuit','Rang source'],
    recovery:['SHA évalués','Protection','Rouges finaux','Reprises','Avant fusion','Dans le délai','Médiane'],
    work:['Fusions','Fonctions','Correctifs','Entretien','Docs','À qualifier','Cycle médian'],
    compare:['Simulation v1','Rang v1 par défaut','Source v2','Score v2','Rescan','Score rescan','Éligible v2']
  };
  const hints={
    ranking:'Rang par points documentés. Un intervalle indique des données manquantes. Les barres vertes indiquent les relevés à la cible. Ouvrir une équipe pour comparer son rang sur plusieurs durées.',
    work:'Types suggérés à partir des titres et étiquettes des PR fusionnées. Le cycle va de l’ouverture à la fusion. Aucun point de volume.',
    recovery:'La protection porte sur le dernier SHA des PR fusionnées et évaluables. Les reprises incluent aussi les PR non fusionnées. Pas de bonus au nombre de rouges.',
    compare:'Les rangs v2 et du rescannage reprennent chaque liste publiée, doublons compris. Le rang v1 par défaut utilise les seuils initiaux de la simulation historique.'
  };
  const body=list.map(t=>{
    const {pr,published:v,score:s}=t, c=pr.counts;
    const cols={
      ranking:[`<strong>${scoreText(t)}</strong><div class="score-meter"><i style="width:${s.low}%"></i><b style="width:${round2(s.high-s.low)}%"></b></div>`,number(s.delivery,2),number(s.history,2),spark(t),'#'+v.rank],
      recovery:[pr.evaluated+' / '+pr.merged,pct(pr.protection),pr.evaluated?pr.redAtMerge:'—',pr.restored.length+' / '+pr.incidents.length,pr.restored.filter(x=>x.merged).length,pr.restored.length?pr.onTime:'—',duration(pr.median)],
      work:[pr.merged,c.feature,c.fix,c.maintenance,c.docs,c.unknown,duration(pr.cycle)],
      compare:[scoreText(t),'#'+baseline.find(x=>x.id===t.id).rank,'#'+v.rank,number(v.score,2),v.replayRank?'#'+v.replayRank:'—',number(v.replayScore,2),yesNo(v.eligible)]
    }[tab];
    return `<tr><td class="position">${t.rank}</td><td class="team-name">${tiny(esc(t.team),'detail:'+t.id+':'+tab)}<small>${esc(t.repo)}</small></td>${cols.map(c=>`<td>${c}</td>`).join('')}</tr>`;
  });
  return `<div class="table-hint"><b aria-live="polite">${list.length} / ${competitionView.rows.length}</b> ${hints[tab]}</div>${list.length?table(['Rang v1','Équipe',...defs[tab]],body):empty('Aucun dépôt ne correspond aux filtres.')}`;
}
function mergeHeader(rows){
  const total=key=>rows.reduce((n,t)=>n+t.fusions.counts[key],0);
  const after=total('after'),unknown=total('neither');
  return `<div class="case-note">${icon('merge',22)}<div>
    <strong>Sur ${after+unknown} fusions sans verdict exploitable avant intégration, ${after} en ont un après</strong>
    <p>Sur les ${total('both')} fusions observées aux deux étapes, ${rows.reduce((n,t)=>n+t.fusions.changed,0)} ont une PR verte puis une branche rouge.
    ${tiny('Voir les '+rows.filter(t=>t.fusions.changed).length+' dépôts concernés','scope:changed')} · Les analyses après fusion ne changent aucun point.</p>
    </div></div>`;
}
function mergeTable(list){
  const totals=list.map(t=>{
    const {counts:c,sonar}=t.fusions;
    return `<tr><td class="team-name">${tiny(esc(t.team),'detail:'+t.id+':merges')}<small>${esc(t.repo)}</small>
      ${sonar?.available===false?'<small class="red-flag">Historique Sonar indisponible</small>':''}</td>
      <td>${t.pr.merged}</td>${[c.both,c.before,c.after,c.neither].map(n=>`<td>${t.pr.merged?n:'—'}</td>`).join('')}
      <td>${t.fusions.changed?tag(t.fusions.changed,'amber'):c.both?'0':'—'}</td></tr>`;
  });
  return `<div class="table-hint"><b aria-live="polite">${list.length} / ${competitionView.rows.length}</b> Sélectionnez une équipe pour examiner ses contrôles. Chaque PR fusionnée compte une fois, même si plusieurs PR partagent le même commit d’intégration.</div>
    ${totals.length?table(['Équipe','Fusions','Avant et après','Avant seul','Après seul','Sans verdict connu','Dont vert → rouge'],totals):empty('Aucun dépôt ne correspond aux filtres.')}`;
}
function showMergeEvidence(t){
  const {rows,workflow:w,sonar,counts:c}=t.fusions;
  const labels={new_coverage:'Couverture du nouveau code',new_duplicated_lines_density:'Duplication du nouveau code',
    new_security_rating:'Sécurité du nouveau code',new_reliability_rating:'Fiabilité du nouveau code'};
  const root='https://github.com/'+t.repo;
  const items=rows.map(p=>{
    const pre=p.before,post=p.after;
    const missing=sonar?.available===false?'Historique indisponible':!p.mergeSha?'SHA inconnu':'Aucune analyse retrouvée';
    const criteria=post?.reasons?.map(k=>labels[k]||k).join(' · ');
    return `<tr><td>${link(sourcePull(t,p),'#'+p.number)}<br>${esc(p.base||'Branche inconnue')}
      ${pre?.gate==='pass'&&post?.gate==='fail'?'<br>'+tag('Vert → rouge','amber'):''}</td>
      <td>${pre?gateTag(pre.gate)+'<br>'+link(checkProof(t,pre),when(pre.at)):p.earlierChecks?'Dernier SHA non confirmé':'Sans verdict connu'}</td>
      <td>${when(p.merged)}<br>${p.mergeSha?link(root+'/commit/'+p.mergeSha,p.mergeSha.slice(0,8)):'—'}</td>
      <td>${post?gateTag(post.gate)+'<br>'+link(analysisUrl(post),when(post.at)):missing}</td>
      <td>${criteria?esc(criteria):post?.gate==='fail'?'Détail indisponible':'—'}</td></tr>`;
  });
  dialog(t.team,`<div class="actions">${action('Classement de l’équipe','detail:'+t.id+':standings')}${action('Historique des contrôles','detail:'+t.id+':checks')}</div>
    <h3>${rows.length} fusions · ${c.both+c.before} avec verdict avant fusion · ${c.after} après seulement</h3>
    ${w?`<p>${link(sourcePull(t,w)+'/files','La PR #'+w.number)} ajoute ${esc(w.path)}. Sur main, ${w.prior} fusions précèdent cet ajout. À partir de cette PR incluse, ${w.checked} sur ${w.since} ont un verdict avant fusion.</p>`:''}
    <p>Le contrôle avant fusion porte sur le dernier SHA de la PR. Après fusion, on montre la première analyse retrouvée sur le commit intégré. Un échec peut aussi venir du contexte de la branche. Une absence de preuve reste inconnue.</p>
    ${items.length?table(['PR et cible','Avant fusion','Fusion','Après fusion','Critère en échec après fusion'],items):empty('Aucune PR fusionnée pendant la période.')}`,true);
}
function showRules(){
  const {goals}=competitionView;
  dialog('Barème de la simulation v1',`<p>Chaque dépôt compte une fois, par identifiant GitHub. Les alias et les rangs publiés restent consultables. La simulation s’applique aux 57 dépôts, sans modifier les sources.</p>
    <form id="challengeForm">${[['coverage','Couverture visée (%)',100],['quality','Qualité v2 visée (sur 60)',60],['minutes','Délai de reprise sur PR (min)',1440]].map(([k,label,max])=>
      `<label class="goal-field">${label}<input type="number" name="${k}" required min="1" max="${max}" step="1" value="${goals[k]}"></label>`).join('')}
    <label class="goal-field">Poids de la protection sur PR (points)<input type="number" name="prWeight" min="0" max="100" step="1" value="${goals.prWeight}" required></label>
    <div class="actions">${action('Réinitialiser','resetRules')}${action('Essayer 20 pts sur PR','tryPR')}<button class="button primary">Recalculer</button></div></form>
    <h3>Diagnostic et simulation</h3>
    <p>Le diagnostic applique la cible de couverture et le délai des reprises. Le sous-total v2 et le poids des PR servent uniquement à la simulation v1. Le diagnostic examine séparément les six exigences de livraison.</p>
    <h3>60 points à la livraison</h3>
    <p>Gate final validé et couverture valent chacun 15 points. Maintenabilité et sécurité valent chacune 10 points (A, B, C, D ou E donnent 10, 6, 3, 0 ou 0). Trivy sans alerte haute ou critique et tests réussis valent chacun 5 points. La couverture progresse linéairement jusqu’à la cible.</p>
    <h3>40 points dans le temps</h3>
    <p>20 points multiplient la part des relevés v2 à la cible de qualité. Les 20 autres multiplient la moyenne des taux d’atteinte de la couverture, plafonnés à 100 % et calculés sur la médiane de chaque heure documentée. Il faut deux relevés ou deux heures pour chaque série respective.</p>
    <h3>Lire un intervalle</h3><p>La borne basse additionne les points documentés. La borne haute inclut le maximum des composantes indisponibles. Un zéro du gate publié peut aussi provenir d’un appel Sonar indisponible. Le rang se fonde sur la borne basse, ex æquo au centième. Les rangs possibles reflètent uniquement les composantes manquantes.</p>
    <h3>Protection avant fusion · indicateur distinct</h3>
    <p>Un dernier SHA vert vaut 100 %, ou 50 % si une reprise observée dépasse le délai. Un dernier SHA rouge vaut 0 %. Seuls les contrôles du dernier SHA observés avant fusion et sans contrôle contradictoire plus récent entrent dans la moyenne. Les PR sans preuve restent dans le dénominateur de couverture des observations.</p>
    <p>Par défaut, le poids des PR vaut zéro pour comparer aussi les projets sans PR. Avec un poids de 20 points, Andon retient 80 % du score de base et attribue 20 points proportionnellement à la protection sur toutes les fusions. Chaque fusion sans preuve élargit la fourchette. En l’absence de fusion, les 20 points restent indéterminés.</p>
    <h3>Sources figées</h3><p>${['board','history','scan','replay'].map((key,i)=>link(fileProof(key),['Classement v2','Historique','Mesures par commit','Rescannage'][i])).join(' · ')}</p>`);
}
function applyThresholds(values) {
  const view=competitionView;
  view.goals=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)]));
  view.rows=ranking(archive.edition,archive.github,view.goals);
  horizons=compareHorizons(archive.edition,view.rows,view.goals);
  proofStudy=evaluateProof(archive.edition,view.rows,view.goals);
  decisionList=buildStandings(view.rows,proofStudy,view.goals);
  modal.close();render();notify('Résultats recalculés pour tous les dépôts.');
}
function checkLabel(t,c) {
  return link(checkProof(t,c),clock(c.at)+(Number.isFinite(c.coverage)?' · '+pct(c.coverage):''));
}
function recoveryDetails(t) {
  const {pr}=t;
  const rows=pr.incidents.map(i=>`<tr><td>${link(sourcePull(t,i),'#'+i.number)}</td><td>${checkLabel(t,i.red)}</td><td>${i.green?checkLabel(t,i.green):'Non observé'}</td>
    <td>${duration(i.duration)}</td><td>${i.same?'Même SHA':yesNo(i.next)}</td><td>${i.merged?clock(i.merged):'—'}</td></tr>`);
  return `<h3>Réaction avant fusion ou clôture</h3>
    <p>${pr.restored.length} retour(s) au vert sur ${pr.incidents.length} épisode(s) observé(s), dont ${pr.onTime} dans le délai de ${competitionView.goals.minutes} min et ${pr.next} au commit suivant. Médiane des reprises · ${duration(pr.median)}.</p>
    ${rows.length?table(['PR','Premier rouge','Vert','Délai','Parent direct','Fusion'],rows):empty('Aucun épisode rouge observé dans les contrôles collectés.')}
    <p class="contest-foot">Horaires GitHub à Paris. Les pourcentages concernent le nouveau code. Ouvrir une heure pour retrouver le contrôle Sonar. Les rouges consécutifs sur une même PR forment un seul épisode.</p>
    <p>Protection · ${pct(pr.protection)} sur ${pr.evaluated} / ${pr.merged} fusions. ${pr.redAtMerge} dernier(s) SHA au rouge. Couverture des observations · ${pct(pr.observed)}.</p>
    ${t.repo==='amazing-source/nuit-de-l-info'&&data.projects.some(p=>p.repo===t.repo)?`<div class="actions">${action('Examiner les journaux du scanner','inspectLocal:'+t.id,'incidents')}</div>`:''}`;
}
function horizonDetails(t) {
  const {growth,windows}=horizons.get(t.id);
  const {rows}=competitionView;
  const full=rows.filter(x=>x.score.delivery===60);
  const peers=full.filter(x=>x.rank<t.rank).length;
  const samples=t.score.hours;
  const progress=growth==null?'Deux heures documentées sont nécessaires pour comparer les couvertures.':
    `La couverture médiane passe de ${pct(samples[0].median)} à ${pct(samples.at(-1).median)} entre la première et la dernière heure renseignée (${growth>0?'+':''}${number(growth,2)} points).`;
  return `<h3>Pourquoi ce rang ?</h3>
    <p>${full.length} dépôts sur ${rows.length} obtiennent 60/60 à la livraison. ${t.score.delivery===60?`Parmi eux, ${peers} vous précèdent au classement. `:''}${progress}</p>
    <p>Seule la période étudiée pour les 40 points de suivi change. Toutes les équipes gardent les mêmes cibles, la même livraison et les mêmes contrôles de PR.</p>
    ${table(['Période de suivi','Score / 100','Rang','Dépôts à ce rang','Heures observées','Relevés v2'],
      windows.map((x,i)=>`<tr><td>${i?'Dernières '+x.hours+' h':'Défi entier'}</td><td>${number(x.low,2)}${x.low===x.high?'':' – '+number(x.high,2)}</td><td>#${x.rank}</td><td>${x.ties}</td><td>${x.hoursObserved}</td><td>${x.readings}</td></tr>`))}
    <p class="contest-foot">Pour chaque période, le rang utilise la borne basse du score. Les équipes qui atteignent le plafond sont à égalité. La progression brute peut favoriser un départ très bas et ne donne aucun bonus.</p>`;
}
function scoreDetails(t) {
  const {score:s,final:f,points}=t;
  const measures={gate:f.gate==='pass'?'Validé':'0 publié · verdict indéterminé',
    maintainability:f.maintainability,security:f.security,coverage:pct(f.coverage),
    supply:`${number(f.critical)} critique(s) · ${number(f.high)} élevée(s)`,
    tests:({passed:'Réussis',failed:'En échec',not_found:'Non détectés',unavailable:'Indisponibles'})[f.tests],
    quality:`${s.achieved} / ${points.length} relevés à la cible`,sustained:`${t.series.length} SHA · ${s.hours.length} heures`};
  return `<h3>Décomposition du score · ${scoreText(t)} / 100</h3><p>Dernière publication le ${when(f.at)}. Rang possible de ${t.best} à ${t.worst} selon les données manquantes des dépôts.</p>
    ${s.simulation?`<div class="result">${100-s.simulation.weight} % du barème de base (${number(s.simulation.baseLow,2)} à ${number(s.simulation.baseHigh,2)}) + ${number(s.simulation.low,2)} à ${number(s.simulation.high,2)} points de protection sur ${s.simulation.weight}. ${t.pr.merged-t.pr.evaluated} fusion(s) sans verdict exploitable.</div>`:''}
    ${table(['Critère','Mesure','Points','Maximum'],s.components.map(m=>`<tr><td>${m.label}</td><td>${esc(measures[m.key]??'—')}</td><td>${m.value==null?tag('Indéterminé'):number(m.value,2)}</td><td>${m.max}</td></tr>`))}
    ${horizonDetails(t)}
    <h3>Qualité publiée pendant la nuit</h3><div class="detail-trace">${spark(t)}</div>
    <p>${number(points[0]?.quality,2)} → ${number(points.at(-1)?.quality,2)} sur 60. Une barre par relevé, sans interpolation. L’instantané final du jury peut être postérieur à la clôture.</p>
    <details><summary>${points.length} relevés de qualité · ${link(fileProof('history'),'Historique v2')}</summary>
      ${table(['Heure','Qualité / 60'],points.map(x=>`<tr><td>${when(x.at)}</td><td>${number(x.quality,2)}</td></tr>`))}</details>
    <details><summary>${t.series.length} mesures de couverture pour ${t.slots} créneaux · ${link(fileProof('scan'),'Rescannage')}</summary>
      <p>Les heures de suivi sont celles des créneaux de rescannage. Le commit associé peut avoir une heure différente. Une mesure peut être reprise sur plusieurs créneaux. Le relevé de clôture est inclus dans la dernière heure.</p>
      ${s.hours.length?table(['Heure de Paris','SHA distincts','Couverture médiane'],s.hours.map(x=>`<tr><td>${when(x.hour*3600000)}</td><td>${x.count}</td><td>${pct(x.median)}</td></tr>`)):''}
      ${table(['Créneau','Heure du commit','Commit associé','Couverture','Ratio de dette'],t.series.map(x=>`<tr><td>${when(x.at)}</td><td>${when(x.commitAt)}</td><td>${link('https://github.com/'+t.repo+'/commit/'+x.sha,x.sha.slice(0,8))}</td><td>${pct(x.coverage)}</td><td>${pct(x.debt)}</td></tr>`))}</details>`;
}
function changeDetails(t,open) {
  const {pr}=t;
  return `<h3>Changements et contrôles Sonar</h3>
    <p>${pr.merged} fusions · cycle médian ${duration(pr.cycle)}. ${Object.entries(pr.counts).map(([k,n])=>kinds[k]+' · '+n).join(' / ')}.</p>
    <details ${open?'open':''}><summary>${pr.pulls.length} PR et ${pr.events} contrôles retenus</summary>
    ${table(['PR','Type suggéré','Ouverture','Fusion','Contrôles avant clôture'],pr.pulls.map(p=>`<tr><td>${link(sourcePull(t,p),'#'+p.number)}</td><td>${kinds[p.type]}<small>${p.basis==='label'?'Étiquette':p.basis==='title'?'Titre':'À qualifier'}</small></td>
    <td>${when(p.created)}</td><td>${p.merged?when(p.merged):'—'}</td>
    <td>${p.checks.map(c=>`<div>${gateTag(c.gate)} ${checkLabel(t,c)}</div>`).join('')||'—'}</td></tr>`))}</details>`;
}
function showContestTeam(t,tab){
  if(tab==='merges')return showMergeEvidence(t);
  if(tab==='standings')return showStanding(t);
  if(tab==='checks')return showStandingChecks(t);
  const sections=[scoreDetails(t),recoveryDetails(t),changeDetails(t,tab==='work')];
  if(tab==='proof')sections.unshift(proofDetails(proofById(t.id)));
  if(tab==='recovery')sections.unshift(sections.splice(1,1)[0]);
  if(tab==='work')sections.unshift(sections.pop());
  dialog(t.team,`<p>${link('https://github.com/'+t.repo,t.repo)} · ${tab==='proof'?'Diagnostic sans classement':'Simulation v1 #'+t.rank+' · '+scoreText(t)+' / 100 · #'+t.published.rank+' à la source'}</p>
    <div class="result ${t.score.missing.length?'':'positive'}"><strong>À examiner</strong><p>${esc(priority(t,competitionView.goals))}</p></div>
    ${sections.join('')}
    <h3>Inscriptions et résultats source</h3>
    <p>Identifiant GitHub ${t.id} · résilience publiée ${number(t.published.resilience,2)}/10 · ${link(fileProof('board'),'Classement v2')} · ${link(fileProof('replay'),'Rescannage')}</p>
    ${table(['Inscription','Rang v2','Score','Éligible','Rang rescan','Score'],t.aliases.map(a=>`<tr><td>${link(fileProof(a.path),a.team)}</td><td>${number(a.rank)}</td><td>${number(a.score,2)}</td><td>${yesNo(a.eligible)}</td><td>${number(a.replayRank)}</td><td>${number(a.replayScore,2)}</td></tr>`))}`,true);
}
function contestAction(cmd,arg,tab) {
  const v=competitionView;
  switch(cmd){
    case 'proofPair':showPair(Number(arg),Number(tab));return true;
    case 'proofTrials':showTrials();return true;
    case 'proofFaults':showFaults();return true;
    case 'proofRules':showProofRules();return true;
    case 'rules':if(v.tab==='standings'||challengeFleetActive())showRankingRules();else showRules();return true;
    case 'standardRules':v.policy='standard';applyThresholds(challengeDefaults);return true;
    case 'rankReset':v.rankSearch='';render();return true;
    case 'tryPR':element('challengeForm').elements.prWeight.value=20;element('challengeForm').requestSubmit();return true;
    case 'resetRules':applyThresholds(challengeDefaults);return true;
    case 'detail':showContestTeam(v.rows.find(x=>x.id===Number(arg)),tab);return true;
    case 'inspectLocal':modal.close();handle('repo:'+v.rows.find(x=>x.id===Number(arg)).repo);navigate('incidents');return true;
    case 'challengeCSV':{
      const out=v.tab==='merges'?fusionRows(filteredTeams()):v.tab==='standings'?standingRows(visibleStandings(),v.policy,v.goals):
        v.tab==='proof'?proofRows(filteredProfiles(filteredTeams()),v.goals):scoreRows(filteredTeams(),v.goals);
      if(!out.length)notify('Aucun dépôt à exporter.');
      else csv([Object.keys(out[0]),...out.map(r=>Object.values(r))],'andon-toyota-2026.csv');
      return true;
    }
    case 'clearBoard':v.scope='all';v.query='';break;
    case 'scope':v.scope=arg;v.query='';v.tab=arg==='changed'?'merges':['blind','recovered','red'].includes(arg)?'recovery':'ranking';break;
    case 'ctab':v.tab=arg;break;
    default:return false;
  }
  render();return true;
}
document.addEventListener('input',e=>{
  if(e.target.id!=='teamSearch')return;
  competitionView.query=e.target.value;
  element('boardResults').innerHTML=competitionTable();
});
document.addEventListener('change',e=>{
  if(e.target.id!=='scope')return;
  competitionView.scope=e.target.value;
  element('boardResults').innerHTML=competitionTable();
});
