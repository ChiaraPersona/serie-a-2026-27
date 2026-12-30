'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
const identities=require('./player-identity').loadPlayerIdentities(root);
assert.equal(identities.resolve('napoli','Pugliese C.').playerId,'claudio-pugliese');
assert.equal(identities.resolve('napoli','Nikita Contini Baranovsky').playerId,'nikita-contini');
assert.equal(identities.resolve('sassuolo','Pugliese C.'),null);
for(const f of ['data/teams/napoli.json','data/generated/team-pages/napoli-squad.json']){
 const j=read(f),p=(j.squad||j.players).find(p=>p.id==='claudio-pugliese');
 assert(p);assert.equal(p.role,'Portiere');assert.equal(p.shirtNumber,12);assert.equal(p.previousSeason.totals,null);assert.deepEqual(p.previousSeason.entries,[]);
}
const matches=read('data/normalized/matches.json'),byId=new Map(matches.map(m=>[m.id,m]));let checked=0;
for(const f of ['data/normalized/matches.json','data/sources/match-results-2026-27.json']){
 const j=read(f);for(const m of Array.isArray(j)?j:j.matches)for(const side of ['home','away']){
  if(byId.get(m.id||m.matchId)?.[side+'Team']!=='napoli')continue;
  for(const p of m.didNotPlay?.[side]||[])if(['Claudio Pugliese','Nikita Contini Baranovsky'].includes(p.player)){
   assert.equal(p.playerId,p.player==='Claudio Pugliese'?'claudio-pugliese':'nikita-contini');checked++;
  }
 }
}
const official=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId==='sassuolo-napoli-2026-27-md-13');
assert(official.teams.every(t=>t.players.length===11));
assert(official.teams.find(t=>t.teamId==='napoli').substitutes.every(p=>p.playerId));
const report=read('output/napoli-identity-correction-2026-11-30/report.json');
for(const [f,hash]of Object.entries(report.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),hash,f);
const projection=read('data/generated/readings/matches/sassuolo-napoli-2026-27-md-13.json');
assert(JSON.stringify(projection).includes('claudio-pugliese'));
console.log(`PASS canonical identities, ${checked} named bench observations, missing statistics preserved, official XI and unchanged forecasts`);
