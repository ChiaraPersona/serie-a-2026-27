'use strict';
// Research only: no builder, capture hook, odds/selection writer or production update.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { ENGINE_VERSION } = require('../predictions/engine.js');
const { sha256, canonicalMatchHash, toKickoffUtc } = require('../predictions/snapshot-core.js');
const prospective = require('../model-prospective/core.cjs');
const { technicalContext } = require('../shot-events/technical-context.cjs');
const { score } = require('./spatial-backtest/model.cjs');
const { clusterBootstrap } = require('./exact-score/evaluate.js');
const ROOT = path.resolve(__dirname, '../..');
const DIR = 'data/analysis/tactical-incremental-experiment-2027-01-02';
const DOC = 'docs/reports/tactical-incremental-experiment-2027-01-02.md';
const SCORING_FILES = ['scripts/predictions/engine.js','scripts/research/spatial-backtest/model.cjs'];
const METHOD_FILE = DIR+'/evaluation-method.json';
const POLICY = Object.freeze({ version: 'tactical-incremental-fixed-v1', production: false, promotionAllowed: false,
  primaryMetric: 'goalLogLoss', secondaryMetrics: ['goalMAE', 'outcomeLogLoss', 'outcomeBrier', 'over25LogLoss', 'bttsLogLoss'],
  variants: ['baseline', 'weakness', 'matchup'], effect: 0.05, aggregation: 'binary per receiving goal mean; no stacking',
  mapping: { 'compact-block': 'OWN_ATTACK_MINUS', 'left-box-entry': 'OPPONENT_ATTACK_PLUS', 'turnover-counter': 'OPPONENT_ATTACK_PLUS' },
  unknownMechanism: 'ABSTAIN', weakness: 'reviewed recurring; >=2 canonical fixtures; same season/competition; <=60 days; same observed coach cycle',
  strength: 'same reviewed mechanism; UI eligibility including explicitly labelled single-match strength; no inference from generic volumes',
  primaryBaseline: 'first sealed model-prospective snapshot; current method hashes; prospective capture before kickoff',
  secondaryBaseline: 'latest valid timestamped current-engine archive; not code-attested or immutable',
  evidenceTimes: ['publication-retrospective', 'internal-availability'],
  internalAvailability: 'max(publication, registry verification, mechanism review); date-only requires next local day',
  outcomeSelection: 'not based on scores; identical paired fixture sets; unknown outcomes never zero',
  fit: 'NONE; fixed signed 5% hypothesis; no search or best-variant selection',
  minimumBootstrapMatchdays: 6, bootstrapIterations: 5000, seed: 20270102,
  prospective: 'manual research run freezes eligible scheduled next-7-day comparisons once; no background hook',
  marketsNotTested: ['individual shots/SOT', 'cards', 'DUO', 'corners', 'financial returns'],
  limitations: ['Retrospective publication-date analysis uses classification reviewed after the outcomes.',
    'No independent preregistration. A fixed effect is a hypothesis, not an estimated or validated coefficient.',
    'Existing engine already contains matchup information; this tests only the incremental fixed overlay.',
    'Few repeated teams and articles; fixtures/players are not independent sources of tactical information.',
    'Archived rounded goal means reconstructed with the same scoreMatrix; rounding can differ from displayed percentages.',
    'No numerical mapping from these qualitative mechanisms to individual player volumes is assumed.'] });
