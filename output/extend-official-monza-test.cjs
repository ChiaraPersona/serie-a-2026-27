const fs=require('fs');const p='scripts/test-official-monza-milan-2027-01-02.cjs';let s=fs.readFileSync(p,'utf8');s+=`
const model=predictions.predictions.find(p=>p.matchId===id).shooters.starterSubstituteBudget;
assert.equal(model.version,'starter-substitute-joint-budget-v1');assert.equal(model.includesShotsOnTarget,true);
for(const team of model.teams){assert.equal(team.lineupStatus,'official');if(team.status==='COMPLETE'){assert.equal(team.minutes.unassignedMinutes,0);assert(team.sotBudget);}}
console.log('PASS joint shots/SOT model and official lineup budgets');
`;fs.writeFileSync(p,s);
