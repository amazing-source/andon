const proofById=id=>proofStudy.profiles.find(p=>p.id===id);
const filteredProfiles=teams=>{
  const ids=new Set(teams.map(t=>t.id));
  return proofStudy.profiles.filter(p=>ids.has(p.id));
};
const stateTag=(x)=>x==null?tag('Indéterminé'):x?tag('Validé','green'):tag('Écart','red');
const signedPoints=n=>n==null?'—':(n>0?'+':'')+number(n,2);
function proofRange(v){
  if(!v.total)return 'Sans objet';
  return v.low===v.high?pct(100*v.low):number(v.low*100,2)+' à '+number(v.high*100,2)+' %';
}
function proofHeader(){
  const {profiles,comparisons,experiments}=proofStudy;
  const final=comparisons.at(-1),d=archive.experiment;
  const upheld=d.faults.filter(x=>!x.failed).length;
  const hero=profiles.find(p=>p.repo===d.repo);
  const blind=competitionView.rows.filter(uncounted);
  return `<div class="kpis">
    ${card('Livraison',profiles.filter(p=>p.delivery.pass===6).length+' / '+profiles.length,'Six critères validés · voir la règle','quality','proofRules')}
    ${card('Scores sensibles',experiments[1].raised+' / '+profiles.length,'En hausse si les écarts sont masqués','incidents','proofTrials','amber')}
    ${card('Paires départagées',final.ordered+' / '+number(final.comparable,0),'Comparaison sans pondération','users','proofPair','blue')}
    ${card('Défauts non détectés',upheld+' / '+d.faults.length,'Expérience sur l’intro du musée','changes','proofFaults','purple')}
  </div>
  <div class="case-note">${icon('incidents',22)}<div><strong>${blind.reduce((n,t)=>n+uncounted(t),0)} retours au vert avant fusion chez ${blind.length} équipes à zéro en résilience</strong>
    <p>Consulter la ${tiny('PR #89','detail:'+hero.id+':recovery')} ou ${tiny('tester les limites du score','proofTrials')}. Les profils ci-dessous sont présentés par ordre alphabétique.</p></div>
    ${action('Examiner ces équipes','scope:blind','right')}</div>`;
}
function coverageStrip(h,large=false,compact=false) {
  const title=`${h.pass} créneaux à la cible, ${h.fail} en dessous, ${h.unknown} inconnus`;
  return `<span class="proof-strip ${large?'proof-large':''}" role="img" aria-label="${title}" title="${title}">${h.ticks.map(x=>{
    const label=compact?'':` title="${esc(when(x.at)+' · '+(x.sample?pct(x.sample.coverage):'Inconnu'))}"`;
    return `<i${label} class="${x.state==null?'void':x.state?'hit':'miss'}"></i>`;
  }).join('')}</span>`;
}
function proofTable(list) {
  const rows=filteredProfiles(list);
  const goals=competitionView.goals;
  const html=rows.map(p=>{
    const d=p.delivery,h=p.history,m=p.merges,r=p.reaction;
    const label=d.fail?d.fail+' écart(s)':d.unknown?d.unknown+' inconnu(s)':'Tous validés';
    return `<tr><td class="team-name">${tiny(esc(p.team),'detail:'+p.id+':proof')}<small>${esc(p.repo)}</small></td>
      <td>${tag(d.pass+' / 6',d.fail?'red':d.unknown?'neutral':'green')}<small>${label}</small></td>
      <td>${coverageStrip(h)}<small>${h.pass} à la cible · ${h.unknown} inconnus</small></td>
      <td>${m.total?`${m.pass} / ${m.total}<small>${m.fail?m.fail+' rouge(s)':m.unknown?m.unknown+' inconnue(s)':'Toutes au vert'}</small>`:'Sans fusion'}</td>
      <td>${r.total?`${r.fast} / ${r.total}<small>${r.open} sans retour</small>`:'—'}</td>
      <td>${tiny('Comparer','proofPair:'+p.id)}</td></tr>`;
  });
  return `<div class="table-hint proof-legend"><b aria-live="polite">${rows.length} / ${proofStudy.profiles.length}</b>
    <span><i class="hit"></i>Couverture ≥ ${goals.coverage} %</span><span><i class="miss"></i>Sous la cible</span><span><i class="void"></i>Inconnue</span>
    ${tiny('Lire le diagnostic','proofRules')} ${tiny('Défauts simulés','proofFaults')}</div>
    ${rows.length?table(['Équipe','Livraison','Suivi par quart d’heure','Fusions au vert',`Reprises ≤ ${goals.minutes} min`,''],html):empty('Aucun dépôt ne correspond aux filtres.')}`;
}
function proofDetails(p) {
  const h=p.history,d=h.delta,m=p.merges,r=p.reaction;
  return `<h3>Six exigences indépendantes à la livraison</h3>
    <div class="proof-list">${p.criteria.map(c=>`<div>${esc(c.label)} ${stateTag(c.state)}</div>`).join('')}</div>
    <h3>Couverture sur les ${h.total} créneaux communs</h3>
    <p>Objectif atteint sur ${h.pass} créneaux, manqué sur ${h.fail}, indéterminé sur ${h.unknown}. En tenant compte des inconnues, la part des créneaux à la cible se situe entre les bornes suivantes.</p>
    <strong>${proofRange(h)}</strong>${coverageStrip(h,true)}
    <div class="proof-time"><span>12 h</span><span>16 h</span><span>20 h</span><span>0 h</span><span>4 h</span><span>8 h</span></div>
    ${table(['Période','À la cible','Sous la cible','Inconnus','Part à la cible'],h.blocks.map(x=>`<tr><td>${clock(x.from,false)} – ${clock(x.to,false)}</td><td>${x.pass}</td><td>${x.fail}</td><td>${x.unknown}</td><td>${proofRange(x)}</td></tr>`))}
    ${d?`<p>Évolution de la part de créneaux à la cible sur les deux dernières périodes de quatre heures · <strong>${signedPoints(d.min)}${d.min!==d.max?' à '+signedPoints(d.max):''} points</strong>. ${d.min>0?'La progression reste positive même dans le cas le moins favorable.':d.max<0?'Le recul subsiste même dans le cas le plus favorable.':d.min===d.max?'Le taux est stable.':'Les preuves ne suffisent pas à établir un sens de variation strict.'}</p>`:''}
    <h3>Fusions et reprise</h3>
    <p>${m.total?`${m.pass} dernier(s) SHA au vert, ${m.fail} au rouge et ${m.unknown} non vérifiés. Validation de toutes les fusions · ${stateTag(p.mergeState)}`:'Aucune fusion observée, comparaison sur PR sans objet.'}</p>
    <p>${r.total?`${r.fast} reprise(s) dans le délai sur un autre SHA, ${r.slow} hors délai, ${r.rerun} sur le même SHA et ${r.open} sans reprise observée.`:'Aucun épisode rouge observé. La capacité de reprise reste inconnue.'}</p>
    <div class="actions">${action('Comparer deux équipes','proofPair:'+p.id,'users')}${action('Simuler des mesures manquantes','proofTrials','chart')}</div>
    <h3>Simulation du barème historique</h3><p>La suite permet de comprendre le classement initial. Ces points ne sont pas utilisés pour comparer les profils ci-dessus.</p>`;
}
function showProofRules(){
  dialog('Ce que les données permettent de dire',`<p>Chaque équipe conserve son profil. Aucun total ne récompense une régression provoquée ou une PR supplémentaire.</p>
    <h3>Livraison</h3><p>Gate final validé, maintenabilité et sécurité A, couverture à la cible, tests réussis, aucune alerte Trivy haute ou critique. Chaque exigence est examinée séparément.</p>
    <h3>Suivi commun</h3><p>80 créneaux de quinze minutes, de 12 h 15 à 8 h incluses. Un créneau sans mesure reste inconnu. La borne basse compte les créneaux conformes sur 80, la haute ajoute les inconnus. La mesure Sonar peut être antérieure au relevé. Une absence peut aussi provenir du collecteur.</p>
    <h3>Prévention et réaction</h3><p>Pour valider toutes les fusions, chaque dernier SHA doit avoir un vert vérifiable avant fusion. Une fusion au rouge reste un écart, même après de nombreuses fusions vertes. Les reprises dans le délai portent sur un SHA différent. Leur dénominateur inclut les épisodes sans reprise observée. La réaction et la progression servent au diagnostic sans donner de points.</p>
    <h3>Limites</h3><p>Les données ne mesurent ni la difficulté des fonctionnalités, ni leur valeur utilisateur. Un contrôle au vert ne prouve pas qu’un défaut réel serait détecté.</p>
    <div class="actions">${action('Comparer','proofPair','users')}${action('Tester le barème','proofTrials','chart')}${action('Défauts simulés','proofFaults','changes')}</div>`);
}
function showTrials() {
  const {experiments,profiles}=proofStudy;
  const t=profiles.find(p=>p.repo===archive.experiment.repo);
  dialog('Peut-on gagner sans modifier le code ?',`<p>Simulation sur les ${profiles.length} historiques archivés. Seules les mesures changent. La livraison et les PR restent identiques. Les scénarios ne décrivent aucune manipulation constatée.</p>
    ${table(['Scénario','Scores en hausse¹','Minima en hausse²'],experiments.map(x=>`<tr><td>${esc(x.label)}</td><td>${x.raised}</td><td>${x.raisedMinimum}</td></tr>`))}
    <p class="contest-foot">¹ Points de la simulation v1 avec le poids des PR fixé à zéro.<br>² Nombre de créneaux où la couverture est démontrée à la cible, sur le calendrier fixe. Ces deux indicateurs ont des unités différentes.</p>
    <h3>${esc(t.team)} · exemple</h3>
    <p>Sans modification · ${number(t.trials[0].before,2)} points et ${t.history.pass} créneaux à la cible sur ${t.history.total}. Les trois scénarios sont appliqués séparément.</p>
    ${table(['Scénario','Points¹','Minimum²','Créneaux inconnus'],experiments.map((x,i)=>`<tr><td>${esc(x.label)}</td><td>${number(t.trials[i].after,2)}</td><td>${t.history.pass+t.trials[i].newGain} / ${t.history.total}</td><td>${t.trials[i].unknown}</td></tr>`))}
    <p class="contest-foot">Un résultat manquant peut élargir l’intervalle et empêcher une comparaison. Une organisation doit également conserver le registre des événements à la source. Une grille fixe ne détecte pas un faux rapport de couverture.</p>
    <div class="actions">${action('Détail du dépôt','detail:'+t.id+':proof','repo')}${action('Tester la suite de tests','proofFaults','changes')}</div>`,true);
}
function showFaults(){
  const x=archive.experiment,missed=x.faults.filter(f=>!f.failed);
  const proof=name=>link(`https://github.com/${x.repo}/blob/${x.revision}/${x.folder}/${name}`,name);
  dialog('Des tests verts peuvent laisser passer un défaut',`<p>Sur deux suites de l’intro du musée, ${x.control.assertions} tests du projet et ${x.control.witnesses} contrôles indépendants passent sur le code original. Chaque copie suivante comporte une seule modification volontaire. Cette expérience locale est séparée des résultats du défi.</p>
    <div class="result"><strong>${missed.length} défauts simulés sur ${x.faults.length} échappent aux deux suites</strong><p>Le délai de secours passe de 25 à 50 secondes. Le test du projet importe la constante modifiée. Le contrôle indépendant garde une limite de 25 secondes.</p></div>
    ${table(['Modification simulée','Tests du projet','Contrôle ajouté'],x.faults.map(f=>`<tr><td>${esc(f.description)}</td><td>${f.failed?tag('Détectée','green'):tag('Non détectée','amber')}</td><td>${f.witnessFailures.includes(f.id)?tag('Détectée','green'):'—'}</td></tr>`))}
    <p class="contest-foot">Les écarts sont choisis à la main. Les contrôles ajoutés visent précisément ces comportements. Ce résultat ne mesure ni le taux de défauts du dépôt ni la qualité des autres équipes.</p>
    <p>${proof('frappe.ts')} · ${proof('frappe.test.ts')} · ${proof('intro.ts')} · ${proof('intro.test.ts')}</p>`,true);
}
function showPair(left,right) {
  const {profiles,relations,comparisons}=proofStudy;
  const a=proofById(left)||proofById(relations[0]?.[0])||profiles[0];
  const b=[proofById(right),proofById(relations[0]?.[1]),...profiles].find(x=>x&&x.id!==a.id);
  const selectors=[a,b].map((p,i)=>`<label>Équipe ${i+1}<select id="side${i}">${profiles.map(x=>`<option value="${x.id}" ${x===p?'selected':''}>${esc(x.team)}</option>`).join('')}</select></label>`).join('');
  const value=compareProof(a,b);
  const decision=value==='not-applicable'?'Comparaison complète sans objet, au moins une équipe n’a pas de fusion.':
    value==='undecided'?'Ces critères ne suffisent pas à départager ces équipes.':
      `${esc((value==='ahead'?a:b).team)} a un avantage démontré sur ces critères.`;
  const summary=comparisons.map((x,i)=>`<tr><td>${['Livraison seule','Avec suivi de couverture','Avec suivi et contrôle des fusions'][i]}</td><td>${number(x.ordered,0)} / ${number(x.comparable,0)}</td></tr>`);
  dialog('Comparer deux équipes',`<p>Un avantage est démontré si, sur chaque critère, la borne basse d’une équipe atteint au moins la borne haute de l’autre, et la dépasse sur au moins un critère. Une incertitude peut suffire à empêcher cette conclusion.</p>
    <div class="pair-select">${selectors}</div><div class="result ${['ahead','behind'].includes(value)?'positive':''}"><strong>${decision}</strong></div>
    ${table(['Critère',esc(a.team),esc(b.team)],[
      ...a.criteria.map((x,i)=>`<tr><td>${esc(x.label)}</td><td>${stateTag(x.state)}</td><td>${stateTag(b.criteria[i].state)}</td></tr>`),
      `<tr><td>Part de créneaux à la cible</td><td>${proofRange(a.history)}</td><td>${proofRange(b.history)}</td></tr>`,
      `<tr><td>Toutes les fusions au vert</td>${[a,b].map(p=>`<td>${p.merges.total?stateTag(p.mergeState):'Sans fusion'}</td>`).join('')}</tr>`])}
    <div class="actions">${[a,b].map((p,i)=>action('Fiche équipe '+(i+1),'detail:'+p.id+':proof','repo')).join('')}</div>
    <h3>Combien de paires peut-on départager ?</h3>
    ${table(['Critères utilisés','Avantages démontrés / paires'],summary)}
    <p class="contest-foot">La dernière ligne exclut les paires dont un dépôt n’a aucune fusion. Elle décrit une règle volontairement stricte. Une absence de décision ne signifie pas une égalité de performances.</p>
    ${relations.length?`<details><summary>Voir les avantages démontrés sur les huit critères</summary>${relations.map(([x,y])=>action(esc(proofById(x).team)+' / '+esc(proofById(y).team),'proofPair:'+x+':'+y,'users','choice')).join('')}</details>`:''}`,true);
  for (const i of [0,1]) {
    const field=element('side'+i);
    for(const option of field.options) option.disabled=Number(option.value)===(i?a.id:b.id);
    field.onchange=()=>{
      showPair(Number(element('side0').value),Number(element('side1').value));
      element('side'+i).focus({preventScroll:true});
    };
  }
}
