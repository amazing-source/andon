import test from 'node:test';
import assert from 'node:assert/strict';
import edition from '../data/edition.json' with {type:'json'};
import github from '../data/github.json' with {type:'json'};
import {ranking,challengeDefaults} from '../src/challenge.mjs';
import {evaluateProof} from '../src/proof.mjs';
import {buildStandings,orderStandings,policies,standingRows,changeRows,orderPortfolio,challengePortfolioRows} from '../src/standings.mjs';

const compute=(source=edition,activity=github,goals=challengeDefaults)=>{
  const ranked=ranking(source,activity,goals);
  return buildStandings(ranked,evaluateProof(source,ranked,goals),goals);
};
const list=compute();
const eligible=orderStandings(list,'standard','eligible');
const example=list.find(t=>t.repo==='amazing-source/nuit-de-l-info');

test('parc historique · tous les dépôts, une décision principale et des motifs consultables séparément',()=>{
  const rows=orderPortfolio(list);
  assert.equal(new Set(rows.map(r=>r.id)).size,57);
  assert.deepEqual(['urgent','action','verify','ok'].map(k=>rows.filter(r=>r.priority===k).length),[2,29,26,0]);
  assert.equal(rows.filter(r=>r.signals.some(s=>s.code==='red')).length,8);
  assert.equal(rows.filter(r=>r.signals.some(s=>s.code==='security')).length,16);
  assert.equal(rows.filter(r=>r.priority==='urgent'&&r.high===null&&r.critical===null).length,0);
  assert.equal(rows.filter(r=>r.high==null&&r.critical==null).length,5);
  assert.equal(rows.filter(r=>!r.eligible).length,22);
  assert.equal(example.priority,'verify');
  assert.deepEqual(example.signals.map(s=>s.code),['unchecked','history']);
  const exported=challengePortfolioRows(list);
  for(const [i,t] of rows.entries()){
    assert.equal(exported[i].points_prouves,t.scenarios.standard.low);
    assert.equal(exported[i].prochaine_action,t.action);
    assert.equal(exported[i].motif,t.signals[0].reason);
  }
  const stricter=compute(edition,github,{...challengeDefaults,coverage:95}).find(t=>t.id===example.id);
  assert.equal(stricter.priority,'action');
  assert.equal(stricter.signals[0].code,'coverage');
});

test('un rang par dépôt et par périmètre, ex æquo au centième',()=>{
  assert.equal(list.length,57);
  assert.equal(new Set(list.map(t=>t.id)).size,57);
  assert.equal(eligible.length,35);
  assert.deepEqual(eligible.slice(0,4).map(t=>t.scenarios.standard.eligible.rank),[1,2,2,4]);
  assert.deepEqual(eligible.slice(0,3).map(t=>[t.team,t.scenarios.standard.low]),
    [['LUCIA CAMINOS',94.97],['Amadeus',93.59],['Unzip Me',93.59]]);
  assert.equal(eligible[1].scenarios.standard.eligible.tied,2);
  assert.equal(standingRows(list).filter(x=>x.rang_eligibles===null).length,22);
  assert.throws(()=>orderStandings(list,'autre'));
  assert.throws(()=>orderStandings(list,'standard','autre'));
});

test('la priorité est commune à toutes les équipes et les rangs respectent les bornes',()=>{
  for(const [k,p] of Object.entries(policies)){
    assert.equal(p.weights.reduce((a,b)=>a+b),100);
    for(const t of list){
      const s=t.scenarios[k];
      assert.ok(0<=s.low&&s.low<=s.high&&s.high<=100);
      assert.ok(Math.abs(s.shortfall+s.low+s.unverified-100)<1e-8);
      for(const scope of ['all','eligible']){
        if(scope==='eligible'&&!t.eligible){assert.equal(s.eligible,null);continue;}
        const r=s[scope];
        assert.ok(1<=r.best&&r.best<=r.rank&&r.rank<=r.worst&&r.worst<=r.size);
        assert.equal(orderStandings(list,k,scope)[r.rank-1].scenarios[k].low,s.low);
      }
    }
  }
  assert.deepEqual(Object.values(example.scenarios).map(s=>s.eligible.rank),[14,13,16,16]);
  assert.deepEqual(Object.values(example.scenarios).map(s=>s.all.rank),[14,13,16,17]);
});

