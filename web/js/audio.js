// Sound engine: every instrument is synthesized with the Web Audio API,
// so the app needs no audio files and works fully offline.

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

let ctx = null;
let master = null;
let noiseBuf = null;
const pluckCache = new Map();

// ---- Low latency ----
// 1. The audio graph is built at start-up (a context may be created before any tap; it just
//    starts suspended), so the first touch only has to resume it instead of building it (~80 ms).
// 2. No DynamicsCompressor: its look-ahead delays every sound. A zero-latency soft clipper
//    (WaveShaper without oversampling) keeps loud chords from distorting instead.
// 3. A silent one-sample buffer is played on the first gesture to wake the audio hardware.
function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 1.6) / Math.tanh(1.6);
  clip.curve = curve;
  clip.oversample = 'none';
  master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(clip);
  clip.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

let woken = false;
/** Resume the audio context (call from any user gesture; cheap to call often). */
export function unlock() {
  if (!ctx) build();
  if (ctx.state !== 'running') ctx.resume();
  if (!woken) {
    woken = true;
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    s.connect(ctx.destination);
    s.start();
  }
  return ctx;
}

/** Build the audio graph now (before any tap). Safe without a gesture: the context starts suspended. */
export function prepare() {
  try { if (!ctx) build(); } catch { /* audio unavailable */ }
}

/** Try to resume after returning from the background, so the next tap is instant. */
export function wake() {
  if (ctx && ctx.state !== 'running' && woken) ctx.resume().catch(() => {});
}

/** Pre-compute plucked-string sounds in small idle chunks so the first strum has no hiccup. */
export function warmPlucks(midis) {
  const todo = midis.filter((m) => !pluckCache.has(m));
  const next = () => {
    const m = todo.shift();
    if (m == null || !ctx) return;
    makePluck(m);
    setTimeout(next, 0);
  };
  setTimeout(next, 0);
}

/** Pause audio while the app is in the background. */
export function suspend() {
  stopTheremin();
  Object.keys(heldVoices).forEach((id) => stopHeld(id));
  Object.keys(thVoices).forEach(stopTheremin);
  Object.keys(wahVoices).forEach(stopWah);
  if (ctx && ctx.state === 'running') ctx.suspend();
}

function envelope(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(type, freq, peak, decay, t, glideTo) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + decay * 0.5);
  envelope(g, t, peak, 0.004, decay);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + decay + 0.1);
}

function noise(t, dur, peak, type, freq, q = 1) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  envelope(g, t, peak, 0.002, dur);
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start(t);
  s.stop(t + dur + 0.1);
}

// Karplus–Strong plucked string, cached per note.
function makePluck(midi) {
  const sr = ctx.sampleRate;
  let buf = pluckCache.get(midi);
  if (!buf) {
    const n = Math.round(sr / hz(midi));
    const len = Math.floor(sr * 2.2);
    buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const ring = new Float32Array(n);
    for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
    for (let i = 0, p = 0; i < len; i++) {
      const q = (p + 1) % n;
      const v = ring[p];
      out[i] = v;
      ring[p] = 0.996 * 0.5 * (v + ring[q]);
      p = q;
    }
    pluckCache.set(midi, buf);
  }
  return buf;
}

function pluck(midi) {
  const buf = makePluck(midi);
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  const g = ctx.createGain();
  g.gain.value = 0.45;
  s.connect(lp);
  lp.connect(g);
  g.connect(master);
  s.start();
}

