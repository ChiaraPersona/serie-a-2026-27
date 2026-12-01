'use strict';
function renderFullAnalysis(report, box) {
  const analysis=report.analysis;if(!analysis)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('it-IT',{maximumFractionDigits:d}):'N/D';
  const pct=v=>Number.isFinite(v)?`${num(v,1)}%`:'N/D';
  const fraction=v=>Number.isFinite(v)?pct(v*100):'N/D';
  function section(title,key){const s=el('section',null,'analysis-section');s.dataset.analysis=key;s.append(el('h3',title));box.append(s);return s;}
  function table(parent,headers,rows,caption){const wrap=el('div',null,'analysis-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption);const t=el('table',null,'analysis-table');t.append(el('caption',caption));const head=el('thead'),tr=el('tr');headers.forEach(h=>{const th=el('th',h);th.scope='col';tr.append(th);});head.append(tr);t.append(head);const body=el('tbody');rows.forEach(row=>{const r=el('tr');row.forEach((v,i)=>{const c=el(i===0?'th':'td',v);if(i===0)c.scope='row';r.append(c);});body.append(r);});t.append(body);wrap.append(t);parent.append(wrap);}
  const scenario=section('Scenario e risultati esatti','scenario');
  if(analysis.verdict?.label)scenario.append(el('p',analysis.verdict.label));
  for(const s of analysis.scenarios){scenario.append(el('h4',s.label),el('p',s.description));if(s.improves)scenario.append(el('p',`Favorisce: ${s.improves}`,'hint'));if(s.worsens)scenario.append(el('p',`Penalizza: ${s.worsens}`,'hint'));}
  const scores=analysis.scoreForecast?.display||[];
  if(scores.length)table(scenario,['Risultato','Tipo','Probabilità'],scores.map(s=>[s.score,s.label,pct(s.probabilityPct)]),'Risultati esatti del motore');
  const teamSection=section('Previsioni delle squadre','teams');
  const metric=v=>Number.isFinite(v)?num(v):Number.isFinite(v?.central)?`${num(v.central)}${Number.isFinite(v.min)&&Number.isFinite(v.max)?` (${num(v.min)}–${num(v.max)})`:''}`:'N/D';
  const metrics=[['Gol attesi','expectedGoals'],['Tiri','shotsTotal'],['Tiri in porta','shotsOnTarget'],['Corner','corners'],['Cartellini','cards'],['Falli','fouls']];
  table(teamSection,['Indicatore',...analysis.teams.map(t=>t.name)],metrics.map(([label,key])=>[label,...analysis.teams.map(t=>metric(t.projection[key]))]),'Stime centrali e intervalli delle squadre');
  if(analysis.xgotForecast)table(teamSection,['Indicatore',...analysis.teams.map(t=>t.name)],[['xGOT previsto · sperimentale',num(analysis.xgotForecast.home),num(analysis.xgotForecast.away)]],'Previsione xGOT');
  const channels=analysis.teams.map(t=>t.projection.attackChannels);
  table(teamSection,['Canale offensivo',...analysis.teams.map(t=>t.name)],[['Sinistra',...channels.map(c=>pct(c?.left))],['Centro',...channels.map(c=>pct(c?.central))],['Destra',...channels.map(c=>pct(c?.right))]],'Distribuzione dei canali offensivi');
  const playerSection=section('Previsioni individuali','players');
  playerSection.append(el('p','Stime preliminari condizionate alla titolarità. Gli indici cartellini sono comparativi, non probabilità.','hint'));
  for(const team of analysis.teams){
    playerSection.append(el('h4',`${team.name} · ${team.formation}`));
    const renderPlayers=(players,caption)=>table(playerSection,['Giocatore','Ruolo','Minuti','Tiri','SOT','1+ tiri','2+ tiri','3+ tiri','1+ SOT','2+ SOT','Indice cartellini'],players.map(p=>[p.name,p.role,num(p.expectedMinutes,1),num(p.shots),num(p.sot),fraction(p.shotProbabilities?.over05),fraction(p.shotProbabilities?.over15),fraction(p.shotProbabilities?.over25),fraction(p.sotProbabilities?.over05),fraction(p.sotProbabilities?.over15),num(p.cardRisk,0)]),caption);
    renderPlayers(team.starters,`Titolari ${team.name}`);
    if(team.benchConfirmed&&team.bench.length)renderPlayers(team.bench,`Panchina verificata ${team.name}`);
  }
  const booked=section('Possibili ammoniti','bookings');
  if(analysis.bookings.length)table(booked,['Giocatore','Squadra','Indice comparativo'],analysis.bookings.map(p=>[p.name,analysis.teams.find(t=>t.id===p.teamId)?.name||'N/D',num(p.risk,0)]),'Indice cartellini: non equivale a una probabilità');
  else booked.append(el('p','N/D: nessun indice individuale disponibile per questi undici.','hint'));
  const markets=section('Mercati e pronostici provvisori','markets');
  const preferred=analysis.markets.filter(m=>m.preferred===true||m.status==='Criteri superati');
  if(preferred.length)table(markets,['Mercato','Probabilità','Quota verificata','EV','Valutazione'],preferred.map(m=>[m.label,pct(m.probability),num(m.odds),pct(m.ev),m.status]),'Mercati suggeriti dal motore');
  else markets.append(el('p','Nessun mercato supera i criteri per essere suggerito.','hint'));
}
