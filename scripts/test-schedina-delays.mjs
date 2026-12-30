import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyseDelays,delaysMarkup,refereeDelayContext,opponentXgContext} from '../js/pages/betting-delays.mjs';
const fixture={id:'future',competition:'serie-a',season:'2026-27',homeTeam:'a',awayTeam:'b',date:'2027-01-02',matchday:17,status:'scheduled'};
const lineups=[{matchId:'future',teamId:'a',status:'probable',players:[{playerId:'p',currentName:'Player',lineupStatus:'starter'},{playerId:'reserve',lineupStatus:'reserve'}]}];
const matches=Array.from({length:5},(_,i)=>({id:`history-${i}`,competition:'serie-a',season:'2026-27',homeTeam:'a',awayTeam:'b',status:'finished',date:`2026-12-${20-i}`,matchday:16-i,resultCoverage:{bookings:'complete'},bookings:[],playerStats:{home:[{playerId:'p',minutes:90,goals:0,assists:0,shots:3,shotsOnTarget:1,expectedGoals:.2,foulsCommitted:2}]}}));
const run=ms=>analyseDelays({fixtures:[fixture],lineups,matches:ms});
let result=run(matches);assert.equal(result.evaluated,1);assert.equal(result.categories.goals[0].appearances,5);assert.equal(result.categories.goals[0].minutes,450);assert.equal(result.categories.goals[0].values.xg,1);assert.equal(result.categories.cards[0].values.fouls,10);assert.equal('assists' in result.categories,false);
const changed=structuredClone(matches);changed[0].playerStats.home[0].goals=1;assert.equal(run(changed).categories.goals.length,0,'A recent goal resets the series');
changed[0].playerStats.home[0].goals=0;changed[0].playerStats.home[0].expectedGoals=null;assert.equal(run(changed).categories.goals[0].values.xg,null,'Missing xG is not zero');
changed[0].resultCoverage.bookings='partial';assert.equal(run(changed).categories.cards.length,0,'Incomplete bookings cannot establish zero');
const future=structuredClone(matches[0]);future.id='leak';future.date='2027-01-03';future.playerStats.home[0].shotsOnTarget=900;assert.deepEqual(run([...matches,future]),result,'Later data cannot affect the observation');
assert.equal(analyseDelays({fixtures:[{...fixture,status:'finished'}],lineups,matches}).categories.goals.length,0);
const gap=structuredClone(matches);gap[1].playerStats.home=[];assert.equal(run(gap).categories.goals.length,0,'Unknown participation interrupts the series');
const red=structuredClone(matches);red[0].bookings=[{playerId:'p',card:'redCard'}];assert.equal(run(red).categories.cards.length,0,'A red card resets the card series');
// The current signal window remains five appearances; the drought must go back to the event.
const extended=Array.from({length:9},(_,i)=>({...structuredClone(matches[0]),id:`long-${i}`,date:`2026-12-${20-i}`,matchday:9-i}));
extended[8].playerStats.home[0].goals=1;
const long=run(extended).categories.goals[0];assert.equal(long.appearances,5);assert.equal(long.minutes,450);assert.equal(long.drought.appearances,8);assert.equal(long.drought.status,'since-event');assert.equal(long.drought.lastEvent.date,'2026-12-12');
const unknown=structuredClone(extended);unknown[6].playerStats.home=[];const partial=run(unknown).categories.goals[0];assert.equal(partial.drought.appearances,null);assert.equal(partial.drought.status,'incomplete');
const missed=structuredClone(extended);missed[2].playerStats.home=[];missed[2].didNotPlay={home:[{playerId:'p'}]};assert.equal(run(missed).categories.goals[0].drought.appearances,7,'An absence cannot count as a scoreless appearance');
const season=structuredClone(extended);season[8].playerStats.home[0].goals=0;assert.equal(run(season).categories.goals[0].drought.status,'season');assert.equal(run(season).categories.goals[0].drought.appearances,9);
const generated=JSON.parse(fs.readFileSync('data/generated/schedina-ritardi-2026-27.json','utf8'));const source=JSON.parse(fs.readFileSync('data/normalized/matches.json','utf8'));const byId=new Map(source.map(m=>[m.id,m]));
for(const round of Object.values(generated.rounds))for(const rows of Object.values(round.categories))for(const p of rows){assert.equal(byId.get(p.matchId).status,'scheduled');assert(p.evidence.every(e=>e.date<byId.get(p.matchId).date));assert(p.appearances>=3);assert(p.minutes>=180);assert(!('odds' in p));assert(!('probability' in p));}
const goals=generated.rounds['17'].categories.goals;
for(const [id,count,date] of [['diego-moreira',6,'2026-10-31'],['nicola-zalewski',7,'2026-10-29'],['alex-jimenez',8,'2026-10-25']]){
 const p=goals.find(p=>p.playerId===id);assert(p);assert.equal(p.drought.appearances,count);assert.equal(p.drought.lastEvent.date,date);assert.equal(p.drought.evidence.length,count);
}
const html=delaysMarkup(generated.rounds['17'],{esc:s=>s,hero:()=>'<section><h1>Ritardi</h1></section>'});
assert.doesNotMatch(html,/assist|xA|Passaggi chiave|xG nel periodo|Probabile titolare|Titolare ufficiale|Almeno 5|Dato atteso incompleto/);
assert.match(html,/Non segna da <strong>6<\/strong> presenze/);assert.match(html,/Ultimo gol: 31\/10\/2026/);assert.match(html,/Segnali nelle ultime 5 presenze/);
console.log('PASS Ritardi: complete droughts beyond five appearances, last-event dates, seasonal absence of events, incomplete history, UI removals; exact IDs, resets, missing data, cutoff, participation, substitutes and active-fixture scope');

