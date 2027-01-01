'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'output/attack-directions-2027-01-01');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const data=read('data/generated/serie-a-attack-directions-2026-27.json');
const protectedPaths=['data/normalized/predictions.json','data/normalized/team-style-profiles.json','data/normalized/team-matchup-profiles-2026-27.json','data/normalized/champions-attack-channels-2025-26.json',...fs.readdirSync(path.join(root,'data/normalized')).filter(f=>/^schedina.*json$/.test(f)).map(f=>'data/normalized/'+f)];
const protectedHashes=Object.fromEntries(protectedPaths.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});
const expected=p=>[...['left','central','right'].map(k=>p.attackChannels[k]+'%'),...['for','against'].flatMap(side=>['left','central','right'].map(k=>p.shotDirections[side][k]+'%')),...['for','against'].flatMap(side=>['sixYardBox','penaltyArea','outsideBox'].map(k=>p.shotZones[side][k]+'%'))];
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({channel:'msedge',headless:true}),results=[],errors=[];
 const matches=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.matchday===17);
 const cases=[...data.profiles.map(p=>({url:`statistiche-squadra/${p.teamId}.html`,teamIds:[p.teamId],name:p.teamId,type:'team'})),...matches.map(m=>({url:`lettura.html?match=${m.id}`,teamIds:[m.homeTeam,m.awayTeam],name:m.id,type:'reading'}))];
 let next=0;
 try{
  await Promise.all(Array.from({length:3},async()=>{
   const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://fonts.googleapis.com/**',r=>r.abort());await page.route('https://fonts.gstatic.com/**',r=>r.abort());
   for(;;){const c=cases[next++];if(!c)break;
    for(const width of ['atalanta','udinese-atalanta-2026-27-md-17'].includes(c.name)?[1440,390,320]:[1440,390]){
     await page.setViewportSize({width,height:1000});await page.goto(base+'/'+c.url);await page.waitForSelector('.attack-distributions');
     const panels=page.locator('.attack-distributions');await panels.last().waitFor();assert.equal(await panels.count(),c.teamIds.length,c.name);
     for(let i=0;i<c.teamIds.length;i++){
      const panel=panels.nth(i),profile=data.profiles.find(p=>p.teamId===c.teamIds[i]);
      assert.deepEqual(await panel.locator('[data-zone-value]').allTextContents(),expected(profile),c.name+' percentages');
      assert.equal(await panel.locator('[data-distribution]').count(),5);
      assert.equal(await panel.locator('table').count(),0);
      assert.equal(await panel.locator('.attack-pitch-view:visible').count(),1);
      assert(await panel.locator('[data-attack-side="against"]').isDisabled());
      for(const metric of ['shot-directions','shot-zones']){
       await panel.locator(`[data-attack-metric="${metric}"]`).click();
       for(const side of ['for','against']){
        await panel.locator(`[data-attack-side="${side}"]`).click();
        assert.equal(await panel.locator('.attack-pitch-view:visible').count(),1);
        const view=panel.locator('.attack-pitch-view:visible');
        assert.equal(await view.getAttribute('data-distribution'),metric);assert.equal(await view.getAttribute('data-side'),side);
        const values=metric==='shot-directions'?profile.shotDirections[side]:profile.shotZones[side],keys=metric==='shot-directions'?['left','central','right']:['sixYardBox','penaltyArea','outsideBox'];
        assert.deepEqual(await view.locator('[data-zone-value]').allTextContents(),keys.map(k=>values[k]+'%'));
        assert.equal(await panel.locator('[data-attack-side][aria-pressed="true"]').count(),1);
        if(i===0&&metric==='shot-zones'&&side==='against'&&(c.name==='atalanta'||c.name==='udinese-atalanta-2026-27-md-17'))await panel.screenshot({path:path.join(out,'pitch-'+c.type+'-zones-'+width+'.png')});
       }
      }
      await panel.locator('[data-attack-metric="attack-channels"]').focus();await panel.locator('[data-attack-metric="attack-channels"]').press('Enter');
      assert.equal(await panel.getAttribute('data-side'),'for');assert(await panel.locator('[data-attack-side="against"]').isDisabled());
      assert(!/WhoScored|https?:|Fonti|provider/.test(await panel.innerText()));
      assert.equal(await panel.evaluate(n=>n.scrollWidth>n.clientWidth+1),false,c.name+' panel overflow');
     }
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,c.name+' page overflow');
     if(c.name==='atalanta'||c.name==='udinese-atalanta-2026-27-md-17')await panels.first().screenshot({path:path.join(out,'pitch-'+c.type+'-'+width+'.png')});
     results.push({case:c.name,type:c.type,width,teams:c.teamIds,status:'PASS'});
    }
   }await page.close();
  }));
  assert.deepEqual(errors,[]);
  const changed=Object.keys(protectedHashes).filter(f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')!==protectedHashes[f]);assert.deepEqual(changed,[]);
  fs.writeFileSync(path.join(out,'pitch-browser-checks.json'),JSON.stringify({results,errors,protectedFiles:Object.keys(protectedHashes).length,protectedFilesChanged:changed},null,2)+'\n');
  console.log(`PASS ${results.length} desktop/mobile pages; all 20 teams and MD17; source values exact; protected files unchanged.`);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
