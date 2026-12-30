'use strict';
// Recalculate only the authorized individual shot/SOT budgets of future fixtures.
// Existing result/team forecasts, completed fixtures, quotes and gates are preserved.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {readJsonFile:read}=require('./sisal/dataset-store.cjs');
const {apply}=require('./predictions/starter-substitute-budget.cjs');
const {toKickoffUtc}=require('./predictions/snapshot-core');
const root=path.resolve(__dirname,'..');
function main(day){
 assert(Number.isInteger(day)&&day>=1&&day<=38,'Specify a matchday');
 const now=new Date(),code=String(day).padStart(2,'0'),out=`output/joint-individual-md${code}-${now.toISOString().replace(/[:.]/g,'-')}`;
 const matches=read('data/normalized/matches.json'),before=read('data/normalized/predictions.json');
 const targets=matches.filter(m=>m.competition==='serie-a'&&m.matchday===day&&m.status==='scheduled'&&toKickoffUtc(m)>now.getTime()&&
  !before.predictions.find(p=>p.matchId===m.id)?.shooters?.starterSubstituteBudget?.includesShotsOnTarget);
 const ids=new Set(targets.map(m=>m.id));assert(ids.size,'No future fixtures');
 const catalogFile=`data/normalized/reading-md${code}-market-catalog.json`,schedinaFile=`data/normalized/schedina-md${code}.json`;
 const reading=read(catalogFile),schedina=read(schedinaFile),policy=read('data/sources/serie-a-starter-substitute-budget-policy.json');
 const write=(f,d)=>{fs.mkdirSync(path.dirname(f),{recursive:true});const temp=f+'.joint-budget.tmp';fs.writeFileSync(temp,JSON.stringify(d,null,2)+'\n');
  for(let i=0;;i++){try{fs.renameSync(temp,f);break;}catch(e){if(i===9)throw e;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300);}}};
 fs.mkdirSync(out,{recursive:true});assert(!fs.existsSync(`${out}/before.json`),'Existing snapshot: inspect before retrying');
 write(`${out}/before.json`,{predictions:before,reading,schedina});
 const squads=new Map(read('data/normalized/teams.json').map(t=>[t.id,read(`data/generated/team-pages/${t.id}-squad.json`)]));
 const official=read('data/sources/official-lineups-2026-27.json'),probable=read(`data/sources/probable-lineups-md${code}-2026-27.json`);
 const profiles=new Map(require('./build-team-matchup-profiles').buildProfiles({asOfMatchday:day}).profiles.map(t=>[t.teamId,t]));
 const candidate=structuredClone(before);
 for(const m of targets){
  const p=candidate.predictions.find(p=>p.matchId===m.id);assert(p,`Missing forecast ${m.id}`);
  assert(!p.shooters?.starterSubstituteBudget,'Reapplying to a revised forecast requires pristine engine inputs');
  const original=structuredClone(p);
  apply({prediction:p,match:m,matches,squads,officialLineups:official,probableLineups:probable,teamMatchupProfiles:profiles,policy,now});
  assert(p.shooters.starterSubstituteBudget?.includesShotsOnTarget);
  const unchanged={...p,shooters:original.shooters};assert.deepEqual(unchanged,original);
 }
 assert.deepEqual(candidate.predictions.filter(p=>!ids.has(p.matchId)),before.predictions.filter(p=>!ids.has(p.matchId)));
 const odds=read('data/normalized/odds/sisal/serie-a.json');
 const generated=require('./md06-market-catalog').buildMd06MarketCatalog({predictionsData:{...candidate,predictions:candidate.predictions.filter(p=>ids.has(p.matchId))},
  odds:{...odds,events:odds.events.filter(e=>ids.has(e.canonicalMatchId))},matches:targets,schedinaSlips:[],probableLineups:probable,officialLineups:official,
  statisticalModels:read(`data/analysis/serie-a-md${code}-statistical-models.json`),matchday:day});
 generated.matches=require('./preserve-official-duo-contracts.cjs')({matches:generated.matches,previousMatches:reading.marketCatalog.matches.filter(m=>ids.has(m.matchId)),
  predictions:candidate.predictions.filter(p=>ids.has(p.matchId)),odds,probableLineups:probable,officialLineups:official});
 const starterPolicy=require('../js/official-starter-policy');
 const registry=read('data/normalized/official-starter-registry.json');starterPolicy.configure(registry);
 const next=structuredClone(schedina);
 for(const m of next.marketCatalog.matches){
  if(!ids.has(m.matchId))continue;
  const incoming=generated.matches.find(g=>g.matchId===m.matchId);assert(incoming);
  const oldPlayers=new Set(m.selections.filter(s=>s.marketScope==='player').map(s=>s.selectionId));
  const players=incoming.selections.filter(s=>s.marketScope==='player'&&starterPolicy.eligible(s,m.matchId)&&
   (oldPlayers.has(s.selectionId)||s.betSelection?.quote?.availability==='AVAILABLE_AT_SNAPSHOT'));
  m.selections=[...m.selections.filter(s=>s.marketScope!=='player'),...players];
 }
 // Publication recomputes existing eligibility with the same gates; no quote acquisition.
 const published=require('./publish-md07-unquoted').build({matchday:day,targetMatchIds:[...ids],sourceData:next,predictionsData:candidate,oddsData:odds,writeOutput:false});
 for(const old of schedina.marketCatalog.matches){
  const current=published.marketCatalog.matches.find(m=>m.matchId===old.matchId);
  if(!ids.has(old.matchId))assert.deepEqual(current,old);
  else assert.deepEqual(current.selections.filter(s=>s.marketScope!=='player'),old.selections.filter(s=>s.marketScope!=='player'));
 }
 write(`${out}/candidate.json`,candidate);
 // Fail rather than overwrite a simultaneous official-lineup/forecast update.
 assert.deepEqual(read('data/normalized/predictions.json'),before,'Concurrent forecast update');
 assert.deepEqual(read(catalogFile),reading,'Concurrent reading catalog update');
 assert.deepEqual(read(schedinaFile),schedina,'Concurrent Schedina update');
 write('data/normalized/predictions.json',candidate);
 write(schedinaFile,published);write(catalogFile,{...reading,marketCatalog:published.marketCatalog});
 write(`${out}/audit.json`,{at:now.toISOString(),targetIds:[...ids],preservedIds:matches.filter(m=>m.matchday===day&&!ids.has(m.id)).map(m=>m.id),
  teams:candidate.predictions.filter(p=>ids.has(p.matchId)).map(p=>({matchId:p.matchId,budget:p.shooters.starterSubstituteBudget}))});
 console.log(`Updated individual shots/SOT only: ${ids.size} future fixtures; audit ${out}/audit.json`);
}
module.exports={main};if(require.main===module)main(Number(process.argv[2]));
