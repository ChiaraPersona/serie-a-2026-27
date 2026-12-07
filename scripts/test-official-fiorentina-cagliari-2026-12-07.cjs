'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const out='output/official-fiorentina-cagliari-2026-12-07',ids=['fiorentina-cagliari-2026-27-md-14'];
const before=read(out+'/before.json'),catalog=read('data/normalized/reading-md14-market-catalog.json'),schedina=read('data/normalized/schedina-md14.json');
const oddsReport='output/odds-md14-2026-12-07/report.json';
const quoteRefresh=null; // No quote import is authorized by this lineup refresh.
const catalogTargets=ids;
const recalculationReport='output/md14-open-recalculation-2026-12-07/report.json';
const predictionTargets=ids;
const official=read('data/sources/official-lineups-2026-27.json'),archive=read('data/technical-archive/official-nonstarter-markets.json');
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
assert.deepEqual(catalog.marketCatalog,schedina.marketCatalog);
assert.deepEqual(read('data/normalized/predictions.json').predictions.filter(p=>!predictionTargets.includes(p.matchId)),before.predictions.predictions.filter(p=>!predictionTargets.includes(p.matchId)));
assert.deepEqual(catalog.marketCatalog.matches.filter(m=>!catalogTargets.includes(m.matchId)),before.reading.marketCatalog.matches.filter(m=>!catalogTargets.includes(m.matchId)));
const removed=[];
for(const id of ids){
 const lineup=official.fixtures.find(f=>f.matchId===id),m=catalog.marketCatalog.matches.find(m=>m.matchId===id),old=before.reading.marketCatalog.matches.find(m=>m.matchId===id);
 assert.equal(lineup.status,'official');assert.deepEqual(lineup.teams.map(t=>t.substitutes.length),[11,15]);for(const t of lineup.teams)for(const p of t.substitutes)assert(!policy.eligible({matchId:id,marketScope:'player',playerId:p.playerId},id),p.currentName);assert.deepEqual(lineup.teams.map(t=>t.players.length),[11,11]);assert(lineup.teams.every(t=>t.players.every(p=>p.playerId)));
 for(const s of old.selections.filter(s=>!policy.eligible(s,id))){removed.push(s);assert(archive.some(a=>a.selectionId===s.selectionId));assert(!m.selections.some(a=>a.selectionId===s.selectionId));}
 for(const s of m.selections){assert(policy.eligible(s,id),s.selectionId);const prior=old.selections.find(p=>p.selectionId===s.selectionId);if(prior)for(const key of quoteRefresh?['threshold','modifiers']:['odds','threshold','modifiers'])assert.deepEqual(s[key],prior[key],s.selectionId+':'+key);else if(s.marketScope==='player')assert.equal(s.betSelection.quote.availability,'AVAILABLE_AT_SNAPSHOT');}
 const projection=read('data/generated/readings/matches/'+id+'.json');assert.deepEqual(projection.forecastDataset.marketCatalog.matches[0].selections,m.selections.filter(s=>s.suggestionAnalysis?.suggested));
}
const lineup=official.fixtures.find(f=>f.matchId===ids[0]);
assert.deepEqual(lineup.teams.map(t=>t.formation),['4-3-3','4-3-2-1']);
assert.deepEqual(lineup.teams[0].substitutes.filter(p=>!p.playerId).map(p=>[p.currentName,p.shirtNumber]),[['Corduneanu R.',78],['Mazzeo B.',72]]);
assert.equal(lineup.teams[1].substitutes.find(p=>p.playerId==='sugawara').shirtNumber,28);
assert.equal(lineup.teams[1].substitutes.find(p=>p.playerId==='nzola').shirtNumber,18);
assert.equal(lineup.teams[0].players.find(p=>p.playerId==='goncalves-p').sourceName,'Pote');
for(const p of lineup.rawSnapshots)assert(fs.existsSync(p));
console.log('Nonstarter markets archived:',removed.length);
(async()=>{
 const {createPersonalBetslipStore}=await import('../js/pages/personal-betslip-store.mjs');
 const context={competition:'serie-a',season:'2026-27',matchday:14},key='serie-a:2026-27:md14',saved={version:1,activeContext:key,contexts:{[key]:{context,selections:removed}}};
 const store=createPersonalBetslipStore({storage:{getItem:()=>JSON.stringify(saved),setItem:()=>{}}});store.setContext(context);store.reconcile(catalog.marketCatalog.matches.flatMap(m=>m.selections));assert.equal(store.getSnapshot().selections.length,0);
 for(const s of removed){assert(!policy.eligible(s,s.matchId));assert(['OFFICIAL_NON_STARTER','UNVERIFIED_IDENTITY'].includes(store.add({...s,context}).status));}
 console.log('PASS: 22 official starters, nonstarter exclusions checked, contracts and other fixtures preserved');
})().catch(e=>{console.error(e);process.exitCode=1});
