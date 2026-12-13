// Projection reproductible des fichiers publics du défi, sans identités de comptes.
export const source = {
  repository:'Haingue/nuitdelinfo2026',
  ref:'e78164c444acbd69ed3d039aea1d6189e623584e',
  files:{board:'data/leaderboard.json', history:'data/scores-history.json',
    scan:'data/rescan-20261211T143636Z.json', replay:'data/rescan-leaderboard-20261211T143636Z.json'}
};

export function projectEdition({board,history,scan,replay},registrations) {
  const start=Date.parse(scan.window_start), end=Date.parse(scan.window_end);
  const same=(a,b)=>a.team===b.team && a.repo===b.repo;
  const ids=new Map(board.map(t=>[t.repo,t.details.identity.repo_id]));
  const groups=new Map();
  for (const {team,repo,path} of registrations) {
    const id=ids.get(repo);
    if (!id) throw Error('Inscription sans dépôt identifié · '+repo);
    if (!groups.has(id)) groups.set(id,[]);
    const row=board.find(b=>same(b,{team,repo}));
    const audit=replay.find(b=>same(b,{team,repo}));
    groups.get(id).push({team,repo,path,rank:row?.rank??null,score:row?.score??null,
      eligible:row?.eligible??null,replayRank:audit?.rank??null,replayScore:audit?.score??null});
  }
  if (board.some(b=>!registrations.some(r=>same(b,r)))) throw Error('Ligne sans inscription');
  const projects=[];
  for (const [id,aliases] of groups) {
    const candidates=aliases.filter(a=>a.rank!=null).map(a=>{
      const row=board.find(b=>same(a,b));
      const samples=scan.teams.find(b=>same(b,a)).snapshots;
      const seen=new Set(), series=[];
      for (const s of samples) {
        const q=s.quality_breakdown, time=Date.parse(s.slot);
        if (!s.sha || s.sha!==s.analysis_sha || seen.has(s.sha) || !(time>=start && time<=end)
          || !q || !Number.isFinite(q.coverage_percent)) continue;
        seen.add(s.sha);
        // Le créneau date la mesure historique. Le SHA désigne le commit retenu pour la grille.
        series.push({at:s.slot,commitAt:s.commit_date,sha:s.sha,coverage:q.coverage_percent,debt:q.technical_debt_ratio_percent});
      }
      series.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.sha.localeCompare(b.sha));
      const points=history[a.team].filter(h=>h.scoring_version===2 && Number.isFinite(h.qualite)
        && Date.parse(h.ts)>=start && Date.parse(h.ts)<=end).map(h=>({at:h.ts,quality:h.qualite}))
        .sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
      return {a,row,series,points,slots:samples.length};
    });
    // Aucun critère ne dépend des points gagnés ou du rang.
    candidates.sort((x,y)=>Object.keys(y.row.details.measures).length-Object.keys(x.row.details.measures).length ||
      y.series.length-x.series.length || y.points.length-x.points.length || (x.a.path<y.a.path?-1:1));
    const {a,row,series,points,slots}=candidates[0];
    const d=row.details,q=d.quality_breakdown;
    const validCount=x=>Number.isInteger(x)&&x>=0?x:null;
    const final={
      at:row.timestamp, gate:q.gate===20?'pass':null, gatePoints:q.gate,
      maintainability:q.maintainability_rating,security:q.security_rating,coverage:q.coverage_percent,
      debt:q.technical_debt_ratio_percent,smells:q.code_smells,tests:d.tests.status,
      high:validCount(d.supply_chain.high),critical:validCount(d.supply_chain.critical)
    };
    projects.push({id,team:a.team,sourceRepo:a.repo,aliases:aliases.sort((a,b)=>a.path<b.path?-1:1),
      published:{rank:a.rank,score:a.score,eligible:a.eligible,resilience:row.breakdown.resilience,
        replayRank:a.replayRank,replayScore:a.replayScore}, final,series,points,slots});
  }
  return {from:scan.window_start,to:scan.window_end,rescanned:scan.generated_at,projects:projects.sort((a,b)=>a.id-b.id)};
}
