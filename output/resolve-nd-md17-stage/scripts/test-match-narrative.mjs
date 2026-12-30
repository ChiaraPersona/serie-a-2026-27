import assert from 'node:assert/strict';
import fs from 'node:fs';
import {matchNarrativeParagraphs} from '../js/pages/reading-detail/match-narrative.mjs';
import {serieAMatchExpectationMarkup} from '../js/pages/reading-detail/serie-a-expectation.mjs';
const read=f=>JSON.parse(fs.readFileSync(f));
const matches=read('data/normalized/matches.json'),predictions=read('data/normalized/predictions.json').predictions;
const teams=read('data/normalized/teams.json');
const texts=new Set();
for(const fixture of matches.filter(m=>m.matchday===15)){
 const model={fixture,home:teams.find(t=>t.id===fixture.homeTeam),away:teams.find(t=>t.id===fixture.awayTeam),
  prediction:predictions.find(p=>p.matchId===fixture.id),analysis:{matches}};
 const text=matchNarrativeParagraphs(model);
 assert(text.length>=3,fixture.id);assert(serieAMatchExpectationMarkup(fixture,model).includes('data-match-narrative'));
 texts.add(text.join(' '));
 const poisoned={...model,analysis:{matches:[...matches,{...fixture,id:'future-poison',date:'2099-01-01',status:'finished',score:{home:9999,away:9999}}]}};
 assert.deepEqual(matchNarrativeParagraphs(poisoned),text);
}
assert.equal(texts.size,10);
console.log('OK: 10 narrazioni distinte, nessun risultato futuro o della gara target negli input.');
