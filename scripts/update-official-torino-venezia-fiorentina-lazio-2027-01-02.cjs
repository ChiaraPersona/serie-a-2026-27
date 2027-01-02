process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
'use strict';
// Fixture-scoped acquisition and orchestration; forecasting gates remain in existing builders.
const fs=require('./output-snapshot-fs.cjs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>{const tmp=p+'.official.tmp';fs.writeFileSync(tmp,JSON.stringify(d,null,2)+'\n');for(let n=0;;n++)try{fs.renameSync(tmp,p);break}catch(e){if(n===9)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300)}};
const targets=['torino-venezia-2026-27-md-17','fiorentina-lazio-2026-27-md-17'],now=new Date().toISOString();
const out='output/official-torino-venezia-fiorentina-lazio-2027-01-02';fs.mkdirSync(out,{recursive:true});
const probable=read('data/sources/probable-lineups-md17-2026-27.json');
const specs=[["torino","3-5-2","Ignazio Abate",["lucas-perri","pietro-comuzzo","saul-coco","gvidas-gineitis","patterson","braganca","emirhan-ilkhan","cesare-casadei","alessio-cacciamani","che-adams","pietro-pellegri"]],["venezia","3-5-2","Davide Nicola",["filip-stankovic","redouane-halhal","matias-moreno","armel-bella-kotchap","antoine-hainaut","toma-basic","matteo-dagasso","enrique-perez","pasquale-mazzocchi","john-yeboah","akor-adams"]],["fiorentina","4-3-3","Paolo Vanoli",["david-de-gea","dodo","radu-dragusin","viery","alex-jimenez","marco-brescianini","nicolo-fagioli","arthur-atta","gnonto","mateo-pellegrino","alieu-njie"]],["lazio","4-3-3","Gennaro Gattuso",["christos-mandas","romano-floriani","diogo-leite","oliver-provstgaard","nuno-tavares","davide-frattesi","reda-belahyane","kenneth-taylor","gustav-isaksen","tijjani-noslin","mattia-zaccagni"]]];
const starterNumbers={"torino":[20,15,23,66,2,21,6,22,77,19,9],"venezia":[1,25,2,17,18,26,30,71,70,10,45],"fiorentina":[43,2,3,33,20,4,44,14,29,32,25],"lazio":[35,15,2,25,17,16,21,24,11,14,10]};
const benches={"torino":[["diego-mascardi",26],["alberto-paleari",1],["lapo-siviero",76],["adrian-ismajli",44],["rafik-belghali",45],["nicolo-fortini",29],["rodriguez-r",13],["eray-comert",5],["cristiano-biraghi",3],["nikola-vlasic",10],["mandragora",8],["gaetano-oristanio",11],["kian-fitz-jim",28],["zakaria-aboukhlal",7],["faustino-anjorin",14],["giovanni-simeone",18],["duvan-zapata",91],["sandro-kulenovic",17]],"venezia":[["matteo-grandi",23],["alessio-pozzi",28],["lorenzo-montipo",96],["thierry-correia",14],["ridgeciano-haps",5],["juan-jesus",15],["joel-schingtienne",3],["marin-sverko",33],["bartol-franjic",4],["richie-sagrado",20],["ale-gomes",95],["gianluca-busio",6],["simon-sohm",19],["thorir-johann-helgason",21],["fernandez-t",77],["alfred-duncan",32],["albion-rrahmani",7],["andrea-adorante",9],["kornel-lisman",56],["lion-lauberbach",29],["lamine-fanne",8]],"fiorentina":[["oliver-christensen",53],["luca-lezzerini",19],["victor-valdepenas",21],["marin-pongracic",5],["fabiano-parisi",65],["luca-ranieri",6],["joao-mario",17],["goncalves-p",28],["franco-mastantuono",30],["cher-ndour",27],["christ-inao-oulai",42],["beto",23]],"lazio":[["edoardo-motta",40],["davide-renzetti",59],["danilho-doekhi",5],["josip-sutalo",37],["alfonso-pedraza",23],["adam-marusic",77],["manuel-lazzari",29],["luca-pellegrini",3],["patric",4],["gudmundsson-a",80],["matteo-cancellieri",22],["nicolo-rovella",6],["fisayo-dele-bashiru",7],["danilo-cataldi",32],["adrian-przyborek",28],["andrea-pinamonti",9]]};
const official=read('data/sources/official-lineups-2026-27.json'),fixtures=read('data/normalized/matches.json');
const previousPredictions=read('data/normalized/predictions.json'),previousCatalog=read('data/normalized/reading-md17-market-catalog.json'),previousSchedina=fs.existsSync('data/normalized/schedina-md17.json')?read('data/normalized/schedina-md17.json'):null;
write(out+'/before.json',{predictions:previousPredictions,reading:previousCatalog,schedina:previousSchedina});
for(let n=0;n<targets.length;n++){
 const match=fixtures.find(m=>m.id===targets[n]);assert.equal(match.status,'scheduled');
 const teams=specs.slice(n*2,n*2+2).map(([teamId,formation,coach,ids])=>{
  const team=read('data/teams/'+teamId+'.json'),known=new Map(team.squad.map(p=>[p.id,p]));
  for(const p of probable.teams.find(t=>t.teamId===teamId).players)if(p.playerId&&!known.has(p.playerId))known.set(p.playerId,{id:p.playerId,name:p.currentName,role:p.role,shirtNumber:p.shirtNumber});
  for(const p of read('data/sources/player-identity-aliases-2026-27.json').players.filter(p=>p.teamId===teamId))if(!known.has(p.playerId))known.set(p.playerId,{id:p.playerId,name:p.canonicalName});

  const players=ids.map((id,i)=>{const p=id?known.get(id):{name:null};assert(p,'Identità assente: '+id);return {playerId:id,currentName:p.name,sourceName:p.name,shirtNumber:starterNumbers[teamId][i],lineupStatus:'starter',identityStatus:id?'resolved-canonical':'unresolved-exact-source-name',positionIndex:i,role:p.role||(i===0?'Portiere':i<=4?'Difensore':i<=8?'Centrocampista':'Attaccante')};});
  return {teamId,team:team.name,coach,formation,benchCoverage:'user-instruction-roster-complement',players,substitutes:benches[teamId].map(([id,number,label])=>{const p=known.get(id);return {playerId:id,currentName:p?.name||label,sourceName:label||p?.name,shirtNumber:number,lineupStatus:'reserve',identityStatus:id?'resolved-canonical':'unresolved-exact-source-name'};})};
 });
 const entry={matchId:match.id,label:teams.map(t=>t.team).join(' - '),status:'official',matchday:17,date:match.date,kickoff:match.kickoff,provider:'user-provided',sourceUrl:null,retrievedAt:now,rawSnapshots:['data/sources/official-lineup-evidence/'+match.id+'/lineup.json'],identityNotes:teams.flatMap(t=>[...t.players,...t.substitutes].filter(p=>!p.playerId).map(p=>`${t.team}: ${p.sourceName} unresolved canonical identity; no invented statistics`)),teams};
 official.fixtures=official.fixtures.filter(f=>f.matchId!==match.id);official.fixtures.push(entry);
}
write('data/sources/official-lineups-2026-27.json',official);
const directory=read('data/teams/index.json');directory.officialLineups||={};
for(const fixture of official.fixtures.filter(f=>targets.includes(f.matchId)))for(const t of fixture.teams)directory.officialLineups[fixture.matchId+':'+t.teamId]={formation:t.formation,players:t.players.map(p=>p.currentName),substitutes:t.substitutes.map(p=>p.currentName),coach:t.coach,status:'official',matchId:fixture.matchId,matchday:17,updatedAt:fixture.retrievedAt,source:{provider:fixture.provider,url:null,retrievedAt:fixture.retrievedAt}};
write('data/teams/index.json',directory);

const candidates=[];
for(const matchId of targets){
 const output=out+'/'+matchId+'.json';
 cp.execFileSync(process.execPath,['--experimental-require-module','scripts/build-predictions.js'],{stdio:'inherit',env:{...process.env,SERIE_A_PREDICTION_PREVIEW_MATCHDAY:'17',SERIE_A_PREDICTION_MATCH_ID:matchId,SERIE_A_PREDICTION_OUTPUT:output}});
 const data=read(output);assert.equal(data.predictions.length,1);candidates.push(data.predictions[0]);
}
const predictions={...previousPredictions,generatedAt:now,predictions:previousPredictions.predictions.map(p=>candidates.find(c=>c.matchId===p.matchId)||p)};
assert.deepEqual(predictions.predictions.filter(p=>!targets.includes(p.matchId)),previousPredictions.predictions.filter(p=>!targets.includes(p.matchId)));
write('data/normalized/predictions.json',predictions);
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
const {buildMd06MarketCatalog}=require('./md06-market-catalog');
const generated=buildMd06MarketCatalog({predictionsData:{...predictions,predictions:candidates},odds:{...odds,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId))},matches:fixtures.filter(m=>targets.includes(m.id)),schedinaSlips:[],probableLineups:probable,officialLineups:official,statisticalModels:read('data/analysis/serie-a-md17-statistical-models.json'),matchday:17});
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
write('data/normalized/reading-md17-market-catalog.json',catalog);
// Update an existing Schedina without creating one implicitly.
if(previousSchedina)write('data/normalized/schedina-md17.json',{...previousSchedina,generatedAt:now,marketCatalog:catalog.marketCatalog});
const archive='data/technical-archive/official-nonstarter-markets.json';write(archive,[...new Map([...read(archive),...removed].map(s=>[s.selectionId,s])).values()]);
for(const id of targets){const file='data/sources/readings/'+id+'.json',r=read(file),f=official.fixtures.find(f=>f.matchId===id);r.updatedAt=now;r.summary=r.summary.replace('Formazioni probabili, da riconfermare','Formazioni ufficiali');r.sections.availability={content:'Formazioni ufficiali. Gli altri giocatori della rosa sono in panchina come indicato.',signals:f.teams.map(t=>`${t.team}: ${t.players.map(p=>p.currentName).join(', ')}.`),sources:[]};r.sections.tactics.signals=f.teams.map(t=>`${t.team}: ${t.formation}, formazione ufficiale.`);write(file,r);}
write(out+'/audit.json',{targets,unresolved:official.fixtures.filter(f=>targets.includes(f.matchId)).flatMap(f=>f.identityNotes),removed:removed.map(s=>({selectionId:s.selectionId,label:s.label,matchId:s.matchId})),unrelatedPredictionsAndCatalogsUnchanged:true});
const priorReadings=read('data/normalized/readings.json');
cp.execFileSync(process.execPath,['scripts/build-readings.js','--matchday','17'],{stdio:'inherit'});
const updatedReadings=read('data/normalized/readings.json');write('data/normalized/readings.json',priorReadings.map(r=>targets.includes(r.matchId)?updatedReadings.find(n=>n.matchId===r.matchId)||r:r));
console.log('Official fixtures updated; excluded nonstarters:',removed.length);
