'use strict';
// Membership-only refresh: preserve statistics, lineups, odds and forecasts.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { applyOfficialTransfers, registry } = require('./official-transfers.cjs');
const { dataset: transferStatistics } = require('./transfer-season-statistics.cjs');
const root = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const write = (file, value) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
};
const index = read('data/teams/index.json');
const ids = new Set(registry.transfers.flatMap(move => [move.fromTeamId, move.toTeamId]));
for (const summary of index.teams.filter(team => ids.has(team.id))) {
  const generatedFile = `data/generated/team-pages/${summary.id}-squad.json`;
  const generated = read(generatedFile);
  generated.players = applyOfficialTransfers(summary.id, generated.players);
  const teamFile = `data/teams/${summary.id}.json`;
  const team = read(teamFile);
  team.squad = applyOfficialTransfers(summary.id, team.squad);
  summary.playerCount = team.squad.length;
  for (const move of registry.transfers.filter(move => move.toTeamId === team.id)) {
    write(`data/players/${team.id}/${move.playerId}.json`, team.squad.find(player => player.id === move.playerId));
  }
  // Keep departed player files as technical history; current membership is the squad.
  write(generatedFile, generated);
  write(teamFile, team);
}
write('data/teams/index.json', index);
write('data/technical-archive/transfer-season-statistics-2027-01-01.json', transferStatistics);
// Season totals stay with their original match sample; only current membership changes.
const leaderboards = read('data/teams/player-leaderboards.json');
function updateMembership(value) {
  if (!value || typeof value !== 'object') return;
  if (value.id && value.currentTeamId) {
    const move = registry.transfers.find(move => move.playerId === value.id);
    if (move?.player) { value.currentTeamId = move.toTeamId; value.currentTeam = move.player.currentTeam; }
  }
  for (const child of Object.values(value)) updateMembership(child);
}
updateMembership(leaderboards);
write('data/teams/player-leaderboards.json', leaderboards);
const assetVersion = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'js/team-squads.js'))).digest('hex').slice(0, 12);
for (const summary of index.teams) {
  const file = path.join(root, `statistiche-squadra/${summary.id}.html`);
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/js\/team-squads\.js\?v=[^"']+/g, `js/team-squads.js?v=${assetVersion}`);
  if (after !== before) fs.writeFileSync(file, after);
}
console.log(`Rose aggiornate da ${registry.transfers.length} trasferimenti ufficiali; nessun pronostico ricalcolato.`);
