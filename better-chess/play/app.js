const Chess = ChessLib();
const { Game, START, name, square, color } = Chess;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- piece drawings ----------
// Every piece is turned from the logo's pawn: a rounded double base, a curved body, a collar, then its own head.
// Class b is a ball, lit from the upper left; everything else is lit across. Class l is a cut line.
const body = (top, half) => `<path d="M${22.5 - half} ${top}C${22.5 - half} 28.5 14.2 30.2 14 33.4Q14 36.2 17 36.2H28Q31 36.2 31 33.4C30.800 30.200 ${22.5 + half} 28.500 ${22.5 + half} ${top}Z"/>`;
const bar = (y, w, h) => `<rect x="${22.5 - w / 2}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;
const BASE = bar(35.6, 23, 5.6);
const SHAPES = {
  p: body(23.5, 3.8) + bar(21.6, 12, 2.9) + '<circle class="b" cx="22.5" cy="16" r="6"/>',
  r: body(16, 5.6) + bar(14.6, 16.5, 2.8) + '<path d="M13.300 6.800Q13.300 6 14.100 6H17Q17.800 6 17.800 6.800V9H20.500V6.800Q20.500 6 21.300 6H23.700Q24.500 6 24.500 6.800V9H27.200V6.800Q27.200 6 28 6H30.900Q31.700 6 31.700 6.800V13Q31.700 14.900 29.800 14.900H15.200Q13.300 14.900 13.300 13Z"/>',
  n: '<path d="M14 36.200C13.400 29.500 20.300 27 22.300 21.800C20 23.300 17.700 23.600 15.700 25.200C13.500 26.800 10 25.200 10.300 22.200C10.500 19.400 14.500 16 15.900 12.400C16.500 10.700 17.500 9.400 18.700 8.500L19 5.300C19.100 4.300 20.100 4.100 20.900 4.600C21.900 5.300 22.800 6.200 23.400 7.200C31 8.700 34.200 16.500 33 24.500C32.400 28.500 31 32 31.200 36.200Z"/><path class="l" d="M25.800 11C29.600 14.600 30.300 20.500 28.900 27"/><circle class="e" cx="18.800" cy="13.700" r="1.200"/>',
  b: body(22, 3.9) + bar(20.2, 13, 2.8) + '<path d="M22.500 7C28 10.600 29.600 14 28.800 17.200Q28 20.400 25.300 20.400H19.700Q17 20.400 16.200 17.200C15.400 14 17 10.600 22.500 7Z"/><path class="l" d="M25.300 11L21.800 16"/><circle class="b" cx="22.500" cy="5.700" r="2.200"/>',
  q: body(20.5, 5) + '<path d="M16 17L11.900 7.900L18.600 11.900L22.500 4.800L26.400 11.900L33.100 7.900L29 17Z"/>' + bar(16.2, 15.5, 2.5) + bar(18.5, 20, 2.9) + '<circle class="b" cx="11.300" cy="6.800" r="2.300"/><circle class="b" cx="33.700" cy="6.800" r="2.300"/><circle class="b" cx="22.500" cy="3.900" r="2.500"/>',
  k: body(20.5, 5) + '<path d="M21 9V6.300H18.200V3.700H21V1H24V3.700H26.800V6.300H24V9Z"/><path d="M16 17C13.200 13.200 12.300 11.200 12.800 9.500Q22.500 5.800 32.200 9.500C32.700 11.200 31.800 13.200 29 17Z"/>' + bar(16.2, 15.5, 2.5) + bar(18.5, 20, 2.9)
};
// White and navy, like the logo: shades from left to right, then a ball's from lit to shaded, then the edge.
const LOOKS = {
  'piece-w': [['#b4bac5', '#f1f3f6', '#ffffff', '#e6e9ee', '#9fa7b5'], ['#ffffff', '#eef0f4', '#a3abb9'], '#17264f'],
  'piece-b': [['#07143c', '#213a7c', '#3a57a3', '#0f225c', '#030a26'], ['#7a95d6', '#172f72', '#030a26'], '#dce7fb']
};
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.entries(LOOKS).map(([k, [side, ball]]) =>
  `<linearGradient id="${k}">${side.map((c, i) => `<stop offset="${[0, 0.22, 0.4, 0.7, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient><radialGradient id="${k}-ball" cx=".38" cy=".3" r=".75">${ball.map((c, i) => `<stop offset="${[0, 0.45, 1][i]}" stop-color="${c}"/>`).join('')}</radialGradient>`).join('')}</defs></svg>`);
// A draughts man is a turned disc with rings cut in the top. A king is two of them, with a crown.
function discSvg(look, edge, king) {
  const disc = y => `<path d="M5.750 ${y}V${y + 6}A17 11 0 0 0 39.750 ${y + 6}V${y}Z" fill="url(#${look})"/><ellipse cx="22.750" cy="${y}" rx="17" ry="11" fill="url(#${look}-ball)"/>`;
  const y = king ? 15 : 20, rings = king ? '' : `<g fill="none" stroke-width="1.100" opacity=".75"><ellipse cx="22.750" cy="${y}" rx="12.500" ry="7.900"/><ellipse cx="22.750" cy="${y}" rx="7" ry="4.300"/></g>`;
  const crown = king ? `<path d="M13.500 19.500L11.500 9.500L17.800 13.300L22.750 6.500L27.700 13.300L34 9.500L32 19.500Q22.750 22 13.500 19.500Z" fill="#e9b949" stroke="#5f4108" stroke-width="1.100"/>` : '';
  return `<svg viewBox="1 0 43.5 43.5" aria-hidden="true"><ellipse cx="23.500" cy="${king ? 34 : 31}" rx="18" ry="8.500" fill="#000" opacity=".3"/><g stroke="${edge}" stroke-width=".9" stroke-linejoin="round">${king ? disc(24) : ''}${disc(y)}${rings}${crown}</g></svg>`;
}
function pieceSvg(p) {
  const look = `piece-${p !== p.toLowerCase() ? 'w' : 'b'}`, edge = LOOKS[look][2];
  if (/[ox]/i.test(p)) return discSvg(look, edge, /x/i.test(p));
  const parts = (SHAPES[p.toLowerCase()] + BASE).replace(/class="b"/g, `fill="url(#${look}-ball)"`).replace(/class="l"/g, 'fill="none" stroke-width="1.3"').replace(/class="e"/g, `fill="${edge}" stroke="none"`);
  return `<svg viewBox="1 0 43.5 43.5" aria-hidden="true"><ellipse cx="23.500" cy="41.200" rx="13.500" ry="2.200" fill="#000" opacity=".3"/><g fill="url(#${look})" stroke="${edge}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round">${parts}</g></svg>`;
}
const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king', o: 'man', x: 'king' };

// ---------- engine worker ----------
const workerSrc = `${ChessLib}\n${EngineLib}\nconst C=ChessLib(),E=EngineLib(C);onmessage=e=>{const{id,fen,opts}=e.data;const g=new C.Game(fen),r=E.search(g,opts);postMessage({id,score:r?r.score:(g.inCheck()?-100000:0),uci:r?C.name(r.move.from)+C.name(r.move.to)+(r.move.promo||''):null,cost:r?r.cost:0,why:r?r.why:''});};`;
let localEngine = null;
// The same search on the page itself, for when the background worker cannot run or has been shut down.
function thinkHere({ fen, opts }) {
  localEngine ||= EngineLib(ChessLib());
  const g = new Game(fen), r = localEngine.search(g, { ...opts, timeMs: Math.min(opts.timeMs || 700, 700) });
  return { score: r ? r.score : g.inCheck() ? -100000 : 0, uci: r ? uciOf(r.move) : null, cost: r ? r.cost : 0, why: r ? r.why : '' };
}
function makeEngine() {
  const waiting = new Map();
  let jobId = 0, worker = null;
  const finish = (id, r) => { const job = waiting.get(id); if (!job) return; waiting.delete(id); clearTimeout(job.timer); job.done(r); };
  const giveUp = () => { worker?.terminate(); worker = null; for (const [id, job] of [...waiting]) finish(id, thinkHere(job)); };
  try {
    worker = new Worker(URL.createObjectURL(new Blob([workerSrc], { type: 'text/javascript' })));
    worker.onmessage = e => finish(e.data.id, e.data);
    worker.onerror = giveUp;
  } catch { worker = null; }
  return (fen, opts) => new Promise(done => {
    const id = ++jobId, job = { fen, opts, done };
    waiting.set(id, job);
    if (!worker) { setTimeout(() => finish(id, thinkHere(job)), 30); return; }
    job.timer = setTimeout(giveUp, (opts.timeMs || 1500) * 2 + 8000);
    worker.postMessage({ id, fen, opts });
  });
}
const think = makeEngine();
const thinkAside = makeEngine(); // judges your moves during a game, so the opponent never has to wait
// Set against 154 rated Lichess rapid games: each level loses about as much per move, and blunders about as often,
// as players of that rating. `slip` is the chance of a careless move. 400 and 600 lie outside that data.
const LEVELS = {
  400: { maxDepth: 1, noise: 300, timeMs: 500, slip: 0.9 },
  600: { maxDepth: 1, noise: 300, timeMs: 500, slip: 0.5 },
  800: { maxDepth: 1, noise: 300, timeMs: 500, slip: 0.33 },
  1000: { maxDepth: 1, noise: 300, timeMs: 500, slip: 0.18 },
  1200: { maxDepth: 2, noise: 260, timeMs: 700, slip: 0.11 },
  1400: { maxDepth: 2, noise: 200, timeMs: 700, slip: 0.06 },
  1600: { maxDepth: 3, noise: 270, timeMs: 900, slip: 0.065 },
  1800: { maxDepth: 3, noise: 160, timeMs: 900, slip: 0.03 },
  2000: { maxDepth: 3, noise: 100, timeMs: 900, slip: 0.015 }
};
const SLIP = { maxDepth: 1, noise: 3000, timeMs: 500 };
const levelName = v => `about ${v}`;
const ELOS = Object.keys(LEVELS).map(Number);
const levelOf = k => ({ beginner: 600, casual: 1000, club: 1400, strong: 1800 })[k] || (LEVELS[k] ? +k : 1000); // older saves used names
const REPLY_MS = 1000; // the computer never answers faster than this
const SLIDE_MS = 500, OWN_SLIDE_MS = 300; // how long a piece takes to cross the board
const pause = ms => new Promise(r => setTimeout(r, ms));

const uciOf = m => name(m.from) + name(m.to) + (m.promo || '');
function fenOf(g) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let s = '', gap = 0;
    for (let f = 0; f < 8; f++) {
      const p = g.board[r * 16 + f];
      if (p) { s += (gap || '') + p; gap = 0; } else gap++;
    }
    rows.push(s + (gap || ''));
  }
  const c = [...'KQkq'].filter((_, i) => g.castling & (1 << i)).join('') || '-';
  return `${rows.join('/')} ${g.turn} ${c} ${g.ep >= 0 ? name(g.ep) : '-'} ${g.half} ${g.full}`;
}

// ---------- book ----------
const BOOK = OPENINGS.map(o => ({
  ...o,
  lines: o.lines.map(([label, text], i) => {
    const g = new Game(), plies = [];
    for (const { san, note } of parseLine(text)) {
      const m = g.fromSan(san);
      if (!m) break;
      plies.push({ san, note, key: g.key(), uci: uciOf(m) });
      g.make(m);
    }
    return { id: `${o.id}-${i}`, label, plan: PLANS[o.id]?.[i] || '', plies };
  })
}));
// One explanation per position and move. See talk.js for the order.
const WHY = new Map();
const OUTRO = {};
for (const o of BOOK) for (const l of o.lines) {
  const rows = TALK[l.id].split('\n');
  for (const p of l.plies) if (!WHY.has(p.key + p.san)) WHY.set(p.key + p.san, rows.shift());
  OUTRO[l.id] = rows.shift();
}
const whyOf = p => WHY.get(p.key + p.san) || '';
// A standard game: no opening chosen, so the computer may play any line in the book.
const FREE = { id: 'standard', name: 'Standard game', side: 'w', lines: BOOK.flatMap(o => o.lines) };
const openingById = id => id === FREE.id ? FREE : BOOK.find(o => o.id === id) || BOOK[0];
// Which opening a game turned into: the one that shares the most moves with it, once only one does.
const turnedInto = new Map();
function openingOf(sans) {
  const id = sans.join(' ');
  if (!turnedInto.has(id)) {
    const g = new Game(), keys = [];
    for (const san of sans.slice(0, 30)) { const m = g.fromSan(san); if (!m) break; keys.push(g.key() + g.san(m)); g.make(m); }
    const depth = BOOK.map(o => { const known = new Set(o.lines.flatMap(l => l.plies.map(x => x.key + x.san))); let n = 0; while (n < keys.length && known.has(keys[n])) n++; return n; });
    const most = Math.max(...depth), best = BOOK.filter((_, i) => depth[i] === most);
    turnedInto.set(id, most >= 2 && best.length === 1 ? best[0] : null);
  }
  return turnedInto.get(id);
}
const homeOpening = saved => saved.opening === FREE.id ? openingOf(saved.sans.split(' ')) : openingById(saved.opening);
// Every book move available in this position from the chosen lines.
function bookMoves(opening, lineIds, key) {
  const out = [];
  for (const line of opening.lines)
    if (lineIds.includes(line.id))
      for (const p of line.plies) if (p.key === key) out.push({ ...p, line });
  return out;
}

// ---------- saved data ----------
const local = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('bc-' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bc-' + k, JSON.stringify(v)); } catch {} }
};
const data = { progress: local.get('progress', {}), games: local.get('games', {}) };
let db = null;
const fresh = new Set(); // saved before the stored data arrived
const dbReady = (async () => {
  try {
    db = window.claude?.use ? await window.claude.use('db') : null;
    if (!db) return;
    for (const kind of ['progress', 'games']) {
      const snap = await db.collection(kind).get();
      for (const d of snap.docs) if (!fresh.has(`${kind}/${d.id}`)) data[kind][d.id] = { ...d.data() };
    }
    if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true })); // every script first
    if (!busy()) render();
  } catch (e) { console.warn('Saved data unavailable', e); db = null; }
})();
async function save(kind, id, value) {
  data[kind][id] = value;
  fresh.add(`${kind}/${id}`);
  local.set(kind, data[kind]);
  await dbReady;
  try { if (db) await db.doc(`${kind}/${id}`).set(value); }
  catch (e) { console.warn('Could not save', e); }
}

// ---------- shared state ----------
const settings = Object.assign({ tab: 'learn', opening: 'italian', level: 1000, side: 'w', free: true, freeSide: 'w', lines: {}, variation: {}, from: 0, surprise: false }, local.get('settings', {}));
settings.level = levelOf(settings.level);
if (settings.tab === 'practise') settings.tab = 'learn'; // older versions had these tabs
if (settings.tab === 'patterns') settings.tab = 'puzzles';
settings.surprise = false; // chosen afresh for each game, never carried over
const saveSettings = () => local.set('settings', settings);
const chosenLines = o => {
  if (o === FREE) return o.lines.map(l => l.id);
  const ids = (settings.lines[o.id] || []).filter(id => o.lines.some(l => l.id === id));
  return ids.length ? ids : [current(o).id];
};
const current = o => o.lines[settings.variation[o.id]] || o.lines[0];
let flipped = false, selected = null, hintSquares = [], token = 0;
let view = { game: new Game(), last: null };
let learn = { ply: 0 };
let puzzle = null;
let play = null, review = null;
let onMove = null; // set by the screen that accepts moves
const busy = () => (settings.tab === 'play' && (play || showDuel())) || (settings.tab === 'review' && review) || (settings.tab === 'puzzles' && puzzle) || (settings.tab === 'draughts' && dr);

// ---------- board ----------
function drawBoard() {
  const g = view.game, el = $('board');
  const targets = selected === null || !onMove || view.blind ? [] : g.moves().filter(m => m.from === selected);
  const must = mustJump(g);
  el.innerHTML = '';
  for (let i = 0; i < 64; i++) {
    const n = flipped ? 63 - i : i, r = n >> 3, f = n & 7, s = r * 16 + f, p = view.blind ? null : g.board[s];
    const b = document.createElement('button');
    b.className = 'sq' + ((r + f) % 2 ? ' d' : '');
    if (view.last && (view.last.from === s || view.last.to === s)) b.classList.add('last');
    if (selected === s) b.classList.add('sel');
    if (hintSquares.includes(s)) b.classList.add('hint');
    if (p && p.toLowerCase() === 'k' && color(p) === g.turn && g.inCheck()) b.classList.add('check', ...(g.moves().length ? [] : ['mated']));
    if (targets.some(m => m.to === s)) b.classList.add('tgt', ...(p ? ['cap'] : []));
    if (view.marks?.includes(s)) b.classList.add('mark');
    if (must?.has(s) && selected !== s) b.classList.add('must');
    b.setAttribute('aria-label', (g.draughts ? ((r + f) % 2 ? `square ${Dr.fromCell(s) + 1}` : 'unused square') : name(s)) + (p ? ` ${color(p) === 'w' ? 'white' : 'black'} ${PIECE_NAMES[p.toLowerCase()]}` : ''));
    b.dataset.sq = s;
    if (p) b.innerHTML = pieceSvg(p);
    if (g.draughts) { if ((r + f) % 2) b.insertAdjacentHTML('beforeend', `<span class="coord r">${Dr.fromCell(s) + 1}</span>`); el.appendChild(b); continue; }
    if (i % 8 === 0) b.insertAdjacentHTML('beforeend', `<span class="coord r">${8 - r}</span>`);
    if (i >= 56) b.insertAdjacentHTML('beforeend', `<span class="coord f">${'abcdefgh'[f]}</span>`);
    el.appendChild(b);
  }
  el.classList.toggle('canmove', !!onMove);
  if (view.arrow) drawArrow(view.arrow);
  if (hintSquares.length && !view.blind) drawHint(...hintSquares);
  if (watch) markCaption();
  $('turnline').textContent = `${g.turn === 'w' ? 'White' : 'Black'} to move`;
}
// Plays the chosen move, asking first which piece a pawn becomes. False if the piece on `from` cannot go to `to`.
function tryMove(from, to, dropped = false) {
  const g = view.game, found = g.moves().filter(m => m.from === from && m.to === to);
  if (!found.length || !onMove) return false;
  selected = null;
  const go = m => { landed = dropped; onMove?.(m); landed = false; };
  if (found.length === 1) { go(found[0]); return true; }
  const box = $('promo');
  box.innerHTML = '';
  for (const m of found) {
    const b = document.createElement('button');
    b.innerHTML = pieceSvg(g.turn === 'w' ? m.promo.toUpperCase() : m.promo);
    b.setAttribute('aria-label', 'Promote to ' + PIECE_NAMES[m.promo]);
    b.onclick = () => { box.hidden = true; go(m); };
    box.appendChild(b);
  }
  box.hidden = false;
  return true;
}
const canLift = s => { const p = view.game.board[s]; return !!onMove && !!p && color(p) === view.game.turn; };
// Two ways to move, by finger or mouse: drag the piece, or tap it and then tap where it goes.
// Pointer events do the work. Inside another app (the Claude app on a phone, say) some of them can go missing, so a plain
// touch or click also counts as a tap, unless an earlier kind of event already dealt with the same tap.
let drag = null, landed = false, dealt = { rank: 0, at: 0 };
const firstToSee = rank => {
  const now = performance.now(), repeat = rank > dealt.rank && now - dealt.at < 700;
  if (!repeat) dealt = { rank, at: now };
  return !repeat;
};
const squareAt = e => {
  const r = $('board').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  if (x < 0 || y < 0 || x > 7 || y > 7) return null;
  return flipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
};
const cellOf = s => document.querySelector(`[data-sq="${s}"]`);
const tapSquare = s => {
  if (!onMove || (selected !== null && tryMove(selected, s))) return;
  selected = canLift(s) && selected !== s ? s : null;
  $('promo').hidden = true;
  drawBoard();
};
$('board').addEventListener('click', e => {
  const cell = e.target.closest('.sq');
  if (!cell || (e.detail !== 0 && !firstToSee(2))) return; // detail 0 is the keyboard
  drag = null;
  tapSquare(+cell.dataset.sq);
});
let touched = null;
$('board').addEventListener('touchstart', e => { const t = e.touches[0]; touched = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, s: squareAt(t) } : null; }, { passive: true });
$('board').addEventListener('touchend', e => {
  const a = touched, t = e.changedTouches[0];
  touched = null;
  if (!a || a.s === null || drag?.moving || Math.hypot(t.clientX - a.x, t.clientY - a.y) > 10 || !firstToSee(1)) return;
  drag = null;
  tapSquare(a.s);
});
$('board').addEventListener('pointerdown', e => {
  if (!onMove || !e.isPrimary || e.button) return;
  if (drag?.moving) { selected = null; drawBoard(); } // the last touch never ended, so forget it
  drag = null;
  const s = squareAt(e);
  if (s === null) return;
  drag = { id: e.pointerId, from: s, x: e.clientX, y: e.clientY, lift: canLift(s), moving: false, over: null, game: view.game };
  try { $('board').setPointerCapture(e.pointerId); } catch { /* the finger has already gone */ }
});
$('board').addEventListener('pointermove', e => {
  const d = drag;
  if (!d || e.pointerId !== d.id || !d.lift) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.moving) {
    if (Math.hypot(dx, dy) < 7) return;
    if (!canLift(d.from) || d.game !== view.game) { drag = null; return; }
    d.moving = true;
    selected = d.from;
    $('promo').hidden = true;
    drawBoard();
  }
  const cell = cellOf(d.from), svg = cell?.querySelector(':scope > svg');
  if (!svg) return;
  // Under a finger the piece is held a little higher and larger, so it can be seen.
  const touch = e.pointerType === 'touch', r = cell.getBoundingClientRect();
  cell.classList.add('lifted');
  svg.style.transform = `translate(${e.clientX - r.left - r.width / 2}px,${e.clientY - r.top - r.height / 2 - (touch ? r.height * 0.55 : 0)}px) scale(${touch ? 1.45 : 1.15})`;
  const over = squareAt(e);
  if (over !== d.over) { document.querySelector('.sq.over')?.classList.remove('over'); if (over !== null) cellOf(over).classList.add('over'); d.over = over; }
});
$('board').addEventListener('pointerup', e => {
  const d = drag;
  if (!d || e.pointerId !== d.id) return;
  drag = null;
  firstToSee(0);
  if (!d.moving) return tapSquare(d.from);
  const to = squareAt(e);
  if (d.game === view.game && to !== null && to !== d.from && tryMove(d.from, to, true)) { if (!$('promo').hidden) drawBoard(); return; }
  selected = null;
  drawBoard();
});
$('board').addEventListener('pointercancel', e => { if (drag?.id !== e.pointerId) return; const moving = drag.moving; drag = null; if (moving) { selected = null; drawBoard(); } });
$('flip').onclick = () => { flipped = !flipped; drawBoard(); };

function movesHtml(sans, current) {
  return '<div class="moves">' + sans.map((x, i) =>
    (i % 2 ? '' : `<span>${i / 2 + 1}.</span>`) + `<button data-ply="${i + 1}" class="${current === i + 1 ? 'on' : ''} t-${x.tag || ''}">${esc(x.san)}${x.mark || ''}</button>`).join('') + '</div>';
}
const puzzlesFor = line => PUZZLES.filter(p => `${p.opening}-${p.line}` === line.id);
const solved = p => !!data.progress['pz-' + p.id];
function status(line) {
  const pz = puzzlesFor(line), games = Object.values(data.games).filter(g => g.line === line.id).length;
  return [data.progress['lesson-' + line.id] ? 'Lesson done' : 'Lesson to do',
    pz.length ? `puzzles ${pz.filter(solved).length}/${pz.length}` : '',
    `${games} game${games === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
}
// Switching opening or variation drops whatever was set up for the old one.
function select(openingId, variation) {
  if (isLocked(openingId)) return askUnlock();
  settings.opening = openingId;
  const o = openingById(openingId);
  if (variation !== undefined) settings.variation[o.id] = variation;
  delete settings.lines[o.id];
  settings.side = o.side;
  settings.from = 0;
  learn = { ply: 0 };
  puzzle = null; hintSquares = []; token++; stopWatch();
  if (settings.tab === 'play') play = null;
  saveSettings();
  render();
}
// The move list is one line on the lesson page, so keep the current move in sight.
function showMove() {
  const list = document.querySelector('.fit .moves'), on = list?.querySelector('.on');
  if (list) list.scrollLeft = on ? on.offsetLeft - list.offsetLeft - list.clientWidth / 2 + on.offsetWidth / 2 : 0;
}
// ---------- lesson ----------
function renderLearn() {
  if (watch) return renderWatch();
  const o = openingById(settings.opening), line = current(o);
  const g = new Game();
  let last = null;
  for (let i = 0; i < learn.ply; i++) { last = g.fromSan(line.plies[i].san); g.make(last); }
  view = { game: g, last };
  flipped = o.side === 'b';
  onMove = null;
  const next = line.plies[learn.ply];
  const intro = `<b>The plan:</b> ${esc(line.plan)}`;
  const note = learn.ply ? `<b>${esc(line.plies[learn.ply - 1].san)}</b> ${esc(whyOf(line.plies[learn.ply - 1]))}` : intro;
  const button = (id, text) => `<button id="${id}">${text}</button>`;
  $('panel').innerHTML = `<button class="pickbar" id="pickline"><span><b>${esc(o.name)}</b><span>${esc(line.label)}${data.progress['lesson-' + line.id] ? ' · done' : ''}</span></span><i>Change</i></button>
    <div class="row steps">${learn.ply ? button('prev', 'Back') : button('watch', '▶ Watch')}<button id="next" class="${learn.ply ? 'primary' : ''}" ${next ? '' : 'disabled'}>${learn.ply ? 'Next move' : 'Step through'}</button></div>
    <div class="say" aria-live="polite">${note}${!next ? ` <b>What next:</b> ${esc(OUTRO[line.id])}` : ''}</div>
    ${movesHtml(line.plies, learn.ply)}
    <div class="row foot3">${learn.ply ? button('first', 'Start again') + button('watch', '▶ Watch') : button('story', 'Why play it?')}<button data-go="play" class="${next ? '' : 'primary'}">Play it</button></div>`;
  $('watch').classList.toggle('primary', !learn.ply);
  $('pickline').onclick = () => showPage('lines');
  if ($('story')) $('story').onclick = () => showPage('story');
  const go = n => {
    const forward = n === learn.ply + 1;
    learn.ply = Math.max(0, Math.min(line.plies.length, n));
    if (learn.ply === line.plies.length && !data.progress['lesson-' + line.id]) save('progress', 'lesson-' + line.id, { last: Date.now() });
    renderLearn(); drawBoard(); showMove();
    if (forward) slide();
  };
  document.querySelectorAll('[data-ply]').forEach(b => b.onclick = () => go(+b.dataset.ply));
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.dataset.go === 'play') openWith('play', settings.opening, settings.variation[settings.opening]); else openTab(b.dataset.go); });
  $('watch').onclick = () => startWatch(learn.ply && next ? learn.ply + 1 : 0);
  if ($('first')) $('first').onclick = () => go(0);
  if ($('prev')) $('prev').onclick = () => go(learn.ply - 1);
  $('next').onclick = () => go(learn.ply + 1);
}

