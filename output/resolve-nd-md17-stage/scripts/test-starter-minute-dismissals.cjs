'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {rotationEvidence,starterMinuteEvidence}=require('./predictions/starter-substitute-budget-core.cjs');
const history=JSON.parse(fs.readFileSync('data/normalized/matches.json','utf8')),team='parma',pid='abdoulaye-ndiaye',cutoff='2026-12-19T13:00:00.000Z';
const raw=rotationEvidence(history,team,pid,16,cutoff).current,snapshot=structuredClone(raw),historySnapshot=JSON.stringify(history);
const conditioned=starterMinuteEvidence(history,team,pid,16,cutoff,raw);
assert.deepEqual(raw,snapshot);assert.equal(JSON.stringify(history),historySnapshot);
assert.equal(raw.minutes,413);assert.equal(raw.starterAppearances,5);assert.equal(raw.starterMinutes,368);assert.equal(raw.recentAverageMinutes,69.5);
assert.equal(conditioned.minutes,413);assert.equal(conditioned.shots,raw.shots);assert.equal(conditioned.shotsOnTarget,raw.shotsOnTarget);assert.equal(conditioned.shotsCoverage,raw.shotsCoverage);
assert.equal(conditioned.starterAppearances,4);assert.equal(conditioned.starterMinutes,360);assert.equal(conditioned.recentTeamMatches,3);assert.equal(conditioned.recentAverageMinutes,90);
const id='parma-bologna-2026-27-md-11';
for(const patch of [{eventType:'yellow',card:'yellow'},{postMatchEvent:true},{benchEvent:true},{onPitchAtEvent:false},{team:'bologna',teamId:'bologna'}]){
 const altered=structuredClone(history),m=altered.find(m=>m.id===id);Object.assign(m.bookings.find(e=>e.playerId===pid),patch);
 assert.equal(starterMinuteEvidence(altered,team,pid,16,cutoff,raw),raw,'Ordinary yellow, bench, post-match and other-team events cannot remove a start');
}
for(const eventType of ['redCard','secondYellowCard']){
 const altered=structuredClone(history);altered.find(m=>m.id===id).bookings.find(e=>e.playerId===pid).eventType=eventType;
 assert.equal(starterMinuteEvidence(altered,team,pid,16,cutoff,raw).starterAppearances,4);
}
const substituted=structuredClone(history);substituted.find(m=>m.id===id).substitutions.push({team,playerOutId:pid,minute:8});assert.equal(starterMinuteEvidence(substituted,team,pid,16,cutoff,raw),raw,'A recorded ordinary substitution is not censored as a red-card exit');
const full=structuredClone(history);full.find(m=>m.id===id).playerStats.home.find(p=>p.playerId===pid).minutes=90;assert.equal(starterMinuteEvidence(full,team,pid,16,cutoff,raw),raw,'Stoppage-time red does not censor regulation minutes');
console.log('PASS dismissal minute inputs: actual minutes/shots preserved, red and second yellow only, no bench/post-match/ordinary substitution contamination');
