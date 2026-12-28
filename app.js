/* Solatìo e Bacìo — interfaccia del prototipo v1.4: solitario, contro automi, stesso schermo, online con codice. */
const $ = id => document.getElementById(id);
const KEY = 'solatio-bacio-app-v14';
const HOST_KEY = 'solatio-bacio-host-v14';
const GUEST_KEY = 'solatio-bacio-guest-v14';
const COLORS = { Pascolo: 'pascolo', Bosco: 'bosco', Lago: 'lago', Baita: 'baita', Vetta: 'vetta', Malga: 'malga' };
const BOT_NAMES = ['Automa Stambecco', 'Automa Marmotta', 'Automa Aquila'];
const MODE_LABEL = { solo: 'Solitario', bots: 'Contro automi', local: 'Stesso schermo', online: 'Online' };

let state = null, history = [], selected = null, rot = 0, target = null, viewing = 0, catalogSide = 'light';
let mode = 'solo', setupMode = 'solo', botTimer = null;
let setupNames = ['Giocatore 1', 'Giocatore 2', 'Giocatore 3', 'Giocatore 4'];

/* ---------- salvataggi ---------- */
function loadLocal() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.state && s.state.version === 6) return s; } catch (e) {} return null; }
function save() {
  try {
    if (mode === 'online') { if (net.host) localStorage.setItem(HOST_KEY, JSON.stringify({ code: net.code, seats: net.seats.map(seatLite), state, rev: net.rev })); return; }
    localStorage.setItem(KEY, JSON.stringify({ state, history: history.slice(-40), mode }));
  } catch (e) {}
}

function show(view) {
  for (const v of ['menu', 'setup', 'online', 'lobby', 'sim', 'catalog', 'game']) $(v + '-view').hidden = v !== view;
  $('nav-menu').hidden = view === 'menu';
  $('nav-undo').hidden = !(view === 'game' && mode !== 'online');
  window.scrollTo(0, 0);
}
function toast(text) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 4500); }

/* ---------- testi delle tessere ---------- */
const altName = v => v <= 4 ? 'Colle' : v <= 7 ? 'Cima' : 'Vetta';
const shortName = t => t.side === 'light' ? (t.cat === 'Vetta' ? altName(t.value) : t.cat) : ({ Pascolo: 'Lupi', Bosco: 'Frana', Lago: 'Falco pescatore', Baita: 'Baita in rovina', Vetta: 'Nuvole' })[t.cat];
function effectText(t) {
  if (t.side === 'light') {
    if (t.cat === 'Pascolo') return t.cows ? `${'🐄'.repeat(t.cows)} ${t.cows} mucc${t.cows === 1 ? 'a' : 'he'}` : 'Pascolo senza mucche';
    if (t.cat === 'Bosco') return `+${t.n} slitt${t.n === 1 ? 'a' : 'e'}`;
    if (t.cat === 'Lago') return t.n ? `${'🐟'.repeat(t.n)} ${t.n} pesc${t.n === 1 ? 'e' : 'i'} × aree chiuse` : 'Lago senza pesci';
    if (t.cat === 'Baita') return `Prendi un’altra tessera ≤ ${t.n}`;
    if (t.cat === 'Vetta') return 'Dalla vetta vedi: ' + t.text;
  } else {
    if (t.cat === 'Pascolo') return `${'🐺'.repeat(t.n)} ${t.n} lup${t.n === 1 ? 'o' : 'i'}: −1 mucca ciascuno`;
    if (t.cat === 'Bosco') return `Perdi ${t.n} slitt${t.n === 1 ? 'a' : 'e'}, −2 PV per ognuna che non paghi`;
    if (t.cat === 'Lago') return `${'🦅'.repeat(t.n)} ${t.n} falc${t.n === 1 ? 'o' : 'hi'}: −1 pesce ciascuno`;
    if (t.cat === 'Baita') return `In rovina: −${2 * t.n} PV o ripara con ${t.n}`;
    if (t.cat === 'Vetta') return `${'☁️'.repeat(t.n)} ${t.n} nuvol${t.n === 1 ? 'a' : 'e'}: più ne hai, più PV perdi`;
  }
  return '';
}
const pathLabel = p => ({ Nessuno: 'nessun sentiero', Dritto: 'sentiero dritto', Curva: 'sentiero curvo', Bivio: 'bivio', Incrocio: 'incrocio' })[p] || p;
function arms(sides) { return sides.map(s => `<span class="arm a${s}"></span>`).join(''); }
function tileCard(t, opts = {}) {
  const el = document.createElement(opts.button ? 'button' : 'div');
  el.className = `card ${COLORS[t.cat]} ${t.side}${opts.selected ? ' selected' : ''}`;
  el.innerHTML = `<div class="card-head"><span class="value">${t.value}</span><span class="cat">${shortName(t)}</span></div><p class="effect">${effectText(t)}</p><div class="path-preview">${arms(Engine.tileSides(t, opts.rot || 0))}</div><span class="meta">${t.id} · ${pathLabel(t.path)}</span>`;
  el.setAttribute('aria-label', `${t.side === 'light' ? 'Luce' : 'Ombra'} ${t.value}, ${shortName(t)}. ${effectText(t)}. ${pathLabel(t.path)}.`);
  return el;
}

