'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const source=read('data/sources/team-pages/verified-roster-supplements-2026-27.json');
const {mergeVerifiedRoster}=require('./team-pages/verified-roster-supplements.cjs');
const team=read('data/teams/napoli.json'),generated=read('data/generated/team-pages/napoli-squad.json');
const ids=new Set(source.teams.napoli.players.map(p=>p.id));assert.equal(ids.size,7);
const matches=read('data/normalized/matches.json');
assert(matches.every(m=>!(m.bookings||[]).some(event=>ids.has(event.playerId))),'Non-playing players can still receive bench cards');
for(const p of source.teams.napoli.players){
  for(const actual of [team.squad.find(x=>x.id===p.id),generated.players.find(x=>x.id===p.id),read('data/players/napoli/'+p.id+'.json')]){
    assert(actual);assert.equal(actual.shirtNumber,p.shirtNumber);assert.equal(actual.dateOfBirth,p.dateOfBirth);assert.equal(actual.nationality,p.nationality);assert.equal(actual.status,'primavera');
    assert.equal(actual.previousSeason.totals,null);assert.deepEqual(actual.previousSeason.entries,[]);
    const stats=actual.currentSeasonStatistics;assert.equal(stats.totals.appearances,0);assert.equal(stats.totals.minutes,0);assert.equal(stats.totals.shots,0);assert.equal(stats.totals.shotsOnTarget,0);assert.equal(stats.totals.per90.shots,null);assert.equal(stats.coverage.matchIds.length,14);assert.equal(stats.coverage.youthCompetitionsIncluded,false);
  }
  for(const evidence of p.sources){if(!evidence.rawSnapshot)continue;const bytes=zlib.gunzipSync(fs.readFileSync(evidence.rawSnapshot));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),evidence.sha256);}
}
const stale=team.squad.map(p=>ids.has(p.id)?{...p,shirtNumber:null}:p);
assert(mergeVerifiedRoster('napoli',stale,source).filter(p=>ids.has(p.id)).every(p=>Number.isInteger(p.shirtNumber)));
assert.equal(mergeVerifiedRoster('napoli',team.squad,source).length,team.squad.length);
assert.throws(()=>mergeVerifiedRoster('napoli',[],{teams:{napoli:{players:[{id:'invented',sources:[],dataQuality:{uncertainAssociation:false}}]}}}));
const quotations=read('data/sources/fantacalcio-quotations-2026-27.json');const allowed=new Set(quotations.players.map(p=>p.teamId+':'+p.playerId));
for(const [teamId,s]of Object.entries(source.teams))for(const p of s.players)allowed.add(teamId+':'+p.id);
const teams=read('data/normalized/teams.json');const roster=teams.flatMap(t=>read('data/teams/'+t.id+'.json').squad.map(p=>t.id+':'+p.id));
const profiles=teams.flatMap(t=>fs.readdirSync('data/players/'+t.id).filter(n=>n.endsWith('.json')).map(n=>t.id+':'+n.slice(0,-5)));
assert.equal(roster.length,540);assert.deepEqual(new Set(roster),allowed);assert.deepEqual(new Set(profiles),allowed);assert.equal(profiles.length,allowed.size);
// Frozen-state comparison is opt-in: later authorized lineup refreshes change forecasts.
if(process.argv.includes('--check-frozen-state')){const report=read('output/napoli-seven-profiles-2026-12-06/verification.json');for(const [p,h]of Object.entries(report.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),h,p);}
console.log('PASS 533 listone + 7 verified profiles, persistent enrichment, archived evidence, zero appearances/SOT, null per90 and canonical identity coverage');
