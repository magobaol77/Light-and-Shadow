/* Solatìo e Bacìo — simulazione di molte partite tra automi, con statistiche e scarico CSV. */
const Sim = (() => {
  const E = typeof module !== 'undefined' && typeof Engine === 'undefined' ? require('./engine.js') : Engine;
  const B = typeof module !== 'undefined' && typeof Bot === 'undefined' ? require('./bot.js') : Bot;
  const TARGET = { light: v => 1.45 * v - 0.2, shadow: v => 1.03 * v - 6.95 }; /* stesse curve del foglio Excel */
  const ONAME = { Pascolo: 'Lupi', Bosco: 'Frana', Lago: 'Palude', Baita: 'Baita in rovina', Vetta: 'Nebbia' };
  const CATS = ['Pascolo', 'Bosco', 'Lago', 'Baita', 'Vetta'];

  /* Gioca una partita tra automi e registra ogni tessera presa e ogni azione. */
  function playGame(n, game) {
    const s = E.create(Array.from({ length: n }, (_, i) => 'Automa ' + (i + 1)));
    s.players.forEach(p => { p.bot = true; });
    const tiles = [], acts = s.players.map(() => ({ light: 0, shadow: 0, bonus: 0, ticketsUsed: 0, sunsetsForced: 0, repairs: 0, villageTickets: 0, lostCap: 0, quotaSum: 0 }));
    const lastBaita = {};
    let guard = 0;
    while (s.phase !== 'end' && guard++ < 2000) {
      const seat = s.current, p = s.players[seat], m = B.choose(s);
      const before = { tickets: p.tickets, debt: p.debt, villages: p.villages, board: p.board.map(Boolean), pending: !!s.pending };
      if (!E[m.name](s, ...m.args)) { if (!E.forcedSunset(s)) E.skipBonus(s); continue; }
      const a = acts[seat];
      if (m.name === 'spendTicket') a.ticketsUsed++;
      if (m.name === 'forcedSunset') a.sunsetsForced++;
      if (m.name === 'repair') { a.repairs++; const e = tiles.find(t => t.seat === seat && t.cell === m.args[0]); if (e) e.slitte -= e.tile.n; }
      if (m.name === 'placeStart' || m.name === 'take') {
        const cell = p.board.findIndex((c, i) => c && !before.board[i]);
        const t = p.board[cell].tile;
        const vGain = (() => { let g = 0, tk = before.tickets; for (let v = before.villages + 1; v <= p.villages; v++) g += Math.min(E.MAX_TICKETS - tk, v); return g; })();
        a.villageTickets += vGain;
        let slitte = 0;
        if (t.side === 'light' && t.cat === 'Bosco') { slitte = Math.min(E.MAX_TICKETS - before.tickets, t.n); a.lostCap += t.n - slitte; }
        if (t.side === 'shadow' && t.cat === 'Bosco') slitte = -Math.min(before.tickets, t.n) - (p.debt - before.debt);
        const e = { game, players: n, seat, cell, tile: t, start: m.name === 'placeStart', bonus: before.pending, turn: s.turn, slitte, extra: null };
        tiles.push(e);
        if (m.name === 'take') {
          if (before.pending) { a.bonus++; if (lastBaita[seat]) lastBaita[seat].extra = e; }
          else { a[t.side]++; a.quotaSum += t.value; }
          lastBaita[seat] = t.side === 'light' && t.cat === 'Baita' && !before.pending ? e : null;
        }
      }
    }
    const players = s.players.map((p, seat) => {
      const sc = E.score(p), rep = E.report(p);
      for (const e of tiles) if (e.seat === seat) Object.assign(e, rep[e.cell]);
      return { game, players: n, seat, score: sc.total, rows: sc.rows, complete: sc.complete, villages: p.villages, tiles: p.board.filter(Boolean).length, ticketsEnd: p.tickets, ...acts[seat] };
    });
    const best = Math.max(...players.map(p => p.score));
    const sorted = players.map(p => p.score).sort((a, b) => b - a);
    players.forEach(p => { p.win = p.score === best ? 1 / players.filter(q => q.score === best).length : 0; p.margin = sorted[0] - (sorted[1] ?? sorted[0]); });
    return { turns: s.turn, players, tiles };
  }

  const pvOf = (e, slittaPV) => e.pascolo + e.lago + e.vetta + e.sentiero + e.malus + e.slitte * slittaPV;

  function summarize(games, slittaPV) {
    const players = games.flatMap(g => g.players), tiles = games.flatMap(g => g.tiles);
    const counts = [...new Set(players.map(p => p.players))].sort();
    const avg = (arr, f) => arr.length ? arr.reduce((n, x) => n + f(x), 0) / arr.length : NaN;
    const byN = f => counts.map(n => avg(players.filter(p => p.players === n), f));

    const voci = players[0].rows.map((r, k) => ({ voce: r[0].replace(/ \(.*\)$/, ''), all: avg(players, p => p.rows[k][1]), byN: byN(p => p.rows[k][1]) }));
    voci.push({ voce: 'Totale', all: avg(players, p => p.score), byN: byN(p => p.score), total: true });

    const extraPV = e => e.extra ? pvOf(e.extra, slittaPV) : 0;
    const per = [];
    for (const side of ['light', 'shadow']) for (const cat of CATS) {
      const vals = [...new Set(tiles.filter(e => e.tile.side === side && e.tile.cat === cat).map(e => e.tile.value))].sort((a, b) => a - b);
      for (const v of vals) {
        const g = tiles.filter(e => e.tile.side === side && e.tile.cat === cat && e.tile.value === v && !e.start);
        if (!g.length) continue;
        const pv = avg(g, e => pvOf(e, slittaPV) + extraPV(e));
        per.push({ side, cat, name: side === 'light' ? cat : ONAME[cat], value: v, n: g.length, perGame: g.length / games.length,
          pascolo: avg(g, e => e.pascolo), lago: avg(g, e => e.lago), vetta: avg(g, e => e.vetta), sentiero: avg(g, e => e.sentiero),
          slitte: avg(g, e => e.slitte), extra: avg(g, extraPV), malus: avg(g, e => e.malus), chiusura: avg(g, e => e.chiusura),
          pv, target: TARGET[side](v), gap: pv - TARGET[side](v) });
      }
    }
    const andamento = [
      ['Turni a partita', counts.map(n => avg(games.filter(g => g.players[0].players === n), g => g.turns))],
      ['Tessere piazzate', byN(p => p.tiles)],
      ['Tessere Luce prese (senza Baita)', byN(p => p.light)],
      ['Tessere Ombra prese', byN(p => p.shadow)],
      ['Tessere extra dalla Baita', byN(p => p.bonus)],
      ['Quota media delle tessere prese', byN(p => (p.light + p.shadow) ? p.quotaSum / (p.light + p.shadow) : 0)],
      ['Slitte usate per scendere', byN(p => p.ticketsUsed)],
      ['Tramonti forzati (nulla da prendere)', byN(p => p.sunsetsForced)],
      ['Slitte ricevute dai borghi', byN(p => p.villageTickets)],
      ['Slitte perse per il massimo di 5', byN(p => p.lostCap)],
      ['Baite in rovina riparate', byN(p => p.repairs)],
      ['Borghi collegati', byN(p => p.villages)],
      ['Aree complete', byN(p => p.complete)],
      ['Slitte rimaste a fine partita', byN(p => p.ticketsEnd)],
      ['Distacco tra 1° e 2°', counts.map(n => avg(games.filter(g => g.players[0].players === n), g => g.players[0].margin))]
    ];
    const wins = counts.map(n => { const ps = players.filter(p => p.players === n), ng = ps.length / n; return Array.from({ length: n }, (_, seat) => 100 * ps.filter(p => p.seat === seat).reduce((a, p) => a + p.win, 0) / ng); });
    return { games: games.length, counts, voci, per, andamento, wins, players, tiles };
  }

  /* ---------- CSV (separatore ; e virgola decimale, per Excel in italiano) ---------- */
  const num = x => typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(2).replace('.', ',')) : x;
  const csv = rows => '\uFEFF' + rows.map(r => r.map(x => { const v = num(x ?? ''); return /[;"\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v; }).join(';')).join('\r\n');
  function csvTiles(sum, slittaPV) {
    const head = ['partita', 'giocatori', 'posto', 'turno', 'id', 'versante', 'categoria', 'valore', 'partenza', 'presa con Baita', 'PV pascolo', 'PV lago', 'PV vetta', 'PV sentiero', 'PV malus', 'slitte', 'PV tessera extra', 'PV tessera (senza chiusura)', 'PV chiusura area', 'target', 'scarto'];
    return csv([head, ...sum.tiles.map(e => {
      const extra = e.extra ? pvOf(e.extra, slittaPV) : 0, pv = pvOf(e, slittaPV) + extra, tg = TARGET[e.tile.side](e.tile.value);
      return [e.game + 1, e.players, e.seat + 1, e.turn, e.tile.id, e.tile.side === 'light' ? 'Luce' : 'Ombra', e.tile.side === 'light' ? e.tile.cat : ONAME[e.tile.cat], e.tile.value, e.start ? 'sì' : '', e.bonus ? 'sì' : '',
        e.pascolo, e.lago, e.vetta, e.sentiero, e.malus, e.slitte, extra, pv, e.chiusura, tg, pv - tg];
    })]);
  }
  function csvPlayers(sum) {
    const rowsHead = sum.players[0].rows.map(r => r[0].replace(/ \(.*\)$/, ''));
    const head = ['partita', 'giocatori', 'posto', 'punteggio', 'vittoria', ...rowsHead, 'tessere', 'Luce prese', 'Ombra prese', 'extra Baita', 'slitte usate', 'tramonti forzati', 'slitte dai borghi', 'borghi', 'aree complete', 'slitte rimaste'];
    return csv([head, ...sum.players.map(p => [p.game + 1, p.players, p.seat + 1, p.score, p.win, ...p.rows.map(r => r[1]), p.tiles, p.light, p.shadow, p.bonus, p.ticketsUsed, p.sunsetsForced, p.villageTickets, p.villages, p.complete, p.ticketsEnd])]);
  }

  return { playGame, summarize, csvTiles, csvPlayers, TARGET };
})();
if (typeof module !== 'undefined') module.exports = Sim;

/* ---------- schermata (solo nel browser) ---------- */
if (typeof document !== 'undefined') (() => {
  const $ = id => document.getElementById(id);
  let games = [], running = false, stopFlag = false, summary = null;
  const f1 = x => Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '–';
  const sgn = x => Number.isFinite(x) ? (x > 0 ? '+' : '') + f1(x) : '–';
  const pv = () => Math.max(0, Number(String($('sim-sledge').value).replace(',', '.')) || 0);

  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function run() {
    if (running) { stopFlag = true; return; }
    const sel = $('sim-players').value, counts = sel === 'all' ? [2, 3, 4] : [Number(sel)];
    const per = Math.max(1, Math.min(2000, Math.round(Number($('sim-games').value) || 100)));
    const plan = counts.flatMap(n => Array.from({ length: per }, () => n));
    games = []; running = true; stopFlag = false;
    $('sim-run').textContent = 'Ferma'; $('sim-results').hidden = true; $('sim-progress').hidden = false;
    const t0 = performance.now();
    const step = () => {
      const until = performance.now() + 40;
      while (games.length < plan.length && performance.now() < until && !stopFlag) games.push(Sim.playGame(plan[games.length], games.length));
      $('sim-bar').style.width = (100 * games.length / plan.length) + '%';
      $('sim-status').textContent = `${games.length} di ${plan.length} partite · ${((performance.now() - t0) / 1000).toFixed(1)} s`;
      if (games.length < plan.length && !stopFlag) { setTimeout(step, 0); return; }
      running = false; $('sim-run').textContent = 'Avvia la simulazione';
      if (games.length) { summary = Sim.summarize(games, pv()); renderResults(); }
      $('sim-status').textContent = `${games.length} partite giocate in ${((performance.now() - t0) / 1000).toFixed(1)} s${stopFlag ? ' (fermata prima della fine)' : ''}.`;
    };
    setTimeout(step, 0);
  }

  function table(head, rows, cls = '') {
    return `<table class="sim-table ${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  function renderResults() {
    const s = summary, cols = s.counts.map(n => `${n} gioc.`), multi = s.counts.length > 1;
    $('sim-voci').innerHTML = table(['Voce', 'Media', ...(multi ? cols : [])],
      s.voci.map(v => `<tr class="${v.total ? 'total' : ''}"><td>${v.voce}</td><td>${f1(v.all)}</td>${multi ? v.byN.map(x => `<td>${f1(x)}</td>`).join('') : ''}</tr>`));

    const filter = $('sim-side').value;
    const rows = s.per.filter(r => r.side === filter).map(r => {
      const bad = Math.abs(r.gap) > 1.5;
      return `<tr><td class="cat-${r.cat.toLowerCase()}">${r.name}</td><td>${r.value}</td><td>${r.n}</td><td><strong>${f1(r.pv)}</strong></td><td>${f1(r.target)}</td><td class="${bad ? 'bad' : ''}">${sgn(r.gap)}</td>` +
        `<td>${f1(r.pascolo)}</td><td>${f1(r.lago)}</td><td>${f1(r.vetta)}</td><td>${f1(r.sentiero)}</td><td>${f1(r.slitte)}</td><td>${f1(r.extra)}</td><td>${f1(r.malus)}</td><td class="soft">${f1(r.chiusura)}</td></tr>`;
    });
    $('sim-per').innerHTML = table(['Tessera', 'Valore', 'Prese', 'PV fatti', 'Target', 'Scarto', 'Pascolo', 'Lago', 'Vetta', 'Sentiero', 'Slitte', 'Tessera extra', 'Malus', 'Chiusura area'], rows, 'wide');

    const catRows = ['Pascolo', 'Bosco', 'Lago', 'Baita', 'Vetta'].map(cat => {
      const g = s.per.filter(r => r.side === filter && r.cat === cat);
      if (!g.length) return '';
      const n = g.reduce((a, r) => a + r.n, 0), gap = g.reduce((a, r) => a + r.gap * r.n, 0) / n;
      return `<tr><td class="cat-${cat.toLowerCase()}">${filter === 'light' ? cat : g[0].name}</td><td>${n}</td><td>${f1(n / s.games)}</td><td class="${Math.abs(gap) > 1.5 ? 'bad' : ''}">${sgn(gap)}</td></tr>`;
    });
    $('sim-cat').innerHTML = table(['Categoria', 'Prese', 'A partita', 'Scarto medio'], catRows);

    $('sim-and').innerHTML = table(['Per giocatore', ...cols], s.andamento.map(([l, v]) => `<tr><td>${l}</td>${v.map(x => `<td>${f1(x)}</td>`).join('')}</tr>`)) +
      table(['Vittorie per posto', ...Array.from({ length: Math.max(...s.counts) }, (_, i) => `${i + 1}°`)],
        s.counts.map((n, k) => `<tr><td>${n} giocatori</td>${Array.from({ length: Math.max(...s.counts) }, (_, i) => `<td>${i < n ? f1(s.wins[k][i]) + '%' : ''}</td>`).join('')}</tr>`));
    $('sim-results').hidden = false;
  }

  $('menu-sim').onclick = () => { show('sim'); };
  $('sim-run').onclick = run;
  $('sim-side').onchange = () => summary && renderResults();
  $('sim-sledge').onchange = () => { if (games.length && !running) { summary = Sim.summarize(games, pv()); renderResults(); } };
  $('sim-csv-tiles').onclick = () => summary && download('solatio-simulazione-tessere.csv', Sim.csvTiles(summary, pv()));
  $('sim-csv-players').onclick = () => summary && download('solatio-simulazione-giocatori.csv', Sim.csvPlayers(summary));
})();
