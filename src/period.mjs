export function dayOf(value) {
  const d = new Date(value);
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
export function localMidnight(day) {
  const date = Date.parse(day+'T00:00:00Z');
  const hour = Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',hour:'numeric',hourCycle:'h23'}).format(date));
  return date-hour*3600000;
}
export function shiftDay(day, n) {
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}
export function period(start,end) {
  return {from:localMidnight(start), to:localMidnight(shiftDay(end,1))-1,
    days:1+Math.round((Date.parse(end)-Date.parse(start))/86400000)};
}
export function bounds(projects, capturedAt) {
  const dates = [];
  for (const project of projects) {
    for (const p of project.pulls) {
      dates.push(p.created,p.closed,p.merged,p.sonar?.at);
      for (const c of p.checks) dates.push(c.at);
    }
    dates.push(project.sonarGate?.at);
    for (const a of [project.main,project.measures,project.deployments]) for (const d of a) dates.push(d.at,d.restoredAt);
  }
  const times = dates.filter(Boolean).map(Date.parse).filter(Number.isFinite).sort((a,b)=>a-b);
  return [dayOf(times[0] || capturedAt),dayOf(times.at(-1) || capturedAt)];
}
