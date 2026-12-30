'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/md17-nd-browser');fs.mkdirSync(out,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
const predictions=read('data/normalized/predictions.json').predictions;
const fixtures=read('data/normalized/matches.json').filter(m=>m.matchday===17);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(error,b)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(error?'Missing':b);});});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const tmp=path.join(out,'tmp');fs.mkdirSync(tmp,{recursive:true});process.env.TEMP=tmp;process.env.TMP=tmp;
 const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[];
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
   for(const fixture of fixtures){
    await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${fixture.id}`,{waitUntil:'domcontentloaded'});
    const narrative=page.locator('[data-match-narrative]');await narrative.first().waitFor({timeout:60000});
    assert(await narrative.count()>=3,fixture.id);
    const prediction=predictions.find(p=>p.matchId===fixture.id);let cells=0;
    if(prediction?.shooters?.starterSubstituteBudget?.includesShotsOnTarget){
     for(const p of prediction.shooters.allPlayers){
      const card=page.locator(`[data-player-card][data-player-id="${p.playerId}"]`).first();assert.equal(await card.count(),1);
      for(const [field,selector]of [['projectedShots','data-player-shots'],['projectedShotsOnTarget','data-player-sot']]){
       const value=Number.isFinite(p[field])?p[field].toLocaleString('it-IT',{maximumFractionDigits:1}):'—';
       assert.equal((await card.locator(`[${selector}]`).innerText()).trim(),value,`${fixture.id}/${p.playerId}/${field}`);cells++;
      }
     }
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${fixture.id}/${width}:overflow`);
    if(['cagliari-genoa-2026-27-md-17','torino-venezia-2026-27-md-17'].includes(fixture.id)){
     const team=fixture.homeTeam;
     for(const player of prediction.shooters.allPlayers.filter(p=>p.teamId===team)){
      assert(Number.isFinite(player.projectedShots)&&Number.isFinite(player.projectedShotsOnTarget));
     }
     await page.locator('[data-player-card]').first().scrollIntoViewIfNeeded();
     await page.screenshot({path:path.join(out,`${team}-players-${width}.png`)});
    }
    if(fixture.id==='inter-sassuolo-2026-27-md-17'){
     await narrative.first().scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,`narrative-${width}.png`)});
    }
    checks.push({matchId:fixture.id,width,narrativeParagraphs:await narrative.count(),cells});
   }
   await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html?giornata=17`,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('[data-match-panel]');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.close();
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,errors},null,2));
  console.log(JSON.stringify({status:'PASS',checks:checks.length,individualCells:checks.reduce((n,c)=>n+c.cells,0),widths:[1440,390]}));
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
