import {bookingsMarkup} from './bookings.mjs?v=20261201-coppa-probable';
import {createReadingView} from './view-model.mjs?v=20261022-assets-v1';
import {mountReadingShell} from './shell.mjs?v=20261201-coppa-data-v5';
import {selectHistoryRows} from './head-to-head.mjs?v=20261121-clean-reading-copy';
import {recentFormMarkup} from './tactics-history.mjs?v=20261121-clean-reading-copy';

export function recentHistoryReading(games,teamId,teamName){
 const rows=games.filter(m=>m.status==='finished'&&[m.homeTeam,m.awayTeam].includes(teamId)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 if(!rows.length)return '';
 const own=m=>m.score[m.homeTeam===teamId?'home':'away'],against=m=>m.score[m.homeTeam===teamId?'away':'home'];
 const wins=rows.filter(m=>own(m)>against(m)).length,draws=rows.filter(m=>own(m)===against(m)).length,losses=rows.length-wins-draws;
 const scored=rows.filter(m=>own(m)>0).length,clean=rows.filter(m=>against(m)===0).length;
 const attack=scored===rows.length?'ha segnato in tutte le gare':`è rimasta senza segnare in ${rows.length-scored} gare`;
 const defence=clean===0?'ha sempre concesso gol':`ha mantenuto la porta inviolata ${clean} volte`;
 return `${teamName}, ultime ${rows.length} gare: ${wins} vittorie, ${draws} pareggi e ${losses} sconfitte. ${teamName} ${attack} e ${defence}.`;
}

// Cup evidence adapts to the league shell; forecasts arrive from the existing engine.
export async function mountCoppaReading(data,{esc},root=document.querySelector('#app')){
 const {match,teams,paragraphs,form,format,teamDirectory}=data;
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
 const prepared={evidence,resultsHref:null,refereeHistory:{fixtures:[data.refereeHistory].filter(Boolean)},refereeTeams:teams};
 await mountReadingShell(model,root,{prepared,matchExpectation:true,extend:({groups})=>{
  groups.get('aspettativa').lastElementChild.innerHTML=paragraphs.map((p,i)=>`<p>${i===0?`<strong>${esc(p)}</strong>`:esc(p)}</p>`).join('');
  groups.get('disciplina').lastElementChild.insertAdjacentHTML('beforeend',bookingsMarkup(model,evidence));
  const tactical=groups.get('tattica').lastElementChild;
  tactical.innerHTML=`<div class="rd-tactical-comparison">${teams.map((team,i)=>{
   return `<article class="rd-tactical-column rd-tactical-sheet" data-tactical-side="${i?'away':'home'}"><header class="rd-tactical-team"><span>${i?'Ospite':'Casa'}</span><h3>${esc(team.name)}</h3></header>${recentFormMarkup(model,evidence,{id:team.id,name:team.name})}<p class="rd-tactical-reading" data-cup-recent-reading>${esc(recentHistoryReading(analysis.matches,team.id,team.name))}</p></article>`;
  }).join('')}</div>`;

 }});
}
