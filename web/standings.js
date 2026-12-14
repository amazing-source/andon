const activeStandings=()=>orderStandings(decisionList,competitionView.policy,competitionView.rankScope);
const currentResult=t=>t.scenarios[competitionView.policy];
const currentPlace=t=>currentResult(t)[competitionView.rankScope];
const entryButton=(t,label)=>tiny(esc(label),'detail:'+t.id+':standings');
const visibleStandings=()=>{
  const query=fold(competitionView.rankSearch.trim());
  return activeStandings().filter(x=>{
    const row=competitionView.rows.find(t=>t.id===x.id);
    return fold([x.repo,...row.aliases.flatMap(a=>[a.team,a.repo])].join(' ')).includes(query);
  });
};
const pts=x=>number(x,2);
function positionLabel(position){
  return position?'#'+position.rank+(position.tied>1?' ex æquo':''):'Hors sélection';
}
function standingsPage(){
  const {policy,rankScope,goals,rankSearch}=competitionView;
  const pool=activeStandings(), pod=pool.filter(x=>currentPlace(x).rank<=3);
  const focus=pool.find(x=>x.repo===state.repo);
  const unresolved=pod.filter(x=>x.red.length);
  const contenders=pool.filter(x=>currentPlace(x).best<=3).length;
  const category=policies[policy],eligibleCount=decisionList.filter(x=>x.eligible).length;
  return `<section class="panel trophy">
    <div class="trophy-top">
      <div><h2>Podium provisoire</h2><p>${pool.length} dépôts · ${category.name} · ${category.weights.join(' / ')}</p></div>
      <div class="rank-selects">
        <label>Périmètre<select id="rankScope">
          <option value="eligible" ${rankScope==='eligible'?'selected':''}>Éligibles à la source (${eligibleCount})</option>
          <option value="all" ${rankScope==='all'?'selected':''}>Tous les dépôts (${decisionList.length})</option>
        </select></label>
        <label>Priorité<select id="rankPolicy">${Object.entries(policies).map(([k,v])=>`<option value="${k}" ${k===policy?'selected':''}>${v.name} · ${v.weights.join('/')}</option>`).join('')}</select></label>
      </div>
    </div>
    <div class="podium">${pod.map(t=>{
      const s=currentResult(t),p=currentPlace(t);
      return `<button type="button" class="podium-item" data-action="detail:${t.id}:standings">
        <span class="rank-n">${positionLabel(p)}</span><strong>${esc(t.team)}</strong>
        <span class="rank-pts">${pts(s.low)} <small>/ 100</small></span>
        <span class="stack" aria-hidden="true">${s.parts.map(x=>`<i style="width:${x.low}%"></i>`).join('')}</span>
        <span>${pts(s.unverified)} points sans preuve</span></button>`;
    }).join('')}</div>
    <div class="rank-key"><span>Livraison · ${category.weights[0]}</span><span>Trajectoire · ${category.weights[1]}</span><span>Fusions · ${category.weights[2]}</span>${tiny('Détail du calcul','rules')}</div>
    <p class="contest-foot">Classement sur points prouvés. Si les données manquantes étaient favorables à un seul dépôt à la fois, ${contenders} dépôts pourraient atteindre le podium. ${tiny('Comment lire les bornes','rules')}</p>
    ${unresolved.length?`<div class="review-rank">${icon('warning',17)}<div><strong>À examiner avant décision</strong> · ${unresolved.map(t=>entryButton(t,t.team)+' ('+t.red.length+' PR)').join(' · ')} · dernier verdict Sonar observé au rouge avant fusion.</div></div>`:''}
  </section>
  ${focus?`<div class="case-note team-focus">${icon('repo',21)}<div><strong>${esc(focus.team)} · ${positionLabel(currentPlace(focus))} sur ${pool.length} · ${pts(currentResult(focus).low)} points</strong><p>${focus.green} derniers SHA au vert, ${focus.red.length} au rouge et ${focus.merged-focus.evaluated} sans verdict exploitable. ${pts(currentResult(focus).unverified)} points restent indéterminés sur l’ensemble du barème.</p></div>${action('Expliquer ce rang','detail:'+focus.id+':standings','right')}</div>`:''}
  <section class="panel board">${renderTabs()}
    <div class="filters"><label class="search">${icon('search',16)}<input type="search" id="rankSearch" placeholder="Rechercher une équipe ou un dépôt" aria-label="Équipe ou dépôt" value="${esc(rankSearch)}"></label>
    ${tiny('Parc des '+decisionList.length+' dépôts','fleetScope:toyota')}
    ${tiny('Cibles · '+goals.coverage+' % · '+goals.minutes+' min','rules')}${tiny('Effacer la recherche','rankReset')}</div>
    <div id="boardResults">${standingsTable()}</div>
  </section>
  <p class="contest-foot">Relecture indépendante du 3 au 4 décembre 2026. L’éligibilité est celle du ${link(fileProof('board'),'tableau publié')}. Les points sans preuve ne sont ni acquis ni déclarés perdus. ${tiny('Voir les limites','proofRules')}</p>`;
}
function standingsTable(){
  const list=visibleStandings(),weights=policies[competitionView.policy].weights;
  const body=list.map(t=>{
    const s=currentResult(t),p=currentPlace(t);
    return `<tr class="${t.repo===state.repo?'current-rank':''}"><td class="position">${p.rank}${p.tied>1?'=':''}</td>
      <td class="team-name">${entryButton(t,t.team)}<small>${t.eligible?'':'Hors éligibilité · '}${esc(t.repo)}</small></td>
      <td><strong>${pts(s.low)}</strong><div class="score-meter"><i style="width:${s.low}%"></i><b style="width:${s.unverified}%"></b></div></td>
      ${s.parts.map(x=>`<td>${pts(x.low)}</td>`).join('')}<td>${pts(s.unverified)}</td>
      <td>${t.evaluated} / ${t.merged}${t.red.length?`<small class="red-flag">${t.red.length} rouge(s)</small>`:''}</td>
      <td>#${t.sourceRank}</td></tr>`;
  });
  return `<div class="table-hint"><b aria-live="polite">${list.length} / ${activeStandings().length}</b>
    Rang sur points prouvés. La partie hachurée indique les points à vérifier. Les ex æquo gardent le même rang. Ouvrir un nom pour voir la ventilation par type de changement.</div>
    ${list.length?table(['Rang','Équipe','Score / 100','Livré / '+weights[0],'Suivi / '+weights[1],'PR / '+weights[2],'À vérifier','PR évaluées','Rang source'],body):empty('Aucun dépôt ne correspond à la recherche.')}`;
}
function showRankingRules(){
  const {goals,policy}=competitionView;
  const [delivery,track,flow]=policies[policy].weights;
  dialog('Barème du classement Andon',`<p>Le classement utilise les points démontrés. Le plafond ajoute tous les points que les preuves absentes pourraient encore justifier. Les écarts documentés restent exclus du plafond. Un dépôt sans flux PR est désavantagé dans ce classement.</p>
    <form id="challengeForm">
      <label class="goal-field">Couverture cible (%)<input type="number" min="1" max="100" step="1" name="coverage" required value="${goals.coverage}"></label>
      <label class="goal-field">Délai de reprise (min)<input type="number" min="1" max="1440" step="1" name="minutes" required value="${goals.minutes}"></label>
      <input type="hidden" name="prWeight" value="${goals.prWeight}"><input type="hidden" name="quality" value="${goals.quality}">
      <div class="actions">${action('Réinitialiser','standardRules')}<button class="button primary">Recalculer</button></div>
    </form>
    <h3>Livraison · ${delivery} points</h3><p>Sur une base de 60, le gate final et la couverture globale valent chacun 15 points, la maintenabilité et la sécurité 10 chacune, les tests et Trivy 5 chacun. La couverture est plafonnée à la cible. La somme est ramenée au poids du profil.</p>
    <h3>Trajectoire · ${track} points</h3><p>La moitié mesure les créneaux à la cible de couverture sur les 16 premières heures (64 relevés attendus). L’autre moitié mesure les 4 dernières heures (16 attendus). On valorise le maintien et le rattrapage sans prime au départ bas.</p>
    <h3>Fusions · ${flow} points</h3><p>Chaque fusion donne un crédit de 1 pour un dernier SHA validé, 0,5 si une reprise a dépassé le délai et 0 pour un dernier verdict rouge. La somme est divisée par le nombre de fusions et multipliée par ${flow}. Les fusions non observées laissent leur part indéterminée. En l’absence de fusion, toute la composante reste inconnue.</p>
    <h3>Interpréter les rangs</h3><p>Le rang compte les scores documentés strictement supérieurs, plus un. Le meilleur rang suppose que seul ce dépôt atteint son plafond. Le pire suppose que seuls les autres atteignent le leur. Ces extrêmes ne mesurent aucune probabilité.</p>
    <p>Les intitulés des PR servent à comparer les cycles par type, sans point au volume. Le profil de priorité modifie uniquement les trois poids. L’ancien 60/40 reste accessible dans Simulation v1.</p>`);
}
function showStanding(t){
  const entry=decisionList.find(x=>x.id===t.id);
  const scope=challengeFleetActive()?'all':competitionView.rankScope,s=currentResult(entry),place=s[scope]||s.all;
  const [delivery,track,flow]=policies[competitionView.policy].weights;
  const byType=entry.mix.map(m=>`<tr><td>${esc(m.label)}</td><td>${m.merged}</td><td>${duration(m.medianSeconds)}</td><td>${m.green}</td><td>${m.red}</td><td>${m.unknown}</td></tr>`);
  const cases=Object.entries(policies).map(([k,v])=>{
    const sc=entry.scenarios[k],p=sc[scope];
    return `<tr><td>${v.name}</td><td>${v.weights.join(' / ')}</td><td>${positionLabel(p)}</td><td>${pts(sc.low)}</td><td>${pts(sc.high)}</td></tr>`;
  });
  const criteria=t.score.components.slice(0,6).map(c=>`<tr><td>${esc(c.label)}</td><td>${c.value==null?'Inconnu':pts(c.value*delivery/60)}</td><td>${pts(c.max*delivery/60)}</td></tr>`);
  const evidence=[
    `${pct(entry.coverage)} de couverture · notes ${esc(t.final.maintainability||'—')} et ${esc(t.final.security||'—')}`,
    `${entry.earlyHit}/${entry.earlyN} puis ${entry.closingHit}/${entry.closingN} créneaux à la cible`,
    `${pts(entry.credit)} crédits / ${entry.merged} fusions · ${entry.merged-entry.evaluated} inconnue(s)`
  ];
  const breakdown=s.parts.map((part,i)=>`<tr><td>${['Livraison','Trajectoire','Fusions'][i]}</td><td>${evidence[i]}</td><td>${pts(part.low)} / ${[delivery,track,flow][i]}</td><td>${pts(part.high-part.low)}</td></tr>`);
  dialog(entry.team,`<p>${link('https://github.com/'+t.repo,t.repo)} · ${positionLabel(place)} sur ${place.size} · ${policies[competitionView.policy].name} · rang source #${entry.sourceRank}${entry.eligible?'':' · Hors éligibilité à la source'}</p>
    ${challengeFleetActive()?archivedReview(entry):''}
    <div class="result ${entry.priority==='urgent'||entry.priority==='action'?'':'positive'}"><strong>${pts(s.low)} points documentés · ${pts(s.unverified)} à vérifier · ${pts(s.shortfall)} d’écart confirmé</strong>
    <p>Plafond possible de ${pts(s.high)} points. Selon les données manquantes de toutes les équipes, le rang compatible avec l’archive va de ${place.best} à ${place.worst}.</p></div>
    <h3>Ce qui détermine le rang</h3>
    ${table(['Dimension','Observation','Points','À vérifier'],breakdown)}
    ${challengeFleetActive()?'':`<p><strong>Priorité proposée</strong> · ${esc(entry.action)}</p>`}
    ${entry.merged?`<p>${tiny('Avant / après fusion','detail:'+t.id+':merges')} · ${t.fusions.counts.after} avec verdict uniquement après fusion · ${t.fusions.counts.neither} sans verdict connu.</p>`:''}
    ${entry.red.length?`<div class="review-rank"><div><strong>Contrôles à examiner avant attribution</strong><p>Dernier verdict observé au rouge avant fusion. Cela ne permet pas de trancher seul la conformité au règlement.</p>
    ${entry.red.map(c=>`${link(sourcePull(t,c),'#'+c.number)} · ${link('https://github.com/'+t.repo+'/runs/'+c.check,'Contrôle du '+when(c.at))} · fusion ${when(c.merged)}`).join('<br>')}</div></div>`:''}
    <details><summary>Détail des six critères de livraison</summary>${table(['Critère','Prouvé','Maximum'],criteria)}</details>
    <h3>Évolution par rapport aux objectifs</h3>
    ${coverageStrip(proofById(t.id).history,true)}
    <div class="proof-time"><span>12 h</span><span>16 h</span><span>20 h</span><span>0 h</span><span>4 h</span><span>8 h</span></div>
    <p>Couverture cible de ${competitionView.goals.coverage} % · ${entry.earlyUnknown} créneaux sans preuve sur les 16 premières heures, ${entry.closingUnknown} sur les 4 dernières. ${t.pr.onTime} reprise(s) dans le délai de ${competitionView.goals.minutes} min sur ${t.pr.incidents.length} épisode(s) observé(s), toutes PR confondues.</p>
    <h3>Flux par type de changement</h3>
    <p>Le cycle médian relie ouverture et fusion. Les types sont suggérés par les titres et les étiquettes. La vitesse et le nombre de PR n’ajoutent aucun point.</p>
    ${table(['Type','Fusions','Cycle médian','Vert','Rouge','Inconnu'],byType)}
    <h3>Effet des priorités sur le classement</h3>
    ${table(['Profil','Poids','Rang','Prouvé','Plafond'],cases)}
    <p>Les profils changent les poids de livraison, trajectoire et fusions. Les données restent identiques. Les rangs sont calculés avant le filtre de recherche.</p>
    <div class="actions">${action('Examiner les preuves','detail:'+t.id+':proof','quality')}${action('PR et contrôles','detail:'+t.id+':checks','changes')}${action('Voir le barème','rules','settings')}</div>`,true);
}
function showStandingChecks(t){
  const entry=decisionList.find(x=>x.id===t.id);
  dialog(t.team,`<div class="actions">${action('Retour au classement de l’équipe','detail:'+t.id+':standings')}</div>
    <p>${entry.evaluated} / ${entry.merged} fusions évaluées · ${pts(entry.credit)} crédits. Le dernier contrôle avant fusion doit porter sur la dernière révision de la PR.</p>
    ${recoveryDetails(t)}${changeDetails(t,true)}`,true);
}
document.addEventListener('change',e=>{
  if(!['rankScope','rankPolicy'].includes(e.target.id))return;
  const id=e.target.id;
  competitionView[id==='rankScope'?'rankScope':'policy']=e.target.value;
  render();element(id).focus({preventScroll:true});
});
document.addEventListener('input',e=>{
  if(e.target.id!=='rankSearch')return;
  competitionView.rankSearch=e.target.value;
  element('boardResults').innerHTML=standingsTable();
});
