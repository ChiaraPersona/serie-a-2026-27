// Exploratory retrospective audit. Writes only output/ritardi-validation.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {analyseDelays} from '../../../js/pages/betting-delays.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const output=path.join(root,'output/ritardi-validation');fs.mkdirSync(output,{recursive:true});
const hashes=new Map();
function bytes(file){const b=fs.readFileSync(path.join(root,file));hashes.set(file,crypto.createHash('sha256').update(b).digest('hex'));return b;}
const read=file=>JSON.parse(bytes(file).toString('utf8').replace(/^\uFEFF/,''));
const matches=read('data/normalized/matches.json');
const assistSource=read('data/sources/serie-a-assist-observations-2026-27.json');
const goalObservations=read('data/sources/serie-a-goal-xg-observations-2026-27.json');
const identities=read(assistSource.identityRegistry),teams=read('data/teams/index.json').teams;
bytes('js/pages/betting-delays.mjs');bytes('data/generated/schedina-ritardi-2026-27.json');
const assistById=new Map(assistSource.matches.map(m=>[m.matchId,m]));
const rawById=new Map(assistSource.matches.map(m=>[m.matchId,JSON.parse(zlib.gunzipSync(bytes(m.source.rawFile))).payload]));
const identityByCanonical=new Map(identities.players.map(p=>[`${p.teamId}|${p.playerId}`,p]));
const goalById=new Map(goalObservations.matches.map(m=>[m.matchId,m]));
const keeperIds=new Set();
for(const m of matches.filter(m=>rawById.has(m.id))){const raw=rawById.get(m.id);for(const side of ['home','away'])for(const p of assistById.get(m.id).playerStats[side])if(raw.content.playerStats[p.providerPlayerId]?.isGoalkeeper)keeperIds.add(`${m[side+'Team']}|${p.playerId}`);}
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=(rs,key)=>rs.length&&rs.every(r=>finite(r[key]))?rs.reduce((n,r)=>n+r[key],0):null;
const cardCount=(m,id)=>m.resultCoverage?.bookings==='complete'&&Array.isArray(m.bookings)?m.bookings.filter(b=>b.playerId===id&&['yellow','second-yellow','red','straight-red','redCard','yellowRedCard'].includes(b.card||b.eventType)).length:null;
const key=p=>`${p.matchId}|${p.teamId}|${p.playerId}`;
const currentOrder=(a,b)=>Number(finite(b.signal))-Number(finite(a.signal))||(finite(a.signal)&&finite(b.signal)?b.signal-a.signal:0)||b.minutes-a.minutes||a.playerId.localeCompare(b.playerId);
const top=(rs,score)=>rs.filter(p=>finite(score(p))).sort((a,b)=>score(b)-score(a)||b.minutes-a.minutes||a.playerId.localeCompare(b.playerId)).slice(0,6);
function histories(player,observations){
 const past=observations.filter(m=>m.homeTeam===player.teamId||m.awayTeam===player.teamId).sort((a,b)=>b.date.localeCompare(a.date)||b.matchday-a.matchday);
 const rows=[];let interrupted=false;
 for(const m of past){const side=m.homeTeam===player.teamId?'home':'away',p=m.playerStats?.[side]?.find(p=>p.playerId===player.playerId);
  if(!p){if(m.didNotPlay?.[side]?.some(p=>p.playerId===player.playerId))continue;interrupted=true;break;}
  if(!finite(p.minutes)){interrupted=true;break;}if(p.minutes<=0)continue;
  const gx=goalById.get(m.id)?.playerStats?.[side]?.find(p=>p.playerId===player.playerId)?.expectedGoals??null;
  rows.push({...p,expectedGoals:gx,cards:cardCount(m,player.playerId),matchId:m.id,date:m.date});
 }
 return {rows,interrupted,firstRoundPresent:past.some(m=>m.matchday===1)};
}
function outcome(player,category){
 const m=matches.find(m=>m.id===player.matchId),side=m.homeTeam===player.teamId?'home':'away',raw=rawById.get(m.id),observed=assistById.get(m.id)?.playerStats?.[side]?.find(p=>p.playerId===player.playerId);
 if(!observed){
  const explicitAbsence=m.didNotPlay?.[side]?.some(p=>p.playerId===player.playerId)||assistById.get(m.id)?.didNotPlay?.[side]?.some(p=>p.playerId===player.playerId);
  // Absence from the provider's XI alone does not certify the full substitution record.
  if(explicitAbsence)return {played:false,value:0,hit:false,reason:'documented-nonappearance'};
  return {played:null,value:null,hit:null,reason:'unknown-participation'};
 }
 const stats=Object.fromEntries((raw.content.playerStats[observed.providerPlayerId].stats||[]).flatMap(s=>Object.values(s.stats||{})).map(s=>[s.key,s.stat?.value]));
 const canonical=m.playerStats?.[side]?.find(p=>p.playerId===player.playerId);
 let value=category==='assists'?observed.assists:category==='cards'?(canonical?cardCount(m,player.playerId):null):stats.goals;
 if(category==='goals'&&finite(value)&&finite(canonical?.goals)&&value!==canonical.goals)value=null;
 return {played:true,value:finite(value)?value:null,hit:finite(value)?value>0:null,reason:finite(value)?'observed':'missing-or-disputed-outcome'};
}
const protocol=`# Protocollo esplorativo Ritardi, 30 dicembre 2026

Obiettivo: misurare gli esiti successivi dei profili descrittivi e confrontarli con criteri semplici. Nessun aggiornamento di motori, soglie, probabilita, quote o sito.

- Universo: Serie A 2026/27, giornate 4-16 concluse; almeno tre gare storiche necessarie. Probabili archiviate con importedAt precedente al primo calcio d'inizio del turno. Snapshot successivi esclusi (atteso MD9).
- Congelamento: solo gare di giornate precedenti, concluse e con data prima del primo giorno del turno. Nessun dato del turno valutato negli input. Formazioni iniziali probabili, senza correzioni ufficiali retroattive. I timestamp attuali non costituiscono prova di immutabilita storica dei file.
- Nessun nuovo modello: riuso esatto di analyseDelays, max sei profili/categoria. Partenze effettive e risultati sono usati solo per valutare gli esiti.
- Baseline: tutti i probabili giocatori di movimento; ritardo puro (stessi almeno 3 presenze e 180 minuti senza esito, ordinati per ritardo esatto); produzione senza filtro ritardo (ultime 3-5 presenze, almeno 180 minuti, ordinate per SOT/xA/falli).
- Confronto xG: top6 per SOT contro top6 per xG sul medesimo pool eleggibile della categoria Gol con xG completi. xG e solo un campo descrittivo nella pagina attuale: questa alternativa resta un confronto sperimentale, non una modifica.
- Denominatori: profili nominati con esito noto, e separatamente profili scesi in campo. Assenze documentate: nessun evento statistico; partecipazioni o esiti ignoti restano esclusi con copertura esplicita. Non sono liquidazioni bookmaker.
- xA completi e N/D separati. Nessun zero implicito, nessuna somma parziale, nessuna percentuale del contratto derivata da xA/xG.
- Incertezza: bootstrap appaiato per giornata, 10000 ricampionamenti con seed fisso; confronto con baseline e SOT/xG su stessi turni. Dodici cluster attesi, giocatori ripetuti e campione piccolo: intervalli indicativi. Nessuna ricerca di soglie, nessuna scelta del metodo vincente o promozione automatica dopo il test.
- Split descrittivo fissato prima dei risultati: MD4-10 e MD11-16. Analisi retrospettiva sullo stesso campione su cui sono state definite le regole: occorre poi validazione prospettica.
`;
fs.writeFileSync(path.join(output,'protocol.md'),protocol);
const rounds=[],excluded=[];
for(let day=4;day<=16;day++){
 const actual=matches.filter(m=>m.matchday===day&&m.competition==='serie-a');assert.equal(actual.length,10);assert(actual.every(m=>m.status==='finished'&&rawById.has(m.id)));
 const earliestKickoff=actual.map(m=>rawById.get(m.id).general.matchTimeUTCDate).sort()[0],cutoffDate=earliestKickoff.slice(0,10);
 const candidatesPaths=[`data/sources/probable-lineups-md${String(day).padStart(2,'0')}-2026-27.json`,`data/sources/probable-lineups-md${day}-2026-27.json`];
 const probablePath=candidatesPaths.find(p=>fs.existsSync(path.join(root,p)));assert(probablePath);
 const snapshot=read(probablePath);
 if(!snapshot.importedAt||Date.parse(snapshot.importedAt)>=Date.parse(earliestKickoff)){excluded.push({day,reason:'snapshot-not-before-first-kickoff',importedAt:snapshot.importedAt,earliestKickoff});continue;}
 const fixtures=actual.map(m=>({id:m.id,competition:m.competition,season:m.season,homeTeam:m.homeTeam,awayTeam:m.awayTeam,matchday:m.matchday,date:m.date,status:'scheduled'}));
 const history=matches.filter(m=>m.competition==='serie-a'&&m.season==='2026-27'&&m.status==='finished'&&m.matchday<day&&m.date<cutoffDate);
 const allowedIds=new Set(history.map(m=>m.id));
 const localGoals={...goalObservations,matches:goalObservations.matches.filter(m=>allowedIds.has(m.matchId))};
 const assistHistory=history.map(m=>{const observed=assistById.get(m.id);return {...m,playerStats:observed?.playerStats||{home:[],away:[]},didNotPlay:Object.fromEntries(['home','away'].map(side=>[side,[...(m.didNotPlay?.[side]||[]),...(observed?.didNotPlay?.[side]||[])]]))};});
 const lineups=snapshot.teams.map(t=>{const options=actual.filter(m=>m.homeTeam===t.teamId||m.awayTeam===t.teamId);assert.equal(options.length,1);if(t.matchId)assert.equal(t.matchId,options[0].id);return {...t,matchId:options[0].id,status:'probable'};});
 assert.equal(lineups.length,20);assert.equal(new Set(lineups.map(t=>t.teamId)).size,20);
 const input={fixtures,lineups,matches:history,assistMatches:assistHistory,goalObservations:localGoals,teams};
 const current=analyseDelays(input).categories;
 const pools={goals:[],assists:[],cards:[]},delayPools={goals:[],assists:[],cards:[]},productionPools={goals:[],assists:[],cards:[]};
 const universe=[];
 for(const team of lineups)for(const p of team.players.filter(p=>p.lineupStatus==='starter'&&p.playerId)){
  if(p.sourceRole==='P'||keeperIds.has(`${team.teamId}|${p.playerId}`))continue;
  const candidate={playerId:p.playerId,name:p.currentName||p.sourceName,teamId:team.teamId,matchId:team.matchId};universe.push(candidate);
  const single=analyseDelays({...input,lineups:[{...team,players:[p]}]}).categories;
  for(const category of ['goals','assists','cards']){
   pools[category].push(...single[category]);
   const h=histories(candidate,category==='assists'?assistHistory:history),run=[];let found=false,missing=false;
   for(const r of h.rows){if(!finite(r[category])){missing=true;break;}if(r[category]>0){found=true;break;}run.push(r);}
   const window=run.slice(0,5),minutes=sum(window,'minutes');
   if(window.length>=3&&minutes>=180&&(found||(!h.interrupted&&!missing&&h.firstRoundPresent)))delayPools[category].push({...candidate,minutes,droughtLength:run.length});
   const recent=h.rows.slice(0,5),prodMinutes=sum(recent,'minutes'),signal=sum(recent,category==='goals'?'shotsOnTarget':category==='assists'?'expectedAssists':'foulsCommitted');
   if(recent.length>=3&&prodMinutes>=180&&finite(signal)&&signal>0)productionPools[category].push({...candidate,minutes:prodMinutes,productionSignal:signal});
  }
 }
 const selections={},baselines={};
 const evaluate=(ps,category)=>ps.map(p=>({...p,outcome:outcome(p,category)}));
 for(const category of ['goals','assists','cards']){
  assert.deepEqual(pools[category].sort(currentOrder).slice(0,6).map(key),current[category].map(key),'Pool does not reproduce the production top six');
  for(const p of current[category]){assert(p.evidence.every(e=>allowedIds.has(e.matchId)&&e.date<cutoffDate),'Future/round data in signals');assert(p.minutes>=180&&p.appearances>=3);}
  selections[category]={current:evaluate(current[category],category),delayOnly:evaluate(top(delayPools[category],p=>p.droughtLength),category),productionOnly:evaluate(top(productionPools[category],p=>p.productionSignal),category)};
  if(category==='goals'){
   const shared=pools.goals.filter(p=>finite(p.values.xg));
   selections.goals.sharedSot=evaluate([...shared].sort(currentOrder).slice(0,6),'goals');
   selections.goals.sharedXg=evaluate(top(shared,p=>p.values.xg),'goals');
  }
  baselines[category]={allProbableOutfield:evaluate(universe,category),eligiblePool:evaluate(pools[category],category)};
 }
 rounds.push({day,cutoffDate,earliestKickoff,probablePath,snapshotImportedAt:snapshot.importedAt,historyFixtures:history.length,universeSize:universe.length,poolSizes:Object.fromEntries(Object.entries(pools).map(([k,v])=>[k,v.length])),selections,baselines});
 console.log(`MD${day}: ${history.length} past fixtures, ${universe.length} probable outfield players, pools ${Object.values(pools).map(p=>p.length).join('/')}`);
}
assert.equal(rounds.length,12);assert.deepEqual(excluded.map(r=>r.day),[9]);
const checks={inputHashes:Object.fromEntries(hashes),productionInputsUnchanged:[...hashes].every(([p,h])=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')===h),priorMatchdaysOnly:true,probableSnapshotsBeforeSlateKickoff:true,currentSlatesExcludedFromInputs:true,currentModuleTopSixReproduced:true};
assert(checks.productionInputsUnchanged);
fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({createdAt:new Date().toISOString(),protocol:'protocol.md',rounds,excluded,checks},null,2)+'\n');
fs.writeFileSync(path.join(output,'scope.json'),JSON.stringify(checks,null,2)+'\n');
console.log(`Completed ${rounds.length} rounds; production inputs unchanged.`);
