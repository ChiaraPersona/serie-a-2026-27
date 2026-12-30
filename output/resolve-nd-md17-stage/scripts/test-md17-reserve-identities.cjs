const fs=require('node:fs'),assert=require('node:assert/strict');
const d=require('../data/sources/probable-lineups-md17-2026-27.json');
const rows=require('../data/sources/probable-md17-reserve-identities-2026-12-30.json').players;
const identities=require('./player-identity').loadPlayerIdentities(require('node:path').resolve(__dirname,'..'));
assert.equal(d.omittedNonRoster.length,0);assert.equal(d.coverage.players,454);assert.equal(d.coverage.starters,220);
for(const r of rows){assert.equal(identities.resolve(r.teamId,r.alias).playerId,r.playerId);const team=d.teams.find(t=>t.teamId===r.teamId);const p=team.players.find(p=>p.sourceName===r.alias);assert.equal(p.playerId,r.playerId);assert.equal(p.lineupStatus,'reserve');assert.equal(p.currentName,r.canonicalName);const ui=JSON.parse(fs.readFileSync('data/generated/readings/matches/'+team.matchId+'.json'));const projected=ui.artifacts['data/sources/probable-lineups-md17-2026-27.json'].teams.find(t=>t.teamId===r.teamId).players.find(p=>p.sourceName===r.alias);assert.equal(projected.playerId,r.playerId);}
console.log('OK: six exact team-scoped reserve aliases, canonical MD17 and browser projections; 220 starters, 454 linked players, zero omissions.');
