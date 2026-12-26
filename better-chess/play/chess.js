// Chess rules on a 0x88 board. Kept as one self-contained function so the engine worker can reuse its source.
function ChessLib() {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const N = [-33, -31, -18, -14, 14, 18, 31, 33], K = [-17, -16, -15, -1, 1, 15, 16, 17];
  const DIAG = [-17, -15, 15, 17], ORTH = [-16, -1, 1, 16];
  const color = p => (p === p.toUpperCase() ? 'w' : 'b');
  const name = s => 'abcdefgh'[s & 7] + (8 - (s >> 4));
  const square = n => (8 - +n[1]) * 16 + 'abcdefgh'.indexOf(n[0]);
  // castling bits: 1=K 2=Q 4=k 8=q
  const CASTLE_MASK = {};
  for (const [sq, m] of [['e1', 3], ['h1', 1], ['a1', 2], ['e8', 12], ['h8', 4], ['a8', 8]]) CASTLE_MASK[square(sq)] = m;

  class Game {
    constructor(fen = START) {
      const [rows, turn, castle, ep, half, full] = fen.split(' ');
      this.board = new Array(128).fill(null);
      this.kings = {};
      rows.split('/').forEach((row, r) => {
        let f = 0;
        for (const c of row) {
          if (/\d/.test(c)) { f += +c; continue; }
          this.board[r * 16 + f] = c;
          if (c === 'K') this.kings.w = r * 16 + f;
          if (c === 'k') this.kings.b = r * 16 + f;
          f++;
        }
      });
      this.turn = turn;
      this.castling = [...'KQkq'].reduce((a, c, i) => a | (castle.includes(c) ? 1 << i : 0), 0);
      this.ep = ep && ep !== '-' ? square(ep) : -1;
      this.half = +half || 0;
      this.full = +full || 1;
    }

    attacked(s, by) {
      const b = this.board, w = by === 'w';
      for (const d of (w ? [15, 17] : [-15, -17])) if (!((s + d) & 0x88) && b[s + d] === (w ? 'P' : 'p')) return true;
      for (const d of N) if (!((s + d) & 0x88) && b[s + d] === (w ? 'N' : 'n')) return true;
      for (const d of K) if (!((s + d) & 0x88) && b[s + d] === (w ? 'K' : 'k')) return true;
      for (const [dirs, a] of [[DIAG, w ? 'BQ' : 'bq'], [ORTH, w ? 'RQ' : 'rq']])
        for (const d of dirs)
          for (let t = s + d; !(t & 0x88); t += d)
            if (b[t]) { if (a.includes(b[t])) return true; break; }
      return false;
    }

    inCheck(side = this.turn) { return this.attacked(this.kings[side], side === 'w' ? 'b' : 'w'); }

    pseudo(capturesOnly = false) {
      const out = [], b = this.board, us = this.turn, them = us === 'w' ? 'b' : 'w';
      const add = (from, to, flag) => {
        const piece = b[from];
        const captured = flag === 'ep' ? (us === 'w' ? 'p' : 'P') : b[to];
        if ((piece === 'P' && to < 8) || (piece === 'p' && to >= 112)) {
          for (const promo of 'qrbn') out.push({ from, to, piece, captured, promo, flag });
        } else out.push({ from, to, piece, captured, promo: null, flag });
      };
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s];
        if (!p || color(p) !== us) continue;
        const t = p.toLowerCase();
        if (t === 'p') {
          const f = us === 'w' ? -16 : 16, one = s + f;
          const promoting = (one >> 4) === (us === 'w' ? 0 : 7);
          if (!b[one] && (!capturesOnly || promoting)) {
            add(s, one);
            if ((s >> 4) === (us === 'w' ? 6 : 1) && !b[one + f]) add(s, one + f, 'double');
          }
          for (const d of [f - 1, f + 1]) {
            const to = s + d;
            if (to & 0x88) continue;
            if (b[to] && color(b[to]) === them) add(s, to);
            else if (to === this.ep) add(s, to, 'ep');
          }
          continue;
        }
        const slide = t === 'b' || t === 'r' || t === 'q';
        const dirs = t === 'n' ? N : t === 'b' ? DIAG : t === 'r' ? ORTH : K;
        for (const d of dirs) {
          for (let to = s + d; !(to & 0x88); to += d) {
            if (b[to]) { if (color(b[to]) === them) add(s, to); break; }
            if (!capturesOnly) add(s, to);
            if (!slide) break;
          }
        }
        if (t === 'k' && !capturesOnly) {
          const home = us === 'w' ? 116 : 4, ks = us === 'w' ? 1 : 4, qs = us === 'w' ? 2 : 8;
          if (s !== home || this.attacked(home, them)) continue;
          const R = us === 'w' ? 'R' : 'r';
          if (this.castling & ks && b[home + 3] === R && !b[home + 1] && !b[home + 2] && !this.attacked(home + 1, them)) add(s, home + 2, 'castle');
          if (this.castling & qs && b[home - 4] === R && !b[home - 1] && !b[home - 2] && !b[home - 3] && !this.attacked(home - 1, them)) add(s, home - 2, 'castle');
        }
      }
      return out;
    }

    make(m) {
      const b = this.board, us = this.turn;
      const u = { m, castling: this.castling, ep: this.ep, half: this.half };
      b[m.to] = m.promo ? (us === 'w' ? m.promo.toUpperCase() : m.promo) : m.piece;
      b[m.from] = null;
      if (m.flag === 'ep') b[m.to + (us === 'w' ? 16 : -16)] = null;
      if (m.flag === 'castle') {
        const [rf, rt] = m.to > m.from ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
        b[rt] = b[rf]; b[rf] = null;
      }
      if (m.piece === 'K' || m.piece === 'k') this.kings[us] = m.to;
      this.castling &= ~((CASTLE_MASK[m.from] || 0) | (CASTLE_MASK[m.to] || 0));
      this.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
      this.half = m.captured || m.piece.toLowerCase() === 'p' ? 0 : this.half + 1;
      if (us === 'b') this.full++;
      this.turn = us === 'w' ? 'b' : 'w';
      return u;
    }

    undo(u) {
      const b = this.board, m = u.m;
      this.turn = this.turn === 'w' ? 'b' : 'w';
      const us = this.turn;
      if (us === 'b') this.full--;
      b[m.from] = m.piece;
      b[m.to] = m.flag === 'ep' ? null : m.captured;
      if (m.flag === 'ep') b[m.to + (us === 'w' ? 16 : -16)] = m.captured;
      if (m.flag === 'castle') {
        const [rf, rt] = m.to > m.from ? [m.from + 3, m.from + 1] : [m.from - 4, m.from - 1];
        b[rf] = b[rt]; b[rt] = null;
      }
      if (m.piece === 'K' || m.piece === 'k') this.kings[us] = m.from;
      this.castling = u.castling; this.ep = u.ep; this.half = u.half;
    }

    moves() {
      const us = this.turn;
      return this.pseudo().filter(m => {
        const u = this.make(m);
        const ok = !this.inCheck(us);
        this.undo(u);
        return ok;
      });
    }

    san(m, legal = this.moves()) {
      let s;
      if (m.flag === 'castle') s = m.to > m.from ? 'O-O' : 'O-O-O';
      else {
        const t = m.piece.toUpperCase();
        if (t === 'P') s = (m.captured ? name(m.from)[0] + 'x' : '') + name(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
        else {
          const rivals = legal.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
          let dis = '';
          if (rivals.length) {
            const n = name(m.from);
            if (!rivals.some(o => (o.from & 7) === (m.from & 7))) dis = n[0];
            else if (!rivals.some(o => (o.from >> 4) === (m.from >> 4))) dis = n[1];
            else dis = n;
          }
          s = t + dis + (m.captured ? 'x' : '') + name(m.to);
        }
      }
      const u = this.make(m);
      if (this.inCheck()) s += this.moves().length ? '+' : '#';
      this.undo(u);
      return s;
    }

    fromSan(text) {
      const clean = x => x.replace(/[+#!?]/g, '');
      const legal = this.moves();
      return legal.find(m => clean(this.san(m, legal)) === clean(text)) || null;
    }

    // Position identity for book lookup and repetition.
    key() {
      let s = '', gap = 0;
      for (let i = 0; i < 128; i++) {
        if (i & 0x88) { i += 7; continue; }
        if (this.board[i]) { s += (gap || '') + this.board[i]; gap = 0; } else gap++;
      }
      let ep = '-';
      if (this.ep >= 0 && this.moves().some(m => m.flag === 'ep')) ep = name(this.ep);
      return s + (gap || '') + ' ' + this.turn + this.castling + ep;
    }

    // Returns null while the game is still going. `keys` is every position so far, current one included.
    result(keys = []) {
      if (!this.moves().length) {
        if (!this.inCheck()) return { winner: null, reason: 'Stalemate' };
        return { winner: this.turn === 'w' ? 'b' : 'w', reason: 'Checkmate' };
      }
      if (this.half >= 100) return { winner: null, reason: 'Fifty-move rule' };
      const last = keys[keys.length - 1];
      if (last && keys.filter(k => k === last).length >= 3) return { winner: null, reason: 'Threefold repetition' };
      const rest = this.board.map((p, i) => [p, i]).filter(([p]) => p && p.toLowerCase() !== 'k');
      const minors = rest.every(([p]) => 'bn'.includes(p.toLowerCase()));
      const sameBishops = rest.every(([p, i]) => p.toLowerCase() === 'b' && ((i >> 4) + (i & 7)) % 2 === ((rest[0][1] >> 4) + (rest[0][1] & 7)) % 2);
      if (!rest.length || (rest.length === 1 && minors) || sameBishops) return { winner: null, reason: 'Not enough material to mate' };
      return null;
    }
  }
  return { Game, START, name, square, color };
}
if (typeof module !== 'undefined') module.exports = ChessLib;
