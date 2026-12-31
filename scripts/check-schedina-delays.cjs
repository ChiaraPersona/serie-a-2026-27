const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/serie-a-production-final');fs.mkdirSync(out,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});
const fixtureData=read('data/normalized/matches.json'),generated=read('data/generated/schedina-ritardi-2026-27.json').rounds['17'];
const num=n=>typeof n==='number'?n.toLocaleString('it-IT',{maximumFractionDigits:2}):'N/D';
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'}),errors=[],requests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
   const base=`http://127.0.0.1:${server.address().port}/`;
   await page.goto(base+'schedina.html');await page.locator('.betting-placeholder-card').click();await page.waitForSelector('#ritardi-goals');
   assert.equal(await page.locator('.delay-player').count(),18);
   for(const category of ['goals','assists','cards']){
    const cards=page.locator(`#ritardi-${category} .delay-player`);assert.equal(await cards.count(),generated.categories[category].length);
    for(let i=0;i<generated.categories[category].length;i++){
     const expected=generated.categories[category][i],card=cards.nth(i);assert.equal(await card.locator('h3').innerText(),expected.name);
     if(category==='goals')assert.match(await card.locator('.delay-signals').innerText(),new RegExp('xG totali\\s+'+num(expected.values.xg).replace(',','\\,')));
     assert.equal(await card.evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
    }
   }
   assert(generated.categories.goals.every((p,i,a)=>i===0||a[i-1].values.xg>=p.values.xg));
   assert.match(await page.locator('#ritardi-goals .delay-player').first().innerText(),/Non segna da 10 presenze/);assert.match(await page.locator('#ritardi-goals .delay-player').first().innerText(),/Nessun gol in questa Serie A/);for(const context of await page.locator('#ritardi-goals .delay-context--opponent').allTextContents())assert.match(context,/16 gare su 16/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.locator('#ritardi-goals .delay-grid').screenshot({path:path.join(out,`ritardi-xg-${width}.png`)});
   await page.route('**/data/generated/schedina-ritardi-2026-27.json*',async route=>{
    const data=read('data/generated/schedina-ritardi-2026-27.json');data.rounds['17'].categories.goals[0].values.xg=null;data.rounds['17'].categories.assists[0].values.xa=null;await route.fulfill({json:data});
   });
   await page.reload();await page.locator('#ritardi-assists .delay-context-note').first().waitFor();
   assert.match(await page.locator('#ritardi-goals .delay-player').first().innerText(),/xG totali\s+N\/D/);
   assert.match(await page.locator('#ritardi-assists .delay-player').first().innerText(),/xA totali\s+N\/D/);
   await page.unroute('**/data/generated/schedina-ritardi-2026-27.json*');
   await page.goto(base+'schedina.html?ritardi=16');await page.getByText(/Nessun osservatorio disponibile/).waitFor();assert.equal(await page.locator('.delay-player').count(),0);
   let readingPlayers=0;
   for(const fixture of fixtureData.filter(m=>m.competition==='serie-a'&&m.matchday===17)){
    await page.goto(base+'lettura.html?match='+fixture.id);await page.waitForSelector('.rd-shell[data-reading-ready="true"]',{timeout:30000});
    const section=page.locator('#lettura-produzione');await page.waitForFunction(id=>document.querySelector('.rd-shell')?.dataset.readingFixture===id,fixture.id);await page.waitForFunction(()=>document.querySelectorAll('#lettura-produzione .rd-production-category').length===2);assert.equal(await section.count(),1);assert.equal(await section.locator('.rd-production-category').count(),2);
    const scores=await section.locator('[data-production-category="goals"] [data-production-metric="xg"]').allTextContents();
    const known=scores.filter(v=>v!=='N/D').map(v=>Number(v.replace(',','.')));assert(known.every((v,i)=>!i||known[i-1]>=v),'Reading goals not sorted by xG');
    assert.doesNotMatch(await section.innerText(),/FotMob|sourceUrl|provider|Provenienza/i);
    assert.equal(await section.locator('[data-market-link],[data-personal-pick]').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,fixture.id+' overflow');
    readingPlayers+=await section.locator('[data-production-player]').count();
    if(fixture.homeTeam==='roma')await section.screenshot({path:path.join(out,`lettura-produzione-${width}.png`)});
   }
   assert(readingPlayers>0,'All production lists are empty');
   await page.route('**/data/generated/reading-production/**',async route=>{const data=read(new URL(route.request().url()).pathname.slice(1));data.rows.forEach(r=>{r.xg=null;r.xa=null;});await route.fulfill({json:data});});
   const active=fixtureData.find(m=>m.matchday===17&&m.homeTeam==='roma');
   await page.goto(base+'lettura.html?match='+active.id);await page.waitForSelector('.rd-shell[data-reading-ready="true"]');
   assert.equal(await page.locator('#lettura-produzione [data-production-metric="xg"]').first().innerText(),'N/D');
   await page.locator('#lettura-produzione').screenshot({path:path.join(out,`lettura-nd-${width}.png`)});await page.unroute('**/data/generated/reading-production/**');
   const old=fixtureData.find(m=>m.matchday===18);await page.goto(base+'lettura.html?match='+old.id);await page.waitForSelector('.rd-shell[data-reading-ready="true"]');assert.match(await page.locator('#lettura-produzione').innerText(),/N\/D/);
   for(const [route,id] of [['champions-league.html','ucl-2026-27-md02-05'],['lettura.html','oct-1']]){
    const before=requests.length;await page.goto(base+route+'?match='+id);await page.waitForFunction(()=>!document.querySelector('#app .loading'));await page.waitForTimeout(500);
    assert.equal(await page.locator('#lettura-produzione').count(),0);assert(!requests.slice(before).some(u=>u.includes('/reading-production/')),'Production requested outside Serie A');
   }
   assert.deepEqual(errors,[]);results.push({width,serieAFixtures:10,readingPlayers,delayProfiles:18,xgSorted:true,ndVerified:true,championsAndCupExcluded:true,overflow:false,errors});
   console.log(JSON.stringify(results.at(-1)));await page.close();
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2)+'\n');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
