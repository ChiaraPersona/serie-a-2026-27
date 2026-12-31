'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {normalizeSnapshot}=require('./import-serie-a-assist-observations.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const source=read('data/sources/serie-a-assist-observations-2026-27.json');
const identities=read(source.identityRegistry),canonical=read('data/normalized/matches.json'),byId=new Map(canonical.map(m=>[m.id,m]));
const registry=new Map(),reverse=new Set();
for(const p of identities.players){const key=p.teamId+'|'+p.providerPlayerId,rev=p.teamId+'|'+p.playerId;assert(!registry.has(key)&&!reverse.has(rev));registry.set(key,p);reverse.add(rev);}
assert.equal(source.matches.length,160);assert.equal(identities.players.length,518);assert.equal(identities.unresolved.length,2);
let known=0,missing=0,disputed=0,rows=0;
for(const m of source.matches){
 const fixture=byId.get(m.matchId);assert(fixture&&fixture.status==='finished');assert.equal(m.date,fixture.date);
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.source.rawFile)));
 assert.deepEqual(normalizeSnapshot({...raw,fixture,identities,rawFile:m.source.rawFile}),m,'Canonical snapshot must reproduce from saved original');
 for(const side of ['home','away'])for(const p of m.playerStats[side]){
  rows++;assert(registry.has(fixture[side+'Team']+'|'+p.providerPlayerId));
  assert.equal(registry.get(fixture[side+'Team']+'|'+p.providerPlayerId).playerId,p.playerId);
  if(p.expectedAssists===null)missing++;else{known++;assert(p.expectedAssists>=0);}
  if(p.disputedMetrics?.includes('assists')){disputed++;assert.equal(p.assists,null);assert.notEqual(p.assistDispute.canonical,p.assistDispute.observed);}
 }
}
assert.equal(rows,5070);assert(known>0&&missing>0);assert.equal(disputed,2);
const m=source.matches[0],raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(m.source.rawFile))),fixture=byId.get(m.matchId);
assert.throws(()=>normalizeSnapshot({...raw,fixture:{...fixture,homeTeam:'wrong-team'},identities,rawFile:m.source.rawFile}),/team identity/);
assert.throws(()=>normalizeSnapshot({...raw,fixture:{...fixture,date:'2027-01-01'},identities,rawFile:m.source.rawFile}),/Different date/);
assert.throws(()=>normalizeSnapshot({...raw,fixture:{...fixture,score:{home:999,away:999}},identities,rawFile:m.source.rawFile}),/Different score/);
const bad=structuredClone(identities),pid=m.playerStats.home[0].providerPlayerId;bad.players.find(p=>p.teamId===fixture.homeTeam&&p.providerPlayerId===pid).providerName='Different person';
assert.throws(()=>normalizeSnapshot({...raw,fixture,identities:bad,rawFile:m.source.rawFile}),/identity review/);
console.log(JSON.stringify({pass:true,fixtures:160,verifiedIdentities:518,unresolvedIdentities:2,appearances:rows,knownXa:known,missingXa:missing,disputedAssists:disputed,rawReplay:true,wrongIdentityDateScoreRejected:true}));
