'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {readJsonFile:read}=require('./sisal/dataset-store.cjs');
const dir='output/sisal-md15-integration-2026-12-12';
const before=JSON.parse(zlib.gunzipSync(fs.readFileSync(dir+'/before.json.gz')));
const data=read('data/normalized/schedina-md15.json'),predictions=read('data/normalized/predictions.json');
const matches=read('data/normalized/matches.json'),ids=new Set(matches.filter(m=>m.matchday===15&&m.status==='scheduled').map(m=>m.id));
const odds=read('data/normalized/odds/sisal/serie-a.json');
assert.equal(data.oddsRetrievedAt,odds.retrievedAt,'Schedina ancora sullo snapshot precedente');
assert.deepEqual(data.marketCatalog,read('data/normalized/reading-md15-market-catalog.json').marketCatalog);
assert.deepEqual(predictions.predictions.filter(p=>!ids.has(p.matchId)),before.predictions.predictions.filter(p=>!ids.has(p.matchId)),'Previsioni estranee alterate');
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
let verified=0,modelled=0,duo=0;
for(const m of data.marketCatalog.matches){
 if(!ids.has(m.matchId)){assert.deepEqual(m,before.schedina.marketCatalog.matches.find(n=>n.matchId===m.matchId));continue;}
 const event=odds.events.find(e=>e.canonicalMatchId===m.matchId);assert(event);
 assert(m.selections.some(l=>Number.isFinite(l.betSelection?.quote?.decimal)),m.matchId+' senza quote');
 assert(m.selections.some(l=>Number.isFinite(l.betSelection?.evaluation?.expectedValuePct)),m.matchId+' senza EV');
 for(const l of m.selections){
  assert(policy.eligible(l,m.matchId),'Non titolare operativo: '+l.selectionId);
  const b=l.betSelection,q=b?.quote,e=b?.evaluation;
  if(Number.isFinite(q?.decimal)){
   const market=event.markets.find(k=>String(k.providerMarketId)===String(b.identity.providerMarketId));assert(market,l.selectionId+' mercato non riconciliato');
   const pick=market.selections.find(s=>String(s.providerSelectionId)===String(b.identity.providerSelectionId));assert(pick,l.selectionId+' contratto non riconciliato');
   assert.equal(q.decimal,pick.odds,l.selectionId+' quota diversa');assert.equal(q.verifiedAt,event.retrievedAt);verified++;
  }
  if(b?.market?.bookmakerSemantics?.duo){assert.equal(e.modelProbabilityPct,null);assert.equal(e.expectedValuePct,null);duo++;}
  if(Number.isFinite(e?.expectedValuePct))modelled++;
 }
}
console.log(JSON.stringify({fixtures:ids.size,verifiedQuotes:verified,withEV:modelled,duoWithoutInventedProbability:duo,archivedAndUnrelatedPreserved:true}));
