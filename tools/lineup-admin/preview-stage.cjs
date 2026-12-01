'use strict';
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {root, fixtureData, validate} = require('./model.cjs');
const id = process.argv[2];
if (!/^[a-f0-9-]{36}$/.test(id || '')) throw Error('Invalid draft ID');
const draft = JSON.parse(fs.readFileSync(path.join(root, process.argv[3] === '--calculation' ? 'output/lineup-admin/calculation-inputs' : 'output/lineup-admin/drafts', `${id}.json`), 'utf8'));
validate(draft);
const current = fixtureData(draft.fixtureId);
const target = path.join(root, 'output/lineup-admin/runs', id);
fs.mkdirSync(path.dirname(target), {recursive: true});
fs.mkdirSync(target, {recursive: false});
fs.cpSync(path.join(root, 'scripts'), path.join(target, 'scripts'), {recursive: true, filter: p => !p.includes('__pycache__') && !p.endsWith('.pyc')});
fs.cpSync(path.join(root, 'js'), path.join(target, 'js'), {recursive: true});
fs.mkdirSync(path.join(target, 'tools/lineup-admin'), {recursive: true});
fs.copyFileSync(path.join(__dirname, 'compute.cjs'), path.join(target, 'tools/lineup-admin/compute.cjs'));
fs.copyFileSync(path.join(__dirname, 'full-analysis.cjs'), path.join(target, 'tools/lineup-admin/full-analysis.cjs'));
fs.copyFileSync(path.join(root, 'package.json'), path.join(target, 'package.json'));
fs.writeFileSync(path.join(target, 'input.json'), JSON.stringify({draft, current}));
const report = {fixtureId: draft.fixtureId, draftId: id, provisional: true, promoted: false, published: false,
  benchAvailable: draft.teams.every(t => t.benchConfirmed), status: 'running'};
try {
  execFileSync(process.execPath, ['--experimental-require-module', 'tools/lineup-admin/compute.cjs'], {cwd: target,
    env: {...process.env, NODE_OPTIONS: `--require="${path.join(target, 'scripts/staging-inputs.cjs').replaceAll('\\', '/')}"`,
      PDF_STAGING_SOURCE: root, PDF_STAGING_ROOT: target, SPATIAL_CAPTURE_DISABLED: '1'},
    stdio: 'inherit', timeout: 600000, windowsHide: true});
  Object.assign(report, JSON.parse(fs.readFileSync(path.join(target, 'preview.json'), 'utf8')), {status: 'completed'});
} catch (error) {report.status = 'failed'; report.error = error.message; process.exitCode = 1;}
fs.writeFileSync(path.join(target, 'lineup-admin-report.json'), JSON.stringify(report, null, 2));
