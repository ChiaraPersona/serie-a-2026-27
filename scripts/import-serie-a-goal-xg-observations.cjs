'use strict';
// Reuse archived match observations and verified IDs. No network or forecasts.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {normalizeSnapshot}=require('./import-serie-a-assist-observations.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function normalizeGoalXg({payload,fixture,identities,source}){
 const verified=normalizeSnapshot({payload,fixture,identities,...source});
 const c=payload.content,shots=c.shotmap?.shots;
 const teamStats=Object.fromEntries((c.stats?.Periods?.All?.stats||[]).flatMap(s=>s.stats||[]).filter(s=>s.type!=='title').map(s=>[s.key,s]));
 const result={matchId:fixture.id,date:fixture.date,playerStats:{home:[],away:[]},coverage:{},source};
 for(const [index,side] of ['home','away'].entries()){
  const teamId=payload.general[side+'Team'].id,observed=(shots||[]).filter(s=>s.teamId===teamId&&!s.isOwnGoal);
  const reported=teamStats.total_shots?.rawStats?.[index]?.value;
  const complete=Array.isArray(shots)&&Number.isInteger(reported)&&reported>=0&&observed.length===reported&&new Set(observed.map(s=>s.id)).size===observed.length&&observed.every(s=>s.playerId!=null&&c.playerStats?.[String(s.playerId)]?.teamId===teamId);
  result.coverage[side]={shotMapComplete:complete,observedShots:observed.length,reportedShots:reported??null};
  for(const p of verified.playerStats[side]){
   const raw=c.playerStats[p.providerPlayerId],stats=Object.fromEntries((raw.stats||[]).flatMap(s=>Object.values(s.stats||{})).map(s=>[s.key,s.stat?.value]));
   const ownShots=observed.filter(s=>String(s.playerId)===p.providerPlayerId);
   let expectedGoals=finite(stats.expected_goals)?stats.expected_goals:null,method=expectedGoals===null?'unavailable':'observed-stat';
   if(expectedGoals===null&&complete&&ownShots.length===0&&(!finite(stats.total_shots)||stats.total_shots===0)){
    expectedGoals=0;method='verified-no-shots';
   }
   result.playerStats[side].push({playerId:p.playerId,providerPlayerId:p.providerPlayerId,expectedGoals,method,shotIds:ownShots.map(s=>s.id)});
  }
 }
 return result;
}
function main(){
 const existing=read('data/sources/serie-a-assist-observations-2026-27.json'),identities=read(existing.identityRegistry),fixtures=new Map(read('data/normalized/matches.json').map(m=>[m.id,m]));
 const matches=existing.matches.map(m=>{const {payload}=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.source.rawFile)));return normalizeGoalXg({payload,fixture:fixtures.get(m.matchId),identities,source:m.source});});
 const data={schemaVersion:1,competition:'serie-a',season:'2026-27',verifiedAt:'2026-12-30',identityRegistry:existing.identityRegistry,interpretation:'Observed individual pre-shot xG, never xGOT. Missing xG stays null. Zero only when explicitly observed or no shots are documented in a complete, identified match shot map. No rescaling to team xG or inference from goals. Descriptive only.',matches};
 fs.writeFileSync('data/sources/serie-a-goal-xg-observations-2026-27.json',JSON.stringify(data,null,2)+'\n');
 const counts={};for(const m of matches)for(const p of [...m.playerStats.home,...m.playerStats.away])counts[p.method]=(counts[p.method]||0)+1;
 console.log(JSON.stringify({fixtures:matches.length,...counts}));
}
if(require.main===module)main();
module.exports={normalizeGoalXg};