const refFixture={...fixture,refereeAssignment:{referee:{name:'Arbitro A',slug:'referee-a'}}};
const refRows=[0,2,4,6,8].map((yellowCards,i)=>({id:`ref-${i}`,date:`2026-12-${20-i}`,yellowCards}));
const refEntry={fixtureId:fixture.id,competition:fixture.competition,refereeId:'referee-a',cutoffDate:fixture.date,rows:refRows};
const refContext=rows=>refereeDelayContext(refFixture,{fixtures:[{...refEntry,rows}]});
assert.equal(refContext(refRows).yellowCardsAverage,4);assert.equal(refContext(refRows).name,'Arbitro A');
assert.equal(refContext(refRows.map(r=>({...r,yellowCards:0}))).yellowCardsAverage,0,'Zero is a known value');
assert.equal(refContext(refRows.slice(0,4)).yellowCardsAverage,null,'A sample smaller than five is not the last-five mean');
assert.equal(refContext(refRows.map((r,i)=>i===0?{...r,yellowCards:null}:r)).yellowCardsAverage,null);
assert.equal(refContext(refRows.map((r,i)=>i===0?{...r,disputedMetrics:['yellowCards']}:r)).yellowCardsAverage,null);
assert.equal(refContext([...refRows,{id:'future-ref',date:'2027-01-03',yellowCards:1000}]).yellowCardsAverage,4);
assert.equal(refContext([...refRows,refRows[0]]).sampleSize,5,'Repeated observations do not inflate the sample');
assert.equal(refereeDelayContext(refFixture,{fixtures:[{...refEntry,refereeId:'someone-else'}]}).yellowCardsAverage,null,'A different referee cannot supply the mean');
assert.equal(refereeDelayContext(refFixture,{fixtures:[{...refEntry,cutoffDate:'2027-01-01'}]}).yellowCardsAverage,null);
const xgMatches=[
 {id:'xg-away',date:'2026-12-01',competition:'serie-a',season:fixture.season,status:'finished',homeTeam:'b',awayTeam:'a',teamStats:{home:{expectedGoals:99},away:{expectedGoals:1.2}}},
 {id:'xg-home',date:'2026-12-02',competition:'serie-a',season:fixture.season,status:'finished',homeTeam:'a',awayTeam:'b',teamStats:{home:{expectedGoals:0},away:{expectedGoals:99}}},
 {id:'xg-missing',date:'2026-12-03',competition:'serie-a',season:fixture.season,status:'finished',homeTeam:'b',awayTeam:'a',teamStats:{away:{expectedGoals:null}}}
];
const xg=opponentXgContext(fixture,'a',xgMatches,[{id:'b',name:'Squadra B'}]);
assert.equal(xg.teamId,'b');assert.equal(xg.name,'Squadra B');assert.equal(xg.total,1.2);assert.equal(xg.average,.6);assert.equal(xg.coveredMatches,2);assert.equal(xg.playedMatches,3);
const excluded=[{...xgMatches[0],date:'2027-01-03'},{...xgMatches[0],competition:'champions'},{...xgMatches[0],season:'2025-26'},{...xgMatches[0],status:'live'}];
assert.deepEqual(opponentXgContext(fixture,'a',[...xgMatches,...excluded],[{id:'b',name:'Squadra B'}]),xg);
assert.equal(opponentXgContext(fixture,'a',[]).total,null);assert.equal(opponentXgContext(fixture,'a',xgMatches.slice(1,2)).total,0);
assert.equal(goals.find(p=>p.playerId==='diego-moreira').opponentXg.teamId,'monza');assert.equal(goals[0].opponentXg.coveredMatches,16);assert.equal(goals[0].opponentXg.playedMatches,16);
const referee=generated.rounds['17'].categories.cards.find(p=>p.playerId==='youssef-maleh').referee;
assert.equal(referee.name,'Daniele Doveri');assert.equal(referee.yellowCardsAverage,3.8);assert.equal(referee.knownMatches,5);
assert.match(html,/Avversaria · Monza/);assert.match(html,/16 gare su 16/);assert.doesNotMatch(html,/campione parziale/);assert.match(html,/Daniele Doveri/);assert.match(html,/gialli \/ gara/);
console.log('PASS contextual data: referee identity and last-five cutoff, disputed/missing/zero values, opponent home-away xG and explicit coverage');

