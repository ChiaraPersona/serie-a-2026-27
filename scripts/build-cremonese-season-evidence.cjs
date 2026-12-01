const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function build(){
 const manifest=read('data/raw/coppa-players/2026-12-01/cremonese-match-manifest.json');
 const members=read('data/raw/coppa-players/2026-12-01/individual-manifest.json').players.filter(p=>p.teamId==='cremonese');
 const teamNames={cremonese:'Cremonese'},keys={shots:'totalShots',shotsOnTarget:'shotsOnTarget',corners:'wonCorners',fouls:'foulsCommitted',yellowCards:'yellowCards',redCards:'redCards',possessionPct:'possessionPct'};
 const matches=manifest.requests.filter(r=>r.key.startsWith('cremonese-match-')).map(request=>{
  const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,request.file)))),c=d.header.competitions[0];assert(c.status.type.completed);
  const row={id:'serie-b-espn-'+d.header.id,date:manifest.events.find(e=>e.id===d.header.id).date.slice(0,10),season:'2026-27',competition:'serie-b',competitionLabel:'Serie B',status:'finished',score:{},teamStats:{},playerStats:{},evidence:request};
  for(const side of ['home','away']){
   const competitor=c.competitors.find(t=>t.homeAway===side),id=competitor.team.id==='4050'?'cremonese':'espn-team-'+competitor.team.id;
   teamNames[id]=competitor.team.displayName;row[side+'Team']=id;row.score[side]=Number(competitor.score);
   const raw=d.boxscore.teams.find(t=>t.team.id===competitor.team.id),stats=Object.fromEntries(raw.statistics.map(s=>[s.name,Number(s.displayValue)]));
   row.teamStats[side]=Object.fromEntries(Object.entries(keys).map(([key,name])=>[key,Number.isFinite(stats[name])?stats[name]:null]));
   row.playerStats[side]=(d.rosters.find(t=>t.team.id===competitor.team.id)?.roster||[]).filter(p=>p.active).map(p=>{
    const member=members.find(m=>m.providerPlayerId===String(p.athlete.id)),s=Object.fromEntries(p.stats.filter(v=>Number.isFinite(v.value)).map(v=>[v.name,v.value]));
    return {playerId:member?.playerId||'espn-player-'+p.athlete.id,player:p.athlete.displayName,starter:p.starter,minutes:s.minutes??null,goals:s.totalGoals??null,assists:s.goalAssists??null,shots:s.totalShots??null,shotsOnTarget:s.shotsOnTarget??null,foulsCommitted:s.foulsCommitted??null,foulsWon:s.foulsSuffered??null,yellowCards:s.yellowCards??null,redCards:s.redCards??null};
   });
  }
  return row;
 }).sort((a,b)=>a.date.localeCompare(b.date));
 assert.equal(matches.length,14);
 const totals=Object.fromEntries(Object.keys(keys).filter(k=>k!=='possessionPct').map(key=>[key,matches.reduce((n,m)=>{const value=m.teamStats[m.homeTeam==='cremonese'?'home':'away'][key];assert(Number.isFinite(value));return n+value;},0)]));
 assert.equal(totals.shots,175);assert.equal(totals.shotsOnTarget,55);assert.equal(totals.corners,60);
 const result={season:'2026-27',competition:'serie-b',asOf:'2026-12-01',played:matches.length,teamNames,totals,matches};
 fs.writeFileSync(path.join(root,'data/normalized/cremonese-season-evidence-2026-27.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({played:matches.length,totals}));return result;
}
module.exports={build};if(require.main===module)build();
