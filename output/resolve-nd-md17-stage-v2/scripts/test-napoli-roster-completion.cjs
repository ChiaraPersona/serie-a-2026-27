'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
const {mergeVerifiedRoster}=require('./team-pages/verified-roster-supplements.cjs');
const supplements=read('data/sources/team-pages/verified-roster-supplements-2026-27.json');
const team=read('data/teams/napoli.json'),ids=new Set(supplements.teams.napoli.players.map(p=>p.id));
assert.equal(ids.size,7);
// Simulate the fantasy filter used by the real builder: verified youth must survive.
const base=team.squad.filter(p=>!ids.has(p.id));
const rebuilt=mergeVerifiedRoster('napoli',base,supplements);
assert.equal(rebuilt.length,base.length+7);
assert.equal(mergeVerifiedRoster('napoli',rebuilt,supplements).length,rebuilt.length);
assert.equal(mergeVerifiedRoster('inter',base,supplements),base);
assert.equal(rebuilt.find(p=>p.id==='costantino-favasuli').role,'Difensore');
assert(rebuilt.find(p=>p.id==='costantino-favasuli').roleClassifications.classificationConflict);
for(const p of rebuilt.filter(p=>ids.has(p.id))){assert.equal(p.previousSeason.totals,null);assert.deepEqual(p.previousSeason.entries,[]);}
const identities=require('./player-identity').loadPlayerIdentities(root);
assert.equal(identities.resolve('napoli','Milton Pereyr').playerId,'milton-pereyra');
assert.equal(identities.resolve('inter','Milton Pereyr'),null);
const matches=read('data/normalized/matches.json'),byId=new Map(matches.map(m=>[m.id,m]));let count=0;
for(const file of ['data/normalized/matches.json','data/sources/match-results-2026-27.json']){
 const data=read(file);for(const m of Array.isArray(data)?data:data.matches)for(const side of ['home','away']){
  if(byId.get(m.id||m.matchId)?.[side+'Team']!=='napoli')continue;
  for(const p of m.didNotPlay?.[side]||[]){assert(p.playerId,`${file}: ${m.id||m.matchId}: ${p.player}`);if(ids.has(p.playerId))count++;}
 }
}
const report=read('output/napoli-roster-completion-2026-11-30/report.json');
for(const [file,hash]of Object.entries(report.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),hash,file);
assert(report.preMatchCrossRoleSubstitutions.every(s=>byId.get(s.matchId).matchday<13));
console.log(`PASS 7 persistent youth profiles, ${count} linked bench records, no unresolved bench IDs, role conflict recorded, forecasts/catalogs unchanged`);
