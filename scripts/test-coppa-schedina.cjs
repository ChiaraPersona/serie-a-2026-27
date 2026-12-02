const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),data=require('../data/normalized/schedina-coppa-ottavi.json');
const readings=require('../data/normalized/coppa-readings-2026-27.json');
const {readJsonFile}=require('./sisal/dataset-store.cjs'),odds=readJsonFile('data/normalized/odds/sisal/coppa-italia.json');
assert.deepEqual(data.fixtureIds,['oct-1','oct-4','oct-6']);
const allLegs=data.marketCatalog.matches.flatMap(m=>m.selections),legs=allLegs.filter(l=>l.suggestionAnalysis?.suggested);
assert(legs.some(l=>l.marketScope==='player'));
const confirmedFixtures=require('../data/sources/coppa-official-lineups-2026-27.json').fixtures;
for(const f of confirmedFixtures){const ids=new Set(f.teams.flatMap(t=>t.players.map(p=>p.playerId)));assert(allLegs.filter(l=>l.matchId===f.matchId&&l.marketScope==='player').every(l=>ids.has(l.playerId)));}
const {assessSuggestion}=require('./md06-suggested-forecasts');
const {evaluateCandidate,chooseShotsThreshold,chooseSotThreshold}=require('./md06-player-forecast-integration');
for(const leg of legs){
 const fixture=readings.fixtures.find(f=>f.match.id===leg.matchId),row=fixture.scenario.technical.marketEvaluation.rows.find(r=>r.providerSelectionId===leg.providerSelectionId);
 if(leg.marketScope==='player'){
  const player=fixture.scenario.prediction.shooters.allPlayers.find(p=>p.playerId===leg.playerId),metric=leg.suggestionAnalysis.family;
  assert(player);assert(evaluateCandidate(player,metric,leg.forecastEvidence.sources,leg.lineupEligibility).eligible);
  const threshold=(metric==='shots'?chooseShotsThreshold:chooseSotThreshold)(player);assert.equal(leg.threshold,threshold.count-.5);
  assert.equal(leg.betSelection.evaluation.individualReference.modelProbabilityPct,Number((threshold.probability*100).toFixed(2)));
  for(const key of ['modelProbabilityPct','fairOdds','expectedValuePct'])assert.equal(leg.betSelection.evaluation[key],null);
 }else{assert(assessSuggestion(leg).eligible);assert.equal(row.modelProbabilityPct,leg.betSelection.evaluation.modelProbabilityPct);}
 assert.equal(leg.publication.status,'PRELIMINARY');
 const mapping=require('../data/sources/coppa-provider-fixtures-2026-27.json').fixtures.find(f=>f.matchId===leg.matchId);
 const event=odds.events.find(e=>e.providerEventId===mapping.providerEventId),market=event.markets.find(m=>m.providerMarketId===leg.providerMarketId);assert(market.selections.some(s=>s.providerSelectionId===leg.providerSelectionId&&s.odds===leg.odds));
 assert(!/UNDER/.test(leg.selection));assert.equal(leg.context.competition,'coppa-italia');
}
const official=require('../data/sources/coppa-official-lineups-2026-27.json').fixtures[0],starters=new Set(official.teams.flatMap(t=>t.players.map(p=>p.playerId)));
assert(legs.filter(l=>l.matchId==='oct-1'&&l.marketScope==='player').every(l=>starters.has(l.playerId)));
assert(!legs.some(l=>l.matchId==='oct-1'&&l.selection==='2'&&l.market==='1X2 ESITO FINALE'));
assert(allLegs.some(l=>l.matchId==='oct-1'&&l.selection==='2'&&l.market==='1X2 ESITO FINALE'&&l.suggestionAnalysis.reasons.includes('NOT_COHERENT_WITH_PREVALENT_SCENARIO')));
assert.equal(allLegs.filter(l=>l.marketScope==='player'&&l.odds===null&&l.suggestionAnalysis?.suggested).length,0);
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),origin=`http://127.0.0.1:${server.address().port}`,errors=[],out=path.join(root,'output/coppa-readings');
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:1000});await page.goto(origin+'/schedina.html?competizione=coppa-italia&turno=ottavi');await page.waitForSelector('[data-coppa-workspace]');
   assert.equal(await page.locator('[data-match-panel]').count(),3);assert.equal(await page.locator('.betting-market-row[data-personal-pick]').count(),legs.length);assert.equal(await page.locator('.betting-match-reading-link').count(),3);
   assert(!(await page.locator('[data-match-id="oct-1"]').textContent()).includes('Genoa vincente'));
   await page.locator('[data-match-open-all]').click();const individual=legs.find(l=>l.marketScope==='player'&&l.matchId==='oct-1'),pick=page.locator(`[data-personal-pick="${individual.selectionId}"]`).first();await pick.click();assert.equal(await pick.getAttribute('aria-pressed'),'true');
   await page.reload();await page.waitForSelector('[data-coppa-workspace]');assert.equal(await page.locator('.betting-market-row[aria-pressed="true"]').count(),1);
   await page.locator('[data-match-open-all]').click();assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),`Overflow ${width}`);
   await page.screenshot({path:path.join(out,`schedina-${width}.png`),fullPage:true});
   await page.goto(origin+'/lettura.html?match=oct-1');await page.waitForSelector('.rd-shell[data-reading-ready="true"]');await page.locator('#lettura-pronostici > summary').click();
   const readingPick=page.locator(`[data-rd-pick="${individual.selectionId}"]`);assert.equal(await readingPick.getAttribute('aria-pressed'),'true');await readingPick.click();assert.equal(await readingPick.getAttribute('aria-pressed'),'false');await readingPick.click();
   await page.goto(origin+'/schedina.html?competizione=coppa-italia&turno=ottavi');await page.waitForSelector('[data-coppa-workspace]');assert.equal(await page.locator('.betting-market-row[aria-pressed="true"]').count(),1);await page.locator('[data-match-open-all]').click();await page.locator('.betting-market-row[aria-pressed="true"]').click();
  }
  await page.goto(origin+'/schedina.html');await page.waitForSelector('[data-coppa-round]');assert.equal(await page.locator('[data-coppa-round]').count(),1);
  await page.goto(origin+'/schedina.html?giornata=14');await page.waitForSelector('.betting-match-panel');assert.equal(await page.locator('[data-coppa-workspace]').count(),0);assert.equal(await page.locator('[data-match-panel]').count(),10);assert.equal(await page.locator('.betting-market-row[aria-pressed="true"]').count(),0);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'schedina-checks.json'),JSON.stringify({fixtures:data.fixtureIds,legs:legs.length,widths:[390,1440],errors},null,2));console.log('PASS Coppa schedina: contratti e criteri esistenti, 3 partite, salvataggio e isolamento Serie A, desktop/mobile.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
