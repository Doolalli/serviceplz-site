// Quiet wooden sounds, made on the spot rather than recorded: a felt-soft tap for a move, a double tap for a capture.
let page = null; // which full page is open (home, choose, settings, about), or null for the board
const sound = (() => {
  let ctx, out, hiss;
  const setup = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0.7; out.connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 0.06, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  };
  const fade = (level, at, length) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(level, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(out);
    return g;
  };
  const tap = (after = 0, level = 1, pitch = 1) => {
    const at = ctx.currentTime + after, body = ctx.createOscillator(), skin = ctx.createBufferSource(), soft = ctx.createBiquadFilter();
    body.frequency.setValueAtTime(320 * pitch, at);
    body.frequency.exponentialRampToValueAtTime(200 * pitch, at + 0.07);
    body.connect(fade(0.3 * level, at, 0.11)); body.start(at); body.stop(at + 0.13);
    skin.buffer = hiss; soft.type = 'lowpass'; soft.frequency.value = 1500 * pitch;
    skin.connect(soft).connect(fade(0.16 * level, at, 0.05)); skin.start(at);
  };
  const note = (after, hz, level = 0.09, length = 0.7) => {
    const at = ctx.currentTime + after, o = ctx.createOscillator();
    o.frequency.value = hz; o.connect(fade(level, at, length)); o.start(at); o.stop(at + length + 0.05);
  };
  const SOUNDS = {
    move: () => tap(),
    capture: () => { tap(0, 0.8, 1.25); tap(0.06, 1, 0.8); },
    castle: () => { tap(); tap(0.12, 0.8, 1.1); },
    check: () => { tap(); note(0.05, 523, 0.05, 0.4); },
    won: () => { tap(); note(0.12, 392); note(0.28, 494); note(0.44, 587, 0.09, 1.1); },
    lost: () => { tap(); note(0.12, 330); note(0.34, 262, 0.09, 1.1); },
    drawn: () => { tap(); note(0.12, 349); note(0.34, 349, 0.07, 0.9); },
    note: () => { note(0, 659, 0.07, 0.35); note(0.14, 523, 0.07, 0.5); },
    tick: i => tap(0, 0.4, 1.5 + (i % 2) * 0.25)
  };
  return (kind, i = 0) => {
    if (settings.sound === false) return;
    try {
      if (!ctx) setup();
      const asked = Date.now();
      // A browser keeps sound off until the first tap. Skip what it held back instead of playing it late.
      if (ctx.state === 'running') SOUNDS[kind](i);
      else ctx.resume().then(() => { if (Date.now() - asked < 200) SOUNDS[kind](i); }).catch(() => {});
    } catch { /* no sound on this device */ }
  };
})();
