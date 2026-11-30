'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const out='output/md13-open-recalculation-2026-11-30',before=read(out+'/before.json'),report=read(out+'/report.json');
const predictions=read('data/normalized/predictions.json'),schedina=read('data/normalized/schedina-md13.json'),stats=read('data/analysis/serie-a-md13-statistical-models.json');
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
assert.equal(schedina.oddsRetrievedAt,odds.retrievedAt);
assert.deepEqual(stats.validation,before.stats.validation);
assert.deepEqual(predictions.predictions.filter(p=>!report.targets.includes(p.matchId)),before.predictions.predictions.filter(p=>!report.targets.includes(p.matchId)));
for(const m of before.schedina.marketCatalog.matches.filter(m=>!report.targets.includes(m.matchId)))assert.deepEqual(schedina.marketCatalog.matches.find(x=>x.matchId===m.matchId),m);
let checkedEV=0;
for(const id of report.targets){
 const p=predictions.predictions.find(p=>p.matchId===id),event=odds.events.find(e=>e.canonicalMatchId===id);
 assert.equal(p.market.retrievedAt,event.retrievedAt);
 assert(Date.parse(p.generatedAt)>Date.parse(event.retrievedAt));
 const m=schedina.marketCatalog.matches.find(m=>m.matchId===id);
 for(const s of m.selections){const e=s.betSelection?.evaluation,q=s.betSelection?.quote;
  if(q?.availability==='AVAILABLE_AT_SNAPSHOT')assert.equal(q.verifiedAt,event.retrievedAt);
  if(e?.expectedValueBasis==='CENTRAL_PROBABILITY_TIMES_DECIMAL_ODDS_MINUS_ONE'&&Number.isFinite(e.expectedValuePct)&&Number.isFinite(q?.decimal)){
   // Count-model outputs use two decimals; direct goal-model outputs use one.
   const rounding=e.kind==='DISCRETE_COUNT_TEMPORAL_HOLDOUT'?0.005:0.05;
   assert(Math.abs(e.expectedValuePct-(e.modelProbabilityPct*q.decimal-100))<=rounding*(q.decimal+1)+1e-8,s.selectionId);checkedEV++;
  }
 }
}
assert(checkedEV>0);
assert.deepEqual(schedina.slips,before.schedina.slips);
console.log(`PASS two regenerated forecasts and catalog on fresh odds; ${checkedEV} EV checks; finished fixtures, validation and portfolio policy preserved`);