for(const p of goals){assert.equal(p.opponentXg.coveredMatches,16);assert.equal(p.opponentXg.playedMatches,16);assert(p.opponentXg.evidence.every(e=>typeof e.xgAgainst==='number'));}

assert.doesNotMatch(html,/delay-reading|Ha trovato la porta senza segnare nel periodo osservato|Ha commesso falli senza ricevere cartellini nel periodo osservato/);

const withGoals=xgMatches.map((m,i)=>({...m,score:i===0?{home:20,away:2}:i===1?{home:0,away:30}:{home:99,away:99}}));
const paired=opponentXgContext(fixture,'a',withGoals);
assert.equal(paired.goalsTotal,2);assert.equal(paired.goalsAverage,1);assert.equal(paired.goalsCoveredMatches,2,'Goals use the same two matches with known xG, not all three played matches');
assert.equal(opponentXgContext(fixture,'a',withGoals.slice(1,2)).goalsTotal,0);
const missingScore=structuredClone(withGoals);delete missingScore[0].score;assert.equal(opponentXgContext(fixture,'a',missingScore).goalsTotal,null);assert.equal(opponentXgContext(fixture,'a',missingScore).goalsAverage,null);
const invalidScore=structuredClone(withGoals);invalidScore[0].score.away=-1;assert.equal(opponentXgContext(fixture,'a',invalidScore).goalsTotal,null);
const expectedGoalsAgainst={monza:31,udinese:33,lazio:15,parma:30,inter:25,lecce:33};
for(const p of goals){assert.equal(p.opponentXg.goalsTotal,expectedGoalsAgainst[p.opponentXg.teamId]);assert.equal(p.opponentXg.goalsAverage,p.opponentXg.goalsTotal/16);assert.equal(p.opponentXg.goalsCoveredMatches,16);}
assert.match(html,/Confronto xG e gol subiti sullo stesso campione/);
console.log('PASS paired xG/goals: same sample, correct conceding side, complete scores, known zero and missing scores kept distinct');
