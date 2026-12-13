import test from 'node:test';
import assert from 'node:assert/strict';
import {collectProject,parseScan,parseComment} from '../src/collect.mjs';
import {analyze,validData} from '../src/engine.mjs';
import data from '../data/snapshot.json' with {type:'json'};

const project=data.projects[0];
const pr=project.pulls.find(p=>p.number===89);
const checks=pr.checks.filter(c=>c.gate);
const options={repo:project.repo,team:project.team,prWorkflow:checks[0].workflow,prJob:checks[0].workflow};
const red='2026-12-04T04:56:09.5104978Z 04:56:09.509 ERROR QUALITY GATE STATUS: FAILED';
const green='2026-12-04T05:03:14.6852723Z 05:03:14.684 INFO  QUALITY GATE STATUS: PASSED';
test('lecture stricte des sorties des deux scanners',()=>{
  assert.equal(parseScan(red).gate,'fail');
  assert.equal(parseScan(green).gate,'pass');
  assert.equal(parseScan('2026-12-03T19:49:40.7372259Z ##[error]Quality Gate: ERROR').gate,'fail');
  assert.equal(parseScan('2026-12-03T18:29:46.7287508Z ##[error]Quality Gate: NONE').gate,'unknown');
  assert.equal(parseScan('2026-12-04T06:19:42.5036072Z ✅ Quality Gate: OK').gate,'pass');
  assert.deepEqual(parseScan('Job completed successfully'),{});
  assert.deepEqual(parseScan('Failed to access Sonar'),{});
});
test('les commentaires d’auteur ne sont pas assimilés à des mesures Sonar',()=>{
  const body='**Quality Gate passed** [81.2% Coverage on New Code] [0 New issues]';
  assert.equal(parseComment({user:{login:'author'},body}),undefined);
  const c=parseComment({user:{login:'sonarqubecloud[bot]'},body});
  assert.equal(c.coverage,81.2);
  assert.equal(c.issues,0);
  assert.equal(c.duplication,undefined);
});

function github({expired=false, ambiguous=false}={}) {
  const item={id:89,number:89,created_at:pr.created,merged_at:pr.merged,closed_at:pr.closed,
    title:pr.title,head:{sha:pr.sha},base:{ref:pr.base},labels:[],merge_commit_sha:pr.mergeSha};
  return async path=>{
    if (path==='pulls') return ambiguous?[item,{...item,id:90,number:90}]:[item];
    if (/pulls\/\d+\/commits/.test(path)) return pr.revisions.map(r=>({sha:r.sha,commit:{committer:{date:r.at}},parents:r.parents.map(sha=>({sha}))}));
    if (path==='actions/runs') return {workflow_runs:checks.map(c=>({id:c.id,name:c.workflow,head_sha:c.sha,
      conclusion:c.result,created_at:c.start,updated_at:c.at,status:'completed',event:'pull_request',run_attempt:1,pull_requests:[]}))};
    const run=checks.find(c=>path.includes(String(c.id)));
    if (run) return {jobs:[{id:run.job,name:options.prJob,started_at:run.start,completed_at:run.at}]};
    if (path.includes('/logs')) {
      if (expired) throw Object.assign(Error('Gone'),{status:410});
      return path.includes(String(checks[0].job))?red:green;
    }
    throw Error('Requête imprévue '+path);
  };
}
test('rejeu de la PR 89 par le collecteur, reprise idempotente et expiration des logs',async()=>{
  const a=await collectProject(options,null,github());
  const b=await collectProject(options,a,github());
  assert.deepEqual(b,a);
  const archived=await collectProject(options,b,github({expired:true}));
  assert.equal(archived.stats.expiredLogs,2);
  assert.equal(validData({...data,projects:[archived]}),true);
  const issue=analyze([archived]).issues[0];
  assert.equal(issue.duration,425.175);
  assert.equal(issue.timing.wait,316.891);
  assert.equal(issue.timing.scan,108.284);
  assert.equal(issue.next,true);
});
test('un SHA partagé sans rattachement certain ne produit pas de verdict',async()=>{
  const a=await collectProject(options,null,github({ambiguous:true}));
  assert.equal(a.stats.unmatched,2);
  assert.equal(analyze([a]).firstRate,null);
});
test('le job de production doit être identifié et terminé avec succès',async()=>{
  const d=data.projects[1].deployments.at(-1);
  const sha=d.commits[0].sha;
  const jobName='Deploy main to the server';
  const config={repo:'amazing-source/testhunch',team:'TestHunch',productionWorkflow:'CI',productionJob:jobName};
  const request=async path=>{
    if (path==='pulls') return [];
    if (path==='actions/runs') return {workflow_runs:[{id:1,name:'CI',event:'push',head_branch:'main',head_sha:sha,status:'completed'}]};
    if (path==='actions/runs/1/jobs') return {jobs:[{id:Number(d.id),name:jobName,completed_at:d.at,html_url:d.url,conclusion:'success'}]};
    if (path==='commits/'+sha) return {commit:{committer:{date:d.commits[0].at}}};
    throw Error(path);
  };
  const yes=await collectProject(config,null,request);
  assert.equal(yes.deployments.length,1);
  assert.equal(yes.deployments[0].url,d.url);
  const no=await collectProject({...config,productionJob:'Other'},null,request);
  assert.equal(no.deployments.length,0);
});
