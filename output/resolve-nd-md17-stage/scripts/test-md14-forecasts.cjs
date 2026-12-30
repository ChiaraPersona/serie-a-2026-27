const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const prior=f=>JSON.parse(execFileSync('git',['show',`HEAD:${f}`],{encoding:'utf8',maxBuffer:200*1024*1024}));
const ids=new Set(read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.matchday===14).map(m=>m.id));
const predictions=read('data/normalized/predictions.json').predictions;
assert.deepEqual(predictions.filter(p=>!ids.has(p.matchId)),prior('data/normalized/predictions.json').predictions.filter(p=>!ids.has(p.matchId)));
assert.deepEqual(read('data/normalized/readings.json').filter(p=>!ids.has(p.matchId)),prior('data/normalized/readings.json').filter(p=>!ids.has(p.matchId)));
const reading=read('data/normalized/reading-md14-market-catalog.json').marketCatalog;
assert.deepEqual(reading,read('data/normalized/schedina-md14.json').marketCatalog);
assert.equal(reading.matches.length,10);
for(const id of ids){
 const p=predictions.find(p=>p.matchId===id);assert(p,id);
 assert.equal(p.futureDataDiagnostics.dataCutoff.matchdayExclusive,14);
 assert(p.dataQuality.lineupResolved.complete,id);
 assert.equal(p.dataQuality.outfieldPlayersModeled.modeled,20);
 const ui=read(`data/generated/readings/matches/${id}.json`);
 assert.deepEqual(ui.predictionDataset.predictions[0].teamProjections,p.teamProjections);
}
const suggested=reading.matches.flatMap(m=>m.selections.filter(s=>s.suggestionAnalysis?.suggested));
for(const s of suggested){
 if(s.odds!=null){assert(s.odds>1);assert(s.providerMarketId&&s.providerSelectionId);}
 if(s.betSelection?.market?.modifiers?.includes?.('DUO'))assert.equal(s.betSelection.evaluation.modelProbabilityPct,null);
}
const result={fixtures:ids.size,startersResolved:220,outfieldPlayersModeled:200,suggestions:suggested.length,otherPredictionsPreserved:true,otherReadingsPreserved:true,catalogsSynchronized:true};
fs.writeFileSync('reports/md14-reading-refresh/verification.json',JSON.stringify(result,null,2)+'\n');console.log(result);
