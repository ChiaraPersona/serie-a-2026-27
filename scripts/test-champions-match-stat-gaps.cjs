'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {integrate}=require('./integrate-champions-match-stat-gaps.cjs');
const read=p=>JSON.parse(fs.readFileSync(p));
const source=read('data/sources/champions-pilot-match-stats-2025-27.json');
const base=`output/champions-data-refresh-${source.asOf}/nd-integration/before/`;
const oldCalendar=read(base+'data/normalized/champions-league-2026-27.json'),calendar=read('data/normalized/champions-league-2026-27.json');
let preserved=0,filled=0;
function existingValues(before,after){
 for(const [key,value]of Object.entries(before||{})){
  if(value!==null&&typeof value==='object')existingValues(value,after?.[key]);
  else if(value!=null){assert.deepEqual(after?.[key],value,key);preserved++;}
 }
}
for(let day=1;day<=5;day++){
 const file=`data/sources/champions-results-md${String(day).padStart(2,'0')}-2026-27.json`,before=read(base+file),after=read(file);
 assert.deepEqual(Object.keys(after),Object.keys(before));
 for(const old of before.fixtures){
  const actual=after.fixtures.find(f=>f.fixtureId===old.fixtureId);assert(actual);
  existingValues(old,actual);
  const f=calendar.fixtures.find(f=>f.id===old.fixtureId);assert.deepEqual(f.matchReport,actual);
  const record=actual.statisticIntegrations.at(-1),match=source.matches.find(m=>m.season==='2026-27'&&m.league==='uefa.champions'&&m.eventId===record.eventId);
  assert(match);filled+=record.fields.length;
  const duplicate=structuredClone(actual);assert.deepEqual(integrate(duplicate,f,match,source.teams),[]);assert.deepEqual(duplicate,actual);
  assert.throws(()=>integrate(structuredClone(actual),f,{...match,date:'1900-01-01'},source.teams));
  assert.throws(()=>integrate(structuredClone(actual),f,{...match,home:{...match.home,providerTeamId:'invalid'}},source.teams));
 }
}
for(const prior of oldCalendar.fixtures){const actual=calendar.fixtures.find(f=>f.id===prior.id);assert.deepEqual({...actual,matchReport:null},{...prior,matchReport:null});}
assert(filled>0);
console.log(JSON.stringify({status:'PASS',fixtures:90,preservedValues:preserved,integratedValues:filled,checks:['existing values and selections preserved','exact team/date/score identity','idempotent integration','unrelated fixture fields preserved']}));
