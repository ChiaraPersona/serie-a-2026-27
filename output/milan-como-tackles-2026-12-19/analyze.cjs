'use strict';
const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict');
const dir=__dirname,root=require('node:path').resolve(dir,'../..'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const prices={
 'alex-valle':{2:1.20,3:1.65,4:2.50},'davide-bartesaghi':{2:1.25,3:1.75,4:3},'maxence-caqueret':{2:1.25,3:1.80,4:3.25},'trevoh-chalobah':{1:1.33,2:2.50,3:6},'alphadjo-cisse':{1:1.33,2:2.50,3:6},'lucas-da-cunha':{2:1.50,3:2.50,4:5},'diego-moreira':{2:1.33,3:2,4:3.75},'koni-de-winter':{2:1.50,3:2.50,4:5},'assane-diao':{1:1.16,2:1.75,3:3.50,4:7.50},'anastasios-douvikas':{1:2.25,2:7.50},'mario-gila':{2:1.33,3:2,4:3.50},'jacobo-ramon':{2:1.50,3:2.50,4:5},'marc-oliver-kempf':{1:1.47,2:3.25,3:9},'luka-modric':{1:1.12,2:1.57,3:3,4:6},'yunus-musah':{1:1.12,2:1.57,3:3,4:6},'nico-paz':{2:1.25,3:1.80,4:3.25},'strahinja-pavlovic':{2:1.33,3:2,4:3.50},'maximo-perrone':{2:1.50,3:2.50,4:5},'christian-pulisic':{1:1.20,2:2,3:4.50,4:9},'goncalo-ramos':{1:1.25,2:2.25,3:5,4:12}
};
const sources=read(dir+'/sources.json'),matches=read(root+'/data/normalized/matches.json'),official=read(root+'/data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId==='milan-como-2026-27-md-16');
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&#0?39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
const numeric=s=>/^\d+$/.test(s)?Number(s):null;
const report=[];
for(const [id,quote]of Object.entries(prices)){
 const side=official.teams.find(t=>t.players.some(p=>p.playerId===id));assert(side,id+' must be an official starter');const p=side.players.find(p=>p.playerId===id);
 const html=z.gunzipSync(fs.readFileSync(dir+'/'+id+'.html.gz')).toString();assert(/2026[-–]27/.test(html.match(/<title>(.*?)<\/title>/s)?.[1]||''),'Current season required');
 const table=html.match(/<table\b[^>]*id="oksp-log"[^>]*>([\s\S]*?)<\/table>/)?.[1];assert(table,id+' table absent');
 const headers=[...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map(m=>clean(m[1])),ti=headers.indexOf('Tackles'),mi=headers.indexOf('Min');assert(ti>=0&&mi>=0);
 const log=[];
 for(const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)){
  const cells=[...row[1].matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/g)];if(!cells.length)continue;
  const stamp=Number(cells[0][1].match(/data-v="(\d+)"/)?.[1]);assert(Number.isFinite(stamp));const date=new Date(stamp).toISOString().slice(0,10);if(date>='2026-12-19')continue;
  const tackles=numeric(clean(cells[ti][2])),minutes=numeric(clean(cells[mi][2]).replace(/\s+sub$/,''));if(tackles===null||minutes===null||minutes<=0)continue;
  const fixtures=matches.filter(m=>m.competition==='serie-a'&&m.season==='2026-27'&&m.status==='finished'&&m.date===date&&[m.homeTeam,m.awayTeam].includes(side.teamId));assert.equal(fixtures.length,1,id+' reconcile fixture '+date);
  const m=fixtures[0],local=(m.playerStats[m.homeTeam===side.teamId?'home':'away']||[]).filter(r=>r.playerId===id);assert.equal(local.length,1,id+' exact player/date '+date);
  log.push({matchId:m.id,date,opponent:clean(cells[1][2]),starter:local[0].starter===true,minutes,tackles,canonicalMinutes:local[0].minutes,canonicalTackles:local[0].tackles??null});
 }
 assert.equal(new Set(log.map(r=>r.matchId)).size,log.length,'Duplicate fixture');
 const tile=html.match(/<span>Tackles<\/span><b>([\d,]+)<\/b>/),seasonTotal=tile?Number(tile[1].replace(/,/g,'')):null;
 const summary=rows=>({matches:rows.length,minutes:rows.reduce((s,r)=>s+r.minutes,0),tackles:rows.reduce((s,r)=>s+r.tackles,0),perAppearance:rows.length?rows.reduce((s,r)=>s+r.tackles,0)/rows.length:null,thresholds:Object.fromEntries([1,2,3,4].map(t=>[t,{hit:rows.filter(r=>r.tackles>=t).length,total:rows.length}]))});
 const all=summary(log),starts=summary(log.filter(r=>r.starter));
 const differences=log.filter(r=>r.canonicalTackles!==null&&r.canonicalTackles!==r.tackles);
 const markets=Object.entries(quote).map(([threshold,odds])=>{const h=starts.thresholds[threshold];return {threshold:Number(threshold),odds,breakEven:1/odds,hit:h.hit,sample:h.total,frequency:h.total?h.hit/h.total:null,rawHistoricalGap:h.total?h.hit/h.total-1/odds:null};});
 report.push({id,name:p.currentName,team:side.teamId,source:sources.find(s=>s.id===id).url,asOf:'2026-12-18',season:'2026/27',competition:'Serie A',all,starts,sourceSeasonTotal:seasonTotal,logSumMatchesSeasonTotal:all.tackles===seasonTotal,observedLocalDiscrepancies:differences,minuteDifferencesOverOne:log.filter(r=>Math.abs(r.minutes-r.canonicalMinutes)>1),markets,log});
}
fs.writeFileSync(dir+'/analysis.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.map(r=>({name:r.name,total:r.all.tackles,apps:r.all.matches,starts:r.starts.matches,sumOK:r.logSumMatchesSeasonTotal,disputes:r.observedLocalDiscrepancies.length,minuteDisputes:r.minuteDifferencesOverOne.length,markets:r.markets.map(m=>({n:m.threshold,q:m.odds,h:m.hit+'/'+m.sample,pct:m.frequency===null?null:Math.round(m.frequency*100),breakEven:Math.round(m.breakEven*100),gap:m.rawHistoricalGap===null?null:Math.round(m.rawHistoricalGap*100)}))})),null,2));