// Held instruments (ocarina, violin): the note sounds while a finger stays down.
// One voice per instrument; a new note while one is sounding glides to it (legato).
const HELD = {
  // A breathy, nearly pure tone; an alto ocarina sounds an octave above the written note.
  oca: {
    transpose: 12, level: 0.42, attack: 0.012, release: 0.035, glide: 0.015, vibrato: [5.2, 0.006, 0.25],
    build(f, out) {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator(); // a touch of second harmonic
      const g2 = ctx.createGain();
      const n = ctx.createBufferSource(); // breath
      const bp = ctx.createBiquadFilter();
      const ng = ctx.createGain();
      o.type = 'sine'; o2.type = 'sine';
      g2.gain.value = 0.08;
      n.buffer = noiseBuf; n.loop = true;
      bp.type = 'bandpass'; bp.Q.value = 0.8;
      ng.gain.value = 0.05;
      o.connect(out); o2.connect(g2); g2.connect(out); n.connect(bp); bp.connect(ng); ng.connect(out);
      return {
        sources: [o, o2, n],
        pitched: [o],
        tune(freq, t, tau) {
          o.frequency.setTargetAtTime(freq, t, tau);
          o2.frequency.setTargetAtTime(freq * 2, t, tau);
          bp.frequency.setTargetAtTime(freq * 1.5, t, tau);
        },
      };
    },
  },
  // Bowed string: two slightly detuned saws through a warm filter and violin "body" resonances, plus bow hiss.
  vln: {
    transpose: 0, level: 0.2, attack: 0.025, release: 0.09, glide: 0.03, vibrato: [5.6, 0.007, 0.3],
    build(f, out) {
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o.type = 'sawtooth'; o2.type = 'sawtooth';
      o2.detune.value = 6;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = 0.6;
      const body1 = ctx.createBiquadFilter();
      body1.type = 'peaking'; body1.frequency.value = 290; body1.Q.value = 1.2; body1.gain.value = 5;
      const body2 = ctx.createBiquadFilter();
      body2.type = 'peaking'; body2.frequency.value = 2800; body2.Q.value = 1.4; body2.gain.value = 4;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuf; n.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.5;
      const ng = ctx.createGain();
      ng.gain.value = 0.03;
      o.connect(lp); o2.connect(lp); lp.connect(body1); body1.connect(body2); body2.connect(out);
      n.connect(bp); bp.connect(ng); ng.connect(out);
      return {
        sources: [o, o2, n],
        pitched: [o, o2],
        tune(freq, t, tau) {
          o.frequency.setTargetAtTime(freq, t, tau);
          o2.frequency.setTargetAtTime(freq, t, tau);
          bp.frequency.setTargetAtTime(freq * 3, t, tau);
        },
      };
    },
  },
};
// Voices are keyed "instrument|player": the live player and each recorded track get their own,
// so overdubbed tracks on the same instrument don't cut each other off.
// Brass: two slightly detuned saws through a low-pass that opens quickly after each attack
// (the bright "blat" of a horn), plus a little breath. bright = filter cutoff as a multiple of the pitch.
function brass(bright) {
  return (f, out) => {
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 7;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 1.1;
    const t = ctx.currentTime;
    lp.frequency.setValueAtTime(Math.min(8000, f * 1.2), t);
    lp.frequency.setTargetAtTime(Math.min(8000, f * bright), t, 0.05);
    const n = ctx.createBufferSource();
    n.buffer = noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 2;
    const ng = ctx.createGain();
    ng.gain.value = 0.02;
    o.connect(lp); o2.connect(lp); lp.connect(out); n.connect(bp); bp.connect(ng); ng.connect(out);
    return {
      sources: [o, o2, n],
      pitched: [o, o2],
      tune(freq, at, tau) {
        o.frequency.setTargetAtTime(freq, at, tau);
        o2.frequency.setTargetAtTime(freq, at, tau);
        lp.frequency.setTargetAtTime(Math.min(8000, freq * bright), at, Math.max(tau, 0.03));
        bp.frequency.setTargetAtTime(freq * 2, at, tau);
      },
    };
  };
}
HELD.tpt = { transpose: 0, level: 0.2, attack: 0.03, release: 0.06, glide: 0.015, vibrato: [5.5, 0.004, 0.35], build: brass(7) };
HELD.trb = { transpose: 0, level: 0.24, attack: 0.04, release: 0.07, glide: 0.02, vibrato: [5, 0.004, 0.4], build: brass(6) };
HELD.tba = { transpose: 0, level: 0.34, attack: 0.05, release: 0.08, glide: 0.02, vibrato: [4.5, 0.003, 0.45], build: brass(5) };

const heldVoices = {};

function stopHeld(id) {
  const v = heldVoices[id];
  if (!v) return;
  const now = ctx.currentTime;
  v.g.gain.cancelScheduledValues(now);
  v.g.gain.setTargetAtTime(0, now, HELD[id.split('|')[0]].release);
  [...v.sources, v.lfo].forEach((node) => node.stop(now + 0.6));
  delete heldVoices[id];
}

