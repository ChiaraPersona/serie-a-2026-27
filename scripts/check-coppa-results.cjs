const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(e?'Missing':b);});});
(async()=>{
 const cup=read('data/normalized/coppa-italia-2026-27.json'),m=cup.matches.find(m=>m.id==='oct-1');
 assert.equal(m.status,'finished');assert.deepEqual(m.score,{home:1,away:0});assert.equal(cup.matches.find(m=>m.id==='qf-1').home,'Inter');
 const r=read('data/normalized/coppa-readings-2026-27.json').fixtures.find(f=>f.match.id===m.id);
 const s=read('data/normalized/schedina-coppa-ottavi.json');assert.deepEqual(s.fixtures.find(f=>f.id===m.id).score,m.score);assert.deepEqual(r.match.score,m.score);
 const {settleLeg}=await import('../js/pages/betting-settlement.mjs');const legs=s.marketCatalog.matches.find(f=>f.matchId===m.id).selections;
 const counts={};for(const l of legs){const result=settleLeg(l,r.match);counts[result.status]=(counts[result.status]||0)+1;assert.notEqual(result.status,'pending');}
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({channel:'msedge',headless:true}),out=path.join(root,'output/coppa-results');fs.mkdirSync(out,{recursive:true});
 try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const origin=`http://127.0.0.1:${server.address().port}`;
 for(const width of [1440,390]){await page.setViewportSize({width,height:950});for(const [name,url,selector] of [['cup','coppa-italia.html','.cup-round--round-of-16 .is-finished'],['reading','lettura.html?match=oct-1','#app h1'],['schedina','schedina.html?competition=coppa-italia','#app']]){await page.goto(origin+'/'+url);await page.waitForSelector(selector,{timeout:15000}).catch(async e=>{console.log(JSON.stringify({name,errors,text:(await page.locator("body").innerText()).slice(-1800)}));throw e;});await page.waitForTimeout(500);if(name==='cup'){assert((await page.locator(selector).innerText()).includes('1-0'));assert((await page.locator('#coppa-quarter').innerText()).includes('Inter'));}assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),`${name}/${width} overflow`);await page.screenshot({path:path.join(out,`${name}-${width}.png`),fullPage:true});}}
 assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({score:m.score,counts,widths:[1440,390],errors},null,2));console.log(JSON.stringify({score:m.score,counts,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
