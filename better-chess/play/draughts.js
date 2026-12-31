// The Draughts part of the app: lessons, puzzles and games against the computer, on the same board as chess.
// The rules and the computer player are in draughtsengine.js. Friend games are in friend.js, which plays either game.
const Dr = DraughtsLib();
const isDraughts = () => settings.tab === 'draughts' || (settings.tab === 'play' && showDuel() && duel.kind === 'draughts');
const drSaved = Object.assign({ lessons: {}, puzzles: {}, score: { won: 0, drawn: 0, lost: 0 }, level: 2, side: 'b', current: null }, local.get('draughts', {}));
const drSave = () => local.set('draughts', drSaved);
const DR_LEVELS = { 1: ['Easy', 'Makes plenty of mistakes'], 2: ['Medium', 'Sees simple shots'], 3: ['Hard', 'Rarely gives a man away'], 4: ['Expert', 'As strong as it gets'] };
let dr = null; // what is on the board: { mode: 'lesson' | 'puzzle' | 'game', game, last, ... }

// ---------- the computer's thinking, off the page where the browser allows it ----------
const drThink = (() => {
  const src = `${DraughtsLib}\nconst D=DraughtsLib();onmessage=e=>{const{id,b,side,level,seen}=e.data;postMessage({id,path:D.choose(b,side,level,seen)?.path||null})};`;
  let worker = null, n = 0; const jobs = new Map();
  const here = j => { const m = Dr.choose(j.b, j.side, j.level, j.seen); return m ? m.path : null; };
  const giveUp = () => { worker?.terminate(); worker = null; for (const [id, j] of [...jobs]) { jobs.delete(id); clearTimeout(j.timer); j.done(here(j)); } };
  try {
    worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    worker.onmessage = e => { const j = jobs.get(e.data.id); if (!j) return; jobs.delete(e.data.id); clearTimeout(j.timer); j.done(e.data.path); };
    worker.onerror = giveUp;
  } catch { worker = null; }
  return (game, level, seen = []) => new Promise(done => {
    const id = ++n, j = { b: Int8Array.from(game.b), side: game.side, level, seen, done };
    if (!worker) return setTimeout(() => done(here(j)), 30);
    j.timer = setTimeout(giveUp, 6000); jobs.set(id, j);
    worker.postMessage({ id, b: j.b, side: j.side, level, seen });
  });
})();
// In the middle of a jump there is only the rest of it to find, so the search is not needed.
const drRest = game => { const best = Dr.captures(game.b, game.side, game.chain).sort((a, z) => z.caps.length - a.caps.length)[0]; return best.path; };
const legsOf = move => { const x = move.includes('x') ? 'x' : '-', p = move.split(x); return p.slice(1).map((n, i) => `${p[i]}${x}${n}`); };
const pathLegs = path => path.slice(1).map((n, i) => `${path[i] + 1}${Math.abs((n >> 2) - (path[i] >> 2)) === 2 ? 'x' : '-'}${n + 1}`);
// Legs written as whole moves again: 23x16 and 16x7 become 23x16x7.
function wholeMoves(legs) {
  const out = [];
  legs.forEach((l, i) => { if (i && legs[i - 1].side === l.side) out.at(-1).san += 'x' + l.san.split('x')[1]; else out.push({ side: l.side, san: l.san }); });
  return out;
}
const drMoves = legs => `<div class="moves">${wholeMoves(legs).map((m, i, all) => `${i % 2 ? '' : `<span>${(i >> 1) + 1}.</span>`}<b class="${i === all.length - 1 ? 'on' : ''}">${m.san}</b>`).join('')}</div>`;
const drWay = () => { // a piece that has to keep jumping stays picked up
  const g = view.game;
  if (g.chain >= 0 && onMove) selected = Dr.cellOf(g.chain);
};
const mustJump = g => (g.draughts && onMove && g.moves()[0]?.captured ? new Set(g.moves().map(m => m.from)) : null);

