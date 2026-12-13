// Exécuté par Node depuis le réseau Compose, sans identifiant administrateur.
import assert from 'node:assert/strict';
import {setTimeout as pause} from 'node:timers/promises';
import {readFile} from 'node:fs/promises';

const grafana='http://grafana:3000', prometheus='http://prometheus:9090';
const source='andon-prometheus';
const sample='amazing-source/nuit-de-l-info';
async function json(url,options={}) {
  const res=await fetch(url,{...options,signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error(url+' · HTTP '+res.status+' · '+(await res.text()).slice(0,200));
  return res.json();
}
async function waitForServices(){
  const deadline=Date.now()+120000;
  for(;;){
    try{
      const jobs=(await json(prometheus+'/api/v1/targets?state=active')).data.activeTargets;
      for(const [job,path] of [['andon','/metrics'],['andon-toyota-2026','/metrics/challenge']]){
        const target=jobs.find(t=>t.labels.job===job&&new URL(t.scrapeUrl).pathname===path);
        if(target?.health!=='up')throw Error('Collecte en attente · '+job+' '+(target?.lastError||''));
      }
      assert.equal((await json(grafana+'/api/health')).database,'ok');
      const boards=await Promise.all(['andon-flow','andon-toyota','andon-parc'].map(async uid=>
        (await json(grafana+'/api/dashboards/uid/'+uid)).dashboard));
      return boards;
    }catch(error){
      if(Date.now()>deadline)throw error;
      await pause(2500);
    }
  }
}

async function query(expr){
  const res=await json(prometheus+'/api/v1/query?query='+encodeURIComponent(expr));
  assert.equal(res.status,'success',expr);
  return res.data.result.map(r=>Number(r.value[1]));
}

async function viaGrafana(expr){
  const now=Date.now();
  const data=await json(grafana+'/api/ds/query',{method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({from:String(now-60000),to:String(now),queries:[{
      refId:'A',datasource:{type:'prometheus',uid:source},expr,
      format:'time_series',instant:true,range:false,intervalMs:15000,maxDataPoints:30
    }]})});
  const result=data.results.A;
  if(result.error)throw Error(result.error);
  return result.frames.flatMap(frame=>frame.schema.fields.flatMap((f,i)=>
    f.type==='number'?frame.data.values[i]:[]));
}

const boards=await waitForServices();
console.log('Deux cibles Prometheus actives et trois tableaux Grafana accessibles.');
const rules=(await json(prometheus+'/api/v1/rules')).data.groups.flatMap(g=>g.rules);
for(const name of ['AndonDependency','AndonScanMissing','AndonUnavailable'])assert.ok(rules.some(r=>r.name===name),name);
for(const dashboard of boards){
  const file=dashboard.uid==='andon-flow'?'grafana.json':'grafana-'+dashboard.uid.slice(6)+'.json';
  const expected=JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'));
  assert.equal(dashboard.panels.length,expected.panels.length);
  for(const panel of dashboard.panels){
    assert.equal(panel.datasource.uid,source,panel.title);
    const targets=expected.panels.find(p=>p.id===panel.id).targets;
    assert.deepEqual(panel.targets.map(t=>t.expr),targets.map(t=>t.expr),panel.title);
    for(const target of panel.targets){
      const expr=target.expr.replaceAll('${repo}',sample);
      const values=await query(expr);
      if(expr==='andon_dependency_alert'){
        assert.equal(values.length,0,'Mesure absente de la démonstration · '+expr);
      }else{
        assert.ok(values.length&&values.every(Number.isFinite),'Série vide ou invalide · '+expr);
      }
    }
  }
  console.log(dashboard.title+' · '+dashboard.panels.length+' panneaux vérifiés.');
}
const api=await json('http://127.0.0.1:4188/api/standings');
const row=api.rows.find(x=>x.depot===sample);
const portfolio=await json('http://127.0.0.1:4188/api/portfolio');
for(const [expr,expected] of [
  ['andon_portfolio_score{repo="'+sample+'"}',portfolio.rows.find(r=>r.repo===sample).score],
  ['andon_sonar_coverage{repo="'+sample+'"}',90.9],
  ['andon_scan_packages{repo="'+sample+'",scope="repository"}',144],
  ['count(andon_production_scan_current == 0)',2],
  ['count(andon_challenge_decision_rank_all)',api.rows.length],
  ['count(andon_challenge_decision_rank)',api.rows.filter(t=>t.rang_eligibles!=null).length],
  ['andon_challenge_decision_rank{repo="'+sample+'"}',row.rang_eligibles],
  ['andon_challenge_decision_points{repo="'+sample+'"}',row.points_prouves],
  ['andon_merged_prs{repo="'+sample+'",kind="fix"}',8]
]){
  assert.deepEqual(await query(expr),[expected],expr);
  assert.deepEqual(await viaGrafana(expr),[expected],expr);
}
console.log('Andon → Prometheus → Grafana vérifié · '+row.equipe+' · rang '+row.rang_eligibles+' · '+row.points_prouves+' points.');
