// The recorded voice for the walkthroughs. Each opening has one file holding its sentences end to end, and `shared` holds
// the ones several openings use. VOICES says where each sentence starts. If a recording is missing or will not play,
// speak() falls back to the device's own voice.
const narrator = (() => {
  const files = {}, player = new Audio();
  let url = '';
  player.preservesPitch = true;
  // A file is fetched once and kept while the app is open. A failed one can be tried again.
  const load = id => files[id] ||= fetch(`voice/${id}.aac`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { delete files[id]; throw e; });
  // The website fetches one sentence at a time, so nobody downloads a whole opening to hear a little of it.
  const clip = async (file, at, size) => {
    if (!WEB) return (await load(file)).slice(at, at + size);
    const r = await fetch(`voice/${file}.aac`, { headers: { Range: `bytes=${at}-${at + size - 1}` } });
    if (!r.ok) throw new Error(r.status);
    const all = await r.arrayBuffer();
    return r.status === 206 ? all : all.slice(at, at + size);
  };
  const find = (id, text) => { const k = voiceKey(text); for (const f of [id, 'shared']) if (VOICES[f]?.[k]) return [f, ...VOICES[f][k]]; return null; };
  return {
    has: (id, text) => !!find(id, text),
    ready: id => { if (WEB) return; load(id).catch(() => {}); load('shared').catch(() => {}); },
    stop() { player.onended = player.onerror = null; player.pause(); },
    // Plays one sentence. Calls `done` at its end, or `failed` if it cannot be heard.
    async play(id, text, rate, done, failed) {
      this.stop();
      const mine = this.turn = {}, [file, at, size] = find(id, text);
      const fail = () => { if (this.turn === mine) { this.turn = null; failed(); } }; // a bad file reports itself twice
      try {
        const sound = await clip(file, at, size);
        if (this.turn !== mine) return;
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob([sound], { type: 'audio/aac' }));
        player.onended = () => done();
        player.onerror = fail;
        player.src = url;
        player.playbackRate = player.defaultPlaybackRate = rate;
        await player.play();
      } catch (e) {
        if (e.name !== 'AbortError') fail();
      }
    }
  };
})();