// ---------- watch: the board plays the line while a voice explains it ----------
let watch = null;
const speech = window.speechSynthesis;
const hush = () => { narrator.stop(); narrator.turn = null; speech?.cancel(); window.AndroidVoice?.awake?.(false); };
const RATES = [0.8, 1, 1.25, 1.5];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function sayMove(g, m) {
  const who = g.turn === 'w' ? 'White' : 'Black', piece = PIECE_NAMES[m.piece.toLowerCase()];
  const san = g.san(m), end = san.endsWith('#') ? ', checkmate' : san.endsWith('+') ? ', check' : '';
  if (m.flag === 'castle') return `${who} castles ${m.to > m.from ? 'kingside' : 'queenside'}${end}.`;
  return `${who} plays ${piece} ${m.captured ? 'takes on' : 'to'} ${name(m.to)}${end}.`;
}
// Turn written moves such as ...Nf6 or Bxc4 into words, for the voice.
const spoken = text => text.replace(/\b\d+\.+(?=\S)/g, '').replace(/\.{3}/g, '').replace(/\bO-O-O\b/g, 'castling long').replace(/\bO-O\b/g, 'castling').replace(/\b([NBRQK])[a-h1-8]?(x?)([a-h][1-8])\+?/g, (_, p, x, sq) => `${PIECE_NAMES[p.toLowerCase()]} ${x ? 'takes ' : ''}${sq}`).replace(/\b[a-h]x([a-h][1-8])/g, 'pawn takes $1');
// Everything the walkthrough of one line says. If these words change, run make-voice.js again.
function stepsOf(o, line) {
  const g = new Game();
  const steps = [{ ply: 0, title: line.label, text: `${o.name}. ${spoken(line.label)}. ${STORY[o.id]} The plan in this line: ${spoken(line.plan)}` }, { ply: 0, title: 'The thinking behind it', text: DEEP[o.id] }];
  line.plies.forEach((p, i) => {
    const m = g.fromSan(p.san);
    steps.push({ ply: i + 1, title: `${(i >> 1) + 1}${i % 2 ? '...' : '.'} ${p.san}`, text: `${sayMove(g, m)} ${whyOf(p)}` });
    g.make(m);
  });
  steps.push({ ply: line.plies.length, title: 'What next', text: `That is the end of the line. ${OUTRO[line.id]}` });
  return steps;
}
function startWatch(ply = 0) {
  const o = openingById(settings.opening), line = current(o), steps = stepsOf(o, line);
  narrator.ready(o.id);
  watch = { o, line, steps, at: ply, part: 0, playing: true, run: 0, ended: false };
  flipped = o.side === 'b';
  render();
  playStep();
}
function stopWatch() {
  if (!watch) return;
  learn.ply = Math.min(watch.steps[watch.at].ply, watch.line.plies.length);
  watch.run = -1;
  watch = null;
  hush();
}
const sentences = text => text.match(/[^.!?]+[.!?]+\s*/g)?.map(x => x.trim()) || [text];
// A short name for a sentence, to find its recording.
const voiceKey = t => { let h = 0xcbf29ce484222325n; for (const c of t) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0))) * 0x100000001b3n); return h.toString(36); };
const pickVoice = () => {
  const v = (speech?.getVoices() || []).filter(x => /^en/i.test(x.lang));
  return v.find(x => /en[-_]GB/i.test(x.lang) && x.localService) || v.find(x => /en[-_]GB/i.test(x.lang)) || v.find(x => x.default) || v[0] || null;
};
// Speak one sentence, or hold its caption long enough to read. Always finishes, even if the voice fails.
function speak(text, done, recorded = true) {
  if (recorded && settings.voice !== false && narrator.has(watch.o.id, text)) {
    const w = watch, run = w.run;
    window.AndroidVoice?.awake?.(true);
    return narrator.play(w.o.id, text, settings.rate || 1, done, () => { if (watch === w && w.run === run) speak(text, done, false); });
  }
  const words = text.split(' ').length, rate = settings.rate || 1, voice = settings.voice === false ? null : pickVoice();
  let over = false, timer;
  const finish = () => { if (over) return; over = true; clearTimeout(timer); done(); };
  if (!voice) { timer = setTimeout(finish, Math.max(1400, words * 330) / rate); return; }
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice; u.lang = voice.lang; u.rate = rate;
  const began = Date.now();
  // If the voice errors, or a browser drops it without a sound, hold for reading time instead of racing ahead.
  u.onend = () => (Date.now() - began < words * 110 / rate ? u.onerror() : finish());
  u.onerror = () => {
    if (over) return; clearTimeout(timer); timer = setTimeout(finish, Math.max(0, Math.max(1400, words * 330) / rate - (Date.now() - began))); };
  timer = setTimeout(finish, (words * 700 + 4000) / rate);
  watch.utterance = u; // keep a reference, or some browsers drop the end event
  speech.speak(u);
}
function playStep() {
  const w = watch;
  if (!w || !w.playing) return;
  const run = ++w.run, parts = sentences(w.steps[w.at].text);
  hush();
  const next = i => {
    if (watch !== w || w.run !== run || !w.playing) return;
    if (i < parts.length) {
      w.part = i;
      markCaption();
      return speak(parts[i], () => next(i + 1));
    }
    if (w.at < w.steps.length - 1) { setTimeout(() => { if (watch === w && w.run === run && w.playing) { goStep(w.at + 1); } }, 450); return; }
    w.playing = false; w.ended = true;
    hush();
    if (!data.progress['lesson-' + w.line.id]) save('progress', 'lesson-' + w.line.id, { last: Date.now() });
    render();
  };
  next(0);
}
function goStep(n) {
  const w = watch, forward = n === w.at + 1;
  w.at = Math.max(0, Math.min(w.steps.length - 1, n));
  w.part = 0; w.ended = false; w.run++;
  hush();
  render();
  if (forward) slide();
  playStep();
}
// Outline any squares the current sentence talks about.
function markCaption() {
  const w = watch, parts = document.querySelectorAll('#caption span');
  parts.forEach((x, i) => x.classList.toggle('now', i === w.part));
  const box = $('caption'), at = parts[w.part];
  if (box && at) box.scrollTop = Math.max(0, at.offsetTop - box.offsetTop - 24);
  document.querySelectorAll('.sq.talk').forEach(x => x.classList.remove('talk'));
  for (const sq of parts[w.part]?.textContent.match(/\b[a-h][1-8]\b/g) || []) document.querySelector(`[data-sq="${square(sq)}"]`)?.classList.add('talk');
}
// The sound for the move just shown, chosen now but heard as the piece lands.
function moveSound(m) {
  const g = view.game;
  if (settings.tab === 'draughts') { if (dr.over && dr.mode === 'game') return dr.winner === null ? 'drawn' : dr.winner === dr.side ? 'won' : 'lost'; return m.captured ? 'capture' : 'move'; }
  const f = showDuel() && settings.tab === 'play' && duel;
  if (f) { if (f.over) return f.winner === null ? 'drawn' : f.winner === f.side ? 'won' : 'lost'; }
  else if (settings.tab === 'play' && play?.over && view.game === play.game) return play.winner === null ? 'drawn' : play.winner === play.side ? 'won' : 'lost';
  return g.inCheck() ? 'check' : m.captured ? 'capture' : m.flag === 'castle' ? 'castle' : 'move';
}
// Slide the piece that just moved from its old square. A captured piece stays until it is reached.
function slide(ms = SLIDE_MS) {
  if (landed) { landed = false; ms = 0; } // it was dragged there, so there is nothing to slide
  const m = view.last;
  if (page) return;
  if (m) { const heard = moveSound(m); setTimeout(() => sound(heard), reduced.matches ? 0 : ms * 0.85); }
  $('boardwrap').style.setProperty('--land', (!m || reduced.matches ? 0 : ms) + 'ms');
  if (!m || !ms || reduced.matches || view.blind) return;
  const cell = s => document.querySelector(`[data-sq="${s}"]`);
  const glide = (from, to) => {
    const el = cell(to), svg = el?.querySelector(':scope > svg');
    if (!svg?.animate) return;
    const a = cell(from).getBoundingClientRect(), b = el.getBoundingClientRect();
    el.style.zIndex = 3;
    svg.style.zIndex = 1;
    svg.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.45,.05,.25,1)' }).onfinish = () => { el.style.zIndex = ''; };
  };
  glide(m.from, m.to);
  if (m.flag === 'castle') glide(...(m.to > m.from ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1]));
  if (m.captured && m.flag !== 'ep') {
    const where = cell(m.overCell ?? m.to); // in draughts the piece taken stands on the square jumped over
    where.insertAdjacentHTML('afterbegin', `<span class="taken">${pieceSvg(m.captured)}</span>`);
    const gone = where.firstElementChild;
    gone.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: ms }).onfinish = () => gone.remove();
  }
}
const xy = s => { const r = s >> 4, f = s & 7; return flipped ? [7.5 - f, 7.5 - r] : [f + .5, r + .5]; };
// A hint in red: a ring round the piece to move and, once the move is given, a line to a dot where it goes.
function drawHint(from, to) {
  const [x1, y1] = xy(from), ring = `<circle class="ring" cx="${x1}" cy="${y1}" r=".45"/>`;
  let move = '';
  if (to !== undefined) {
    const [x2, y2] = xy(to), len = Math.hypot(x2 - x1, y2 - y1), at = d => [x1 + (x2 - x1) * d / len, y1 + (y2 - y1) * d / len], [ax, ay] = at(.45), [bx, by] = at(len - .2);
    move = `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}"/><circle class="dot" cx="${x2}" cy="${y2}" r=".2"/>`;
  }
  $('board').insertAdjacentHTML('beforeend', `<svg class="hintmark" viewBox="0 0 8 8" aria-hidden="true">${ring}${move}</svg>`);
}
function drawArrow(m) {
  const [x1, y1] = xy(m.from), [x2, y2] = xy(m.to), len = Math.hypot(x2 - x1, y2 - y1), k = (len - .3) / len;
  $('board').insertAdjacentHTML('beforeend', `<svg class="arrow" viewBox="0 0 8 8" aria-hidden="true"><defs><marker id="tip" viewBox="0 0 4 4" refX="1.500" refY="2" markerWidth="2.600" markerHeight="2.600" orient="auto"><path d="M0 0l4 2-4 2z"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" marker-end="url(#tip)"/></svg>`);
}
function renderWatch() {
  const w = watch, step = w.steps[w.at], g = new Game();
  let last = null;
  for (let i = 0; i < step.ply; i++) { last = g.fromSan(w.line.plies[i].san); g.make(last); }
  const isMove = w.at > 1 && w.at < w.steps.length - 1;
  view = { game: g, last: isMove ? last : null, arrow: isMove ? last : null };
  onMove = null;
  const rate = settings.rate || 1, voices = settings.voice !== false && (narrator.has(w.o.id, sentences(step.text)[0]) || pickVoice());
  $('panel').innerHTML = `<div class="bar"><i style="width:${w.at / (w.steps.length - 1) * 100}%"></i></div>
    <div class="row steps"><button id="prev" ${w.at ? '' : 'disabled'}>Back</button><button id="pause" class="primary">${w.ended ? 'Watch again' : w.playing ? 'Pause' : 'Play'}</button><button id="next" ${w.at < w.steps.length - 1 ? '' : 'disabled'}>Next</button></div>
    <h2>${esc(step.title)}</h2>
    <div class="say" id="caption">${sentences(step.text).map(x => `<span>${esc(x)}</span>`).join(' ')}</div>
    <div class="row"><button id="rate" aria-label="Speed">Speed ${rate}×</button><button id="voice">${settings.voice === false ? 'Voice off' : 'Voice on'}</button><button id="leave">Close</button></div>
    ${settings.voice !== false && !voices ? '<p class="muted">This device has no voice available here, so the captions play on their own.</p>' : ''}
    ${movesHtml(w.line.plies, step.ply)}
    ${w.ended ? '<div class="row"><button data-go="play">Play this opening</button></div>' : ''}`;
  $('prev').onclick = () => goStep(w.at - 1);
  $('next').onclick = () => goStep(w.at + 1);
  $('pause').onclick = () => {
    if (w.ended) { w.playing = true; return goStep(0); }
    w.playing = !w.playing;
    if (w.playing) { render(); playStep(); } else { w.run++; hush(); render(); }
  };
  $('rate').onclick = () => { settings.rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; saveSettings(); render(); playStep(); };
  $('voice').onclick = () => { settings.voice = settings.voice === false; saveSettings(); render(); playStep(); };
  $('leave').onclick = () => { stopWatch(); render(); };
  document.querySelectorAll('[data-ply]').forEach(b => b.onclick = () => goStep(+b.dataset.ply + 1));
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.dataset.go === 'play') openWith('play', settings.opening, settings.variation[settings.opening]); else openTab(b.dataset.go); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && watch?.playing) $('pause')?.click(); });
speech?.addEventListener?.('voiceschanged', () => {}); // asks the browser to load its voices

