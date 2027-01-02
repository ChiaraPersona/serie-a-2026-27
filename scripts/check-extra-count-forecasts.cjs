'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/extra-count-forecasts');fs.mkdirSync(out,{recursive:true});process.env.TEMP=out;process.env.TMP=out;
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const protectedFiles=['data/normalized/predictions.json','data/normalized/official-starter-registry.json','data/sources/match-results-2026-27.json','data/normalized/odds/sisal/serie-a.json','scripts/predictions/engine.js','scripts/betting-market-policy.js',...fs.readdirSync(path.join(root,'data/normalized')).filter(f=>/^(reading-md.*-market-catalog|schedina.*)\.json$/.test(f)).map(f=>'data/normalized/'+f)];
const hashes=()=>Object.fromEntries(protectedFiles.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const before=hashes();
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream'});res.end(e?'Missing':b)})});
(async()=>{
 const {usableExtraCounts}=await import('../js/pages/reading-detail/extra-count-forecasts.mjs');
 const data=read('data/generated/extra-count-forecasts/fiorentina-lazio-2026-27-md-17.json');
 const model={competition:'serie-a',fixture:{id:data.fixtureId,status:'scheduled',date:data.date,kickoff:data.kickoff}},evidence={lineups:[{players:data.starterIds.map(id=>({id}))}]};
 assert(usableExtraCounts(data,model,evidence,Date.parse(data.generatedAt)));
 assert.equal(usableExtraCounts(data,model,evidence,Date.parse(data.validUntil)),null);
 assert.equal(usableExtraCounts(data,{...model,fixture:{...model.fixture,status:'finished'}},evidence,Date.parse(data.generatedAt)),null);
 assert.equal(usableExtraCounts(data,model,{lineups:[]},Date.parse(data.generatedAt)),null);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true}),results=[];
 try{
  const index=read('data/generated/extra-count-forecasts/index.json');
  for(const [fixtureId,file] of Object.entries(index.fixtures))for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.route('https://**',r=>r.abort());
   await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${fixtureId}`);
   await page.waitForSelector('.rd-shell[data-reading-ready="true"]');
   const section=page.locator('#lettura-pronostici');await section.locator('summary').click();
   const supplementary=read(file),eligible=Date.parse(supplementary.validUntil)>Date.now();
   const rows=section.locator('[data-extra-count]');
   if(eligible){
    assert(await rows.count()>0,'Missing new estimates '+fixtureId);
    assert.equal(await rows.locator('button:not([disabled])').count(),0,'Preliminary estimates must remain non-operative');
    assert.equal(await section.locator('[data-extra-count="tackles"]').count(),0);
    assert.equal(await section.locator('[data-extra-goalkeeper]').count(),0);
    assert((await section.locator('.rd-forecast-risk').innerText()).includes('La sostituzione non annulla'));
    const groups=section.locator('.rd-forecast-group');const a=await groups.nth(0).boundingBox(),b=await groups.nth(1).boundingBox(),risk=await groups.nth(2).boundingBox();
    if(width>=1024){assert(Math.abs(a.y-b.y)<2);assert(b.x>a.x);assert(risk.y>Math.max(a.y+a.height,b.y+b.height))}else assert(b.y>a.y+a.height);
    assert(!/Sisal|ESPN|Fonti|Provenienza|https?:/.test(await section.innerText()));
    const button=section.locator('[data-rd-pick]:not([disabled])').first();
    if(await button.count()){await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');await button.click();assert.equal(await button.getAttribute('aria-pressed'),'false')}
    if(fixtureId===data.fixtureId){
     await section.screenshot({path:path.join(out,`all-${width}.png`),animations:'disabled',style:'.site-header,.rd-nav,.personal-coupon-dock{visibility:hidden!important}'});
     await section.locator('.rd-forecast-risk').screenshot({path:path.join(out,`risk-${width}.png`),animations:'disabled',style:'.site-header,.rd-nav,.personal-coupon-dock{visibility:hidden!important}'});
    }
   }else assert.equal(await rows.count(),0,'Started fixtures must not acquire new estimates');
   assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'Overflow '+fixtureId);
   assert.deepEqual(errors,[]);results.push({fixtureId,width,preliminaryRows:await rows.count(),started:!eligible,errors});await page.close();
  }
  assert.deepEqual(hashes(),before,'Protected inputs changed');
  fs.writeFileSync(path.join(out,'browser-check.json'),JSON.stringify({results,protectedFilesUnchanged:true,protectedFiles,expiryAndLineupGuards:true},null,2));
  console.log(JSON.stringify({passed:true,states:results.length,protectedFiles:protectedFiles.length,evidence:'output/extra-count-forecasts'}));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
