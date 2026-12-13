import {analyze, defaults} from './engine.mjs';
import {dayOf, period, shiftDay} from './period.mjs';
import {fleet} from './fleet.mjs';

function quote(label) {
  return String(label).replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('\n','\\n');
}

export function exposition(data, days=30, reference=new Date()) {
  const end = dayOf(reference);
  const window = period(shiftDay(end,1-days),end);
  window.to = Math.min(window.to,reference.getTime());
  const families = new Map();
  const portfolio=fleet(data,reference);
  const rows=new Map(portfolio.rows.map(r=>[r.repo,r]));
  for (const project of data.projects) {
    const labels = 'repo="'+quote(project.repo)+'",team="'+quote(project.team)+'"';
    function gauge(name,help,value,extra='') {
      if (!Number.isFinite(value)) return;
      const key='andon_'+name;
      if (!families.has(key)) families.set(key,['# HELP '+key+' '+help,'# TYPE '+key+' gauge']);
      families.get(key).push(key+'{'+labels+extra+'} '+value);
    }
    const row=rows.get(project.repo);
    gauge('portfolio_score','Quality points on observed criteria only, out of 100.',row.score);
    gauge('portfolio_target','Application quality target out of 100.',row.policy.target);
    gauge('portfolio_status','One current decision per application.',1,',status="'+row.priority+'"');
    gauge('portfolio_checked_ratio','Share of merged PRs with a verdict on their final revision.',row.checks==null?null:row.checks/100);
    gauge('production_scan_current','Fresh full production scan with deployment evidence.',Number(row.covered));
    gauge('scan_collection_error','One when the latest Trivy import failed.',Number(row.failed.length>0));
    for(const scan of row.scans){
      const label=',scope="'+quote(scan.scope)+'"';
      gauge('scan_timestamp_seconds','Time Trivy generated this report.',Date.parse(scan.at)/1000,label);
      gauge('scan_packages','Distinct versioned package URLs in this scan.',scan.count,label);
    }
    for(const issue of project.inventory?.issues||[])if(!issue.closed){
      gauge('dependency_alert','Unresolved high or critical finding by scope.',1,
        ',cve="'+quote(issue.id)+'",scope="'+quote(issue.scope)+'",severity="'+quote(issue.severity)+'"');
    }
    const a=analyze([project],{...window,goals:{...defaults,...project.goals}});
    gauge('snapshot_timestamp_seconds','Time when the snapshot was collected.',Date.parse(data.capturedAt)/1000);
    gauge('window_days','Calendar days in the reporting window.',days);
    gauge('pr_first_pass_ratio','Share of first observed PR gates that passed.',a.firstRate==null?null:a.firstRate/100);
    gauge('pr_first_pass_samples','PRs with a first observed gate.',a.first.length);
    gauge('pr_gate_p90_seconds','P90 scan job to gate verdict.',a.feedback);
    gauge('pr_recovery_median_seconds','Median observed red to green on a PR.',a.recovery);
    gauge('pr_recovered','Resolved PR gate episodes started in the window.',a.recovered.length);
    gauge('pr_recovered_within_target_ratio','Eligible PR episodes recovered before or at the target.',a.recoverySla.rate==null?null:a.recoverySla.rate/100);
    gauge('pr_unresolved','PR gate episodes without recovery started in the window.',a.unclosed.length);
    gauge('pr_cycle_median_seconds','Median open to merge time.',a.cycle);
    gauge('main_gate_conflicts','Failed main gate with successful workflow.',a.conflicts.length);
    const latest=a.branchLast[0];
    if (['pass','fail'].includes(latest?.gate)) gauge('main_gate_pass','Last main Sonar gate.',Number(latest.gate==='pass'));
    for (const m of a.metrics) if (m.ok!==null) {
      gauge('objective_met','One if observed value meets configured target.',Number(m.ok),',objective="'+m.key+'"');
    }
    for (const b of a.breakdown) {
      const kind=',kind="'+b.type+'"';
      gauge('merged_prs','Merged requests by change type.',b.items.length,kind);
      gauge('pr_cycle_by_kind_median_seconds','Median open to merge time by change type.',b.cycle,kind);
    }
    for (const key of ['coverage','duplicated_lines_density','bugs','code_smells','vulnerabilities']) {
      gauge('sonar_'+key,'Latest SonarQube '+key+' in the window.',a.measures.findLast(m=>m[key]!=null)?.[key]);
    }
    const d=a.production;
    gauge('production_deployments_per_day','Production deployments per calendar day.',d.frequency);
    gauge('production_lead_median_seconds','Median commit to production.',d.lead);
    gauge('production_recovery_median_seconds','Median failed deployment recovery time.',d.restore);
    for (const key of ['failure','rework']) gauge('production_'+key+'_ratio','Deployment '+key+' ratio for labeled events.',d[key]==null?null:d[key]/100);
  }
  return [...families.values()].flat().join('\n')+'\n';
}
