// App shell: tabs, Song Mode, recorder, hardware keyboard and language switching.
import { getLang, setLang, onLangChange, t, noteName } from './i18n.js';
import { play, unlock, suspend, prepare, wake, warmPlucks } from './audio.js';
import { SONGS } from './songs.js';
import * as db from './storage.js';
import { buildInstruments, onKeysRebuilt, relabelNotes, showTheremin, showHeld, showWah, showBrass, brassNotes, fingerHint, NOTES, DRUM_PADS, guitarNotes } from './instruments.js';

const $ = (s) => document.querySelector(s);

const TABS = ['piano', 'xylo', 'glock', 'kalimba', 'pan', 'oca', 'vln', 'tpt', 'trb', 'tba', 'thr', 'wah', 'drum', 'guitar'];
const BRASS = new Set(['tpt', 'trb', 'tba']);
const SONG_MODE = new Set(['piano', 'xylo', 'glock', 'kalimba', 'pan', 'oca', 'vln', 'tpt', 'trb', 'tba']);
const HELD = new Set(['oca', 'vln']); // notes last while the finger stays down
const SUSTAINED = new Set([...HELD, ...BRASS]); // their events are ['s', midi, ...] / ['e']

const state = {
  cur: 'piano',
  game: null, // { notes, i, miss, done }
  rec: { on: false, start: 0, take: [], tracks: [] }, // tracks: [{ events, muted }]
  status: ['', {}],
  timers: { demo: [], replay: [] },
};

// ---------- playing ----------
function flash(kind, id) {
  const el = document.querySelector(`[data-k="${kind}"][data-a="${id}"]`);
  if (!el) return;
  // Restart the highlight on the next frame instead of forcing a synchronous layout.
  if (el.classList.contains('on')) {
    el.classList.remove('on');
    requestAnimationFrame(() => el.classList.add('on'));
  } else {
    el.classList.add('on');
  }
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), kind === 'guitar' ? 260 : 170);
}

/** Play an instrument event. live=false for replays (not recorded, not scored). */
function hit(kind, arg, live = true, player = 'live') {
  if (kind === 'guitar-mute') { flash('guitar', arg); return; }
  play(kind, arg, player);
  if (kind === 'thr') showTheremin(arg);
  else if (HELD.has(kind)) showHeld(kind, arg);
  else if (kind === 'wah') showWah(arg);
  else if (BRASS.has(kind)) showBrass(kind, arg);
  else flash(kind, Array.isArray(arg) ? arg[0] : arg);
  if (!live) return;
  if (state.rec.on) {
    state.rec.take.push({ t: performance.now() - state.rec.start, kind, arg });
    setStatus('r_on', { n: state.rec.tracks.length + 1, c: state.rec.take.length });
  }
  if (state.game && !state.game.done && kind === state.cur && SONG_MODE.has(kind)) {
    if (!SUSTAINED.has(kind)) checkNote(arg);
    else if (arg[0] === 's' && !BRASS.has(kind)) checkNote(arg[1]);
    else if (arg[0] === 's') {
      // Brass: a slur (valves / slide moving under one breath) only counts when it lands on the
      // note; a newly tongued note always counts.
      const m = Math.round(arg[1]);
      const inTune = Math.abs(arg[1] - m) < 0.2;
      if (arg[3] ? true : inTune && m === state.game.notes[state.game.i]) checkNote(inTune ? m : NaN);
    }
  }
}

const clearTimers = (list) => { list.forEach(clearTimeout); list.length = 0; };

// ---------- tabs ----------
function renderTabs() {
  $('#tabs').innerHTML = TABS.map((k) =>
    `<button type="button" role="tab" id="t-${k}" data-t="${k}" aria-selected="${k === state.cur}">${t(`tab_${k}`)}</button>`).join('');
}

