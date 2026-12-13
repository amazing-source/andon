import test from 'node:test';
import assert from 'node:assert/strict';
import {ranking,scoreEvidence,challengeDefaults,inspectPractice,compareHorizons,originalTiming} from '../src/challenge.mjs';
import {scoreRows,competitionMetrics} from '../src/results.mjs';
import edition from '../data/edition.json' with {type:'json'};
import github from '../data/github.json' with {type:'json'};
import registrations from '../data/registrations.json' with {type:'json'};
import report from '../reports/classement.json' with {type:'json'};

const rows=ranking(edition,github);
const nuit=rows.find(t=>t.repo==='amazing-source/nuit-de-l-info');
const sample=github.projects.find(t=>t.id===nuit.id);
const total=get=>rows.reduce((n,t)=>n+get(t),0);

test('toutes les inscriptions, tous les alias et toutes les lignes v2 ont une destination unique',()=>{
  const aliases=rows.flatMap(t=>t.aliases);
  assert.equal(aliases.length,62);
  assert.deepEqual(aliases.map(a=>a.path).sort(),registrations.map(a=>a.path).sort());
  assert.equal(new Set(aliases.map(a=>a.rank).filter(Boolean)).size,61);
  assert.equal(rows.length,57);
  assert.equal(new Set(rows.map(t=>t.id)).size,57);
  assert.equal(new Set(github.projects.map(t=>t.repo)).size,57);
  assert.equal(nuit.aliases.length,2);
  assert.equal(nuit.published.rank,7);
  assert.equal(nuit.published.score,94.22);
  assert.equal(nuit.published.replayRank,12);
  assert.equal(total(t=>t.points.length),1253);
  assert.equal(total(t=>t.series.length),1423);
  assert.equal(rows.filter(t=>!t.score.missing.length).length,33);
});

test('classement scellé, ex æquo et intervalles pour les données manquantes',()=>{
  assert.deepEqual(rows.slice(0,4).map(t=>t.rank),[1,1,1,4]);
  for(const t of rows){
    assert.ok(t.score.low>=0&&t.score.high<=100&&t.score.low<=t.score.high);
    assert.ok(t.best<=t.rank&&t.rank<=t.worst);
    assert.equal(t.score.low===t.score.high,!t.score.missing.length);
    assert.equal(new Set(t.series.map(x=>x.sha)).size,t.series.length);
    assert.ok(t.points.every(x=>Date.parse(x.at)<=Date.parse(edition.to)));
  }
  assert.deepEqual([nuit.rank,nuit.worst,nuit.score.low,nuit.score.delivery,nuit.score.achieved],[27,31,87.5,60,18]);
  assert.deepEqual(scoreRows(rows),report.rows);
  const none=scoreEvidence({final:{},series:[],points:[]});
  assert.deepEqual([none.low,none.high],[0,100]);
  const zero=scoreEvidence({final:{coverage:0,tests:'failed',gate:'fail'},series:[],points:[]});
  assert.deepEqual([zero.low,zero.high],[0,65]);
});

test('les objectifs modifient les bons indicateurs, sans point par commit ou par PR',()=>{
  const lower=ranking(edition,github,{...challengeDefaults,coverage:60}).find(t=>t.id===nuit.id);
  assert.ok(lower.score.low>nuit.score.low);
  const strict=ranking(edition,github,{...challengeDefaults,minutes:6}).find(t=>t.id===nuit.id);
  assert.deepEqual(strict.score,nuit.score);
  assert.equal(strict.pr.onTime,1);
  assert.ok(strict.pr.protection<nuit.pr.protection);
  assert.throws(()=>ranking(edition,github,{...challengeDefaults,coverage:0}));
  const hourly=scoreEvidence({final:{},points:[],series:[...nuit.series,...nuit.series]},challengeDefaults,Date.parse(edition.to));
  assert.equal(hourly.components.at(-1).value,nuit.score.components.at(-1).value);
});

test('périmètre du défi et preuves des retours au vert',()=>{
  assert.equal(total(t=>t.pr.pulls.length),1897);
  assert.equal(total(t=>t.pr.merged),1686);
  assert.equal(total(t=>t.pr.evaluated),1062);
  assert.equal(total(t=>t.pr.events),1507);
  assert.equal(total(t=>t.pr.redAtMerge),12);
  assert.equal(total(t=>t.pr.incidents.length),113);
  assert.equal(total(t=>t.pr.restored.length),93);
  assert.equal(total(t=>t.pr.onTime),85);
  assert.equal(total(t=>t.pr.next),41);
  const cases=rows.filter(t=>t.published.resilience===0&&t.pr.restored.some(i=>i.merged));
  assert.equal(cases.length,9);
  assert.equal(cases.flatMap(t=>t.pr.restored.filter(x=>x.merged)).length,53);
  const checks=github.projects.flatMap(t=>t.pulls.flatMap(p=>p.checks));
  assert.equal(new Set(checks.map(c=>c.id)).size,checks.length);
  for(const t of rows) {
    assert.equal(Object.values(t.pr.counts).reduce((a,b)=>a+b,0),t.pr.merged);
    for(const i of t.pr.restored) if(i.merged) assert.ok(Date.parse(i.green.at)<=Date.parse(i.merged));
  }
});

