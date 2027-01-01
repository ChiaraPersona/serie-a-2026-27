import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateExpectation} from './reading-expectation.cjs';
import {matchNarrativeParagraphs,matchNarrativeMarkup} from '../js/pages/reading-detail/match-narrative.mjs';
import {buildTacticalMatchups,documentedProblemMarkup} from '../js/pages/reading-detail/tactical-matchups.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const matches=read('data/normalized/matches.json'),tactics=read('data/generated/current-tactical-evidence-2026-27.json');
const readings=read('data/normalized/readings.json'),teams=read('data/normalized/teams.json');
const fixtures=matches.filter(m=>m.matchday===17&&m.competition==='serie-a'),texts=new Set();
for(const fixture of fixtures){
 const source=read('data/sources/readings/'+fixture.id+'.json'),normalized=readings.find(r=>r.matchId===fixture.id);
 validateExpectation(source,fixture,matches,tactics);
 assert.deepEqual(normalized.matchExpectation,source.matchExpectation,'source → normalized');
 const data=read('data/generated/readings/matches/'+fixture.id+'.json'),reading=data.readings.find(r=>r.matchId===fixture.id);
 assert.deepEqual(reading.matchExpectation,source.matchExpectation,'normalized → projection');
 assert.equal(reading.internalExpectationEvidence,undefined,'private evidence projected');
 const model={competition:'serie-a',fixture,home:teams.find(t=>t.id===fixture.homeTeam),away:teams.find(t=>t.id===fixture.awayTeam),analysis:{reading,matches:data.matches}};
 const text=matchNarrativeParagraphs(model);assert.deepEqual(text,source.matchExpectation.paragraphs);texts.add(text.join('\n'));
 const evidence={currentTactics:tactics,analysis:{matches}};
 const findings=buildTacticalMatchups(model,evidence).directions.flatMap(d=>d.observations.map(o=>({teamId:d.defender.id,...o})));
 const coverage=reading.matchExpectation.tacticalCoverage||[];
 for(const finding of findings)assert(coverage.some(c=>c.teamId===finding.teamId&&c.key===finding.key&&finding.evidenceIds.every(id=>c.evidenceIds.includes(id))),'documented problem missing from narrative');
 assert.equal(coverage.length,findings.length,'unsupported or duplicated problem in narrative');
 assert.equal(documentedProblemMarkup(model,evidence,reading.matchExpectation),'','duplicated technical paragraph');
 const falseCoverage=structuredClone(source);falseCoverage.matchExpectation.tacticalCoverage=[{teamId:fixture.homeTeam,key:'fake',paragraph:0,excerpt:text[0],evidenceIds:['fake']}];
 assert.throws(()=>validateExpectation(falseCoverage,fixture,matches,tactics),/problema non ricorrente/);
 assert.deepEqual(matchNarrativeParagraphs({...model,fixture:{...fixture,status:'finished',score:{home:9999,away:9999}},analysis:{...model.analysis,matches:[{...fixture,status:'finished',score:{home:9999,away:9999}}]}}),text,'target result must not alter prematch copy');
 const moved={...fixture,date:'2027-01-20'};
 assert.throws(()=>validateExpectation(source,moved,matches,tactics));
 assert.notDeepEqual(matchNarrativeParagraphs({...model,fixture:moved}),text,'moved fixture must not reuse stale editorial');
 const wrongTeam=structuredClone(model);wrongTeam.away.id='foreign-team';assert.notDeepEqual(matchNarrativeParagraphs(wrongTeam),text);
 const changed=structuredClone(matches),id=source.internalExpectationEvidence.matches[0].id;
 changed.find(m=>m.id===id).teamStats.home.shots+=1;
 assert.throws(()=>validateExpectation(source,fixture,changed,tactics),/statistiche cambiate/);
 const future=structuredClone(source);future.internalExpectationEvidence.matches.push({...source.internalExpectationEvidence.matches[0],id:fixture.id});
 assert.throws(()=>validateExpectation(future,fixture,matches,tactics),/gara non ammissibile/);
 if(source.internalExpectationEvidence.tactics.length){
  const updated=structuredClone(tactics),saved=source.internalExpectationEvidence.tactics[0];updated.records.find(r=>r.id===saved.id).claim='changed claim';
  assert.throws(()=>validateExpectation(source,fixture,matches,updated),/riscontro cambiato/);
 }
 const unsafe=structuredClone(model);unsafe.analysis.reading.matchExpectation.paragraphs[0]='<img src=x onerror=alert(1)>';
 assert(!matchNarrativeMarkup(unsafe).includes('<img'),'editorial must remain escaped text');
}
assert.equal(texts.size,10);
console.log('OK: 10 analisi MD17, catena fonte → proiezione → renderer; isolamento fixture, cutoff, correzioni statistiche/tattiche e HTML verificati.');
