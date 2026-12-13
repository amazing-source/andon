// Expérience reproductible sur un module public, sans écriture dans le projet étudié.
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,realpath,readdir,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,dirname,basename,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {atomicJSON} from './collect.mjs';

const repo='amazing-source/nuit-de-l-info', revision='2f8b1f757835c2373dfec06097367a8a8913bd30';
const folder='src/features/musee';
const blobs={
  'frappe.ts':'4ef4962bbff177784b1bb28007ce3a46d9df9f51',
  'frappe.test.ts':'ec12fc53924b783e68ef47ea13b1c6ca1985d61b',
  'intro.ts':'44578034cd9d2a7a62327d2f0c7f5ab1023b9564',
  'intro.test.ts':'686b0adc36f214c21c9dbd462346796e853a8d10',
  'hasard.ts':'6151347af9852418a1875cb8f0209b17bd88dcf6',
  'obscura.ts':'9ba5ea20e35d9fca0baf029764250fa5aa2f8c03'
};
const variants=[
  ['secours','frappe.ts','FIN_SECOURS = 25_000','FIN_SECOURS = 50_000','Le délai de secours après envoi passe de 25 à 50 s.'],
  ['ultime','frappe.ts','ULTIME = 120_000','ULTIME = 240_000','La limite totale de l’intro passe de 120 à 240 s.'],
  ['texte','intro.ts',"parametres.has('texte')",'false','Le mode texte ne saute plus l’intro.'],
  ['casse','intro.ts',"requete === '' ? null : requete","requete === '' ? null : requete.toLowerCase()",'Les majuscules de la requête disparaissent.'],
  ['parametre','intro.ts',"parametres.has('sansintro')","recherche.includes('sansintro')",'Le mot sansintro dans la requête suffit à sauter l’intro.'],
  ['longueur','obscura.ts','LONGUEUR_MAX = 80','LONGUEUR_MAX = 81','Le champ accepte un caractère de trop.'],
  ['clavier','intro.ts',"if (base === '?') return ','","if (base === '?') return ';'",'La touche AZERTY associée au point d’interrogation change.'],
  ['accent','intro.ts',"caractere.normalize('NFD')","caractere",'Une lettre accentuée ne retrouve plus sa touche.']
];
// Attentes fixes, indépendantes des constantes du module. Les mêmes tests sont joués partout.
const contract=await readFile(new URL('../experiments/intro.contrat.ts',import.meta.url),'utf8');

async function experiment(input){
  if(!input)throw Error('Indiquer le chemin du dépôt Nuit de l’Info avec ses dépendances installées.');
  const project=resolve(input),runner=join(project,'node_modules/vitest');
  const vitest=JSON.parse(await readFile(join(runner,'package.json'),'utf8')).version;
  if(vitest!=='5.1.2')throw Error('Vitest 5.1.2 requis pour cette reproduction');
  const files={};
  for(const [name,sha] of Object.entries(blobs)){
    const value=(await readFile(join(project,folder,name),'utf8')).replaceAll('\r\n','\n');
    const gitHash=createHash('sha1').update('blob '+Buffer.byteLength(value)+'\0').update(value).digest('hex');
    if(gitHash!==sha)throw Error(name+' diffère de la version '+revision);
    files[name]=value;
  }
  const temp=await realpath(tmpdir());
  const dir=await mkdtemp(join(temp,'andon-intro-'));
  try {
    const cases=[['temoin'],...variants];
    for(const [id,target,before,after] of cases){
      await mkdir(join(dir,id));
      for(const [file,body] of Object.entries(files)){
        if(file===target&&body.split(before).length!==2)throw Error('Mutation ambiguë · '+id);
        await writeFile(join(dir,id,file),file===target?body.replace(before,after):body);
      }
      await writeFile(join(dir,id,'contrat.test.ts'),contract);
    }
    const cfg={resolve:{alias:{vitest:join(runner,'dist/index.js').split(sep).join('/')}},
      test:{environment:'node',include:['*/*.test.ts'],testTimeout:20000,maxWorkers:2}};
    await writeFile(join(dir,'vitest.config.mjs'),'export default '+JSON.stringify(cfg));
    const proc=spawnSync(process.execPath,[join(runner,'vitest.mjs'),'run','--reporter=json','--outputFile=run.json'],
      {cwd:dir,windowsHide:true,timeout:120000,encoding:'utf8'});
    if (proc.error)throw proc.error;
    if(!(await readdir(dir)).includes('run.json'))throw Error((proc.stderr||proc.stdout).slice(-600));
    const report=JSON.parse(await readFile(join(dir,'run.json'),'utf8'));
    if(report.testResults.length!==cases.length*3)throw Error('Collecte des tests incomplète');
    function inspect(id,name){
      const suite=report.testResults.find(s=>s.name.split(sep).join('/').endsWith('/'+id+'/'+name+'.test.ts'));
      if(!suite?.assertionResults.length||suite.assertionResults.some(a=>!['passed','failed'].includes(a.status)))
        throw Error('Suite invalide · '+id+' / '+name+' · '+String(suite?.message||proc.stderr).slice(0,320));
      return suite.assertionResults;
    }
    const outcomes=cases.map(([id,file,before,after,description])=>{
      const suite=[...inspect(id,'intro'),...inspect(id,'frappe')],extra=inspect(id,'contrat');
      const failures=suite.filter(a=>a.status==='failed');
      const caught=extra.filter(a=>a.status==='failed').map(a=>a.title);
      if(id==='temoin'?(failures.length||caught.length):!caught.includes(id))throw Error('Changement de comportement non confirmé · '+id);
      return {id,file,description,assertions:suite.length,failed:failures.length,witnesses:extra.length,witnessFailures:caught};
    });
    const [control,...faults]=outcomes;
    if(faults.some(x=>x.assertions!==control.assertions||x.witnesses!==control.witnesses))throw Error('Périmètre de tests variable');
    const output={repo,revision,folder,blobs,vitest,node:process.version,control,faults};
    await atomicJSON('data/replay/intro.json',output);
    console.log(`Témoin · ${control.assertions} tests du projet et ${control.witnesses} contrôles indépendants réussis`);
    console.table(faults.map(x=>({cas:x.id,échecsProjet:x.failed,écartVérifié:x.witnessFailures.includes(x.id)})));
  } finally {
    const target=await realpath(dir);
    if(dirname(target)!==temp||!basename(target).startsWith('andon-intro-'))throw Error('Dossier temporaire inattendu');
    await rm(target,{recursive:true,force:true});
  }
}
await experiment(process.argv[2]);