function showTab(kind) {
  state.cur = kind;
  TABS.forEach((k) => {
    $(`#v-${k}`).classList.toggle('show', k === kind);
    $(`#t-${k}`)?.setAttribute('aria-selected', String(k === kind));
  });
  const songMode = SONG_MODE.has(kind);
  $('#game').hidden = !songMode;
  if (songMode) renderSongs();
  if (songMode && state.game) state.game.notes = songNotes(SONGS[Number($('#song').value)], kind); // same tune, this instrument's octave
  markNext();
  $(`#t-${kind}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  try { localStorage.setItem('musicroom.tab', kind); } catch { /* ignore */ }
}

// ---------- Song Mode ----------
function markNext() {
  document.querySelectorAll('.next').forEach((el) => el.classList.remove('next'));
  const HINTED = [...BRASS, 'oca'];
  HINTED.forEach((k) => fingerHint(k, null));
  const g = state.game;
  if (!g || g.done) return;
  fingerHint(state.cur, g.notes[g.i]);
  if (BRASS.has(state.cur)) return;
  const el = document.querySelector(`[data-k="${state.cur}"][data-a="${g.notes[g.i]}"]`);
  if (!el) return;
  el.classList.add('next');
  const sc = el.closest('.pscroll');
  if (sc && !sc.classList.contains('locked') && sc.scrollWidth > sc.clientWidth) {
    const l = el.offsetLeft;
    if (l < sc.scrollLeft || l + el.offsetWidth > sc.scrollLeft + sc.clientWidth) {
      sc.scrollTo({ left: l - sc.clientWidth / 2, behavior: 'smooth' });
    }
  }
}

function renderGame() {
  const g = state.game;
  const now = $('#now');
  const bar = $('#bar');
  if (!g) {
    now.innerHTML = `<span>${t('prompt')}</span>`;
    bar.style.width = '0';
    $('#start').textContent = t('start');
    return;
  }
  bar.style.width = `${(g.i / g.notes.length) * 100}%`;
  if (g.done) {
    const stars = g.miss === 0 ? 3 : g.miss <= 3 ? 2 : 1;
    now.innerHTML = `<b>${t('done')}</b><span><span class="stars" aria-label="${stars}/3">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span> ${t('misses', { n: g.miss })}</span>`;
    $('#start').textContent = t('again');
  } else {
    now.innerHTML = `<span>${t('next')}</span><b>${noteName(g.notes[g.i])}</b><span>${t('misses', { n: g.miss })}</span>`;
    $('#start').textContent = t('restart');
  }
}

function checkNote(midi) {
  const g = state.game;
  if (midi === g.notes[g.i]) {
    g.i += 1;
    if (g.i >= g.notes.length) g.done = true;
  } else {
    g.miss += 1;
    const panel = $('#game');
    panel.classList.remove('shake');
    void panel.offsetWidth;
    panel.classList.add('shake');
  }
  renderGame();
  markNext();
}

/**
 * A song is offered on an instrument if every one of its notes exists there — as written, or moved
 * by whole octaves as low instruments do (a tuba plays the tune two octaves down). Returns the shift
 * in semitones, or null.
 */
function songShift(song, kind) {
  const have = BRASS.has(kind) ? brassNotes(kind)
    : new Set([...document.querySelectorAll(`[data-k="${kind}"][data-a]`)].map((el) => Number(el.dataset.a)));
  return [0, -12, 12, -24].find((d) => song.notes.every((m) => have.has(m + d))) ?? null;
}
const playableOn = (song, kind) => songShift(song, kind) != null;
const songNotes = (song, kind) => song.notes.map((m) => m + (songShift(song, kind) ?? 0));

function renderSongs() {
  const sel = $('#song');
  const kind = SONG_MODE.has(state.cur) ? state.cur : 'piano';
  const lang = getLang();
  let v = sel.value;
  if (!v) { try { v = localStorage.getItem('musicroom.song') || '0'; } catch { v = '0'; } }
  sel.innerHTML = SONGS.map((s, i) =>
    `<option value="${i}"${playableOn(s, kind) ? '' : ' disabled'}>${lang === 'ja' ? s.ja : s.en}</option>`).join('');
  const first = SONGS.findIndex((s) => playableOn(s, kind));
  if (sel.options[Number(v)]?.disabled && first >= 0) { // (none playable yet = instruments not built: keep the choice)
    v = String(first);
    state.game = null;
    renderGame();
  }
  sel.value = v;
}

// ---------- recorder ----------
function setStatus(key, vars = {}) {
  state.status = [key, vars];
  $('#rstat').textContent = key ? t(key, vars) : '';
}

// Multitrack: each recording becomes a track. While recording a new track, the existing
// (unmuted) tracks play along, so parts can be layered one at a time.
const MAX_TRACKS = 8;
const CONTINUOUS = new Set(['oca', 'vln', 'thr', 'wah', 'tpt', 'trb', 'tba']); // events that hold a sound until an 'e' event
const trackLength = (tr) => tr.len;

function renderRecorder() {
  const { on, tracks } = state.rec;
  $('#recp').classList.toggle('recording', on);
  $('#rec').textContent = on ? t('stop') : tracks.length ? t('overdub') : t('rec');
  $('#rec').disabled = !on && tracks.length >= MAX_TRACKS;
  $('#play').disabled = on || !tracks.length;
  $('#clear').disabled = on || !tracks.length;
  $('#save').disabled = on || !tracks.length;
  $('#tracks').innerHTML = tracks.map((tr, i) => {
    const kinds = [...new Set(tr.events.map((e) => e.kind))].map((k) => t(`tab_${k}`)).join('・');
    return `<li class="${tr.muted ? 'muted' : ''}"><span class="tno">${i + 1}</span>`
      + `<span class="tname">${kinds}</span><span class="tlen">${t('sec', { s: (trackLength(tr) / 1000).toFixed(1) })}</span>`
      + `<button type="button" class="tbtn" data-mute="${i}" aria-pressed="${tr.muted}" ${on ? 'disabled' : ''}>${t('mute')}</button>`
      + `<button type="button" class="tbtn del" data-del="${i}" aria-label="${t('del')}" ${on ? 'disabled' : ''}>×</button></li>`;
  }).join('');
}

/** Play every unmuted track from the start. Each track has its own voices. */
function playTracks() {
  const list = state.timers.replay;
  clearTimers(list);
  let end = 0;
  state.rec.tracks.forEach((tr, i) => {
    if (tr.muted) return;
    tr.events.forEach((e) => list.push(setTimeout(() => hit(e.kind, e.arg, false, `track${i}`), e.t)));
    end = Math.max(end, trackLength(tr));
  });
  return end;
}

function stopPlayback() {
  clearTimers(state.timers.replay);
  state.rec.tracks.forEach((tr, i) => {
    new Set(tr.events.filter((e) => CONTINUOUS.has(e.kind)).map((e) => e.kind))
      .forEach((k) => hit(k, ['e'], false, `track${i}`));
  });
}

function toggleRecord() {
  const r = state.rec;
  if (!r.on) {
    stopPlayback();
    r.on = true;
    r.take = [];
    r.start = performance.now();
    playTracks(); // play the other tracks along
    setStatus('r_on', { n: r.tracks.length + 1, c: 0 });
  } else {
    r.on = false;
    stopPlayback();
    // Close any note still held when recording stopped, so the track never drones.
    const t1 = performance.now() - r.start;
    new Set(r.take.filter((e) => CONTINUOUS.has(e.kind)).map((e) => e.kind))
      .forEach((k) => { if (r.take.filter((e) => e.kind === k).slice(-1)[0].arg[0] !== 'e') r.take.push({ t: t1, kind: k, arg: ['e'] }); });
    if (r.take.length) {
      r.tracks.push({ events: r.take, muted: false, len: t1 });
      keepSession();
      setStatus('r_done', { n: r.tracks.length, s: (t1 / 1000).toFixed(1) });
    } else {
      setStatus('r_empty');
    }
    r.take = [];
  }
  renderRecorder();
}

// ---------- saved recordings (IndexedDB) ----------
const canStore = db.storageAvailable();
let savedList = [];
const esc = (v) => String(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Remember the tracks on the recorder, so a reload or app restart keeps them. */
function keepSession() {
  if (canStore) db.saveSession(state.rec.tracks).catch(() => {});
}

function renderSaved() {
  const box = $('#saved');
  box.hidden = !canStore || !savedList.length;
  $('#savedCount').textContent = savedList.length ? `(${savedList.length})` : '';
  $('#savedList').innerHTML = savedList.map((r) => {
    const when = new Date(r.created).toLocaleString(getLang(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<li data-id="${Number(r.id)}"><input class="rname" value="${esc(r.name)}" aria-label="${esc(t('rec_name'))}" maxlength="40">`
      + `<span class="rmeta">${esc(when)} · ${esc(t('tracks_n', { n: r.tracks.length }))}</span>`
      + `<button type="button" class="tbtn" data-load>${esc(t('load'))}</button>`
      + `<button type="button" class="tbtn del" data-remove aria-label="${esc(t('del_rec'))}">×</button></li>`;
  }).join('');
}