/* ---------- chi può muovere ---------- */
const isBot = i => !!(state && state.players[i] && state.players[i].bot);
function canIAct() {
  if (!state || state.phase === 'end') return false;
  if (isBot(state.current)) return false;
  if (mode === 'online') return state.current === net.seat;
  return true;
}

/* ---------- azioni ---------- */
function doAction(name, args) {
  if (!canIAct()) return false;
  if (mode === 'online' && !net.host) { net.sendToHost({ type: 'action', name, args, seat: net.seat }); toast('Mossa inviata…'); return true; }
  return applyAction(name, args, mode !== 'online');
}
function applyAction(name, args, record) {
  const before = JSON.stringify(state);
  if (!Engine[name] || !Engine[name](state, ...args)) return false;
  if (record) { history.push(before); if (history.length > 40) history.shift(); }
  selected = null; rot = 0; target = null;
  viewing = state.current;
  afterChange();
  return true;
}
function afterChange() {
  save();
  if (mode === 'online' && net.host) net.broadcastState();
  render();
  if (state.phase === 'end') showEnd();
  scheduleBot();
}
function scheduleBot() {
  clearTimeout(botTimer);
  if (!state || state.phase === 'end' || !isBot(state.current)) return;
  if (mode === 'online' && !net.host) return;
  botTimer = setTimeout(() => {
    if (!state || !isBot(state.current) || state.phase === 'end') return;
    const m = Bot.choose(state);
    if (!applyAction(m.name, m.args, false)) { if (!Engine.forcedSunset(state)) Engine.skipBonus(state); afterChange(); }
  }, 700);
}

/* ---------- menu e preparazione ---------- */
function renderMenu() {
  const saved = loadLocal();
  $('menu-resume').hidden = !saved || saved.state.phase === 'end';
  if (saved && saved.state.phase !== 'end') $('resume-text').textContent = `${MODE_LABEL[saved.mode] || 'Partita'} · turno ${saved.state.turn} · tocca a ${saved.state.players[saved.state.current].name}.`;
  let host = null; try { host = JSON.parse(localStorage.getItem(HOST_KEY)); } catch (e) {}
  $('menu-host-resume').hidden = !(host && host.state && host.state.phase !== 'end');
  if (host && host.state) $('host-resume-text').textContent = `Tavolo ${host.code} · turno ${host.state.turn}. Riaprilo con lo stesso codice: gli altri rientrano scrivendolo.`;
  show('menu');
}
function renderSetup() {
  $('setup-local').hidden = setupMode !== 'local';
  $('setup-bots').hidden = setupMode !== 'bots';
  $('setup-solo').hidden = setupMode !== 'solo';
  $('setup-title').textContent = setupMode === 'bots' ? 'Tu contro gli automi' : setupMode === 'local' ? 'Chi gioca?' : 'Solitario';
  if (setupMode === 'local') {
    const n = Number($('player-count').value);
    $('player-names').replaceChildren(...Array.from({ length: n }, (_, i) => {
      const l = document.createElement('label'); l.className = 'field'; l.textContent = `Nome del giocatore ${i + 1}`;
      const inp = document.createElement('input'); inp.value = setupNames[i]; inp.oninput = () => { setupNames[i] = inp.value || `Giocatore ${i + 1}`; };
      l.append(inp); return l;
    }));
  }
}
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => {
  setupMode = b.dataset.mode;
  if (setupMode === 'online') { renderSeatTypes(); $('online-status').textContent = window.Peer ? '' : 'Collegamento online non disponibile: serve internet (il componente PeerJS non si è caricato).'; show('online'); return; }
  renderSetup(); show('setup');
};
$('player-count').onchange = renderSetup;
$('start-game').onclick = () => {
  let names, bots = [];
  if (setupMode === 'solo') names = [$('solo-name').value.trim() || 'Giocatore 1'];
  else if (setupMode === 'bots') { const k = Number($('bot-count').value); names = [$('bots-name').value.trim() || 'Giocatore 1', ...BOT_NAMES.slice(0, k)]; bots = names.map((_, i) => i > 0); }
  else { const n = Number($('player-count').value); names = setupNames.slice(0, n).map((s, i) => s.trim() || `Giocatore ${i + 1}`); }
  mode = setupMode;
  state = Engine.create(names);
  state.players.forEach((p, i) => { p.bot = !!bots[i]; });
  history = []; selected = null; rot = 0; target = null; viewing = 0;
  save(); render(); show('game'); scheduleBot();
};
$('menu-resume').onclick = () => { const s = loadLocal(); if (!s) return; state = s.state; history = s.history || []; mode = s.mode || 'local'; selected = null; rot = 0; target = null; viewing = state.current; render(); show('game'); scheduleBot(); };
$('nav-menu').onclick = () => { clearTimeout(botTimer); if (mode === 'online') { if (!confirm('Lasciare il tavolo online? Chi ospita può riaprirlo dal menu.')) return; net.leave(); } renderMenu(); };
$('nav-rules').onclick = () => $('rules').showModal();
$('close-rules').onclick = () => $('rules').close();
$('nav-undo').onclick = () => {
  if (!history.length || mode === 'online') return;
  clearTimeout(botTimer);
  state = JSON.parse(history.pop());
  selected = null; target = null; viewing = state.current; save(); render(); scheduleBot();
};

