'use strict';
// Editorial evidence checks only. No forecasting imports or adjustments.
const assert=require('node:assert/strict');
const fields=['shots','shotsOnTarget','expectedGoals','possessionPct'];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s:null;
function matchSnapshot(m){
 return {id:m.id,date:m.date,homeTeam:m.homeTeam,awayTeam:m.awayTeam,score:m.score,
  teamStats:Object.fromEntries(['home','away'].map(side=>[side,Object.fromEntries(fields.map(k=>[k,m.teamStats?.[side]?.[k]??null]))]))};
}
function tacticalSnapshot(r){return Object.fromEntries(['id','teamId','kind','scope','claim','mechanisms','fixtureIds','matchDate','availableFrom'].map(k=>[k,r[k]??null]));}
function validateExpectation(reading,fixture,matches,tactics){
 const e=reading.matchExpectation;if(!e)return;
 const label='Aspettativa Gara '+reading.matchId,proof=reading.internalExpectationEvidence;
 assert.equal(e.fixtureId,fixture.id,label);assert.equal(e.competition,fixture.competition,label);
 assert.equal(e.fixtureDate,fixture.date,label+': data cambiata, rivedere il testo');
 assert.equal(e.homeTeamId,fixture.homeTeam,label);assert.equal(e.awayTeamId,fixture.awayTeam,label);
 assert(day(e.reviewedAt)&&e.reviewedAt<fixture.date,label+': revisione non prepartita');
 assert(day(proof?.dataThrough)&&proof.dataThrough<=e.reviewedAt,label+': cutoff mancante');
 assert(Array.isArray(e.paragraphs)&&e.paragraphs.length>=3&&e.paragraphs.every(t=>typeof t==='string'&&t.trim()),label+': testo incompleto');
 if(e.emphasis!==undefined){
  assert(Array.isArray(e.emphasis)&&e.emphasis.length===e.paragraphs.length,label+': evidenziazioni non allineate');
  for(const [i,fragments]of e.emphasis.entries()){
   const text=e.paragraphs[i];
   assert(Array.isArray(fragments)&&fragments.length<=2,label+': troppe evidenziazioni');
   const spans=fragments.map(t=>{assert(typeof t==='string'&&t.trim()&&text.includes(t)&&text.indexOf(t)===text.lastIndexOf(t),label+': frammento non univoco');return {start:text.indexOf(t),end:text.indexOf(t)+t.length};}).sort((a,b)=>a.start-b.start);
   assert(spans.every((s,j)=>!j||s.start>=spans[j-1].end)&&fragments.join('').length<text.length/2,label+': grassetto eccessivo o sovrapposto');
  }
 }
 assert(Array.isArray(proof.matches)&&proof.matches.length,label+': campione assente');
 const participants=[fixture.homeTeam,fixture.awayTeam];
 assert.equal(new Set(proof.matches.map(m=>m.id)).size,proof.matches.length,label+': duplicati');
 for(const saved of proof.matches){
  const m=matches.find(m=>m.id===saved.id);
  assert(m&&m.id!==fixture.id&&m.status==='finished'&&m.competition===fixture.competition&&m.season===fixture.season&&day(m.date)&&m.date<=proof.dataThrough&&m.date<fixture.date&&participants.some(t=>m.homeTeam===t||m.awayTeam===t),label+': gara non ammissibile '+saved.id);
  assert.deepEqual(saved,matchSnapshot(m),label+': statistiche cambiate, rivedere il testo '+m.id);
 }
 for(const teamId of participants){
  const recent=matches.filter(m=>m.competition===fixture.competition&&m.season===fixture.season&&m.status==='finished'&&m.date<=proof.dataThrough&&(m.homeTeam===teamId||m.awayTeam===teamId)).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)).slice(0,5);
  assert(recent.length&&recent.every(m=>proof.matches.some(s=>s.id===m.id)),label+': ultime gare mancanti '+teamId);
 }
 assert(Array.isArray(proof.tactics),label+': riscontri tattici mancanti');
 for(const saved of proof.tactics){
  const r=tactics.records.find(r=>r.id===saved.id);
  assert(r&&participants.includes(r.teamId)&&r.competition===fixture.competition&&r.season===fixture.season&&r.evidenceType==='primary-tactical-analysis'&&day(r.availableFrom)&&r.availableFrom<=proof.dataThrough&&r.matchDate<=proof.dataThrough&&!(r.fixtureIds||[]).includes(fixture.id),label+': riscontro non ammissibile '+saved.id);
  assert.deepEqual(saved,tacticalSnapshot(r),label+': riscontro cambiato, rivedere il testo '+r.id);
 }
 if(e.tacticalCoverage!==undefined){
  assert(Array.isArray(e.tacticalCoverage),label+': integrazioni tattiche non valide');
  for(const c of e.tacticalCoverage){
   assert(Number.isInteger(c.paragraph)&&typeof c.excerpt==='string'&&c.excerpt.trim()&&e.paragraphs[c.paragraph]?.includes(c.excerpt),label+': problema non presente nella narrazione');
   assert(participants.includes(c.teamId)&&typeof c.key==='string'&&Array.isArray(c.evidenceIds)&&c.evidenceIds.length,label+': collegamento tattico incompleto');
   for(const id of c.evidenceIds){
    const r=proof.tactics.find(r=>r.id===id);
    assert(r&&r.teamId===c.teamId&&r.kind==='weakness'&&r.scope==='recurring'&&new Set(r.fixtureIds).size>=2&&r.mechanisms.includes(c.key),label+': problema non ricorrente o meccanismo non verificato '+id);
   }
  }
 }
}
module.exports={validateExpectation,matchSnapshot,tacticalSnapshot};
