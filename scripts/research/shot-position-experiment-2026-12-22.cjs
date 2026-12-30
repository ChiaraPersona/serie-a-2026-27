'use strict';
// Isolated experiment: imports only pure research/model readers. No production builders.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {loadInputs,selectBaseline,captureProduction}=require('./spatial-backtest/run.cjs');
const team=require('./spatial-backtest/model.cjs');
const player=require('./player-spatial-v2/model.cjs');
const {clusterBootstrap}=require('./exact-score/evaluate');
const ROOT=path.resolve(__dirname,'../..'),DIR='data/analysis/shot-position-experiment-2026-12-22';
const JOINT='starter-substitute-joint-budget-v1';
const POLICY={version:'shot-position-incremental-2026-12-22-v1',production:false,promotionAllowed:false,
 primaryIndividual:'CURRENT_JOINT_MODEL_BUDGET_CONSERVING_FIXED_POSITIVE_SIGNAL',fixedBeta:1,
 individualPolicy:player.POLICY,teamPolicy:team.CONFIG,teamEvaluationFirstMatchday:10,
 primaryMetric:'PAIRED_FIXTURE_MEAN_POISSON_COUNT_LOSS',secondaryMetrics:['MAE','SOT_COUNT_LOSS','1X2','OVER_2_5','BTTS'],
 minimumIndependentMatchdays:6,bootstrapIterations:5000,seed:20261222,
 interpretation:'Retrospective exploratory. No causal or independent prospective validation; no automatic promotion.',
 adaptation:'Use exact joint-budget means. Reallocate supported expected starters only; bench, team totals and minutes fixed. Unknown starting-position labels remain unknown; no raw enrichment or inferred roles.',
 provenance:'Archived baseline timestamp/contract required. Historical event availability at original prediction time is not proven.'};
