'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {POLICY,observed,overlay,summary,featureExtractor,experiment,validForecast,scoringMethodCompatible}=require('./tactical-incremental-experiment.cjs');
const {sha256}=require('../predictions/snapshot-core.js');
const {ENGINE_VERSION}=require('../predictions/engine.js');
const f={id:'target',homeTeam:'milan',awayTeam:'roma',competition:'serie-a',season:'2026-27',matchday:17,date:'2027-01-03',kickoff:'18:00',status:'finished',score:{home:0,away:2},sources:['canonical']};
const p={matchId:f.id,engineVersion:ENGINE_VERSION,generatedAt:'2027-01-02T10:00:00Z',expectedGoals:{home:1.5,away:1.1},futureDataDiagnostics:{dataCutoff:{matchdayExclusive:17,targetMatchIdExcluded:'target',completedOnly:true}}};
const weak=(id,teamId,mechanism,extra={})=>({id,teamId,season:'2026-27',competition:'serie-a',kind:'weakness',scope:'recurring',fixtureIds:['old-1','old-2'],matchDate:'2026-12-10',from:'2026-12-01',availableFrom:'2026-12-11',evidenceType:'primary-tactical-analysis',mechanisms:[mechanism],claim:'Verified multi-match assessment',...extra});
function inputs(records){return {fixtures:[f],catalog:new Map([[f.id,f],['old-1',{id:'old-1',date:'2026-12-01',matchday:13}],['old-2',{id:'old-2',date:'2026-12-10',matchday:14}]]),current:{season:'2026-27',records,mechanisms:{'compact-block':{title:'Compact',action:'defend compact'},'turnover-counter':{title:'Turnover',action:'counter'},'left-box-entry':{title:'Side',action:'attack left'}}},review:{reviewedAt:'2026-12-31'},verification:new Map(records.map(r=>[r.id,'2026-12-22'])),technical:{observations:[],coachEvents:[]}};}
test('overlay maps own offensive weakness and opponent defensive exposure; no stacking',()=>{
  const vector={signals:[{teamId:'milan',opponentId:'roma',mapping:'OWN_ATTACK_MINUS',matched:false},{teamId:'roma',opponentId:'milan',mapping:'OPPONENT_ATTACK_PLUS',matched:true},{teamId:'roma',opponentId:'milan',mapping:'OPPONENT_ATTACK_PLUS',matched:true}]};
  assert.deepEqual(overlay(f,{home:2,away:1},vector,'weakness'),{home:2,away:1});
  assert.deepEqual(overlay(f,{home:2,away:1},vector,'matchup'),{home:2.1,away:1});
  assert.deepEqual(overlay(f,{home:2,away:1},{signals:vector.signals.slice(0,1)},'weakness'),{home:1.9,away:1});
  assert.deepEqual(overlay(f,{home:2,away:1},{signals:vector.signals.slice(0,1)},'matchup'),{home:2,away:1});
  const duplicate={signals:[...vector.signals,...vector.signals.slice(1)]};
  assert.deepEqual(overlay(f,{home:2,away:1},duplicate,'weakness'),overlay(f,{home:2,away:1},vector,'weakness'));
});
test('frozen evaluation rejects scoring-code or policy drift',()=>{
  const hashes={'scripts/predictions/engine.js':'a','scripts/research/spatial-backtest/model.cjs':'b'};
  const method={policyHash:sha256(POLICY),scoringHashes:hashes};
  assert.equal(scoringMethodCompatible(method,hashes),true);
  assert.equal(scoringMethodCompatible(method,{...hashes,'scripts/predictions/engine.js':'changed'}),false);
  assert.equal(scoringMethodCompatible({...method,policyHash:'changed'},hashes),false);
  assert.equal(scoringMethodCompatible({...method,scoringHashes:{}},hashes),false);
});
test('missing/disputed/awarded/conflicting scores are excluded; true zero retained',()=>{
  assert.deepEqual(observed(f),{home:0,away:2});
  for(const x of [{score:null},{score:{home:null,away:2}},{score90:{home:1,away:2}},{disputed:true},{resultCoverage:{awarded:true}},{status:'scheduled'},{sources:[]}])assert.equal(observed({...f,...x}),null);
});
test('old engine, after-kickoff forecasts and broken temporal contracts rejected',()=>{
  assert.equal(validForecast(f,p),true);
  assert.equal(validForecast(f,{...p,engineVersion:'old'}),false);
  assert.equal(validForecast(f,{...p,generatedAt:'2027-01-04T00:00:00Z'}),false);
  assert.equal(validForecast(f,{...p,futureDataDiagnostics:null}),false);
});
test('publication replay and internal availability differ; target/future evidence excluded',async()=>{
  const extract=await featureExtractor(),records=[weak('w','roma','turnover-counter'),weak('s','milan','turnover-counter',{kind:'strength',scope:'single-match'})];
  const data=inputs(records),stamp='2026-12-13T10:00:00Z';
  const v=extract(f,stamp,data,'publication-retrospective');assert.equal(v.signals.length,1);assert.equal(v.signals[0].matched,true);assert.deepEqual(v.signals[0].strengthScopes,['single-match']);
  assert.equal(extract(f,stamp,data,'internal-availability').signals.length,0);
  assert.equal(extract(f,'2026-12-31T22:00:00Z',data,'internal-availability').signals.length,0);
  assert.equal(extract(f,'2027-01-01T10:00:00Z',data,'internal-availability').signals.length,1);
  for(const extra of [{availableFrom:'2026-12-13'},{fixtureIds:['old-1','target']},{scope:'single-match'},{fixtureIds:['old-1']},{competition:'champions-league'},{season:'2025-26'},{matchDate:'2026-09-01'},{mechanisms:['unknown']}]){
    assert.equal(extract(f,stamp,inputs([weak('w','roma','turnover-counter',extra)]),'publication-retrospective').signals.length,0,JSON.stringify(extra));
  }
  const futureData=inputs([weak('w','roma','turnover-counter')]);futureData.catalog.set('old-2',{id:'old-2',date:'2027-01-05',matchday:18});
  assert.equal(extract(f,stamp,futureData,'publication-retrospective').signals.length,0);
});
test('observed coach change rejects evidence from previous cycle',async()=>{
  const extract=await featureExtractor(),data=inputs([weak('w','roma','turnover-counter')]);
  data.technical={observations:[{teamId:'roma',fixtureId:'old-1',date:'2026-11-30',matchday:12,headCoachId:'a'},{teamId:'roma',fixtureId:'old-2',date:'2026-12-20',matchday:16,headCoachId:'b'}],coachEvents:[]};
  assert.equal(extract(f,p.generatedAt,data,'publication-retrospective').signals.length,0);
});
test('paired experiment invariant to target statistics; summaries preserve empty N/D',async()=>{
  const extract=await featureExtractor(),data=inputs([weak('w','roma','turnover-counter')]);
  const baseline=new Map([[f.id,{prediction:p,source:'test',codeAttested:false}]]);
  const a=experiment(data,extract,baseline,'publication-retrospective');assert.equal(a.rows.length,1);
  assert.equal(a.summary.comparisons.weakness.changedFixtures,1);assert.equal(a.summary.comparisons.matchup.changedFixtures,0);
  data.fixtures=[{...f,score:{home:9,away:9},teamStats:{home:{shots:999}}}];
  const b=experiment(data,extract,baseline,'publication-retrospective');
  assert.deepEqual(a.rows[0].features,b.rows[0].features);assert.deepEqual(a.rows[0].forecasts.weakness.lambda,b.rows[0].forecasts.weakness.lambda);
  const empty=summary([]);assert.equal(empty.metrics.baseline.goalLogLoss,null);assert.equal(empty.comparisons.weakness.delta.goalLogLoss,null);
  assert.equal(a.summary.comparisons.weakness.uncertainty.interval,null);assert.equal(POLICY.promotionAllowed,false);
});
