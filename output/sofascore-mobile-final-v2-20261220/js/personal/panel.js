(function(nativeDocument){const root=nativeDocument.getElementById('personal-app').shadowRoot;
 const document={createElement:nativeDocument.createElement.bind(nativeDocument),getElementById:root.getElementById.bind(root),querySelectorAll:root.querySelectorAll.bind(root),currentScript:nativeDocument.currentScript};
 'use strict';
(() => {
  const source=document.currentScript.src;
  const fixtureUrl=new URL('../../data/generated/personal-fixtures.json',source);
  const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
  const state=(async()=>{
    if(local){try{const r=await fetch('/personal-api/catalog');if(r.ok){const catalog=await r.json();if(Array.isArray(catalog.fixtures))return {mode:'local',catalog};}}catch{}}
    const r=await fetch(fixtureUrl);if(!r.ok)throw Error('Le partite personali non sono disponibili.');return {mode:'browser',data:await r.json()};
  })();
  let database;
  function db(){if(!database)database=new Promise((resolve,reject)=>{const request=indexedDB.open('personal-lineups-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('Salvataggio nel browser non disponibile.'));});return database;}
  async function stored(action,value){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction('drafts',action==='put'?'readwrite':'readonly');const request=action==='put'?tx.objectStore('drafts').put(value):tx.objectStore('drafts').getAll();let result;request.onsuccess=()=>{result=request.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(Error('Salvataggio nel browser non riuscito.'));});}
  const future=f=>f&&Date.parse(f.kickoffAt)>Date.now();
  function fixture(data,id){const d=data.details[id];if(!d||!future(d.fixture))throw Error('Partita non disponibile: iniziata o conclusa.');return structuredClone(d);}
  function validate(data,input){
    const current=fixture(data,input.fixtureId);
    if(input.revision!==current.revision)throw Error('I dati sono cambiati. Ricarica la partita.');
    if(!['official','probable'].includes(input.status)||!Array.isArray(input.teams)||input.teams.length!==2||new Set(input.teams.map(t=>t.teamId)).size!==2)throw Error('Formazioni non valide.');
    for(const team of current.teams){const t=input.teams.find(t=>t.teamId===team.id);if(!t||!Array.isArray(t.starters)||t.starters.length!==11||!Array.isArray(t.bench))throw Error(`${team.name}: seleziona 11 titolari.`);
      const ids=[...t.starters,...t.bench];if(new Set(ids).size!==ids.length||ids.some(id=>!team.players.some(p=>p.id===id)))throw Error(`${team.name}: verifica i giocatori selezionati.`);
      if(!/^\d(?:-\d){2,4}$/.test(t.formation)||t.formation.split('-').reduce((n,v)=>n+Number(v),0)!==10)throw Error('Modulo non valido.');
      if(team.status==='official'&&input.status!=='official')throw Error('Una formazione ufficiale non può diventare probabile.');
    }
    return {...structuredClone(input),id:crypto.randomUUID(),createdAt:new Date().toISOString(),actor:'personal-browser',appliedToCanonical:false,published:false};
  }
  window.personalDataApi=async(url,payload)=>{
    const ready=await state;
    if(ready.mode==='local'){
      const r=await fetch(url.replace(/^\/api\//,'/personal-api/'),payload?{method:'POST',headers:{'Content-Type':'application/json','X-Lineup-Token':ready.catalog.token},body:JSON.stringify(payload)}:{});
      const result=await r.json();if(!r.ok)throw Error(result.error||'Operazione non riuscita.');return result;
    }
    const endpoint=new URL(url,location.href),data=ready.data;
    if(endpoint.pathname==='/api/catalog')return {fixtures:data.fixtures.filter(future),token:'',localOnly:false};
    if(endpoint.pathname==='/api/fixture'){
      const d=fixture(data,endpoint.searchParams.get('id'));
      d.fixture.previewOnlyMessage='Il calcolo online è in preparazione. Puoi modificare e salvare le formazioni su questo browser.';
      return d;
    }
    if(endpoint.pathname==='/api/drafts')return {drafts:(await stored('getAll')).filter(d=>d.fixtureId===endpoint.searchParams.get('fixtureId')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,10)};
    if(endpoint.pathname==='/api/draft/rename'&&payload){
      if(typeof payload.name!=='string'||!payload.name.trim()||payload.name.trim().length>80)throw Error('Nome bozza non valido (1–80 caratteri).');
      const record=(await stored('getAll')).find(d=>d.id===payload.id&&d.fixtureId===payload.fixtureId);
      if(!record)throw Error('Bozza non trovata.');
      record.name=payload.name.trim();await stored('put',record);return record;
    }
    if(endpoint.pathname==='/api/latest-analysis')return {report:null};
    if(endpoint.pathname==='/api/draft'&&payload){const record=validate(data,payload);await stored('put',record);return record;}
    throw Error('Il calcolo online non è ancora disponibile. Le formazioni possono essere salvate su questo browser.');
  };
})();

'use strict';
let renderEditorKit;
const editorKitsReady = import('/js/components/lineup-kit.mjs?v=20261202-kits').then(module => {renderEditorKit = module.renderLineupKit;});
const teamEditorStates = new WeakMap();
const formationChoices = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '3-4-2-1', '3-4-3', '4-1-4-1', '5-3-2', '5-4-1', '4-3-1-2', '3-4-1-2', '4-2-2-2'];
const roleLabel = role => ({goalkeeper: 'Portiere', defender: 'Difensore', midfielder: 'Centrocampista', forward: 'Attaccante'})[role] || role;
function formationSlotRole(formation, slot) {
  if (slot === 0) return 'Portiere';
  const lines = formation.split('-').map(Number);
  if (slot <= lines[0]) return 'Difensore';
  if (slot > 10 - lines[lines.length - 1]) return 'Attaccante';
  return 'Centrocampista';
}

function createTeamEditor(team, onChange) {
  const node = (tag, text, cls) => {const el = document.createElement(tag); if (text != null) el.textContent = text; if (cls) el.className = cls; return el;};
  const card = node('section', null, 'card team-editor'); card.dataset.team = team.id;
  const state = {slots: Array.from({length: 11}, (_, i) => team.starters[i] || null), bench: [...team.bench],
    formation: team.formation || '4-3-3', benchConfirmed: false};
  teamEditorStates.set(card, state);
  const head = node('div', null, 'team-heading');
  head.append(node('h2', team.name)); card.append(head);
  if (team.unresolved.length) card.append(node('p', `Identità ancora da risolvere: ${team.unresolved.join(', ')}. Ricalcolo sospeso per questa partita.`, 'hint'));
  const formation = node('select'); formation.dataset.formation = ''; formation.setAttribute('aria-label', `Modulo ${team.name}`);
  for (const value of [...new Set([...formationChoices, state.formation])]) {const option = node('option', value); option.value = value; formation.append(option);}
  formation.value = state.formation; formation.className = 'formation-control'; head.append(formation);
  const pitch = node('div', null, 'pitch'); pitch.setAttribute('aria-label', `Campo ${team.name}`);
  const markings = node('div', null, 'pitch-markings'); markings.setAttribute('aria-hidden', 'true'); pitch.append(markings);
  const rows = node('div', null, 'pitch-rows'); pitch.append(rows); card.append(pitch);
  const benchHeading = node('div', null, 'bench-heading');
  const benchTitle = node('h3'); benchHeading.append(benchTitle);
  const addBench = node('button', '+ Aggiungi', 'secondary'); addBench.type = 'button'; addBench.dataset.addBench = '';
  const addAllBench = node('button', 'Aggiungi tutti', 'secondary'); addAllBench.type = 'button'; addAllBench.dataset.addAllBench = '';
  addAllBench.addEventListener('click', () => {const remaining = team.players.filter(p => !state.slots.includes(p.id) && !state.bench.includes(p.id)); if (!remaining.length) return; state.bench.push(...remaining.map(p => p.id)); changed();});
  const removeAllBench = node('button', 'Rimuovi tutti', 'secondary'); removeAllBench.type = 'button'; removeAllBench.dataset.removeAllBench = '';
  removeAllBench.addEventListener('click', () => {if (!state.bench.length) return; state.bench = []; changed();});
  const benchIcon = (button, label, paths) => {
    button.classList.add('bench-action-icon'); button.setAttribute('aria-label', label); button.title = label;
    button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
  };
  benchIcon(addBench, 'Aggiungi un giocatore', '<path d="M12 5v14M5 12h14"/>');
  benchIcon(addAllBench, 'Aggiungi tutti i non titolari', '<path d="M4 6h9M4 12h9M4 18h9M18 9v6M15 12h6"/>');
  benchIcon(removeAllBench, 'Rimuovi tutti dalla panchina', '<path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/>');
  const benchActions = node('div', null, 'bench-actions'); benchActions.append(addBench, addAllBench, removeAllBench);
  benchHeading.append(benchActions); card.append(benchHeading);
  const bench = node('div', null, 'bench-list'); card.append(bench);
  const check = node('label', null, 'bench-check'); const confirmed = node('input'); confirmed.type = 'checkbox'; confirmed.dataset.benchConfirmed = '';
  check.append(confirmed, node('span', 'Ho verificato anche la panchina (facoltativo)')); card.append(check);
  confirmed.addEventListener('change', () => {state.benchConfirmed = confirmed.checked; onChange();});

  const dialog = node('dialog', null, 'player-picker'); dialog.setAttribute('aria-label', `Scegli un giocatore per ${team.name}`);
  const dialogHead = node('div', null, 'picker-heading'); const title = node('h3', 'Scegli il titolare');
  const close = node('button', 'Chiudi', 'secondary'); close.type = 'button'; close.addEventListener('click', () => dialog.close());
  dialogHead.append(title, close); dialog.append(dialogHead);
  const roleFilter = node('div', null, 'picker-role-filter');
  const matchingRole = node('button', '', 'secondary'); matchingRole.type = 'button'; matchingRole.dataset.matchingRole = '';
  const otherRole = node('button', 'Altro', 'secondary'); otherRole.type = 'button'; otherRole.dataset.otherRole = '';
  roleFilter.append(matchingRole, otherRole); dialog.append(roleFilter);
  const searchLabel = node('label', 'Cerca giocatore'); const search = node('input'); search.type = 'search'; search.placeholder = 'Cerca nella rosa'; search.autocomplete = 'off'; searchLabel.append(search); dialog.append(searchLabel);
  const results = node('div', null, 'picker-results'); dialog.append(results);
  const remove = node('button', 'Libera questa posizione', 'secondary'); remove.type = 'button'; dialog.append(remove); card.append(dialog);
  let picking = null, showOther = false;
  const player = id => team.players.find(p => p.id === id);
  const changed = () => {confirmed.checked = false; state.benchConfirmed = false; onChange(); render();};
  const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it');
  function renderResults() {
    const query = normalize(search.value.trim()); results.replaceChildren();
    const clickedRole = roleLabel(player(state.slots[picking])?.role);
    const requiredRole = ['Portiere', 'Difensore', 'Centrocampista', 'Attaccante'].includes(clickedRole)
      ? clickedRole : formationSlotRole(state.formation, picking);
    matchingRole.textContent = roleLabel(requiredRole);
    matchingRole.setAttribute('aria-pressed', String(!showOther));
    otherRole.setAttribute('aria-pressed', String(showOther));
    const candidates = team.players.filter(p => picking === 'bench' || showOther || roleLabel(p.role) === requiredRole);
    for (const p of candidates.filter(p => normalize(p.name).includes(query))) {
      const occupied = state.slots.indexOf(p.id);
      const button = node('button', null, 'picker-player'); button.type = 'button'; button.dataset.pickPlayer = p.id;
      const inBench = state.bench.includes(p.id);
      const unavailable = occupied >= 0 && (picking === 'bench' || occupied !== picking) || picking === 'bench' && inBench;
      if (unavailable) continue;
      const name = node('span', p.name); const detail = node('small', unavailable ? occupied >= 0 ? 'Già titolare' : 'Già in panchina' : inBench ? 'In panchina · sposta in campo' : roleLabel(p.role));
      button.append(name, detail);
      button.addEventListener('click', () => {
        if (picking === 'bench') state.bench.push(p.id);
        else {state.slots[picking] = p.id; state.bench = state.bench.filter(id => id !== p.id);}
        changed(); dialog.close();
      });
      results.append(button);
    }
    if (!results.children.length) results.append(node('p', picking === 'bench' || showOther ? 'Nessun giocatore trovato nella rosa.' : 'Nessun giocatore trovato per questo ruolo. Puoi scegliere “Altro”.', 'hint'));
  }
  function openPicker(index) {
    picking = index; search.value = ''; showOther = false;
    roleFilter.hidden = index === 'bench';
    title.textContent = index === 'bench' ? 'Aggiungi alla panchina' : index === 0 ? 'Scegli il portiere' : 'Scegli il titolare';
    remove.hidden = index === 'bench' || !state.slots[index];
    renderResults(); dialog.showModal(); search.focus();
  }
  search.addEventListener('input', renderResults);
  matchingRole.addEventListener('click', () => {showOther = false; renderResults();});
  otherRole.addEventListener('click', () => {showOther = true; renderResults();});
  remove.addEventListener('click', () => {if (typeof picking === 'number') {state.slots[picking] = null; changed();} dialog.close();});
  addBench.addEventListener('click', () => openPicker('bench'));
  formation.addEventListener('change', () => {state.formation = formation.value; changed();});
  function render() {
    rows.replaceChildren(); let index = 0;
    const lines = [1, ...state.formation.split('-').map(Number)];
    lines.forEach((size, line) => {
      const row = node('div', null, 'pitch-line'); row.dataset.line = String(line);
      for (let n = 0; n < size; n++) {
        const slot = index++, p = player(state.slots[slot]);
        const button = node('button', null, 'pitch-slot'); button.type = 'button'; button.dataset.slot = String(slot);
        if (p) button.dataset.selectedPlayer = p.id;
        const position = line === 0 ? 'Portiere' : line === 1 ? 'Difesa' : line === lines.length - 1 ? 'Attacco' : 'Centrocampo';
        button.setAttribute('aria-label', p ? `Cambia ${p.name}, posizione ${slot + 1}` : `Aggiungi titolare: ${position}, posizione ${slot + 1}`);
        button.classList.toggle('filled', !!p);
        const circle = node('span', null, 'slot-shirt'); circle.setAttribute('aria-hidden', 'true');
        circle.innerHTML = renderEditorKit(team, {goalkeeper: slot === 0, competition: team.competition});
        if (!p) circle.append(node('span', '+', 'slot-add'));
        const abbreviation = {Portiere: 'POR', Difesa: 'DIF', Attacco: 'ATT', Centrocampo: 'CEN'}[position];
        button.append(circle, node('span', p ? p.name : abbreviation, 'slot-name'));
        button.addEventListener('click', () => openPicker(slot)); row.append(button);
      }
      rows.append(row);
    });
    benchTitle.textContent = `Panchina · ${state.bench.length} ${state.bench.length === 1 ? 'giocatore' : 'giocatori'}`;
    bench.replaceChildren();
    for (const id of state.bench) {
      const p = player(id); if (!p) continue;
      const chip = node('div', null, 'bench-player'); chip.append(node('span', p.name));
      const button = node('button', '×', 'bench-remove'); button.type = 'button'; button.dataset.removeBench = id;
      button.setAttribute('aria-label', `Rimuovi ${p.name} dalla panchina`);
      button.addEventListener('click', () => {state.bench = state.bench.filter(value => value !== id); changed();});
      chip.append(button); bench.append(chip);
    }
  }
  render(); return card;
}

function readTeamEditor(card) {
  const state = teamEditorStates.get(card);
  return {teamId: card.dataset.team, formation: state.formation, starters: state.slots.filter(Boolean),
    bench: [...state.bench], benchConfirmed: state.benchConfirmed};
}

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

'use strict';
const $ = id => document.getElementById(id);
let calculatedDraft = null;
let fixtures = [], current = null, token = '', dirty = false, busy = false, generation = 0, drafts = [], selectedFixture = '', selectedCompetition = 'serie-a';
function element(tag, text, cls) {const node = document.createElement(tag); if (text != null) node.textContent = text; if (cls) node.className = cls; return node;}
async function api(url, payload) {
  if(typeof window.personalDataApi==='function')return window.personalDataApi(url,payload);
  const res = await fetch(url, payload ? {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Lineup-Token': token}, body: JSON.stringify(payload)} : {});
  const data = await res.json(); if (!res.ok) throw Error(data.error || 'Operazione non riuscita.'); return data;
}
function feedback(title, lines = [], error = false) {
  const box = $('feedback'); box.replaceChildren(...(title ? [element('h2', title)] : []));
  for (const line of lines) box.append(element('p', line));
  box.classList.toggle('error', error); box.hidden = false; box.focus();
}
function showProjection(report) {
  if (!report?.after) return;
  const box = $('feedback');
  renderFullAnalysis(report, box, current);
  for (const text of report.after.limits || []) box.append(element('p', text, 'hint'));
}
function renderTeam(team) {
  return createTeamEditor(team, () => {dirty = true; $('feedback').hidden = true;});
}
function payload() {
  if (!current) throw Error('Scegli una partita disponibile.');
  return {fixtureId: current.fixture.id, revision: current.revision, status: 'official', note: $('note').value,
    teams: [...document.querySelectorAll('[data-team]')].map(readTeamEditor)};
}
function check() {
  const data = payload();
  for (const t of data.teams) {
    const name = current.teams.find(c => c.id === t.teamId).name;
    if (t.starters.length !== 11) throw Error(`${name}: seleziona esattamente 11 titolari (ora ${t.starters.length}).`);
    if (!t.formation) throw Error(`${name}: scegli il modulo.`);
  }
  return data;
}
function describe(data) {
  return data.teams.map(t => {
    const old = current.teams.find(c => c.id === t.teamId);
    const names = ids => ids.map(id => old.players.find(p => p.id === id)?.name || id).join(', ') || 'nessuno';
    return `${old.name}: ${t.starters.length} titolari, ${t.bench.length} in panchina. Entrano: ${names(t.starters.filter(id => !old.starters.includes(id)))}. Escono: ${names(old.starters.filter(id => !t.starters.includes(id)))}.`;
  });
}
function setBusy(value) {busy = value; for (const control of document.querySelectorAll('button,select,textarea,input')) control.disabled = value; if (!value) {$('calculate').disabled = !current?.fixture.canRecalculate; $('restore').disabled = !drafts.length; $('rename').disabled = !drafts.length; $('draft-name').disabled = !drafts.length;}}
async function loadFixture() {
  const request = ++generation; current = null; $('teams').replaceChildren(); $('feedback').hidden = true; $('calculate').disabled = true;
  if (!$('fixture').value) {$('scope').textContent = 'Nessuna partita futura disponibile.'; return;}
  try {
    const result = await api(`/api/fixture?id=${encodeURIComponent($('fixture').value)}`); if (request !== generation) return;
    current = result;
    $('note').value = ''; dirty = false; selectedFixture = current.fixture.id; $('calculate').disabled = !current.fixture.canRecalculate;
    $('scope').textContent = current.teams.some(t => t.unresolved.length) ? 'Risolvi le identità mancanti prima del calcolo.' : current.fixture.previewOnlyMessage || '';
    await loadDrafts(request);
    if(request!==generation||!current)return;
    const saved = await api(`/api/latest-analysis?fixtureId=${encodeURIComponent(current.fixture.id)}`);
    if(request!==generation||dirty)return;
    if(!saved.report||saved.stale)$('teams').replaceChildren(...current.teams.map(renderTeam));
    if(saved.report) {
      if(!saved.stale) {
        const teams=current.teams.map(team=>({...team,...saved.draft.teams.find(t=>t.teamId===team.id)}));
        $('teams').replaceChildren(...teams.map(renderTeam));
        document.querySelectorAll('[data-team]').forEach(card=>{const t=saved.draft.teams.find(t=>t.teamId===card.dataset.team);if(t.benchConfirmed){const check=card.querySelector('[data-bench-confirmed]');check.checked=true;check.dispatchEvent(new Event('change'));}});
        $('note').value=saved.draft.note||'';dirty=false;
      }
      feedback('',[...(saved.stale?['I dati della partita sono cambiati: questa è l’analisi precedente, riferita agli undici salvati.']:[])]);
      showProjection(saved.report);
    }
  } catch (error) {feedback('Partita non caricata', [error.message], true);}
}
function chooseCompetition() {
  const choices = fixtures.filter(f => f.competition === $('competition').value);
  const days=[...new Set(choices.map(f=>f.matchday))].sort((a,b)=>a-b);
  $('matchday').replaceChildren(...days.map(day=>{const opt=element('option',String(day));opt.value=day;return opt;}));
  const savedFixture=choices.find(f=>f.id===localStorage.getItem('lineup-admin-fixture'));
  if(savedFixture)$('matchday').value=savedFixture.matchday;
  chooseMatchday(savedFixture?.id);
}
function syncFixtureNavigation() {
  $('fixture-prev').disabled=$('fixture').selectedIndex<=0;
  $('fixture-next').disabled=$('fixture').selectedIndex<0||$('fixture').selectedIndex>=$('fixture').options.length-1;
}
function chooseMatchday(fixtureId) {
  const choices=fixtures.filter(f=>f.competition===$('competition').value&&String(f.matchday)===$('matchday').value);
  $('fixture').replaceChildren(...choices.map(f=>{const opt=element('option',`${f.date.split('-').reverse().join('/')} · ${f.kickoff} · ${f.label}`);opt.value=f.id;return opt;}));
  if(choices.some(f=>f.id===fixtureId))$('fixture').value=fixtureId;
  localStorage.setItem('lineup-admin-fixture',$('fixture').value);
  syncFixtureNavigation();
  loadFixture();
}
async function loadDrafts(request = generation) {
  if (!current) return;
  const result = await api(`/api/drafts?fixtureId=${encodeURIComponent(current.fixture.id)}`);
  if (request !== generation) return;
  const selected = $('draft').value;
  drafts = result.drafts;
  $('draft').replaceChildren(...(drafts.length ? drafts.map(d => {const opt = element('option', `${d.name ? d.name + ' · ' : ''}${new Date(d.createdAt).toLocaleString('it-IT')} · ${d.status === 'official' ? 'Ufficiale' : 'Probabile'}`); opt.value = d.id; return opt;}) : [element('option', 'Nessuna bozza')]));
  if (drafts.some(d => d.id === selected)) $('draft').value = selected;
  syncDraftName();
  $('restore').disabled = !drafts.length; $('rename').disabled = !drafts.length; $('draft-name').disabled = !drafts.length;
}
function syncDraftName() {$('draft-name').value = drafts.find(d => d.id === $('draft').value)?.name || '';}
$('draft').addEventListener('change', syncDraftName);
$('rename').addEventListener('click', async () => {
  const draft = drafts.find(d => d.id === $('draft').value);
  if (!draft || busy) return;
  const name = $('draft-name').value.trim();
  if (!name || name.length > 80) return feedback('Nome non valido', ['Inserisci un nome da 1 a 80 caratteri.'], true);
  try {setBusy(true); await api('/api/draft/rename', {id: draft.id, fixtureId: draft.fixtureId, name}); await loadDrafts(); feedback('Bozza rinominata', [name]);}
  catch (error) {feedback('Bozza non rinominata', [error.message], true);} finally {setBusy(false);}
});
function discard() {return !dirty || window.confirm('Cambiare partita e scartare le modifiche non salvate?');}
$('competition').addEventListener('change', () => {if (!discard()) {$('competition').value = selectedCompetition; return;} selectedCompetition = $('competition').value; localStorage.setItem('lineup-admin-competition',selectedCompetition); chooseCompetition();});
$('fixture').addEventListener('change', () => {if (!discard()) {$('fixture').value = selectedFixture; return;} localStorage.setItem('lineup-admin-fixture',$('fixture').value); syncFixtureNavigation(); loadFixture();});
$('matchday').addEventListener('change',()=>{if(!discard()){const previous=fixtures.find(f=>f.id===selectedFixture);if(previous)$('matchday').value=previous.matchday;return;}chooseMatchday();});
for(const [id,step] of [['fixture-prev',-1],['fixture-next',1]])$(id).addEventListener('click',()=>{const index=$('fixture').selectedIndex+step;if(index<0||index>=$('fixture').options.length||!discard())return;$('fixture').selectedIndex=index;localStorage.setItem('lineup-admin-fixture',$('fixture').value);syncFixtureNavigation();loadFixture();});
$('restore').addEventListener('click', () => {
  const draft = drafts.find(d => d.id === $('draft').value);
  if (!draft || !current) return;
  if (draft.revision !== current.revision) return feedback('Bozza precedente ai dati attuali', ['La formazione canonica è cambiata. Ricompila usando i dati aggiornati.'], true);
  const teams = current.teams.map(team => {const saved = draft.teams.find(t => t.teamId === team.id); return {...team, ...saved};});
  $('teams').replaceChildren(...teams.map(renderTeam)); $('note').value = draft.note;
  // Bench confirmation is deliberately requested again when resuming a draft.
  dirty = true; feedback('Bozza ripresa', ['Controlla gli undici prima di avviare l’analisi provvisoria.']);
});
for (const id of ['note']) $(id).addEventListener('change', () => {dirty = true;});
$('save').addEventListener('click', async () => {try {const data = check(); setBusy(true); const result = await api('/api/draft', {...data, analysisRunId: calculatedDraft?.payload === JSON.stringify(data) ? calculatedDraft.id : undefined}); dirty = false; await loadDrafts(); feedback('Bozza salvata sul computer', [...describe(data), `Riferimento: ${result.id}. Nessuna modifica ai dati del sito.`]);} catch (error) {feedback('Bozza non salvata', [error.message], true);} finally {setBusy(false);}});
$('calculate').addEventListener('click', async () => {
  try {
    const data = check();
    setBusy(true); const job = await api('/api/recalculate', data); dirty = true; calculatedDraft = null;
    feedback('Analisi provvisoria in corso', ['Preparazione del calcolo…']);
    let result = job;
    while (result.status === 'running') {
      await new Promise(resolve => setTimeout(resolve, 1800)); result = await api(`/api/job?id=${encodeURIComponent(job.id)}`);
      if(result.status==='running') $('feedback').querySelector('p').textContent=`${result.progress || 'Preparazione del calcolo'} · ${Math.max(0,Math.floor((Date.now()-Date.parse(job.createdAt))/1000))} s`;
    }
    feedback(result.status === 'completed' ? 'Analisi provvisoria' : 'Analisi non completata', [result.message, ...(result.report?.error || result.error ? [result.report?.error || result.error] : [])], result.status !== 'completed');
    if (result.status === 'completed') {calculatedDraft = {id: job.id, payload: JSON.stringify(data)}; showProjection(result.report);}
  } catch (error) {feedback('Aggiornamento non avviato', [error.message], true);} finally {setBusy(false);}
});
window.addEventListener('beforeunload', event => {if (dirty || busy) {event.preventDefault(); event.returnValue = '';}});
Promise.all([api('/api/catalog'), editorKitsReady]).then(([data]) => {fixtures = data.fixtures; token = data.token; const competition=localStorage.getItem('lineup-admin-competition');if(['serie-a','champions'].includes(competition)){$('competition').value=competition;selectedCompetition=competition;} chooseCompetition();}).catch(error => feedback('Pannello non disponibile', [error.message], true));

 })(document);