/* ---------- catalogo ---------- */
function openCatalog(side) {
  catalogSide = side;
  const tiles = side === 'light' ? Engine.data.LIGHT_TILES : Engine.data.SHADOW_TILES;
  $('catalog-title').textContent = side === 'light' ? '☀ Mazzo Luce' : '☾ Mazzo Ombra';
  $('catalog-value').replaceChildren(new Option('Tutti', ''), ...[...new Set(tiles.map(t => t.value))].sort((a, b) => a - b).map(v => new Option(String(v), String(v))));
  $('catalog-cat').value = '';
  renderCatalog(); show('catalog');
}
function renderCatalog() {
  const tiles = (catalogSide === 'light' ? Engine.data.LIGHT_TILES : Engine.data.SHADOW_TILES)
    .filter(t => (!$('catalog-cat').value || t.cat === $('catalog-cat').value) && (!$('catalog-value').value || t.value === Number($('catalog-value').value)));
  $('catalog-count').textContent = `${tiles.length} tessere`;
  $('catalog').replaceChildren(...tiles.map(t => tileCard(t)));
}
$('menu-light').onclick = () => openCatalog('light');
$('menu-shadow').onclick = () => openCatalog('shadow');
$('catalog-cat').onchange = renderCatalog;
$('catalog-value').onchange = renderCatalog;

/* ---------- partita ---------- */
function selectedTile() {
  if (!selected) return null;
  return state.offers[selected.side].find(t => t.id === selected.id) || null;
}

