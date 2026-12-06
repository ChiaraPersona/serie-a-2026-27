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



fs.mkdirSync(path.join(root,'output/official-lazio-atalanta-2026-12-06/browser-temp'),{recursive:true});process.env.TEMP=process.env.TMP=path.join(root,'output/official-lazio-atalanta-2026-12-06/browser-temp');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[],checks=[];try{const ids=JSON.parse(fs.readFileSync('data/normalized/matches.json')).filter(m=>m.id==='lazio-atalanta-2026-27-md-14').map(m=>m.id);for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());const origin='http://127.0.0.1:'+server.address().port;for(const id of ids){await page.goto(origin+'/lettura.html?match='+id,{waitUntil:'networkidle'});await page.waitForSelector('.rd-shell');assert(await page.locator('[data-player-card]').count()>=22);await page.screenshot({path:'reports/official-lazio-atalanta/lettura-'+width+'.png',fullPage:true});await page.locator('[data-player-lineup-filter=bench]').click();assert.equal(await page.locator('[data-player-card]:visible').count(),26);assert.match(await page.locator('main').innerText(),/Bordon/);const official=JSON.parse(fs.readFileSync('data/sources/official-lineups-2026-27.json')).fixtures.find(f=>f.matchId===id);for(const team of official.teams)for(const player of team.substitutes.filter(p=>p.playerId)){const row=page.locator('[data-player-card][data-player-id="'+player.playerId+'"]');assert.equal(await row.locator('.rd-row-number').innerText(),String(player.shirtNumber));}await page.screenshot({path:'reports/official-lazio-atalanta/panchine-'+width+'.png',fullPage:true});const t=await page.locator('main').innerText();assert(/probabil/i.test(t));assert.equal(/PARTITA CONCLUSA/i.test(t),JSON.parse(fs.readFileSync('data/normalized/matches.json')).find(m=>m.id===id).status==='finished');assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));}await page.goto(origin+'/schedina.html?giornata=14',{waitUntil:'networkidle'});await page.waitForSelector('[data-match-panel]');await page.locator('[data-match-open-all]').click();for(const id of ids){const panel=page.locator('[data-match-id="'+id+'"]');assert(await panel.locator('[data-selection-row]').count()>0);}assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));await page.locator('[data-match-id="lazio-atalanta-2026-27-md-14"]').screenshot({path:'reports/official-lazio-atalanta/schedina-'+width+'.png'});checks.push({width,readings:ids.length,schedina:true,overflow:false});await page.close();}assert.deepEqual(errors,[]);fs.writeFileSync('reports/official-lazio-atalanta/browser.json',JSON.stringify({checks,errors},null,2));console.log(checks);}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
