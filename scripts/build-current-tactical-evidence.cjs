'use strict';
// Current-season descriptive evidence only. No forecasting builder is imported.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),SEASON='2026-27';
const CATEGORIES=new Set(['transition','wide-left','wide-right','wide','central','set-piece','distance','build-up','pressing','aerial','defending-lead','settled-attack','low-block','second-ball']);
const SOURCES=['data/sources/tactical-evidence-serie-a-2026-27.json','data/sources/tactical-evidence-champions-2026-27.json'];
const OUTPUT='data/generated/current-tactical-evidence-2026-27.json',AUDIT='data/analysis/current-tactical-evidence-2026-12-22.json';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):null;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const recordFingerprint=r=>hash(Buffer.from(JSON.stringify([r.teamId,r.kind,r.category,r.claim,r.fixtureIds,r.matchDate])));
function reviewedMechanisms(r,review){
 const checked=review.records.find(entry=>entry.recordId===r.id);
 return checked?.fingerprint===recordFingerprint(r)?checked.mechanisms:[];
}
const read=(root,f)=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function save(root,file,value){const target=path.join(root,file),text=JSON.stringify(value)+'\n';fs.mkdirSync(path.dirname(target),{recursive:true});if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==text)fs.writeFileSync(target,text);}
function catalog(root){
 const sa=read(root,'data/normalized/matches.json').filter(f=>f.competition==='serie-a');
 const cl=read(root,'data/normalized/champions-league-2026-27.json').fixtures;
 const squads=read(root,'data/sources/champions-pilot-match-stats-2025-27.json').teams;
 const directory=read(root,'data/teams/index.json').teams;
 const names=new Map([...directory,...squads].map(t=>[t.name,t.id]));
 return {teams:new Map([...directory,...squads].map(t=>[t.id,{id:t.id,name:t.name}])),fixtures:new Map([...sa,...cl.map(f=>({...f,homeTeam:names.get(f.homeTeam),awayTeam:names.get(f.awayTeam)}))].map(f=>[f.id,f]))};
}
function validateRecord(r,context){
 const errors=[];
 if(!context.teams.has(r.teamId))errors.push('UNKNOWN_CANONICAL_TEAM');
 if(r.season!==SEASON)errors.push('WRONG_SEASON');
 if(!CATEGORIES.has(r.category))errors.push('UNKNOWN_CATEGORY');
 if(!['weakness','strength'].includes(r.kind))errors.push('UNKNOWN_KIND');
 if(!['single-match','recurring','coach-assessment'].includes(r.scope))errors.push('UNKNOWN_SCOPE');
 if(typeof r.claim!=='string'||!r.claim.trim())errors.push('MISSING_CLAIM');
 if(!day(r.publishedAt)||!day(r.matchDate)||day(r.matchDate)<='2026-07-01')errors.push('MISSING_OR_OLD_DATE');
 if(day(r.publishedAt)&&day(r.matchDate)&&day(r.publishedAt)<day(r.matchDate))errors.push('PUBLISHED_BEFORE_OBSERVED_MATCH');
 const references=Array.isArray(r.fixtureIds)?r.fixtureIds:[];
 for(const id of references){const f=context.fixtures.get(id);if(!f||![f.homeTeam,f.awayTeam].includes(r.teamId)||day(f.date)>day(r.publishedAt))errors.push('INVALID_FIXTURE_REFERENCE:'+id);}
 if(r.scope==='recurring'&&new Set(references).size<2)errors.push('UNSUPPORTED_RECURRENCE');
 if(!r.source?.url||!/^https:\/\//.test(r.source.url))errors.push('MISSING_PRIMARY_SOURCE_URL');
 return errors;
}
const labels={transition:'dopo una ripartenza',wide:'su cross',central:'dopo un passaggio filtrante','set-piece':'in seguito a un corner o a un calcio piazzato',distance:'dalla distanza'};
function commentaryRecords(dataset,context){
 const records=[],rejected=[];
 for(const m of dataset.matches||dataset.fixtures||[]){
  const fixture=context.fixtures.get(m.fixtureId);if(!fixture){rejected.push({fixtureId:m.fixtureId,reason:'UNKNOWN_FIXTURE'});continue;}
  const teams=m.teams||[];
  for(const t of teams){
   if(t.usable!==true){rejected.push({fixtureId:m.fixtureId,teamId:t.teamId,reason:'UNRECONCILED_COMMENTARY'});continue;}
   const own=context.teams.get(t.teamId),opponentId=fixture.homeTeam===t.teamId?fixture.awayTeam:fixture.homeTeam,opponent=context.teams.get(opponentId);
   if(!own||!opponent)continue;
   const events=t.contextShots||[];
   for(const category of Object.keys(labels)){
    const shots=events.filter(e=>(e.categories||[]).includes(category==='wide'?'cross':category));
    if(!shots.length)continue;
    const publishedAt=m.acquiredAt||m.source?.retrievedAt;
    if(!day(publishedAt)||day(publishedAt)<day(fixture.date)){rejected.push({fixtureId:m.fixtureId,reason:'INVALID_COMMENTARY_ACQUISITION_DATE'});continue;}
    for(const [kind,team,other]of [['strength',own,opponent],['weakness',opponent,own]]){
     records.push({teamId:team.id,season:SEASON,kind,category,scope:'single-match',matchDate:fixture.date,publishedAt,
      competition:fixture.competition||'champions-league',fixtureIds:[fixture.id],shotCount:shots.length,
      claim:`Contro ${other.name}, ${team.name} ha ${kind==='strength'?'prodotto':'concesso'} ${shots.length} ${shots.length===1?'conclusione descritta':'conclusioni descritte'} ${labels[category]}.`,
      evidenceType:'reconciled-commentary',source:{...m.source,rawPath:m.source?.rawPath||m.rawPath,eventIds:shots.map(e=>e.id)},
      support:{completeAttemptCount:t.canonicalShots,annotatedAttempts:shots.length,interpretation:'EXPLICIT_ACTION_CONTEXT_NOT_CAUSAL_WEAKNESS_OR_ZERO_FOR_UNTAGGED_ATTEMPTS'}});
    }
   }
  }
 }
 return {records,rejected};
}
function build({root=ROOT}={}){
 const context=catalog(root),records=[],audit={season:SEASON,productionModelChanged:false,inputs:{},rejected:[],coverage:[]};
 const reviewFile='data/sources/tactical-mechanism-review-2026-27.json',review=read(root,reviewFile);
 audit.inputs[reviewFile]=hash(fs.readFileSync(path.join(root,reviewFile)));
 const reviews=new Map(review.records.map(r=>[r.recordId,r]));
 assert.equal(reviews.size,review.records.length,'Duplicate tactical review identifiers');
 for(const file of SOURCES){
  assert(fs.existsSync(path.join(root,file)),'Missing verified evidence registry: '+file);
  const bytes=fs.readFileSync(path.join(root,file)),data=JSON.parse(bytes);audit.inputs[file]=hash(bytes);
  for(const r of data.records||[]){const errors=validateRecord(r,context);if(errors.length){audit.rejected.push({file,teamId:r.teamId,claim:r.claim,errors});continue;}
   const checked=reviews.get(r.id),fingerprint=recordFingerprint(r);
   const mechanisms=reviewedMechanisms(r,review);
   if(!checked||checked.fingerprint!==fingerprint)audit.rejected.push({recordId:r.id,reason:'MISSING_OR_STALE_MECHANISM_REVIEW'});
   assert(mechanisms.every(id=>review.mechanisms[id]),'Unknown reviewed tactical mechanism');
   records.push({...r,mechanisms,evidenceType:'primary-tactical-analysis'});}
  audit.coverage.push(...(data.coverage||[]).map(r=>({...r,file})));
 }
 const commentaryFile='data/sources/tactical-commentary-evidence-2026-27.json';
 assert(fs.existsSync(path.join(root,commentaryFile)),'Missing commentary extraction');
 const bytes=fs.readFileSync(path.join(root,commentaryFile));audit.inputs[commentaryFile]=hash(bytes);
 const commentary=commentaryRecords(JSON.parse(bytes),context);records.push(...commentary.records);audit.rejected.push(...commentary.rejected);
 const unique=new Map();
 for(const r of records){
  const id=hash(JSON.stringify([r.teamId,r.kind,r.category,r.source?.url||r.source?.rawPath,r.fixtureIds,r.claim])).slice(0,20);
  const availableFrom=[day(r.publishedAt),day(r.matchDate)].filter(Boolean).sort().at(-1);
  const referenced=(r.fixtureIds||[]).map(id=>context.fixtures.get(id)).filter(Boolean);
  const competition=r.competition||[...new Set(referenced.map(f=>f.competition))].join('|')||'other';
  const from=[day(r.matchDate),...referenced.map(f=>day(f.date))].filter(Boolean).sort()[0];
  unique.set(id,{id,...r,competition,from,availableFrom});
 }
 const all=[...unique.values()].sort((a,b)=>a.teamId.localeCompare(b.teamId)||a.availableFrom.localeCompare(b.availableFrom)||a.id.localeCompare(b.id));
 const publicRecords=all.map(r=>({id:r.id,teamId:r.teamId,season:r.season,kind:r.kind,category:r.category,claim:r.claim,scope:r.scope,
  matchDate:day(r.matchDate),from:r.from,availableFrom:r.availableFrom,fixtureIds:r.fixtureIds||[],competition:r.competition||null,
  shotCount:Number.isInteger(r.shotCount)?r.shotCount:null,evidenceType:r.evidenceType,mechanisms:r.mechanisms||[]}));
 const coverage=[...context.teams.values()].map(t=>({teamId:t.id,observations:publicRecords.filter(r=>r.teamId===t.id&&r.kind==='weakness').length,
  offensiveObservations:publicRecords.filter(r=>r.teamId===t.id&&r.kind==='strength').length}));
 const verifiedAsOf=SOURCES.map(file=>day(read(root,file).verifiedAt)).filter(Boolean).sort().at(-1);
 const completedMatchdays=Object.fromEntries(['serie-a','champions-league'].map(competition=>[competition,Math.max(0,...[...context.fixtures.values()].filter(f=>f.competition===competition&&f.status==='finished').map(f=>f.matchday||0))]));
 const output={schemaVersion:2,season:SEASON,informationalOnly:true,verifiedAsOf,completedMatchdays,mechanisms:review.mechanisms,records:publicRecords,coverage};
 audit.records=all;audit.summary={records:all.length,editorial:all.filter(r=>r.evidenceType==='primary-tactical-analysis').length,contextual:all.filter(r=>r.evidenceType==='reconciled-commentary').length,teams:coverage.length,teamsWithObservations:coverage.filter(t=>t.observations).length};
 save(root,OUTPUT,output);save(root,AUDIT,audit);
 console.log(JSON.stringify({output:OUTPUT,...audit.summary,rejected:audit.rejected.length}));return {output,audit};
}
module.exports={build,catalog,validateRecord,commentaryRecords,recordFingerprint,reviewedMechanisms,OUTPUT,AUDIT};
if(require.main===module)build();
