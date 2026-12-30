const { chromium } = require("C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, ".."); fs.mkdirSync(path.join(root,"output/md15-reading-refresh"),{recursive:true});
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((request, response) => {
  const file = path.resolve(root, `.${decodeURIComponent(new URL(request.url, "http://localhost").pathname)}`);
  if (!file.startsWith(`${root}${path.sep}`)) return response.writeHead(403).end();
  fs.readFile(file, (error, body) => {
    response.writeHead(error ? 404 : 200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    response.end(error ? "Missing" : body);
  });
});



(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),errors=[],checks=[];try{const data=JSON.parse(fs.readFileSync('data/sources/probable-lineups-md15-2026-27.json'));for(const width of [1280,390]){const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));for(const fixture of [...new Set(data.teams.map(t=>t.matchId))]){await page.goto('http://127.0.0.1:'+server.address().port+'/lettura.html?match='+fixture,{waitUntil:'networkidle'});await page.waitForSelector('.rd-field-player strong');const names=await page.locator('.rd-field-player strong').allTextContents(); const european=JSON.parse(fs.readFileSync('data/sources/european-player-week-md15-2026-27.json')); const info=JSON.parse(fs.readFileSync('data/normalized/matches.json')).find(m=>m.id===fixture); if(european.matches.some(m=>[info.homeTeam,info.awayTeam].includes(m.teamId))) assert((await page.locator('main').innerText()).includes('Impegno europeo:'), 'Contesto europeo non visibile: '+fixture);for(const t of data.teams.filter(t=>t.matchId===fixture))for(const p of t.players.filter(p=>p.lineupStatus==='starter'))assert(names.includes(p.currentName||p.sourceName),'Missing '+(p.currentName||p.sourceName));await page.locator('.rd-european-recent details').evaluateAll(nodes=>nodes.forEach(n=>n.open=true)); assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)); if(fixture==='napoli-milan-2026-27-md-15') await page.screenshot({path:'output/md15-reading-refresh/reading-'+width+'.png',fullPage:true});}await page.goto('http://127.0.0.1:'+server.address().port+'/statistiche-squadra/udinese.html',{waitUntil:'networkidle'});assert(/15/.test(await page.locator('main').innerText()));assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));checks.push({width,fixtures:10,starters:220,overflow:false});await page.screenshot({path:'output/md15-reading-refresh/team-'+width+'.png'});await page.close();}assert.deepEqual(errors,[]);fs.writeFileSync('output/md15-reading-refresh/browser.json',JSON.stringify({checks,errors},null,2));console.log(checks);}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});