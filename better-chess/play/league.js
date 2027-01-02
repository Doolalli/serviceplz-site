// Leagues between friends, for chess or draughts. Nothing is kept on a server: every member's device has its own copy of
// the league, and copies are merged whenever two members are in the league's private room, or finish a game together.
// The person who made it sets the rules until it starts. After that they are fixed, and a result counts once both players' devices report it.
const LG_LEVELS = ['Strong', 'Comfortable', 'Improving', 'New to the game'];
const LG_OFF = {
  chess: { none: ['Nothing', []], pawn: ['A pawn', [11]], knight: ['A knight', [1]], rook: ['A rook', [0]], queen: ['The queen', [3]], both: ['The queen and a rook', [0, 3]] },
  draughts: { none: ['Nothing', []], m1: ['One man', [5]], m2: ['Two men', [5, 6]], m3: ['Three men', [5, 6, 9]], m4: ['Four men', [5, 6, 9, 10]] }
};
const LG_GAPS = { chess: ['rook', 'queen', 'both'], draughts: ['m1', 'm2', 'm3'] };
const LG_MOST = 12, LG_DAY = 864e5, LG_LINK = 'https://serviceplz.uk/better-chess/play/#league=';
const leagues = () => data.progress.leagues || {};
const lgGet = key => (Object.hasOwn(leagues(), key) ? leagues()[key] : null);
const lgSave = L => save('progress', 'leagues', { ...leagues(), [L.key]: L });
const lgForget = key => { const all = { ...leagues() }; delete all[key]; save('progress', 'leagues', all); };

// ---------- the rules, worked out the same way on every device ----------
const lgLevel = (L, id) => L.rules.levels[id] ?? L.members[id]?.level ?? 1;
const lgPeople = L => (L.rules.on ? L.rules.who : Object.keys(L.members).filter(id => !L.rules.out.includes(id))).slice().sort();
const lgName = (L, id) => (id === myId ? 'You' : L.members[id]?.name || 'Player');
function lgFixtures(L) {
  const who = lgPeople(L), out = [];
  for (let r = 0; r < L.rules.rounds; r++)
    for (let i = 0; i < who.length; i++) for (let j = i + 1; j < who.length; j++) {
      const [w, b] = (i + j + r) % 2 ? [who[i], who[j]] : [who[j], who[i]];
      out.push({ id: `${w}-${b}-${r}`, w, b });
    }
  return out;
}
// What the stronger player goes without, and the weaker one's hints.
function lgTerms(L, fx) {
  const gap = lgLevel(L, fx.b) - lgLevel(L, fx.w), strong = gap > 0 ? 'w' : 'b', size = Math.abs(gap), off = { w: [], b: [] }, max = { w: 0, b: 0 };
  if (size) { off[strong] = LG_OFF[L.rules.game][L.rules.gaps[size - 1]][1]; max[other(strong)] = L.rules.hints; }
  return { off, max };
}
const lgCounted = r => r?.y === 'bw';
const lgOver = L => !!L.rules?.on && (Date.now() > L.rules.ends || lgFixtures(L).every(f => lgCounted(L.results[f.id])));
function lgTable(L) {
  const rows = Object.fromEntries(lgPeople(L).map(id => [id, { id, played: 0, won: 0, drawn: 0, lost: 0, points: 0 }]));
  for (const f of lgFixtures(L)) {
    const r = L.results[f.id];
    if (!lgCounted(r)) continue;
    for (const side of 'wb') { const row = rows[f[side]], k = r.r === 'd' ? 'drawn' : r.r === side ? 'won' : 'lost'; row.played++; row[k]++; row.points += { won: 3, drawn: 1, lost: 0 }[k]; }
  }
  const list = Object.values(rows).sort((a, b) => b.points - a.points || b.won - a.won || lgName(L, a.id).localeCompare(lgName(L, b.id)));
  list.forEach((r, i) => { const up = list[i - 1]; r.place = up && up.points === r.points && up.won === r.won ? up.place : i + 1; });
  return list;
}
// Each fixture has a private room of its own, worked out from the league's secret code.
function lgRoom(key, fx) {
  let s = '';
  for (let n = 0; s.length < 24; n++) {
    let h = 2166136261 ^ n * 7919;
    for (const c of `${key}|${fx}|${n}|${key}`) { h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; }
    s += ABC[(h >>> 0) % 31];
  }
  return s;
}

