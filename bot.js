/* Solatìo e Bacìo — automa: valuta ogni mossa possibile per i punti che porta. */
const Bot = (() => {
  const E = typeof module !== 'undefined' && typeof Engine === 'undefined' ? require('./engine.js') : Engine;
  const PATH_W = 0.8;           /* spinta a far crescere la rete di sentieri dalla Malga */
  const SHADOW_MARGIN = 3;      /* scende solo se l'Ombra conviene almeno di tanto rispetto alla Luce migliore */
  /* Copia leggera per provare una mossa: solo il giocatore di turno, senza diario e con le prime tessere dei mazzi. */
  const clone = s => ({ ...s, log: [], pending: s.pending && { ...s.pending },
    offers: { light: [...s.offers.light], shadow: [...s.offers.shadow] },
    decks: { light: s.decks.light.slice(0, 2), shadow: s.decks.shadow.slice(0, 3) },
    players: s.players.map((p, i) => i === s.current ? { ...p, board: [...p.board], repaired: { ...p.repaired } } : p) });
  const value = p => E.score(p).total + p.tickets + PATH_W * E.connected(p.board).raw;

  function bestPlacement(s, me, side, tile) {
    let best = null;
    for (const i of E.validCells(s.players[me], tile)) for (let rot = 0; rot < 4; rot++) {
      if (rot > 0 && !tile.path || (tile.path === 'Nessuno' && rot > 0) || (tile.path === 'Incrocio' && rot > 0)) continue;
      const c = clone(s);
      if (!E.take(c, side, tile.id, i, rot)) continue;
      const v = value(c.players[me]) - 0.1 * (Math.abs(E.row(i) - 2) + Math.abs(E.col(i) - 2)); /* a parità, più vicino alla Malga */
      if (!best || v > best.v) best = { v, args: [side, tile.id, i, rot] };
    }
    return best;
  }

  function choose(s) {
    const me = s.current, p = s.players[me];
    if (!s.pending) {
      for (let i = 0; i < E.CELLS; i++) {
        const c = p.board[i];
        if (c && c.tile.side === 'shadow' && c.tile.cat === 'Baita' && !p.repaired[i] && p.tickets >= c.tile.n) return { name: 'repair', args: [i] };
      }
    }
    let bestLight = null, bestShadow = null;
    for (const side of ['light', 'shadow']) for (const t of s.offers[side]) {
      if (!E.canTake(s, t)) continue;
      const b = bestPlacement(s, me, side, t);
      if (!b) continue;
      if (side === 'light' && (!bestLight || b.v > bestLight.v)) bestLight = b;
      if (side === 'shadow' && (!bestShadow || b.v > bestShadow.v)) bestShadow = b;
    }
    if (s.pending) {
      const b = [bestLight, bestShadow].filter(Boolean).sort((a, c) => c.v - a.v)[0];
      return b ? { name: 'take', args: b.args } : { name: 'skipBonus', args: [] };
    }
    if (bestLight && (!bestShadow || bestShadow.v < bestLight.v + SHADOW_MARGIN)) return { name: 'take', args: bestLight.args };
    if (bestShadow) return { name: 'take', args: bestShadow.args };
    if (p.tickets > 0 && p.quota > 1) return { name: 'spendTicket', args: [] };
    return { name: 'forcedSunset', args: [] };
  }

  return { choose };
})();
if (typeof module !== 'undefined') module.exports = Bot;
