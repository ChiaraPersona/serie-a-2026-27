'use strict';
// Completed European matches of Italian clubs before Serie A MD15.
// Provider IDs only; unresolved players remain in the technical evidence.
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const save=(f,d)=>{fs.mkdirSync(require('node:path').dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');};
const clubs={'110':'inter','114':'napoli','104':'roma','2572':'como','103':'milan','111':'juventus','105':'atalanta'};
const leagues={'uefa.champions':'champions-league','uefa.europa':'europa-league','uefa.europa.conf':'conference-league'};
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&/^\d+(\.\d+)?%?$/.test(v)?Number(v.replace('%','')):null;
const stats=a=>Object.fromEntries((a||[]).map(s=>[s.name,num(s.value??s.displayValue)]));
async function acquire(url,file){
 if(!process.argv.includes('--refresh')&&fs.existsSync(file))return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
 const response=await fetch(url);assert(response.ok,`HTTP ${response.status}: ${url}`);
 const raw={url,retrievedAt:new Date().toISOString(),payload:await response.json()};
 fs.mkdirSync(require('node:path').dirname(file),{recursive:true});fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(raw)));return raw;
}
async function main(){
 const matches=[],pending=[],unresolved=[];
 for(const [league,competition] of Object.entries(leagues))for(const day of ['20261208','20261209','20261210']){
  const raw=await acquire(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?dates=${day}`,`data/raw/european-md15/${league}/scoreboard-${day}.json.gz`);
  for(const event of raw.payload.events||[]){
   const sides=event.competitions?.[0]?.competitors||[];
   if(!sides.some(s=>clubs[String(s.team.id)]))continue;
   if(!event.status?.type?.completed){pending.push({league,eventId:event.id});continue;}
   const file=`data/raw/european-md15/${league}/${event.id}.json.gz`;
   const evidence=await acquire(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${event.id}`,file),d=evidence.payload,c=d.header.competitions[0];
   assert.equal(String(d.header.id),String(event.id));assert.equal(d.header.league.slug,league);assert(c.status.type.completed);
   const date=c.date.slice(0,10);assert(date>='2026-12-08'&&date<='2026-12-10');
   for(const own of c.competitors.filter(s=>clubs[String(s.team.id)])){
    const teamId=clubs[String(own.team.id)],other=c.competitors.find(s=>s!==own),team=read(`data/teams/${teamId}.json`),byId=new Map(team.squad.filter(p=>p.providerIds?.espn).map(p=>[String(p.providerIds.espn),p]));
    const roster=d.rosters?.find(r=>String(r.team.id)===String(own.team.id));assert(roster,`Roster missing: ${teamId}`);
    const players=(roster.roster||[]).filter(r=>stats(r.stats).appearances>0).map(r=>{
     const s=stats(r.stats),p=byId.get(String(r.athlete.id));if(!p)unresolved.push({teamId,eventId:event.id,providerPlayerId:r.athlete.id,name:r.athlete.displayName});
     return {playerId:p?.id||null,providerPlayerId:String(r.athlete.id),name:p?.name||r.athlete.displayName,starter:r.starter===true,substituteAppearance:r.subbedIn===true,minutesPlayed:s.minutesPlayed??null,shots:s.totalShots??null,shotsOnTarget:s.shotsOnTarget??null,goals:s.totalGoals??null,assists:s.goalAssists??null,foulsCommitted:s.foulsCommitted??null,foulsDrawn:s.foulsSuffered??null,yellowCards:s.yellowCards??null,redCards:s.redCards??null};
    });
    assert(players.length>=11);assert.equal(players.filter(p=>p.starter).length,11);
    const teamStats=Object.fromEntries(['home','away'].map(side=>{const t=c.competitors.find(s=>s.homeAway===side),s=stats(d.boxscore?.teams?.find(b=>String(b.team.id)===String(t.team.id))?.statistics);return [side,Object.fromEntries(Object.entries({shots:'totalShots',shotsOnTarget:'shotsOnTarget',corners:'wonCorners',fouls:'foulsCommitted',yellowCards:'yellowCards',redCards:'redCards',possessionPct:'possessionPct',expectedGoals:'expectedGoals'}).map(([k,v])=>[k,s[v]??null]))];}));
    matches.push({fixtureId:`espn-${event.id}-${teamId}`,providerEventId:String(event.id),competition,date,teamId,venue:own.homeAway,opponent:other.team.displayName,score:{team:Number(own.score),opponent:Number(other.score)},sourceUrl:evidence.url,sourceRetrievedAt:evidence.retrievedAt,rawPath:file,players,teamStats,homeTeam:own.homeAway==='home'?team.name:other.team.displayName,awayTeam:own.homeAway==='away'?team.name:other.team.displayName});
   }
  }
 }
 const summary={matches:matches.length,playerAppearances:matches.reduce((n,m)=>n+m.players.length,0),unresolved:unresolved.length,pending};
 save('data/sources/european-player-week-md15-2026-27.json',{schemaVersion:1,season:'2026-27',scope:'Completed European fixtures 8-10 December; separate competitions; missing minutes remain null; no probability adjustment',summary,matches,unresolved});
 const previous=read('data/normalized/european-recent-results-2026-27.json');
 const additions=matches.filter(m=>m.competition!=='champions-league').map(m=>({id:m.fixtureId,providerEventId:m.providerEventId,competition:m.competition,teamId:m.teamId,homeTeam:m.homeTeam,awayTeam:m.awayTeam,date:m.date,season:'2026-27',status:'finished',score:m.venue==='home'?{home:m.score.team,away:m.score.opponent}:{home:m.score.opponent,away:m.score.team},teamStats:m.teamStats,resultSource:{url:m.sourceUrl,retrievedAt:m.sourceRetrievedAt},evidence:{rawPath:m.rawPath}}));
 const ids=new Set(additions.map(m=>m.providerEventId));previous.fixtures=previous.fixtures.filter(m=>!ids.has(m.providerEventId));previous.fixtures.push(...additions);save('data/normalized/european-recent-results-2026-27.json',previous);
 console.log(JSON.stringify(summary));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
