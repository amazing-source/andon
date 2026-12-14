import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {Script} from 'node:vm';
import {readFile} from 'node:fs/promises';
import {exposition} from '../src/prometheus.mjs';
import dashboard from '../monitoring/grafana.json' with {type:'json'};
import toyota from '../monitoring/grafana-toyota.json' with {type:'json'};
import portfolio from '../monitoring/grafana-parc.json' with {type:'json'};

test('serveur local, page autonome et sources Prometheus des deux tableaux Grafana', {timeout:15000},async t=>{
  const child=spawn(process.execPath,['src/site.mjs'],{
    windowsHide:true,
    env:{...process.env,ANDON_HOST:'127.0.0.1',PORT:'0',ANDON_DAYS:'120',ANDON_DATA:'data/snapshot.json',ANDON_METRICS_REFERENCE:'snapshot'},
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
  assert.equal(health.reference,'snapshot');
  assert.equal(health.days,120);
  const fleet=await (await fetch(base+'/api/portfolio')).json();
  assert.equal(fleet.rows.length,2);
  assert.equal(fleet.rows[0].scans[0].count,144);
  assert.equal(fleet.rows[0].score,96.7);
  assert.equal(fleet.groups.length,0);
  const historical=await (await fetch(base+'/api/portfolio/challenge')).json();
  assert.equal(historical.rows.length,57);
  assert.equal(historical.rows.filter(r=>r.priorite==='urgent').length,2);
  assert.equal(historical.rows.filter(r=>r.trivy_high==null).length,5);
  assert.equal(historical.rows.find(r=>r.depot==='amazing-source/nuit-de-l-info').points_prouves,78.37);
  assert.equal((await (await fetch(base+'/api/portfolio')).json()).rows.length,2);
  assert.equal((await fetch(base+'/data/security.json')).status,404);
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
  const merges=await (await fetch(base+'/api/merges')).json();
  assert.equal(merges.rows.length,1686);
  const intro=merges.rows.find(p=>p.repo==='amazing-source/nuit-de-l-info'&&p.pr===89);
  assert.deepEqual([intro.avant,intro.apres,intro.cible],['pass','pass','main']);
  assert.match(intro.lien_avant,/144833261003$/);
  assert.match(intro.lien_apres,/a4569673-adb9-4613-89bb-b42f4b67674d$/);
  assert.match(snapshotMetrics,/andon_challenge_post_merge_only\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 41\n/);
  assert.match(snapshotMetrics,/andon_challenge_merges_without_verdict\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 3\n/);
  assert.equal(snapshotMetrics.match(/^andon_challenge_decision_rank\{/gm).length,35);
  assert.equal(snapshotMetrics.match(/^andon_challenge_decision_rank_all\{/gm).length,57);
  assert.match(snapshotMetrics,/andon_challenge_decision_points\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 78\.37\n/);
  assert.equal(snapshotMetrics.match(/^andon_challenge_coverage_slots_met\{/gm).length,57);
  assert.equal(snapshotMetrics.match(/^andon_challenge_merge_validation_complete\{/gm).length,14);
  assert.match(snapshotMetrics,/andon_challenge_points_min\{repo="amazing-source\/nuit-de-l-info",edition="2026"\} 87\.5\n/);
  const scrape=await fetch(base+'/metrics');
  assert.match(scrape.headers.get('content-type'),/^text\/plain; version=0.0.4/);
  const metrics=await scrape.text();
  assert.equal(metrics,exposition(api,120,new Date(api.capturedAt)));
  assert.match(metrics,/andon_pr_cycle_by_kind_median_seconds\{repo="amazing-source\/nuit-de-l-info",team="1 of 1's",kind="fix"\} 150\n/);
  assert.match(metrics,/andon_pr_cycle_by_kind_median_seconds\{repo="amazing-source\/testhunch",team="TestHunch",kind="feature"\} 58\n/);
  assert.doesNotMatch(metrics,/^andon_pr_cycle_by_kind_median_seconds\{repo="amazing-source\/nuit-de-l-info".*kind="unknown"/m);
  for (const [board,body] of [[dashboard,metrics],[toyota,snapshotMetrics],[portfolio,metrics]]) {
    for (const p of board.panels) for (const target of p.targets) {
      const names=target.expr.match(/andon_[a-z0-9_]+/g);
      assert.ok(names,p.title);
      for (const name of names) {
        if(name==='andon_dependency_alert'){
          assert.ok(!body.includes('# TYPE '+name+' gauge'),p.title);
        }else assert.ok(body.includes('# TYPE '+name+' gauge'),p.title);
      }
    }
  }
  assert.equal((await fetch(base+'/andon.config.json')).status,404);
  assert.equal((await fetch(base+'/api/snapshot',{method:'POST'})).status,405);
});

test('provisionnement Grafana · panneaux distincts, sources liées et archive en requêtes instantanées',async()=>{
  assert.deepEqual([dashboard.uid,dashboard.panels.length,toyota.uid,toyota.panels.length],['andon-flow',16,'andon-toyota',14]);
  const config=await readFile(new URL('../monitoring/provisioning/datasources/prometheus.yml',import.meta.url),'utf8');
  const script=await readFile(new URL('../monitoring/start-grafana.sh',import.meta.url),'utf8');
  const uid=config.match(/uid: ([\w-]+)/)[1];
  assert.ok(script.includes('/'+uid+'/g'));
  for(const board of [dashboard,toyota,portfolio]){
    const ids=new Set(),cells=new Set();
    assert.equal(board.__inputs[0].name,'DS_PROMETHEUS');
    for(const p of board.panels){
      assert.ok(!ids.has(p.id));
      ids.add(p.id);
      assert.equal(p.datasource.uid,'$'+'{DS_PROMETHEUS}');
      assert.ok(p.targets.length>0);
      if(board===toyota)assert.ok(p.targets.every(t=>t.instant&&!t.range));
      const {x,y,w,h}=p.gridPos;
      assert.ok(w>0&&h>0&&x>=0&&y>=0&&x+w<=24);
      for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++){
        assert.ok(!cells.has(i+','+j),p.title);
        cells.add(i+','+j);
      }
    }
  }
});
