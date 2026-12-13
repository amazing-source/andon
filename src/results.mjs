import {priority,challengeDefaults} from './challenge.mjs';

export const scoreRows=(ranking,goals=challengeDefaults)=>ranking.map(t=>({
  rang:t.rank,equipe:t.team,repo:t.repo,points:t.score.low,plafond:t.score.high,
  meilleur_rang:t.best,pire_rang:t.worst,livraison_60:t.score.delivery,historique_40:t.score.history,
  manquants:t.score.missing.join(' '),couverture_finale:t.final.coverage,
  heures_echantillonnees:t.score.hours.length,releves:t.points.length,cible_tenue:t.score.achieved,
  pr_fusionnees:t.pr.merged,fonctionnalites:t.pr.counts.feature,correctifs:t.pr.counts.fix,
  maintenance:t.pr.counts.maintenance,documentation:t.pr.counts.docs,a_qualifier:t.pr.counts.unknown,
  cycle_median_s:t.pr.cycle,pr_evaluees:t.pr.evaluated,dernier_sha_rouge:t.pr.redAtMerge,
  protection_pct:t.pr.protection,episodes:t.pr.incidents.length,reprises:t.pr.restored.length,
  avant_fusion:t.pr.restored.filter(x=>x.merged).length,resilience_source:t.published.resilience,
  dans_le_delai:t.pr.onTime,parent_direct:t.pr.next,reprise_mediane_s:t.pr.median,
  rang_source:t.published.rank,score_source:t.published.score,eligible_source:t.published.eligible,
  rang_rescan:t.published.replayRank,score_rescan:t.published.replayScore,
  cible_couverture:goals.coverage,cible_qualite:goals.quality,delai_min:goals.minutes,
  poids_pr:goals.prWeight??0,points_pr_min:t.score.simulation?.low??null,points_pr_max:t.score.simulation?.high??null,
  priorite:priority(t,goals),lien:'https://github.com/'+t.repo
}));

export const analysisUrl=a=>'https://sonarcloud.io/api/qualitygates/project_status?analysisId='+encodeURIComponent(a.analysis);
export function fusionRows(teams) {
  return teams.flatMap(t=>t.fusions.rows.map(p=>{
    const root='https://github.com/'+t.repo;
    return {equipe:t.team,repo:t.repo,pr:p.number,cible:p.base,fusion:p.merged,lien_pr:root+'/pull/'+p.number,
      sha_pr:p.sha,avant:p.before?.gate??null,controle_avant:p.before?.at??null,
      lien_avant:p.before?root+'/runs/'+p.before.id:null,controles_non_concluants:p.earlierChecks,
      sha_fusion:p.mergeSha??null,lien_commit:p.mergeSha?root+'/commit/'+p.mergeSha:null,
      historique_accessible:t.fusions.sonar?.available??null,apres:p.after?.gate??null,
      analyse_apres:p.after?.at??null,criteres_en_echec:p.after?.reasons?.join(' ')??null,
      lien_apres:p.after?analysisUrl(p.after):null};
  }));
}

export function competitionMetrics(rows,diagnosis,standings=[]) {
  const proofs=new Map(diagnosis?.profiles.map(p=>[p.id,p]));
  const places=new Map(standings.map(p=>[p.id,p.scenarios.standard]));
  const values={
    decision_rank:t=>places.get(t.id)?.eligible?.rank,decision_rank_all:t=>places.get(t.id)?.all.rank,
    decision_points:t=>places.get(t.id)?.low,decision_unverified:t=>places.get(t.id)?.unverified,
    points_min:t=>t.score.low,points_max:t=>t.score.high,coverage_percent:t=>t.final.coverage,
    merged_pull_requests:t=>t.pr.merged,observed_pull_requests:t=>t.pr.evaluated,
    post_merge_only:t=>t.fusions?.counts.after,merges_without_verdict:t=>t.fusions?.counts.neither,
    protection_percent:t=>t.pr.protection,red_episodes:t=>t.pr.incidents.length,
    recoveries:t=>t.pr.restored.length,recovery_median_seconds:t=>t.pr.median,
    timely_recoveries:t=>t.pr.onTime,
    coverage_slots_met:t=>proofs.get(t.id)?.history.pass,
    coverage_slots_below:t=>proofs.get(t.id)?.history.fail,
    coverage_slots_unknown:t=>proofs.get(t.id)?.history.unknown,
    release_criteria_unmet:t=>proofs.get(t.id)?.delivery.fail,
    merge_validation_complete:t=>proofs.get(t.id)?.mergeState==null?null:Number(proofs.get(t.id).mergeState)
  };
  const lines=[];
  for(const [metric,get] of Object.entries(values)){
    const name='andon_challenge_'+metric;
    lines.push('# HELP '+name+' Toyota 2026 fixed snapshot, default thresholds.','# TYPE '+name+' gauge');
    for(const t of rows) {
      const n=get(t);
      if(Number.isFinite(n)) lines.push(`${name}{repo=${JSON.stringify(t.repo)},edition="2026"} ${n}`);
    }
  }
  return lines.join('\n')+'\n';
}
