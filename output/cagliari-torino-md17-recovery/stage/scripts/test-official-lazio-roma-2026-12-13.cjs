'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),id='lazio-roma-2026-27-md-15',hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const baseline=read('output/official-lazio-roma-2026-12-13/baseline.json'),catalog=read('data/normalized/reading-md15-market-catalog.json'),schedina=read('data/normalized/schedina-md15.json');
assert.deepEqual(catalog.marketCatalog,schedina.marketCatalog);
// The later authorized joint-budget refresh changed five other future fixtures.
// Verify the official update against its original state, then verify the exact
// limited delta introduced by that subsequent refresh rather than stale hashes.
const refresh='output/joint-individual-md15-2026-12-13T11-12-22-860Z/';
const subsequent=read(refresh+'before.json'),authorized=new Set(read(refresh+'audit.json').targetIds);
assert.equal(hash(subsequent.predictions.predictions.filter(p=>p.matchId!==id)),baseline.otherPredictionsSha256);
assert.equal(hash(subsequent.reading.marketCatalog.matches.filter(m=>m.matchId!==id)),baseline.otherCatalogSha256);
for(const p of read('data/normalized/predictions.json').predictions.filter(p=>p.matchId!==id)){
 const before=subsequent.predictions.predictions.find(q=>q.matchId===p.matchId);
 assert.deepEqual(authorized.has(p.matchId)?{...p,shooters:before.shooters}:p,before);
}
for(const m of catalog.marketCatalog.matches.filter(m=>m.matchId!==id)){
 const before=subsequent.reading.marketCatalog.matches.find(q=>q.matchId===m.matchId);
 if(!authorized.has(m.matchId))assert.deepEqual(m,before);
 else assert.deepEqual(m.selections.filter(s=>s.marketScope!=='player'),before.selections.filter(s=>s.marketScope!=='player'));
}
const official=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId===id),policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
assert.equal(official.status,'official');assert.deepEqual(official.teams.map(t=>t.players.length),[11,11]);assert.deepEqual(official.teams.map(t=>t.substitutes.length),[15,8]);
for(const t of official.teams){assert.equal(new Set([...t.players,...t.substitutes].filter(p=>p.playerId).map(p=>p.playerId)).size,[...t.players,...t.substitutes].filter(p=>p.playerId).length);for(const p of t.players)assert(p.playerId&&policy.eligible({matchId:id,marketScope:'player',playerId:p.playerId}));for(const p of t.substitutes)assert(!policy.eligible({matchId:id,marketScope:'player',playerId:p.playerId,playerName:p.sourceName}));}
const current=catalog.marketCatalog.matches.find(m=>m.matchId===id),archive=read('data/technical-archive/official-nonstarter-markets.json'),removed=baseline.previousTarget.selections.filter(s=>!policy.eligible(s,id));
for(const leg of removed){assert(archive.some(a=>a.selectionId===leg.selectionId));assert(!current.selections.some(s=>s.selectionId===leg.selectionId));}
for(const leg of current.selections){assert(policy.eligible(leg,id));const prior=baseline.previousTarget.selections.find(s=>s.selectionId===leg.selectionId);if(prior)for(const k of ['odds','threshold','modifiers'])assert.deepEqual(leg[k],prior[k]);else if(leg.marketScope==='player')assert.equal(leg.betSelection.quote.availability,'AVAILABLE_AT_SNAPSHOT');}
const projection=read('data/generated/readings/matches/'+id+'.json');assert.deepEqual(projection.forecastDataset.marketCatalog.matches[0].selections,current.selections.filter(s=>s.suggestionAnalysis?.suggested===true||(s.catalogOrigin==='prediction-v2-player-forecast'&&s.betSelection?.quote?.availability==='UNAVAILABLE')));
(async()=>{const {createPersonalBetslipStore}=await import('../js/pages/personal-betslip-store.mjs');const reserve=official.teams[0].substitutes.find(p=>p.playerId),benchLeg=structuredClone(current.selections.find(s=>s.marketScope==='player'));
benchLeg.selectionId='saved-bench-regression:'+id;benchLeg.playerId=reserve.playerId;benchLeg.playerName=reserve.currentName;if(benchLeg.player&&typeof benchLeg.player==='object'){benchLeg.player.canonicalPlayerId=reserve.playerId;benchLeg.player.canonicalName=reserve.currentName;}benchLeg.betSelection.selectionId=benchLeg.selectionId;benchLeg.betSelection.market.subject.id=reserve.playerId;benchLeg.betSelection.market.subject.name=reserve.currentName;benchLeg.betSelection.market.subject.teamId=official.teams[0].teamId;if(benchLeg.lineupEligibility)benchLeg.lineupEligibility.playerId=reserve.playerId;
assert(!policy.eligible(benchLeg,id));removed.push(benchLeg);
const context={competition:'serie-a',season:'2026-27',matchday:15},key='serie-a:2026-27:md15',saved={version:1,activeContext:key,contexts:{[key]:{context,selections:removed}}};const store=createPersonalBetslipStore({storage:{getItem:()=>JSON.stringify(saved),setItem:()=>{}}});store.setContext(context);store.reconcile(catalog.marketCatalog.matches.flatMap(m=>m.selections));assert.equal(store.getSnapshot().selections.length,0);for(const leg of removed)assert(['OFFICIAL_NON_STARTER','UNVERIFIED_IDENTITY'].includes(store.add({...leg,context}).status));console.log('PASS 22 official starters, 23 substitutes, nullable bench identities, contracts and unrelated fixtures preserved');})().catch(e=>{console.error(e);process.exitCode=1});
