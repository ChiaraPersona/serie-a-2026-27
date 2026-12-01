'use strict';
function renderFullAnalysis(report, box, context) {
  const analysis=report.analysis;if(!analysis)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('it-IT',{maximumFractionDigits:d}):'N/D';
  const pct=v=>Number.isFinite(v)?`${num(v,1)}%`:'N/D';
  const fraction=v=>Number.isFinite(v)?pct(v*100):'N/D';
  function section(title,key){const s=el('section',null,'analysis-section');s.dataset.analysis=key;s.append(el('h3',title));box.append(s);return s;}
  function table(parent,headers,rows,caption){const wrap=el('div',null,'analysis-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption);const t=el('table',null,'analysis-table');if(caption)t.append(el('caption',caption));const head=el('thead'),tr=el('tr');headers.forEach(h=>{const th=el('th',h);th.scope='col';tr.append(th);});head.append(tr);t.append(head);const body=el('tbody');rows.forEach(row=>{const r=el('tr');row.forEach((v,i)=>{const c=el(i===0?'th':'td',v);if(i===0)c.scope='row';r.append(c);});body.append(r);});t.append(body);wrap.append(t);parent.append(wrap);}
  const teamSection=section('Previsioni delle squadre','teams');
  const comparison=el('div',null,'team-comparison');teamSection.append(comparison);
  const names=el('div',null,'comparison-names');analysis.teams.forEach(t=>names.append(el('strong',t.name)));comparison.append(names);
  const central=v=>Number.isFinite(v)?v:Number.isFinite(v?.central)?v.central:null;
  const metrics=[['Gol attesi · modello','expectedGoals'],['Tiri','shotsTotal'],['SOT','shotsOnTarget'],['Corner','corners'],['Cartellini previsti','cards'],['Falli previsti','fouls']];
  const rows=metrics.map(([label,key])=>[label,...analysis.teams.map(t=>central(t.projection[key]))]);
  if(analysis.xgotForecast)rows.splice(3,0,['xGOT previsto · sperimentale',central(analysis.xgotForecast.home),central(analysis.xgotForecast.away)]);
  for(const [label,home,away] of rows){const row=el('div',null,'comparison-row');row.append(el('strong',num(home)),el('span',label),el('strong',num(away)));const bars=el('div',null,'comparison-bars');const max=Math.max(home||0,away||0);for(const [i,value] of [home,away].entries()){const half=el('div',null,'comparison-half');const fill=el('div',null,'comparison-fill');fill.style.width=Number.isFinite(value)&&max>0?`${Math.max(0,value)/max*100}%`:'0%';half.append(fill);bars.append(half);}row.append(bars);comparison.append(row);}
  const scores=analysis.scoreForecast?.display||[];
  if(scores.length){const results=el('div',null,'comparison-scores');for(const score of scores){const item=el('div');item.append(el('span',score.label),el('strong',score.score),el('small',pct(score.probabilityPct)));results.append(item);}comparison.append(results);}
  teamSection.append(el('h3', 'Direzioni d’attacco'));
  const channels=el('div',null,'attack-channels');teamSection.append(channels);
  for(const team of analysis.teams){const group=el('div',null,'attack-team');group.append(el('h4',team.name));for(const [label,key] of [['Sinistra','left'],['Centro','central'],['Destra','right']]){const value=team.projection.attackChannels?.[key];const row=el('div',null,'attack-channel');row.append(el('span',label),el('span',pct(value)));const track=el('div',null,'attack-track');const fill=el('div',null,'attack-fill');fill.style.width=Number.isFinite(value)?`${Math.max(0,Math.min(100,value))}%`:'0%';track.append(fill);row.append(track);group.append(row);}channels.append(group);}
  if(context?.recentHistory){const history=section('Storici recenti · ultime 5 gare della competizione','recent-history');const columns=el('div',null,'recent-history-columns');history.append(columns);for(const team of context.recentHistory){const group=el('div');group.append(el('h4',team.name));if(team.matches.length)table(group,['Data','Partita','Risultato'],team.matches.map(m=>[m.date.split('-').reverse().join('/'),`${m.home} – ${m.away}`,Number.isFinite(m.score?.home)&&Number.isFinite(m.score?.away)?`${m.score.home}–${m.score.away}`:'N/D']),team.name);else group.append(el('p','N/D: nessuna gara conclusa disponibile.'));columns.append(group);}}
  const playerSection=section('Previsioni individuali','players');
  playerSection.append(el('p','Stime preliminari condizionate alla titolarità. Gli indici cartellini sono comparativi, non probabilità.','hint'));
  for(const team of analysis.teams){
    playerSection.append(el('h4',`${team.name} · ${team.formation}`));
    const renderPlayers=(players,caption)=>table(playerSection,['Giocatore','Minuti','Tiri','SOT','1+ tiri','2+ tiri','3+ tiri','1+ SOT','2+ SOT'],players.map(p=>[p.name,num(p.expectedMinutes,1),num(p.shots),num(p.sot),fraction(p.shotProbabilities?.over05),fraction(p.shotProbabilities?.over15),fraction(p.shotProbabilities?.over25),fraction(p.sotProbabilities?.over05),fraction(p.sotProbabilities?.over15)]),caption);
    renderPlayers(team.starters,`Titolari ${team.name}`);
    if(team.benchConfirmed&&team.bench.length)renderPlayers(team.bench,`Panchina verificata ${team.name}`);
  }
  const booked=section('Possibili ammoniti','bookings');
  if(analysis.bookings.length)table(booked,['Giocatore','Squadra','Indice comparativo'],analysis.bookings.map(p=>[p.name,analysis.teams.find(t=>t.id===p.teamId)?.name||'N/D',num(p.risk,0)]),'');
  else booked.append(el('p','N/D: nessun indice individuale disponibile per questi undici.','hint'));
  const markets=section('Pronostici Schedina · simulazione','markets');
  const evaluated=(analysis.markets||[]).filter(m=>m.origin==='schedina');
  for(const [title,entries] of [['Squadre e partita',evaluated.filter(m=>m.scope!=='player'&&!m.playerIds?.length)],['Giocatori',evaluated.filter(m=>m.scope==='player'||m.playerIds?.length)]]){
    if(entries.length)table(markets,['Pronostico'],entries.map(m=>[m.label]),title);
  }
  if(!evaluated.length)markets.append(el('p','N/D: nessun pronostico disponibile per questa simulazione.','hint'));
}
