'use strict';
// Integrate archived observations only; never change forecasts or settlement.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fields={shots:'totalShots',shotsOnTarget:'shotsOnTarget',corners:'wonCorners',fouls:'foulsCommitted',yellowCards:'yellowCards',redCards:'redCards',possession:'possessionPct',possessionPct:'possessionPct',expectedGoals:'expectedGoals',goalkeeperSaves:'saves',offsides:'offsides',passes:'totalPasses',accuratePasses:'accuratePasses',crosses:'totalCrosses',tackles:'totalTackles',interceptions:'interceptions',clearances:'totalClearance'};
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const save=(p,v)=>{const file=path.join(root,p);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(v,null,2)+'\n');};
function integrate(report,fixture,match,configs){
 assert.equal(report.fixtureId,fixture.id);
 assert.equal(match.league,'uefa.champions');assert.equal(match.season,'2026-27');
 assert.equal(match.date,fixture.date.slice(0,10));
 for(const side of ['home','away']){
  assert.equal(String(match[side].providerTeamId),String(configs.find(t=>t.name===fixture[side+'Team'])?.espnTeamId));
  assert.equal(match[side].score,fixture.score[side]);assert.equal(report.score[side],fixture.score[side]);
 }
 const changes=[];
 report.statistics??={};report.observedTeamStatistics??={};
 for(const [index,side]of ['home','away'].entries()){
  report.observedTeamStatistics[side]??={};
  for(const [key,value]of Object.entries(match[side].statistics))if(Number.isFinite(value)&&report.observedTeamStatistics[side][key]==null){
   report.observedTeamStatistics[side][key]=value;changes.push({path:`observedTeamStatistics.${side}.${key}`,value});
  }
  for(const [key,providerKey]of Object.entries(fields)){
   const value=report.observedTeamStatistics[side][providerKey];
   if(!Number.isFinite(value))continue;
   if(report.statistics[key]!=null&&!Array.isArray(report.statistics[key]))continue;
   if(report.statistics[key]?.[index]!=null)continue;
   report.statistics[key]??=[null,null];report.statistics[key][index]=value;
   changes.push({path:`statistics.${key}.${index}`,value});
  }
 }
 if(changes.length){
  (report.statisticIntegrations??=[]).push({eventId:match.eventId,date:match.date,providerTeamIds:['home','away'].map(s=>match[s].providerTeamId),source:match.source,policy:'Fill missing observations only; preserve existing values',fields:changes.map(c=>c.path)});
 }
 return changes;
}
function main(){
 const source=read('data/sources/champions-pilot-match-stats-2025-27.json'),calendar=read('data/normalized/champions-league-2026-27.json');
 const matches=new Map(source.matches.filter(m=>m.season==='2026-27'&&m.league==='uefa.champions'&&m.source?.provider==='ESPN').map(m=>[m.eventId,m]));
 const out=`output/champions-data-refresh-${source.asOf}/nd-integration`,result={asOf:source.asOf,fixtures:[],unmatched:[]};
 const baseline=p=>{const dest=path.join(root,out,'before',p);if(!fs.existsSync(dest)){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,p),dest);}};
 baseline('data/normalized/champions-league-2026-27.json');
 for(let day=1;day<=5;day++){
  const file=`data/sources/champions-results-md${String(day).padStart(2,'0')}-2026-27.json`,batch=read(file);let changed=false;
  for(const report of batch.fixtures){
   const fixture=calendar.fixtures.find(f=>f.id===report.fixtureId);assert(fixture);
   const url=report.detailedReportSource?.url||report.statistics?.sourceUrl||report.sourceUrl;
   const eventId=url?.match(/[?&]event=(\d+)/)?.[1],match=matches.get(eventId);
   if(!match){result.unmatched.push({fixtureId:fixture.id,url});continue;}
   const changes=integrate(report,fixture,match,source.teams);
   if(changes.length){result.fixtures.push({fixtureId:fixture.id,eventId,changes});changed=true;}
  }
  if(changed){baseline(file);save(file,batch);}
 }
 save(out+'/integration.json',result);
 console.log(JSON.stringify({fixtures:result.fixtures.length,filledValues:result.fixtures.reduce((n,f)=>n+f.changes.length,0),unmatched:result.unmatched.length,report:out+'/integration.json'}));
 return result;
}
module.exports={integrate,fields};if(require.main===module)main();