// ---------- merging two copies ----------
const LG_KEY = /^[2-9A-HJKMNP-Z]{24}$/, LG_ID = /^[\w]{1,32}$/;
function lgCleanRules(r) {
  if (!r || typeof r !== 'object') return null;
  const game = r.game === 'draughts' ? 'draughts' : 'chess', ids = l => (Array.isArray(l) ? [...new Set(l.filter(x => typeof x === 'string' && LG_ID.test(x)))].slice(0, 40) : []);
  const levels = {};
  for (const [id, n] of Object.entries(r.levels || {}).slice(0, 40)) if (LG_ID.test(id) && whole(n, 0, 3) !== null) levels[id] = n;
  const rev = whole(r.rev, 1, 1e6), ends = whole(r.ends, 1, 1e14);
  if (!rev || !ends || typeof r.owner !== 'string' || !LG_ID.test(r.owner)) return null;
  return { rev, owner: r.owner, name: text(r.name, 30) || 'League', game, rounds: r.rounds === 2 ? 2 : 1, days: whole(r.days, 1, 366) || 14, ends, levels, out: ids(r.out), on: r.on === true, who: ids(r.who).slice(0, LG_MOST),
    hints: whole(r.hints, 0, 10) || 0, gaps: [0, 1, 2].map(i => (Object.hasOwn(LG_OFF[game], r.gaps?.[i]) ? r.gaps[i] : LG_GAPS[game][i])) };
}
// Takes in someone else's copy. Answers true if ours changed.
function lgMerge(key, m) {
  const mine = lgGet(key), rules = lgCleanRules(m.rules);
  if (!mine || !rules) return false;
  const L = mine.rules ? structuredClone(mine) : { key, members: {}, results: {} }, before = JSON.stringify(mine);
  if (!L.rules || (!L.rules.on && rules.rev > L.rules.rev && rules.owner === L.rules.owner && L.rules.owner !== myId)) L.rules = rules;
  for (const [id, x] of Object.entries(m.members || {}).slice(0, 40)) {
    if (!LG_ID.test(id) || !x || typeof x !== 'object' || (L.rules.on && !L.rules.who.includes(id))) continue;
    const at = whole(x.at, 1, 1e14) || 1, had = L.members[id];
    if ((had && (id === myId || had.at >= at)) || (!had && Object.keys(L.members).length >= 40)) continue;
    L.members[id] = { name: text(x.name, 16) || 'Player', level: whole(x.level, 0, 3) ?? 1, ok: whole(x.ok, 0, 1e6) || 0, at };
  }
  if (L.rules.on) for (const f of lgFixtures(L)) {
    const r = m.results && Object.hasOwn(m.results, f.id) ? m.results[f.id] : null;
    if (!r || !['w', 'b', 'd'].includes(r.r) || !['w', 'b', 'bw'].includes(r.y)) continue;
    const had = L.results[f.id], me = f.w === myId ? 'w' : f.b === myId ? 'b' : '';
    // Nobody else can speak for this player's own device.
    const y = had || !me ? r.y : r.y.replace(me, '');
    if (!had) { if (y) L.results[f.id] = { r: r.r, y }; }
    else if (had.r === r.r) had.y = [...new Set(had.y + (me && !had.y.includes(me) ? y.replace(me, '') : y))].sort().join('');
    else if (!lgCounted(had) && lgCounted(r) && !me) L.results[f.id] = { r: r.r, y: r.y };
    else if (me && !had.y.includes(me) && y) L.results[f.id] = { r: r.r, y: y.replace(me, '') };
  }
  if (JSON.stringify(L) === before) return false;
  lgSave(L);
  return true;
}
const lgPack = L => ({ t: 'league', key: L.key, rules: L.rules, members: L.members, results: L.results });

