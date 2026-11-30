'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')),write=(f,d)=>fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');
const targets=['lecce-atalanta-2026-27-md-13','cagliari-milan-2026-27-md-13'],now=new Date().toISOString();
const fixtures=read('data/normalized/matches.json'),predictions=read('data/normalized/predictions.json'),official=read('data/sources/official-lineups-2026-27.json'),probable=read('data/sources/probable-lineups-md13-2026-27.json');
const previousCatalog=read('data/normalized/reading-md13-market-catalog.json'),previousSchedina=read('data/normalized/schedina-md13.json'),candidates=predictions.predictions.filter(p=>targets.includes(p.matchId));
write('output/odds-md13-2026-11-30/catalog-before.json',previousCatalog);
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
assert(targets.every(id=>odds.events.some(e=>e.canonicalMatchId===id&&String(e.retrievedAt||'').startsWith('2026-11-30'))),'Fresh MD13 odds must be downloaded before refreshing catalogs');
const {buildMd06MarketCatalog}=require('./md06-market-catalog');
const generated=buildMd06MarketCatalog({predictionsData:{...predictions,predictions:candidates},odds:{...odds,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId))},matches:fixtures.filter(m=>targets.includes(m.id)),schedinaSlips:[],probableLineups:probable,officialLineups:official,statisticalModels:read('data/analysis/serie-a-md13-statistical-models.json'),matchday:13});
generated.matches=require('./preserve-official-duo-contracts.cjs')({matches:generated.matches,previousMatches:previousCatalog.marketCatalog.matches.filter(m=>targets.includes(m.matchId)),predictions:candidates,odds,probableLineups:probable,officialLineups:official});
const policy=require('../js/official-starter-policy');require('./apply-official-starter-policy').buildRegistry();
const removed=[];
for(const m of previousCatalog.marketCatalog.matches.filter(m=>targets.includes(m.matchId)))removed.push(...m.selections.filter(s=>!policy.eligible(s,m.matchId)));
for(const m of generated.matches){
 const before=previousCatalog.marketCatalog.matches.find(x=>x.matchId===m.matchId),priorIds=new Set(before.selections.map(s=>s.selectionId));
 m.selections=m.selections.filter(s=>{if(!policy.eligible(s,m.matchId)){removed.push(s);return false;}const individual=s.marketScope==='player'||s.betSelection?.market?.scope==='player';if(individual&&!priorIds.has(s.selectionId)&&s.betSelection?.quote?.availability!=='AVAILABLE_AT_SNAPSHOT')return false;return true;});
 for(const s of m.selections){delete s.isPreferred;s.isOutsider=s.betSelection?.operational?.classification==='OUTSIDER';const e=s.betSelection?.evaluation;if(e?.modelProbabilityPct>0){e.fairOdds=Number((100/e.modelProbabilityPct).toFixed(4));s.fairOdds=e.fairOdds;}}
}
const catalog={...previousCatalog,generatedAt:now,marketCatalog:{...previousCatalog.marketCatalog,matches:previousCatalog.marketCatalog.matches.map(m=>generated.matches.find(g=>g.matchId===m.matchId)||m)}};
write('data/normalized/reading-md13-market-catalog.json',catalog);
write('data/normalized/schedina-md13.json',{...previousSchedina,generatedAt:now,oddsRetrievedAt:odds.retrievedAt,marketCatalog:catalog.marketCatalog});
const published=require('./publish-md07-unquoted').build({matchday:13,targetMatchIds:targets});
for(const m of published.marketCatalog.matches){m.suggestions=m.selections.filter(s=>s.suggestionAnalysis?.suggested).map(s=>s.selectionId);m.total=m.selections.length;}
for(const m of previousCatalog.marketCatalog.matches.filter(m=>!targets.includes(m.matchId)))assert.deepEqual(published.marketCatalog.matches.find(x=>x.matchId===m.matchId),m);
write('data/normalized/schedina-md13.json',published);write('data/normalized/reading-md13-market-catalog.json',{...catalog,marketCatalog:published.marketCatalog});
const archive='data/technical-archive/official-nonstarter-markets.json';write(archive,[...new Map([...read(archive),...removed].map(s=>[s.selectionId,s])).values()]);

const before=read('output/odds-md13-2026-11-30/before.json');
const oldEvents=before.events.filter(e=>!targets.includes(e.canonicalMatchId));
for(const e of oldEvents){const current=odds.events.find(x=>x.providerEventId===e.providerEventId);assert(current);assert.deepEqual({...current,retrievedAt:undefined,rawFile:undefined},{...e,retrievedAt:undefined,rawFile:undefined});}
assert.deepEqual(read('data/normalized/predictions.json'),predictions);
write('output/odds-md13-2026-11-30/report.json',{targets,retrievedAt:odds.retrievedAt,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId)).map(e=>({matchId:e.canonicalMatchId,retrievedAt:e.retrievedAt,markets:e.markets.length,playerMarkets:e.markets.filter(m=>m.marketScope==='player').length,selections:e.markets.reduce((n,m)=>n+m.selections.length,0)})),retainedEvents:oldEvents.length,otherFixturesPreserved:true,forecastsPreserved:true});
console.log('Updated MD13 odds catalogs; forecasts and other fixtures preserved');
