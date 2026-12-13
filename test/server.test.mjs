import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {Script} from 'node:vm';
import dashboard from '../monitoring/grafana.json' with {type:'json'};

test('serveur local, page autonome et sources des huit panneaux Grafana', {timeout:15000},async t=>{
  const child=spawn(process.execPath,['src/site.mjs'],{
    windowsHide:true,
    env:{...process.env,ANDON_HOST:'127.0.0.1',PORT:'0',ANDON_DAYS:'3650',ANDON_DATA:'data/snapshot.json'},
    stdio:['ignore','pipe','inherit']
  });
  t.after(()=>child.kill());
  const [line]=await once(child.stdout,'data');
  const base=line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const response=await fetch(base);
  assert.equal(response.status,200);
  const html=await response.text();
  assert.doesNotMatch(html,/<script[^>]+src=|<link[^>]+rel="stylesheet"/);
  const script=html.match(/<script type="module">([\s\S]+?)<\/script>/)[1];
  assert.doesNotThrow(()=>new Script(script));
  const embedded=JSON.parse(html.match(/<script type="application\/json" id="dataset">([\s\S]+?)<\/script>/)[1]);
  const api=await (await fetch(base+'/api/snapshot')).json();
  assert.deepEqual(embedded,api);
  const health=await (await fetch(base+'/health')).json();
  assert.equal(health.capturedAt,api.capturedAt);
  const competition=await (await fetch(base+'/api/challenge')).json();
  assert.equal(competition.rows.length,57);
  const standings=await (await fetch(base+'/api/standings')).json();
  assert.equal(standings.rows.length,57);
  assert.equal(standings.rows.filter(t=>t.rang_eligibles!=null).length,35);
  assert.deepEqual(standings.policies[standings.active].weights,[60,20,20]);
  const example=standings.rows.find(t=>t.depot==='amazing-source/nuit-de-l-info');
  assert.deepEqual([example.rang_eligibles,example.points_prouves,example.inconnus],[14,78.37,17.88]);
  const proof=await (await fetch(base+'/api/proof')).json();
  assert.equal(proof.rows.length,57);
  assert.equal(proof.comparisons.at(-1).ordered,2);
  assert.equal(proof.experiments[1].raised,33);
  const snapshotMetrics=await (await fetch(base+'/metrics/challenge')).text();
  assert.equal(snapshotMetrics.match(/^andon_challenge_decision_rank\{/gm).length,35);
  assert.equal(snapshotMetrics.match(/^andon_challenge_decision_rank_all\{/gm).length,57);
  assert.match(snapshotMetrics,/andon_challenge_decision_points\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 78\.37\n/);
  assert.equal(snapshotMetrics.match(/^andon_challenge_coverage_slots_met\{/gm).length,57);
  assert.equal(snapshotMetrics.match(/^andon_challenge_merge_validation_complete\{/gm).length,14);
  assert.match(snapshotMetrics,/andon_challenge_points_min\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 87\.5\n/);
  const scrape=await fetch(base+'/metrics');
  assert.match(scrape.headers.get('content-type'),/^text\/plain; version=0.0.4/);
  const metrics=await scrape.text();
  for (const panel of dashboard.panels) {
    assert.ok(metrics.includes('# TYPE '+panel.targets[0].expr+' gauge'),panel.title);
  }
  assert.equal((await fetch(base+'/andon.config.json')).status,404);
  assert.equal((await fetch(base+'/api/snapshot',{method:'POST'})).status,405);
});