// ---------- puzzles ----------
// Mid-game positions, each just after a real mistake. They come in a mixed order from every opening, or from one if chosen.
// The patterns a puzzle can show, and what to look for.
const PATTERN_TIPS = {
  'Knight fork': 'One knight move attacks two bigger targets at once, often the king and a queen or rook. Look for squares a knight move away from both.',
  'Pawn fork': 'A pawn push attacks two pieces. Both are worth more than the pawn, so one is lost.',
  'Queen fork': 'The queen attacks two loose pieces, or checks and attacks. Look for undefended pieces first.',
  'Pin': 'A bishop or rook attacks a piece that cannot move without exposing the king behind it.',
  'Skewer': 'Like a pin in reverse: the big piece in front must move and the one behind falls.',
  'Discovered attack': 'One piece moves away and opens a line for the piece behind it. You get two threats in one move.',
  'Double check': 'Two pieces give check together, so the king has to move. Blocks and captures do not help.',
  'Back-rank mate': 'The king is shut in by its own pawns and a rook or queen lands on the last rank.',
  'Smothered mate': 'A knight mates a king that is boxed in by its own pieces.',
  'Loose piece': 'One of their pieces has nothing guarding it. Check every piece they moved, and every piece they stopped protecting.',
  'Checkmate': 'Their king has run out of squares. Look at every check, and count where the king could go.',
  'Mate in two': 'Look at every check first. One forcing move leaves no defence to the mate that follows.'
};
// Choosing a pattern also brings in the classic examples of it, which belong to no opening.
const puzzlePool = (from = settings.puzzleFrom, kind = settings.puzzleKind) => (kind ? [...PUZZLES, ...PATTERNS].filter(p => p.pattern === kind) : PUZZLES).filter(p => mayPlay(p) && (!from || p.opening === from));
// Forget a choice that has no puzzles, such as a smothered mate from an opening without one.
function checkPuzzleChoice() {
  if (!puzzlePool('', settings.puzzleKind).length) settings.puzzleKind = '';
  if (!puzzlePool().length) settings.puzzleKind = '';
  if (!puzzlePool().length) settings.puzzleFrom = '';
}
const fromStart = p => (p.moves ? replay(p.moves.split(' ')) : { game: new Game(p.fen), last: null });
function pickPuzzle(id) {
  checkPuzzleChoice();
  const pool = puzzlePool(), others = pool.filter(p => p.id !== puzzle?.p.id), fresh = others.filter(p => !solved(p));
  const from = fresh.length ? fresh : others.length ? others : pool;
  const p = pool.find(x => x.id === id) || from[Math.floor(Math.random() * from.length)];
  const start = fromStart(p), what = p.moves ? `Your opponent has just played ${p.moves.split(' ').pop()}, and it is a mistake. Find your best move.` : 'Find your best move.';
  puzzle = { p, ...start, step: 0, tries: 0, done: false, say: settings.puzzleKind ? `${settings.puzzleKind}. ${PATTERN_TIPS[settings.puzzleKind]}` : what, token: ++token };
  flipped = start.game.turn === 'b';
  hintSquares = [];
}
function startPuzzle(id) {
  pickPuzzle(id);
  render();
  slide(); // shows their mistake being played
}
// `steps` lists the whole solution: your move, their reply, your next move, and so on. Most have one move to find, some two or three.
const stepsFor = p => p.steps || [p.solution];
function solveMove(z, m) {
  const steps = z.steps ||= [...stepsFor(z.p)], san = z.game.san(m);
  const g = z.game, undo = g.make(m), mates = !g.moves().length && g.inCheck();
  g.undo(undo);
  if (mates && uciOf(m) !== steps[z.step]) steps.splice(z.step, 9, uciOf(m)); // any checkmate is a right answer
  if (uciOf(m) !== steps[z.step]) {
    if (z.step || !z.p.also?.includes(uciOf(m))) z.tries++;
    z.say = !z.step && z.p.also?.includes(uciOf(m)) ? `${san} is good, but there is something even better. Look again.` : `${san} is not the best here. Look at every check, capture and threat, then try again.`;
    return;
  }
  z.game.make(m);
  z.last = m;
  hintSquares = [];
  z.step++;
  if (z.step < steps.length) {
    // They answer, then there is another move to find.
    z.say = `${san} is right. Keep going…`;
    z.waiting = true;
    setTimeout(() => {
      if (puzzle !== z) return;
      const reply = z.game.moves().find(x => uciOf(x) === steps[z.step]), said = z.game.san(reply);
      z.game.make(reply);
      z.last = reply;
      z.step++;
      z.waiting = false;
      z.say = `They play ${said}. What now?`;
      if (page || settings.tab !== 'puzzles') return;
      render();
      slide();
    }, REPLY_MS);
    return;
  }
  const rest = z.p.follow.split(' ').slice(steps.length);
  z.say = `${z.tries ? 'Solved.' : 'Correct first time.'} ${z.game.moves().length ? rest.length ? `It could continue ${rest.join(' ')}.` : '' : `${san} ends it.`}`;
  z.done = true;
  save('progress', 'pz-' + z.p.id, { last: Date.now(), tries: z.tries });
}
function solveHint(z) {
  const m = z.game.moves().find(x => uciOf(x) === (z.steps || stepsFor(z.p))[z.step]);
  z.tries++;
  if (hintSquares.length === 1) { hintSquares = [m.from, m.to]; z.say = `The move is ${z.game.san(m)}. Play it on the board.`; }
  else { hintSquares = [m.from]; z.say = 'Use the piece ringed in red. Press Hint again to see where.'; }
}
const solving = z => (z.done || z.waiting ? null : m => { const right = z.step; solveMove(z, m); render(); if (z.step > right) slide(OWN_SLIDE_MS); });
function renderPuzzles() {
  if (!puzzle || !puzzlePool().includes(puzzle.p)) pickPuzzle();
  const z = puzzle, o = z.p.opening ? openingById(z.p.opening) : null, pool = puzzlePool(), mate = /mate/i.test(z.p.pattern || ''), n = Math.ceil((stepsFor(z.p).length - z.step) / 2);
  view = { game: z.game, last: z.last };
  onMove = solving(z);
  $('panel').innerHTML = `<div class="gamehead"><h2>${z.done ? 'Solved' : `${flipped ? 'Black' : 'White'} to play and ${mate ? 'mate' : 'win'}`}</h2><span class="muted">${pool.filter(solved).length} of ${pool.length} solved</span></div>
    <div class="row">${z.done ? '' : `<button id="hint" ${z.waiting ? 'disabled' : ''}>Hint</button>`}<button id="nextpz" class="${z.done ? 'primary' : ''}">Next puzzle</button>${z.done ? '<button id="retry">Try again</button>' + (o ? '<button id="playon">Play it out</button>' : '') : ''}</div>
    <div class="say" aria-live="polite">${esc(z.say)}</div>
    <p class="muted status">${z.done ? `${z.p.pattern ? `Pattern: ${z.p.pattern.toLowerCase()}. ` : ''}${o ? `From the ${esc(o.name)}, move ${(z.p.moves.split(' ').length >> 1) + 1}.` : ''}` : `${n > 1 ? `${n} moves to find.` : 'One move to find.'}`}</p>
    <button class="pickbar" id="pzfilter"><span><b>${settings.puzzleKind || 'All kinds'}</b><span>${settings.puzzleFrom ? `From the ${esc(openingById(settings.puzzleFrom).name)}` : 'From every opening'}</span></span><i>Change</i></button>${owned ? '' : `<button id="morepz">${LOCK} Unlock all ${PUZZLES.length + PATTERNS.length} puzzles</button>`}`;
  if ($('morepz')) $('morepz').onclick = askUnlock;
  $('nextpz').onclick = () => startPuzzle();
  $('pzfilter').onclick = () => showPage('filter');
  if ($('retry')) $('retry').onclick = () => startPuzzle(z.p.id);
  if ($('playon')) $('playon').onclick = () => {
    const sans = z.p.moves.split(' '), g = fromStart(z.p).game;
    for (const u of z.steps) { const m = g.moves().find(x => uciOf(x) === u); sans.push(g.san(m)); g.make(m); }
    settings.tab = 'play';
    startGame(o, o.side, sans);
  };
  if ($('hint')) $('hint').onclick = () => { solveHint(z); render(); };
}

