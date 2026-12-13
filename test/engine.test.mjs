import test from 'node:test';
import assert from 'node:assert/strict';
import snapshot from '../data/snapshot.json' with {type:'json'};
import {analyze, classify, defaults, episodes, production, quantile, validData} from '../src/engine.mjs';
import {period, bounds} from '../src/period.mjs';
import {exposition} from '../src/prometheus.mjs';

const [night, testhunch]=snapshot.projects;
const report=analyze([night]);
const iso=seconds=>new Date(Date.UTC(2026,0,1)+seconds*1000).toISOString();
const event=(seconds,gate,sha)=>({at:iso(seconds),gate,sha});
const pull={revisions:[{sha:'b',parents:['a']},{sha:'c',parents:['b']}]};

test('les instantanés ont des identifiants uniques et un périmètre stable',()=>{
  assert.equal(validData(snapshot),true);
  assert.deepEqual(bounds([night],snapshot.capturedAt),['2026-12-03','2026-12-04']);
  assert.deepEqual([report.pulls.length,report.merged.length,report.gates.length],[79,72,33]);
  assert.equal(report.breakdown.flatMap(b=>b.items).length,72);
  assert.equal(report.first.length,28);
  assert.equal(report.firstOK.length,25);
  assert.equal(report.cycle,49);
  const duplicate=structuredClone(snapshot);
  duplicate.projects[0].pulls.push(duplicate.projects[0].pulls[0]);
  assert.equal(validData(duplicate),false);
});
test('PR 89 · le parent Git, les horodatages du scanner et la fusion corroborent la reprise',()=>{
  const e=report.issues.find(e=>e.pull.number===89);
  assert.equal(e.red.job,144829836920);
  assert.equal(e.green.job,144832520424);
  assert.equal(e.duration,425.175);
  assert.equal(e.next,true);
  assert.equal(e.beforeMerge,true);
  assert.equal(e.pull.report.coverage,63.5);
  assert.equal(e.pull.sonar.coverage,81.2);
  assert.notEqual(e.pull.report.url,e.pull.sonar.url);
  assert.deepEqual(report.recovered.map(e=>e.pull.number),[89,70]);
  assert.equal(report.recovered[1].duration,341.418);
  assert.equal(Math.round(report.recovery),383);
});
test('PR 79 · deux rouges forment un seul épisode encore ouvert',()=>{
  assert.equal(report.unclosed.length,1);
  assert.equal(report.unclosed[0].pull.number,79);
  assert.equal(report.unclosed[0].failures.length,2);
  assert.equal(report.unclosed[0].duration,null);
  assert.equal(report.unclosed[0].pull.sonar.coverage,0);
});
test('main · un succès Actions ne cache pas un verdict Sonar rouge',()=>{
  assert.equal(report.main.length,68);
  assert.equal(report.known.length,67);
  assert.equal(report.conflicts.length,38);
  assert.equal(report.mainEpisodes.length,1);
  assert.equal(report.mainEpisodes[0].red.number,24);
  assert.equal(report.mainEpisodes[0].green.number,64);
  assert.equal(report.branchLast[0].gate,'pass');
  assert.equal(report.main.filter(x=>x.unresolvedPaths>0).length,16);
});
test('relance, échecs répétés, sauts de commit et verdicts absents',()=>{
  const seq=[event(0,'fail','a'),event(60,'unknown','a'),event(70,'pass','a'),
    event(80,'fail','a'),event(90,'fail','b'),event(100,'pass','c')];
  const [first,second]=episodes(seq.reverse(),pull,Infinity);
  assert.equal(first.same,true);
  assert.equal(first.next,null);
  assert.equal(second.duration,20);
  assert.equal(second.next,false);
  assert.equal(second.failures.length,2);
  assert.equal(episodes(seq,pull,Date.parse(iso(50)))[0].duration,null);
});
test('le seuil est inclusif et aucune information postérieure ne fuit dans le passé',()=>{
  const threshold=analyze([night],{goals:{...defaults,first:report.firstRate,recovery:report.recovery}});
  assert.equal(threshold.metrics[0].ok,true);
  assert.equal(threshold.metrics[2].ok,true);
  const earlier=analyze([night],{to:Date.parse('2026-12-04T05:02:00Z')});
  const pr=earlier.pulls.find(p=>p.number===89);
  assert.equal(pr.merged,null);
  assert.equal(pr.sonar,null);
  assert.equal(earlier.unclosed.length,2);
  const past=analyze([night],{from:Date.parse('2026-12-04T05:00:00Z')});
  assert.equal(past.first.some(e=>e.pull.number===89),false);
  assert.equal(past.issues.some(e=>e.pull.number===89),false);
});
test('un vert post-fusion ou sur une autre PR ne clôt pas une alerte',()=>{
  const base={checks:[],created:iso(0),title:'PR'};
  const a=analyze([{repo:'x/y',pulls:[{...base,number:1,merged:iso(50),checks:[event(10,'fail','a'),event(60,'pass','b')]},
    {...base,number:2,checks:[event(20,'pass','b')]}]}]);
  assert.equal(a.unclosed.length,1);
  assert.equal(a.recovery,null);
});
test('la fenêtre de reprise inclut exactement 30 minutes et écarte les dossiers encore dans le délai',()=>{
  const project={repo:'x/y',pulls:[
    {number:1,title:'Correction',created:iso(0),checks:[event(10,'fail','a'),event(1810,'pass','b')]},
    {number:2,title:'Attente',created:iso(50),checks:[event(100,'fail','c')]}
  ]};
  const before=analyze([project],{to:Date.parse(iso(1800))});
  assert.equal(before.recoverySla.rate,null);
  assert.equal(before.recoverySla.pending.length,2);
  const edge=analyze([project],{to:Date.parse(iso(1810))});
  assert.equal(edge.recoverySla.rate,100);
  assert.equal(edge.recoverySla.eligible,1);
  const after=analyze([project],{to:Date.parse(iso(1900))});
  assert.equal(after.recoverySla.rate,50);
  assert.equal(report.recoverySla.eligible,3);
});
test('les projets et les PR de même numéro restent isolés',()=>{
  const all=analyze([night,testhunch]);
  assert.equal(all.pulls.length,204);
  assert.equal(all.merged.length,185);
  assert.equal(all.issues.length,3);
  assert.equal(all.pulls.filter(p=>p.number===89).length,2);
  assert.equal(analyze([testhunch]).firstRate,null);
  assert.equal(analyze([testhunch]).feedback,null);
  assert.equal(analyze([night]).production.frequency,null);
});
test('le calcul distingue les valeurs absentes, les zéros et les objectifs',()=>{
  assert.equal(quantile([]),null);
  assert.equal(quantile([null,0,2,4,NaN]),2);
  assert.equal(quantile([10,20],.9),19);
  assert.equal(analyze([]).metrics.every(m=>m.ok===null),true);
  assert.equal(classify({title:'fix: navigation',labels:['enhancement']}).type,'feature');
  assert.equal(classify({title:'fix: navigation',labels:['bug','enhancement']}).type,'unknown');
  assert.equal(classify({title:'essai'}).type,'unknown');
  assert.equal(classify({title:'fix: navigation',category:'docs'}).type,'docs');
});
test('TestHunch · un job de déploiement ne qualifie pas les incidents',()=>{
  const d=analyze([testhunch]).production;
  assert.equal(d.deployments.length,24);
  assert.equal(d.frequency,8);
  assert.equal(Math.round(d.lead),177);
  assert.equal(d.failure,null);
  assert.equal(d.restore,null);
  assert.equal(d.rework,null);
  const slice=analyze([testhunch],period('2026-09-18','2026-09-18'));
  assert.equal(slice.production.days,1);
  assert.equal(slice.production.frequency,6);
});
test('production · ratios sur les seuls événements qualifiés et rétablissements connus',()=>{
  const d=production([{at:iso(20),commits:[{at:iso(5)}],failed:true,restoredAt:iso(50)},
    {at:iso(40),failed:false,rework:true},{at:iso(60)}],3);
  assert.equal(d.frequency,1);
  assert.equal(d.failure,50);
  assert.equal(d.lead,15);
  assert.equal(d.rework,100);
  assert.equal(d.restore,30);
});
test('les changements d’heure à Paris conservent le jour civil',()=>{
  const a=period('2026-03-29','2026-03-29'),b=period('2026-10-25','2026-10-25');
  assert.equal(a.to-a.from+1,23*3600000);
  assert.equal(b.to-b.from+1,25*3600000);
});
test('Prometheus · mêmes résultats, labels bornés, absence de valeurs artificielles',()=>{
  const body=exposition(snapshot,30,new Date(snapshot.capturedAt));
  assert.match(body,/andon_main_gate_conflicts\{[^}]+\} 38\n/);
  assert.match(body,/andon_pr_gate_p90_seconds\{[^}]+\} 116\.2446\n/);
  assert.doesNotMatch(body,/NaN|undefined|production_failure_ratio|sha=|pull_request=/);
  assert.equal(body.endsWith('\n'),true);
  const names=body.match(/^# TYPE .*$/gm);
  assert.equal(new Set(names).size,names.length);
});
