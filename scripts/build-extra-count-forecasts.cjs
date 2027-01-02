'use strict';
// Explicit local calculation. Writes only the new count artifacts, never the existing engines/catalogs.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const {finite,mean,round,futureFixture,beforeFixture,playerEstimate,teamSavesEstimate,thresholdProbability,canonicalProviderMap}=require('./predictions/extra-count-markets.cjs');
const {expectedMinutes}=require('./predictions/engine');
const {toKickoffUtc}=require('./predictions/snapshot-core');
const {playablePolicyFor}=require('./betting-market-policy');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const write=(f,d)=>{const file=path.join(root,f);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(d,null,2)+'\n')};
const policy=read('data/sources/serie-a-extra-count-market-policy.json'),rules=read('data/sources/sisal-extra-count-rules.json');
function historicalSaves(){
 const schedule=read('data/normalized/referee-matches/2025-26/serie-a.json').matches;
 const dirs=['data/raw/referee-stats/espn/2025-26/serie-a','seria-a-2026-27-raw-archive-2026-08-24/data/raw/referee-stats/espn/2025-26/serie-a','data/raw/team-pages/espn/2025-26/serie-a'];
 const rows=[];
 for(const m of schedule){
  const file=dirs.flatMap(dir=>[`${dir}/${m.providerFixtureId}.json`,`${dir}/${m.providerFixtureId}.json.gz`]).find(f=>fs.existsSync(path.join(root,f)));
  if(!file)continue;
  const b=fs.readFileSync(path.join(root,file)),d=JSON.parse((file.endsWith('.gz')?zlib.gunzipSync(b):b).toString('utf8'));
  const teams=d.bundle?.summary?.boxscore?.teams||[];
  const stat=side=>{const t=teams.find(t=>t.homeAway===side);const s=t?.statistics?.find(s=>s.name==='saves');if(s?.displayValue==null||s.displayValue==='')return null;const n=Number(s.displayValue);return Number.isInteger(n)&&n>=0?n:null};
  const goalkeepers=(d.bundle?.summary?.rosters||[]).flatMap(t=>(t.roster||[]).filter(p=>p.starter===true&&p.subbedOut===false&&p.position?.abbreviation==='G').flatMap(p=>{
   const stats=Object.fromEntries((p.stats||[]).map(s=>[s.name,s.value]));
   if(!Number.isInteger(stats.saves)||stats.saves<0||stats.redCards!==0)return [];
   return [{providerPlayerId:String(p.athlete.id),teamId:t.homeAway==='home'?m.homeTeam.slug:m.awayTeam.slug,saves:stats.saves,minutes:90,starter:true,minutesStatus:'full-regulation-start-no-substitution-no-red'}];
  }));
  rows.push({matchId:m.id,season:'2025-26',date:m.date,matchday:m.matchday,homeTeam:m.homeTeam.slug,awayTeam:m.awayTeam.slug,metrics:{saves:{home:stat('home'),away:stat('away')}},goalkeepers,sourcePath:file,sourceUrl:d.bundle?.source?.summaryUrl||null});
 }
 return rows;
}
function loadEvent(entry){
 const markets=[];
 for(const ref of entry.marketFiles){
  const file=path.resolve(root,'data/normalized/odds/sisal',ref.file),base=path.resolve(root,'data/normalized/odds/sisal')+path.sep;
  if(!file.startsWith(base))throw Error('Invalid odds shard path');
  const text=fs.readFileSync(file,'utf8');
  if(Buffer.byteLength(text)!==ref.bytes||crypto.createHash('sha256').update(text).digest('hex')!==ref.sha256)throw Error('Invalid odds shard');
  markets.push(...JSON.parse(text));
 }
 return {...entry.event,markets};
}
function build({now=new Date().toISOString()}={}){
 const fixtures=read('data/normalized/matches.json'),byId=new Map(fixtures.map(m=>[m.id,m]));
 const actuals=read('data/sources/match-results-2026-27.json').matches;
 const playerRows=[],current=[];
 for(const m of actuals){
  const f=byId.get(m.matchId);if(!f||m.status!=='finished'||f.status!=='finished'||!f.date)continue;
  current.push({matchId:f.id,season:'2026-27',date:f.date,matchday:f.matchday,homeTeam:f.homeTeam,awayTeam:f.awayTeam,metrics:{saves:{home:m.teamStats?.home?.saves??null,away:m.teamStats?.away?.saves??null}},fouls:{home:m.teamStats?.home?.fouls??null,away:m.teamStats?.away?.fouls??null},sourceUrl:m.sourceUrl||null});
  for(const side of ['home','away'])for(const p of m.playerStats?.[side]||[]){
   if(!p.playerId)continue;
   playerRows.push({matchId:f.id,season:'2026-27',date:f.date,matchday:f.matchday,playerId:p.playerId,teamId:side==='home'?f.homeTeam:f.awayTeam,starter:p.starter,minutes:p.minutes??null,foulsCommitted:p.foulsCommitted??null,foulsWon:p.foulsWon??null,saves:p.saves??null,tackles:p.tackles??null,tacklesWon:p.tacklesWon??null,sourceUrl:m.sourceUrl||null});
  }
 }
 const history=[...historicalSaves(),...current].sort((a,b)=>a.date.localeCompare(b.date));
 const oddsIndex=read('data/normalized/odds/sisal/serie-a.json'),official=read('data/sources/official-lineups-2026-27.json');
 const predictions=read('data/normalized/predictions.json').predictions;
 const roster=new Map(),names=new Map(read('data/normalized/teams.json').map(t=>[t.id,t.name]));
 for(const id of names.keys())for(const p of read(`data/generated/team-pages/${id}-squad.json`).players)roster.set(`${id}:${p.id}`,p);
 const keeperIds=new Map();
 for(const p of roster.values())if(p.role==='Portiere'&&p.providerIds?.espn){
  const key=String(p.providerIds.espn);if(!keeperIds.has(key))keeperIds.set(key,p.id);else if(keeperIds.get(key)!==p.id)keeperIds.set(key,null);
 }
 for(const h of history.filter(h=>h.season==='2025-26'))for(const g of h.goalkeepers||[]){
  const playerId=keeperIds.get(g.providerPlayerId);if(playerId)playerRows.push({matchId:h.matchId,season:h.season,date:h.date,matchday:h.matchday,playerId,teamId:g.teamId,starter:true,minutes:g.minutes,minutesStatus:g.minutesStatus,saves:g.saves,foulsCommitted:null,foulsWon:null,tackles:null,tacklesWon:null,sourcePath:h.sourcePath,sourceUrl:h.sourceUrl});
 }
 const future=fixtures.filter(f=>f.competition==='serie-a'&&futureFixture(f,now));
 const matches=[],publicMatches={};
 for(const f of future){
  const entry=oddsIndex.eventIndex.find(e=>e.event.canonicalMatchId===f.id);if(!entry)continue;
  const event=loadEvent(entry),catalogFile=`data/normalized/reading-md${String(f.matchday).padStart(2,'0')}-market-catalog.json`;
  const catalog=fs.existsSync(path.join(root,catalogFile))?read(catalogFile).marketCatalog.matches.find(m=>m.matchId===f.id):null;
  const identity=canonicalProviderMap(catalog,event.markets),pred=predictions.find(p=>p.matchId===f.id);
  const off=official.fixtures.find(o=>o.matchId===f.id&&o.status==='official');
  const probableFile=`data/sources/probable-lineups-md${f.matchday}-2026-27.json`,probable=fs.existsSync(path.join(root,probableFile))?read(probableFile):null;
  const starters=[];
  for(const teamId of [f.homeTeam,f.awayTeam]){
   const team=(off?.teams||probable?.teams||[]).find(t=>t.teamId===teamId);
   for(const p of team?.players||[])if(p.playerId&&p.lineupStatus==='starter')starters.push({playerId:p.playerId,teamId,name:p.currentName||roster.get(`${teamId}:${p.playerId}`)?.name||p.playerId,lineupStatus:off?'official':'probable'});
  }
  const observed=current.filter(r=>beforeFixture(r,f)),estimates=new Map(),playerSummaries=[];
  const teamEstimates=new Map([f.homeTeam,f.awayTeam].map(teamId=>[teamId,teamSavesEstimate({history,fixture:f,teamId,policy})]));
  const matchup=(opponentId,metric)=>{
   if(metric==='saves'||metric==='tackles')return 1;
   const values=(rows,teamId)=>rows.flatMap(r=>{
    const side=r.homeTeam===teamId?'home':r.awayTeam===teamId?'away':null;if(!side)return [];
    const other=side==='home'?'away':'home',value=r.fouls[metric==='foulsCommitted'?other:side];return finite(value)?[value]:[];
   });
   const own=values(observed,opponentId),league=observed.flatMap(r=>[r.fouls.home,r.fouls.away]).filter(finite);
   return own.length>=policy.minimumTeamMatches&&mean(league)>0?mean(own)/mean(league):null;
  };
  for(const p of starters){
   const logs=playerRows.filter(r=>r.playerId===p.playerId&&r.starter===true&&r.teamId===p.teamId&&beforeFixture(r,f)&&finite(r.minutes)&&r.minutes>0&&r.minutes<=90).sort((a,b)=>a.date.localeCompare(b.date));
   const existing=(pred?.shooters?.allPlayers||[]).find(x=>x.playerId===p.playerId&&x.teamId===p.teamId);
   const profile=roster.get(`${p.teamId}:${p.playerId}`);
   // Existing minutes when available; otherwise the same canonical minutes estimator,
   // supplied only with observed starts. No artificial recent DNP/bench zeros.
   const recent=logs.slice(-5),minutes=finite(existing?.expectedMinutes)?existing.expectedMinutes:logs.length?expectedMinutes({role:profile?.role,player:profile},{starterAppearances:logs.length,starterMinutes:logs.reduce((a,r)=>a+r.minutes,0),recentTeamMatches:recent.length,recentAverageMinutes:mean(recent.map(r=>r.minutes))}).expectedMinutes:null;
   const metrics=profile?.role==='Portiere'?['saves']:['foulsCommitted','foulsWon','tackles'];
   for(const metric of metrics){
    let factor=matchup(p.teamId===f.homeTeam?f.awayTeam:f.homeTeam,metric);
    if(metric==='saves'){
     const own=history.filter(h=>beforeFixture(h,f)&&[h.homeTeam,h.awayTeam].includes(p.teamId)).map(h=>h.metrics.saves[h.homeTeam===p.teamId?'home':'away']).filter(finite);
     const target=teamEstimates.get(p.teamId)?.expected;
     factor=finite(target)&&own.length>=policy.minimumTeamMatches&&mean(own)>0?target/mean(own):null;
    }
    const estimate=playerEstimate({rows:playerRows,fixture:f,playerId:p.playerId,metric,expectedMinutes:minutes,opponentFactor:factor,policy});
    estimates.set(`${p.playerId}:${metric}`,estimate);
    playerSummaries.push({...p,metric,status:estimate.status,expected:estimate.expected,reason:estimate.reason||null,evidence:estimate.evidence});
   }
  }
  const evaluations=[];
  for(const market of event.markets){
   const rule=rules.rules[String(market.marketCode)];if(!rule||rule.name!==market.marketName)continue;
   if(rule.calculation||rule.period!=='REGULATION')continue;
   const ids=market.providerPlayerIds||[],playerId=ids.length===1?identity.get(String(ids[0])):null;
   const player=starters.find(p=>p.playerId===playerId);
   const side=rule.scope==='team'?market.variantName?.match(/^SQUADRA ([12]): U\/O /)?.[1]:null;
   const teamId=side==='1'?f.homeTeam:side==='2'?f.awayTeam:player?.teamId;
   const estimate=rule.scope==='team'?teamEstimates.get(teamId):player?estimates.get(`${playerId}:${rule.metric}`):null;
   const threshold=market.threshold==null?null:Number(market.threshold);
   for(const selection of market.selections||[]){
    if(selection.name!==(rule.selection||'OVER'))continue;
    const verified=event.matchStatus==='matched'&&market.status==='open'&&selection.status==='open'&&market.providerMarketId&&selection.providerSelectionId&&finite(selection.odds)&&selection.odds>=1.1&&event.retrievedAt&&event.retrievedAt<=now;
    if(!verified)continue;
    const probabilityPct=estimate?thresholdProbability(estimate,threshold,rule.comparison):null;
    const reason=!teamId?'CANONICAL_SUBJECT_OR_STARTER_UNAVAILABLE':!estimate?'ESTIMATE_UNAVAILABLE':estimate.reason||null;
    const metricLabel={saves:'parate squadra',foulsCommitted:'falli commessi',foulsWon:'falli subiti',tackles:'contrasti'}[rule.metric];
    const label=`${rule.scope==='team'?names.get(teamId):player?.name||'Giocatore N/D'} · ${rule.comparison==='GTE'?`${threshold}+`:`over ${threshold}`} ${metricLabel}`;
    evaluations.push({id:`extra:sisal:${f.id}:${selection.providerSelectionId}`,matchId:f.id,label,metric:rule.metric,scope:rule.scope,playerId:playerId||null,teamId:teamId||null,lineupStatus:player?.lineupStatus||null,threshold,comparison:rule.comparison,probabilityPct,expected:estimate?.expected??null,status:probabilityPct==null?'INSUFFICIENT_DATA':'PRELIMINARY',reason,operative:false,modelVersion:policy.modelVersion,validation:'NOT_VALIDATED',policy:playablePolicyFor({matchId:f.id,market:market.marketName,selection:selection.name}),quote:{decimal:selection.odds,verifiedAt:event.retrievedAt,marketUpdatedAt:market.updatedAt,providerMarketId:String(market.providerMarketId),providerSelectionId:String(selection.providerSelectionId),providerPlayerIds:ids},rule:{period:rule.period,noParticipation:rule.noParticipation||null,substitution:rule.substitution,replacementIncluded:rule.replacementIncluded,page:rule.page},evidence:estimate?.evidence||null});
   }
  }
  const summary={fixtureId:f.id,matchday:f.matchday,date:f.date,kickoff:f.kickoff,validUntil:new Date(toKickoffUtc(f)).toISOString(),starterIds:starters.map(p=>p.playerId).sort(),generatedAt:now,modelVersion:policy.modelVersion,lineupStatus:off?'official':'probable',operative:false,evaluations:evaluations.filter(e=>e.teamId).map(({evidence,quote,policy,rule,modelVersion,validation,reason,...e})=>({...e,odds:quote.decimal,quoteAt:quote.verifiedAt,rule:rule.substitution}))};
  publicMatches[f.id]=`data/generated/extra-count-forecasts/${f.id}.json`;
  write(publicMatches[f.id],summary);
  matches.push({fixtureId:f.id,matchday:f.matchday,starterCount:starters.length,playerSummaries,teamSaves:[...teamEstimates].map(([teamId,{pmf,...e}])=>({teamId,...e})),evaluations});
 }
 const coverage={currentMatches:current.length,currentPlayerRows:playerRows.filter(r=>r.season==='2026-27').length,historicalGoalkeeperStarts:playerRows.filter(r=>r.season==='2025-26').length,teamSavesCurrent:current.filter(r=>finite(r.metrics.saves.home)&&finite(r.metrics.saves.away)).length,teamSavesHistorical:history.filter(r=>r.season==='2025-26'&&finite(r.metrics.saves.home)&&finite(r.metrics.saves.away)).length,tacklesMatches:[...new Set(playerRows.filter(r=>finite(r.tackles)).map(r=>r.matchId))].length};
 const result={schemaVersion:1,generatedAt:now,policy,scope:{futureOnly:true,fixtureIds:matches.map(m=>m.fixtureId),skippedFutureWithoutOdds:future.filter(f=>!publicMatches[f.id]).map(f=>f.id)},sources:{actuals:'data/sources/match-results-2026-27.json',historical:'data/normalized/referee-matches/2025-26/serie-a.json',odds:'data/normalized/odds/sisal/serie-a.json',rules:'data/sources/sisal-extra-count-rules.json'},coverage,matches};
 write('data/normalized/serie-a-extra-count-forecasts.json',result);
 write('data/sources/serie-a-extra-count-observations.json',{schemaVersion:1,generatedAt:now,coverage,teamSaves:history,players:playerRows});
 write('data/generated/extra-count-forecasts/index.json',{schemaVersion:1,generatedAt:now,fixtures:publicMatches});
 console.log(JSON.stringify({fixtures:matches.length,coverage,preliminary:matches.reduce((n,m)=>n+m.evaluations.filter(e=>e.status==='PRELIMINARY').length,0),abstained:matches.reduce((n,m)=>n+m.evaluations.filter(e=>e.status!=='PRELIMINARY').length,0)}));
 return result;
}
if(require.main===module)build();
module.exports={build,historicalSaves,loadEvent};
