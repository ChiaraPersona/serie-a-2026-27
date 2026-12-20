import {bookingsMarkup} from './bookings.mjs?v=20261201-coppa-clean-v7';
import {createReadingView} from './view-model.mjs?v=20261022-assets-v1';
import {mountReadingShell} from './shell.mjs?v=20261201-coppa-forecast-labels-v11';
import {selectHistoryRows} from './head-to-head.mjs?v=20261121-clean-reading-copy';
import {recentFormMarkup} from './tactics-history.mjs?v=20261121-clean-reading-copy';
import {teamMatchHistoryMarkup} from '../../components/team-match-history.mjs?v=20261119-history-results-v6';
import {publishedReadingForecasts} from './forecasts.mjs?v=20261201-coppa-forecast-labels-v2';


// Cup evidence adapts to the league shell; forecasts arrive from the existing engine.
export async function mountCoppaReading(data,{esc},root=document.querySelector('#app')){
 const {match,teams,paragraphs,form,format,teamDirectory}=data;
 const formation=data.formation||data.probableFormation;
 const matches=[...new Map(form.flatMap(row=>row.games.map(g=>({id:g.id||`${row.teamId}-${g.date}`,date:g.date,season:match.season,competition:row.competition,competitionLabel:row.competition==='serie-b'?'Serie B':'Serie A',status:'finished',homeTeam:g.home,awayTeam:g.away,score:g.score}))).map(m=>[m.id,m])).values()];
 const observed=data.individualData?.recentMatches||[];
 const directory={teams:[...teamDirectory.teams,...Object.entries(data.individualData?.teamNames||{}).filter(([id])=>!teamDirectory.teams.some(t=>t.id===id)).map(([id,name])=>({id,name}))]};
 const analysis={match,matches:observed.length?observed:matches,teamDirectory:directory,history:data.history};
 const model=createReadingView({competition:'coppa-italia',fixture:{...match,roundLabel:format.label,stadium:teamDirectory.teams[0].stadium},home:teams[0],away:teams[1],prediction:data.scenario?.prediction||null,forecasts:publishedReadingForecasts(data.marketCatalog,match.id,match),analysis});
 const lineups=teams.map(side=>{
  const raw=formation?.teams.find(t=>t.teamId===side.id);
  const members=data.individualData?.teams.find(t=>t.teamId===side.id)?.squad.players||[];
  const bench=(raw?.bench||[]).map(record=>{const member=members.find(p=>p.id===record.playerId);return {id:record.playerId,name:record.sourceName,shirtNumber:record.shirtNumber,source:member||record,member};});
  return {side,formation:raw?.formation||null,status:raw?.status||null,coach:raw?.coach||teamDirectory.teams.find(t=>t.id===side.id)?.coach,players:(raw?.players||[]).map((name,index)=>{const member=raw.playerIds?members.find(p=>p.id===raw.playerIds[index]):members.find(p=>p.suppliedName===name);return {id:member?.id||null,name,index,shirtNumber:member?.shirtNumber??null,source:member||{name},member};}),bench,benchPlayers:bench,benchPlayerIds:bench.map(p=>p.id)};
 });
 const evidence={competition:'coppa-italia',analysis,directory,squadFiles:(data.individualData?.teams||[]).map(t=>({id:t.teamId,squad:t.squad.players})),lineups,spatial:null,historyRows:selectHistoryRows(model,data.history)};
 root.innerHTML='<nav class="reading-back"><a href="lettura.html">← Tutte le letture</a><a href="coppa-italia.html">Coppa Italia</a></nav><section class="reading-match-hero"></section><section class="reading-referee-assignment"></section>';
 const prepared={evidence,resultsHref:null,refereeHistory:{fixtures:[data.refereeHistory].filter(Boolean)},refereeTeams:teams};
 await mountReadingShell(model,root,{prepared,matchExpectation:true,extend:({groups})=>{
  if(formation.status==='official')for(const heading of groups.get('formazioni').querySelectorAll('.rd-lineup-head b'))heading.append(' · Ufficiale');
  for(const lineup of lineups.filter(l=>l.status==='official'))groups.get('formazioni').lastElementChild.insertAdjacentHTML('beforeend',`<details class="rd-disclosure" data-cup-official-bench="${esc(lineup.side.id)}"><summary>${esc(lineup.side.name)} · A disposizione (${lineup.benchPlayers.length})</summary><ul>${lineup.benchPlayers.map(p=>`<li data-bench-player="${esc(p.id)}">${esc(p.shirtNumber)} ${esc(p.name)}</li>`).join('')}</ul></details>`);
  groups.get('aspettativa').lastElementChild.innerHTML=paragraphs.map((p,i)=>`<p>${i===0?`<strong>${esc(p)}</strong>`:esc(p)}</p>`).join('');
  groups.get('disciplina').lastElementChild.insertAdjacentHTML('beforeend',bookingsMarkup(model,evidence));
  const tactical=groups.get('tattica').lastElementChild;
  tactical.innerHTML=`<div class="rd-tactical-comparison">${teams.map((team,i)=>{
   return `<article class="rd-tactical-column rd-tactical-sheet" data-tactical-side="${i?'away':'home'}"><header class="rd-tactical-team"><span>${i?'Ospite':'Casa'}</span><h3>${esc(team.name)}</h3></header>${recentFormMarkup(model,evidence,{id:team.id,name:team.name})}</article>`;
  }).join('')}</div>`;
  const history=document.createElement('div');
  history.dataset.cupRecentHistory='true';
  history.innerHTML=teams.map(team=>teamMatchHistoryMarkup(data.recentTeamHistory,team.id,{name:team.name,before:match.date})).join('');
  groups.get('storico').lastElementChild.append(history);

 }});
}
