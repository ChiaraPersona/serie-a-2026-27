'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const core=require('./model-prospective/core.cjs');
const {sha256}=require('./predictions/snapshot-core.js');
const {scoreMatrix}=require('./predictions/engine.js');
const {conditionScores}=require('./champions/european-reading.cjs');
const {autoCapture}=require('./model-prospective/run.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'model-prospective-'));
const write=(file,data)=>core.save(root,file,data);
try{
 for(const file of core.METHODS){const dest=path.join(root,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(__dirname,'..',file),dest);}
 assert.equal(autoCapture(root).status,'INACTIVE');
 const protocol=core.initialize(root),now=new Date().toISOString(),tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
 const fixture={id:'fixture-1',season:'2026-27',matchday:14,date:tomorrow,kickoff:'20:45',homeTeam:'home-id',awayTeam:'away-id',status:'scheduled'};
 const expectedGoals={home:1.5,away:1.2,components:{xgot:{applied:true,unadjusted:{home:1.4,away:1.3}}}};
 const matrix=scoreMatrix(1.5,1.2,7),p=core.probabilities(matrix);
 const prediction={matchId:fixture.id,generatedAt:now,engineVersion:'test',expectedGoals,probabilities:{final:{'1':p[0]*100,X:p[1]*100,'2':p[2]*100}}};
 write('data/normalized/matches.json',[fixture]);write('data/normalized/predictions.json',{generatedAt:now,predictions:[prediction]});
 const conditioned=conditionScores({expected:expectedGoals,matrix},{status:'PRELIMINARY',probabilities:{home:60,draw:20,away:20},modelId:'opta-test'});
 const clFixture={...fixture,id:'ucl-test',homeTeam:'A',awayTeam:'B',matchday:6};
 const cl={fixtureId:clFixture.id,date:tomorrow,homeTeam:'A',awayTeam:'B',engineVersion:'test',expectedGoals:conditioned.expected,
  probabilities:{home:60,draw:20,away:20},scoreDistribution:conditioned.matrix,provenance:{cutoff:now},
  resultModel:{type:'OPTA_CLUB_RATING_RESULT',modelId:'opta-test',probabilitiesBeforeXgot:{home:59,draw:21,away:20}}};
 write('data/normalized/champions-league-2026-27.json',{fixtures:[clFixture]});write('data/generated/champions-shared-scenarios.json',{generatedAt:now,fixtures:[cl]});
 const originalHashes=['data/normalized/predictions.json','data/generated/champions-shared-scenarios.json'].map(f=>sha256(fs.readFileSync(path.join(root,f),'utf8')));
 assert.equal(core.eligibility(fixture,prediction,now,now,protocol),null);
 assert.equal(core.eligibility({...fixture,status:'finished'},prediction,now,now,protocol),'NOT_FUTURE_SCHEDULED');
 assert.equal(core.eligibility(fixture,prediction,new Date(Date.now()+60000).toISOString(),now,protocol),'FORECAST_CHRONOLOGY_UNPROVEN');
 assert.equal(core.eligibility(fixture,prediction,new Date(Date.now()-49*3600000).toISOString(),now,protocol),'STALE_FORECAST');
 assert.equal(core.eligibility({...fixture,kickoff:null},prediction,now,now,protocol),'NOT_FUTURE_SCHEDULED');
 assert.equal(core.eligibility(fixture,{...prediction,expectedGoals:{components:{xgot:{latestHistoryDate:tomorrow}}}},now,now,protocol),'FUTURE_HISTORY');
 const prepared=core.forecast(cl,'champions-league');assert.deepEqual(Object.keys(prepared.references).sort(),['technical-before-opta','without-xgot']);
 assert(Math.abs(prepared.references['without-xgot'].p[0]-.59)<1e-8,'Remove xGOT using the pre-xGOT rating masses, without applying it a second time');
 assert(Math.abs(prepared.references['technical-before-opta'].p[0]-p[0])<1e-8);
 assert.throws(()=>core.forecast({...cl,scoreDistribution:null},'champions-league'),/DISTRIBUTION/);
 const first=core.capture(root,protocol);assert.equal(first.captured.length,2);
 const file=core.BASE+'/snapshots/serie-a/fixture-1/first.json',bytes=fs.readFileSync(path.join(root,file));
 assert.equal(core.capture(root,protocol).existing.length,2);assert(bytes.equals(fs.readFileSync(path.join(root,file))));
 const evaluation=core.evaluate(root,protocol);assert.equal(evaluation.pending.length,2);assert.equal(evaluation.evaluatedFixtures,0);assert.equal(evaluation.predictiveUseApproved,false);
 for(const [i,f]of ['data/normalized/predictions.json','data/generated/champions-shared-scenarios.json'].entries())assert.equal(sha256(fs.readFileSync(path.join(root,f),'utf8')),originalHashes[i]);
 write('data/normalized/predictions.json',{generatedAt:now,predictions:[{...prediction,note:'revision'}]});
 assert.equal(core.capture(root,protocol).revisions.length,1);assert(bytes.equals(fs.readFileSync(path.join(root,file))));
 assert.equal(core.evaluate(root,protocol).revisionsExcluded,1);
 const snapshot=JSON.parse(bytes),actualFixture={...fixture,status:'finished',score:{home:0,away:0},sources:[{url:'test-evidence'}]},later=new Date(Date.now()+3*86400000).toISOString();
 assert.deepEqual(core.observed(snapshot,actualFixture,later).actual,{home:0,away:0});
 assert.equal(core.observed(snapshot,{...actualFixture,awayTeam:'wrong-id'},later).reason,'ACTUAL_IDENTITY_CHANGED');
 assert.equal(core.observed(snapshot,{...actualFixture,sources:[]},later).reason,'ACTUAL_EVIDENCE_MISSING');
 assert.equal(core.observed(snapshot,{...actualFixture,matchReport:{score:{home:1,away:0}}},later).reason,'ACTUAL_SCORE_CONFLICT');
 assert.equal(core.observed(snapshot,actualFixture,now).reason,'ACTUAL_BEFORE_KICKOFF');
 const scores=core.scored(prepared.published,{home:0,away:0});assert.equal(scores.BTTS.y,0);assert.equal(scores['over2.5'].y,0);assert.equal(scores['1X2'].y,1);
 assert.equal(core.summary([]),null);assert(Number.isFinite(core.scored(prepared.published,{home:9,away:0})['exact-score'].logLoss));
 assert.equal(core.scored(prepared.published,{home:9,away:0})['exact-score'].outsideGrid,true);
 const countSnap={...snapshot,originalPrediction:{teamProjections:[{teamId:'home-id',venue:'home',shotsTotal:{central:1},cards:{central:0}}]}};
 const counts=core.countObservations(countSnap,{teamStats:{home:{shots:0,yellowCards:0}}});
 assert.equal(counts.observations.length,2);assert.equal(counts.observations.find(r=>r.metric==='cards').actual,0);
 assert(counts.missing.some(r=>r.metric==='shotsOnTarget'&&r.reason==='PREDICTED_MEAN_MISSING'));
 assert.equal(core.countObservations({...countSnap,originalPrediction:{teamProjections:[{teamId:'wrong',venue:'home',shotsTotal:{central:1}}]}},{teamStats:{home:{shots:0}}}).observations.length,0);
 // Synthetic completed fixture, only inside this disposable test root.
 const past=new Date(Date.now()-86400000).toISOString().slice(0,10),captureAt=new Date(Date.now()-3*86400000).toISOString();
 const testProtocol=core.sealed({...protocol,activatedAt:new Date(Date.now()-7*86400000).toISOString(),integrity:undefined});
 const done=core.sealed({...snapshot,protocolHash:testProtocol.integrity.sha256,capturedAt:captureAt,generatedAt:captureAt,
  fixture:{...snapshot.fixture,date:past,kickoffUtc:past+'T19:45:00.000Z'},integrity:undefined});
 write(file,done);write('data/normalized/matches.json',[{...actualFixture,date:past}]);
 const clFile=core.BASE+'/snapshots/champions-league/ucl-test/first.json',clSnap=core.read(root,clFile);
 write(clFile,core.sealed({...clSnap,protocolHash:testProtocol.integrity.sha256,integrity:undefined}));
 const completed=core.evaluate(root,testProtocol);assert.equal(completed.evaluatedFixtures,1);assert.equal(completed.comparisons.length,7);assert(completed.comparisons.every(c=>c.fixtures===1&&!c.predictiveUseApproved));
 assert.equal(completed.comparisons.find(c=>c.market==='1X2').gates.sample,false);assert.equal(completed.comparisons.find(c=>c.market==='goals').gates,null);
 write(file,{...done,generatedAt:'tampered'});assert.throws(()=>core.evaluate(root,testProtocol),/INTEGRITY/);
 fs.appendFileSync(path.join(root,core.METHODS[0]),'\n// changed');assert.throws(()=>core.initialize(root),/METHOD_CHANGED/);
 console.log('PASS model prospective: pre-kickoff cutoff, immutable first capture, revisions, Opta/xGOT ablations, zero vs missing, identity/disputes, market separation, actual evaluation, tampering, no operational writes');
}finally{fs.rmSync(root,{recursive:true,force:true});}