// ---------- play ----------
const replay = (sans, fen, Kind = Game) => {
  const g = new Kind(fen), keys = [g.key()];
  let last = null;
  for (const san of sans) { last = g.fromSan(san); g.make(last); keys.push(g.key()); }
  return { game: g, keys, last };
};
function startGame(o, side, sans = [], extra = {}) {
  duelOpen = false;
  play = { o, side, start: sans.length, rated: sans.every((san, i) => o.lines.some(l => l.plies[i]?.san === san)), undone: 0, banner: false, line: o === FREE ? null : current(o).id, level: settings.level, low: Infinity, judged: new Map(), evals: new Map(), judging: false, lines: chosenLines(o), surprise: o !== FREE && settings.surprise, trap: false, inBook: true, sans: [...sans], ...replay(sans), over: null, say: o === FREE ? 'Standard game. The computer can play any opening.' : `${o.name}. The opponent follows your chosen lines.`, hints: 0, thinking: false, token: ++token, id: 'g' + Date.now(), ...extra };
  if (play.script) play.say = 'Same game, same moves. Change one of yours whenever you like.';
  settings.surprise = false;
  flipped = side === 'b';
  hintSquares = []; selected = null;
  saveSettings();
  render();
  opponentTurn();
  judge(play);
}
const saveCurrent = p => local.set('current', p.over ? null : { start: p.start, rated: p.rated, undone: p.undone, line: p.line, opening: p.o.id, side: p.side, level: p.level, low: p.low, lines: p.lines, sans: p.sans, id: p.id, hints: p.hints, script: p.script, scriptDate: p.scriptDate });
// Replaying a finished game: the computer repeats its old moves for as long as you repeat yours.
const sameSoFar = p => !!p.script && p.sans.every((san, i) => p.script[i] === san);
function replayGame(id) {
  const g = data.games[id];
  if (!g) return;
  const o = openingById(g.opening), at = o.lines.findIndex(l => l.id === g.line);
  settings.free = o === FREE;
  if (!settings.free) settings.opening = o.id;
  if (at >= 0 && !settings.free) settings.variation[o.id] = at;
  delete settings.lines[o.id];
  settings.surprise = false;
  settings.level = levelOf(g.level);
  settings.tab = 'play';
  review = null;
  startGame(o, g.side, [], { script: g.sans.split(' '), scriptDate: g.date });
}
function replayStatus(p) {
  const when = new Date(p.scriptDate).toLocaleDateString();
  if (sameSoFar(p)) {
    const next = p.script[p.sans.length];
    if (!next) return '<p class="line">That is the end of the old game. You are on your own from here.</p>';
    return `<p class="line on">Replaying your game from ${when}, move ${(p.sans.length >> 1) + 1} of ${Math.ceil(p.script.length / 2)}. Play the same moves and the computer repeats its own, so you can practise reaching this position.${p.game.turn === p.side ? ` Last time you played <b>${esc(next)}</b>.` : ''}</p>`;
  }
  const i = p.sans.findIndex((san, k) => p.script[k] !== san);
  return `<p class="line">You changed the game on move ${(i >> 1) + 1}: <b>${esc(p.sans[i])}</b>${p.script[i] ? ` instead of <b>${esc(p.script[i])}</b>` : ''}. The computer now chooses its own moves. Take back to return to the old game.</p>`;
}
function record(m) {
  const p = play;
  p.sans.push(p.game.san(m));
  p.game.make(m);
  p.keys.push(p.game.key());
  p.last = m;
  p.token = ++token;
  hintSquares = [];
  const r = p.game.result(p.keys);
  judge(p);
  if (r) finishGame(r.winner ? `${r.reason}. ${r.winner === p.side ? 'You win.' : 'The computer wins.'}` : `Draw: ${r.reason.toLowerCase()}.`, r.winner);
  saveCurrent(p);
}
function finishGame(text, winner) {
  const p = play;
  p.over = text; p.say = text; p.thinking = false; p.mate = /^Checkmate/.test(text); p.winner = winner; p.banner = true;
  const change = rateGame(p, winner); p.token = ++token;
  local.set('current', null);
  save('games', p.id, { date: Date.now(), line: p.line, opening: p.o.id, side: p.side, start: p.start, level: ratedLevel(p), sans: p.sans.join(' '), result: winner === null ? 'Draw' : winner === p.side ? 'Won' : 'Lost', hints: p.hints, note: '', rating: '', ...(p.script ? { replay: true } : {}), ...(change ? { elo: change.after, change: change.after - change.before } : {}) });
  judge(p);
}
// Your rating: standard Elo against the level you chose. Bigger steps for the first ten games.
// If you change the strength during a game, the weakest level that made its own moves counts.
const ratedLevel = p => p.low < Infinity ? p.low : levelOf(p.level);
const myRating = () => data.progress.rating || { elo: 1000, games: 0 };
function rateGame(p, winner) {
  const own = Math.floor((p.sans.length - p.start) / 2);
  p.unrated = p.script ? 'it was a replay' : !p.rated ? 'it started from a puzzle or a position outside the opening' : p.undone ? 'you took a move back' : own < 5 ? 'it was too short' : '';
  if (p.unrated) return null;
  const r = myRating(), score = winner === null ? 0.5 : winner === p.side ? 1 : 0;
  const expected = 1 / (1 + 10 ** ((ratedLevel(p) - r.elo) / 400));
  const after = Math.max(100, Math.round(r.elo + (r.games < 10 ? 40 : 20) * (score - expected)));
  save('progress', 'rating', { elo: after, games: r.games + 1, last: Date.now() });
  return p.change = { before: r.elo, after };
}
function endBanner(p) {
  const kind = p.winner === null ? 'draw' : p.winner === p.side ? 'won' : 'lost';
  const c = p.change, d = c && c.after - c.before;
  return `<div id="ending" class="${kind}" role="status"><strong>${p.mate ? 'Checkmate' : kind === 'draw' ? 'Draw' : 'Game over'}</strong>
    <span>${kind === 'won' ? 'You win!' : kind === 'lost' ? 'The computer wins' : esc(p.over.replace(/^Draw: /, ''))}</span>
    <span class="small">${c ? `Rating ${d >= 0 ? 'up' : 'down'} ${Math.abs(d)}, now ${c.after}` : `Not rated: ${esc(p.unrated)}.`}</span>
    <span class="small live">${liveText(p)}</span>
    <div class="row"><button id="endreview">See how I played</button><button id="endreplay">Replay this game</button><button id="endagain">New game</button><button id="endclose">Look at the board</button></div></div>`;
}
async function opponentTurn() {
  const p = play;
  if (!p || showDuel() || p.over || p.thinking || p.game.turn === p.side) return;
  p.thinking = true;
  const mine = p.token, began = Date.now();
  render();
  // Ticked lines first; if you steered into another line of this opening, follow that one.
  const ticked = bookMoves(p.o, p.lines, p.game.key());
  const options = ticked.length ? ticked : bookMoves(p.o, p.o.lines.map(l => l.id), p.game.key());
  let move;
  // Once per game, leave the book with a move that can be punished. Never before the opening is
  // on the board (four moves each), and at the last chance if it has not happened yet.
  const lastChance = !options.some(x => x.line.plies.findIndex(y => y.key === p.game.key()) + 2 < x.line.plies.length);
  const spring = options.length && p.surprise && p.sans.length >= 8 && (lastChance || Math.random() < 0.3);
  const again = sameSoFar(p) && p.script[p.sans.length];
  if (again) move = p.game.fromSan(again);
  else if (spring) {
    const r = await think(fenOf(p.game), { maxDepth: 3, timeMs: 1500, avoid: options.map(x => x.uci) });
    move = p.game.moves().find(m => uciOf(m) === r.uci);
  } else if (options.length) {
    const pick = options[Math.floor(Math.random() * options.length)];
    move = p.game.fromSan(pick.san);
  } else {
    p.low = Math.min(p.low, levelOf(p.level));
    // No careless moves in the first few replies after the known ones, so the opening does not fall apart.
    const level = LEVELS[levelOf(p.level)], careless = p.sans.length - knownPlies(p) >= 6 && Math.random() < level.slip;
    const r = await think(fenOf(p.game), { ...(careless ? SLIP : level), history: p.keys });
    move = p.game.moves().find(m => uciOf(m) === r.uci);
  }
  await pause(REPLY_MS - (Date.now() - began));
  if (play !== p || p.token !== mine) return;
  p.thinking = false;
  const movedSan = p.game.san(move);
  record(move);
  if (spring && !again && !p.over) { p.surprise = false; p.trap = true; p.inBook = false; p.say = `${movedSan} is not in your lines. Work out what is wrong with it.`; }
  if (!p.over && !again && !options.length && p.inBook) { p.inBook = false; p.say = 'End of the book line. You are both on your own now.'; }
  render();
  if (settings.tab === 'play' && !showDuel()) slide();
}
function playMove(m) {
  const p = play, options = bookMoves(p.o, p.lines, p.game.key());
  if (options.length) {
    const hit = options.find(x => x.uci === uciOf(m));
    if (hit) p.say = `Book: ${hit.san}. ${whyOf(hit)}`;
    else {
      p.inBook = false;
      const elsewhere = bookMoves(p.o, p.o.lines.map(l => l.id), p.game.key()).find(x => x.uci === uciOf(m));
      p.say = elsewhere ? `That is the ${elsewhere.line.label} line, which you did not tick.` : '';
    }
  } else p.say = '';
  if (p.trap) return judgeReply(m);
  record(m);
  render();
  opponentTurn();
  slide(OWN_SLIDE_MS);
}
// Grade your answer to a surprise move before the game goes on.
async function judgeReply(m) {
  const p = play, before = new Game(fenOf(p.game)), mineSan = p.game.san(m);
  p.trap = false;
  record(m);
  if (p.over) { render(); return slide(OWN_SLIDE_MS); }
  const mine = p.token;
  p.thinking = true;
  p.say = `Checking ${mineSan}…`;
  render();
  slide(OWN_SLIDE_MS);
  const best = await think(fenOf(before), { maxDepth: 20, timeMs: 1200 });
  const after = await think(fenOf(p.game), { maxDepth: 20, timeMs: 1200 });
  if (play !== p || p.token !== mine) return;
  const loss = best.score + after.score, bestMove = before.moves().find(x => uciOf(x) === best.uci);
  p.say = best.uci === uciOf(m) ? `${mineSan} is the best answer.` : loss < 60 ? `${mineSan} is a good answer. ${before.san(bestMove)} was also strong.` : `${mineSan} lets it go. ${before.san(bestMove)} was the way to punish it.`;
  p.thinking = false;
  render();
  opponentTurn();
}
const describe = (score, side, turn) => {
  const mine = turn === side ? score : -score;
  if (Math.abs(score) > 90000) return mine > 0 ? 'You have a forced mate.' : 'You are getting mated.';
  const size = Math.abs(mine) < 50 ? 'About level' : `${mine > 0 ? 'You are' : 'The computer is'} ${Math.abs(mine) < 150 ? 'slightly better' : Math.abs(mine) < 350 ? 'clearly better' : 'winning'}`;
  return `${size} (${mine >= 0 ? '+' : ''}${(mine / 100).toFixed(1)} for you).`;
};
const HINT_WHY = {
  check: 'It gives check, so they have to answer it.', king: 'It points more of your pieces at their king.', threat: 'It threatens to win something.', take: 'It takes, and keeps the game sharp.', space: 'It pushes forward and gains space.', active: 'It is the most active of the sound moves here.',
  castle: 'It gets your king safe and brings a rook into play.', queens: 'It takes the queens off, which calms the game down.', cover: 'It deals with what they were threatening.', develop: 'It brings another piece into the game.', guard: 'It keeps their pieces away from your king.', calm: 'It gives them the least to attack.',
  outpost: 'The knight gets a home that no pawn can chase it from.', file: 'The plan: put your rook on the open file and use it to get into their position.', seventh: 'The plan: a rook on the seventh rank attacks their pawns and traps their king.',
  passed: 'The plan: push the passed pawn, because someone has to stop it.', behind: 'The plan: put the rook behind your passed pawn and push it home.', block: 'The plan: stop their passed pawn, then win it.', weak: 'The plan: their pawn has no neighbour to protect it, so attack it and tie them down.',
  kingwalk: 'The plan: with few pieces left, the king is a fighter, so walk it to the centre.', trade: 'The plan: you are ahead, so swap pieces and win the simple ending.', centre: 'The plan: take the centre, so your pieces have more room than theirs.', improve: 'There is no big target yet, so improve your position and wait for one.'
};
const HINT_NAMES = { best: 'Best move', aggressive: 'Aggressive', positional: 'Positional' };
const HINT_ROOM = { best: 1, aggressive: 90, positional: 50 }; // how much of a pawn, in hundredths, each style may give up
// The master game that went down this line, as long as it was still following it at this move.
function masterGame(line, sans) {
  const g = GAMES[line.id];
  if (!g || g[0] <= sans.length || !sans.every((san, i) => line.plies[i]?.san === san)) return '';
  const [, w, b, year, won] = g;
  return `\nReal game: ${w} played ${b} this way in ${year}. ${won ? `${won === 'w' ? w : b} won.` : 'It was drawn.'}`;
}
// Several examples for the commonest advice, taken in turn as the game goes on.
const classicFor = (why, ply) => { const c = [].concat(CLASSICS[why]); return c[(ply >> 1) % c.length]; };
// A sound move in the style you asked for. While the opening is known it stays with moves from the lessons.
// Hint opens three small branches: which kind of move would you like? They close once you choose or the game moves on.
const asking = p => !!onMove && p.asking === p.token;
const HINT_TREE = `<ul class="branches" aria-label="Kind of hint">${[['best', 'Suggested', 'the best move'], ['aggressive', 'Aggressive', 'go on the attack'], ['positional', 'Positional', 'build a stronger position']].map(([k, name, what]) => `<li><button data-style="${k}"><b>${name}</b> ${what}</button></li>`).join('')}</ul>`;
async function giveHint(style) {
  const p = play, mine = p.token;
  if (!onMove) return;
  p.asking = null;
  const all = bookMoves(p.o, p.o.lines.map(l => l.id), p.game.key()), chosen = all.filter(b => p.lines.includes(b.line.id));
  const book = style === 'best' && chosen.length ? chosen : all, known = [...new Set(book.map(b => b.uci))];
  p.say = 'Looking…';
  hintSquares = [];
  render();
  let uci = known[0], r = null;
  if (style === 'best' ? !known.length : known.length !== 1) {
    r = await think(fenOf(p.game), { maxDepth: 20, timeMs: 1500, history: p.keys, style, only: known.length ? known : null, margin: known.length ? 200 : HINT_ROOM[style] });
    if (play !== p || p.token !== mine) return;
    uci = r.uci;
  }
  const m = p.game.moves().find(x => uciOf(x) === uci), san = p.game.san(m);
  if (settings.tab === 'play') hintSquares = [m.from, m.to];
  if (known.length) {
    const here = book.filter(x => x.uci === uci), b = here.find(x => p.lines.includes(x.line.id) && masterGame(x.line, p.sans)) || here.find(x => masterGame(x.line, p.sans)) || here[0];
    const plan = style === 'positional' && b.line.plan ? ` The plan: ${b.line.plan}` : '';
    p.say = (style === 'best' ? `Book move: ${san}.` : known.length === 1 ? `${san}. It is the only lesson move here, so every hint gives it.` : `${HINT_NAMES[style]}: ${san}, from the lesson "${b.line.label}".`) + ` ${whyOf(b)}${plan}${masterGame(b.line, p.sans)}`;
  } else {
    const cost = r.cost >= 30 ? ` It gives up about ${(r.cost / 100).toFixed(1)} of a pawn compared with the best move.` : style !== 'best' && !r.cost ? ' It is also the best move here.' : '';
    p.say = `${HINT_NAMES[style]}: ${san}. ${HINT_WHY[r.why]}${style === 'best' ? ` ${describe(r.score, p.side, p.game.turn)}` : cost}\nClassic example: ${classicFor(r.why, p.sans.length)}`;
  }
  p.hints++;
  render();
}
async function howAmI() {
  const p = play, mine = p.token;
  if (!onMove) return;
  p.say = 'Looking…';
  render();
  const r = await think(fenOf(p.game), { maxDepth: 20, timeMs: 1500, history: p.keys });
  if (play !== p || p.token !== mine) return;
  p.say = describe(r.score, p.side, p.game.turn);
  render();
}
const levelSlider = v => `<label class="field" for="level">Computer strength: <b id="elo">${levelName(v)}</b><input type="range" id="level" min="0" max="${ELOS.length - 1}" step="1" value="${ELOS.indexOf(v)}" aria-valuetext="${levelName(v)}"></label>`;
const strength = v => `<p class="strength">Computer strength: <b>${levelName(v)}</b> <button id="tosettings">Change</button></p>`;
function bindLevel(changed) {
  $('level').oninput = e => {
    settings.level = ELOS[e.target.value];
    $('elo').textContent = levelName(settings.level);
    e.target.setAttribute('aria-valuetext', levelName(settings.level));
    saveSettings();
    changed?.();
  };
}
function renderPlay() {
  if (showDuel()) return renderDuel();
  const p = play;
  if (!p) {
    view = { game: new Game(), last: null };
    onMove = null;
    $('panel').innerHTML = ''; // the setup page shows instead
    return;
  }
  view = { game: p.game, last: p.last };
  onMove = !p.over && !p.thinking && p.game.turn === p.side ? playMove : null;
  const off = onMove ? '' : 'disabled';
  // The buttons keep the same place all game: straight under the opening's name, above anything that changes length.
  const buttons = p.over
    ? '<div class="game over"><button class="primary" id="analyse">Analyse this game</button><button id="replay">Replay this game</button><button id="new">New game</button></div>'
    : `<div class="game"><button class="primary" id="hint" aria-expanded="${asking(p)}" ${off}>Hint</button><button id="back">Take back</button><button id="eval" ${off}>How am I doing?</button><button id="new">New game</button><button id="resign">End game</button></div>`;
  const sure = p.leaving && !p.over ? `<div class="sure" role="group" aria-label="Are you sure?"><p>${p.leaving === 'away' ? 'Leave this game? It is saved, so you can carry on from the home page.' : p.leaving === 'end' ? 'End this game? It counts as a loss.' : 'Leave this game and start a new one? This game will not be saved.'}</p><button id="sureyes">${p.leaving === 'away' ? 'Yes, leave' : p.leaving === 'end' ? 'Yes, end it' : 'Yes, new game'}</button><button id="stay">Keep playing</button></div>` : '';
  $('panel').innerHTML = `<div class="gamehead"><h2>${esc(p.o.name)}</h2><span class="muted">${p.over ? `Computer ${levelName(levelOf(p.level))} · ` : ''}${p.thinking ? 'Computer is thinking…' : p.over ? 'game over' : 'Your move'}</span></div>
    ${buttons}${sure}${!sure && asking(p) ? HINT_TREE : ''}
    <div class="gamemoves">${movesHtml(p.sans.map(san => ({ san })), p.sans.length)}</div><div class="say" aria-live="polite">${esc(p.say)}</div>
    ${p.script && !p.over ? replayStatus(p) : lineStatus(p)}<p id="effect" aria-live="polite">${effectText(p)}</p><p class="live">${liveText(p)}</p>
    ${p.over ? '' : strength(levelOf(p.level))}
    <div class="row later"><button id="flip2">Flip board</button></div>`;
  // Long games: keep the newest moves in view.
  const list = document.querySelector('.gamemoves .moves');
  if (list) list.scrollTop = list.scrollHeight;
  $('flip2').onclick = () => $('flip').click();
  if (!p.over) $('tosettings').onclick = () => showPage('settings');
  if (p.over && p.banner) {
    $('boardwrap').insertAdjacentHTML('beforeend', endBanner(p));
    if (p.mate) $('boardwrap').dataset.end = p.winner === p.side ? 'won' : 'lost';
    $('endclose').onclick = () => { p.banner = false; render(); };
    $('endagain').onclick = () => startGame(p.o, p.side, p.sans.slice(0, p.start));
    $('endreplay').onclick = () => replayGame(p.id);
    $('endreview').onclick = () => { p.banner = false; settings.tab = 'review'; analyse(p.id); };
  }
  const fresh = () => { play = null; token++; hintSquares = []; local.set('current', null); render(); };
  const leave = how => { p.asking = null; p.leaving = p.leaving === how ? null : how; render(); $('stay')?.focus(); document.querySelector('.sure')?.scrollIntoView({ block: 'nearest' }); };
  $('new').onclick = () => p.over || p.sans.length <= (p.start || 0) + 1 ? fresh() : leave('new');
  if (p.over) $('replay').onclick = () => replayGame(p.id);
  if (p.over) $('analyse').onclick = () => { settings.tab = 'review'; analyse(p.id); };
  else {
    $('hint').onclick = () => { p.leaving = null; p.asking = asking(p) ? null : p.token; render(); $('hint').focus(); document.querySelector('.branches')?.scrollIntoView({ block: 'nearest' }); };
    for (const b of document.querySelectorAll('[data-style]')) b.onclick = () => giveHint(b.dataset.style);
    $('eval').onclick = () => howAmI();
    $('resign').onclick = () => leave('end');
    if (sure) {
      $('stay').onclick = () => { p.leaving = null; render(); };
      $('sureyes').onclick = () => {
        if (p.leaving === 'away') { p.leaving = null; return showPage('home'); }
        if (p.leaving === 'new') return fresh();
        p.leaving = null;
        finishGame('You ended the game. Counted as a loss.', p.side === 'w' ? 'b' : 'w');
        render();
      };
    }
    const rewind = (n, say) => {
      p.sans.length = n;
      Object.assign(p, replay(p.sans), { token: ++token, thinking: false, trap: false, inBook: true, undone: p.undone + 1, say });
      saveCurrent(p);
      hintSquares = [];
      render();
      opponentTurn();
      judge(p);
    };
    // Drop back to your previous turn.
    $('back').onclick = () => {
      const n = p.sans.length - (p.game.turn === p.side ? 2 : 1);
      if (n >= 0) rewind(n, 'Taken back. Try something else.');
    };
    if ($('toline')) $('toline').onclick = () => {
      const { away } = openingTrack(p);
      rewind(away.ply, away.by === 'you' ? `Back on the line. Play ${away.book.san} here.` : 'Back on the line.');
    };
  }
}

