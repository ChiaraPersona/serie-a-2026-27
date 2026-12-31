'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/reading-tactical-matchups-2026-12-31');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const protectedFiles=['data/normalized/predictions.json','data/normalized/matches.json','data/normalized/official-starter-registry.json',
 ...fs.readdirSync(path.join(root,'data/normalized')).filter(f=>/^(schedina.*|reading-md.*-market-catalog|champions.*individual.*)\.json$/.test(f)).map(f=>'data/normalized/'+f)];
const hashes=()=>Object.fromEntries(protectedFiles.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const before=hashes(),types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(error,b)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(error?'Missing':b);});
});
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
 try{
  const active=read('data/generated/readings/index.json').fixtureIds,all=read('data/normalized/matches.json');
  const first=all.find(f=>active.includes(f.id)&&f.matchday===17),later=all.find(f=>active.includes(f.id)&&f.matchday===38);
  const cl=read('data/normalized/champions-league-2026-27.json').fixtures;
  const positive=all.find(f=>f.id==='fiorentina-lazio-2026-27-md-17');
  const cases=[['serie-a',first.id],['serie-a',positive.id],['serie-a',later.id],['champions',cl.find(f=>f.matchday===7).id],['champions',cl.find(f=>f.matchday===8).id]];
  for(const [competition,id]of cases)for(const width of [1440,390,320]){
   const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/serie-a-shot-events|reading-spatial-matchup\.json/.test(r.url()))requests.push(r.url());});
   // External live widgets/fonts are irrelevant to tactical presentation.
   await page.route('https://**',r=>r.abort());
   const url=`http://127.0.0.1:${server.address().port}/${competition==='serie-a'?'lettura.html':'champions-league.html'}?match=${encodeURIComponent(id)}`;
   await page.goto(url);await page.waitForSelector('[data-tactical-matchups]',{state:'attached',timeout:45000});
   const section=page.locator('[data-tactical-matchups]');assert.equal(await section.count(),1);
   assert.equal(await section.getAttribute('data-tactical-matchups'),id);assert.equal(await section.locator('.rd-matchup-team').count(),2);
   assert.equal(await page.locator('.rd-spatial-pitch,[data-spatial-fixture]').count(),0);
   assert.equal(await section.locator('a,svg').count(),0);assert(!/WhoScored|StatMuse|Provenienza|Fonti|https?:/.test(await section.innerText()));
   assert(!/2025\/26|profili storici/.test(await section.innerText()),'Previous-season tactical fallback');
   for(const team of await section.locator('.rd-matchup-team').all()){
    const observations=await team.locator('[data-current-evidence="true"][data-matchup-status="observed"]').count();
    if(!observations){assert((await team.innerText()).includes('Problemi tattici documentati N/D.'));assert.equal(await team.locator('[data-matchup-status="hypothesis"]').count(),0);}
   }
   assert(!/conclusioni descritte|Accesso alla conclusione|Tiri e tiri in porta concessi/.test(await section.innerText()),'Generic shot fallback');
   assert.equal(await section.locator('[data-matchup-status="hypothesis"]').count(),0);
   assert(!/Episodio o valutazione circoscritta|All’87|recupero di Mbangula/.test(await section.innerText()));
   if(id===positive.id){const cards=section.locator('.rd-matchup-team');assert.equal(await cards.nth(0).locator('[data-matchup-status="observed"]').count(),0);assert((await cards.nth(1).innerText()).includes('prime 14 giornate'));}
   assert(!/Ipotesi di matchup|Matchup specifico|Caratteristica documentata|confronto con/.test(await section.innerText()));
   await section.scrollIntoViewIfNeeded();
   assert.equal(await section.evaluate(el=>getComputedStyle(el).display),'block');
   const columns=await section.locator('.rd-matchup-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
   assert.equal(columns,width>700?2:1,'responsive columns');
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'page overflow '+id+' '+width);
   assert(!await section.evaluate(el=>el.scrollWidth>el.clientWidth+1),'section overflow');
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[],'large shot archive requested');
   if(id===first.id||id===positive.id||id===cases[3][1])await section.screenshot({path:path.join(out,`${competition}${id===positive.id?'-matchup':''}-${width}.png`),style:'.site-header,.rd-nav{visibility:hidden!important}.personal-coupon-dock{visibility:hidden!important}'});
   results.push({competition,fixtureId:id,width,columns,observations:await section.locator('[data-matchup-status="observed"]').count(),currentObservations:await section.locator('[data-current-evidence="true"][data-matchup-status="observed"]').count(),hypotheses:await section.locator('[data-matchup-status="hypothesis"]').count(),errors});
   await page.close();
  }
  // Retired matchdays intentionally expose a score summary, not a full Reading.
  for(const [file,id]of [['lettura.html',all.find(f=>f.matchday===1).id],['champions-league.html',cl.find(f=>f.matchday===1).id]]){
   const page=await browser.newPage();await page.route('https://**',r=>r.abort());
   await page.goto(`http://127.0.0.1:${server.address().port}/${file}?match=${encodeURIComponent(id)}`);
   await page.waitForSelector('.reading-final-score');assert.equal(await page.locator('[data-tactical-matchups],.rd-spatial-pitch').count(),0);await page.close();
  }
  assert.deepEqual(hashes(),before,'forecast/selection archives changed');
  fs.writeFileSync(path.join(out,'browser-check.json'),JSON.stringify({results,retiredSummariesPreserved:2,protectedFilesUnchanged:true,protectedFiles},null,2)+'\n');
  console.log(JSON.stringify({passed:true,states:results.length,protectedFiles:protectedFiles.length,evidence:path.relative(root,out)},null,2));
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
