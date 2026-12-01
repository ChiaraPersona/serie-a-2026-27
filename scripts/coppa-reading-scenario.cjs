'use strict';
// Fixture adapter around the existing engines. No betting admission or operational selections.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {predictScenario,predictMatch,ENGINE_VERSION}=require('./predictions/engine');
const {currentGoalInputs}=require('./predictions/current-goal-inputs.cjs');
const {currentTeamVolume,withDisciplineHistory}=require('./predictions/current-sot-volume.cjs');
const {readJsonFile}=require('./sisal/dataset-store.cjs');
const root=path.resolve(__dirname,'..'),read=f=>readJsonFile(path.join(root,f));
function createContext({targetMatchIds=null}={}){
 const inputPaths=['data/normalized/matches.json','data/normalized/referee-matches/2025-26/serie-a.json','data/normalized/team-style-profiles.json','data/normalized/standings-2025-26.json','data/normalized/team-volume-profiles-2025-26.json','data/normalized/understat-serie-a-xg.json','data/normalized/odds/sisal/coppa-italia.json','data/sources/coppa-provider-fixtures-2026-27.json','data/sources/cremonese-pre-como-2026-12-01.json','scripts/coppa-reading-scenario.cjs','scripts/predictions/engine.js','scripts/predictions/current-goal-inputs.cjs','scripts/predictions/current-sot-volume.cjs'];
 inputPaths.push('data/raw/coppa-players/2026-12-01/individual-manifest.json','scripts/coppa-individual-data.cjs','data/normalized/cremonese-season-evidence-2026-27.json');
 if(fs.existsSync(path.join(root,'data/sources/coppa-official-lineups-2026-27.json')))inputPaths.push('data/sources/coppa-official-lineups-2026-27.json');
 const fingerprint=crypto.createHash('sha256');for(const file of inputPaths)fingerprint.update(file).update(fs.readFileSync(path.join(root,file)));const inputSha256=fingerprint.digest('hex');
 const matches=read('data/normalized/matches.json'),historicalMatches=read('data/normalized/referee-matches/2025-26/serie-a.json').matches;
 const styles=read('data/normalized/team-style-profiles.json').profiles,standings=read('data/normalized/standings-2025-26.json'),volumes=withDisciplineHistory(read('data/normalized/team-volume-profiles-2025-26.json').profiles,historicalMatches);
 const odds=read('data/normalized/odds/sisal/coppa-italia.json'),mapping=read('data/sources/coppa-provider-fixtures-2026-27.json');
 const xgRows=read('data/normalized/understat-serie-a-xg.json').matches.filter(m=>m.season==='2025-26');
 const mean=values=>values.length?values.reduce((n,v)=>n+v,0)/values.length:null;
 const xgLeagueSummary={homeXgPerMatch:mean(xgRows.map(m=>m.xg.home)),awayXgPerMatch:mean(xgRows.map(m=>m.xg.away))};
 assert(xgLeagueSummary.homeXgPerMatch>0&&xgLeagueSummary.awayXgPerMatch>0,'Baseline xG di lega mancante');
 const historicalXg=name=>{
  const rows=xgRows.filter(m=>m.homeTeam.name===name||m.awayTeam.name===name);if(!rows.length)return null;
  return Object.fromEntries(['home','away','overall'].map(venue=>{const selected=rows.filter(m=>venue==='overall'||m[venue+'Team'].name===name);return [venue,{matches:selected.length,for:mean(selected.map(m=>m.xg[m.homeTeam.name===name?'home':'away'])),against:mean(selected.map(m=>m.xg[m.homeTeam.name===name?'away':'home']))}];}));
 };
 return function build(fixture,previous=null){
  const {match,teams,cremoneseProfile,probableFormation}=fixture;
  if(targetMatchIds&&!targetMatchIds.includes(match.id)&&previous?.prediction)return structuredClone(previous);
  const map=mapping.fixtures.find(m=>m.matchId===match.id);assert(map,'Mappatura provider Coppa mancante');
  const event=odds.events.find(e=>e.providerEventId===map.providerEventId);assert(event,'Evento provider Coppa mancante');
  assert.equal(event.startsAt,map.startsAt);assert.equal(event.home.providerTeamId,map.homeProviderTeamId);assert.equal(event.away.providerTeamId,map.awayProviderTeamId);
  assert.equal(match.homeTeam,map.homeTeamId);assert.equal(match.awayTeam,map.awayTeamId);
  const market=event.markets.find(m=>m.marketName==='1X2 ESITO FINALE'&&m.status==='open');
  const marketSnapshot=market?{scope:'regulation-time',updatedAt:market.updatedAt,retrievedAt:event.retrievedAt,providerEventId:event.providerEventId,providerMarketId:market.providerMarketId,selections:market.selections.filter(s=>['1','X','2'].includes(s.name)).map(s=>({outcome:s.name,odds:s.odds,providerSelectionId:s.providerSelectionId}))}:null;
  const kickoff=Date.parse(map.startsAt),now=Date.now();
  if(now>=kickoff||match.status!=='scheduled')return previous?.prediction?structuredClone(previous):{marketSnapshot,prediction:null,status:'not-regenerated-after-kickoff'};
  if(previous?.inputSha256===inputSha256)return structuredClone(previous);
  const targetMatch={...match,matchday:null}; // Cup date cutoff, never a fictitious league round.
  const input={match:targetMatch,homeTeam:{id:match.homeTeam},awayTeam:{id:match.awayTeam},homeSquad:{players:[]},awaySquad:{players:[]},leagueSummary:standings.summary,crossCompetitionBaseline:!!cremoneseProfile,oddsEvent:event};
  const evidence=[];
  for(const [i,team] of teams.entries()){
   const side=i?'away':'home',id=team.id,rows=matches.filter(m=>m.status==='finished'&&m.score&&m.date<match.date&&[m.homeTeam,m.awayTeam].includes(id)).sort((a,b)=>a.date.localeCompare(b.date));
   const venueRows=standings[i?'awayRows':'homeRows'].find(t=>t.team===id);
   let profile=styles.find(p=>p.teamId===id),goal=null;
   if(id==='cremonese'){
    const s=cremoneseProfile.standings;
    profile={teamId:id,competition:'Serie B',season:match.season,derived:{goalsPerGame:s.goalsFor/s.played},formation:{appearances:s.played,goalsFor:s.goalsFor,goalsAgainst:s.goalsAgainst},summary:{appearances:s.played}};
   }else goal=currentGoalInputs({matches,historicalMatches,teamId:id,targetMatch,profile,historicalXg:historicalXg(team.name),xgLeagueSummary});
   input[side+'Profile']=goal?.profile||profile;
   input[side+'Venue']=goal?.venueRates?{...venueRows,currentGoalRates:{for:goal.venueRates[side].for.mean,against:goal.venueRates[side].against.mean}}:venueRows;
   input[side+'XgProfile']=id==='cremonese'?null:goal?.xg;
   input[side+'Volume']=currentTeamVolume({matches:id==='cremonese'?cremoneseProfile.seasonEvidence.matches:matches,competition:id==='cremonese'?'serie-b':'serie-a',historicalProfiles:volumes,teamId:id,targetMatch});
   const rawRecent=id==='cremonese'?cremoneseProfile.seasonEvidence.matches.map(m=>({for:m.score[m.homeTeam===id?'home':'away'],against:m.score[m.homeTeam===id?'away':'home']})):rows.map(m=>({for:m.score[m.homeTeam===id?'home':'away'],against:m.score[m.homeTeam===id?'away':'home']}));
   const recent=rawRecent.slice(-8).reverse(),weight=recent.reduce((n,_,j)=>n+.82**j,0);
   input[side+'Recent']=recent.length?{matches:recent.length,goalsFor:recent.reduce((n,r,j)=>n+r.for*.82**j,0)/weight,goalsAgainst:recent.reduce((n,r,j)=>n+r.against*.82**j,0)/weight,opponentAdjusted:false,decay:.82}:null;
   const individual=fixture.individualData?.teams.find(t=>t.teamId===id);
   if(individual){input[side+'Team']=individual.team;input[side+'Squad']=individual.squad;input[side+'CurrentPlayers']=individual.current;input[side+'CurrentDiscipline']=individual.current;}
   evidence.push({teamId:id,competition:id==='cremonese'?'serie-b':'serie-a',currentGoalMatchIds:goal?.diagnostics?.matchIds||null,dateCutoff:match.date,lineupAppliedToGoals:!!individual,seasonGoalsFromStandings:id==='cremonese',currentVolumeCoverage:!!input[side+'Volume']?.currentVolumeBaseline,currentVolumeBaseline:input[side+'Volume']?.currentVolumeBaseline});
  }
  input.xgLeagueSummary=xgLeagueSummary;
  const result=predictScenario(input),full=predictMatch(input);
  const members=fixture.individualData.teams.flatMap(t=>t.squad.players);
  const supported=new Set(members.filter(p=>p.modelEvidenceAvailable).map(p=>p.id));
  const shooters={...full.shooters,allPlayers:full.shooters.allPlayers.map(p=>!supported.has(p.playerId)?{...p,projectedShots:null,projectedShotsOnTarget:null,expectedMinutes:null,dataStatus:'role-baseline'}:p)};
  const likelyBooked=full.likelyBooked.filter(p=>supported.has(p.playerId)).map((p,i)=>{const member=members.find(q=>q.id===p.playerId);return {...p,rank:i+1,team:teams.find(t=>t.id===p.teamId).name,calibratedProbability:null,firstBookedProbability:null,possibleFirstBooked:false,firstBookedHeuristic:false,operationalSelection:false,refereeFactorSource:'DESIGNATED_REFEREE_NOT_MODEL_ELIGIBLE',refereeEvidence:['Designazione disponibile; campione descrittivo, fattore neutro nel ranking'],cardResearchFeatures:{currentDisciplinarySample:member.seasonalDisciplinarySample}};});
  const projections=result.teamProjections;
  const marketEvaluation={rows:full.marketComparison,recommendations:full.recommendations,dataCompletenessPct:full.dataQuality.completenessPct};
  // Preserve the engine's full technical output; expose only supported team projections.
  return {generatedAt:new Date(now).toISOString(),inputSha256,inputPaths,marketSnapshot,status:'preliminary',evidence,technical:{expected:result.expected,confidence:result.confidenceResult,marketEvaluation},prediction:{matchId:match.id,engineVersion:ENGINE_VERSION,status:'preliminary',probabilities:{home:result.final[0]*100,draw:result.final[1]*100,away:result.final[2]*100},scoreForecast:result.forecast,confidence:{value:null,level:'Non calibrata per la Coppa Italia'},surprise:result.surprise,teamProjections:projections,shooters,likelyBooked,bookingHypothesis:{status:fixture.formation?.status==='official'?'OFFICIAL_LINEUP_HYPOTHESIS':'PROBABLE_LINEUP_HYPOTHESIS',refereeApplied:false},dataQuality:{label:'Scenario preliminare · Coppa Italia non validata',missing:['Selezioni individuali operative non approvate',...(cremoneseProfile?['Adattamento Serie B del motore esistente','xG correnti Serie B non disponibili']:[])]}}};
 };
}
module.exports={createContext};
