// The logo at the start, the home page, the menu, settings and about.
const VERSION = '1.52';
const DO = {
  learn: ['P', 'Learn', 'Openings, move by move', 'Learn an opening'],
  play: ['K', 'Play a game', 'Against the computer', 'Play a game'],
  friend: ['p', 'Play a friend', 'Online or local network'],
  puzzles: ['Q', 'Puzzles', 'Find the winning move'],
  review: ['R', 'My progress', 'Your rating, your games and what to work on']
};
const DOORS = Object.entries(DO).filter(([k]) => k !== 'review');
const MENU_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const COG = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="6.200" stroke-width="2"/><circle cx="12" cy="12" r="2.200" stroke-width="1.800"/><g stroke-width="3">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M12 2.500v3" transform="rotate(${a} 12 12)"/>`).join('') + '</g></svg>';
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
let trail = []; // where Back goes; null stands for the board

function showPage(next, keep = true) {
  stopWatch();
  if (next === 'home' && duel?.over) quitDuel(); // a finished friend game ends when you go home
  // Leaving the waiting or joining page calls it off, unless a game has begun.
  if (/^friend:(wait|join)/.test(page || '') && next !== page && (!duel || duel.over) && !link.up) hangUp();
  if (next === 'home') trail = [];
  else if (keep && next !== page) trail.push(page);
  page = next;
  document.body.classList.toggle('paged', !!page);
  if (page) { renderPage(); $('page').querySelector('h2')?.focus({ preventScroll: true }); }
  else { trail = []; $('page').innerHTML = ''; render(); }
  scrollTo(0, 0);
  showAds();
  showAsk();
  lgPage();
}
const goBack = () => { const to = trail.length ? trail.pop() : 'home'; showPage(to === null && landing() ? 'home' : to, false); };
// The phone's Back button. False means there is nothing left to go back to.
function appBack() {
  if ($('splash')) return false;
  if ($('menu').open) { $('menu').close(); return true; }
  if (page === 'home') return false;
  if (page) { goBack(); return true; }
  if (settings.tab === 'play' && showDuel() && duel.leaving) { duel.leaving = null; render(); return true; }
  if (settings.tab === 'play' && !showDuel() && play?.leaving) { play.leaving = null; render(); return true; }
  // In the middle of a game, ask first. Pressing Back again closes the question and keeps playing.
  const g = settings.tab === 'play' && (showDuel() ? duel : play && play.sans.length > (play.start || 0) ? play : null);
  if (g && !g.over) { g.leaving = 'away'; g.asking = null; render(); $('stay').focus(); document.querySelector('.sure').scrollIntoView({ block: 'nearest' }); return true; }
  if (settings.tab === 'draughts' && dr) return drBack();
  if (settings.tab === 'review' && review) { $('close').click(); return true; }
  const inner = $('leave');
  if (inner) inner.click(); else showPage('home');
  return true;
}
function goTo(tab) {
  if (tab === 'friend') { friendGame('chess'); return showPage('friend'); }
  if (tab === 'review') { review = null; return showPage('progress'); }
  if (tab === 'play') setup.picking = false;
  if (DO[tab][3]) return showPage('choose:' + tab);
  openTab(tab);
}
function openWith(tab, id, variation) {
  if (id && isLocked(id)) return askUnlock();
  if (tab === 'play') { // straight to the setup page, with this opening chosen
    settings.free = false; setup.picking = false;
    setOpening(id, variation);
    return showPage('choose:play');
  }
  settings.tab = tab;
  if (id) select(id, variation);
  openTab(tab);
}
function openGame(id) { analyse(id); settings.tab = 'review'; openTab('review'); }
const unfinished = () => play && !play.over ? { o: play.o, n: play.sans.length, start: play.start } : (s => s?.sans?.length > (s?.start || 0) ? { o: openingById(s.opening), n: s.sans.length, start: s.start || 0 } : null)(local.get('current', null));
function resume() {
  duelOpen = false;
  if (play && !play.over) return openTab('play');
  const saved = local.get('current', null);
  settings.free = saved.opening === FREE.id;
  if (!settings.free) { settings.opening = saved.opening; settings.lines[saved.opening] = saved.lines; }
  begin(openingById(saved.opening), saved.side, saved.sans, saved.script ? { script: saved.script, scriptDate: saved.scriptDate } : {});
  Object.assign(play, { id: saved.id, hints: saved.hints, line: saved.line, start: saved.start || 0, rated: saved.rated !== false, undone: saved.undone || 0, low: Math.min(saved.low || Infinity, play.low) });
}
// Leaves the setup page for the board and starts.
function begin(o, side, sans, extra) {
  page = null; trail = [];
  document.body.classList.remove('paged'); $('page').innerHTML = '';
  keepToPlan();
  settings.tab = 'play';
  startGame(o, side, sans, extra);
  scrollTo(0, 0);
}

