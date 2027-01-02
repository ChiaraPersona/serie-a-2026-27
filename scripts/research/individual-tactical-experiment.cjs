'use strict';
// Isolated individual-shot experiment. Never invokes a builder or updates selections.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {sha256,toKickoffUtc}=require('../predictions/snapshot-core.js');
const {poissonAtLeast}=require('../predictions/engine.js');
const {sealed,verify}=require('../model-prospective/core.cjs');
const tactical=require('./tactical-incremental-experiment.cjs');
const {boundedAllocate,poissonLoss}=require('./player-spatial/model.cjs');
const {clusterBootstrap}=require('./exact-score/evaluate.js');
const {captureProduction}=require('./spatial-backtest/run.cjs');
const ROOT=path.resolve(__dirname,'../..'),DIR='data/analysis/individual-tactical-experiment-2027-01-02-v2';
const DOC='docs/reports/individual-tactical-experiment-2027-01-02.md';
const JOINT='starter-substitute-joint-budget-v1';
const POLICY=Object.freeze({version:'individual-tactical-left-role-proxy-v2',production:false,promotionAllowed:false,
  primary:'weakness',variants:['baseline','roleControl','weakness','matchup'],primaryMetric:'fixtureMeanShotsCountLoss',secondaryMetrics:['shotsMAE','over15Brier','over15LogLoss'],
  baseline:'Serialized current joint starter-substitute means; complete shots budgets; includeShotsOnTarget generation; no legacy fallback',
  individualLink:'POSITIONAL_HYPOTHESIS_NOT_VALIDATED_ACTION_PROFILE',mechanism:'left-box-entry',
  eligibleRecipient:'expected starter; explicit sinistr* in detailedRole AND side left; FB/WB/CM/AM/W/LW known role code; CB excluded',
  weightBoost:0.05,maximumIndividualChange:0.05,training:'NONE; fixed positive 5% weight hypothesis, not optimized on outcomes',
  allocation:'bounded within existing starter shot budget; bench and expected minutes fixed; SOT fixed; known SOT is lower bound for shots',
  control:'same left-role allocation regardless of opponent tactical weakness; no tactical evidence used',
  abstainMechanisms:{'turnover-counter':'NO_CANONICAL_PLAYER_TRANSITION_PROFILE','compact-block':'NO_INDIVIDUAL_BLOCK_RESPONSE_PROFILE_UNIFORM_FACTOR_CANCELS'},
  observation:'Canonical playerId+teamId; observed shots including explicit DNP zero; unknown excluded; no missing-to-zero conversion',
  uncertainty:{unit:'MATCHDAY',minimumClusters:6,iterations:5000,seed:20270102},
  timeModes:['publication-retrospective','internal-availability'],prospective:'next seven days only; frozen with real clock before kickoff; first immutable; manual evaluation only',
  limitations:['Left-sided involvement does not establish who shoots: a left-side entry can serve a central finisher.',
    'The experiment tests a positional proxy triggered by qualitative evidence, not a measured individual causal matchup.',
    'No player style is inferred from generic CF/W/central fallback roles, shot locations or commentary names.',
    'Existing individual engine already has matchup modifiers; the role-only control exposes a generic positional effect.',
    'Publication replay uses mechanisms reviewed after historical outcomes; strict acquisition/review timing is separate.',
    'Archived joint-model version is verified on payload, but all historical budget-builder/input hashes are not preserved; not an exact replay of today\'s minute estimator.',
    'Poisson count loss scores the predicted means. It does not validate starter/substitute mixtures, betting contracts or profitability.',
    'Single-match opponent strengths retain their scope; matchup means matched mechanism, not demonstrated future advantage.']});
