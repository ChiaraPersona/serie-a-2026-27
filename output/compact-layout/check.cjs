const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'../..');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b)});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true});const results=[];
try{for(const width of [1440,390,1024])for(const route of ['index.html','lettura.html','lettura.html?match=fiorentina-como-2026-27-md-07','champions-league.html','champions-league.html?match=ucl-2026-27-md02-05','schedina.html','statistiche-squadre.html','statistiche-giocatori.html']){
 const page=await browser.newPage({viewport:{width,height:960},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/${route}`);await page.waitForTimeout(1600);
 const state=await page.evaluate(()=>{const main=document.querySelector('main'),header=document.querySelector('.site-header');return {zoom:Number(getComputedStyle(document.documentElement).zoom),mainWidth:main.getBoundingClientRect().width,headerWidth:header.getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>innerWidth+1,loading:!!main.querySelector(':scope>.loading')};});
 assert.equal(state.zoom,width>1024?.8:1,`${width} ${route} zoom`);assert(!state.overflow,`${width} ${route} overflow`);assert(!state.loading,`${width} ${route} loading`);assert.deepEqual(errors,[]);
 if(width===1440){assert(Math.abs(state.mainWidth-840)<1,`${route} width ${state.mainWidth}`);const sizes=await page.evaluate(()=>{const el=document.querySelector('.brand-mark');const a=el.getBoundingClientRect().width;document.documentElement.style.zoom='1';const b=el.getBoundingClientRect().width;document.documentElement.style.removeProperty('zoom');return {a,b};});assert(Math.abs(sizes.a/sizes.b-.8)<.01,'component scaling');}
 if(width===390&&route==='index.html'){await page.locator('.menu-button').click();assert.equal(await page.locator('.site-nav').isVisible(),true);}
 if(route==='index.html'&&width!==1024)await page.screenshot({path:path.join(__dirname,`home-${width}.png`)});
 results.push({width,route,...state});console.log('PASS',width,route,state.mainWidth);await page.close();
 }fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(results,null,2));console.log(`PASS ${results.length} desktop/tablet/mobile pages`);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