function render() {
  if (!state) return;
  const cur = state.players[state.current], view = state.players[viewing] || cur;
  const mine = canIAct() && viewing === state.current;
  if (!mine) { selected = null; target = null; }
  const t = selectedTile();
  $('turn-label').textContent = state.phase === 'end' ? 'PARTITA CONCLUSA' : `TURNO ${state.turn}${state.endTriggered ? ' · ULTIMO GIRO' : ''} · ${MODE_LABEL[mode]}${mode === 'online' ? ' · tavolo ' + net.code : ''}`;
  const you = mode === 'online' && state.current === net.seat;
  $('current-name').textContent = state.phase === 'end' ? 'È arrivato l’inverno' : you ? 'Tocca a te' : `Tocca a ${cur.name}`;
  $('stat-sunsets').textContent = Engine.sunsetsLeft(state);
  $('stat-light').textContent = state.decks.light.length;
  $('stat-score').textContent = Engine.score(view).total;
  $('nav-undo').disabled = !history.length;
  $('footer-text').textContent = mode === 'online' ? (net.host ? `Ospiti il tavolo ${net.code}: tieni aperta questa pagina.` : `Collegato al tavolo ${net.code}${net.ready ? '' : ' · in attesa di collegamento'}.`) : 'Salvataggio automatico su questo dispositivo';

  let msg = '';
  if (state.phase === 'end') msg = 'La partita è finita. Puoi guardare le plance o tornare al menu.';
  else if (isBot(state.current)) msg = `${cur.name} sta pensando…`;
  else if (!canIAct()) msg = `In attesa della mossa di ${cur.name}.`;
  else if (state.pending) msg = `Baita: prendi un’altra tessera di valore ≤ ${state.pending.max}. L’altimetro resta a ${cur.quota}.`;
  else if (t && target !== null) msg = `${shortName(t)} ${t.value}: clicca di nuovo la tessera sulla plancia per ruotarla, poi conferma.`;
  else if (t) msg = `${shortName(t)} ${t.value}: scegli una casella evidenziata${view.board.every(c => !c) ? ': la prima tessera va dove vuoi, sul suo colore' : ''}.`;
  else if (!Engine.anyTake(state)) msg = cur.tickets && cur.quota > 1 ? 'Nessuna tessera prendibile: usa una slitta per scendere.' : 'Nessuna tessera prendibile: scarta la prima tessera della pila Ombra e torna a quota 1.';
  else msg = `Quota ${cur.quota}: prendi una Luce sopra ${cur.quota} o un’Ombra sotto ${cur.quota}.`;
  $('message').textContent = msg;

  /* giocatori */
  $('players').replaceChildren(...state.players.map((p, i) => {
    const b = document.createElement('button'); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(i === viewing));
    b.className = `player-tab${i === state.current && state.phase !== 'end' ? ' current' : ''}${i === viewing ? ' viewing' : ''}`;
    const tag = p.bot ? ' · automa' : mode === 'online' && i === net.seat ? ' · tu' : mode === 'online' && net.offline.includes(i) ? ' · scollegato' : '';
    b.innerHTML = `<strong>${p.name}${tag}</strong><span>quota ${p.quota ?? '–'} · slitte ${p.tickets} · ${Engine.score(p).total} PV</span>`;
    b.onclick = () => { viewing = i; render(); };
    return b;
  }));

  /* display */
  for (const side of ['light', 'shadow']) {
    $('offer-' + side).replaceChildren(...state.offers[side].map(tile => {
      const ok = mine && Engine.canTake(state, tile);
      const el = tileCard(tile, { button: true, selected: selected && selected.id === tile.id, rot: selected && selected.id === tile.id ? rot : 0 });
      el.disabled = !ok;
      if (!ok && state.phase === 'play' && mine) { const why = document.createElement('span'); why.className = 'why'; why.textContent = !Engine.reachable(state, tile) ? (state.pending ? `serve ≤ ${state.pending.max}` : tile.side === 'light' ? `serve quota < ${tile.value}` : `serve quota > ${tile.value}`) : 'nessuna casella libera'; el.append(why); }
      el.onclick = () => { selected = selected && selected.id === tile.id ? null : { side, id: tile.id }; rot = 0; target = null; render(); };
      return el;
    }));
    if (!state.offers[side].length) $('offer-' + side).innerHTML = `<p class="empty-offer">${side === 'shadow' ? 'Nessuna Ombra rimasta' : 'Mazzo Luce esaurito'}</p>`;
  }

  if (state.winter) {
    const w = document.createElement('div'); w.className = 'card winter';
    w.innerHTML = '<div class="card-head"><span class="value">❄</span><span class="cat">Inverno</span></div><p class="effect">Si completa il giro, poi la partita finisce.</p>';
    $('offer-shadow').append(w);
  }

  /* plancia */
  const valid = new Set(mine && t ? Engine.validCells(view, t) : []);
  const board = $('board'); board.replaceChildren();
  const firstOfArea = {};
  for (let i = 0; i < Engine.CELLS; i++) { const a = Engine.areaOf(i); if (!(a in firstOfArea)) firstOfArea[a] = i; }
  for (let i = 0; i < Engine.CELLS; i++) {
    const r = Engine.row(i), c = Engine.col(i), cell = view.board[i], type = Engine.typeOf(i), cat = Engine.CAT_OF[type];
    let el;
    if (cell) {
      const tl = cell.tile, ruin = tl.side === 'shadow' && tl.cat === 'Baita';
      const canRepair = ruin && mine && !view.repaired[i] && state.phase === 'play' && !state.pending;
      el = document.createElement(canRepair ? 'button' : 'div');
      el.className = `cell placed ${COLORS[tl.cat]} ${tl.side}`;
      el.innerHTML = `<span class="value">${tl.value}</span><span class="mini">${shortName(tl)}</span><span class="mini2">${effectText(tl)}${ruin && view.repaired[i] ? ' · riparata' : ''}</span>${arms(Engine.sides(cell))}`;
      el.title = `${tl.side === 'light' ? 'Luce' : 'Ombra'} ${tl.value} · ${shortName(tl)} · ${effectText(tl)}`;
      if (canRepair) {
        el.title += ` · clicca per riparare con ${tl.n} slitte`;
        el.onclick = () => { if (view.tickets < tl.n) { $('message').textContent = `Servono ${tl.n} slitte per riparare questa Baita.`; return; } doAction('repair', [i]); };
      }
    } else if (type === 'S') {
      el = document.createElement('div'); el.className = 'cell malga'; el.innerHTML = `<span class="mini">Malga</span>${arms([0, 1, 2, 3])}`;
    } else {
      const ok = valid.has(i);
      el = document.createElement(ok ? 'button' : 'div');
      el.className = `cell empty ${COLORS[cat]}${ok ? ' valid' : ''}`;
      const a = Engine.areaOf(i);
      if (firstOfArea[a] === i) el.innerHTML = `<span class="area">${cat}<br><small>area di ${Engine.AREAS[a].length}</small></span>`;
      if (ok && target === i) {
        el.className = `cell placed preview ${COLORS[t.cat]} ${t.side}`;
        el.innerHTML = `<span class="value">${t.value}</span><span class="mini">${shortName(t)}</span><span class="mini2">clicca per ruotare</span>${arms(Engine.tileSides(t, rot))}`;
        el.setAttribute('aria-label', `Anteprima in riga ${r + 1}, colonna ${c + 1}: clicca per ruotare il sentiero`);
        el.onclick = () => { rot = (rot + 1) % 4; render(); };
      } else if (ok) {
        el.setAttribute('aria-label', `Prova in riga ${r + 1}, colonna ${c + 1}`);
        el.innerHTML += `<span class="ghost">${arms(Engine.tileSides(t, rot))}</span>`;
        el.onclick = () => { target = i; render(); };
      }
    }
    el.style.gridRow = r + 2; el.style.gridColumn = c + 2;
    board.append(el);
  }
  const linkedNow = Engine.connected(view.board).villages;
  for (const v of Engine.data.VIEWPOINTS) {
    const linked = linkedNow.includes(v.id);
    const el = document.createElement('div'); el.className = 'village' + (linked ? ' linked' : ''); el.title = `${v.name}${linked ? ': collegato alla Malga' : ''}`; el.textContent = '⌂'; el.setAttribute('aria-label', el.title);
    el.style.gridRow = v.r + 2 + (v.side === 0 ? -1 : v.side === 2 ? 1 : 0);
    el.style.gridColumn = v.c + 2 + (v.side === 3 ? -1 : v.side === 1 ? 1 : 0);
    board.append(el);
  }
  const own = mode === 'online' ? viewing === net.seat : viewing === state.current;
  $('board-title').textContent = `La valle di ${view.name}${own ? '' : ' (solo visione)'}`;
  $('board-count').textContent = `${view.board.filter(Boolean).length} tessere`;
  $('board-hint').textContent = mine ? 'Ogni tessera va su una casella del suo colore, adiacente a una tua tessera o alla Malga (la prima ovunque). La Baita in rovina si ripara cliccandola. Collega i borghi sui bordi alla Malga con i sentieri.' : 'Stai guardando una plancia: puoi muovere solo nel tuo turno.';

  /* altimetro */
  const q = view.quota || 1, pos = k => { const a = (225 - (k - 1) * 33.75) * Math.PI / 180; return [120 + 88 * Math.cos(a), 120 - 88 * Math.sin(a)]; };
  const fill = k => k <= 3 ? '#9FC9C3' : k <= 6 ? '#FBF8F1' : '#F2C46D';
  const [hx, hy] = pos(q);
  $('dial').innerHTML = `<circle cx="120" cy="120" r="114" fill="#EDE5D3" stroke="#2E3A2F" stroke-width="2"/><polygon points="92,150 120,102 120,150" fill="#F2C46D"/><polygon points="120,102 148,150 120,150" fill="#4F7C78"/>` +
    Array.from({ length: 9 }, (_, i) => { const k = i + 1, [x, y] = pos(k); return `<circle cx="${x}" cy="${y}" r="${k === q ? 17 : 14}" fill="${fill(k)}" stroke="#2E3A2F" stroke-width="${k === q ? 3 : 1.5}"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#2E3A2F">${k}</text>`; }).join('') +
    `<line x1="120" y1="120" x2="${120 + (hx - 120) * 0.62}" y2="${120 + (hy - 120) * 0.62}" stroke="#B4462F" stroke-width="5" stroke-linecap="round"/><circle cx="120" cy="120" r="7" fill="#2E3A2F" stroke="#FBF8F1" stroke-width="2"/>`;
  $('dial').setAttribute('aria-label', `Altimetro di ${view.name}: quota ${view.quota ?? 'non ancora fissata'}`);

  /* slitte */
  $('tickets').replaceChildren(...Array.from({ length: Engine.MAX_TICKETS }, (_, i) => { const s = document.createElement('span'); s.className = 'ticket' + (i < view.tickets ? ' on' : ''); s.textContent = i < view.tickets ? '🛷' : ''; return s; }));
  $('btn-ticket').disabled = !(mine && state.phase === 'play' && !state.pending && cur.tickets > 0 && cur.quota > 1);

  /* tessera scelta */
  const box = $('selected'); box.replaceChildren();
  if (mine && t) {
    const h = document.createElement('h3'); h.textContent = 'Tessera scelta';
    const rb = document.createElement('button'); rb.textContent = 'Ruota ⟳'; rb.onclick = () => { rot = (rot + 1) % 4; render(); };
    const cb = document.createElement('button'); cb.className = 'primary'; cb.textContent = target === null ? 'Scegli una casella' : 'Conferma piazzamento';
    cb.disabled = target === null;
    cb.onclick = () => { const i = target; doAction('take', [selected.side, selected.id, i, rot]); };
    const row = document.createElement('div'); row.className = 'row'; row.append(rb, cb);
    box.append(h, tileCard(t, { rot }), row);
  }
  $('btn-skip').hidden = !(mine && state.pending);
  $('btn-sunset').hidden = !(mine && state.phase === 'play' && !state.pending && !Engine.anyTake(state));
  $('btn-sunset').disabled = cur.tickets > 0 && cur.quota > 1;
  $('btn-sunset').title = $('btn-sunset').disabled ? 'Prima prova a scendere in slitta.' : '';

  /* punteggio */
  const sc = Engine.score(view);
  $('breakdown').innerHTML = sc.rows.filter(r => r[1] !== 0).map(r => `<tr><td>${r[0]}</td><td>${r[1] > 0 ? '+' : ''}${r[1]}</td></tr>`).join('') + `<tr class="total"><td>Totale${state.phase === 'end' ? '' : ' provvisorio'}</td><td>${sc.total}</td></tr>`;
  $('log').replaceChildren(...[...state.log].reverse().slice(0, 80).map(line => { const li = document.createElement('li'); li.textContent = line; return li; }));
}

