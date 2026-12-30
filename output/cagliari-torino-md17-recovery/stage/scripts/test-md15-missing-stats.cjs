'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const report=read('output/md15-nd-recovery-2026-12-15/report.json');
for(const [p,h]of Object.entries(report.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),h,p);
const source=read('data/sources/match-results-2026-27.json'),normal=read('data/normalized/matches.json'),projection=read('data/generated/matches/md15.json');
let appearances=0;
for(const m of normal.filter(m=>m.matchday===15)){
 const s=source.matches.find(s=>s.matchId===m.id),p=projection.find(p=>p.id===m.id);
 assert.deepEqual(m.playerStats,s.playerStats,m.id+' canonical');assert.deepEqual(m.playerStats,p.playerStats,m.id+' projection');assert.deepEqual(m.teamStats,s.teamStats);
 for(const side of ['home','away']){const rows=m.playerStats[side];assert.equal(rows.filter(p=>p.starter).length,11);assert(rows.every(p=>p.playerId));appearances+=rows.length;for(const [pf,tf]of [['shots','shots'],['shotsOnTarget','shotsOnTarget'],['foulsCommitted','fouls']])assert.equal(rows.reduce((n,p)=>n+p[pf],0),m.teamStats[side][tf]);}
}
assert.equal(appearances,314);assert.equal(report.conflicts.length,0);
const authenticated=read('data/sources/statmuse-md15-authenticated-xg-2026-12-15.json');
for(const m of normal.filter(m=>m.matchday===15))for(const side of ['home','away'])assert(m.playerStats[side].every(p=>Number.isFinite(p.expectedGoals)&&Number.isFinite(p.rating)),m.id+' missing xG/rating');
for(const fixture of authenticated.fixtures){const m=normal.find(m=>m.id===fixture.matchId),side=m.homeTeam===fixture.teamId?'home':'away';for(const [id,,rating,goals,assists,sot,xg]of fixture.rows){const p=m.playerStats[side].find(p=>p.playerId===id);assert.deepEqual([p.rating,p.goals,p.assists,p.shotsOnTarget,p.expectedGoals],[rating,goals,assists,sot,xg]);}}
for(const [matchId,team,id,,xg]of authenticated.goalkeepers.rows){const m=normal.find(m=>m.id===matchId),p=m.playerStats[m.homeTeam===team?'home':'away'].find(p=>p.playerId===id);assert.equal(p.expectedGoals,xg);assert.equal(p.expectedGoalsEvidence.field,'Goalkeeper game log / xG (explicit observed zero)');}
const inter=normal.find(m=>m.id==='inter-torino-2026-27-md-15');assert.equal(inter.teamStats.away.secondYellowCards,1);assert.equal(inter.teamStats.away.straightRedCards,0);
console.log('PASS MD15: 314 identities, canonical/public statistics, reconciled totals, second yellow, frozen forecasts and quotes');
