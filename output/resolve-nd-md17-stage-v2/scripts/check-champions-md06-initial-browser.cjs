'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/champions-md06-initial');
const data=JSON.parse(fs.readFileSync(path.join(root,'data/generated/champions-shared-scenarios.json'))),fixtures=data.fixtures.filter(f=>f.matchday===6);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(error,bytes)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(error?'Missing':bytes);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const checks=[];
 try{
  browser=await chromium.launch({headless:true,channel:'msedge'});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
   for(const f of fixtures){
    await page.goto(`http://127.0.0.1:${server.address().port}/champions-league.html?match=${f.fixtureId}`);
    await page.waitForSelector('.rd-scenario');await page.waitForLoadState('networkidle');
    const text=await page.locator('#app').innerText();assert(!/NaN|undefined|Infinity/.test(text),f.fixtureId);
    const goals=await page.locator('.rd-scenario [data-statistic="expectedGoals"] b').allTextContents();
    for(const [i,side]of ['home','away'].entries())assert.equal(Number(goals[i].replace(',','.')),f.expectedGoals[side],f.fixtureId+' '+side);
    assert.match(text,/Riferimento provvisorio/,f.fixtureId+' lineup status');
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),f.fixtureId+' overflow');
    assert.equal(await page.locator('#app :is([data-source-panel],.source-panel,.sources-panel):visible').count(),0);
    assert.deepEqual(errors,[],f.fixtureId);
    if(f.fixtureId.endsWith('-04')||f.fixtureId.endsWith('-13'))await page.screenshot({path:path.join(out,f.fixtureId+'-'+width+'.png'),fullPage:true});
    checks.push({fixtureId:f.fixtureId,width,status:'PASS',goals});
   }
   await page.close();console.log(`${width}: 18 Letture CL6 verificate`);
  }
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({status:'PASS',views:checks.length,checks},null,2)+'\n');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
