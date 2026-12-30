import assert from 'node:assert/strict';
import fs from 'node:fs';
import {analyseDelays,delaysMarkup} from '../js/pages/betting-delays.mjs';
const fixture={id:'future',competition:'serie-a',season:'2026-27',homeTeam:'a',awayTeam:'b',date:'2027-01-02',matchday:17,status:'scheduled'};
const lineups=[{matchId:'future',teamId:'a',status:'probable',players:[{playerId:'p',currentName:'Player',lineupStatus:'starter'},{playerId:'reserve',lineupStatus:'reserve'}]}];
const matches=Array.from({length:5},(_,i)=>({id:`history-${i}`,competition:'serie-a',season:'2026-27',homeTeam:'a',awayTeam:'b',status:'finished',date:`2026-12-${20-i}`,matchday:16-i,resultCoverage:{bookings:'complete'},bookings:[],playerStats:{home:[{playerId:'p',minutes:90,goals:0,assists:0,shots:3,shotsOnTarget:1,expectedGoals:.2,foulsCommitted:2}]}}));
const run=ms=>analyseDelays({fixtures:[fixture],lineups,matches:ms});
let result=run(matches);assert.equal(result.evaluated,1);assert.equal(result.categories.goals[0].appearances,5);assert.equal(result.categories.goals[0].minutes,450);assert.equal(result.categories.goals[0].values.xg,1);assert.equal(result.categories.cards[0].values.fouls,10);assert.equal(result.categories.assists.length,0);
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
assert.doesNotMatch(html,/xG|Probabile titolare|Titolare ufficiale|Almeno 5|Dato atteso incompleto/);
assert.match(html,/Non segna da <strong>6<\/strong> presenze/);assert.match(html,/Ultimo gol: 31\/10\/2026/);assert.match(html,/Segnali nelle ultime 5 presenze/);
console.log('PASS Ritardi: complete droughts beyond five appearances, last-event dates, seasonal absence of events, incomplete history, UI removals; exact IDs, resets, missing data, cutoff, participation, substitutes and active-fixture scope');
