/* Solatìo e Bacìo — PNP: crea un PDF A4 con i dati della versione in uso (data.js, engine.js, regole della pagina). */
const Pnp = (() => {
  const T = 28;                       /* lato tessera e casella, in mm */
  const PAGE = { w: 210, h: 297 }, X0 = (PAGE.w - 6 * T) / 2;
  const PAL = { Pascolo: ['#9CC66B', '#1F3A10'], Bosco: ['#3F6B4A', '#F7F2E7'], Lago: ['#6FA8C9', '#10334A'], Baita: ['#B4462F', '#FBF8F1'], Vetta: ['#B9B6A8', '#2A2C26'], Malga: ['#FBF8F1', '#2E3A2F'] };
  const INK = '#2E3A2F', PATH = '#8A5A2B', PAPER = '#FFFDF7';
  const plain = s => String(s).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/−/g, '-').replace(/≤ ?/g, 'max ').replace(/ → /g, ' = ').replace(/[“”]/g, '"').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const version = () => (document.querySelector('header small')?.textContent.match(/v\d+\.\d+/) || [''])[0];
  const mix = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  function make(doc) {
    const fill = c => doc.setFillColor(c), line = (c, w) => { doc.setDrawColor(c); doc.setLineWidth(w); };
    const text = (s, x, y, size, o = {}) => { doc.setFont(o.serif ? 'times' : 'helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(o.color || INK); doc.text(s, x, y, { align: o.align || 'left', baseline: o.base || 'alphabetic' }); };
    const wrap = (s, w, size, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); return doc.splitTextToSize(s, w); };

    /* ---- simboli, disegnati in un quadrato di lato s ---- */
    const ICON = {
      cow(x, y, s) { fill('#5B3A22'); doc.ellipse(x + s * .16, y + s * .4, s * .15, s * .09, 'F'); doc.ellipse(x + s * .84, y + s * .4, s * .15, s * .09, 'F'); fill('#FFFFFF'); line('#5B3A22', .15); doc.ellipse(x + s / 2, y + s * .5, s * .28, s * .4, 'FD'); fill('#E9B9A6'); doc.ellipse(x + s / 2, y + s * .74, s * .26, s * .18, 'FD'); fill('#2A1A10'); for (const d of [-.11, .11]) { doc.circle(x + s * (.5 + d), y + s * .42, s * .045, 'F'); doc.circle(x + s * (.5 + d), y + s * .75, s * .035, 'F'); } },
      wolf(x, y, s) { fill('#5C6169'); line('#22262B', .15); doc.triangle(x + s * .12, y + s * .05, x + s * .1, y + s * .55, x + s * .45, y + s * .35, 'FD'); doc.triangle(x + s * .88, y + s * .05, x + s * .9, y + s * .55, x + s * .55, y + s * .35, 'FD'); doc.triangle(x + s * .06, y + s * .42, x + s * .94, y + s * .42, x + s * .5, y + s, 'FD'); fill('#FFFFFF'); doc.circle(x + s * .34, y + s * .55, s * .06, 'F'); doc.circle(x + s * .66, y + s * .55, s * .06, 'F'); fill('#111111'); doc.circle(x + s / 2, y + s * .93, s * .07, 'F'); },
      fish(x, y, s) { fill('#F2B84B'); line('#6B4A10', .15); doc.triangle(x + s * .02, y + s * .25, x + s * .02, y + s * .8, x + s * .36, y + s * .52, 'FD'); doc.ellipse(x + s * .6, y + s * .52, s * .37, s * .25, 'FD'); fill('#111111'); doc.circle(x + s * .8, y + s * .46, s * .05, 'F'); },
      hawk(x, y, s) { fill('#3E2A1A'); line('#FFFFFF', .12); doc.triangle(x, y + s * .22, x + s * .5, y + s * .42, x + s * .42, y + s * .62, 'FD'); doc.triangle(x + s, y + s * .22, x + s * .5, y + s * .42, x + s * .58, y + s * .62, 'FD'); doc.ellipse(x + s / 2, y + s * .55, s * .11, s * .25, 'FD'); doc.triangle(x + s * .36, y + s * .95, x + s * .64, y + s * .95, x + s * .5, y + s * .65, 'FD'); fill('#FFFFFF'); doc.circle(x + s / 2, y + s * .32, s * .1, 'F'); fill('#E0A020'); doc.triangle(x + s * .46, y + s * .28, x + s * .54, y + s * .28, x + s * .5, y + s * .14, 'F'); },
      cloud(x, y, s) { fill('#4B5563'); doc.circle(x + s * .28, y + s * .6, s * .2, 'F'); doc.circle(x + s * .52, y + s * .42, s * .27, 'F'); doc.circle(x + s * .76, y + s * .6, s * .2, 'F'); doc.rect(x + s * .28, y + s * .55, s * .48, s * .25, 'F'); },
      sled(x, y, s) { line('#6B3F17', s * .09); doc.line(x + s * .05, y + s * .8, x + s * .8, y + s * .8); doc.line(x + s * .8, y + s * .8, x + s * .95, y + s * .6); fill('#D9822B'); line('#6B3F17', .15); doc.rect(x + s * .1, y + s * .38, s * .72, s * .16, 'FD'); line('#6B3F17', s * .06); doc.line(x + s * .24, y + s * .54, x + s * .24, y + s * .8); doc.line(x + s * .66, y + s * .54, x + s * .66, y + s * .8); }
    };
    const iconOf = t => t.side === 'light' ? { Pascolo: ['cow', t.cows], Bosco: ['sled', t.n], Lago: ['fish', t.n] }[t.cat] : { Pascolo: ['wolf', t.n], Lago: ['hawk', t.n], Vetta: ['cloud', t.n], Bosco: ['sled', t.n] }[t.cat];

    function hatch(x, y, s, color) { line(color, .5); for (let d = 3; d < 2 * s; d += 3.4) { const a = Math.max(0, d - s), b = Math.min(s, d); doc.line(x + a, y + d - a, x + b, y + d - b); } }
    function arms(x, y, s, sides, w = 2.6) { const c = [x + s / 2, y + s / 2], e = [[c[0], y], [x + s, c[1]], [c[0], y + s], [x, c[1]]]; for (const [col, ww] of [['#FFF6E3', w + .9], [PATH, w]]) { line(col, ww); for (const k of sides) doc.line(c[0], c[1], e[k][0], e[k][1]); } }

    function tile(t, x, y) {
      const [bg, ink] = PAL[t.cat], sh = t.side === 'shadow';
      fill(sh ? mix(bg, .82) : bg); doc.rect(x, y, T, T, 'F');
      if (sh) hatch(x, y, T, mix(bg, .62));
      doc.setLineCap('butt'); arms(x, y, T, Engine.tileSides(t, 0));
      /* riquadro con nome ed effetto */
      const words = plain(effectText(t)).replace(/^In rovina: /, ''), lines = wrap(words, 20.5, 5.2), h = 4.4 + lines.length * 2.15;
      const py = y + T / 2 - h / 2 + 1.2;
      fill(PAPER); line(INK, .2); doc.roundedRect(x + 2.6, py, T - 5.2, h, 1.2, 1.2, 'FD');
      text(plain(shortName(t)), x + T / 2, py + 2.9, 6.2, { bold: true, align: 'center' });
      lines.forEach((l, i) => text(l, x + T / 2, py + 5.3 + i * 2.15, 5.2, { align: 'center' }));
      /* valore */
      fill(sh ? '#22302F' : '#F2C46D'); line(INK, .3); doc.circle(x + 5, y + 5, 3.6, 'FD');
      text(String(t.value), x + 5, y + 5.1, 13, { bold: true, serif: true, align: 'center', base: 'middle', color: sh ? '#FFFFFF' : INK });
      const ic = iconOf(t);
      if (ic && ic[1]) for (let k = 0; k < ic[1]; k++) { const two = ic[1] > 2, s = two ? 3.5 : 4.2, cx = x + T - 1.6 - s - (two ? k % 2 : k) * (s + .4), cy = y + 1.5 + (two ? Math.floor(k / 2) * (s + .2) : 0); fill(PAPER); doc.setLineWidth(0); doc.roundedRect(cx - .15, cy - .1, s + .3, s + .2, .6, .6, 'F'); ICON[ic[0]](cx, cy, s); }
      text(t.id, x + T - 1.4, y + T - 1.2, 4.2, { align: 'right', color: ink });
      line(INK, .15); doc.rect(x, y, T, T, 'S');
    }
    function winter(x, y) { fill('#EAF2F6'); doc.rect(x, y, T, T, 'F'); line('#7FA6B8', .9); const c = [x + T / 2, y + 9.5]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; doc.line(c[0], c[1], c[0] + 6 * Math.cos(a), c[1] + 6 * Math.sin(a)); } text('Inverno', x + T / 2, y + 20, 10, { bold: true, serif: true, align: 'center' }); text('Si completa il giro,', x + T / 2, y + 23.4, 5.4, { align: 'center' }); text('poi la partita finisce.', x + T / 2, y + 25.7, 5.4, { align: 'center' }); line(INK, .15); doc.rect(x, y, T, T, 'S'); }
    function back(side, x, y) {
      const L = side === 'light'; fill(L ? '#F2C46D' : '#34504E'); doc.rect(x - .02, y - .02, T + .04, T + .04, 'F'); const c = [x + T / 2, y + 11.5];
      if (L) { line('#B4722A', .8); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; doc.line(c[0] + 5.6 * Math.cos(a), c[1] + 5.6 * Math.sin(a), c[0] + 7.6 * Math.cos(a), c[1] + 7.6 * Math.sin(a)); } fill('#FBF3DC'); doc.circle(c[0], c[1], 4.4, 'F'); }
      else { fill('#E8EDE4'); doc.circle(c[0], c[1], 5.4, 'F'); fill('#34504E'); doc.circle(c[0] + 2.4, c[1] - 1.4, 4.7, 'F'); }
      text(L ? 'Solatìo' : 'Bacìo', x + T / 2, y + 23.5, 11, { bold: true, serif: true, align: 'center', color: L ? INK : '#E8EDE4' });
    }
    const head = (title, note) => { text(title, X0, 13, 13, { bold: true, serif: true }); if (note) text(note, X0, 18, 8, { color: '#5B6B5C' }); text('Solatìo e Bacìo ' + version(), PAGE.w - X0, 13, 8, { align: 'right', color: '#5B6B5C' }); };

    function tilePages(tiles, side, title) {
      const per = 54, Y0 = 24;
      for (let p = 0; p * per < tiles.length; p++) {
        const part = tiles.slice(p * per, p * per + per);
        doc.addPage(); head(title, 'Stampa al 100%, fronte e retro sul lato lungo. Tessere da 28 mm.');
        part.forEach((t, i) => (t.winter ? winter : tile.bind(null, t))(X0 + (i % 6) * T, Y0 + Math.floor(i / 6) * T));
        doc.addPage();
        for (let i = 0; i < Math.ceil(part.length / 6) * 6; i++) back(side, X0 + (i % 6) * T, Y0 + Math.floor(i / 6) * T);
        line('#FFFFFF', .15); for (let i = 1; i < 6; i++) doc.line(X0 + i * T, Y0, X0 + i * T, Y0 + Math.ceil(part.length / 6) * T);
      }
    }

    function boardPage() {
      doc.addPage(); head('Plancia', 'Stampa una copia per giocatore.');
      const Y0 = 37, G = Engine.data.BOARD_LAYOUT, seen = {};
      fill('#EDE5D3'); doc.roundedRect(X0 - 13, Y0 - 13, 6 * T + 26, 6 * T + 26, 4, 4, 'F');
      for (let i = 0; i < Engine.CELLS; i++) {
        const r = Engine.row(i), c = Engine.col(i), x = X0 + c * T, y = Y0 + r * T, a = Engine.areaOf(i), cat = Engine.CAT_OF[Engine.typeOf(i)], [bg, ink] = PAL[cat];
        fill(bg); doc.rect(x, y, T, T, 'F'); line(mix(bg, .8), .2); doc.rect(x, y, T, T, 'S');
        if (cat === 'Malga') { arms(x, y, T, [0, 1, 2, 3]); fill(PAPER); line(INK, .3); doc.roundedRect(x + 5, y + 9.5, T - 10, 9, 1.5, 1.5, 'FD'); text('Malga', x + T / 2, y + 14.2, 11, { bold: true, serif: true, align: 'center', base: 'middle' }); }
        else if (!seen[a]) { seen[a] = 1; const n = Engine.AREAS[a].length; text(cat, x + 2.5, y + 6, 9, { bold: true, color: ink }); text(n + (n === 1 ? ' casella' : ' caselle'), x + 2.5, y + 10, 7, { color: ink }); text('chiusa: ' + n * (n + 1) / 2 + ' PV', x + 2.5, y + 13.5, 7, { color: ink }); }
      }
      doc.setLineCap('round'); line(INK, 1.1);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const x = X0 + c * T, y = Y0 + r * T; if (!r || G[r - 1][c] !== G[r][c]) doc.line(x, y, x + T, y); if (!c || G[r][c - 1] !== G[r][c]) doc.line(x, y, x, y + T); if (r === 5) doc.line(x, y + T, x + T, y + T); if (c === 5) doc.line(x + T, y, x + T, y + T); }
      doc.setLineCap('butt');
      for (const v of Engine.data.VIEWPOINTS) {
        const cx = X0 + (v.c + .5) * T + (v.side === 1 ? T / 2 + 6 : v.side === 3 ? -T / 2 - 6 : 0), cy = Y0 + (v.r + .5) * T + (v.side === 2 ? T / 2 + 6 : v.side === 0 ? -T / 2 - 6 : 0);
        line(PATH, 2.6); if (v.side % 2) doc.line(cx, cy, cx + (v.side === 1 ? -6 : 6), cy); else doc.line(cx, cy, cx, cy + (v.side === 2 ? -6 : 6));
        fill(PAPER); line(INK, .6); doc.roundedRect(cx - 4.2, cy - 4.2, 8.4, 8.4, 1.2, 1.2, 'FD'); fill('#B4462F'); doc.triangle(cx - 3, cy - .2, cx + 3, cy - .2, cx, cy - 3, 'F'); fill(INK); doc.rect(cx - 2.1, cy - .2, 4.2, 3, 'F');
      }
      const y = Y0 + 6 * T + 20;
      text('Slitte (massimo 5)', X0 - 10, y + 2, 10, { bold: true, serif: true });
      for (let k = 0; k < Engine.MAX_TICKETS; k++) { line(PAL.Bosco[0], .5); doc.setLineDashPattern([1.5, 1], 0); doc.roundedRect(X0 - 10 + k * 17, y + 5, 15, 15, 2, 2, 'S'); doc.setLineDashPattern([], 0); }
      text('Ognuna: scendi di 1 quota, oppure 1 PV alla fine.', X0 - 10, y + 25, 7.5);
      const memo = ['Area chiusa: 1/3/6/10/15 PV per 1/2/3/4/5 caselle', 'Pascolo: tessere × mucche, per ogni area connessa', 'Laghi: pesci × aree chiuse', 'Sentieri: 1 PV per tessera della rete Malga-borghi', 'Nuovo borgo collegato: slitte pari ai borghi collegati', 'Nuvole: perdi 1/3/6/10/15 PV per 1/2/3/4/5 nuvole'];
      text('Promemoria', X0 + 88, y + 2, 10, { bold: true, serif: true }); memo.forEach((m, k) => text(m, X0 + 88, y + 7 + k * 4.2, 7.8));
    }

    function partsPage() {
      doc.addPage(); head('Altimetri, lancette e gettoni', 'Per 4 giocatori. Incolla i dischi su cartoncino e fissa la lancetta al centro con un fermacampione.');
      const R = 40;
      for (let k = 0; k < 4; k++) {
        const cx = 60 + (k % 2) * 90, cy = 66 + Math.floor(k / 2) * 86;
        fill('#EDE5D3'); line(INK, .5); doc.circle(cx, cy, R, 'FD'); fill('#F2C46D'); doc.triangle(cx - 10, cy + 9, cx, cy - 8, cx, cy + 9, 'F'); fill('#4F7C78'); doc.triangle(cx, cy - 8, cx + 10, cy + 9, cx, cy + 9, 'F');
        for (let q = 1; q <= 9; q++) { const a = (225 - (q - 1) * 33.75) * Math.PI / 180, x = cx + 31.5 * Math.cos(a), y = cy - 31.5 * Math.sin(a), s = q === Engine.START_QUOTA; fill(q <= 3 ? '#9FC9C3' : q <= 6 ? '#FBF8F1' : '#F2C46D'); line(s ? '#B4462F' : INK, s ? 1.1 : .4); doc.circle(x, y, 6, 'FD'); text(String(q), x, y + .2, 16, { bold: true, serif: true, align: 'center', base: 'middle' }); }
        text('si parte da ' + Engine.START_QUOTA, cx, cy + 32, 7, { align: 'center' }); fill(INK); doc.circle(cx, cy, .8, 'F');
      }
      for (let k = 0; k < 4; k++) { const x = 24 + k * 42, y = 204; fill('#B4462F'); line(INK, .2); doc.lines([[24, 2.2], [0, 3.6], [-24, 2.2], [0, -8]], x, y, [1, 1], 'FD', true); fill('#FFFFFF'); doc.circle(x + 4, y + 4, .8, 'F'); }
      text('Slitte: 20', X0, 221, 9, { bold: true }); 
      for (let k = 0; k < 20; k++) { const x = X0 + (k % 10) * 16.5, y = 224 + Math.floor(k / 10) * 16.5; fill('#F7F2E7'); line(INK, .2); doc.rect(x, y, 15, 15, 'FD'); ICON.sled(x + 3, y + 2.5, 9); }
      const ruins = Engine.data.SHADOW_TILES.filter(t => t.cat === 'Baita').length;
      text('Baita riparata: ' + ruins, X0, 262.5, 9, { bold: true });
      for (let k = 0; k < ruins; k++) { const x = X0 + k * 16.5, y = 265; fill('#DCEBD0'); line(INK, .2); doc.rect(x, y, 15, 15, 'FD'); fill('#B4462F'); doc.triangle(x + 2.5, y + 7, x + 12.5, y + 7, x + 7.5, y + 2, 'F'); fill('#8A5A2B'); doc.rect(x + 4, y + 7, 7, 4, 'F'); text('riparata', x + 7.5, y + 13.8, 5.5, { align: 'center' }); }
    }

    /* ---- copertina con regole ---- */
    text('Solatìo e Bacìo', X0, 24, 26, { bold: true, serif: true });
    text('Un gioco di David Spada e Simone Luciani · Prototipo ' + version() + ' · Print and play', X0, 31, 9, { color: '#5B6B5C' });
    let y = 40;
    const nL = Engine.data.LIGHT_TILES.length, nS = Engine.data.SHADOW_TILES.length;
    const para = (title, body) => { const ls = wrap(plain(body), 6 * T, 8.6); if (y + 5 + ls.length * 3.75 > 285) { doc.addPage(); y = 20; } if (title) { text(plain(title), X0, y, 9.6, { bold: true }); y += 4.1; } ls.forEach(l => { text(l, X0, y, 8.6); y += 3.75; }); y += 2.3; };
    para('Cosa stampare', `Pagine Luce (${nL} tessere) e Ombra (${nS} tessere più l'Inverno): una copia, fronte e retro sul lato lungo. Plancia: una copia per giocatore. Altimetri e gettoni: una copia per 4 giocatori. Stampa sempre al 100%, senza «adatta alla pagina»: una tessera deve misurare 28 mm.`);
    for (const p of document.querySelectorAll('#rules p')) { const q = p.cloneNode(true); q.querySelectorAll('.app-only').forEach(e => e.remove()); const t = q.querySelector('strong'), title = t ? t.textContent : ''; if (t) t.remove(); para(title.replace(/\.$/, ''), q.textContent); }

    tilePages(Engine.data.LIGHT_TILES, 'light', `Mazzo Luce · ${nL} tessere`);
    tilePages([...Engine.data.SHADOW_TILES, { winter: true }], 'shadow', `Mazzo Ombra · ${nS} tessere + Inverno`);
    boardPage(); partsPage();
    doc.setProperties({ title: 'Solatìo e Bacìo ' + version() + ' - PNP', author: 'David Spada, Simone Luciani' });
  }

  const load = () => window.jspdf ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'jspdf.umd.min.js'; s.onload = ok; s.onerror = () => no(new Error('Manca il file jspdf.umd.min.js nella cartella del gioco.')); document.head.append(s); });
  async function download() { await load(); const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }); make(doc); doc.save(`Solatio-e-Bacio-PNP-${version()}.pdf`); }
  return { download, version };
})();
document.getElementById('menu-pnp').onclick = async () => { toast('Preparo il PDF…'); try { await Pnp.download(); toast('PNP ' + Pnp.version() + ' scaricato.'); } catch (e) { toast('PDF non creato: ' + e.message); } };
