// Play a friend, online through a relay that stores nothing, or straight over the same Wi-Fi in the Android app.
// One shows a code, the other types it in. After that they are in each other's friends list, and a tap is enough.
// Each side keeps the whole game, checks every move against the rules, and sends its full state after each change,
// so a dropped connection mends itself. `net` is whichever connection this game uses: `online` or the Wi-Fi link.
const PORT = 47821, PROTOCOL = 1;
const wifi = window.AndroidNet || null;
let net = online;
let duel = null, duelOpen = false; // the friend game, and whether the Game tab is showing it
const link = { role: null, secret: 0, code: '', to: '', peer: 0, up: false, wrong: 0, tries: 0, state: 'off', timer: 0, note: '', via: 'web', key: '', ready: false, calling: null };
const myId = local.get('me', null) || (() => { const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''); local.set('me', id); return id; })();
const friendRating = () => data.progress.friendRating || { elo: 1000, games: 0 };
const showDuel = () => !!duel && duelOpen;
const other = side => (side === 'w' ? 'b' : 'w');

// ---------- the join code: this device's address and a small secret, with a check letter to catch typing slips ----------
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const toCode = (n, least) => { let s = ''; do { s = ABC[n % 31] + s; n = Math.floor(n / 31); } while (n); return s.padStart(least, ABC[0]); };
const checkOf = s => ABC[[...s].reduce((sum, c, i) => sum + ABC.indexOf(c) * (i + 2), 0) % 31];
function makeCode(ip, secret) {
  const [a, b, c, d] = ip.split('.').map(Number);
  const [kind, n] = a === 192 && b === 168 ? [0, c * 256 + d] : a === 10 ? [1, b * 65536 + c * 256 + d] : [2, ((a * 256 + b) * 256 + c) * 256 + d];
  const s = toCode((n * 64 + secret) * 4 + kind, 5);
  return s + checkOf(s);
}
function readCode(text) {
  const s = text.toUpperCase().replace(/[^A-Z0-9]/g, ''), main = s.slice(0, -1);
  if (isOnlineCode(s)) return { via: 'web', code: s };
  if (s.length < 6 || s.length > 10 || [...s].some(c => !ABC.includes(c)) || checkOf(main) !== s.at(-1)) return null;
  const v = [...main].reduce((n, c) => n * 31 + ABC.indexOf(c), 0), kind = v % 4, rest = Math.floor(v / 4), n = Math.floor(rest / 64);
  const byte = i => Math.floor(n / 256 ** i) % 256;
  const ip = kind === 0 ? [192, 168, byte(1), byte(0)] : kind === 1 ? [10, byte(2), byte(1), byte(0)] : kind === 2 ? [byte(3), byte(2), byte(1), byte(0)] : null;
  return ip && { via: 'wifi', ip: ip.join('.'), code: s };
}
const spaced = code => code.replace(/^(.{3})/, '$1 ');

