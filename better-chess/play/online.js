// Online friend games. Moves pass through a small relay that stores nothing (see server/). It has the same shape as the
// Wi-Fi link in the Android app, so friend.js uses either one: it calls host, join, send, drop and close, and gets netEvent back.
const RELAY = window.BETTER_CHESS_RELAY || 'wss://better-chess-relay.onrender.com';
const makeOnline = (heard, awake) => {
  const QUIET_MS = 40000, DIAL_MS = 80000; // a sleeping server can take about a minute to wake
  let ws = null, want = null, redial = 0, tries = 0, watch = 0, woken = 0, peers = new Set();
  const tell = (kind, id = 0, text = '') => heard(kind, id, text);
  const put = (...m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  const listen = ms => { clearTimeout(watch); const mine = ws; watch = setTimeout(() => { if (ws === mine) { mine.close(); closed(mine); } }, ms); };
  const lostAll = () => { const gone = [...peers]; peers = new Set(); gone.forEach(id => tell('lost', id)); };
  function dial() {
    clearTimeout(redial);
    const mine = ws = new WebSocket(RELAY);
    listen(DIAL_MS);
    mine.onopen = () => { if (ws === mine) put(...want); };
    mine.onclose = () => closed(mine);
    mine.onmessage = e => {
      if (ws !== mine || typeof e.data !== 'string') return;
      listen(QUIET_MS);
      if (e.data === '.') return mine.send('.');
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      const [kind, id = 0, text = ''] = m;
      if (kind === 'hosting') { tries = 0; return tell('hosting'); }
      if (kind === 'open') { tries = 0; peers.add(id); return tell('open', id); }
      if (kind === 'line') return tell('line', id, String(text));
      if (kind === 'lost') { if (peers.delete(id)) tell('lost', id); return; }
      if (kind === 'taken' || kind === 'fail') { drop(); tell('fail', 0, kind === 'taken' ? 'taken' : text); }
    };
  }
  function drop() { clearTimeout(watch); clearTimeout(redial); const old = ws; ws = null; if (old) old.close(); }
  // A host goes straight back to its room. A guest is told, and friend.js asks to join again.
  function closed(mine) {
    if (ws !== mine) return;
    ws = null; clearTimeout(watch);
    const had = peers.size;
    lostAll();
    if (!want || ws) return;
    if (want[0] === 'host') { tell('waking'); redial = setTimeout(dial, Math.min(15000, 1000 * 2 ** tries++)); }
    else if (!had) tell('fail', 0, 'offline');
  }
  const go = (...w) => { drop(); peers = new Set(); want = w; tries = 0; if (awake) wifi?.keepAwake?.(true); dial(); };
  return {
    host: (code, key) => go('host', code, key),
    join: code => go('join', code),
    send: (id, line) => put('send', id, line),
    drop(id) { if (want?.[0] === 'host') { put('drop', id); if (peers.delete(id)) setTimeout(() => tell('lost', id)); } else { want = null; drop(); peers = new Set(); } },
    close() { want = null; peers = new Set(); drop(); if (awake) wifi?.keepAwake?.(false); },
    // Which of these friends' private rooms has someone waiting in it? Answers null if the server cannot be reached.
    waiting: codes => new Promise(done => {
      let w;
      try { w = new WebSocket(RELAY); } catch { return done(null); }
      const end = x => { clearTimeout(late); done(x); w.close(); }, late = setTimeout(() => end(null), DIAL_MS);
      w.onopen = () => w.send(JSON.stringify(['waiting', codes.slice(0, 100)]));
      w.onmessage = e => { try { const m = JSON.parse(e.data); if (m[0] === 'waiting' && Array.isArray(m[1])) end(m[1]); } catch { /* a heartbeat */ } };
      w.onclose = () => end(null);
    }),
    // Called when Play a friend opens, so that a sleeping server is up by the time it is needed.
    wake() { if (ws || Date.now() - woken < 300000) return; woken = Date.now(); try { const w = new WebSocket(RELAY); w.onopen = () => w.close(); } catch { /* offline */ } }
  };
};
const online = makeOnline((kind, id, text) => netEvent(kind, id, text), true);
// An online code is seven letters: six by chance and a check letter that a Wi-Fi code can never have.
const randomCode = n => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += ABC[b % 31]; return s; };
const onlineCheck = s => ABC[(ABC.indexOf(checkOf(s)) + 7) % 31];
const newOnlineCode = () => { const s = randomCode(6); return s + onlineCheck(s); };
const isOnlineCode = s => /^[2-9A-HJKMNP-Z]{7}$/.test(s) && onlineCheck(s.slice(0, 6)) === s[6];
