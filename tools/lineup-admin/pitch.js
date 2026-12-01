'use strict';
let renderEditorKit;
const editorKitsReady = import('/js/components/lineup-kit.mjs').then(module => {renderEditorKit = module.renderLineupKit;});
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
  const benchToggle = node('button', null, 'bench-toggle'); benchToggle.type = 'button'; benchToggle.dataset.benchToggle = ''; benchToggle.setAttribute('aria-expanded', 'false');
  const benchTitle = node('span'); const benchChevron = node('span', '⌄', 'bench-chevron'); benchChevron.setAttribute('aria-hidden', 'true'); benchToggle.append(benchTitle, benchChevron); benchHeading.append(benchToggle);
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
  const bench = node('div', null, 'bench-list'); bench.id = `bench-${team.id}`; bench.hidden = true; benchToggle.setAttribute('aria-controls', bench.id);
  benchToggle.addEventListener('click', () => {bench.hidden = !bench.hidden; benchToggle.setAttribute('aria-expanded', String(!bench.hidden));}); card.append(bench);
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
