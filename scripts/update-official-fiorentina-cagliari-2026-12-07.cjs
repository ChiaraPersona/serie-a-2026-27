process.env.MODEL_PROSPECTIVE_DISABLED='1';process.env.SPATIAL_CAPTURE_DISABLED='1';process.env.PLAYER_SPATIAL_CAPTURE_DISABLED='1';
'use strict';
// Fixture-scoped acquisition and orchestration; forecasting gates remain in existing builders.
const fs=require('./output-snapshot-fs.cjs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>{const tmp=p+'.official.tmp';fs.writeFileSync(tmp,JSON.stringify(d,null,2)+'\n');for(let n=0;;n++)try{fs.renameSync(tmp,p);break}catch(e){if(n===9)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300)}};
const targets=['fiorentina-cagliari-2026-27-md-14'],now=new Date().toISOString();
const out='output/official-fiorentina-cagliari-2026-12-07';assert(!fs.existsSync(out+'/before.json'),'Existing baseline: inspect before rerunning');fs.mkdirSync(out,{recursive:true});
const native=require('node:fs');
const preservePaths=['data/normalized/coppa-readings-2026-27.json','data/normalized/schedina-coppa-ottavi.json','data/normalized/schedina-champions-md02.json','data/generated/readings/matches/oct-1.json','data/generated/readings/matches/oct-4.json','data/generated/readings/matches/oct-6.json','data/generated/readings/index.json','data/normalized/coppa-opponents-2026-27.json','data/generated/personal-fixtures.json','output/champions-md02-settlement/verification-audit.json'];
for(const type of ['matches','catalogs'])for(const name of native.readdirSync('data/generated/readings/'+type))if(name.endsWith('-md-14.json')&&!name.startsWith('fiorentina-cagliari-'))preservePaths.push('data/generated/readings/'+type+'/'+name);
const preserved=new Map(preservePaths.filter(p=>native.existsSync(p)).map(p=>[p,native.readFileSync(p)]));
const restore=()=>{for(const [p,bytes] of preserved)native.writeFileSync(p,bytes);};
const probable=read('data/sources/probable-lineups-md14-2026-27.json');
const specs=[["fiorentina","4-3-3",null,["david-de-gea","alex-jimenez","radu-dragusin","luca-ranieri","victor-valdepenas","cher-ndour","christ-inao-oulai","marco-brescianini","franco-mastantuono","mateo-pellegrino","goncalves-p"]],["cagliari","4-3-2-1",null,["elia-caprile","ze-pedro","alessandro-deiola","juan-rodriguez","adam-obert","harry-winks","alessandro-romano","jacopo-fazzini","michel-adopo","daniel-maldini","paul-mendy"]]];
const benches={"fiorentina":[["arthur-atta",14],["beto",23],["oliver-christensen",53],[null,78,"Corduneanu R."],["dodo",2],["nicolo-fagioli",44],["gnonto",29],["joao-mario",17],["luca-lezzerini",19],[null,72,"Mazzeo B."],["alieu-njie",25]],"cagliari":[["giuseppe-aurelio",24],["riccardo-ciervo",20],["alieu-fadera",39],["roberto-gagliardini",21],["nicola-grandu",36],["riyad-idrissi",3],["kevin-carlos",9],["yanis-massolin",79],["nzola",18],["boris-radunovic",23],["alen-sherri",12],["alessandro-sugamele",35],["sugawara",28],["ivan-sulev",32],["yael-trepy",19]]};
const official=read('data/sources/official-lineups-2026-27.json'),fixtures=read('data/normalized/matches.json');
const previousPredictions=read('data/normalized/predictions.json'),previousCatalog=read('data/normalized/reading-md14-market-catalog.json'),previousSchedina=read('data/normalized/schedina-md14.json');
write(out+'/before.json',{predictions:previousPredictions,reading:previousCatalog,schedina:previousSchedina});
for(let n=0;n<targets.length;n++){
 const match=fixtures.find(m=>m.id===targets[n]);assert.equal(match.status,'scheduled');
 const teams=specs.slice(n*2,n*2+2).map(([teamId,formation,coach,ids])=>{
  const team=read('data/teams/'+teamId+'.json'),known=new Map(team.squad.map(p=>[p.id,p]));
  for(const p of probable.teams.find(t=>t.teamId===teamId).players)if(p.playerId&&!known.has(p.playerId))known.set(p.playerId,{id:p.playerId,name:p.currentName,role:p.role,shirtNumber:p.shirtNumber});
  for(const p of read('data/sources/player-identity-aliases-2026-27.json').players.filter(p=>p.teamId===teamId))if(!known.has(p.playerId))known.set(p.playerId,{id:p.playerId,name:p.canonicalName});

  const players=ids.map((id,i)=>{const p=id?known.get(id):{name:null};assert(p,'Identità assente: '+id);return {playerId:id,currentName:id==='goncalves-p'?'Pote':p.name,sourceName:id==='goncalves-p'?'Pote':p.name,shirtNumber:p.shirtNumber??null,lineupStatus:'starter',identityStatus:id?'resolved-canonical':'unresolved-exact-source-name',positionIndex:i,role:(teamId==='lecce'&&id==='amar-fatah'?'Attaccante':p.role)||(i===0?'Portiere':i<=4?'Difensore':i<=8?'Centrocampista':'Attaccante')};});
  return {teamId,team:team.name,coach,formation,benchCoverage:'user-provided-image-complete',players,substitutes:benches[teamId].map(([id,number,label])=>{const p=known.get(id);assert(!id||p,'Identità riserva assente: '+id);return {playerId:id,currentName:p?.name||label,sourceName:label||p?.name,shirtNumber:number,lineupStatus:'reserve',identityStatus:id?'resolved-canonical':'unresolved-exact-source-name'};})};
 });
 const entry={matchId:match.id,label:teams.map(t=>t.team).join(' - '),status:'official',matchday:14,date:match.date,kickoff:match.kickoff,provider:'user-provided',sourceUrl:null,retrievedAt:now,rawSnapshots:['data/raw/lineups/user/2026-12-07-fiorentina-cagliari/starters.png','data/raw/lineups/user/2026-12-07-fiorentina-cagliari/bench.png'],identityNotes:teams.flatMap(t=>[...t.players,...t.substitutes].filter(p=>!p.playerId).map(p=>`${t.team}: ${p.sourceName} unresolved canonical identity; no invented statistics`)),teams};
 official.fixtures=official.fixtures.filter(f=>f.matchId!==match.id);official.fixtures.push(entry);
}
write('data/sources/official-lineups-2026-27.json',official);
const directory=read('data/teams/index.json');directory.officialLineups||={};
for(const fixture of official.fixtures.filter(f=>targets.includes(f.matchId)))for(const t of fixture.teams)directory.officialLineups[fixture.matchId+':'+t.teamId]={formation:t.formation,players:t.players.map(p=>p.currentName),substitutes:t.substitutes.map(p=>p.currentName),coach:t.coach,status:'official',matchId:fixture.matchId,matchday:14,updatedAt:fixture.retrievedAt,source:{provider:fixture.provider,url:null,retrievedAt:fixture.retrievedAt}};
write('data/teams/index.json',directory);

const candidates=[];
for(const matchId of targets){
 const output=out+'/'+matchId+'.json';
 cp.execFileSync(process.execPath,['--experimental-require-module','scripts/build-predictions.js'],{stdio:'inherit',env:{...process.env,SERIE_A_PREDICTION_PREVIEW_MATCHDAY:'14',SERIE_A_PREDICTION_MATCH_ID:matchId,SERIE_A_PREDICTION_OUTPUT:output}});
 const data=read(output);assert.equal(data.predictions.length,1);candidates.push(data.predictions[0]);
}
const predictions={...previousPredictions,generatedAt:now,predictions:previousPredictions.predictions.map(p=>candidates.find(c=>c.matchId===p.matchId)||p)};
assert.deepEqual(predictions.predictions.filter(p=>!targets.includes(p.matchId)),previousPredictions.predictions.filter(p=>!targets.includes(p.matchId)));
write('data/normalized/predictions.json',predictions);
const odds=require('./sisal/dataset-store.cjs').readJsonFile('data/normalized/odds/sisal/serie-a.json');
const {buildMd06MarketCatalog}=require('./md06-market-catalog');
const generated=buildMd06MarketCatalog({predictionsData:{...predictions,predictions:candidates},odds:{...odds,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId))},matches:fixtures.filter(m=>targets.includes(m.id)),schedinaSlips:[],probableLineups:probable,officialLineups:official,statisticalModels:read('data/analysis/serie-a-md14-statistical-models.json'),matchday:14});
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
write('data/normalized/reading-md14-market-catalog.json',catalog);
write('data/normalized/schedina-md14.json',{...previousSchedina,generatedAt:now,marketCatalog:catalog.marketCatalog});
const published=require('./publish-md07-unquoted').build({matchday:14,targetMatchIds:targets});
for(const m of published.marketCatalog.matches.filter(m=>targets.includes(m.matchId))){
 const priorIds=new Set(previousCatalog.marketCatalog.matches.find(p=>p.matchId===m.matchId).selections.map(s=>s.selectionId));
 m.selections=m.selections.filter(s=>policy.eligible(s,m.matchId)&&(!(s.marketScope==='player'||s.betSelection?.market?.scope==='player')||priorIds.has(s.selectionId)||s.betSelection?.quote?.availability==='AVAILABLE_AT_SNAPSHOT'));
}
for(const m of published.marketCatalog.matches){m.suggestions=m.selections.filter(s=>s.suggestionAnalysis?.suggested).map(s=>s.selectionId);m.total=m.selections.length;}
for(const m of previousCatalog.marketCatalog.matches.filter(m=>!targets.includes(m.matchId)))assert.deepEqual(published.marketCatalog.matches.find(x=>x.matchId===m.matchId),m);
write('data/normalized/schedina-md14.json',published);write('data/normalized/reading-md14-market-catalog.json',{...catalog,marketCatalog:published.marketCatalog});
const archive='data/technical-archive/official-nonstarter-markets.json';write(archive,[...new Map([...read(archive),...removed].map(s=>[s.selectionId,s])).values()]);
for(const id of targets){const file='data/sources/readings/'+id+'.json',r=read(file),f=official.fixtures.find(f=>f.matchId===id);r.updatedAt=now;r.summary=r.summary.replace('Formazioni probabili, da riconfermare','Formazioni ufficiali');r.sections.availability={content:'Formazioni ufficiali. Panchine confermate; giocatori non convocati distinti dai sostituti.',signals:f.teams.map(t=>`${t.team}: ${t.players.map(p=>p.currentName).join(', ')}.`),sources:[]};r.sections.tactics.signals=f.teams.map(t=>`${t.team}: ${t.formation}, formazione ufficiale.`);write(file,r);}
write(out+'/audit.json',{targets,unresolved:official.fixtures.filter(f=>targets.includes(f.matchId)).flatMap(f=>f.identityNotes),removed:removed.map(s=>({selectionId:s.selectionId,label:s.label,matchId:s.matchId})),unrelatedPredictionsAndCatalogsUnchanged:true});
cp.execFileSync(process.execPath,['scripts/build-readings.js','--matchday','14'],{stdio:'inherit'});
console.log('Official fixtures updated; excluded nonstarters:',removed.length);

// Required shared policy and site builds; restore only unrelated presentation artifacts captured above.
const canonicalOfficial=native.readFileSync('data/sources/official-lineups-2026-27.json'),canonicalDirectory=native.readFileSync('data/teams/index.json');
try {
 for(const args of [['scripts/apply-official-starter-policy.js'],['scripts/build-site.js','--presentation-only','--readings-index-only','--matchday','14'],['scripts/build-site.js','--presentation-only','--betting-page-only','--matchday','14']])cp.execFileSync(process.execPath,args,{stdio:'inherit'});
} finally {restore();native.writeFileSync('data/sources/official-lineups-2026-27.json',canonicalOfficial);native.writeFileSync('data/teams/index.json',canonicalDirectory);}
cp.execFileSync(process.execPath,['scripts/prepare-pages-readings.cjs'],{stdio:'inherit'});
