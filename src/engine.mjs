import {dayOf, period} from './period.mjs';

// Le navigateur, l'export et les tests utilisent exactement les mêmes calculs.
export const defaults = { first: 90, feedback: 120, recovery: 1800, cycle: 900, coverage: 80 };
export const kinds = {
  feature: 'Fonctionnalités', fix: 'Correctifs', maintenance: 'Maintenance',
  docs: 'Documentation', unknown: 'À qualifier'
};
export const stamp = value => value ? Date.parse(value) : NaN;
export const chronological = (a, b) => stamp(a.at) - stamp(b.at);
export const seconds = (a, b) => {
  const d = (stamp(b) - stamp(a)) / 1000;
  return d >= 0 ? d : null;
};
export function quantile(values, q = 0.5) {
  const v = values.filter(Number.isFinite).sort((a,b) => a - b);
  if (!v.length) return null;
  const i = (v.length - 1) * q;
  return v[Math.floor(i)] + (i % 1) * (v[Math.ceil(i)] - v[Math.floor(i)]);
}
export const percentage = (n, d) => d > 0 ? 100 * n / d : null;

const patterns = {
  fix: /^(?:fix|bugfix|hotfix|revert|corrig\w*|réparer|résoudre)\b|\b(?:crash|régression|plantage|bug)\b/i,
  docs: /^(?:doc[s]?|documentation|adr|feuille de route)\b|\bREADME\b/i,
  maintenance: /^(?:chore|ci|build|test|style|refactor|deps|bump|version|perf|maintenance)\b/i,
  feature: /^(?:feat|feature|add|implement|support|nouveau|ajouter|intégrer|sélection pour)\b/i
};
export function classify(pull) {
  if (Object.hasOwn(kinds, pull.category)) {
    return { type: pull.category, reason: pull.classification || 'Qualification configurée' };
  }
  const names = {bug:'fix',correctif:'fix',enhancement:'feature',feature:'feature',
    documentation:'docs',dependencies:'maintenance',maintenance:'maintenance',ci:'maintenance'};
  const matches = (pull.labels || []).map(x => names[String(x).toLowerCase()]).filter(x => Object.hasOwn(kinds, x));
  if (new Set(matches).size > 1) return {type:'unknown', reason:'Étiquettes contradictoires'};
  if (matches.length) return {type:matches[0], reason:'Étiquette GitHub · ' + pull.labels.join(', ')};
  const match = Object.keys(patterns).find(k => patterns[k].test(pull.title));
  return match ? {type:match, reason:'Suggestion par mots-clés du titre'} : {type:'unknown', reason:'Aucune règle concluante'};
}

// Une relance du même SHA peut restaurer un signal sans établir une correction de code.
export function episodes(events, pull, until) {
  const result = [];
  let active;
  for (const event of [...events].sort(chronological)) {
    if (stamp(event.at) > until || !['pass','fail'].includes(event.gate)) continue;
    if (event.gate === 'fail') {
      if (!active) active = { pull, red:event, failures:[] };
      active.failures.push(event);
      continue;
    }
    if (!active) continue;
    const parents = pull?.revisions?.find(r => r.sha === event.sha)?.parents;
    const same = event.sha === active.red.sha;
    const next = !same && parents?.length === 1 ? parents[0] === active.red.sha : null;
    const wait = seconds(active.red.at,event.start);
    const scan = seconds(event.start,event.at);
    const timing = wait!=null && scan!=null ? {wait,scan} : null;
    result.push({...active, green:event, same, next, timing, duration:seconds(active.red.at, event.at)});
    active = undefined;
  }
  if (active) result.push({...active, duration:null, green:null, next:null});
  return result;
}

export function production(deployments, days) {
  const knownFailure = deployments.filter(d => typeof d.failed === 'boolean');
  const knownRework = deployments.filter(d => typeof d.rework === 'boolean');
  const failures = knownFailure.filter(d => d.failed);
  const leads = deployments.flatMap(d => (d.commits || []).map(c => seconds(c.at,d.at))).filter(Number.isFinite);
  const restores = failures.map(d => seconds(d.at,d.restoredAt)).filter(Number.isFinite);
  return {
    deployments, days, leads, restores, failures, knownFailure, knownRework,
    frequency: deployments.length && days > 0 ? deployments.length / days : null,
    lead: quantile(leads), restore:quantile(restores),
    failure:percentage(failures.length, knownFailure.length),
    rework:percentage(knownRework.filter(d => d.rework).length, knownRework.length)
  };
}

