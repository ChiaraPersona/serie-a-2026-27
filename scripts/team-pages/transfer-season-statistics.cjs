'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const numeric = value => typeof value === 'number' && Number.isFinite(value);
const metrics = ['goals', 'assists', 'shots', 'shotsOnTarget', 'cards', 'foulsCommitted', 'foulsWon'];
function normalizedEntry(entry) {
  const totals = { ...entry.totals };
  if (numeric(totals.shots) && numeric(totals.shotsOnTarget) && totals.shotsOnTarget > totals.shots) throw new Error(`SOT incompatibili: ${entry.id}`);
  totals.per90 = Object.fromEntries(metrics.map(field => [field, numeric(totals[field]) && numeric(totals.minutes) && totals.minutes > 0 ? Math.round(totals[field] * 9000 / totals.minutes) / 100 : null]));
  totals.perGame = Object.fromEntries(metrics.map(field => [field, numeric(totals[field]) && totals.appearances > 0 ? Math.round(totals[field] * 100 / totals.appearances) / 100 : null]));
  return { ...entry, totals };
}
function buildDataset() {
  const input = read('data/sources/team-pages/transfer-season-statistics-2026-27.json');
  const matches = read('data/normalized/matches.json');
  return { ...input, players: input.players.map(player => {
    let entries = player.entries;
    const config = player.canonicalMatchAggregation;
    if (config) {
      const sample = matches.filter(match => match.competition === config.competition && match.season === config.season && match.status === 'finished' && match.score && match.date <= config.cutoff && [match.homeTeam, match.awayTeam].includes(config.teamId));
      const rows = sample.flatMap(match => (match.playerStats?.[match.homeTeam === config.teamId ? 'home' : 'away'] || []).filter(row => row.playerId === player.playerId).map(row => ({ match, row })));
      const sum = field => rows.length && rows.every(({ row }) => numeric(row[field])) ? rows.reduce((total, { row }) => total + row[field], 0) : null;
      const cardCoverage = rows.length > 0 && rows.every(({ match }) => Array.isArray(match.bookings));
      const cards = cardCoverage ? rows.reduce((total, { match }) => total + match.bookings.filter(booking => booking.team === config.teamId && booking.playerId === player.playerId).length, 0) : null;
      entries = [{ id: player.primaryEntryId, teamId: config.teamId, team: 'Napoli', competitionId: 'serie-a', competition: 'Serie A', season: '2026/27', country: 'Italia', through: sample.map(match => match.date).sort().at(-1), totals: { appearances: rows.length, starts: rows.every(({ row }) => typeof row.starter === 'boolean') ? rows.filter(({ row }) => row.starter).length : null, minutes: sum('minutes'), ...Object.fromEntries(metrics.filter(field => field !== 'cards').map(field => [field, sum(field)])), cards }, coverage: 'Solo campionato con il Napoli prima del trasferimento; dati aggregati dai referti canonici.', matchIds: rows.map(({ match }) => match.id), sources: rows.map(({ match }) => ({ matchId: match.id, file: config.file, ...match.resultSource })) }];
    }
    return { ...player, entries: entries.map(normalizedEntry) };
  }) };
}
const dataset = buildDataset();
function statisticsFor(playerId) {
  const player = dataset.players.find(row => row.playerId === playerId);
  return player ? { asOf: dataset.asOf, usage: dataset.usage, primaryEntryId: player.primaryEntryId, entries: player.entries } : null;
}
module.exports = { dataset, statisticsFor, normalizedEntry };
