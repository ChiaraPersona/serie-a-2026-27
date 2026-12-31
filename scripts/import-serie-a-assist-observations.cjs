'use strict';
// Offline import of an already acquired public-page snapshot. No network or forecasts.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,''));
const write=(p,d)=>{const target=path.join(root,p);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(d,null,2)+'\n');};
function normalizeSnapshot({payload,fixture,identities,rawFile,url,retrievedAt}){
 const g=payload.general,c=payload.content;
 assert(g.finished&&g.leagueId===55&&String(g.matchRound)===String(fixture.matchday),'Wrong competition, round or status');
 assert(g.homeTeam.name.toLowerCase()===fixture.homeTeam&&g.awayTeam.name.toLowerCase()===fixture.awayTeam,'Wrong team identity');
 const teams=payload.header.teams;
 assert(teams[0].score===fixture.score.home&&teams[1].score===fixture.score.away,'Different score');
 assert(g.matchTimeUTCDate.slice(0,10)===fixture.date,'Different date');
 const entries=new Map(identities.players.map(p=>[`${p.teamId}|${p.providerPlayerId}`,p]));
 const output={matchId:fixture.id,date:fixture.date,providerMatchId:String(g.matchId),playerStats:{home:[],away:[]},didNotPlay:{home:[],away:[]},source:{provider:'FotMob',url,retrievedAt,rawFile},unresolved:[]};
 for(const side of ['home','away']){
  const teamId=fixture[side+'Team'],providerTeamId=g[side+'Team'].id;
  const lineup=c.lineup[side+'Team'];
  const starters=new Set(lineup.starters.map(p=>String(p.id)));
  const entered=new Set(lineup.subs.filter(p=>(p.performance?.substitutionEvents||[]).some(e=>e.type==='subIn')).map(p=>String(p.id)));
  const observed=new Set();
  for(const [id,p] of Object.entries(c.playerStats||{})){
   if(p.teamId!==providerTeamId)continue;
   const stat=Object.fromEntries((p.stats||[]).flatMap(s=>Object.values(s.stats||{})).map(s=>[s.key,s.stat?.value]));
   if(!starters.has(id)&&!entered.has(id)&&!(stat.minutes_played>0))continue;
   const entry=entries.get(`${teamId}|${id}`);
   if(!entry){output.unresolved.push({teamId,providerPlayerId:id,name:p.name});continue;}
   assert(entry.providerName===p.name,'Provider ID/name changed; identity review required');
   const value=k=>typeof stat[k]==='number'&&Number.isFinite(stat[k])&&stat[k]>=0?stat[k]:null;
   assert(!observed.has(entry.playerId),'Duplicate canonical player identity');observed.add(entry.playerId);
   const row={playerId:entry.playerId,providerPlayerId:id,minutes:value('minutes_played'),assists:value('assists'),expectedAssists:value('expected_assists'),chancesCreated:value('chances_created')};
   const existing=fixture.playerStats?.[side]?.find(p=>p.playerId===entry.playerId);
   if(typeof existing?.assists==='number'&&row.assists!==null&&existing.assists!==row.assists){
    row.disputedMetrics=['assists'];row.assistDispute={canonical:existing.assists,observed:row.assists};row.assists=null;
   }
   output.playerStats[side].push(row);
  }
  for(const p of lineup.subs){
   const id=String(p.id),entry=entries.get(`${teamId}|${id}`);
   if(entry&&!entered.has(id)&&!observed.has(entry.playerId))output.didNotPlay[side].push({playerId:entry.playerId});
  }
 }
 return output;
}
function main(){
 const arg=process.argv.indexOf('--input-dir');assert(arg>=0,'Required: --input-dir <acquired audit directory>');
 const input=path.resolve(root,process.argv[arg+1]),rawTarget='data/raw/serie-a-assists/2026-12-30';
 const audit=JSON.parse(fs.readFileSync(path.join(input,'matches.json'),'utf8'));
 const local=read('data/normalized/matches.json'),byKey=new Map(local.map(m=>[`${m.matchday}|${m.homeTeam}|${m.awayTeam}`,m]));
 const identities=read('data/sources/serie-a-assist-player-identities-2026-27.json');
 const ids=new Set(),reverse=new Set();
 for(const p of identities.players){
  const key=`${p.teamId}|${p.providerPlayerId}`,rev=`${p.teamId}|${p.playerId}`;
  assert(!ids.has(key)&&!reverse.has(rev),'Non-unique identity mapping');ids.add(key);reverse.add(rev);
  const roster=read(`data/teams/${p.teamId}.json`).squad;
  assert(roster.some(r=>r.id===p.playerId)||fs.existsSync(path.join(root,`data/players/${p.teamId}/${p.playerId}.json`))||local.some(m=>['home','away'].some(side=>m[side+'Team']===p.teamId&&[...(m.playerStats?.[side]||[]),...(m.didNotPlay?.[side]||[])].some(r=>r.playerId===p.playerId))),'Unknown canonical player ID');
 }
 const matches=[];
 for(const m of audit){
  assert(!m.error,'Incomplete audit input');
  const fixture=byKey.get(`${m.round}|${m.home.toLowerCase()}|${m.away.toLowerCase()}`);assert(fixture,'Unmatched fixture');
  const bytes=fs.readFileSync(path.join(input,'raw',m.matchId+'.json.gz')),raw=JSON.parse(zlib.gunzipSync(bytes));
  const rawFile=`${rawTarget}/${m.matchId}.json.gz`;
  const row=normalizeSnapshot({...raw,fixture,identities,rawFile});
  fs.mkdirSync(path.join(root,rawTarget),{recursive:true});fs.writeFileSync(path.join(root,rawFile),bytes);matches.push(row);
 }
 assert(new Set(matches.map(m=>m.matchId)).size===matches.length,'Duplicate fixture');
 const data={schemaVersion:1,competition:'serie-a',season:'2026-27',verifiedAt:'2026-12-30',identityRegistry:'data/sources/serie-a-assist-player-identities-2026-27.json',interpretation:'Observed assists, minutes and expected assists (xA); absent fields remain null. Descriptive only, no forecast model or xAG substitution. Offline snapshot, no automatic acquisition.',matches};
 write('data/sources/serie-a-assist-observations-2026-27.json',data);
 console.log(JSON.stringify({fixtures:matches.length,verifiedIdentities:identities.players.length,unresolvedIdentities:identities.unresolved.length,unresolvedAppearances:matches.reduce((n,m)=>n+m.unresolved.length,0)}));
}
if(require.main===module)main();
module.exports={normalizeSnapshot};
