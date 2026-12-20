import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {widgetFixture} from '../js/pages/reading-detail/live-result.mjs';
const require=createRequire(import.meta.url),{build,completedRounds}=require('./build-sofascore-widgets.cjs');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const before=fs.readFileSync('data/generated/sofascore-widget-fixtures.json','utf8');
const registry=build();
assert.equal(fs.readFileSync('data/generated/sofascore-widget-fixtures.json','utf8'),before,'Projection must reproduce exactly');
const canonical={'serie-a':read('data/normalized/matches.json'),champions:read('data/normalized/champions-league-2026-27.json').fixtures};
const events=new Set();let enabled=0,disabled=0;
for(const [competition,matches] of Object.entries(canonical)){
 assert.equal(registry.coverage[competition].matched,matches.length);
 for(const match of matches){
  const row=registry.fixtures[match.id];assert(row,match.id);
  assert(!events.has(row.eventId),'Duplicate event '+row.eventId);events.add(row.eventId);
  const round=matches.filter(m=>m.matchday===match.matchday);
  const eligible=!round.every(m=>m.status==='finished');
  assert.equal(row.enabled,eligible,match.id+' completed round');
  const model={competition,fixture:match,home:{name:row.homeName},away:{name:row.awayName}};
  assert.equal(!!widgetFixture(model,registry),eligible,match.id);
  assert.equal(widgetFixture({...model,home:model.away,away:model.home},registry),null,'Never reverse teams');
  assert.equal(widgetFixture({...model,competition:'coppa-italia'},registry),null,'Preserve other competitions');
  assert.equal(widgetFixture({...model,fixture:{...match,id:match.id+'-unknown'}},registry),null,'No guessed IDs');
  if(eligible)enabled++;else disabled++;
 }
}
const currentFinished=Object.entries(canonical).flatMap(([competition,matches])=>matches.filter(m=>m.status==='finished'&&registry.fixtures[m.id].enabled).map(m=>({competition,id:m.id})));
// Test the policy even between rounds, when no finished fixture belongs to an open round.
assert.deepEqual(completedRounds([{matchday:1,status:'finished'},{matchday:1,status:'finished'},{matchday:2,status:'finished'},{matchday:2,status:'scheduled'},{matchday:3,status:'postponed'}]),[1]);
const sample=registry.fixtures['genoa-udinese-2026-27-md-16'];
assert.equal(sample.eventId,16285130);
assert.equal(registry.fixtures['torino-cagliari-2026-27-md-16'].eventId,16285136);
const fake={competition:sample.competition,fixture:{id:'test',matchday:16},home:{name:sample.homeName},away:{name:sample.awayName}};
for(const invalid of [{...sample,url:'javascript:alert(1)'},{...sample,eventId:NaN},{...sample,url:sample.url.replace('16285130','1')}])assert.equal(widgetFixture(fake,{fixtures:{test:invalid}}),null);
console.log(JSON.stringify({fixtures:events.size,enabled,completedMatchdayFixtures:disabled,currentFinished:currentFinished.length}));