export function analyze(projects, {from = -Infinity, to = Infinity, goals = defaults, days = null} = {}) {
  const inRange = at => stamp(at) >= from && stamp(at) <= to;
  const pulls = [], merged = [], main = [], gates = [], first = [], issues = [], measures = [], deliveries = [];
  const mainEpisodes = [], activeBefore = [];
  let productionDays = days;
  for (const project of projects) {
    const {repo} = project;
    const withRepo = x => ({...x, repo});
    for (const raw of project.pulls) {
      if (stamp(raw.created) > to) continue;
      const p = {...raw, ...classify(raw), repo, team:project.team,
        merged:stamp(raw.merged) <= to ? raw.merged : null,
        closed:stamp(raw.closed) <= to ? raw.closed : null,
        sonar:stamp(raw.sonar?.at) <= to ? raw.sonar : null,
        report:stamp(raw.report?.at) <= to ? raw.report : null};
      p.cycle = seconds(p.created,p.merged);
      const cutoff = Math.min(to, stamp(p.merged || p.closed) || Infinity);
      p.checks = (raw.checks || []).filter(c => !c.at || stamp(c.at) <= to);
      const verdicts = p.checks.filter(c => ['pass','fail'].includes(c.gate) &&
        stamp(c.at) >= stamp(p.created) && stamp(c.at) <= cutoff).sort(chronological);
      p.verdicts = verdicts;
      p.latest = verdicts.at(-1);
      const points = verdicts.map(c => ({...c, pull:p, duration:seconds(c.start,c.at)}));
      if (points.length && inRange(points[0].at)) first.push(points[0]);
      gates.push(...points.filter(g => inRange(g.at)));
      if (inRange(p.merged)) merged.push(p);
      if ([p.created,p.merged,p.closed,p.sonar?.at,...verdicts.map(v=>v.at)].some(inRange)) pulls.push(p);
      for (const e of episodes(verdicts,p,cutoff)) {
        const item = {...e, beforeMerge:e.green && p.merged ? stamp(e.green.at) <= stamp(p.merged) : null};
        if (inRange(e.red.at)) issues.push(item);
        else if (!e.green && !p.closed) activeBefore.push(item);
      }
    }
    const branch = (project.main || []).map(withRepo).sort(chronological);
    main.push(...branch.filter(c => inRange(c.at)));
    mainEpisodes.push(...episodes(branch,null,to).filter(e => inRange(e.red.at) || inRange(e.green?.at)));
    measures.push(...(project.measures || []).filter(m => inRange(m.at)).map(withRepo));
    if (projects.length === 1 && project.productionWindow) {
      const {start,end}=project.productionWindow;
      const fromDay=Number.isFinite(from) ? dayOf(from) : start;
      const toDay=Number.isFinite(to) ? dayOf(to) : end;
      productionDays=Math.max(0,period(fromDay>start ? fromDay : start,toDay<end ? toDay : end).days);
    }
    deliveries.push(...(project.deployments || []).filter(d => inRange(d.at)).map(d => ({
      ...d, repo, restoredAt:stamp(d.restoredAt) <= to ? d.restoredAt : null
    })));
  }
  main.sort(chronological);
  first.sort(chronological);
  gates.sort(chronological);
  measures.sort(chronological);
  merged.sort((a,b)=>stamp(a.merged)-stamp(b.merged));
  issues.sort((a,b)=>chronological(b.red,a.red));
  const recovered = issues.filter(e => e.green);
  const unclosed = issues.filter(e => !e.green);
  const timely = recovered.filter(e=>e.duration<=goals.recovery);
  // Le délai court encore si l'observation se termine avant l'échéance.
  const pending = unclosed.filter(e=>!e.pull.closed && to-stamp(e.red.at)<goals.recovery*1000);
  const eligible = issues.length-pending.length;
  const recoverySla = {timely,pending,eligible,rate:percentage(timely.length,eligible)};
  const firstOK = first.filter(g => g.gate === 'pass');
  const durations = gates.filter(g=>Number.isFinite(g.duration));
  const feedback = quantile(durations.map(g=>g.duration),0.9);
  const cycle = quantile(merged.map(p=>p.cycle));
  const recovery = quantile(recovered.map(e=>e.duration));
  const known = main.filter(m => ['pass','fail'].includes(m.gate));
  const branchLast = projects.map(project => {
    const last=main.filter(m=>m.repo===project.repo).at(-1);
    const api=project.sonarGate;
    return api && inRange(api.at) && (!last||stamp(api.at)>stamp(last.at))?{...api,repo:project.repo}:last;
  }).filter(Boolean);
  const conflicts = main.filter(m=>m.gate==='fail' && m.result==='success');
  const coverage = pulls.filter(p=>inRange(p.sonar?.at) && Number.isFinite(p.sonar?.coverage)).sort((a,b)=>chronological(a.sonar,b.sonar));
  const breakdown = Object.keys(kinds).map(type => {
    const items = merged.filter(p=>p.type===type);
    const checked = items.filter(p=>p.verdicts.length);
    return {type, items, cycle:quantile(items.map(p=>p.cycle)), checked,
      pass:percentage(checked.filter(p=>p.verdicts[0].gate==='pass').length,checked.length)};
  });
  const firstRate = percentage(firstOK.length,first.length);
  const metrics = [
    {key:'first', name:'Réussite au premier passage', unit:'%', value:firstRate, n:first.length, min:true},
    {key:'feedback', name:'Durée du contrôle · P90', unit:'s', value:feedback, n:durations.length},
    {key:'recovery', name:'Retour au vert · médiane', unit:'s', value:recovery, n:recovered.length},
    {key:'cycle', name:'Délai de fusion · médiane', unit:'s', value:cycle, n:merged.length}
  ].map(m=>{
    const goal = goals[m.key];
    const ok = m.value === null ? null : m.min ? m.value >= goal : m.value <= goal;
    return {...m, goal, ok, gap:m.value === null ? null : m.value - goal};
  });
  return {projects,pulls,merged,main,mainEpisodes,branchLast,known,conflicts,gates,first,firstOK,firstRate,
    issues,recovered,unclosed,activeBefore,recoverySla,durations,feedback,cycle,recovery,breakdown,metrics,coverage,
    measures,production:production(deliveries,productionDays)};
}