// ---------- setting up a game ----------
const setup = { picking: false, side: 'w' }; // picking: the list of openings is showing
let pgnSide = 'w';
function setOpening(id, variation) {
  const o = openingById(id);
  settings.opening = o.id; settings.side = o.side; settings.from = 0; settings.surprise = false;
  if (variation !== undefined) settings.variation[o.id] = variation;
  delete settings.lines[o.id];
  learn = { ply: 0 };
  saveSettings();
}
// A row of buttons where one is chosen.
const chips = (name, list, now, label) => `<div class="chips" role="group" aria-label="${label}">${list.map(([k, text]) => `<button data-chip="${name}" data-value="${esc(String(k))}" aria-pressed="${String(k) === String(now)}">${text}</button>`).join('')}</div>`;
// Calls `act` with the value tapped, redraws the page and keeps the keyboard's place.
function bindChips(el, acts) {
  el.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => {
    const { chip, value } = b.dataset, y = scrollY;
    if (acts[chip](value) === false) return;
    saveSettings(); renderPage(); scrollTo(0, y);
    [...el.querySelectorAll(`[data-chip="${chip}"]`)].find(x => x.dataset.value === value)?.focus({ preventScroll: true });
  });
}
const openingsFor = (tab, side) => `${chips('list', [['w', 'You play White'], ['b', 'You play Black']], side, 'Which side')}<div class="openings">${BOOK.filter(o => o.side === side).map(o => {
  const done = o.lines.filter(l => data.progress['lesson-' + l.id]).length;
  return `<button class="opening${isLocked(o.id) ? ' locked' : ''}" data-open="${o.id}"><b>${esc(o.name)}</b><span>${tally[tab](o)}</span>${isLocked(o.id) ? LOCK : tab === 'learn' ? meter(done, o.lines.length) : ''}</button>`;
}).join('')}${WEB ? `<button class="opening more" data-page="unlock"><b>${WEB.openings - BOOK.length} more openings</b><span>In the full app</span></button>` : ''}</div>`;
const meter = (n, all) => `<span class="meter" aria-hidden="true"><i style="width:${all ? n / all * 100 : 0}%"></i></span>`;
function renderSetup(el) {
  const free = settings.free, o = openingById(settings.opening), line = current(o), ids = chosenLines(o), any = ids.length > 1, side = free ? settings.freeSide : settings.side, at = ELOS.indexOf(settings.level), g = unfinished();
  const last = line.plies.map((_, i) => i).filter(i => i && (i % 2 ? 'b' : 'w') === settings.side).at(-1);
  if (settings.from && (any || free)) settings.from = 0; else if (settings.from) settings.from = last;
  const picking = !free && setup.picking;
  el.innerHTML = head('Play a game') + (g ? `<button class="tile carry" id="carry">${face(g.o.side === 'w' ? 'P' : 'p')}<span><b>Carry on your game</b><span>${esc(g.o.name)}, move ${(g.n >> 1) + 1}</span></span></button>` : '')
    + `<div class="kinds"><button id="kfree" aria-pressed="${free}"><b>Standard game</b><span>The computer plays what it likes</span></button><button id="kopen" aria-pressed="${!free}"><b>Pick an opening</b><span>The computer sticks to it</span></button></div>`
    + (picking ? openingsFor('play', setup.side) : `<section class="setup">
      ${free ? '' : `<button class="pickbar" id="changeopening"><span><b>${esc(o.name)}</b><span>${count(o.lines.length, 'variation')}</span></span><i>Change</i></button>
        <h3>Variation</h3>${chips('line', [['any', 'Any of them'], ...o.lines.map((l, i) => [i, esc(l.label)])], any ? 'any' : o.lines.findIndex(l => l.id === ids[0]), 'Variation')}`}
      <h3>You play</h3>${chips('side', [['w', 'White'], ['b', 'Black'], ...(free ? [['r', 'Surprise me']] : [])], side, 'Your colour')}
      ${free ? '' : `${any ? '' : `<h3>Start from</h3>${chips('from', [[0, 'The first move'], [1, 'After the opening']], settings.from ? 1 : 0, 'Where to start')}`}
        <h3>The computer</h3>${chips('surprise', [[0, 'Sticks to the opening'], [1, 'Slips in one bad move']], settings.surprise ? 1 : 0, 'What the computer does')}`}
      <h3>Strength</h3><div class="stepper"><button id="weaker" aria-label="Weaker" ${at ? '' : 'disabled'}>−</button><span aria-live="polite"><b>${settings.level}</b><span>${settings.level === ELOS.at(-1) ? 'as strong as it gets' : `your rating is ${myRating().elo}`}</span></span><button id="stronger" aria-label="Stronger" ${at < ELOS.length - 1 ? '' : 'disabled'}>+</button></div>
    </section><div class="getcode"><button class="primary big" id="go">Start game</button></div>`);
  const redraw = id => { saveSettings(); renderPage(); $(id)?.focus({ preventScroll: true }); };
  if (g) $('carry').onclick = resume;
  $('kfree').onclick = () => { settings.free = true; setup.picking = false; redraw('kfree'); };
  $('kopen').onclick = () => { if (settings.free || !setup.picking) { setup.picking = true; setup.side = o.side; } settings.free = false; redraw('kopen'); };
  if ($('changeopening')) $('changeopening').onclick = () => { setup.picking = true; setup.side = o.side; redraw('kopen'); };
  el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
    if (isLocked(b.dataset.open)) return askUnlock();
    setOpening(b.dataset.open); setup.picking = false; redraw('changeopening'); scrollTo(0, 0);
  });
  bindChips(el, {
    list: v => { setup.side = v; },
    line: v => { settings.from = 0; if (v === 'any') settings.lines[o.id] = o.lines.map(l => l.id); else { settings.variation[o.id] = +v; settings.lines[o.id] = [o.lines[v].id]; } },
    side: v => { settings[free ? 'freeSide' : 'side'] = v; settings.from = 0; },
    from: v => { settings.from = +v ? last : 0; },
    surprise: v => { settings.surprise = v === '1'; }
  });
  if (picking) return;
  $('weaker').onclick = () => { settings.level = ELOS[at - 1]; redraw(at > 1 ? 'weaker' : 'stronger'); };
  $('stronger').onclick = () => { settings.level = ELOS[at + 1]; redraw(at < ELOS.length - 2 ? 'stronger' : 'weaker'); };
  $('go').onclick = () => free ? begin(FREE, side === 'r' ? 'wb'[Math.floor(Math.random() * 2)] : side) : begin(o, side, line.plies.slice(0, settings.from).map(x => x.san));
}

