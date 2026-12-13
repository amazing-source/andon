import {source,projectEdition} from './edition.mjs';
import {readFile} from 'node:fs/promises';
import {deepStrictEqual,equal} from 'node:assert/strict';

const json=async path=>JSON.parse(await readFile(path,'utf8'));
const get=async url=>{
  const headers={'User-Agent':'Andon-Quality-Audit'};
  if(url.startsWith('https://api.github.com/')&&process.env.GITHUB_TOKEN) headers.Authorization='Bearer '+process.env.GITHUB_TOKEN;
  const r=await fetch(url,{headers,signal:AbortSignal.timeout(60000)});
  if (!r.ok) throw Error(`HTTP ${r.status} · ${url}`);
  return r.json();
};
const fixtures=await Promise.all(Object.entries(source.files).map(async ([name,path])=>
  [name,await get(`https://raw.githubusercontent.com/${source.repository}/${source.ref}/${path}`)]));
const normalized=projectEdition(Object.fromEntries(fixtures),await json('data/registrations.json'));
deepStrictEqual(normalized,await json('data/edition.json'));
console.log('Relevés du défi identiques · '+normalized.projects.length+' dépôts · '+source.ref);
if(process.argv.includes('--checks')) {
  const snapshot=await json('data/github.json');
  let checked=0;
  for(const t of snapshot.projects) for(const p of t.pulls) for(const c of p.checks) {
    const row=await get(`https://api.github.com/repos/${t.repo}/check-runs/${c.id}`);
    equal(row.app.slug,'sonarqubecloud');
    equal(row.head_sha,c.sha);
    equal(new URL(row.details_url).searchParams.get('pullRequest'),String(p.number));
    equal(row.completed_at,c.at);
    equal(row.output.title.toLowerCase(),c.gate==='pass'?'quality gate passed':'quality gate failed');
    if(c.coverage!=null) equal(Number(/\[([\d.]+)% Coverage on New Code/i.exec(row.output.summary)?.[1]),c.coverage);
    checked++;
  }
  console.log(checked+' contrôles vérifiés sur GitHub.');
}
