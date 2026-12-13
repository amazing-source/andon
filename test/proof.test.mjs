import test from 'node:test';
import assert from 'node:assert/strict';
import {ranking,challengeDefaults} from '../src/challenge.mjs';
import {calendar,evidenceBounds,coverageGrid,evaluateProof,compareProof,proofProfile,proofRows} from '../src/proof.mjs';
import edition from '../data/edition.json' with {type:'json'};
import github from '../data/github.json' with {type:'json'};
import experiment from '../experiments/resultat.json' with {type:'json'};
const ranked=ranking(edition,github),study=evaluateProof(edition,ranked),profiles=study.profiles;
const byId=id=>profiles.find(x=>x.id===id);
const ours=byId(1481963615);

test('80 échéances par dépôt, les données manquantes ne sont ni bonnes ni mauvaises',()=>{
  const {grid}=study;
  assert.equal(grid.n,80);
  assert.deepEqual(evidenceBounds([]),{total:0,pass:0,fail:0,unknown:0,low:null,high:null});
  const h=ours.history;
  assert.deepEqual([h.pass,h.fail,h.unknown,h.low,h.high],[22,24,34,0.275,0.7]);
  assert.deepEqual(h.blocks.slice(-2).map(x=>[x.pass,x.fail,x.unknown]),[[6,10,0],[16,0,0]]);
  assert.deepEqual(h.delta,{min:62.5,max:62.5});
  const counts=key=>profiles.reduce((sum,p)=>sum+p.history[key],0);
  assert.deepEqual(['pass','fail','unknown'].map(counts),[1025,398,3137]);
  assert.equal(profiles.filter(p=>p.history.delta.min>0).length,9);
  assert.equal(profiles.filter(p=>p.history.delta.max<0).length,3);
  assert.equal(profiles.filter(p=>p.merges.total===0&&p.mergeState==null).length,10);
  assert.equal(profiles.filter(p=>p.mergeState===true).length,6);
  assert.deepEqual(ours.reaction,{fast:2,slow:0,rerun:0,open:1,total:3});
});

test('suppression individuelle de chacun des 1 423 relevés · aucun nouveau minimum ni avantage',()=>{
  let checked=0;
  for(const t of ranked) {
    const initial=byId(t.id);
    for(const s of t.series) {
      const after=proofProfile({...t,series:t.series.filter(x=>x!==s)},study.grid);
      assert.ok(after.history.low<=initial.history.low);
      assert.ok(after.history.high>=initial.history.high);
      for(const other of profiles) if(other!==initial && compareProof(after,other)==='ahead'){
        assert.equal(compareProof(initial,other),'ahead');
      }
      checked++;
    }
  }
  assert.equal(checked,1423);
});

test('répétitions et données contradictoires · pas de mesure supplémentaire',()=>{
  const grid=calendar(edition);
  const x={at:edition.to,coverage:80};
  const h=coverageGrid([x,x,{...x}],grid,80);
  assert.equal(h.pass,1);
  assert.equal(h.unknown,79);
  assert.equal(h.ticks.at(-1).state,true);
  assert.throws(()=>coverageGrid([x,{...x,coverage:79}],grid,80),/contradictoires/);
  assert.throws(()=>coverageGrid([{...x,at:edition.from}],grid,80),/hors grille/);
  assert.throws(()=>coverageGrid([{...x,coverage:101}],grid,80),/invalide/);
});

test('simulations indépendantes sur les données normalisées, seuils constants',()=>{
  assert.deepEqual(study.experiments.map(x=>[x.raised,x.raisedMinimum]),[[29,0],[33,0],[35,0]]);
  assert.deepEqual(ours.trials.map(t=>[t.after,t.newGain]),[[100,-6],[100,0],[90.18,0]]);
  assert.equal(ours.trials[1].unknown,58);
  const tighter={...challengeDefaults,coverage:95,minutes:6};
  const changed=evaluateProof(edition,ranking(edition,github,tighter),tighter);
  const first=changed.profiles.find(t=>t.id===ours.id);
  assert.equal(first.history.pass,0);
  assert.equal(first.reaction.fast,1);
  assert.equal(first.delivery.fail,1);
  assert.equal(proofRows([first],tighter)[0].cible_couverture,95);
});

test('une fusion rouge reste visible après une série de validations vertes',()=>{
  const t=ranked.find(x=>x.pr.redAtMerge>0);
  const green=ranked.find(x=>x.id===ours.id).pr.pulls.filter(x=>x.merged&&x.value===1);
  const after=proofProfile({...t,pr:{...t.pr,pulls:[...t.pr.pulls,...green]}},study.grid);
  assert.equal(after.mergeState,false);
  assert.equal(after.merges.fail,t.pr.redAtMerge);
  assert.equal(ours.mergeState,null);
});

test('la comparaison est stricte, symétrique et distingue l’absence de flux PR',()=>{
  assert.deepEqual(study.comparisons.map(x=>[x.ordered,x.comparable]),[[702,1596],[16,1596],[2,1081]]);
  for(const [a,b] of study.relations) {
    assert.equal(compareProof(byId(a),byId(b)),'ahead');
    assert.equal(compareProof(byId(b),byId(a)),'behind');
  }
  assert.equal(compareProof(ours,ours),'undecided');
  assert.equal(compareProof(ours,profiles.find(p=>!p.merges.total)),'not-applicable');
  assert.equal(compareProof(ours,{...ours,ranges:ours.ranges.map(x=>[0,1])}),'undecided');
});

test('l’expérience Vitest publiée distingue les défauts injectés et le témoin',()=>{
  assert.equal(experiment.control.assertions,40);
  assert.equal(experiment.control.failed,0);
  assert.deepEqual(experiment.control.witnessFailures,[]);
  assert.equal(experiment.faults.length,8);
  assert.equal(experiment.faults.filter(x=>x.failed===0).length,4);
  for(const f of experiment.faults)assert.ok(f.witnessFailures.includes(f.id));
});