// ---------- progress ----------
const ALL_LINES = FREE.lines, lessonsDone = () => ALL_LINES.filter(l => data.progress['lesson-' + l.id]).length;
const puzzlesDone = () => [...PUZZLES, ...PATTERNS].filter(solved).length;
function thisWeek() {
  const since = Date.now() - 7 * 864e5, p = Object.entries(data.progress), recent = k => p.filter(([id, x]) => id.startsWith(k) && x.last > since).length;
  const games = Object.values(data.games).filter(g => g.date > since && g.result !== 'Imported');
  return { games: games.length, puzzles: recent('pz-'), lessons: recent('lesson-'), change: games.reduce((n, g) => n + (g.friend ? 0 : g.change || 0), 0) };
}
const weekText = w => { const l = [w.games && count(w.games, 'game'), w.lessons && count(w.lessons, 'lesson'), w.puzzles && count(w.puzzles, 'puzzle')].filter(Boolean); return l.length ? `This week: ${l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]}` : 'Nothing yet this week'; };
// The next lesson to do: in the opening being studied, or else the first one with any left.
function nextLesson() {
  const left = o => o.lines.findIndex(l => !data.progress['lesson-' + l.id]), now = openingById(settings.opening);
  const o = [now, ...BOOK].find(x => x !== FREE && !isLocked(x.id) && left(x) >= 0);
  return o && { o, i: left(o) };
}
const stats = () => { const r = myRating(), w = thisWeek(), pz = PUZZLES.length + PATTERNS.length; return `<span class="big-rating"><span>Your rating</span><b>${r.elo}</b><span>${w.change ? `${w.change > 0 ? 'up' : 'down'} ${Math.abs(w.change)} this week` : r.games ? `after ${count(r.games, 'rated game')}` : 'to start with'}</span></span>
  <span class="meters"><span><span>Lessons</span><b>${lessonsDone()} of ${ALL_LINES.length}</b>${meter(lessonsDone(), ALL_LINES.length)}</span><span><span>Puzzles</span><b>${puzzlesDone()} of ${pz}</b>${meter(puzzlesDone(), pz)}</span></span>`; };