$('btn-ticket').onclick = () => doAction('spendTicket', []);
$('btn-skip').onclick = () => doAction('skipBonus', []);
$('btn-sunset').onclick = () => doAction('forcedSunset', []);
document.addEventListener('keydown', e => { if ((e.key === 'r' || e.key === 'R') && !$('game-view').hidden && selected && !e.target.closest('input,select')) { rot = (rot + 1) % 4; render(); } });

function showEnd() {
  const ranked = state.players.map(p => ({ p, sc: Engine.score(p) })).sort((a, b) => b.sc.total - a.sc.total);
  $('ranking').innerHTML = ranked.map((x, i) => `<section class="rank"><h3>${i + 1}. ${x.p.name}${x.p.bot ? ' (automa)' : ''} · ${x.sc.total} PV</h3><table class="breakdown">${x.sc.rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table></section>`).join('');
  if (!$('end').open) $('end').showModal();
  if (mode === 'online' && net.host) { try { localStorage.removeItem(HOST_KEY); } catch (e) {} }
}
$('end-close').onclick = () => $('end').close();
$('end-menu').onclick = () => { $('end').close(); if (mode === 'online') net.leave(); renderMenu(); };

/* ---------- online con codice: collegamento diretto tra i browser (PeerJS), come in Forza Quattro Terre ---------- */
const PEER_PREFIX = 'solatiobacio-v14-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const seatLite = s => ({ kind: s.kind, name: s.name, online: !!s.online });

