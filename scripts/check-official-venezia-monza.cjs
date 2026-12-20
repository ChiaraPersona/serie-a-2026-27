const { chromium } = require("C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((request, response) => {
  const file = path.resolve(root, `.${decodeURIComponent(new URL(request.url, "http://localhost").pathname)}`);
  if (!file.startsWith(`${root}${path.sep}`)) return response.writeHead(403).end();
  fs.readFile(file, (error, body) => {
    response.writeHead(error ? 404 : 200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    response.end(error ? "Missing" : body);
  });
});



fs.mkdirSync(path.join(root,'output/official-venezia-monza-2026-12-20/browser-temp'),{recursive:true});process.env.TEMP=process.env.TMP=path.join(root,'output/official-venezia-monza-2026-12-20/browser-temp');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],checks=[];try{const ids=JSON.parse(fs.readFileSync('data/normalized/matches.json')).filter(m=>m.id==='venezia-monza-2026-27-md-16').map(m=>m.id);for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());const origin='http://127.0.0.1:'+server.address().port;for(const id of ids){await page.goto(origin+'/lettura.html?match='+id,{waitUntil:'networkidle'});await page.waitForSelector('.rd-shell');assert(await page.locator('[data-player-card]').count()>=22);for(const playerId of ['redouane-halhal','matias-moreno','juan-jesus','antoine-hainaut','toma-basic','gianluca-busio','matteo-dagasso','ridgeciano-haps','fernandez-t','akor-adams'])for(const field of ['shots','sot'])assert.match(await page.locator('[data-player-id="'+playerId+'"] [data-player-'+field+']').innerText(),/\d/,'Missing Venezia '+playerId+' '+field);await page.screenshot({path:'output/official-venezia-monza-2026-12-20/lettura-'+width+'.png',fullPage:true});await page.locator('[data-player-lineup-filter=bench]').click();assert.equal(await page.locator('[data-player-card]:visible').count(),27);await page.screenshot({path:'output/official-venezia-monza-2026-12-20/panchine-'+width+'.png',fullPage:true});const t=await page.locator('main').innerText();assert(/probabil/i.test(t));assert.equal(/PARTITA CONCLUSA/i.test(t),JSON.parse(fs.readFileSync('data/normalized/matches.json')).find(m=>m.id===id).status==='finished');assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));}await page.goto(origin+'/schedina.html?giornata=16',{waitUntil:'networkidle'});await page.waitForSelector('[data-match-panel]');const panel=page.locator('[data-match-panel][data-match-id="'+ids[0]+'"]');await panel.locator('summary').click();const contracts=await import('../js/pages/shared-forecast-contract.mjs'),catalog=JSON.parse(fs.readFileSync('data/normalized/schedina-md16.json')).marketCatalog,expected=contracts.sharedForecastsForMatch(catalog,ids[0]).length;assert.equal(await panel.locator('[data-selection-row]').count(),expected);assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));checks.push({width,readings:ids.length,schedina:true,overflow:false});await page.close();}assert.deepEqual(errors,[]);fs.writeFileSync('output/official-venezia-monza-2026-12-20/browser.json',JSON.stringify({checks,errors},null,2));console.log(checks);}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
