// The computer opponent: iterative-deepening alpha-beta with a capture search. Runs in a Web Worker.
function EngineLib(Chess) {
  // Better Chess's own scoring. Nothing here is a copied table: every square's worth is worked out below
  // from what a piece can reach from it, and the rest comes from pawns, open files and king safety.
  const VAL = { p: 100, n: 325, b: 335, r: 510, q: 960, k: 0 };
  const MATE = 100000;
  const JUMPS = { n: [-33, -31, -18, -14, 14, 18, 31, 33], b: [-17, -15, 15, 17], r: [-16, -1, 1, 16], q: [-17, -16, -15, -1, 1, 15, 16, 17] };
  // 0 at the rim to 3 on the four centre squares.
  const inner = s => 3 - Math.max(Math.abs((s >> 4) - 3.5), Math.abs((s & 7) - 3.5)) + 0.5;
  // How many squares a piece reaches on an empty board, central ones counting for more.
  function reach(t, s) {
    let n = 0;
    for (const d of JUMPS[t]) for (let to = s + d; !(to & 0x88); to += d) { n += 1 + inner(to) / 3; if (t === 'n') break; }
    return n;
  }
  // PLACE[type][stage][square], from White's side. Stage 0 is a full board, stage 1 a bare one.
  const PLACE = {};
  const squares = [...Array(128).keys()].filter(s => !(s & 0x88));
  const WEIGHT = { n: [5, 4], b: [3.4, 2.6], r: [0.8, 0.8], q: [0.5, 1.6] };
  for (const t in WEIGHT) {
    const raw = squares.map(s => reach(t, s)), mean = raw.reduce((a, b) => a + b) / 64;
    PLACE[t] = WEIGHT[t].map(w => { const a = new Array(128).fill(0); squares.forEach((s, i) => { a[s] = w * (raw[i] - mean); }); return a; });
  }
  for (const s of squares) {
    // Undeveloped pieces wait on the back rank. Rooks like the seventh.
    const up = 7 - (s >> 4), f = s & 7;
    if (!up) { PLACE.n[0][s] -= 8; PLACE.b[0][s] -= 9; }
    if (up === 6) { PLACE.r[0][s] += 14; PLACE.r[1][s] += 14; }
    if (up > 1 && up < 6) PLACE.q[0][s] -= 3 * (up - 1);
    for (const t of ['p', 'k']) PLACE[t] ??= [new Array(128).fill(0), new Array(128).fill(0)];
    const mid = 3.5 - Math.abs(f - 3.5); // 0 on the a and h files, 3 on d and e
    if (up > 0 && up < 7) {
      PLACE.p[0][s] = (up - 1) * (mid * 4 - 4) + (mid === 3 && up === 1 ? -14 : 0) + (up >= 5 ? 18 : 0);
      PLACE.p[1][s] = (up - 1) * (up - 1) * 2.5;
    }
    PLACE.k[0][s] = (up ? -18 - 14 * Math.min(up, 4) : 0) - (mid >= 2 ? 22 : 0) + (up === 0 && (f === 6 || f === 1 || f === 2) ? 14 : 0);
    PLACE.k[1][s] = inner(s) * 14 - 20;
  }
  const PASSED = [0, 6, 10, 22, 42, 72, 115, 0]; // by rows from home
  const PHASE = { n: 1, b: 1, r: 2, q: 4 };      // 24 in all at the start

  const wLow = new Int8Array(10), bLow = new Int8Array(10), wCount = new Int8Array(10), bCount = new Int8Array(10);
  function evaluate(g) {
    const board = g.board, pawns = [], rooks = [];
    let open = 0, end = 0, phase = 0, wb = 0, bb = 0;
    // Pawns by file, one step in from the edges: how many, and the least and most advanced (as board rows).
    wLow.fill(-1); bLow.fill(9); wCount.fill(0); bCount.fill(0);
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = board[s];
      if (!p) continue;
      const t = p.toLowerCase(), white = p !== t, sign = white ? 1 : -1, at = white ? s : s ^ 0x70, place = PLACE[t];
      open += sign * (VAL[t] + place[0][at]);
      end += sign * (VAL[t] + place[1][at]);
      if (t === 'p') {
        const f = (s & 7) + 1, r = s >> 4;
        pawns.push(s);
        if (white) { wCount[f]++; if (r > wLow[f]) wLow[f] = r; }
        else { bCount[f]++; if (r < bLow[f]) bLow[f] = r; }
      } else if (t !== 'k') {
        phase += PHASE[t];
        if (t === 'b') white ? wb++ : bb++;
        if (t === 'r') rooks.push(s);
      }
    }
    for (const s of pawns) {
      const white = board[s] === 'P', sign = white ? 1 : -1, f = (s & 7) + 1, r = s >> 4;
      const own = white ? wCount : bCount;
      if (own[f] > 1) { open -= sign * 7; end -= sign * 12; }
      if (!own[f - 1] && !own[f + 1]) { open -= sign * 10; end -= sign * 13; }
      // Passed: no enemy pawn ahead on this file or the next ones.
      const ahead = white ? bAhead : wAhead, free = !ahead(f - 1, r) && !ahead(f, r) && !ahead(f + 1, r);
      if (free) {
        const up = white ? 7 - r : r, stop = board[white ? s - 16 : s + 16], worth = stop ? PASSED[up] * 0.6 : PASSED[up];
        open += sign * worth * 0.5; end += sign * worth;
      }
    }
    for (const s of rooks) {
      const white = board[s] === 'R', f = (s & 7) + 1;
      if (!(white ? wCount : bCount)[f]) { const v = (white ? 1 : -1) * ((white ? bCount : wCount)[f] ? 10 : 22); open += v; end += v * 0.5; }
    }
    // King shelter: a missing pawn in front of a king that has left the centre files.
    for (const side of ['w', 'b']) {
      const k = g.kings[side], f = (k & 7) + 1, white = side === 'w', count = white ? wCount : bCount;
      if (f >= 4 && f <= 5) { if (!count[f]) open -= white ? 15 : -15; continue; }
      let bare = 0;
      for (let x = Math.max(1, f - 1); x <= Math.min(8, f + 1); x++) {
        const gap = !count[x] ? 3 : white ? (k >> 4) - wLow[x] - 1 : bLow[x] - (k >> 4) - 1;
        bare += gap <= 0 ? 0 : gap >= 3 ? 16 : gap * 5;
      }
      open -= white ? bare : -bare;
    }
    if (wb > 1) { open += 25; end += 42; }
    if (bb > 1) { open -= 25; end -= 42; }
    const full = Math.min(24, phase) / 24;
    const score = Math.round(open * full + end * (1 - full));
    return g.turn === 'w' ? score + 8 : 8 - score;
  }
  // Is there an enemy pawn in front of row r on file f? The most backward one decides.
  const bAhead = (f, r) => bCount[f] > 0 && bLow[f] < r;
  const wAhead = (f, r) => wCount[f] > 0 && wLow[f] > r;

  const order = m => (m.captured ? 10 * VAL[m.captured.toLowerCase()] - VAL[m.piece.toLowerCase()] / 10 + 10000 : 0) + (m.promo === 'q' ? 9000 : 0);

  // How much `by` is bearing down on the other side: squares near the king, and pieces worth taking.
  function pressure(g, by) {
    const turn = g.turn, them = by === 'w' ? 'b' : 'w', k = g.kings[them];
    let near = 0, threats = 0;
    g.turn = by;
    for (const m of g.pseudo()) {
      const t = m.piece.toLowerCase(), d = Math.max(Math.abs((m.to >> 4) - (k >> 4)), Math.abs((m.to & 7) - (k & 7)));
      if (t !== 'k') near += d <= 1 ? (t === 'q' ? 4 : t === 'p' ? 1 : 3) : d === 2 ? 1 : 0;
      if (m.captured && m.captured.toLowerCase() !== 'k' && (VAL[m.captured.toLowerCase()] > VAL[t] || !g.attacked(m.to, them))) threats += Math.min(10, VAL[m.captured.toLowerCase()] / 60 + 2);
    }
    g.turn = turn;
    return { near, threats };
  }
  // Rates one move as attacking or careful play, with the main reason. The search has already checked it is sound.
  function styleOf(g, m, style) {
    const us = g.turn, them = us === 'w' ? 'b' : 'w', t = m.piece.toLowerCase(), before = pressure(g, us), risk = pressure(g, them);
    const u = g.make(m), check = g.inCheck(), mine = pressure(g, us), theirs = pressure(g, them);
    g.undo(u);
    const row = us === 'w' ? 7 - (m.to >> 4) : m.to >> 4, home = (m.from >> 4) === (us === 'w' ? 7 : 0);
    const castle = m.flag === 'castle', out = home && (t === 'n' || t === 'b'), queens = t === 'q' && m.captured && m.captured.toLowerCase() === 'q';
    // A pawn thrust that challenges a pawn, and a minor piece hopping over halfway.
    const up = us === 'w' ? -16 : 16, lever = t === 'p' && !m.captured && (isPawn(g, m.to + up - 1, them) || isPawn(g, m.to + up + 1, them)), raid = (t === 'n' || t === 'b') && row >= 4 && !m.captured;
    if (style === 'aggressive') return {
      value: mine.near * 1.5 + mine.threats * 1.5 - theirs.near * 0.3 + (check ? 14 : 0) + (t === 'p' && row >= 4 ? 5 : 0) + (lever ? 12 : 0) - (queens ? 25 : 0),
      why: check ? 'check' : mine.near >= before.near + 3 ? 'king' : mine.threats > before.threats + 2 ? 'threat' : m.captured ? 'take' : t === 'p' && row >= 4 ? 'space' : 'active' };
    if (style === 'positional') {
      const k = g.kings[us], shield = t === 'p' && Math.abs((m.from & 7) - (k & 7)) <= 1 && (k >> 4) === (us === 'w' ? 7 : 0), post = t === 'n' && !m.captured && outpost(g, m.to, us) && !outpost(g, m.from, us);
      // Safe, solid play plus the longer plan the move serves.
      const plan = planOf(g, m, us, t, castle, out), value = -theirs.near * 1.5 - theirs.threats * 2.5 + (castle ? 30 : 0) + (post ? 20 : 0) + (out ? 8 : 0) + (queens ? 15 : 0) - (raid && !post ? 12 : 0) - (shield ? 8 : 0) - (t === 'k' && !castle ? 15 : 0) - Math.max(0, mine.near + mine.threats - before.near - before.threats);
      const why = castle ? 'castle' : queens ? 'queens' : post ? 'outpost' : theirs.threats < risk.threats - 2 ? 'cover' : out ? 'develop' : theirs.near < risk.near - 2 ? 'guard' : 'calm';
      return { value: value + plan.value * 0.6, why: why === 'calm' && plan.value > 0 ? plan.why : why };
    }
    const plan = planOf(g, m, us, t, castle, out);
    return { value: plan.value - theirs.threats * 0.5, why: plan.why };
  }
  const isPawn = (g, s, side) => !(s & 0x88) && g.board[s] === (side === 'w' ? 'P' : 'p');
  const rowOf = (s, side) => side === 'w' ? 7 - (s >> 4) : s >> 4; // 0 is your own back rank
  // Is there a `side` pawn on one of these files, at least `row` rows up from its own back rank (or at most, if below)?
  function pawnOn(g, side, files, test) {
    for (let s = 0; s < 128; s++) if (!(s & 0x88) && isPawn(g, s, side) && files.includes(s & 7) && test(s)) return true;
    return false;
  }
  // A square in their half, held by one of your pawns, that none of their pawns can ever attack.
  function outpost(g, s, us) {
    const them = us === 'w' ? 'b' : 'w', back = us === 'w' ? 16 : -16, row = rowOf(s, us), f = s & 7;
    return row >= 3 && row <= 5 && (isPawn(g, s + back - 1, us) || isPawn(g, s + back + 1, us)) && !pawnOn(g, them, [f - 1, f + 1], x => rowOf(x, us) > row);
  }
  const passed = (g, s, side) => { const f = s & 7, row = rowOf(s, side); return !pawnOn(g, side === 'w' ? 'b' : 'w', [f - 1, f, f + 1], x => rowOf(x, side) > row); };
  // The long-term idea a move serves, the most valuable first.
  function planOf(g, m, us, t, castle, out) {
    const them = us === 'w' ? 'b' : 'w', up = us === 'w' ? -16 : 16, f = m.to & 7, row = rowOf(m.to, us), plans = [];
    const add = (value, why) => plans.push({ value, why });
    let heavy = 0, balance = 0, waiting = 0;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = g.board[s];
      if (!p) continue;
      const l = p.toLowerCase(), mine = (p !== l) === (us === 'w');
      balance += (mine ? 1 : -1) * VAL[l];
      if (l !== 'p') heavy += VAL[l];
      if (mine && 'nb'.includes(l) && rowOf(s, us) === 0) waiting++;
      if (!mine && l === 'p') {
        if (passed(g, s, them) && rowOf(s, them) >= 3 && m.to === s - up && t !== 'p' && t !== 'q') add(22, 'block');
        const alone = !pawnOn(g, them, [(s & 7) - 1, (s & 7) + 1], () => true);
        if (alone && t !== 'p' && t !== 'k' && !hits(g, m.from, s, t) && hitsAfter(g, m, s, t)) add(14, 'weak');
      }
      if (mine && l === 'p' && t === 'r' && passed(g, s, us) && rowOf(s, us) >= 3 && f === (s & 7) && (m.from & 7) !== f && rowOf(s, us) > row) add(20, 'behind');
    }
    if (castle) add(24, 'castle');
    if (out && waiting >= 2) add(18, 'develop');
    if (t === 'n' && outpost(g, m.to, us) && !outpost(g, m.from, us)) add(20, 'outpost');
    if (t === 'r') {
      if (row === 6 && rowOf(m.from, us) !== 6) add(22, 'seventh');
      if ((m.from & 7) !== f && !pawnOn(g, us, [f], () => true) && pawnOn(g, us, [m.from & 7], () => true)) add(pawnOn(g, them, [f], () => true) ? 13 : 18, 'file');
    }
    if (t === 'p' && !m.captured && row >= 4 && passed(g, m.from, us)) add(14 + row * 2, 'passed');
    if (t === 'p' && (f === 3 || f === 4) && row >= 2 && row <= 4) add(10, 'centre');
    if (t === 'k' && heavy <= 2600) {
      const mid = s => Math.max(Math.abs((s >> 4) - 3.5), Math.abs((s & 7) - 3.5));
      if (mid(m.to) < mid(m.from)) add(18, 'kingwalk');
    }
    if (m.captured && t !== 'p' && balance >= 200 && Math.abs(VAL[t] - VAL[m.captured.toLowerCase()]) <= 10) add(16, 'trade');
    return plans.sort((a, b) => b.value - a.value)[0] || { value: 0, why: 'improve' };
  }
  // Does a piece of kind t on `from` attack `to`?
  function hits(g, from, to, t) {
    const dr = (to >> 4) - (from >> 4), df = (to & 7) - (from & 7), a = Math.abs(dr), b = Math.abs(df);
    if (t === 'n') return (a === 1 && b === 2) || (a === 2 && b === 1);
    if (!(a === b && 'bq'.includes(t)) && !((!a || !b) && 'rq'.includes(t))) return false;
    const step = Math.sign(dr) * 16 + Math.sign(df);
    for (let s = from + step; s !== to; s += step) if (g.board[s]) return false;
    return true;
  }
  function hitsAfter(g, m, to, t) {
    if (m.to === to) return false;
    const u = g.make(m), yes = hits(g, m.to, to, t);
    g.undo(u);
    return yes;
  }

  // The main point of the strongest move: a forcing reason first, then a plan, then a quiet one.
  function bestWhy(g, m) {
    const a = styleOf(g, m, 'aggressive'), p = styleOf(g, m, 'positional'), s = styleOf(g, m, 'strategic');
    const why = ['check', 'king', 'threat'].includes(a.why) ? a.why : p.why === 'cover' ? 'cover' : s.why !== 'improve' ? s.why : p.why;
    return { value: 0, why };
  }

  // A number for each position, built from a random number per piece and square.
  const DICE = {};
  let seed = 20261225;
  const dice = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * 2 ** 26); };
  for (const p of 'pnbrqkPNBRQK') DICE[p] = squares.reduce((a, s) => { a[s] = [dice(), dice()]; return a; }, []);
  function spot(g) {
    let a = g.turn === 'w' ? 7 : 11, b = g.castling * 4099 + (g.ep + 1) * 131;
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = g.board[s];
      if (p) { const d = DICE[p][s]; a ^= d[0]; b ^= d[1]; }
    }
    return a * 2 ** 26 + b;
  }
  const hasPieces = (g, side) => { for (let s = 0; s < 128; s++) { const p = g.board[s]; if (p && (side === 'w' ? 'NBRQ' : 'nbrq').includes(p)) return true; } return false; };

  function search(g, { maxDepth = 4, timeMs = 1000, noise = 0, history = [], avoid = null, style = '', only = null, margin = 0 } = {}) {
    const deadline = Date.now() + timeMs;
    let nodes = 0, stop = false, canStop = false;
    const killers = [];
    const tick = () => { if (canStop && (++nodes & 1023) === 0 && Date.now() > deadline) stop = true; return stop; };

    function quiesce(alpha, beta, depth) {
      if (tick()) return 0;
      const stand = evaluate(g);
      if (stand >= beta || depth > 8) return stand;
      if (stand > alpha) alpha = stand;
      const us = g.turn;
      for (const m of g.pseudo(true).sort((a, b) => order(b) - order(a))) {
        const u = g.make(m);
        if (g.inCheck(us)) { g.undo(u); continue; }
        const v = -quiesce(-beta, -alpha, depth + 1);
        g.undo(u);
        if (v >= beta) return v;
        if (v > alpha) alpha = v;
      }
      return alpha;
    }

    // Positions already looked at in this search: the best move found, and what it was worth.
    const seen = maxDepth > 2 ? new Map() : null, tried = new Int32Array(128 * 128);
    const HIDE = 1000; // scores this close to mate depend on the distance, so they are not reused

    function negamax(depth, alpha, beta, ply, skip) {
      if (tick()) return 0;
      if (g.half >= 100) return 0;
      const us = g.turn, check = g.inCheck();
      if (check && ply < 12) depth++;
      if (depth <= 0) return quiesce(alpha, beta, 0);
      const key = seen && spot(g), old = seen && seen.get(key);
      if (old && old.depth >= depth && Math.abs(old.v) < MATE - HIDE && (old.kind === 0 || (old.kind === 1 ? old.v >= beta : old.v <= alpha))) return old.v;
      // Pass the move: if the other side still cannot hold, a real move will do at least as well.
      if (!skip && !check && depth >= 3 && beta < MATE - HIDE && beta > HIDE - MATE && hasPieces(g, us) && evaluate(g) >= beta) {
        const ep = g.ep;
        g.turn = us === 'w' ? 'b' : 'w'; g.ep = -1;
        const v = -negamax(depth - 3, -beta, 1 - beta, ply + 1, true);
        g.turn = us; g.ep = ep;
        if (stop) return 0;
        if (v >= beta) return beta;
      }
      const k = killers[ply], first = old ? old.move : -1, start = alpha;
      const rank = m => m.from * 128 + m.to === first ? 1e9 : order(m) || (k && k.from === m.from && k.to === m.to ? 8000 : Math.min(7000, tried[m.from * 128 + m.to]));
      const list = g.pseudo();
      for (const m of list) m.rank = rank(m);
      list.sort((a, b) => b.rank - a.rank);
      let count = 0, best = -Infinity, bestMove = -1;
      for (const m of list) {
        const u = g.make(m);
        if (g.inCheck(us)) { g.undo(u); continue; }
        count++;
        const quiet = !m.captured && !m.promo;
        let v;
        if (count === 1) v = -negamax(depth - 1, -beta, -alpha, ply + 1);
        else {
          // Later moves get a quick look first, quiet ones a shallower one, and a full look only if they seem good.
          const less = quiet && !check && depth >= 3 && count > 4 && !g.inCheck() ? (count > 12 && depth > 4 ? 2 : 1) : 0;
          v = -negamax(depth - 1 - less, -alpha - 1, -alpha, ply + 1);
          if (less && v > alpha && !stop) v = -negamax(depth - 1, -alpha - 1, -alpha, ply + 1);
          if (v > alpha && v < beta && !stop) v = -negamax(depth - 1, -beta, -alpha, ply + 1);
        }
        g.undo(u);
        if (stop) return 0;
        if (v > best) { best = v; bestMove = m.from * 128 + m.to; }
        if (v > alpha) alpha = v;
        if (v >= beta) {
          if (quiet) { killers[ply] = m; tried[m.from * 128 + m.to] += depth * depth; }
          break;
        }
      }
      if (!count) return check ? -MATE + ply : 0;
      if (seen && seen.size < 400000) seen.set(key, { depth, v: best, move: bestMove, kind: best >= beta ? 1 : best <= start ? 2 : 0 });
      return best;
    }

    let root = g.moves().filter(m => !only || only.includes(Chess.name(m.from) + Chess.name(m.to) + (m.promo || ''))).sort((a, b) => order(b) - order(a)).map(m => ({ m, v: 0 }));
    if (!root.length) return null;
    let done = root;
    for (let depth = 1; depth <= maxDepth; depth++) {
      let best = -Infinity;
      const scored = [];
      for (const { m } of root) {
        const u = g.make(m);
        let v;
        if (history.length && history.filter(x => x === g.key()).length >= 2) v = 0;
        // With noise, every move needs a true score, so keep the full window.
        else v = -negamax(depth - 1, -Infinity, noise || avoid || best === -Infinity ? Infinity : margin - best, 1);
        g.undo(u);
        if (stop) break;
        scored.push({ m, v });
        if (v > best) best = v;
      }
      if (stop) break;
      done = root = scored.sort((a, b) => b.v - a.v);
      canStop = true;
      if (Math.abs(best) > MATE - 100 || Date.now() > deadline) break;
    }
    // Surprise move: not one of the `avoid` moves, and wrong by enough to be worth punishing.
    if (avoid) {
      const others = done.filter(c => !avoid.includes(Chess.name(c.m.from) + Chess.name(c.m.to) + (c.m.promo || '')));
      const slips = others.filter(c => done[0].v - c.v >= 70 && done[0].v - c.v <= 260);
      const from = slips.length ? slips : others.slice(0, 1);
      if (from.length) { const c = from[Math.floor(Math.random() * from.length)]; return { move: c.m, score: c.v }; }
    }
    // Styled hint: the most attacking or most careful move among those that give up no more than `margin`.
    if (style) {
      let pick = null;
      for (const c of done) {
        const cost = done[0].v - c.v;
        if (cost && (cost >= margin || Math.abs(done[0].v) > MATE - 100)) continue;
        const s = style === 'best' ? bestWhy(g, c.m) : styleOf(g, c.m, style), total = s.value * 2 - cost / (only ? 4 : 1); // lesson moves are all sound, so style matters more there
        if (!pick || total > pick.total) pick = { move: c.m, score: c.v, cost, why: s.why, total };
      }
      return pick;
    }
    let pick = done[0], top = -Infinity;
    if (noise && Math.abs(done[0].v) < MATE - 100) {
      for (const c of done) {
        const v = c.v + Math.random() * noise;
        if (v > top) { top = v; pick = c; }
      }
    }
    return { move: pick.m, score: done[0].v };
  }
  return { search, evaluate };
}
if (typeof module !== 'undefined') module.exports = EngineLib;
