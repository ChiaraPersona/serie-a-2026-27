import {esc,number} from './format.mjs?v=20261022-assets-v1';

// Presentation only. Never imports prediction code or writes forecasts/selections.
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const ids=items=>new Set((items||[]).map(v=>v.id).filter(Boolean));
const has=(set,values)=>values.some(v=>set.has(v));
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):null;

function profileFor(model,evidence,side){
 const p=evidence.analysis?.styles?.profiles?.find(p=>p.teamId===side.id);
 // A profile acquired after this fixture must not become a prematch explanation.
 if(!p||!date(p.retrievedAt)||!date(model.fixture.date)||date(p.retrievedAt)>=date(model.fixture.date))return null;
 return p;
}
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
  return {competition:'Champions League',matches:s?.matches||0,from:s?.from||null,to:s?.to||null,
   metrics:Object.fromEntries([['shots','shots'],['shotsAgainst','shotsAgainst'],['sot','sot']].map(([key,k])=>[key,{n:s?.metrics[k]?.n||0,mean:valid(s?.metrics[k]?.mean)?s.metrics[k].mean:null}])),previous:null};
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
function historicalHypotheses(model,evidence,attacker,defender){
 const a=profileFor(model,evidence,attacker),d=profileFor(model,evidence,defender);
 if(!a||!d)return [];
 const attack=ids([...(a.strengths||[]),...(a.playingStyle||[])]),weak=ids(d.weaknesses),season=p=>String(p.season||'N/D').replace('-','/');
 const context=`Incrocio dei profili storici ${season(a)}${a.season!==d.season?' e '+season(d):''}; da confermare nell’assetto attuale.`;
 const findings=[];
 const add=(key,title,basis,mechanism)=>findings.push({key,status:'hypothesis',title,text:basis+' '+mechanism,limit:context});
 if(has(weak,['difendere-sui-contropiede'])&&has(attack,['contropiede']))
  add('transition','Ripartenze',`Il profilo storico di ${defender.name} segnala difficoltà contro il contropiede; quello di ${attacker.name} indica forza nelle ripartenze.`,`${attacker.name} potrebbe cercare la verticalizzazione dopo il recupero, prima che la difesa si ricompatti. Non è verificata una difficoltà attuale nelle transizioni.`);
 if(has(weak,['difendersi-da-attacchi-sulle-fasce'])&&has(attack,['attaccare-sulle-fasce','giocano-in-ampiezza','tentano-spesso-il-cross','attaccano-dalla-sinistra','attaccano-dalla-destra'])){
  const left=attack.has('attaccano-dalla-sinistra'),right=attack.has('attaccano-dalla-destra');
  const route=left&&!right?`sulla propria sinistra, di fronte alla destra difensiva di ${defender.name}`:right&&!left?`sulla propria destra, di fronte alla sinistra difensiva di ${defender.name}`:'in ampiezza';
  add('wide','Ampiezza e copertura delle fasce',`Il profilo storico di ${defender.name} segnala difficoltà contro gli attacchi sulle fasce; ${attacker.name} presenta caratteristiche offensive esterne.`,`${attacker.name} potrebbe insistere ${route}, cercando spazio per cross o combinazioni laterali. Il lato debole specifico di ${defender.name} non è dimostrato.`);
 }
 if(has(weak,['difendersi-da-passaggi-filtranti'])&&has(attack,['creare-occasioni-tramite-passaggi-filtranti','tentano-spesso-passaggi-filtranti','attaccano-al-centro']))
  add('central','Spazi centrali e profondità',`Il profilo storico di ${defender.name} segnala difficoltà sui filtranti; ${attacker.name} cerca il centro o presenta qualità nell’ultimo passaggio.`,`${attacker.name} potrebbe cercare ricezioni interne e passaggi alle spalle della linea. Le distanze attuali tra i reparti non sono verificate.`);
 if(has(weak,['difendere-sui-calci-piazzati'])&&has(attack,['attaccare-sui-calci-piazzati','duelli-aerei','tirano-da-calcio-piazzato']))
  add('set-piece','Piazzati e gioco aereo',`La difficoltà storica di ${defender.name} sui piazzati incontra una caratteristica favorevole di ${attacker.name} sui calci da fermo o nei duelli aerei.`,`${attacker.name} potrebbe cercare occasioni su corner e punizioni laterali. Marcature e accoppiamenti attuali restano da verificare.`);
 if(has(weak,['difendersi-da-tiri-da-lontano'])&&has(attack,['creare-occasioni-per-tiri-da-lontano','tentano-tiri-da-lontano']))
  add('distance','Protezione del limite dell’area',`Il profilo storico di ${defender.name} segnala difficoltà sui tiri da lontano; ${attacker.name} presenta questa soluzione offensiva.`,`${attacker.name} potrebbe cercare conclusioni dal limite sulle seconde palle. Non è dimostrato che oggi riceva senza pressione in quella zona.`);
 return findings.slice(0,2);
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
  const attacker=sides[1-i],sample=samples[i],hypotheses=historicalHypotheses(model,evidence,attacker,defender);
  if(!hypotheses.length){const volume=volumeHypothesis(attacker,defender,samples[1-i],sample);if(volume)hypotheses.push(volume);}
  const continuity=evidence.spatial?.fixtureId===model.fixture.id?evidence.spatial.teams?.find(t=>t.teamId===defender.id)?.continuity:null;
  return {defender,attacker,sample,observations:observed(sample,defender),hypotheses,
   continuityLimited:continuity&&['unknown','transition'].includes(continuity.status),
   sampleStale:!!sample.to&&(Date.parse(model.fixture.date)-Date.parse(sample.to))/86400000>30,
   lineupStatus:evidence.lineups?.find(l=>l.side?.id===defender.id)?.status||null};
 })};
}
export function tacticalMatchupsMarkup(model,evidence){
 const data=buildTacticalMatchups(model,evidence);
 const item=f=>`<div class="rd-matchup-finding" data-matchup-status="${f.status}"><span class="rd-matchup-status">${f.status==='observed'?'Dato osservato':'Ipotesi di matchup'}</span><h5>${esc(f.title)}</h5><p>${esc(f.text)}</p><p class="rd-matchup-limit">${esc(f.limit)}</p></div>`;
 return `<section class="rd-matchups" data-tactical-matchups="${esc(data.fixtureId)}" aria-label="Punti deboli e matchup"><header><h3>Punti deboli e matchup</h3><p>Problemi osservati e incroci da verificare, prima della partita.</p></header><div class="rd-matchup-grid">${data.directions.map(d=>`<article class="rd-matchup-team"><h4>${esc(d.defender.name)}: cosa può cercare ${esc(d.attacker.name)}</h4><p class="rd-matchup-sample">${esc(d.sample.competition)} · ${d.sample.matches} gare precedenti${d.sample.from&&d.sample.to?' · '+esc(d.sample.from)+' / '+esc(d.sample.to):''}</p>${d.observations.map(item).join('')||'<p class="rd-matchup-empty"><strong>Osservazioni attuali N/D.</strong> Meno di tre gare con statistiche confrontabili: nessun problema ricorrente dimostrato.</p>'}${d.hypotheses.map(item).join('')||'<p class="rd-matchup-empty"><strong>Matchup specifico non confermato.</strong> Le informazioni disponibili non sostengono un incrocio tattico preciso fra queste squadre.</p>'}${d.continuityLimited?'<p class="rd-matchup-limit">Assetto in transizione o continuità non verificata: le tendenze precedenti potrebbero non descrivere la squadra attuale.</p>':''}${d.sampleStale?'<p class="rd-matchup-limit">Campione datato: ultima gara osservata oltre 30 giorni prima della partita. Tendenze non confermate per l’assetto attuale.</p>':''}${d.lineupStatus==='probable'?'<p class="rd-matchup-limit">Formazione probabile: compiti e accoppiamenti individuali restano da confermare.</p>':''}</article>`).join('')}</div><p class="rd-matchup-limits"><strong>Non confermato:</strong> un lato difensivo specifico scoperto o una difficoltà attuale sulle ripartenze richiedono azioni e contesti verificati. Posizioni dei tiri, possesso e lanci lunghi non bastano a dimostrarli.</p></section>`;
}