function drPush(san) {
  const m = dr.game.fromSan(san);
  dr.game.make(m); dr.last = m; dr.keys?.push(dr.game.key()); hintSquares = [];
  return m;
}
function drShow(slow = SLIDE_MS) { render(); slide(slow); }
function drOpen(state) {
  dr = { token: ++token, ...state };
  duelOpen = false; hintSquares = []; selected = null;
  flipped = dr.side === 'b';
  if (page) { page = null; trail = []; document.body.classList.remove('paged'); $('page').innerHTML = ''; scrollTo(0, 0); }
  settings.tab = 'draughts'; saveSettings();
  render();
}

// ---------- lessons ----------
const drLesson = () => DRAUGHTS_LESSONS.find(l => l.id === dr.id);
const drStep = () => drLesson().steps[dr.at];
function openLesson(id, at = 0) {
  const s = DRAUGHTS_LESSONS.find(l => l.id === id).steps[at], game = new Dr.Game(s.pos === 'START' ? Dr.START : s.pos);
  const legs = (s.go || '').split(' ').filter(Boolean).flatMap(legsOf);
  drOpen({ mode: 'lesson', id, at, game, start: game.text(), side: s.you || 'w', legs, n: 0, keys: [game.key()], last: null, say: s.say, done: !s.you, wrong: false });
  if (s.go && !s.you) runLegs(900);
}
// Plays the written line, up to the player's own next move.
async function runLegs(wait = 450) {
  const d = dr, mine = d.mode === 'puzzle' || drStep().you;
  d.running = true; render();
  await pause(wait);
  while (dr === d && d.n < d.legs.length && !(mine && d.game.turn === d.side)) {
    drPush(d.legs[d.n++]); drShow();
    await pause(SLIDE_MS + 350);
  }
  if (dr !== d) return;
  d.running = false;
  if (mine && d.n >= d.legs.length) finishStep(); else render();
}
function finishStep() {
  dr.done = true;
  if (dr.mode === 'puzzle') { dr.say = 'Solved. Well played.'; drSaved.puzzles[dr.id] = 1; drSave(); }
  else dr.say = drStep().yes;
  sound('won'); render();
}
function drWrong(m, words) { // show the move, then put it back
  const d = dr, before = d.game.text(), last = d.last, chain = d.game.chain;
  d.game.make(m); d.last = m; d.say = words; d.running = true; drShow(OWN_SLIDE_MS);
  setTimeout(() => { if (dr !== d) return; d.game = new Dr.Game(before); d.game.chain = chain; d.last = last; d.running = false; d.wrong = true; render(); }, 1100);
}
function drAnswer(m) {
  const d = dr, s = d.mode === 'puzzle' ? {} : drStep(), san = d.game.san(m);
  if (s.drill) return drPlayed(m);
  if (s.any) {
    if (s.only && m.a + 1 !== s.only) return drWrong(m, s.no);
    drPush(san); drShow(OWN_SLIDE_MS); return finishStep();
  }
  if (san === d.legs[d.n]) {
    drPush(san); d.n++; d.say = d.n < d.legs.length ? 'Yes. Keep going.' : d.say; drShow(OWN_SLIDE_MS);
    if (d.n >= d.legs.length) return finishStep();
    if (d.game.turn !== d.side) runLegs();
    return;
  }
  if (d.n === 0 && s.also?.includes(san)) { drPush(san); drShow(OWN_SLIDE_MS); return finishStep(); }
  drWrong(m, s.no || 'Not that one. Look at what your opponent would have to jump, and try again.');
}
function drHelp() {
  const m = dr.game.fromSan(dr.legs[dr.n]) || dr.game.moves()[0];
  dr.helped = (dr.helped || 0) + 1;
  hintSquares = dr.helped > 1 ? [m.from, m.to] : [m.from];
  render();
}
function renderLessonD() {
  const d = dr, l = drLesson(), s = drStep(), n = l.steps.length, end = d.at === n - 1, next = DRAUGHTS_LESSONS[DRAUGHTS_LESSONS.indexOf(l) + 1];
  view = { game: d.game, last: d.last, marks: d.game.legs.length ? [] : (s.marks || []).map(x => Dr.cellOf(x - 1)) };
  onMove = s.you && !d.done && !d.running && !d.over && d.game.turn === d.side ? drAnswer : null;
  const task = s.you && !d.done;
  $('panel').innerHTML = `<div class="bar"><i style="width:${(d.at + (d.done ? 1 : 0.4)) / n * 100}%"></i></div>
    <div class="gamehead"><h2>${esc(l.name)}</h2><span class="muted">${d.at + 1} of ${n}</span></div>
    <div class="row steps"><button id="prev" ${d.at ? '' : 'disabled'}>Back</button>${task && !s.drill ? `<button id="dhelp" ${onMove && !s.any ? '' : 'disabled'}>Hint</button>` : (s.go || s.drill) && !d.running ? `<button id="dshow">${s.you ? 'Try again' : 'Show again'}</button>` : ''}<button id="next" class="${task ? '' : 'primary'}">${end ? (next ? 'Next lesson' : 'Finish') : task ? 'Skip' : 'Next'}</button></div>
    <div class="say" aria-live="polite">${esc(d.say)}</div>
    ${task && !d.over ? `<p class="muted status">${d.running ? 'Watch…' : d.thinking ? 'The computer is thinking…' : `Your move. You are ${d.side === 'w' ? 'White' : 'Black'}.`}</p>` : ''}
    <button class="pickbar" id="drall"><span><b>All draughts lessons</b><span>${DRAUGHTS_LESSONS.filter(x => drSaved.lessons[x.id]).length} of ${DRAUGHTS_LESSONS.length} done</span></span><i>Open</i></button>`;
  $('prev').onclick = () => openLesson(l.id, d.at - 1);
  $('next').onclick = () => {
    if (!end) return openLesson(l.id, d.at + 1);
    drSaved.lessons[l.id] = 1; drSave();
    if (next) openLesson(next.id); else { dr = null; showPage('draughts'); }
  };
  if ($('dhelp')) $('dhelp').onclick = drHelp;
  if ($('dshow')) $('dshow').onclick = () => openLesson(l.id, d.at);
  $('drall').onclick = () => showPage('draughts:lessons');
}

