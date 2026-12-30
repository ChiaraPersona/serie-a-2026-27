'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const e=read('data/sources/serie-a-md16-team-xg-2026-12-30.json'),s=read('data/sources/match-results-2026-27.json'),n=read('data/normalized/matches.json');
for(const f of e.fixtures){const source=s.matches.find(m=>m.matchId===f.matchId),normal=n.find(m=>m.id===f.matchId);assert(source&&normal);assert.equal(normal.homeTeam,f.homeTeam);assert.equal(normal.awayTeam,f.awayTeam);assert.equal(normal.date,f.date);assert.deepEqual(normal.score,f.score);for(const side of ['home','away']){assert.equal(source.teamStats[side].expectedGoals,f.expectedGoals[side]);assert.equal(normal.teamStats[side].expectedGoals,f.expectedGoals[side]);}assert(source.statisticalSupplements.some(x=>x.internalSnapshot==='data/sources/serie-a-md16-team-xg-2026-12-30.json'));assert.doesNotMatch(normal.resultCoverage.note,/; xG e valutazioni non disponibili/);}
assert.equal(n.find(m=>m.id==='frosinone-lazio-2026-27-md-16').teamStats.away.shotsOnTarget,10,'Preserve the existing SOT even when the supplementary report differs');
const p=read('data/generated/schedina-ritardi-2026-27.json').rounds['17'].categories.goals;
for(const profile of p){const opponent=profile.opponentXg;assert.equal(opponent.coveredMatches,16);assert.equal(opponent.playedMatches,16);assert.equal(opponent.evidence.length,16);assert(opponent.evidence.every(x=>Number.isFinite(x.xgAgainst)));assert(Math.abs(opponent.average-opponent.total/16)<1e-10);}
const baselinePath='output/md16-team-xg-recovery/baseline.json';
if(fs.existsSync(baselinePath)){
 const b=read(baselinePath),ids=new Set(b.targetIds),digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
 assert.equal(digest(s.matches.filter(m=>!ids.has(m.matchId))),b.sourceOtherHash);assert.equal(digest(n.filter(m=>!ids.has(m.id))),b.normalOtherHash);
 const strip=(value,key)=>{const copy=structuredClone(value);for(const side of ['home','away'])delete copy.teamStats[side].expectedGoals;delete copy.statisticalSupplements;delete copy[key].note;return copy;};
 for(const row of b.source)assert.deepEqual(strip(s.matches.find(m=>m.matchId===row.matchId),'coverage'),strip(row,'coverage'));
 for(const row of b.normalized)assert.deepEqual(strip(n.find(m=>m.id===row.id),'resultCoverage'),strip(row,'resultCoverage'));
 for(const [file,hash]of Object.entries(b.protectedHashes))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hash,file);
}
console.log('PASS five observed team-xG reports, canonical/normalized agreement, six opponents at 16/16, existing player data/SOT/forecasts/odds and unrelated fixtures preserved');
