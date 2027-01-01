'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { dataset, normalizedEntry } = require('./transfer-season-statistics.cjs');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
async function main() {
  const { transferSeasonTotals } = await import(pathToFileURL(path.resolve('js/components/transfer-season-statistics.mjs')));
  const expected = {
    'paulos-johannes-abraham': ['frosinone', 30, 2393, 18, 6, 92, 46],
    'andre-luiz-santos-dias': ['napoli', 26, 1607, 4, 2, 19, 6],
    'lorenzo-lucca': ['genoa', 12, 329, 0, 0, 14, 5]
  };
  assert.equal(dataset.players.length, 5);
  for (const [id, [teamId, ...values]] of Object.entries(expected)) {
    const player = read(`data/teams/${teamId}.json`).squad.find(player => player.id === id);
    const totals = transferSeasonTotals(player);
    assert.deepEqual(['appearances', 'minutes', 'goals', 'assists', 'shots', 'shotsOnTarget'].map(field => totals[field]), values);
    assert.equal(totals.priorTransferSample, true);
    for (const field of ['goals', 'assists', 'shots', 'shotsOnTarget', 'cards', 'foulsCommitted', 'foulsWon']) {
      assert.equal(totals.per90[field], Math.round(totals[field] * 9000 / totals.minutes) / 100);
    }
    const generated = read(`data/generated/team-pages/${teamId}-squad.json`).players.find(player => player.id === id);
    assert.deepEqual(player.transferSeasonStatistics, generated.transferSeasonStatistics);
    assert.deepEqual(player, read(`data/players/${teamId}/${id}.json`));
  }
  const cassa = dataset.players.find(player => player.playerId === 'federico-cassa').entries[0];
  assert.equal(cassa.totals.appearances, 0);
  assert(Object.values(cassa.totals.per90).every(value => value === null));
  const panada = dataset.players.find(player => player.playerId === 'simone-panada');
  assert.equal(panada.entries[0].totals.appearances, 0);
  assert.equal(panada.entries[1].totals.appearances, 2);
  assert.equal(panada.entries[1].totals.minutes, 39);
  assert.equal(panada.entries[1].totals.shots, null);
  assert.equal(panada.entries[1].totals.per90.shots, null);
  const andre = dataset.players.find(player => player.playerId === 'andre-luiz-santos-dias');
  assert.equal(andre.entries.reduce((total, entry) => total + entry.totals.appearances, 0), 44);
  assert.equal(andre.entries.find(entry => entry.competitionId === 'copa-do-brasil').totals.shots, null);
  assert.equal(transferSeasonTotals({ transferSeasonStatistics: { usage: 'forecast-input', entries: [] } }), null);
  assert.throws(() => normalizedEntry({ id: 'invalid', totals: { shots: 2, shotsOnTarget: 3 } }));
  const baseline = read('output/transfer-season-statistics-2027-01-01/teams-before.json');
  for (const [file, before] of Object.entries(baseline)) {
    const after = read(file);
    const strip = team => ({ ...team, squad: team.squad.map(({ transferSeasonStatistics, ...player }) => player) });
    assert.deepEqual(strip(after), strip(before), `Dati estranei modificati: ${file}`);
  }
  console.log('PASS: campioni separati, 3 profili attivi, 2 ceduti archiviati, zero/N-D, tiri/SOT, per-90 e dati squadra invariati.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
