const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const predictions=read('data/normalized/predictions.json').predictions;
const isTarget=p=>p.matchId.endsWith('-md-17');
const targets=predictions.filter(isTarget);assert.equal(targets.length,10);
const probable=read('data/sources/probable-lineups-md17-2026-27.json');
const reading=read('data/normalized/reading-md17-market-catalog.json'),schedina=read('data/normalized/schedina-md17.json');
assert.deepEqual(reading.marketCatalog,schedina.marketCatalog);
let available=0,unavailable=0;
for(const p of targets){
 assert.deepEqual(p.dataQuality.missing,[]);
 assert.equal(p.shooters.starterSubstituteBudget.version,'starter-substitute-joint-budget-v1');
 assert.equal(p.shooters.starterSubstituteBudget.includesShotsOnTarget,true);
 assert.equal(p.shooters.starterSubstituteBudget.statisticallyValidated,false);
 const starters=probable.teams.filter(t=>t.matchId===p.matchId).flatMap(t=>t.players.filter(x=>x.lineupStatus==='starter').map(x=>x.playerId));
 assert.equal(starters.length,22);assert.equal(p.shooters.allPlayers.length,20);
 for(const player of p.shooters.allPlayers){
  assert(starters.includes(player.playerId));
  if(Number.isFinite(player.projectedShots)){available++;assert(Number.isFinite(player.projectedShotsOnTarget));assert(player.projectedShotsOnTarget<=player.projectedShots);}
  else{unavailable++;assert.equal(player.projectedShots,null);assert.equal(player.projectedShotsOnTarget,null);assert.equal(player.shotsBudgetReason,'UNASSIGNED_ROLE_MINUTES');}
 }
 const ui=read(`data/generated/readings/matches/${p.matchId}.json`);
 assert.equal(ui.readings.length,1);assert.equal(ui.predictionDataset.predictions.length,1);
 assert.deepEqual(ui.predictionDataset.predictions[0].shooters,p.shooters);
 const catalog=schedina.marketCatalog.matches.find(m=>m.matchId===p.matchId);assert(catalog);
 assert.deepEqual(ui.forecastDataset.marketCatalog.matches[0].selections,catalog.selections.filter(l=>l.suggestionAnalysis?.suggested));
 for(const leg of catalog.selections){
  if(leg.suggestionAnalysis?.suggested){assert(leg.betSelection);if(leg.betSelection.market.modifiers?.includes('DUO'))assert.equal(leg.betSelection.evaluation.modelProbabilityPct,null);}
 }
 for(const t of p.shooters.starterSubstituteBudget.teams){
  if(t.status==='COMPLETE'){assert(Math.abs(t.minutes.starterMinutes+t.minutes.substituteMinutes-900)<1e-5);assert(Math.abs(t.budget.starterShots+t.budget.substituteShots-t.target)<1e-5);}
  else{assert(['cagliari','torino'].includes(t.teamId));assert.equal(t.reason,'UNASSIGNED_ROLE_MINUTES');assert(t.minutes.unassignedMinutes>0);}
 }
}
assert.equal(available,180);assert.equal(unavailable,20);
assert(read('data/generated/schedina-index-2026-27.json').html.includes('schedina.html?giornata=17'));
console.log({fixtures:10,availableIndividuals:available,abstentions:unavailable,sharedCatalog:true});
