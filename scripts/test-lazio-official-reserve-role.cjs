'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {allocateMinutes,rotationEvidence}=require('./predictions/starter-substitute-budget-core.cjs');
const read=f=>JSON.parse(fs.readFileSync(f));const id='frosinone-lazio-2026-27-md-16';
const prediction=read('data/normalized/predictions.json').predictions.find(p=>p.matchId===id);
const audit=prediction.shooters.starterSubstituteBudget.teams.find(t=>t.teamId==='lazio');
const named=new Set(read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId===id).teams.find(t=>t.teamId==='lazio').substitutes.map(p=>p.playerId));
const matches=read('data/normalized/matches.json');const squad=read('data/generated/team-pages/lazio-squad.json').players;
assert.equal(squad.find(p=>p.id==='manuel-lazzari').role,'Difensore');
const candidates=squad.filter(p=>named.has(p.id)&&['Difensore','Centrocampista','Attaccante'].includes(p.role)).map(p=>({playerId:p.id,role:p.role,...rotationEvidence(matches,'lazio',p.id,16,'2026-12-18T00:00:00Z')}));
const wrong=candidates.map(p=>p.playerId==='manuel-lazzari'?{...p,role:'Centrocampista'}:p);
assert.equal(allocateMinutes(audit.budget.starters,wrong).reason,'UNASSIGNED_ROLE_MINUTES');
assert.equal(allocateMinutes(audit.budget.starters,candidates).status,'COMPLETE');assert.equal(audit.sotBudget.status,'COMPLETE');
for(const p of prediction.shooters.allPlayers.filter(p=>p.teamId==='lazio')){assert(Number.isFinite(p.projectedShots));assert(Number.isFinite(p.projectedShotsOnTarget));}
console.log('PASS official Lazio: incorrect reserve role reproduces abstention; verified defender classification restores shots and SOT');
