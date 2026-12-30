const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(e?'Missing':b);});});
(async()=>{
 const b=read('output/coppa-juventus-result/before.json'),c=read('data/sources/coppa-italia-2026-27.json'),r=read('data/normalized/coppa-readings-2026-27.json'),s=read('data/normalized/schedina-coppa-ottavi.json');
 assert.deepEqual(c.matches.filter(m=>!['oct-6','qf-3'].includes(m.id)),b.cup.matches.filter(m=>!['oct-6','qf-3'].includes(m.id)));
 assert.deepEqual(r.fixtures.filter(f=>f.match.id!=='oct-6'),b.readings.fixtures.filter(f=>f.match.id!=='oct-6'));
 assert.deepEqual(s.fixtures.filter(f=>f.id!=='oct-6'),b.slip.fixtures.filter(f=>f.id!=='oct-6'));
 assert.deepEqual(s.marketCatalog,b.slip.marketCatalog);
 for(let i=0;i<r.fixtures.length;i++)assert.deepEqual({...r.fixtures[i],match:null},{...b.readings.fixtures[i],match:null});
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'data/normalized/odds/sisal/coppa-italia.json'))).digest('hex'),b.oddsHash);
 const m=s.fixtures.find(m=>m.id==='oct-6'),reading=r.fixtures.find(f=>f.match.id==='oct-6').match;
 for(const field of ['score','teamStats','playerStats','substitutions','bookings','scorers','resultCoverage'])assert.deepEqual(m[field],reading[field],field);
 assert.deepEqual(reading,read('data/generated/readings/matches/oct-6.json').cupReading.match);
 assert.deepEqual(m.score,{home:2,away:1});assert.equal(c.matches.find(m=>m.id==='qf-3').away,'Juventus');
 assert.equal(m.scorers.find(s=>s.ownGoal).playerId,'juan-cabal');assert.equal(m.scorers.find(s=>s.ownGoal).team,'Sassuolo');for(const [side,shots,sot] of [['home',12,5],['away',16,3]]){assert.equal(m.playerStats[side].reduce((n,p)=>n+p.shots,0),shots);assert.equal(m.playerStats[side].reduce((n,p)=>n+p.shotsOnTarget,0),sot);}const {settleLeg}=await import('../js/pages/betting-settlement.mjs');const legs=s.marketCatalog.matches.find(m=>m.matchId==='oct-6').selections;
 const rows=legs.map(l=>({id:l.selectionId,label:l.label,...settleLeg(l,m)}));assert(rows.every(r=>!['pending','unavailable'].includes(r.status)));
 const counts=rows.reduce((n,r)=>(n[r.status]=(n[r.status]||0)+1,n),{});
 const out=path.join(root,'output/coppa-juventus-result');fs.writeFileSync(path.join(out,'settlement.json'),JSON.stringify({fixtureId:m.id,bookmakerCertified:false,unchangedOdds:true,unchangedForecasts:true,counts,rows},null,2));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({channel:'msedge',headless:true});
 try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const origin=`http://127.0.0.1:${server.address().port}`;
 for(const width of [1440,390]){await page.setViewportSize({width,height:950});for(const [name,url,selector] of [['cup','coppa-italia.html','.cup-round--round-of-16 .is-finished[aria-label^="Juventus"]'],['reading','lettura.html?match=oct-6','#app h1'],['schedina','schedina.html?competizione=coppa-italia&turno=ottavi','[data-coppa-workspace]']]){
  await page.goto(origin+'/'+url);await page.waitForSelector(selector,{timeout:20000});await page.waitForTimeout(600);
  if(name==='cup'){assert((await page.locator(selector).innerText()).includes('Randal Kolo Muani'));assert.equal(await page.locator('.cup-result-source').count(),0);assert((await page.locator(selector).innerText()).includes('2-1'));assert((await page.locator('#coppa-quarter').innerText()).includes('Juventus'));}
  if(name==='reading'){const text=await page.locator('#app').innerText();fs.writeFileSync(path.join(out,`reading-${width}.txt`),text);assert(/2\s*[-–:]\s*1/.test(text),'Reading final score absent');}
  if(name==='schedina'){const panel=page.locator('[data-match-panel][data-match-id="oct-6"]');const displayed=await panel.locator('[data-settlement]').evaluateAll(rs=>rs.map(r=>({label:r.dataset.selectionLabel,status:r.dataset.settlement})));assert(displayed.length>0);const {publicForecastLabel}=await import('../js/pages/shared-forecast-contract.mjs');for(const row of displayed){const leg=legs.find(l=>publicForecastLabel(l)===row.label);assert(leg,row.label);assert.equal(row.status,settleLeg(leg,m).status,row.label);}assert.equal(await panel.locator('[data-personal-pick]').count(),0);await page.locator('[data-match-open-all]').click();}
  assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),`${name}/${width} overflow`);await page.screenshot({path:path.join(out,`${name}-${width}.png`),fullPage:true});
 }}assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({score:m.score,counts,widths:[1440,390],unchangedOdds:true,unchangedForecasts:true,errors},null,2));console.log(JSON.stringify({checks:'PASS: scope, forecasts, odds, propagation, desktop/mobile',counts,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);server.close();process.exitCode=1;});

