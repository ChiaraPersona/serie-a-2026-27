'use strict';
const assert=require('node:assert/strict');
const {normalizePlayerName}=require('../player-identity');
const {attackingCoordinates,zoneFor}=require('./normalize.cjs');
const isShot=e=>/^(Attempt (?:missed|saved|blocked)\.|Goal!|Own Goal|Penalty saved\.|Penalty missed[.!])/.test(e.text||'')||['shot-hit-woodwork','own-goal'].includes(e.play?.type?.type);
function normalizeEspnMatch({raw,result,fixture,rosters,identities}){
 const competition=raw.header.competitions[0],events=[],excluded=[],sides=['home','away'];
 assert(competition.status.type.completed,'ESPN match is not final');
 const teamNames=new Map(),actors=new Map();
 for(const side of sides){
  const team=fixture[side+'Team'],roster=raw.rosters.find(r=>r.homeAway===side);
  assert(roster,'Missing ESPN roster');
  const participant=competition.competitors.find(c=>c.homeAway===side);
  assert.equal(String(roster.team.id),String(participant.team.id));
  teamNames.set(roster.team.displayName,team);
  for(const entry of roster.roster){
   const athlete=entry.athlete;
   const exact=(rosters[team]?.squad||[]).filter(p=>String(p.providerIds?.espn)===String(athlete.id));
   assert(exact.length<=1,'Ambiguous ESPN player ID');
   const identity=exact[0]||identities.resolve(team,athlete.fullName);
   const id=identity?.id||identity?.playerId||null;
   for(const name of [athlete.fullName,athlete.displayName,athlete.shortName].filter(Boolean)){
    const key=team+':'+normalizePlayerName(name),previous=actors.get(key);
    assert(!previous||previous.playerId===id,'Ambiguous ESPN player name');
    actors.set(key,{playerId:id,playerName:identity?.name||identity?.canonicalName||null,providerPlayerId:String(athlete.id)});
   }
  }
 }
 for(const entry of raw.commentary.filter(isShot)){
  const play=entry.play||{},providerTeamId=teamNames.get(play.team?.displayName);
  const ownGoal=play.type?.type==='own-goal',isGoal=ownGoal||entry.text.startsWith('Goal!');
  // For own goals ESPN identifies the beneficiary, rather than the defender.
  const teamId=ownGoal&&providerTeamId?(providerTeamId===fixture.homeTeam?fixture.awayTeam:fixture.homeTeam):providerTeamId;
  const side=teamId===fixture.homeTeam?'home':'away';
  const name=play.participants?.[0]?.athlete?.displayName||null;
  const actor=actors.get(teamId+':'+normalizePlayerName(name||''));
  const clockValue=entry.time?.value??play.clock?.value;
  const clockLabel=play.clock?.displayValue??entry.time?.displayValue??'';
  const parts=/^(\d+)'?(?:\+(\d+))?/.exec(clockLabel);
  const canonicalMinute=parts?Number(parts[1])+Number(parts[2]||0):null;
  const canonical=(result.scorers||[]).filter(s=>actor?.playerId&&s.playerId===actor.playerId&&s.team===teamId&&!!s.ownGoal===ownGoal&&s.minute===canonicalMinute);
  // ESPN x is distance towards the attacking goal for both teams and halves.
  // The lateral axis reverses after half-time; restore the archive's fixed axis.
  const x=play.fieldPositionX,y=play.fieldPositionY;
  const valid=Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=100&&y>=0&&y<=100&&[1,2].includes(play.period?.number);
  const originalCoordinates=valid?{x:(providerTeamId===fixture.homeTeam?x:100-x)*100,y:(play.period.number===2?100-y:y)*60}:null;
  const position=attackingCoordinates(originalCoordinates,side==='home');
  const type=isGoal?'goal':play.type?.type==='shot-on-target'?'shotSaved':'shotMissed';
  events.push({id:`${fixture.id}:espn:${play.id||entry.sequence}`,fixtureId:fixture.id,teamId:teamId||null,
   scoringTeamId:isGoal?(ownGoal?fixture[side==='home'?'awayTeam':'homeTeam']:teamId):null,
   playerId:actor?.playerId||null,playerName:actor?.playerName||null,providerPlayerId:actor?.providerPlayerId||null,providerPlayerName:name,
   type,isGoal,ownGoal,penalty:play.type?.type?.startsWith('penalty---')||false,phase:play.type?.type?.startsWith('penalty---')?'penalty':'unspecified',
   clock:{minute:Number.isFinite(clockValue)?Math.floor(clockValue/60):null,second:Number.isFinite(clockValue)?clockValue%60:null,displayMinute:canonicalMinute},
   period:play.period?.number===1?'firstHalf':play.period?.number===2?'secondHalf':'unknown',
   canonicalMinute:isGoal&&canonical.length===1?canonicalMinute:null,
   goalStatus:!isGoal?null:canonical.length===1?'reconciled':actor?.playerId?'canonical-scorer-conflict':'unresolved-player',
   originalCoordinates,position,zone:zoneFor(position),xg:null,
   usable:!!teamId&&!!position&&(!isGoal||canonical.length===1)});
 }
 assert.equal(new Set(events.map(e=>e.id)).size,events.length,'Duplicate ESPN shots');
 const checked=sides.map(side=>{
  const teamId=fixture[side+'Team'],box=raw.boxscore.teams.find(t=>t.homeAway===side);
  const total=box.statistics.find(s=>s.name==='totalShots');
  const expectedShots=total?Number(total.value??total.displayValue):null,shots=events.filter(e=>e.teamId===teamId&&!e.ownGoal);
  const goals=events.filter(e=>e.isGoal&&e.scoringTeamId===teamId),canonicalShots=result.teamStats?.[side]?.shots??null;
  return {teamId,expectedShots,canonicalShots,shotEvents:shots.length,coordinateShots:shots.filter(e=>e.position).length,usableShots:shots.filter(e=>e.usable).length,
   expectedGoals:result.score[side],goalEvents:goals.length,shotsReconciled:expectedShots===shots.length&&canonicalShots===expectedShots,goalsReconciled:goals.length===result.score[side]};
 });
 const scoreMatches=sides.every(side=>Number(competition.competitors.find(t=>t.homeAway===side).score)===result.score[side]);
 const dateMatches=competition.date.slice(0,10)===fixture.date;
 const seasonMatches=raw.header.season?.year===2026&&raw.header.league?.slug==='ita.1';
 return {fixtureId:fixture.id,date:fixture.date,homeTeam:fixture.homeTeam,awayTeam:fixture.awayTeam,
  usable:scoreMatches&&dateMatches&&seasonMatches&&checked.every(s=>s.shotsReconciled&&s.goalsReconciled),scoreMatches,dateMatches,seasonMatches,sides:checked,events,excluded};
}
module.exports={normalizeEspnMatch,isShot};
