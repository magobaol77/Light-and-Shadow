/* Solatìo e Bacìo — motore di gioco (regole v0.4). Nessuna dipendenza dal browser. */
const Engine = (() => {
  const D = typeof module !== 'undefined' && typeof LIGHT_TILES === 'undefined' ? require('./data.js') : { LIGHT_TILES, SHADOW_TILES, OBJECTIVES, COMPLAINTS, BOARD_LAYOUT, VIEWPOINTS };
  const SIZE = 6, CELLS = SIZE * SIZE;
  const LETTER = { Pascolo: 'P', Bosco: 'B', Lago: 'L', Baita: 'A', Vetta: 'G' };
  const CAT_OF = { P: 'Pascolo', B: 'Bosco', L: 'Lago', A: 'Baita', G: 'Vetta', S: 'Malga' };
  const PATHS = { Nessuno: [], Dritto: [0, 2], Curva: [0, 1], Bivio: [0, 1, 3], Incrocio: [0, 1, 2, 3] };
  const MAX_TICKETS = 5, LIGHT_OFFER = 4, SHADOW_OFFER = 3, SUNSETS_PER_PLAYER = 4;
  const row = i => Math.floor(i / SIZE), col = i => i % SIZE, idx = (r, c) => r * SIZE + c;
  const areaOf = i => D.BOARD_LAYOUT[row(i)][col(i)];
  const typeOf = i => areaOf(i)[0];
  const MALGA = (() => { for (let i = 0; i < CELLS; i++) if (typeOf(i) === 'S') return i; return -1; })();
  const AREAS = (() => { const a = {}; for (let i = 0; i < CELLS; i++) { const id = areaOf(i); if (id[0] === 'S') continue; (a[id] = a[id] || []).push(i); } return a; })();
  const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const neighbour = (i, s) => { const r = row(i) + DIRS[s][0], c = col(i) + DIRS[s][1]; return r < 0 || r >= SIZE || c < 0 || c >= SIZE ? -1 : idx(r, c); };
  const neighbours = i => [0, 1, 2, 3].map(s => neighbour(i, s)).filter(n => n >= 0);

  function shuffle(a, rng) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function sides(cell) { if (!cell) return []; return (PATHS[cell.tile.path] || []).map(s => (s + cell.rot) % 4); }
  function tileSides(tile, rot) { return (PATHS[tile.path] || []).map(s => (s + rot) % 4); }

  function create(names, rng = Math.random) {
    const n = names.length;
    const light = shuffle(D.LIGHT_TILES, rng);
    const shadowDeck = shuffle(D.SHADOW_TILES, rng);
    const s = {
      version: 4, phase: 'setup', current: 0, endTriggered: false, turn: 1, sunsets: SUNSETS_PER_PLAYER * n,
      players: names.map(name => ({ name, board: Array(CELLS).fill(null), quota: null, tickets: 0, debt: 0, repaired: {}, start: null, villages: 0 })),
      decks: { light, shadow: shadowDeck }, offers: { light: [], shadow: [] }, pending: null, log: []
    };
    s.offers.light = s.decks.light.splice(0, LIGHT_OFFER);
    s.offers.shadow = s.decks.shadow.splice(0, SHADOW_OFFER);
    for (const p of s.players) p.start = s.decks.light.shift();
    s.log.push(`Nuova partita: ${n} ${n === 1 ? 'giocatore' : 'giocatori'}, ${SUNSETS_PER_PLAYER * n} tramonti (${SUNSETS_PER_PLAYER} per giocatore).`);
    s.log.push(`${s.players[0].name}: piazza la tessera di partenza (${s.players[0].start.cat} ${s.players[0].start.value}).`);
    return s;
  }

  const player = s => s.players[s.current];
  const sunsetsLeft = s => Math.max(0, s.sunsets);

  function validCell(p, tile, i, setup = false) {
    if (i < 0 || i >= CELLS || p.board[i] || typeOf(i) === 'S') return false;
    if (typeOf(i) !== LETTER[tile.cat]) return false;
    if (setup) return true;
    return neighbours(i).some(n => n === MALGA || p.board[n]);
  }
  function validCells(p, tile, setup = false) { const out = []; for (let i = 0; i < CELLS; i++) if (validCell(p, tile, i, setup)) out.push(i); return out; }

  function reachable(s, tile) {
    const p = player(s);
    if (s.pending && s.pending.type === 'baita') return tile.value <= s.pending.max;
    return tile.side === 'light' ? tile.value > p.quota : tile.value < p.quota;
  }
  function canTake(s, tile) { return s.phase === 'play' && reachable(s, tile) && validCells(player(s), tile).length > 0; }
  function anyTake(s) { return [...s.offers.light, ...s.offers.shadow].some(t => canTake(s, t)); }

  function placeStart(s, i, rot = 0) {
    if (s.phase !== 'setup') return false;
    const p = player(s), t = p.start;
    if (!validCell(p, t, i, true)) return false;
    p.board[i] = { tile: t, rot }; p.quota = t.value; p.start = null;
    let extra = '';
    if (t.cat === 'Bosco') { const got = Math.min(MAX_TICKETS - p.tickets, t.n); p.tickets += got; extra = `, +${got} slitte`; }
    s.log.push(`${p.name} parte da ${t.cat} ${t.value}: altimetro a quota ${t.value}${extra}.`);
    villageCheck(s, p);
    if (s.current < s.players.length - 1) { s.current++; s.log.push(`${player(s).name}: piazza la tessera di partenza (${player(s).start.cat} ${player(s).start.value}).`); }
    else { s.current = 0; s.phase = 'play'; s.log.push(`Inizia la partita. Tocca a ${player(s).name}.`); }
    return true;
  }

  function spendTicket(s) {
    const p = player(s);
    if (s.phase !== 'play' || s.pending || p.tickets < 1 || p.quota <= 1) return false;
    p.tickets--; p.quota--;
    s.log.push(`${p.name} scende in slitta: quota ${p.quota}.`);
    return true;
  }

  function take(s, side, id, i, rot = 0) {
    if (s.phase !== 'play') return false;
    const offer = s.offers[side], k = offer.findIndex(t => t.id === id);
    if (k < 0) return false;
    const t = offer[k], p = player(s);
    if (!reachable(s, t) || !validCell(p, t, i)) return false;
    const bonus = s.pending && s.pending.type === 'baita';
    p.board[i] = { tile: t, rot };
    offer.splice(k, 1);
    const next = s.decks[side].shift(); if (next) offer.splice(k, 0, next);
    if (!bonus) p.quota = t.value;
    const what = `${t.side === 'light' ? 'Luce' : 'Ombra'} ${t.cat} ${t.value}`;
    let msg = bonus ? `${p.name} (Baita) prende ${what}, l’altimetro resta a ${p.quota}` : `${p.name} prende ${what}: quota ${p.quota}`;
    s.pending = null;
    if (t.side === 'light' && t.cat === 'Bosco') { const got = Math.min(MAX_TICKETS - p.tickets, t.n); p.tickets += got; msg += `, +${got} slitte${got < t.n ? ` (${t.n - got} perse: massimo ${MAX_TICKETS})` : ''}`; }
    if (t.side === 'shadow') {
      s.sunsets--;
      msg += ` · tramonto (${sunsetsLeft(s)} rimasti)`;
      if (t.cat === 'Bosco') { const pay = Math.min(p.tickets, t.n); p.tickets -= pay; p.debt += t.n - pay; msg += ` · frana: −${pay} slitte${t.n - pay ? `, debito ${t.n - pay}` : ''}`; }
    }
    s.log.push(msg + '.');
    villageCheck(s, p);
    if (t.side === 'light' && t.cat === 'Baita' && !bonus) {
      s.pending = { type: 'baita', max: t.n };
      if (anyTake(s)) { s.log.push(`Baita: ${p.name} può prendere un’altra tessera di valore ≤ ${t.n}.`); return true; }
      s.pending = null; s.log.push('Baita: nessuna tessera prendibile.');
    }
    endTurn(s);
    return true;
  }

  function skipBonus(s) { if (!s.pending) return false; s.log.push(`${player(s).name} rinuncia alla tessera della Baita.`); s.pending = null; endTurn(s); return true; }

  function forcedSunset(s) {
    if (s.phase !== 'play' || s.pending || anyTake(s)) return false;
    const p = player(s);
    s.sunsets--; p.quota = 1;
    s.log.push(`${p.name} non può prendere nulla: il sole tramonta (${sunsetsLeft(s)} tramonti rimasti) e torna a quota 1.`);
    endTurn(s);
    return true;
  }

  function repair(s, i) {
    const p = player(s), c = p.board[i];
    if (s.phase !== 'play' || !c || c.tile.side !== 'shadow' || c.tile.cat !== 'Baita' || p.repaired[i] || p.tickets < c.tile.n) return false;
    p.tickets -= c.tile.n; p.repaired[i] = true;
    s.log.push(`${p.name} ripara la Baita in rovina con ${c.tile.n} slitte.`);
    return true;
  }

  function villageCheck(s, p) {
    const now = connected(p.board).villages.length;
    while (p.villages < now) {
      p.villages++;
      const got = Math.min(MAX_TICKETS - p.tickets, p.villages);
      p.tickets += got;
      s.log.push(`${p.name} collega un borgo alla Malga (${p.villages} in tutto): +${got} slitte${got < p.villages ? ` (${p.villages - got} perse: massimo ${MAX_TICKETS})` : ''}.`);
    }
  }

  function endTurn(s) {
    if (!s.endTriggered && sunsetsLeft(s) === 0) { s.endTriggered = true; s.log.push('L’ultimo tramonto è passato: si completa il giro.'); }
    if (s.endTriggered && s.current === s.players.length - 1) { s.phase = 'end'; s.log.push('Fine dell’estate: partita conclusa.'); return; }
    s.current = (s.current + 1) % s.players.length;
    if (s.current === 0) s.turn++;
    s.log.push(`Tocca a ${player(s).name} (quota ${player(s).quota}).`);
  }

  /* ---------- punteggio ---------- */
  function groups(board, test) {
    const seen = new Set(), out = [];
    for (let i = 0; i < CELLS; i++) {
      if (seen.has(i) || !board[i] || !test(board[i].tile)) continue;
      const g = [i]; seen.add(i);
      for (let k = 0; k < g.length; k++) for (const n of neighbours(g[k])) if (!seen.has(n) && board[n] && test(board[n].tile)) { seen.add(n); g.push(n); }
      out.push(g);
    }
    return out;
  }
  function paths(board) {
    const parent = {}; const find = x => parent[x] === x ? x : (parent[x] = find(parent[x]));
    const nodes = []; for (let i = 0; i < CELLS; i++) if (board[i] || i === MALGA) { parent[i] = i; nodes.push(i); }
    const sideSet = i => i === MALGA ? [0, 1, 2, 3] : sides(board[i]);
    for (const i of nodes) for (const sd of sideSet(i)) { const n = neighbour(i, sd); if (n >= 0 && parent[n] !== undefined && sideSet(n).includes((sd + 2) % 4)) parent[find(i)] = find(n); }
    const nets = {};
    for (const i of nodes) { const r = find(i); (nets[r] = nets[r] || { cells: [], points: new Set() }).cells.push(i); }
    for (const v of D.VIEWPOINTS) { const i = idx(v.r, v.c); if (parent[i] !== undefined && sideSet(i).includes(v.side)) nets[find(i)].points.add(v.id); }
    return Object.values(nets).map(n => ({ tiles: n.cells.filter(c => c !== MALGA).length, cells: n.cells.filter(c => c !== MALGA), points: [...n.points], hasMalga: n.cells.includes(MALGA) }));
  }

  function connected(board) {
    const net = paths(board).find(n => n.hasMalga) || { tiles: 0, cells: [], points: [] };
    return { tiles: net.points.length ? net.tiles : 0, cells: net.points.length ? net.cells : [], villages: net.points, raw: net.tiles };
  }

  function score(p) {
    const b = p.board, rows = [];
    const has = (i) => !!b[i];
    const areas = Object.entries(AREAS).map(([id, cells]) => ({ id, type: id[0], cells, filled: cells.filter(has).length }));
    const complete = areas.filter(a => a.filled === a.cells.length);
    const started = areas.filter(a => a.filled > 0 && a.filled < a.cells.length);
    const pasc = groups(b, t => t.cat === 'Pascolo').map(g => {
      const cows = g.reduce((n, i) => n + (b[i].tile.side === 'light' ? b[i].tile.cows || 0 : -(b[i].tile.n || 0)), 0);
      const eff = Math.max(0, cows); return { size: g.length, cows: eff, points: g.length * eff };
    });
    const pascPts = pasc.reduce((n, g) => n + g.points, 0);
    const placed = [...b.keys()].filter(has).map(i => ({ i, t: b[i].tile }));
    const lakePts = placed.filter(x => x.t.side === 'light' && x.t.cat === 'Lago').reduce((n, x) => n + x.t.n * complete.length, 0);
    const link = connected(b);
    const pathPts = link.tiles;
    const viewpoints = link.villages.length;
    const largest = pasc.slice().sort((a, c) => c.size - a.size || c.cows - a.cows)[0];
    const counts = {
      OB1: pasc.length, OB2: placed.filter(x => x.t.side === 'light' && x.t.cat === 'Baita').length, OB3: p.tickets,
      OB4: largest ? largest.cows : 0, OB5: viewpoints, OB6: placed.filter(x => x.t.cat === 'Bosco').length,
      OB7: complete.filter(a => a.cells.length >= 3).length, OB8: placed.filter(x => x.t.side === 'light' && x.t.cat === 'Lago').length,
      LA1: started.filter(a => a.type === 'P').length, LA2: started.length, LA3: placed.filter(x => x.t.side === 'light' && x.t.cat === 'Baita').length
    };
    const objPts = placed.filter(x => x.t.side === 'light' && x.t.cat === 'Vetta').reduce((n, x) => n + x.t.x * counts[x.t.obj], 0);
    const lamPts = -placed.filter(x => x.t.side === 'shadow' && x.t.cat === 'Vetta').reduce((n, x) => n + x.t.x * counts[x.t.obj], 0);
    const incompleteIds = new Set(areas.filter(a => a.filled < a.cells.length).map(a => a.id));
    const swampPts = -placed.filter(x => x.t.side === 'shadow' && x.t.cat === 'Lago').reduce((n, x) => {
      const touched = new Set([x.i, ...neighbours(x.i)].filter(c => c !== MALGA).map(areaOf).filter(id => incompleteIds.has(id)));
      return n + x.t.n * touched.size;
    }, 0);
    const ruinPts = -placed.filter(x => x.t.side === 'shadow' && x.t.cat === 'Baita' && !p.repaired[x.i]).reduce((n, x) => n + 2 * x.t.n, 0);
    const closePts = complete.reduce((n, a) => n + a.cells.length * (a.cells.length + 1) / 2, 0);
    rows.push(['Pascoli (tessere × mucche)', pascPts], ['Aree chiuse (1/3/6/10/15)', closePts], ['Laghi (pesci × ' + complete.length + ' aree chiuse)', lakePts], ['Sentieri verso i borghi (' + viewpoints + ' collegati)', pathPts],
      ['Dalla vetta (obiettivi)', objPts], ['Slitte', p.tickets], ['Nebbia', lamPts], ['Paludi', swampPts], ['Baite in rovina', ruinPts], ['Debito da frana', -p.debt]);
    return { total: rows.reduce((n, r) => n + r[1], 0), rows, pasc, complete: complete.length, counts };
  }


  /* Punti fatti da ogni tessera a fine partita (per la simulazione): le voci di gruppo sono divise tra le tessere. */
  function report(p) {
    const b = p.board, sc = score(p), out = {};
    const has = i => !!b[i];
    const areas = Object.values(AREAS).map(cells => ({ cells, filled: cells.filter(has).length }));
    const completeN = sc.complete;
    const incomplete = new Set(Object.entries(AREAS).filter(([, c]) => c.some(i => !b[i])).map(([id]) => id));
    const linked = new Set(connected(b).cells);
    for (let i = 0; i < CELLS; i++) if (b[i]) out[i] = { tile: b[i].tile, pascolo: 0, chiusura: 0, lago: 0, vetta: 0, sentiero: linked.has(i) ? 1 : 0, malus: 0 };
    for (const a of areas) if (a.filled === a.cells.length) for (const i of a.cells) out[i].chiusura = (a.cells.length + 1) / 2;
    for (const g of groups(b, t => t.cat === 'Pascolo')) {
      const light = g.reduce((n, i) => n + (b[i].tile.side === 'light' ? b[i].tile.cows || 0 : 0), 0);
      const wolves = g.reduce((n, i) => n + (b[i].tile.side === 'shadow' ? b[i].tile.n || 0 : 0), 0);
      const eff = Math.max(0, light - wolves);
      for (const i of g) {
        const t = b[i].tile;
        /* metà per l'allargamento dell'area, metà per le mucche portate: la somma fa tessere × mucche */
        out[i].pascolo = t.side === 'light' ? (eff + (light ? (t.cows || 0) * eff / light : 0) * g.length) / 2 : eff / 2;
        if (t.side === 'shadow') out[i].malus -= g.length * (Math.max(0, light - (wolves - t.n)) - eff);
      }
    }
    for (const i in out) {
      const t = out[i].tile, k = Number(i);
      if (t.side === 'light' && t.cat === 'Lago') out[i].lago = t.n * completeN;
      if (t.side === 'light' && t.cat === 'Vetta') out[i].vetta = t.x * sc.counts[t.obj];
      if (t.side === 'shadow' && t.cat === 'Vetta') out[i].malus -= t.x * sc.counts[t.obj];
      if (t.side === 'shadow' && t.cat === 'Lago') out[i].malus -= t.n * new Set([k, ...neighbours(k)].filter(c => c !== MALGA).map(areaOf).filter(id => incomplete.has(id))).size;
      if (t.side === 'shadow' && t.cat === 'Baita') out[i].malus -= p.repaired[k] ? 0 : 2 * t.n;
    }
    return out;
  }

  return { SIZE, report, CELLS, MALGA, AREAS, CAT_OF, MAX_TICKETS, SUNSETS_PER_PLAYER, connected, create, validCell, validCells, reachable, canTake, anyTake, placeStart, spendTicket, take, skipBonus, forcedSunset, repair, score, sides, tileSides, areaOf, typeOf, row, col, sunsetsLeft, player, data: D };
})();
if (typeof module !== 'undefined') module.exports = Engine;
