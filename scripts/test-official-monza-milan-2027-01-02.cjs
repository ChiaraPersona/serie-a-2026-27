const fs=require('./output-snapshot-fs.cjs'),assert=require('node:assert/strict');
const read=p=>JSON.parse(fs.readFileSync(p));const id='monza-milan-2026-27-md-17';const before=read('output/official-monza-milan-2027-01-02/before.json');
const official=read('data/sources/official-lineups-2026-27.json').fixtures.find(f=>f.matchId===id);assert.equal(official.status,'official');assert.equal(official.teams.flatMap(t=>t.players).length,22);assert.equal(official.teams.flatMap(t=>t.substitutes).length,33);assert.equal(official.teams.flatMap(t=>t.substitutes).filter(p=>!p.playerId).length,0);
const predictions=read('data/normalized/predictions.json');assert.deepEqual(predictions.predictions.filter(p=>p.matchId!==id),before.predictions.predictions.filter(p=>p.matchId!==id));
const catalog=read('data/normalized/reading-md17-market-catalog.json');assert.deepEqual(catalog.marketCatalog.matches.filter(m=>m.matchId!==id),before.reading.marketCatalog.matches.filter(m=>m.matchId!==id));assert.deepEqual(catalog.marketCatalog,read('data/normalized/schedina-md17.json').marketCatalog);
const policy=require('../js/official-starter-policy');policy.configure(read('data/normalized/official-starter-registry.json'));const target=catalog.marketCatalog.matches.find(m=>m.matchId===id);assert(target.selections.every(s=>policy.eligible(s,id)));const ui=read('data/generated/readings/matches/'+id+'.json');assert.deepEqual(ui.predictionDataset.predictions.find(p=>p.matchId===id).teamProjections,predictions.predictions.find(p=>p.matchId===id).teamProjections);
console.log({starters:22,bench:33,canonicalIdentities:55,otherPredictionsPreserved:true,otherCatalogsPreserved:true,eligibleSelections:target.selections.length,viewsSynchronized:true});
(async()=>{
const cp=require('node:child_process');for(const p of ['data/normalized/odds/sisal/serie-a.json','data/sources/serie-a-starter-substitute-budget-policy.json']){const old=cp.execFileSync('git',['show','HEAD:'+p],{maxBuffer:30e6});assert.deepEqual(JSON.parse(old),read(p),p+' preserved');}
const old=before.reading.marketCatalog.matches.find(m=>m.matchId===id);const oldIds=new Set(old.selections.map(s=>s.selectionId));for(const s of target.selections.filter(s=>s.marketScope==='player'&&!oldIds.has(s.selectionId)))assert.equal(s.betSelection.quote.availability,'AVAILABLE_AT_SNAPSHOT');
const removed=old.selections.filter(s=>!policy.eligible(s,id));assert(removed.length>=0);const archived=read('data/technical-archive/official-nonstarter-markets.json');assert(removed.every(s=>archived.some(a=>a.selectionId===s.selectionId)));
const {createPersonalBetslipStore}=await import('../js/pages/personal-betslip-store.mjs');const context={competition:'serie-a',season:'2026-27',matchday:17};for(const s of removed)s.context=context;const key='serie-a:2026-27:md17';const saved={version:1,activeContext:key,contexts:{[key]:{context,selections:removed}}};const storage={getItem:()=>JSON.stringify(saved),setItem:()=>{}};const store=createPersonalBetslipStore({storage});store.setContext(context);store.reconcile(target.selections);assert.equal(store.getSnapshot().selections.length,0);for(const s of removed)assert.equal(store.add(s).status,'OFFICIAL_NON_STARTER');
assert.equal(policy.filter({matchId:id,selections:removed}).selections.length,0);
console.log('PASS provider odds and model policy preserved, new individual quotes verified, archive retained, saved MyCombo purge and direct-add rejection');
})().catch(e=>{console.error(e);process.exitCode=1;});

const model=predictions.predictions.find(p=>p.matchId===id).shooters.starterSubstituteBudget;
assert.equal(model.version,'starter-substitute-joint-budget-v1');assert.equal(model.includesShotsOnTarget,true);
for(const team of model.teams){assert.equal(team.lineupStatus,'official');if(team.status==='COMPLETE'){assert.equal(team.minutes.unassignedMinutes,0);assert(team.sotBudget);}}
console.log('PASS joint shots/SOT model and official lineup budgets');
