'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ids=['abdou-salam-konate','vincent-sierro','alessandro-mazzocchi','djibril-diallo','ludovico-varali','karlo-pajsar','gabriele-casentini'];
const team=read('data/teams/parma.json'),ui=read('data/generated/team-pages/parma-squad.json');
for(const id of ids){
 const p=team.squad.find(p=>p.id===id);assert(p,'Missing Parma profile: '+id);
 assert.deepEqual(ui.players.find(p=>p.id===id),p);
 assert.deepEqual(read('data/players/parma/'+id+'.json'),p);
 assert(p.providerIds.legaseriea);assert.equal(p.dataQuality.uncertainAssociation,false);
 assert.equal(p.previousSeason.totals,null,'Unverified previous season stays unknown');
 assert(p.currentSeasonStatistics.coverage.verifiedAppearanceReports===15);
}
const get=id=>team.squad.find(p=>p.id===id).currentSeasonStatistics.totals;
assert.equal(get('vincent-sierro').minutes,657);assert.equal(get('vincent-sierro').shots,4);assert.equal(get('vincent-sierro').shotsOnTarget,2);
assert.equal(get('abdou-salam-konate').minutes,94);assert.equal(get('abdou-salam-konate').shots,1);assert.equal(get('abdou-salam-konate').shotsOnTarget,0);
for(const id of ids.slice(2)){assert.equal(get(id).appearances,0);assert.equal(get(id).minutes,0);assert.equal(get(id).per90.shots,null);}
const fixture=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId==='sassuolo-parma-2026-27-md-16');
assert(fixture.teams.every(t=>[...t.players,...t.substitutes].every(p=>p.playerId)));
console.log('PASS Parma: seven verified profiles, current totals, zero vs unknown, official identities and UI parity');
