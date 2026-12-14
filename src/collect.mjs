import {readFile, writeFile, rename, mkdir, rm} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validData, stamp} from './engine.mjs';
import {validPolicy} from './fleet.mjs';

export function parseComment(c) {
  if (!['sonarqubecloud[bot]','sonarcloud[bot]','sonarqube[bot]'].includes(c.user?.login)) return;
  const verdict = c.body?.match(/Quality Gate (Passed|Failed)/i);
  if (!verdict) return;
  function value(re) {
    const m = c.body.match(re);
    return m ? Number(m[1]) : undefined;
  }
  return {at:c.updated_at, url:c.html_url, gate:verdict[1].toLowerCase()==='passed'?'pass':'fail',
    coverage:value(/\[([\d.]+)% Coverage on New Code/i),
    duplication:value(/\[([\d.]+)% Duplication on New Code/i), issues:value(/\[(\d+) New issues/i)};
}

export function parseScan(log) {
  const lines = log.split(/\r?\n/);
  const match = lines.map(l=>l.match(/^(\S+Z)\s+.*?Quality Gate(?: Status)?:\s*(PASSED|FAILED|OK|ERROR|NONE|WARN)\b/i)).filter(Boolean).at(-1);
  if (!match || !Number.isFinite(stamp(match[1]))) return {};
  const unresolved = log.match(/Could not resolve (\d+) file paths/);
  return {at:match[1], gate:({PASSED:'pass',OK:'pass',FAILED:'fail',ERROR:'fail'})[match[2].toUpperCase()] || 'unknown',
    unresolvedPaths:unresolved ? Number(unresolved[1]) : undefined};
}

const json = async file => JSON.parse(await readFile(file,'utf8'));
export async function atomicJSON(file, content) {
  await mkdir(dirname(file),{recursive:true});
  const tmp = file + '.' + process.pid + '.tmp';
  try {
    await writeFile(tmp,JSON.stringify(content,null,2)+'\n',{flag:'wx'});
    await rename(tmp,file);
  } finally { await rm(tmp,{force:true}); }
}

export function api(root, token) {
  const base = new URL(root.endsWith('/') ? root : root + '/');
  if (base.protocol!=='https:' && !['localhost','127.0.0.1'].includes(base.hostname)) throw Error('API HTTPS requise');
  return async function request(path, query={}, format='json') {
    const url = new URL(path,base);
    if (url.origin !== base.origin) throw Error('Origine API inattendue');
    for (const [k,v] of Object.entries(query)) if (v!=null) url.searchParams.set(k,v);
    const headers = {'User-Agent':'Andon-Quality/1.0'};
    if (token) headers.Authorization = 'Bearer ' + token;
    // Fetch retire Authorization lors de la redirection vers le stockage des logs.
    for (let attempt=0;attempt<3;attempt++) {
      const response = await fetch(url,{headers,signal:AbortSignal.timeout(45000)});
      if (response.ok) return format==='text' ? response.text() : response.json();
      if ([502,503,504,429].includes(response.status) && attempt<2) {
        const wait = Number(response.headers.get('retry-after')) || 2 ** attempt;
        if (wait <= 30) {
          await new Promise(resolve=>setTimeout(resolve,wait*1000));
          continue;
        }
      }
      const error = Error(url.pathname+' · HTTP '+response.status);
      error.status=response.status;
      throw error;
    }
  };
}

export async function pages(request, path, query={}, key) {
  const list=[];
  for (let page=1; ;page++) {
    const body = await request(path,{...query,per_page:100,page});
    const rows = key ? body[key] : body;
    if (!Array.isArray(rows)) throw Error('Réponse incomplète · '+path);
    list.push(...rows);
    if (key && list.length===body.total_count) return list;
    if (rows.length<100) {
      if (key && body.total_count>list.length) throw Error('Pagination tronquée · '+path);
      return list;
    }
  }
}

export async function collectSonar(options,client,previous) {
  if (!options) return {measures:[]};
  const request = client||api(options.host,process.env[options.tokenEnv || 'SONAR_TOKEN']);
  const grouped = new Map();
  for (let page=1; ;page++) {
    const query={component:options.key,metrics:'coverage,duplicated_lines_density,bugs,code_smells,vulnerabilities',p:page,ps:500};
    const body = await request('api/measures/search_history',query);
    for (const m of body.measures) for (const entry of m.history) {
      if (entry.value==null || !Number.isFinite(Number(entry.value))) continue;
      const at = new Date(entry.date).toISOString();
      const url = new URL('project/activity',options.host.replace(/\/?$/,'/'));
      url.searchParams.set('id',options.key);
      const point = grouped.get(at)||{at,url:url.href};
      point[m.metric]=Number(entry.value);
      grouped.set(at,point);
    }
    if (!body.paging || page*body.paging.pageSize>=body.paging.total) break;
  }
  const result={measures:[...grouped.values()]};
  if(options.gate===true || options.gateHistory===true){
    let analysis;
    for(let page=1; ;page++){
      const list=await request('api/project_analyses/search',{project:options.key,p:page,ps:100});
      if(!Array.isArray(list.analyses))throw Error('Réponse des analyses Sonar incomplète');
      if(page===1)analysis=list.analyses[0];
      for(const row of list.analyses){
        if(!Number.isFinite(stamp(row.date)))continue;
        const point=grouped.get(new Date(row.date).toISOString());
        if(point && row.key){
          point.analysis=row.key;
          if(/^[a-f0-9]{40,64}$/i.test(row.revision))point.sha=row.revision;
        }
      }
      if(!list.paging || !list.analyses.length || page*list.paging.pageSize>=list.paging.total)break;
    }
    const known=new Map((previous?.measures||[]).filter(m=>m.analysis&&m.gate).map(m=>[m.analysis,m.gate]));
    async function verdict(key){
      const {projectStatus}=await request('api/qualitygates/project_status',{analysisId:key});
      return ({OK:'pass',ERROR:'fail'})[projectStatus?.status]||'unknown';
    }
    if(analysis?.key && Number.isFinite(stamp(analysis.date))){
      const url=new URL('dashboard',options.host.replace(/\/?$/,'/'));
      url.searchParams.set('id',options.key);
      result.sonarGate={at:new Date(analysis.date).toISOString(),url:url.href,analysis:analysis.key,sha:analysis.revision,
        gate:await verdict(analysis.key)};
      known.set(analysis.key,result.sonarGate.gate);
    }
    if(options.gateHistory===true){
      for(const m of result.measures){
        if(!m.analysis)continue;
        m.gate=known.get(m.analysis)||await verdict(m.analysis);
        const url=new URL('api/qualitygates/project_status',options.host.replace(/\/?$/,'/'));
        url.searchParams.set('analysisId',m.analysis);
        m.gateUrl=url.href;
      }
    }
  }
  return result;
}

const byId = list => [...new Map(list.map(x=>[x.id,x])).values()];

// Activation explicite par projet. Un déploiement doit avoir son propre job de production.
async function productionJob(gh,run,options,pull) {
  const jobs=await pages(gh,'actions/runs/'+run.id+'/jobs',{},'jobs');
  const job=jobs.find(j=>j.name===options.productionJob && j.conclusion==='success');
  if (!job?.completed_at) return;
  const source=await gh('commits/'+run.head_sha);
  return {
    id:String(job.id), at:job.completed_at, url:job.html_url,
    number:pull?.number, commits:[{sha:run.head_sha,at:source.commit.committer.date}]
  };
}
function matchPull(run, pulls) {
  const attached = (run.pull_requests || []).map(x=>x.number);
  const candidates = pulls.filter(p=>p.revisions.some(r=>r.sha===run.head_sha)
    && (!attached.length || attached.includes(p.number))
    && stamp(run.created_at)>=stamp(p.created)-5000 && (!p.closed||stamp(run.created_at)<=stamp(p.closed)));
  return candidates.length===1 ? candidates[0] : null;
}

async function scanRun(apiCall, run, attempt, jobName, stats) {
  const result={id:run.id, attempt, workflow:run.name, sha:run.head_sha, result:run.conclusion, at:run.updated_at};
  if (!jobName || run.status!=='completed' || run.conclusion==='cancelled') return result;
  const jobs = await pages(apiCall,'actions/runs/'+run.id+'/attempts/'+attempt+'/jobs',{},'jobs');
  const job = jobs.find(j=>j.name===jobName);
  if (!job) { stats.missingJobs++; return result; }
  result.job=job.id;
  result.start=job.started_at;
  result.at=job.completed_at || run.updated_at;
  try {
    const log=await apiCall('actions/jobs/'+job.id+'/logs',{},'text');
    const parsed=parseScan(log);
    if (!parsed.gate) stats.missingVerdicts++;
    return {...result,...parsed};
  } catch (e) {
    if (![404,410].includes(e.status)) throw e;
    stats.expiredLogs++;
    return result;
  }
}

export async function collectProject(options, previous, request) {
  const {repo,team,branch='main'}=options;
  const context={stack:options.stack,criticality:options.criticality};
  if(!validPolicy(options.policy))throw Error('Seuils de pilotage invalides · '+repo);
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !team) throw Error('Dépôt ou équipe invalide');
  if(options.github===false){
    const sonar=await collectSonar(options.sonar,undefined,previous);
    return {repo,team,branch,...context,goals:options.goals,policy:options.policy,contact:options.contact,
      pulls:[],deployments:[],main:[],...sonar,scope:options.sonar?'SonarQube':'Suivi des scans CI'};
  }
  const gh=request || api('https://api.github.com/repos/'+repo+'/',process.env[options.tokenEnv||'GITHUB_TOKEN']);
  const stats={unmatched:0,expiredLogs:0,missingJobs:0,missingVerdicts:0};
  const items=await pages(gh,'pulls',{state:'all',sort:'created',direction:'desc'});
  const pulls=[];
  const old = new Map((previous?.pulls || []).map(p=>[p.number,p]));
  for (const item of byId(items)) {
    const n=item.number;
    const before=old.get(n);
    const p={number:n,title:item.title,created:item.created_at,merged:item.merged_at,closed:item.closed_at,
      sha:item.head.sha,base:item.base.ref,mergeSha:item.merged_at ? item.merge_commit_sha : undefined,
      labels:item.labels.map(l=>l.name),checks:[],revisions:[]};
    const override=options.categories?.[n];
    if (override) { p.category=override; p.classification='Qualification configurée'; }
    else if (before?.classification==='Lecture de la PR') {
      p.category=before.category;
      p.classification=before.classification;
    }
    if (before?.report) p.report=before.report;
    if (options.prWorkflow || options.workflows?.length) {
      const commits=await pages(gh,'pulls/'+n+'/commits');
      p.revisions=commits.map(c=>({sha:c.sha,at:c.commit.committer.date,parents:c.parents.map(x=>x.sha)}));
      if (!p.revisions.some(r=>r.sha===p.sha)) p.revisions.push({sha:p.sha});
      if (commits.length>=250) stats.truncatedCommits=(stats.truncatedCommits||0)+1;
    }
    if (options.sonarComments) {
      const comments=await pages(gh,'issues/'+n+'/comments');
      p.sonar=comments.map(parseComment).filter(Boolean).sort((a,b)=>stamp(a.at)-stamp(b.at)).at(-1);
    }
    if (options.testFiles && p.merged) {
      const files=await pages(gh,'pulls/'+n+'/files');
      if (files.length<3000) p.tests=files.map(f=>f.filename).filter(f=>/(^|\/)tests?\/|\.test\.|\.spec\.|(^|\/)test_.*\.py$|_test\.go$/.test(f));
    }
    pulls.push(p);
  }
  const main=[];
  if (options.productionWorkflow && (!options.productionJob || options.productionFile)) {
    throw Error('Définir un job de production explicite ou un fichier de production par service.');
  }
  const deployments=options.productionFile ? await json(options.productionFile) : [];
  const workflows=[options.prWorkflow,options.mainWorkflow,options.productionWorkflow,...(options.workflows||[])].filter(Boolean);
  if (workflows.length) {
    const runs=byId(await pages(gh,'actions/runs',{},'workflow_runs')).sort((a,b)=>stamp(a.created_at)-stamp(b.created_at));
    const deployed=new Set();
    for (const current of runs) {
      if (!workflows.includes(current.name)) continue;
      const branchPush=current.event==='push' && current.head_branch===branch;
      if (branchPush && current.name===options.productionWorkflow && current.status==='completed') {
        const pull=pulls.find(x=>x.mergeSha===current.head_sha);
        const d=await productionJob(gh,current,options,pull);
        if (d) {
          if (deployed.has(current.head_sha)) d.commits=[];
          deployments.push(d);
          deployed.add(current.head_sha);
        }
      }
      const primary=branchPush && current.name===options.mainWorkflow;
      if (!primary && (current.event!=='pull_request' ||
        ![options.prWorkflow,...(options.workflows||[])].includes(current.name))) continue;
      const p=primary ? pulls.find(x=>x.mergeSha===current.head_sha) : matchPull(current,pulls);
      if (!primary && !p) { stats.unmatched++; continue; }
      for (let attempt=1;attempt<=(current.run_attempt || 1);attempt++) {
        const run=attempt===(current.run_attempt||1) ? current : await gh('actions/runs/'+current.id+'/attempts/'+attempt);
        const jobName=primary ? options.mainJob : run.name===options.prWorkflow ? options.prJob : null;
        const check=await scanRun(gh,run,attempt,jobName,stats);
        const history=primary ? previous?.main : old.get(p.number)?.checks;
        const saved=history?.find(c=>c.id===run.id && (c.attempt||1)===attempt && c.sha===run.head_sha);
        const event=(!check.gate && saved?.gate) ? saved : check;
        if (primary) main.push({...event, number:p?.number});
        else p.checks.push(event);
      }
    }
  }
  // Les journaux Actions expirent. Conserver les preuves datées déjà extraites du même workflow.
  function retain(target, source, selector) {
    for (const c of source || []) {
      if (c.gate && selector(c) && !target.some(x=>x.id===c.id && (x.attempt||1)===(c.attempt||1))) {
        target.push({...c,archived:true});
      }
    }
  }
  for (const p of pulls) retain(p.checks,old.get(p.number)?.checks,c=>c.workflow===options.prWorkflow);
  if (options.mainWorkflow) retain(main,previous?.main,c=>(c.workflow||previous.mainWorkflow)===options.mainWorkflow);
  const sonar=await collectSonar(options.sonar,undefined,previous);
  return {repo,team,branch,...context,contact:options.contact,policy:options.policy,goals:options.goals,mainWorkflow:options.mainWorkflow,stats,pulls,main,...sonar,deployments,
    productionWindow:options.productionWindow,
    productionNote:options.productionWorkflow ? 'Jobs de production réussis sur la branche configurée. Le délai relie le commit de tête à la fin de son premier déploiement observé. Les interventions en production restent à qualifier.' : undefined,
    scope:'GitHub REST'+(options.sonar?' · SonarQube':'')+(options.productionFile?' · Déploiements déclarés':'')+(options.productionWorkflow?' · Jobs de production':'')};
}

async function run() {
  const config=await json(process.argv[2]||'andon.config.json');
  const output=resolve(config.output||'data/live.json');
  let previous;
  try { previous=await json(output); } catch(e) { if(e.code!=='ENOENT') throw e; }
  const projects=[];
  for (const p of config.projects) {
    console.log('Collecte de '+p.repo);
    const project=await collectProject(p,previous?.projects?.find(o=>o.repo===p.repo));
    projects.push(project);
    console.log(project.pulls.length+' PR',project.stats);
  }
  const data={schema:1,capturedAt:new Date().toISOString(),projects};
  if (!validData(data)) throw Error('Instantané invalide. Vérifier les dates, les identifiants et les sources.');
  await atomicJSON(output,data);
  console.log('Instantané enregistré dans '+output);
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  run().catch(error=>{console.error(error.message);process.exitCode=1;});
}