const read=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const save=(f,value,exclusive=false)=>{const target=path.join(ROOT,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',exclusive?{flag:'wx'}:undefined);};
const mean=a=>a.length&&a.every(Number.isFinite)?a.reduce((s,v)=>s+v,0)/a.length:null;
const sum=a=>a.reduce((s,v)=>s+v,0);
const CODE_FILES=['scripts/research/individual-tactical-experiment.cjs','scripts/research/test-individual-tactical-experiment.cjs',
  'scripts/research/player-spatial/model.cjs','scripts/research/spatial-backtest/model.cjs','scripts/predictions/engine.js',
  'scripts/predictions/snapshot-core.js','scripts/research/exact-score/evaluate.js','scripts/research/tactical-incremental-experiment.cjs',
  'scripts/model-prospective/core.cjs','js/pages/reading-detail/tactical-matchups.mjs','scripts/shot-events/technical-context.cjs',
  'scripts/build-current-tactical-evidence.cjs'];
function codeHashes(){return Object.fromEntries(CODE_FILES.map(f=>[f,sha256(fs.readFileSync(path.join(ROOT,f),'utf8').replace(/\r\n/g,'\n'))]));}
function roster(prediction,names=new Map()) {
  const joint=prediction.shooters?.starterSubstituteBudget;
  if(joint?.version!==JOINT||joint.includesShotsOnTarget!==true)return {available:false,reason:'NOT_CURRENT_JOINT_SHOTS_SOT_GENERATION',rows:[]};
  const rows=[];
  for(const t of joint.teams||[]) {
    if(t.status!=='COMPLETE'||t.budget?.status!=='COMPLETE')return {available:false,reason:'INCOMPLETE_JOINT_SHOTS_BUDGET',rows:[]};
    const pending=[];
    for(const kind of ['starters','bench'])for(const b of t.budget[kind]||[]) {
      const meta=prediction.shooters.allPlayers?.find(p=>p.playerId===b.playerId&&p.teamId===t.teamId);
      const sot=t.sotBudget?.status==='COMPLETE'?(t.sotBudget[kind]||[]).find(p=>p.playerId===b.playerId)?.projectedShots??null:null;
      pending.push({playerId:b.playerId,teamId:t.teamId,name:meta?.name||names.get(b.playerId)||b.playerId,
        expectedStarter:kind==='starters',role:meta?.teamProfileRole||null,detailedRole:meta?.detailedRole||null,side:meta?.side||null,
        expectedMinutes:b.expectedMinutes,shots:b.projectedShots,sot});
    }
    if(pending.filter(p=>p.expectedStarter).length!==10||new Set(pending.map(p=>p.playerId)).size!==pending.length||pending.some(p=>!p.playerId||!Number.isFinite(p.shots)||p.shots<0||!Number.isFinite(p.expectedMinutes)||p.expectedMinutes<0||p.sot!==null&&(!Number.isFinite(p.sot)||p.sot<0||p.sot>p.shots+1e-8)))return {available:false,reason:'INVALID_JOINT_ROWS',rows:[]};
    assert(Math.abs(sum(pending.map(p=>p.shots))-t.target)<1e-8,'INVALID_TEAM_TARGET');
    rows.push(...pending);
  }
  if(joint.teams?.length!==2)return {available:false,reason:'INCOMPLETE_FIXTURE_BUDGET',rows:[]};
  return {available:true,rows};
}
function leftRecipient(p){return p.expectedStarter&&p.side==='left'&&typeof p.detailedRole==='string'&&/sinistr/i.test(p.detailedRole)&&['FB','WB','CM','AM','W','LW'].includes(p.role);}
function forecast(rows,features,variant) {
  assert(POLICY.variants.includes(variant));
  const result=rows.map(p=>({...p,baseShots:p.shots,adjustedShots:p.shots,adjustedSot:p.sot,directRecipient:false,changed:false,
    probabilities:{over05:poissonAtLeast(p.shots,1),over15:poissonAtLeast(p.shots,2),over25:poissonAtLeast(p.shots,3)}}));
  const teams=[];
  for(const teamId of new Set(rows.map(p=>p.teamId))) {
    const pool=result.filter(p=>p.teamId===teamId&&p.expectedStarter),left=pool.filter(leftRecipient);
    const signals=features.signals.filter(s=>s.mechanism==='left-box-entry'&&s.opponentId===teamId&&(variant!=='matchup'||s.matched));
    const active=variant==='roleControl'||variant!=='baseline'&&signals.length>0;
    const audit={teamId,variant,leftPlayerIds:left.map(p=>p.playerId),evidenceIds:variant==='roleControl'?[]:signals.flatMap(s=>s.evidenceIds),status:'UNCHANGED',reason:null};
    if(!active)audit.reason=variant==='baseline'?'BASELINE':variant==='matchup'?'NO_MATCHED_LEFT_MECHANISM':'NO_DEFENSIVE_LEFT_ENTRY_WEAKNESS';
    else if(!left.length||left.length===pool.length)audit.reason='NO_IDENTIFIED_RECIPIENT_OR_COMPARISON_GROUP';
    else {
      const lower=pool.map(p=>Math.max(p.shots*(1-POLICY.maximumIndividualChange),p.sot??0));
      const upper=pool.map(p=>p.shots*(1+POLICY.maximumIndividualChange));
      const allocated=boundedAllocate(pool.map(p=>p.shots*(leftRecipient(p)?1+POLICY.weightBoost:1)),lower,upper,sum(pool.map(p=>p.shots)));
      pool.forEach((p,i)=>{p.adjustedShots=allocated[i];p.directRecipient=leftRecipient(p);p.changed=Math.abs(p.adjustedShots-p.shots)>1e-10;
        p.probabilities={over05:poissonAtLeast(p.adjustedShots,1),over15:poissonAtLeast(p.adjustedShots,2),over25:poissonAtLeast(p.adjustedShots,3)};});
      audit.status=pool.some(p=>p.changed)?'REALLOCATED':'UNCHANGED';
    }
    audit.baselineStarterBudget=sum(pool.map(p=>p.shots));audit.adjustedStarterBudget=sum(pool.map(p=>p.adjustedShots));teams.push(audit);
  }
  const output={rows:result,teams};assertInvariants(rows,output);return output;
}
function assertInvariants(rows,output) {
  for(const id of new Set(rows.map(p=>p.teamId)))for(const starter of [true,false])assert(Math.abs(sum(rows.filter(p=>p.teamId===id&&p.expectedStarter===starter).map(p=>p.shots))-sum(output.rows.filter(p=>p.teamId===id&&p.expectedStarter===starter).map(p=>p.adjustedShots)))<1e-8,'JOINT_BUDGET_DRIFT');
  for(const p of output.rows){assert.equal(p.adjustedSot,p.sot);assert(Number.isFinite(p.adjustedShots)&&p.adjustedShots>=0);assert(p.sot===null||p.adjustedShots+1e-9>=p.sot);
    assert(Math.abs(p.adjustedShots-p.shots)<=POLICY.maximumIndividualChange*p.shots+1e-8);
    assert.equal(p.expectedMinutes,rows.find(r=>r.teamId===p.teamId&&r.playerId===p.playerId).expectedMinutes,'MINUTES_CHANGED');
    if(!p.expectedStarter){assert.equal(p.adjustedShots,p.shots);assert.equal(p.directRecipient,false);}}
}
function actualRows(f,rows) {
  return rows.map(p=>{
    const side=p.teamId===f.homeTeam?'home':p.teamId===f.awayTeam?'away':null;
    const observed=side?(f.playerStats?.[side]||[]).filter(q=>q.playerId===p.playerId):[];
    const unused=side?(f.didNotPlay?.[side]||[]).filter(q=>q.playerId===p.playerId):[];
    if(observed.length===1&&!unused.length&&Number.isInteger(observed[0].shots)&&observed[0].shots>=0&&Number.isFinite(observed[0].minutes)&&observed[0].minutes>0)return {playerId:p.playerId,teamId:p.teamId,shots:observed[0].shots,participation:'PLAYED',actualStarter:observed[0].starter===true};
    if(!observed.length&&unused.length===1)return {playerId:p.playerId,teamId:p.teamId,shots:0,participation:'EXPLICIT_DNP',actualStarter:false};
    return {playerId:p.playerId,teamId:p.teamId,shots:null,participation:observed.length>1||observed.length&&unused.length?'CONFLICT':'UNKNOWN'};
  });
}
function metrics(output,actuals,onlyStarters=false,onlyChanged=false) {
  const pairs=output.rows.flatMap(p=>{
    const a=actuals.find(a=>a.playerId===p.playerId&&a.teamId===p.teamId);
    return a&&Number.isInteger(a.shots)&&(!onlyStarters||p.expectedStarter)&&(!onlyChanged||p.changed)?[{p,a}]:[];
  });
  return {players:pairs.length,shotsCountLoss:mean(pairs.map(({p,a})=>poissonLoss(p.adjustedShots,a.shots))),shotsMAE:mean(pairs.map(({p,a})=>Math.abs(p.adjustedShots-a.shots))),
    over15Brier:mean(pairs.map(({p,a})=>(p.probabilities.over15-Number(a.shots>=2))**2)),
    over15LogLoss:mean(pairs.map(({p,a})=>-Math.log(Math.max(1e-12,a.shots>=2?p.probabilities.over15:1-p.probabilities.over15))))};
}
function summarize(rows) {
  const valid=rows.filter(r=>r.metrics.baseline.players>0);
  const models=Object.fromEntries(POLICY.variants.map(v=>[v,Object.fromEntries(['shotsCountLoss','shotsMAE','over15Brier','over15LogLoss'].map(k=>[k,mean(valid.map(r=>r.metrics[v][k]))]))]));
  const affected=valid.filter(r=>r.forecasts.weakness.rows.some(p=>p.changed));
  const delta=(sample,v,reference='baseline')=>mean(sample.map(r=>r.metrics[v].shotsCountLoss-r.metrics[reference].shotsCountLoss));
  return {fixtures:valid.length,matchdays:[...new Set(valid.map(r=>r.matchday))],observations:sum(valid.map(r=>r.metrics.baseline.players)),models,
    changedFixtures:Object.fromEntries(POLICY.variants.map(v=>[v,valid.filter(r=>r.forecasts[v].rows.some(p=>p.changed)).length])),
    changedPlayers:Object.fromEntries(POLICY.variants.map(v=>[v,sum(valid.map(r=>r.forecasts[v].rows.filter(p=>p.changed).length))])),
    deltaVsBaseline:Object.fromEntries(POLICY.variants.map(v=>[v,delta(valid,v)])),
    affected:{fixtures:affected.length,matchdays:[...new Set(affected.map(r=>r.matchday))],models:Object.fromEntries(POLICY.variants.map(v=>[v,{shotsCountLoss:mean(affected.map(r=>r.metrics[v].shotsCountLoss)),shotsMAE:mean(affected.map(r=>r.metrics[v].shotsMAE))}])),deltaVsBaseline:delta(affected,'weakness'),deltaVsRoleControl:delta(affected,'weakness','roleControl')},
    uncertainty:clusterBootstrap(affected,a=>delta(a,'weakness'),{unit:POLICY.uncertainty.unit,iterations:POLICY.uncertainty.iterations,minimumClusters:POLICY.uncertainty.minimumClusters,seed:POLICY.uncertainty.seed})};
}
function experiment(inputs,extract,baselines,timeMode) {
  const rows=[],excluded=[];
  for(const f of inputs.fixtures.filter(f=>f.status==='finished')) {
    const b=baselines.get(f.id);if(!b||!tactical.observed(f)){excluded.push({fixtureId:f.id,reason:!b?'NO_CURRENT_PREMATCH_BASELINE':'UNVERIFIED_FIXTURE_OUTCOME'});continue;}
    const pool=roster(b.prediction,inputs.names);if(!pool.available){excluded.push({fixtureId:f.id,reason:pool.reason});continue;}
    const vector=extract(f,b.prediction.generatedAt,inputs,timeMode),actuals=actualRows(f,pool.rows);
    const forecasts=Object.fromEntries(POLICY.variants.map(v=>[v,forecast(pool.rows,vector,v)]));
    const row={fixtureId:f.id,matchId:f.id,matchday:f.matchday,date:f.date,features:vector,baseline:{source:b.source,generatedAt:b.prediction.generatedAt,codeAttested:b.codeAttested},actuals,forecasts,
      metrics:Object.fromEntries(POLICY.variants.map(v=>[v,metrics(forecasts[v],actuals)])),starterMetrics:Object.fromEntries(POLICY.variants.map(v=>[v,metrics(forecasts[v],actuals,true)])),
      unknownOutcomes:actuals.filter(p=>p.shots===null).length,unmappedMechanisms:vector.signals.filter(s=>s.mechanism!=='left-box-entry').map(s=>({mechanism:s.mechanism,reason:POLICY.abstainMechanisms[s.mechanism]||'UNMAPPED_INDIVIDUAL_MECHANISM'}))};
    if(!row.metrics.baseline.players){excluded.push({fixtureId:f.id,reason:'NO_VERIFIED_INDIVIDUAL_SHOTS'});continue;}
    rows.push(row);
  }
  return {summary:summarize(rows),rows,excluded};
}
function frozenFiles(){return fs.existsSync(path.join(ROOT,DIR,'frozen'))?fs.readdirSync(path.join(ROOT,DIR,'frozen')).filter(f=>f.endsWith('.json')).map(f=>DIR+'/frozen/'+f):[];}
function freeze(inputs,extract,clock,hashes) {
  const created=[],existing=[],skipped=[];
  for(const f of inputs.fixtures.filter(f=>f.status==='scheduled')) {
    const kickoff=toKickoffUtc(f);if(!kickoff||kickoff<=Date.parse(clock)||kickoff>Date.parse(clock)+7*86400000)continue;
    const file=DIR+'/frozen/'+f.id+'.json';if(fs.existsSync(path.join(ROOT,file))){existing.push(file);continue;}
    const b=inputs.latest.get(f.id),pool=b?roster(b.prediction,inputs.names):null;
    if(!b||Date.parse(b.prediction.generatedAt)>Date.parse(clock)||!pool.available){skipped.push({fixtureId:f.id,reason:pool?.reason||'NO_JOINT_BASELINE'});continue;}
    const vector=extract(f,clock,inputs,'internal-availability');
    save(file,sealed({study:POLICY.version,policyHash:sha256(POLICY),frozenAt:clock,fixture:{id:f.id,date:f.date,kickoff:f.kickoff,matchday:f.matchday,homeTeam:f.homeTeam,awayTeam:f.awayTeam},
      baseline:{source:b.source,generatedAt:b.prediction.generatedAt,hash:sha256(b.prediction),originalPrediction:b.prediction},features:vector,
      forecasts:Object.fromEntries(POLICY.variants.map(v=>[v,forecast(pool.rows,vector,v)])),codeHashes:hashes,inputHashes:inputs.hashes,production:false}),true);created.push(file);
  }
  return {created,existing,skipped};
}
function evaluateFrozen(inputs,hashes) {
  const rows=[],pending=[],quarantine=[];
  for(const file of frozenFiles()) {
    const s=verify(read(file)),f=inputs.catalog.get(s.fixture.id);
    if(s.policyHash!==sha256(POLICY)||JSON.stringify(s.codeHashes)!==JSON.stringify(hashes)){quarantine.push({file,reason:'FROZEN_RESEARCH_METHOD_CHANGED'});continue;}
    assert(Date.parse(s.frozenAt)<toKickoffUtc(s.fixture),'RETROACTIVE_FREEZE');assert.equal(s.baseline.hash,sha256(s.baseline.originalPrediction));
    if(!f||['date','kickoff','homeTeam','awayTeam'].some(k=>f[k]!==s.fixture[k])){quarantine.push({file,reason:'FIXTURE_IDENTITY_OR_SCHEDULE_CHANGED'});continue;}
    if(f.status!=='finished'){pending.push({fixtureId:f.id,changed:POLICY.variants.filter(v=>s.forecasts[v].rows.some(p=>p.changed))});continue;}
    if(!tactical.observed(f)){quarantine.push({file,reason:'UNVERIFIED_FIXTURE_RESULT'});continue;}
    const actuals=actualRows(f,s.forecasts.baseline.rows),forecasts=s.forecasts;
    rows.push({fixtureId:f.id,matchId:f.id,matchday:f.matchday,date:f.date,actuals,forecasts,metrics:Object.fromEntries(POLICY.variants.map(v=>[v,metrics(forecasts[v],actuals)]))});
  }
  return {summary:summarize(rows),rows,pending,quarantine};
}
function integrityState() {
  const state=captureProduction();
  for(const dir of ['scripts/predictions','data/teams'])for(const f of fs.readdirSync(path.join(ROOT,dir))){const file=dir+'/'+f;if(fs.statSync(path.join(ROOT,file)).isFile())state[file]=sha256(fs.readFileSync(path.join(ROOT,file),'utf8'));}
  for(const f of ['data/generated/current-tactical-evidence-2026-27.json','data/sources/tactical-evidence-serie-a-2026-27.json','data/sources/tactical-evidence-champions-2026-27.json','data/sources/tactical-mechanism-review-2026-27.json','data/sources/serie-a-starter-substitute-budget-policy.json'])state[f]=sha256(fs.readFileSync(path.join(ROOT,f),'utf8'));
  return state;
}
function report(r,inputs) {
  const fmt=v=>Number.isFinite(v)?v.toFixed(6):'N/D';
  const table=c=>`| Modello | Count loss tiri | MAE tiri | Brier almeno 2 tiri |\n|---|---:|---:|---:|\n${POLICY.variants.map(v=>{const m=c.summary.models[v];return `| ${v} | ${fmt(m.shotsCountLoss)} | ${fmt(m.shotsMAE)} | ${fmt(m.over15Brier)} |`;}).join('\n')}`;
  const affected=r.publication.summary.affected;
  const future=frozenFiles().map(file=>verify(read(file))).filter(s=>s.forecasts.weakness.rows.some(p=>p.changed));
  const upcoming=future.map(s=>`### ${s.fixture.homeTeam}–${s.fixture.awayTeam}\n\nMatchup dello stesso meccanismo: ${s.features.signals.some(x=>x.mechanism==='left-box-entry'&&x.matched)?'sì, con i limiti del campione offensivo indicati nei dati':'non documentato'}.\n\n| Giocatore | Tiri attesi attuali | Tiri variante | Probabilità almeno 2 tiri, attuale → variante |\n|---|---:|---:|---:|\n${s.forecasts.weakness.rows.filter(p=>p.directRecipient&&p.changed).map(p=>{const b=s.forecasts.baseline.rows.find(q=>q.playerId===p.playerId&&q.teamId===p.teamId);return `| ${p.name} (${p.teamId}) | ${p.shots.toFixed(4)} | ${p.adjustedShots.toFixed(4)} | ${(100*b.probabilities.over15).toFixed(2)}% → ${(100*p.probabilities.over15).toFixed(2)}% |`;}).join('\n')}\n\nIl guadagno del gruppo è compensato dagli altri titolari della stessa squadra; tutti i valori e le compensazioni sono nel congelamento. Il totale squadra, il budget panchina, i minuti e i SOT non cambiano.\n`).join('\n');
  return `# Esperimento tattico sui tiri individuali\n\nEseguito ${r.executedAt}, solo ricerca locale. Questo è l’esperimento pertinente ai tiri individuali. Il precedente tactical-incremental-experiment-2027-01-02 valutava gol ed esiti e non rispondeva a questo obiettivo; i relativi congelamenti sono conservati come confronto separato.\n\n## Domanda e ipotesi\n\nUna criticità documentata sulla destra difensiva può migliorare la distribuzione individuale dei tiri se dà più peso ai giocatori con ruolo esplicito sul lato sinistro avversario? È una proxy posizionale sperimentale, non una misura dell’origine delle occasioni e non la certezza che chi parte a sinistra sia il finalizzatore. Non si trasformano i correttivi sui gol in correttivi individuali.\n\nQuattro confronti: baseline joint serializzata, controllo del solo ruolo sinistro indipendente dalle criticità, variante condizionata alla criticità, variante che richiede anche il medesimo meccanismo documentato nell’avversaria. Peso +5% al gruppo sinistro, senza fit, riallocazione vincolata entro ±5% per giocatore. Totale tiri dei titolari e budget panchina conservati separatamente. Minuti e SOT invariati, tiri sempre almeno pari ai SOT conosciuti. Non si modifica il modello operative né si ricalcolano retroattivamente pronostici pubblicati.\n\nPer turnover-counter mancano profili canonici individuali di transizione; per compact-block manca una risposta individuale misurata contro blocchi compatti. Astensione su questi meccanismi. Le coordinate del tiro non dimostrano l’azione che lo ha prodotto e le cronache senza playerId non sono abbinate per nomi approssimativi. Il lato central di fallback non prova un ruolo centrale noto.\n\n## Confronto retrospettivo sul modello joint corrente archiviato\n\n${r.publication.summary.fixtures} gare, ${r.publication.summary.observations} osservazioni individuali verificate, giornate ${r.publication.summary.matchdays.join(', ')||'N/D'}. Richiesti modello ${JOINT}, generazione con SOT joint e budget tiri completi per entrambe le squadre. Non si usano vecchie proiezioni per riempire N/D. Le baseline storiche non attestano tutti i byte del builder individuale attuale: restano un confronto sulla famiglia joint emessa allora, non un replay integrale del codice odierno.\n\n${table(r.publication)}\n\nGare cambiate: ${JSON.stringify(r.publication.summary.changedFixtures)}. Giocatori cambiati: ${JSON.stringify(r.publication.summary.changedPlayers)}. Nei soli ${affected.fixtures} incontri modificati dalla variante primaria: count loss baseline ${fmt(affected.models.baseline.shotsCountLoss)}, variante ${fmt(affected.models.weakness.shotsCountLoss)}, controllo solo ruolo ${fmt(affected.models.roleControl.shotsCountLoss)}. Delta variante-baseline ${fmt(affected.deltaVsBaseline)}, variante-controllo ${fmt(affected.deltaVsRoleControl)}. Un delta negativo è favorevole.\n\nIncertezza: ${JSON.stringify(r.publication.summary.uncertainty)}. Le metriche sono prima mediate per fixture; non si contano giocatori come giornate indipendenti. DNP espliciti valutati zero, dati mancanti esclusi. Le probabilità almeno 2 tiri derivano dalla stessa Poisson delle medie del modello; sono diagnostiche e non sono una nuova approvazione dei contratti o delle selezioni.\n\n## Disponibilità rigorosa e attestazione\n\nDisponibilità interna = pubblicazione, verifica degli archivi e revisione del meccanismo; escluso il giorno coincidente quando manca l’orario. Le classificazioni sono del 31 dicembre, quindi il replay per pubblicazione è esplorativo e non dimostra efficacia prospettica. Con disponibilità interna, gare storiche modificate: ${r.internal.summary.changedFixtures.weakness}. Prime baseline sigillate con metodo attestato e budget joint della generazione richiesta: ${r.attested.summary.fixtures}, casi modificati ${r.attested.summary.changedFixtures.weakness}. Non si presenta il campione non attestato come prova del codice esatto corrente.\n\n## Confronti individuali futuri congelati\n\n${frozenFiles().length} fixture congelate prima dei rispettivi kickoff con ora reale, baseline originale, proiezioni e probabilità individuali complete, evidenze, hash del codice e degli input. Prima cattura immutabile. ${r.prospective.pending.length} risultati in attesa, ${r.prospective.quarantine.length} quarantene. Non si acquisiscono esiti né si avvia un aggiornamento automatico. I precedenti congelamenti sui gol non sono stati trasformati o sovrascritti.\n\n${upcoming}\n\nMonza–Milan: nessun correttivo individuale dalla difficoltà contro blocco compatto; questo esperimento conserva i valori attuali. Le altre fixture senza meccanismo individuale applicabile restano invariate, con motivi di astensione nel JSON.\n\n## Esito e limiti\n\nCampione insufficiente per promuovere la proxy. Il controllo solo ruolo va letto insieme alla baseline: un eventuale piccolo vantaggio storico non dimostra che la conoscenza delle criticità aggiunga informazione. Nessuna conclusione per altri meccanismi, SOT, DUO o rendimento economico.\n\n${POLICY.limitations.map(x=>'- '+x).join('\n')}\n\n## Riproduzione e controlli\n\nnode --test scripts/research/test-individual-tactical-experiment.cjs\n\nnode scripts/research/individual-tactical-experiment.cjs\n\nnode scripts/research/individual-tactical-experiment.cjs --evaluate-only\n\nIl flag evaluate-only non crea nuovi congelamenti. La valutazione futura usa probabilità congelate e si mette in quarantena se cambia il codice di scoring/ricerca: nessuna reinterpretazione retroattiva. Output completi e tutte le astensioni in ${DIR}/results.json; snapshot in frozen/; protocollo e hash nella medesima cartella. Nota del metodo: docs/reports/individual-tactical-method-audit-2027-01-02.md.\n\nIntegrità file operativi: ${r.integrity.unchanged}, ${r.integrity.checkedFiles} file controllati. Controlli invarianti: ${r.tests.join('; ')}. Nessun commit, push o deploy.\n`;
}
async function main() {
  const args=process.argv.slice(2);assert(args.length===0||args.length===1&&args[0]==='--evaluate-only','Unknown arguments');
  const before=integrityState(),startedAt=new Date().toISOString(),hashes=codeHashes();
  const protocolFile=DIR+'/protocol.json';
  if(fs.existsSync(path.join(ROOT,protocolFile)))assert.equal(read(protocolFile).policyHash,sha256(POLICY),'POLICY_CHANGED');else save(protocolFile,{createdAt:startedAt,policyHash:sha256(POLICY),policy:POLICY},true);
  const inputs=tactical.load(),extract=await tactical.featureExtractor();inputs.names=new Map();
  for(const teamId of new Set(inputs.fixtures.flatMap(f=>[f.homeTeam,f.awayTeam]))) {
    const file='data/teams/'+teamId+'.json';if(!fs.existsSync(path.join(ROOT,file)))continue;
    const squad=read(file);inputs.hashes[file]=sha256(fs.readFileSync(path.join(ROOT,file),'utf8'));
    for(const p of squad.squad||[])inputs.names.set(p.id,p.name);
  }
  const result={executedAt:startedAt,policy:POLICY,
    publication:experiment(inputs,extract,inputs.latest,'publication-retrospective'),internal:experiment(inputs,extract,inputs.latest,'internal-availability'),attested:experiment(inputs,extract,inputs.sealed,'publication-retrospective')};
  result.freeze=args[0]==='--evaluate-only'?{created:[],existing:frozenFiles(),skipped:[]}:freeze(inputs,extract,new Date().toISOString(),hashes);
  result.prospective=evaluateFrozen(inputs,hashes);result.tests=[];
  for(const row of result.publication.rows) {
    const f=inputs.catalog.get(row.fixtureId),b=inputs.latest.get(f.id);
    assert.deepEqual(extract({...f,score:{home:99,away:99},teamStats:{home:{shots:999}}},b.prediction.generatedAt,inputs,row.features.timeMode).signals,row.features.signals,'TARGET_STATS_LEAKAGE');
    const perturbed={...inputs,current:{...inputs.current,records:[...inputs.current.records,...inputs.current.records.map(r=>({...r,id:'future-'+r.id,availableFrom:'2099-01-01'}))]}};
    assert.deepEqual(extract(f,b.prediction.generatedAt,perturbed,row.features.timeMode).signals,row.features.signals,'FUTURE_EVIDENCE_LEAKAGE');
    const ids=row.actuals.filter(a=>a.shots!==null).map(a=>a.teamId+':'+a.playerId);assert.equal(new Set(ids).size,ids.length);
    for(const v of POLICY.variants)assert.equal(row.metrics[v].players,row.metrics.baseline.players,'UNPAIRED_EVALUATION');
  }
  result.tests.push('budget titolari/panchina distinti invariati','SOT e minuti invariati','tiri >= SOT noti','target/future evidence invariance','outcomes abbinati per ID','nessun fallback legacy','unknown esclusi');
  const after=integrityState(),changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(f=>before[f]!==after[f]);
  result.integrity={unchanged:!changed.length,checkedFiles:Object.keys(before).length,changedFiles:changed};assert.equal(changed.length,0,'PRODUCTION_CHANGED');
  save(DIR+'/results.json',result);save(DIR+'/input-hashes.json',inputs.hashes);save(DIR+'/code-hashes.json',hashes);save(DIR+'/production-integrity.json',result.integrity);
  const addendum='\n## Perimetro del controllo e ricevute\n\nIl confronto con roleControl valuta due strategie complete sulle stesse fixture: il controllo tratta entrambi i gruppi sinistri, mentre weakness tratta solo la squadra con criticità avversaria. Non isola causalmente il valore dell’informazione tattica a parità di squadra trattata.\n\nLa versione v2 amplia soltanto le ricevute delle dipendenze del metodo e il controllo sui minuti: ipotesi, ruoli, coefficiente, campione e valori numerici restano gli stessi della prima esecuzione. Le prime catture v1 sono conservate, senza sovrascriverle, nella cartella individual-tactical-experiment-2027-01-02; i confronti individuali di riferimento sono i nuovi first v2, congelati anch’essi prima dei kickoff. Il codice v1 originale è conservato nella cartella v1 per audit.\n';
  fs.writeFileSync(path.join(ROOT,DOC),report(result,inputs)+addendum);
  console.log(JSON.stringify({report:DOC,publication:result.publication.summary,internal:result.internal.summary.changedFixtures,attestedFixtures:result.attested.summary.fixtures,
    frozen:frozenFiles().length,pending:result.prospective.pending.length,quarantine:result.prospective.quarantine,integrity:result.integrity},null,2));
}
module.exports={POLICY,roster,leftRecipient,forecast,actualRows,metrics,summarize,assertInvariants,experiment,codeHashes};
if(require.main===module)main().catch(error=>{console.error(error.stack);process.exitCode=1;});
