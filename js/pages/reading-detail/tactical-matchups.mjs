import {esc} from './format.mjs?v=20261022-assets-v1';

// Presentation only. Never imports prediction code or writes forecasts/selections.
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):null;
function matchRows(model,evidence,side){
 const cutoff=date(model.fixture.date),seen=new Set();
 return (evidence.analysis?.matches||[]).filter(m=>{
  if(!cutoff||!m.id||seen.has(m.id)||m.id===model.fixture.id||m.status!=='finished'||!date(m.date)||date(m.date)>=cutoff)return false;
  if(model.competition==='serie-a'&&(m.competition!=='serie-a'||m.season!==(evidence.analysis?.match?.season||'2026-27')))return false;
  if(![m.homeTeam,m.awayTeam].some(t=>t===side.id||t===side.name))return false;
  seen.add(m.id);return true;
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
export function tacticalSample(model,evidence,side){
 if(model.competition==='champions'){
  const team=evidence.championsTactics?.fixtureId===model.fixture.id?evidence.championsTactics.teams.find(t=>t.teamId===side.id||t.team===side.name):null;
  const samples=(team?.samples||[]).filter(s=>s.id==='champions-current'&&s.matches>0&&date(s.to)&&date(s.to)<date(model.fixture.date));
  const s=samples[0];
  const conceded=matchRows(model,evidence,side).filter(m=>m.season==='2026-27'&&s?.to&&date(m.date)<=date(s.to)).map(m=>{
   const own=m.homeTeam===side.id||m.homeTeam===side.name?'home':'away',other=own==='home'?'away':'home';
   return m.matchReport?.observedTeamStatistics?.[other]?.shotsOnTarget??m.matchReport?.statistics?.shotsOnTarget?.[other==='home'?0:1]??null;
  }).filter(valid);
  return {competition:'Champions League',matches:s?.matches||0,from:s?.from||null,to:s?.to||null,
   metrics:{...Object.fromEntries([['shots','shots'],['shotsAgainst','shotsAgainst'],['sot','sot']].map(([key,k])=>[key,{n:s?.metrics[k]?.n||0,mean:valid(s?.metrics[k]?.mean)?s.metrics[k].mean:null}])),sotAgainst:{n:conceded.length,mean:avg(conceded)}},previous:null};
 }
 const rows=matchRows(model,evidence,side);
 const summarize=rows=>Object.fromEntries([['shots','shots',false],['shotsAgainst','shots',true],['sot','shotsOnTarget',false],['sotAgainst','shotsOnTarget',true]].map(([key,field,against])=>{
  const values=rows.map(m=>{const own=m.homeTeam===side.id?'home':'away',which=against?(own==='home'?'away':'home'):own;return m.teamStats?.[which]?.[field];}).filter(valid);
  return [key,{n:values.length,mean:avg(values)}];
 }));
 const recent=rows.slice(0,5),previous=rows.slice(5,10);
 return {competition:'Serie A',matches:recent.length,from:recent.at(-1)?.date||null,to:recent[0]?.date||null,
  fixtureIds:recent.map(m=>m.id),metrics:summarize(recent),previous:{matches:previous.length,metrics:summarize(previous)}};
}
function tacticalCutoff(model,evidence){
 const target=date(model.fixture.date);if(target)return {date:target,referenceOnly:false};
 const competition=model.competition==='champions'?'champions-league':model.competition;
 const completed=evidence.currentTactics?.completedMatchdays?.[competition],asOf=date(evidence.currentTactics?.verifiedAsOf);
 // Undated, explicitly future rounds may show a dated current reference, never a reconstructed prematch profile.
 if(model.fixture.status==='scheduled'&&Number.isInteger(completed)&&model.fixture.matchday>completed&&asOf){
  return {date:new Date(Date.parse(asOf)+86400000).toISOString().slice(0,10),referenceOnly:true,asOf};
 }
 return {date:null,referenceOnly:false};
}
export function currentTacticalRecords(model,evidence,side,kind){
 const cutoff=tacticalCutoff(model,evidence).date,cycle=evidence.spatial?.fixtureId===model.fixture.id?evidence.spatial.teams?.find(t=>t.teamId===side.id)?.continuity:null;
 return (evidence.currentTactics?.season==='2026-27'?evidence.currentTactics.records||[]:[]).filter(r=>r.teamId===side.id&&r.season==='2026-27'&&r.kind===kind&&date(r.availableFrom)&&date(r.availableFrom)<cutoff&&date(r.matchDate)&&date(r.matchDate)<cutoff&&!(r.fixtureIds||[]).includes(model.fixture.id)&&(!cycle?.changeObserved||!cycle.cycleStart||(r.from||r.matchDate)>=cycle.cycleStart))
  .sort((a,b)=>b.matchDate.localeCompare(a.matchDate)||a.id.localeCompare(b.id));
}
// A category (cross, shot, goal) is not a tactical mechanism. Only reviewed,
// fingerprinted descriptions can establish a problem or an opponent connection.
function groupsFor(model,evidence,side,kind){
 const cutoff=tacticalCutoff(model,evidence).date;
 const competition=model.competition==='champions'?'champions-league':model.competition;
 const grouped=new Map();
 for(const r of currentTacticalRecords(model,evidence,side,kind)){
  if(r.evidenceType!=='primary-tactical-analysis'||r.competition!==competition)continue;
  // A specific action is not a weakness. Require a documented multi-match
  // assessment; never infer recurrence by grouping isolated match episodes.
  if(kind==='weakness'&&(r.scope!=='recurring'||new Set(r.fixtureIds||[]).size<2))continue;
  if((Date.parse(cutoff)-Date.parse(r.matchDate))/86400000>60)continue;
  for(const key of r.mechanisms||[]){
   if(!evidence.currentTactics?.mechanisms?.[key])continue;
   if(!grouped.has(key))grouped.set(key,[]);
   grouped.get(key).push(r);
  }
 }
 return [...grouped].map(([key,rows])=>{
  const selected=[],seen=new Set();
  for(const r of rows){const fixtureKey=[...(r.fixtureIds||[])].sort().join('|')||r.matchDate;
   if(seen.has(fixtureKey))continue;seen.add(fixtureKey);if(selected.length<2)selected.push(r);
  }
  return {key,rows,selected,competition,definition:evidence.currentTactics.mechanisms[key],latest:rows[0].matchDate,
   fixtureIds:[...new Set(rows.flatMap(r=>r.fixtureIds||[]))]};
 }).sort((a,b)=>b.latest.localeCompare(a.latest)||b.fixtureIds.length-a.fixtureIds.length||a.key.localeCompare(b.key));
}
const competitionLabel=c=>({'serie-a':'Serie A','champions-league':'Champions League'})[c]||'gara osservata';
const describe=r=>r.claim+' ('+competitionLabel(r.competition)+' · '+r.matchDate+')';
function currentObservations(groups){
 return groups.map(group=>({key:group.key,status:'observed',title:group.definition.title,
  text:group.selected.map(describe).join(' '),
  limit:'Problema descritto su più gare nel campione indicato. Non dimostra che si ripeterà in questa partita.',
  evidenceIds:group.selected.map(r=>r.id),sampleFixtureIds:group.fixtureIds,currentEvidence:true}));
}
function currentHypotheses(groups,attacks,attacker,defender){
 const result=[];
 for(const weak of groups){
  const attack=attacks.find(a=>a.key===weak.key);if(!attack)continue;
  result.push({key:weak.key,status:'hypothesis',title:weak.definition.title,currentEvidence:true,
   text:'Problema di '+defender.name+': '+weak.selected.map(describe).join(' ')+
    ' Caratteristica documentata di '+attacker.name+': '+attack.selected.map(describe).join(' ')+
    ' Collegamento per questa gara: '+attacker.name+' potrebbe '+weak.definition.action+'.',
   evidenceIds:weak.selected.map(r=>r.id),opponentEvidenceIds:attack.selected.map(r=>r.id),
   limit:'I riscontri descrivono lo stesso meccanismo nelle due squadre. Il collegamento è un’ipotesi tattica, non una previsione; gli episodi isolati non provano una superiorità stabile.'});
 }
 return result;
}
export function buildTacticalMatchups(model,evidence){
 const sides=[model.home,model.away],samples=sides.map(s=>tacticalSample(model,evidence,s));
 return {fixtureId:model.fixture.id,directions:sides.map((defender,i)=>{
  const attacker=sides[1-i],sample=samples[i],attacks=groupsFor(model,evidence,attacker,'strength');
  const documented=groupsFor(model,evidence,defender,'weakness');
  // Editorial order: show supported opponent connections first, then other
  // documented problems. This does not score teams or alter any forecast.
  const matched=new Set(attacks.map(a=>a.key));
  const problems=[...documented.filter(g=>matched.has(g.key)),...documented.filter(g=>!matched.has(g.key))].slice(0,2);
  const hypotheses=currentHypotheses(problems,attacks,attacker,defender);
  const continuity=evidence.spatial?.fixtureId===model.fixture.id?evidence.spatial.teams?.find(t=>t.teamId===defender.id)?.continuity:null;
  return {defender,attacker,sample,observations:currentObservations(problems),hypotheses,
   referenceOnly:tacticalCutoff(model,evidence).referenceOnly,referenceAsOf:evidence.currentTactics?.verifiedAsOf,
   continuityLimited:continuity&&['unknown','transition'].includes(continuity.status),
   lineupStatus:evidence.lineups?.find(l=>l.side?.id===defender.id)?.status||null};
 })};
}
export function documentedProblemMarkup(model,evidence,editorial=null){
 // Authored paragraphs take priority. Keep evidence not yet covered in the
 // same prose flow; never invent a problem to fill an empty team column.
 return buildTacticalMatchups(model,evidence).directions.flatMap(d=>{
  const remaining=d.observations.filter(o=>!editorial?.tacticalCoverage?.some(c=>
   c.teamId===d.defender.id&&c.key===o.key&&o.evidenceIds.every(id=>c.evidenceIds.includes(id))&&
   editorial.paragraphs[c.paragraph]?.includes(c.excerpt)));
  if(!remaining.length)return [];
  const ids=new Set(remaining.flatMap(o=>o.evidenceIds));
  const claims=currentTacticalRecords(model,evidence,d.defender,'weakness').filter(r=>ids.has(r.id)).map(r=>r.claim);
  const reference=d.referenceOnly?' Data della partita N/D: questi riscontri descrivono la squadra al '+d.referenceAsOf+'. Da rivedere quando la gara sarà calendarizzata.':'';
  const continuity=d.continuityLimited?' Assetto in transizione o continuità non verificata: le tendenze precedenti potrebbero non descrivere la squadra attuale.':'';
  return [`<p data-documented-problem>${esc(d.defender.name)}: ${esc(claims.join(' ')+reference+continuity)}</p>`];
 }).join('');
}
