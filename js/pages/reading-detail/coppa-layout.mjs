import {bookingsMarkup} from './bookings.mjs?v=20261201-coppa-probable';
import {createReadingView} from './view-model.mjs?v=20261022-assets-v1';
import {mountReadingShell} from './shell.mjs?v=20261201-coppa-data-v5';
import {selectHistoryRows} from './head-to-head.mjs?v=20261121-clean-reading-copy';
import {recentFormMarkup} from './tactics-history.mjs?v=20261121-clean-reading-copy';

// Cup evidence adapts to the league shell; forecasts arrive from the existing engine.
export async function mountCoppaReading(data,{esc},root=document.querySelector('#app')){
 const {match,teams,paragraphs,form,format,teamDirectory,cremoneseProfile}=data;
 const formation=data.probableFormation;
 const matches=[...new Map(form.flatMap(row=>row.games.map(g=>({id:g.id||`${row.teamId}-${g.date}`,date:g.date,season:match.season,competition:row.competition,competitionLabel:row.competition==='serie-b'?'Serie B':'Serie A',status:'finished',homeTeam:g.home,awayTeam:g.away,score:g.score}))).map(m=>[m.id,m])).values()];
 const observed=data.individualData?.recentMatches||[];
 const directory={teams:[...teamDirectory.teams,...Object.entries(data.individualData?.teamNames||{}).filter(([id])=>!teamDirectory.teams.some(t=>t.id===id)).map(([id,name])=>({id,name}))]};
 const analysis={match,matches:observed.length?observed:matches,teamDirectory:directory,history:data.history};
 const model=createReadingView({competition:'coppa-italia',fixture:{...match,roundLabel:format.label,stadium:teamDirectory.teams[0].stadium},home:teams[0],away:teams[1],prediction:data.scenario?.prediction||null,forecasts:[],analysis});
 const lineups=teams.map(side=>{
  const raw=formation?.teams.find(t=>t.teamId===side.id);
  const members=data.individualData?.teams.find(t=>t.teamId===side.id)?.squad.players||[];
  return {side,formation:raw?.formation||null,status:raw?.status||null,coach:raw?.coach||teamDirectory.teams.find(t=>t.id===side.id)?.coach,players:(raw?.players||[]).map((name,index)=>{const member=members.find(p=>p.suppliedName===name);return {id:member?.id||null,name,index,shirtNumber:member?.shirtNumber??null,source:member||{name},member};}),bench:[],benchPlayers:[],benchPlayerIds:[]};
 });
 const evidence={competition:'coppa-italia',analysis,directory,squadFiles:(data.individualData?.teams||[]).map(t=>({id:t.teamId,squad:t.squad.players})),lineups,spatial:null,historyRows:selectHistoryRows(model,data.history)};
 root.innerHTML='<nav class="reading-back"><a href="lettura.html">← Tutte le letture</a><a href="coppa-italia.html">Coppa Italia</a></nav><section class="reading-match-hero"></section><section class="reading-referee-assignment"></section>';
 const kpis=rows=>`<dl class="rd-player-kpis rd-tactical-metrics">${rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value??'N/D')}</dd></div>`).join('')}</dl>`;
 const prepared={evidence,resultsHref:null,refereeHistory:{fixtures:[data.refereeHistory].filter(Boolean)},refereeTeams:teams};
 await mountReadingShell(model,root,{prepared,matchExpectation:true,extend:({groups})=>{
  const scenario=document.createElement('p');scenario.className='rd-footnote';scenario.dataset.cupFormat='single-leg';scenario.textContent='Ottavi in gara unica. In caso di parità al 90′: rigori diretti, senza supplementari. Il risultato nei 90 minuti e il passaggio del turno sono esiti distinti.';
  groups.get('scenario').lastElementChild.prepend(scenario);
  groups.get('aspettativa').lastElementChild.innerHTML=paragraphs.map((p,i)=>`<p>${i===0?`<strong>${esc(p)}</strong>`:esc(p)}</p>`).join('');
  const formationNote=document.createElement('p');formationNote.className='rd-footnote';formationNote.textContent=formation?`Probabili formazioni · ${formation.updatedAt}. Undici previsti per questa gara, non formazioni ufficiali.`:'Undici specifici della gara N/D. Le formazioni di campionato non sono conferme per la Coppa Italia.';
  groups.get('formazioni').lastElementChild.prepend(formationNote);
  groups.get('disciplina').lastElementChild.insertAdjacentHTML('beforeend',bookingsMarkup(model,evidence));
  const tactical=groups.get('tattica').lastElementChild;
  tactical.innerHTML=`<div class="rd-tactical-comparison">${teams.map((team,i)=>{
   return `<article class="rd-tactical-column rd-tactical-sheet" data-tactical-side="${i?'away':'home'}"><header class="rd-tactical-team"><span>${i?'Ospite':'Casa'}</span><h3>${esc(team.name)}</h3></header>${recentFormMarkup(model,evidence,{id:team.id,name:team.name})}</article>`;
  }).join('')}</div>`;
  if(cremoneseProfile){
   const c=cremoneseProfile,s=c.standings,a=c.away,v=c.seasonEvidence?.totals;
   const profile=document.createElement('section');profile.dataset.cremoneseProfile='true';profile.innerHTML=`<h3>Cremonese · Serie B 2026/27</h3><p>${s.position}ª con ${s.points} punti in ${s.played} gare: ${s.wins} vittorie, ${s.draws} pareggi e ${s.losses} sconfitte.</p>${kpis([['Gol fatti / subiti',`${s.goalsFor} / ${s.goalsAgainst}`],['Trasferte nel campione',a.played],['V / N / P in trasferta',`${a.wins} / ${a.draws} / ${a.losses}`],['Gol fuori casa',`${a.goalsFor} fatti · ${a.goalsAgainst} subiti`]])}<p>Allenatore: ${esc(c.coach)}. Bonazzoli: ${c.players[0].goals} gol in campionato.</p><p>Il 2–1 alla Sampdoria è maturato contro un’avversaria in dieci dal 4′. Campioni di Serie A e Serie B distinti: i risultati non sono probabilità di vittoria in Coppa.</p><p>Tiri, SOT, xG e corner correnti della Cremonese N/D. ${esc(c.availabilityNote)}</p>`;
   if(v)profile.lastElementChild.textContent=`Campionato, ${c.seasonEvidence.played} gare: ${v.shots} tiri, ${v.shotsOnTarget} in porta, ${v.corners} corner, ${v.fouls} falli commessi e ${v.yellowCards} ammonizioni. xG correnti N/D.`;
   tactical.append(profile);
  }
 }});
}
