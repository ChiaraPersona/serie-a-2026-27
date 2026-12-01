'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {root, catalog, fixtureData, validate} = require('./model.cjs');
const protectedFiles = ['data/teams/index.json','data/normalized/predictions.json','data/sources/official-lineups-2026-27.json',
  'data/generated/champions-shared-scenarios.json','data/normalized/official-starter-registry.json','index.html','champions-league.html'];
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
const before = Object.fromEntries(protectedFiles.map(f => [f, hash(f)]));
for (const competition of ['serie-a', 'champions']) {
  const fixture = catalog().find(f => f.competition === competition && fixtureData(f.id).teams.every(t => t.starters.length === 11 && !t.unresolved.length));
  assert(fixture, 'No complete fixture for ' + competition);
  const current = fixtureData(fixture.id);
  const input = {fixtureId: fixture.id, revision: current.revision, status: current.teams.every(t => t.status === 'official') ? 'official' : 'probable',
    teams: current.teams.map(t => ({teamId: t.id, formation: t.formation, starters: [...t.starters], bench: [], benchConfirmed: false}))};
  // Exercise an actual edited XI, without bench confirmation.
  const team = current.teams[0], replacement = team.players.find(p => p.role === team.players.find(p => p.id === input.teams[0].starters[1]).role && !team.starters.includes(p.id));
  assert(replacement); input.teams[0].starters[1] = replacement.id;
  const draft = {...validate(input), id: crypto.randomUUID(), createdAt: new Date().toISOString(), actor: 'preview-test'};
  fs.mkdirSync(path.join(root, 'output/lineup-admin/drafts'), {recursive: true});
  fs.writeFileSync(path.join(root, 'output/lineup-admin/drafts', draft.id + '.json'), JSON.stringify(draft));
  execFileSync(process.execPath, ['tools/lineup-admin/stage.cjs', draft.id], {cwd: root, stdio: 'inherit', timeout: 600000});
  const report = JSON.parse(fs.readFileSync(path.join(root, 'output/lineup-admin/runs', draft.id, 'lineup-admin-report.json')));
  assert.equal(report.status, 'completed'); assert.equal(report.provisional, true); assert.equal(report.published, false); assert.equal(report.promoted, false);
  assert.equal(report.benchAvailable, false); assert.equal(report.engineVersion, require('../../scripts/predictions/engine').ENGINE_VERSION);
  assert.deepEqual(report.inputLineups[0].starters, input.teams[0].starters);
  assert(report.after && Number.isFinite(report.after.expectedGoals.home));
  assert.equal(report.analysis.teams.length, 2);
  for (const [i,t] of report.analysis.teams.entries()) {
    assert.deepEqual(t.starters.map(p=>p.id), input.teams[i].starters);
    assert.equal(t.starters.length,11);assert.equal(t.bench.length,0);
    assert(Number.isFinite(t.projection.shotsTotal?.central));
    assert(t.starters.some(p=>Number.isFinite(p.shots)), 'Individual forecasts must be calculated');
    for (const p of t.starters) {
      assert(p.sot===null||p.shots===null||p.sot<=p.shots);
      assert.equal(p.cardProbability,null,'Comparative card indices must not become probabilities');
    }
  }
  const starters=new Set(input.teams.flatMap(t=>t.starters));
  assert(report.analysis.bookings.every(p=>starters.has(p.id)));
  assert(report.analysis.markets.every(m=>(m.playerIds||[]).every(id=>starters.has(id))));
  console.log(JSON.stringify({competition, fixtureId: fixture.id, run: draft.id, engine: report.engineVersion, expectedGoals: {home: report.after.expectedGoals.home,away:report.after.expectedGoals.away}, probabilities: report.after.probabilities}));
}
assert.deepEqual(Object.fromEntries(protectedFiles.map(f => [f, hash(f)])), before, 'Published inputs or outputs changed');
console.log('PASS: edited XI, optional bench, current engines, real Serie A/Champions previews, canonical/public integrity');
