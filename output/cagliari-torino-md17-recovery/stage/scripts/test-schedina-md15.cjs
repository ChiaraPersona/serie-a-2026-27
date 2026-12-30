const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const r=read('data/normalized/reading-md15-market-catalog.json'),s=read('data/normalized/schedina-md15.json');
assert.deepEqual(s.marketCatalog,r.marketCatalog);
assert.equal(s.matchday,15);assert.equal(s.marketCatalog.matches.length,10);
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
let suggested=0,individual=0;
for(const m of s.marketCatalog.matches){
 assert(m.matchId.endsWith('-md-15'));
 for(const leg of m.selections){assert(policy.eligible(leg,m.matchId),leg.selectionId);if(leg.suggestionAnalysis?.suggested)suggested++;if(leg.marketScope==='player'){individual++;if(leg.suggestionAnalysis?.suggested)assert.equal(leg.betSelection.quote.availability,'AVAILABLE_AT_SNAPSHOT');else if(leg.betSelection.quote.availability!=='AVAILABLE_AT_SNAPSHOT')assert.equal(leg.betSelection.operational.playability.status,'NOT_PLAYABLE');if(leg.betSelection.market.modifiers?.includes('DUO'))assert.equal(leg.betSelection.evaluation.modelProbabilityPct,null);}}
 // The MD15 projection also keeps unquoted individual forecasts for consultation.
 const ui=read('data/generated/readings/matches/'+m.matchId+'.json');assert.deepEqual(ui.forecastDataset.marketCatalog.matches[0].selections,m.selections.filter(l=>l.suggestionAnalysis?.suggested||(l.catalogOrigin==='prediction-v2-player-forecast'&&l.betSelection?.quote?.availability==='UNAVAILABLE')));
}
assert.equal(s.marketCatalog.totals.suggestions,suggested);
const index=read('data/generated/schedina-index-2026-27.json');assert(index.html.includes('schedina.html?giornata=15'));
console.log({fixtures:10,suggested,individual,officialFilter:true,readingSynced:true,indexLinked:true});
