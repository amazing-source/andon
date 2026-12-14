const original = JSON.parse(document.getElementById('dataset').textContent);
let data=original;
const element = id => document.getElementById(id);
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = (v,places=1) => Number.isFinite(v) ? v.toLocaleString('fr-FR',{maximumFractionDigits:places}) : '—';
const pct = v => Number.isFinite(v) ? number(v)+' %' : '—';
function duration(s) {
  if (!Number.isFinite(s)) return '—';
  const n=Math.round(s);
  if (n<60) return n+' s';
  if (n<3600) return Math.floor(n/60)+' min '+String(n%60).padStart(2,'0')+' s';
  if (n<86400) return Math.floor(n/3600)+' h '+String(Math.floor(n/60)%60).padStart(2,'0');
  return Math.floor(n/86400)+' j '+Math.floor(n/3600)%24+' h';
}
const clock = (at,seconds=true) => new Date(at).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit',second:seconds?'2-digit':undefined});
const dateText = (at,year=false) => new Date(at).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',day:'numeric',month:'short',year:year?'numeric':undefined});
const when = at => at ? dateText(at)+' · '+clock(at) : 'Heure indisponible';
function labelRange(start,end) {
  if (start===end) return dateText(end,true);
  const a=start.slice(0,7)===end.slice(0,7)?Number(start.slice(-2)):dateText(start,start.slice(0,4)!==end.slice(0,4));
  return a+' – '+dateText(end,true);
}
const prUrl = p => 'https://github.com/'+p.repo+'/pull/'+p.number;
const commitEvidence=(repo,m)=>/^[a-f0-9]{40,64}$/i.test(m.sha)?link('https://github.com/'+repo+'/commit/'+m.sha,m.sha.slice(0,8)):'—';
const runUrl = (p,c) => 'https://github.com/'+p.repo+'/actions/runs/'+c.id+(c.job?'/job/'+c.job:'');
function link(url,label) {
  if (!/^https:\/\/[^/]+/i.test(url||'')) return esc(label);
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('link',14)}</a>`;
}
const nav = {portfolio:'Parc applicatif',alerts:'Alertes CVE',challenge:'Défi Toyota 2026',overview:'Vue d’ensemble',quality:'Qualité du code',changes:'Changements',incidents:'Régressions',targets:'Objectifs',production:'Production',sources:'Sources de données',help:'Méthodologie'};
const colors={feature:'#139e82',fix:'#5276da',maintenance:'#e7a24a',docs:'#8971c9',unknown:'#99a5b4'};
let state, report, selected, targets, span;
function reset() {
  state={page:'portfolio',toyota:false,fleetSearch:'',fleetTeam:'',fleetStatus:'',fleetSignal:'',fleetCriticality:'',fleetStack:'',
    repo:data.projects[0].repo,team:data.projects[0].team,
    range:null,series:'duration',kind:'all',search:'',status:'all',inspection:'all',offset:0};
  compute();
}
function compute() {
  selected=data.projects.filter(p=>state.repo?p.repo===state.repo:p.team===state.team);
  const dates=state.range || bounds(selected,data.capturedAt);
  span={...period(...dates),dates};
  span.to=Math.min(span.to,stamp(data.capturedAt));
  targets={...defaults,...(selected.length===1 ? selected[0].goals : {})};
  try { Object.assign(targets,JSON.parse(localStorage.getItem(storageKey())||'{}')); } catch {}
  report=analyze(selected,{...span,goals:targets});
}
const storageKey=()=> 'andon.goals.v1.'+(state.repo || 'team/'+state.team);
function notify(message) {
  element('toast').textContent=message;
  element('toast').classList.add('visible');
  clearTimeout(notify.timeout);
  notify.timeout=setTimeout(()=>element('toast').classList.remove('visible'),3500);
}
function action(text,job,glyph,cls='button') {
  return `<button type="button" class="${cls}" data-action="${esc(job)}">${glyph?icon(glyph,17):''}${text}</button>`;
}
const tiny = (text,job) => action(text,job,null,'text-btn');
const openPR = p => 'pr:'+p.repo+':'+p.number;
const dot = (type) => `<i class="swatch" style="--swatch:${colors[type]}"></i>`;
function tag(label,tone='neutral',glyph) {
  return `<span class="tag ${tone}">${glyph?icon(glyph,14):''}${esc(label)}</span>`;
}
function gateTag(gate) {
  if (gate==='pass') return tag('Validé','green','pass');
  if (gate==='fail') return tag('Échec','red','fail');
  return tag('Sans verdict');
}
const empty = text => `<div class="empty">${icon('info',21)}<span>${esc(text)}</span></div>`;
const head = (title,extra='',subtitle='')=>`<div class="panel-head"><div><h2>${title}</h2>${subtitle?`<p>${subtitle}</p>`:''}</div>${extra}</div>`;
function shell(body) {
  const proj=selected[0];
  const competition=state.page==='challenge';
  const globalView=['portfolio','alerts'].includes(state.page);
  const archived=challengeFleetActive();
  const repoTitle=state.repo ? state.repo.split('/')[1] : 'Tous les dépôts';
  const menu = keys=>keys.map(k=>`<button data-action="go:${k}" class="nav-item" ${state.page===k?'aria-current="page"':''}>${icon(k,19)}${nav[k]}${k==='incidents'&&report.unclosed.length?`<b>${report.unclosed.length}</b>`:''}</button>`).join('');
  return `<div class="backdrop" data-action="menu"></div><aside>
    <div class="brand">${mark}Andon</div>
    <nav aria-label="Navigation principale">
      <div class="nav-title">Toutes les équipes</div>${menu(['portfolio','alerts'])}
      <div class="nav-title">Dépôt sélectionné</div>
      <button class="team" data-action="project"><span class="team-icon">${icon('users',19)}</span><span><small>${esc(proj.team)}</small><strong>${esc(repoTitle)}</strong></span>${icon('down',15)}</button>
      ${menu(['overview','quality','changes','incidents','production','targets','sources'])}
      <div class="nav-title">Nuit de l’Info</div>${menu(['challenge'])}
    </nav>
    <div class="foot">${menu(['help'])}<div class="snapshot">${icon('clock',16)}<span>${archived||competition?'Défi du 3 au 4 déc. 2026':'Collecte du '+dateText(data.capturedAt,true)}</span></div></div>
  </aside>
  <div class="frame"><header>
    <button class="icon-btn mobile" data-action="menu" aria-label="Menu">${icon('menu',22)}</button>
    ${globalView?`<div class="repo">${icon('users',19)}<span>${counted(new Set(currentFleet.rows.map(p=>p.team)).size,'équipe')} <span class="owner"> / ${counted(currentFleet.rows.length,archived?'dépôt':'application')}</span></span></div>
    <div class="toolbar">${archived?action('Barème','rules','settings','button dates'):action('Sources','go:sources','sources','button dates')}${action('CSV','fleetCSV','export','button primary export')}</div>`:competition?`<div class="repo">${icon('users',19)}<span>Nuit de l’Info <span class="owner"> / 3–4 décembre 2026</span></span></div>
    <div class="toolbar">${action('Barème','rules','settings','button dates')}${action('CSV','challengeCSV','export','button primary export')}</div>`:`
    <button class="repo" data-action="project" title="Changer de dépôt ou d’équipe">${icon('repo',19)}<span>${state.repo?`<span class="owner">${esc(state.repo.split('/')[0])} <em>/</em> </span>`:''}${esc(repoTitle)}</span>${icon('down',15)}</button>
    <div class="toolbar">${action(esc(labelRange(...span.dates))+icon('down',14),'dates','calendar','button dates')}
      <button class="button primary export" data-action="export" aria-label="Exporter">${icon('export',17)}<span>Exporter</span></button></div>`}
  </header>
  <main id="content" tabindex="-1"><div class="title-row"><h1>${nav[state.page]}</h1>
    ${archived?tag('Archive · 3–4 déc. 2026','blue','clock'):globalView?tag('Situation au '+dateText(currentFleet.at,true),'blue','clock'):competition?tag('Relecture indépendante','blue','info'):state.page==='targets'?action('Modifier les objectifs','goals','settings'):state.page==='sources'?action('Importer un instantané','upload','upload'):''}</div>
    ${body}</main></div>`;
}
function render() {
  const views={portfolio:portfolioView,alerts:alertsView,challenge,overview,quality,changes,incidents,targets:objectives,production:delivery,sources,help:method};
  element('app').innerHTML=shell(views[state.page]());
  document.title=nav[state.page]+' · Andon';
}
function navigate(page) {
  state.page=page;
  const hash=challengeFleetActive()?'#parc-toyota':page==='challenge'?'#challenge':page==='alerts'?'#alerts':'';
  if(location.hash!==hash)history.replaceState(null,'',location.href.split('#')[0]+hash);
  state.search='';state.offset=0;state.kind='all';state.status='all';state.inspection='all';
  document.body.classList.remove('menu-open');
  render();
  window.scrollTo(0,0);
  element('content').focus({preventScroll:true});
}
function card(label,value,detail,glyph,job,style='green') {
  return `<button class="panel kpi" data-action="${job}"><span class="kpi-top"><span class="icon-box ${style}">${icon(glyph,18)}</span>${label}</span>
    <span class="kpi-number">${value}</span><span class="kpi-foot">${detail}</span></button>`;
}
function overview() {
  const a=report;
  const last=a.branchLast[0];
  const ok=last?.gate==='pass';
  const hasMain=['pass','fail'].includes(last?.gate);
  const solo=selected.length===1;
  const lastText=solo?(hasMain?(ok?'Conforme':'En échec'):'—'):a.branchLast.filter(m=>m.gate==='pass').length+' / '+selected.length;
  const gatesDetail=solo&&last?`${esc(selected[0].branch||'main')} · ${when(last.at)}`:solo?'Aucun verdict de branche':'Dépôts au vert';
  const d=a.production;
  const showDeliveries=solo && d.deployments.length>0 && !a.first.length && !last;
  const stats=showDeliveries ? `<div class="kpis">
    ${card('Déploiements',d.deployments.length,'Jobs de production vérifiés','production','go:production')}
    ${card('Délai de livraison',duration(d.lead),'Médiane · '+d.leads.length+' commits livrés','timer','go:production','blue')}
    ${card('Fréquence',number(d.frequency,2)+' / j',d.days+' jours de suivi','chart','go:production','purple')}
    ${card('Délai de fusion',duration(a.cycle),'Médiane · '+a.merged.length+' PR fusionnées','merge','sample:cycle','amber')}
  </div>` : `<div class="kpis">
    ${card('Quality Gate',lastText,gatesDetail,'quality','go:quality',solo&&hasMain&&!ok?'red':'green')}
    ${card('Premier passage',pct(a.firstRate),a.first.length?`${a.firstOK.length} sur ${a.first.length} PR au vert`:'Aucune PR analysée','pass','sample:first','blue')}
    ${card('Retour au vert',duration(a.recovery),a.issues.length?`Médiane · ${a.recovered.length} sur ${a.issues.length} résolus`:'Aucun épisode observé','recovery','go:incidents','purple')}
    ${card('Délai de fusion',duration(a.cycle),a.merged.length?`Médiane · ${a.merged.length} PR fusionnées`:'Aucune fusion observée','merge','sample:cycle','amber')}
  </div>`;
  return stats+`<div class="grid-pair"><section class="panel graph">${chart()}</section>
    <section class="panel mix">${donut()}</section></div>
    <div class="grid-pair lower"><section class="panel">${head('Régressions sur PR',tiny('Tout voir','go:incidents'))}${issueTable(a.issues.slice(0,5))}</section>
    <section class="panel goals">${head('Objectifs',tiny('Configurer','goals'))}${goalRows()}</section></div>
    ${branchStrip()}`;
}
function donut() {
  const {breakdown,merged}=report;
  if (!merged.length) return head('Types de changements')+empty('Aucune PR fusionnée sur cette période.');
  let offset=0;
  const rows=breakdown.filter(b=>b.items.length);
  const circles=rows.map(({type,items})=>{
    const f=percentage(items.length,merged.length);
    const gap=rows.length===1?0:Math.min(0.7,f/4);
    const result=`<circle cx="80" cy="80" r="66" pathLength="100" stroke="${colors[type]}" stroke-dasharray="${f-gap} ${100-f+gap}" stroke-dashoffset="${-offset}" fill="none" stroke-width="21" data-action="kind:${type}"><title>${kinds[type]} · ${pct(f)}</title></circle>`;
    offset+=f;
    return result;
  }).join('');
  return head('Types de changements')+`<div class="donut-wrap"><div class="ring"><svg viewBox="0 0 160 160" aria-hidden="true">${circles}</svg>
    <div><strong>${merged.length}</strong><span>PR fusionnées</span></div></div>
    <div class="legend">${rows.map(b=>`<button data-action="kind:${b.type}">${dot(b.type)}<span>${kinds[b.type]}</span><b>${b.items.length}</b><span>${pct(percentage(b.items.length,merged.length))}</span></button>`).join('')}</div></div>`;
}
function goalRows() {
  return `<div class="goal-list">${report.metrics.map(m=>`<button data-action="sample:${m.key}"><span>${icon(m.ok===true?'pass':m.ok===false?'warning':'info',17)}${({first:'Premier passage',cycle:'Délai de fusion',feedback:'Contrôle P90',recovery:'Retour au vert'})[m.key]}</span>${tag((m.min?'≥ ':'≤ ')+metricValue(m,m.goal),m.ok===true?'green':m.ok===false?'amber':'neutral')}</button>`).join('')}</div>`;
}
function issueTable(list) {
  if (!list.length) return empty('Aucun verdict rouge sur PR dans cette période.');
  return `<div class="issue-list">${list.map(e=>`<button class="issue" data-action="${openPR(e.pull)}">
    <span class="incident-symbol ${e.green?'green':'red'}">${icon(e.green?'recovery':'incidents',19)}</span>
    <span class="issue-name"><strong>${selected.length>1?esc(e.pull.repo.split('/')[1])+' ':''}PR #${e.pull.number}</strong> <span>${esc(e.pull.title)}</span></span>
    <span class="elapsed">${duration(e.duration)}</span>${e.green?tag('Résolu','green'):e.pull.closed?tag('Sans reprise','red'):tag('Ouvert','red')}${icon('right',16)}
    </button>`).join('')}</div>`;
}

function chartValues() {
  const {series}=state;
  if (series==='coverage') return report.coverage.map(p=>({p,at:p.sonar.at,val:p.sonar.coverage,gate:p.sonar.gate}));
  if (series==='cycle' || !report.durations.length && series==='duration' && report.merged.length) {
    return report.merged.map(p=>({p,at:p.merged,val:p.cycle}));
  }
  return report.durations.map(g=>({p:g.pull,at:g.at,val:g.duration,gate:g.gate}));
}
function chart() {
  const values=chartValues();
  const series=state.series==='duration' && !report.durations.length && report.merged.length ? 'cycle':state.series;
  const coverage=series==='coverage', cycle=series==='cycle';
  const names={duration:'Temps de feedback CI',coverage:'Couverture du nouveau code',cycle:'Délai de fusion'};
  const small={duration:'Durée du job jusqu’au verdict Sonar',coverage:'Dernier rapport Sonar de chaque PR',cycle:'De l’ouverture à la fusion'};
  const switcher=`<label class="select"><select aria-label="Indicateur du graphique" id="series">${Object.entries({duration:'Contrôle CI',coverage:'Couverture',cycle:'Fusion'}).map(([v,k])=>`<option value="${v}" ${v===series?'selected':''} ${v==='duration'&&!report.durations.length?'disabled':''}>${k}</option>`).join('')}</select>${icon('down',14)}</label>`;
  const intro=head(names[series],switcher,small[series]);
  if (!values.length) return intro+empty('Aucun relevé disponible. Choisis une autre série ou une période plus large.');
  const goal=targets[coverage?'coverage':cycle?'cycle':'feedback'];
  const highs=values.map(v=>v.val);
  const max=coverage?100:Math.max(...highs,goal);
  const min=coverage||cycle?0:Math.min(45,Math.floor(Math.min(...highs,goal)/15)*15);
  const step=coverage?25:Math.max(1,Math.ceil((max-min)/4/5)*5);
  const ceiling=min+step*4;
  const y=v=>100*(1-(v-min)/(ceiling-min));
  const x=i=>values.length===1?50:i*100/(values.length-1);
  const tick=v=>coverage?v+' %':v<60?v+' s':v<3600?Math.floor(v/60)+'′'+String(v%60).padStart(2,'0')+'″':duration(v);
  const fmt=v=>coverage?pct(v):duration(v);
  const path=values.map(({val},i)=>`${i?'L':'M'}${x(i).toFixed(3)},${y(val).toFixed(3)}`).join(' ');
  const dates=new Set(values.map(v=>dayOf(v.at)));
  const ticks=Array.from(new Set(Array.from({length:Math.min(values.length,6)},(_,i)=>Math.round(i*(values.length-1)/5))));
  const fill=`<svg class="plot" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#16ad8d" stop-opacity=".24"/><stop offset="1" stop-color="#16ad8d" stop-opacity=".015"/></linearGradient></defs>
    <path d="${path} L${x(values.length-1)},100 L${x(0)},100 Z" fill="url(#wash)"/>
    <path d="${path}" fill="none" stroke="#0c9d80" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6" vector-effect="non-scaling-stroke"/></svg>`;
  const guide=Array.from({length:5},(_,i)=>`<div class="gridline" style="top:${25*i}%"><span>${tick(ceiling-step*i)}</span></div>`).join('');
  const points=values.map((v,i)=>`<button aria-label="PR ${v.p.number} · ${when(v.at)} · ${fmt(v.val)}" data-action="${openPR(v.p)}" class="point ${v.gate==='fail'?'negative':''}" style="top:${y(v.val)}%;left:${x(i)}%;--hit:${100/values.length}%"><span class="tip ${x(i)>70?'end':x(i)<25?'start':''}"><b>PR #${v.p.number} · ${fmt(v.val)}</b>${when(v.at)}${v.gate?'<br>Gate '+(v.gate==='fail'?'rouge':'vert'):''}</span></button>`).join('');
  const labels=ticks.map(i=>`<span class="xlabel" style="left:${x(i)}%">${dates.size>2?dateText(values[i].at):clock(values[i].at,false)}</span>`).join('');
  return intro+`<div class="chart-space"><div class="chart-inner">${guide}${fill}
    <span class="goal-line" style="top:${y(goal)}%"></span>${points}${labels}</div></div>
    <div class="chart-key"><span><i></i>${values.length} ${cycle?'fusions':coverage?'rapports':'contrôles'}</span><span><i class="dashed"></i>Seuil ${fmt(goal)}</span>
    ${values.some(v=>v.gate==='fail')?'<span><i class="red-dot"></i>Gate rouge</span>':''}
    ${tiny('Détail',coverage?'sample:coverage':cycle?'sample:cycle':'sample:feedback')}</div>`;
}
function branchStrip() {
  if (!report.main.length) return '';
  const groups=selected.map(p=>{
    const rows=report.main.filter(m=>m.repo===p.repo);
    if (!rows.length) return '';
    return `<div class="strip-line"><strong>${icon('branch',16)}${esc(selected.length>1?p.repo:p.branch||'main')}</strong>
      <div class="strip">${rows.map(m=>`<button aria-label="${when(m.at)} · ${m.gate==='pass'?'Vert':m.gate==='fail'?'Rouge':'Sans verdict'}" title="${when(m.at)} · ${m.gate==='pass'?'Vert':m.gate==='fail'?'Rouge':'Sans verdict'}" data-action="run:${esc(m.repo)}:${m.id}:${m.attempt||1}" class="${m.gate==='pass'?'ok':m.gate==='fail'?'bad':''}"></button>`).join('')}</div></div>`;
  }).join('');
  return `<section class="panel branch-card">${head('Historique de la branche principale',tiny('Voir les analyses','runs'))}${groups}
    <div class="strip-caption">${report.known.filter(m=>m.gate==='pass').length} verts · ${report.known.filter(m=>m.gate==='fail').length} rouges · ${report.main.length-report.known.length} sans verdict</div>
    ${report.conflicts.length?`<div class="notice">${icon('warning',19)}<div><strong>${report.conflicts.length} workflows réussis malgré un Quality Gate rouge</strong>
    <p>Le statut final de GitHub Actions masque le verdict du scanner. Vérifier la propagation de l’échec dans la chaîne CI.</p></div>${tiny('Examiner','conflicts')}</div>`:''}</section>`;
}
function panel(text,body,extra='',subtitle='') {
  return `<section class="panel">${head(text,extra,subtitle)}<div class="pad">${body}</div></section>`;
}
function table(headers,rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function prLabel(p) {return (selected.length>1?esc(p.repo.split('/')[1])+' ':'')+'#'+p.number;}
function prButton(p) {return tiny(prLabel(p),openPR(p));}
function metricValue(m,value=m.value) {return m.unit==='%'?pct(value):duration(value);}
function formatMeasure(k,v) {return k==='coverage'||k==='duplicated_lines_density'?pct(v):number(v);}
const measureNames={coverage:'Couverture',duplicated_lines_density:'Duplication',bugs:'Bugs',code_smells:'Code smells',vulnerabilities:'Vulnérabilités'};
function quality() {
  const a=report;
  const changes=a.mainEpisodes.map(e=>`<p>${esc(e.red.repo)} · ${when(e.red.at)} · ${e.failures.length} verdicts rouges successifs · ${e.green?'Retour au vert en '+duration(e.duration):'Retour au vert non observé'}</p>`).join('');
  const misses=a.main.filter(m=>m.unresolvedPaths>0);
  const warnings=misses.length?`<div class="notice">${icon('info')}<div><strong>Import de couverture à vérifier</strong><p>Le scanner signale des chemins non résolus sur ${misses.length} analyses. Dernier relevé concerné · ${number(misses.at(-1).unresolvedPaths)} chemins. L’impact exact sur la couverture reste inconnu.</p>${link(runUrl(misses.at(-1),misses.at(-1)),'Journal du scanner')}</div></div>`:'';
  const readings=a.measures;
  const api=a.branchLast.filter(x=>x.url).map(x=>`<p>${esc(x.repo)} · ${gateTag(x.gate)} · ${link(x.url,'SonarQube')} · ${when(x.at)}</p>`).join('');
  const runs=new Map(a.main.map(m=>[m.repo+'@'+m.sha,m]));
  const compared=readings.filter(m=>m.sha&&m.gate&&runs.get(m.repo+'@'+m.sha)?.gate);
  const matches=compared.filter(m=>runs.get(m.repo+'@'+m.sha).gate===m.gate);
  const proof=compared.length?`<p class="note">Sur ${compared.length} analyses rapprochées par commit, ${matches.length} donnent le même état dans l’API Sonar et le journal du scanner. Le statut du workflow GitHub est indiqué séparément.</p>`:'';
  const history=readings.length ? proof+(selected.length===1?coverageTrace(readings,selected[0].policy?.coverage||policyDefaults.coverage):'')+
    table(['Date','Dépôt','Commit','API Sonar','Journal','GitHub',...Object.values(measureNames),'Source'],[...readings].reverse().map(m=>{
      const run=m.sha&&runs.get(m.repo+'@'+m.sha);
      return `<tr><td>${when(m.at)}</td><td>${esc(m.repo)}</td><td>${commitEvidence(m.repo,m)}</td><td>${m.gate?gateTag(m.gate)+' '+link(m.gateUrl,'API'):'—'}</td>
        <td>${run?gateTag(run.gate):'—'}</td><td>${run?link(runUrl(run,run),run.result||'Run'):'—'}</td>
        ${Object.keys(measureNames).map(k=>`<td>${formatMeasure(k,m[k])}</td>`).join('')}<td>${link(m.url,'Sonar')}</td></tr>`;
    })) :
    empty('Aucune série de mesures globales fournie. L’API SonarQube peut fournir la couverture, la duplication et les problèmes du projet.');
  return (api?panel('Verdict SonarQube',api):'')+(branchStrip() || (api?'':panel('Branche principale',empty('Aucun relevé de branche sur ce périmètre.'))))+
    (changes||warnings?panel('Épisodes sur la branche principale',changes+warnings):'')+
    panel('Mesures du projet',history,tiny('Sources','go:sources'))+
    panel('Nouveau code des PR',coverageTable(a.coverage),tiny('Seuils','goals'),'Les valeurs à 0 % sont conservées telles que publiées. Le nombre de lignes à couvrir est inconnu.')+
    panel('Comportements observés',cohorts());
}
function coverageTable(rows) {
  if (!rows.length) return empty('Aucun rapport de couverture Sonar publié sur les PR de la période.');
  return table(['PR','Rapport','Gate','Couverture','Duplication','Nouveaux problèmes','Source'],[...rows].reverse().map(p=>`<tr><td>${prButton(p)}</td><td>${when(p.sonar.at)}</td><td>${gateTag(p.sonar.gate)}</td><td>${pct(p.sonar.coverage)}</td><td>${pct(p.sonar.duplication)}</td><td>${number(p.sonar.issues)}</td><td>${link(p.sonar.url,'Sonar')}</td></tr>`));
}
function cohorts() {
  const rows=report.merged;
  const groups=[['Avec verdict Sonar sur PR',p=>p.verdicts.length>0,'checked'],['Sans verdict observé',p=>!p.verdicts.length,'unchecked'],
    ['Fichiers de test modifiés',p=>p.tests?.length,'tests'],['Aucun fichier de test modifié',p=>p.tests?.length===0,'notests']];
  return table(['PR fusionnées','Effectif','Cycle médian','P90','Épisodes rouges'],groups.map(([name,filter,key])=>{
    const list=rows.filter(filter);
    const cycles=list.map(p=>p.cycle);
    const reds=report.issues.filter(e=>list.includes(e.pull)).length;
    return `<tr><td>${tiny(name,'cohort:'+key)}</td><td>${list.length}</td><td>${duration(quantile(cycles))}</td><td>${duration(quantile(cycles,.9))}</td><td>${list.some(p=>p.verdicts.length)?reds:'—'}</td></tr>`;
  }))+`<p class="note">Les deux découpages se recoupent. Une modification de test n’établit ni son exécution ni son efficacité. Comparer à périmètre constant avant d’attribuer un effet à une pratique.</p>`;
}
function incidents() {
  const a=report;
  const {timely,eligible,pending}=a.recoverySla;
  const next=a.recovered.filter(e=>e.next);
  const repeat=a.recovered.filter(e=>e.same);
  const held=a.recovered.filter(e=>e.beforeMerge);
  return `<div class="kpis">${card('Épisodes rouges',a.issues.length,a.unclosed.length+' sans retour observé','incidents','sample:recovery','red')}
    ${card('Dans le délai',eligible?timely.length+' / '+eligible:'—','Seuil inclus · '+duration(targets.recovery),'clock','goals','blue')}
    ${card('Au commit suivant',next.length+' / '+a.recovered.length,'Parent Git direct confirmé','branch','sample:recovery','purple')}
    ${card('Avant fusion',held.length+' / '+a.issues.length,'Retour au vert puis fusion','quality','sample:recovery')}</div>
    <section class="panel">${head('Du premier rouge au prochain vert',tiny('Règles de calcul','go:help'),'Les échecs consécutifs d’une même PR forment un épisode.')}${issueTable(a.issues)}</section>
    ${pending.length?`<p>Le délai court encore pour ${pending.length} épisode(s). Ils restent hors du calcul « Dans le délai » jusqu’à leur reprise ou leur échéance.</p>`:''}
    ${a.activeBefore.length?`<section class="panel">${head('Déjà ouverts avant la période')}${issueTable(a.activeBefore)}</section>`:''}
    ${recoverySpans(a.recovered)}
    ${panel('Points à examiner',`<p>${repeat.length} retour(s) au vert sur le même SHA. Ces relances ne prouvent pas qu’un changement du code a résolu le problème.</p>
    ${a.unclosed.filter(e=>e.pull.sonar?.gate==='fail' && e.pull.sonar.coverage<targets.coverage).map(e=>`<p>${prButton(e.pull)} · Couverture du nouveau code de ${pct(e.pull.sonar.coverage)}, sous le repère de ${pct(targets.coverage)}. Vérifier les lignes à couvrir et l’import du rapport avant d’ajouter des tests. ${link(e.pull.sonar.url,'Condition Sonar')}</p>`).join('')}
    <p>${a.unclosed.length? 'Pour chaque épisode sans retour au vert, ouvrir le dernier contrôle et examiner la condition bloquante.':'Aucun épisode en attente parmi ceux commencés dans la période.'}</p>
    <p>${a.recovered.length<5?'Moins de cinq reprises mesurées. Examiner les cas un par un avant de généraliser.':''}</p>`)}
    ${panel('Comportements observés',cohorts())}`;
}
function recoverySpans(recovered) {
  const items=recovered.filter(e=>e.timing && e.duration>0);
  if (!items.length) return '';
  const rows=items.map(e=>{
    const part=percentage(e.timing.wait,e.duration);
    return `<tr><td>${prButton(e.pull)}</td><td>${duration(e.timing.wait)}</td><td>${duration(e.timing.scan)}</td>
      <td><div class="split-time" role="img" aria-label="${pct(part)} avant le job"><span style="width:${part}%"></span></div></td><td>${duration(e.duration)}</td></tr>`;
  });
  return panel('Où passe le temps de reprise ?',table(['PR','Avant le job vert','Contrôle','Répartition','Total'],rows)+
    '<p class="note">Le segment bleu comprend les modifications, les attentes et les éventuels essais intermédiaires. Le segment vert mesure le dernier job jusqu’au verdict. Les horodatages seuls ne permettent pas d’isoler le temps de travail humain.</p>');
}

function filterRows() {
  return report.pulls.filter(p=>(state.kind==='all'||p.type===state.kind)
    && (state.status==='all' || (state.status==='merged' && report.merged.includes(p)) || (state.status==='open' && !p.closed)
      || (state.status==='closed' && p.closed && !p.merged) || (state.status==='failed' && p.verdicts.some(v=>v.gate==='fail')))
    && (state.inspection==='all'||(state.inspection==='tests'&&p.tests?.length)||(state.inspection==='notests'&&p.tests?.length===0)
      || (state.inspection==='missing'&&report.merged.includes(p)&&!p.verdicts.some(c=>c.sha===p.sha))
      || (state.inspection==='checked'&&p.verdicts.length)||(state.inspection==='unchecked'&&!p.verdicts.length)))
    .filter(p=>(p.title+' #'+p.number+' '+p.repo).toLowerCase().includes(state.search.toLowerCase()))
    .sort((a,b)=>stamp(b.created)-stamp(a.created));
}
function selectFilter(id,options,label) {
  return `<label class="select"><select id="${id}" aria-label="${label}">${Object.entries(options).map(([v,name])=>`<option value="${v}" ${state[id]===v?'selected':''}>${name}</option>`).join('')}</select>${icon('down',14)}</label>`;
}
function changes() {
  const summary=table(['Type de changement','Fusions','Cycle médian','PR contrôlées','Vert au 1er passage'],report.breakdown.filter(b=>b.items.length).map(b=>`<tr><td>${dot(b.type)}${tiny(kinds[b.type],'kind:'+b.type)}</td><td>${b.items.length}</td><td>${duration(b.cycle)}</td><td>${b.checked.length}</td><td>${pct(b.pass)}</td></tr>`));
  return panel('Flux des changements',report.merged.length?summary:empty('Aucune fusion sur cette période.'),'','Catégories des PR fusionnées. Le volume décrit la répartition du travail.')+
    `<section class="panel">${head('Pull requests',tiny('Effacer les filtres','clear'))}
    <div class="filters"><label class="search">${icon('search',17)}<input id="query" type="search" placeholder="Titre, dépôt, #PR" aria-label="Rechercher une PR" value="${esc(state.search)}"></label>
    ${selectFilter('kind',{all:'Tous les types',...kinds},'Type de changement')}
    ${selectFilter('status',{all:'Tous les états',merged:'Fusionnées',open:'Ouvertes',closed:'Fermées',failed:'Gate rouge observé'},'État de la PR')}
    ${selectFilter('inspection',{all:'Tous les contrôles',checked:'Avec verdict',unchecked:'Sans verdict',missing:'Fusion sans verdict final',tests:'Tests modifiés',notests:'Tests inchangés'},'Contrôle ou test')}</div>
    <div id="results">${changeTable()}</div></section>`;
}
function changeTable() {
  const items=filterRows();
  const subset=items.slice(state.offset,state.offset+20);
  if (!items.length) return empty('Aucune PR ne correspond aux filtres.');
  return table(['PR','Changement','Type','État','Délai','Dernier gate'],subset.map(p=>`<tr><td>${prButton(p)}</td><td class="wide">${tiny(esc(p.title),openPR(p))}</td><td>${dot(p.type)}${kinds[p.type]}</td>
    <td>${p.merged?'Fusionnée':p.closed?'Fermée':'Ouverte'}</td><td>${duration(p.cycle)}</td><td>${gateTag(p.latest?.gate)}</td></tr>`))+
    `<div class="pager">${state.offset+1} – ${state.offset+subset.length} sur ${items.length}
    ${state.offset?tiny('Précédent','prev'):''}${state.offset+20<items.length?tiny('Suivant','next'):''}</div>`;
}
function objectives() {
  const n=report.metrics.filter(m=>m.ok!=null).length;
  const previousPeriod=period(shiftDay(span.dates[0],-span.days),shiftDay(span.dates[0],-1));
  const previous=analyze(selected,{...previousPeriod,goals:targets});
  const rows=report.metrics.map((m,i)=>{
    const prior=previous.metrics[i];
    const delta=m.gap===null?'—':(m.gap>0?'+':m.gap<0?'−':'')+(m.min?number(Math.abs(m.gap))+' pt':duration(Math.abs(m.gap)));
    return `<tr><td>${tiny(m.name,'sample:'+m.key)}</td><td>${metricValue(prior)}</td><td><strong>${metricValue(m)}</strong></td><td>${m.min?'≥':'≤'} ${metricValue(m,m.goal)}</td><td>${delta}</td><td>${m.n}</td><td>${m.ok==null?tag('Non mesuré'):m.ok?tag('Atteint','green','pass'):tag('À améliorer','amber')}</td></tr>`;
  });
  const trends=report.metrics.map(m=>{
    const values=samplePoints(m.key);
    const chunks=[];
    const width=Math.max(1,Math.ceil(values.length/6));
    for (let i=0;i<values.length;i+=width) {
      const bucket=values.slice(i,i+width);
      const series=bucket.map(v=>v.value);
      const value=m.min ? percentage(series.filter(Boolean).length,series.length) : quantile(series,m.key==='feedback'?.9:.5);
      const ok=m.min ? value>=m.goal : value<=m.goal;
      chunks.push(`<div><span class="${ok?'good-text':'attention'}">${metricValue(m,value)}</span><small>${when(bucket.at(-1).at)} · n = ${series.length}</small></div>`);
    }
    return chunks.length ? `<section class="trend"><h3>${m.name}</h3><div>${chunks.join('')}</div></section>` : '';
  });
  const title=n ? report.metrics.filter(m=>m.ok).length+' sur '+n+' objectifs atteints' : 'Aucun objectif mesurable';
  return panel(title,table(['Indicateur','Précédent','Actuel','Cible','Écart','n','État'],rows)+
    `<p class="note">« Précédent » couvre les ${span.days} jours précédant la sélection. Écart = valeur actuelle moins cible. Pour les durées, un écart négatif est favorable.</p>
    <p class="note">${report.unclosed.length} épisode(s) sans retour au vert, exclus de la médiane. Les seuils de départ sont des hypothèses de démonstration modifiables.</p>`)+
    panel('Progression chronologique',trends.join('')||empty('Aucune série disponible.'),'','Groupes successifs de taille comparable, avec l’heure de fin et l’effectif. La cible actuelle s’applique à tous les groupes.');
}
function samplePoints(key) {
  if (key==='first') return report.first.map(g=>({p:g.pull,at:g.at,value:g.gate==='pass',check:g}));
  if (key==='cycle') return report.merged.map(p=>({p,at:p.merged,value:p.cycle}));
  if (key==='feedback') return report.durations.map(g=>({p:g.pull,at:g.at,value:g.duration,check:g}));
  return report.recovered.map(e=>({p:e.pull,at:e.green.at,value:e.duration,check:e.green})).sort(chronological);
}
function delivery() {
  if (selected.length>1) return panel('Mesures DORA par service',`<p>Choisissez le dépôt du service à analyser pour conserver un périmètre de déploiement cohérent.</p>${action('Choisir un dépôt','project','repo')}`);
  const d=report.production;
  const rows=[['Fréquence de déploiement',d.frequency==null?'—':number(d.frequency,3)+' / jour',d.deployments.length,'Déploiements observés sur '+d.days+' jour(s) de suivi.'],
    ['Délai de livraison',duration(d.lead),d.leads.length,'Médiane entre le commit et sa première mise en production déclarée.'],
    ['Rétablissement après échec',duration(d.restore),d.restores.length,'Médiane entre un déploiement en échec et le rétablissement du service.'],
    ['Taux d’échec',pct(d.failure),d.knownFailure.length,'Déploiements nécessitant une intervention immédiate parmi ceux qualifiés.'],
    ['Taux de reprise',pct(d.rework),d.knownRework.length,'Déploiements imprévus consécutifs à un incident parmi ceux qualifiés.']];
  return panel('Livraison en production',(!d.deployments.length?`<div class="notice">${icon('info')}<div><strong>Déploiements de production non observés</strong><p>Les fusions GitHub et les aperçus de PR ne suffisent pas à mesurer la livraison. Connectez le journal de production du service pour activer ces calculs.</p></div></div>`:'')+
    (selected[0].productionNote?'<p class="note">'+esc(selected[0].productionNote)+'</p>':'')+
    table(['Métrique DORA','Valeur','n','Définition'],rows.map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join('')}</tr>`)),link('https://dora.dev/guides/dora-metrics/','DORA'))+
    (d.deployments.length?panel('Événements de production',table(['Déploiement','Date','Échec','Reprise','Rétablissement','Commits livrés'],d.deployments.map(v=>`<tr><td>${link(v.url,v.id)}</td><td>${when(v.at)}</td><td>${yesNo(v.failed)}</td><td>${yesNo(v.rework)}</td><td>${v.restoredAt?when(v.restoredAt):'—'}</td><td>${(v.commits||[]).map(c=>link('https://github.com/'+v.repo+'/commit/'+c.sha,c.sha.slice(0,7))).join(' ')}</td></tr>`))):
    panel('Brancher le journal de livraison',`<p>Renseignez <code>productionFile</code> par dépôt dans la configuration du collecteur. Le fichier JSON décrit chaque livraison, sa source, les commits livrés, les interventions et les éventuels rétablissements. Le format est détaillé dans le README.</p>`));
}
function yesNo(v) {return v==null?'—':v?'Oui':'Non';}
function sources() {
  return data.projects.map(project=>{
    const checks=project.pulls.flatMap(p=>p.checks);
    const s=project.stats;
    return panel(esc(project.repo),`<p>${esc(project.scope)}</p>
      <dl class="facts"><dt>Équipe ou périmètre</dt><dd>${esc(project.team)}</dd><dt>Pull requests</dt><dd>${project.pulls.length}</dd>
      <dt>Exécutions sur PR</dt><dd>${checks.length||'Non collectées'}</dd>
      <dt>Verdicts explicites sur PR</dt><dd>${checks.filter(c=>['pass','fail'].includes(c.gate)).length||'Non observés'}</dd>
      <dt>Rapports Sonar sur PR</dt><dd>${project.pulls.filter(p=>p.sonar).length||'Non observés'}</dd>
      <dt>Analyses de branche</dt><dd>${project.main.length||'Non observées'}</dd>
      <dt>Historique SonarQube API</dt><dd>${project.measures.length||'Non collecté'}</dd>
      <dt>Déploiements de production</dt><dd>${project.deployments.length||'Non renseignés'}</dd></dl>
      ${s?`<p>Exécutions sans PR certaine · ${number(s.unmatched)}. Journaux expirés · ${number(s.expiredLogs)}. Jobs introuvables · ${number(s.missingJobs)}. Verdicts manquants · ${number(s.missingVerdicts)}. Historiques de commits à vérifier · ${number(s.truncatedCommits||0)}.</p>`:''}
      ${link('https://github.com/'+project.repo,'Voir le dépôt') }`,tiny('Sélectionner','repo:'+project.repo),'Instantané complet du '+when(data.capturedAt));
  }).join('')+panel('Actualisation et export',`<p>Les données affichées sont un instantané. Le collecteur Node lit GitHub Actions et les mesures SonarQube. Les identifiants sont fournis au collecteur par variables d’environnement.</p>
    <p>Pour ouvrir un autre instantané, importez le JSON produit par le collecteur. Sa lecture reste locale à cet onglet. Le serveur local expose <code>/metrics</code> pour Prometheus et Grafana.</p>
    <div class="actions">${action('Télécharger le JSON','json','export')}${data!==original?action('Rouvrir les données initiales','restore','recovery'):''}</div>`);
}
function method() {
  return panel('Lire les indicateurs',`<h3>Périmètre et dates</h3><p>Les calculs portent sur les événements de la période, en heure de Paris. Les fusions sont datées à la fusion, les premiers passages au premier verdict connu, les régressions au premier rouge et les durées de contrôle au verdict. La fin de période coupe l’historique. Une PR ouverte peut rester sans verdict.</p>
  <h3>Qualité et réaction</h3><p>Le dernier verdict de la branche décrit son état observé. Un job réussi peut contenir un gate rouge. Les statuts GitHub seuls, les annulations et les verdicts manquants ne valent ni succès ni échec Sonar. Le premier passage est le premier verdict explicite observé sur chaque PR.</p>
  <p>Un épisode commence au premier rouge et se termine au vert suivant dans la même PR, avant sa clôture ou sa fusion. Un second rouge prolonge l’épisode. « Au commit suivant » exige que le SHA vert ait pour unique parent le SHA du premier rouge. Une relance sur le même SHA est identifiée séparément.</p>
  <h3>Temps et échantillons</h3><p>Le temps de feedback va du début du job au verdict du scanner. Le cycle de fusion va de l’ouverture de la PR à sa fusion, toutes branches cibles confondues. Médiane et P90 utilisent une interpolation linéaire entre rangs voisins. Les durées absentes sont exclues. Les points des graphiques sont espacés par observation.</p>
  <p>La couverture concerne le nouveau code de chaque PR. Des rapports de documentation affichent 0 %. Sans dénominateurs, ces valeurs ne permettent pas de calculer la couverture globale du projet.</p>`)+
  panel('Décider en équipe',`<h3>Toyota Production System</h3><p>Rendre l’anomalie visible, contrôler la reprise avant fusion, puis vérifier si elle se reproduit. Examiner d’abord les signaux contradictoires. ${link('https://global.toyota/en/company/vision-and-philosophy/production-system/','Toyota Production System')}</p>
  <h3>SPACE et DORA</h3><p>La répartition des changements décrit le travail. La qualité, le flux et les reprises apportent des perspectives complémentaires. La satisfaction et la collaboration nécessitent d’autres observations. Les cinq mesures de livraison reposent sur des événements de production par service.</p>
  <p>${link('https://www.microsoft.com/en-us/research/publication/the-space-of-developer-productivity-theres-more-to-it-than-you-think/','SPACE')} · ${link('https://dora.dev/guides/dora-metrics/','DORA')}</p>
  <h3>TestHunch</h3><p>Comme dans TestHunch, les relances et le temps de détection sont examinés séparément. La chronologie du scanner ne permet pas de déduire quel test a détecté une régression. ${link('https://github.com/amazing-source/testhunch','TestHunch')}</p>`);
}

const modal=element('modal');
function dialog(title,content,wide=false) {
  modal.className=wide?'wide-modal':'';
  modal.innerHTML=`<div class="modal-top"><h2 id="modalTitle">${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Fermer">${icon('close',22)}</button></div><div class="modal-content">${content}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
  modal.querySelector('button').focus({preventScroll:true});
}
function showPull(repo,n) {
  const project=data.projects.find(p=>p.repo===repo);
  const p=report.pulls.find(p=>p.repo===repo&&p.number===n) || analyze([project],{to:span.to}).pulls.find(x=>x.number===n);
  if (!p) return notify('PR absente de cette sélection.');
  const dates=[];
  const event=(at,title,body,style='')=>dates.push({at,title,body,style});
  event(p.created,'Ouverture de la PR',esc(p.base?'Branche cible · '+p.base:'GitHub'));
  const checkLink=c=>link(runUrl(p,c),c.job?'Journal du job':'Exécution GitHub');
  for (const rev of p.revisions||[]) {
    if (rev.at && stamp(rev.at)<=span.to) event(rev.at,'Commit '+esc(rev.sha.slice(0,7)),link('https://github.com/'+repo+'/commit/'+rev.sha,'Voir les modifications'));
  }
  for (const c of p.checks.filter(c=>c.at)) {
    const verdict=c.gate==='pass'?'Quality Gate au vert':c.gate==='fail'?'Quality Gate rouge':esc(c.workflow)+' · '+esc(c.result || 'sans conclusion');
    const info=`${esc(c.sha?.slice(0,7))} · ${checkLink(c)}${c.gate&&c.start?' · '+duration(seconds(c.start,c.at)):''}${c.archived?' · Archivé':''}`;
    event(c.at,verdict,info,c.gate||'');
  }
  if (p.report) event(p.report.at,'Valeur signalée par l’auteur',`Couverture initiale déclarée · ${pct(p.report.coverage)} · ${link(p.report.url,'Commentaire')}`);
  if (p.sonar) event(p.sonar.at,'Rapport SonarQube Cloud',`Couverture du nouveau code · ${pct(p.sonar.coverage)} · ${link(p.sonar.url,'Rapport')}`);
  if (p.closed) event(p.merged||p.closed,p.merged?'Fusion':'Clôture sans fusion',p.merged?`Délai · ${duration(p.cycle)}`:'');
  for (const c of project.main.filter(c=>c.number===n&&stamp(c.at)<=span.to)) {
    event(c.at,'Branche principale · '+(c.gate==='pass'?'vert':c.gate==='fail'?'rouge':'sans verdict'),checkLink(c),c.gate);
  }
  const incidents=episodes(p.verdicts,p,span.to);
  const result=incidents.map(e=>`<div class="result ${e.green?'positive':'negative-box'}">
    <strong>${e.green?'Retour au vert en '+duration(e.duration):'Retour au vert non observé'}</strong>
    <p>${e.failures.length} ${e.failures.length>1?'verdicts rouges':'verdict rouge'}${e.green? ' · '+(e.same?'Relance sur le même SHA':e.next?'Au commit suivant':e.next===false?'Plusieurs commits':'Parent direct non vérifié')+' · '+(e.duration<=targets.recovery?'Dans le délai':'Hors délai')+' de '+duration(targets.recovery):''}</p>
    ${e.timing?`<p>${duration(e.timing.wait)} avant le job vert et ${duration(e.timing.scan)} de contrôle.</p>`:''}
    ${e.green&&p.merged?`<p>Validation ${duration(seconds(e.green.at,p.merged))} avant fusion.</p>`:''}</div>`).join('');
  const missing=p.checks.filter(c=>!c.at);
  const timeline=dates.sort(chronological).map(e=>`<li class="${e.style}"><time>${when(e.at)}</time><strong>${e.title}</strong><span>${e.body}</span></li>`).join('');
  dialog('PR #'+n+' · '+repo.split('/')[1],`<h3 class="pr-title">${esc(p.title)}</h3>
    <p class="meta">${dot(p.type)}${kinds[p.type]} · ${esc(p.reason)} · ${link(prUrl(p),'GitHub')}</p>${result}
    ${p.report&&p.sonar?`<p class="note">Le délai repose sur les deux journaux du scanner. ${p.repo==='amazing-source/nuit-de-l-info'&&p.number===89?'Les contrôles Sonar publiés sur GitHub confirment les deux valeurs de couverture. '+link('https://github.com/'+repo+'/runs/144830486522','Rouge')+' · '+link('https://github.com/'+repo+'/runs/144833261003','Vert'):'La valeur initiale est déclarée par l’auteur et la valeur finale provient du robot Sonar.'}</p>`:''}
    <h3>Chronologie · Paris</h3><ol class="timeline">${timeline}</ol>
    ${p.tests?`<details><summary>Fichiers de test modifiés (${p.tests.length})</summary>${p.tests.map(t=>`<p><code>${esc(t)}</code></p>`).join('')}${link(prUrl(p)+'/files','Diff de la PR')}</details>`:''}
    ${missing.length?`<details><summary>Autres exécutions sans horodatage (${missing.length})</summary>${missing.map(c=>`<p>${esc(c.workflow)} · ${esc(c.result)} · ${esc(c.sha.slice(0,7))} · ${checkLink(c)}</p>`).join('')}</details>`:''}`);
}
function showRuns(rows) {
  dialog('Analyses de branche · '+rows.length,table(['Date · Paris','PR','GitHub Actions','Quality Gate','Journal'],[...rows].reverse().map(c=>`<tr>
    <td>${when(c.at)}</td><td>${c.number?prButton(c):'—'}</td><td>${esc(c.result)}</td><td>${gateTag(c.gate)}</td><td>${link(runUrl(c,c),'Job '+(c.job||c.id))}</td></tr>`)),true);
}
function showSample(key) {
  if (key==='coverage') return dialog('Couverture par PR',coverageTable(report.coverage),true);
  const m=report.metrics.find(m=>m.key===key);
  const samples=samplePoints(key);
  const notes={first:'Premier verdict Sonar connu par PR. Les PR sans verdict sont exclues.',
    feedback:'Du démarrage du job au verdict du scanner. Le P90 est calculé par interpolation linéaire.',
    cycle:'Temps écoulé entre ouverture et fusion de chaque PR.',
    recovery:'Du premier rouge au prochain vert sur la même PR. '+report.unclosed.length+' épisode(s) sans retour au vert exclus de la médiane.'};
  dialog(m.name+' · '+metricValue(m),`<p>${notes[key]}</p>${samples.length?table(['PR','Date · Paris','Valeur','Source'],samples.reverse().map(s=>`<tr>
    <td>${prButton(s.p)}</td><td>${when(s.at)}</td><td>${m.min?gateTag(s.check.gate):duration(s.value)}</td>
    <td>${s.check?link(runUrl(s.p,s.check),'Journal'):link(prUrl(s.p),'GitHub')}</td></tr>`)):empty('Aucun échantillon exploitable pour cet indicateur.')}`,true);
}
function showProjects() {
  const teams=Array.from(new Set(data.projects.map(p=>p.team)));
  dialog('Équipes et dépôts',teams.map(t=>{
    const candidates=data.projects.filter(p=>p.team===t);
    return `<h3>${esc(t)}</h3>${candidates.length>1?action('Tous les dépôts','team:'+t,'users','choice'):''}${candidates.map(p=>action(esc(p.repo)+(state.repo===p.repo?icon('check'):''),'repo:'+p.repo,'repo','choice')).join('')}`;
  }).join('')+action('Importer un instantané','upload','upload','choice'));
}
function showDates() {
  const [begin,end]=span.dates;
  const max=dayOf(data.capturedAt);
  dialog('Période d’analyse',`<form id="period-form"><div class="field-pair">
    <label>Du<input name="from" type="date" required value="${begin}" max="${max}"></label>
    <label>Au inclus<input name="to" type="date" required value="${end}" max="${max}"></label></div>
    <p>Heure de Paris. Les résultats s’arrêtent au dernier jour sélectionné.</p>
    <div class="actions">${tiny('Tout l’historique','period:all')}${tiny('Dernier jour observé','period:last')}<button class="button primary">Appliquer</button></div></form>`);
}
function showGoals() {
  const fields={first:['Réussite au premier passage','%',1],feedback:['Durée du contrôle · P90','s',1],recovery:['Retour au vert · médiane','min',60],cycle:['Délai de fusion · médiane','min',60],coverage:['Repère de couverture par PR','%',1]};
  dialog('Configurer les objectifs',`<p>Ces seuils s’appliquent à ${esc(state.repo||state.team)} dans ce navigateur. Les seuils de la CI restent définis dans SonarQube.</p>
    <form id="goals-form">${Object.entries(fields).map(([k,[name,unit,factor]])=>`<label class="goal-field"><span>${name} (${unit})</span><input type="number" step="any" min="0.01" max="${unit==='%'?100:100000}" required name="${k}" value="${targets[k]/factor}"></label>`).join('')}
    <div class="actions">${tiny('Réinitialiser','reset-goals')}<button class="button primary">Enregistrer</button></div></form>`);
}
function download(name,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download=name;anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function csv(rows,name='andon-'+span.dates.join('_')+'.csv') {
  const encoded=rows.map(row=>row.map(cell=>{
    let s=String(cell??'');
    if (/^\s*[=+@-]/.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }).join(';')).join('\r\n');
  download(name,'\uFEFF'+encoded,'text/csv;charset=utf-8');
}
function exportMenu() {
  dialog('Exporter les données',`<p>${esc(state.repo||state.team)} · ${labelRange(...span.dates)}</p>
    ${action('Indicateurs et objectifs · CSV','metrics','targets','choice')}
    ${action('PR de la sélection · CSV','csv','changes','choice')}
    ${action('Verdicts et liens sources · CSV','events','quality','choice')}
    ${action('Instantané complet · JSON · tous les dépôts','json','sources','choice')}`);
}
function handle(job) {
  const [cmd,arg,n,attempt]=job.split(':');
  if(fleetAction(cmd,arg,n))return;
  if (contestAction(cmd,arg,n)) return;
  if (cmd==='menu') { document.body.classList.toggle('menu-open');return; }
  if (cmd==='pr') return showPull(arg,Number(n));
  if (cmd==='sample') return showSample(arg);
  if (cmd==='conflicts') return showRuns(report.conflicts);
  if (cmd==='runs') return showRuns(report.main);
  if (cmd==='run') return showRuns(report.main.filter(m=>m.repo===arg&&String(m.id)===n&&String(m.attempt||1)===attempt));
  if (cmd==='dates') return showDates();
  if (cmd==='project') return showProjects();
  if (cmd==='goals') return showGoals();
  if (cmd==='export') return exportMenu();
  modal.close();
  switch(cmd) {
    case 'go': return navigate(arg);
    case 'kind': case 'cohort':
      navigate('changes'); state.status='merged';
      if (cmd==='kind') state.kind=arg;
      else state.inspection=arg;
      render();element('query').scrollIntoView({block:'center'});return;
    case 'prev': case 'next':
      state.offset+=cmd==='next'?20:-20;
      element('results').innerHTML=changeTable();element('query').scrollIntoView({block:'center'});return;
    case 'repo': case 'team':
      state.repo=cmd==='repo'?arg:null;
      state.team=state.repo?data.projects.find(p=>p.repo===arg).team:job.slice(5);
      state.range=null;state.series='duration';compute();return navigate('overview');
    case 'clear': return navigate('changes');
    case 'period': {
      const end=bounds(selected,data.capturedAt)[1];
      state.range=arg==='all'?null:[end,end];
      state.offset=0;compute();render();return;
    }
    case 'reset-goals':
      try {localStorage.removeItem(storageKey());} catch {}
      compute();render();return notify('Objectifs réinitialisés.');
    case 'json': return download('andon-snapshot.json',JSON.stringify(data,null,2),'application/json');
    case 'metrics': return csv([['Périmètre','Début','Fin','Indicateur','Unité','Valeur','Cible','Effectif'],...report.metrics.map(m=>[state.repo||state.team,...span.dates,m.name,m.unit,m.value,m.goal,m.n])]);
    case 'events':return csv([['Dépôt','PR','Portée','Date UTC','SHA','GitHub','Sonar','Source'],
      ...report.gates.map(c=>[c.pull.repo,c.pull.number,'PR',c.at,c.sha,c.result,c.gate,runUrl(c.pull,c)]),
      ...report.main.map(c=>[c.repo,c.number,'Branche',c.at,c.sha,c.result,c.gate,runUrl(c,c)])]);
    case 'csv':return csv([['Dépôt','PR','Titre','Type','Qualification','Ouverture','Fusion','Cycle (s)','Source'],
      ...(state.page==='changes'?filterRows():report.pulls).map(p=>[p.repo,p.number,p.title,kinds[p.type],p.reason,p.created,p.merged,p.cycle,prUrl(p)])]);
    case 'upload':return element('upload').click();
    case 'restore':data=original;reset();return navigate('portfolio');
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]');
  if (button) handle(button.dataset.action);
  if (e.target===modal) {
    const rect=modal.getBoundingClientRect();
    if (e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) modal.close();
  }
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape') document.body.classList.remove('menu-open'); });
document.addEventListener('change',e=>{
  const key=e.target.id;
  if(['fleetStatus','fleetTeam','fleetSignal','fleetCriticality','fleetStack'].includes(key)){
    state[key]=e.target.value;
    element('fleetResults').innerHTML=fleetRows();return;
  }
  if (['series','kind','status','inspection'].includes(key)) {
    state[key]=e.target.value;
    state.offset=0;
    render();element(key).focus({preventScroll:true});
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='fleetSearch'){
    state.fleetSearch=e.target.value;
    element('fleetResults').innerHTML=fleetRows();return;
  }
  if (e.target.id==='query') {
    state.search=e.target.value;state.offset=0;
    element('results').innerHTML=changeTable();
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.target));
  if(e.target.id==='challengeForm') return applyThresholds(values);
  if (e.target.id==='period-form') {
    if (values.from>values.to) {
      const input=e.target.elements.to;
      input.setCustomValidity('La fin doit suivre le début.');input.reportValidity();
      e.target.oninput=()=>input.setCustomValidity('');return;
    }
    state.range=[values.from,values.to];state.offset=0;
  } else {
    const next=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)*(['cycle','recovery'].includes(k)?60:1)]));
    try { localStorage.setItem(storageKey(),JSON.stringify(next)); }
    catch {
      targets=next;report=analyze(selected,{...span,goals:targets});
      modal.close();render();return notify('Stockage indisponible. Seuils appliqués à cette vue.');
    }
    notify('Objectifs enregistrés pour ce périmètre.');
  }
  modal.close();compute();render();
});
element('upload').addEventListener('change',async e=>{
  const file=e.target.files[0]; if (!file) return;
  const before=data;
  try {
    const next=JSON.parse(await file.text());
    if (!validData(next)) throw Error('schema');
    fleet(next);data=next;reset();navigate('portfolio');notify('Instantané chargé.');
  } catch {
    data=before;reset();render();notify('Fichier invalide. Sélectionnez un instantané JSON Andon v1.');
  } finally {e.target.value='';}
});
reset();
if(location.hash==='#parc-toyota')state.toyota=true;
if(['#challenge','#alerts'].includes(location.hash))state.page=location.hash.slice(1);
if(location.hash==='#merges'){state.page='challenge';competitionView.tab='merges';}
render();
