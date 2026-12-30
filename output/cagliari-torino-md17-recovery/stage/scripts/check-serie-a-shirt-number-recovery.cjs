'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('C:/Users/utente/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),out='output/shirt-number-recovery-2026-12-30';fs.mkdirSync(out,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep))return res.writeHead(403).end();fs.readFile(file,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(e?'Missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true}),checks=[],errors=[];
 try{
  const probable=read('data/sources/probable-lineups-md17-2026-27.json');
  const fixtures=[...new Set(probable.teams.map(t=>t.matchId)),'bologna-parma-2026-27-md-38'];
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:1000}});page.on('pageerror',e=>errors.push(e.message));
   // The live-score widget is external and does not participate in this local metadata check.
   await page.route('https://*',route=>route.abort());
   for(const id of fixtures){
    await page.goto(`http://127.0.0.1:${server.address().port}/lettura.html?match=${id}`,{waitUntil:'networkidle'});
    await page.locator('.rd-field-player strong').first().waitFor();await page.locator('.rd-player-columns').waitFor();
    const field=await page.locator('.rd-field-player .rd-kit').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
    assert.equal(field.length,22,id);assert(field.every(n=>/^Numero \d+$/.test(n)),id+' missing starting number');
    let players=0;
    const data=read(`data/generated/readings/matches/${id}.json`),match=data.matches.find(m=>m.id===id);
    for(const [side,teamId]of [['home',match.homeTeam],['away',match.awayTeam]]){
     const rows=await page.locator(`[data-player-team="${side}"] [data-player-card]`).evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.playerId,number:n.querySelector('.rd-row-number').textContent.trim(),name:n.querySelector('h3').textContent})));
     const team=probable.teams.find(t=>t.matchId===id&&t.teamId===teamId);
     for(const p of team?.players||[]){
      const row=rows.find(q=>q.id===p.playerId);assert(row,id+' missing '+p.playerId);
      const player=read(`data/teams/${teamId}.json`).squad.find(q=>q.id===p.playerId)||read('data/sources/team-pages/shirt-numbers-2026-27.json').players.find(q=>q.teamId===teamId&&q.playerId===p.playerId);assert(player,id+' unknown canonical player '+p.playerId);
      assert.equal(row.number,String(player.shirtNumber),id+' wrong number '+p.playerId);players++;
     }
    }
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),id+' page overflow');
    const publicHeadings=await page.locator('h1,h2,h3,h4').allTextContents();assert(!publicHeadings.some(s=>/^(fonti|provenienza)$/i.test(s.trim())));
    checks.push({fixtureId:id,width,startingNumbers:field.length,playersVerified:players,overflow:false});
    if(['parma-napoli-2026-27-md-17','bologna-parma-2026-27-md-38'].includes(id)){
     await page.locator('#lettura-formazioni').screenshot({path:`${out}/${id}-${width}-formation.png`});
     await page.locator('[data-player-lineup-filter="bench"]').click();
     await page.locator('#lettura-giocatori').screenshot({path:`${out}/${id}-${width}-bench.png`});
    }
   }
   await page.close();
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(out+'/browser.json',JSON.stringify({checks,errors},null,2)+'\n');
  console.log(JSON.stringify({checks:checks.length,startingNumbers:checks.reduce((n,r)=>n+r.startingNumbers,0),playerNumberChecks:checks.reduce((n,r)=>n+r.playersVerified,0),errors,desktopMobile:'PASS',futureUndatedFixture:'PASS'}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
