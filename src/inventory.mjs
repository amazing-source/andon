// État privé. Seuls les champs explicitement retenus quittent le rapport Trivy.
import {readFile,mkdir,mkdtemp,open,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as pause} from 'node:timers/promises';
import {dirname,resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {atomicJSON} from './collect.mjs';

const severityRank={HIGH:1,CRITICAL:2};
const required=(value,what)=>{
  if(typeof value!=='string'||!value.trim()||/[\r\n\0]/.test(value))throw Error('Champ manquant ou invalide · '+what);
  return value.trim();
};
function evidenceUrl(value) {
  const u=new URL(required(value,'source'));
  if(u.protocol!=='https:'||u.username||u.password||u.search)throw Error('Lien de preuve HTTPS sans jeton ni paramètres requis');
  return u.href;
}
function instant(value) {
  const n=Date.parse(value);
  if(!Number.isFinite(n)||!/(Z|[+-]\d\d:\d\d)$/.test(value)||n>Date.now()+300000)throw Error('Horodatage invalide ou futur');
  return new Date(n).toISOString();
}
function advisoryId(value){
  if(!/^(?:CVE-\d{4}-\d{4,}|GHSA-[\da-z-]{14}|[A-Z][A-Z0-9]+[-:][\w.:-]{3,110})$/.test(value))throw Error('Identifiant de bulletin invalide');
  return value;
}
const keyOf=row=>row.repo+'|'+row.scope;
const allowedPurl=p=>typeof p==='string'&&/^pkg:[a-z0-9.+-]+\/[^?#\s]+@[^@?#\s]+(?:[?#][^\s]+)?$/.test(p);

export function trivyReport(report,options) {
  const {repo,scope}=options;
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!['repository','production'].includes(scope))throw Error('Dépôt ou périmètre invalide');
  if(report?.SchemaVersion!==2||!Array.isArray(report.Results)||!report.Results.length)throw Error('Rapport Trivy v2 vide ou invalide');
  const at=instant(report.CreatedAt),source=evidenceUrl(options.source);
  const production=scope==='production';
  if(production && report.ArtifactType!=='container_image')throw Error('Une image de production est requise');
  const deployment=production?evidenceUrl(options.deployment):undefined;
  const version=required(options.version||(!production&&report.Metadata?.Commit),'version');
  if(!production && report.Metadata?.Commit && version!==report.Metadata.Commit)throw Error('Commit du rapport différent de la version déclarée');
  if(report.Metadata?.RepoURL?.startsWith('https://github.com/')&&
     report.Metadata.RepoURL.toLowerCase().replace(/\.git$/,'')!=='https://github.com/'+repo.toLowerCase())throw Error('Dépôt différent du rapport');
  const digests=report.Metadata?.RepoDigests;
  if(production && (!/(?:^|@)sha256:[a-f0-9]{64}$/.test(version) ||
      !((Array.isArray(digests)&&digests.includes(version))||report.Metadata?.ImageID===version)))throw Error('Digest de production différent ou absent du rapport');
  const packages=new Set(),findings=new Map();
  let missing=0;
  for(const result of report.Results){
    if(!result||!Array.isArray(result.Packages??[])||!Array.isArray(result.Vulnerabilities??[]))throw Error('Résultat Trivy invalide');
    for(const pkg of result.Packages||[]){
      const p=pkg.Identifier?.PURL;
      if(allowedPurl(p))packages.add(p);else missing++;
    }
    for(const item of result.Vulnerabilities||[]){
      if(!['UNKNOWN','LOW','MEDIUM','HIGH','CRITICAL'].includes(item.Severity))throw Error('Sévérité Trivy invalide');
      if(!Object.hasOwn(severityRank,item.Severity))continue;
      const finding={id:advisoryId(item.VulnerabilityID),severity:item.Severity,component:required(item.PkgName,'paquet'),
        installed:required(item.InstalledVersion,'version du paquet'),fixed:item.FixedVersion?required(item.FixedVersion,'correctif'):null};
      findings.set(JSON.stringify(finding),finding);
    }
  }
  if(!packages.size&&!findings.size)throw Error('Aucun inventaire versionné ni constat exploitable');
  const complete=options.complete===true && packages.size>0 && missing===0;
  return {repo,scope,at,source,deployment,version,complete,missing,count:packages.size,findings:[...findings.values()]};
}

// Une absence dans un import partiel ne clôture rien. Le dépôt et la production ont des historiques distincts.
export function reconcile(previous={scans:[],issues:[]},incoming=[]) {
  const scans=new Map(previous.scans.map(s=>[keyOf(s),s]));
  const issues=new Map(previous.issues.map(i=>[keyOf(i)+'|'+i.id,i]));
  for(const item of incoming){
    const old=scans.get(keyOf(item));
    if(old && (item.at<old.at || (old.at===item.at&&JSON.stringify(item)!==JSON.stringify(old))))throw Error('Rapport antérieur ou contradictoire · '+keyOf(item));
    scans.set(keyOf(item),item);
    const current=new Map();
    for(const {id,severity,...details} of item.findings){
      const key=keyOf(item)+'|'+id;
      if(!current.has(key)){
        const past=issues.get(key);
        current.set(key,{repo:item.repo,scope:item.scope,id,severity,at:item.at,version:item.version,source:item.source,
          deployment:item.deployment,since:past&&!past.closed?past.since:item.at,components:[]});
      }
      const c=current.get(key);
      if(severityRank[severity]>severityRank[c.severity])c.severity=severity;
      c.components.push(details);
    }
    for(const [key,c] of current)issues.set(key,c);
    for(const [key,i] of issues){
      if(keyOf(i)!==keyOf(item)||i.closed||current.has(key))continue;
      if(item.complete && item.at>i.at){
        issues.set(key,{...i,closed:{at:item.at,version:item.version,source:item.source,deployment:item.deployment}});
      }
    }
  }
  return {scans:[...scans.values()],issues:[...issues.values()]};
}

export function summary(state,repo) {
  const scans=state.scans.filter(s=>s.repo===repo).map(({findings,repo,...s})=>s);
  return {scans,issues:state.issues.filter(i=>i.repo===repo),failed:state.failed?.filter(f=>f.repo===repo).map(f=>f.scope)||[]};
}
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const gh=async args=>(await promisify(execFile)('gh',args,{windowsHide:true,timeout:60000})).stdout;

// Consomme l’artefact déjà produit par la CI, y compris si le job a signalé un échec.
export async function fromGitHub(option){
  const {repo,workflow,branch='main',artifact='trivy-report'}=option;
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!/^[\w.-]+$/.test(artifact))throw Error('Dépôt ou artefact invalide');
  const filter=['--repo',repo];
  let run;
  if(option.run){
    run=JSON.parse(await gh(['run','view',String(option.run),...filter,'--json','databaseId,status,headSha,headBranch,event']));
  }else{
    const list=JSON.parse(await gh(['run','list',...filter,'--workflow',required(workflow,'workflow'),'--branch',branch,'--limit','10','--json','databaseId,status,headSha,headBranch,event']));
    run=list.find(r=>r.status==='completed' && ['schedule','push','workflow_dispatch','repository_dispatch'].includes(r.event));
  }
  if(!run||run.headBranch!==branch||run.status!=='completed'||!['schedule','push','workflow_dispatch','repository_dispatch'].includes(run.event))throw Error('Aucun run de branche terminé · '+repo);
  const dir=await mkdtemp(join(tmpdir(),'andon-'));
  try{
    await gh(['run','download',String(run.databaseId),...filter,'--name',artifact,'--dir',dir]);
    const raw=await json(join(dir,'trivy-report.json'));
    return trivyReport(raw,{...option,version:option.scope==='repository'?run.headSha:option.version,
      source:'https://github.com/'+repo+'/actions/runs/'+run.databaseId});
  }finally{await rm(dir,{recursive:true,force:true});}
}

