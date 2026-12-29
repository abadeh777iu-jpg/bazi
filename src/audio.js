

/* ------------------------------------------------------------------
   Synthesised soundscape (Web Audio): engine, tire wind, rain,
   nitro hiss, near-miss whoosh and crash. No assets needed.
------------------------------------------------------------------ */
export const GameAudio = (() => {
  let ac = null, master = null;
  let eng = null, wind = null, rain = null;
  let ready = false, muted = false;
  const lastPlayed = Object.create(null);
  let visibilityBound = false;

  /* per-sound cooldown so rapid events cannot spawn unbounded voices */
  function canPlay(key, cooldownSeconds) {
    if (!ready || muted) return false;
    const now = ac.currentTime;
    if (!(key in lastPlayed) || now - lastPlayed[key] >= cooldownSeconds) {
      lastPlayed[key] = now;
      return true;
    }
    return false;
  }

  function noiseBuffer(ctx, seconds = 2) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function init() {
    if (ready) {
      if (ac && ac.state === 'suspended') ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      ac = new AC();
    } catch (e) {
      return;
    }

    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ac.destination);

    // engine: two oscillators through a low-pass
    eng = {};
    eng.gain = ac.createGain(); eng.gain.gain.value = 0.0001;
    eng.filter = ac.createBiquadFilter();
    eng.filter.type = 'lowpass'; eng.filter.frequency.value = 500; eng.filter.Q.value = 2;
    eng.osc1 = ac.createOscillator(); eng.osc1.type = 'sawtooth'; eng.osc1.frequency.value = 55;
    eng.osc2 = ac.createOscillator(); eng.osc2.type = 'square'; eng.osc2.frequency.value = 27.5;
    eng.g1 = ac.createGain(); eng.g1.gain.value = 0.55;
    eng.g2 = ac.createGain(); eng.g2.gain.value = 0.4;
    eng.osc1.connect(eng.g1).connect(eng.filter);
    eng.osc2.connect(eng.g2).connect(eng.filter);
    eng.filter.connect(eng.gain).connect(master);
    eng.osc1.start(); eng.osc2.start();

    const nb = noiseBuffer(ac, 2);
    eng.noiseBuf = nb;

    // tire wind
    wind = {};
    wind.src = ac.createBufferSource(); wind.src.buffer = nb; wind.src.loop = true;
    wind.filter = ac.createBiquadFilter(); wind.filter.type = 'bandpass';
    wind.filter.frequency.value = 900; wind.filter.Q.value = 0.7;
    wind.gain = ac.createGain(); wind.gain.gain.value = 0;
    wind.src.connect(wind.filter).connect(wind.gain).connect(master);
    wind.src.start();

    // rain ambience
    rain = {};
    rain.src = ac.createBufferSource(); rain.src.buffer = nb; rain.src.loop = true;
    rain.filter = ac.createBiquadFilter(); rain.filter.type = 'lowpass'; rain.filter.frequency.value = 1400;
    rain.gain = ac.createGain(); rain.gain.gain.value = 0.014;
    rain.src.connect(rain.filter).connect(rain.gain).connect(master);
    rain.src.start();

    // nitro hiss
    eng.nitro = {};
    eng.nitro.src = ac.createBufferSource(); eng.nitro.src.buffer = nb; eng.nitro.src.loop = true;
    eng.nitro.filter = ac.createBiquadFilter(); eng.nitro.filter.type = 'highpass'; eng.nitro.filter.frequency.value = 2400;
    eng.nitro.gain = ac.createGain(); eng.nitro.gain.gain.value = 0;
    eng.nitro.src.connect(eng.nitro.filter).connect(eng.nitro.gain).connect(master);
    eng.nitro.src.start();

    ready = true;
    if (!visibilityBound && typeof document !== 'undefined') {
      visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) suspend(); else resume();
      });
    }
  }

  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }

  function dispose() {
    if (!ready) return;
    try {
      eng.osc1.stop(); eng.osc2.stop(); wind.src.stop(); rain.src.stop(); eng.nitro.src.stop();
      ac.close();
    } catch (error) { /* nodes already stopped */ }
    ready = false;
    ac = null; master = null;
  }

  function update(speedPct, throttle, boostingNow) {
    if (!ready) return;
    const t = ac.currentTime;
    const f = 46 + speedPct * 128 + throttle * 12 + (boostingNow ? 22 : 0);
    eng.osc1.frequency.setTargetAtTime(f, t, 0.06);
    eng.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    eng.filter.frequency.setTargetAtTime(320 + speedPct * 1200 + throttle * 300, t, 0.08);
    eng.gain.gain.setTargetAtTime(0.028 + speedPct * 0.05 + throttle * 0.014, t, 0.08);
    wind.gain.gain.setTargetAtTime(speedPct * speedPct * 0.075, t, 0.15);
    wind.filter.frequency.setTargetAtTime(600 + speedPct * 1400, t, 0.2);
    eng.nitro.gain.gain.setTargetAtTime(boostingNow ? 0.085 : 0, t, 0.08);
  }

  function setMuted(m) {
    muted = m;
    if (master && ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.05);
  }

  function blip(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (!ready || muted) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, f0, f1, type = 'bandpass') {
    if (!ready || muted) return;
    const t = ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = eng.noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  return {
    init, update, setMuted, suspend, resume, dispose,
    get muted() { return muted; },
    nearMiss() {
      if (!canPlay('nearMiss', 0.09)) return;
      blip(920, 0.16, 'triangle', 0.1, 1.7); noiseBurst(0.24, 0.16, 2400, 500);
    },
    crash() {
      if (!canPlay('crash', 0.14)) return;
      noiseBurst(0.45, 0.5, 1400, 110, 'lowpass'); blip(95, 0.4, 'sine', 0.35, 0.35);
    },
    boost() {
      if (!canPlay('boost', 0.45)) return;
      blip(380, 0.5, 'sawtooth', 0.08, 2.4); noiseBurst(0.55, 0.2, 800, 3800);
    },
    start() {
      if (!canPlay('start', 0.2)) return;
      blip(520, 0.14, 'triangle', 0.12, 1.3); blip(780, 0.2, 'sine', 0.09, 1.2);
    },
    over() {
      if (!canPlay('over', 0.3)) return;
      blip(330, 0.4, 'sawtooth', 0.12, 0.45); noiseBurst(0.8, 0.25, 900, 90, 'lowpass');
    },
  };
})();
