'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const dateIndex=process.argv.indexOf('--as-of'),asOf=dateIndex<0?'2026-11-30':process.argv[dateIndex+1];
if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))throw Error('Invalid cutoff');
const out=path.join(root,'output/champions-data-refresh-'+asOf);
fs.mkdirSync(out,{recursive:true});
const squads=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/champions-registered-squads-2026-27.json')));
const history=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/champions-player-history-context-2025-26.json')));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(error,bytes)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(error?'Missing':bytes)});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const checks=[];
 try{
  browser=await chromium.launch({headless:true,channel:'msedge'});
  for(const width of [1365,390]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
   for(const team of squads.teams){
    await page.goto(`http://127.0.0.1:${server.address().port}/champions-league.html?team=${team.id}`,{waitUntil:'networkidle'});
    await page.waitForSelector('[data-champions-player]');
    const rows=await page.locator('[data-champions-player]').evaluateAll(rows=>rows.map(r=>({id:r.dataset.championsPlayer,minutes:r.dataset.statMinutes,shots:r.dataset.statShots,sot:r.dataset.statShotsOnTarget})));
    assert.equal(rows.length,team.players.length,team.id+' roster');
    const canonical=history.teams.find(t=>t.teamId===team.id);
    for(const row of rows){const p=canonical.players.find(p=>p.playerId===row.id);assert(p);for(const [field,actual]of [['minutes',row.minutes],['shots',row.shots],['shotsOnTarget',row.sot]])assert.equal(actual,String(p.currentSeason?.totals?.[field]??''),team.id+' '+row.id+' '+field);}
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,team.id+' overflow');
    assert.deepEqual(errors,[]);
    if(['arsenal','shakhtar-donetsk'].includes(team.id))await page.screenshot({path:path.join(out,team.id+'-'+width+'.png'),fullPage:true});
    checks.push({team:team.id,width,players:rows.length,status:'PASS'});
   }
   console.log(width+': 36 club verificati');await page.close();
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({status:'PASS',views:checks.length,checks},null,2)+'\n');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
