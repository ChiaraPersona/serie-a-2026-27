'use strict';
// Read-only audit of canonical statistics and browser projections; report only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const current=read('data/normalized/champions-player-stats-2026-27.json');
const history=read('data/normalized/champions-player-history-context-2025-26.json');
const squads=read('data/normalized/champions-registered-squads-2026-27.json');
const fields=['appearances','minutes','goals','assists','shots','shotsOnTarget','yellowCards','foulsCommitted','foulsWon'];
const report={asOf:current.asOf,counts:{},metrics:{},teams:[],projectionMismatches:[],partialTotals:[]};
const count=k=>report.counts[k]=(report.counts[k]||0)+1;
for(const f of fields)report.metrics[f]={available:0,zero:0,missing:0};
for(const team of current.teams){
 const roster=squads.teams.find(t=>(t.id==='bod-glimt'?'bodo-glimt':t.id)===team.id);
 assert(roster,team.id);
 const ctx=history.teams.find(t=>t.teamId===roster.id);
 const projected=read(`data/generated/champions-teams/${roster.id}.json`).datasets['champions-player-history-context-2025-26.json'].teams[0];
 const rows=[];
 for(const p of team.players){
  const c=ctx.players.find(v=>v.playerId===p.id),ui=projected.players.find(v=>v.playerId===p.id);
  assert(c&&ui,team.id+'/'+p.id);
  count('players');
  const missing=fields.filter(f=>p.currentSeason?.totals?.[f]==null);
  for(const f of fields){const value=p.currentSeason?.totals?.[f];report.metrics[f][value==null?'missing':'available']++;if(value===0)report.metrics[f].zero++;
   if((value??null)!==(c.currentSeason?.totals?.[f]??null))report.projectionMismatches.push({teamId:team.id,playerId:p.id,field:f,canonical:value??null,context:c.currentSeason?.totals?.[f]??null});
   if((c.currentSeason?.totals?.[f]??null)!==(ui.currentSeason?.totals?.[f]??null))report.projectionMismatches.push({teamId:team.id,playerId:p.id,field:f,stage:'browser'});
  }
  for(const e of p.currentSeason?.entries||[])for(const f of e.missingFields||[])if(e[f]!=null)report.partialTotals.push({teamId:team.id,playerId:p.id,competition:e.competition,field:f,value:e[f],status:'partial-sum-with-missing-match-values'});
  if(!missing.length)continue;
  let reason;
  if(!p.providerPlayerId)reason='identity-unresolved';
  else if(!p.currentSeason)reason='no-appearance-in-imported-sample';
  else if(p.dataQuality==='unavailable')reason='evidence-only-in-other-competitions-or-clubs';
  else reason='metric-coverage-incomplete';
  count(reason);
  const observed=p.championsObserved;
  const observationTotals=observed?.totals||observed;
  const observedFields=missing.filter(f=>observationTotals?.[f]!=null);
  if(observedFields.length)count('missing-with-separate-champions-observations');
  if(c.verifiedCurrentStats?.length)count('missing-with-separate-verified-current-evidence');
  const registered=roster.players.find(v=>v.id===p.id);
  rows.push({playerId:p.id,name:p.name,registrationList:registered?.registrationList??null,providerPlayerId:p.providerPlayerId,reason,missingFields:missing,
   competitions:(p.currentSeason?.entries||[]).map(e=>({competition:e.competition,teamId:e.teamId,appearances:e.appearances,missingFields:e.missingFields||[]})),
   separateChampionsFields:observedFields,verifiedCurrentEvidence:c.verifiedCurrentStats||[],historicalMinutes:c.club?.totals?.minutes??null});
 }
 report.teams.push({teamId:team.id,players:team.players.length,withMissingFields:rows.length,listBWithMissingFields:rows.filter(p=>p.registrationList==='B').length,rows});
}
report.counts.playersWithMissingFields=report.teams.reduce((n,t)=>n+t.rows.length,0);
report.counts.listBWithMissingFields=report.teams.reduce((n,t)=>n+t.listBWithMissingFields,0);
const file=`output/champions-data-refresh-${current.asOf}/nd-audit.json`;
fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({counts:report.counts,metrics:report.metrics,projectionMismatches:report.projectionMismatches.length,partialTotals:report.partialTotals.length,report:file}));
assert.equal(report.projectionMismatches.length,0,'Canonical/context/browser disagreement');
