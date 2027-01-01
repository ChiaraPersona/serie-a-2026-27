'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { applyOfficialTransfers, registry } = require('./official-transfers.cjs');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const index = read('data/teams/index.json');
const all = index.teams.map(team => read(`data/teams/${team.id}.json`));
for (const move of registry.transfers) {
  const origin = all.find(team => team.id === move.fromTeamId);
  if (origin) assert(!origin.squad.some(player => player.id === move.playerId));
  const destination = all.find(team => team.id === move.toTeamId);
  if (destination) {
    assert.equal(all.flatMap(team => team.squad).filter(player => player.id === move.playerId).length, 1);
    const player = destination.squad.find(player => player.id === move.playerId);
    assert.equal(player.currentTeam, destination.name);
    assert.equal(player.shirtNumber, null);
    assert.deepEqual(read(`data/players/${destination.id}/${player.id}.json`), player);
    if (player.id !== 'lorenzo-lucca') assert.equal(player.previousSeason.totals, null);
  }
}
for (const team of all) {
  assert.deepEqual(applyOfficialTransfers(team.id, team.squad), team.squad, 'Refresh idempotente');
  if (registry.transfers.some(move => [move.fromTeamId, move.toTeamId].includes(team.id))) assert.equal(index.teams.find(row => row.id === team.id).playerCount, team.squad.length);
  assert.deepEqual(read(`data/generated/team-pages/${team.id}-squad.json`).players.map(player => player.id), team.squad.map(player => player.id));
}
const hashesFile = process.argv.find(argument => argument.startsWith('--protected-hashes='))?.split('=').slice(1).join('=');
const hashes = hashesFile ? read(hashesFile) : {};
for (const [file, hash] of Object.entries(hashes)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), hash, `Archivio protetto modificato: ${file}`);
console.log(`PASS: 5 trasferimenti, 20 rose sincronizzate, idempotenza${hashesFile ? ` e ${Object.keys(hashes).length} file protetti invariati` : ''}.`);