const net = {
  host: false, peer: null, code: null, seat: null, seats: [], conns: {}, hostConn: null, rev: 0, ready: false, offline: [], started: false,

  newPeer(id) {
    if (!window.Peer) throw new Error('Serve la connessione a internet per l’online con codice.');
    const opts = window.SB_PEER_CONFIG || { debug: 0 };
    return id ? new window.Peer(id, opts) : new window.Peer(opts);
  },

  /* --- chi ospita: tiene la partita, applica le mosse di tutti e gioca gli automi --- */
  open(resume) {
    this.leave();
    const seats = resume ? resume.seats.map(s => ({ ...s, online: s.kind !== 'remote', peer: null })) : this.seats;
    Object.assign(this, { host: true, seats, code: resume ? resume.code : Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''), seat: 0, rev: resume ? resume.rev || 0 : 0, started: !!(resume && resume.state) });
    if (resume && resume.state) { state = resume.state; mode = 'online'; history = []; viewing = state.current; }
    const peer = this.newPeer(PEER_PREFIX + this.code);
    this.peer = peer;
    $('online-status').textContent = 'Apro il tavolo…';
    peer.on('open', () => {
      this.ready = true;
      if (this.started) { this.updateOffline(); render(); show('game'); scheduleBot(); toast(`Tavolo ${this.code} riaperto: gli altri rientrano con il codice.`); }
      else this.renderLobby();
    });
    peer.on('connection', conn => {
      conn.on('data', msg => this.onHostMessage(conn, msg));
      conn.on('close', () => this.onGuestGone(conn));
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    peer.on('error', err => {
      if (err.type === 'unavailable-id') { $('online-status').textContent = 'Codice ancora occupato: riprovo tra poco…'; setTimeout(() => { if (this.peer === peer) this.open({ code: this.code, seats: this.seats.map(seatLite), state: this.started ? state : null, rev: this.rev }); }, 3000); }
      else toast(`Errore di collegamento (${err.type}).`);
    });
  },
  onGuestGone(conn) {
    const k = this.seats.findIndex(s => s.peer === conn.peer);
    delete this.conns[conn.peer];
    if (k <= 0) return;
    this.seats[k].online = false; this.seats[k].peer = null;
    if (this.started) { this.updateOffline(); save(); this.broadcastState(); render(); toast(`${this.seats[k].name} si è scollegato: può rientrare con il codice.`); }
    else { this.seats[k].name = null; this.renderLobby(); this.broadcastLobby(); }
  },
  onHostMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'join') {
      const name = String(msg.name || 'Giocatore').slice(0, 30);
      const free = (test) => this.seats.findIndex((s, i) => i > 0 && s.kind === 'remote' && test(s));
      let k = -1;
      if (this.started) { k = free(s => s.name === name); if (k < 0) k = free(s => !s.online); }
      else k = free(s => !s.name);
      if (k < 0) { conn.send({ type: 'full' }); setTimeout(() => conn.close(), 300); return; }
      const s = this.seats[k];
      if (s.peer && s.peer !== conn.peer && this.conns[s.peer]) { const old = this.conns[s.peer]; delete this.conns[s.peer]; s.peer = null; try { old.close(); } catch (e) {} }
      if (!this.started) s.name = name;
      s.online = true; s.peer = conn.peer; this.conns[conn.peer] = conn;
      conn.send({ type: 'welcome', seat: k, code: this.code });
      if (this.started) { this.updateOffline(); this.sendState(conn); this.broadcastState(); render(); toast(`${s.name} è rientrato al tavolo.`); }
      else { this.renderLobby(); this.broadcastLobby(); }
      return;
    }
    if (msg.type === 'action' && this.started && state) {
      const k = this.seats.findIndex(s => s.peer === conn.peer);
      if (k !== state.current || k !== msg.seat || isBot(k)) { this.sendState(conn); return; }
      if (!applyAction(msg.name, msg.args || [], false)) this.sendState(conn);
    }
  },
  updateOffline() { this.offline = this.seats.map((s, i) => s.kind === 'remote' && !s.online ? i : -1).filter(i => i >= 0); },
  broadcastLobby() { const payload = { type: 'lobby', code: this.code, seats: this.seats.map(seatLite) }; for (const c of Object.values(this.conns)) if (c.open) c.send(payload); },
  sendState(conn) { if (conn && conn.open) conn.send({ type: 'state', rev: this.rev, state, offline: this.offline }); },
  broadcastState() { this.rev++; for (const c of Object.values(this.conns)) this.sendState(c); },
  start() {
    if (this.seats.some(s => s.kind === 'remote' && !s.name)) return;
    const names = this.seats.map((s, i) => s.name || `Giocatore ${i + 1}`);
    state = Engine.create(names);
    state.players.forEach((p, i) => { p.bot = this.seats[i].kind === 'bot'; });
    mode = 'online'; this.started = true; history = []; selected = null; target = null; viewing = 0;
    this.updateOffline(); save(); this.broadcastState(); render(); show('game'); scheduleBot();
  },
  renderLobby() {
    $('lobby-code').textContent = this.code;
    $('lobby-text').textContent = this.host ? 'Manda il codice agli altri giocatori: aprono l’app, scelgono «Online con codice» e lo scrivono. Tieni aperta questa pagina.' : 'Sei al tavolo. Aspetta che chi ospita avvii la partita.';
    $('lobby-seats').replaceChildren(...this.seats.map((s, i) => { const li = document.createElement('li'); li.textContent = `${i + 1}. ${s.kind === 'bot' ? s.name + ' (automa)' : s.name ? s.name + (i === 0 ? ' (ospita)' : '') + (i === this.seat && i !== 0 ? ' (tu)' : '') : 'posto libero: in attesa…'}`; return li; }));
    $('lobby-start').hidden = !this.host;
    $('lobby-start').disabled = this.seats.some(s => s.kind === 'remote' && !s.name);
    show('lobby');
  },

  /* --- chi entra: invia le proprie mosse e riceve lo stato --- */
  join(code, name) {
    this.leave();
    Object.assign(this, { host: false, code, seat: null, rev: 0, started: false, offline: [] });
    const peer = this.newPeer();
    this.peer = peer;
    $('online-status').textContent = `Mi collego al tavolo ${code}…`;
    let tries = 0;
    const connect = () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
      this.hostConn = conn;
      conn.on('open', () => { this.ready = true; tries = 0; conn.send({ type: 'join', name }); render(); });
      conn.on('data', msg => this.onGuestMessage(msg));
      conn.on('close', () => { if (this.hostConn !== conn || this.peer !== peer) return; this.ready = false; render(); if (tries++ < 40) { toast('Collegamento interrotto: provo a ricollegarmi…'); setTimeout(connect, 3000); } });
    };
    peer.on('open', connect);
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
    peer.on('error', err => {
      if (err.type === 'peer-unavailable') { if (this.started && tries++ < 40) { setTimeout(connect, 3000); return; } $('online-status').textContent = `Nessun tavolo ${code} aperto: controlla il codice, o chiedi a chi ospita di riaprirlo.`; toast(`Nessun tavolo ${code} aperto.`); }
      else toast(`Errore di collegamento (${err.type}).`);
    });
    try { localStorage.setItem(GUEST_KEY, JSON.stringify({ code, name })); } catch (e) {}
  },
  onGuestMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'full') { toast('Il tavolo è già pieno.'); $('online-status').textContent = 'Il tavolo è già pieno.'; return; }
    if (msg.type === 'welcome') { this.seat = msg.seat; return; }
    if (msg.type === 'lobby') { this.seats = msg.seats; this.renderLobby(); return; }
    if (msg.type === 'state' && typeof msg.rev === 'number') {
      if (this.started && msg.rev < this.rev) return;
      const first = !this.started || $('game-view').hidden;
      this.rev = msg.rev; this.started = true; this.offline = msg.offline || [];
      state = msg.state; mode = 'online';
      selected = null; target = null; viewing = state.current;
      render(); if (first) show('game');
      if (state.phase === 'end') showEnd();
    }
  },
  sendToHost(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); else toast('Non sei collegato al tavolo: attendi il ricollegamento.'); },

  leave() {
    const p = this.peer;
    this.peer = null;
    try { for (const c of Object.values(this.conns)) c.close(); if (this.hostConn) this.hostConn.close(); if (p) p.destroy(); } catch (e) {}
    Object.assign(this, { conns: {}, hostConn: null, ready: false, started: false });
    if (mode === 'online') { mode = 'solo'; state = null; }
  }
};