test('PR 89 · les deux checks Sonar confirment les couvertures et le lien Git',()=>{
  const i=nuit.pr.incidents.find(i=>i.number===89);
  assert.deepEqual([i.red.id,i.green.id],[144830486522,144833261003]);
  assert.deepEqual([i.red.coverage,i.green.coverage,i.duration,i.next],[63.5,81.2,426,true]);
  assert.equal(nuit.pr.merged,70);
  assert.equal(nuit.pr.evaluated,26);
  assert.equal(nuit.pr.protection,100);
  assert.equal(nuit.pr.incidents.find(x=>x.number===79).green,null);
});

test('un vert post-fusion ou sur une autre révision ne valide pas le dernier SHA',()=>{
  const p=sample.pulls.find(p=>p.number===89);
  const inspect=p=>inspectPractice({pulls:[p]},Date.parse(edition.to));
  const early=inspect({...p,merged:'2026-12-04T05:03:00Z'});
  assert.equal(early.protection,null);
  assert.equal(early.restored.length,0);
  assert.equal(inspect({...p,sha:p.checks[0].sha}).evaluated,0);
  assert.equal(inspect({...p,merged:null}).evaluated,0);
});

test('les métriques de l’édition sont agrégées par dépôt et omettent les inconnues',()=>{
  const metrics=competitionMetrics(rows);
  assert.equal(metrics.match(/^andon_challenge_points_min\{/gm).length,57);
  assert.equal(metrics.match(/^andon_challenge_protection_percent\{/gm).length,27);
  assert.doesNotMatch(metrics,/null|NaN|undefined|pull_request_id/);
});

test('variante PR · les fusions non observées élargissent les bornes, même sans PR',()=>{
  const variant=ranking(edition,github,{...challengeDefaults,prWeight:20});
  const t=variant.find(t=>t.id===nuit.id);
  assert.deepEqual([t.score.low,t.score.high],[77.43,90]);
  assert.equal(t.score.simulation.low,7.43);
  const only=ranking(edition,github,{...challengeDefaults,prWeight:100});
  assert.ok(only.filter(t=>!t.pr.merged).every(t=>t.score.low===0&&t.score.high===100));
  assert.throws(()=>ranking(edition,github,{...challengeDefaults,prWeight:101}));
});

test('créneaux de mesure et commits restent distincts, sans heure supplémentaire à la clôture',()=>{
  const old=originalTiming(edition);
  assert.equal(old.find(t=>t.id===nuit.id).score.low,87.92);
  assert.equal(rows.filter(t=>old.find(x=>x.id===t.id).rank!==t.rank).length,13);
  assert.equal(nuit.score.hours.length,13);
  assert.equal(nuit.score.hours.at(-1).count,5);
  assert.equal(Date.parse(nuit.series.at(-1).at),Date.parse(edition.to));
  assert.equal(nuit.series.at(-1).commitAt,'2026-12-04T05:03:41+00:00');
  assert.equal(nuit.score.hours.at(-1).hour*3600000,Date.parse(edition.to)-3600000);
  const changes=nuit.series.map(s=>({...s,commitAt:edition.from}));
  const value=scoreEvidence({...nuit,series:changes},challengeDefaults,Date.parse(edition.to));
  assert.deepEqual(value,nuit.score);
});

test('sensibilité · les mêmes fenêtres sont appliquées aux 57 dépôts, les plafonds restent ex æquo',()=>{
  const summary=compareHorizons(edition,rows);
  assert.equal(summary.size,57);
  assert.equal(rows.filter(t=>t.score.delivery===60).length,30);
  assert.equal([...summary.values()].filter(t=>t.growth!=null).length,48);
  assert.equal(summary.get(nuit.id).growth,72.5);
  assert.deepEqual(summary.get(nuit.id).windows.map(x=>[x.hours,x.low,x.rank,x.ties]),
    [[20,87.5,27,1],[8,94.98,22,1],[6,99.94,15,1],[4,100,1,16]]);
  for(const t of rows) {
    const windows=summary.get(t.id).windows;
    assert.equal(windows[0].rank,t.rank);
    for (const w of windows) assert.ok(w.hoursObserved<=w.hours&&w.low<=w.high&&w.best<=w.rank&&w.rank<=w.worst);
  }
});
