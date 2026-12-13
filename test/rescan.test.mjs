import test from 'node:test';
import assert from 'node:assert/strict';
import {collectEditionRepo} from '../src/rescan.mjs';
import {inspectPractice} from '../src/challenge.mjs';
import edition from '../data/edition.json' with {type:'json'};
import github from '../data/github.json' with {type:'json'};

test('relecture REST de la PR 89 · branches supprimées, SHA distincts et application Sonar',async()=>{
  const t=github.projects.find(t=>t.repo==='amazing-source/nuit-de-l-info');
  const p=t.pulls.find(p=>p.number===89);
  const [red,green]=p.checks;
  const root='repos/'+t.repo+'/';
  const collected=[];
  const request=async (path,params)=>{
    if(path==='repositories/'+t.id)return {id:t.id,full_name:t.repo};
    if(path===root+'pulls')return [{number:89,title:'Make the intro type its request by itself, every time, with safety nets',
      head:{sha:p.sha},created_at:p.created,closed_at:p.closed,merged_at:p.merged,labels:[],
      base:{ref:p.base,repo:{id:t.id}},merge_commit_sha:p.mergeSha}];
    if(path===root+'actions/runs'){
      assert.equal(params.event,'pull_request');
      return {total_count:1,workflow_runs:[{id:47269950326,head_sha:red.sha,pull_requests:[]}]};
    }
    if(path===root+'pulls/89/commits')return p.checks.map((c,index)=>({
      sha:c.sha,parents:c.parents.map(sha=>({sha})),commit:{committer:{date:['2026-12-04T04:54:13Z','2026-12-04T05:01:10Z'][index]}}
    }));
    const e=[red,green].find(c=>path===root+'commits/'+c.sha+'/check-runs');
    assert.ok(e,path);
    collected.push(e.sha);
    const check={id:e.id,head_sha:e.sha,app:{slug:'sonarqubecloud'},completed_at:e.at,
      details_url:'https://sonarcloud.io/dashboard?id=amazing-source_nuit-de-l-info&pullRequest=89',
      output:{title:e.gate==='pass'?'Quality Gate passed':'Quality Gate failed',summary:'['+e.coverage+'% Coverage on New Code]'}};
    return {total_count:3,check_runs:[{...check,app:{slug:'github-actions'}},{...check,details_url:'https://sonarcloud.io/dashboard?branch=main'},check]};
  };
  const got=await collectEditionRepo(request,t.id,edition);
  const {after,...beforeBranchAnalysis}=p;
  assert.deepEqual(got.pulls,[beforeBranchAnalysis]);
  assert.deepEqual(collected,[red.sha,green.sha]);
  assert.equal(inspectPractice(got,Date.parse(edition.to)).restored[0].duration,426);
});

test('la relecture refuse une redirection vers un autre dépôt',async()=>{
  await assert.rejects(collectEditionRepo(async()=>({id:42,full_name:'new/name'}),1481963615,edition),/Identifiant/);
});
