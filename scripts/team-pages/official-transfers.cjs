'use strict';
const registry = require('../../data/sources/team-pages/official-transfers-2026-27.json');
const { statisticsFor } = require('./transfer-season-statistics.cjs');
function hasDeparted(teamId, playerId) {
  return registry.transfers.some(move => move.fromTeamId === teamId && move.playerId === playerId);
}
function applyOfficialTransfers(teamId, players) {
  const result = players.filter(player => !hasDeparted(teamId, player.id));
  for (const move of registry.transfers.filter(move => move.toTeamId === teamId)) {
    if (!move.player || move.player.id !== move.playerId || !move.source?.url) throw new Error(`Trasferimento incompleto: ${move.playerId}`);
    const index = result.findIndex(player => player.id === move.playerId);
    const player = { ...structuredClone(move.player), transferSeasonStatistics: statisticsFor(move.playerId) };
    if (index < 0) result.push(player);
    else result[index] = { ...result[index], ...player };
  }
  return result;
}
module.exports = { applyOfficialTransfers, hasDeparted, registry };
