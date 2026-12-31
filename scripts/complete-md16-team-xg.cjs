'use strict';
// Import observed team xG only; never invoke prediction engines.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const evidencePath='data/sources/serie-a-md16-team-xg-2026-12-30.json',evidence=read(evidencePath);
const sourcePath='data/sources/match-results-2026-27.json',normalPath='data/normalized/matches.json';
const source=read(sourcePath),normal=read(normalPath),beforeSource=structuredClone(source),beforeNormal=structuredClone(normal);
const targetIds=new Set(evidence.fixtures.map(f=>f.matchId));assert.equal(targetIds.size,5);
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const protectedFiles=['data/normalized/predictions.json','data/normalized/schedina-md17.json','data/normalized/reading-md17-market-catalog.json','data/generated/reading-referee-history.json','data/sources/official-lineups-2026-27.json','data/normalized/odds/sisal/serie-a.json'];
const protectedHashes=Object.fromEntries(protectedFiles.map(f=>[f,hash(f)]));
for(const observed of evidence.fixtures){
 const s=source.matches.find(m=>m.matchId===observed.matchId),n=normal.find(m=>m.id===observed.matchId);assert(s&&n);
 assert.equal(n.matchday,16);assert.equal(n.status,'finished');assert.equal(s.status,'finished');
 for(const field of ['date','homeTeam','awayTeam'])assert.equal(n[field],observed[field]);
 assert.deepEqual(s.score,observed.score);assert.deepEqual(n.score,observed.score);
 for(const side of ['home','away']){
  const value=observed.expectedGoals[side];assert(Number.isFinite(value)&&value>=0);
  for(const record of [s,n]){
   assert.equal(record.teamStats[side].shots,observed.shots[side]);const discrepancy=observed.preservedDiscrepancies.find(d=>d.field===`teamStats.${side}.shotsOnTarget`);if(discrepancy){assert.equal(record.teamStats[side].shotsOnTarget,discrepancy.canonical);assert.equal(observed.shotsOnTarget[side],discrepancy.observed);}else assert.equal(record.teamStats[side].shotsOnTarget,observed.shotsOnTarget[side]);
   assert(record.teamStats[side].expectedGoals===null||record.teamStats[side].expectedGoals===value,'Do not overwrite a different known xG');
   record.teamStats[side].expectedGoals=value;
  }
 }
 s.statisticalSupplements=(s.statisticalSupplements||[]).filter(p=>p.internalSnapshot!==evidencePath);
 s.statisticalSupplements.push({provider:evidence.provider,url:observed.url,retrievedAt:evidence.retrievedAt,fields:['teamStats.home.expectedGoals','teamStats.away.expectedGoals'],internalSnapshot:evidencePath,observedSection:observed.observedSection});
 s.coverage.note=s.coverage.note.replace('xG e valutazioni non disponibili','xG di squadra verificati, xG individuali e valutazioni non disponibili');
 n.resultCoverage=structuredClone(s.coverage);
 n.statisticalSupplements=structuredClone(s.statisticalSupplements);
}
function protectedRecord(record,normalized){const r=structuredClone(record);for(const side of ['home','away'])delete r.teamStats[side].expectedGoals;delete r.statisticalSupplements;const coverageKey=normalized?'resultCoverage':'coverage';delete r[coverageKey].note;return r;}
for(const [after,before,isNormal] of [[source.matches,beforeSource.matches,false],[normal,beforeNormal,true]]){
 assert.equal(after.length,before.length);
 for(let i=0;i<after.length;i++){const id=after[i][isNormal?'id':'matchId'];if(targetIds.has(id))assert.deepEqual(protectedRecord(after[i],isNormal),protectedRecord(before[i],isNormal));else assert.deepEqual(after[i],before[i]);}
}
for(const [file,value]of Object.entries(protectedHashes))assert.equal(hash(file),value,file);
const dir='output/md16-team-xg-recovery';fs.mkdirSync(dir,{recursive:true});
const baselinePath=path.join(dir,'baseline.json');
if(!fs.existsSync(baselinePath))fs.writeFileSync(baselinePath,JSON.stringify({targetIds:[...targetIds],source:beforeSource.matches.filter(m=>targetIds.has(m.matchId)),normalized:beforeNormal.filter(m=>targetIds.has(m.id)),sourceOtherHash:digest(beforeSource.matches.filter(m=>!targetIds.has(m.matchId))),normalOtherHash:digest(beforeNormal.filter(m=>!targetIds.has(m.id))),protectedHashes},null,2)+'\n');
for(const [file,value]of [[sourcePath,source],[normalPath,normal]]){
 const bytes=JSON.stringify(value,null,2)+'\n';if(fs.readFileSync(file,'utf8')===bytes)continue;
 fs.writeFileSync(file+'.team-xg.tmp',bytes);fs.renameSync(file+'.team-xg.tmp',file);
}
// Existing future readings embed their own history, independently of the global archive.
require('./refresh-reading-history-xg.cjs').refresh({matchday:16});
require('./build-reading-shared-data.cjs').build();
console.log('PASS: observed team xG integrated for five completed fixtures; reading histories synchronized; unrelated fixtures, player stats, forecasts, odds and lineups unchanged');