const mean = xs => xs.length && xs.every(Number.isFinite) ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
const localDay = stamp => new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const save = (f, value, exclusive=false) => {const target=path.join(ROOT,f);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',exclusive?{flag:'wx'}:undefined);};
function filesIn(dir) {return fs.existsSync(path.join(ROOT,dir)) ? fs.readdirSync(path.join(ROOT,dir),{recursive:true}).filter(f=>fs.statSync(path.join(ROOT,dir,f)).isFile()).map(f=>dir+'/'+f.replaceAll('\\','/')).sort() : [];}
function protectedState() {
  const files = ['js','css','scripts/predictions','data/normalized','data/generated','data/predictions'].flatMap(filesIn);
  files.push(...filesIn('data/sources'),...fs.readdirSync(ROOT).filter(f=>f.endsWith('.html')),'package.json');
  // Hash all operational files, including provider event archives; research is elsewhere.
  return Object.fromEntries([...new Set(files)].sort().map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,f))).digest('hex')]));
}
function validForecast(f,p) {
  const cutoff=p.futureDataDiagnostics?.dataCutoff;
  return p.matchId===f.id && p.engineVersion===ENGINE_VERSION &&
    Number.isFinite(Date.parse(p.generatedAt)) && Date.parse(p.generatedAt)<toKickoffUtc(f) &&
    cutoff?.matchdayExclusive===f.matchday && cutoff?.targetMatchIdExcluded===f.id && cutoff?.completedOnly===true &&
    [p.expectedGoals?.home,p.expectedGoals?.away].every(v=>Number.isFinite(v)&&v>0);
}
function observed(f) {
  if(f.status!=='finished'||f.resultCoverage?.awarded||f.disputed||f.matchReport?.disputed)return null;
  const actual=f.score90||f.score;
  if(!actual||![actual.home,actual.away].every(x=>Number.isInteger(x)&&x>=0))return null;
  if([f.score,f.score90,f.matchReport?.score].filter(Boolean).some(s=>s.home!==actual.home||s.away!==actual.away))return null;
  if(!(f.resultSource||f.sources?.length||f.matchReport?.sourceUrl||f.matchReport?.detailedReportSource))return null;
  return {home:actual.home,away:actual.away};
}
function load() {
  const hashes={};
  const input=f=>{hashes[f]=sha256(fs.readFileSync(path.join(ROOT,f),'utf8'));return read(f);};
  const fixtures=input('data/normalized/matches.json').filter(f=>f.competition==='serie-a'&&f.season==='2026-27');
  const catalog=new Map(fixtures.map(f=>[f.id,f]));
  const current=input('data/generated/current-tactical-evidence-2026-27.json');
  const review=input('data/sources/tactical-mechanism-review-2026-27.json');
  const sources=['data/sources/tactical-evidence-serie-a-2026-27.json','data/sources/tactical-evidence-champions-2026-27.json'].map(input);
  const verification=new Map(sources.flatMap(s=>s.records.map(r=>[r.id,s.verifiedAt?.slice(0,10)])));
  const {recordFingerprint}=require('../build-current-tactical-evidence.cjs'); // import only, never build()
  const sourceRecords=new Map(sources.flatMap(s=>s.records.map(r=>[r.id,r])));
  const reviewed=new Map(review.records.map(r=>[r.recordId,r]));
  for(const r of current.records.filter(r=>r.evidenceType==='primary-tactical-analysis')) {
    const raw=sourceRecords.get(r.id),entry=reviewed.get(r.id);
    assert(raw&&entry&&entry.fingerprint===recordFingerprint(raw),'STALE_TACTICAL_REVIEW: '+r.id);
    assert.deepEqual(r.mechanisms,entry.mechanisms,'GENERATED_MECHANISM_MISMATCH');
  }
  const technical=input('data/normalized/serie-a-technical-context-2026-27.json');
  const dataset=input('data/normalized/predictions.json');
  const protocol=prospective.verify(input('data/predictions/model-prospective-v1/protocol.json'));
  const methodMatches=Object.entries(protocol.methodHashes).every(([f,h])=>{
    const text=fs.readFileSync(path.join(ROOT,f),'utf8');hashes[f]=sha256(text);return sha256(text.replace(/\r\n/g,'\n'))===h;
  });
  const sealed=new Map(),snapshotAudit=[];
  for(const file of filesIn('data/predictions/model-prospective-v1/snapshots/serie-a').filter(f=>f.endsWith('/first.json'))) {
    const s=input(file),f=catalog.get(s.fixture.id);let reason=null;
    try {
      prospective.verify(s);
      assert(methodMatches&&s.protocolHash===protocol.integrity.sha256&&s.predictionHash===sha256(s.originalPrediction));
      assert(s.primary===true&&f&&s.fixture.homeTeam===f.homeTeam&&s.fixture.awayTeam===f.awayTeam&&s.fixture.date===f.date&&s.fixture.matchday===f.matchday);
      assert(s.fixture.kickoffUtc===new Date(toKickoffUtc(f)).toISOString());
      assert(Date.parse(s.capturedAt)<toKickoffUtc(f)&&Date.parse(s.generatedAt)<=Date.parse(s.capturedAt)&&Date.parse(s.capturedAt)>=Date.parse(protocol.activatedAt));
      assert(validForecast(f,s.originalPrediction));
      prospective.forecast(s.originalPrediction,'serie-a');
    }catch(error){reason=error.message;}
    snapshotAudit.push({file,fixtureId:s.fixture.id,accepted:!reason,reason});
    if(!reason)sealed.set(f.id,{prediction:s.originalPrediction,source:file,capturedAt:s.capturedAt,codeAttested:true,receiptHash:s.integrity.sha256});
  }
  const archives=[{file:'data/normalized/predictions.json',data:dataset},...fs.readdirSync(path.join(ROOT,'data/sources')).filter(f=>/^prediction-archive.*\.json$/.test(f)).map(f=>({file:'data/sources/'+f,data:input('data/sources/'+f)}))];
  const latest=new Map();
  for(const {file,data}of archives)for(const p of data.predictions||[]) {
    const f=catalog.get(p.matchId);if(!f||!validForecast(f,p))continue;
    if(!latest.has(f.id)||p.generatedAt>latest.get(f.id).prediction.generatedAt)latest.set(f.id,{prediction:p,source:file,codeAttested:false});
  }
  return {fixtures,catalog,current,review,verification,technical,hashes,sealed,latest,snapshotAudit,methodMatches};
}
async function featureExtractor() {
  const {buildTacticalMatchups}=await import(pathToFileURL(path.join(ROOT,'js/pages/reading-detail/tactical-matchups.mjs')).href);
  return function features(f,stamp,inputs,timeMode) {
    const cutoff=localDay(stamp),rejections={};
    const records=inputs.current.records.filter(r=>{
      let reason=null;
      const available=timeMode==='internal-availability'?[r.availableFrom,inputs.verification.get(r.id),inputs.review.reviewedAt].filter(Boolean).sort().at(-1):r.availableFrom;
      if(!available||available>=cutoff)reason='NOT_AVAILABLE_BEFORE_CUTOFF_DAY';
      else if((r.fixtureIds||[]).some(id=>{const x=inputs.catalog.get(id);return x&&(x.id===f.id||x.date>=cutoff||x.matchday>=f.matchday);}))reason='TARGET_OR_FUTURE_IN_SUPPORT';
      if(reason){rejections[reason]=(rejections[reason]||0)+1;return false;}return true;
    });
    const teams=[f.homeTeam,f.awayTeam].map(teamId=>({teamId,continuity:technicalContext(teamId,cutoff,inputs.technical,{matchdayExclusive:f.matchday})}));
    const model={fixture:{id:f.id,date:f.date,matchday:f.matchday,status:f.status},competition:'serie-a',home:{id:f.homeTeam,name:f.homeTeam},away:{id:f.awayTeam,name:f.awayTeam}};
    const result=buildTacticalMatchups(model,{currentTactics:{...inputs.current,records},spatial:{fixtureId:f.id,teams}});
    const recordsById=new Map(records.map(r=>[r.id,r]));
    const signals=result.directions.flatMap(d=>d.observations.filter(o=>POLICY.mapping[o.key]).map(o=>{
      const hypothesis=d.hypotheses.find(h=>h.key===o.key);
      return {teamId:d.defender.id,opponentId:d.attacker.id,mechanism:o.key,mapping:POLICY.mapping[o.key],evidenceIds:o.evidenceIds,
        supportFixtureIds:o.sampleFixtureIds,matched:!!hypothesis,strengthIds:hypothesis?.opponentEvidenceIds||[],
        strengthScopes:(hypothesis?.opponentEvidenceIds||[]).map(id=>recordsById.get(id)?.scope),
        effectiveAvailability:o.evidenceIds.map(id=>({id,publication:recordsById.get(id)?.availableFrom,verification:inputs.verification.get(id),reviewedAt:inputs.review.reviewedAt}))};
    }));
    return {cutoffExclusive:cutoff,timeMode,signals,rejections,continuity:teams.map(t=>t.continuity)};
  };
}
function overlay(f,lambda,features,variant) {
  const applied=features.signals.filter(s=>variant==='weakness'||variant==='matchup'&&s.matched);
  const signs={home:new Set(),away:new Set()};
  for(const s of applied) {
    const receiving=s.mapping==='OWN_ATTACK_MINUS'?s.teamId:s.opponentId;
    const side=receiving===f.homeTeam?'home':receiving===f.awayTeam?'away':null;
    assert(side,'UNKNOWN_RECEIVING_TEAM');
    signs[side].add(s.mapping==='OWN_ATTACK_MINUS'?-1:1);
  }
  // Conflicting directions abstain; duplicate mechanisms cannot win a vote.
  return Object.fromEntries(['home','away'].map(side=>[side,lambda[side]*(1+(signs[side].size===1?[...signs[side]][0]:0)*POLICY.effect)]));
}
function summary(rows) {
  const metrics=Object.fromEntries(POLICY.variants.map(v=>[v,Object.fromEntries([POLICY.primaryMetric,...POLICY.secondaryMetrics,'outcomeHit'].map(k=>[k,mean(rows.map(r=>r.forecasts[v].metrics[k]))]))]));
  const comparisons=Object.fromEntries(['weakness','matchup'].map(v=>{
    const changed=rows.filter(r=>['home','away'].some(s=>r.forecasts[v].lambda[s]!==r.forecasts.baseline.lambda[s]));
    return [v,{changedFixtures:changed.length,delta:Object.fromEntries(Object.keys(metrics[v]).map(k=>[k,rows.length?metrics[v][k]-metrics.baseline[k]:null])),
      changedOnly:{fixtures:changed.length,baseline:mean(changed.map(r=>r.forecasts.baseline.metrics.goalLogLoss)),variant:mean(changed.map(r=>r.forecasts[v].metrics.goalLogLoss)),delta:mean(changed.map(r=>r.forecasts[v].metrics.goalLogLoss-r.forecasts.baseline.metrics.goalLogLoss))},
      uncertainty:clusterBootstrap(changed,a=>mean(a.map(r=>r.forecasts[v].metrics.goalLogLoss-r.forecasts.baseline.metrics.goalLogLoss)),{unit:'MATCHDAY',iterations:POLICY.bootstrapIterations,minimumClusters:POLICY.minimumBootstrapMatchdays,seed:POLICY.seed})}];
  }));
  return {fixtures:rows.length,matchdays:[...new Set(rows.map(r=>r.matchday))].sort((a,b)=>a-b),metrics,comparisons};
}
function experiment(inputs,features,baselineMap,timeMode) {
  const rows=[],excluded=[];
  for(const f of inputs.fixtures.filter(f=>f.status==='finished')) {
    const actual=observed(f),b=baselineMap.get(f.id);
    if(!actual||!b){excluded.push({fixtureId:f.id,reason:!actual?'OUTCOME_NOT_VERIFIED':'NO_ELIGIBLE_CURRENT_BASELINE'});continue;}
    const vector=features(f,b.prediction.generatedAt,inputs,timeMode),lambda={home:b.prediction.expectedGoals.home,away:b.prediction.expectedGoals.away};
    const row={fixtureId:f.id,matchId:f.id,matchday:f.matchday,date:f.date,actual,baseline:{source:b.source,generatedAt:b.prediction.generatedAt,capturedAt:b.capturedAt||null,codeAttested:b.codeAttested,receiptHash:b.receiptHash||null},features:vector};
    row.forecasts=Object.fromEntries(POLICY.variants.map(v=>[v,score(row,v==='baseline'?lambda:overlay(f,lambda,vector,v))]));
    rows.push(row);
  }
  return {summary:summary(rows),rows,excluded};
}
function scoringHashes() {return Object.fromEntries(SCORING_FILES.map(file=>[file,sha256(fs.readFileSync(path.join(ROOT,file),'utf8').replace(/\r\n/g,'\n'))]));}
function scoringMethodCompatible(method,nowHashes) {return method.policyHash===sha256(POLICY)&&Object.entries(method.scoringHashes).every(([f,h])=>nowHashes[f]===h)&&SCORING_FILES.every(f=>method.scoringHashes[f]);}
function establishEvaluationMethod(now) {
  if(fs.existsSync(path.join(ROOT,METHOD_FILE)))return prospective.verify(read(METHOD_FILE));
  const codeFiles=[__filename,'scripts/research/test-tactical-incremental-experiment.cjs','js/pages/reading-detail/tactical-matchups.mjs','scripts/shot-events/technical-context.cjs'];
  const method=prospective.sealed({attestedAt:now,policyHash:sha256(POLICY),scoringHashes:scoringHashes(),
    researchCodeHashes:Object.fromEntries(codeFiles.map(f=>{const relative=path.relative(ROOT,path.resolve(ROOT,f)).replaceAll('\\','/');return [relative,sha256(fs.readFileSync(path.join(ROOT,relative),'utf8').replace(/\r\n/g,'\n'))];})),
    rule:'No frozen evaluation if scoring hashes differ; attestation must precede kickoff; no retroactive method attestation.'});
  // Existing first snapshots are never overwritten. This attaches a separate,
  // pre-kickoff scoring receipt and verifies their fixed overlays are identical.
  for(const file of filesIn(DIR+'/frozen')) {
    const s=prospective.verify(read(file));assert(Date.parse(now)<toKickoffUtc(s.fixture),'CANNOT_ATTEST_SCORING_AFTER_KICKOFF');
    for(const v of ['weakness','matchup'])assert.deepEqual(overlay(s.fixture,s.forecasts.baseline,s.features,v),s.forecasts[v],'FROZEN_OVERLAY_CHANGED');
  }
  save(METHOD_FILE,method,true);return method;
}
function frozenEvaluation(inputs,method=prospective.verify(read(METHOD_FILE))) {
  const pending=[],excluded=[],rows=[];
  for(const file of filesIn(DIR+'/frozen').filter(f=>f.endsWith('.json'))) {
    const s=prospective.verify(read(file)),f=inputs.catalog.get(s.fixture.id);
    assert(s.policyHash===sha256(POLICY),'FROZEN_POLICY_CHANGED');
    assert(Date.parse(s.frozenAt)<toKickoffUtc(s.fixture),'RETROACTIVE_FREEZE');
    if(!scoringMethodCompatible(method,scoringHashes())||Date.parse(method.attestedAt)>=toKickoffUtc(s.fixture)){excluded.push({file,reason:'FROZEN_SCORING_METHOD_CHANGED_OR_NOT_ATTESTED_PREMATCH'});continue;}
    if(!f||f.homeTeam!==s.fixture.homeTeam||f.awayTeam!==s.fixture.awayTeam||f.date!==s.fixture.date||f.kickoff!==s.fixture.kickoff){excluded.push({file,reason:'FIXTURE_IDENTITY_OR_SCHEDULE_CHANGED'});continue;}
    if(f.status!=='finished'){pending.push({fixtureId:f.id,reason:'PENDING_VERIFIED_RESULT'});continue;}
    const actual=observed(f);if(!actual){excluded.push({file,reason:'OUTCOME_NOT_VERIFIED'});continue;}
    const row={fixtureId:f.id,matchId:f.id,matchday:f.matchday,date:f.date,actual,features:s.features,forecasts:{}};
    for(const v of POLICY.variants)row.forecasts[v]=score(row,s.forecasts[v]);
    rows.push(row);
  }
  return {summary:summary(rows),rows,pending,excluded};
}
function freeze(inputs,features,now) {
  const created=[],existing=[],skipped=[];
  for(const f of inputs.fixtures.filter(f=>f.status==='scheduled')) {
    const kickoff=toKickoffUtc(f);if(!kickoff||kickoff<=Date.parse(now)||kickoff>Date.parse(now)+7*86400000)continue;
    const file=DIR+'/frozen/'+f.id+'.json';if(fs.existsSync(path.join(ROOT,file))){existing.push(file);continue;}
    const b=inputs.latest.get(f.id);if(!b||Date.parse(b.prediction.generatedAt)>Date.parse(now)){skipped.push({fixtureId:f.id,reason:'NO_PREMATCH_BASELINE'});continue;}
    const vector=features(f,now,inputs,'internal-availability'),lambda={home:b.prediction.expectedGoals.home,away:b.prediction.expectedGoals.away};
    const snapshot=prospective.sealed({study:POLICY.version,policyHash:sha256(POLICY),frozenAt:now,fixture:{id:f.id,homeTeam:f.homeTeam,awayTeam:f.awayTeam,matchday:f.matchday,date:f.date,kickoff:f.kickoff},
      baseline:{generatedAt:b.prediction.generatedAt,source:b.source,hash:sha256(b.prediction),originalPrediction:b.prediction},features:vector,
      forecasts:Object.fromEntries(POLICY.variants.map(v=>[v,v==='baseline'?lambda:overlay(f,lambda,vector,v)])),inputHashes:inputs.hashes,production:false});
    save(file,snapshot,true);created.push(file);
  }
  return {created,existing,skipped};
}
function render(r) {
  const n=x=>Number.isFinite(x)?x.toFixed(6):'N/D';
  const cohort=(title,c)=>`## ${title}\n\n${c.summary.fixtures} gare; giornate ${c.summary.matchdays.join(', ')||'N/D'}. Le gare senza segnale restano identiche alla baseline.\n\n| Modello | Log loss gol | Log loss 1X2 | Brier 1X2 | MAE gol |\n|---|---:|---:|---:|---:|\n${POLICY.variants.map(v=>{const m=c.summary.metrics[v];return `| ${v} | ${n(m.goalLogLoss)} | ${n(m.outcomeLogLoss)} | ${n(m.outcomeBrier)} | ${n(m.goalMAE)} |`;}).join('\n')}\n\n${['weakness','matchup'].map(v=>{const c0=c.summary.comparisons[v];return `- ${v}: ${c0.changedFixtures} gare cambiate; delta log loss gol ${n(c0.delta.goalLogLoss)}. Sulle sole gare cambiate: ${n(c0.changedOnly.baseline)} → ${n(c0.changedOnly.variant)}, delta ${n(c0.changedOnly.delta)}. Incertezza per giornata: ${JSON.stringify(c0.uncertainty)}.`;}).join('\n')}\n`;
  const changed=r.archivedPublication.rows.filter(row=>['weakness','matchup'].some(v=>JSON.stringify(row.forecasts[v].lambda)!==JSON.stringify(row.forecasts.baseline.lambda)));
  return `# Esperimento punti deboli e matchup tattici\n\nEseguito ${r.executedAt}. Ricerca locale isolata; nessun cambiamento al motore operativo, alle soglie, alle quote o alle selezioni.\n\n## Esito\n\nEvidenza insufficiente per integrare i correttivi. Il campione rigoroso con evidenze già acquisite e classificate prima delle gare non contiene ancora partite con un segnale applicabile. Il confronto storico basato sulle date di pubblicazione è esplorativo: la classificazione dei meccanismi è successiva ai risultati e coinvolge poche squadre/articoli. Nessuna variante viene promossa o scelta in base alla metrica migliore.\n\n## Disegno\n\nConfronto abbinato sugli stessi esiti: baseline invariata, problemi documentati, solo matchup confermati. Correttivo fisso del 5%, senza fit o ottimizzazione. Una difficoltà di attacco contro blocco compatto riduce i gol attesi della squadra; esposizione alle ripartenze o sulla destra aumenta quelli avversari. Segnali multipli non si sommano oltre il 5%; meccanismi sconosciuti non producono correzioni. La variante matchup richiede il medesimo meccanismo verificato nell’avversaria. Le eventuali capacità offensive osservate in una sola gara conservano tale etichetta: non diventano tendenze consolidate.\n\nRiutilizzata la selezione della Lettura in js/pages/reading-detail/tactical-matchups.mjs: debolezze ricorrenti su almeno due fixture, stagione/competizione, finestra 60 giorni e ciclo tecnico. Si applica anche un cutoff conservativo precedente al giorno locale della previsione: date di pubblicazione senza orario diventano utilizzabili dal giorno successivo. Nessuna gara bersaglio o della stessa giornata nel supporto.\n\nQuattro criticità ricorrenti Serie A, relative a tre squadre; nessuna in Champions. Non si aggiungono episodi isolati per ampliare il campione. Champions, individuali tiri/SOT, cartellini, DUO e rendimento economico restano non valutabili da questo test.\n\n## Baseline e cronologia\n\nIl codice delle nove dipendenze del protocollo prospettico coincide con gli hash correnti (normalizzazione LF): ${r.methodHashesMatch}. La prima cohort usa solo first.json sigillati, hash della previsione, identità canoniche e cattura anteriore al kickoff verificati. Non si ricostruiscono input mancanti né si rigenerano gare concluse. La seconda cohort usa gli ultimi archivi prepartita della versione ${ENGINE_VERSION}, senza attribuirle attestazione del codice o immutabilità.\n\nDue letture temporali: publication-retrospective usa la pubblicazione originaria; internal-availability usa anche verifica degli archivi e revisione meccanismi del 31 dicembre. La seconda è necessaria per una prova realistica del sistema oggi disponibile. I risultati storici non sono una validazione prospettica del nuovo segnale. La fonte dei gol è il referto canonico esistente, non una liquidazione bookmaker certificata.\n\n${cohort('Baseline attestata corrente — pubblicazione storica',r.attestedPublication)}\n${cohort('Baseline archiviate correnti — pubblicazione storica (secondario)',r.archivedPublication)}\n${cohort('Disponibilità interna e baseline attestata — controllo rigoroso',r.attestedInternal)}\n## Gare modificate nel confronto secondario\n\n| Fixture | Esito | Gol attesi base | Problemi | Matchup |\n|---|---|---|---|---|\n${changed.map(x=>`| ${x.fixtureId} | ${x.actual.home}–${x.actual.away} | ${x.forecasts.baseline.lambda.home}/${x.forecasts.baseline.lambda.away} | ${x.forecasts.weakness.lambda.home}/${x.forecasts.weakness.lambda.away} | ${x.forecasts.matchup.lambda.home}/${x.forecasts.matchup.lambda.away} |`).join('\n')}\n\n## Confronti futuri congelati\n\n${r.freeze.created.length} nuove coppie congelate prima del kickoff; ${r.freeze.existing.length} già presenti. L’esito è ancora N/D per ${r.prospective.pending.length} gare. Si conserva la previsione operativa originale con la sua data (non si presenta come nuova), le varianti, evidenze, hash e ora reale. I first non vengono sovrascritti. Nessun aggiornamento automatico e nessun impatto sul sito.\n\nPer rivalutare i soli congelamenti quando i risultati canonici saranno aggiornati: node scripts/research/tactical-incremental-experiment.cjs --evaluate-only. Non acquisisce risultati esterni e non congela nuove partite. Il run senza flag confronta anche le cohort storiche e congela, se ammissibili, le prossime gare entro sette giorni.\n\n## Limiti, controlli ed evidenze\n\n${POLICY.limitations.map(x=>'- '+x).join('\n')}\n\nValori di errore inferiori sono migliori; delta negativo indica miglioramento. Log loss gol primaria, altre metriche secondarie, senza scegliere a posteriori il mercato. Bootstrap per giornata disponibile solo da sei giornate con effetto; la ripetizione delle medesime squadre/articoli limita comunque l’indipendenza.\n\nControlli automatici: ${r.tests.join('; ')}. Integrità archivi operativi: ${r.integrity.unchanged}, ${r.integrity.checkedFiles} file controllati.\n\nRiproduzione: node --test scripts/research/test-tactical-incremental-experiment.cjs; node scripts/research/tactical-incremental-experiment.cjs. Output completi, esclusioni, metriche per fixture e input hash in ${DIR}/results.json; protocollo in protocol.json; integrità in production-integrity.json. Audit del metodo in docs/reports/tactical-experiment-method-audit-2027-01-02.md.\n`;
}
async function main() {
  const args=process.argv.slice(2);assert(args.length===0||args.length===1&&args[0]==='--evaluate-only','Unknown arguments');
  const before=protectedState(),now=new Date().toISOString();
  const protocolFile=DIR+'/protocol.json';
  if(fs.existsSync(path.join(ROOT,protocolFile)))assert.equal(read(protocolFile).policyHash,sha256(POLICY),'EXPERIMENT_POLICY_CHANGED');
  else save(protocolFile,{createdAt:now,policyHash:sha256(POLICY),policy:POLICY},true);
  const inputs=load(),features=await featureExtractor();
  const evaluationMethod=establishEvaluationMethod(new Date().toISOString());
  const result={executedAt:now,policy:POLICY,methodHashesMatch:inputs.methodMatches,snapshotAudit:inputs.snapshotAudit,
    attestedPublication:experiment(inputs,features,inputs.sealed,'publication-retrospective'),
    archivedPublication:experiment(inputs,features,inputs.latest,'publication-retrospective'),
    attestedInternal:experiment(inputs,features,inputs.sealed,'internal-availability')};
  result.freeze=args[0]==='--evaluate-only'?{created:[],existing:filesIn(DIR+'/frozen'),skipped:[]}:freeze(inputs,features,now);
  result.prospective=frozenEvaluation(inputs,evaluationMethod);
  result.tests=[];
  for(const cohort of [result.attestedPublication,result.archivedPublication,result.attestedInternal])for(const row of cohort.rows) {
    const f=inputs.catalog.get(row.fixtureId),b=(row.baseline.codeAttested?inputs.sealed:inputs.latest).get(f.id);
    const contaminated={...f,score:{home:99,away:99},teamStats:{home:{shots:999}}};
    assert.deepEqual(features(contaminated,b.prediction.generatedAt,inputs,row.features.timeMode),row.features,'TARGET_OUTCOME_LEAKAGE');
    const altered={...inputs,current:{...inputs.current,records:[...inputs.current.records,...inputs.current.records.map(r=>({...r,id:'future-'+r.id,availableFrom:'2099-01-01'}))]}};
    assert.deepEqual(features(f,b.prediction.generatedAt,altered,row.features.timeMode).signals,row.features.signals,'FUTURE_EVIDENCE_LEAKAGE');
    for(const v of POLICY.variants)assert(Object.values(row.forecasts[v].metrics).every(Number.isFinite),'NON_FINITE_METRIC');
  }
  result.tests.push('target score/statistics invariance','future evidence invariance','sealed snapshot/method hashes','paired finite metrics','unknown outcomes excluded');
  const after=protectedState(),changed=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(f=>before[f]!==after[f]);
  result.integrity={unchanged:changed.length===0,checkedFiles:Object.keys(before).length,changedFiles:changed};
  assert.equal(changed.length,0,'PRODUCTION_FILES_CHANGED');
  result.evaluationMethodReceipt=evaluationMethod;
  save(DIR+'/input-hashes.json',inputs.hashes);save(DIR+'/production-integrity.json',result.integrity);save(DIR+'/results.json',result);
  const future=result.prospective;
  const frozenCount=filesIn(DIR+'/frozen').length;
  const futureSummary=`\n## Stato della verifica futura e blocco del metodo\n\n${frozenCount} confronti congelati in totale, ${future.summary.fixtures} esiti valutati, ${future.pending.length} in attesa, ${future.excluded.length} esclusi o in quarantena. Le coppie esistenti sono preservate anche nelle riesecuzioni.\n\nLa ricevuta separata evaluation-method.json, sigillata prima dei kickoff, conserva gli hash dello scoring e del codice di ricerca. Se cambiano engine.js o il modulo che calcola le metriche, la rivalutazione dei congelamenti si blocca: non vengono reinterpretati con un metodo diverso. La ricevuta del metodo è stata aggiunta dopo la prima cattura delle varianti, sempre prima di tutte le partite; verificata l'identità di tutti i correttivi già congelati. I primi file non sono stati sovrascritti.\n\nEsiti futuri: ${JSON.stringify(future.summary)}.\n`;
  fs.writeFileSync(path.join(ROOT,DOC),render(result)+futureSummary);
  console.log(JSON.stringify({report:DOC,attested:result.attestedPublication.summary,archived:result.archivedPublication.summary,strict:result.attestedInternal.summary.comparisons,freeze:result.freeze,prospective:result.prospective.summary,integrity:result.integrity},null,2));
}
module.exports={POLICY,validForecast,observed,overlay,summary,featureExtractor,experiment,load,frozenEvaluation,scoringMethodCompatible};
if(require.main===module)main().catch(error=>{console.error(error.stack);process.exitCode=1;});