function renderProgress(el) {
  const games = Object.entries(data.games).sort((a, b) => b[1].date - a[1].date), f = friendRating(), draft = $('pgn')?.value || '';
  const started = BOOK.map(o => ({ o, done: o.lines.filter(l => data.progress['lesson-' + l.id]).length, games: Object.values(data.games).filter(g => g.opening === o.id).length })).filter(x => x.done || x.games).sort((a, b) => b.done / b.o.lines.length - a.done / a.o.lines.length || b.games - a.games);
  el.innerHTML = head('My progress') + `<div class="stats">${stats()}</div><p class="muted week">${weekText(thisWeek())}.${f.games ? ` Against friends you are rated <b>${f.elo}</b>.` : ''}</p>
    <div class="cols"><section><h3>Your games</h3><p class="muted">${trend()}</p>${games.length ? `<div class="gamelist">${games.map(([id, g]) => `<button data-game="${esc(id)}"><span><b>${esc(gameTitle(g))}${g.replay ? ' (replay)' : ''}</b><span>${new Date(g.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}${g.perf ? `, played like ${g.perf}` : ''}${withHints(g.hints)}</span></span><span class="res"><b>${esc(g.result)}</b>${g.change !== undefined ? `<span>${g.change >= 0 ? '+' : ''}${g.change}</span>` : g.unrated ? '<span>not rated</span>' : ''}</span></button>`).join('')}</div>` : '<button data-do="play">Play your first game</button>'}</section>
    <div><section><h3>Your openings</h3>${started.length ? `<div class="openlist">${started.map(({ o, done, games: n }) => `<button data-learn="${o.id}"><b>${esc(o.name)}</b><span>${done} of ${count(o.lines.length, 'lesson')}${n ? `, ${count(n, 'game')}` : ''}</span>${meter(done, o.lines.length)}</button>`).join('')}</div>` : '<p class="muted">Finish a lesson and the opening shows up here.</p><button data-do="learn">Choose an opening</button>'}</section>
    <section><h3>Check a game from elsewhere</h3><textarea id="pgn" aria-label="Moves of the game" placeholder="Paste the moves here">${esc(draft)}</textarea>${chips('pgn', [['w', 'I was White'], ['b', 'I was Black']], pgnSide, 'Your colour')}<button id="import">Check this game</button><p id="pgnerr" class="muted" aria-live="polite"></p></section></div></div>`;
  el.querySelectorAll('[data-game]').forEach(b => b.onclick = () => openGame(b.dataset.game));
  el.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => openWith('learn', b.dataset.learn));
  bindChips(el, { pgn: v => { pgnSide = v; } });
  $('import').onclick = importPgn;
}
function renderFilter(el) {
  checkPuzzleChoice();
  const pool = puzzlePool(), tag = (name, l) => `${name} <small>${l.filter(solved).length}/${l.length}</small>`;
  el.innerHTML = head('Choose your puzzles') + `<section><h3>What to find</h3>${chips('kind', [['', 'All kinds'], ...Object.keys(PATTERN_TIPS).filter(k => puzzlePool(settings.puzzleFrom, k).length).map(k => [k, tag(k, puzzlePool(settings.puzzleFrom, k))])], settings.puzzleKind || '', 'What to find')}</section>
    <section><h3>Which opening</h3>${chips('from', [['', 'Every opening'], ...BOOK.filter(x => PUZZLES.some(p => p.opening === x.id)).map(x => [x.id, esc(x.name) + (isLocked(x.id) ? LOCK : '')])], settings.puzzleFrom || '', 'Which opening')}</section>
    <div class="getcode"><p>${count(pool.length, 'puzzle')}, ${pool.filter(solved).length} solved</p><button class="primary big" id="gopz">Start</button></div>`;
  bindChips(el, { kind: v => { settings.puzzleKind = v; puzzle = null; }, from: v => { if (isLocked(v)) { askUnlock(); return false; } settings.puzzleFrom = v; puzzle = null; } });
  $('gopz').onclick = () => { settings.tab = 'puzzles'; openTab('puzzles'); };
}
function renderLines(el) {
  const o = openingById(settings.opening);
  el.innerHTML = head(esc(o.name)) + `<div class="row"><button id="otheropening">Choose another opening</button></div><section><h3>Variations</h3><div class="gamelist">${o.lines.map((l, i) => `<button data-var="${i}" ${l === current(o) ? 'aria-current="true"' : ''}><span><b>${esc(l.label)}</b><span>${esc(status(l))}</span></span></button>`).join('')}</div></section>`;
  $('otheropening').onclick = () => { setup.side = o.side; showPage('choose:learn', false); };
  el.querySelectorAll('[data-var]').forEach(b => b.onclick = () => openWith('learn', o.id, +b.dataset.var));
}
const tally = {
  learn: o => `${o.lines.filter(l => data.progress['lesson-' + l.id]).length} of ${count(o.lines.length, 'lesson')} done`,
  play: o => { const n = Object.values(data.games).filter(g => g.opening === o.id).length; return n ? `${count(n, 'game')} played` : count(o.lines.length, 'variation'); }
};
const head = title => `<div class="pagehead"><button class="back" data-back aria-label="Back">‹ Back</button><h2 tabindex="-1">${title}</h2></div>`;
const face = p => `<span class="face" aria-hidden="true">${pieceSvg(p)}</span>`;
function renderPage() {
  const [kind, tab] = page.split(':'), el = $('page');
  if (kind === 'friend') renderFriend(el, tab);
  else if (kind === 'league') renderLeague(el, tab);
  else if (kind === 'draughts') renderDraughtsPage(el, tab);
  else if (kind === 'unlock') renderUnlock(el);
  else if (kind === 'home') {
    const f = savedDuel(), g = unfinished(), n = nextLesson(), been = Object.keys(data.progress).length || Object.keys(data.games).length;
    const lastGame = Object.values(data.games).filter(x => x.result !== 'Imported').sort((a, b) => b.date - a.date)[0];
    const hello = !been ? 'Learn an opening, then play it for real.' : thisWeek().games + thisWeek().lessons + thisWeek().puzzles ? weekText(thisWeek()) : 'Good to see you again';
    const next = g ? `<button class="next" id="carry">${face(g.o.side === 'w' ? 'P' : 'p')}<span><span>Carry on your game</span><b>${esc(g.o.name)}</b><span>Move ${(g.n >> 1) + 1}</span></span></button>`
      : n ? `<button class="next" id="nextlesson">${face(n.o.side === 'w' ? 'P' : 'p')}<span><span>${been ? 'Your next lesson' : 'Start with a lesson'}</span><b>${esc(n.o.name)}</b><span>${esc(n.o.lines[n.i].label)}</span></span></button>` : '';
    el.innerHTML = `<div class="welcome"><img class="mark" src="icon.png" alt="" width="84" height="84"><div><h2 tabindex="-1">${been ? 'Welcome back' : 'Welcome to Better Chess'}</h2><p>${hello}</p></div></div>
      ${f ? `<button class="tile carry" id="carryduel">${f.kind ? face(f.side === 'w' ? 'O' : 'o') : face(f.side === 'w' ? 'K' : 'k')}<span><b>Carry on with ${esc(f.name)}</b><span>${f.kind ? 'Draughts with a friend' : `Friend game, move ${(f.sans.length >> 1) + 1}${(f.sans.length % 2 ? 'b' : 'w') === f.side ? ' · your move' : ''}`}</span></span></button>` : ''}
      <div class="dash"><button class="stats" data-do="review" aria-label="My progress">${stats()}</button>${next}</div>
      ${lastGame && lastGame.result ? `<button class="lastgame" id="lastgame"><span>Last game</span><b>${esc(lastGame.result)}</b><span>${esc(gameTitle(lastGame))}</span></button>` : ''}
      <div class="doors">${DOORS.map(([k, [p, name, what]]) => `<button data-do="${k}">${face(p)}<b>${name}</b><span>${what}</span></button>`).join('')}</div>
      ${lgTile()}
      <button class="tile drtile" data-page="draughts">${face('o')}<span><b>Draughts</b><span>A quick game on the same board, with its own lessons</span></span></button>
      ${owned ? '' : `<button class="tile unlocktile" data-page="unlock">${face('Q')}<span><b>${WEB ? 'Get the full app' : 'Unlock everything'}</b><span>${WEB ? `All ${WEB.openings} openings and ${WEB.puzzles} puzzles, coming to Google Play` : `All ${BOOK.length} openings, all the puzzles, no adverts${priceText() ? `. ${esc(priceText())} once` : ''}`}</span></span></button>`}`;
    if (n && !g) $('nextlesson').onclick = () => openWith('learn', n.o.id, n.i);
    if ($('lastgame')) $('lastgame').onclick = () => openGame(Object.keys(data.games).find(id => data.games[id] === lastGame));
    if (g) $('carry').onclick = resume;
    if (f) $('carryduel').onclick = resumeDuel;
  } else if (kind === 'choose') {
    if (tab === 'play') renderSetup(el);
    else {
      el.innerHTML = head(DO[tab][3]) + openingsFor(tab, setup.side);
      bindChips(el, { list: v => { setup.side = v; } });
      el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openWith(tab, b.dataset.open));
    }
  } else if (kind === 'progress') renderProgress(el);
  else if (kind === 'filter') renderFilter(el);
  else if (kind === 'lines') renderLines(el);
  else if (kind === 'story') {
    const o = openingById(settings.opening);
    el.innerHTML = head(`Why play the ${esc(o.name).replace(/^The /, '')}?`) + `<section><p>${esc(o.idea)}</p><p>${esc(STORY[o.id])}</p><p>${esc(DEEP[o.id])}</p></section>`;
  } else if (kind === 'settings') {
    const rate = settings.rate || 1;
    el.innerHTML = head('Settings') + `
      <section>${levelSlider(settings.level)}<p class="muted status">Used for every game. The computer plays the opening properly at any strength.${play && !play.over ? ' Your current game changes from the computer\'s next move, and your rating uses the weakest strength you played.' : ''}</p></section>
      <section><label class="check"><input type="checkbox" id="setsound" ${settings.sound === false ? '' : 'checked'}> Soft sounds when pieces move</label>
      <label class="check"><input type="checkbox" id="setvoice" ${settings.voice === false ? '' : 'checked'}> Spoken walkthroughs</label>
      <label class="field">Walkthrough speed<select id="setrate">${RATES.map(x => `<option value="${x}" ${x === rate ? 'selected' : ''}>${x}×</option>`).join('')}</select></label></section>${STORE && !owned && STORE.choices() ? '<section><button id="adchoices">Change my advert choices</button></section>' : ''}`;
    if ($('adchoices')) $('adchoices').onclick = () => STORE.changeChoices();
    bindLevel(() => { if (play && !play.over) { play.level = settings.level; saveCurrent(play); } });
    $('setsound').onchange = e => { settings.sound = e.target.checked; saveSettings(); sound('move'); };
    $('setvoice').onchange = e => { settings.voice = e.target.checked; saveSettings(); };
    $('setrate').onchange = e => { settings.rate = +e.target.value; saveSettings(); };
  } else if (kind === 'family') {
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
    el.innerHTML = head('Put Better Chess on your home screen') + `<section>${homeScreen.done ? '<p role="status"><b>Done.</b> Open Better Chess from its picture on your home screen.</p>'
      : apple ? `<ol class="steps"><li>Tap <b>Share</b> ${SHARE_ICON} in your browser. If you can't see it, tap <b>•••</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b>. It may be under <b>View More</b>.</li><li>Tap <b>Add</b>.</li></ol>`
      : homeScreen.ask ? '<button class="primary big" id="addhome">Add to home screen</button>'
      : android ? '<ol class="steps"><li>Tap the three dots <b>⋮</b> at the top of your browser.</li><li>Tap <b>Add to Home screen</b>, or <b>Install app</b>.</li><li>Tap <b>Add</b> or <b>Install</b>.</li></ol>'
      : '<p>Open this page on your phone or tablet, then tap <b>Neki\'s family</b> in the menu there.</p>'}</section>${apple && !homeScreen.done ? '<p class="muted">Do this before you start playing. On an iPhone or iPad, the home screen version keeps its own games and friends.</p>' : ''}`;
    if ($('addhome')) $('addhome').onclick = addToHome;
  } else {
    el.innerHTML = head('About') + `<section><p><b>Better Chess</b> helps you learn chess openings inside out: watch a line explained, play it from memory, solve puzzles from it, then use it in a real game. There is a smaller part for draughts too.</p>
      <p>Inside are ${BOOK.length} openings with ${BOOK.reduce((n, o) => n + o.lines.length, 0)} variations, ${PUZZLES.length + PATTERNS.length} puzzles.</p>
      <p>The computer opponent was made for this app and plays at up to about ${ELOS.at(-1)}. Ratings are estimates, so treat them as a guide.</p></section><section><h3>Privacy</h3><p>Better Chess has no accounts. Your games and progress are saved only for you, and we never receive them.${STORE ? ' The free version shows adverts from Google, which receives some information about your device to show them. Unlocking removes them.' : ' There are no adverts and no tracking.'} When you play a friend online, the name you type, your friends rating and your moves pass through our server to their device. The server does not keep them. Your friends list is saved only on your device. In a league, every member's device keeps a copy of the players, levels and results.</p><p><a href="https://serviceplz.uk/better-chess/privacy.html" target="_blank" rel="noopener">Read the full privacy policy</a></p><p class="muted">Version ${VERSION}</p><p class="muted">The walkthrough voice was recorded with Kokoro, a free voice generator (Apache 2.0 licence).</p></section>`;
  }
  el.querySelectorAll('[data-do]').forEach(b => b.onclick = () => goTo(b.dataset.do));
  el.querySelectorAll('[data-page]').forEach(b => b.onclick = () => showPage(b.dataset.page));
  el.querySelectorAll('[data-back]').forEach(b => b.onclick = goBack);
}