// ---------- puzzles ----------
function openPuzzleD(id) {
  const left = DRAUGHTS_PUZZLES.filter(p => !drSaved.puzzles[p[0]] && p[0] !== dr?.id);
  const p = DRAUGHTS_PUZZLES.find(x => x[0] === id) || left[0] || DRAUGHTS_PUZZLES[Math.random() * DRAUGHTS_PUZZLES.length | 0], game = new Dr.Game(p[1]);
  drOpen({ mode: 'puzzle', id: p[0], game, side: game.turn, legs: p[2].split(' ').flatMap(legsOf), whole: p[2].split(' ').length, n: 0, keys: [], last: null, done: false, say: 'Find the shot. You will have to give something away first.' });
}
function renderPuzzleD() {
  const d = dr, moves = (d.whole + 1) >> 1;
  view = { game: d.game, last: d.last };
  onMove = !d.done && !d.running && d.game.turn === d.side ? drAnswer : null;
  $('panel').innerHTML = `<div class="gamehead"><h2>${d.done ? 'Solved' : `${d.side === 'w' ? 'White' : 'Black'} to play and win`}</h2><span class="muted">${DRAUGHTS_PUZZLES.filter(p => drSaved.puzzles[p[0]]).length} of ${DRAUGHTS_PUZZLES.length} solved</span></div>
    <div class="row steps">${d.done ? '<button id="retry">Try again</button>' : `<button id="dhelp" ${onMove ? '' : 'disabled'}>Hint</button>`}<button id="nextpz" class="${d.done ? 'primary' : ''}">Next puzzle</button></div>
    <div class="say" aria-live="polite">${esc(d.say)}</div><p class="muted status">${d.done ? '' : `${moves} moves to find.`}</p>`;
  if ($('retry')) $('retry').onclick = () => openPuzzleD(d.id);
  if ($('dhelp')) $('dhelp').onclick = drHelp;
  $('nextpz').onclick = () => openPuzzleD();
}

