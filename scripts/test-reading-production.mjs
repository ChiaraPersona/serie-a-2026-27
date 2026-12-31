import assert from 'node:assert/strict';
import fs from 'node:fs';
import {productionObservations,productionLists,recentProductionMarkup} from '../js/pages/reading-detail/recent-production.mjs';
import {readingSections} from '../js/pages/reading-detail/shell.mjs';
const fixture={id:'future',competition:'serie-a',season:'2026-27',homeTeam:'a',awayTeam:'b',date:'2027-01-02'};
const matches=Array.from({length:5},(_,i)=>({id:`m${i}`,competition:'serie-a',season:'2026-27',status:'finished',date:`2026-12-${20-i}`,matchday:16-i,homeTeam:'a',awayTeam:'b',playerStats:{home:[{playerId:'p',minutes:90,goals:1,assists:1,shots:4,shotsOnTarget:2,foulsCommitted:3}],away:[]}}));
const aux={matches:matches.map(m=>({matchId:m.id,playerStats:{home:[{playerId:'p',expectedGoals:.4,expectedAssists:.2,chancesCreated:2}],away:[]}}))};
const observed=productionObservations(fixture,matches,aux,aux);assert.equal(observed.length,1);assert.equal(observed[0].xg,2);assert.equal(observed[0].xa,1);assert.equal(observed[0].chancesCreated,10);assert.equal(observed[0].minutes,450,'Goals/assists in the last match cannot reset the production window');
const bad=structuredClone(aux);bad.matches[0].playerStats.home[0].expectedGoals=null;assert.equal(productionObservations(fixture,matches,aux,bad)[0].xg,null);
const missingChances=structuredClone(aux);missingChances.matches[0].playerStats.home[0].chancesCreated=null;assert.equal(productionObservations(fixture,matches,missingChances,aux)[0].chancesCreated,null);
const missing=structuredClone(matches);missing[0].playerStats.home=[];assert.equal(productionObservations(fixture,missing,aux,aux).length,0);
const absent=structuredClone(matches);absent[0].playerStats.home=[];absent[0].didNotPlay={home:[{playerId:'p'}]};assert.equal(productionObservations(fixture,absent,aux,aux)[0].appearances,4);
const later={...matches[0],id:'future-result',date:'2027-01-03'};assert.deepEqual(productionObservations(fixture,[...matches,later],aux,aux),observed);
assert.deepEqual(productionObservations({...fixture,date:null},matches,aux,aux),[]);
const evidence={lineups:[{side:{id:'a',name:'A'},status:'probable',players:[{id:'p',name:'Player'},{id:'bench',name:'Bench'}]}]};
const rows=[...observed,{...observed[0],playerId:'bench',xg:200},{...observed[0],playerId:'q',xg:5}];
assert.equal(productionLists({rows},evidence).goals[0].playerId,'bench');
evidence.lineups[0].players.pop();assert.deepEqual(productionLists({rows},evidence).goals.map(p=>p.playerId),['p'],'Only actual official/probable lineup IDs are eligible');
const rateEvidence={lineups:[{side:{id:'a',name:'A'},status:'probable',players:[{id:'p',name:'P'},{id:'q',name:'Q'},{id:'missing',name:'Missing'}]}]};
const rateRows=[{...observed[0],xg:2,xa:1,minutes:450},{...observed[0],playerId:'q',xg:1.5,xa:.8,minutes:270},{...observed[0],playerId:'missing',xg:null,xa:null}];
for(const key of ['goals','assists'])assert.deepEqual(productionLists({rows:rateRows},rateEvidence)[key].map(p=>p.playerId),['q','p']);
// Inclusive boundaries, continuity, missing values and no maximum list length.
const boundary={...observed[0],appearances:3,minutes:270,xg:.75,xa:.45,sot:3,sotAppearances:2,chancesCreated:5,chancesCreatedAppearances:3};
const select=row=>productionLists({rows:[row]},evidence);
assert.equal(select(boundary).goals.length,1);assert.equal(select(boundary).assists.length,1);
for(const change of [{minutes:269},{appearances:2},{xg:.749},{sot:2},{sotAppearances:1},{xg:null},{sot:null},{sotAppearances:null}])assert.equal(select({...boundary,...change}).goals.length,0,JSON.stringify(change));
for(const change of [{minutes:269},{appearances:2},{xa:.449},{chancesCreated:4},{chancesCreatedAppearances:2},{xa:null},{chancesCreated:null},{chancesCreatedAppearances:null}])assert.equal(select({...boundary,...change}).assists.length,0,JSON.stringify(change));
const many=Array.from({length:10},(_,i)=>({...boundary,playerId:`p${i}`}));
const manyEvidence={lineups:[{side:{id:'a',name:'A'},status:'official',players:many.map(p=>({id:p.playerId,name:p.playerId}))}]};
for(const key of ['goals','assists'])assert.equal(productionLists({rows:many},manyEvidence)[key].length,10);
const incompleteHtml=await recentProductionMarkup({competition:'serie-a',fixture},evidence,async()=>({fixtureId:fixture.id,competition:'serie-a',cutoffDate:fixture.date,rows:[{...boundary,xg:null,xa:null}]}));
assert.match(incompleteHtml,/Nessun profilo con produzione recente sufficiente/);assert.doesNotMatch(incompleteHtml,/data-production-player=/);
assert.equal(observed[0].sotAppearances,5);assert.equal(observed[0].chancesCreatedAppearances,5);
assert.equal(productionObservations(fixture,matches,missingChances,aux)[0].chancesCreatedAppearances,null);
const missingSot=structuredClone(matches);missingSot[0].playerStats.home[0].shotsOnTarget=null;
assert.equal(productionObservations(fixture,missingSot,aux,aux)[0].sotAppearances,null);
const noOfficial=structuredClone(evidence);noOfficial.lineups[0].status='reference';assert.equal(productionLists({rows},noOfficial).goals.length,0);
const html=await recentProductionMarkup({competition:'serie-a',fixture},evidence,async()=>({fixtureId:fixture.id,competition:'serie-a',cutoffDate:fixture.date,rows:observed}));
assert.match(html,/data-production-metric="xg">2/);assert.match(html,/Nessun requisito di ritardo/);assert.match(html,/data-production-metric="chancesCreated">10/);assert.doesNotMatch(html,/FotMob|sourceUrl|provider|data-market-link|data-personal-pick/);
assert.match(html,/data-production-metric="xgPer90">0,4/);
assert.match(html,/data-production-metric="chancesCreatedPer90">2/);
assert.match(html,/data-production-metric="sotPer90">2/);
for(const competition of ['champions','coppa-italia']){
 assert.equal(await recentProductionMarkup({competition,fixture},evidence,async()=>{throw Error('Must not fetch outside Serie A')}),'');
 assert(!readingSections({competition,forecasts:[]}).some(([key])=>key==='produzione'));
}
assert(readingSections({competition:'serie-a',forecasts:[]}).some(([key])=>key==='produzione'));
const source=JSON.parse(fs.readFileSync('data/normalized/matches.json','utf8')),byId=new Map(source.map(m=>[m.id,m]));
let fixtures=0;
for(const file of fs.readdirSync('data/generated/reading-production')){
 const data=JSON.parse(fs.readFileSync('data/generated/reading-production/'+file,'utf8')),f=byId.get(data.fixtureId);assert(f&&f.competition==='serie-a');assert.equal(data.cutoffDate,f.date||null);
 for(const p of data.rows){assert(p.appearances>=3&&p.appearances<=5&&p.minutes>=270);assert(p.evidence.every(e=>e.date<f.date&&byId.get(e.matchId).season===f.season));assert([f.homeTeam,f.awayTeam].includes(p.teamId));}
 fixtures++;
}
assert.equal(fixtures,380);
console.log('PASS production: 380 Serie A projections, no drought filter, exact IDs, cutoff, official/probable starters, N/D, no effect or fetch for Champions/Cup');