// ---------- review ----------
const JUDGE = { maxDepth: 20, timeMs: 350 };
const lossOf = (best, after) => Math.max(0, Math.min(2000, best) - Math.min(2000, -after));
const tagFor = loss => loss >= 280 ? ['Blunder', '??'] : loss >= 140 ? ['Mistake', '?'] : loss >= 70 ? ['Inaccuracy', '?!'] : ['Good', ''];
const stageOf = (g, i) => {
  let big = 0;
  for (let s = 0; s < 128; s++) if (!(s & 0x88) && /[nbrq]/i.test(g.board[s] || '')) big++;
  return i < 20 ? 'opening' : big <= 6 ? 'endgame' : 'middlegame';
};
// An Elo-style estimate of how well one side played, from the average loss per own move. Null if there is too little to go on.
const ownMoves = (r, side) => r.moves.map((m, i) => ({ ...m, i })).filter(m => (m.i % 2 ? 'b' : 'w') === side && m.tag && m.tag !== 'Book');
function gameLevel(r, side, least = 8) {
  const own = ownMoves(r, side);
  if (own.length < least) return null;
  // Fitted to the same rated games. No single slip counts for more than three pawns.
  const loss = own.reduce((n, m) => n + Math.min(300, m.loss), 0) / own.length;
  return Math.max(400, Math.min(2200, Math.round((5160 - 970 * Math.log(Math.max(5, loss))) / 50) * 50));
}
// Your level so far in this game. Moves are judged one at a time in the background, and kept if you take back.
const judgedMoves = p => ({ moves: p.sans.map((_, i) => p.judged.get(p.sans.slice(0, i + 1).join(' ')) || {}) });
const withHints = n => n ? ` with ${n} hint${n === 1 ? '' : 's'}` : '';
function liveText(p) {
  const r = judgedMoves(p), n = ownMoves(r, p.side).length, level = gameLevel(r, p.side, 4);
  const now = level ? `${p.over ? 'You played like' : 'Playing like'} about <b>${level}</b>${withHints(p.hints)}${n < 8 ? ' <span class="muted">(early guess)</span>' : ''}` : p.judging ? 'Rating your moves…' : p.over ? 'Too few moves of your own to rate this game' : 'Your level appears after four moves of your own outside the opening';
  return p.change ? now : `${now} · your rating <b>${myRating().elo}</b>`;
}
// How closely a game has followed its line. One mark for each of your moves: on the chosen line, on another
// known line of the same opening, or off them all. `state` is where the game stands now.
function openingTrack(p) {
  const all = p.o.lines.map(l => l.id), g = new Game(), marks = [], mine = i => (i % 2 ? 'b' : 'w') === p.side;
  const pick = l => l.find(x => x.line.id === p.line) || l[0];
  let line = null, away = null, state = null, i = 0;
  for (; !state; i++) {
    const known = bookMoves(p.o, all, g.key()), chosen = known.filter(x => p.lines.includes(x.line.id)), best = chosen.length ? chosen : known;
    if (!known.length) { state = 'done'; break; }
    line = pick(best).line;
    if (chosen.length) away = null;
    if (i >= p.sans.length) { state = chosen.length ? 'on' : 'side'; break; }
    const m = g.fromSan(p.sans[i]), same = l => l.filter(x => x.uci === uciOf(m)), hit = same(chosen)[0] || same(known)[0];
    const turn = { by: mine(i) ? 'you' : 'computer', ply: i, move: (i >> 1) + 1, san: p.sans[i], book: pick(best) };
    if (!hit) { state = 'off'; away = turn; }
    else if (chosen.length && !same(chosen).length) away = turn;
    if (mine(i)) marks.push(!hit ? 'off' : p.lines.includes(hit.line.id) ? 'on' : 'side');
    g.make(m);
  }
  const total = Math.max(marks.length, line ? line.plies.filter((_, i) => mine(i)).length : 0);
  return { marks, total, state, away, line };
}
// The words that go with it, with the reason for the line move and a way back if you left.
function lineStatus(p) {
  if (p.over) return '';
  if (p.o === FREE) { const o = openingOf(p.sans); return o ? `<p class="line on">Opening: <b>${esc(o.name)}</b></p>` : ''; }
  const { state, away, line } = openingTrack(p);
  if (state === 'on') return `<p class="line on">On the line: <b>${esc(line.label)}</b></p>`;
  if (state === 'done') return '<p class="line">The lesson line is finished. The computer now plays its own moves.</p>';
  if (!away) return `<p class="line on">Another line of this opening: <b>${esc(line.label)}</b></p>`;
  const { by, move, san, book } = away, why = by === 'you' ? whyOf(book) : '', who = by === 'you' ? 'You' : 'The computer';
  const said = state === 'side'
    ? `${who} played <b>${esc(san)}</b> on move ${move}, which is another known line: ${esc(line.label)}. Your line goes <b>${esc(book.san)}</b>.`
    : `${who} left the line on move ${move} with <b>${esc(san)}</b>. The line move was <b>${esc(book.san)}</b>.`;
  return `<div class="line off"><p>${said}${why ? ' ' + esc(why) : ''}${state === 'off' ? ' The computer now plays its own moves.' : ''}</p><button id="toline">Go back to the line</button></div>`;
}
// The second bar under the board: a step for each of your moves in the line, filled as you play them.
function showTrack() {
  const p = play, box = $('track');
  box.hidden = settings.tab !== 'play' || !p || showDuel() || p.o === FREE;
  document.body.classList.toggle('tracked', !box.hidden);
  if (box.hidden) return;
  const { marks, total, state, away } = openingTrack(p), n = marks.filter(x => x !== 'off').length;
  $('trackbar').innerHTML = Array.from({ length: total }, (_, i) => `<i class="${marks[i] === 'side' ? 'alt' : marks[i] || ''}"></i>`).join('');
  $('tracktext').textContent = state === 'off' ? `${away.by === 'you' ? 'Left' : 'Computer left'} on move ${away.move}`
    : state === 'done' ? 'Line finished' : `${state === 'on' ? 'On the line' : 'Another line'}, ${n} of ${total}`;
}
const idAt = (p, n) => p.sans.slice(0, n).join(' ');
async function evalAt(p, game, id) {
  if (!p.evals.has(id)) {
    const r = await thinkAside(fenOf(game), JUDGE);
    p.evals.set(id, { ...r, white: game.turn === 'w' ? r.score : -r.score });
  }
  return p.evals.get(id);
}
// What your last judged move did to the game and to your level.
function effectText(p) {
  const last = p.sans.map((_, i) => i).filter(i => i >= p.start && (i % 2 ? 'b' : 'w') === p.side).pop(), j = last !== undefined && p.judged.get(idAt(p, last + 1));
  if (!j) return last === undefined ? 'Your moves are judged here as you play.' : 'Judging your move…';
  if (j.tag === 'Book') return `<b>${esc(j.san)}</b>: a lesson move`;
  const cost = j.loss >= 600 ? ', and it may decide the game' : j.loss >= 70 ? `, cost you about ${(j.loss / 100).toFixed(1)} pawns` : '';
  const now = gameLevel(judgedMoves(p), p.side), d = now && j.was ? now - j.was : 0;
  return `<b>${esc(j.san)}</b>: ${{ Best: 'the best move', Good: 'a good move', Inaccuracy: 'a small slip', Mistake: 'a mistake', Blunder: 'a blunder' }[j.tag]}${cost}${d ? ` · <b class="${d > 0 ? 'up' : 'down'}">Elo ${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</b>` : ''}`;
}
// The bar under the board: the fuller it is, the better you stand.
function showGauge() {
  const p = play, box = $('gauge');
  box.hidden = settings.tab !== 'play' || !p || showDuel();
  if (box.hidden) return;
  const e = p.evals.get(idAt(p, p.sans.length)) || (p.evals.size ? null : { white: 0 });
  if (!e && !p.mate) return; // keep the last reading until the new one is in
  const cp = p.mate ? (p.winner === p.side ? 1e5 : -1e5) : p.side === 'w' ? e.white : -e.white, big = Math.abs(cp) > 90000;
  const share = big ? (cp > 0 ? 100 : 0) : Math.min(97, Math.max(3, 100 / (1 + Math.exp(-0.004 * cp))));
  const size = Math.abs(cp) < 50 ? 'About level' : `${cp > 0 ? 'You are' : 'Computer is'} ${big ? 'about to mate' : Math.abs(cp) < 150 ? 'slightly better' : Math.abs(cp) < 350 ? 'clearly better' : 'winning'}`;
  $('gaugefill').style.width = share + '%';
  $('gaugetext').textContent = p.mate ? 'Checkmate' : big ? size : `${size} (${cp > 0 ? '+' : ''}${(cp / 100).toFixed(1)})`;
}
async function judge(p) {
  if (p.judging) return;
  p.judging = true;
  await null; // a resumed game fills in its details first
  const all = p.o.lines.map(l => l.id);
  while (play === p || p.over) {
    const i = p.sans.findIndex((_, i) => i >= p.start && (i % 2 ? 'b' : 'w') === p.side && !p.judged.has(p.sans.slice(0, i + 1).join(' ')));
    if (i < 0) {
      // Nothing of yours left to judge: read the board as it stands, which also prepares for your next move.
      const now = idAt(p, p.sans.length);
      if (p.over || p.evals.has(now)) break;
      await evalAt(p, replay(p.sans).game, now);
      showLive(p);
      continue;
    }
    const id = p.sans.slice(0, i + 1).join(' '), { game } = replay(p.sans.slice(0, i)), m = game.fromSan(p.sans[i]);
    if (bookMoves(p.o, all, game.key()).some(x => x.uci === uciOf(m))) { p.judged.set(id, { tag: 'Book', loss: 0, san: p.sans[i] }); continue; }
    const was = gameLevel(judgedMoves(p), p.side), best = await evalAt(p, game, idAt(p, i));
    const san = p.sans[i];
    game.make(m);
    const after = await evalAt(p, game, id), exact = uciOf(m) === best.uci, loss = exact ? 0 : Math.min(1000, lossOf(best.score, after.score));
    p.judged.set(id, { tag: exact ? 'Best' : tagFor(loss)[0], loss, san, was });
    showLive(p);
  }
  p.judging = false;
  const perf = p.over && gameLevel(judgedMoves(p), p.side);
  if (perf && data.games[p.id] && !data.games[p.id].perf) save('games', p.id, { ...data.games[p.id], perf });
  showLive(p);
}
function showLive(p) {
  if (play !== p || settings.tab !== 'play' || showDuel()) return;
  document.querySelectorAll('.live').forEach(el => { el.innerHTML = liveText(p); });
  if ($('effect')) $('effect').innerHTML = effectText(p);
  showGauge();
}
// Your last five judged games against the five before them.
function trend() {
  const levels = Object.values(data.games).filter(g => g.perf && !g.replay).sort((a, b) => b.date - a.date).map(g => g.perf);
  const avg = l => Math.round(l.reduce((n, x) => n + x, 0) / l.length / 10) * 10;
  if (!levels.length) return 'Play a full game and its level appears here.';
  const now = levels.slice(0, 5), then = levels.slice(5, 10);
  const text = `${now.length === 1 ? 'Your last game was' : `Your last ${now.length} games average`} about ${avg(now)}`;
  if (then.length < 3) return text + '.';
  const d = avg(now) - avg(then);
  return `${text}, ${Math.abs(d) < 30 ? 'about the same as' : d > 0 ? `up ${d} on` : `down ${-d} on`} the ${then.length} before.`;
}
// Who first left the opening while there was still a known move to play. Null if the line was followed to its end.
function leftOpening(saved) {
  if (saved.result === 'Imported' || saved.friend || !saved.sans || saved.opening === FREE.id) return null;
  const o = openingById(saved.opening), all = o.lines.map(l => l.id), g = new Game(), sans = saved.sans.split(' ');
  for (let i = 0; i < sans.length; i++) {
    const options = bookMoves(o, all, g.key()), m = g.fromSan(sans[i]);
    if (!m || !options.length) return null;
    if (!options.some(x => x.uci === uciOf(m))) return i < (saved.start || 0) ? null : { by: (i % 2 ? 'b' : 'w') === saved.side ? 'you' : 'computer', ply: i, move: (i >> 1) + 1, san: sans[i], book: options[0].san };
    g.make(m);
  }
  return null;
}
// How many moves from the start were known ones.
function knownPlies(p) {
  const all = p.o.lines.map(l => l.id), g = new Game();
  let n = 0;
  for (const san of p.sans) {
    const m = g.fromSan(san);
    if (!bookMoves(p.o, all, g.key()).some(x => x.uci === uciOf(m))) break;
    g.make(m); n++;
  }
  return n;
}
// Leaving in the first four moves means the game was not really this opening.
function gameTitle(saved) {
  if (saved.friend) return `You v ${saved.friend}${saved.fen ? ', pieces off' : ''}`;
  if (saved.opening === FREE.id) { const o = homeOpening(saved); return FREE.name + (o ? `: ${o.name}` : ''); }
  const l = leftOpening(saved), n = openingById(saved.opening).name;
  return l && l.ply < 8 ? `${n}, not followed (${l.by === 'you' ? 'you' : 'the computer'} left it on move ${l.move})` : n;
}
// The app's verdict on your play: an estimated level, your mistakes, and what to work on.
function report(r, saved) {
  const side = saved.side, own = ownMoves(r, side), level = gameLevel(r, side), left = leftOpening(saved);
  if (!own.length) return '<p class="muted">You only played known opening moves, so there is nothing to judge yet.</p>';
  const avg = l => l.reduce((n, m) => n + m.loss, 0) / l.length;
  const good = Math.round(100 * own.filter(m => m.loss < 70).length / own.length);
  const stages = ['opening', 'middlegame', 'endgame'].map(k => [k, own.filter(m => m.stage === k)]).filter(([, l]) => l.length >= 3).map(([k, l]) => [k, avg(l)]);
  const weak = [...stages].sort((a, b) => b[1] - a[1])[0];
  const wrong = own.filter(m => m.loss >= 140).sort((a, b) => b.loss - a.loss), worst = wrong.slice(0, 5).sort((a, b) => a.i - b.i);
  const tips = [], played = homeOpening(saved), home = played && !isLocked(played.id) ? played : null;
  if (left?.by === 'computer') tips.push(`The computer left the opening on move ${left.move} with ${esc(left.san)}. The line move was ${esc(left.book)}. That was not your doing, so do not judge your ${esc(openingById(saved.opening).name)} by this game.`);
  if (left?.by === 'you') tips.push(`You left the opening on move ${left.move} with ${esc(left.san)}. The line move was ${esc(left.book)}.${left.ply < 12 ? ' Watch the lesson again.' : ''}`);
  if (stages.length > 1 && weak[1] >= 40) tips.push(`Your weakest stage was the ${weak[0]}. ${{ opening: 'Take your time once the known moves run out.', middlegame: home ? `These come from positions this opening leads to:</li><li class="train"><button data-train="puzzles">${esc(home.name)} puzzles</button>` : 'These will help:</li><li class="train"><button data-train="puzzles">Puzzles</button>', endgame: 'Slow down once the queens are off, and bring your king into play.' }[weak[0]]}`);
  if (wrong.length >= 2) tips.push('Before each move, check what your opponent could take or check next. That catches most big mistakes.');
  if (!tips.length) tips.push(wrong.length ? 'Look at the mistake above and find the better move yourself.' : saved.friend ? 'No big mistakes. Well played.' : 'No big mistakes. Try a stronger computer next time.');
  const verdict = !wrong.length ? 'A clean game, with no serious mistakes.' : wrong.length === 1 ? 'One serious mistake. The rest held together.' : good >= 75 ? `Mostly sound, but ${wrong.length} serious mistakes cost you.` : `A rough game, with ${wrong.length} serious mistakes.`;
  return `<h3>How you played</h3><div class="report"><div><b>${level || '–'}</b><span class="muted">${level ? `estimated Elo this game${withHints(saved.hints)}` : 'too short for an Elo'}</span></div><div><b>${good}%</b><span class="muted">sound moves</span></div></div><p>${verdict}</p>
    ${worst.length ? `<h3>${wrong.length > worst.length ? 'Your biggest mistakes' : 'Your mistakes'}</h3><ul>${worst.map(m => `<li><button data-ply="${m.i + 1}">${(m.i >> 1) + 1}${m.i % 2 ? '...' : '.'} ${esc(m.san)}</button> ${m.tag.toLowerCase()}${m.best ? `, better was ${esc(m.best)}` : ''}</li>`).join('')}</ul>` : ''}
    <h3>Where to improve</h3><ul>${tips.map(t => `<li>${t}</li>`).join('')}</ul>`;
}
async function analyse(id) {
  const saved = data.games[id];
  if (!saved) return;
  const sans = saved.sans ? saved.sans.split(' ') : [];
  const r = review = { id, sans, moves: sans.map(san => ({ san })), ply: 0, done: 0, token: ++token };
  flipped = saved.side === 'b';
  hintSquares = [];
  render();
  const g = new Game(saved.fen), o = openingById(saved.opening), all = o.lines.map(l => l.id);
  let before = await think(fenOf(g), JUDGE);
  for (let i = 0; i < sans.length; i++) {
    const m = g.fromSan(sans[i]), book = bookMoves(o, all, g.key()).some(x => x.uci === uciOf(m));
    const best = g.moves().find(x => uciOf(x) === before.uci), bestSan = best && g.san(best), bestScore = before.score;
    g.make(m);
    const after = await think(fenOf(g), JUDGE);
    if (review !== r) return;
    const loss = lossOf(bestScore, after.score);
    const [tag, mark] = book ? ['Book', ''] : uciOf(m) === before.uci ? ['Best', ''] : tagFor(loss);
    r.moves[i] = { san: sans[i], tag, mark, loss: Math.min(loss, 1000), stage: stageOf(g, i), best: bestSan, bestUci: before.uci, score: i % 2 ? after.score : -after.score };
    before = after;
    r.done = i + 1;
    if (settings.tab === 'review' && r.done < sans.length) render();
  }
  const perf = gameLevel(r, saved.side);
  if (perf && data.games[id]) save('games', id, { ...data.games[id], perf });
  if (settings.tab === 'review') render();
}
function renderReview() {
  const r = review;
  onMove = null;
  if (!r) {
    view = { game: new Game(), last: null };
    $('panel').innerHTML = ''; // the progress page shows instead
    return;
  }
  const saved = data.games[r.id], at = r.ply ? r.moves[r.ply - 1] : null;
  const shown = replay(r.sans.slice(0, r.ply), saved.fen);
  view = { game: shown.game, last: shown.last };
  hintSquares = [];
  let say = 'Click a move, or use your arrow keys.';
  if (at?.tag) {
    say = `${at.san}: ${at.tag}.`;
    if (!['Best', 'Book'].includes(at.tag) && at.best) say += ` The computer preferred ${at.best}.`;
    say += Math.abs(at.score) > 90000 ? ' There is a forced mate.' : ` Evaluation ${(at.score / 100).toFixed(1)} (plus favours White).`;
    // For a weak move, show the better one from the position before it.
    if (['Inaccuracy', 'Mistake', 'Blunder'].includes(at.tag)) {
      const prev = replay(r.sans.slice(0, r.ply - 1), saved.fen), m = prev.game.moves().find(x => uciOf(x) === at.bestUci);
      if (m) { view = { game: prev.game, last: null }; hintSquares = [m.from, m.to]; say += ' The board shows the position before it, with the better move in red.'; }
    }
  }
  const mine = r.moves.filter((m, i) => (i % 2 ? 'b' : 'w') === saved.side);
  const count = t => mine.filter(m => m.tag === t).length;
  const note = $('note'), draft = note && note.dataset.game === r.id ? note.value : saved.note;
  const typing = document.activeElement === note;
  $('panel').innerHTML = `<h2>${esc(gameTitle(saved))} · ${esc(saved.result)}</h2>
    ${r.done === r.sans.length ? report(r, saved) : ''}
    <div class="muted">${r.done < r.sans.length ? `Analysing move ${r.done + 1} of ${r.sans.length}…` : `Your moves: ${count('Inaccuracy')} inaccuracies, ${count('Mistake')} mistakes, ${count('Blunder')} blunders. Hints used: ${saved.hints}.`}</div>
    <div class="say" aria-live="polite">${esc(say)}</div>${movesHtml(r.moves, r.ply)}
    <div class="row"><button id="prev">Back</button><button id="next">Next</button><button id="close">All games</button></div>
    ${saved.fen ? '' : `<div class="row"><button id="replay" class="primary">Replay this game</button></div><p class="muted">The computer repeats its moves for as long as you repeat yours, so you can practise getting to the same position. Change a move and it plays on by itself.</p>`}
    <h3>Your notes</h3>
    <textarea id="note" data-game="${esc(r.id)}" aria-label="Your notes" placeholder="What to work on next time">${esc(draft)}</textarea>`;
  if (typing) $('note').focus();
  document.querySelectorAll('[data-ply]').forEach(b => b.onclick = () => { r.ply = +b.dataset.ply; render(); });
  document.querySelectorAll('#panel li [data-ply]').forEach(b => b.addEventListener('click', () => $('boardwrap').scrollIntoView()));
  $('prev').onclick = () => { r.ply = Math.max(0, r.ply - 1); render(); };
  $('next').onclick = () => { r.ply = Math.min(r.sans.length, r.ply + 1); render(); };
  if ($('replay')) $('replay').onclick = () => replayGame(r.id);
  document.querySelectorAll('[data-train]').forEach(b => b.onclick = () => {
    const played = homeOpening(saved), home = played && !isLocked(played.id) ? played : null, at = home ? home.lines.findIndex(l => l.id === saved.line) : -1, tab = b.dataset.train;
    if (home) select(home.id, at >= 0 ? at : undefined);
    puzzle = null;
    settings.puzzleKind = '';
    settings.puzzleFrom = home ? home.id : '';
    openTab(tab);
  });
  $('close').onclick = () => { review = null; hintSquares = []; showPage('progress', false); };
  $('note').onchange = e => save('games', r.id, { ...data.games[r.id], note: e.target.value });
}
function importPgn() {
  const text = $('pgn').value.replace(/\[[^\]]*\]|\{[^}]*\}|;.*$/gm, ' ').replace(/\([^()]*\)/g, ' ');
  const tokens = text.replace(/\d+\.(\.\.)?/g, ' ').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*|\$\d+)$/.test(t));
  const g = new Game(), sans = [], keys = [];
  for (const t of tokens) {
    const m = g.fromSan(t);
    if (!m) { $('pgnerr').textContent = `Could not read move "${t}" (move ${Math.floor(sans.length / 2) + 1}).`; return; }
    keys.push(g.key()); sans.push(g.san(m)); g.make(m);
  }
  if (!sans.length) { $('pgnerr').textContent = 'Paste some moves first.'; return; }
  // Label the game with whichever opening shares the most positions with it.
  const overlap = o => keys.filter(k => bookMoves(o, o.lines.map(l => l.id), k).length).length;
  const opening = [...BOOK].sort((a, b) => overlap(b) - overlap(a))[0];
  const id = 'g' + Date.now();
  save('games', id, { date: Date.now(), opening: opening.id, side: pgnSide, level: 1400, sans: sans.join(' '), result: 'Imported', hints: 0, note: '', rating: '' });
  openGame(id);
}

