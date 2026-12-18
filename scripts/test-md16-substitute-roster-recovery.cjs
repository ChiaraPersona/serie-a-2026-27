'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {allocateMinutes,rotationEvidence}=require('./predictions/starter-substitute-budget-core.cjs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const matches=read('data/normalized/matches.json'),predictions=read('data/normalized/predictions.json').predictions;
const probable=read('data/sources/probable-lineups-md16-2026-27.json');
for(const [teamId,playerId,fixtureId]of [['lazio','diogo-leite','frosinone-lazio-2026-27-md-16'],['bologna','marco-libra','fiorentina-bologna-2026-27-md-16']]){
 const squad=read(`data/generated/team-pages/${teamId}-squad.json`).players;
 const prediction=predictions.find(p=>p.matchId===fixtureId),audit=prediction.shooters.starterSubstituteBudget.teams.find(t=>t.teamId===teamId);
 const recovered=squad.find(p=>p.id===playerId);assert(recovered);assert.equal(recovered.dataQuality.uncertainAssociation,false);
 const starters=audit.budget.starters,ids=new Set(starters.map(p=>p.playerId));
 const lineup=probable.teams.find(t=>t.matchId===fixtureId&&t.teamId===teamId);
 const unavailable=new Set(['unavailable','suspended'].flatMap(k=>(lineup[k]||[]).map(p=>p.playerId)));
 const candidates=squad.filter(p=>!ids.has(p.id)&&!unavailable.has(p.id)&&['Difensore','Centrocampista','Attaccante'].includes(p.role)).map(p=>({playerId:p.id,role:p.role,...rotationEvidence(matches,teamId,p.id,16,'2026-12-18T00:00:00Z')}));
 assert.equal(allocateMinutes(starters,candidates.filter(p=>p.playerId!==playerId)).reason,'UNASSIGNED_ROLE_MINUTES','Missing roster profile must reproduce the abstention');
 assert.equal(allocateMinutes(starters,candidates).status,'COMPLETE');
 assert.equal(audit.status,'COMPLETE');assert.equal(audit.sotBudget.status,'COMPLETE');
 for(const row of prediction.shooters.allPlayers.filter(p=>p.teamId===teamId)){assert(Number.isFinite(row.projectedShots));assert(Number.isFinite(row.projectedShotsOnTarget));assert(row.projectedShotsOnTarget<=row.projectedShots);}
 console.log(`PASS ${teamId}: missing profile reproduces abstention; verified roster restores joint shots/SOT budget`);
}
