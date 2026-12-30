const fs=require('node:fs'),assert=require('node:assert/strict');
const {rotationEvidence,allocateMinutes}=require('./predictions/starter-substitute-budget-core.cjs');
const {mergeVerifiedRoster}=require('./team-pages/verified-roster-supplements.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const matches=read('data/normalized/matches.json'),predictions=read('data/normalized/predictions.json').predictions,probable=read('data/sources/probable-lineups-md17-2026-27.json'),supplements=read('data/sources/team-pages/verified-roster-supplements-2026-27.json');
for(const [teamId,playerId,oldRole,shortfall]of [['cagliari','nicola-grandu',null,.6],['torino','alessio-cacciamani','Attaccante',15.488461538461529]]){
 const fixture=teamId==='cagliari'?'cagliari-genoa-2026-27-md-17':'torino-venezia-2026-27-md-17';
 const prediction=predictions.find(p=>p.matchId===fixture),audit=prediction.shooters.starterSubstituteBudget.teams.find(t=>t.teamId===teamId),squad=read(`data/generated/team-pages/${teamId}-squad.json`).players;
 const player=squad.find(p=>p.id===playerId);assert(player);assert.equal(player.role,teamId==='cagliari'?'Difensore':'Centrocampista');
 assert.deepEqual(mergeVerifiedRoster(teamId,squad,supplements),squad,'Canonical supplement must survive rebuilding');
 const lineup=probable.teams.find(t=>t.teamId===teamId),starters=audit.budget.starters,excluded=new Set([...starters.map(p=>p.playerId),...['unavailable','suspended'].flatMap(k=>lineup[k].map(p=>p.playerId))]);
 const candidates=squad.filter(p=>!excluded.has(p.id)&&['Difensore','Centrocampista','Attaccante'].includes(p.role)).map(p=>({playerId:p.id,role:p.role,...rotationEvidence(matches,teamId,p.id,17,'2026-12-30T12:00:00Z')}));
 assert.equal(allocateMinutes(starters,candidates).status,'COMPLETE');
 const old=oldRole?candidates.map(p=>p.playerId===playerId?{...p,role:oldRole}:p):candidates.filter(p=>p.playerId!==playerId);
 const reproduced=allocateMinutes(starters,old);assert.equal(reproduced.reason,'UNASSIGNED_ROLE_MINUTES');assert(Math.abs(reproduced.unassignedMinutes-shortfall)<1e-8);
 assert.equal(audit.status,'COMPLETE');assert.equal(audit.sotBudget.status,'COMPLETE');assert.equal(audit.minutes.unassignedMinutes,0);
 const recovered=audit.minutes.allocations.find(p=>p.playerId===playerId);assert(recovered.minutes>0);assert(recovered.minutes<=recovered.capacity);
 for(const p of prediction.shooters.allPlayers.filter(p=>p.teamId===teamId)){assert(Number.isFinite(p.projectedShots));assert(Number.isFinite(p.projectedShotsOnTarget));assert(p.projectedShotsOnTarget<=p.projectedShots);}
 if(teamId==='cagliari'){assert.equal(player.roleClassifications.classificationConflict,true);assert(player.roleClassifications.observations.some(o=>o.role==='Centrocampista'));const history=rotationEvidence(matches,teamId,playerId,17,'2026-12-30T12:00:00Z');assert.equal(history.namedBenchSamples,3);assert.equal(history.entries,2);assert.equal(history.totalEntryMinutes,77);}
 console.log(`PASS ${teamId}: original abstention reproduced; verified roster correction restores complete shots/SOT budgets`);
}
