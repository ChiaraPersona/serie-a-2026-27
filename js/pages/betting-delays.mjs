// Descriptive evidence only. No prices, probabilities or operational selections.
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const sum=(rows,key)=>rows.length&&rows.every(r=>finite(r[key]))?rows.reduce((n,r)=>n+r[key],0):null;
export function analyseDelays({fixtures,lineups,matches,teams=[]}){
 const teamNames=new Map(teams.map(t=>[t.id,t.name]));
 const categories={goals:[],cards:[],assists:[]};let evaluated=0;
 for(const fixture of fixtures.filter(f=>f.status==='scheduled'))for(const team of lineups.filter(t=>t.matchId===fixture.id))for(const player of team.players.filter(p=>p.lineupStatus==='starter'&&p.playerId)){
  const history=[];let historyInterrupted=false;
  const pastMatches=matches.filter(m=>m.competition==='serie-a'&&m.season===fixture.season&&m.status==='finished'&&m.date&&fixture.date&&m.date<fixture.date&&(m.homeTeam===team.teamId||m.awayTeam===team.teamId)).sort((a,b)=>b.date.localeCompare(a.date)||b.matchday-a.matchday);
  for(const match of pastMatches){
   const side=match.homeTeam===team.teamId?'home':'away';
   const stat=match.playerStats?.[side]?.find(p=>p.playerId===player.playerId);
   if(!stat){if(match.didNotPlay?.[side]?.some(p=>p.playerId===player.playerId))continue;historyInterrupted=true;break;}
   if(!finite(stat.minutes)){historyInterrupted=true;break;}if(stat.minutes<=0)continue;
   const bookings=match.resultCoverage?.bookings==='complete'&&Array.isArray(match.bookings)?match.bookings.filter(b=>b.playerId===player.playerId&&['yellow','second-yellow','red','straight-red','redCard','yellowRedCard'].includes(b.card||b.eventType)).length:null;
   history.push({...stat,cards:bookings,matchId:match.id,date:match.date});
  }
  evaluated++;
  for(const [category,outcome] of [['goals','goals'],['cards','cards'],['assists','assists']]){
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
   const values={shots:sum(run,'shots'),sot:sum(run,'shotsOnTarget'),xg:sum(run,'expectedGoals'),fouls:sum(run,'foulsCommitted'),xa:sum(run,'expectedAssists'),keyPasses:sum(run,'keyPasses')};
   const signal=category==='goals'?values.sot:category==='cards'?values.fouls:values.keyPasses;
   if(!finite(signal)||signal<=0)continue;
   categories[category].push({playerId:player.playerId,name:player.currentName||player.sourceName,teamId:team.teamId,team:teamNames.get(team.teamId)||team.teamId,matchId:fixture.id,fixture:[fixture.homeTeam,fixture.awayTeam].map(id=>teamNames.get(id)||id).join(' – '),lineupStatus:team.status==='official'?'official':'probable',appearances:run.length,drought,minutes:sum(run,'minutes'),values,signal,evidence:run.map(r=>({matchId:r.matchId,date:r.date}))});
  }
 }
 for(const rows of Object.values(categories))rows.sort((a,b)=>b.signal-a.signal||b.minutes-a.minutes||a.playerId.localeCompare(b.playerId));
 return {categories:Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,v.slice(0,6)])),evaluated};
}
export function delaysMarkup(data,{esc,hero}){
 const number=n=>finite(n)?n.toLocaleString('it-IT',{maximumFractionDigits:2}):'N/D';
 const metric=(label,value)=>`<div><dt>${label}</dt><dd>${number(value)}</dd></div>`;
 const date=value=>value?value.slice(0,10).split('-').reverse().join('/'):'N/D';
 const runMarkup=(p,key)=>{
  const drought=p.drought;
  if(!drought||drought.appearances===null)return '<p class="delay-run">Ritardo esatto: <strong>N/D</strong></p><p class="delay-last-event">Storico incompleto per il conteggio delle presenze.</p>';
  const label=key==='goals'?'Non segna da':key==='cards'?'Senza cartellini da':'Senza assist da';
  const lastLabel=key==='goals'?'Ultimo gol':key==='cards'?'Ultimo cartellino':'Ultimo assist';
  const seasonLabel=key==='goals'?'Nessun gol in questa Serie A.':key==='cards'?'Nessun cartellino in questa Serie A.':'Nessun assist in questa Serie A.';
  return `<p class="delay-run">${label} <strong>${drought.appearances}</strong> presenze</p><p class="delay-last-event">${drought.lastEvent?`${lastLabel}: ${date(drought.lastEvent.date)}`:seasonLabel}</p>`;
 };
 const configs=[['goals','Gol','','gol'],['cards','Cartellini','Falli senza cartellini','cartellini'],['assists','Assist','Occasioni create senza assist','assist']];
 const sections=configs.map(([key,title,subtitle,outcome])=>`<section class="delay-section" id="ritardi-${key}" aria-labelledby="delay-${key}"><header>${subtitle?`<p class="eyebrow">${subtitle}</p>`:""}<h2 id="delay-${key}">${key==="goals"?"GOL":title}</h2></header><div class="delay-grid">${data.categories[key].length?data.categories[key].map(p=>`<article class="delay-player"><header><p class="eyebrow">${esc(p.team)}</p><h3>${esc(p.name)}</h3><p class="delay-fixture">${esc(p.fixture)}</p></header><div class="delay-drought">${runMarkup(p,key)}</div><div class="delay-signals"><p class="delay-window">Segnali nelle ultime ${p.appearances} presenze</p><dl>${metric('Minuti',p.minutes)}${key==='goals'?metric('Tiri totali',p.values.shots)+metric('Tiri in porta',p.values.sot):key==='cards'?metric('Falli commessi',p.values.fouls)+metric('Cartellini',0):metric('Passaggi chiave',p.values.keyPasses)+metric('xA nel periodo',p.values.xa)}</dl></div><footer class="delay-footer"><p class="delay-reading">${key==='goals'?'Ha trovato la porta senza segnare nel periodo osservato.':key==='cards'?'Ha commesso falli senza ricevere cartellini nel periodo osservato.':'Ha creato occasioni senza assist nel periodo osservato.'}${key==='assists'&&p.values.xa===null?' Dato atteso incompleto: N/D.':''}</p><a href="lettura.html?match=${encodeURIComponent(p.matchId)}"><span>Apri la partita</span><span aria-hidden="true">→</span></a></footer></article>`).join(''):`<p class="delay-empty"><strong>N/D</strong> Nessun profilo con una serie e segnali sufficientemente documentati.${key==='assists'?' La copertura recente di passaggi chiave e xA è incompleta.':''}</p>`}</div></section>`).join('');
 return hero(`Serie A · ${data.matchday}ª giornata`,'Ritardi','').replace('page-heading','page-heading delay-heading').replace('</h1>','</h1><p class="statistics-subtitle">Chi sta producendo segnali, senza aver ancora concretizzato l’esito.</p>')+`<nav class="betting-round-back"><a href="schedina.html">← Schedine</a><a href="schedina.html?giornata=${data.matchday}">${data.matchday}ª giornata →</a></nav><section class="delay-intro"><span class="delay-kicker">Osservatorio della giornata</span><h2>Il segnale prima dell’esito</h2><p>Una serie senza gol, assist o cartellini conta solo insieme a ciò che il giocatore sta facendo in campo. Non implica che l’esito sia imminente.</p><nav class="delay-nav" aria-label="Tipi di ritardo">${configs.map(([key,title])=>`<a href="#ritardi-${key}">${title}<span>${data.categories[key].length||'N/D'}</span></a>`).join('')}</nav></section>${sections}<details class="delay-method"><summary>Come leggere i ritardi</summary><p>Il ritardo conta tutte le presenze documentate di questa Serie A, con la stessa squadra, fino all’ultimo esito o all’inizio della stagione. La data indica l’ultimo gol, assist o cartellino. Le assenze non contano come presenze; uno storico incompleto lascia il ritardo esatto N/D. I segnali recenti sono calcolati separatamente su un massimo di 5 presenze: mostriamo profili con almeno 3 presenze e 180 minuti senza l’esito, accompagnati da tiri in porta, falli o passaggi chiave.</p><p>Totali riferiti ai minuti indicati. Fino a 6 profili per categoria, ordinati per tiri in porta, falli o passaggi chiave nel periodo. Questi criteri organizzano l’osservazione: non approvano giocate e non assegnano probabilità. I falli, da soli, non misurano la gravità disciplinare; i segnali osservati non garantiscono l’esito nella prossima partita.</p></details>`;
}