/**
 * Held note events: ['s', midi, level?] start or change note, ['v', level] change loudness
 * (the violin's bow speed), ['e'] stop. level is 0..1 (default 1).
 */
function heldNote(kind, [phase, midi, level = 1], player) {
  const id = `${kind}|${player}`;
  if (phase === 'e') return stopHeld(id);
  const spec = HELD[kind];
  const now = ctx.currentTime;
  if (phase === 'v') {
    const v = heldVoices[id];
    if (v) v.g.gain.setTargetAtTime(spec.level * midi, now, 0.04); // here "midi" carries the level
    return;
  }
  const f = hz(midi + spec.transpose);
  let v = heldVoices[id];
  if (!v) {
    const g = ctx.createGain();
    g.connect(master);
    const nodes = spec.build(f, g);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = spec.vibrato[0];
    depth.gain.value = 0;
    lfo.connect(depth);
    nodes.pitched.forEach((o) => depth.connect(o.frequency));
    nodes.tune(f, now, 0.001);
    g.gain.setValueAtTime(0, now);
    g.gain.setTargetAtTime(spec.level * level, now, spec.attack);
    [...nodes.sources, lfo].forEach((node) => node.start(now));
    v = heldVoices[id] = { ...nodes, g, lfo, depth };
  } else {
    v.tune(f, now, spec.glide);
    v.g.gain.setTargetAtTime(spec.level * level, now, 0.04);
  }
  // Vibrato fades in again after each new note.
  const [, amount, delay] = spec.vibrato;
  v.depth.gain.cancelScheduledValues(now);
  v.depth.gain.setValueAtTime(0, now);
  v.depth.gain.setTargetAtTime(f * amount, now + delay, 0.2);
}

// Theremin: one continuous voice with vibrato (per player).
const thVoices = {};
export const thereminFreq = (x) => hz(48) * 2 ** (x * 3); // C3..C6 across the pad

function stopTheremin(player) {
  const th = thVoices[player];
  if (!th) return;
  const now = ctx.currentTime;
  th.g.gain.setTargetAtTime(0, now, 0.06);
  th.o.stop(now + 0.5);
  th.l.stop(now + 0.5);
  delete thVoices[player];
}

function theremin([phase, x, y], player) {
  const now = ctx.currentTime;
  if (phase === 'e') return stopTheremin(player);
  if (phase === 's') {
    stopTheremin(player);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const l = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = thereminFreq(x);
    l.frequency.value = 5.5;
    lg.gain.value = 0;
    l.connect(lg);
    lg.connect(o.frequency);
    g.gain.value = 0;
    o.connect(g);
    g.connect(master);
    o.start();
    l.start();
    thVoices[player] = { o, g, l, lg };
  }
  const th = thVoices[player];
  if (!th) return;
  const f = thereminFreq(x);
  th.o.frequency.setTargetAtTime(f, now, 0.01);
  th.lg.gain.setTargetAtTime(f * 0.007, now, 0.05);
  th.g.gain.setTargetAtTime(0.06 + 0.5 * (1 - y), now, 0.012);
}

// Wah Tone: a buzzy voice through a resonant filter; opening the mouth opens the filter ("wah").
// Events: ['s', pos] start or move (pos 0..1 along the stem), ['m', open] mouth 0..1, ['e'] stop.
export const wahMidi = (pos) => 57 + pos * 24; // A3..A5
const wahVoices = {};
const wahMouth = {};

function stopWah(player) {
  const v = wahVoices[player];
  if (!v) return;
  const now = ctx.currentTime;
  v.g.gain.cancelScheduledValues(now);
  v.g.gain.setTargetAtTime(0, now, 0.03);
  [v.o, v.o2, v.l].forEach((node) => node.stop(now + 0.4));
  delete wahVoices[player];
}

function shapeWah(v, open, now) {
  v.lp.frequency.setTargetAtTime(380 + 2600 * open ** 1.3, now, 0.03);
  v.g.gain.setTargetAtTime(0.16 * (0.55 + 0.45 * open), now, 0.03);
}