// A temporary button on the website for the family: it puts Better Chess on the home screen. Android can ask in one tap;
// Apple does not allow that, so an iPhone or iPad gets the steps.
const SHARE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" role="img" aria-label="(a square with an arrow pointing up)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 6.500 12 3l4 3.500M8 10H5v11h14V10h-3"/></svg>';
const homeScreen = { ask: null, done: false };
addEventListener('beforeinstallprompt', e => { if (!WEB) return; e.preventDefault(); homeScreen.ask = e; if (page === 'family') renderPage(); });
addEventListener('appinstalled', () => { homeScreen.ask = null; homeScreen.done = true; if (page === 'family') renderPage(); });
async function addToHome() {
  const e = homeScreen.ask;
  if (!e) return showPage('family');
  homeScreen.ask = null; // the browser allows each request to be used once
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') homeScreen.done = true;
  showPage('family', page !== 'family');
}
const onHomeScreen = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

$('menu').innerHTML = `<div class="menuhead"><img class="word" src="wordmark.png" alt="Better Chess"><button id="menuclose" aria-label="Close menu">✕</button></div>
  <button data-to="home">Home</button><hr>${Object.entries(DO).map(([k, [, name]]) => `<button data-to="${k}">${name}</button>`).join('')}<button data-to="league">Leagues</button><button data-to="draughts">Draughts</button><hr><button data-to="settings">${COG} Settings</button><button data-to="about">About</button>${WEB && !onHomeScreen ? '<hr><button data-to="family">Neki\'s family</button>' : ''}`;