async function refreshSaved() {
  if (!canStore) return;
  try { savedList = await db.listRecordings(); } catch { savedList = []; }
  renderSaved();
}

async function saveCurrent() {
  if (!state.rec.tracks.length) return;
  const when = new Date().toLocaleString(getLang(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const name = `${t('rec_name')} ${when}`;
  try {
    await db.saveRecording(name, state.rec.tracks);
    db.askPersistence();
    setStatus('r_saved', { name });
    await refreshSaved();
    $('#saved').open = true;
  } catch { /* storage full or blocked */ }
}

async function loadSaved(id) {
  if (state.rec.on) return;
  const rec = await db.getRecording(id).catch(() => null);
  if (!rec) return;
  stopPlayback();
  state.rec.tracks = rec.tracks.map((tr) => ({ ...tr, events: tr.events.map((e) => ({ ...e })) }));
  keepSession();
  renderRecorder();
  setStatus('r_loaded', { name: rec.name });
}

function replay() {
  const end = playTracks();
  state.timers.replay.push(setTimeout(() => setStatus('r_end'), end + 600));
  setStatus('r_play');
}

// ---------- language ----------
function applyLang() {
  document.documentElement.lang = getLang();
  document.title = t('title');
  document.querySelectorAll('[data-i]').forEach((el) => { el.textContent = t(el.dataset.i); });
  renderTabs();
  renderSongs();
  renderGame();
  renderRecorder();
  renderSaved();
  setStatus(...state.status);
  relabelNotes();
  guitar.relabel();
}

// ---------- hardware keyboard (iPad / desktop) ----------
const PIANO_KEYS = { a: 60, s: 62, d: 64, f: 65, g: 67, h: 69, j: 71, k: 72, l: 74, ';': 76, w: 61, e: 63, t: 66, y: 68, u: 70, o: 73, p: 75 };
const BAR_KEYS = 'asdfghjkl;qwerty';
const DRUM_KEYS = 'asdfghjk';
let heldKey = null; // the key holding the current ocarina/violin note

function onKeyUp(e) {
  if (HELD.has(state.cur) && e.key.toLowerCase() === heldKey) { heldKey = null; hit(state.cur, ['e']); }
}

function onKey(e) {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /SELECT|INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase();
  const cur = state.cur;
  if (cur === 'piano' && PIANO_KEYS[key]) hit('piano', PIANO_KEYS[key]);
  else if (HELD.has(cur) && BAR_KEYS.includes(key)) {
    const m = NOTES[cur][BAR_KEYS.indexOf(key)];
    if (m) { heldKey = key; hit(cur, ['s', m]); }
  } else if (NOTES[cur] && BAR_KEYS.includes(key)) {
    const m = NOTES[cur][BAR_KEYS.indexOf(key)];
    if (m) hit(cur, m);
  } else if (cur === 'drum' && DRUM_KEYS.includes(key)) hit('drum', DRUM_PADS[DRUM_KEYS.indexOf(key)][0]);
  else if (cur === 'guitar') {
    if (key === ' ') { e.preventDefault(); guitar.strum(); }
    else if (/^[1-9]$/.test(key)) guitar.pick(Number(key) - 1);
  }
}

// ---------- start-up ----------
onKeysRebuilt((kind) => { if (kind === state.cur) markNext(); });
const { guitar } = buildInstruments(hit);

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-t]');
  if (b) showTab(b.dataset.t);
});
$('#lang').addEventListener('click', () => setLang(getLang() === 'en' ? 'ja' : 'en'));
$('#start').addEventListener('click', () => {
  unlock();
  state.game = { notes: songNotes(SONGS[Number($('#song').value)], state.cur), i: 0, miss: 0, done: false };
  renderGame();
  markNext();
});
$('#listen').addEventListener('click', () => {
  clearTimers(state.timers.demo);
  const kind = SONG_MODE.has(state.cur) ? state.cur : 'piano';
  const timers = state.timers.demo;
  // Play the melody in its own rhythm and tempo.
  const song = SONGS[Number($('#song').value)];
  const beat = 60000 / song.bpm;
  let at = 0;
  songNotes(song, kind).forEach((m, i) => {
    const len = song.beats[i] * beat;
    if (!SUSTAINED.has(kind)) timers.push(setTimeout(() => hit(kind, m, false), at));
    else {
      timers.push(setTimeout(() => hit(kind, ['s', m], false), at));
      timers.push(setTimeout(() => hit(kind, ['e'], false), at + len * 0.88));
    }
    at += len;
  });
});
$('#song').addEventListener('change', () => {
  state.game = null; renderGame(); markNext();
  try { localStorage.setItem('musicroom.song', $('#song').value); } catch { /* ignore */ }
});
$('#rec').addEventListener('click', () => { unlock(); toggleRecord(); });
$('#play').addEventListener('click', replay);
$('#clear').addEventListener('click', () => {
  stopPlayback();
  state.rec.tracks = [];
  setStatus('r_clear');
  renderRecorder();
  keepSession();
});
$('#tracks').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || state.rec.on) return;
  const { tracks } = state.rec;
  if (b.dataset.mute != null) tracks[Number(b.dataset.mute)].muted = !tracks[Number(b.dataset.mute)].muted;
  if (b.dataset.del != null) { stopPlayback(); tracks.splice(Number(b.dataset.del), 1); }
  renderRecorder();
  keepSession();
});
$('#save').addEventListener('click', saveCurrent);
$('#savedList').addEventListener('click', async (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const id = Number(li.dataset.id);
  if (e.target.closest('[data-load]')) loadSaved(id);
  if (e.target.closest('[data-remove]')) { await db.deleteRecording(id).catch(() => {}); refreshSaved(); }
});
$('#savedList').addEventListener('change', (e) => {
  const input = e.target.closest('.rname');
  if (!input) return;
  const name = input.value.trim() || t('rec_name');
  input.value = name;
  db.renameRecording(Number(input.closest('li').dataset.id), name).then(refreshSaved).catch(() => {});
});
addEventListener('keydown', onKey);
addEventListener('keyup', onKeyUp);
document.addEventListener('contextmenu', (e) => e.preventDefault());
// Build the sound engine right away, and resume it on the very first touch anywhere
// (capture phase, before any other handler), so playing never waits for audio start-up.
prepare();
let warmed = false;
const firstGesture = () => {
  unlock();
  if (!warmed) { warmed = true; warmPlucks(guitarNotes()); db.askPersistence(); } // keep settings and recordings from being cleared
};
['pointerdown', 'touchstart', 'keydown'].forEach((ev) => document.addEventListener(ev, firstGesture, { capture: true, passive: true }));

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { wake(); return; }
  clearTimers(state.timers.demo);
  if (state.rec.on) toggleRecord();
  stopPlayback();
  suspend();
});

if (canStore) {
  $('#save').hidden = false;
  db.loadSession().then((tracks) => {
    if (tracks.length && !state.rec.tracks.length) { state.rec.tracks = tracks; renderRecorder(); }
  }).catch(() => {});
  refreshSaved();
}

// Web version only: work offline and install to the home screen. (Not inside the iOS/Windows apps.)
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && !window.__TAURI_INTERNALS__) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

onLangChange(applyLang);
applyLang();
let startTab = 'piano';
try { startTab = localStorage.getItem('musicroom.tab') || 'piano'; } catch { /* ignore */ }
showTab(TABS.includes(startTab) ? startTab : 'piano');
