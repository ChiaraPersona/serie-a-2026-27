'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/serie-a-shot-coordinates-md14');
fs.mkdirSync(out,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((request,response)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(request.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return response.writeHead(403).end();
 fs.readFile(file,(error,body)=>{response.writeHead(error?404:200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});response.end(error?'Missing':body);});
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:'msedge',headless:true}),checks=[];
 try{
  const fixtures=read('data/normalized/matches.json').filter(f=>f.competition==='serie-a'&&f.matchday===15&&(!process.env.CHECK_FIXTURE||f.id===process.env.CHECK_FIXTURE));
  for(const width of process.env.CHECK_WIDTHS?process.env.CHECK_WIDTHS.split(',').map(Number):[1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[],requests=[];
   page.on('pageerror',error=>errors.push(error.message));
   page.on('request',request=>{if(/serie-a-shot-events|reading-spatial-matchup\.json/.test(request.url()))requests.push(request.url());});
   await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
   for(const fixture of fixtures){
    await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${fixture.id}`);
    await page.waitForSelector('[data-reading-ready="true"]');
    const section=page.locator(`[data-spatial-fixture="${fixture.id}"]`);
    assert.equal(await section.count(),1);
    const projection=read(`data/generated/readings/matches/${fixture.id}.json`).artifacts['data/generated/reading-spatial-matchup.json'];
    for(const direction of [0,1]){
     await section.locator(`[data-spatial-direction="${direction}"]`).click();
     const d=projection.directions[direction],attack=projection.teams.find(t=>t.teamId===d.attackingTeamId),defence=projection.teams.find(t=>t.teamId===d.defendingTeamId);
     assert.equal(await section.locator('.rd-spatial-dot').count(),attack.for.points.length+defence.against.points.length);
     await section.locator('[data-spatial-mode="goals"]').click();
     assert.equal(await section.locator('.rd-spatial-dot').count(),attack.for.points.filter(p=>p.isGoal).length+defence.against.points.filter(p=>p.isGoal).length);
     assert.equal(await section.locator('.rd-spatial-dot:not(.rd-spatial-dot--goal)').count(),0);
     await section.locator('[data-spatial-mode="shots"]').click();
    }
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)){
     const overflow=await page.evaluate(()=>[...document.querySelectorAll('body *')].map(e=>({tag:e.tagName,id:e.id,class:e.className?.baseVal??e.className,right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width})).filter(e=>e.right>innerWidth+1).slice(0,30));
     fs.writeFileSync(path.join(out,'overflow-'+width+'.json'),JSON.stringify(overflow,null,2));
     await page.screenshot({path:path.join(out,'overflow-'+width+'.png')});
     assert.fail(fixture.id+' overflow '+width);
    }
    assert(!/StatMuse|FotMob|Sofascore|Provenienza|Fonti/.test(await section.innerText()));
    if(fixture.id==='napoli-milan-2026-27-md-15')await section.screenshot({path:path.join(out,'map-'+width+'.png')});
    checks.push({fixtureId:fixture.id,width,md14Matches:projection.teams.flatMap(t=>t.fixtureIds.filter(id=>id.endsWith('md-14'))),points:await section.locator('.rd-spatial-dot').count()});
   }
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await page.close();
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({checks,errors:[],fullArchiveRequests:[]},null,2)+'\n');
  console.log(`PASS ${checks.length} stati desktop/mobile, punti e gol coerenti con le proiezioni, nessun overflow o richiesta dell'archivio completo.`);
 }finally{await browser.close();server.close();}
}
main().catch(error=>{console.error(error);server.close();process.exitCode=1;});