document.querySelectorAll('.menubtn').forEach(b => { b.innerHTML = MENU_ICON; b.onclick = () => $('menu').showModal(); });
$('menuclose').onclick = () => $('menu').close();
$('menu').onclick = e => {
  if (e.target === $('menu')) return $('menu').close(); // a tap outside the menu
  const to = e.target.closest('[data-to]')?.dataset.to;
  if (!to) return;
  $('menu').close();
  if (DO[to]) goTo(to);
  else if (to === 'family') addToHome();
  else showPage(to);
};
$('homelogo').onclick = () => showPage('home');

// The logo glides in whole, with a slight turn, and the name slides out beside it. It takes about two seconds; taps do nothing.
(async () => {
  const el = $('splash'), still = reduced.matches;
  const end = () => { el.classList.add('gone'); setTimeout(() => el.remove(), 350); };
  showPage('home');
  const pics = [...el.querySelectorAll('img')].map(i => i.decode().catch(() => {}));
  await Promise.race([Promise.all(pics), pause(800)]);
  if (still) { el.classList.add('still', 'on'); setTimeout(end, 900); return; }
  el.classList.add('on');
  setTimeout(() => sound('tick'), 480);
  setTimeout(() => sound('move'), 1050);
  setTimeout(end, 1900);
})();

// A friend's link opens the website straight on the join page. The code sits after the #, so it is never sent to the website.
(() => {
  const from = (location.hash.match(/^#friend=([\w-]{1,32})$/) || [])[1];
  if (from) {
    history.replaceState(null, '', location.pathname + location.search);
    if (friends()[from]?.pair) return callFriend(from);
    link.note = 'This browser does not know that friend yet. If you play in the app, open it and tap Play a friend. Otherwise ask them for a new code.';
    return showPage('friend');
  }
  const league = (location.hash.match(/^#league=([2-9A-HJKMNP-Z]{24})$/) || [])[1];
  if (league) { history.replaceState(null, '', location.pathname + location.search); return lgEnter(league); }
  const code = readCode((location.hash.match(/^#join=([\w ]{6,12})$/) || [])[1] || '');
  if (!code) return;
  history.replaceState(null, '', location.pathname + location.search);
  link.typed = code.code; showPage('friend:join');
})();
