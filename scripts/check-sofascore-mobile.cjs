"use strict";
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 if(req.url==='/__widget-result'){
  // Component-only visual fixture: retain a completed event even after its round is archived.
  res.writeHead(200,{'Content-Type':'text/html'});res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/pages/readings-detail.css"><body data-page="readings"><main class="rd-shell"></main><script type="module">
  import {createLiveResult} from '/js/pages/reading-detail/live-result.mjs';
  const registry=await fetch('/data/generated/sofascore-widget-fixtures.json').then(r=>r.json());
  const id='genoa-udinese-2026-27-md-16',row=registry.fixtures[id];row.enabled=true;
  document.querySelector('main').append(createLiveResult({competition:'serie-a',fixture:{id,matchday:16},home:{name:row.homeName},away:{name:row.awayName}},registry));
  </script>`);return;
 }
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b)})});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const out=path.join(root,'output/sofascore-mobile-verification');fs.mkdirSync(out,{recursive:true});
 const report=[];
 try{
  for(const width of [320,390,430,1440])for(const [competition,url] of [
   ['serie-a','lettura.html?match=cagliari-genoa-2026-27-md-17'],
   ['champions','champions-league.html?match=ucl-2026-27-md07-02'],
   ['finished-component','__widget-result']
  ]){
   const page=await browser.newPage({viewport:{width,height:1000}});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(`http://127.0.0.1:${server.address().port}/${url}`);
   const frame=page.frameLocator('.rd-live-result iframe');
   await frame.locator('img').first().waitFor();
   for(let attempt=0;attempt<50;attempt++){
    if(await frame.locator('img').evaluateAll(images=>images.length>=3&&images.every(img=>img.complete&&img.naturalWidth>0)))break;
    await page.waitForTimeout(100);
   }
   const geometry=await page.locator('.rd-live-result').evaluate(el=>{
    const box=e=>e.getBoundingClientRect().toJSON();
    return {header:box(el),frame:box(el.querySelector('iframe')),cta:box(el.querySelector('.rd-live-link')),viewport:innerWidth};
   });
   for(const key of ['header','frame','cta']){
    assert(geometry[key].left>=-1&&geometry[key].right<=width+1,`${competition} ${width}: ${key} clipped horizontally`);
   }
   const inner=await frame.locator('body').evaluate(body=>{
    const rect=e=>e.getBoundingClientRect().toJSON();
    return {width:innerWidth,height:innerHeight,overflow:body.scrollWidth>innerWidth+1,
     images:[...body.querySelectorAll('img')].map(e=>({alt:e.alt,loaded:e.complete&&e.naturalWidth>0,rect:rect(e)})),
     links:[...body.querySelectorAll('*')].filter(e=>/see much more/i.test(e.textContent)&&e.children.length===0).map(e=>({text:e.textContent,rect:rect(e)}))};
   });
   assert(!inner.overflow,`${competition} ${width}: widget overflows`);
   if(competition==='finished-component')assert.match(await frame.locator('body').innerText(),/0\s*-\s*2/,'Finished score missing');
   assert(inner.images.length>=3,'Competition and both team logos expected');
   for(const img of inner.images){assert(img.loaded,'Unloaded logo '+img.alt);assert(img.rect.left>=-1&&img.rect.right<=inner.width+1&&img.rect.top>=-1&&img.rect.bottom<=inner.height+1,'Clipped logo '+img.alt);}
   const more=inner.links.find(l=>/see much more/i.test(l.text));assert(more,'Official branding link missing');
   assert(more.rect.bottom<=inner.height+1,'Sofascore footer clipped');
   assert.deepEqual(errors,[]);
   await page.screenshot({path:path.join(out,`${competition}-${width}.png`)});
   report.push({competition,width,geometry,inner,errors});await page.close();
  }
  fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(report,null,2)+'\n');
  console.log(`PASS ${report.length} Chrome widget checks: logos, native content, official footer and CTA fit at 320/390/430/1440 px`);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});

