'use strict';
const assert=require('node:assert/strict');
const {scoreMatrix,matrixProbability}=require('../predictions/engine');
async function buildTeamCatalog(scenarios,odds,matchday){
 const {createChampionsSelection}=await import('../../js/pages/champions-market-ui.mjs');
 return scenarios.fixtures.map(f=>{
  if(f.status!=='preliminary')return {matchId:f.fixtureId,homeTeam:f.homeTeam,awayTeam:f.awayTeam,selections:[],suggestions:[]};
  const event=odds.events.find(e=>e.canonicalMatchId===f.fixtureId);assert(event&&event.canonicalDate===f.date);
  const matrix=f.scoreDistribution||scoreMatrix(f.expectedGoals.home,f.expectedGoals.away,7,null),legs=[];
  for(const market of event.markets){
   // Only exact, ordinary regulation-time contracts. No extra-time, half,
   // substitute, woodwork or compound markets can inherit a marginal forecast.
   if(market.status!=='open'||market.marketScope!=='match'||market.providerPlayerIds.length||(market.periodScope&&market.periodScope!=='full-match'))continue;
   let family,predicate,target;
   if(String(market.marketCode)==='3'&&market.marketName==='1X2 ESITO FINALE'&&market.variantName==='ESITO FINALE 1X2'&&market.threshold===null){family='result';}
   else if(String(market.marketCode)==='28319'&&market.marketName==='DOPPIA CHANCE'&&market.variantName==='DOPPIA CHANCE MULTIESITI'&&market.threshold===null){family='double-chance';}
   else if(String(market.marketCode)==='7989'&&market.marketName==='UNDER/OVER'&&/^U\/O (\d+(?:\.\d+)?)$/.test(market.variantName)&&Number(market.variantName.slice(4))===Number(market.threshold)){family='goals';}
   else continue;
   for(const selection of market.selections){
    if(selection.status!=='open'||!Number.isFinite(selection.odds)||selection.odds<=1||!selection.providerSelectionId)continue;
    const name=selection.name;
    if(family==='result'){if(!['1','X','2'].includes(name))continue;predicate=(h,a)=>name==='1'?h>a:name==='2'?a>h:h===a;target='1x2:'+name;}
    else if(family==='double-chance'){if(!['1X','X2','12'].includes(name))continue;predicate=(h,a)=>name==='1X'?h>=a:name==='X2'?a>=h:h!==a;target='double-chance:'+name;}
    else{if(!['OVER','UNDER'].includes(name)||market.threshold===null||!Number.isFinite(Number(market.threshold)))continue;predicate=({home,away})=>name==='OVER'?home+away>Number(market.threshold):home+away<Number(market.threshold);target='goals:'+name.toLowerCase()+':'+market.threshold;}
    const hasResult=Object.values(f.probabilities).every(Number.isFinite);
    const p=family==='result'?f.probabilities[{1:'home',X:'draw',2:'away'}[name]]:family==='double-chance'?(hasResult?({ '1X':f.probabilities.home+f.probabilities.draw,'X2':f.probabilities.draw+f.probabilities.away,'12':f.probabilities.home+f.probabilities.away })[name]:null):matrixProbability(matrix,predicate)*100;
    const selectionId=`sisal:${event.providerEventId}:${market.providerMarketId}:${selection.providerSelectionId}`;
    const m={...market,canonicalPlayerIds:[],forecastCompatibility:'EXACT_SHARED_SCENARIO_CONTRACT',modifiers:{periodScope:'full-match',replacementIncluded:false,woodworkIncluded:false}};
    const leg=createChampionsSelection({...f,oddsEvent:{providerEventId:event.providerEventId,retrievedAt:event.retrievedAt||odds.retrievedAt}},m,{...selection,selectionId,quoteAvailability:'AVAILABLE_AT_SNAPSHOT'});
    Object.assign(leg,{selection:name,odds:selection.odds,threshold:market.threshold,marketScope:'match',marketFamily:{result:'Risultato','double-chance':'Doppia chance',goals:'Gol'}[family],modelProbabilityPct:p,modelProbability:Number.isFinite(p)?p/100:null,providerMarketId:market.providerMarketId,providerSelectionId:selection.providerSelectionId,catalogOrigin:'champions-md04-shared-scenario',suggestionAnalysis:{suggested:family==='result'&&name===(f.verdict?.outcome||f.scoreForecast?.primary?.outcome),family,rank:null},context:{competition:'champions',season:'2026-27',matchday,forecastPolicy:'SERIE_A_CURRENT'}});
    leg.betSelection.market.selection=name;
    leg.betSelection.compatibility.modelTarget=target;
    leg.betSelection.evaluation={status:Number.isFinite(p)?'PRELIMINARY':'NOT_MODELLED',modelProbabilityPct:p,fairOdds:p>0?100/p:null,expectedValuePct:Number.isFinite(p)?(p/100*selection.odds-1)*100:null,provenance:{source:'data/generated/champions-shared-scenarios.json#'+f.fixtureId,modelTarget:target,modelVersion:f.engineVersion}};
    if(family==='goals')leg.betSelection.evaluation.provenance.adapterVersion='MD04_GOALS_SCORE_OBJECT_V1';
    legs.push(leg);
   }
  }
  return {matchId:f.fixtureId,homeTeam:f.homeTeam,awayTeam:f.awayTeam,selections:legs,suggestions:legs.filter(l=>l.suggestionAnalysis.suggested).map(l=>l.selectionId)};
 });
}
module.exports={buildTeamCatalog};
