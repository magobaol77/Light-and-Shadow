/* Prove automatiche del motore: node test.cjs */
const E = require('./engine.js');
const assert = (c, m) => { if (!c) { console.error('FALLITO: ' + m); process.exit(1); } };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

function playRandom(n, seed) {
  const r = rng(seed), s = E.create(Array.from({ length: n }, (_, i) => 'G' + (i + 1)), r);
  assert(s.players.every(p => p.quota === 5 && p.board.every(c => !c)), 'si parte da quota 5 con la plancia vuota');
  assert(s.decks.shadow.findIndex(t => t.winter) === 4 * n && s.decks.shadow.length === 24 - 3 + 1 && s.offers.shadow.length === 3, 'pila Ombra: 4 per giocatore, Inverno, resto del mazzo');
  let guard = 0;
  while (s.phase === 'play' && guard++ < 2000) {
    assert(s.offers.shadow.every(t => !t.winter), 'Inverno nel display');
    assert(s.offers.shadow.length === 3, 'display Ombra non pieno (' + n + ' giocatori)');
    const opts = [...s.offers.light.map(t => ['light', t]), ...s.offers.shadow.map(t => ['shadow', t])].filter(([, t]) => E.canTake(s, t));
    if (!opts.length) {
      if (s.pending) { E.skipBonus(s); continue; }
      if (E.player(s).tickets && E.player(s).quota > 1 && r() < 0.7) { E.spendTicket(s); continue; }
      assert(E.forcedSunset(s), 'nessuna mossa e tramonto forzato rifiutato'); continue;
    }
    const [side, t] = opts[Math.floor(r() * opts.length)], cells = E.validCells(E.player(s), t);
    assert(E.take(s, side, t.id, cells[Math.floor(r() * cells.length)], Math.floor(r() * 4)), 'presa rifiutata');
  }
  assert(s.winter, 'fine partita senza Inverno');
  assert(s.phase === 'end', `partita non finita (${n} giocatori, seme ${seed})`);
  return s;
}

const lengths = { 1: [], 2: [], 3: [], 4: [] };
for (const n of [1, 2, 3, 4]) for (let seed = 1; seed <= 200; seed++) {
  const s = playRandom(n, seed);
  for (const p of s.players) {
    const sc = E.score(p);
    assert(Number.isFinite(sc.total), 'punteggio non numerico');
    lengths[n].push(p.board.filter(Boolean).length);
    assert(p.tickets >= 0 && p.tickets <= E.MAX_TICKETS, 'biglietti fuori limite');
  }
}
for (const n of [1, 2, 3, 4]) { const a = lengths[n]; console.log(`${n} giocatori: tessere piazzate in media ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1)} (min ${Math.min(...a)}, max ${Math.max(...a)})`); }

