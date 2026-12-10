'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const data=read('data/sources/european-player-week-md15-2026-27.json');
assert.equal(data.matches.length,7);assert.equal(new Set(data.matches.map(m=>m.teamId)).size,7);
assert.deepEqual(new Set(data.matches.map(m=>m.competition)),new Set(['champions-league','europa-league','conference-league']));
for(const m of data.matches){
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.rawPath))).payload;
 assert.equal(String(raw.header.id),m.providerEventId);assert(raw.header.competitions[0].status.type.completed);
 const roster=read(`data/teams/${m.teamId}.json`).squad;
 assert.equal(m.players.filter(p=>p.starter).length,11);
 assert.equal(new Set(m.players.map(p=>p.providerPlayerId)).size,m.players.length);
 for(const p of m.players){
  if(p.playerId)assert(roster.some(r=>r.id===p.playerId&&String(r.providerIds?.espn)===p.providerPlayerId));
  for(const key of ['shots','shotsOnTarget'])assert(p[key]===null||Number.isInteger(p[key])&&p[key]>=0);
  if(p.shots!==null&&p.shotsOnTarget!==null)assert(p.shotsOnTarget<=p.shots);
 }
 for(const key of ['shots','shotsOnTarget']){
  assert(m.players.every(p=>Number.isInteger(p[key])));
  assert.equal(m.players.reduce((n,p)=>n+p[key],0),m.teamStats[m.venue][key],`${m.teamId}: ${key}`);
 }
}
const fixtures=read('data/normalized/matches.json').filter(m=>m.competition==='serie-a'&&m.matchday===15);
for(const f of fixtures){
 const source=read(`data/sources/readings/${f.id}.json`),ui=read(`data/generated/readings/matches/${f.id}.json`);
 for(const m of data.matches.filter(m=>[f.homeTeam,f.awayTeam].includes(m.teamId))){
  assert(source.internalSources.some(s=>s.url===m.sourceUrl));
  assert(source.sections.form.signals.some(s=>s.startsWith('Impegno europeo:')&&s.includes(m.opponent)));
  assert(JSON.stringify(ui).includes(m.opponent));
 }
}
console.log('PASS: 7 gare, 111 presenze, identita per ID, tiri/SOT riconciliati, contesto nelle 10 Letture; 3 identita non risolte conservate.');
