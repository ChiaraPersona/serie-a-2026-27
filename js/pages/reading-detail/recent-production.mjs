// Descriptive Serie A observations only. No forecasts, odds or selection contracts.
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const total=(rows,key)=>rows.length&&rows.every(p=>finite(p[key]))?rows.reduce((n,p)=>n+p[key],0):null;
const positiveAppearances=(rows,key)=>rows.length&&rows.every(p=>finite(p[key]))?rows.filter(p=>p[key]>0).length:null;
export function productionObservations(fixture,matches,assist,xg){
 if(fixture.competition!=='serie-a'||!fixture.date)return [];
 const a=new Map((assist?.matches||[]).map(m=>[m.matchId,m])),g=new Map((xg?.matches||[]).map(m=>[m.matchId,m])),result=[];
 for(const teamId of [fixture.homeTeam,fixture.awayTeam]){
  const history=matches.filter(m=>m.season===fixture.season&&m.competition==='serie-a'&&m.status==='finished'&&m.date&&m.date<fixture.date&&(m.homeTeam===teamId||m.awayTeam===teamId)).sort((a,b)=>b.date.localeCompare(a.date)||b.matchday-a.matchday);
  const playerIds=new Set(history.flatMap(m=>(m.playerStats?.[m.homeTeam===teamId?'home':'away']||[]).map(p=>p.playerId).filter(Boolean)));
  for(const playerId of playerIds){
   const recent=[];
   for(const m of history){
    const side=m.homeTeam===teamId?'home':'away',p=m.playerStats?.[side]?.find(p=>p.playerId===playerId);
    if(!p){if(m.didNotPlay?.[side]?.some(p=>p.playerId===playerId))continue;break;}
    if(!finite(p.minutes))break;if(p.minutes<=0)continue;
    recent.push({...p,matchId:m.id,date:m.date,chancesCreated:a.get(m.id)?.playerStats?.[side]?.find(p=>p.playerId===playerId)?.chancesCreated??null,xa:a.get(m.id)?.playerStats?.[side]?.find(p=>p.playerId===playerId)?.expectedAssists??null,xg:g.get(m.id)?.playerStats?.[side]?.find(p=>p.playerId===playerId)?.expectedGoals??null});
    if(recent.length===5)break;
   }
   if(recent.length<3||total(recent,'minutes')<270)continue;
   result.push({playerId,teamId,appearances:recent.length,minutes:total(recent,'minutes'),xg:total(recent,'xg'),xa:total(recent,'xa'),chancesCreated:total(recent,'chancesCreated'),shots:total(recent,'shots'),sot:total(recent,'shotsOnTarget'),sotAppearances:positiveAppearances(recent,'shotsOnTarget'),chancesCreatedAppearances:positiveAppearances(recent,'chancesCreated'),fouls:total(recent,'foulsCommitted'),evidence:recent.map(r=>({matchId:r.matchId,date:r.date}))});
  }
 }
 return result;
}
const per90=(row,key)=>finite(row[key])&&finite(row.minutes)&&row.minutes>0?row[key]*90/row.minutes:null;
export function productionLists(data,evidence){
 const eligible=[];
 for(const lineup of evidence.lineups||[]){
  if(!['official','probable'].includes(lineup.status))continue;
  for(const p of lineup.players||[]){
   if(!p.id||['Portiere','Goalkeeper','goalkeeper'].includes(p.member?.role||p.member?.position||p.source?.role))continue;
   const observed=data.rows?.find(r=>r.teamId===lineup.side.id&&r.playerId===p.id);
   if(observed)eligible.push({...observed,name:p.name,team:lineup.side.name});
  }
 }
 const rank=(a,b,key)=>{const av=per90(a,key),bv=per90(b,key);return Number(finite(bv))-Number(finite(av))||(finite(av)&&finite(bv)?bv-av:0)||b.minutes-a.minutes||a.playerId.localeCompare(b.playerId);};
 const passes=(r,key)=>r.appearances>=3&&r.appearances<=5&&finite(r.minutes)&&r.minutes>=270&&finite(r[key])&&finite(per90(r,key))&&(key==='xg'
  ?per90(r,key)>=0.25&&finite(r.sot)&&r.sot>=3&&finite(r.sotAppearances)&&r.sotAppearances>=2
  :per90(r,key)>=0.15&&finite(r.chancesCreated)&&r.chancesCreated>=5&&finite(r.chancesCreatedAppearances)&&r.chancesCreatedAppearances>=3);
 return Object.fromEntries([['goals','xg'],['assists','xa']].map(([category,key])=>[category,eligible.filter(r=>passes(r,key)).sort((a,b)=>rank(a,b,key))]));
}
export async function recentProductionMarkup(model,evidence,read){
 if(model.competition!=='serie-a')return '';
 const data=await read(`data/generated/reading-production/${encodeURIComponent(model.fixture.id)}.json`).catch(()=>null);
 const valid=data?.fixtureId===model.fixture.id&&data.competition==='serie-a'&&data.cutoffDate===model.fixture.date;
 const lists=productionLists(valid?data:{rows:[]},evidence),number=n=>finite(n)?n.toLocaleString('it-IT',{maximumFractionDigits:2}):'N/D';
 const metric=(p,key)=>`<td><strong data-production-metric="${key}">${number(p[key])}</strong><span data-production-metric="${key}Per90">${number(per90(p,key))}</span></td>`;
 const sections=[['goals','Gol','xg','xG','sot','Tiri in porta'],['assists','Assist','xa','xA','chancesCreated','Occasioni create']].map(([category,title,key,label,extra,extraLabel])=>`<section class="rd-production-category" data-production-category="${category}"><header class="rd-production-heading"><h3>${title}</h3><span>Ordine per ${label}/90</span></header>${lists[category].length?`<table class="rd-production-table" aria-label="Produzione recente: ${title}"><thead><tr><th scope="col">Giocatore</th><th scope="col">${label}<small>Totale · /90</small></th><th scope="col">${extraLabel}<small>Totale · /90</small></th></tr></thead><tbody>${lists[category].map(p=>`<tr data-production-player="${esc(p.playerId)}"><th scope="row"><strong>${esc(p.name)}</strong><span>${esc(p.team)}</span><small>${p.appearances} presenze · ${p.minutes} min</small></th>${metric(p,key)}${metric(p,extra)}</tr>`).join('')}</tbody></table>`:'<p class="rd-missing">Nessun profilo con produzione recente sufficiente.</p>'}</section>`).join('');
 return `<div class="rd-production"><p class="rd-production-note">Giocatori da tenere d’occhio per quanto stanno producendo nelle ultime presenze. Ultime 3–5 presenze di Serie A, almeno 270 minuti, prima della partita. Gol ordinati per xG/90 minuti e Assist per xA/90 minuti. Nessun requisito di ritardo: sono inclusi anche i giocatori che hanno appena segnato o fornito un assist.</p><div class="rd-production-grid">${sections}</div></div>`;
}
