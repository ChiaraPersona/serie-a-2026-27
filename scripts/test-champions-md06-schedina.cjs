'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const read=p=>JSON.parse(fs.readFileSync(p)),head=p=>JSON.parse(execFileSync('git',['show','HEAD:'+p],{maxBuffer:64*1024*1024}));
(async()=>{
const file='data/generated/champions-shared-scenarios.json',shared=read(file),old=head(file),catalog=read('data/normalized/schedina-champions-md06.json'),odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/champions-league.json');
for(const f of shared.fixtures.filter(f=>f.matchday!==6))assert.deepEqual(f,old.fixtures.find(o=>o.fixtureId===f.fixtureId));
assert.equal(catalog.scope.length,18);assert.equal(catalog.marketCatalog.matches.length,18);
const individuals=read('data/normalized/champions-md06-probable-individuals-2026-27.json');assert.equal(catalog.reconstruction.liveInformationUsed,false);assert.equal(catalog.reconstruction.originalPrematchPublication,false);assert.equal(catalog.reconstruction.evidenceCutoff,'2026-12-08T00:00:00.000Z');
const {loadChampionsWorkspace}=await import('../js/pages/champions-workspace-catalog.mjs');const workspace=await loadChampionsWorkspace(async p=>read('data/normalized/'+p),6);assert.equal(workspace.fixtures.length,18);
let selected=0,playerSelections=0;
for(const m of catalog.marketCatalog.matches){const f=shared.fixtures.find(f=>f.fixtureId===m.matchId),event=odds.events.find(e=>e.canonicalMatchId===m.matchId);assert.equal(f.matchday,6);assert.equal(f.provenance.lineupsApplied,true);assert.equal(f.resultModel.statisticallyValidated,false);assert(Math.abs(Object.values(f.probabilities).reduce((a,b)=>a+b)-100)<1e-8);
assert.deepEqual(m.suggestions,m.selections.filter(l=>l.suggestionAnalysis?.suggested).map(l=>l.selectionId));
for(const l of m.selections){if(l.marketScope==='player'){const player=individuals.fixtures.find(i=>i.fixtureId===m.matchId).teams.flatMap(t=>t.players).find(p=>p.playerId===l.playerId);assert(player);assert.equal(player.projectedRole,'starter');if(l.betSelection.market.bookmakerSemantics?.duo){assert.equal(l.betSelection.evaluation.modelProbabilityPct,null);assert.equal(l.betSelection.evaluation.expectedValuePct,null);}if(l.suggestionAnalysis?.suggested)playerSelections++;}assert.equal(l.context.matchday,6);const id=l.betSelection.identity,market=event.markets.find(x=>x.providerMarketId===id.providerMarketId);assert(market);const quote=market.selections.find(s=>s.providerSelectionId===id.providerSelectionId);assert(quote);assert.equal(l.odds,quote.odds);assert.equal(l.betSelection.quote.decimal,quote.odds);if(l.suggestionAnalysis?.suggested){selected++;assert(l.odds>=1.08);assert.notEqual(l.selection,'X');assert(!l.qualifiedSelection);}}
}
assert.equal(selected,catalog.summary.selections);assert.equal(catalog.summary.playerSelections,playerSelections);assert(playerSelections>0);console.log(JSON.stringify({status:'PASS',fixtures:18,selected,unrelatedScenarios:shared.fixtures.length-18,verifiedProviderContracts:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
