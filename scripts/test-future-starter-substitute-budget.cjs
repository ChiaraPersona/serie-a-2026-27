'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isApplicable, apply } = require('./predictions/starter-substitute-budget.cjs');
const policy = require('../data/sources/serie-a-starter-substitute-budget-policy.json');
const fs = require('node:fs');
test('new fixtures use the joint budget without a matchday allowlist', () => {
  assert.equal(isApplicable(policy, { id: 'new-md15', status: 'scheduled', date: '2026-12-12' }), true);
  assert.equal(isApplicable(policy, { id: 'new-md38', status: 'scheduled', date: '2027-05-30' }), true);
  assert.equal(isApplicable(policy, { id: 'old', status: 'scheduled', date: '2026-12-11' }), false);
  assert.equal(isApplicable(policy, { id: 'finished', status: 'finished', date: '2026-12-12' }), false);
  assert.equal(isApplicable({ ...policy, enabled: false }, { id: 'new', status: 'scheduled', date: '2027-01-01' }), false);
});
test('joint SOT budget conserves volumes, excludes old SOT forecasts and abstains without fallback', () => {
 const read=f=>JSON.parse(fs.readFileSync(f));
 const matches=read('data/normalized/matches.json'),data=read('data/normalized/predictions.json');
 const squads=new Map(read('data/normalized/teams.json').map(t=>[t.id,read(`data/generated/team-pages/${t.id}-squad.json`)]));
 const match=matches.find(m=>m.id==='atalanta-genoa-2026-27-md-15');
 const original=structuredClone(data.predictions.find(p=>p.matchId===match.id));
 delete original.shooters.starterSubstituteBudget;
 for(const p of original.shooters.allPlayers)p.projectedShots=p.projectedShotsV2Base;
 const prediction=structuredClone(original);
 const args={match:{...match,status:'scheduled'},matches,squads,officialLineups:read('data/sources/official-lineups-2026-27.json'),
  probableLineups:read('data/sources/probable-lineups-md15-2026-27.json'),teamMatchupProfiles:new Map(),policy,now:new Date('2026-12-13T00:00:00Z')};
 // Poison the previous XI-only outputs: new SOT must derive from baseline and minutes.
 for(const p of prediction.shooters.allPlayers)p.projectedShotsOnTarget=999;
 apply({...args,prediction});
 assert.deepEqual(prediction.expectedGoals,original.expectedGoals);
 assert.deepEqual(prediction.teamProjections,original.teamProjections);
 assert.equal(prediction.shooters.starterSubstituteBudget.includesShotsOnTarget,true);
 for(const team of prediction.shooters.starterSubstituteBudget.teams){
  assert.equal(team.sotBudget.status,'COMPLETE');
  assert(Math.abs(team.sotBudget.starterShots+team.sotBudget.substituteShots-original.teamProjections.find(t=>t.teamId===team.teamId).shotsOnTarget.central)<1e-8);
 }
 for(const p of prediction.shooters.allPlayers){
  assert(p.projectedShotsOnTarget<=p.projectedShots);
  assert(p.shotOnTargetProbabilities.over05>=p.shotOnTargetProbabilities.over15);
  assert.equal(p.expectedMinutesByMetric.sot,p.expectedMinutesByMetric.shots);
 }
 const missing=structuredClone(original);delete missing.shooters.allPlayers[0].playerSotBaselineStability;
 apply({...args,prediction:missing});
 const team=missing.shooters.allPlayers[0].teamId;
 for(const p of missing.shooters.allPlayers.filter(p=>p.teamId===team)){
  assert.equal(p.projectedShotsOnTarget,null);assert.equal(p.shotOnTargetProbabilities.over05,null);
 }
});
test('started fixtures remain untouched even if explicitly listed', () => {
  const prediction = { matchId: 'old' };
  assert.equal(apply({ prediction, match: { id: 'old', status: 'scheduled', date: '2020-01-01', kickoff: '12:00' },
    policy: { enabled: true, fixtureIds: ['old'] } }), prediction);
});
