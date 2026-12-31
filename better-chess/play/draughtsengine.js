// Draughts (English rules): the game itself and the computer player. Squares are 1 to 32 in the usual numbering, with Black at the top.
// Game has the same shape as the chess Game, so the board, dragging and friend games work for both. A jump is played one
// leg at a time: the turn stays with the same piece until it has no more to take.
function DraughtsLib() {
  const row = n => n >> 2, col = n => ((n >> 2) % 2 ? 0 : 1) + 2 * (n & 3);
  const at = (r, c) => (r < 0 || r > 7 || c < 0 || c > 7 || (r + c) % 2 === 0 ? -1 : r * 4 + (c >> 1));
  const WAYS = [[1, -1], [1, 1], [-1, -1], [-1, 1]]; // Black's men go down the first two, White's up the last two
  const NEXT = WAYS.map(([r, c]) => Array.from({ length: 32 }, (_, n) => at(row(n) + r, col(n) + c)));
  const LEAP = WAYS.map(([r, c]) => Array.from({ length: 32 }, (_, n) => at(row(n) + 2 * r, col(n) + 2 * c)));
  // Pieces: 1 a black man, 2 a black king, -1 and -2 the same for White. Side: 1 Black, -1 White.
  const first = p => (p === -1 ? 2 : 0), last = p => (p === 1 ? 2 : 4);
  const crowns = (p, n) => (p === 1 && n > 27) || (p === -1 && n < 4);

  function captures(b, side, only = -1) {
    const out = [];
    for (let n = 0; n < 32; n++) {
      const p = b[n];
      if (p * side <= 0 || (only >= 0 && n !== only)) continue;
      b[n] = 0;
      const go = (from, path, caps) => {
        let more = false;
        for (let d = first(p); d < last(p); d++) {
          const over = NEXT[d][from], to = LEAP[d][from];
          if (to < 0 || b[to] || b[over] * side >= 0) continue;
          more = true;
          const taken = b[over]; b[over] = 0;
          if (crowns(p, to)) out.push({ path: [...path, to], caps: [...caps, over] });
          else go(to, [...path, to], [...caps, over]);
          b[over] = taken;
        }
        if (!more && caps.length) out.push({ path, caps });
      };
      go(n, [n], []);
      b[n] = p;
    }
    return out;
  }
  function moves(b, side) {
    const out = captures(b, side);
    if (out.length) return out;
    for (let n = 0; n < 32; n++) {
      const p = b[n];
      if (p * side <= 0) continue;
      for (let d = first(p); d < last(p); d++) { const to = NEXT[d][n]; if (to >= 0 && !b[to]) out.push({ path: [n, to], caps: [] }); }
    }
    return out;
  }
  function make(b, m) {
    const from = m.path[0], to = m.path[m.path.length - 1], p = b[from], took = m.caps.map(c => b[c]);
    b[from] = 0; for (const c of m.caps) b[c] = 0;
    b[to] = crowns(p, to) ? 2 * Math.sign(p) : p;
    return { from, to, p, took };
  }
  function undo(b, m, u) { b[u.to] = 0; m.caps.forEach((c, i) => { b[c] = u.took[i]; }); b[u.from] = u.p; }

  // ---------- the computer player ----------
  const WIN = 100000, MAN = 100, KING = 145;
  const CENTRE = Array.from({ length: 32 }, (_, n) => (row(n) >= 2 && row(n) <= 5 && col(n) >= 2 && col(n) <= 5 ? 1 : 0));
  const EDGE = Array.from({ length: 32 }, (_, n) => (col(n) === 0 || col(n) === 7 ? 1 : 0));
  const FAR = Array.from({ length: 1024 }, (_, i) => Math.max(Math.abs(row(i >> 5) - row(i & 31)), Math.abs(col(i >> 5) - col(i & 31))));
  const DOUBLE = [0, 4, 27, 31]; // squares 1, 5, 28 and 32: the double corners
  function evaluate(b, side) { // from the mover's side
    let s = 0, bl = 0, wh = 0, bk = 0, wk = 0;
    for (let n = 0; n < 32; n++) {
      const p = b[n];
      if (!p) continue;
      if (p === 1) { bl++; s += MAN + row(n) * 2 + CENTRE[n] * 5 - EDGE[n] * 3; }
      else if (p === -1) { wh++; s -= MAN + (7 - row(n)) * 2 + CENTRE[n] * 5 - EDGE[n] * 3; }
      else if (p === 2) { bk++; s += KING + CENTRE[n] * 8 - EDGE[n] * 6; }
      else { wk++; s -= KING + CENTRE[n] * 8 - EDGE[n] * 6; }
    }
    const all = bl + wh + bk + wk;
    if (all > 10) { // keep the king row guarded while there are men about
      if (b[0] === 1 && b[2] === 1) s += 12; else s += (b[0] === 1) * 3 + (b[2] === 1) * 5;
      if (b[31] === -1 && b[29] === -1) s -= 12; else s -= (b[31] === -1) * 3 + (b[29] === -1) * 5;
    }
    const lead = bl * MAN + bk * KING - wh * MAN - wk * KING;
    if (lead) { // ahead: swap pieces off, then close in
      const up = Math.sign(lead);
      s += up * (24 - all) * 3;
      if (all <= 8) {
        let far = 0;
        for (let i = 0; i < 32; i++) if (b[i] === 2 * up) for (let j = 0; j < 32; j++) if (b[j] * up < 0) far += FAR[i * 32 + j];
        s -= up * far * 3;
        for (const n of DOUBLE) if (b[n] === -2 * up) s -= up * 12;
      }
    }
    return s * side;
  }
  let seed = 12345;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z = Array.from({ length: 5 }, () => Array.from({ length: 32 }, rnd)), ZL = Array.from({ length: 5 }, () => Array.from({ length: 32 }, rnd)), ZS = rnd();
  const SIZE = 1 << 17, tLock = new Int32Array(SIZE), tInfo = new Int32Array(SIZE), tScore = new Int32Array(SIZE);
  function hash(b, side) { let h = side > 0 ? ZS : 0, l = 0; for (let n = 0; n < 32; n++) if (b[n]) { h ^= Z[b[n] + 2][n]; l ^= ZL[b[n] + 2][n]; } return [h & (SIZE - 1), l]; }
  let stopAt = 0, nodes = 0, line = [];
  const LATE = {};
  function look(b, side, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > stopAt) throw LATE;
    const list = moves(b, side);
    if (!list.length) return ply - WIN;
    const forced = list[0].caps.length > 0;
    if (depth <= 0 && !forced) return evaluate(b, side);
    const [slot, lock] = hash(b, side), key = `${slot}.${lock}`;
    if (ply && line.includes(key)) return 0; // going round in circles
    let start = 0;
    if (tLock[slot] === lock && tInfo[slot]) {
      const info = tInfo[slot], d = (info >> 8) - 1, kind = info & 3, s = tScore[slot];
      if (ply && d >= depth && Math.abs(s) < WIN - 500 && (kind === 1 || (kind === 2 && s >= beta) || (kind === 3 && s <= alpha))) return s;
      start = (info >> 2) & 63;
    }
    if (start && start < list.length) { const x = list[start]; list[start] = list[0]; list[0] = x; }
    line.push(key);
    let best = -Infinity, pick = 0; const low = alpha, next = forced && list.length === 1 ? depth : depth - 1;
    for (let i = 0; i < list.length; i++) {
      const u = make(b, list[i]);
      let s;
      try { s = -look(b, -side, next, -beta, -alpha, ply + 1); } finally { undo(b, list[i], u); }
      if (s > best) { best = s; pick = i; }
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    line.pop();
    const where = !start || start >= list.length ? pick : pick === 0 ? start : pick === start ? 0 : pick;
    tLock[slot] = lock; tScore[slot] = best; tInfo[slot] = ((Math.max(depth, 0) + 1) << 8) | (Math.min(where, 63) << 2) | (best >= beta ? 2 : best <= low ? 3 : 1);
    return best;
  }
  // Scores every move, best first. Give a depth, a time in milliseconds, or both. `seen` lists earlier positions, to avoid repeating them.
  function rank(b, side, { depth = 30, timeMs = 3000, seen = [] } = {}) {
    b = Int8Array.from(b); stopAt = Date.now() + timeMs; nodes = 0; tInfo.fill(0);
    let list = moves(b, side).map(m => ({ m, s: 0 })), reached = 0;
    if (!list.length) return { list, depth: 0 };
    for (let d = 1; d <= depth; d++) {
      const now = [];
      try {
        for (const { m } of list) {
          line = seen.slice();
          const u = make(b, m);
          try { const [x, y] = hash(b, -side); now.push({ m, s: seen.includes(`${x}.${y}`) ? 0 : -look(b, -side, d - 1, -Infinity, Infinity, 1) }); } finally { undo(b, m, u); }
        }
      } catch (e) { if (e !== LATE) throw e; break; }
      list = now.sort((a, z) => z.s - a.s); reached = d;
      if (Math.abs(list[0].s) > WIN - 500 && WIN - Math.abs(list[0].s) <= d) break;
    }
    return { list, depth: reached };
  }
  // The same search with a narrow window, which is much quicker when only the best move matters.
  function best(b, side, { depth = 40, timeMs = 500, seen = [], without = null } = {}) {
    b = Int8Array.from(b); stopAt = Date.now() + timeMs; nodes = 0; tInfo.fill(0);
    let list = moves(b, side).filter(m => !without || m.path.join() !== without.path.join()), out = null;
    for (let d = 1; d <= depth && list.length; d++) {
      let alpha = -Infinity, top = null;
      try {
        for (const m of list) {
          line = seen.slice();
          const u = make(b, m);
          let s;
          try { const [x, y] = hash(b, -side); s = seen.includes(`${x}.${y}`) ? 0 : -look(b, -side, d - 1, -Infinity, -alpha, 1); } finally { undo(b, m, u); }
          if (s > alpha) { alpha = s; top = m; }
        }
      } catch (e) { if (e !== LATE) throw e; if (top && out) out = { m: top, s: alpha, depth: d }; break; }
      out = { m: top, s: alpha, depth: d };
      list = [top, ...list.filter(m => m !== top)];
      if (Math.abs(alpha) > WIN - 500 && WIN - Math.abs(alpha) <= d) break;
    }
    return out;
  }
  // How strong the computer is. The easy ones look less far ahead and are careless by a few points.
  const LEVELS = { 1: { depth: 1, slip: 110 }, 2: { depth: 3, slip: 45 }, 3: { depth: 5, slip: 14 }, 4: { timeMs: 700 } };
  function choose(b, side, level, seen) {
    const l = LEVELS[level] || LEVELS[4];
    if (l.timeMs) return best(b, side, { ...l, seen })?.m || null;
    const { list } = rank(b, side, { depth: l.depth, seen });
    return list.map(x => ({ m: x.m, s: x.s + Math.random() * l.slip })).sort((a, z) => z.s - a.s)[0]?.m || null;
  }

  // ---------- the game, in the shape the board expects ----------
  const cellOf = n => row(n) * 16 + col(n), fromCell = s => at(s >> 4, s & 7);
  const LETTER = { 1: 'o', 2: 'x', '-1': 'O', '-2': 'X' };
  const START = 'B:W21,22,23,24,25,26,27,28,29,30,31,32:B1,2,3,4,5,6,7,8,9,10,11,12';
  class Game {
    constructor(text = START) {
      const [turn, ...sides] = text.split(':');
      this.draughts = true; this.b = new Int8Array(32); this.turn = turn.toLowerCase(); this.chain = -1; this.quiet = 0; this.legs = [];
      for (const s of sides) for (const x of s.slice(1).split(',').filter(Boolean)) { const king = x[0] === 'K'; this.b[+x.replace('K', '') - 1] = (s[0] === 'B' ? 1 : -1) * (king ? 2 : 1); }
      this.board = []; this.draw();
    }
    get side() { return this.turn === 'b' ? 1 : -1; }
    draw() { this.board = Array(128).fill(null); for (let n = 0; n < 32; n++) if (this.b[n]) this.board[cellOf(n)] = LETTER[this.b[n]]; }
    // Legs open to the player whose turn it is.
    moves() {
      const seen = new Set(), out = [];
      for (const m of this.chain >= 0 ? captures(this.b, this.side, this.chain) : moves(this.b, this.side)) {
        const [a, z] = m.path, id = a * 32 + z;
        if (seen.has(id)) continue;
        seen.add(id);
        const over = m.caps.length ? m.caps[0] : -1;
        out.push({ from: cellOf(a), to: cellOf(z), a, z, over, captured: over >= 0 ? LETTER[this.b[over]] : null, overCell: over >= 0 ? cellOf(over) : null, flag: over >= 0 ? 'jump' : '' });
      }
      return out;
    }
    make(m) {
      const p = this.b[m.a]; this.b[m.a] = 0;
      if (m.over >= 0) this.b[m.over] = 0;
      const crown = crowns(p, m.z);
      this.b[m.z] = crown ? 2 * Math.sign(p) : p;
      this.quiet = m.over >= 0 || Math.abs(p) === 1 ? 0 : this.quiet + 1;
      this.chain = m.over >= 0 && !crown && captures(this.b, Math.sign(p), m.z).length ? m.z : -1;
      this.legs.push({ side: this.turn, san: this.san(m) });
      if (this.chain < 0) this.turn = this.turn === 'b' ? 'w' : 'b';
      this.draw();
    }
    san(m) { return `${m.a + 1}${m.over >= 0 ? 'x' : '-'}${m.z + 1}`; }
    fromSan(s) { return this.moves().find(m => this.san(m) === s) || null; }
    key() { return `${this.b.join('')}${this.turn}${this.chain}`; }
    mark() { const [x, y] = hash(this.b, this.side); return `${x}.${y}`; }
    inCheck() { return false; }
    count(side) { let n = 0; for (const p of this.b) if (side === 'b' ? p > 0 : p < 0) n++; return n; }
    result(keys = []) {
      if (!this.moves().length) return { winner: this.turn === 'b' ? 'w' : 'b', reason: this.count(this.turn) ? 'No moves left' : 'Every piece taken' };
      if (this.quiet >= 80) return { winner: null, reason: '40 moves each with nothing taken and no man moved' };
      const now = this.key();
      return keys.filter(k => k === now).length >= 3 ? { winner: null, reason: 'The same position three times' } : null;
    }
    text() { const l = s => [...this.b].map((p, n) => (p * s > 0 ? (Math.abs(p) === 2 ? 'K' : '') + (n + 1) : '')).filter(Boolean).join(','); return `${this.turn.toUpperCase()}:W${l(-1)}:B${l(1)}`; }
  }
  return { Game, START, moves, captures, make, undo, rank, best, choose, evaluate, LEVELS, cellOf, fromCell, WIN };
}
if (typeof module !== 'undefined') module.exports = DraughtsLib;
