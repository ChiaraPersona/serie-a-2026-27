const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/champions-md06-complete');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/schedina-champions-md06.json')));
const results=JSON.parse(fs.readFileSync(path.join(root,'data/sources/champions-results-md06-2026-27.json')));
assert.equal(results.fixtures.length,18);
const expected={};
for(const match of catalog.marketCatalog.matches.filter(m=>results.fixtures.some(f=>f.fixtureId===m.matchId)))for(const id of match.suggestions){const record=results.fixtures.find(f=>f.fixtureId===match.matchId).verifiedSelections.find(r=>r.selectionId===id);assert(record);expected[record.settlement.status]=(expected[record.settlement.status]||0)+1;}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b)})});
(async()=>{fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const report=[];
try{browser=await chromium.launch({channel:'msedge',headless:true});
for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
 await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html`);
 const card=page.locator('[data-champions-matchday="6"]');await card.waitFor();
 const text=await card.textContent();assert(text.includes('Esiti presi'));assert(text.includes('157/295'));assert(text.includes('53,22%'));console.log(width,text);
 await card.hover();await page.screenshot({path:path.join(out,'card-champions-'+width+'.png')});
 await card.screenshot({path:path.join(out,'card-cl6-'+width+'.png')});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);
 report.push({width,text,errors});await page.close();
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
