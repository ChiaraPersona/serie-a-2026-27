'use strict';
// Scoped orchestration only: reuse the existing engines, frozen gates and publishers.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {readJsonFile:read}=require('./sisal/dataset-store.cjs');
const root=path.resolve(__dirname,'..');process.chdir(root);
process.env.NODE_OPTIONS=[process.env.NODE_OPTIONS,'--experimental-require-module'].filter(Boolean).join(' ');
const dir='output/sisal-md15-integration-2026-12-12';fs.mkdirSync(dir,{recursive:true});
const write=(f,d)=>{fs.writeFileSync(f+'.integration.tmp',JSON.stringify(d,null,2)+'\n');fs.renameSync(f+'.integration.tmp',f);};
const run=(file,args=[],env={})=>execFileSync(process.execPath,[file,...args],{cwd:root,stdio:'inherit',env:{...process.env,...env}});
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const matches=read('data/normalized/matches.json'),round=matches.filter(m=>m.competition==='serie-a'&&m.matchday===15);
const targets=round.filter(m=>m.status==='scheduled'),ids=new Set(targets.map(m=>m.id)),archived=new Set(round.filter(m=>!ids.has(m.id)).map(m=>m.id));
assert.equal(round.length,10);assert.equal(targets.length,9);assert(round.filter(m=>archived.has(m.id)).every(m=>m.status==='finished'));
const pf='data/normalized/predictions.json',sf='data/normalized/schedina-md15.json',rf='data/normalized/reading-md15-market-catalog.json',tf='data/analysis/serie-a-md15-statistical-models.json';
const before={predictions:read(pf),schedina:read(sf),reading:read(rf),stats:read(tf)};
fs.writeFileSync(dir+'/before.json.gz',zlib.gzipSync(JSON.stringify(before)));
const protectedFiles=['data/normalized/matches.json','data/normalized/odds/sisal/serie-a.json','data/normalized/readings.json',...fs.readdirSync('data/normalized').filter(f=>/^schedina(?:-md\d+|-champions.*)?\.json$/.test(f)&&f!=='schedina-md15.json').map(f=>'data/normalized/'+f)];
const hashes=Object.fromEntries(protectedFiles.map(f=>[f,hash(f)]));
// The reading projection also refreshes this unrelated timestamp; retain its bytes.
const cupFile='data/normalized/schedina-coppa-ottavi.json',cupBytes=fs.readFileSync(cupFile);
const finishedFiles=[...archived].flatMap(id=>['matches','catalogs','wire'].map(type=>`data/generated/readings/${type}/${id}.json`)).filter(f=>fs.existsSync(f));
const finishedBytes=new Map(finishedFiles.map(f=>[f,fs.readFileSync(f)]));
const output=dir+'/predictions-candidate.json';
run('scripts/build-predictions.js',[],{SERIE_A_PREDICTION_PREVIEW_MATCHDAY:'15',SERIE_A_PREDICTION_MATCH_IDS:[...ids].join(','),SERIE_A_PREDICTION_OUTPUT:output});
const candidate=read(output);assert.equal(candidate.predictions.length,ids.size);assert(candidate.predictions.every(p=>ids.has(p.matchId)));
const latest=new Map(candidate.predictions.map(p=>[p.matchId,p]));
const predictions={...before.predictions,generatedAt:candidate.generatedAt,engine:candidate.engine,predictions:before.predictions.predictions.map(p=>latest.get(p.matchId)||p)};
for(const p of candidate.predictions)if(!predictions.predictions.some(q=>q.matchId===p.matchId))predictions.predictions.push(p);
const odds=read('data/normalized/odds/sisal/serie-a.json'),roundOdds={...odds,events:odds.events.filter(e=>ids.has(e.canonicalMatchId))};assert.equal(roundOdds.events.length,ids.size);
for(const e of roundOdds.events)assert(Date.parse(e.retrievedAt)<Date.parse(e.startsAt),'Quote prepartita richieste');
const statistical=require('./md06-statistical-models'),prior=statistical.reconstructPriorSeason();
const current=statistical.currentSeasonActuals().filter(m=>m.matchday<15&&Object.values(m.metrics).every(v=>Number.isFinite(v.home)&&Number.isFinite(v.away)));
const evaluated=statistical.buildCurrentEvaluations({odds:roundOdds,fixtures:matches,history:[...prior,...current],validation:before.stats.validation,priorTeamIds:new Set(prior.flatMap(m=>[m.homeTeam,m.awayTeam])),matchday:15});
for(const e of Object.values(evaluated.evaluations))e.sourcePath=tf;
const stats={...before.stats,generatedAt:candidate.generatedAt,currentForecasts:{...before.stats.currentForecasts,...evaluated.forecasts},evaluations:{...before.stats.evaluations,...evaluated.evaluations}};
const {buildMd06MarketCatalog}=require('./md06-market-catalog');
let catalog=buildMd06MarketCatalog({predictionsData:{...predictions,predictions:candidate.predictions},odds:roundOdds,matches:targets,schedinaSlips:[],probableLineups:read('data/sources/probable-lineups-md15-2026-27.json'),officialLineups:read('data/sources/official-lineups-2026-27.json'),statisticalModels:stats,allowQuoteUpdates:true,matchday:15});
for(const m of catalog.matches)for(const leg of m.selections)leg.isOutsider=leg.betSelection?.operational?.classification==='OUTSIDER';
const oldMatches=before.schedina.marketCatalog.matches;
catalog.matches=oldMatches.map(m=>ids.has(m.matchId)?catalog.matches.find(n=>n.matchId===m.matchId):m);
assert(catalog.matches.every(Boolean));
let data={...before.schedina,generatedAt:candidate.generatedAt,oddsRetrievedAt:odds.retrievedAt,marketCatalog:catalog};
data=require('./publish-md07-unquoted').build({matchday:15,targetMatchIds:[...ids],sourceData:data,statisticalModels:stats,predictionsData:predictions,oddsData:roundOdds,writeOutput:false});
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));
const excluded=[];
for(const m of data.marketCatalog.matches){
 if(!ids.has(m.matchId))continue;
 excluded.push(...m.selections.filter(l=>!policy.eligible(l,m.matchId)));
 m.selections=m.selections.filter(l=>policy.eligible(l,m.matchId));
 for(const l of m.selections){delete l.isPreferred;const e=l.betSelection?.evaluation;if(Number.isFinite(e?.modelProbabilityPct)&&e.modelProbabilityPct>0){e.fairOdds=Number((100/e.modelProbabilityPct).toFixed(4));l.fairOdds=e.fairOdds;}}
 m.suggestions=m.selections.filter(l=>l.suggestionAnalysis?.suggested).map(l=>l.selectionId);m.total=m.selections.length;m.evaluated=m.selections.filter(l=>Number.isFinite(l.betSelection?.evaluation?.modelProbabilityPct)).length;m.notModelled=m.total-m.evaluated;
 m.suggestionSummary={total:m.suggestions.length,byFamily:m.selections.filter(l=>l.suggestionAnalysis?.suggested).reduce((a,l)=>(a[l.suggestionAnalysis.family]=(a[l.suggestionAnalysis.family]||0)+1,a),{})};
}
// Publisher reconciliation must never revise the archived match.
data.marketCatalog.matches=data.marketCatalog.matches.map(m=>archived.has(m.matchId)?oldMatches.find(n=>n.matchId===m.matchId):m);
const all=data.marketCatalog.matches.flatMap(m=>m.selections),suggested=all.filter(l=>l.suggestionAnalysis?.suggested);
Object.assign(data.marketCatalog.totals,{finalSelections:all.length,evaluated:all.filter(l=>Number.isFinite(l.betSelection?.evaluation?.modelProbabilityPct)).length,notModelled:all.filter(l=>!Number.isFinite(l.betSelection?.evaluation?.modelProbabilityPct)).length,suggestions:suggested.length,suggestionsByFamily:suggested.reduce((a,l)=>(a[l.suggestionAnalysis.family]=(a[l.suggestionAnalysis.family]||0)+1,a),{}),scenarioCounts:all.reduce((a,l)=>{const k=l.scenarioAnalysis?.classification||'NOT_DETERMINABLE';a[k]=(a[k]||0)+1;return a;},{})});
assert.deepEqual(predictions.predictions.filter(p=>!ids.has(p.matchId)),before.predictions.predictions.filter(p=>!ids.has(p.matchId)));
for(const id of archived)assert.deepEqual(data.marketCatalog.matches.find(m=>m.matchId===id),oldMatches.find(m=>m.matchId===id));
write(pf,predictions);write(tf,stats);write(sf,data);write(rf,{...before.reading,generatedAt:candidate.generatedAt,marketCatalog:data.marketCatalog});
if(excluded.length){const f='data/technical-archive/official-nonstarter-markets.json';const old=read(f);write(f,[...new Map([...old,...excluded].map(l=>[l.selectionId,l])).values()]);}
run('scripts/apply-official-starter-policy.js');
run('scripts/build-site.js',['--presentation-only','--readings-index-only','--matchday','15'],{SPATIAL_CAPTURE_DISABLED:'1'});
run('scripts/build-site.js',['--presentation-only','--betting-page-only','--matchday','15'],{SPATIAL_CAPTURE_DISABLED:'1'});
for(const [f,b]of finishedBytes)fs.writeFileSync(f,b);
fs.writeFileSync(cupFile,cupBytes);
run('scripts/prepare-pages-readings.cjs');
for(const [f,h]of Object.entries(hashes))assert.equal(hash(f),h,`File estraneo modificato: ${f}`);
for(const [f,b]of finishedBytes)assert(fs.readFileSync(f).equals(b),f);
const report={generatedAt:candidate.generatedAt,oddsRetrievedAt:odds.retrievedAt,updatedFixtures:[...ids],preservedFixtures:[...archived],protectedFiles:Object.keys(hashes),officialExcluded:excluded.length,totals:data.marketCatalog.totals,fixtures:data.marketCatalog.matches.map(m=>({matchId:m.matchId,total:m.total,suggestions:m.suggestions.length,quoted:m.selections.filter(l=>Number.isFinite(l.betSelection?.quote?.decimal)).length,evaluated:m.evaluated}))};
write(dir+'/report.json',report);console.log(JSON.stringify(report,null,2));