/* Controlli puntuali */
const s = E.create(['A'], rng(7));
const p = s.players[0];
const L = id => E.data.LIGHT_TILES.find(t => t.id === id), O = id => E.data.SHADOW_TILES.find(t => t.id === id);
p.board[0] = { tile: L('L43'), rot: 0 }; p.board[1] = { tile: L('L43'), rot: 0 };
let sc = E.score(p); assert(sc.rows[0][1] === 2 * 6, 'Pascolo: 2 tessere × 6 mucche');
p.board[6] = { tile: E.data.SHADOW_TILES.find(t => t.cat === 'Pascolo' && t.n === 1), rot: 0 }; sc = E.score(p); assert(sc.rows[0][1] === 3 * 5, 'Lupo: toglie una mucca, allarga l’area');
{ const t = E.create(['B'], rng(3)), q = t.players[0]; const lg = E.data.LIGHT_TILES.find(x => x.cat === 'Lago');
  for (const i of E.AREAS['L1']) q.board[i] = { tile: lg, rot: 0 };
  const row = E.score(q).rows.find(r => r[0].startsWith('Aree chiuse')); assert(row[1] === 3, 'area da 2 chiusa vale 3'); }
{ /* borgo Nord (riga 0, colonna 1) collegato alla Malga (riga 2, colonna 2) */
  const t = E.create(['C'], rng(5)), q = t.players[0];
  const byPath = path => E.data.LIGHT_TILES.find(x => x.path === path);
  q.board[8] = { tile: byPath('Dritto'), rot: 0 };   /* (1,2): nord-sud */
  q.board[2] = { tile: byPath('Curva'), rot: 2 };    /* (0,2): sud-ovest */
  q.board[1] = { tile: byPath('Curva'), rot: 0 };    /* (0,1): nord-est, verso il borgo */
  const net = E.connected(q.board);
  assert(net.villages.length === 1 && net.villages[0] === 'V1', 'borgo Nord collegato');
  assert(net.tiles === 3, 'rete di 3 tessere');
  assert(E.score(q).rows.find(r => r[0].startsWith('Sentieri'))[1] === 3, 'sentieri: 1 PV per tessera');
  q.board[1] = { tile: byPath('Curva'), rot: 1 };    /* girata: non arriva più al borgo */
  assert(E.connected(q.board).villages.length === 0 && E.connected(q.board).tiles === 0, 'senza borgo la rete non vale');
}
{ const D = E.data;
  assert([...D.LIGHT_TILES, ...D.SHADOW_TILES].every(t => (t.cat === 'Lago') === (t.path === 'Nessuno')), 'solo laghi e paludi sono senza sentieri');
  assert(D.VIEWPOINTS.every(v => D.BOARD_LAYOUT[v.r][v.c][0] !== 'L'), 'nessun borgo su un lago');
  { const L = (r, c) => D.BOARD_LAYOUT[r][c][0] === 'L', m = [E.row(E.MALGA), E.col(E.MALGA)], step = [[-1, 0], [0, 1], [1, 0], [0, -1]];
    assert(new Set(step.map(([a, b]) => D.BOARD_LAYOUT[m[0] + a][m[1] + b][0])).size === 4 && step.every(([a, b]) => !L(m[0] + a, m[1] + b)), 'Malga: 4 uscite su 4 territori, nessun lago');
    assert(D.VIEWPOINTS.every(v => !L(v.r - step[v.side][0], v.c - step[v.side][1])), 'nessun lago davanti a un borgo');
    const d = { [m]: 0 }, q = [m]; while (q.length) { const [r, c] = q.shift(); for (const [a, b] of step) { const n = [r + a, c + b]; if (D.BOARD_LAYOUT[n[0]]?.[n[1]] && !L(...n) && !(n in d)) { d[n] = d[[r, c]] + 1; q.push(n); } } }
    assert(D.VIEWPOINTS.every(v => d[[v.r, v.c]] === Math.abs(v.r - m[0]) + Math.abs(v.c - m[1])), 'borghi raggiungibili senza deviazioni'); }
  const t = E.create(['D'], rng(9)), q = t.players[0], l2 = D.LIGHT_TILES.find(x => x.cat === 'Lago' && x.n === 2), l1 = D.LIGHT_TILES.find(x => x.cat === 'Lago' && x.n === 1);
  q.board[E.AREAS['L1'][0]] = { tile: l2, rot: 0 }; q.board[E.AREAS['L1'][1]] = { tile: l1, rot: 0 };
  q.board[E.AREAS['G2'][0]] = { tile: D.LIGHT_TILES.find(x => x.cat === 'Vetta'), rot: 0 };
  assert(E.score(q).rows.find(r => r[0].startsWith('Laghi'))[1] === 6, 'Laghi: 3 pesci × 2 aree chiuse'); }
{ const D = E.data, s = E.create(['F'], rng(5)), q = s.players[0], find = (side, cat, n) => (side === 'light' ? D.LIGHT_TILES : D.SHADOW_TILES).find(x => x.cat === cat && (n === undefined || x.n === n));
  const L = [...E.AREAS['L1'], ...E.AREAS['L2']], G = ['G1', 'G4'].flatMap(a => E.AREAS[a]), val = n => E.score(q).rows.find(r => r[0].startsWith(n))[1];
  for (const c of ['Bosco', 'Baita', 'Lago', 'Vetta', 'Pascolo']) assert(E.validCells(q, find('light', c)).length === Object.entries(E.AREAS).filter(([k]) => E.CAT_OF[k[0]] === c).flatMap(x => x[1]).length, 'piazzamento libero: ' + c);
  { const p = JSON.parse(JSON.stringify(q)); p.board[E.AREAS['P3'][0]] = { tile: find('light', 'Pascolo'), rot: 0 }; assert(E.validCells(p, find('light', 'Pascolo')).length === 11, 'nessuna adiacenza: restano 11 Pascoli liberi'); }
  q.board[L[0]] = { tile: find('light', 'Lago', 2), rot: 0 }; q.board[L[1]] = { tile: find('shadow', 'Lago', 1), rot: 0 };
  assert(val('Laghi') === 1, 'un falco toglie un pesce'); q.board[L[2]] = { tile: find('shadow', 'Lago', 3), rot: 0 }; assert(val('Laghi') === 0, 'pesci mai sotto zero');
  q.board[G[0]] = { tile: find('shadow', 'Vetta', 3), rot: 0 }; assert(val('Nuvole') === -6, '3 nuvole = -6'); q.board[G[1]] = { tile: find('shadow', 'Vetta', 2), rot: 0 }; assert(val('Nuvole') === -15, '5 nuvole = -15');
  q.debt = 2; assert(val('Debito') === -4, 'frana: -2 per slitta non pagata');
  assert(D.SHADOW_TILES.length === 24, 'mazzo Ombra da 24'); }
console.log('Tutte le prove superate.');
