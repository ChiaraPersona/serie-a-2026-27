const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const staged=new Map();
function readFile(file,name){
  if(!process.env.READING_PAINT_INDEX)return fs.readFileSync(file);
  if(!staged.has(name))staged.set(name,require('node:child_process').execFileSync('git',['show',':'+name],{cwd:root,maxBuffer:64*1024*1024,stdio:['ignore','pipe','ignore']}));
  return staged.get(name);
}
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1),file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  const send=()=>{let data;try{data=readFile(file,name)}catch{return res.writeHead(404).end()}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data)};
  if(name.endsWith('.json')||name.endsWith('.mjs'))setTimeout(send,100);else send();
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const report=[];
  try{
    for(const width of [1440,390])for(const route of ['lettura.html?match=bologna-juventus-2026-27-md-17','champions-league.html?match=ucl-2026-27-md07-01']){
      const page=await browser.newPage({viewport:{width,height:960}});
      console.log(width,route);
      page.on('pageerror',error=>console.log('PAGE ERROR',error.message));
      page.on('console',message=>{if(['warning','error'].includes(message.type()))console.log(message.text().slice(0,350))});
      await page.addInitScript(()=>{
        window.legacyPaints=0;
        const sample=()=>{const legacy=document.querySelector('.reading-match-hero');if(legacy&&!document.querySelector('.rd-shell')&&legacy.checkVisibility({visibilityProperty:true}))window.legacyPaints++;requestAnimationFrame(sample)};
        requestAnimationFrame(sample);
      });
      for(const reload of [false,true]){
        if(reload)await page.reload();else await page.goto(`http://127.0.0.1:${server.address().port}/${route}`);
        await page.waitForFunction(()=>document.querySelector('.rd-shell[data-reading-ready="true"]')?.checkVisibility({visibilityProperty:true}),null,{timeout:60000});
        const frames=await page.evaluate(()=>window.legacyPaints);
        report.push({width,route,reload,legacyPaints:frames});
      }
      await page.close();
    }
    console.log(JSON.stringify(report,null,2));
    assert.ok(report.every(result=>result.legacyPaints===0),'Visible legacy reading during initial load/reload');
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
