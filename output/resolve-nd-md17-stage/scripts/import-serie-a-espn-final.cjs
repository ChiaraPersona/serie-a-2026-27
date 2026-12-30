'use strict';
// Observed public reports only. Missing metrics remain null.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {normalizeEvent,eventCounts}=require('../js/pages/disciplinary.mjs');
const map=stats=>Object.fromEntries((stats||[]).map(s=>[s.name,Number(s.value??s.displayValue)]));
function verifyNoWoodwork(d){
 const commentary=d.commentary||[],shots=commentary.filter(e=>/^(Attempt (?:missed|saved|blocked)\.|Goal!|Penalty saved\.|Penalty missed[.!])/.test(e.text));
 assert(commentary.some(e=>/^First Half begins/.test(e.text))&&commentary.some(e=>/^First Half ends/.test(e.text))&&commentary.some(e=>/^Second Half begins/.test(e.text))&&commentary.some(e=>/^Second Half ends/.test(e.text)),'Incomplete commentary');
 assert(!commentary.some(e=>/\b(?:hits? (?:the )?(?:left |right )?post|hits? (?:the )?(?:crossbar|bar)|woodwork|off (?:the )?(?:post|crossbar))\b/i.test(e.text)),'Woodwork event requires individual attribution');
 const expected=d.boxscore.teams.reduce((n,t)=>n+map(t.statistics).totalShots,0);
 assert.equal(shots.length,expected,'Every shot must be accounted for before assigning zero woodwork');
 return {status:'verified-zero',method:'complete-commentary-all-shots-reconciled',shotEvents:shots.length,teamShots:expected,periodsComplete:true};
}
exports.verifyNoWoodwork=verifyNoWoodwork;
exports.importFinal=({config,resolve,teamsBefore})=>{
 const d=JSON.parse(fs.readFileSync('tmp/'+config.file,'utf8')),c=d.header.competitions[0];assert(c.status.type.completed);
 const unresolved=[],refs=new Map(),rows={},teamStats={},formations={},didNotPlay={};
 const aliases={'Rafael Obrador':'Rafel Obrador','Sulemana':'Sulemana I.'};
 for(const side of ['home','away']){
  const team=config[side].slug,r=d.rosters.find(r=>r.homeAway===side);assert(r);
  for(const p of r.roster){const name=p.athlete.fullName,id=resolve(team,aliases[name]||name);if(!id)unresolved.push({team,player:name,providerPlayerId:p.athlete.id,appeared:p.starter||p.subbedIn});refs.set(p.athlete.id,{playerId:id,player:id?teamsBefore[team+'.json'].squad.find(s=>s.id===id)?.name||name:name,team});}
 }
 const minute=e=>{const m=String(e.clock?.displayValue||'').match(/^(\d+)(?:'?[+](\d+))?/);return m?Number(m[1])+(Number(m[2])||0):null;};
 const scorers=[],bookings=[],substitutions=[];
 for(const e of d.keyEvents||[]){const type=e.type?.type,parts=(e.participants||[]).map(p=>refs.get(p.athlete.id)),p=parts[0];if(!p)continue;
  const base={...p,minute:minute(e)};
  if(e.scoringPlay)scorers.push({...base,assist:parts[1]?.player||null,assistPlayerId:parts[1]?.playerId||null,ownGoal:type==='own-goal',penalty:type==='penalty---scored'});
  if(/^(yellow-card|red-card|yellow-red-card|second-yellow-card)$/.test(type))bookings.push({...base,card:type==='yellow-card'?'yellow':type==='red-card'?((d.commentary||[]).some(c=>minute(c)===minute(e)&&c.text?.startsWith('Second yellow card to '+p.player))?'yellowRedCard':'redCard'):'yellowRedCard',sourceEventType:type,period:e.period?.number===1?'firstHalf':e.period?.number===2?'secondHalf':'unknown',sourceClock:e.clock,source:{provider:'ESPN',url:config.url},postMatchEvent:false});
  if(type==='substitution')substitutions.push({team:p.team,minute:minute(e),playerIn:p.player,playerInId:p.playerId,playerOut:parts[1]?.player||null,playerOutId:parts[1]?.playerId||null});
 }
 for(const side of ['home','away']){
  const team=config[side].slug,r=d.rosters.find(r=>r.homeAway===side),s=map(d.boxscore.teams.find(t=>t.homeAway===side).statistics);
  formations[side]=r.formation;teamStats[side]=Object.fromEntries(Object.entries({shots:'totalShots',shotsOnTarget:'shotsOnTarget',fouls:'foulsCommitted',corners:'wonCorners',possessionPct:'possessionPct',yellowCards:'yellowCards',redCards:'redCards',offsides:'offsides',saves:'saves',passes:'totalPasses',accuratePasses:'accuratePasses',hitWoodwork:'hitWoodwork',expectedGoals:'expectedGoals'}).map(([k,v])=>[k,s[v]??null]));
  rows[side]=r.roster.filter(p=>map(p.stats).appearances===1).map(p=>{const stats=map(p.stats),ref=refs.get(p.athlete.id),out=substitutions.find(e=>ref.playerId?e.playerOutId===ref.playerId:e.team===team&&e.playerOut===ref.player),ins=substitutions.find(e=>ref.playerId?e.playerInId===ref.playerId:e.team===team&&e.playerIn===ref.player);const end=out?Math.min(90,out.minute):90,start=p.starter?0:ins?Math.min(90,ins.minute):null;return {...ref,starter:!!p.starter,minutes:start===null?null:end-start,minutesStatus:'estimated-regulation-time',rating:null,goals:stats.totalGoals??null,assists:stats.goalAssists??null,shots:stats.totalShots??null,shotsOnTarget:stats.shotsOnTarget??null,foulsCommitted:stats.foulsCommitted??null,foulsWon:stats.foulsSuffered??null,expectedGoals:null,saves:stats.saves??null,hitWoodwork:null};});
  assert.equal(rows[side].filter(p=>p.starter).length,11);
  for(const [pf,tf]of [['shots','shots'],['shotsOnTarget','shotsOnTarget'],['foulsCommitted','fouls']]){assert(rows[side].every(p=>Number.isFinite(p[pf])));assert.equal(rows[side].reduce((n,p)=>n+p[pf],0),teamStats[side][tf],team+' '+pf);}
  didNotPlay[side]=r.roster.filter(p=>map(p.stats).appearances===0).map(p=>refs.get(p.athlete.id));
 }
 const score=side=>Number(c.competitors.find(t=>t.homeAway===side).score),half=side=>{const v=c.competitors.find(t=>t.homeAway===side).linescores?.[0]?.displayValue;return v==null?null:Number(v);};
 const result={matchId:config.matchId,status:'finished',score:{home:score('home'),away:score('away')},halfTimeScore:{home:half('home'),away:half('away')},formations,scorers,bookings,substitutions,didNotPlay,teamStats,playerStats:rows,sourceUrl:config.url,attendance:d.gameInfo?.attendance??null,mvp:null,coverage:{teamStats:'partial',playerStats:'partial',participation:'available',bookings:'complete',substitutions:'complete',teamMarketSubjects:'canonical',note:'Referto finale disponibile. Minuti stimati sui 90 regolamentari; xG, valutazioni e pali/traverse non disponibili. Nessuna liquidazione certificata.'}};
 const context={...result,homeTeam:config.home.slug,awayTeam:config.away.slug};for(let i=0;i<bookings.length;i++)bookings[i]=normalizeEvent(bookings[i],context);
 for(const side of ['home','away']){const counts=eventCounts(context,config[side].slug);Object.assign(teamStats[side],counts.value,{disciplinaryAggregation:counts});}
 const woodworkEvents=(d.commentary||[]).filter(e=>e.play?.type?.type==='shot-hit-woodwork');
 let woodworkVerification;
 if(!woodworkEvents.length)woodworkVerification=verifyNoWoodwork(d);
 else {
  const check=structuredClone(d);
  // Count each recorded woodwork shot exactly once in the complete shot ledger.
  for(const e of check.commentary)if(e.play?.type?.type==='shot-hit-woodwork')e.text='Attempt missed.';
  woodworkVerification={...verifyNoWoodwork(check),status:'verified-attributed',woodworkEvents:woodworkEvents.length};
 }
 for(const side of ['home','away']){teamStats[side].hitWoodwork=0;for(const p of rows[side])p.hitWoodwork=0;}
 for(const e of woodworkEvents){
  const providerTeam=d.boxscore.teams.find(t=>t.team.displayName===e.play.team?.displayName);assert(providerTeam,'Unknown woodwork team');
  const side=providerTeam.homeAway,team=config[side].slug,name=e.play.participants?.[0]?.athlete?.displayName;
  const id=resolve(team,name),player=rows[side].find(p=>id&&p.playerId===id);assert(player,'Unresolved woodwork player: '+name);
  player.hitWoodwork++;teamStats[side].hitWoodwork++;
 }
 result.coverage.woodworkVerification=woodworkVerification;
 result.coverage.note='Referto finale disponibile, inclusi pali/traverse verificati con cronaca completa e totale dei tiri riconciliato. Minuti stimati sui 90 regolamentari; xG e valutazioni non disponibili. Nessuna liquidazione certificata.';
 return {result,overlay:[config.url,config.home.abbr,rows.home.map(p=>[p.player,p.shots,p.shotsOnTarget,p.foulsCommitted,p.foulsWon]),config.away.abbr,rows.away.map(p=>[p.player,p.shots,p.shotsOnTarget,p.foulsCommitted,p.foulsWon])],unresolved};
};
