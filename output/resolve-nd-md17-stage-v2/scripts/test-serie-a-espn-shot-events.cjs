'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {normalizeEspnMatch,isShot}=require('./shot-events/espn.cjs');
const {attackingCoordinates}=require('./shot-events/normalize.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const fixtures=read('data/normalized/matches.json'),results=read('data/sources/match-results-2026-27.json');
const dataset=read('data/normalized/serie-a-shot-events-2026-27.json'),manifest=read('data/sources/serie-a-shot-events-manifest-2026-27.json');
const identities=require('./player-identity').loadPlayerIdentities(process.cwd());
let shots=0,ownGoals=0;
for(const source of manifest.sources.filter(s=>s.provider==='ESPN')){
 const bytes=zlib.gunzipSync(fs.readFileSync(source.rawSnapshot));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),source.sha256);
 const raw=JSON.parse(bytes),fixture=fixtures.find(f=>f.id===source.fixtureId),result=results.matches.find(r=>r.matchId===fixture.id);
 const rosters=Object.fromEntries([fixture.homeTeam,fixture.awayTeam].map(t=>[t,read('data/teams/'+t+'.json')]));
 const normalized=normalizeEspnMatch({raw,result,fixture,rosters,identities});
 assert.deepEqual(normalized,dataset.matches.find(m=>m.fixtureId===fixture.id));
 assert(normalized.usable,fixture.id);
 assert(normalized.sides.every(s=>s.shotsReconciled&&s.goalsReconciled));
 shots+=normalized.events.filter(e=>!e.ownGoal).length;
 for(const event of normalized.events){assert.equal(event.xg,null);if(event.ownGoal){ownGoals++;assert.notEqual(event.teamId,event.scoringTeamId);assert.equal(event.goalStatus,'reconciled');}}
 const broken=structuredClone(raw);broken.commentary=broken.commentary.filter(e=>e!==null);
 const sample=broken.commentary.find(isShot);delete sample.play.fieldPositionX;
 const incomplete=normalizeEspnMatch({raw:broken,result,fixture,rosters,identities});
 const missing=incomplete.events.find(e=>e.id.endsWith(':'+sample.play.id));assert.equal(missing.position,null);assert.equal(missing.usable,false);
 const mismatch=structuredClone(raw);mismatch.commentary.splice(mismatch.commentary.findIndex(isShot),1);
 assert.equal(normalizeEspnMatch({raw:mismatch,result,fixture,rosters,identities}).usable,false);
}
// Independent paired-event check covers both teams and both halves. StatMuse
// rounds its native coordinates down to whole percentage units; ESPN retains tenths.
const html=zlib.gunzipSync(fs.readFileSync('data/raw/serie-a-shot-events/calibration/112230.html.gz')).toString();
const comparison=require('./parse-statmuse-game').parseStatmuseHtml(html);
const target=dataset.matches.find(m=>m.fixtureId==='atalanta-napoli-2026-27-md-16');
let paired=0;const periods=new Set(),teams=new Set();
for(const event of comparison.playByPlay.events.filter(e=>e.coordinates&&['goal','shotSaved','shotMissed'].includes(e.type))){
 const elapsedMinute=event.clock.minute+(event.clock.extraMinute?event.clock.extraMinute-1:0);
 const matches=target.events.filter(e=>e.clock.minute===elapsedMinute&&e.clock.second===event.clock.second);
 assert.equal(matches.length,1,'Ambiguous paired shot');
 const actual=matches[0],expected=attackingCoordinates(event.coordinates,event.teamId===comparison.gameData.homeTeam.teamId);
 assert(Math.abs(actual.position.x-expected.x)<=1.01,actual.id+' longitudinal orientation');
 assert(Math.abs(actual.position.y-expected.y)<=1.01,actual.id+' lateral orientation');
 periods.add(actual.period);teams.add(actual.teamId);paired++;
}
assert.equal(paired,29);assert.equal(periods.size,2);assert.equal(teams.size,2);
const current=dataset.matches.filter(m=>m.fixtureId.endsWith('md-16'));
assert.equal(current.length,10);assert(current.every(m=>m.usable));
assert.equal(current.flatMap(m=>m.events).filter(e=>!e.ownGoal).length,280);
console.log(JSON.stringify({reports:manifest.sources.filter(s=>s.provider==='ESPN').length,shots,ownGoals,pairedCoordinateChecks:paired,currentMatchday:{matches:10,shots:280},missingCoordinates:'remain null',xg:'remain null'}));
