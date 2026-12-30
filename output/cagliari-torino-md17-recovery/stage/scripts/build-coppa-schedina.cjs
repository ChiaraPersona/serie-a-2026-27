const fs=require('node:fs'),assert=require('node:assert/strict');
const {readJsonFile}=require('./sisal/dataset-store.cjs');
const {canonicalLeg}=require('./md06-market-catalog');
const {annotateCatalogMatches}=require('./md06-scenario-coherence');
const {annotateSuggestedForecasts}=require('./md06-suggested-forecasts');
const {isUnderPlayableSelection,isDoubleChance12Selection}=require('./betting-market-policy');
const {integratePlayerForecasts,buildProviderPlayerMap}=require('./md06-player-forecast-integration');
function build({readings=null}={}){
 const source=readings||readJsonFile('data/normalized/coppa-readings-2026-27.json'),odds=readJsonFile('data/normalized/odds/sisal/coppa-italia.json');
 const mapping=readJsonFile('data/sources/coppa-provider-fixtures-2026-27.json');
 const context={competition:'coppa-italia',season:'2026-27',matchday:1,round:'round-of-16',forecastPolicy:'SERIE_A_CURRENT',label:'Coppa Italia · Ottavi di finale'};
 const matches=source.fixtures.map(f=>{
  const map=mapping.fixtures.find(m=>m.matchId===f.match.id),event=odds.events.find(e=>e.providerEventId===map.providerEventId);
  assert(event);assert.equal(event.startsAt,map.startsAt);assert.equal(event.home.providerTeamId,map.homeProviderTeamId);assert.equal(event.away.providerTeamId,map.awayProviderTeamId);
  const evaluated=f.scenario.technical.marketEvaluation;assert(evaluated,'Rigenerare le Letture prima della schedina');
  const rows=evaluated.rows.filter(r=>r.family!=='draw-no-bet'&&!isUnderPlayableSelection(r)&&!isDoubleChance12Selection(r)&&r.odds>=1.08).sort((a,b)=>b.conservativeExpectedValuePct-a.conservativeExpectedValuePct||b.modelProbabilityPct-a.modelProbabilityPct);
  const selections=rows.map((row,index)=>{
   const contracts=new Map(event.markets.flatMap(m=>m.selections.filter(s=>s.providerSelectionId===row.providerSelectionId&&s.status==='open'&&m.status==='open').map(s=>[m.providerMarketId+'|'+s.providerSelectionId,{market:m,selection:s}])));
   assert.equal(contracts.size,1,'Contratto ambiguo '+row.providerSelectionId);const {market,selection}=contracts.values().next().value;assert.equal(selection.odds,row.odds);
   const prediction={...f.scenario.prediction,generatedAt:f.scenario.generatedAt};
   const leg=canonicalLeg({prediction,row,quoteRow:{event,market,selection},odds:{...odds,normalizedPath:'data/normalized/odds/sisal/coppa-italia.json'}});
   leg.context={...context};leg.betSelection.quote.source.snapshotPath='data/normalized/odds/sisal/coppa-italia.json';
   leg.publication={status:'PRELIMINARY',selectionGate:'SHARED_SERIE_A_SUGGESTED_FORECASTS'};
   return leg;
  });
  return {matchId:f.match.id,homeTeam:f.match.homeTeam,awayTeam:f.match.awayTeam,selections,evaluated:evaluated.rows.length,emptyReason:selections.length?null:'Nessuna selezione supera i criteri del motore con i dati disponibili.'};
 });
 const scopedOdds={...odds,normalizedPath:'data/normalized/odds/sisal/coppa-italia.json',events:mapping.fixtures.map(m=>({...odds.events.find(e=>e.providerEventId===m.providerEventId),canonicalMatchId:m.matchId}))};
 const predictions=source.fixtures.map(f=>({...f.scenario.prediction,generatedAt:f.scenario.generatedAt,expectedGoals:f.scenario.technical.expected,probabilities:{...f.scenario.prediction.probabilities,final:{'1':f.scenario.prediction.probabilities.home,X:f.scenario.prediction.probabilities.draw,'2':f.scenario.prediction.probabilities.away}}}));
 const probableLineups={provider:'user-provided-probable-lineups',importedAt:'2026-12-01',teams:source.fixtures.flatMap(f=>f.individualData.teams.map(t=>({matchId:f.match.id,teamId:t.teamId,players:t.squad.players.map(p=>({playerId:p.id,currentName:p.name,lineupStatus:f.formation&&!f.formation.teams.find(q=>q.teamId===t.teamId).playerIds.includes(p.id)?'reserve':'starter'}))})))};
 const providerMap=buildProviderPlayerMap(predictions,scopedOdds);
 const annotated=annotateCatalogMatches({catalogMatches:matches,predictions});
 const selected=annotateSuggestedForecasts(annotated,{resultChoice:'verified-price-prudent-probability'}).matches;
 const official=fs.existsSync('data/sources/coppa-official-lineups-2026-27.json')?readJsonFile('data/sources/coppa-official-lineups-2026-27.json'):{fixtures:[]};
 const integrated=integratePlayerForecasts({catalogMatches:selected,predictions,odds:scopedOdds,probableLineups,officialLineups:official,verifiedProviderPlayerMap:providerMap});
 const archiveFile='data/technical-archive/official-nonstarter-markets.json';
 const archive=fs.existsSync(archiveFile)?readJsonFile(archiveFile):[];
 const beforeFile='data/technical-archive/coppa-ottavi/inter-genoa-before-official.json';
 if(fs.existsSync(beforeFile)){
  const before=readJsonFile(beforeFile),confirmed=official.fixtures.find(f=>f.matchId===before.catalog.matchId);
  if(confirmed){const starters=new Set(confirmed.teams.flatMap(t=>t.players.map(p=>p.playerId)));for(const leg of before.catalog.selections.filter(l=>l.marketScope==='player'&&!starters.has(l.playerId)))archive.push({...leg,lineupEligibility:{...leg.lineupEligibility,eligible:false,status:'official-nonstarter'},archiveReason:'OFFICIAL_NONSTARTER'});}
 }
 fs.writeFileSync(archiveFile,JSON.stringify([...new Map(archive.map(l=>[l.selectionId,l])).values()],null,2)+'\n');
 for(const match of integrated.matches){
  const f=source.fixtures.find(f=>f.match.id===match.matchId),members=new Set((f.formation?.teams||f.probableFormation.teams).flatMap(t=>t.playerIds||f.individualData.teams.find(q=>q.teamId===t.teamId).squad.players.map(p=>p.id)));
  for(const leg of match.selections)leg.suggestionAnalysis.quoteAvailability=leg.betSelection.quote.availability;
  for(const leg of match.selections.filter(l=>l.marketScope==='player')){
   assert(members.has(leg.playerId));leg.context={...context};leg.fixture=f.teams.map(t=>t.name).join(' - ');
   leg.publication={status:'PRELIMINARY',selectionGate:'SHARED_SERIE_A_PLAYER_FORECAST_INTEGRATION'};
   leg.isOutsider=leg.betSelection.operational.classification==='OUTSIDER';
   for(const key of ['modelProbabilityPct','fairOdds','expectedValuePct'])assert.equal(leg.betSelection.evaluation[key],null,'Non applicare probabilità individuali al DUO');
  }
  if(match.selections.some(l=>l.suggestionAnalysis?.suggested))match.emptyReason=null;
 }
 const result={schemaVersion:1,...context,title:'Schedina Coppa Italia · Ottavi di finale',generatedAt:new Date().toISOString(),oddsRetrievedAt:odds.retrievedAt,provider:odds.provider,sourceUrl:odds.sourceUrl,description:'Pronostici preliminari nei 90 minuti. Quote dello snapshot del 1 dicembre; formazioni probabili.',fixtureIds:source.fixtures.map(f=>f.match.id),fixtures:source.fixtures.map(f=>({...f.match,lineupStatus:f.formation?.status||f.probableFormation.status,readingUrl:`lettura.html?match=${f.match.id}`})),teams:[...new Map(source.fixtures.flatMap(f=>f.teams).map(t=>[t.id,t])).values()],slips:[],lineupManaged:true,marketCatalog:{matches,totals:{suggestions:matches.reduce((n,m)=>n+m.selections.length,0)}}};
 result.marketCatalog={...result.marketCatalog,matches:integrated.matches,playerForecastIntegration:{...integrated.summary,source:'data/normalized/coppa-readings-2026-27.json#fixtures[].scenario.prediction.shooters'},totals:{suggestions:integrated.matches.reduce((n,m)=>n+m.selections.filter(l=>l.suggestionAnalysis?.suggested).length,0),playerForecasts:integrated.summary.added,quotedPlayerForecasts:integrated.summary.quoted,unquotedPlayerForecasts:integrated.summary.unquoted}};
 fs.mkdirSync('data/technical-archive/coppa-ottavi',{recursive:true});
 fs.writeFileSync('data/technical-archive/coppa-ottavi/individual-integration.json',JSON.stringify({providerMap:[...providerMap].map(([key,value])=>({key,...value})),summary:result.marketCatalog.playerForecastIntegration,unquoted:integrated.matches.flatMap(m=>m.selections.filter(l=>l.marketScope==='player'&&l.odds===null))},null,2)+'\n');
 fs.writeFileSync('data/normalized/schedina-coppa-ottavi.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result.marketCatalog.totals));return result;
}
module.exports={build};if(require.main===module)build();