function renderSeatTypes() {
  const n = Number($('seat-count').value);
  const prev = [...document.querySelectorAll('#seat-types select')].map(s => s.value);
  $('seat-types').replaceChildren(...Array.from({ length: n - 1 }, (_, i) => {
    const l = document.createElement('label'); l.className = 'field'; l.textContent = `Posto ${i + 2}`;
    const sel = document.createElement('select'); sel.append(new Option('Giocatore collegato', 'remote'), new Option('Automa', 'bot'));
    sel.value = prev[i] || 'remote'; l.append(sel); return l;
  }));
}
$('seat-count').onchange = renderSeatTypes;
$('host-table').onclick = () => {
  const name = $('online-name').value.trim() || 'Giocatore 1';
  const kinds = [...document.querySelectorAll('#seat-types select')].map(s => s.value);
  let b = 0;
  net.seats = [{ kind: 'host', name, online: true }, ...kinds.map(k => k === 'bot' ? { kind: 'bot', name: BOT_NAMES[b++], online: true } : { kind: 'remote', name: null, online: false })];
  try { net.open(null); } catch (e) { $('online-status').textContent = e.message; }
};
$('join-table').onclick = () => {
  const code = $('join-code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { $('online-status').textContent = 'Il codice del tavolo ha 4 lettere.'; return; }
  try { net.join(code, $('online-name').value.trim() || 'Giocatore'); } catch (e) { $('online-status').textContent = e.message; }
};
$('join-code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join-table').click(); });
$('lobby-start').onclick = () => net.start();
$('lobby-leave').onclick = () => { net.leave(); renderMenu(); };
$('menu-host-resume').onclick = () => { let h = null; try { h = JSON.parse(localStorage.getItem(HOST_KEY)); } catch (e) {} if (!h) return; try { net.open(h); } catch (e) { toast(e.message); } };
try { const g = JSON.parse(localStorage.getItem(GUEST_KEY)); if (g) { $('join-code').value = g.code; $('online-name').value = g.name; } } catch (e) {}
window.addEventListener('beforeunload', e => { if (mode === 'online' && net.host && state && state.phase !== 'end') { e.preventDefault(); e.returnValue = ''; } });

renderMenu();
