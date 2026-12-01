'use strict';
// Recover dated match evidence for canonical players; never infer missing values.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),asOf=process.argv[process.argv.indexOf('--as-of')+1];
if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf||''))throw Error('Use --as-of YYYY-MM-DD');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const data=read('data/normalized/champions-player-stats-2026-27.json');
const config=read('data/sources/champions-pilot-match-stats-2025-27.json');
const base=`data/raw/champions-current-player-gaps/${asOf}`;
const report={asOf,players:[],logs:[],summaries:[],errors:[]};
async function parallel(items,worker){let i=0;await Promise.all(Array.from({length:8},async()=>{while(i<items.length)await worker(items[i++]);}));}
async function get(url,key){
 const file=path.join(root,base,key+'.json.gz');
 if(fs.existsSync(file))return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
 const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status);
 const raw={url,retrievedAt:new Date().toISOString(),payload:await r.json()};
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(raw)));return raw;
}
async function main(){
 const jobs=[];
 for(const t of data.teams){const cfg=config.teams.find(c=>c.id===t.id);
  for(const p of t.players){
   if(p.currentSeason&&['shots','shotsOnTarget','minutes','foulsCommitted','yellowCards'].every(f=>p.currentSeason.totals?.[f]!=null))continue;
   report.players.push({teamId:t.id,playerId:p.id,providerPlayerId:p.providerPlayerId||null,status:p.providerPlayerId?'lookup':'unresolved-identity'});
   if(p.providerPlayerId)for(const league of new Set([cfg.league,'uefa.champions']))jobs.push({teamId:t.id,playerId:p.id,id:String(p.providerPlayerId),league});
  }
 }
 const events=new Map();let done=0;
 await parallel(jobs,async job=>{
  try{
   const url=`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${job.league}/seasons/2026/athletes/${job.id}/eventlog?limit=100`;
   const first=await get(url,`logs/${job.id}/${job.league}`),items=[...(first.payload.events?.items||[])];
   for(let page=2;page<=(first.payload.events?.pageCount||1);page++)items.push(...((await get(url+'&page='+page,`logs/${job.id}/${job.league}-${page}`)).payload.events?.items||[]));
   for(const item of items){const m=/\/leagues\/([^/]+)\/events\/(\d+)/.exec(item.event?.$ref||'');if(m&&item.played)events.set(m[2],{eventId:m[2],league:m[1]});}
   report.logs.push({...job,events:items.length,played:items.filter(i=>i.played).length});
  }catch(e){report.errors.push({...job,phase:'eventlog',error:e.message});}
  if(++done%100===0)console.log(`Registri ${done}/${jobs.length}`);
 });
 const known=new Set(config.matches.filter(m=>m.season==='2026-27').map(m=>m.eventId));
 const missing=[...events.values()].filter(e=>!known.has(e.eventId));
 console.log(`Referti aggiuntivi da verificare: ${missing.length}`);
 await parallel(missing,async job=>{
  try{
   const raw=await get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${job.league}/summary?event=${job.eventId}`,`summaries/${job.league}/${job.eventId}`);
   const h=raw.payload.header,c=h?.competitions?.[0],date=(c?.date||'').slice(0,10),from=job.league.startsWith('nor.')?'2026-01-01':'2026-07-01';
   if(String(h?.id)!==job.eventId)throw Error('Event identity mismatch');
   if(!c?.status?.type?.completed||!date||date<from||date>asOf){report.summaries.push({...job,status:'outside-scope'});return;}
   const dest=path.join(root,'data/raw/champions-pilot/espn/summaries/2026-27',job.league,asOf,job.eventId+'.json.gz');
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,zlib.gzipSync(JSON.stringify({...raw,...job,asOf,season:'2026-27'})));
   report.summaries.push({...job,date,status:'acquired'});
  }catch(e){report.errors.push({...job,phase:'summary',error:e.message});}
 });
 const file=path.join(root,`output/champions-data-refresh-${asOf}/player-gap-acquisition.json`);
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({players:report.players.length,logs:report.logs.length,acquired:report.summaries.filter(s=>s.status==='acquired').length,errors:report.errors.length}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
