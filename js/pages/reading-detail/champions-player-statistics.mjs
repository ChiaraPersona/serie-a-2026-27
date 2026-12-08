import {esc,number} from './format.mjs?v=20261022-assets-v1';
import {recentPlayerMatches,playerHistoryMarkup} from './champions-player-history.mjs';
const roles={goalkeeper:'Portiere',defender:'Difensore',midfielder:'Centrocampista',forward:'Attaccante'};
const metrics=[['appearances','Presenze'],['starts','Da titolare'],['minutes','Minuti'],['goals','Gol'],['assists','Assist'],['shots','Tiri'],['shotsOnTarget','Tiri in porta'],['foulsCommitted','Falli commessi'],['foulsWon','Falli subiti'],['yellowCards','Ammonizioni'],['redCards','Espulsioni']];
const keeperMetrics=[['saves','Parate'],['goalsConceded','Gol subiti'],['cleanSheets','Porte inviolate']];
const before=(row,date)=>!!row?.asOf&&row.asOf.slice(0,10)<date;
function statistics(row,goalkeeper){
 return `<dl class="rd-player-kpis">${[...metrics,...(goalkeeper?keeperMetrics:[])].map(([key,label])=>`<div><dt>${label}</dt><dd data-observed-metric="${key}">${number(row[key],0)}</dd></div>`).join('')}</dl>`;
}
function entryMarkup(e,goalkeeper){return `<section data-player-competition><h4>${esc(e.competition)} · ${esc(e.season)}</h4>${statistics(e,goalkeeper)}</section>`;}
function forecastMarkup(p){
 if(!p)return '<p class="rd-missing">Proiezione individuale N/D.</p>';
 const pct=v=>Number.isFinite(v)?number(v*100,1)+'%':'—';
 return `<section data-player-forecast><h4>Stima preliminare condizionata all’undici di riferimento</h4><dl class="rd-player-kpis"><div><dt>${p.projectedRole==='starter'?'Minuti stimati se titolare':'Minuti medi stimati da riserva'}</dt><dd data-forecast-minutes>${number(p.expectedMinutes)}</dd></div><div><dt>Tiri previsti</dt><dd data-forecast-shots>${number(p.projectedShots)}</dd></div><div><dt>SOT previsti</dt><dd data-forecast-sot>${number(p.projectedSOT)}</dd></div></dl><div class="rd-player-probabilities">${[['shotsOver05','1+ tiro'],['shotsOver15','2+ tiri'],['shotsOver25','3+ tiri'],['sotOver05','1+ SOT'],['sotOver15','2+ SOT']].map(([key,label])=>`<span>${label} <b>${pct(p.eventProbabilities?.[key])}</b></span>`).join('')}</div>${!Number.isFinite(p.projectedShots)?'<p class="rd-footnote">Campione, minutaggio o riconciliazione insufficienti: proiezione N/D.</p>':''}</section>`;
}
export function playerStatisticsMarkup({fixture,prediction,lineups,data,history,individuals}){
 if(!data||data.asOf>=fixture.date)return '<p class="rd-missing">Statistiche individuali precedenti alla gara non disponibili.</p>';
 const columns=prediction.teamProjections.map((projection,index)=>{
  const team=data.teams.find(t=>t.id===projection.teamId),lineup=lineups[index],reference=new Map((lineup?.players||[]).map((p,i)=>[p.id,i]));
  if(!team)return `<section class="rd-player-team"><h3>${esc([fixture.homeTeam,fixture.awayTeam][index])}</h3><p class="rd-missing">Statistiche individuali N/D.</p></section>`;
  const estimates=individuals?.teams.find(t=>t.teamId===team.id)?.players||[];
  const players=[...team.players].sort((a,b)=>(reference.get(a.id)??999)-(reference.get(b.id)??999)||a.name.localeCompare(b.name,'it'));
  return `<section class="rd-player-team" data-statistics-team="${esc(team.id)}"><h3 class="rd-player-team-name">${esc(team.name)}</h3><div class="rd-player-column-labels"><span>Giocatore</span><span>${individuals?'Tiri prev.':'Tiri CL'}</span><span>${individuals?'SOT prev.':'SOT CL'}</span></div>${players.map(p=>{
   const estimate=estimates.find(r=>r.playerId===p.id);
   const cl=before(p.champions,fixture.date)?p.champions:null,goalkeeper=p.position==='goalkeeper',entries=p.current.filter(e=>before(e,fixture.date)),previous=p.previous.filter(e=>e.asOf?before(e,fixture.date):/^2025[/-]26$/.test(e.season));
   const ref=reference.has(p.id)?`Undici di riferimento${lineup?.reference?.date?' del '+lineup.reference.date:''}`:p.registered?'Rosa registrata · disponibilità da confermare':'Presenze osservate · rosa attuale da confermare';
   return `<details class="rd-player-row" data-player-card data-player-statistics data-player-id="${esc(p.id)}"><summary><span class="rd-row-number">${number(lineup?.players?.find(r=>r.id===p.id)?.shirtNumber,0)}</span><span class="rd-row-identity"><h3>${esc(p.name)}</h3><small>${esc(roles[p.position]||'Ruolo N/D')}</small></span><span class="rd-row-shot" data-player-summary-shots>${individuals?number(estimate?.projectedShots):number(cl?.shots,0)}</span><span class="rd-row-sot" data-player-summary-sot>${individuals?number(estimate?.projectedSOT):number(cl?.shotsOnTarget,0)}</span><span class="rd-row-chevron" aria-hidden="true">＋</span></summary><div class="rd-player-expanded"><p class="rd-player-role">${esc(ref)}</p>${individuals?forecastMarkup(estimate):''}${cl?`<section><h4>Campione Champions osservato · ${esc(cl.asOf)}</h4>${statistics(cl,goalkeeper)}${cl.minutesEstimated?'<p class="rd-footnote">Il minutaggio del campione include stime.</p>':''}</section>`:'<p class="rd-missing">Campione Champions individuale N/D.</p>'}${entries.length?entries.map(e=>entryMarkup(e,goalkeeper)).join(''):'<p class="rd-missing">Statistiche della stagione corrente N/D.</p>'}${previous.length?`<details class="rd-disclosure"><summary>Stagione precedente</summary>${previous.map(e=>entryMarkup(e,goalkeeper)).join('')}</details>`:''}${playerHistoryMarkup(recentPlayerMatches(history,team.id,p.historyPlayerId||p.id,fixture.date))}</div></details>`;
  }).join('')}</section>`;
 }).join('');
 return `<div data-champions-player-statistics>${individuals?.reconstruction?'<p class="rd-footnote" data-retrospective-prematch>Ricostruzione eseguita dopo l’inizio di alcune gare con soli dati anteriori al calcio d’inizio. Nessun dato live utilizzato; non è una previsione pubblicata prima della gara.</p>':''}<p class="rd-footnote">Statistiche 2026/27 · aggiornamento ${esc(data.asOf)}. I valori descrivono i campioni disponibili, distinti per competizione. ${individuals?'Tiri e SOT previsti sono stime preliminari, condizionate agli undici datati;':'Tiri CL e SOT CL sono conteggi osservati;'} — indica un dato non disponibile.</p><div class="rd-player-columns">${columns}</div></div>`;
}