test('1 of 1’s sépare les 24 écarts de couverture des 34 créneaux et 44 fusions sans preuve',()=>{
  const s=example.scenarios.standard;
  assert.deepEqual(s.parts.map(p=>p.low),[60,10.94,7.43]);
  assert.deepEqual([s.low,s.high,s.unverified,s.shortfall],[78.37,96.25,17.88,3.75]);
  assert.deepEqual([example.earlyHit,example.earlyUnknown,example.earlyN,example.closingHit,example.closingN],[6,34,64,16,16]);
  assert.deepEqual([example.green,example.evaluated,example.merged],[26,26,70]);
  assert.equal(example.sourceRank,7);
  assert.equal(example.sourceScore,94.22);
  assert.match(example.action,/44 fusion/);
  assert.deepEqual([s.eligible.best,s.eligible.worst],[1,35]);
});

test('les rouges à examiner conservent leurs contrôles sans exclusion automatique',()=>{
  assert.deepEqual(eligible[0].red.map(c=>[c.number,c.check]),[[30,144483115693],[191,144734752369],[342,144859344845]]);
  assert.equal(eligible.filter(t=>t.red.length).length,5);
  assert.equal(eligible.flatMap(t=>t.red).length,8);
  assert.match(eligible[0].action,/dernier verdict rouge/);
  assert.ok(eligible.flatMap(t=>t.red).every(c=>Date.parse(c.at)<=Date.parse(c.merged)));
  assert.match(standingRows(eligible)[0].preuves_a_examiner,/\/runs\/144483115693/);
});

test('les types conservent toutes les fusions, sans influer sur les points',()=>{
  assert.equal(changeRows(list).length,285);
  for(const t of list){
    const sum=k=>t.mix.reduce((n,m)=>n+m[k],0);
    assert.deepEqual([sum('merged'),sum('green'),sum('red'),sum('unknown')],[t.merged,t.green,t.red.length,t.merged-t.evaluated]);
    assert.equal(sum('green')-sum('slow')*0.5,t.credit);
    if(!t.merged)assert.deepEqual(t.scenarios.standard.parts[2],{low:0,high:20});
  }
  assert.deepEqual(example.mix.slice(0,2).map(m=>[m.key,m.merged,m.medianSeconds]),[['feature',24,38],['fix',2,295.5]]);
  const activity=structuredClone(github);
  activity.projects.find(t=>t.id===example.id).pulls.forEach(p=>p.type='unknown');
  assert.deepEqual(compute(edition,activity).find(t=>t.id===example.id).scenarios,example.scenarios);
});

test('répéter les bons relevés ou cacher les mauvais ne rapporte aucun point au classement',()=>{
  for(const operation of ['repeat','hide','late']){
    const copy=structuredClone(edition);
    for(const t of copy.projects){
      const good=t.series.filter(x=>x.coverage>=80);
      t.series=operation==='repeat'?[...t.series,...good]:
        operation==='hide'?good:t.series.filter(x=>Date.parse(x.at)>Date.parse(edition.to)-4*3600000);
    }
    const after=compute(copy);
    for(const t of after)for(const k of Object.keys(policies)){
      const before=list.find(x=>x.id===t.id).scenarios[k];
      assert.ok(t.scenarios[k].low<=before.low);
      if(operation==='repeat')assert.deepEqual(t.scenarios[k],before);
    }
  }
});

test('un objectif plus sévère recalcule les reprises et ignore les paramètres de la simulation v1',()=>{
  const evaluate=goals=>compute(edition,github,{...challengeDefaults,...goals}).find(t=>t.id===example.id);
  const strict=evaluate({minutes:6});
  assert.ok(strict.credit<example.credit);
  assert.equal(strict.green,example.green);
  assert.equal(strict.scenarios.standard.parts[0].low,60);
  assert.equal(strict.scenarios.standard.parts[1].low,10.94);
  assert.deepEqual(evaluate({prWeight:20,quality:20}).scenarios,example.scenarios);
});
