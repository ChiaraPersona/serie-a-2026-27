'use strict';
const {countPmf,overProbability,forecastMean,dispersionSize}=require('../md06-statistical-models');
const {toKickoffUtc}=require('./snapshot-core');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>finite(x)?Number(x.toFixed(4)):null;
function futureFixture(f,now){
 if(!['scheduled','not_started'].includes(f.status)||!f.date||!f.kickoff||f.timezone!=='Europe/Rome')return false;
 const kickoff=toKickoffUtc(f);
 return kickoff!==null&&kickoff>new Date(now).getTime();
}
function beforeFixture(row,f){return row.matchId!==f.id&&row.date&&row.date.slice(0,10)<f.date&&(!row.matchday||row.season!=='2026-27'||row.matchday<f.matchday);}
function playerEstimate({rows,fixture,playerId,metric,expectedMinutes,opponentFactor=1,policy}){
 const valid=rows.filter(r=>r.playerId===playerId&&r.starter===true&&beforeFixture(r,fixture)&&finite(r.minutes)&&r.minutes>0&&r.minutes<=90&&finite(r[metric])&&Number.isInteger(r[metric])&&r[metric]>=0);
 const minutes=valid.reduce((a,r)=>a+r.minutes,0),total=valid.reduce((a,r)=>a+r[metric],0);
 const evidence={starts:valid.length,minutes,total,matchIds:valid.map(r=>r.matchId),expectedMinutes:finite(expectedMinutes)?expectedMinutes:null,opponentFactor:round(opponentFactor)};
 if(valid.length<policy.minimumPlayerStarts||minutes<policy.minimumPlayerMinutes)return {status:'INSUFFICIENT_DATA',expected:null,reason:'INSUFFICIENT_METRIC_STARTER_SAMPLE',evidence};
 if(!finite(expectedMinutes)||expectedMinutes<=0||expectedMinutes>90||!finite(opponentFactor)||opponentFactor<=0)return {status:'INSUFFICIENT_DATA',expected:null,reason:'MINUTES_OR_MATCHUP_UNAVAILABLE',evidence};
 const expected=total/minutes*expectedMinutes*opponentFactor;
 return {status:'PRELIMINARY',expected:round(expected),pmf:countPmf(expected,Infinity,policy.maximumCount),evidence};
}
function teamSavesEstimate({history,fixture,teamId,policy}){
 const valid=history.filter(r=>beforeFixture(r,fixture)&&finite(r.metrics?.saves?.home)&&finite(r.metrics?.saves?.away));
 const own=valid.filter(r=>[r.homeTeam,r.awayTeam].includes(teamId));
 const opponentId=teamId===fixture.homeTeam?fixture.awayTeam:fixture.homeTeam;
 const opponent=valid.filter(r=>[r.homeTeam,r.awayTeam].includes(opponentId));
 const evidence={ownMatches:own.length,opponentMatches:opponent.length,matchIds:[...new Set([...own,...opponent].map(r=>r.matchId))]};
 if(own.length<policy.minimumTeamMatches||opponent.length<policy.minimumTeamMatches)return {status:'INSUFFICIENT_DATA',expected:null,reason:'INSUFFICIENT_TEAM_SAVES_SAMPLE',evidence};
 const mu=forecastMean(valid,'saves',fixture.homeTeam,fixture.awayTeam),size=dispersionSize(valid,'saves'),expected=mu[teamId===fixture.homeTeam?'home':'away'];
 return {status:'PRELIMINARY',expected:round(expected),pmf:countPmf(expected,size,policy.maximumCount),evidence:{...evidence,dispersionSize:finite(size)?size:null,distribution:finite(size)?'negative-binomial':'Poisson'}};
}
function thresholdProbability(estimate,threshold,comparison){
 if(!estimate.pmf||!finite(threshold)||threshold<0)return null;
 if(!['GT','GTE'].includes(comparison)||(comparison==='GTE'&&!Number.isInteger(threshold)))return null;
 return round(100*overProbability(estimate.pmf,comparison==='GTE'?threshold-1:threshold));
}
function canonicalProviderMap(catalog,markets){
 const raw=new Map(markets.map(m=>[String(m.providerMarketId),m]));const map=new Map();
 for(const leg of catalog?.selections||[]){
  const c=leg.betSelection,id=leg.playerId||c?.market?.subject?.id,m=raw.get(String(c?.identity?.providerMarketId));
  if(c?.identity?.status!=='VERIFIED_PROVIDER_IDS'||!id||m?.providerPlayerIds?.length!==1)continue;
  const key=String(m.providerPlayerIds[0]);
  if(!map.has(key))map.set(key,id);else if(map.get(key)!==id)map.set(key,null);
 }
 return map;
}
module.exports={finite,mean,round,futureFixture,beforeFixture,playerEstimate,teamSavesEstimate,thresholdProbability,canonicalProviderMap};
