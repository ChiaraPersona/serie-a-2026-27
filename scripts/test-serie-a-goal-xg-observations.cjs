'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {normalizeGoalXg}=require('./import-serie-a-goal-xg-observations.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const data=read('data/sources/serie-a-goal-xg-observations-2026-27.json'),identities=read(data.identityRegistry),fixtures=new Map(read('data/normalized/matches.json').map(m=>[m.id,m]));
let explicit=0,zeros=0,missing=0;
for(const m of data.matches){
 const {payload}=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.source.rawFile)));
 assert.deepEqual(normalizeGoalXg({payload,fixture:fixtures.get(m.matchId),identities,source:m.source}),m);
 for(const side of ['home','away'])for(const p of m.playerStats[side]){
  if(p.method==='observed-stat'){explicit++;assert(p.expectedGoals>=0);}
  else if(p.method==='verified-no-shots'){zeros++;assert.equal(p.expectedGoals,0);assert.equal(p.shotIds.length,0);assert(m.coverage[side].shotMapComplete);}
  else{missing++;assert.equal(p.expectedGoals,null);}
 }
}
assert.equal(data.matches.length,160);assert.equal(explicit,2504);assert.equal(zeros,2565);assert.equal(missing,1);
const m=data.matches[0],{payload}=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.source.rawFile))),fixture=fixtures.get(m.matchId),zero=m.playerStats.home.find(p=>p.method==='verified-no-shots');
const incomplete=structuredClone(payload);incomplete.content.shotmap.shots.pop();
const result=normalizeGoalXg({payload:incomplete,fixture,identities,source:m.source});
// Incomplete team shot maps cannot certify a zero for a player without explicit xG.
const side=payload.content.shotmap.shots.at(-1).teamId===payload.general.homeTeam.id?'home':'away';
const noShot=data.matches[0].playerStats[side].find(p=>p.method==='verified-no-shots');
assert.equal(result.playerStats[side].find(p=>p.playerId===noShot.playerId).expectedGoals,null);
const knownZero=structuredClone(payload),player=knownZero.content.playerStats[zero.providerPlayerId];
player.stats[0].stats['Expected goals (xG)']={key:'expected_goals',stat:{value:0,type:'double'}};
const observedZero=normalizeGoalXg({payload:knownZero,fixture,identities,source:m.source}).playerStats.home.find(p=>p.playerId===zero.playerId);
assert.equal(observedZero.expectedGoals,0);assert.equal(observedZero.method,'observed-stat');
assert.throws(()=>normalizeGoalXg({payload,fixture:{...fixture,date:'2027-01-01'},identities,source:m.source}),/Different date/);
console.log(JSON.stringify({pass:true,fixtures:160,explicitXg:explicit,documentedZeroShots:zeros,unavailableXg:missing,rawReplay:true,incompleteShotMapsCannotBecomeZero:true}));
