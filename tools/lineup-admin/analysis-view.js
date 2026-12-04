'use strict';
function renderFullAnalysis(report, box, context) {
  const analysis=report.analysis;if(!analysis)return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('it-IT',{maximumFractionDigits:d}):'N/D';
  const pct=v=>Number.isFinite(v)?`${num(v,1)}%`:'N/D';
  const fraction=v=>Number.isFinite(v)?pct(v*100):'N/D';
  function section(title,key){const s=el('section',null,'analysis-section');s.dataset.analysis=key;s.append(el('h3',title));box.append(s);return s;}
  function table(parent,headers,rows,caption){const wrap=el('div',null,'analysis-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',caption);const t=el('table',null,headers[0]==='Tiri totali'?'analysis-table shot-markets':'analysis-table');if(caption)t.append(el('caption',caption));const head=el('thead'),tr=el('tr');headers.forEach(h=>{const th=el('th',h);th.scope='col';tr.append(th);});head.append(tr);t.append(head);const body=el('tbody');rows.forEach(row=>{const r=el('tr');row.forEach((v,i)=>{const c=el(i===0&&headers[0]!=='Tiri totali'?'th':'td',v);if(i===0&&headers[0]!=='Tiri totali')c.scope='row';r.append(c);});body.append(r);});t.append(body);wrap.append(t);parent.append(wrap);}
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
    const renderPlayers=(players,caption)=>table(playerSection,['Giocatore','Minuti','Tiri','SOT','1+ tiri','2+ tiri','3+ tiri','1+ SOT','2+ SOT'],players.map(p=>['Portiere','goalkeeper','GK','POR'].includes(p.role)?[p.name,...Array(8).fill('')]:[p.name,num(p.expectedMinutes,1),num(p.shots),num(p.sot),fraction(p.shotProbabilities?.over05),fraction(p.shotProbabilities?.over15),fraction(p.shotProbabilities?.over25),fraction(p.sotProbabilities?.over05),fraction(p.sotProbabilities?.over15)]),caption);
    renderPlayers(team.starters,'');
    if(team.benchConfirmed&&team.bench.length)renderPlayers(team.bench,`Panchina verificata ${team.name}`);
  }
  const booked=section('Possibili ammoniti','bookings');
  if(analysis.bookings.length)table(booked,['Giocatore','Squadra','Indice comparativo'],analysis.bookings.map(p=>[p.name,analysis.teams.find(t=>t.id===p.teamId)?.name||'N/D',num(p.risk,0)]),'');
  else booked.append(el('p','N/D: nessun indice individuale disponibile per questi undici.','hint'));
  const markets=section('Pronostici Schedina','markets');
  const evaluated=(analysis.markets||[]).filter(m=>m.origin==='schedina');
  const marketLabel=m=>m.label?.replace(/e suo eventuale sostituto/gi,'(Duo)');
  function teamMarketRows(entries){
    const labels=entries.map(marketLabel),removed=new Set(),replacements=new Map();
    const names=analysis.teams.map(t=>t.name);
    if(names.length===2){
      const combine=(first,second,label)=>{if(first<0||second<0||first===second)return;const start=Math.min(first,second);replacements.set(start,label);removed.add(Math.max(first,second));};
      combine(labels.indexOf(`${names[0]} segna`),labels.indexOf(`${names[1]} segna`),'Goal');
      labels.forEach((label,index)=>{
        const prefix=`${names[0]} `;
        if(!label?.startsWith(prefix))return;
        const condition=label.slice(prefix.length);
        if(!/^\d+\+ tiri in porta$/i.test(condition))return;
        combine(index,labels.indexOf(`${names[1]} ${condition}`),`Entrambe le squadre ${condition}`);
      });
    }
    return labels.flatMap((label,index)=>removed.has(index)?[]:[[replacements.get(index)||label]]);
  }
  for(const [title,entries] of [['Squadre e partita',evaluated.filter(m=>m.scope!=='player'&&!m.playerIds?.length)],['Giocatori',evaluated.filter(m=>m.scope==='player'||m.playerIds?.length)]]){
    if(title==='Giocatori'){
      const onTarget=entries.filter(m=>/tiri in porta/i.test(m.label||''));
      const total=entries.filter(m=>/tiri/i.test(m.label||'')&&!/tiri in porta/i.test(m.label||''));
      const other=entries.filter(m=>!/tiri/i.test(m.label||''));
      const count=Math.max(total.length,onTarget.length);
      if(count)table(markets,['Tiri totali','Tiri in porta'],Array.from({length:count},(_,i)=>[total[i]?marketLabel(total[i]):'',onTarget[i]?marketLabel(onTarget[i]):'']),title);
      if(other.length)table(markets,['Pronostico'],other.map(m=>[marketLabel(m)]),count?'Altri pronostici giocatori':title);
    }else if(entries.length)table(markets,['Pronostico · Squadre e partita'],teamMarketRows(entries),'');
  }
  if(!evaluated.length)markets.append(el('p','N/D: nessun pronostico disponibile per questa simulazione.','hint'));
}
