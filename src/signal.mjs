// Exécuté dans le workflow de l'application, même sans serveur Andon.
import {readFile,appendFile} from 'node:fs/promises';
import {trivyReport} from './inventory.mjs';

async function check(){
  const repo=process.env.GITHUB_REPOSITORY;
  const source='https://github.com/'+repo+'/actions/runs/'+process.env.GITHUB_RUN_ID;
  const scope=process.env.ANDON_SCOPE||'repository';
  const raw=JSON.parse(await readFile(process.env.ANDON_REPORT||'trivy-report.json','utf8'));
  const scan=trivyReport(raw,{repo,source,scope,deployment:process.env.ANDON_DEPLOYMENT,
    version:scope==='repository'?process.env.GITHUB_SHA:process.env.ANDON_VERSION});
  const age=(Date.now()-Date.parse(scan.at))/3600000;
  const maxHours=Number(process.env.ANDON_MAX_HOURS||24);
  if(!Number.isFinite(maxHours)||maxHours<=0||age>maxHours)throw Error('Rapport périmé');
  const count=new Set(scan.findings.map(f=>f.id)).size;
  const summary='**Andon · '+scope+'**  \n'+scan.at+' · '+scan.count+' paquets versionnés · '+count+' alertes HIGH ou CRITICAL distinctes.';
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,summary+'\n');
  console.log(summary);
  if(count){
    console.log('::error title=Andon · Dépendances::'+count+' alertes distinctes HIGH ou CRITICAL. Consulter le rapport Trivy du projet.');
    process.exitCode=1;
  }
}
check().catch(()=>{
  console.log('::error title=Andon · Collecte::Rapport Trivy absent, périmé, invalide ou incompatible avec la version déclarée.');
  process.exitCode=2;
});
