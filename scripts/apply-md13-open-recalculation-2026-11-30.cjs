'use strict';
const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const {readJsonFile}=require('./sisal/dataset-store.cjs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')),write=(f,d)=>fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');
const out='output/md13-open-recalculation-2026-11-30',before=read(out+'/before.json'),candidate=read(out+'/candidate.json');
const targets=['lecce-atalanta-2026-27-md-13','cagliari-milan-2026-27-md-13'];
const fixtures=read('data/normalized/matches.json'),odds=readJsonFile('data/normalized/odds/sisal/serie-a.json');
assert.equal(candidate.predictions.length,2);
for(const p of candidate.predictions){
 assert(targets.includes(p.matchId));
 const match=fixtures.find(m=>m.id===p.matchId),event=odds.events.find(e=>e.canonicalMatchId===p.matchId);
 assert.equal(match.status,'scheduled');
 assert(Date.parse(p.generatedAt)<require('./predictions/snapshot-core').toKickoffUtc(match),'Candidate must be generated before kickoff');
 assert.equal(p.market.retrievedAt,event.retrievedAt,'Predictions must use the new odds snapshot');
}
const statistical=require('./md06-statistical-models'),prior=statistical.reconstructPriorSeason();
const current=statistical.currentSeasonActuals().filter(m=>m.matchday<13&&Object.values(m.metrics).every(v=>Number.isFinite(v.home)&&Number.isFinite(v.away)));
const evaluated=statistical.buildCurrentEvaluations({odds:{...odds,events:odds.events.filter(e=>targets.includes(e.canonicalMatchId))},fixtures,history:[...prior,...current],validation:before.stats.validation,priorTeamIds:new Set(prior.flatMap(m=>[m.homeTeam,m.awayTeam])),matchday:13});
const statsPath='data/analysis/serie-a-md13-statistical-models.json';
for(const e of Object.values(evaluated.evaluations))e.sourcePath=statsPath;
const stats={...before.stats,generatedAt:candidate.generatedAt,currentForecasts:{...before.stats.currentForecasts,...evaluated.forecasts},evaluations:{...before.stats.evaluations,...evaluated.evaluations}};
assert.deepEqual(stats.validation,before.stats.validation);
const predictions={...before.predictions,generatedAt:candidate.generatedAt,predictions:before.predictions.predictions.map(p=>candidate.predictions.find(c=>c.matchId===p.matchId)||p)};
assert.deepEqual(predictions.predictions.filter(p=>!targets.includes(p.matchId)),before.predictions.predictions.filter(p=>!targets.includes(p.matchId)));
write(statsPath,stats);write('data/normalized/predictions.json',predictions);
require('./refresh-md13-odds-2026-11-30.cjs');
const schedina=read('data/normalized/schedina-md13.json');
assert.equal(schedina.oddsRetrievedAt,odds.retrievedAt);
assert.deepEqual(schedina.slips,before.schedina.slips); // MD13 deliberately has no fixed portfolio profiles.
for(const old of before.schedina.marketCatalog.matches.filter(m=>!targets.includes(m.matchId)))assert.deepEqual(schedina.marketCatalog.matches.find(m=>m.matchId===old.matchId),old);
write(out+'/report.json',{targets,generatedAt:candidate.generatedAt,oddsRetrievedAt:odds.retrievedAt,otherFixturesPreserved:true,validationPreserved:true,slipProfilesPreserved:true,fixtures:candidate.predictions.map(p=>({matchId:p.matchId,marketRetrievedAt:p.market.retrievedAt,combinations:p.combinations,selected:schedina.marketCatalog.matches.find(m=>m.matchId===p.matchId).selections.filter(s=>s.suggestionAnalysis?.suggested).length}))});
console.log('PASS regenerated open-fixture predictions, statistical evaluations and Schedina on the same fresh odds snapshot; finished fixtures preserved');
