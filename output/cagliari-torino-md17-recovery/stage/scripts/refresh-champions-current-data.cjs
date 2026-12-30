'use strict';
// Refresh descriptive club/player evidence without recalculating predictions.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');
const arg=process.argv.indexOf('--as-of');
const asOf=arg<0?'2026-11-30':process.argv[arg+1];
if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('Invalid cutoff');
const sourceFile=path.join(root,'data/sources/champions-pilot-match-stats-2025-27.json');
const data=JSON.parse(fs.readFileSync(sourceFile));
const rawRoot=path.join(root,'data/raw/champions-current-refresh',asOf);
const report={asOf,teams:[],events:[],errors:[]};
const save=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n')};
async function get(url,key){
 const file=path.join(rawRoot,key+'.json.gz');
 if(fs.existsSync(file))return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
 let error;
 for(let i=0;i<3;i++)try{
  const res=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  const raw={url,retrievedAt:new Date().toISOString(),payload:await res.json()};
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(raw)));return raw;
 }catch(e){error=e;if(/HTTP 4/.test(e.message))break;}
 throw error;
}
async function parallel(items,worker){let index=0;await Promise.all(Array.from({length:6},async()=>{while(index<items.length)await worker(items[index++]);}));}
const stats=side=>Object.fromEntries((side?.statistics||[]).map(s=>{const value=s.value??s.displayValue;return [s.name,value!==null&&value!==''&&Number.isFinite(Number(value))?Number(value):null]}));
async function main(){
 const jobs=new Map();
 await parallel(data.teams,async team=>{
  const entry={teamId:team.id,providerTeamId:team.espnTeamId,finished:0};report.teams.push(entry);
  try{
   const raw=await get(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${team.espnTeamId}/schedule?season=2026&limit=1000`,'schedules/'+team.id);
   const returned=raw.payload.team?.id;if(returned&&String(returned)!==String(team.espnTeamId))throw Error('Schedule identity mismatch');
   for(const e of raw.payload.events||[]){
    const c=e.competitions?.[0],date=(e.date||c?.date||'').slice(0,10),league=e.league?.slug;
    const from=league?.startsWith('nor.')?'2026-01-01':'2026-07-01';
    if(!date||date<from||date>asOf||!c?.status?.type?.completed||!league||/friendly|testimonial|allstar|emirates|joan_gamper|champs_cup/i.test(league))continue;
    if(!c.competitors?.some(s=>String(s.team?.id)===String(team.espnTeamId)))throw Error('Event team mismatch');
    entry.finished++;jobs.set(String(e.id),{eventId:String(e.id),league,date});
   }
   entry.scheduleRetrievedAt=raw.retrievedAt;
  }catch(e){entry.error=e.message;report.errors.push({teamId:team.id,phase:'schedule',error:e.message});}
  try{
   let raw,lastError;
   for(const league of [...new Set([team.league,'uefa.champions'])])try{
    raw=await get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/teams/${team.espnTeamId}/roster?season=2026`,'rosters/'+team.id+'-'+league);break;
   }catch(e){lastError=e;}
   if(!raw)throw lastError;
   if(String(raw.payload.team?.id)!==String(team.espnTeamId))throw Error('Roster identity mismatch');
   const dest=path.join(root,'data/raw/champions-player-stats/espn/rosters',team.id+'.json.gz');
   fs.writeFileSync(dest,zlib.gzipSync(JSON.stringify({...raw,team:team.name,teamId:team.espnTeamId})));entry.rosterPlayers=raw.payload.athletes?.length||0;
  }catch(e){report.errors.push({teamId:team.id,phase:'roster',error:e.message});}
 });
 console.log('Calendari: '+report.teams.filter(t=>!t.error).length+'/36; referti: '+jobs.size);
 const updated=[];let done=0;
 await parallel([...jobs.values()],async job=>{
  try{
   const raw=await get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${job.league}/summary?event=${job.eventId}`,'summaries/'+job.league+'/'+job.eventId);
   const header=raw.payload.header,c=header?.competitions?.[0];
   if(String(header?.id)!==job.eventId||!c?.status?.type?.completed||(c.date||header.date||'').slice(0,10)!==job.date)throw Error('Summary identity/date/status mismatch');
   const sides=['home','away'].map(homeAway=>{
    const s=c.competitors.find(s=>s.homeAway===homeAway),box=raw.payload.boxscore?.teams?.find(b=>String(b.team?.id)===String(s.team.id));
    const statistics=stats(box);
    if(['totalShots','shotsOnTarget','wonCorners','foulsCommitted'].every(f=>statistics[f]===0))for(const f of Object.keys(statistics))if(statistics[f]===0)statistics[f]=null;
    return {homeAway,providerTeamId:String(s.team.id),name:s.team.displayName||s.team.name,score:Number(s.score),statistics};
   });
   const missing=sides.flatMap(s=>['totalShots','shotsOnTarget','wonCorners','foulsCommitted','yellowCards'].filter(f=>s.statistics[f]==null).map(f=>s.homeAway+'.'+f));
   updated.push({...job,season:'2026-27',home:sides[0],away:sides[1],coverage:missing.length?'partial':'complete',missing,source:{provider:'ESPN',url:`https://www.espn.com/soccer/match/_/gameId/${job.eventId}`,summaryUrl:raw.url,retrievedAt:raw.retrievedAt}});
   const dest=path.join(root,'data/raw/champions-pilot/espn/summaries/2026-27',job.league,asOf,job.eventId+'.json.gz');
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,zlib.gzipSync(JSON.stringify({...raw,...job,asOf,season:'2026-27'})));
   report.events.push({...job,status:'acquired'});
  }catch(e){report.errors.push({...job,phase:'summary',error:e.message});}
  if(++done%100===0)console.log('Referti '+done+'/'+jobs.size);
 });
 const byId=new Map(data.matches.map(m=>[`${m.season}|${m.league}|${m.eventId}`,m]));
 for(const m of updated){
  const key=`${m.season}|${m.league}|${m.eventId}`,old=byId.get(key);
  // Preserve previously verified metrics when the new response is partial.
  if(old)for(const side of ['home','away'])for(const [field,value]of Object.entries(old[side].statistics||{}))if(m[side].statistics[field]==null&&value!=null){
   m[side].statistics[field]=value;
   (m.preservedMetricEvidence??=[]).push({side,field,source:old.source,...(old.preservedMetricEvidence?{previousEvidence:old.preservedMetricEvidence.filter(e=>e.side===side&&e.field===field)}:{})});
  }
  m.missing=['home','away'].flatMap(side=>['totalShots','shotsOnTarget','wonCorners','foulsCommitted','yellowCards'].filter(f=>m[side].statistics[f]==null).map(f=>side+'.'+f));m.coverage=m.missing.length?'partial':'complete';
  byId.set(key,m);
 }
 data.matches=[...byId.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.eventId.localeCompare(b.eventId));
 data.asOf=asOf;data.cutoffDate=asOf;data.retrievedAt=new Date().toISOString();
 data.lastCurrentRefresh={asOf,acquiredMatches:updated.length,teams:report.teams,errors:report.errors.length};
 data.summary={...data.summary,matches:data.matches.length,completeMatches:data.matches.filter(m=>m.coverage==='complete').length};
 data.teamCoverage=data.teams.map(t=>{const rows=data.matches.filter(m=>[m.home.providerTeamId,m.away.providerTeamId].includes(t.espnTeamId));return {teamId:t.id,team:t.name,matches:rows.length,completeMatches:rows.filter(m=>m.coverage==='complete').length,baselineKind:t.baselineKind}});
 report.summary={teams:report.teams.length,acquiredMatches:updated.length,errors:report.errors.length,totalMatches:data.matches.length};
 save(path.join(root,'output/champions-data-refresh-'+asOf+'/acquisition.json'),report);
 if(updated.length)save(sourceFile,data);
 console.log(JSON.stringify(report.summary));
}
main().catch(e=>{console.error(e);process.exitCode=1});
