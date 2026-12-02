const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const roles={G:'Portiere',D:'Difensore',M:'Centrocampista',F:'Attaccante'};
function context(){
 const manifest=read('data/raw/coppa-players/2026-12-01/individual-manifest.json');
 const serieB=read('data/normalized/cremonese-season-evidence-2026-27.json');
 const matches=[...read('data/normalized/matches.json'),...serieB.matches];
 const raw=request=>request&&!request.error?JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,request.file)))):null;
 function totals(request){const d=raw(request);if(!d)return null;const stats=Object.fromEntries((d.splits?.categories||[]).flatMap(c=>c.stats||[]).filter(s=>Number.isFinite(s.value)).map(s=>[s.name,s.value]));const get=key=>stats[key]??null,minutes=get('minutes');return {appearances:get('appearances'),starts:get('starts'),substituteAppearances:get('subIns'),minutes,goals:get('totalGoals'),assists:get('goalAssists'),shots:get('totalShots'),shotsOnTarget:get('shotsOnTarget'),foulsCommitted:get('foulsCommitted'),foulsWon:get('foulsSuffered'),yellowCards:get('yellowCards'),secondYellowCards:get('secondYellow'),redCards:get('redCards'),per90:Object.fromEntries([['shots','totalShots'],['shotsOnTarget','shotsOnTarget'],['foulsCommitted','foulsCommitted'],['foulsWon','foulsSuffered'],['yellowCards','yellowCards']].map(([key,field])=>[key,minutes>0&&Number.isFinite(stats[field])?stats[field]*90/minutes:null]))};}
 return function build(fixture){
  const formation=fixture.formation||fixture.probableFormation;
  const ids=formation.teams.map(t=>t.teamId);
  const recentMatches=matches.filter(m=>m.status==='finished'&&m.date<fixture.match.date&&ids.some(id=>[m.homeTeam,m.awayTeam].includes(id))).map(m=>({id:m.id,date:m.date,season:m.season,competition:m.competition,competitionLabel:m.competition==='serie-b'?'Serie B':'Serie A',status:m.status,homeTeam:m.homeTeam,awayTeam:m.awayTeam,score:m.score,playerStats:m.playerStats}));
  return {recentMatches,teamNames:{...Object.fromEntries(read('data/normalized/teams.json').map(t=>[t.id,t.name])),...serieB.teamNames},teams:formation.teams.map(team=>{
   const localFile=path.join(root,`data/teams/${team.teamId}.json`),local=fs.existsSync(localFile)?read(`data/teams/${team.teamId}.json`).squad:[];
   const available=manifest.players.filter(p=>p.fixtureId===fixture.match.id&&p.teamId===team.teamId);
   const records=[...(team.playerRecords||[]),...(team.bench||[]).filter(p=>p.playerId)];
   const members=records.length?records.map(r=>{const m=available.find(p=>p.playerId===r.playerId);assert(m,'Statistiche identità mancante: '+r.playerId);return {...m,name:r.sourceName,shirtNumber:r.shirtNumber};}):available;
   assert(members.length>=11);
   const players=members.map(member=>{
    const historical=local.find(p=>p.id===member.playerId),priorRequest=manifest.requests.find(r=>r.id===member.playerId&&r.season===2025&&!r.error),currentRequest=manifest.requests.find(r=>r.id===member.playerId&&r.season===2026&&!r.error);
    const previous=historical?.previousSeason?.totals?.minutes>0?historical.previousSeason:{season:'2025/26',totals:totals(priorRequest)};
    const current=totals(currentRequest),observed=current?.minutes>0||previous?.totals?.minutes>0;
    const player={...historical,id:member.playerId,name:historical?.name||member.canonicalName,role:roles[member.position],identityAliases:[...new Set([...(historical?.identityAliases||[]),member.name,member.canonicalName])],providerIds:{...historical?.providerIds,espn:member.providerPlayerId},shirtNumber:member.shirtNumber,previousSeason:previous,currentSeasonStats:current,modelEvidenceAvailable:observed};
    const sample={playerId:player.id,appearances:current?.appearances??null,minutes:current?.minutes??null,minutesCoverage:current?.minutes!=null?current.appearances:0,foulsCommittedCoverage:current?.foulsCommitted!=null?current.appearances:0,foulsCommittedPer90:current?.per90?.foulsCommitted??null,yellowPer90:current?.per90?.yellowCards??null,disciplinaryCoverage:{status:current?.yellowCards!=null&&current?.minutes>0?'COMPLETE':'UNKNOWN'},coverageType:'SEASON_AGGREGATE',season:'2026/27'};
    return {...player,suppliedName:member.name,seasonalDisciplinarySample:sample,evidence:{identity:member,sources:[currentRequest,priorRequest].filter(Boolean)}};
   });
   const current=Object.fromEntries(players.map(p=>{const s=p.currentSeasonStats;return [p.id,s?{...s,foulsCommittedCoverage:s.foulsCommitted!=null?s.appearances:0,foulsWonCoverage:s.foulsWon!=null?s.appearances:0,shotsCoverage:s.shots!=null?s.appearances:0,shotsOnTargetCoverage:s.shotsOnTarget!=null?s.appearances:0,minutesSequence:[],starterSequence:[]}:null];}));
   const starterIds=team.playerIds||players.map(p=>p.id),starters=starterIds.map(id=>players.find(p=>p.id===id));assert.equal(starters.length,11);assert(starters.every(Boolean));
   return {teamId:team.teamId,team:{id:team.teamId,probableLineup:{...team,players:starters.map(p=>p.name)}},squad:{players},current};
  })};
 };
}
module.exports={context};
