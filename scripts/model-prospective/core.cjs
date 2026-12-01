'use strict';
// Internal, read-only consumers of operational forecasts. No prediction builder is called.
const fs=require('node:fs'),path=require('node:path');
const {sha256,canonicalMatchHash,toKickoffUtc}=require('../predictions/snapshot-core.js');
const {scoreMatrix}=require('../predictions/engine.js');
const {conditionScores}=require('../champions/european-reading.cjs');
const BASE='data/predictions/model-prospective-v1', REPORT='data/analysis/model-prospective-v1';
const METHODS=['scripts/model-prospective/core.cjs','scripts/model-prospective/run.cjs','scripts/predictions/engine.js',
 'scripts/predictions/snapshot-core.js','scripts/champions/european-reading.cjs','scripts/champions/xgot-result.cjs',
 'scripts/champions/opta-result-policy.cjs','data/normalized/champions-opta-result-model.json','data/sources/xgot-operational-policy.json'];
const read=(root,file)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=a=>a.reduce((n,x)=>n+x,0),avg=a=>a.length?sum(a)/a.length:null;
function save(root,file,value,exclusive=false){
 const name=path.join(root,file);fs.mkdirSync(path.dirname(name),{recursive:true});
 fs.writeFileSync(name,JSON.stringify(value,null,2)+'\n',exclusive?{flag:'wx'}:undefined);
}
function sealed(value){return {...value,integrity:{algorithm:'SHA-256',sha256:canonicalMatchHash(value)}};}
function verify(value){if(value.integrity?.sha256!==canonicalMatchHash(value))throw Error('PROSPECTIVE_INTEGRITY_FAILED');return value;}
function methodHashes(root){return Object.fromEntries(METHODS.map(file=>[file,sha256(fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n'))]));}
function initialize(root){
 const file=BASE+'/protocol.json',hashes=methodHashes(root);
 if(fs.existsSync(path.join(root,file))){const p=verify(read(root,file));if(sha256(p.methodHashes)!==sha256(hashes))throw Error('PROSPECTIVE_METHOD_CHANGED_NEW_STUDY_REQUIRED');return p;}
 const p=sealed({schemaVersion:1,studyId:'operational-opta-xgot-prospective-v1',activatedAt:new Date().toISOString(),
  clockPolicy:'LOCAL_SYSTEM_UTC; no backdating; no external timestamp certification',methodHashes:hashes,
  criteria:{minimumFixtures:100,minimumWeeks:6,logLoss95CIUpperBelow:0,brierMustNotWorsen:true,eceMaximumWorsening:0.01},
  criteriaOrigin:'Existing xgot-prospective evaluation-method.json; research signal only, no automatic approval',
  maximumForecastAgeHours:48,bootstrapReplicates:2000,probabilityFloor:1e-12,
  primary:'First eligible capture per fixture; revisions excluded from primary evaluation',
  markets:['1X2','over1.5','over2.5','over3.5','BTTS','exact-score','goals'],
  comparisons:['without-xgot','technical-before-opta'],
  limitations:['Technical-before-opta is the serialized technical baseline, not a reconstruction of the former Elo model.',
   'Team counts receive descriptive MAE/bias only, without an invented reference or probability distribution. Individual markets, DUO, woodwork and financial returns have no new validation or approval in this study.',
   'Exact-score/goals comparisons are diagnostic; 1X2 gates do not validate other markets.'],
  predictiveUseApproved:false,certifiedProviderSettlement:false});
 save(root,file,p,true);return p;
}
function probabilities(matrix){return [0,1,2].map(k=>sum(matrix.filter(s=>(s.home>s.away?0:s.home===s.away?1:2)===k).map(s=>s.probability)));}
function validMatrix(matrix){return Array.isArray(matrix)&&matrix.length>0&&matrix.every(s=>Number.isInteger(s.home)&&s.home>=0&&Number.isInteger(s.away)&&s.away>=0&&finite(s.probability)&&s.probability>=0)&&Math.abs(sum(matrix.map(s=>s.probability))-1)<1e-8&&new Set(matrix.map(s=>s.home+':'+s.away)).size===matrix.length;}
function validGoals(g){return g&&[g.home,g.away].every(x=>finite(x)&&x>0);}
function forecast(prediction,competition){
 if(!validGoals(prediction.expectedGoals))throw Error('MISSING_EXPECTED_GOALS');
 const p=competition==='serie-a'?['1','X','2'].map(k=>prediction.probabilities?.final?.[k]/100):['home','draw','away'].map(k=>prediction.probabilities?.[k]/100);
 if(p.some(v=>!finite(v)||v<0||v>1)||Math.abs(sum(p)-1)>0.0011)throw Error('INVALID_PUBLISHED_PROBABILITIES');
 const components=prediction.expectedGoals.components||{},european=components.europeanReading;
 const matrix=competition==='champions-league'&&european?.applied?prediction.scoreDistribution:scoreMatrix(prediction.expectedGoals.home,prediction.expectedGoals.away,7);
 if(!validMatrix(matrix))throw Error('INVALID_OR_MISSING_SCORE_DISTRIBUTION');
 if(probabilities(matrix).some((v,i)=>Math.abs(v-p[i])>0.0011))throw Error('PUBLISHED_MATRIX_PROBABILITIES_CONFLICT');
 const references={},unavailable=[];
 if(components.xgot?.applied&&validGoals(components.xgot.unadjusted)){
  let base=scoreMatrix(components.xgot.unadjusted.home,components.xgot.unadjusted.away,7);
  if(european?.applied){
   const before=prediction.resultModel?.probabilitiesBeforeXgot;
   if(before){base=conditionScores({expected:{...components.xgot.unadjusted,components:{}},matrix:base},{status:'PRELIMINARY',probabilities:before}).matrix;}
   else base=null;
  }
  if(base)references['without-xgot']={matrix:base,p:probabilities(base),method:'Serialized unadjusted goals; existing scoreMatrix and, for Champions, existing conditionScores with probabilitiesBeforeXgot'};
  else unavailable.push({comparison:'without-xgot',reason:'MISSING_PRE_XGOT_OPTA_PROBABILITIES'});
 }else unavailable.push({comparison:'without-xgot',reason:'XGOT_NOT_APPLIED_OR_UNADJUSTED_GOALS_MISSING'});
 if(competition==='champions-league'&&prediction.resultModel?.type==='OPTA_CLUB_RATING_RESULT'&&european?.applied&&validGoals(european.baseline)){
  const matrix=scoreMatrix(european.baseline.home,european.baseline.away,7),p=probabilities(matrix);
  if(!Array.isArray(european.baselineProbabilities)||p.some((v,i)=>Math.abs(v-european.baselineProbabilities[i])>1e-8))throw Error('TECHNICAL_BASELINE_RECEIPT_CONFLICT');
  references['technical-before-opta']={matrix,p,method:'Serialized technical score distribution before Opta outcome conditioning; xGOT retained; not the former Elo model'};
 }
 const versions={engineVersion:prediction.engineVersion||null,resultModelId:prediction.resultModel?.modelId||null,readingModelId:european?.modelId||null};
 return {published:{p,matrix,goals:{home:prediction.expectedGoals.home,away:prediction.expectedGoals.away}},references,unavailable,versions};
}
function eligibility(f,p,generatedAt,now,protocol){
 const kickoff=toKickoffUtc(f),stamp=Date.parse(generatedAt),clock=Date.parse(now);
 if(!Number.isFinite(clock)||!kickoff||f.status!=='scheduled'||kickoff<=clock)return 'NOT_FUTURE_SCHEDULED';
 if(clock<Date.parse(protocol.activatedAt))return 'BEFORE_PROTOCOL_ACTIVATION';
 if(!Number.isFinite(stamp)||stamp>clock||stamp>=kickoff)return 'FORECAST_CHRONOLOGY_UNPROVEN';
 if(clock-stamp>protocol.maximumForecastAgeHours*3600000)return 'STALE_FORECAST';
 if(p.resultModel?.ratingsAvailableAt&&Date.parse(p.resultModel.ratingsAvailableAt)>stamp)return 'RATING_NOT_AVAILABLE_AT_FORECAST';
 if(p.provenance?.cutoff&&Date.parse(p.provenance.cutoff)>stamp)return 'INPUT_CUTOFF_AFTER_FORECAST';
 if(p.expectedGoals?.components?.xgot?.latestHistoryDate>=f.date||p.dataQuality?.latestMatchDates?.some(d=>d&&d>=f.date))return 'FUTURE_HISTORY';
 return null;
}
function loadPending(root){
 const entries=[],inputs={};
 const data=[['serie-a','data/normalized/matches.json','data/normalized/predictions.json'],['champions-league','data/normalized/champions-league-2026-27.json','data/generated/champions-shared-scenarios.json']];
 for(const [competition,calendarFile,forecastFile]of data){
  if(!fs.existsSync(path.join(root,forecastFile))||!fs.existsSync(path.join(root,calendarFile)))continue;
  const calendar=read(root,calendarFile),dataset=read(root,forecastFile);
  const fixtures=calendar.fixtures||calendar,rows=dataset.predictions||dataset.fixtures||[];
  inputs[competition]={calendar:{path:calendarFile,sha256:sha256(fs.readFileSync(path.join(root,calendarFile),'utf8'))},forecasts:{path:forecastFile,sha256:sha256(fs.readFileSync(path.join(root,forecastFile),'utf8'))}};
  const ids=new Set();for(const f of fixtures){if(ids.has(f.id))throw Error('DUPLICATE_CALENDAR_ID '+f.id);ids.add(f.id);}
  for(const f of fixtures.filter(f=>f.status==='scheduled')){
   const matches=rows.filter(p=>(p.matchId||p.fixtureId)===f.id);
   if(matches.length>1)throw Error('DUPLICATE_FORECAST_ID '+f.id);
   const p=matches[0];entries.push({competition,fixture:f,prediction:p,generatedAt:p?.generatedAt||p?.provenance?.cutoff||dataset.generatedAt});
  }
 }
 return {entries,inputs};
}
function capture(root,protocol){
 const now=new Date().toISOString(),{entries,inputs}=loadPending(root),result={capturedAt:now,captured:[],existing:[],revisions:[],abstentions:[]};
 for(const {competition,fixture:f,prediction:p,generatedAt}of entries){
  if(!/^[a-zA-Z0-9_-]+$/.test(f.id))throw Error('UNSAFE_FIXTURE_ID');
  if(!p){result.abstentions.push({fixtureId:f.id,competition,reason:'NO_PUBLISHED_FORECAST'});continue;}
  const reason=eligibility(f,p,generatedAt,now,protocol);
  if(reason){result.abstentions.push({fixtureId:f.id,competition,reason});continue;}
  if(competition==='champions-league'&&(p.date!==f.date||p.homeTeam!==f.homeTeam||p.awayTeam!==f.awayTeam))throw Error('FORECAST_FIXTURE_IDENTITY_CONFLICT '+f.id);
  let prepared;try{prepared=forecast(p,competition);}catch(error){result.abstentions.push({fixtureId:f.id,competition,reason:error.message});continue;}
  const predictionHash=sha256(p),folder=BASE+'/snapshots/'+competition+'/'+f.id,firstFile=folder+'/first.json';
  if(fs.existsSync(path.join(root,firstFile))){
   const first=verify(read(root,firstFile));if(first.protocolHash!==protocol.integrity.sha256)throw Error('PROTOCOL_MISMATCH');
   if(first.predictionHash===predictionHash){result.existing.push(f.id);continue;}
  }
  const file=fs.existsSync(path.join(root,firstFile))?folder+'/revision-'+predictionHash+'.json':firstFile;
  if(fs.existsSync(path.join(root,file))){verify(read(root,file));result.existing.push(f.id);continue;}
  const payload=sealed({schemaVersion:1,studyId:protocol.studyId,protocolHash:protocol.integrity.sha256,capturedAt:now,generatedAt,
   fixture:{id:f.id,competition,season:f.season||'2026-27',matchday:f.matchday,date:f.date,kickoff:f.kickoff,kickoffUtc:new Date(toKickoffUtc(f)).toISOString(),homeTeam:f.homeTeam,awayTeam:f.awayTeam},
   predictionHash,modelKey:sha256(prepared.versions),...prepared,inputReceipts:inputs[competition],
   originalPrediction:p,primary:file===firstFile,predictiveUseApproved:false});
  save(root,file,payload,true);result[file===firstFile?'captured':'revisions'].push(f.id);
 }
 save(root,REPORT+'/capture-latest.json',result);return result;
}
function observed(snapshot,fixture,now){
 if(!fixture||fixture.status!=='finished')return {reason:'RESULT_PENDING'};
 const f=snapshot.fixture;
 if(fixture.homeTeam!==f.homeTeam||fixture.awayTeam!==f.awayTeam||fixture.date!==f.date||fixture.season&&fixture.season!==f.season)return {reason:'ACTUAL_IDENTITY_CHANGED'};
 if(toKickoffUtc(fixture)>=Date.parse(now))return {reason:'ACTUAL_BEFORE_KICKOFF'};
 const actual=fixture.score90||fixture.score;
 if(!actual||![actual.home,actual.away].every(v=>Number.isInteger(v)&&v>=0))return {reason:'ACTUAL_SCORE_MISSING'};
 if(fixture.disputed===true||fixture.matchReport?.disputed===true)return {reason:'ACTUAL_DISPUTED'};
 for(const score of [fixture.score,fixture.score90,fixture.matchReport?.score].filter(Boolean))if(score.home!==actual.home||score.away!==actual.away)return {reason:'ACTUAL_SCORE_CONFLICT'};
 const evidence=fixture.resultSource||fixture.sources?.length||fixture.matchReport?.sourceUrl||fixture.matchReport?.detailedReportSource;
 if(!evidence)return {reason:'ACTUAL_EVIDENCE_MISSING'};
 return {actual};
}
function scored(model,actual,floor=1e-12){
 const {matrix,p}=model,y=actual.home>actual.away?0:actual.home===actual.away?1:2;
 const categorical=(p,index)=>({p,y:index,logLoss:-Math.log(Math.max(p[index]||0,floor)),brier:sum(p.map((v,i)=>(v-Number(i===index))**2))});
 const binary=predicate=>{const prob=sum(matrix.filter(predicate).map(s=>s.probability)),value=Number(predicate(actual));return categorical([1-prob,prob],value);};
 const exact=matrix.find(s=>s.home===actual.home&&s.away===actual.away)?.probability||0;
 const goals={home:sum(matrix.map(s=>s.home*s.probability)),away:sum(matrix.map(s=>s.away*s.probability))};
 const errors=[goals.home-actual.home,goals.away-actual.away];
 return {'1X2':categorical(p,y),'over1.5':binary(s=>s.home+s.away>1.5),'over2.5':binary(s=>s.home+s.away>2.5),
  'over3.5':binary(s=>s.home+s.away>3.5),BTTS:binary(s=>s.home>0&&s.away>0),
  'exact-score':{logLoss:-Math.log(Math.max(exact,floor)),brier:sum(matrix.map(s=>s.probability**2))-2*exact+1,outsideGrid:exact===0},
  goals:{mae:avg(errors.map(Math.abs)),meanBias:avg(errors)}};
}
function summary(rows){
 if(!rows.length)return null;
 const bins=Array.from({length:10},(_,i)=>{const a=rows.flatMap(r=>(r.p||[]).map((p,k)=>({p,y:Number(k===r.y)}))).filter(r=>Math.min(9,Math.floor(r.p*10))===i);return {bin:i,n:a.length,predicted:avg(a.map(r=>r.p)),observed:avg(a.map(r=>r.y))};});
 const n=sum(bins.map(b=>b.n));
 return {n:rows.length,logLoss:rows.every(r=>finite(r.logLoss))?avg(rows.map(r=>r.logLoss)):null,brier:rows.every(r=>finite(r.brier))?avg(rows.map(r=>r.brier)):null,
  mae:rows.every(r=>finite(r.mae))?avg(rows.map(r=>r.mae)):null,meanBias:rows.every(r=>finite(r.meanBias))?avg(rows.map(r=>r.meanBias)):null,
  ece10:n?sum(bins.filter(b=>b.n).map(b=>b.n*Math.abs(b.predicted-b.observed)))/n:null,calibrationBins:n?bins:null,outsideGrid:rows.filter(r=>r.outsideGrid).length};
}
function interval(rows,replicates){
 if(!rows.length||rows.some(r=>!finite(r.candidate.logLoss)||!finite(r.baseline.logLoss)))return null;
 const blocks=new Map();for(const r of rows){const key=Math.floor((Date.parse(r.date)-4*86400000)/(7*86400000));if(!blocks.has(key))blocks.set(key,[]);blocks.get(key).push(r.candidate.logLoss-r.baseline.logLoss);}
 const groups=[...blocks.values()],values=[];let state=1337;
 function random(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;}
 for(let i=0;i<replicates;i++){const a=Array.from({length:groups.length},()=>groups[Math.floor(random()*groups.length)]).flat();values.push(avg(a));}
 values.sort((a,b)=>a-b);return {meanDelta:avg(rows.map(r=>r.candidate.logLoss-r.baseline.logLoss)),lower95:values[Math.floor(replicates*.025)],upper95:values[Math.floor(replicates*.975)],blocks:groups.length,replicates};
}
function countObservations(snapshot,fixture){
 const metrics={shotsTotal:'shots',shotsOnTarget:'shotsOnTarget',corners:'corners',fouls:'fouls',cards:'yellowCards'},observations=[],missing=[];
 const projections=snapshot.originalPrediction.teamProjections||[];
 for(const [index,side]of ['home','away'].entries())for(const [field,stat]of Object.entries(metrics)){
  const projection=projections.filter(p=>p.venue===side);
  if(projection.length!==1){missing.push({side,metric:field,reason:'TEAM_PROJECTION_IDENTITY_UNPROVEN'});continue;}
  const identity=snapshot.fixture.competition==='serie-a'?snapshot.fixture[side+'Team']:snapshot.originalPrediction.provenance?.teamIds?.[index];
  if(!identity||projection[0].teamId!==identity){missing.push({side,metric:field,reason:'TEAM_PROJECTION_IDENTITY_UNPROVEN'});continue;}
  const mean=projection[0][field]?.central;
  const report=fixture.matchReport;
  const value=snapshot.fixture.competition==='serie-a'?fixture.teamStats?.[side]?.[stat]:report?.statistics?.[stat]?.[index];
  if(!finite(mean)||mean<0){missing.push({side,metric:field,reason:'PREDICTED_MEAN_MISSING'});continue;}
  if(!finite(value)||value<0){missing.push({side,metric:field,reason:'ACTUAL_COUNT_MISSING'});continue;}
  // Two canonical report views must not disagree. Do not select the convenient one.
  const alternative=report?.observedStatistics?.[stat]?.[index];
  if(finite(alternative)&&alternative!==value){missing.push({side,metric:field,reason:'ACTUAL_COUNT_CONFLICT'});continue;}
  observations.push({side,metric:field,mean,actual:value,mae:Math.abs(mean-value),meanBias:mean-value});
 }
 return {observations,missing};
}
function evaluate(root,protocol){
 const now=new Date().toISOString(),calendars=new Map(),pending=[],quarantine=[],groups=new Map(),countGroups=new Map(),missingCounts=[];let fixtures=0,revisions=0;
 for(const [competition,file]of [['serie-a','data/normalized/matches.json'],['champions-league','data/normalized/champions-league-2026-27.json']]){
  const d=read(root,file),rows=d.fixtures||d;calendars.set(competition,new Map(rows.map(r=>[r.id,r])));
 }
 const dir=path.join(root,BASE,'snapshots');
 for(const competition of fs.existsSync(dir)?fs.readdirSync(dir):[])for(const fixtureId of fs.readdirSync(path.join(dir,competition))){
  const folder=path.join(dir,competition,fixtureId);revisions+=fs.readdirSync(folder).filter(n=>n.startsWith('revision-')).length;
  const s=verify(JSON.parse(fs.readFileSync(path.join(folder,'first.json'),'utf8')));
  if(s.protocolHash!==protocol.integrity.sha256||s.predictionHash!==sha256(s.originalPrediction)||Date.parse(s.capturedAt)>=Date.parse(s.fixture.kickoffUtc)||Date.parse(s.generatedAt)>Date.parse(s.capturedAt)||Date.parse(s.capturedAt)<Date.parse(protocol.activatedAt))throw Error('INVALID_PROSPECTIVE_SNAPSHOT');
  const o=observed(s,calendars.get(competition)?.get(fixtureId),now);
  if(o.reason){(o.reason==='RESULT_PENDING'?pending:quarantine).push({fixtureId,competition,reason:o.reason});continue;}
  fixtures++;const candidate=scored(s.published,o.actual,protocol.probabilityFloor);
  const counts=countObservations(s,calendars.get(competition).get(fixtureId));
  missingCounts.push(...counts.missing.map(m=>({fixtureId,competition,...m})));
  for(const observation of counts.observations){const key=JSON.stringify([competition,s.modelKey,observation.side,observation.metric]);if(!countGroups.has(key))countGroups.set(key,{competition,modelKey:s.modelKey,side:observation.side,metric:observation.metric,rows:[]});countGroups.get(key).rows.push({fixtureId,...observation});}
  for(const [comparison,reference]of Object.entries(s.references)){
   const baseline=scored(reference,o.actual,protocol.probabilityFloor);
   for(const market of protocol.markets){const key=JSON.stringify([competition,s.modelKey,comparison,market]);if(!groups.has(key))groups.set(key,{competition,modelKey:s.modelKey,comparison,market,rows:[]});groups.get(key).rows.push({fixtureId,date:s.fixture.date,candidate:candidate[market],baseline:baseline[market]});}
  }
 }
 const comparisons=[...groups.values()].map(({rows,...group})=>{
  const candidate=summary(rows.map(r=>r.candidate)),baseline=summary(rows.map(r=>r.baseline)),ci=interval(rows,protocol.bootstrapReplicates),weeks=new Set(rows.map(r=>Math.floor((Date.parse(r.date)-4*86400000)/(7*86400000)))).size;
  const c=protocol.criteria,gates={sample:rows.length>=c.minimumFixtures,weeks:weeks>=c.minimumWeeks,logLoss:!!ci&&ci.upper95<c.logLoss95CIUpperBelow,brier:finite(candidate.brier)&&candidate.brier<=baseline.brier,calibration:finite(candidate.ece10)&&candidate.ece10<=baseline.ece10+c.eceMaximumWorsening};
  return {...group,fixtures:rows.length,weeks,candidate,baseline,pairedLogLossCI:ci,gates:group.market==='1X2'?gates:null,
   status:group.market!=='1X2'?'diagnostic-only':Object.values(gates).every(Boolean)?'research-signal-requires-review':'insufficient-evidence-or-no-clear-benefit',predictiveUseApproved:false,rows};
 });
 const report={studyId:protocol.studyId,evaluatedAt:now,protocolHash:protocol.integrity.sha256,evaluatedFixtures:fixtures,revisionsExcluded:revisions,pending,quarantine,comparisons,criteria:protocol.criteria,
  countDiagnostics:[...countGroups.values()].map(({rows,...group})=>({...group,fixtures:new Set(rows.map(r=>r.fixtureId)).size,mae:avg(rows.map(r=>r.mae)),meanBias:avg(rows.map(r=>r.meanBias)),baseline:null,status:'diagnostic-only-no-comparative-baseline',predictiveUseApproved:false,rows})),missingCounts,
  status:fixtures?'prospective-evaluation-active':'waiting-for-future-results',predictiveUseApproved:false,certifiedProviderSettlement:false,
  financialReturns:{status:'NOT_EVALUATED',reason:'Requires separately frozen exact selections, provider odds and original/official-starter-filtered portfolios; no ROI imputation'},limitations:protocol.limitations};
 save(root,REPORT+'/evaluation-latest.json',report);return report;
}
module.exports={BASE,REPORT,METHODS,read,save,sealed,verify,initialize,forecast,eligibility,capture,evaluate,observed,scored,summary,interval,probabilities,countObservations};
