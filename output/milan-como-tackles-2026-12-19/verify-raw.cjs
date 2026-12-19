'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),{parseStatmuseHtml}=require(root+'/scripts/parse-statmuse-game');
const report=JSON.parse(fs.readFileSync(__dirname+'/analysis.json')),matches=JSON.parse(fs.readFileSync(root+'/data/normalized/matches.json'));
const manual={'jacobo-ramon':['Jacobo Ramón Naveros'],'nico-paz':['Nicolás Paz','Nicolas Paz'],'mario-gila':['Mario Gila Fuentes'],'marc-oliver-kempf':['Marc Oliver Kempf','Marc Kempf'],'diego-moreira':['Diego Moreira da Silva']};
const token=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-’']/g,' ').replace(/\s+/g,' ').trim(),cache=new Map();
const unresolved=[],differences=[];
for(const p of report){
 const allowed=[p.name,...(manual[p.id]||[])].map(token);p.rawChecks=[];
 for(const row of p.log){
  const m=matches.find(m=>m.id===row.matchId),side=m.homeTeam===p.team?'home':'away';
  const url=[m.resultSource?.url,...m.playerStats[side].map(p=>p.statisticalSupplement?.url)].find(url=>/112\d+/.test(url||''));
  const gid=url?.match(/(112\d+)/)?.[1];const paths=[root+'/data/raw/serie-a-shot-events/2026-27/'+gid+'.html.gz',root+'/data/raw/results/serie-a/2026-12-15/statmuse-'+gid+'.html.gz'];const file=paths.find(f=>fs.existsSync(f));
  if(!file){unresolved.push({id:p.id,matchId:m.id,reason:'raw-not-found',gid});continue;}
  if(!cache.has(file))cache.set(file,parseStatmuseHtml(z.gunzipSync(fs.readFileSync(file)).toString()));
  const d=cache.get(file),team=d.gameData[side+'Team'];const ids=team.players.map(r=>d.players[r.playerId]).filter(r=>r&&allowed.includes(token(r.longName)));
  if(ids.length!==1){unresolved.push({id:p.id,matchId:m.id,reason:'exact-name-unresolved',rawNames:team.players.map(r=>d.players[r.playerId]?.longName)});continue;}
  const pid=ids[0].id,keys=Object.keys(team.stats.player.statsLookup).filter(k=>k.endsWith(':p-'+pid)),stats=keys.length===1?team.stats.player.statsLookup[keys[0]]:null;
  if(!stats||!Number.isInteger(stats.Tackles?.value)){unresolved.push({id:p.id,matchId:m.id,reason:'tackles-unobserved'});continue;}
  const check={matchId:m.id,rawSnapshot:path.relative(root,file).replace(/\\/g,'/'),providerPlayerId:pid,sourceName:ids[0].longName,tackles:stats.Tackles.value,tacklesWon:stats.TacklesWon?.value??null,logTackles:row.tackles,agrees:stats.Tackles.value===row.tackles};p.rawChecks.push(check);if(!check.agrees)differences.push({id:p.id,...check});
 }
}
fs.writeFileSync(__dirname+'/raw-verification.json',JSON.stringify({players:report.map(p=>({id:p.id,checks:p.rawChecks})),unresolved,differences},null,2)+'\n');
console.log(JSON.stringify({checked:report.reduce((s,p)=>s+p.rawChecks.length,0),unresolved:unresolved.map(r=>({id:r.id,matchId:r.matchId,reason:r.reason})),differences},null,2));
