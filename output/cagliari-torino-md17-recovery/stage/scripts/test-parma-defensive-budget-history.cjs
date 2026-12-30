'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {rotationEvidence,starterMinuteEvidence,allocateMinutes}=require('./predictions/starter-substitute-budget-core.cjs');
const {expectedMinutes}=require('./predictions/engine');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const matches=read('data/normalized/matches.json'),source=read('data/sources/match-results-2026-27.json');
for(const [id,side,pid]of [['juventus-parma-2026-27-md-02','away','franco-carboni'],['parma-monza-2026-27-md-03','home','franco-carboni'],['parma-monza-2026-27-md-03','home','dominik-drobnic'],['inter-parma-2026-27-md-06','away','djibril-diallo']]){
 for(const m of [matches.find(m=>m.id===id),source.matches.find(m=>m.matchId===id)]){assert.equal(m.didNotPlay[side].filter(p=>p.playerId===pid).length,1);assert(!m.playerStats[side].some(p=>p.playerId===pid),'Unused bench observation must not create playing minutes or shots');}
}
const fixture='sassuolo-parma-2026-27-md-16',squad=read('data/generated/team-pages/parma-squad.json').players;
const official=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId===fixture).teams.find(t=>t.teamId==='parma');
const cutoff='2026-12-19T13:00:00.000Z';
function compute(history,conditioned=false){const starters=official.players.filter(p=>p.role!=='Portiere').map(p=>{const member=squad.find(m=>m.id===p.playerId),raw=rotationEvidence(history,'parma',p.playerId,16,cutoff).current;const current=conditioned?starterMinuteEvidence(history,'parma',p.playerId,16,cutoff,raw):raw;return {playerId:p.playerId,role:member.role,expectedMinutes:expectedMinutes({player:member,role:member.role},current).expectedMinutes};});const bench=official.substitutes.map(p=>({playerId:p.playerId,role:squad.find(m=>m.id===p.playerId).role,...rotationEvidence(history,'parma',p.playerId,16,cutoff)}));return allocateMinutes(starters,bench);}
const drobnic=rotationEvidence(matches,'parma','dominik-drobnic',16,cutoff);
assert.equal(drobnic.namedBenchSamples,7);assert.equal(drobnic.entries,1);assert.equal(drobnic.totalEntryMinutes,45);assert.equal(drobnic.current.shotsCoverage,6);assert.equal(drobnic.current.shotsOnTargetCoverage,6);
const carboni=rotationEvidence(matches,'parma','franco-carboni',16,cutoff);assert.equal(carboni.namedBenchSamples,11);assert.equal(carboni.entries,0);
for(const pid of ['djibril-diallo','ludovico-varali'])assert.equal(rotationEvidence(matches,'parma',pid,16,cutoff).entries,0,'Ousmane cannot become a defensive youth entry');
const budget=compute(matches);assert.equal(budget.status,'ABSTAIN');assert(Math.abs(budget.unassignedMinutes-(19.6-90/7))<1e-8);
// Reproduce the original 4.6-minute symptom by removing exactly the missing
// Monza bench observation. The production record must use the verified row.
const old=structuredClone(matches);old.find(m=>m.id==='parma-monza-2026-27-md-03').didNotPlay.home=old.find(m=>m.id==='parma-monza-2026-27-md-03').didNotPlay.home.filter(p=>p.playerId!=='dominik-drobnic');assert(Math.abs(compute(old).unassignedMinutes-4.6)<1e-8);
const prediction=read('data/normalized/predictions.json').predictions.find(p=>p.matchId===fixture),audit=prediction.shooters.starterSubstituteBudget.teams.find(t=>t.teamId==='parma');
const corrected=compute(matches,true);assert.equal(corrected.status,'COMPLETE');assert.equal(corrected.unassignedMinutes,0);
assert.equal(corrected.allocations.find(p=>p.playerId==='dominik-drobnic').minutes,6.5);
assert.equal(audit.status,'COMPLETE');assert.equal(audit.minutes.unassignedMinutes,0);assert.equal(audit.sotBudget.status,'COMPLETE');
const players=prediction.shooters.allPlayers.filter(p=>p.teamId==='parma');assert(players.every(p=>Number.isFinite(p.projectedShots)&&Number.isFinite(p.projectedShotsOnTarget)&&p.projectedShotsOnTarget<=p.projectedShots));
const ndiaye=audit.budget.starters.find(p=>p.playerId==='abdoulaye-ndiaye');assert.equal(ndiaye.expectedMinutes,87.5);assert.deepEqual(ndiaye.minuteEvidence.excludedDismissalStarts,[{matchId:'parma-bologna-2026-27-md-11',observedMinutes:8,reason:'VERIFIED_ON_PITCH_DISMISSAL_NOT_REPLACEABLE_SUBSTITUTION'}]);
console.log('PASS Parma: verified bench history, original shortfall reproduced, red-card censoring fixed, 6.5 defensive minutes assigned and complete shots/SOT budgets');