// ---------- the league's private room ----------
const lgl = { key: '', role: '', brief: false, peers: new Set(), timer: 0 };
const lgNet = makeOnline((kind, id, line) => lgEvent(kind, id, line), false);
const lgTell = id => { const L = lgGet(lgl.key); if (L?.rules) lgNet.send(id, JSON.stringify(lgPack(L))); };
const lgShare = () => lgl.peers.forEach(lgTell);
function lgOpen(key, brief = false) {
  if (lgl.key === key) { lgl.brief &&= brief; return; }
  lgClose();
  Object.assign(lgl, { key, role: 'guest', brief });
  lgNet.join(key);
  if (brief) lgl.end = setTimeout(lgClose, 9000);
}
function lgClose() {
  clearTimeout(lgl.timer); clearTimeout(lgl.end);
  if (lgl.key) lgNet.close();
  Object.assign(lgl, { key: '', role: '', brief: false }); lgl.peers.clear();
}
function lgEvent(kind, id, line) {
  if (!lgl.key) return;
  const again = ms => { clearTimeout(lgl.timer); const k = lgl.key; lgl.role = 'guest'; lgl.timer = setTimeout(() => { if (lgl.key === k) lgNet.join(k); }, ms); };
  if (kind === 'fail') {
    if (lgl.brief) return lgClose();
    if (line === 'join') { lgl.role = 'host'; return lgNet.host(lgl.key, randomCode(24)); } // nobody is here yet, so wait for the others
    return again(line === 'taken' ? 200 + Math.random() * 600 : 5000);
  }
  if (kind === 'open') { lgl.peers.add(id); lgTell(id); return lgFresh(); }
  if (kind === 'lost') { lgl.peers.delete(id); if (lgl.role === 'guest') lgl.brief ? lgClose() : again(500 + Math.random() * 1000); return lgFresh(); }
  if (kind !== 'line') return;
  let m;
  try { m = JSON.parse(line); } catch { return; }
  if (m?.t === 'league' && m.key === lgl.key) lgHear(m);
}
function lgHear(m) { if (lgMerge(m.key, m)) { if (m.key === lgl.key) lgShare(); lgFresh(); } }
// Redraws the league pages, unless someone is filling in a form.
function lgFresh() {
  if (!/^(league|home)/.test(page || '') || page === 'league:new' || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  const y = scrollY, at = document.activeElement?.id;
  renderPage(); scrollTo(0, y);
  if (at) $(at)?.focus({ preventScroll: true });
}
// While a menu page is open, look for members who are in a league's room or waiting to play us, and swap copies with them.
let lgLooking = 0, lgBusy = false, lgWaiting = new Set();
const lgMine = L => (L.rules?.on && !lgOver(L) ? lgFixtures(L).filter(f => (f.w === myId || f.b === myId) && !lgCounted(L.results[f.id])) : []);
async function lgLook() {
  clearTimeout(lgLooking);
  const all = Object.values(leagues()).filter(L => !L.rules || !lgOver(L));
  if (!all.length || !/^(home|friend$|league)/.test(page || '')) return;
  if (!document.hidden && !lgBusy) {
    lgBusy = true;
    const rooms = new Map();
    for (const L of all) { rooms.set(L.key, { L }); for (const f of lgMine(L)) rooms.set(lgRoom(L.key, f.id), { L, f }); }
    const open = await online.waiting([...rooms.keys()].slice(0, 100));
    lgBusy = false;
    if (open) {
      const now = new Set(open.filter(c => rooms.get(c)?.f && c !== link.code)), changed = [...now].sort().join() !== [...lgWaiting].sort().join();
      lgWaiting = now;
      const visit = open.find(c => rooms.get(c)?.L && !rooms.get(c).f && c !== lgl.key);
      if (visit && !lgl.key) lgOpen(visit, true);
      if (changed) lgFresh();
    }
  }
  clearTimeout(lgLooking); lgLooking = setTimeout(lgLook, 12000);
}
// Called on every change of page.
function lgPage() {
  const key = (page || '').startsWith('league:') ? page.slice(7) : '';
  if (LG_KEY.test(key) && lgGet(key)) lgOpen(key); else if (!lgl.brief) lgClose();
  lgLook();
}

// ---------- playing a league game ----------
// The setup of a fixture as friend.js wants it, seen from this player's side.
function lgSpec({ key, fx }) {
  const L = lgGet(key), f = L?.rules?.on && lgFixtures(L).find(x => x.id === fx);
  if (!f || (f.w !== myId && f.b !== myId)) return null;
  const side = f.w === myId ? 'w' : 'b', them = other(side), { off, max } = lgTerms(L, f);
  return { game: L.rules.game, side, them: f[them], offMe: off[side], offThem: off[them], hintsMe: max[side], hintsThem: max[them], hintLevel: 0, league: { key, fx } };
}
// A game sent by the other player only counts for the league if its terms are the ones we both agreed.
function lgCheck(tag, d) {
  if (!tag || typeof tag.key !== 'string' || typeof tag.fx !== 'string') return null;
  const s = lgSpec(tag), same = (a, b) => [...a].sort().join() === [...b].sort().join(), them = other(d.side);
  return s && !lgCounted(lgGet(tag.key).results[tag.fx]) && s.them === d.friend && s.side === d.side && (s.game === 'draughts') === !!d.kind && same(s.offMe, d.off[d.side]) && same(s.offThem, d.off[them]) && s.hintsMe === d.max[d.side] && s.hintsThem === d.max[them] && s.hintLevel === d.hintLevel ? { key: tag.key, fx: tag.fx } : null;
}
function lgPlay(key, fx) {
  const s = lgSpec({ key, fx }), now = savedDuel();
  if (!s) return;
  if (now) { if (now.league?.fx === fx && now.league.key === key) return resumeDuel(); return lgNote(`Finish your game with ${now.name} first. It is on the home page.`); }
  duel = null; duelOpen = false;
  if (link.state !== 'off') hangUp();
  if (!settings.name) settings.name = lgGet(key).members[myId]?.name || 'Player';
  joinUp({ via: 'web', code: lgRoom(key, fx), calling: s.them });
  link.league = { key, fx };
  showPage('friend:wait', false);
}
let lgSaid = '';
function lgNote(words) { lgSaid = words; renderPage(); lgSaid = ''; $('lgnote')?.scrollIntoView({ block: 'nearest' }); }
function lgRecord(d) {
  const L = structuredClone(lgGet(d.league.key) || null), f = L?.rules?.on && lgFixtures(L).find(x => x.id === d.league.fx);
  if (!f || f[d.side] !== myId) return;
  const r = d.winner || 'd', had = L.results[f.id];
  if (lgCounted(had)) return;
  L.results[f.id] = had?.r === r && had.y !== d.side ? { r, y: 'bw' } : { r, y: d.side };
  lgSave(L);
  lgSwap(d.friend);
}
// Two members who are connected for a game swap copies of the leagues they are both in.
function lgSwap(friend) { for (const L of Object.values(leagues())) if (L.rules && L.members[friend]) say(lgPack(L)); }

// ---------- the pages ----------
const lgDate = at => new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' });
const lgBlank = () => ({ name: '', game: 'chess', rounds: 1, days: 28, gaps: [...LG_GAPS.chess], hints: 0, level: 1 });
let lgDraft = null, lgAsk = '';
const lgWords = L => (!L.rules ? 'Waiting to hear from another member' : !L.rules.on ? `Not started, ${count(lgPeople(L).length, 'player')}` : lgOver(L) ? 'Finished' : `${count(lgMine(L).length, 'game')} left to play`);
const lgCalling = () => Object.values(leagues()).flatMap(L => lgMine(L).filter(f => lgWaiting.has(lgRoom(L.key, f.id))).map(f => lgName(L, f.w === myId ? f.b : f.w)))[0];
function lgTile() {
  const all = Object.values(leagues()), who = lgCalling(), left = all.reduce((n, L) => n + lgMine(L).length, 0);
  return `<button class="tile lgtile${who ? ' carry' : ''}" data-page="league">${face('k')}<span><b>Leagues</b><span>${who ? `${esc(who)} is waiting to play you` : left ? `${count(left, 'game')} left to play` : 'Play a season with your friends'}</span></span></button>`;
}
function lgRulesHtml(r) {
  const gap = ['One level apart', 'Two levels apart', 'Three levels apart'];
  return `<ul class="lgrules"><li>${r.game === 'draughts' ? 'Draughts' : 'Chess'}. Everyone plays each other ${r.rounds === 2 ? 'twice, once with each colour' : 'once'}.</li><li>3 points for a win, 1 for a draw.</li>
    ${r.gaps.map((g, i) => `<li>${gap[i]}: the stronger player starts without ${LG_OFF[r.game][g][0].toLowerCase()}.</li>`).join('')}
    <li>${r.hints ? `When levels differ, the weaker player gets ${count(r.hints, 'hint')}.` : 'No hints.'}</li><li>${r.on ? `Ends ${lgDate(r.ends)}.` : `Lasts ${r.days / 7 === 1 ? 'one week' : `${r.days / 7} weeks`} from the start.`} Games not played by then count for nobody.</li></ul>`;
}
function renderLeague(el, step) {
  const note = lgSaid ? `<p class="line off" id="lgnote" role="alert">${esc(lgSaid)}</p>` : '';
  if (step === 'new') return renderLeagueNew(el);
  const L = step && lgGet(step);
  if (!L) {
    const all = Object.values(leagues());
    el.innerHTML = head('Leagues') + note + (all.length ? `<div class="tiles">${all.map(L => `<button class="tile" data-page="league:${L.key}">${face(L.rules?.game === 'draughts' ? 'o' : 'K')}<span><b>${esc(L.rules?.name || 'New league')}</b><span>${lgWords(L)}</span></span></button>`).join('')}</div>`
      : '<section><p>Play a season with friends and family. Everyone plays everyone, and the table works itself out.</p><p class="muted">Give each player a level and the app evens up every game, so an eight-year-old can take on a grown-up.</p></section>')
      + `<div class="row"><button class="primary big" id="lgnew">Make a league</button></div>
      <section><h3>Been invited?</h3><label class="field">Paste the invitation here<input id="lgpaste" autocomplete="off" spellcheck="false"></label><button id="lgjoin">Open invitation</button></section>`;
    $('lgnew').onclick = () => { lgDraft = null; showPage('league:new'); };
    $('lgjoin').onclick = () => { const k = ($('lgpaste').value.match(/(?:^|[^2-9A-HJKMNP-Z])([2-9A-HJKMNP-Z]{24})(?![2-9A-HJKMNP-Z])/) || [])[1]; k ? lgEnter(k) : lgNote('That does not look like an invitation. Copy the whole message and try again.'); };
    return;
  }
  const r = L.rules, back = () => showPage('league', false);
  const drop = `<section id="lgdrop">${lgAsk === L.key ? `<p>Remove this league from this device? Its table and results go too${r?.on ? ', and your games left will not be played' : ''}.</p><div class="row"><button id="lgyes" class="danger">Yes, remove</button><button id="lgno">Keep</button></div>` : '<button id="lgremove">Remove this league</button>'}</section>`;
  const ends = () => {
    if ($('lgremove')) $('lgremove').onclick = () => { lgAsk = L.key; renderPage(); $('lgno').focus(); };
    if ($('lgyes')) { $('lgyes').onclick = () => { lgAsk = ''; lgClose(); lgForget(L.key); back(); }; $('lgno').onclick = () => { lgAsk = ''; renderPage(); }; }
  };
  if (!r) {
    el.innerHTML = head('Joining a league') + `<section role="status"><p><b>Looking for the league…</b></p><p class="muted">Ask the person who invited you to open Better Chess on this league's page. You can leave this page and come back. The app keeps looking whenever it is open.</p></section>` + drop;
    return ends();
  }
  const owner = r.owner === myId, who = lgPeople(L), me = L.members[myId], here = lgl.key === L.key && lgl.peers.size ? '<p class="muted" role="status">Connected to another member. Everything here is up to date.</p>' : '<p class="muted">This updates whenever another member has the league open.</p>';
  if (!r.on) {
    const agreed = id => L.members[id].ok === r.rev, all = who.every(agreed), full = who.length >= LG_MOST && !me, out = r.out.includes(myId);
    const mates = Object.entries(friends()).filter(([id]) => !L.members[id]);
    el.innerHTML = head(esc(r.name)) + note
      + (out ? '<section><p>You are not in this league any more.</p></section>' : !me || !agreed(myId) ? `<section class="lgjoin">${me ? '<p><b>The rules or levels have changed.</b> Have a look and agree again.</p>' : `<h3>You are invited</h3><label class="field">Your name<input id="lgme" maxlength="16" autocomplete="off" value="${esc(settings.name)}" placeholder="A nickname is fine"></label><h3>How good are you?</h3>${chips('lglevel', LG_LEVELS.map((t, i) => [i, t]), lgDraft?.level ?? 1, 'Your level')}`}</section>` : '')
      + `<section><h3>The rules</h3>${lgRulesHtml(r)}${owner ? '<button id="lgedit">Change the rules</button>' : ''}</section>
      <section><h3>Players</h3><div class="lgpeople">${who.map(id => `<div><b>${esc(lgName(L, id))}</b><span>${LG_LEVELS[lgLevel(L, id)]}</span><span class="${agreed(id) ? 'ok' : ''}">${agreed(id) ? 'Agreed' : 'Not agreed yet'}</span>${owner ? `<button data-lglevel="${id}" aria-label="Change level of ${esc(lgName(L, id))}">Change level</button>${id === myId ? '' : `<button data-lgout="${id}" aria-label="Take ${esc(lgName(L, id))} out">Take out</button>`}` : ''}</div>`).join('')}</div>${here}</section>`
      + (me && !out ? `<section><h3>Invite people</h3>${mates.length ? `<p class="muted">Not in yet from your friends: ${esc(mates.slice(0, 8).map(([, f]) => f.name).join(', '))}.</p>` : ''}<p>Send one link to everyone you want in the league, in a family chat for example.</p><button class="big" id="lginvite">Send the invitation</button><p class="muted" id="shared" role="status"></p><p class="muted">Keep this page open while people join.</p></section>` : '')
      + (out ? '' : !me || !agreed(myId) ? `<div class="getcode"><button class="primary big" id="lgagree" ${full ? 'disabled' : ''}>${full ? 'This league is full' : me ? 'Agree' : 'Agree and join'}</button></div>` : owner ? `<div class="getcode"><p>${who.length < 2 ? 'You need at least two players.' : all ? 'Everyone has agreed. Nothing can change after you start.' : 'Waiting for everyone to agree.'}</p><button class="primary big" id="lgstart" ${who.length > 1 && all ? '' : 'disabled'}>Start the league</button></div>` : '<p class="line on" role="status">You are in. The league starts when the person who made it says so.</p>') + drop;
    bindChips(el, { lglevel: v => { if ($('lgme')) settings.name = text($('lgme').value, 16); lgDraft = { ...lgBlank(), level: +v }; } });
    const change = f => { const N = structuredClone(lgGet(L.key)); f(N); lgSave(N); lgShare(); renderPage(); };
    const bump = N => { N.rules.rev++; N.members[myId] = { ...N.members[myId], ok: N.rules.rev, at: Date.now() }; };
    if ($('lgagree')) $('lgagree').onclick = () => {
      if ($('lgme')) { settings.name = text($('lgme').value, 16) || 'Player'; saveSettings(); }
      change(N => { N.members[myId] = { name: settings.name || 'Player', level: N.members[myId]?.level ?? lgDraft?.level ?? 1, ok: N.rules.rev, at: Date.now() }; });
      sound('castle');
    };
    if ($('lgedit')) $('lgedit').onclick = () => { lgDraft = { ...structuredClone(r), key: L.key }; showPage('league:new'); };
    if ($('lginvite')) $('lginvite').onclick = () => lgInvite(L);
    if ($('lgstart')) $('lgstart').onclick = () => { change(N => { Object.assign(N.rules, { on: true, rev: N.rules.rev + 1, who, ends: new Date(Date.now() + r.days * LG_DAY).setHours(23, 59, 59, 0) }); }); lgPage(); sound('castle'); };
    el.querySelectorAll('[data-lglevel]').forEach(b => b.onclick = () => change(N => { N.rules.levels[b.dataset.lglevel] = (lgLevel(N, b.dataset.lglevel) + 1) % 4; bump(N); }));
    el.querySelectorAll('[data-lgout]').forEach(b => b.onclick = () => change(N => { N.rules.out.push(b.dataset.lgout); bump(N); }));
    return ends();
  }
  const over = lgOver(L), table = lgTable(L), fixtures = lgFixtures(L), top = table.filter(x => x.place === 1), names = top.map(x => lgName(L, x.id)).sort((p, q) => (q === 'You') - (p === 'You')), mine = fixtures.filter(f => f.w === myId || f.b === myId);
  const score = f => { const x = L.results[f.id]; return !x ? (over ? 'Not played' : 'To play') : !lgCounted(x) ? 'Waiting for both devices' : x.r === 'd' ? 'Draw' : `${lgName(L, f[x.r])} won`; };
  const game = f => {
    const them = f.w === myId ? f.b : f.w, t = lgTerms(L, f), side = f.w === myId ? 'w' : 'b', x = L.results[f.id], calling = lgWaiting.has(lgRoom(L.key, f.id));
    const words = termsOf({ kind: r.game === 'draughts' ? 'draughts' : '', side, name: lgName(L, them), ...t }).replace('This game: ', '') || 'Even game.';
    return `<div class="mate${calling ? ' calling' : ''}"><div class="who"><b>${esc(lgName(L, them))}</b><span>You have ${side === 'w' ? 'White' : 'Black'}. ${esc(words)}</span>${calling ? '<span class="now" role="status">Waiting to play you now</span>' : ''}${x || over ? `<span><b class="res">${esc(score(f))}</b></span>` : ''}</div>${lgCounted(x) || over ? '' : `<button class="primary" data-lgplay="${f.id}" aria-label="Play ${esc(lgName(L, them))}">Play</button>`}</div>`;
  };
  el.innerHTML = head(esc(r.name)) + note
    + (over ? `<section class="lgwin" role="status"><p><b>${!top[0].played ? 'The league has ended with no games played.' : top.length > 1 ? `${esc(names.slice(0, -1).join(', '))} and ${esc(names.at(-1))} share first place!` : top[0].id === myId ? 'You won the league!' : `${esc(lgName(L, top[0].id))} won the league!`}</b></p></section>` : '')
    + `<section><h3>Table</h3><table class="lgtable"><thead><tr><th scope="col"><span class="sr">Place</span></th><th scope="col">Player</th><th scope="col">Played</th><th scope="col">Won</th><th scope="col">Drawn</th><th scope="col">Lost</th><th scope="col">Points</th></tr></thead><tbody>${table.map(x => `<tr${x.id === myId ? ' class="me"' : ''}><td>${x.place}</td><th scope="row">${esc(lgName(L, x.id))}</th><td>${x.played}</td><td>${x.won}</td><td>${x.drawn}</td><td>${x.lost}</td><td><b>${x.points}</b></td></tr>`).join('')}</tbody></table><p class="muted">${over ? 'Finished.' : `Ends ${lgDate(r.ends)}.`}</p>${here}</section>
    ${mine.length ? `<section><h3>Your games</h3><div class="mates">${mine.map(game).join('')}</div>${over ? '' : '<p class="muted">You both need to be online. Agree a time, then each tap Play.</p>'}</section>` : ''}
    <section><h3>Everyone else</h3><ul class="lgall">${fixtures.filter(f => !mine.includes(f)).map(f => `<li><span>${esc(lgName(L, f.w))} v ${esc(lgName(L, f.b))}</span><span>${esc(score(f))}</span></li>`).join('') || '<li>No other games.</li>'}</ul></section>
    <section><h3>The rules you agreed</h3>${lgRulesHtml(r)}<p class="muted">${who.map(id => `${esc(lgName(L, id))}: ${LG_LEVELS[lgLevel(L, id)].toLowerCase()}`).join('. ')}.</p></section>` + drop;
  el.querySelectorAll('[data-lgplay]').forEach(b => b.onclick = () => lgPlay(L.key, b.dataset.lgplay));
  ends();
}
function renderLeagueNew(el) {
  const d = lgDraft ||= lgBlank(), edit = !!d.key, gapName = ['One level apart', 'Two levels apart', 'Three levels apart'];
  el.innerHTML = head(edit ? 'Change the rules' : 'Make a league') + `<section><label class="field">Name of the league<input id="lgname" maxlength="30" autocomplete="off" value="${esc(d.name)}" placeholder="Family league"></label>
      ${edit ? '' : `<label class="field">Your name<input id="lgme" maxlength="16" autocomplete="off" value="${esc(settings.name)}" placeholder="A nickname is fine"></label><h3>How good are you?</h3>${chips('level', LG_LEVELS.map((t, i) => [i, t]), d.level, 'Your level')}`}</section>
    <section><h3>Which game</h3>${chips('game', [['chess', 'Chess'], ['draughts', 'Draughts']], d.game, 'Which game')}<h3>Everyone plays each other</h3>${chips('rounds', [[1, 'Once'], [2, 'Twice, once with each colour']], d.rounds, 'How many times')}<h3>It lasts</h3>${chips('days', [[7, '1 week'], [14, '2 weeks'], [28, '4 weeks'], [56, '8 weeks']], d.days, 'How long')}</section>
    <section><h3>Evening up the games</h3><p class="muted">Everyone has a level: ${LG_LEVELS.map(x => x.toLowerCase()).join(', ')}. When two levels meet, the stronger player starts without:</p>
      ${d.gaps.map((g, i) => `<h3>${gapName[i]}</h3>${chips('gap' + i, Object.entries(LG_OFF[d.game]).map(([k, [t]]) => [k, t]), g, gapName[i])}`).join('')}
      <h3>Hints for the weaker player</h3>${chips('hints', [[0, 'None'], [1, '1'], [3, '3'], [5, '5']], d.hints, 'Hints for the weaker player')}</section>
    <div class="getcode"><button class="primary big" id="lgmake">${edit ? 'Save the rules' : 'Make the league'}</button></div>`;
  const keepText = () => { d.name = text($('lgname').value, 30); if ($('lgme')) settings.name = text($('lgme').value, 16); };
  bindChips(el, { level: v => { keepText(); d.level = +v; }, game: v => { keepText(); if (d.game !== v) { d.game = v; d.gaps = [...LG_GAPS[v]]; } }, rounds: v => { keepText(); d.rounds = +v; }, days: v => { keepText(); d.days = +v; }, hints: v => { keepText(); d.hints = +v; },
    ...Object.fromEntries([0, 1, 2].map(i => ['gap' + i, v => { keepText(); d.gaps[i] = v; }])) });
  $('lgmake').onclick = () => {
    keepText();
    const set = { name: d.name || (settings.name ? `${settings.name}'s league` : 'Our league'), game: d.game, rounds: d.rounds, days: d.days, gaps: d.gaps, hints: d.hints };
    settings.name ||= 'Player'; saveSettings();
    const key = d.key || randomCode(24), old = d.key && structuredClone(lgGet(d.key));
    const L = old || { key, rules: { rev: 0, owner: myId, levels: {}, out: [], on: false, who: [], ends: 1 }, members: { [myId]: { name: settings.name, level: d.level } }, results: {} };
    Object.assign(L.rules, set, { rev: L.rules.rev + 1 }); Object.assign(L.members[myId], { ok: L.rules.rev, at: Date.now() });
    lgSave(L); lgDraft = null; if (edit) trail.pop();
    showPage('league:' + key, false); lgShare();
  };
}
async function lgInvite(L) {
  const words = `${settings.name || 'A friend'} has invited you to ${L.rules.name}, a ${L.rules.game === 'draughts' ? 'draughts' : 'chess'} league on Better Chess. Open ${LG_LINK}${L.key} to join in your browser. If you have the app, copy this message, then open Leagues and paste it in.`;
  if (wifi?.share) return wifi.share(words);
  try { if (navigator.share) return await navigator.share({ text: words }); await navigator.clipboard.writeText(words); $('shared').textContent = 'Copied. Paste it into your chat.'; } catch { /* closed without sending */ }
}
function lgEnter(key) { if (!lgGet(key)) lgSave({ key }); showPage('league:' + key, page !== 'league:' + key); }