function wah([phase, a], player) {
  const now = ctx.currentTime;
  if (phase === 'e') return stopWah(player);
  if (phase === 'm') {
    wahMouth[player] = a;
    if (wahVoices[player]) shapeWah(wahVoices[player], a, now);
    return;
  }
  const f = hz(wahMidi(a));
  let v = wahVoices[player];
  if (!v) {
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const l = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = 5;
    g2.gain.value = 0.4;
    lp.type = 'lowpass'; lp.Q.value = 9;
    l.frequency.value = 6; lg.gain.value = 0;
    l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(master);
    o.frequency.value = f; o2.frequency.value = f;
    g.gain.setValueAtTime(0, now);
    [o, o2, l].forEach((node) => node.start(now));
    v = wahVoices[player] = { o, o2, l, lg, lp, g };
    v.lp.frequency.value = 380;
    shapeWah(v, wahMouth[player] || 0, now);
  } else {
    v.o.frequency.setTargetAtTime(f, now, 0.02);
    v.o2.frequency.setTargetAtTime(f, now, 0.02);
  }
  v.lg.gain.cancelScheduledValues(now);
  v.lg.gain.setValueAtTime(0, now);
  v.lg.gain.setTargetAtTime(f * 0.006, now + 0.3, 0.2);
}

const DRUMS = {
  kick: (t) => tone('sine', 160, 1, 0.45, t, 40),
  snare: (t) => { noise(t, 0.18, 0.6, 'highpass', 1200); tone('triangle', 190, 0.35, 0.1, t); },
  hat: (t) => noise(t, 0.05, 0.4, 'highpass', 8000),
  tom1: (t) => tone('sine', 300, 0.8, 0.35, t, 170),
  tom2: (t) => tone('sine', 230, 0.8, 0.4, t, 120),
  ftom: (t) => tone('sine', 150, 0.9, 0.55, t, 80),
  crash: (t) => noise(t, 1.4, 0.35, 'highpass', 5000),
  ride: (t) => { noise(t, 1.1, 0.16, 'highpass', 6500); tone('sine', 820, 0.12, 1.0, t); tone('triangle', 1230, 0.05, 0.6, t); },
};

const VOICES = {
  piano(m, t) { const f = hz(m); tone('triangle', f, 0.45, 1.8, t); tone('sine', f * 2, 0.14, 0.9, t); tone('sine', f * 3, 0.05, 0.4, t); },
  xylo(m, t) { const f = hz(m + 12); tone('sine', f, 0.55, 0.8, t); tone('sine', f * 3.98, 0.12, 0.12, t); tone('sine', f * 9.9, 0.04, 0.05, t); },
  glock(m, t) { const f = hz(m + 24); tone('sine', f, 0.38, 2.6, t); tone('sine', f * 2.76, 0.1, 0.9, t); tone('sine', f * 5.4, 0.05, 0.3, t); tone('triangle', f, 0.06, 0.02, t); },
  kalimba(m, t) { const f = hz(m); tone('sine', f, 0.5, 1.4, t); tone('sine', f * 5.95, 0.07, 0.08, t); tone('triangle', f * 2, 0.05, 0.2, t); },
  pan(m, t) { const f = hz(m); tone('sine', f, 0.38, 1.5, t); tone('sine', f * 2, 0.22, 0.9, t); tone('sine', f * 3, 0.08, 0.35, t); tone('triangle', f * 4, 0.03, 0.1, t); },
  drum(id, t) { DRUMS[id]?.(t); },
  guitar([, m]) { pluck(m); },
  thr(arg, t, player) { theremin(arg, player); },
  oca(arg, t, player) { heldNote('oca', arg, player); },
  vln(arg, t, player) { heldNote('vln', arg, player); },
  wah(arg, t, player) { wah(arg, player); },
  tpt(arg, t, player) { heldNote('tpt', arg, player); },
  trb(arg, t, player) { heldNote('trb', arg, player); },
  tba(arg, t, player) { heldNote('tba', arg, player); },
};

/** Play one event. kind: instrument id; arg: MIDI note, drum id, [string, midi] or theremin [phase, x, y]. */
export function play(kind, arg, player = 'live') {
  unlock();
  VOICES[kind]?.(arg, ctx.currentTime, player);
}
