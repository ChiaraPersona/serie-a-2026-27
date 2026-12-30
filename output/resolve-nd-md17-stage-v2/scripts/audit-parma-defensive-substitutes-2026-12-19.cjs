'use strict';
// Reconcile the actual named defensive bench with every pre-match Serie A
// report. An unused substitute is an observation, never an invented entry.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),cp=require('node:child_process');
const {parseStatmuseHtml}=require('./parse-statmuse-game');
const {rotationEvidence,starterMinuteEvidence,allocateMinutes}=require('./predictions/starter-substitute-budget-core.cjs');
const {expectedMinutes}=require('./predictions/engine');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const output='output/parma-defensive-substitutes-2026-12-19';fs.mkdirSync(output,{recursive:true});
const matches=read('data/normalized/matches.json'),fixtureId='sassuolo-parma-2026-27-md-16';
const fixture=matches.find(m=>m.id===fixtureId),history=matches.filter(m=>m.competition==='serie-a'&&m.season==='2026-27'&&m.status==='finished'&&m.matchday<16&&m.date<fixture.date&&[m.homeTeam,m.awayTeam].includes('parma'));
assert.equal(history.length,15);
const identities=[{playerId:'franco-carboni',providerId:41171,sourceName:'Franco Carboni',shirtNumber:29},{playerId:'dominik-drobnic',providerId:64113,sourceName:'Dominik Drobnič',shirtNumber:72},{playerId:'djibril-diallo',providerId:65252,sourceName:'Djibril Diallo',shirtNumber:70},{playerId:'ludovico-varali',providerId:null,sourceName:'Ludovico Varali',shirtNumber:73}];
const reports=[],missing=[],contradictions=[],identityDisputes=[];
for(const m of history){
 const side=m.homeTeam==='parma'?'home':'away';
 const statmuseId=m.id==='parma-fiorentina-2026-27-md-15'?'112221':m.resultSource.url.match(/(112\d+)$/)[1];
 const raw=m.id==='parma-fiorentina-2026-27-md-15'?'data/raw/results/serie-a/2026-12-15/statmuse-112221.html.gz':`data/raw/serie-a-shot-events/2026-27/${statmuseId}.html.gz`;
 const game=parseStatmuseHtml(zlib.gunzipSync(fs.readFileSync(raw)).toString());
 assert.equal(game.gameData.gameDate,m.date);assert.equal(game.gameData[side+'Team'].teamId,317);
 const events=game.playByPlay.events.filter(e=>e.type==='substitution'&&e.teamId===317);
 const observations=identities.map(identity=>{
  const row=game.gameData[side+'Team'].players.find(p=>p.playerId===identity.providerId&&Number(p.uniformNumber)===identity.shirtNumber),player=game.players[identity.providerId];
  if(row){assert.equal(player.longName,identity.sourceName);assert.equal(Number(row.uniformNumber),identity.shirtNumber);}
  const incoming=row?events.filter(e=>e.subbedInPlayerId===identity.providerId):[],outgoing=row?events.filter(e=>e.subbedOutPlayerId===identity.providerId):[];
  assert(incoming.length<=1&&outgoing.length<=1);
  const actual=row?(row.starter?'starter':incoming.length?'substitute':'unused'):'not-named';
  const normalized=(m.playerStats[side]||[]).find(p=>p.playerId===identity.playerId),unused=(m.didNotPlay?.[side]||[]).some(p=>p.playerId===identity.playerId);
  const canonical=normalized?(normalized.starter?'starter':'substitute'):unused?'unused':'not-named';
  if(actual!==canonical){const delta={matchId:m.id,side,playerId:identity.playerId,player:identity.sourceName,actual,canonical,raw,sourceUrl:`https://www.statmuse.com/fc/match/-${statmuseId}`};(actual==='unused'&&canonical==='not-named'?missing:contradictions).push(delta);}
  if(actual==='substitute')assert.equal(normalized.minutes,45,'Verified half-time entry has 45 regulation minutes');
  return {playerId:identity.playerId,actual,canonical,entryClock:incoming[0]?.clock??null,minutes:normalized?.minutes??(actual==='unused'?0:null),shots:normalized?.shots??null,shotsOnTarget:normalized?.shotsOnTarget??null};
 });
 // MD7 reuses Djibril's provider ID/name for shirt 7. The club's official
 // pre-match report and independent match sheets identify Ousmane; never
 // turn this provider conflict into a fabricated defensive entry.
 if(m.id==='parma-torino-2026-27-md-07'){
  const disputed=game.gameData[side+'Team'].players.find(p=>p.playerId===65252);assert.equal(Number(disputed.uniformNumber),7);
  const observed=m.playerStats[side].find(p=>p.playerId==='ousmane-diallo');assert(observed&&observed.starter===false&&observed.minutes===21);
  identityDisputes.push({matchId:m.id,providerPlayerId:65252,providerName:game.players[65252].longName,shirtNumber:7,canonicalPlayerId:'ousmane-diallo',defensiveEntry:false,verification:['https://www.bolognafc.it/wp-content/uploads/2026/11/Pre-Match-Pointers-Parma-Bologna-Serie-A-Enilive-2026-27.pdf#page=37','https://www.fotmob.com/it/matches/torino-vs-parma/3aqp1u']});
 }
 reports.push({matchId:m.id,date:m.date,raw,defenders:observations,parmaSubstitutions:events.length});
}
assert.equal(contradictions.length,0,'Conflicting played/starter records require manual reconciliation');
if(process.argv.includes('--apply')){
 const sourceFile='data/sources/match-results-2026-27.json',source=read(sourceFile);
 for(const delta of missing){const result=source.matches.find(m=>m.matchId===delta.matchId);assert(result);result.didNotPlay[delta.side]||=[];if(!result.didNotPlay[delta.side].some(p=>p.playerId===delta.playerId))result.didNotPlay[delta.side].push({playerId:delta.playerId,player:delta.player});if(delta.matchId==='inter-parma-2026-27-md-06')result.didNotPlay[delta.side]=[...new Map(result.didNotPlay[delta.side].map(p=>[p.playerId,p])).values()];result.didNotPlayEvidence||=[];result.didNotPlayEvidence.push({playerId:delta.playerId,status:'unused',provider:'StatMuse',url:delta.sourceUrl,rawSnapshot:delta.raw,verifiedAt:new Date().toISOString()});}
 write(sourceFile,source);
 if(missing.length){
  const teams=fs.readFileSync('data/normalized/teams.json');
  try{cp.execFileSync(process.execPath,['scripts/import-official-calendar.js','--result-fixtures',[...new Set(missing.map(d=>d.matchId))].join(',')],{stdio:'inherit'});const imported=read('data/normalized/matches.json');
   // Preserve the exact existing state of every field except these verified
   // unused-bench additions, including previously settled games and odds.
   for(const m of matches)if(missing.some(d=>d.matchId===m.id)){const next=imported.find(n=>n.id===m.id);for(const d of missing.filter(d=>d.matchId===m.id))assert(next.didNotPlay[d.side].some(p=>p.playerId===d.playerId));m.didNotPlay=next.didNotPlay;}
   write('data/normalized/matches.json',matches);
  }finally{fs.writeFileSync('data/normalized/teams.json',teams);}
 }
}
const current=read('data/normalized/matches.json'),squad=read('data/generated/team-pages/parma-squad.json').players;
const off=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId===fixtureId).teams.find(t=>t.teamId==='parma');
const starters=off.players.filter(p=>p.role!=='Portiere').map(p=>{const member=squad.find(s=>s.id===p.playerId);assert(member);const evidence=rotationEvidence(current,'parma',p.playerId,16,'2026-12-19T13:00:00.000Z');const minuteCurrent=starterMinuteEvidence(current,'parma',p.playerId,16,'2026-12-19T13:00:00.000Z',evidence.current);return {playerId:p.playerId,role:member.role,expectedMinutes:expectedMinutes({player:member,role:member.role},minuteCurrent).expectedMinutes,excludedDismissalStarts:minuteCurrent.minuteConditioningExclusions||[]};});
const candidates=off.substitutes.map(p=>{const member=squad.find(s=>s.id===p.playerId);assert(member);return {playerId:p.playerId,role:member.role,...rotationEvidence(current,'parma',p.playerId,16,'2026-12-19T13:00:00.000Z')};});
const budget=allocateMinutes(starters,candidates);
const report={fixtureId,cutoff:'2026-12-19T13:00:00.000Z',season:'2026/27',competition:'Serie A',historicalReports:reports,missingUnusedBenchObservations:missing,identityDisputes,contradictions,budget,starters,defensiveDemandMinutes:starters.filter(p=>p.role==='Difensore').reduce((s,p)=>s+90-p.expectedMinutes,0),defensiveCandidates:candidates.filter(p=>p.role==='Difensore').map(p=>({playerId:p.playerId,namedBenchSamples:p.namedBenchSamples,entries:p.entries,totalEntryMinutes:p.totalEntryMinutes,capacity:p.namedBenchSamples?90*p.entries/p.namedBenchSamples:0,shots:p.current.shots,shotsOnTarget:p.current.shotsOnTarget,shotsCoverage:p.current.shotsCoverage,shotsOnTargetCoverage:p.current.shotsOnTargetCoverage})),conclusion:budget.status==='COMPLETE'?'Verified dismissal-censored starts excluded only from replaceable-minute inputs; observed player totals and all formulas preserved. Minutes can be assigned without inventing entries.':'Verified unused bench rows alone cannot create entry capacity; keep abstention if any role remains uncovered.'};
write(output+'/audit.json',report);
if(process.argv.includes('--check'))assert.equal(missing.length,0,'Canonical history omits verified named unused reserves');
console.log(JSON.stringify({reports:reports.length,missingUnusedBenchObservations:missing.length,conflictingPlayedRows:contradictions.length,defensiveDemandMinutes:report.defensiveDemandMinutes,defensiveCandidates:report.defensiveCandidates,budgetStatus:budget.status,unassignedMinutes:budget.unassignedMinutes},null,2));
