'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {start} = require('./server.cjs');
const {root, digest} = require('./model.cjs');
const {summarize} = require('./report.cjs');
const out = path.join(root, 'output/lineup-admin/browser');
const port = Number(process.env.LINEUP_TEST_PORT || 18788);
const server = start({port});
(async () => {
  let browser;
  const canonical = path.join(root, 'data/sources/champions-official-formations-md05-2026-27.json');
  const before = digest(fs.readFileSync(canonical, 'utf8'));
  const results = [];
  try {
    await new Promise(resolve => server.listening ? resolve() : server.once('listening', resolve));
    fs.mkdirSync(out, {recursive: true});
    browser = await chromium.launch({headless: true, channel: 'msedge'});
    for (const width of [1440, 390]) {
      const context = await browser.newContext({viewport: {width, height: 1000}});
      const page = await context.newPage(); const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('dialog', dialog => dialog.accept());
      await page.goto(`http://127.0.0.1:${port}`);
      await page.waitForSelector('[data-team]');
      const savedAnalysis=await page.evaluate(async()=>{const r=await fetch(`/api/latest-analysis?fixtureId=${encodeURIComponent(current.fixture.id)}`);return r.json();});
      if(savedAnalysis.report) {
        const selectedBefore=await page.locator('[data-selected-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.selectedPlayer));
        let recalculations=0;const countCalculations=request=>{if(request.method()==='POST'&&request.url().endsWith('/api/recalculate'))recalculations++;};
        page.on('request',countCalculations);
        await page.reload();await page.waitForSelector('[data-team]');
        await page.waitForFunction(()=>document.querySelector('#feedback h2')?.textContent==='Analisi provvisoria salvata');
        assert.deepEqual(await page.locator('[data-selected-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.selectedPlayer)),selectedBefore);
        assert.equal(recalculations,0,'Reload must not run the engines');page.off('request',countCalculations);
      }
      assert.equal(await page.locator('[data-team]').count(), 2);
      assert.equal(await page.locator('#status').count(),0);
      assert.equal(await page.evaluate(()=>payload().status),'official');
      assert(await page.locator('#calculate').isEnabled(), 'Serie A preview calculation must be connected');
      const emptyTeam = page.locator('[data-team]').first();
      const defaultFormation = await emptyTeam.locator('[data-formation]').inputValue();
      assert(defaultFormation);
      assert.equal(await emptyTeam.locator('[data-slot]').count(), 11);
      assert.equal(await emptyTeam.locator('[data-selected-player]').count(), 11, 'Expected prefilled XI');
      await emptyTeam.screenshot({path: path.join(out, `pitch-prefilled-${width}.png`)});
      await emptyTeam.locator('[data-slot="0"]').click();
      const emptyPicker = emptyTeam.locator('dialog');
      await emptyPicker.locator('[data-pick-player]:enabled').first().click();
      assert.equal(await emptyTeam.locator('[data-selected-player]').count(), 11);
      await emptyTeam.locator('[data-formation]').selectOption('3-5-2');
      const pitchSizes = await page.locator('.pitch').evaluateAll(nodes => nodes.map(n => ({width: n.getBoundingClientRect().width, height: n.getBoundingClientRect().height})));
      assert.deepEqual(pitchSizes[0], pitchSizes[1], 'Both pitches must have identical dimensions with different formations');
      assert.deepEqual(await emptyTeam.locator('[data-line]').evaluateAll(rows => rows.map(row => row.children.length)), [1, 3, 5, 2]);
      assert.equal(await emptyTeam.locator('[data-selected-player]').count(), 11);
      await page.locator('#competition').selectOption('champions');
      await page.waitForFunction(() => current?.fixture.competition === 'champions' && document.querySelectorAll('[data-slot]').length === 22);
      assert.equal(await page.locator('.team-heading [data-formation]').count(), 2);
      assert.equal(await page.locator('.count').count(), 0);
      await page.locator('#review').click();
      await page.waitForFunction(() => document.querySelector('#feedback').textContent.includes('Formazioni pronte'));
      assert((await page.locator('#feedback').innerText()).includes('11 titolari'), 'Restored XI must remain complete');
      // Remove one starter and verify that an invalid XI cannot be saved.
      const firstTeam = page.locator('[data-team]').first();
      const first = firstTeam.locator('[data-slot="0"]');
      const originalId = await first.getAttribute('data-selected-player');
      await first.click(); await firstTeam.getByRole('button', {name: 'Libera questa posizione'}).click();
      await page.locator('#save').click();
      await page.waitForFunction(() => document.querySelector('#feedback').textContent.includes('esattamente 11'));
      await first.click();
      const picker = firstTeam.locator('dialog');
      assert.equal(await picker.locator('[data-matching-role]').textContent(), 'Portiere');
      assert(await picker.locator('[data-pick-player]').evaluateAll(nodes => nodes.length > 0 && nodes.every(node => /Portiere|Già titolare|In panchina/.test(node.textContent))));
      await picker.locator('[data-other-role]').click();
      const otherStarterId = await firstTeam.locator('[data-slot="1"]').getAttribute('data-selected-player');
      assert.equal(await picker.locator(`[data-pick-player="${otherStarterId}"]`).count(), 0, 'Already assigned starter must be hidden');
      await picker.locator('input[type="search"]').fill('zzzz-no-player');
      assert.equal(await picker.locator('[data-pick-player]').count(), 0);
      await picker.locator('input[type="search"]').fill('');
      await picker.locator(`[data-pick-player="${originalId}"]`).click();
      // A previous-match reference deliberately does not carry an old bench.
      if (!await firstTeam.locator('[data-remove-bench]').count()) {
        await firstTeam.locator('[data-add-bench]').click();
        await picker.locator('[data-pick-player]:enabled').first().click();
      }
      await page.locator('#note').fill('Verifica pannello locale: formazione canonica invariata.');
      await page.locator('#save').click();
      await page.waitForFunction(() => document.querySelector('#feedback').textContent.includes('Bozza salvata sul computer'));
      const draftBefore = await page.evaluate(() => structuredClone(drafts.find(d => d.id === document.getElementById('draft').value)));
      await page.locator('#draft-name').fill(`La mia formazione ${width}`);
      await page.locator('#rename').click();
      await page.waitForFunction(() => document.querySelector('#feedback h2')?.textContent === 'Bozza rinominata');
      const draftAfter = await page.evaluate(() => structuredClone(drafts.find(d => d.id === document.getElementById('draft').value)));
      assert.equal(draftAfter.name, `La mia formazione ${width}`);
      delete draftAfter.name; delete draftBefore.name;
      assert.deepEqual(draftAfter, draftBefore, 'Renaming must preserve all draft data');
      assert((await page.locator('#draft option:checked').textContent()).includes(`La mia formazione ${width}`));
      const benchId = await firstTeam.locator('[data-remove-bench]').first().getAttribute('data-remove-bench');
      await first.click(); await picker.locator('[data-other-role]').click(); await picker.locator(`[data-pick-player="${benchId}"]`).click();
      assert.equal(await firstTeam.locator(`[data-remove-bench="${benchId}"]`).count(), 0, 'Promoted starter left in bench');
      assert.equal(await firstTeam.locator(`[data-selected-player="${benchId}"]`).count(), 1);
      await page.locator('#restore').click();
      await page.waitForFunction(() => document.querySelector('#feedback').textContent.includes('Bozza ripresa'));
      assert.equal(await page.locator('[data-bench-confirmed]:checked').count(), 0);
      assert.equal(await firstTeam.locator('[data-slot="0"]').getAttribute('data-selected-player'), originalId);
      const iconButtons = firstTeam.locator('.bench-action-icon');
      assert.equal(await iconButtons.count(),3);
      assert(await iconButtons.evaluateAll(buttons=>buttons.every(b=>b.getAttribute('aria-label')&&b.title&&b.querySelector('svg')&&b.offsetWidth===40&&b.offsetHeight===40&&getComputedStyle(b).borderRadius==='50%')));
      const startersBeforeAll = await firstTeam.locator('[data-selected-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.selectedPlayer));
      await firstTeam.locator('[data-add-all-bench]').click();
      const allBench = await firstTeam.locator('[data-remove-bench]').evaluateAll(nodes=>nodes.map(n=>n.dataset.removeBench));
      assert.equal(await firstTeam.locator('.bench-list').isVisible(),false);
      await firstTeam.locator('[data-bench-toggle]').click();
      assert.equal(await firstTeam.locator('.bench-list').isVisible(),true);
      assert.equal(await firstTeam.locator('[data-bench-toggle]').getAttribute('aria-expanded'),'true');
      assert((await firstTeam.locator('[data-bench-toggle]').innerText()).includes(String(allBench.length)));
      await firstTeam.locator('[data-bench-toggle]').click();
      assert.equal(await firstTeam.locator('.bench-list').isVisible(),false);
      const rosterSize = await page.evaluate(id=>current.teams.find(t=>t.id===id).players.length, await firstTeam.getAttribute('data-team'));
      assert.equal(allBench.length, rosterSize - 11);
      assert.equal(new Set([...allBench,...startersBeforeAll]).size,rosterSize);
      await firstTeam.locator('[data-add-all-bench]').click();
      assert.equal(await firstTeam.locator('[data-remove-bench]').count(),allBench.length);
      assert.deepEqual(await firstTeam.locator('[data-selected-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.selectedPlayer)),startersBeforeAll);
      await firstTeam.locator('[data-remove-all-bench]').click();
      assert.equal(await firstTeam.locator('[data-remove-bench]').count(),0);
      assert.deepEqual(await firstTeam.locator('[data-selected-player]').evaluateAll(nodes=>nodes.map(n=>n.dataset.selectedPlayer)),startersBeforeAll);
      await firstTeam.locator('[data-remove-all-bench]').click();
      assert.equal(await firstTeam.locator('[data-remove-bench]').count(),0);
      const existingFormation = await firstTeam.locator('[data-formation]').inputValue();
      const originalSlots = await firstTeam.locator('[data-selected-player]').evaluateAll(slots => slots.map(s => s.dataset.selectedPlayer));
      await firstTeam.locator('[data-formation]').selectOption('4-3-3');
      assert.deepEqual(await firstTeam.locator('[data-selected-player]').evaluateAll(slots => slots.map(s => s.dataset.selectedPlayer)), originalSlots);
      await firstTeam.locator('[data-formation]').selectOption(existingFormation);
      if (width === 1440 && process.argv.includes('--recalculate')) {
        assert.equal(await page.locator('[data-bench-confirmed]:checked').count(), 0);
        await page.locator('#calculate').click();
        await page.waitForFunction(() => /Analisi provvisoria$|Analisi non completata|Aggiornamento non avviato/.test(document.querySelector('#feedback h2').textContent), null, {timeout: 720000});
        assert((await page.locator('#feedback').innerText()).includes('Analisi provvisoria'), await page.locator('#feedback').innerText());
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Horizontal overflow');
      assert.deepEqual(errors, []);
      await page.screenshot({path: path.join(out, `panel-${width}.png`), fullPage: true});
      const runDirectory = path.join(root, 'output/lineup-admin/runs');
      const successful = fs.existsSync(runDirectory) ? fs.readdirSync(runDirectory).map(id => path.join(runDirectory, id)).filter(dir => fs.existsSync(path.join(dir, 'lineup-admin-report.json')))
        .map(dir => ({dir, report: JSON.parse(fs.readFileSync(path.join(dir, 'lineup-admin-report.json'), 'utf8'))})).filter(run => run.report.status === 'completed' && run.report.analysis).sort((a,b)=>b.report.generatedAt.localeCompare(a.report.generatedAt))[0] : null;
      if (successful) {
        const report = {...successful.report, before: successful.report.before ?? summarize(root, successful.report.fixtureId), after: successful.report.after ?? summarize(successful.dir, successful.report.fixtureId)};
        await page.evaluate(report => {feedback('Risultato della prova isolata'); showProjection(report);}, report);
        assert.equal(await page.locator('.projection tr').count(), 7);
        for (const section of ['teams','players','bookings','markets']) assert.equal(await page.locator(`[data-analysis="${section}"]`).count(), 1);
        assert.equal(await page.locator('[data-analysis="players"] tbody tr').count(), report.analysis.teams.reduce((n,t)=>n+t.starters.length+t.bench.length,0));
        assert.equal(await page.locator('[data-analysis="players"]').getByText(report.analysis.teams[0].starters[0].name,{exact:true}).first().count(), 1);
        for (const limit of report.after.limits) assert((await page.locator('#feedback').innerText()).includes(limit), 'Model limit missing');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        await page.locator('#feedback').screenshot({path: path.join(out, `projection-${width}.png`)});
        await page.locator('[data-analysis="players"]').screenshot({path: path.join(out, `individuals-${width}.png`)});
      }
      results.push({width, checks: 'pitch slots, formation change, player search, duplicate prevention, bench promotion, XI validation, save/restore, responsive layout, no browser errors'});
      await context.close();
    }
    assert.equal(digest(fs.readFileSync(canonical, 'utf8')), before, 'Canonical lineup modified');
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
    console.log('PASS desktop/mobile: ' + JSON.stringify(results));
  } finally {await browser?.close(); server.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