// ---------- games against the computer ----------
function drStart(side, sans = [], extra = {}) {
  const game = new Dr.Game();
  drOpen({ mode: 'game', game, side, level: drSaved.level, last: null, keys: [game.key()], marks: [], over: null, winner: null, banner: false, leaving: null, say: sans.length ? 'Carry on where you left off.' : side === 'b' ? 'Black goes first in draughts, so it is your move.' : 'Black goes first in draughts.', ...extra });
  for (const s of sans) { if (dr.game.chain < 0) dr.marks.push(dr.game.mark()); drPush(s); }
  dr.last = sans.length ? dr.last : null;
  render(); drSettle(); drReply();
}
const drKeep = () => { if (dr.mode !== 'game') return; const l = dr.game.legs; drSaved.current = dr.over || !l.length ? null : { side: dr.side, level: dr.level, sans: l.map(x => x.san) }; drSave(); };
function drPlayed(m) { // the player's leg, in a game or in a lesson played against the computer
  const d = dr, g = d.game;
  if (g.chain < 0) (d.marks ||= []).push(g.mark());
  drPush(g.san(m)); if (d.mode === 'game') d.say = '';
  drSettle(); drKeep(); drShow(OWN_SLIDE_MS);
  drReply();
}
async function drReply() {
  const d = dr;
  if (d.over || d.done || d.game.turn === d.side || d.thinking) return;
  d.thinking = true; render();
  const at = d.game.legs.length, t0 = Date.now();
  const path = d.game.chain >= 0 ? drRest(d.game) : await drThink(d.game, d.level || 4, d.marks);
  await pause(Math.max(0, 650 - (Date.now() - t0)));
  if (dr !== d || d.game.legs.length !== at || d.over) { d.thinking = false; return; }
  if (d.game.chain < 0) (d.marks ||= []).push(d.game.mark());
  const legs = pathLegs(path);
  for (const [i, leg] of legs.entries()) {
    if (i) await pause(SLIDE_MS + 120);
    if (dr !== d) return;
    drPush(leg);
    if (i === legs.length - 1) { d.thinking = false; drSettle(); drKeep(); }
    drShow();
  }
}
function drSettle() {
  const d = dr;
  if (d.over || d.done) return;
  const r = d.game.result(d.keys);
  if (!r) return;
  if (d.mode === 'lesson') {
    if (r.winner === d.side) { d.done = true; d.say = drStep().yes; } else { d.over = true; d.say = r.winner ? 'The computer got away and won. Have another go.' : 'That is a draw. Work the corner away from it first, then close in. Have another go.'; d.done = true; }
    return;
  }
  drFinish(r.winner ? r.reason : `Draw: ${r.reason[0].toLowerCase()}${r.reason.slice(1)}`, r.winner);
}
function drFinish(words, winner) {
  const d = dr, k = winner === null ? 'drawn' : winner === d.side ? 'won' : 'lost';
  Object.assign(d, { over: words, winner, banner: true, leaving: null, thinking: false, say: '' });
  drSaved.score[k]++; drKeep();
}
function drTakeBack() {
  const d = dr, l = d.game.legs;
  let n = l.length;
  while (n && l[n - 1].side !== d.side) n--;
  while (n && l[n - 1].side === d.side) n--;
  drStart(d.side, l.slice(0, n).map(x => x.san), { level: d.level });
  dr.say = 'Taken back. Try something else.'; drKeep(); render();
}
async function drHint() {
  const d = dr, at = d.game.legs.length;
  d.asking = true; render();
  const path = d.game.chain >= 0 ? drRest(d.game) : await drThink(d.game, 4, d.marks);
  d.asking = false;
  if (dr !== d || d.game.legs.length !== at) return;
  hintSquares = [Dr.cellOf(path[0]), Dr.cellOf(path[1])];
  d.say = `Hint: ${path.map(n => n + 1).join(pathLegs(path)[0].includes('x') ? 'x' : '-')}.`;
  render();
}
function renderGameD() {
  const d = dr, g = d.game;
  view = { game: g, last: d.last };
  onMove = !d.over && !d.thinking && !d.asking && g.turn === d.side ? drPlayed : null;
  const off = onMove ? '' : 'disabled', mine = g.count(d.side), theirs = g.count(d.side === 'w' ? 'b' : 'w'), begun = g.legs.some(l => l.side === d.side);
  $('panel').innerHTML = `<div class="gamehead"><h2>Draughts</h2><span class="muted">${d.over ? 'game over' : d.thinking ? 'Computer is thinking…' : g.chain >= 0 ? 'Keep jumping' : 'Your move'}</span></div>
    ${d.over ? '<div class="game over two"><button class="primary" id="dagain">Play again</button><button id="dleave">Back to Draughts</button></div>'
      : `<div class="game four"><button class="primary" id="dhint" ${off}>Hint</button><button id="back" ${off && !begun ? off : ''} ${begun && !d.thinking ? '' : 'disabled'}>Take back</button><button id="new">New game</button><button id="resign">End game</button></div>`}
    ${d.leaving && !d.over ? `<div class="sure" role="group" aria-label="Are you sure?"><p>${d.leaving === 'end' ? 'End this game? It counts as a loss.' : d.leaving === 'new' ? 'Leave this game and start a new one? This game will not be saved.' : 'Leave this game? It is saved, so you can carry on later.'}</p><button id="sureyes">${d.leaving === 'end' ? 'Yes, end it' : d.leaving === 'new' ? 'Yes, start a new one' : 'Yes, leave'}</button><button id="stay">Keep playing</button></div>` : ''}
    <div class="gamemoves">${drMoves(g.legs)}</div><div class="say" aria-live="polite">${esc(d.over ? `${d.over}.` : onMove && mustJump(g) ? `${d.say ? d.say + '\n' : ''}You have a jump, so you must take it.` : d.say)}</div>
    <p class="line">You have <b>${mine}</b>, the computer has <b>${theirs}</b>.</p><p class="muted status">Computer: ${DR_LEVELS[d.level][0]}</p>
    <div class="row later"><button id="flip2">Flip board</button></div>`;
  const list = document.querySelector('.gamemoves .moves');
  list.scrollTop = list.scrollHeight;
  const on = (id, f) => { if ($(id)) $(id).onclick = f; }, leave = how => { d.leaving = d.leaving === how ? null : how; render(); $('stay')?.focus(); document.querySelector('.sure')?.scrollIntoView({ block: 'nearest' }); };
  on('flip2', () => $('flip').click()); on('dhint', drHint); on('back', drTakeBack);
  on('new', () => (begun ? leave('new') : drAway('draughts:play'))); on('resign', () => leave('end'));
  on('stay', () => { d.leaving = null; render(); });
  on('sureyes', () => { if (d.leaving === 'end') { drFinish('You ended the game', d.side === 'w' ? 'b' : 'w'); sound('lost'); return render(); } if (d.leaving === 'new') { drSaved.current = null; drSave(); return drAway('draughts:play'); } drAway('draughts'); });
  const again = () => drStart(d.side === 'w' ? 'b' : 'w', [], { level: d.level });
  on('dagain', again); on('dleave', () => drAway('draughts'));
  if (d.over && d.banner) {
    const kind = d.winner === null ? 'draw' : d.winner === d.side ? 'won' : 'lost';
    $('boardwrap').insertAdjacentHTML('beforeend', `<div id="ending" class="${kind}" role="status"><strong>${kind === 'won' ? 'You win!' : kind === 'lost' ? 'Computer wins' : 'Draw'}</strong><span>${esc(d.over.replace(/^Draw: /, ''))}</span>
      <div class="row"><button id="endagain">Play again</button><button id="endclose">Look at the board</button></div></div>`);
    on('endagain', again); on('endclose', () => { d.banner = false; render(); });
  }
}
function drAway(to) { dr = null; token++; showPage(to); }
function drBack() { // the phone's Back button
  if (dr.leaving) { dr.leaving = null; render(); return true; }
  if (dr.mode === 'game' && !dr.over && dr.game.legs.some(l => l.side === dr.side)) { dr.leaving = 'away'; render(); $('stay').focus(); document.querySelector('.sure').scrollIntoView({ block: 'nearest' }); return true; }
  drAway(dr.mode === 'lesson' ? 'draughts:lessons' : 'draughts'); return true;
}
function renderDraughts() {
  ({ lesson: renderLessonD, puzzle: renderPuzzleD, game: renderGameD })[dr.mode]();
  drWay();
}