const mean=a=>{const valid=a.filter(Number.isFinite);return valid.length?valid.reduce((s,v)=>s+v,0)/valid.length:null;};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const write=(f,v)=>{fs.mkdirSync(path.dirname(path.join(ROOT,f)),{recursive:true});fs.writeFileSync(path.join(ROOT,f),JSON.stringify(v,null,2)+'\n');};
function chosen(f,inputs,jointOnly=false){
 const candidates=jointOnly?inputs.candidates.filter(c=>c.prediction.shooters?.starterSubstituteBudget?.version===JOINT):inputs.candidates;
 const b=selectBaseline(f,candidates,inputs.manifest).baseline;
 return b?{evidence:b,prediction:candidates.find(c=>c.source===b.source&&c.generatedAt===b.generatedAt&&c.prediction.matchId===f.id&&(!b.snapshotId||c.snapshot?.snapshotId===b.snapshotId)).prediction}:null;
}
function dateOf(b){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(b.generatedAt));}
function jointRows(prediction){
 const rows=[],excludedTeams=[];
 for(const t of prediction.shooters.starterSubstituteBudget.teams){
  if(t.status!=='COMPLETE'||t.budget?.status!=='COMPLETE'||t.sotBudget?.status!=='COMPLETE'){
   excludedTeams.push({teamId:t.teamId,reason:'INCOMPLETE_JOINT_SHOTS_OR_SOT_BUDGET'});continue;
  }
  const pending=[];
  for(const kind of ['starters','bench'])for(const p of t.budget[kind]||[]){
   const sot=(t.sotBudget[kind]||[]).find(q=>q.playerId===p.playerId);
   const meta=prediction.shooters.allPlayers?.find(q=>q.teamId===t.teamId&&q.playerId===p.playerId);
   pending.push({playerId:p.playerId,teamId:t.teamId,role:meta?.teamProfileRole||meta?.role||p.role||null,
    side:meta?.side||null,expectedMinutes:p.expectedMinutes,shots:p.projectedShots,sot:sot?.projectedShots??null,expectedStarter:kind==='starters'});
  }
  const valid=pending.length&&pending.filter(p=>p.expectedStarter).length===10&&pending.every(p=>p.playerId&&[p.shots,p.sot,p.expectedMinutes].every(Number.isFinite)&&p.shots>=p.sot&&p.sot>=0&&p.expectedMinutes>=0);
  if(!valid){excludedTeams.push({teamId:t.teamId,reason:'INVALID_OR_INCOMPLETE_CANONICAL_BUDGET_ROWS'});continue;}
  assert.equal(new Set(pending.map(p=>p.playerId)).size,pending.length);
  rows.push(...pending);
 }
 return {rows,excludedTeams};
}
function augment(forecast,bench){return {...forecast,rows:[...forecast.rows,...bench.map(p=>({...p,baseShots:p.shots,baseSot:p.sot,adjustedShots:p.shots,adjustedSot:p.sot,applied:false,status:'BENCH_UNCHANGED'}))]};}
function assertBudget(base,adjusted){
 for(const id of new Set(base.rows.map(p=>p.teamId))){
  for(const k of ['adjustedShots','adjustedSot'])assert.ok(Math.abs(base.rows.filter(p=>p.teamId===id).reduce((s,p)=>s+p[k],0)-adjusted.rows.filter(p=>p.teamId===id).reduce((s,p)=>s+p[k],0))<1e-8,'TEAM_BUDGET_CHANGED');
 }
 for(const p of adjusted.rows){assert.ok(p.adjustedShots>=p.adjustedSot&&p.adjustedSot>=0);if(!p.expectedStarter){assert.equal(p.adjustedShots,p.shots);assert.equal(p.adjustedSot,p.sot);}}
}
function individualExperiment(inputs){
 const rows=[],excluded=[];
 for(const f of inputs.fixtures.filter(f=>f.status==='finished'&&!f.resultCoverage?.awarded)){
  const c=chosen(f,inputs,true);
  if(!c){excluded.push({fixtureId:f.id,matchday:f.matchday,reason:'NO_VERIFIED_PREMATCH_CURRENT_JOINT_BASELINE'});continue;}
  const roster=jointRows(c.prediction);
  if(roster.excludedTeams.length||!roster.rows.length){excluded.push({fixtureId:f.id,matchday:f.matchday,reason:'INCOMPLETE_JOINT_FIXTURE',teams:roster.excludedTeams});continue;}
  const starters=roster.rows.filter(p=>p.expectedStarter),bench=roster.rows.filter(p=>!p.expectedStarter);
  const vector=player.featureVector(f,inputs.fixtures,inputs.dataset,inputs.technical,starters,dateOf(c.evidence));
  const actuals=player.outcomeRows(f,roster.rows);
  const forecasts={baseline:augment(player.apply(vector,0),bench),spatial:augment(player.apply(vector,POLICY.fixedBeta),bench)};
  assertBudget(forecasts.baseline,forecasts.spatial);
  const verified=actuals.filter(p=>p.actual);
  if(!verified.length){excluded.push({fixtureId:f.id,reason:'NO_VERIFIED_INDIVIDUAL_OUTCOMES'});continue;}
  rows.push({fixtureId:f.id,matchId:f.id,matchday:f.matchday,date:f.date,baseline:c.evidence,vector,actuals,forecasts,
   metrics:Object.fromEntries(Object.entries(forecasts).map(([k,p])=>[k,player.metrics(p,actuals)])),
   expectedStarterMetrics:Object.fromEntries(Object.entries(forecasts).map(([k,p])=>[k,player.metrics(p,actuals.filter(a=>a.expectedStarter))])),
   coverage:{forecastPlayers:roster.rows.length,verifiedPlayers:verified.length,unknownOutcomes:actuals.length-verified.length,
    eligibleSpatialPlayers:vector.rows.filter(p=>p.status==='AVAILABLE').length,changedPlayers:forecasts.spatial.rows.filter(p=>Math.abs(p.adjustedShots-p.shots)>1e-12||Math.abs(p.adjustedSot-p.sot)>1e-12).length,
    abstentions:vector.rows.filter(p=>p.status!=='AVAILABLE').reduce((a,p)=>(a[p.reason]=(a[p.reason]||0)+1,a),{})}});
 }
 const supported=rows.filter(r=>r.coverage.changedPlayers>0);
 const summary=sample=>({fixtures:sample.length,matchdays:[...new Set(sample.map(r=>r.matchday))],
  players:sample.reduce((s,r)=>s+r.metrics.baseline.players,0),changedPlayers:sample.reduce((s,r)=>s+r.coverage.changedPlayers,0),
  metrics:Object.fromEntries(['baseline','spatial'].map(k=>[k,Object.fromEntries(['shotsLogLoss','sotLogLoss','shotsMae','sotMae'].map(m=>[m,mean(sample.map(r=>r.metrics[k][m]))]))])),
  starterMetrics:Object.fromEntries(['baseline','spatial'].map(k=>[k,Object.fromEntries(['shotsLogLoss','sotLogLoss','shotsMae','sotMae'].map(m=>[m,mean(sample.map(r=>r.expectedStarterMetrics[k][m]))]))])),
  uncertainty:Object.fromEntries(['shotsLogLoss','sotLogLoss'].map(m=>[m,clusterBootstrap(sample,a=>mean(a.map(r=>r.metrics.spatial[m]-r.metrics.baseline[m])),{unit:'MATCHDAY',iterations:POLICY.bootstrapIterations,minimumClusters:POLICY.minimumIndependentMatchdays,seed:POLICY.seed})]))});
 return {rows,excluded,allEligible:summary(rows),spatialSupported:summary(supported),
  limitations:['Only complete joint shots AND SOT budgets included; shot-only fixtures counted among exclusions.',
   'Poisson count loss is a diagnostic of means, not a validation of published market probabilities or starter/substitute distributions.',
   'Bench means and starter/bench budget split unchanged; intervention is within expected starters only.',
   'No coefficient selected on these outcomes. Fixed positive beta is a hypothesis, not a fitted production weight.',
   'Unknown outcomes excluded, never scored as zero. Explicit DNP evaluated separately in stored records.',
   'Role labels absent from normalized shot events remain unknown; v2 unknown-role attenuation applies.']};
}
function teamExperiment(inputs){
 const config={...team.CONFIG,developmentMatchdays:[6,7,8,9],holdoutMatchdays:[10,11,12,13,14,15,16]};
 // Cohort mode performs feature/baseline extraction only, not the legacy pilot's fixed fit.
 const cohort=require('./spatial-backtest/run.cjs').runExperiment({...inputs,cohortOnly:true},config);
 const rows=[],excluded=[];
 for(const r of cohort.eligibleRows.filter(r=>r.matchday>=POLICY.teamEvaluationFirstMatchday)){
  const prior=cohort.eligibleRows.filter(p=>p.matchday<r.matchday&&p.date<r.features.cutoffExclusive);
  const calibration=team.fit(prior,false,config),spatial=team.fit(prior,true,config);
  if(!calibration||!spatial){excluded.push({fixtureId:r.fixtureId,reason:'INSUFFICIENT_PRIOR_TRAINING'});continue;}
  rows.push({...r,training:{calibration,spatial},forecasts:{baseline:team.score(r,r.baseline.lambda),calibration:team.score(r,team.predict(r,calibration)),spatial:team.score(r,team.predict(r,spatial))}});
 }
 return {config,rows,excluded:[...cohort.excluded,...excluded],summary:team.compare(rows,config),
  byMatchday:Object.fromEntries([...new Set(rows.map(r=>r.matchday))].map(d=>[d,team.compare(rows.filter(r=>r.matchday===d),config)])),
  limitations:['Archived engine versions differ: this is an extension of historical research, not a replay of the current engine on old fixtures.',
   'Calibration control isolates the extra coordinate signal from generic recalibration.',
   'Earlier results have been explored; chronological testing remains retrospective, not independent confirmation.']};
}
function invariantTests(inputs,result){
 for(const r of result.teams.rows){
  assert.ok(r.training.spatial.trainingFixtureIds.every(id=>{const f=inputs.fixtures.find(f=>f.id===id);return f.matchday<r.matchday&&f.date<r.features.cutoffExclusive;}));
 }
 for(const r of result.individuals.rows){
  const f=inputs.fixtures.find(f=>f.id===r.fixtureId),changed=structuredClone(inputs.fixtures);
  const target=changed.find(f=>f.id===r.fixtureId);target.score={home:99,away:99};target.playerStats={home:[],away:[]};
  const shots=structuredClone(inputs.dataset);shots.matches.push({fixtureId:'future-invariance',date:'2099-01-01',events:[]});
  const targetReport=shots.matches.find(m=>m.fixtureId===f.id);
  if(targetReport)for(const e of targetReport.events){e.zone='outside-left';e.position={x:1,y:1};e.isGoal=true;}
  assert.deepEqual(player.featureVector(f,changed,shots,inputs.technical,r.vector.rows,dateOf(r.baseline)),r.vector,'TARGET_OR_FUTURE_LEAKAGE');
  assertBudget(r.forecasts.baseline,r.forecasts.spatial);
  for(const key of ['baseline','spatial']){
   assert.deepEqual(player.metrics(r.forecasts[key],r.actuals),r.metrics[key]);
   assert.ok(Object.values(r.metrics[key]).every(Number.isFinite),'MISSING_PAIRED_METRIC');
   assert.ok(Object.values(r.expectedStarterMetrics[key]).every(Number.isFinite),'MISSING_STARTER_METRIC');
  }
 }
 const missing=jointRows({shooters:{starterSubstituteBudget:{teams:[{teamId:'unknown',status:'INCOMPLETE'}]}}});
 assert.equal(missing.rows.length,0);assert.equal(missing.excludedTeams.length,1);
 const unknown=player.outcomeRows({homeTeam:'a',awayTeam:'b',playerStats:{}},[{teamId:'a',playerId:'unknown'}]);
 assert.equal(unknown[0].actual,null);
 return {passed:true,checks:['paired identical outcomes and finite metrics','prior-matchday-only team training','target-score and player-outcome invariance','target-shot-coordinate and future-shot invariance','joint team shots/SOT conservation','bench unchanged','SOT <= shots','canonical IDs unique','incomplete budgets excluded','unknown outcomes remain null']};
}
function markdown(r){
 const f=x=>Number.isFinite(x)?x.toFixed(6):'N/D',i=r.individuals.allEligible,t=r.teams.summary;
 const table=(title,models,keys)=>`## ${title}\n\n| Modello | ${keys.join(' | ')} |\n|---|${keys.map(()=>'---:').join('|')}|\n${Object.entries(models).map(([k,v])=>`| ${k} | ${keys.map(m=>f(v[m])).join(' | ')} |`).join('\n')}\n`;
 return `# Esperimento incrementale sulle posizioni dei tiri — 22 dicembre 2026\n\nRicerca retrospettiva isolata. Il protocollo è scritto prima del calcolo; non è una preregistrazione indipendente. Nessuna promozione automatica.\n\n## Modello individuale attuale\n\nSolo baseline prepartita con modello ${JOINT}, budget tiri e SOT completi per entrambe le squadre. ${i.fixtures} gare, giornate ${i.matchdays.join(', ')||'N/D'}, ${i.players} osservazioni verificate; ${i.changedPlayers} proiezioni cambiate. Le fixture con effetto effettivo sono ${r.individuals.spatialSupported.fixtures}. Esclusioni e astensioni sono riportate integralmente nel JSON.\n\nIl segnale confronta le zone di conclusione storiche del giocatore con quelle concesse dall'avversario, con regolarizzazione e contesto tecnico v2. Beta positivo fisso = 1, non ottimizzato sugli esiti. Si redistribuisce solo fra titolari supportati, massimo 10%; totali tiri/SOT e panchina invariati. Nessun fallback ai vecchi tiri.\n\n${table('Individuali: intera rosa prevista, media per gara',i.metrics,['shotsLogLoss','sotLogLoss','shotsMae','sotMae'])}\n${table('Individuali: soli titolari previsti',i.starterMetrics,['shotsLogLoss','sotLogLoss','shotsMae','sotMae'])}\nIncertezza: ${JSON.stringify(i.uncertainty)}. Meno di sei giornate indipendenti significa evidenza insufficiente, anche se il valore medio migliora. La Poisson è un punteggio diagnostico delle medie: non certifica le distribuzioni o le probabilità dei mercati pubblicati.\n\n## Previsioni di squadra\n\n${r.teams.rows.length} gare MD10–16. Prima di ogni gara i coefficienti sono stimati solo su giornate precedenti disponibili al cutoff. Baseline archiviate del motore di allora; confronto con sola ricalibrazione e ricalibrazione più coordinate, stessi esiti e fixture. Non è una ricostruzione retroattiva del motore attuale.\n\n${table('Squadre: valori inferiori indicano errore minore',t.metrics,['goalLogLoss','outcomeLogLoss','over25LogLoss','bttsLogLoss'])}\nDelta coordinate contro sola ricalibrazione: ${JSON.stringify(t.deltaSpatialVsCalibration)}.\n\nIncertezza raggruppata per giornata: ${JSON.stringify(t.uncertainty.byMatchday)}. Il risultato primario di squadra è la log loss gol; le altre metriche sono secondarie e non si sceglie a posteriori il mercato migliore.\n\n## Limiti e integrità\n\n${[POLICY.provenance,...r.individuals.limitations,...r.teams.limitations].map(x=>'- '+x).join('\n')}\n\nTest: ${r.tests.passed?'PASS':'FAIL'}. Dati operativi invariati: ${r.integrity.unchanged}. Non sono stati eseguiti builder, ricalcoli pubblici, aggiornamenti di selezioni o deploy.\n\n## Riproduzione\n\nEseguire \`node scripts/research/shot-position-experiment-2026-12-22.cjs\`. Protocollo, risultati completi con proiezioni abbinate, motivi di esclusione, hash degli input/codice e verifiche: \`${DIR}/\`. Il runner scrive soltanto questi risultati di ricerca e questo report.\n`;
}
function main(){
 const before=captureProduction();
 write(DIR+'/protocol.json',POLICY); // Policy persisted before reading outcomes or computing comparisons.
 const inputs=loadInputs(),technicalFile='data/normalized/serie-a-technical-context-2026-27.json';
 inputs.technical=read(technicalFile);inputs.hashes[technicalFile]=hash(fs.readFileSync(path.join(ROOT,technicalFile)));
 const result={policy:POLICY,individuals:individualExperiment(inputs),teams:teamExperiment(inputs)};
 result.tests=invariantTests(inputs,result);
 const after=captureProduction(),changed=Object.keys(before).filter(f=>before[f]!==after[f]);
 result.integrity={unchanged:!changed.length,changedFiles:changed};assert.equal(changed.length,0,'PRODUCTION_CHANGED');
 const codeFiles=[__filename,'scripts/research/player-spatial-v2/model.cjs','scripts/research/player-spatial/model.cjs','scripts/research/spatial-backtest/run.cjs','scripts/research/spatial-backtest/model.cjs','scripts/shot-events/matchup.cjs','scripts/shot-events/technical-context.cjs'];
 write(DIR+'/input-hashes.json',inputs.hashes);write(DIR+'/code-hashes.json',Object.fromEntries(codeFiles.map(f=>[path.relative(ROOT,path.resolve(ROOT,f)).replaceAll('\\','/'),hash(fs.readFileSync(path.resolve(ROOT,f)))])));
 write(DIR+'/results.json',result);write(DIR+'/production-integrity.json',result.integrity);
 const report=markdown(result);
 const i=result.individuals.allEligible,t=result.teams.summary;
 const gain=m=>((i.metrics.baseline[m]-i.metrics.spatial[m])/i.metrics.baseline[m]*100).toFixed(4);
 const conclusion=`## Esito\n\nQuesta variante non giustifica l'integrazione nel motore pubblico. Sul modello individuale attuale la riduzione della count loss è ${gain('shotsLogLoss')}% sui tiri e ${gain('sotLogLoss')}% sui SOT, su sole ${i.matchdays.length} giornate. Il MAE tiri dei titolari previsti peggiora leggermente. Sulle squadre il delta dell'errore primario sui gol rispetto alla sola ricalibrazione è ${t.deltaSpatialVsCalibration.goalLogLoss.toFixed(6)} (peggioramento); l'intervallo descrittivo per giornata include zero. Il piccolo miglioramento secondario dell'1X2 non giustifica una promozione. L'esito riguarda questa variante, non ogni possibile uso futuro delle coordinate.\n\n`;
 const headingEnd=report.indexOf('\n\n')+2;
 fs.writeFileSync(path.join(ROOT,'docs/reports/shot-position-experiment-2026-12-22.md'),report.slice(0,headingEnd)+conclusion+report.slice(headingEnd));
 console.log(JSON.stringify({individuals:result.individuals.allEligible,supported:result.individuals.spatialSupported.fixtures,teams:result.teams.summary,tests:result.tests,integrity:result.integrity},null,2));
}
module.exports={POLICY,jointRows,assertBudget,individualExperiment,teamExperiment,invariantTests};
if(require.main===module)main();
