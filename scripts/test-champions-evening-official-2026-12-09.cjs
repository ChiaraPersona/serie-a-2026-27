'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),cp=require('node:child_process');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),ids=new Set(["ucl-2026-27-md06-12","ucl-2026-27-md06-13","ucl-2026-27-md06-14","ucl-2026-27-md06-15","ucl-2026-27-md06-16","ucl-2026-27-md06-17","ucl-2026-27-md06-18"]);
const base='output/champions-md06/evening-official-2026-12-09/',before='output/champions-md06/arsenal-real-official-2026-12-09/';
const policy=require('../js/official-starter-policy.js');
(async()=>{
 const registry=read('data/normalized/official-starter-registry.json');policy.configure(registry);
 const catalog=read('data/normalized/schedina-champions-md06.json'),individuals=read('data/normalized/champions-md06-probable-individuals-2026-27.json'),official=read('data/sources/champions-official-formations-md06-2026-27.json');
 const source=official.teams.filter(t=>ids.has(t.fixtureId));assert.equal(source.length,14);assert.equal(source.flatMap(t=>t.starters).length,154);assert.equal(source.flatMap(t=>t.bench).length,152);
 const {createPersonalBetslipStore,contextKey,PERSONAL_BETSLIP_STORAGE_KEY}=await import('../js/pages/personal-betslip-store.mjs');
 let saved=0;
 for(const fixtureId of ids){
  assert.equal(registry[fixtureId].ids.length,22);
  const teams=source.filter(t=>t.fixtureId===fixtureId),f=individuals.fixtures.find(f=>f.fixtureId===fixtureId),m=catalog.marketCatalog.matches.find(m=>m.matchId===fixtureId);
  assert.equal(f.status,'official');
  for(const t of teams){const projected=f.teams.find(x=>x.teamId===t.teamId);assert.deepEqual(projected.players.filter(p=>p.projectedRole==='starter').map(p=>p.playerId),t.starters.map(p=>p.playerId));assert.deepEqual(projected.players.filter(p=>p.projectedRole==='bench').map(p=>p.playerId),t.bench.map(p=>p.playerId));}
  assert(m.selections.every(l=>policy.eligible(l,fixtureId)));
  const bookings=read('data/generated/champions-booking-hypotheses.json').fixtures.find(f=>f.fixtureId===fixtureId);assert.equal(bookings.status,'OFFICIAL_LINEUP_HYPOTHESIS');assert(bookings.likelyBooked.every(p=>registry[fixtureId].ids.includes(p.playerId)));
  const sample=structuredClone(catalog.marketCatalog.matches.flatMap(m=>m.selections).find(l=>l.marketScope==='player'));
  sample.matchId=fixtureId;sample.betSelection.identity.matchId=fixtureId;
  const bench=teams.flatMap(t=>t.bench).find(p=>p.playerId);sample.playerId=bench.playerId;sample.playerName=bench.canonicalName;sample.player={canonicalPlayerId:bench.playerId,canonicalName:bench.canonicalName};sample.betSelection.identity.canonicalPlayerIds=[bench.playerId];sample.betSelection.market.subject={type:'player',id:bench.playerId,name:bench.canonicalName};
  assert(!policy.eligible(sample));assert.equal(policy.filter([sample]).length,0);
  const context=sample.context,key=contextKey(context),memory=new Map([[PERSONAL_BETSLIP_STORAGE_KEY,JSON.stringify({version:1,activeContext:key,contexts:{[key]:{context,selections:[sample]}}})]]);
  const store=createPersonalBetslipStore({storage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}});store.setContext(context);store.reconcile(m.selections);assert.equal(store.getSnapshot().selections.length,0);saved++;
  const combo=policy.filter({legs:[sample],combinedOdds:2,jointModelProbabilityPct:50,settlement:{status:'pending'}});assert.equal(combo.legs.length,0);assert.equal(combo.combinedOdds,null);assert.equal(combo.settlement,null);
 }
 for(const [p,key] of [['data/normalized/schedina-champions-md06.json','marketCatalog.matches'],['data/normalized/champions-md06-probable-individuals-2026-27.json','fixtures'],['data/generated/champions-shared-scenarios.json','fixtures']]){
  const rows=d=>key.split('.').reduce((x,k)=>x[k],d),old=rows(read(before+'before/'+p)),now=rows(read(p));for(const row of old.filter(f=>!ids.has(f.fixtureId||f.matchId)))assert.deepEqual(now.find(f=>(f.fixtureId||f.matchId)===(row.fixtureId||row.matchId)),row,'Unrelated fixture changed: '+p);
 }
 const excluded=read(base+'excluded-previous-contracts.json'),archive=read('data/technical-archive/official-nonstarter-markets.json');assert(excluded.every(l=>!policy.eligible(l)));for(const l of excluded)assert(archive.some(x=>x.selectionId===l.selectionId));
 const odds='data/normalized/odds/sisal/champions-league.json';assert.deepEqual(read(odds),JSON.parse(cp.execFileSync('git',['show','HEAD:'+odds],{maxBuffer:32*1024*1024})));
 const result={status:'PASS',officialStarters:154,officialBench:152,archivedNonstarterContracts:excluded.length,savedSelectionPurges:saved,unrelatedFixtureDataUnchanged:true,providerOddsUnchanged:true};fs.writeFileSync(base+'verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
