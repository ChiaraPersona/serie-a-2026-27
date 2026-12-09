'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=process.cwd(),out=path.join(root,'output/champions-compact-player-check');
fs.mkdirSync(out,{recursive:true});
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/schedina-champions-md06.json')));
const data=JSON.parse(fs.readFileSync(path.join(root,'data/generated/champions-shared-scenarios.json'))),fixtures=data.fixtures.filter(f=>require(process.cwd()+'/data/sources/champions-official-formations-md06-2026-27.json').fixtures.some(o=>o.fixtureId===f.fixtureId));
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
    const xi=JSON.parse(fs.readFileSync('data/normalized/champions-md06-probable-individuals-2026-27.json')).fixtures.find(x=>x.fixtureId===f.fixtureId); if(xi.status==='official'){for(const t of xi.teams){const ids=await page.locator('[data-md3-probable-team="'+t.teamId+'"] [data-player-lineup="starter"]').evaluateAll(rows=>rows.map(r=>r.dataset.playerId)); assert.deepEqual(ids,t.players.filter(p=>p.projectedRole==='starter').map(p=>p.playerId));}}else assert.match(text,/Riferimento provvisorio/);
    if(xi.status==='official'){
      assert.equal(await page.locator('[data-player-card]:visible').count(),22,'Only official starters visible');
      await page.locator('[data-player-card]:visible').first().locator('summary').click();
      assert.equal(await page.locator('[data-observed-metric]').count(),0,'No expanded season statistics');
      assert.equal(await page.locator('[data-player-card]:visible summary .rd-player-role').count(),0,'No role under player name');
      await page.locator('[data-player-card]:visible').first().locator('summary').click();
      await page.locator('[data-player-lineup-filter="bench"]').click();
      assert.equal(await page.locator('[data-player-card]:visible').count(),xi.teams.reduce((n,t)=>n+t.players.filter(p=>p.projectedRole==='bench').length,0),'Every official bench player visible');
      for(const t of xi.teams)for(const p of t.players.filter(p=>p.projectedRole==='bench')){if(p.playerId)assert.equal(await page.locator('[data-md3-probable-team="'+t.teamId+'"] [data-player-card][data-player-id="'+p.playerId+'"]:visible').count(),1,t.teamId+' '+p.playerId);else assert((await page.locator('[data-md3-probable-team="'+t.teamId+'"]').textContent()).replaceAll('.','').includes((p.canonicalName||p.sourceName).replaceAll('.','')),p.sourceName+' '+await page.locator('[data-md3-probable-team="'+t.teamId+'"] h3').allTextContents());}
      await page.screenshot({path:path.join(out,f.fixtureId+'-bench-'+width+'.png')});
      await page.locator('[data-player-lineup-filter="starter"]').click();
    }
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),f.fixtureId+' overflow');
    assert.equal(await page.locator('#app :is([data-source-panel],.source-panel,.sources-panel):visible').count(),0);
    assert.deepEqual(errors,[],f.fixtureId);
    if(f.fixtureId.endsWith('-04')||f.fixtureId.endsWith('-13'))await page.screenshot({path:path.join(out,f.fixtureId+'-'+width+'.png'),fullPage:true});
    checks.push({fixtureId:f.fixtureId,width,status:'PASS',goals});
   }
   await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html?competizione=champions&giornata=6`);
   await page.waitForSelector('[data-champions-workspace="6"]');
   await page.locator('[data-match-open-all]').click();
   for(const m of catalog.marketCatalog.matches)assert.equal(await page.locator(`[data-match-id="${m.matchId}"] .betting-match-body > .betting-market-list [data-selection-row]`).count(),m.suggestions.length,m.matchId);
   assert.deepEqual(errors,[]);
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),'Schedina overflow');
   const target=catalog.marketCatalog.matches.find(m=>m.suggestions.length),pick=target.suggestions[0];
   await page.locator(`[data-personal-pick="${pick}"]`).click();
   await page.screenshot({path:path.join(out,'schedina-'+width+'.png')});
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
