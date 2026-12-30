'use strict';
// Counterfactual selection replay using only archived pre-match prices and fixed admission gates.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {apply}=require('../predictions/starter-substitute-budget.cjs');
const {integratePlayerForecasts}=require('../md06-player-forecast-integration');
const root=path.resolve(__dirname,'../..'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const evidence=JSON.parse(fs.readFileSync(path.join(root,'output/md13-finished-budget-comparison/latest.json')));
const matchBytes=fs.readFileSync(path.join(root,'data/normalized/matches.json')),matches=JSON.parse(matchBytes);
const cache=new Map(),receipts=[];
function read(commit,file){const id=commit+':'+file;if(cache.has(id))return cache.get(id);const bytes=cp.execFileSync('git',['show',id],{cwd:root,maxBuffer:128*1024*1024,stdio:['ignore','pipe','pipe']});receipts.push({id,sha256:hash(bytes),bytes:bytes.length});const value=JSON.parse(bytes);cache.set(id,value);return value;}
function archivedOdds(commit,id){
 const file='data/normalized/odds/sisal/serie-a.json',d=read(commit,file);
 if(d.storageFormat!=='sisal-event-shards-v1')return {...d,events:d.events.filter(e=>e.canonicalMatchId===id)};
 const entry=d.eventIndex.find(e=>e.event.canonicalMatchId===id);assert(entry,'Missing archived event');
 const markets=entry.marketFiles.flatMap(ref=>{const p='data/normalized/odds/sisal/'+ref.file,rows=read(commit,p),receipt=receipts.find(r=>r.id===commit+':'+p);assert.equal(receipt.sha256,ref.sha256);assert.equal(receipt.bytes,ref.bytes);return rows;});
 return {...d.dataset,events:[{...entry.event,markets}]};
}
function outcome(leg,match){
 const teamId=leg.teamId||leg.betSelection.market.subject.teamId,side=teamId===match.homeTeam?'home':teamId===match.awayTeam?'away':null;
 const all=match.playerStats?.[side]||[],primary=all.filter(p=>p.playerId===leg.playerId),threshold=Number(leg.threshold);
 if(primary.length!==1||!Number.isInteger(primary[0].shots)||!Number.isFinite(threshold))return {status:'unavailable',reason:'PRIMARY_OR_THRESHOLD_UNKNOWN'};
 if(primary[0].starter!==true)return {status:'void',reason:'ACTUAL_NONSTARTER'};
 const p=primary[0],changes=(match.substitutions||[]).filter(s=>s.playerOutId===p.playerId);
 if(changes.length>1)return {status:'unavailable',reason:'AMBIGUOUS_SUBSTITUTION'};
 const change=changes[0],substitute=change?.playerInId?all.filter(s=>s.playerId===change.playerInId):[];
 const lower=p.shots;
 if((change&&(!change.playerInId||substitute.length!==1||!Number.isInteger(substitute[0].shots)))
   ||(!change&&p.minutes<90&&(match.substitutions||[]).some(s=>s.team===teamId&&!s.playerOutId))){
  return lower>threshold?{status:'won',value:lower,basis:'KNOWN_PRIMARY_LOWER_BOUND'}:{status:'unavailable',reason:'EXACT_SUBSTITUTE_OBSERVATION_REQUIRED'};
 }
 if(!change&&match.resultCoverage?.substitutions!=='complete'&&p.minutes<90)return lower>threshold?{status:'won',value:lower,basis:'KNOWN_PRIMARY_LOWER_BOUND'}:{status:'unavailable',reason:'SUBSTITUTION_COVERAGE_INCOMPLETE'};
 const total=lower+(substitute[0]?.shots||0);
 return {status:total>threshold?'won':'lost',value:total,primaryShots:p.shots,substituteId:substitute[0]?.playerId||null,substituteShots:substitute[0]?.shots??null,basis:'STATISTICAL_EXACT_DUO_COUNT',officiallySettled:false};
}
const isIndividualShots=s=>s.catalogOrigin==='prediction-v2-player-forecast'&&s.suggestionAnalysis?.family==='shots';
const summarize=legs=>legs.reduce((a,l)=>{a.total++;a[l.observed.status]=(a[l.observed.status]||0)+1;return a;},{total:0,won:0,lost:0,unavailable:0,void:0});
const games=[];
for(const original of evidence.games){
 const id=original.matchId,commit=original.archive.commit,actual=matches.find(m=>m.id===id);
 const source=read(commit,'data/normalized/predictions.json'),prediction=structuredClone(source.predictions.find(p=>p.matchId===id));
 const history=read(commit,'data/normalized/matches.json'),fixture=history.find(m=>m.id===id);
 const official=read(commit,'data/sources/official-lineups-2026-27.json'),probable=read(commit,'data/sources/probable-lineups-md13-2026-27.json');
 const catalog=read(commit,'data/normalized/reading-md13-market-catalog.json').marketCatalog.matches.find(m=>m.matchId===id);
 const odds=archivedOdds(commit,id),event=odds.events[0],providerMap=new Map(),conflicts=new Set();
 const bind=(providerId,playerId,name,teamId)=>{const key=id+':'+providerId,prev=providerMap.get(key);if(prev&&prev.playerId!==playerId){conflicts.add(key);providerMap.delete(key);}if(!conflicts.has(key))providerMap.set(key,{playerId,playerName:name,teamId});};
 // Reuse exact provider-market links serialized before kickoff, with no fresh name matching.
 for(const p of prediction.shooters.allPlayers)for(const q of Object.values(p.markets||{}).filter(Boolean)){
  const market=event.markets.find(m=>String(m.providerMarketId)===String(q.providerMarketId));
  if(market?.providerPlayerIds?.length===1)bind(market.providerPlayerIds[0],p.playerId,p.name,p.teamId);
 }
 for(const leg of catalog.selections){const sem=leg.betSelection?.market?.bookmakerSemantics;if(leg.playerId&&sem?.providerPlayerId&&leg.betSelection.identity.status==='VERIFIED_PROVIDER_IDS')bind(sem.providerPlayerId,leg.playerId,leg.playerName,leg.teamId);}
 const squads=new Map([actual.homeTeam,actual.awayTeam].map(teamId=>[teamId,{players:read(commit,`data/teams/${teamId}.json`).squad}]));
 const profiles=read(commit,'data/normalized/team-matchup-profiles-2026-27.json');
 apply({prediction,match:fixture,matches:history,squads,officialLineups:official,probableLineups:probable,teamMatchupProfiles:new Map(profiles.profiles.map(p=>[p.teamId,p])),policy:{enabled:true,fixtureIds:[id]},now:new Date(Date.parse(original.archive.kickoffAt)-1)});
 const base={...catalog,selections:catalog.selections.filter(s=>s.catalogOrigin!=='prediction-v2-player-forecast')};
 const regenerated=integratePlayerForecasts({catalogMatches:[base],predictions:[prediction],odds,probableLineups:probable,officialLineups:official,verifiedProviderPlayerMap:providerMap}).matches[0];
 const oldLegs=catalog.selections.filter(s=>isIndividualShots(s)&&s.suggestionAnalysis?.suggested);
 const newLegs=regenerated.selections.filter(s=>isIndividualShots(s)&&s.suggestionAnalysis?.suggested&&s.betSelection?.quote?.availability==='AVAILABLE_AT_SNAPSHOT');
 const observed=leg=>({selectionId:leg.selectionId,label:leg.label,playerId:leg.playerId,threshold:leg.threshold,odds:leg.odds,
   providerMarketId:leg.providerMarketId,providerSelectionId:leg.providerSelectionId,individualReference:leg.individualModelProbabilityPct,observed:outcome(leg,actual)});
 const oldRows=oldLegs.map(observed),newRows=newLegs.map(observed);
 for(const leg of newLegs){assert.equal(leg.betSelection.evaluation.modelProbabilityPct,null);const m=event.markets.find(m=>String(m.providerMarketId)===String(leg.providerMarketId));assert(m);assert.equal(Number(m.threshold),Number(leg.threshold));const q=m.selections.find(q=>String(q.providerSelectionId)===String(leg.providerSelectionId));assert.equal(q.odds,leg.odds);}
 const removed=oldRows.filter(o=>!newRows.some(n=>n.selectionId===o.selectionId)),added=newRows.filter(n=>!oldRows.some(o=>o.selectionId===n.selectionId));
 games.push({matchId:id,date:actual.date,archive:original.archive,originalTotalSuggested:catalog.selections.filter(s=>s.suggestionAnalysis?.suggested).length,
  unchangedSuggested:catalog.selections.filter(s=>s.suggestionAnalysis?.suggested&&!isIndividualShots(s)).length,
  originalShots:summarize(oldRows),hypotheticalShots:summarize(newRows),removed,added,oldRows,newRows,
  modelTeams:prediction.shooters.starterSubstituteBudget.teams.map(t=>({teamId:t.teamId,status:t.status,reason:t.reason})),providerIdentityConflicts:[...conflicts]});
}
assert.equal(hash(fs.readFileSync(path.join(root,'data/normalized/matches.json'))),hash(matchBytes));
const report={generatedAt:new Date().toISOString(),productionChanged:false,retrospectiveCounterfactual:true,certifiedBookmakerSettlement:false,
 scope:'Only suggested individual total-shot DUO selections are replayed. All other original suggestions are unchanged. No actual multiples or stake/ROI simulation.',
 rules:'Existing candidate ranking, thresholds and exact verified archived quote contracts. No odds invented, no new name matching, no DUO model probabilities.',games,receipts};
const out=path.join(root,'output/md13-finished-slips-comparison');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'latest.json'),JSON.stringify(report,null,2)+'\n');
const lines=['# Confronto ipotetico delle selezioni delle schedine MD13','',report.scope,'','| Gara | DUO tiri originali | Esatti / errati / N/D | DUO tiri ipotetici | Esatti / errati / N/D | Altri pronostici invariati |','|---|---:|---|---:|---|---:|',...games.map(g=>`| ${g.matchId} | ${g.originalShots.total} | ${g.originalShots.won} / ${g.originalShots.lost} / ${g.originalShots.unavailable} | ${g.hypotheticalShots.total} | ${g.hypotheticalShots.won} / ${g.hypotheticalShots.lost} / ${g.hypotheticalShots.unavailable} | ${g.unchangedSuggested} |`),'','Simulazione a posteriori: esiti verificati statisticamente, non liquidazioni certificate. Astensione non significa pronostico vinto. Nessuna sostituzione retroattiva nei cataloghi pubblicati. Quote e identità dai soli archivi prepartita.'];fs.writeFileSync(path.join(out,'latest.md'),lines.join('\n')+'\n');
console.log(JSON.stringify({games:games.map(({oldRows,newRows,...g})=>g),output:'output/md13-finished-slips-comparison/latest.md'}));
