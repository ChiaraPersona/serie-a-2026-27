'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {extract,categoryEvidence}=require('./extract-commentary.cjs');
const root=path.resolve(__dirname,'../..'),hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const files=['data/normalized/matches.json','data/normalized/champions-league-2026-27.json','data/normalized/predictions.json','data/sources/team-matchup-profiles-2026-27.json'];
const before=files.map(hash),data=extract(root);
assert.deepEqual(files.map(hash),before,'Extractor changed canonical sources or predictions');
assert.deepEqual(data,JSON.parse(fs.readFileSync(path.join(root,'data/sources/tactical-commentary-evidence-2026-27.json'))));
assert.deepEqual(categoryEvidence('Attempt saved from the right side of the box.','shot-on-target'),[],'Shot position must not imply a tactical phase or flank');
assert.deepEqual(categoryEvidence('Attempt from outside the box after possession.','shot-off-target').map(e=>e.category),['distance']);
assert.deepEqual(categoryEvidence('Assisted with a cross following a corner.','shot-off-target').map(e=>e.category),['set-piece','cross']);
assert.deepEqual(categoryEvidence('Assisted with a through ball following a fast break.','shot-on-target').map(e=>e.category),['transition','central']);
for(const fixture of data.matches){
 assert.equal(fixture.season,'2026-27');
 for(const team of fixture.teams){
  if(team.usable){
   assert.equal(team.coverage.observedAttempts,team.canonicalShots);assert.equal(team.coverage.providerShots,team.canonicalShots);
   assert.equal(new Set(team.contextShots.map(e=>e.id)).size,team.contextShots.length);
   assert(fixture.acquiredAt&&Number.isFinite(Date.parse(fixture.acquiredAt)),'Usable report lacks acquisition date');
   for(const event of team.contextShots){assert.equal(event.teamId,team.teamId);assert(!event.penalty);assert(event.categories.length);assert.equal(new Set(event.categories).size,event.categories.length);}
  }else{assert.deepEqual(team.contextShots,[]);assert.equal(team.coverage.contextAttempts,null);}
 }
}
const partial=data.matches.find(m=>m.fixtureId==='ucl-2026-27-md06-03');
assert.equal(partial.status,'PARTIAL_OR_UNRECONCILED');assert.equal(partial.teams.find(t=>t.teamId==='galatasaray').usable,false);
assert.equal(new Set(data.matches.flatMap(m=>m.teams.filter(t=>t.usable).map(t=>t.teamId))).size,52);
console.log(JSON.stringify({passed:true,...data.summary,checks:['raw fixture/date/season/score identity','canonical shots and provider shots reconciliation','explicit commentary only','overlapping categories retain one shot','penalties excluded from phases','unknown phase not zero','partial mismatch abstention','52 canonical team identities','sources and engine unchanged']},null,2));