// ---------- the connection ----------
const say = msg => { if (link.peer) net.send(link.peer, JSON.stringify(msg)); };
const use = via => { link.via = via; net = via === 'wifi' ? wifi : online; };
function hostOnline(code = newOnlineCode(), key = randomCode(24), calling = null) {
  use('web');
  Object.assign(link, { role: 'host', secret: 0, code, key, up: false, peer: 0, wrong: 0, state: 'waiting', note: '', ready: false, calling });
  net.host(code, key);
  return true;
}
function hostUp(secret) {
  use('wifi');
  const ip = net.address();
  if (!ip) { link.note = 'This device is not on Wi-Fi. Connect to the same Wi-Fi as your friend, then try again.'; return false; }
  Object.assign(link, { role: 'host', secret, code: makeCode(ip, secret), up: false, peer: 0, wrong: 0, state: 'waiting', note: '', ready: true, calling: null });
  net.host(PORT);
  return true;
}
function joinUp(target) {
  use(target.via);
  Object.assign(link, { role: 'guest', code: target.code, to: target.ip || '', up: false, peer: 0, tries: 0, state: 'joining', note: '', calling: target.calling || null });
  dialIn();
}
const dialIn = () => (link.via === 'wifi' ? net.join(link.to, PORT) : net.join(link.code));
// Tapping a friend needs no code: the two devices share a private room from their first game. Whoever taps first waits in it.
function callFriend(id) {
  const f = friends()[id], s = savedDuel();
  if (!f?.pair) return;
  if (s && s.friend === id) return resumeDuel();
  if (duel?.over && duel.friend === id) {
    if (link.up) return askAgain();
    duel.mine.again = true; // our last game stays open, so that the next one swaps colours and keeps its setup
  } else if (duel?.over) { duel = null; duelOpen = false; }
  if (link.state !== 'off') hangUp();
  joinUp({ via: 'web', code: f.pair, calling: id });
  showPage('friend:wait', false);
}
function hangUp() {
  clearTimeout(link.timer);
  if (link.state !== 'off') net?.close();
  Object.assign(link, { old: '', role: null, peer: 0, up: false, state: 'off', note: '', calling: null, ready: false, league: null });
}
function refresh() {
  showAsk();
  if (/^(friend|home)/.test(page || '')) renderPage();
  else if (!page && settings.tab === 'play' && showDuel()) render();
}
// ---------- friends, kept on this device only ----------
const friends = () => data.progress.friends || {};
function meet(who, more = {}) {
  if (!who.id) return;
  const old = friends()[who.id] || { won: 0, drawn: 0, lost: 0 };
  save('progress', 'friends', { ...friends(), [who.id]: { ...old, name: who.name, elo: who.elo, seen: Date.now(), ...more } });
}
// While Play a friend is open, look now and then for a friend who is waiting for us in our private room.
let looking = 0, lookupOn = false, callers = new Set();
function showCallers() {
  document.querySelectorAll('[data-waiting]').forEach(e => { const on = callers.has(e.dataset.waiting); e.textContent = on ? 'Waiting to play you now' : ''; e.closest('.mate').classList.toggle('calling', on); });
}
async function lookForCallers() {
  clearTimeout(looking);
  if (page !== 'friend' || lookupOn) return;
  const pairs = Object.entries(friends()).filter(([, f]) => f.pair);
  if (!pairs.length) return online.wake();
  if (!document.hidden) {
    lookupOn = true;
    const open = await online.waiting(pairs.map(([, f]) => f.pair));
    lookupOn = false;
    if (open) callers = new Set(pairs.filter(([, f]) => open.includes(f.pair)).map(([id]) => id));
    showCallers();
  }
  clearTimeout(looking); looking = setTimeout(lookForCallers, 8000);
}
function forget(id) { const all = { ...friends() }; delete all[id]; save('progress', 'friends', all); }
const cleanPair = x => (typeof x === 'string' && /^[2-9A-HJKMNP-Z]{24}$/.test(x) ? x : '');
const ago = at => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5); return n < 1 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const scoreWith = f => (f.won + f.drawn + f.lost ? `You ${f.won}, ${f.name} ${f.lost}${f.drawn ? `, ${count(f.drawn, 'draw')}` : ''}` : 'No finished games yet');
const drScore = f => (f?.draughts ? `Draughts: you ${f.draughts.won}, ${f.name} ${f.draughts.lost}${f.draughts.drawn ? `, ${count(f.draughts.drawn, 'draw')}` : ''}` : '');
const hello = () => ({ t: 'hello', v: PROTOCOL, plays: ['chess', 'draughts'], code: link.code, game: duel?.id || '', id: myId, name: settings.name, elo: friendRating().elo });
const text = (x, most) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, most) : '');
const whole = (x, low, high) => (Number.isInteger(x) && x >= low && x <= high ? x : null);
function netEvent(kind, id, dataText) {
  if (link.state === 'off') return;
  if (kind === 'hosting') { link.ready = true; link.note = ''; return refresh(); }
  if (kind === 'waking') { link.ready = false; return refresh(); }
  if (kind === 'fail' && link.calling && !(duel && !duel.over && duel.friend === link.calling)) {
    // Nobody is in our room yet, so wait in it. If the friend got there at the same moment, join them.
    if (dataText === 'join') return hostOnline(link.code, randomCode(24), link.calling), refresh();
    if (dataText === 'taken') return joinUp({ via: 'web', code: link.code, calling: link.calling });
  }
  if (kind === 'fail') {
    if (dataText === 'taken') { if (!duel || link.state === 'waiting') return hostOnline(), refresh(); link.timer = setTimeout(() => { if (link.role === 'host' && link.state === 'lost') net.host(link.code, link.key); }, 4000); return; }
    if (dataText === 'host') { link.note = 'Could not start the game on this device. Close Better Chess fully, open it and try again.'; link.state = 'failed'; }
    else if (duel && link.state !== 'joining' && (!duel.over || ++link.tries <= 40)) return retry();
    else if (dataText === 'offline' && link.calling && link.state === 'joining' && ++link.tries <= 10) // a short gap in the signal
      link.timer = setTimeout(() => { if (link.state === 'joining') dialIn(); }, 3000);
    else if (dataText === 'join' && link.via === 'web' && ++link.tries <= 20) { // the code is sound, so their app is probably in the background
      link.note = 'Looking for your friend. Ask them to open Better Chess and keep the code on their screen.';
      link.timer = setTimeout(() => { if (link.state === 'joining') dialIn(); }, 3000);
    }
    else { link.note = dataText === 'offline' ? 'Could not reach the server. Check your internet connection and try again.' : dataText === 'busy' ? 'That game already has two players.' : link.via === 'web' ? 'Could not find that game. Check the code, and that your friend still has it on their screen.' : 'Could not find that game. Check the code, and that both devices are on the same Wi-Fi.'; link.state = 'failed'; }
    return refresh();
  }
  if (kind === 'open' && link.role === 'guest') { link.peer = id; say(hello()); return; }
  if (kind === 'lost') {
    if (id !== link.peer) return;
    link.peer = 0; link.up = false;
    if (link.state === 'left' || link.state === 'failed') return;
    if (!duel) { link.note = 'The connection dropped. Try again.'; link.state = 'failed'; return refresh(); }
    link.state = 'lost'; goneFor();
    if (link.role === 'guest') retry();
    return refresh();
  }
  if (kind !== 'line') return;
  let m;
  try { m = JSON.parse(dataText); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (link.role === 'host' && m.t === 'hello') return greet(id, m);
  if (id !== link.peer) return;
  if (m.t === 'no') { link.note = text(m.why, 160) || 'That game is not open.'; link.state = 'failed'; net.drop(id); return refresh(); }
  if (m.t === 'game' && link.role === 'guest') return takeGame(m);
  if (m.t === 'state' && duel) return hear(m);
  if (m.t === 'league' && typeof m.key === 'string' && lgGet(m.key)?.members?.[duel?.friend]) return lgHear(m);
  if (m.t === 'bye' && duel) { link.state = 'left'; link.peer = 0; link.up = false; net.close(); if (duel.over) duel.say = `${duel.name} has left.`; else { duel.theirs.ended = true; settle(); } return show(); }
}
// A short drop mends itself. After this long without them, offer to end the game.
const GONE_MS = 12000;
function goneFor() {
  const d = duel;
  if (!d || d.over) return;
  clearTimeout(d.goneTimer);
  d.gone = false;
  d.goneTimer = setTimeout(() => { if (duel === d && !d.over && !link.up && link.state !== 'off') { d.gone = true; if (showDuel() && !page) sound('note'); refresh(); } }, GONE_MS);
}
// Bring the game back on screen, for news that should not be missed.
function show() {
  if (duel?.over && duel.banner && (page || !showDuel()) && (duel.mine.away || page === 'home')) { duelOpen = true; flipped = duel.side === 'b'; settings.tab = 'play'; return showPage(null); }
  refresh();
}
// Two players who meet again on the waiting page go back to the game they had.
function backToBoard() {
  if (page !== 'friend:wait') return refresh();
  duelOpen = true; flipped = duel.side === 'b'; settings.tab = 'play'; showPage(null);
}
function retry() {
  clearTimeout(link.timer);
  link.state = 'lost';
  link.timer = setTimeout(() => { if (link.state === 'lost' && duel) dialIn(); }, link.via === 'web' ? 3000 : 2000);
}
// The host checks who is asking. A friend coming back to a game in progress carries on where they were.
function greet(id, m) {
  const no = why => { net.send(id, JSON.stringify({ t: 'no', why })); net.drop(id); };
  if (m.v !== PROTOCOL) return no('One of you has an older Better Chess. Install the newest version on both devices.');
  if (m.code !== link.code) { if (++link.wrong >= 20) { hangUp(); link.note = 'Too many wrong codes, so the game was closed.'; refresh(); } return no('That code does not match. Check it and try again.'); }
  const who = { id: text(m.id, 32), name: text(m.name, 16) || 'Your friend', elo: whole(m.elo, 100, 4000) || 1000 };
  if (!who.id || who.id === myId) return no('That is your own code. Ask your friend for theirs.');
  if (link.calling && link.calling !== who.id) return no('That code is not for you.');
  if (duel && link.state !== 'waiting' && duel.friend !== who.id) return no('That game already has two players.');
  // An app from before draughts was added would take the game for chess.
  const again = duel && duel.friend === who.id && (!duel.over || m.game === duel.id), set = !again && link.league && lgSpec(link.league), kind = again ? duel.kind : set ? set.game : settings.duelSet.game;
  if (kind === 'draughts' && !(Array.isArray(m.plays) && m.plays.includes('draughts'))) { link.old = who.name; refresh(); return no('This is a game of draughts, which your version of Better Chess does not have yet. Update the app, or ask your friend for a chess game.'); }
  link.old = '';
  if (link.peer && link.peer !== id) net.drop(link.peer);
  Object.assign(link, { peer: id, up: true });
  if (again) { link.state = 'on'; duel.name = who.name; meet(who); sendGame(); backToBoard(); return; }
  link.state = 'on';
  if (set) return newGame(who, set.side, set);
  newGame(who, settings.duelSet.colour === 'any' ? 'wb'[Math.random() * 2 | 0] : settings.duelSet.colour);
}

// ---------- the game ----------
const HINT_LEVELS = { 800: 'Gentle, about 800', 1200: 'Fair, about 1200', 1600: 'Strong, about 1600', 0: 'The best move' };
settings.name = text(settings.name, 16);
// Every time the app opens, a friend game starts out even. Only the colour is remembered.
settings.duelSet = { game: 'chess', colour: settings.duelSet?.colour || 'any', offMe: [], offThem: [], hintsMe: 0, hintsThem: 0, hintLevel: 0, via: settings.duelSet?.via || 'web' };
// Pieces are taken off by row (0 is the back row, 1 the pawns) and file, so the same choice works for either colour.
function boardWithout(offW, offB) {
  const rows = START.split(' ')[0].split('/').map(r => [...r.replace('8', '........')]);
  for (const [side, off] of [['w', offW], ['b', offB]])
    for (const at of off) { const [r, f] = [at / 8 | 0, at % 8]; rows[side === 'w' ? 7 - r : r][f] = '.'; }
  const right = (c, row, f, rook) => (rows[row][f] === rook ? c : '');
  const castle = right('K', 7, 7, 'R') + right('Q', 7, 0, 'R') + right('k', 0, 7, 'r') + right('q', 0, 0, 'r');
  return `${rows.map(r => r.join('').replace(/\.+/g, d => d.length)).join('/')} w ${castle || '-'} - 0 1`;
}
// Choosing the other game starts again with all the pieces on.
function friendGame(game) { if (settings.duelSet.game !== game) Object.assign(settings.duelSet, { game, offMe: [], offThem: [] }); }
// Draughts men are counted from the back row, left to right as their own player sees them. At least one has to stay.
const DR_MEN = Array.from({ length: 12 }, (_, i) => i);
function menWithout(offW, offB) {
  const men = (off, sq) => DR_MEN.filter(i => !off.includes(i)).map(sq).sort((a, b) => a - b).join(',');
  return `B:W${men(offW, i => 29 - 4 * (i >> 2) + (i & 3))}:B${men(offB, i => 4 + 4 * (i >> 2) - (i & 3))}`;
}
const cleanMen = off => (Array.isArray(off) ? [...new Set(off.filter(x => whole(x, 0, 11) !== null))].slice(0, 11) : []);
const cleanOff = off => (Array.isArray(off) ? [...new Set(off.filter(x => whole(x, 0, 15) !== null && x !== 4))] : []); // never the king
const claims = () => ({ resign: false, away: false, ended: false, draw: null, accept: null, hints: 0, again: false, pass: false });
const cleanClaims = m => ({ resign: m?.resign === true, away: m?.away === true, ended: m?.ended === true, draw: whole(m?.draw, 0, 2000), accept: whole(m?.accept, 0, 2000), hints: whole(m?.hints, 0, 99) || 0, again: m?.again === true, pass: m?.pass === true });
function openDuel(spec) {
  const men = spec.kind === 'draughts', fen = (men ? menWithout : boardWithout)(spec.off.w, spec.off.b);
  duel = { mine: claims(), theirs: claims(), over: null, winner: null, mate: false, banner: false, say: '', change: null, leaving: null, ...spec, fen, ...replay([], fen, men ? Dr.Game : Game), sans: [] };
  duelOpen = true; hintSquares = []; selected = null; flipped = duel.side === 'b';
  settings.tab = 'play'; saveSettings(); token++;
}
function newGame(who, side, s = settings.duelSet) {
  meet(who, { pair: cleanPair(friends()[who.id]?.pair) || randomCode(24) });
  const me = side, them = other(side);
  openDuel({ id: 'f' + Date.now(), kind: s.game === 'draughts' ? 'draughts' : '', friend: who.id, name: who.name, elo: who.elo, side, off: { [me]: s.offMe, [them]: s.offThem }, max: { [me]: s.hintsMe, [them]: s.hintsThem }, hintLevel: s.hintLevel, league: s.league || null });
  duel.say = opening(duel); duel.notice = termsOf(duel); duel.fresh = true;
  keep(); sendGame(); showPage(null); sound('castle');
}
// What was changed for this game, in words, so that both players know before the first move.
const PIECES = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
function termsOf(d) {
  const lost = side => {
    if (d.kind) return d.off[side].length === 1 ? 'one man' : `${d.off[side].length} men`;
    const names = [...d.off[side]].sort((a, b) => a - b).map(at => (at < 8 ? PIECES[at] : 'pawn')), n = {};
    names.forEach(x => { n[x] = (n[x] || 0) + 1; });
    const parts = Object.entries(n).map(([x, k]) => (k === 1 ? `a ${x}` : `${k} ${x}s`).replace('a queen', 'the queen'));
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  };
  const them = other(d.side), mine = d.max[d.side], theirs = d.max[them], some = n => (n ? count(n, 'hint') : 'no hints'), out = [];
  if (d.off[d.side].length) out.push(`You start without ${lost(d.side)}.`);
  if (d.off[them].length) out.push(`${d.name} starts without ${lost(them)}.`);
  if (mine || theirs) out.push(mine === theirs ? `You each have ${some(mine)}.` : `You have ${some(mine)} and ${d.name} has ${some(theirs)}.`);
  return out.length ? `This game: ${out.join(' ')}` : '';
}
const opening = d => `${d.kind ? 'This is draughts. ' : ''}You have ${d.side === 'w' ? 'White' : 'Black'}, so ${(d.side === 'b') === !!d.kind ? 'you go' : `${d.name} goes`} first.`;
const sendGame = () => { const d = duel; say({ t: 'game', v: PROTOCOL, id: d.id, kind: d.kind, host: { id: myId, name: settings.name, elo: friendRating().elo }, side: other(d.side), off: d.off, max: d.max, hintLevel: d.hintLevel, sans: d.sans, mine: d.mine, yours: d.theirs, league: d.league || null, pair: friends()[d.friend]?.pair || '' }); };
function takeGame(m) {
  const id = text(m.id, 40), sans = Array.isArray(m.sans) ? m.sans.slice(0, 2000).map(x => text(x, 10)) : [];
  const host = { id: text(m.host?.id, 32), name: text(m.host?.name, 16) || 'Your friend', elo: whole(m.host?.elo, 100, 4000) || 1000 };
  if (!host.id || host.id === myId || (link.calling && link.calling !== host.id)) { hangUp(); link.note = 'That game is not with your friend.'; return refresh(); }
  Object.assign(link, { up: true, state: 'on', note: '' });
  meet(host, cleanPair(m.pair) ? { pair: m.pair } : {});
  if (duel?.id === id) { duel.name = text(m.host?.name, 16) || duel.name; hear({ id, sans, me: m.mine }); share(); return backToBoard(); } // back after a drop
  if (duel && !duel.over && duel.sans.length) { duel.theirs.ended = true; settle(); } // a different game: file the old one, never lose it
  const kind = m.kind === 'draughts' ? 'draughts' : '', tidy = kind ? cleanMen : cleanOff;
  openDuel({ id, kind, friend: host.id, name: host.name, elo: host.elo, side: m.side === 'b' ? 'b' : 'w', off: { w: tidy(m.off?.w), b: tidy(m.off?.b) }, max: { w: whole(m.max?.w, 0, 99) || 0, b: whole(m.max?.b, 0, 99) || 0 }, hintLevel: m.hintLevel in HINT_LEVELS ? +m.hintLevel : 0 });
  duel.league = lgCheck(m.league, duel);
  duel.mine = cleanClaims(m.yours); duel.theirs = cleanClaims(m.mine);
  for (const san of sans) { const move = duel.game.fromSan(san); if (!move) break; push(move); }
  duel.say = opening(duel); duel.notice = termsOf(duel); duel.fresh = true;
  keep(); showPage(null); sound('castle');
}
const share = () => say({ t: 'state', id: duel.id, sans: duel.sans, me: duel.mine, elo: friendRating().elo });
const keep = () => { const d = duel; local.set('duel', d && !d.over ? { id: d.id, kind: d.kind, friend: d.friend, name: d.name, elo: d.elo, side: d.side, off: d.off, max: d.max, hintLevel: d.hintLevel, sans: d.sans, mine: d.mine, theirs: d.theirs, league: d.league || null, role: link.role, secret: link.secret, code: link.code, via: link.via, key: link.key } : null); };
function push(m) {
  const d = duel;
  d.sans.push(d.game.san(m)); d.game.make(m); d.keys.push(d.game.key()); d.last = m; hintSquares = []; token++;
}
// What the other device says. It can only add its own legal move, and speak for its own player.
function hear(m) {
  const d = duel, before = d.theirs, was = d.over;
  if (m.id !== d.id || !Array.isArray(m.sans)) return;
  d.theirs = cleanClaims(m.me);
  d.theirs.hints = Math.max(before.hints, Math.min(d.theirs.hints, d.max[other(d.side)])); // a used hint stays used
  let moved = false;
  // One move in chess. In draughts, every jump of the same turn, in case the connection dropped part of the way through.
  if (!d.over && m.sans.length > d.sans.length && (d.kind || m.sans.length === d.sans.length + 1) && d.sans.every((x, i) => x === m.sans[i])) {
    while (d.sans.length < m.sans.length && d.game.turn !== d.side) {
      const next = m.sans[d.sans.length], move = typeof next === 'string' && d.game.fromSan(next.slice(0, 10));
      if (!move) break;
      push(move); d.say = ''; moved = true;
    }
  }
  const used = d.theirs.hints - before.hints;
  if (used > 0 && !d.over) { const left = d.max[other(d.side)] - d.theirs.hints; d.notice = `${d.name} used a hint. ${left ? `${count(left, 'hint')} left.` : 'That was their last one.'}`; sound('note'); }
  else if (moved && d.notice && !d.fresh) d.notice = '';
  d.fresh = used > 0; // the news stays on show until the move after it
  if (d.theirs.away !== before.away && !d.over) { d.notice = d.theirs.away ? `${d.name} has left the game for now. They can come back and carry on.` : `${d.name} is back.`; d.fresh = true; sound('note'); }
  settle();
  if (d.over && !was) share(); // so that they get my new rating
  if (d.over && whole(m.elo, 100, 4000)) meet({ id: d.friend, name: d.name, elo: m.elo }); // their rating after the game
  if (d.over && d.mine.again && d.theirs.again) return rematch();
  if (d.over && d.theirs.again && !before.again) { if (d.mine.pass) { d.mine.pass = false; share(); } d.banner = true; sound('note'); }
  if (d.over && d.theirs.pass && !before.pass && d.mine.again) { d.mine.again = false; d.said = `${d.name} can't play again just now.`; share(); }
  keep(); show();
  if (moved && showDuel() && !page && settings.tab === 'play') slide();
  else if (moved) sound('move');
}
// A draw offer stands until the other player moves instead.
const turnAt = i => (i % 2 ? 'b' : 'w');
const moverAt = (d, i) => (d.kind ? d.game.legs[i].side : turnAt(i));
const offerOpen = (d, claim, answerer) => claim.draw !== null && claim.draw <= d.sans.length && !d.sans.some((_, i) => i >= claim.draw && moverAt(d, i) === answerer);
function settle() {
  const d = duel, them = other(d.side);
  if (d.over) return;
  const r = d.game.result(d.keys);
  if (r) return finishDuel(r.winner ? `${r.reason}. ${r.winner === d.side ? 'You win.' : `${d.name} wins.`}` : `Draw: ${r.reason.toLowerCase()}.`, r.winner);
  if (d.theirs.ended) return finishDuel(`${d.name} ended the game.`, null, true);
  if (d.mine.ended) return finishDuel('You ended the game.', null, true);
  if (d.theirs.resign) return finishDuel(`${d.name} resigned. You win.`, d.side);
  if (d.mine.resign) return finishDuel(`You resigned. ${d.name} wins.`, them);
  if ((d.mine.draw !== null && d.theirs.accept === d.mine.draw) || (d.theirs.draw !== null && d.mine.accept === d.theirs.draw)) return finishDuel('Draw: agreed.', null);
}
function finishDuel(words, winner, unfinished = false) {
  const d = duel, own = d.sans.filter((_, i) => moverAt(d, i) === d.side).length;
  Object.assign(d, { notice: '', over: words, say: words, winner, unfinished, gone: false, mate: /^Checkmate/.test(words), banner: true, leaving: null });
  d.unrated = d.kind ? 'draughts' : unfinished ? 'it was not finished' : d.off.w.length || d.off.b.length ? 'pieces were taken off' : d.max.w !== d.max.b ? 'only one side had those hints' : own < 5 ? 'it was too short' : '';
  if (!d.unrated) {
    const r = friendRating(), score = winner === null ? 0.5 : winner === d.side ? 1 : 0;
    const after = Math.max(100, Math.round(r.elo + (r.games < 10 ? 40 : 20) * (score - 1 / (1 + 10 ** ((d.elo - r.elo) / 400)))));
    d.change = { before: r.elo, after };
    save('progress', 'friendRating', { elo: after, games: r.games + 1, last: Date.now() });
  }
  if (d.league && !unfinished) lgRecord(d);
  const f = friends()[d.friend];
  if (f && !unfinished) { const k = winner === null ? 'drawn' : winner === d.side ? 'won' : 'lost'; const t = f.draughts || { won: 0, drawn: 0, lost: 0 }; meet({ id: d.friend, name: d.name, elo: f.elo }, d.kind ? { draughts: { ...t, [k]: t[k] + 1 } } : { [k]: f[k] + 1 }); }
  if (d.sans.length && !d.kind) {
    // File it under whichever opening it shares the most positions with.
    const overlap = o => d.keys.slice(1).filter(k => bookMoves(o, o.lines.map(l => l.id), k).length).length;
    const o = [...BOOK].sort((a, b) => overlap(b) - overlap(a))[0];
    save('games', d.id, { date: Date.now(), opening: o.id, side: d.side, start: 0, level: levelOf(settings.level), sans: d.sans.join(' '), result: unfinished ? 'Not finished' : winner === null ? 'Draw' : winner === d.side ? 'Won' : 'Lost', hints: d.mine.hints, note: '', rating: '', friend: d.name, friendId: d.friend, ...(d.off.w.length || d.off.b.length ? { fen: d.fen } : {}) });
  }
  local.set('duel', null);
}
function rematch() {
  if (link.role !== 'host') return refresh();
  const d = duel, me = d.side, them = other(me);
  newGame({ id: d.friend, name: d.name, elo: friends()[d.friend]?.elo || d.elo }, them, { game: d.kind || 'chess', offMe: d.off[me], offThem: d.off[them], hintsMe: d.max[me], hintsThem: d.max[them], hintLevel: d.hintLevel });
}
// A rematch keeps the setup and swaps colours. If the two are no longer connected, wait in their private room instead: no code either way.
function askAgain() {
  const d = duel;
  if (!link.up) return friends()[d.friend]?.pair ? callFriend(d.friend) : showPage('friend');
  d.mine.again = true; d.mine.pass = false; d.said = ''; d.banner = true;
  share(); showAsk();
  if (d.theirs.again) rematch(); else backOn();
}
function backOn() { duelOpen = true; flipped = duel.side === 'b'; settings.tab = 'play'; if (page) showPage(null); else render(); }
function notNow() { duel.mine.pass = true; share(); showAsk(); refresh(); }
const wanted = () => !!duel?.over && link.up && duel.theirs.again && !duel.mine.again && !duel.mine.pass;
const asked = () => !!duel?.over && link.up && duel.mine.again;
// If they ask while you are on another page, the question follows you there.
function showAsk() {
  const on = wanted() && !(!page && settings.tab === 'play' && showDuel()), box = $('askbar');
  if (!on) return box?.remove();
  if (box) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="askbar" role="alert"><b>${esc(duel.name)} wants a rematch</b><button class="primary" id="askyes">Play</button><button id="askno">Not now</button></div>`);
  $('askyes').onclick = askAgain; $('askno').onclick = notNow;
}
function duelMove(m) {
  push(m); duel.say = ''; duel.notice = '';
  settle(); share(); keep(); render(); slide(OWN_SLIDE_MS);
}
const hintsLeft = () => duel.max[duel.side] - duel.mine.hints;
async function duelHint() {
  const d = duel, at = d.sans.length;
  if (!onMove || d.looking || hintsLeft() < 1) return;
  d.mine.hints++; d.looking = true; d.say = 'Looking…';
  share(); keep(); render(); // your friend hears about it straight away
  if (d.kind) {
    const path = d.game.chain >= 0 ? drRest(d.game) : await drThink(d.game, { 800: 1, 1200: 2, 1600: 3 }[d.hintLevel] || 4);
    d.looking = false;
    if (duel !== d || d.over || d.sans.length !== at) return;
    hintSquares = [Dr.cellOf(path[0]), Dr.cellOf(path[1])];
    d.say = `Hint: ${path.map(n => n + 1).join(pathLegs(path)[0].includes('x') ? 'x' : '-')}.`;
    return render();
  }
  const level = LEVELS[d.hintLevel];
  const r = await think(fenOf(d.game), level ? { ...level, history: d.keys } : { maxDepth: 20, timeMs: 1500, history: d.keys, style: 'best', margin: 1 });
  d.looking = false;
  if (duel !== d || d.over || d.sans.length !== at) return;
  const m = d.game.moves().find(x => uciOf(x) === r.uci);
  hintSquares = [m.from, m.to];
  d.say = `Hint: ${d.game.san(m)}.${level ? ` This is a hint at about ${d.hintLevel}, so check it before you trust it.` : HINT_WHY[r.why] ? ' ' + HINT_WHY[r.why] : ''}`;
  render();
}
function quitDuel() {
  say({ t: 'bye' });
  hangUp(); duel = null; duelOpen = false; hintSquares = []; token++; local.set('duel', null);
}
function resumeDuel() {
  if (!duel) {
    const s = local.get('duel', null);
    if (!s) return;
    openDuel({ id: s.id, kind: s.kind || '', friend: s.friend, name: s.name, elo: s.elo, side: s.side, off: s.off, max: s.max, hintLevel: s.hintLevel, league: s.league || null });
    Object.assign(duel, { mine: s.mine, theirs: s.theirs, say: 'Waiting for your friend to come back.' });
    for (const san of s.sans) push(duel.game.fromSan(san));
    if (s.via === 'web') { if (s.role === 'host') hostOnline(s.code, s.key, s.friend); else joinUp({ via: 'web', code: s.code, calling: s.friend }); link.state = 'lost'; }
    else if (wifi && s.role === 'host') { if (hostUp(s.secret)) link.state = 'lost'; }
    else if (wifi) { const to = readCode(s.code); if (to) { joinUp(to); link.state = 'lost'; } }
  }
  duelOpen = true; flipped = duel.side === 'b'; settings.tab = 'play';
  if (duel.mine.away) { duel.mine.away = false; share(); keep(); }
  showPage(null);
}
const linkText = d => {
  if (link.state === 'on') return '';
  if (link.state === 'left') return `${esc(d.name)} has left the game.`;
  if (d.over) return link.up ? '' : `${esc(d.name)} is no longer connected.`;
  return link.role === 'host' ? `${link.note ? esc(link.note) : `${esc(d.name)} is not connected. ${link.via === 'web' && !link.ready ? 'Reconnecting…' : link.code.length > 10 ? 'They can come back by opening Better Chess.' : `They can rejoin with code <b>${spaced(link.code)}</b>.`}`}` : `Lost touch with ${esc(d.name)}. Trying again…${link.via === 'wifi' ? ' <button id="dcode">Type a new code</button>' : ''}`;
};
function renderDuel() {
  const d = duel, mine = d.game.turn === d.side, them = other(d.side), left = hintsLeft();
  view = { game: d.game, last: d.last };
  onMove = !d.over && mine ? duelMove : null;
  const offered = !d.over && offerOpen(d, d.theirs, d.side) && d.no !== d.theirs.draw, waiting = !d.over && offerOpen(d, d.mine, them);
  const buttons = d.over
    ? `<div class="game over${d.kind ? ' two' : ''}"><button class="primary" id="dagain" ${asked() ? 'disabled' : ''}>${asked() ? 'Asked…' : 'Rematch'}</button>${d.kind ? '' : `<button id="dreview" ${d.sans.length ? '' : 'disabled'}>See how I played</button>`}<button id="dleave">Leave</button></div>`
    : `<div class="game duel${d.max[d.side] ? '' : ' two'}">${d.max[d.side] ? `<button class="primary" id="dhint" ${onMove && left > 0 && !d.looking ? '' : 'disabled'}>Hint (${left} left)</button>` : ''}<button id="ddraw" ${waiting || !link.up ? 'disabled' : ''}>${waiting ? 'Draw offered' : 'Offer draw'}</button><button id="resign">Resign</button></div>`;
  const ask = d.leaving === 'away' ? `<div class="sure" role="group" aria-label="Are you sure?"><p>Leave this game? ${esc(d.name)} will be told.</p><button id="daway">Leave for now</button><button id="dend" class="danger">End the game</button><button id="stay">Keep playing</button></div>`
    : d.leaving ? `<div class="sure" role="group" aria-label="Are you sure?"><p>Resign? ${esc(d.name)} wins the game.</p><button id="dyes" class="danger">Yes, resign</button><button id="stay">Keep playing</button></div>`
    : offered ? `<div class="sure" role="group" aria-label="Draw offer"><p>${esc(d.name)} offers a draw.</p><button id="daccept">Accept</button><button id="dno">No thanks</button></div>`
    : wanted() && !d.banner ? `<div class="sure" role="group" aria-label="Rematch"><p>${esc(d.name)} wants a rematch.</p><button id="dplay">Play</button><button id="dpass">Not now</button></div>` : '';
  const terms = [d.notice === termsOf(d) ? '' : esc(termsOf(d).replace('This game: ', '')), d.max.w || d.max.b ? `Hints used: you ${d.mine.hints}, ${esc(d.name)} ${d.theirs.hints}.` : 'No hints in this game.'].filter(Boolean).join(' ');
  const news = linkText(d);
  $('panel').innerHTML = `<div class="gamehead"><h2>You v ${esc(d.name)}</h2><span class="muted">${d.over ? 'game over' : mine ? 'Your move' : `${esc(d.name)}'s move`}</span></div>
    ${buttons}${ask}${news ? `<p class="line off" role="status">${news}</p>` : ''}${d.notice ? `<p class="line notice" role="alert">${esc(d.notice)}</p>` : ''}
    <div class="gamemoves">${d.kind ? drMoves(d.game.legs) : movesHtml(d.sans.map(san => ({ san })), d.sans.length)}</div><div class="say" aria-live="polite">${esc(!d.over && mustJump(d.game) ? `${d.say ? d.say + '\n' : ''}You have a jump, so you must take it.` : d.say)}</div>
    <p class="muted status">${d.kind ? `You have ${count(d.game.count(d.side), 'piece')}, ${esc(d.name)} has ${d.game.count(them)}. ` : ''}${terms}</p><div class="row later"><button id="flip2">Flip board</button></div>`;
  if (d.kind) drWay();
  const list = document.querySelector('.gamemoves .moves');
  if (list) list.scrollTop = list.scrollHeight;
  const on = (id, f) => { if ($(id)) $(id).onclick = f; };
  const tell = () => { settle(); share(); keep(); render(); };
  on('flip2', () => $('flip').click());
  on('dhint', duelHint);
  on('ddraw', () => { d.mine.draw = d.sans.length; d.say = `You offered a draw. It stands until ${d.name} moves.`; tell(); });
  on('daccept', () => { d.mine.accept = d.theirs.draw; tell(); if (d.over) sound('drawn'); });
  on('dno', () => { d.no = d.theirs.draw; render(); });
  on('resign', () => { d.leaving = d.leaving === 'end' ? null : 'end'; render(); $('stay')?.focus(); document.querySelector('.sure')?.scrollIntoView({ block: 'nearest' }); });
  on('daway', () => { d.leaving = null; d.mine.away = true; share(); keep(); showPage('home'); });
  on('dend', () => { d.mine.ended = true; tell(); });
  on('stay', () => { d.leaving = null; render(); });
  on('dyes', () => { d.mine.resign = true; tell(); sound('lost'); });
  const look = () => { d.banner = false; duelOpen = false; settings.tab = 'review'; analyse(d.id); };
  on('dagain', askAgain); on('dplay', askAgain); on('dpass', notNow); on('dreview', look); on('dleave', () => showPage('home'));
  on('dcode', () => showPage('friend:join'));
  if (d.gone && !d.over) {
    $('boardwrap').insertAdjacentHTML('beforeend', `<div id="ending" class="draw" role="alert"><strong>${esc(d.name)} has gone</strong>
      <span>Their app may be closed, or ${link.via === 'web' ? 'offline' : 'off the Wi-Fi'}.</span><span class="small">${link.role === 'host' && link.code.length <= 10 ? `They can come back with code ${spaced(link.code)}.` : 'This device keeps trying to reach them.'}</span>
      <div class="row"><button id="goneend">End the game</button><button id="gonewait">Keep waiting</button></div></div>`);
    on('goneend', () => { d.mine.ended = true; tell(); }); on('gonewait', () => { d.gone = false; goneFor(); render(); });
  }
  if (d.over && d.banner) {
    const kind = d.winner === null ? 'draw' : d.winner === d.side ? 'won' : 'lost', c = d.change;
    d.cardAt ||= Date.now();
    const still = Date.now() - d.cardAt > 1500 ? ' still' : ''; // it drops in once, then only its words change
    const news = wanted() ? `${d.name} wants a rematch!` : asked() ? `Waiting for ${d.name} to say yes…` : d.said || (link.up ? '' : `${d.name} is no longer connected. Rematch will wait for them.`);
    $('boardwrap').insertAdjacentHTML('beforeend', `<div id="ending" class="${kind}${still}" role="status"><strong>${d.mate ? 'Checkmate' : d.unfinished ? 'Game over' : kind === 'draw' ? 'Draw' : 'Game over'}</strong>
      <span>${kind === 'won' ? 'You win!' : kind === 'lost' ? `${esc(d.name)} wins` : esc(d.over.replace(/^Draw: /, ''))}</span>
      <span class="small">${c ? `Friends rating ${c.after >= c.before ? 'up' : 'down'} ${Math.abs(c.after - c.before)}, now ${c.after}` : d.kind ? esc(d.unfinished ? 'Not counted, as it was not finished' : drScore(friends()[d.friend]) || '') : `Not rated: ${esc(d.unrated)}.`}</span>
      ${news ? `<b class="small">${esc(news)}</b>` : ''}
      <div class="row">${asked() ? '' : `<button id="endagain">${wanted() ? 'Play' : 'Rematch'}</button>`}${wanted() ? '<button id="endpass">Not now</button>' : ''}</div>
      <div class="row">${d.sans.length && !d.kind ? '<button id="endreview">See how I played</button>' : ''}<button id="endclose">Look at the board</button></div></div>`);
    if (d.mate) $('boardwrap').dataset.end = kind;
    on('endreview', look); on('endagain', askAgain); on('endpass', notNow); on('endclose', () => { d.banner = false; render(); });
  }
}

// ---------- setting up ----------
function menPicker() {
  const s = settings.duelSet, black = s.colour === 'b';
  const row = (who, r) => Array.from({ length: 8 }, (_, c) => {
    const col = who === 'me' ? c : 7 - c, real = (r + col) % 2 === 0, i = r * 4 + (col >> 1), gone = (who === 'me' ? s.offMe : s.offThem).includes(i);
    return real ? `<button class="pick men${gone ? ' gone' : ''}" data-who="${who}" data-at="${i}" aria-pressed="${!gone}" aria-label="${who === 'me' ? 'Your' : "Your friend's"} man ${i + 1}">${pieceSvg((who === 'me') !== black ? 'O' : 'o')}</button>` : '<i class="pick light"></i>';
  }).join('');
  return `<p class="side">Your friend</p><div class="picks">${[0, 1, 2].map(r => row('them', r)).join('')}</div><div class="picks">${[2, 1, 0].map(r => row('me', r)).join('')}</div><p class="side">You</p>`;
}
function piecePicker() {
  if (settings.duelSet.game === 'draughts') return menPicker();
  const s = settings.duelSet, black = s.colour === 'b', names = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'], letters = 'rnbqkbnr';
  const cell = (who, r, f) => {
    const list = who === 'me' ? s.offMe : s.offThem, at = r * 8 + f, gone = list.includes(at), low = r ? 'p' : letters[f], white = (who === 'me') !== black;
    const label = `${who === 'me' ? 'Your' : "Your friend's"} ${'abcdefgh'[f]}-file ${r ? 'pawn' : names[f]}`;
    return `<button class="pick${gone ? ' gone' : ''}" data-who="${who}" data-at="${at}" aria-pressed="${!gone}" aria-label="${label}" ${low === 'k' ? 'disabled' : ''}>${pieceSvg(white ? low.toUpperCase() : low)}</button>`;
  };
  const files = black ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7], row = (who, r) => files.map(f => cell(who, r, f)).join('');
  return `<p class="side">Your friend</p><div class="picks">${row('them', 0)}${row('them', 1)}</div><div class="picks">${row('me', 1)}${row('me', 0)}</div><p class="side">You</p>`;
}
// The chosen setup in words, or nothing for an even game.
function setupText() {
  const s = settings.duelSet;
  return termsOf({ kind: s.game === 'draughts' ? 'draughts' : '', side: 'w', name: 'Your friend', off: { w: s.offMe, b: s.offThem }, max: { w: s.hintsMe, b: s.hintsThem } }).replace('This game: ', '').replaceAll('and Your friend', 'and your friend');
}
const JOIN_LINK = 'https://serviceplz.uk/better-chess/play/#join=';
const CALL_LINK = 'https://serviceplz.uk/better-chess/play/#friend=';
const canShare = () => !!(wifi?.share || navigator.share || navigator.clipboard);
async function shareCode() {
  const words = friends()[link.calling] ? `${settings.name || 'Your friend'} has challenged you to a game of ${settings.duelSet.game === 'draughts' ? 'draughts on ' : ''}Better Chess! Open Better Chess, tap Play a friend, then tap Play next to ${settings.name || 'their name'}. If you play in your browser, use this link: ${CALL_LINK}${myId}` : `Play me at ${settings.duelSet.game === 'draughts' ? 'draughts on ' : ''}Better Chess. Open ${JOIN_LINK}${link.code} or type the code ${spaced(link.code)} in the app.`;
  if (wifi?.share) return wifi.share(words);
  try { if (navigator.share) return await navigator.share({ text: words }); await navigator.clipboard.writeText(words); $('shared').textContent = 'Copied. Paste it to your friend.'; } catch { /* closed without sending */ }
}
const POLICY = '<a href="https://serviceplz.uk/better-chess/privacy.html" target="_blank" rel="noopener">Privacy policy</a>';
function renderFriend(el, step) {
  const s = settings.duelSet, note = link.note ? `<p class="line off" role="alert">${esc(link.note)}</p>` : '';
  const nameBox = `<label class="field">Your name<input id="myname" maxlength="16" autocomplete="off" value="${esc(settings.name)}" placeholder="A nickname is fine"></label>`;
  const named = () => { settings.name = text($('myname').value, 16) || 'Player'; saveSettings(); };
  const mates = Object.entries(friends()).sort((a, b) => b[1].seen - a[1].seen);
  if (step?.startsWith('who-')) {
    const id = step.slice(4), f = friends()[id];
    if (!f) return showPage('friend', false);
    const games = Object.entries(data.games).filter(([, g]) => g.friendId === id).sort((a, b) => b[1].date - a[1].date);
    el.innerHTML = head(esc(f.name)) + `<section><p><b>${esc(scoreWith(f))}</b>${f.draughts ? `<br><b>${esc(drScore(f))}</b>` : ''}</p><p class="muted">Rated ${f.elo} when you last connected, ${ago(f.seen)}.</p></section>
      <div class="row">${f.pair ? `<button class="primary big" id="callthem">Play ${esc(f.name)}</button>` : ''}</div>
      ${games.length ? `<section><h3>Your games together</h3><div class="gamelist">${games.slice(0, 30).map(([gid, g]) => `<button class="tile" data-friendgame="${esc(gid)}"><span><b>${esc(g.result)}</b><span>${new Date(g.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${count(Math.ceil(g.sans.split(' ').length / 2), 'move')}</span></span></button>`).join('')}</div></section>` : ''}
      <section id="removing"><p class="muted">This is saved only on this device. ${esc(f.name)} is not told if you remove them, and can only play you again with a new code.</p><button id="unfriend">Remove ${esc(f.name)}</button></section>`;
    if ($('callthem')) $('callthem').onclick = () => { if (!settings.name) settings.name = 'Player'; callFriend(id); };
    el.querySelectorAll('[data-friendgame]').forEach(b => b.onclick = () => openGame(b.dataset.friendgame));
    $('unfriend').onclick = () => {
      $('removing').innerHTML = `<p>Remove ${esc(f.name)} from your friends? Your saved games stay in My progress.</p><div class="row"><button id="unyes" class="danger">Yes, remove</button><button id="unno">Keep</button></div>`;
      $('unyes').onclick = () => { forget(id); showPage('friend', false); }; $('unno').onclick = renderPage; $('unno').focus();
    };
  } else if (step !== 'wait' && step !== 'join') {
    const hints = [0, 1, 2, 3, 5].map(n => [n, n || 'None']), r = friendRating(), via = wifi && s.via === 'wifi' ? 'wifi' : 'web';
    el.innerHTML = head('Play a friend') + note + lgTile()
      + (mates.length ? `<section><h3>Your friends</h3><div class="mates">${mates.map(([id, f]) => `<div class="mate"><button class="who" data-mate="${esc(id)}"><b>${esc(f.name)}</b><span>${esc(f.draughts && !(f.won + f.drawn + f.lost) ? drScore(f) : [scoreWith(f), drScore(f)].filter(Boolean).join('. '))}</span><span>Rated ${f.elo}, last played ${ago(f.seen)}</span><span class="now" role="status" data-waiting="${esc(id)}"></span></button>${f.pair ? `<button class="primary" data-call="${esc(id)}" aria-label="Play ${esc(f.name)}">Play</button>` : ''}</div>`).join('')}</div></section>` : '')
      + `<h3 class="or">Set up your game</h3>
      <section><h3>Which game</h3>${chips('game', [['chess', 'Chess'], ['draughts', 'Draughts']], s.game, 'Which game')}</section>
      <section>${nameBox}<h3>You play</h3>${chips('colour', [['any', 'By chance'], ['w', 'White'], ['b', 'Black']], s.colour, 'Your colour')}
        ${wifi ? `<h3>How to connect</h3>${chips('via', [['web', 'Online play'], ['wifi', 'Local network play']], via, 'How to connect')}${via === 'wifi' ? '<p class="muted">Android only. Both devices need the app and the same Wi-Fi.</p>' : ''}` : ''}</section>
      <section><h3>Pieces</h3><p class="muted">Tap a piece to take it off, and again to put it back.</p>${piecePicker()}</section>
      <section><h3>Hints for you</h3>${chips('hme', hints, s.hintsMe, 'Hints for you')}<h3>Hints for your friend</h3>${chips('hthem', hints, s.hintsThem, 'Hints for your friend')}
        ${s.hintsMe || s.hintsThem ? `<h3>How good the hints are</h3>${chips('hlevel', Object.entries(HINT_LEVELS).sort((a, b) => (+a[0] || 9999) - (+b[0] || 9999)).map(([k, t]) => [k, s.game === 'draughts' ? t.split(',')[0] : t]), s.hintLevel, 'How good the hints are')}<p class="muted">When anyone uses a hint, the other player is told.</p>` : ''}</section>
      <div class="getcode"><p>${setupText() ? `${setupText()} <button id="plain">Reset to even</button>` : `Even game${s.game === 'draughts' ? ' of draughts' : ''}: all the pieces, no hints.`}</p><div class="two"><button class="primary big" id="getcode">Start a game</button><button class="big" id="tojoin">Join a friend's game</button></div></div>
      <p class="muted">${via === 'web' ? `Your name, friends rating and moves pass through our server to your friend. We do not keep them. ${POLICY}` : 'No internet needed. Your name, friends rating and moves go straight to your friend\'s device.'}</p>
      <p class="muted">Your friends rating is <b>${r.elo}</b>${r.games ? ` after ${count(r.games, 'rated game')}` : ' to start with'}. It is for chess. Games with pieces off, or with different hints, are not rated.</p>`;
    const set = change => { named(); Object.assign(s, change); saveSettings(); const y = scrollY; renderPage(); scrollTo(0, y); };
    $('tojoin').onclick = () => { named(); link.note = ''; showPage('friend:join'); };
    $('myname').onchange = named;
    bindChips(el, { game: v => { named(); friendGame(v); }, colour: v => { named(); s.colour = v; }, via: v => { named(); s.via = v; link.note = ''; }, hme: v => { named(); s.hintsMe = +v; }, hthem: v => { named(); s.hintsThem = +v; }, hlevel: v => { named(); s.hintLevel = +v; } });
    el.querySelectorAll('[data-mate]').forEach(b => b.onclick = () => { named(); showPage('friend:who-' + b.dataset.mate); });
    showCallers(); lookForCallers();
    el.querySelectorAll('[data-call]').forEach(b => b.onclick = () => { named(); callFriend(b.dataset.call); });
    if ($('plain')) $('plain').onclick = () => { set({ offMe: [], offThem: [], hintsMe: 0, hintsThem: 0, hintLevel: 0 }); $('getcode').focus({ preventScroll: true }); };
    el.querySelectorAll('.pick').forEach(b => b.onclick = () => {
      const key = b.dataset.who === 'me' ? 'offMe' : 'offThem', at = +b.dataset.at, where = `[data-who=${b.dataset.who}][data-at="${at}"]`;
      if (s.game === 'draughts' && !s[key].includes(at) && s[key].length > 10) return; // one man has to stay
      set({ [key]: s[key].includes(at) ? s[key].filter(x => x !== at) : [...s[key], at] });
      el.querySelector(where).focus({ preventScroll: true });
    });
    $('getcode').onclick = () => { named(); hangUp(); if (via === 'web' ? hostOnline() : hostUp(Math.random() * 64 | 0)) showPage('friend:wait', false); else renderPage(); };
  } else if (step === 'wait' && link.league && lgSpec(link.league)) {
    const L = lgGet(link.league.key), set = lgSpec(link.league), name = esc(lgName(L, set.them));
    const terms = termsOf({ kind: set.game === 'draughts' ? 'draughts' : '', side: 'w', name: lgName(L, set.them), off: { w: set.offMe, b: set.offThem }, max: { w: set.hintsMe, b: set.hintsThem } }).replace('This game: ', '') || 'Even game.';
    el.innerHTML = head(`Waiting for ${name}`) + (link.state !== 'waiting' && link.state !== 'joining' ? note : `<section class="codebox" role="status"><p>${link.ready ? `The game starts as soon as ${name} opens <b>Leagues</b> and taps Play.` : 'Connecting…'}</p>${link.ready ? '' : '<p class="muted">The first time can take up to a minute.</p>'}</section>`) + `<section><p><b>${esc(L.rules.name)}</b><br>You have ${set.side === 'w' ? 'White' : 'Black'}. ${esc(terms)}</p></section>`;
  } else if (step === 'wait') {
    const setup = `<section><p><b>${setupText() ? 'Handicap game' : 'Even game'}${s.game === 'draughts' ? ' of draughts' : ''}</b><br>${setupText() || 'All the pieces, no hints.'}</p></section>`, f = friends()[link.calling];
    const oldApp = link.old ? `<p class="line off" role="alert">${esc(link.old)} has an older Better Chess without draughts. Ask them to update it, or start a chess game.</p>` : '';
    const slow = '<p class="muted">The first time can take up to a minute.</p>';
    el.innerHTML = head(f ? `Waiting for ${esc(f.name)}` : 'Waiting for your friend') + oldApp + (link.state !== 'waiting' && link.state !== 'joining' ? note
      : !link.ready ? `<section class="codebox" role="status"><p>Connecting…</p>${slow}</section>`
      : f ? `<section class="codebox" role="status">${canShare() ? `<p><button class="primary big" id="sharecode">Send ${esc(f.name)} a challenge</button></p><p class="muted" id="shared" role="status"></p>` : ''}<p>If ${esc(f.name)} opens <b>Play a friend</b>, they will see that you are waiting.</p><p class="muted">The game starts as soon as they tap Play. Come back to this page after sending.</p></section>${setup}`
      : `<section class="codebox"><p>Your code</p><b class="code">${spaced(link.code)}</b>${link.via === 'web' && canShare() ? '<p><button class="primary big" id="sharecode">Send it to your friend</button></p><p class="muted" id="shared" role="status"></p>' : ''}<p class="muted">On the other device, open Better Chess, tap <b>Play a friend</b>, then <b>Join a friend's game</b>, and type this in.</p><p class="muted">${link.via === 'web' ? 'Keep this page open until they join.' : 'Local network play, on Android only. Both devices need to be on the same Wi-Fi.'}</p></section>${setup}`);
    if ($('sharecode')) $('sharecode').onclick = shareCode;
  } else if (step === 'join') {
    const busyNow = link.state === 'joining';
    online.wake();
    el.innerHTML = head('Join a friend\'s game') + note + `<section>${nameBox}<label class="field">Your friend's code<input id="codein" class="code" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(link.typed || '')}" placeholder="ABC 2345"></label>
      <p class="muted">Your friend sees it after tapping <b>Start a game</b>. Whoever starts the game chooses the pieces and hints.</p><p class="muted">Your name, friends rating and moves are sent to your friend. Online, they pass through our server, which does not keep them. ${POLICY}</p></section><div class="row"><button class="primary big" id="dojoin" ${busyNow ? 'disabled' : ''}>${busyNow ? 'Joining…' : 'Join'}</button></div>`;
    $('myname').onchange = named;
    $('codein').oninput = e => { link.typed = e.target.value; };
    const go = () => {
      named();
      const to = readCode($('codein').value);
      link.typed = $('codein').value.toUpperCase();
      if (link.state !== 'off') hangUp();
      if (!to) link.note = 'That code is not right. Check each letter and try again.';
      else if (to.via === 'wifi' && !wifi) link.note = 'That is a local network code, which only works in the Android app. Ask your friend to choose Online play.';
      else joinUp(to);
      renderPage();
    };
    $('dojoin').onclick = go;
    $('codein').onkeydown = $('myname').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
}
const savedDuel = () => (duel && !duel.over ? duel : duel ? null : local.get('duel', null));
