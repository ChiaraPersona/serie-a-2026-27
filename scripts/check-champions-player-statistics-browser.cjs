'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/champions-md06-player-statistics');
fs.mkdirSync(out,{recursive:true});
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/schedina-champions-md06.json')));
const playerStatistics=JSON.parse(fs.readFileSync(path.join(root,'data/generated/champions-player-statistics.json')));
const individuals=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/champions-md06-probable-individuals-2026-27.json')));
const data=JSON.parse(fs.readFileSync(path.join(root,'data/generated/champions-shared-scenarios.json'))),fixtures=data.fixtures.filter(f=>f.matchday===6);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(error,bytes)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(error?'Missing':bytes);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const checks=[];
 try{
  browser=await chromium.launch({headless:true,channel:'msedge'});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
   for(const f of fixtures){
    await page.goto(`http://127.0.0.1:${server.address().port}/champions-league.html?match=${f.fixtureId}`);
    await page.waitForSelector('.rd-scenario');await page.waitForLoadState('networkidle');
    const text=await page.locator('#app').innerText();assert(!/NaN|undefined|Infinity/.test(text),f.fixtureId);
    const goals=await page.locator('.rd-scenario [data-statistic="expectedGoals"] b').allTextContents();
    for(const [i,side]of ['home','away'].entries())assert.equal(Number(goals[i].replace(',','.')),f.expectedGoals[side],f.fixtureId+' '+side);
    assert.equal(await page.locator('#lettura-pronostici [data-shared-forecast-id]').count(),catalog.marketCatalog.matches.find(m=>m.matchId===f.fixtureId).suggestions.length,f.fixtureId+' selections');
    assert.match(text,/Riferimento provvisorio/,f.fixtureId+' lineup status');
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),f.fixtureId+' overflow');
    assert.equal(await page.locator('#app :is([data-source-panel],.source-panel,.sources-panel):visible').count(),0);
    assert.deepEqual(errors,[],f.fixtureId);
    await page.waitForSelector('[data-champions-player-statistics]',{state:'attached'});
    for(const t of f.teamProjections){const expected=playerStatistics.teams.find(p=>p.id===t.teamId);const column=page.locator(`[data-statistics-team="${t.teamId}"]`);assert.equal(await column.locator('[data-player-statistics]').count(),expected.players.length,t.teamId+' full roster');
     for(const p of expected.players){const row=column.locator(`[data-player-id="${p.id}"]`),estimate=individuals.fixtures.find(i=>i.fixtureId===f.fixtureId).teams.find(i=>i.teamId===t.teamId).players.find(i=>i.playerId===p.id);const fmt=v=>Number.isFinite(v)?v.toLocaleString('it-IT',{maximumFractionDigits:1}):'—';assert.equal(await row.locator('[data-player-summary-shots]').innerText(),fmt(estimate?.projectedShots));assert.equal(await row.locator('[data-player-summary-sot]').innerText(),fmt(estimate?.projectedSOT));}}
    const first=page.locator('[data-player-statistics]').first();await first.locator(':scope > summary').click();
    assert(await first.locator('[data-player-match-history]').count());assert.equal(await page.locator('[data-retrospective-prematch]').count(),2);assert.equal(await page.locator('[data-player-forecast]').count(),f.teamProjections.reduce((n,t)=>n+playerStatistics.teams.find(p=>p.id===t.teamId).players.length,0));
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),'Expanded stats overflow');
    if(f.fixtureId.endsWith('-04')){await page.locator('#lettura-giocatori').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'players-'+width+'.png')});}
    assert.deepEqual(errors,[]);
    checks.push({fixtureId:f.fixtureId,width,status:'PASS',goals});
   }
   await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html?competizione=champions&giornata=6`);
   await page.waitForSelector('[data-champions-workspace="6"]');
   await page.locator('[data-match-open-all]').click();
   for(const m of catalog.marketCatalog.matches)assert.equal(await page.locator(`[data-match-id="${m.matchId}"] .betting-match-body > .betting-market-list [data-selection-row]`).count(),m.suggestions.length,m.matchId);
   assert.deepEqual(errors,[]);
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),'Schedina overflow');
   const target=catalog.marketCatalog.matches.find(m=>m.suggestions.some(id=>m.selections.find(l=>l.selectionId===id).marketScope==='player')),pick=target.suggestions.find(id=>target.selections.find(l=>l.selectionId===id).marketScope==='player');
   await page.locator(`[data-personal-pick="${pick}"]`).click();

   await page.goto(`http://127.0.0.1:${server.address().port}/champions-league.html?match=${target.matchId}`);
   await page.waitForSelector(`[data-rd-pick="${pick}"]`,{state:"attached"});
   assert.equal(await page.locator(`[data-rd-pick="${pick}"]`).getAttribute('aria-pressed'),'true','Saved pick synchronized');
   await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html`);
   await page.waitForSelector('[data-champions-matchday="6"]');
   assert.deepEqual(errors,[]);
   await page.close();console.log(`${width}: 18 Letture CL6 verificate`);
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({status:'PASS',views:checks.length,checks},null,2)+'\n');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
