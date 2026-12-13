'use strict';
process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
const fs=require('./output-snapshot-fs.cjs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>{const tmp=p+'.repair.tmp';fs.writeFileSync(tmp,JSON.stringify(d,null,2)+'\n');for(let n=0;;n++)try{fs.renameSync(tmp,p);break}catch(e){if(n===9)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300)}};
const targets=['inter-torino-2026-27-md-15'],now=new Date().toISOString(),out='output/torino-player-statistics-repair-2026-12-13';fs.mkdirSync(out,{recursive:true});
const probable=read('data/sources/probable-lineups-md15-2026-27.json'),official=read('data/sources/official-lineups-2026-27.json'),fixtures=read('data/normalized/matches.json');
const previousPredictions=read('data/normalized/predictions.json'),previousCatalog=read('data/normalized/reading-md15-market-catalog.json'),previousSchedina=read('data/normalized/schedina-md15.json');
write(out+'/before.json',{predictions:previousPredictions,reading:previousCatalog,schedina:previousSchedina});
const evidence={provider:'Torino FC',url:'https://be.torinofc.it/prima-squadra/2026-2027/difensore/fortini-niccolo',retrievedAt:now,field:'role',value:'Difensore'};
const sourcePath='data/sources/team-pages/remaining-teams-2026-27.json',source=read(sourcePath),seed=source.teams.torino.supplementalPlayers.find(p=>p.espnId==='384300');assert(seed);seed.role='Difensore';seed.roleEvidence=evidence;write(sourcePath,source);
for(const file of ['data/players/torino/nicolo-fortini.json','data/teams/torino.json','data/generated/team-pages/torino-squad.json']){const d=read(file),p=(d.squad||d.players)?(d.squad||d.players).find(p=>p.id==='nicolo-fortini'):d;assert.equal(p.id,'nicolo-fortini');p.role='Difensore';p.roleEvidence=evidence;write(file,d);}
const candidates=[];
for(const matchId of targets){
 const output=out+'/'+matchId+'.json';
 cp.execFileSync(process.execPath,['--experimental-require-module','scripts/build-predictions.js'],{stdio:'inherit',env:{...process.env,SERIE_A_PREDICTION_PREVIEW_MATCHDAY:'15',SERIE_A_PREDICTION_MATCH_ID:matchId,SERIE_A_PREDICTION_OUTPUT:output}});
 const data=read(output);assert.equal(data.predictions.length,1);candidates.push(data.predictions[0]);
}
const predictions={...previousPredictions,generatedAt:now,predictions:previousPredictions.predictions.map(p=>candidates.find(c=>c.matchId===p.matchId)||p)};
assert.deepEqual(predictions.predictions.filter(p=>!targets.includes(p.matchId)),previousPredictions.predictions.filter(p=>!targets.includes(p.matchId)));
write('data/normalized/predictions.json',predictions);
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
const {buildMd06MarketCatalog}=require('./md06-market-catalog');
const generated=buildMd06MarketCatalog({predictionsData:{...predictions,predictions:candidates},odds:{...odds,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId))},matches:fixtures.filter(m=>targets.includes(m.id)),schedinaSlips:[],probableLineups:probable,officialLineups:official,statisticalModels:read('data/analysis/serie-a-md15-statistical-models.json'),matchday:15});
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
const allSelections=catalog.marketCatalog.matches.flatMap(m=>m.selections),suggestedSelections=allSelections.filter(s=>s.suggestionAnalysis?.suggested);
Object.assign(catalog.marketCatalog.totals,{finalSelections:allSelections.length,evaluated:allSelections.filter(s=>Number.isFinite(s.betSelection?.evaluation?.modelProbabilityPct)).length,notModelled:allSelections.filter(s=>!Number.isFinite(s.betSelection?.evaluation?.modelProbabilityPct)).length,suggestions:suggestedSelections.length,suggestionsByFamily:suggestedSelections.reduce((a,s)=>(a[s.suggestionAnalysis.family]=(a[s.suggestionAnalysis.family]||0)+1,a),{})});
write('data/normalized/reading-md15-market-catalog.json',catalog);
// Update an existing Schedina without creating one implicitly.
if(previousSchedina)write('data/normalized/schedina-md15.json',{...previousSchedina,generatedAt:now,marketCatalog:catalog.marketCatalog});
const archive='data/technical-archive/official-nonstarter-markets.json';write(archive,[...new Map([...read(archive),...removed].map(s=>[s.selectionId,s])).values()]);
for(const id of targets){const file='data/sources/readings/'+id+'.json',r=read(file),f=official.fixtures.find(f=>f.matchId===id);r.updatedAt=now;r.summary=r.summary.replace('Formazioni probabili, da riconfermare','Formazioni ufficiali');r.sections.availability={content:'Formazioni ufficiali. Panchine confermate; giocatori non convocati distinti dai sostituti.',signals:f.teams.map(t=>`${t.team}: ${t.players.map(p=>p.currentName).join(', ')}.`),sources:[]};r.sections.tactics.signals=f.teams.map(t=>`${t.team}: ${t.formation}, formazione ufficiale.`);write(file,r);}
write(out+'/audit.json',{targets,unresolved:official.fixtures.filter(f=>targets.includes(f.matchId)).flatMap(f=>f.identityNotes),removed:removed.map(s=>({selectionId:s.selectionId,label:s.label,matchId:s.matchId})),unrelatedPredictionsAndCatalogsUnchanged:true});
const priorReadings=read('data/normalized/readings.json');
cp.execFileSync(process.execPath,['scripts/build-readings.js','--matchday','15'],{stdio:'inherit'});
const updatedReadings=read('data/normalized/readings.json');write('data/normalized/readings.json',priorReadings.map(r=>targets.includes(r.matchId)?updatedReadings.find(n=>n.matchId===r.matchId)||r:r));
console.log('Official fixtures updated; excluded nonstarters:',removed.length);
