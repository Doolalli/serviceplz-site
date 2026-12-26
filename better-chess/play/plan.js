// The free version and the one-off unlock. Only the Google Play build has AndroidStore; everywhere else the whole app is open.
const STORE = window.AndroidStore || null;
// The website's copy holds only the free openings and puzzles. make-web.js sets this to the full app's totals.
const WEB = window.BETTER_CHESS_WEB || null;
const FREE_OPENINGS = ['italian', 'queensgambit', 'carokann'];
let owned = STORE ? !!STORE.owned() : !WEB, buying = '';
const isLocked = id => !owned && id !== FREE.id && !FREE_OPENINGS.includes(id);
// Free puzzles: all of those from the free openings, and the first two classic examples of each pattern.
const freePuzzles = new Set([...PUZZLES.filter(p => FREE_OPENINGS.includes(p.opening)), ...PATTERNS.filter((p, i) => PATTERNS.slice(0, i).filter(x => x.pattern === p.pattern).length < 2)]);
const mayPlay = p => owned || freePuzzles.has(p);
const LOCK = '<svg class="lock" viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="Locked"><rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const optionName = o => esc(o.name) + (isLocked(o.id) ? ' (locked)' : '');
const priceText = () => (STORE && STORE.price()) || '';
function askUnlock() { buying = ''; showPage('unlock'); }
// If the saved choice is not part of the free version, fall back to one that is.
function keepToPlan() {
  if (isLocked(settings.opening)) settings.opening = FREE_OPENINGS[0];
  if (settings.puzzleFrom && isLocked(settings.puzzleFrom)) settings.puzzleFrom = '';
}
function renderUnlock(el) {
  if (WEB) {
    el.innerHTML = head('The full app') + `<section class="unlock"><p class="lead">Coming soon to Google Play.</p><p>You are playing the free version, with ${BOOK.length} openings and ${PUZZLES.length + PATTERNS.length} puzzles. The full Android app has all ${WEB.openings} openings, ${WEB.lines} variations and ${WEB.puzzles} puzzles.</p><p class="muted">One payment, no subscription.</p></section>`;
    return;
  }
  const count = n => n.toLocaleString('en-GB'), lines = l => l.reduce((n, o) => n + o.lines.length, 0), free = BOOK.filter(o => FREE_OPENINGS.includes(o.id)), price = priceText();
  if (owned) { el.innerHTML = head('Everything is unlocked') + '<section><p>Thank you. Every opening and puzzle is open, and there are no adverts.</p></section>'; return; }
  el.innerHTML = head('Unlock everything') + `<section class="unlock"><p class="lead">One payment. Yours forever.</p>
    <ul><li><b>All ${BOOK.length} openings</b>, with ${count(lines(BOOK))} variations. The free version has ${free.length}: ${free.map(o => esc(o.name)).join(', ')}.</li>
    <li><b>All ${count(PUZZLES.length + PATTERNS.length)} puzzles</b>, instead of ${count(freePuzzles.size)}</li><li><b>No adverts</b></li></ul>
    <button class="primary" id="buy" ${buying === 'busy' || !price ? 'disabled' : ''}>${price ? `Unlock for ${esc(price)}` : 'Unlock'}</button>
    <p id="buysay" aria-live="polite">${{ busy: 'Opening Google Play…', pending: 'Google Play is still processing your payment. Everything unlocks as soon as it goes through.', error: 'That did not go through, and you have not unlocked anything. Please try again.', none: 'No earlier purchase was found on this Google account.', looking: 'Looking for your purchase…' }[buying] || (price ? '' : 'Connect to the internet to see the price.')}</p>
    <button id="restore">I have already paid</button>
    <p class="muted">There is no subscription. The unlock belongs to your Google account, so it also works on your other Android devices.</p></section>`;
  $('buy').onclick = () => { buying = 'busy'; renderPage(); STORE.buy(); };
  $('restore').onclick = () => { buying = 'looking'; renderPage(); STORE.restore(); };
}
// Called by the Android side: 'owned' (true or false), 'price', 'pending', 'error', 'cancelled' or 'none'.
window.storeEvent = (kind, value) => {
  if (kind === 'owned') { const was = owned; owned = value === 'true'; if (owned) buying = ''; if (was !== owned) keepToPlan(); }
  else if (kind !== 'price') buying = kind === 'cancelled' ? '' : kind;
  showAds();
  if (page && !page.startsWith('friend')) renderPage();
};
// Adverts appear on the menus and between things, never during a game, a puzzle or a walkthrough.
let adsOn = null;
function showAds() {
  if (!STORE) return;
  const on = !owned && !!page && page !== 'unlock' && !page.startsWith('friend');
  if (on !== adsOn) STORE.ads(adsOn = on);
}
