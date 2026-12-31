'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {build,catalog,validateRecord,commentaryRecords,recordFingerprint,reviewedMechanisms,OUTPUT}=require('./build-current-tactical-evidence.cjs');
const root=path.resolve(__dirname,'..'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const protectedFiles=['data/normalized/predictions.json','data/normalized/matches.json','data/normalized/champions-league-2026-27.json','data/normalized/official-starter-registry.json',
 ...fs.readdirSync(path.join(root,'data/normalized')).filter(f=>/^(schedina.*|reading-md.*-market-catalog|champions.*individual.*)\.json$/.test(f)).map(f=>'data/normalized/'+f)];
const hashes=()=>Object.fromEntries(protectedFiles.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const before=hashes(),first=build(),bytes=fs.readFileSync(path.join(root,OUTPUT));
assert.deepEqual(build().output,first.output);assert.deepEqual(fs.readFileSync(path.join(root,OUTPUT)),bytes,'Unstable presentation build');assert.deepEqual(hashes(),before,'Operational forecasts or sources changed');
const d=first.output,context=catalog(root),editorial=first.audit.records.filter(r=>r.evidenceType==='primary-tactical-analysis');
const review=read('data/sources/tactical-mechanism-review-2026-27.json');
for(const r of editorial){
 const entry=review.records.find(e=>e.recordId===r.id);assert(entry,'Missing reviewed record '+r.id);
 assert.equal(entry.fingerprint,recordFingerprint(r),'Changed evidence must be reviewed again');
 assert.deepEqual(r.mechanisms,entry.mechanisms);
 assert.deepEqual(reviewedMechanisms({...r,claim:r.claim+' changed'},review),[],'Stale review reused');
 assert(r.mechanisms.every(id=>d.mechanisms[id]));
}
assert(d.records.filter(r=>r.evidenceType==='reconciled-commentary').every(r=>!r.mechanisms.length),'Shot context became a tactical mechanism');
assert.equal(d.season,'2026-27');assert.equal(d.coverage.length,52);assert(d.coverage.every(t=>t.observations>0));assert(editorial.length>100);
assert.equal(new Set(d.records.map(r=>r.id)).size,d.records.length,'Duplicate public evidence identifiers');
for(const r of d.records){
 assert.equal(r.season,'2026-27');assert(r.availableFrom>=r.matchDate);assert(r.from<=r.matchDate);
 for(const id of r.fixtureIds){const f=context.fixtures.get(id);assert(f&&[f.homeTeam,f.awayTeam].includes(r.teamId));assert(f.date.slice(0,10)<=r.availableFrom);}
 assert(!Object.keys(r).some(k=>/source|provider|url|rawPath|support|sha256|text/i.test(k)));assert(!/https?:\/\//.test(r.claim));
}
assert.equal(first.audit.rejected.filter(r=>r.file).length,0,'Editorial source validation failed');
const r=editorial[0];assert(validateRecord({...r,season:'2025-26'},context).includes('WRONG_SEASON'));
assert(validateRecord({...r,fixtureIds:['invented-fixture']},context).some(s=>s.startsWith('INVALID_FIXTURE_REFERENCE')));
assert(validateRecord({...r,scope:'recurring',fixtureIds:r.fixtureIds.slice(0,1)},context).includes('UNSUPPORTED_RECURRENCE'));
const commentary=read('data/sources/tactical-commentary-evidence-2026-27.json'),m=commentary.matches.find(m=>m.teams.some(t=>t.usable));
const unknown=structuredClone(m);unknown.acquiredAt=null;assert.equal(commentaryRecords({matches:[unknown]},context).records.length,0,'Unknown acquisition date was invented');
const invalid=structuredClone(m);for(const t of invalid.teams)t.usable=false;assert.equal(commentaryRecords({matches:[invalid]},context).records.length,0);
const unknownPhase=structuredClone(m);for(const t of unknownPhase.teams)t.contextShots=[{id:'unknown',categories:[]}];assert.equal(commentaryRecords({matches:[unknownPhase]},context).records.length,0,'Unknown context became a tactical claim');
console.log(JSON.stringify({passed:true,teams:d.coverage.length,records:d.records.length,editorial:editorial.length,protectedFiles:protectedFiles.length,
 checks:['2026/27 only','primary editorial fixture/team/date validation','reconciled explicit commentary only','no acquisition-date fallback','no source metadata in public projection','idempotent build','operational archives unchanged']},null,2));