// ---------- shell ----------
// Game and Progress have nothing to put on the board until a game is chosen, so they show a page instead.
const landing = () => settings.tab === 'draughts' && !dr ? 'draughts' : settings.tab === 'play' && !play && !showDuel() ? 'choose:play' : settings.tab === 'review' && !review ? 'progress' : null;
function render() {
  if (!page && landing()) return showPage(landing(), false);
  if (page === 'home' || (page === 'progress' && !$('pgn')?.value)) renderPage();
  const quick = settings.tab === 'draughts' ? dr.mode : '';
  document.body.classList.toggle('fit', settings.tab === 'learn' || settings.tab === 'puzzles' || quick === 'lesson' || quick === 'puzzle');
  document.body.classList.toggle('ingame', quick === 'game' || (settings.tab === 'play' && (!!play || showDuel())));
  document.body.classList.toggle('dr', isDraughts());
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === settings.tab));
  document.querySelectorAll('#dtabs button').forEach(b => b.classList.toggle('on', b.dataset.dr === ({ lesson: 'lessons', puzzle: 'puzzles', game: 'play' }[quick] || 'friend')));
  selected = null;
  $('promo').hidden = true;
  $('ending')?.remove();
  delete $('boardwrap').dataset.end;
  ({ learn: renderLearn, puzzles: renderPuzzles, play: renderPlay, review: renderReview, draughts: renderDraughts })[settings.tab]();
  drawBoard();
  showMove();
  showGauge();
  showTrack();
  showAds();
  showAsk();
}
function openTab(tab) {
  stopWatch();
  if (!page && tab === 'play' && !play && !showDuel()) return showPage('choose:play');
  if (!page && tab === 'review' && !review) return showPage('progress');
  if (page) { page = null; trail = []; document.body.classList.remove('paged'); $('page').innerHTML = ''; scrollTo(0, 0); }
  keepToPlan();
  settings.tab = tab;
  hintSquares = [];
  saveSettings();
  const fresh = tab === 'puzzles' && !puzzle;
  render();
  if (fresh) slide();
  // Resume whichever side was waiting on the computer.
  if (tab === 'play') opponentTurn();
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => openTab(b.dataset.tab));
addEventListener('keydown', e => {
  if (page || $('menu').open || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const id = e.key === 'ArrowRight' ? 'next' : e.key === 'ArrowLeft' ? 'prev' : null;
  if (id && $(id)) { e.preventDefault(); $(id).click(); }
});
// home.js opens the home page.
// Installed as a home-screen app, this keeps it working offline. Not available inside a claude.ai page.

