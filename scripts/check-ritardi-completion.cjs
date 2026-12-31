const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/ritardi-completion');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'})[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),results=[];
try{for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1000},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/schedina.html?ritardi=17`);await page.locator('#ritardi-goals .delay-player').first().waitFor();
 const bayo=page.locator('#ritardi-goals .delay-player').filter({has:page.getByRole('heading',{name:'Bayo Youssouf',exact:true})});assert.equal(await bayo.count(),1);
 assert.match(await bayo.locator('.delay-run').innerText(),/Non segna da 10 presenze/);assert.match(await bayo.locator('.delay-last-event').innerText(),/Nessun gol in questa Serie A/);
 const contexts=await page.locator('#ritardi-goals .delay-context--opponent').allTextContents();assert.equal(contexts.length,6);assert(contexts.every(s=>/16 gare su 16/.test(s)&&!/campione parziale|N\/D/.test(s)));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.deepEqual(errors,[]);
 await bayo.screenshot({path:path.join(out,`bayo-${width}.png`)});await page.locator('#ritardi-goals .delay-grid').screenshot({path:path.join(out,`complete-samples-${width}.png`)});
 results.push({width,bayoAppearances:10,bayoStatus:'season',profilesWithCompleteSample:6,sample:'16/16',overflow:false,errors});console.log(JSON.stringify(results.at(-1)));await page.close();
}fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2)+'\n');}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
