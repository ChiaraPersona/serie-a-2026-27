const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/production-layout');fs.mkdirSync(out,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html'})[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});

(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const fixtures=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.matchday===17);const results=[];
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:1100},serviceWorkers:'block'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let profiles=0,saved=false;
  for(const fixture of fixtures){
   await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${fixture.id}`);
   await page.waitForSelector('.rd-shell[data-reading-ready="true"]');await page.waitForSelector('.rd-production-category');
   assert.equal(await page.locator('.rd-production-category').count(),2);
   const cards=page.locator('.rd-production-list>li');const count=await cards.count();profiles+=count;
   for(const table of await page.locator('.rd-production-metrics').all()){
    assert.equal(await table.evaluate(n=>[n,...n.querySelectorAll('thead,tbody,tr,th,td')].every(e=>getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(e).backgroundImage==='none')),true,'Table background must stay transparent');assert.equal(await table.locator('thead th').count(),3);assert.equal(await table.locator('tbody tr').count(),2);
    assert.equal(await table.evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,fixture.id);
   if(count&&!saved){await page.locator('.rd-production').screenshot({path:path.join(out,`production-${width}.png`)});saved=true;}
  }
  assert(profiles>0);assert.deepEqual(errors,[]);results.push({width,fixtures:fixtures.length,profiles,overflow:false,errors});await page.close();
 }
 fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
