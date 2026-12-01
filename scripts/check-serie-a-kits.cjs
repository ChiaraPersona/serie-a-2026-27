// Read-only site verification; writes screenshots and an isolated gallery to output/.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/serie-a-kits');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const {renderLineupKit}=await import(pathToFileURL(path.join(root,'js/components/lineup-kit.mjs')));
 const teams=JSON.parse(fs.readFileSync(path.join(root,'data/teams/index.json'))).teams;
 const champions=await import(pathToFileURL(path.join(root,'js/components/champions-kits.mjs')));
 const baseline=execFileSync('git',['show','HEAD:js/components/lineup-kit.mjs'],{cwd:root,encoding:'utf8'}).replace('./champions-kits.mjs?v=20261022-assets-v1',pathToFileURL(path.join(root,'js/components/champions-kits.mjs')).href);
 const previous=await import('data:text/javascript;base64,'+Buffer.from(baseline).toString('base64'));
 const normalize=s=>s.replace(/lineup-kit-\d+/g,'lineup-kit-ID');
 for(const team of teams){
  assert(renderLineupKit(team).includes('data-serie-a-kit'),team.id);
  assert.equal(renderLineupKit(team,{goalkeeper:true,shirtNumber:1}),previous.renderLineupKit(team,{goalkeeper:true,shirtNumber:1}),team.id+' goalkeeper');
 }
 for(const team of champions.championsKits){
  const input={id:team.id,name:team.id,colors:['#123456','#abcdef']};
  assert.equal(normalize(renderLineupKit(input,{competition:'champions',shirtNumber:9})),normalize(previous.renderLineupKit(input,{competition:'champions',shirtNumber:9})),team.id+' Champions');
 }
 const cards=teams.map(t=>`<article><h2>${t.name}</h2><div class="large">${renderLineupKit(t)}</div><div class="small">${renderLineupKit(t,{shirtNumber:9})}</div></article>`).join('');
 fs.writeFileSync(path.join(out,'gallery.html'),`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Divise Serie A</title><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#10291e;color:#f6f5ee;font-family:Arial}h1{font-size:24px;margin:0 0 8px}p{color:#b4c8bd;margin:0 0 24px}.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}article{text-align:center;border:1px solid #ffffff20;background:#183c2b;border-radius:12px;padding:12px}h2{font-size:14px;margin:0 0 6px}.large svg{width:100px;height:100px;filter:drop-shadow(0 3px 2px #0005)}.small svg{width:38px;height:38px}@media(max-width:600px){body{padding:16px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style><h1>Divise Serie A 2026/27</h1><p>Prime maglie · disegni per il campo</p><div class="grid">${cards}</div></html>`);
 const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b)});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const width of [1440,390]){
   await page.setViewportSize({width,height:1000});
   await page.goto(`http://127.0.0.1:${server.address().port}/output/serie-a-kits/gallery.html`);
   assert.equal(await page.locator('[data-serie-a-kit]').count(),40);
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
   await page.screenshot({path:path.join(out,`gallery-${width}.png`),fullPage:true});
   await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=bologna-roma-2026-27-md-14`,{waitUntil:'networkidle'});
   await page.screenshot({path:path.join(out,`page-${width}.png`),fullPage:true});
   await page.locator('[data-serie-a-kit]').first().waitFor({state:'attached'});
   assert.equal(await page.locator('[data-serie-a-kit]').count(),20);
   assert.equal(await page.locator('[data-goalkeeper-kit]').count(),2);
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
   await page.locator('.rd-pitch-scroll').first().screenshot({path:path.join(out,`reading-${width}.png`)});
   console.log(`OK ${width}px: 20 kit models, numbered icons, actual Reading, no overflow`);
  }
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
 console.log(`OK: ${teams.length} Serie A teams; ${champions.championsKits.length} Champions kits and all goalkeepers unchanged. Screenshots: output/serie-a-kits`);
})().catch(e=>{console.error(e);process.exitCode=1});