export async function ingest(path) {
  const config=await json(path);
  const output=resolve(config.output||'data/security.json');
  if(['snapshot','github','edition','registrations','live'].some(name=>output===resolve('data/'+name+'.json')))throw Error('Sortie réservée aux collectes qualité');
  if(!Array.isArray(config.reports)||!config.reports.length)throw Error('Aucune entrée');
  await mkdir(dirname(output),{recursive:true});
  const lock=await open(output+'.lock','wx');
  try{
    let state={scans:[],issues:[]};
    try{state=await json(output);}catch(e){if(e.code!=='ENOENT')throw e;}
    const failed=[];
    for(const option of config.reports){
      try{
        const scan=option.file?trivyReport(await json(option.file),option):await fromGitHub(option);
        state=reconcile(state,[scan]);
      }catch(e){failed.push({repo:option.repo,scope:option.scope});console.error(option.repo+' · '+e.message.split('\n')[0]);}
    }
    await atomicJSON(output,{...state,failed});
    if(failed.length)throw Error(failed.length+' collecte(s) en défaut, dernières alertes conservées');
    return state;
  }finally{await lock.close();await rm(output+'.lock',{force:true});}
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const watch=process.argv[2]==='--watch';
  const path=process.argv[watch?3:2]||'data/reports.json';
  do{
    try{
      const state=await ingest(path);
      console.log(new Date().toISOString(),state.scans.length+' rapports · '+new Set(state.issues.filter(i=>!i.closed).map(i=>i.id)).size+' alertes distinctes ouvertes');
    }catch(e){console.error(e.message);if(!watch)process.exitCode=1;}
    if(watch)await pause(15*60000);
  }while(watch);
}
