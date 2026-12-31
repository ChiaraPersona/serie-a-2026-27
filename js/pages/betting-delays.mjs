// Descriptive evidence only. No prices, probabilities or operational selections.
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const sum=(rows,key)=>rows.length&&rows.every(r=>finite(r[key]))?rows.reduce((n,r)=>n+r[key],0):null;
export function refereeDelayContext(fixture,refereeHistory={fixtures:[]}){
 const assigned=fixture.refereeAssignment?.referee;
 const entry=assigned?.slug?(refereeHistory.fixtures||[]).find(e=>e.fixtureId===fixture.id&&e.competition===fixture.competition&&e.refereeId===assigned.slug&&e.cutoffDate===fixture.date):null;
 const seen=new Set();
 const rows=(entry?.rows||[]).filter(r=>r.date&&fixture.date&&r.date<fixture.date).sort((a,b)=>b.date.localeCompare(a.date)).filter(r=>{
  const key=r.id||[r.date,r.competition,r.home,r.away].join('|');if(seen.has(key))return false;seen.add(key);return true;
 }).slice(0,5).map(r=>({matchId:r.id||null,date:r.date,yellowCards:r.disputedMetrics?.includes('yellowCards')?null:r.yellowCards}));
 const known=rows.filter(r=>finite(r.yellowCards)&&r.yellowCards>=0);
 return {id:assigned?.slug||null,name:assigned?.name||entry?.refereeName||null,yellowCardsAverage:rows.length===5&&known.length===5?known.reduce((n,r)=>n+r.yellowCards,0)/5:null,sampleSize:rows.length,knownMatches:known.length,evidence:rows};
}
export function opponentXgContext(fixture,teamId,matches,teams=[]){
 const opponentId=teamId===fixture.homeTeam?fixture.awayTeam:teamId===fixture.awayTeam?fixture.homeTeam:null;
 const history=opponentId?matches.filter(m=>m.competition===fixture.competition&&m.season===fixture.season&&m.status==='finished'&&m.date&&fixture.date&&m.date<fixture.date&&(m.homeTeam===opponentId||m.awayTeam===opponentId)).sort((a,b)=>a.date.localeCompare(b.date)):[];
 const evidence=history.map(m=>{const side=m.homeTeam===opponentId?'away':'home',value=m.teamStats?.[side]?.expectedGoals,goals=m.score?.[side];return {matchId:m.id,date:m.date,xgAgainst:finite(value)&&value>=0?value:null,goalsAgainst:Number.isInteger(goals)&&goals>=0?goals:null};});
 const known=evidence.filter(r=>r.xgAgainst!==null),total=known.length?known.reduce((n,r)=>n+r.xgAgainst,0):null;
 const goalsCoveredMatches=known.filter(r=>r.goalsAgainst!==null).length,goalsTotal=known.length&&goalsCoveredMatches===known.length?known.reduce((n,r)=>n+r.goalsAgainst,0):null;
 return {teamId:opponentId,name:teams.find(t=>t.id===opponentId)?.name||opponentId,season:fixture.season,total,average:known.length?total/known.length:null,coveredMatches:known.length,playedMatches:history.length,goalsTotal,goalsAverage:goalsTotal!==null?goalsTotal/known.length:null,goalsCoveredMatches,evidence};
}
export function analyseDelays({fixtures,lineups,matches,assistMatches=matches,goalObservations,teams=[],refereeHistory={fixtures:[]}}){
 const teamNames=new Map(teams.map(t=>[t.id,t.name]));
 const goalById=goalObservations?new Map(goalObservations.matches.map(m=>[m.matchId,m])):null;
 const categories={goals:[],assists:[],cards:[]};let evaluated=0;
 for(const fixture of fixtures.filter(f=>f.status==='scheduled'))for(const team of lineups.filter(t=>t.matchId===fixture.id))for(const player of team.players.filter(p=>p.lineupStatus==='starter'&&p.playerId)){
  const historyFor=observations=>{
  const history=[];let historyInterrupted=false;
  const pastMatches=observations.filter(m=>m.competition==='serie-a'&&m.season===fixture.season&&m.status==='finished'&&m.date&&fixture.date&&m.date<fixture.date&&(m.homeTeam===team.teamId||m.awayTeam===team.teamId)).sort((a,b)=>b.date.localeCompare(a.date)||b.matchday-a.matchday);
  for(const match of pastMatches){
   const side=match.homeTeam===team.teamId?'home':'away';
   const stat=match.playerStats?.[side]?.find(p=>p.playerId===player.playerId);
   if(!stat){if(match.didNotPlay?.[side]?.some(p=>p.playerId===player.playerId))continue;historyInterrupted=true;break;}
   if(!finite(stat.minutes)){historyInterrupted=true;break;}if(stat.minutes<=0)continue;
   const bookings=match.resultCoverage?.bookings==='complete'&&Array.isArray(match.bookings)?match.bookings.filter(b=>b.playerId===player.playerId&&['yellow','second-yellow','red','straight-red','redCard','yellowRedCard'].includes(b.card||b.eventType)).length:null;
   history.push({...stat,cards:bookings,matchId:match.id,date:match.date});
  }
  return {history,historyInterrupted,pastMatches};
  };
  const standard=historyFor(matches),assists=historyFor(assistMatches);
  evaluated++;
  for(const [category,outcome] of [['goals','goals'],['assists','assists'],['cards','cards']]){
   const {history,historyInterrupted,pastMatches}=category==='assists'?assists:standard;
   const fullRun=[];let lastEvent=null,outcomeMissing=false;
   for(const row of history){
    if(!finite(row[outcome])){outcomeMissing=true;break;}
    if(row[outcome]>0){lastEvent={matchId:row.matchId,date:row.date};break;}
    fullRun.push(row);
   }
   const exact=Boolean(lastEvent)||(!historyInterrupted&&!outcomeMissing&&pastMatches.some(m=>m.matchday===1));
   const drought={status:exact?(lastEvent?'since-event':'season'):'incomplete',appearances:exact?fullRun.length:null,lastEvent,evidence:fullRun.map(r=>({matchId:r.matchId,date:r.date}))};
   const run=fullRun.slice(0,5);
   if(run.length<3||sum(run,'minutes')<180)continue;
   const xgRun=category==='goals'&&goalById?run.map(r=>{const observed=goalById.get(r.matchId),side=team.teamId===pastMatches.find(m=>m.id===r.matchId)?.homeTeam?'home':'away';return {expectedGoals:observed?.playerStats?.[side]?.find(p=>p.playerId===player.playerId)?.expectedGoals??null};}):run;
   const values={shots:sum(run,'shots'),sot:sum(run,'shotsOnTarget'),xg:sum(xgRun,'expectedGoals'),fouls:sum(run,'foulsCommitted'),...(category==='assists'?{xa:sum(run,'expectedAssists'),chancesCreated:sum(run,'chancesCreated')}: {})};
   const signal=category==='goals'?values.xg:category==='assists'?values.xa:values.fouls;
   if(category==='goals'){
    // Keep the tested candidate pool: positive SOT, same drought/minutes gates.
    // xG orders the candidates; incomplete windows remain N/D after known values.
    if(!finite(values.sot)||values.sot<=0)continue;
   }else if(category==='assists'){
    // Missing xA never becomes zero or an estimate. Incomplete windows remain visible.
    if(finite(signal)&&signal<=0)continue;
   }else if(!finite(signal)||signal<=0)continue;
   categories[category].push({playerId:player.playerId,name:player.currentName||player.sourceName,teamId:team.teamId,team:teamNames.get(team.teamId)||team.teamId,matchId:fixture.id,fixture:[fixture.homeTeam,fixture.awayTeam].map(id=>teamNames.get(id)||id).join(' – '),lineupStatus:team.status==='official'?'official':'probable',appearances:run.length,drought,minutes:sum(run,'minutes'),values,signal,...(category==='cards'?{referee:refereeDelayContext(fixture,refereeHistory)}:category==='goals'?{opponentXg:opponentXgContext(fixture,team.teamId,matches,teams)}:{}),evidence:run.map(r=>({matchId:r.matchId,date:r.date}))});
  }
 }
 for(const rows of Object.values(categories))rows.sort((a,b)=>Number(finite(b.signal))-Number(finite(a.signal))||(finite(a.signal)&&finite(b.signal)?b.signal-a.signal:0)||b.minutes-a.minutes||a.playerId.localeCompare(b.playerId));
 return {categories:Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,v.slice(0,6)])),evaluated};
}
export function delaysMarkup(data,{esc,hero}){
 const number=n=>finite(n)?n.toLocaleString('it-IT',{maximumFractionDigits:2}):'N/D';
 const metric=(label,value)=>`<div><dt>${label}</dt><dd>${number(value)}</dd></div>`;
 const date=value=>value?value.slice(0,10).split('-').reverse().join('/'):'N/D';
 const runMarkup=(p,key)=>{
  const drought=p.drought;
  if(!drought||drought.appearances===null)return '<p class="delay-run">Ritardo esatto: <strong>N/D</strong></p><p class="delay-last-event">Storico incompleto per il conteggio delle presenze.</p>';
  const label=key==='goals'?'Non segna da':key==='assists'?'Senza assist da':'Senza cartellini da';
  const lastLabel=key==='goals'?'Ultimo gol':key==='assists'?'Ultimo assist':'Ultimo cartellino';
  const seasonLabel=key==='goals'?'Nessun gol in questa Serie A.':key==='assists'?'Nessun assist in questa Serie A.':'Nessun cartellino in questa Serie A.';
  return `<p class="delay-run">${label} <strong>${drought.appearances}</strong> presenze</p><p class="delay-last-event">${drought.lastEvent?`${lastLabel}: ${date(drought.lastEvent.date)}`:seasonLabel}</p>`;
 };
 const decimal=n=>finite(n)?n.toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2}):'N/D';
 const contextMarkup=(p,key)=>{
  if(key==='assists')return finite(p.values.xa)?'':'<p class="delay-context-note">xA: N/D · finestra incompleta.</p>';
  if(key==='cards'){
   const referee=p.referee||{};
   return `<section class="delay-context delay-context--referee" aria-label="Arbitro e media ammonizioni"><p class="delay-context-label">Arbitro</p><div class="delay-context-row"><strong>${esc(referee.name||'N/D')}</strong><span><b>${decimal(referee.yellowCardsAverage)}</b><small>gialli / gara</small></span></div><p class="delay-context-note">${finite(referee.yellowCardsAverage)?'Ultime 5 gare disponibili':`${referee.knownMatches||0}/5 gare con dato disponibile`}</p></section>`;
  }
  const opponent=p.opponentXg||{},coverage=opponent.coveredMatches||0,played=opponent.playedMatches||0;
  return `<section class="delay-context delay-context--opponent" aria-label="xG e gol subiti dalla squadra avversaria"><p class="delay-context-label">Avversaria · ${esc(opponent.name||'N/D')}</p><table class="delay-defense-stats" aria-label="Confronto xG e gol subiti sullo stesso campione"><thead><tr><th scope="col">Subiti</th><th scope="col">Totale</th><th scope="col">Media / gara</th></tr></thead><tbody><tr><th scope="row">xG</th><td>${decimal(opponent.total)}</td><td>${decimal(opponent.average)}</td></tr><tr><th scope="row">Gol</th><td>${number(opponent.goalsTotal)}</td><td>${decimal(opponent.goalsAverage)}</td></tr></tbody></table><p class="delay-context-note">Serie A ${esc((opponent.season||'').replace('-','/'))} · ${coverage} gare su ${played}${coverage<played?' · campione parziale':''}</p></section>`;
 };
 const configs=[['goals','Gol'],['assists','Assist'],['cards','Cartellini']];
 const sections=configs.map(([key,title])=>`<section class="delay-section" id="ritardi-${key}" aria-labelledby="delay-${key}"><header><h2 id="delay-${key}">${title.toUpperCase()}</h2></header><div class="delay-grid">${data.categories[key].length?data.categories[key].map(p=>`<article class="delay-player${key==='goals'?' delay-player--goals':''}"><header><p class="eyebrow">${esc(p.team)}</p><h3>${esc(p.name)}</h3><p class="delay-fixture">${esc(p.fixture)}</p></header><div class="delay-drought">${runMarkup(p,key)}</div><div class="delay-signals"><p class="delay-window">Segnali nelle ultime ${p.appearances} presenze</p><dl>${metric('Minuti',p.minutes)}${key==='goals'?metric('Tiri totali',p.values.shots)+metric('Tiri in porta',p.values.sot)+metric('xG totali',p.values.xg):key==='assists'?metric('xA totali',p.values.xa)+metric('Occasioni create',p.values.chancesCreated):metric('Falli commessi',p.values.fouls)+metric('Cartellini',0)}</dl></div>${contextMarkup(p,key)}<footer class="delay-footer"><a href="lettura.html?match=${encodeURIComponent(p.matchId)}"><span>Apri la partita</span><span aria-hidden="true">→</span></a></footer></article>`).join(''):`<p class="delay-empty"><strong>N/D</strong> Nessun profilo con una serie e segnali sufficientemente documentati.</p>`}</div></section>`).join('');
 return hero(`Serie A · ${data.matchday}ª giornata`,'Ritardi','').replace('page-heading','page-heading delay-heading').replace('</h1>','</h1><p class="statistics-subtitle">Chi sta producendo segnali, senza aver ancora concretizzato l’esito.</p>')+`<nav class="betting-round-back"><a href="schedina.html">← Schedine</a><a href="schedina.html?giornata=${data.matchday}">${data.matchday}ª giornata →</a></nav>${sections}<details class="delay-method"><summary>Come leggere i ritardi</summary><p>Il ritardo conta tutte le presenze documentate di questa Serie A, con la stessa squadra, fino all’ultimo esito o all’inizio della stagione. La data indica l’ultimo gol, assist o cartellino. Le assenze non contano come presenze; uno storico incompleto lascia il ritardo esatto N/D. I segnali recenti sono calcolati separatamente su un massimo di 5 presenze: mostriamo profili con almeno 3 presenze e 180 minuti senza l’esito, Per Gol e Cartellini richiediamo rispettivamente tiri in porta o falli positivi. Per Assist mostriamo gli xA delle finestre complete; se manca anche un solo valore, il totale resta N/D. Una finestra completa con xA pari a zero non entra nell’elenco.</p><p>Totali riferiti ai minuti indicati. Gli xG totali nelle schede Gol si riferiscono ai tiri del giocatore nella stessa finestra di presenze: se manca un dato, il totale resta N/D. Zero vale solo con un dato esplicito o con zero tiri documentati in un elenco completo. Non sono una previsione dei gol della prossima partita. Gli xA misurano la creazione attesa di assist; non sono probabilità di assist nella prossima partita. I valori delle singole gare sono arrotondati a due decimali. Fino a 6 profili per categoria, ordinati per xG, xA o falli nel periodo. Per i gol restano necessari tiri in porta positivi; gli xG completi precedono i valori N/D. Per gli assist, le finestre con xA completi precedono quelle N/D, ordinate poi per minuti. Questi criteri organizzano l’osservazione: non approvano giocate e non assegnano probabilità. I falli, da soli, non misurano la gravità disciplinare; i segnali osservati non garantiscono l’esito nella prossima partita.</p><p>Arbitro: media delle ammonizioni nelle ultime 5 gare disponibili precedenti alla partita; un dato mancante o contestato lascia la media N/D. Gli xG subiti dall’avversaria corrispondono agli xG prodotti contro di lei in questa Serie A: xG e gol effettivamente subiti sono confrontati sullo stesso campione di gare con xG disponibile, con totale, media e copertura indicati. Un punteggio mancante lascia i gol subiti N/D, senza cambiare campione. Non sono una stima degli xG del giocatore.</p></details>`;
}