export function validData(data) {
  const date = s => typeof s === 'string' && Number.isFinite(stamp(s));
  const unique = (list,key) => new Set(list.map(key)).size === list.length;
  const check = c => c && Number.isSafeInteger(c.id) && (!c.attempt || Number.isSafeInteger(c.attempt)) &&
    (c.number == null || Number.isSafeInteger(c.number)) && typeof c.sha==='string' && (c.at == null || date(c.at)) && (!c.gate ||
    (date(c.at) && ['pass','fail','unknown'].includes(c.gate) && /^[a-f0-9]{7,64}$/i.test(c.sha)));
  if (data?.schema!==1 || !date(data.capturedAt) || !Array.isArray(data.projects) || !data.projects.length) return false;
  const scope=s=>s && ['production','repository'].includes(s.scope) && date(s.at);
  const inventory=x=>Array.isArray(x.scans) && unique(x.scans,s=>s?.scope) &&
    x.scans.every(s=>scope(s)&&Number.isSafeInteger(s.count)&&s.count>=0&&typeof s.version==='string'&&typeof s.complete==='boolean') &&
    (!x.failed || Array.isArray(x.failed)) && Array.isArray(x.issues) &&
    x.issues.every(i=>scope(i)&&typeof i.id==='string'&&date(i.since)&&['HIGH','CRITICAL'].includes(i.severity)&&
      Array.isArray(i.components)&&i.components.every(c=>c&&typeof c.component==='string')&&(!i.closed||date(i.closed.at))) &&
    unique(x.issues,i=>i.scope+'|'+i.id);
  return data.projects.every(p=>p && /^[\w.-]+\/[\w.-]+$/.test(p.repo) && typeof p.team==='string' && p.team &&
    (!p.inventory || inventory(p.inventory)) && (!p.contact||typeof p.contact==='string') &&
    (p.criticality==null||['critical','noncritical'].includes(p.criticality)) &&
    (p.stack==null||typeof p.stack==='string'&&p.stack.trim().length>0) &&
    (!p.sonarGate || (date(p.sonarGate.at)&&['pass','fail','unknown'].includes(p.sonarGate.gate))) &&
    (!p.goals || Object.entries(p.goals).every(([k,v])=>Object.hasOwn(defaults,k) && Number.isFinite(v) && v>0 &&
      (!['first','coverage'].includes(k) || v<=100))) &&
    (!p.productionWindow || (date(p.productionWindow.start) && date(p.productionWindow.end) && p.productionWindow.start<=p.productionWindow.end)) &&
    Array.isArray(p.pulls) && p.pulls.every(i=>Number.isInteger(i.number) && typeof i.title==='string' &&
    date(i.created) && (!i.merged || seconds(i.created,i.merged)!==null) && (!i.closed || date(i.closed)) &&
    (!i.labels || Array.isArray(i.labels)) && (!i.revisions || (Array.isArray(i.revisions) &&
      i.revisions.every(r=>typeof r.sha==='string' && (!r.at || date(r.at)) && (!r.parents || Array.isArray(r.parents))))) &&
    (!i.tests || Array.isArray(i.tests)) && (!i.sonar || date(i.sonar.at)) &&
    Array.isArray(i.checks) && i.checks.every(check) && unique(i.checks,c=>[c.id,c.attempt || 1].join('/'))) &&
    unique(p.pulls,i=>i.number) && Array.isArray(p.main) && p.main.every(c=>check(c)&&date(c.at)) &&
    unique(p.main,c=>[c.id,c.attempt || 1].join('/')) && Array.isArray(p.measures) && p.measures.every(m=>date(m.at)) &&
    Array.isArray(p.deployments) && p.deployments.every(d=>d.id && date(d.at) && /^https:\/\//.test(d.url) &&
    (d.failed==null || typeof d.failed==='boolean') && (d.rework==null || typeof d.rework==='boolean') &&
    (!p.productionWindow || (dayOf(d.at)>=p.productionWindow.start && dayOf(d.at)<=p.productionWindow.end)) &&
    Array.isArray(d.commits || []) && (d.commits || []).every(c=>typeof c.sha==='string' && seconds(c.at,d.at)!==null) &&
    (!d.restoredAt || (d.failed===true && seconds(d.at,d.restoredAt)!==null))) && unique(p.deployments,d=>String(d.id)) &&
    unique(p.deployments.flatMap(d=>d.commits||[]),c=>c.sha)
  ) && unique(data.projects,p=>p.repo);
}