// ---------- the Draughts pages ----------
function renderDraughtsPage(el, tab) {
  const done = DRAUGHTS_LESSONS.filter(l => drSaved.lessons[l.id]).length, solvedD = DRAUGHTS_PUZZLES.filter(p => drSaved.puzzles[p[0]]).length, c = drSaved.current, s = drSaved.score;
  if (tab === 'lessons') {
    el.innerHTML = head('Draughts lessons') + `<div class="openings">${DRAUGHTS_LESSONS.map((l, i) => `<button class="opening" data-dl="${l.id}"><b>${i + 1}. ${esc(l.name)}</b><span>${esc(l.about)}</span>${meter(drSaved.lessons[l.id] ? 1 : 0, 1)}</button>`).join('')}</div>`;
    el.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => openLesson(b.dataset.dl));
  } else if (tab === 'play') {
    el.innerHTML = head('Play draughts') + `<section class="setup"><h3>You play</h3>${chips('dside', [['b', 'Black, go first'], ['w', 'White'], ['r', 'Surprise me']], drSaved.side, 'Your colour')}
      <h3>Strength</h3>${chips('dlevel', Object.entries(DR_LEVELS).map(([k, [name]]) => [k, name]), drSaved.level, 'Strength')}<p class="muted">${DR_LEVELS[drSaved.level][1]}.</p></section><div class="getcode"><button class="primary big" id="go">Start game</button></div>`;
    bindChips(el, { dside: v => { drSaved.side = v; drSave(); }, dlevel: v => { drSaved.level = +v; drSave(); } });
    $('go').onclick = () => drStart(drSaved.side === 'r' ? 'wb'[Math.random() * 2 | 0] : drSaved.side);
  } else {
    const next = DRAUGHTS_LESSONS.find(l => !drSaved.lessons[l.id]) || DRAUGHTS_LESSONS[0];
    const doors = [['lessons', 'O', 'Lessons', `${done} of ${DRAUGHTS_LESSONS.length} done`], ['puzzles', 'x', 'Puzzles', `${solvedD} of ${DRAUGHTS_PUZZLES.length} solved`], ['play', 'X', 'Play a game', s.won + s.drawn + s.lost ? `Won ${s.won}, lost ${s.lost}${s.drawn ? `, drawn ${s.drawn}` : ''}` : 'Against the computer'], ['friend', 'o', 'Play a friend', 'Online or local network']];
    el.innerHTML = head('Draughts') + `<p class="muted intro">A quick game on the same board. Learn the tricks most players never see.</p>
      ${c ? `<button class="tile carry" id="carryd">${face(c.side === 'w' ? 'O' : 'o')}<span><b>Carry on your game</b><span>Against the computer, ${DR_LEVELS[c.level][0].toLowerCase()}</span></span></button>`
        : `<button class="next wide" id="nextd">${face('o')}<span><span>${done ? 'Your next lesson' : 'Start here'}</span><b>${esc(next.name)}</b><span>${esc(next.about)}</span></span></button>`}
      <div class="doors">${doors.map(([k, p, name, what]) => `<button data-dr="${k}">${face(p)}<b>${name}</b><span>${what}</span></button>`).join('')}</div>`;
    if (c) $('carryd').onclick = () => { drStart(c.side, c.sans, { level: c.level }); }; else $('nextd').onclick = () => openLesson(next.id);
    el.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => drGo(b.dataset.dr));
  }
}
function drGo(to) {
  if (to === 'puzzles') return openPuzzleD();
  if (to === 'friend') { friendGame('draughts'); return showPage('friend'); }
  showPage('draughts:' + to);
}
document.querySelectorAll('#dtabs button').forEach(b => b.onclick = () => (b.dataset.dr === 'home' ? showPage('draughts') : drGo(b.dataset.dr)));
