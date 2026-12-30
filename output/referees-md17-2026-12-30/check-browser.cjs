const { chromium } = require("C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "../..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((request, response) => {
  const file = path.resolve(root, `.${decodeURIComponent(new URL(request.url, "http://localhost").pathname)}`);
  if (!file.startsWith(`${root}${path.sep}`)) return response.writeHead(403).end();
  fs.readFile(file, (error, body) => {
    response.writeHead(error ? 404 : 200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    response.end(error ? "Missing" : body);
  });
});



(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),checks=[],errors=[];try{const cases=JSON.parse(fs.readFileSync('data/generated/reading-referee-history.json')).fixtures.filter(f=>f.fixtureId.endsWith('md-17'));for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:1100}});page.on('pageerror',e=>errors.push(e.message));for(const f of cases){await page.goto('http://127.0.0.1:'+server.address().port+'/lettura.html?match='+f.fixtureId);await page.waitForSelector('.rf-dashboard');const panel=page.locator('.rf-dashboard');assert.equal(await panel.count(),1);assert((await panel.innerText()).includes(f.refereeName));const dates=await panel.locator('tbody tr').evaluateAll(rows=>rows.map(r=>r.dataset.refereeHistoryDate));assert.deepEqual(dates,f.rows.map(r=>r.date));assert.equal(await panel.locator('a').count(),0);assert(!/Calciotel|OFStats|https?:/.test(await panel.innerText()));assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));await panel.screenshot({path:'output/referees-md17-2026-12-30/'+f.fixtureId+'-'+width+'.png'});checks.push({fixture:f.fixtureId,width,rows:dates.length});}await page.close();}assert.deepEqual(errors,[]);fs.writeFileSync('output/referees-md17-2026-12-30/browser.json',JSON.stringify({checks,errors},null,2));console.log('PASS '+checks.length+' desktop/mobile checks');}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});