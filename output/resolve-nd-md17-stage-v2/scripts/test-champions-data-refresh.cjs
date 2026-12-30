'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p));
const source=read('data/sources/champions-pilot-match-stats-2025-27.json');
const current=read('data/normalized/champions-player-stats-2026-27.json');
const squads=read('data/normalized/champions-registered-squads-2026-27.json');
const profiles=read('data/normalized/champions-current-team-profiles.json');
assert.equal(profiles.asOf,current.asOf);assert.equal(profiles.profiles.length,36);
for(const config of source.teams){
 const profile=profiles.profiles.find(p=>p.teamId===config.id);assert(profile);
 const rows=source.matches.filter(m=>m.coverage==='complete'&&[m.home.providerTeamId,m.away.providerTeamId].includes(config.espnTeamId));
 assert.equal(profile.matches,rows.length);
 for(const field of ['totalShots','shotsOnTarget','wonCorners']){
  const values=rows.map(m=>(m.home.providerTeamId===config.espnTeamId?m.home:m.away).statistics[field]).filter(Number.isFinite);
  assert.equal(profile.venues.overall[field].for.mean,values.length?Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(3)):null);
 }
}
assert.equal(current.teams.length,36);
assert.equal(current.summary.players,squads.teams.reduce((n,t)=>n+t.players.length,0));
const fields=['appearances','minutes','shots','shotsOnTarget','goals','assists','yellowCards','foulsCommitted','foulsWon'];
const coverage=Object.fromEntries(fields.map(f=>[f,{available:0,zero:0,missing:0}]));
for(const roster of squads.teams){
 const team=current.teams.find(t=>t.id===({'bod-glimt':'bodo-glimt'}[roster.id]||roster.id));assert(team,roster.id);
 assert.deepEqual(new Set(team.players.map(p=>p.id)),new Set(roster.players.map(p=>p.id)));
 assert.equal(new Set(team.players.map(p=>p.id)).size,team.players.length);
 const config=source.teams.find(t=>t.id===team.id);
 for(const p of team.players){
  const entries=p.currentSeason?.entries||[];
  for(const entry of entries){assert(entry.asOf<=current.asOf);assert(entry.shotsOnTarget==null||entry.shots==null||entry.shotsOnTarget<=entry.shots);}
  assert.equal(p.currentSeason?.totalsScope?.teamId??config.espnTeamId,config.espnTeamId);
  for(const f of fields){const v=p.currentSeason?.totals?.[f];if(v==null)coverage[f].missing++;else{assert(Number.isFinite(v)&&v>=0,team.id+' '+p.id+' '+f);coverage[f].available++;if(v===0)coverage[f].zero++;}}
 }
}
const reportFile='output/champions-data-refresh-'+current.asOf+'/verification.json';
const beforeFile='output/champions-data-refresh-'+current.asOf+'/teams-before.json';
if(fs.existsSync(beforeFile)){
 const before=read(beforeFile),ids=new Set(source.matches.map(m=>`${m.season}|${m.league}|${m.eventId}`));
 for(const m of before.matches)assert(ids.has(`${m.season}|${m.league}|${m.eventId}`),'Lost match '+m.eventId);
 for(const t of before.teams)assert.deepEqual(source.teams.find(x=>x.id===t.id).statisticsProviderIds,t.statisticsProviderIds);
}
const result={status:'PASS',asOf:current.asOf,teams:36,players:current.summary.players,coverage};
fs.mkdirSync(require('node:path').dirname(reportFile),{recursive:true});fs.writeFileSync(reportFile,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
