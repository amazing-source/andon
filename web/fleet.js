let currentFleet;
function coverageTrace(samples,goal,compact=false){
  const values=samples.filter(x=>Number.isFinite(x.coverage)).sort((a,b)=>stamp(a.at)-stamp(b.at));
  if(values.length<2)return '';
  const first=values[0],last=values.at(-1),width=compact?152:620,height=compact?36:116;
  const length=Math.max(1,stamp(last.at)-stamp(first.at));
  const xy=m=>[3+(width-6)*(stamp(m.at)-stamp(first.at))/length,3+(height-6)*(1-m.coverage/100)];
  const target=xy({...first,coverage:goal})[1];
  const label=pct(first.coverage)+' le '+when(first.at)+' → '+pct(last.coverage)+' le '+when(last.at);
  const points=values.map(x=>xy(x).join(',')).join(' ');
  return `<div class="coverage-trace ${compact?'mini':''}"><svg role="img" aria-label="${esc(label)}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <line x1="0" x2="${width}" y1="${target}" y2="${target}" stroke="#c28b34" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>
    <polyline points="${points}" stroke="#10836c" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>
    ${compact?'':values.map(m=>`<circle cx="${xy(m)[0]}" cy="${xy(m)[1]}" r="2.6" fill="#087860"><title>${when(m.at)} · ${pct(m.coverage)}</title></circle>`).join('')}</svg>
    ${compact?'':`<div><span>${when(first.at)} · ${pct(first.coverage)}</span><span>Cible ${pct(goal)}</span><span>${when(last.at)} · ${pct(last.coverage)}</span></div>`}</div>`;
}
function fleetMeasures(r){
  const p=data.projects.find(x=>x.repo===r.repo);
  return p.measures.filter(x=>Number.isFinite(x.coverage)&&stamp(x.at)>=r.from&&stamp(x.at)<=stamp(currentFleet.at))
    .sort((a,b)=>stamp(a.at)-stamp(b.at));
}
const decisionTones={urgent:'red',action:'red',verify:'amber',ok:'green'};
const scopeText=scope=>scope==='production'?'Production':'Dépôt';
const qualityPoints=row=>row.score===null?'Non calculé':number(row.score)+' / 100';
const appName=row=>row.repo.split('/')[1];
const counted=(n,text)=>n+' '+text+(n>1?'s':'');
function refreshFleet(){
  currentFleet=fleet(data,data===original?fleetReference:data.capturedAt);
}
function cohort(){
  return currentFleet.rows.filter(r=>(!state.fleetStatus||r.priority===state.fleetStatus||(state.fleetStatus==='work'&&['urgent','action'].includes(r.priority)))&&(!state.fleetTeam||r.team===state.fleetTeam)&&
    [r.repo,r.team,r.contact,...r.active].join(' ').toLowerCase().includes(state.fleetSearch.trim().toLowerCase()));
}
function portfolioView(){
  refreshFleet();
  const {rows,groups}=currentFleet;
  const teams=[...new Set(rows.map(r=>r.team))].sort();
  const count=priority=>rows.filter(r=>r.priority===priority).length;
  const filtered=(key,display,options)=>`<label class="select"><select id="${key}" aria-label="${display}"><option value="">${display}</option>
    ${options.map(([value,name])=>`<option value="${esc(value)}" ${state[key]===value?'selected':''}>${esc(name)}</option>`).join('')}</select>${icon('down',14)}</label>`;
  return `<div class="kpis">
    ${card('Applications',rows.length,counted(teams.length,'équipe'),'portfolio','fleetFilter:','blue')}
    ${card('À corriger',count('action')+count('urgent'),count('urgent')+' avec alerte de dépendance','quality','fleetFilter:work','red')}
    ${card('À vérifier',count('verify'),'Preuves à compléter','search','fleetFilter:verify','amber')}
    ${card('Alertes ouvertes',groups.filter(g=>g.affected).length,rows.filter(r=>r.covered).length+' / '+rows.length+' scans de prod à jour','alerts','go:alerts','purple')}
  </div>
  <section class="panel fleet-list">
    ${head('Où intervenir ?',tiny('Comprendre la note','fleetMethod'),'Les alertes de dépendances passent en premier, quel que soit le score de qualité.')}
    <div class="filters"><label class="search">${icon('search',17)}<input type="search" id="fleetSearch" aria-label="Rechercher dans le parc" placeholder="Application, équipe ou CVE" value="${esc(state.fleetSearch)}"></label>
    ${filtered('fleetTeam','Toutes les équipes',teams.map(t=>[t,t]))}
    ${filtered('fleetStatus','Tous les états',[['work','Intervention'],...Object.entries(priorityLabels)])}</div>
    <div id="fleetResults">${fleetRows()}</div>
  </section>
  <div class="fleet-foot">${icon('info',17)}<span>Note sur critères observés. Un tiret indique une mesure absente. La fourchette fait varier les verdicts manquants de toutes les fusions du rouge au vert.</span></div>`;
}
function fleetRows(){
  const rows=cohort();
  if(!rows.length)return empty('Aucune application pour ces filtres.');
  return `<div class="fleet-row fleet-header"><span>Application · équipe</span><span>Qualité</span><span>Couverture</span><span>Prochaine action</span><span></span></div>`+
    rows.map(r=>{
      const delta=r.delta===null?'Évolution inconnue':(r.delta>0?'+':'')+number(r.delta)+' pts · '+r.policy.windowDays+' j';
      return `<button type="button" class="fleet-row fleet-entry" data-action="fleetDetail:${esc(r.repo)}">
        <span><strong>${esc(appName(r))}</strong><small>${esc(r.team)}</small>${tag(priorityLabels[r.priority],decisionTones[r.priority])}</span>
        <span><span class="fleet-mobile">Qualité</span><b>${qualityPoints(r)}</b>
        ${r.score===null?'<small>Mesures insuffisantes</small>':`<span class="track"><i style="width:${r.score}%"></i><em style="left:${r.policy.target}%"></em></span>
          <small>${r.interval?r.interval.map(v=>number(v)).join(' à ')+' possibles':'Objectif '+number(r.policy.target)}</small>`}</span>
        <span><span class="fleet-mobile">Couverture</span><b>${pct(r.coverage?.coverage)}</b>${coverageTrace(fleetMeasures(r),r.policy.coverage,true)}<small>${delta}</small></span>
        <span>${esc(r.tasks[0]||'Poursuivre le suivi')}<small>${r.active.length?esc(r.active.join(' · ')):r.merged?`${r.checked} / ${r.merged} fusions avec verdict final`:'Aucune fusion sur la période'}</small></span>${icon('right',18)}
      </button>`;
    }).join('');
}
function fleetMethod(){
  dialog('Comment lire le score ?',`<p>La note sert à décider où intervenir sur une application. Chaque critère vaut au plus son poids. La somme est ramenée sur 100 pour les critères observés.</p>
    <h3>40 points · Quality Gate</h3><p>Le dernier verdict de la branche doit être vert. La conclusion GitHub du workflow ne donne aucun point.</p>
    <h3>30 points · Couverture globale</h3><p>Rapport entre couverture et cible, plafonné à 1. Sans couverture ou verdict récent, la note est suspendue.</p>
    <h3>20 points · Dernier commit validé</h3><p>Part des verts parmi les fusions avec un contrôle du SHA final. Les fusions sans mesure apparaissent dans la fourchette.</p>
    <h3>10 points · Réaction aux échecs</h3><p>Part des épisodes rouges revenus au vert dans le délai. Un épisode encore dans le délai est en attente. Sans épisode évaluable, ce critère est retiré du calcul.</p>
    <h3>Priorité indépendante</h3><p>Une alerte élevée ou critique, un dernier verdict rouge ou des données à vérifier restent visibles. Ni le volume de code ni le nombre de livraisons ne rapportent de points.</p>`);
}
function fleetDetail(repo){
  const r=currentFleet.rows.find(x=>x.repo===repo);
  const button=(name,page)=>action(name,'fleetOpen:'+repo+':'+page,null,'button');
  const metrics=[r.gate?.result==='pass'?'Vert':r.gate?.result==='fail'?'Rouge':'—',
    pct(r.coverage?.coverage)+' · cible '+pct(r.policy.coverage),r.passed+' / '+r.checked+' observés',
    r.sla.timely+' / '+r.sla.eligible+' en '+duration(r.sla.seconds)];
  const lines=r.parts.map((part,index)=>`<tr><td>${part.label}</td><td>${metrics[index]}</td>
    <td>${part.ratio===null?'—':number(part.weight*part.ratio)+' / '+part.weight}</td></tr>`);
  const history=fleetMeasures(r);
  const evidence=history.length?`<details><summary>${history.length} mesures de couverture · sources</summary>${table(['Date','Couverture','Commit','Source'],history.reverse().map(x=>`<tr><td>${when(x.at)}</td><td>${pct(x.coverage)}</td><td>${commitEvidence(repo,x)}</td><td>${link(x.url,'Sonar')}</td></tr>`))}</details>`:'';
  dialog(r.repo,`<div class="fleet-heading">${tag(priorityLabels[r.priority],decisionTones[r.priority])}<b>${qualityPoints(r)}</b><span>Objectif ${r.policy.target} · ${r.policy.windowDays} j</span></div>
    <p>Équipe ${esc(r.team)}${r.team===r.contact?'':' · '+esc(r.contact)}</p>
    ${r.tasks.length?`<ul>${r.tasks.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    ${r.active.length?action('Voir les alertes','go:alerts','alerts'):''}
    ${table(['Critère','Mesure','Points'],lines)}
    <p class="meta">${r.weight} points de critères observés sur 100. ${r.interval?`Si les ${r.merged-r.checked} fusions non vérifiées étaient toutes rouges ou toutes vertes, la note irait de ${number(r.interval[0])} à ${number(r.interval[1])}.`:''}</p>
    <h3>Preuves</h3>
    ${r.gate?`<p>${link(r.gate.url,'Verdict de branche')} · ${when(r.gate.at)}</p>`:''}
    ${r.coverage?`<p>${link(r.coverage.url,'Couverture globale')} · ${when(r.coverage.at)} · ${pct(r.coverage.coverage)}</p>`:''}
    ${coverageTrace(history,r.policy.coverage)}${evidence}
    ${r.merged>r.checked?tiny('Voir les '+(r.merged-r.checked)+' fusions sans verdict final','fleetOpen:'+repo+':missing'):''}
    <h3>Fusions sur ${r.policy.windowDays} jours</h3>
    <p>${Object.entries(r.byType).map(([k,n])=>esc(kinds[k])+' '+n).join(' · ')}</p>
    <div class="actions">${button('Qualité','quality')}${button('Régressions','incidents')}${button('Changements','changes')}${button('Objectifs','targets')}</div>`,true);
}
function challengeScans(){
  if(data!==original||!data.projects.some(p=>p.repo==='amazing-source/nuit-de-l-info'&&p.sonarCollectedAt))return '';
  const all=archive.edition.projects.map(p=>p.final);
  const reported=all.filter(x=>x.high>0||x.critical>0).length;
  const emptyCount=all.filter(x=>x.high===0&&x.critical===0).length;
  return panel('Pourquoi conserver les rapports ?',`<p>Sur les ${all.length} dépôts du défi, le dernier relevé indique au moins un signal HIGH ou CRITICAL pour <b>${reported} dépôts</b>. Pour ${emptyCount}, les deux compteurs valent zéro. Il reste ${all.length-reported-emptyCount} cas indéterminés.</p>
    <p class="note">Les compteurs seuls ne disent pas si plusieurs applications partagent une même CVE. Ces résultats historiques restent séparés des alertes du parc. ${link(fileProof('board'),'Relevé de décembre 2026')}</p>`,tiny('Voir le défi','go:challenge'));
}
function alertsView(){
  refreshFleet();
  const {rows,groups}=currentFleet;
  const affected=rows.filter(r=>r.active.length).length;
  const current=rows.filter(r=>r.covered).length;
  const active=groups.filter(g=>g.affected);
  const closed=groups.filter(g=>!g.affected);
  const show=g=>`<button class="alert-item" data-action="fleetAlert:${groups.indexOf(g)}">
    ${tag(g.affected?g.severity:'Clôturée',!g.affected?'green':g.severity==='CRITICAL'?'red':'amber')}
    <strong>${esc(g.id)}</strong><span>${counted(g.affected,'application')} · ${g.production} en production</span><span>${esc(g.teams.join(', '))}</span>${icon('right',18)}</button>`;
  const scans=rows.flatMap(r=>(r.scans.length?r.scans:[null]).map(s=>`<tr>
    <td>${tiny(esc(appName(r)),'fleetDetail:'+r.repo)}<br>${esc(r.team)}</td><td>${s?scopeText(s.scope):'—'}</td>
    <td>${s?`<span title="${esc(s.version)}">${esc(s.version.length>20?s.version.slice(0,14)+'…':s.version)}</span>`:'—'}</td>
    <td>${s?link(s.source,when(s.at)):'—'}${s?.deployment?'<br>'+link(s.deployment,'Déploiement'):''}</td><td>${number(s?.count)}</td>
    <td>${r.failed.length?tag('Import en échec','red'):!s?tag('Non reçu'):!s.fresh?tag('À renouveler','amber'):s.complete?tag('À jour','green'):tag('Partiel','amber')}</td></tr>`));
  return `<section class="panel alert-summary"><div>${icon('alerts',25)}<div><h2>${active.length?counted(active.length,'alerte')+' · '+counted(affected,'application'):'Aucune alerte ouverte'}</h2>
    <p>Chaque workflow signale ses résultats. Une même CVE est regroupée entre applications, avec le détail par environnement.</p></div></div>
    <div><b>${current} / ${rows.length}</b><span>scans de production à jour</span></div></section>
    ${panel('Alertes HIGH et CRITICAL',active.length?active.map(show).join(''):
      empty(current===rows.length?'Aucun signal élevé ou critique dans les rapports reçus.':'Il manque des scans de production récents. L’exposition de ces applications reste inconnue.'),
      tiny('Règles de suivi','alertPolicy'))}
    ${closed.length?panel('Clôtures confirmées',closed.map(show).join('')):''}
    <section class="panel">${head('Derniers scans','','Un rapport de dépôt ne confirme jamais une correction en production.')}
    <div class="pad">${table(['Application','Portée','Version','Rapport Trivy','Paquets','État'],scans)}</div></section>${challengeScans()}`;
}
function alertDetail(index){
  const g=currentFleet.groups[index];
  dialog(g.id,`<p>${counted(g.affected,'application')} à traiter · ${g.production} en production</p>`+
    g.items.map(i=>{
      const r=currentFleet.rows.find(r=>r.repo===i.repo);
      const later=r.scans.find(s=>s.scope===i.scope);
      const fixedRepo=i.scope==='production'&&!i.closed&&g.items.find(t=>t.repo===i.repo&&t.scope==='repository'&&t.closed);
      return `<h3>${esc(i.repo)} · ${scopeText(i.scope)}</h3>
        <p>${tag(i.closed?'Clôturée':'Ouverte',i.closed?'green':'red')} ${esc(i.team)}${i.team===i.contact?'':' · '+esc(i.contact)}</p>
        <p>Première observation le ${when(i.since)} · ${link(i.source,'Dernier constat')} · ${esc(i.version)}</p>
        ${fixedRepo?'<p>La correction est observée dans le dépôt. La production reste à vérifier.</p>':''}
        ${!i.closed&&later&&stamp(later.at)>stamp(i.at)?'<p>Le dernier rapport partiel ne confirme pas la correction.</p>':''}
        ${table(['Composant','Installé','Correctif indiqué par Trivy'],i.components.map(c=>`<tr><td>${esc(c.component)}</td><td>${esc(c.installed)}</td><td>${esc(c.fixed||'Non indiqué')}</td></tr>`))}
        ${i.closed?`<p>${link(i.closed.source,'Nouveau scan')} · ${when(i.closed.at)} · ${esc(i.closed.version)} ${i.closed.deployment?link(i.closed.deployment,'Déploiement'):''}</p>`:''}`;
    }).join(''),true);
}
function fleetAction(cmd,arg,page){
  switch(cmd){
    case 'fleetFilter':
      state.fleetSearch='';state.fleetTeam='';state.fleetStatus=arg;render();return true;
    case 'fleetMethod':fleetMethod();return true;
    case 'fleetDetail':fleetDetail(arg);return true;
    case 'fleetAlert':alertDetail(Number(arg));return true;
    case 'alertPolicy':
      dialog('Règles de suivi','<p>Chaque workflow analyse périodiquement son application. Il signale les constats HIGH ou CRITICAL et les erreurs de collecte. La date affichée est celle du rapport Trivy.</p><h3>Quand fermer une alerte ?</h3><p>Un nouveau scan complet doit confirmer l’absence du constat sur le même dépôt et le même périmètre. En production, la version et le lien de déploiement sont obligatoires. Un rapport absent ou partiel laisse les alertes ouvertes.</p>');return true;
    case 'fleetOpen':{
      modal.close();
      const p=data.projects.find(x=>x.repo===arg);
      const row=currentFleet.rows.find(r=>r.repo===arg);
      state.repo=arg;state.team=p.team;state.range=[dayOf(row.from),dayOf(currentFleet.at)];state.series='duration';compute();
      if(page==='missing'){
        navigate('changes');state.status='merged';state.inspection='missing';render();element('query').scrollIntoView({block:'center'});
      }else navigate(page);
      return true;
    }
    case 'fleetCSV':
      if(state.page==='alerts')csv([['Bulletin','État','Dépôt','Équipe','Contact','Périmètre','Sévérité','Depuis','Version','Source','Clôture'],
        ...currentFleet.groups.flatMap(g=>g.items.map(i=>[i.id,i.closed?'Clôturé':'Ouvert',i.repo,i.team,i.contact,i.scope,i.severity,i.since,i.version,i.source,i.closed?.source]))],'andon-alertes.csv');
      else csv([['Dépôt','Équipe','Priorité','Note','Cible','Borne basse','Borne haute','Fusions vérifiées','Fusions','Couverture','Action'],
        ...cohort().map(r=>[r.repo,r.team,priorityLabels[r.priority],r.score,r.policy.target,r.interval?.[0],r.interval?.[1],r.checked,r.merged,r.coverage?.coverage,r.tasks[0]])],'andon-parc.csv');
      return true;
  }
  return false;
}
