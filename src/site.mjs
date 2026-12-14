import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {validData} from './engine.mjs';
import {exposition} from './prometheus.mjs';
import {fleet} from './fleet.mjs';
import {summary} from './inventory.mjs';
import {source} from './edition.mjs';
import {ranking} from './challenge.mjs';
import {scoreRows,fusionRows,competitionMetrics} from './results.mjs';
import {evaluateProof,proofRows} from './proof.mjs';
import {policies,buildStandings,standingRows,challengePortfolioRows} from './standings.mjs';

const demo=process.argv[2]==='demo';
const file=demo?'data/snapshot.json':process.env.ANDON_DATA || 'data/snapshot.json';
const reference=demo?'snapshot':process.env.ANDON_METRICS_REFERENCE || (file==='data/snapshot.json'&&!process.env.ANDON_SECURITY?'snapshot':'now');
const asOf=data=>reference==='snapshot'?new Date(data.capturedAt):new Date();
const port=Number(process.env.PORT || 4188);
const read = path => readFile(path,'utf8');
const edition=JSON.parse(await read('data/edition.json'));
const github=JSON.parse(await read('data/github.json'));
const contest=ranking(edition,github);
const diagnosis=evaluateProof(edition,contest);
const standings=buildStandings(contest,diagnosis);
const experiment=JSON.parse(await read('experiments/resultat.json'));
const bundle=JSON.stringify({edition,github,source,experiment}).replaceAll('<','\\u003c');
async function snapshot() {
  const data=JSON.parse(await read(file));
  if(!demo && process.env.ANDON_SECURITY){
    const state=JSON.parse(await read(process.env.ANDON_SECURITY));
    const known=new Set(data.projects.map(p=>p.repo));
    if([...state.scans,...(state.failed||[])].some(s=>!known.has(s.repo)))throw Error('Rapport hors du parc configuré');
    for(const project of data.projects)project.inventory=summary(state,project.repo);
  }
  if (!validData(data)) throw Error('Format d’instantané invalide');
  return data;
}
async function html(data) {
  const [shell,css,extra,portfolio,...modules]=await Promise.all(['web/index.html','web/style.css','web/challenge.css','web/fleet.css','src/engine.mjs','src/period.mjs','src/fleet.mjs','src/challenge.mjs','src/proof.mjs','src/standings.mjs','src/results.mjs','web/icons.js','web/challenge.js','web/proof.js','web/standings.js','web/fleet.js','web/app.js'].map(read));
  const script=modules.map(m=>m.replace(/^import .* from '\.\/\w+\.mjs';$/gm,'').replace(/^export /gm,'')).join('\n');
  const payload=JSON.stringify(data).replaceAll('<','\\u003c');
  return shell.replace('/*CSS*/',()=>css+'\n'+extra+'\n'+portfolio).replace('/*CONTEST*/',()=>bundle).replace('/*DATA*/',()=>payload).replace('/*JS*/',()=>('const fleetReference='+JSON.stringify(asOf(data))+';\n'+script));
}

if (demo || process.argv[2]==='build') {
  const output=await html(await snapshot());
  const dir=demo?'docs':'dist';
  await mkdir(dir,{recursive:true});
  await writeFile(dir+'/index.html.tmp',output);
  await rename(dir+'/index.html.tmp',dir+'/index.html');
  console.log('Version autonome · '+dir+'/index.html');
} else {
  const days=Number(process.env.ANDON_DAYS || 30);
  if (!['now','snapshot'].includes(reference)) throw Error('ANDON_METRICS_REFERENCE doit valoir now ou snapshot');
  if (!Number.isInteger(days) || days<1 || days>3650) throw Error('ANDON_DAYS doit être compris entre 1 et 3650');
  await snapshot();
  const server=createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    function send(code,type,content) {
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'});
      res.end(content);
    }
    try {
      if (req.method!=='GET' && req.method!=='HEAD') return send(405,'text/plain','Méthode refusée');
      const path=req.url.split('?')[0];
      if (path==='/health') return send(200,'application/json',JSON.stringify({capturedAt:(await snapshot()).capturedAt,reference,days}));
      if (path==='/metrics') {
        const data=await snapshot();
        return send(200,'text/plain; version=0.0.4',exposition(data,days,asOf(data)));
      }
      if (path==='/api/portfolio/challenge') return send(200,'application/json',JSON.stringify({source,from:edition.from,
        to:edition.to,rows:challengePortfolioRows(standings)}));
      if (path==='/api/portfolio') {
        const data=await snapshot();
        return send(200,'application/json',JSON.stringify(fleet(data,asOf(data))));
      }
      if (path==='/metrics/challenge') return send(200,'text/plain; version=0.0.4',competitionMetrics(contest,diagnosis,standings));
      if (path==='/api/standings') return send(200,'application/json',JSON.stringify({source,from:edition.from,to:edition.to,
        policies,active:'standard',rows:standingRows(standings)}));
      if (path==='/api/proof') return send(200,'application/json',JSON.stringify({source,from:edition.from,to:edition.to,
        comparisons:diagnosis.comparisons,experiments:diagnosis.experiments,rows:proofRows(diagnosis.profiles)}));
      if (path==='/api/merges') return send(200,'application/json',JSON.stringify({from:edition.from,to:edition.to,
        integrationsAt:github.integrationsAt,rows:fusionRows(contest)}));
      if (path==='/api/challenge') return send(200,'application/json',JSON.stringify({source,from:edition.from,to:edition.to,rows:scoreRows(contest)}));
      if (path==='/api/snapshot') return send(200,'application/json',JSON.stringify(await snapshot()));
      if (['/','/index.html'].includes(path)) return send(200,'text/html',await html(await snapshot()));
      send(404,'text/plain','Page introuvable');
    } catch (e) {
      console.error(e.message);
      send(500,'text/plain','Impossible de lire les données.');
    }
  });
  const host=process.env.ANDON_HOST || '127.0.0.1';
  server.listen(port,host,()=>console.log('Andon · http://'+host+':'+server.address().port));
}
