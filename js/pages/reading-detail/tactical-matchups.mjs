import {esc,number} from './format.mjs?v=20261022-assets-v1';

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
function observed(sample,defender){
 const descriptions=[],labels=[];
 let anyIncreased=false;
 for(const [key,label]of [['shotsAgainst','tiri'],['sotAgainst','tiri in porta']]){
  const now=sample.metrics[key],before=sample.previous?.metrics[key];
  if(!now||now.n<3||!valid(now.mean))continue;
  const increased=before?.n>=3&&valid(before.mean)&&now.mean>before.mean&&now.mean>=before.mean*1.2;
  labels.push(label);
  anyIncreased ||= increased;
  descriptions.push(`${number(now.mean)} ${label} per gara nelle ${now.n} gare del campione${increased?`, in aumento rispetto a ${number(before.mean)} nelle ${before.n} precedenti`:''}`);
 }
 if(!descriptions.length)return [];
 return [{status:'observed',title:labels.length===2?'Tiri e tiri in porta concessi':labels[0]==='tiri'?'Tiri concessi':'Tiri in porta concessi',
  text:`${defender.name} ha concesso ${descriptions.join('; ')}.`,
  limit:anyIncreased?'L’aumento è osservato nel campione; avversari e andamento delle gare possono aver inciso. Non identifica da solo una falla tattica.':'I volumi sono osservati; da soli non dimostrano un punto debole né il modo in cui sono nate le occasioni.'}];
}
const topics={transition:'Ripartenze',wide:'Cross e attacchi esterni','wide-left':'Copertura della propria sinistra','wide-right':'Copertura della propria destra',central:'Filtranti e profondità','set-piece':'Corner e calci piazzati',distance:'Conclusioni dalla distanza','build-up':'Uscita sotto pressione',pressing:'Prima pressione',aerial:'Gioco aereo','defending-lead':'Gestione del vantaggio','settled-attack':'Manovra contro difesa schierata','low-block':'Compattezza del blocco','second-ball':'Seconde palle'};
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
function groupsFor(records){
 const grouped=new Map();for(const r of records){if(!topics[r.category])continue;const key=r.category+'|'+r.competition;if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r);}
 return [...grouped].map(([,rows])=>{const category=rows[0].category,competition=rows[0].competition;
  const latest=rows[0].matchDate;
  const recent=rows.filter(r=>(Date.parse(latest)-Date.parse(r.matchDate))/86400000<=60);
  const fixtureIds=[...new Set(recent.flatMap(r=>r.fixtureIds||[]))];
  const occurrenceFixtureIds=[...new Set(recent.filter(r=>r.scope==='single-match').flatMap(r=>r.fixtureIds||[]))];
  const editorial=recent.filter(r=>r.evidenceType==='primary-tactical-analysis');
  const chosen=editorial.length?editorial:recent;
  const selected=[],seen=new Set();for(const r of chosen){const key=(r.fixtureIds||[]).join('|')||r.matchDate;if(seen.has(key))continue;seen.add(key);selected.push(r);if(selected.length===2)break;}
  return {category,competition,rows:recent,selected,fixtureIds,occurrenceFixtureIds,latest,score:(editorial.length?4:0)+Math.min(occurrenceFixtureIds.length,3)};
 }).sort((a,b)=>b.score-a.score||b.latest.localeCompare(a.latest)||a.category.localeCompare(b.category));
}
const competitionLabel=c=>({'serie-a':'Serie A','champions-league':'Champions League','uefa.champions':'Champions League',supercoppa:'Supercoppa',other:'gara osservata'})[c]||'gara osservata';
function currentObservations(model,evidence,defender){
 return groupsFor(currentTacticalRecords(model,evidence,defender,'weakness')).slice(0,2).map(group=>({status:'observed',title:topics[group.category],
  text:group.selected.map(r=>r.claim+' ('+competitionLabel(r.competition)+' · '+r.matchDate+')').join(' '),
  limit:group.selected.some(r=>r.scope==='recurring')?'Tendenza rilevata nel campione 2026/27 descritto. Non determina da sola come si svilupperà questa partita.':group.occurrenceFixtureIds.length>=2?'Episodi documentati nel 2026/27 in '+group.occurrenceFixtureIds.length+' gare. Una ricorrenza osservata non dimostra che la stessa difficoltà si ripeterà contro questa avversaria.':'Episodio o valutazione documentata nel 2026/27: non basta a dimostrare una debolezza ricorrente.',
  currentEvidence:true,category:group.category}));
}
function currentHypotheses(model,evidence,attacker,defender){
 const weaknesses=groupsFor(currentTacticalRecords(model,evidence,defender,'weakness'));
 const attacks=groupsFor(currentTacticalRecords(model,evidence,attacker,'strength'));
 const compatible=(weak,strong)=>['defending-lead','low-block'].includes(weak)?false:weak==='settled-attack'?strong==='low-block':weak==='build-up'?strong==='pressing':weak==='pressing'?strong==='build-up':weak==='wide-left'?strong==='wide-right'||strong==='wide':weak==='wide-right'?strong==='wide-left'||strong==='wide':weak==='wide'?['wide','wide-left','wide-right'].includes(strong):weak==='aerial'?['aerial','set-piece','wide'].includes(strong):weak===strong;
 const mechanisms={transition:'cercare una verticalizzazione dopo il recupero, prima che la difesa si ricompatti',wide:'cercare cross e combinazioni esterne',central:'cercare passaggi filtranti e ricezioni alle spalle della linea','set-piece':'cercare occasioni su corner e calci piazzati',distance:'provare conclusioni dal limite','build-up':'pressare la prima costruzione per cercare un recupero vicino alla porta',pressing:'provare a superare la prima pressione per attaccare lo spazio alle sue spalle',aerial:'cercare palloni aerei e seconde palle','defending-lead':'mantenere pressione anche se dovesse andare in svantaggio','settled-attack':'difendere con un blocco compatto, riducendo gli spazi interni e cercando di rallentare la manovra avversaria','second-ball':'attaccare le seconde palle e i palloni rimasti liberi vicino alla porta'};
 const result=[];
 for(const weak of weaknesses){const attack=attacks.find(a=>compatible(weak.category,a.category));if(!attack)continue;
  const route=weak.category==='wide-left'?'cercare spazio sulla propria destra, contro la sinistra difensiva di '+defender.name:weak.category==='wide-right'?'cercare spazio sulla propria sinistra, contro la destra difensiva di '+defender.name:mechanisms[weak.category];
  result.push({key:weak.category,status:'hypothesis',title:topics[weak.category],currentEvidence:true,
   text:'I riscontri 2026/27 su '+defender.name+' e '+attacker.name+' suggeriscono un aspetto da osservare: '+attacker.name+' potrebbe '+route+'.',
   limit:'Incrocio tra episodi della stagione corrente: '+defender.name+' ('+competitionLabel(weak.competition)+' · '+weak.latest+') e '+attacker.name+' ('+competitionLabel(attack.competition)+' · '+attack.latest+'). È un’ipotesi per questa partita, non un esito previsto o un accoppiamento certo.'});
  if(result.length===2)break;
 }
 return result;
}
function volumeHypothesis(attacker,defender,attackSample,defenceSample){
 const a=attackSample.metrics.shots,d=defenceSample.metrics.shotsAgainst;
 if(a?.n>=3&&d?.n>=3&&valid(a.mean)&&valid(d.mean))return {key:'volume',status:'hypothesis',title:'Accesso alla conclusione',
  text:`${attacker.name} produce ${number(a.mean)} tiri per gara nel campione (${a.n} gare); ${defender.name} ne concede ${number(d.mean)} (${d.n} gare). L’incrocio da osservare è se ${attacker.name} riesce a portare i propri tiratori alla conclusione con continuità.`,
  limit:'Sono volumi di campioni separati, non una previsione dei tiri di questa gara e non la prova di una vulnerabilità in una zona precisa.'};
 return null;
}
export function buildTacticalMatchups(model,evidence){
 const sides=[model.home,model.away],samples=sides.map(s=>tacticalSample(model,evidence,s));
 return {fixtureId:model.fixture.id,directions:sides.map((defender,i)=>{
  const attacker=sides[1-i],sample=samples[i],hypotheses=currentHypotheses(model,evidence,attacker,defender);
  if(!hypotheses.length){const volume=volumeHypothesis(attacker,defender,samples[1-i],sample);if(volume)hypotheses.push(volume);}
  const continuity=evidence.spatial?.fixtureId===model.fixture.id?evidence.spatial.teams?.find(t=>t.teamId===defender.id)?.continuity:null;
  return {defender,attacker,sample,observations:[...observed(sample,defender),...currentObservations(model,evidence,defender)],hypotheses,
   referenceOnly:tacticalCutoff(model,evidence).referenceOnly,referenceAsOf:evidence.currentTactics?.verifiedAsOf,
   continuityLimited:continuity&&['unknown','transition'].includes(continuity.status),
   sampleStale:!!sample.to&&(Date.parse(model.fixture.date)-Date.parse(sample.to))/86400000>30,
   lineupStatus:evidence.lineups?.find(l=>l.side?.id===defender.id)?.status||null};
 })};
}
export function tacticalMatchupsMarkup(model,evidence){
 const data=buildTacticalMatchups(model,evidence);
 const item=f=>`<div class="rd-matchup-finding" data-matchup-status="${f.status}" data-current-evidence="${f.currentEvidence?'true':'false'}"><span class="rd-matchup-status">${f.status==='observed'?(f.currentEvidence?'Episodi 2026/27':'Dato osservato'):'Ipotesi di matchup'}</span><h5>${esc(f.title)}</h5><p>${esc(f.text)}</p><p class="rd-matchup-limit">${esc(f.limit)}</p></div>`;
 return `<section class="rd-matchups" data-tactical-matchups="${esc(data.fixtureId)}" aria-label="Punti deboli e matchup"><header><h3>Punti deboli e matchup</h3><p>Problemi osservati e incroci da verificare, prima della partita.</p></header><div class="rd-matchup-grid">${data.directions.map(d=>`<article class="rd-matchup-team"><h4>${esc(d.defender.name)}: cosa può cercare ${esc(d.attacker.name)}</h4><p class="rd-matchup-sample">${esc(d.sample.competition)} · ${d.sample.matches} gare precedenti${d.sample.from&&d.sample.to?' · '+esc(d.sample.from)+' / '+esc(d.sample.to):''}</p>${d.referenceOnly?'<p class="rd-matchup-limit">Data della partita N/D: questi riscontri descrivono la squadra al '+esc(d.referenceAsOf)+'. Il matchup resta un riferimento da rivedere quando la gara sarà calendarizzata.</p>':''}${d.observations.map(item).join('')||'<p class="rd-matchup-empty"><strong>Osservazioni attuali N/D.</strong> Meno di tre gare con statistiche confrontabili: nessun problema ricorrente dimostrato.</p>'}${d.hypotheses.map(item).join('')||'<p class="rd-matchup-empty"><strong>Matchup specifico non confermato.</strong> Le informazioni disponibili non sostengono un incrocio tattico preciso fra queste squadre.</p>'}${d.continuityLimited?'<p class="rd-matchup-limit">Assetto in transizione o continuità non verificata: le tendenze precedenti potrebbero non descrivere la squadra attuale.</p>':''}${d.sampleStale?'<p class="rd-matchup-limit">Campione datato: ultima gara osservata oltre 30 giorni prima della partita. Tendenze non confermate per l’assetto attuale.</p>':''}${d.lineupStatus==='probable'?'<p class="rd-matchup-limit">Formazione probabile: compiti e accoppiamenti individuali restano da confermare.</p>':''}</article>`).join('')}</div><p class="rd-matchup-limits">Gli episodi descrivono le gare osservate. Le ipotesi indicano possibili sviluppi della partita; non dimostrano una debolezza permanente o un esito certo.</p></section>`;
}
