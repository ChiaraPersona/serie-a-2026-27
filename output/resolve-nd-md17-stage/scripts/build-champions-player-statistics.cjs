'use strict';
// Descriptive projection only. Never allocate minutes or create selections.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {canonicalTeam}=require('./champions/current-season-offline');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fields=['appearances','starts','minutes','goals','assists','shots','shotsOnTarget','foulsCommitted','foulsWon','yellowCards','redCards','saves','goalsConceded','cleanSheets'];
const values=row=>Object.fromEntries(fields.map(k=>[k,Number.isFinite(row?.[k])?row[k]:null]));
function build(){
 const inputs=['data/normalized/champions-player-stats-2026-27.json','data/normalized/champions-registered-squads-2026-27.json'];
 const stats=read(inputs[0]),squads=read(inputs[1]);
 const teams=stats.teams.map(t=>{
  const roster=squads.teams.find(s=>canonicalTeam(s.id)===t.id),players=new Map();
  for(const p of roster?.players||[])players.set(p.id,{id:p.id,name:p.name,position:p.position,registered:true,uefaPlayerId:p.uefaPlayerId,current:[],previous:[],champions:null});
  for(const p of t.players){
   let target=players.get(p.id);
   if(!target&&p.uefaPlayerId){const matches=[...players.values()].filter(r=>r.uefaPlayerId===p.uefaPlayerId);if(matches.length===1)target=matches[0];}
   if(!target){target={id:p.id,name:p.name,position:p.position,registered:false,current:[],previous:[],champions:null};players.set(p.id,target);}
   target.historyPlayerId=p.id;
   target.current=(p.currentSeason?.entries||[]).map(e=>({competition:e.competition,season:e.season||p.currentSeason.season,asOf:e.asOf||e.lastUpdated||p.currentSeason.asOf,...values(e)}));
   const observed=p.championsObserved;
   if(observed?.totals)target.champions={asOf:observed.asOf,minutesEstimated:observed.minutesStatus==='includes-estimates',...values(observed.totals)};
  }
  for(const p of roster?.players||[]){const target=players.get(p.id);target.previous=(p.previousSeason?.entries||[]).map(e=>({competition:e.competition,season:e.season||p.previousSeason.season,asOf:e.asOf||e.lastUpdated||null,...values(e)}));}
  return {id:t.id,name:t.team,asOf:t.asOf,players:[...players.values()]};
 });
 const result={schemaVersion:1,competition:'champions',season:'2026-27',asOf:stats.asOf,policy:'DESCRIPTIVE_STATISTICS_NO_FORECAST_EFFECT',teams};
 const file=path.join(root,'data/generated/champions-player-statistics.json'),content=JSON.stringify(result)+'\n';
 if(!fs.existsSync(file)||fs.readFileSync(file,'utf8')!==content)fs.writeFileSync(file,content);
 const dir=path.join(root,'output/champions-md06-player-statistics');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'projection-inputs.json'),JSON.stringify({inputs:inputs.map(p=>({path:p,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')})),teams:teams.length,players:teams.reduce((n,t)=>n+t.players.length,0),bytes:Buffer.byteLength(content)},null,2)+'\n');
 console.log(JSON.stringify({teams:teams.length,players:teams.reduce((n,t)=>n+t.players.length,0),bytes:Buffer.byteLength(content)}));return result;
}
module.exports={build};if(require.main===module)build();
