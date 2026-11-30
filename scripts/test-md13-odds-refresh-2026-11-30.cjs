'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
const report=read('output/odds-md13-2026-11-30/report.json'),before=read('output/odds-md13-2026-11-30/before.json');
const catalog=read('data/normalized/reading-md13-market-catalog.json'),old=read('output/odds-md13-2026-11-30/catalog-before.json');
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
for(const e of before.events.filter(e=>!report.targets.includes(e.canonicalMatchId))){
 const current=odds.events.find(x=>x.providerEventId===e.providerEventId);assert(current);
 assert.deepEqual({...current,retrievedAt:undefined,rawFile:undefined},{...e,retrievedAt:undefined,rawFile:undefined});
}
assert.deepEqual(catalog.marketCatalog.matches.filter(m=>!report.targets.includes(m.matchId)),old.marketCatalog.matches.filter(m=>!report.targets.includes(m.matchId)));
let quoted=0;
for(const m of catalog.marketCatalog.matches.filter(m=>report.targets.includes(m.matchId))){
 const event=odds.events.find(e=>e.canonicalMatchId===m.matchId);assert(event.retrievedAt.startsWith('2026-11-30'));
 for(const s of m.selections){assert(policy.eligible(s,m.matchId),s.selectionId);
  const bet=s.betSelection;if(bet?.quote?.availability!=='AVAILABLE_AT_SNAPSHOT')continue;
  const market=event.markets.find(x=>String(x.providerMarketId)===String(bet.identity.providerMarketId));assert(market,s.selectionId);
  const selection=market.selections.find(x=>String(x.providerSelectionId)===String(bet.identity.providerSelectionId));assert(selection,s.selectionId);
  assert.equal(bet.quote.decimal,selection.odds);assert.equal(bet.quote.verifiedAt,event.retrievedAt);quoted++;
 }
}
assert.deepEqual(catalog.marketCatalog,read('data/normalized/schedina-md13.json').marketCatalog);
assert(quoted>0);
console.log(`PASS fresh exact provider contracts: ${quoted} quoted catalog selections; other events/fixtures preserved; official starters enforced`);
