'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/expectation-md17/browser');fs.mkdirSync(out,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const entries=read('data/normalized/readings.json').filter(r=>r.matchExpectation);
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(file,(error,b)=>{res.writeHead(error?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(error?'Missing':b);});
});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const tmp=path.join(out,'tmp');fs.mkdirSync(tmp,{recursive:true});process.env.TEMP=tmp;process.env.TMP=tmp;
 const browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[];
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
   for(const reading of entries){
    await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${reading.matchId}`,{waitUntil:'domcontentloaded'});
    const section=page.locator('#lettura-aspettativa'),paragraphs=section.locator('[data-match-narrative]');
    await paragraphs.first().waitFor({timeout:60000});
    assert.deepEqual(await paragraphs.allTextContents(),reading.matchExpectation.paragraphs,reading.matchId);
    assert.deepEqual(await paragraphs.locator('strong').allTextContents(),reading.matchExpectation.emphasis.flat(),reading.matchId+': editorial emphasis');
    assert.equal(await section.locator('a').count(),0,'unexpected source link');
    assert.equal(await page.locator('[data-tactical-matchups],.rd-matchups,.rd-matchup-empty').count(),0,'old problem cards still visible');
    assert.equal(await page.locator('#lettura-tattica [data-documented-problem]').count(),0);
    assert.equal(await section.locator('[data-documented-problem]').count(),new Set(reading.matchExpectation.tacticalCoverage.map(c=>c.paragraph)).size,'problem absent or duplicated');
    assert(!(await section.innerText()).includes('Problemi tattici documentati N/D.'));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${reading.matchId}/${width}:overflow`);
    if(reading.matchId==='fiorentina-lazio-2026-27-md-17'||reading.matchId==='roma-frosinone-2026-27-md-17'){
     await section.scrollIntoViewIfNeeded();
     await section.screenshot({path:path.join(out,`${reading.matchId}-${width}.png`)});
    }
    checks.push({fixtureId:reading.matchId,width,paragraphs:await paragraphs.count(),exactEditorialText:true});
   }
   await page.close();
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,errors},null,2));
  console.log(JSON.stringify({status:'PASS',checks:checks.length,widths:[1440,390],errors}));
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
