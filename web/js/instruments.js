// Builds each instrument's DOM and its touch handling.
// Note labels carry data-n (a MIDI number) so they can be relabeled when the language changes.
import { isNatural, noteName, t } from './i18n.js';
import { thereminFreq, wahMidi, warmPlucks } from './audio.js';
import { ROOTS, TYPES, chordNotes, diagramSVG, shape } from './chords.js';
import { guitarSVG, guitarFingers, GUITAR_VIEW, violinSVG, VIOLIN_VIEW, VLN_Y, BOW_ZONE, wahSVG, WAH_VIEW, STEM, HEAD, trumpetSVG, tubaSVG, tromboneSVG, TRB, trbFrac, trbSemis, BRASS_DEFS, BRASS_VIEW, BRASS_VIEW_LAND, LANDSCAPE, ocarinaSVG, OCARINA_VIEW, OCA_FINGERING, thereminSVG, DRUM_ART, DRUM_DEFS, responsiveViewBox } from './art.js';

const $ = (s) => document.querySelector(s);
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

// A drum kit seen from the audience: cymbals up high, toms on the bass drum, snare left, floor tom right.
// [id, shape, wide [x%, y%, width%], phone [x%, y%, width%], shell colour]. Order = keyboard keys A S D F G H J K.
export const DRUM_PADS = [
  ['kick', 'kick', [50, 66, 30], [50, 70, 40], '#e8412c'],
  ['snare', 'drum', [24, 62, 18], [16, 63, 28], '#c9d2dc'],
  ['hat', 'cym', [10, 45, 17], [11, 30, 22]],
  ['tom1', 'drum', [39, 33, 16], [38, 39, 22], '#ff944d'],
  ['tom2', 'drum', [61, 33, 16], [62, 39, 22], '#3ccfb4'],
  ['ftom', 'drum', [77, 64, 21], [85, 66, 28], '#8f7bff'],
  ['crash', 'cym', [22, 18, 22], [27, 12, 32]],
  ['ride', 'cym', [80, 22, 24], [75, 13, 34]],
];

const DEFAULT_PALETTE = ['C', 'G', 'Am', 'F', 'D', 'Em'];
const MAX_CHORDS = 48; // "my chords"; when full, adding waits until one is taken out
const splitChord = (name) => { const m = /^([A-G][#b]?)(.*)$/.exec(name); return { root: ROOTS.indexOf(m[1]), type: m[2] }; };
/** Notes of the default chords, pre-computed after start-up so the first strum has no hiccup. */
export const guitarNotes = () => [...new Set(DEFAULT_PALETTE.flatMap((c) => { const { root, type } = splitChord(c); return chordNotes(root, type); }).filter((m) => m != null))];

// Note sets per instrument, ascending (used by the hardware-keyboard mapping).
const WHITES = range(48, 84).filter(isNatural); // theremin markings C3..C6
const BARS = WHITES.filter((m) => m >= 60); // default xylophone / glockenspiel naturals C4..C6 (keyboard keys)
const KALIMBA = range(60, 88).filter(isNatural); // C4..E6, 17 tines
// Steel pan: a low-C tenor ("fourths and fifths") like real ones: going round the drum the notes
// follow the circle of fifths, with the octave above just inside each note and a few top notes in the middle.
const PAN_RINGS = [range(60, 71), range(72, 83), range(84, 88)]; // C4–B4 outside, C5–B5 middle, C6–E6 inside
const OCARINA = range(60, 77).filter(isNatural); // C4..F5 written, 11 holes
// Violin in first position: per string (G, D, A, E), the open note and every semitone up to the
// 4th finger (which reaches the next string's open note, as on the real instrument).
const VIOLIN = [55, 62, 69, 76].map((open) => range(open, open + 7));

export const NOTES = {
  xylo: BARS,
  glock: BARS,
  kalimba: KALIMBA,
  pan: PAN_RINGS.flat().filter(isNatural), // hardware keys: naturals
  oca: OCARINA,
  vln: [...new Set(VIOLIN.flat())].filter(isNatural).sort((a, b) => a - b), // hardware keys: naturals
};

const label = (m, oct = false) => `<span data-n="${m}"${oct ? ' data-oct' : ''}></span>`;

/**
 * Tap to play, and slide (glissando): while a finger or mouse button is down,
 * every key/bar/pad it moves onto plays too. Works with several fingers at once.
 * (Guitar strings and the theremin have their own handlers.)
 */
function bindPlayable(hit) {
  const stage = $('#stage');
  const fingers = new Map(); // pointerId -> element under it (or null between keys)
  const playableAt = (el) => el?.closest?.('[data-k][data-a]:not(.str)') || null;
  // Controls and instruments with their own gestures are left alone.
  const ownGesture = (el) => el.closest('button, input, label, .thr, .gtr, .chords, .prow, .oca, .vln, .wah, .brass');
  const play = (el) => {
    const kind = el.dataset.k;
    hit(kind, kind === 'drum' ? el.dataset.a : Number(el.dataset.a));
  };
  stage.addEventListener('pointerdown', (e) => {
    if (ownGesture(e.target)) return;
    const el = playableAt(e.target);
    e.preventDefault();
    try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* ignore */ }
    fingers.set(e.pointerId, el); // a slide may start between keys
    if (el) play(el);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    const el = playableAt(document.elementFromPoint(e.clientX, e.clientY));
    if (el === fingers.get(e.pointerId)) return;
    fingers.set(e.pointerId, el);
    if (el) play(el);
  });
  const lift = (e) => fingers.delete(e.pointerId);
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
}

// ---------------------------------------------------------------- key size and range
// Piano, xylophone and glockenspiel share one control: "Auto" fits the default range to the screen;
// a smaller key width adds notes on both sides (that is why you'd shrink keys), a larger one scrolls.
const naturalsIn = (lo, hi) => range(lo, hi).filter(isNatural);
const loadPref = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};
const savePref = (key, p) => {
  try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* ignore */ }
};
let rebuildHook = () => {};
/** Called after a keyboard was rebuilt with a new range (Song Mode re-marks the next key). */
export const onKeysRebuilt = (fn) => { rebuildHook = fn; };

/**
 * @param o.kind      'piano' | 'xylo' | 'glock'
 * @param o.view      the instrument's <section>
 * @param o.box       the element holding the keys (gets a pixel width in custom mode)
 * @param o.all       every natural note this instrument can have, low to high
 * @param o.def       [lo, hi] default range (always kept inside the range shown)
 * @param o.render    (naturals) => void, rebuilds the keys for these natural notes
 */
function keySize(o) {
  const scroller = o.view.querySelector('.pscroll');
  const row = o.view.querySelector('.prow');
  const nav = row.querySelector('.pnav');
  const slider = row.querySelector('.kwr');
  const autoBtn = row.querySelector('.kwauto');
  const lockBtn = row.querySelector('.lock');
  const key = `musicroom.size.${o.kind}`;
  const pref = { kw: null, locked: false, scroll: null, ...loadPref(key), ...(o.kind === 'piano' ? loadPref('musicroom.piano') : {}) };
  const defStart = o.all.indexOf(o.def[0]);
  const defCount = o.all.indexOf(o.def[1]) - defStart + 1;
  let shown = '';
  let placed = false;

  const layout = () => {
    const cs = getComputedStyle(scroller);
    const avail = scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
    if (avail <= 0) return;
    let count = defCount;
    if (pref.kw) count = Math.min(o.all.length, Math.max(defCount, Math.floor(avail / pref.kw)));
    // Grow evenly around the default range, staying inside the instrument's limits.
    const start = Math.min(o.all.length - count, Math.max(0, defStart - Math.floor((count - defCount) / 2)));
    const notes = o.all.slice(start, start + count);
    const id = notes.join(',');
    const mid = (scroller.scrollLeft + scroller.clientWidth / 2) / (scroller.scrollWidth || 1);
    if (id !== shown) {
      shown = id;
      o.render(notes);
      relabelNotes();
      rebuildHook(o.kind);
    }
    o.box.classList.toggle('custom', Boolean(pref.kw));
    o.box.style.width = pref.kw ? `${count * pref.kw}px` : '';
    nav.hidden = scroller.scrollWidth <= scroller.clientWidth + 2;
    if (!pref.kw) slider.value = Math.round(o.box.getBoundingClientRect().width / count);
    if (!placed) {
      placed = true;
      const c4 = o.box.querySelector('[data-a="60"]');
      scroller.scrollLeft = pref.scroll ?? (c4 ? c4.offsetLeft - 8 : 0);
    } else if (!pref.locked) {
      scroller.scrollLeft = mid * scroller.scrollWidth - scroller.clientWidth / 2;
    }
  };
  const setWidth = (kw) => {
    pref.kw = kw;
    autoBtn.setAttribute('aria-pressed', String(!kw));
    layout();
    savePref(key, pref);
  };
  const setLocked = (locked, remember = true) => {
    pref.locked = locked;
    if (locked && remember) pref.scroll = scroller.scrollLeft;
    lockBtn.setAttribute('aria-pressed', String(locked));
    lockBtn.dataset.i = locked ? 'locked' : 'lock';
    lockBtn.textContent = t(lockBtn.dataset.i);
    [slider, autoBtn, ...nav.querySelectorAll('button')].forEach((el) => { el.disabled = locked; });
    scroller.classList.toggle('locked', locked);
    savePref(key, pref);
  };

  new ResizeObserver(layout).observe(scroller);
  slider.addEventListener('input', () => setWidth(Number(slider.value)));
  autoBtn.addEventListener('click', () => setWidth(null));
  lockBtn.addEventListener('click', () => setLocked(!pref.locked));
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (b) scroller.scrollBy({ left: Number(b.dataset.d) * scroller.clientWidth * 0.6, behavior: 'smooth' });
  });
  let saveTimer;
  scroller.addEventListener('scroll', () => {
    if (pref.locked) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { pref.scroll = scroller.scrollLeft; savePref(key, pref); }, 200);
  });
  autoBtn.setAttribute('aria-pressed', String(!pref.kw));
  setLocked(Boolean(pref.locked), false);
}

// Piano: up to the full 88 keys (A0–C8); C3–C6 by default.
const PIANO_ALL = naturalsIn(21, 108);
function renderPiano(whites) {
  const lo = whites[0];
  const hi = whites[whites.length - 1];
  const blacks = range(lo, hi).filter((m) => !isNatural(m));
  const w = 100 / whites.length;
  $('#piano').innerHTML =
    whites.map((m) => `<div class="wk${m === 60 ? ' c4' : ''}" data-k="piano" data-a="${m}">${label(m, m % 12 === 0)}</div>`).join('') +
    blacks.map((m) => {
      const left = (whites.indexOf(m - 1) + 1) * w - w * 0.31;
      return `<div class="bk" data-k="piano" data-a="${m}" style="width:${w * 0.62}%;left:${left}%"></div>`;
    }).join('');
}

function buildPiano() {
  keySize({ kind: 'piano', view: $('#v-piano'), box: $('#piano'), all: PIANO_ALL, def: [48, 84], render: renderPiano });
}

// Xylophone / glockenspiel layout. Playability first: naturals in the front row, and the sharps
// float right above them, overlapping their top ends like a piano's black keys.
// The naturals rest on two rails under their vibration nodes (22.4% in from each end).
const NAT_CENTER = 64;
const SHARP_H = 36;
const SHARP_OVERLAP = 9; // how far a sharp reaches down over the naturals' tops

function railPair(x0, x1, center, h0, h1, fill) {
  const node = (h) => h * (0.5 - 0.224);
  return [1, -1].map((sign) => {
    const a = center - sign * node(h0);
    const b = center - sign * node(h1);
    return `<polygon points="${x0},${a - 1.3} ${x1},${b - 1.3} ${x1},${b + 1.3} ${x0},${a + 1.3}" fill="${fill}"/>`
      + `<polygon points="${x0},${a + 0.6} ${x1},${b + 0.6} ${x1},${b + 1.3} ${x0},${a + 1.3}" fill="#0005"/>`;
  }).join('');
}

function barSet(kind, cls, naturals) {
  const n = naturals.length;
  const slot = 100 / n;
  const step = Math.min(1.3, 30 / Math.max(1, n - 1)); // bars get shorter to the right, never too short
  const natHeight = (i) => 66 - i * step;
  const natTop = (i) => NAT_CENTER - natHeight(i) / 2;
  const sharps = range(naturals[0], naturals[n - 1]).filter((m) => !isNatural(m));
  const fill = kind === 'glock' ? '#c0392b' : '#9a5f2a';
  const railsSvg = `<svg class="rails" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
    + railPair(slot * 0.3, 100 - slot * 0.3, NAT_CENTER, natHeight(0), natHeight(n - 1), fill) + '</svg>';
  const nat = naturals.map((m, i) =>
    `<div class="bar ${cls}" data-k="${kind}" data-a="${m}" style="--h:${(i * 360) / n};left:${i * slot + slot * 0.06}%;width:${slot * 0.88}%;top:${natTop(i)}%;height:${natHeight(i)}%">${label(m)}</div>`).join('');
  const sharp = sharps.map((m) => {
    const j = naturals.indexOf(m - 1);
    const bottom = natTop(j + 1) + SHARP_OVERLAP; // over the shorter neighbour
    return `<div class="bar ${cls} sharp" data-k="${kind}" data-a="${m}" style="--h:${(j * 360) / n};left:${(j + 1) * slot - slot * 0.4}%;width:${slot * 0.8}%;top:${bottom - SHARP_H}%;height:${SHARP_H}%">${label(m)}</div>`;
  }).join('');
  return `<div class="barea">${railsSvg}${nat}${sharp}</div>`;
}

// Xylophone: up to C3–C7 (sounding an octave higher); glockenspiel: up to F3–C6 (sounding two
// octaves higher, as on the real instrument). Both default to C4–C6.
function buildBars() {
  keySize({ kind: 'xylo', view: $('#v-xylo'), box: $('#xylo'), all: naturalsIn(48, 96), def: [60, 84],
    render: (notes) => { $('#xylo').innerHTML = barSet('xylo', 'wood', notes); } });
  keySize({ kind: 'glock', view: $('#v-glock'), box: $('#glock'), all: naturalsIn(53, 84), def: [60, 84],
    render: (notes) => { $('#glock').innerHTML = barSet('glock', 'metal', notes); } });
}

function buildKalimba() {
  const mid = Math.floor(KALIMBA.length / 2);
  // Lowest tine in the middle, then alternating outward.
  const placed = KALIMBA.map((m, i) => [i % 2 ? mid - Math.ceil(i / 2) : mid + i / 2, m]).sort((a, b) => a[0] - b[0]);
  $('#tines').innerHTML = placed.map(([pos, m]) =>
    `<div class="tine${m % 12 === 0 ? ' c' : ''}" data-k="kalimba" data-a="${m}" style="height:${96 - Math.abs(pos - mid) * 5.2}%">${label(m)}</div>`).join('');
}

function buildPan() {
  const pad = (m, ang, r, size) => {
    const deg = (ang * 180) / Math.PI + 90;
    return `<div class="pn${isNatural(m) ? '' : ' acc'}" data-k="pan" data-a="${m}" style="left:${50 + r * Math.cos(ang)}%;top:${50 + r * Math.sin(ang)}%;width:${size}%;height:${size * 1.15}%;transform:translate(-50%,-50%) rotate(${deg}deg)"><span style="transform:rotate(${-deg}deg)">${label(m)}</span></div>`;
  };
  const angle = (m) => (((m % 12) * 7) % 12) / 12 * 2 * Math.PI - Math.PI / 2; // C at the top, G next, then D…
  const [outer, middle, inner] = PAN_RINGS;
  $('#pan').innerHTML =
    outer.map((m) => pad(m, angle(m), 39, 16)).join('') +
    middle.map((m) => pad(m, angle(m), 23.8, 10.5)).join('') +
    inner.map((m) => pad(m, angle(m), 10.5, 8.5)).join('');
}

function buildDrums() {
  // Cymbals at the back, then the bass drum, then toms, snare and floor tom in front.
  const rank = { cym: 0, kick: 1, drum: 2 };
  const order = [...DRUM_PADS].sort((a, b) => rank[a[1]] - rank[b[1]]);
  $('#drums').innerHTML = DRUM_DEFS + order.map(([id, shape, [x, y, w], [mx, my, mw], color]) => {
    const art = DRUM_ART[shape];
    return `<div class="kpc ${shape} ${id}" data-k="drum" data-a="${id}" style="--x:${x};--y:${y};--w:${w};--mx:${mx};--my:${my};--mw:${mw}">`
      + `<svg viewBox="${art.view}" aria-hidden="true">${art.draw(color, id)}</svg>`
      + `<span class="dl" data-i="d_${id}"></span></div>`;
  }).join('');
}

function buildTheremin(hit) {
  const pad = $('#thr');
  const ticks = WHITES.map((m) => {
    const left = ((m - 48) / 36) * 100;
    const isC = m % 12 === 0;
    const pos = m === 84 ? 'right:4px' : 'left:4px';
    return `<div class="tk${isC ? ' c' : ''}" style="left:${left}%">${isC ? `<span style="${pos}">${label(m, true)}</span>` : ''}</div>`;
  }).join('');
  pad.insertAdjacentHTML('afterbegin', thereminSVG() + ticks);

  let active = false;
  const rel = (e) => {
    const r = pad.getBoundingClientRect();
    const c = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    active = true;
    hit('thr', ['s', ...rel(e)]);
  });
  pad.addEventListener('pointermove', (e) => { if (active) hit('thr', ['m', ...rel(e)]); });
  const end = () => { if (active) { active = false; hit('thr', ['e']); } };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
}

/** Updates the theremin's glowing dot and note readout (used live and on replay). */
export function showTheremin([phase, x, y]) {
  const dot = $('#thrDot');
  if (phase === 'e') { dot.classList.remove('show'); return; }
  dot.style.left = `${x * 100}%`;
  dot.style.top = `${y * 100}%`;
  dot.classList.add('show');
  const midi = Math.round(69 + 12 * Math.log2(thereminFreq(x) / 440));
  const note = $('#thrNote');
  note.dataset.n = midi;
  note.textContent = noteName(midi);
}

/**
 * Guitar: any chord (12 roots x 12 types) with a capo. "My chords" is a row of chords for the song
 * you're playing, so switching while strumming is one tap; the chord table (tap the chord name)
 * shows the fingering and adds chords to the row. Long-press a chord in the row to remove it.
 */
function buildGuitar(hit) {
  const box = $('#gtr');
  box.innerHTML = guitarSVG();
  responsiveViewBox(box.querySelector('svg'), GUITAR_VIEW.wide, GUITAR_VIEW.narrow);
  const strings = [...box.querySelectorAll('.str')];
  const pref = { palette: DEFAULT_PALETTE, capo: 0, chord: 'C', ...loadPref('musicroom.guitar') };
  let notes = [];

  const ctl = $('#chords');
  ctl.innerHTML = `
    <div class="cbar">
      <div class="palette" id="palette"></div>
      <button type="button" class="cedit" id="cedit" data-edit aria-pressed="false"></button>
      <button type="button" class="cname" id="cname" aria-expanded="false" aria-controls="cpanel"></button>
      <button type="button" class="strum" data-strum data-i="strum"></button>
      <span class="capo"><span data-i="capo"></span><button type="button" data-capo="-1" aria-label="-">−</button><b id="capoN"></b><button type="button" data-capo="1" aria-label="+">＋</button></span>
    </div>
    <div class="cpanel" id="cpanel" hidden>
      <div class="cdiag" id="cdiag"></div>
      <div class="cpick">
        <div class="croots">${ROOTS.map((r, i) => `<button type="button" data-root="${i}">${r.replace('#', '♯').replace('b', '♭')}</button>`).join('')}</div>
        <div class="ctypes">${TYPES.map((tp) => `<button type="button" data-type="${tp}">${tp || 'M'}</button>`).join('')}</div>
        <div class="cact"><button type="button" class="cadd" data-add></button></div>
      </div>
    </div>`;

  const pretty = (name) => name.replace('#', '♯').replace(/^([A-G])b/, '$1♭');
  let editing = false;
  const renderPalette = () => {
    $('#palette').innerHTML = pref.palette.map((c, i) =>
      `<button type="button" data-c="${c}" class="${c === pref.chord ? 'sel' : ''}" title="${i < 9 ? i + 1 : ''}">${pretty(c)}${editing ? '<span class="cdel" data-del aria-label="×">×</span>' : ''}</button>`).join('');
    const inPalette = pref.palette.includes(pref.chord);
    const add = ctl.querySelector('[data-add]');
    add.dataset.i = inPalette ? 'chord_remove' : 'chord_add';
    add.textContent = t(add.dataset.i);
    add.disabled = !inPalette && pref.palette.length >= MAX_CHORDS;
    const edit = $('#cedit');
    edit.dataset.i = editing ? 'chord_done' : 'chord_edit';
    edit.textContent = t(edit.dataset.i);
    edit.setAttribute('aria-pressed', String(editing));
    $('#palette').classList.toggle('editing', editing);
  };
  const setChord = (name) => {
    pref.chord = name;
    const { root, type } = splitChord(name);
    notes = chordNotes(root, type, pref.capo);
    strings.forEach((s, i) => s.classList.toggle('mute', notes[i] == null));
    $('#cname').textContent = pretty(name);
    $('#capoN').textContent = pref.capo;
    $('#cdiag').innerHTML = diagramSVG(root, type);
    box.querySelector('.gfing').innerHTML = guitarFingers(shape(root, type) || [null, null, null, null, null, null], pref.capo);
    ctl.querySelectorAll('[data-root]').forEach((b) => b.classList.toggle('sel', Number(b.dataset.root) === root));
    ctl.querySelectorAll('[data-type]').forEach((b) => b.classList.toggle('sel', b.dataset.type === type));
    renderPalette();
    warmPlucks(notes.filter((m) => m != null));
    savePref('musicroom.guitar', pref);
  };
  const pluckString = (i) => {
    const m = notes[i];
    if (m == null) hit('guitar-mute', i);
    else hit('guitar', [i, m]);
  };
  const strum = () => notes.forEach((_, i) => setTimeout(() => pluckString(i), i * 22));

  // Swipe across strings: pluck every string the finger crosses.
  let lastY = null;
  const centers = () => strings.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    lastY = e.clientY;
    const c = centers();
    let best = 0;
    c.forEach((y, i) => { if (Math.abs(y - e.clientY) < Math.abs(c[best] - e.clientY)) best = i; });
    if (Math.abs(c[best] - e.clientY) <= c[1] - c[0]) pluckString(best); // a tap right on (or next to) a string
  });
  box.addEventListener('pointermove', (e) => {
    if (lastY == null) return;
    const y = e.clientY;
    centers().forEach((c, i) => { if ((lastY < c && y >= c) || (lastY > c && y <= c)) pluckString(i); });
    lastY = y;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => box.addEventListener(ev, () => { lastY = null; }));

  // Edit mode: drag a chord to a new place in "my chords", or × to take it out.
  let drag = null; // { id, c, moved }
  ctl.addEventListener('pointerdown', (e) => {
    const chip = e.target.closest('#palette [data-c]');
    if (!editing || !chip || e.target.closest('[data-del]')) return;
    e.preventDefault();
    drag = { id: e.pointerId, c: chip.dataset.c, moved: false };
    chip.classList.add('drag');
    try { ctl.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  ctl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#palette [data-c]');
    if (!over || over.dataset.c === drag.c) return;
    const from = pref.palette.indexOf(drag.c);
    const to = pref.palette.indexOf(over.dataset.c);
    const list = pref.palette.filter((c) => c !== drag.c);
    list.splice(to, 0, drag.c);
    pref.palette = list;
    drag.moved = from !== to;
    renderPalette();
    $(`#palette [data-c="${CSS.escape(drag.c)}"]`)?.classList.add('drag');
    savePref('musicroom.guitar', pref);
  });
  ['pointerup', 'pointercancel'].forEach((ev) => ctl.addEventListener(ev, (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { c, moved } = drag;
    drag = null;
    $('#palette .drag')?.classList.remove('drag');
    if (!moved && ev === 'pointerup') setChord(c); // a plain tap still picks the chord
  }));
  ctl.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { root, type } = splitChord(pref.chord);
    if (b.hasAttribute('data-strum')) strum();
    else if (e.target.closest('[data-del]')) {
      pref.palette = pref.palette.filter((c) => c !== b.dataset.c);
      setChord(pref.chord);
    } else if (b.dataset.c != null) { if (!editing) setChord(b.dataset.c); }
    else if (b.hasAttribute('data-edit')) { editing = !editing; renderPalette(); }
    else if (b.id === 'cname') {
      const panel = $('#cpanel');
      panel.hidden = !panel.hidden;
      b.setAttribute('aria-expanded', String(!panel.hidden));
      pref.panel = !panel.hidden;
      savePref('musicroom.guitar', pref);
    } else if (b.dataset.root != null) setChord(ROOTS[Number(b.dataset.root)] + type);
    else if (b.dataset.type != null) setChord(ROOTS[root] + b.dataset.type);
    else if (b.dataset.capo != null) { pref.capo = Math.min(9, Math.max(0, pref.capo + Number(b.dataset.capo))); setChord(pref.chord); }
    else if (b.hasAttribute('data-add')) {
      pref.palette = pref.palette.includes(pref.chord)
        ? pref.palette.filter((c) => c !== pref.chord)
        : pref.palette.length < MAX_CHORDS ? [...pref.palette, pref.chord] : pref.palette; // never drops one silently
      setChord(pref.chord);
    }
  });

  if (pref.panel) { $('#cpanel').hidden = false; $('#cname').setAttribute('aria-expanded', 'true'); }
  setChord(pref.chord);
  return {
    strum,
    relabel: () => setChord(pref.chord),
    /** Keyboard 1-9: chords in "my chords". */
    pick: (n) => { if (pref.palette[n]) setChord(pref.palette[n]); },
  };
}

/** Fill every [data-n] label with the current language's note name. */
export function relabelNotes() {
  document.querySelectorAll('[data-n]').forEach((el) => {
    el.textContent = noteName(Number(el.dataset.n), el.hasAttribute('data-oct'));
  });
}

/**
 * Held instruments: a note sounds while the finger stays down; sliding to another
 * spot glides to that note. The newest finger wins. Events sent:
 * hit(kind, ['s', midi]) to start or change the note, hit(kind, ['e']) to stop.
 */
function bindHeld(box, kind, hit) {
  const down = []; // [pointerId, midi] in press order
  const spotAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(`[data-k="${kind}"]`) || null;
  const sound = () => {
    const top = down[down.length - 1];
    hit(kind, top ? ['s', top[1]] : ['e']);
  };
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* ignore */ }
    const spot = spotAt(e.clientX, e.clientY);
    down.push([e.pointerId, spot ? Number(spot.dataset.a) : null]);
    if (spot) sound();
  });
  box.addEventListener('pointermove', (e) => {
    const entry = down.find(([id]) => id === e.pointerId);
    if (!entry) return;
    const spot = spotAt(e.clientX, e.clientY);
    if (!spot || Number(spot.dataset.a) === entry[1]) return; // between spots: keep the note going
    entry[1] = Number(spot.dataset.a);
    if (entry === down[down.length - 1]) sound();
  });
  const lift = (e) => {
    const i = down.findIndex(([id]) => id === e.pointerId);
    if (i < 0) return;
    const wasTop = i === down.length - 1;
    down.splice(i, 1);
    while (down.length && down[down.length - 1][1] == null) down.pop();
    if (wasTop) sound();
  };
  addEventListener('pointerup', lift);
  addEventListener('pointercancel', lift);
}

/** Lights the spot that is sounding on a held instrument (used live and on replay). */
export function showHeld(kind, [phase, midi]) {
  if (phase === 'v') return;
  document.querySelectorAll(`[data-k="${kind}"].held`).forEach((el) => el.classList.remove('held'));
  if (phase === 's') document.querySelector(`[data-k="${kind}"][data-a="${midi}"]`)?.classList.add('held');
  if (kind === 'oca') ocaShow(phase === 's' ? midi : null);
}

/**
 * Ocarina: note pads in two rows (low C4–A4 below, high B4–F5 above); the ocarina above them shows
 * which holes a player would cover for the note sounding (or, in Song Mode, the next note).
 */
function buildOcarina(hit) {
  const box = $('#oca');
  box.innerHTML = ocarinaSVG(OCARINA);
  responsiveViewBox(box.querySelector('svg'), OCARINA_VIEW.wide, OCARINA_VIEW.narrow);
  bindHeld(box, 'oca', hit);
  const holes = [...box.querySelectorAll('.ohole')];
  const paint = (cls, m) => {
    const cover = new Set(OCA_FINGERING[m] || []);
    holes.forEach((el) => el.classList.toggle(cls, m != null && cover.has(el.dataset.h)));
  };
  fingerHints.oca = (m) => paint('ghost', m);
  ocaShow = (m) => paint('cov', m);
}
let ocaShow = () => {};

/**
 * Violin, played like the real thing:
 *  - left hand: hold a spot on the fingerboard to stop that string (on its own it makes no sound);
 *    with a mouse, a click "latches" the finger until you click it again;
 *  - right hand: rub the bowing zone between fingerboard and bridge. Bow speed sets the loudness,
 *    the height you bow at picks the string, and the sound dies away when the bow stops.
 */
function buildViolin(hit) {
  const box = $('#vln');
  const rows = [...VIOLIN].reverse(); // E, A, D, G from the top
  box.innerHTML = violinSVG(rows);
  const svg = box.querySelector('svg');
  responsiveViewBox(svg, VIOLIN_VIEW.wide, VIOLIN_VIEW.narrow);
  const bowEl = box.querySelector('.bow');
  const strings = [...box.querySelectorAll('.vstr')];
  const OPEN = rows.map((r) => r[0]);
  const pressed = [null, null, null, null]; // MIDI note stopped on each string, null = open
  const presses = new Map(); // pointerId -> { r, m, mouse }
  let bow = null;
  let decay = 0;

  const toSvg = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const z = BOW_ZONE;
  const inBowZone = (p) => p.x >= z.x0 - 10 && p.x <= z.x1 + 10 && p.y >= z.y0 - 30 && p.y <= z.y1 + 30;
  const rowAt = (y) => VLN_Y.reduce((best, sy, r) => (Math.abs(sy - y) < Math.abs(VLN_Y[best] - y) ? r : best), 0);
  const spotAt = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.vn') || null;
  const renderPressed = () => box.querySelectorAll('.vn').forEach((el) =>
    el.classList.toggle('pressed', pressed[el.dataset.r] === Number(el.dataset.a)));

  const sound = () => {
    if (!bow) return;
    const note = pressed[bow.row] ?? OPEN[bow.row];
    if (bow.lvl < 0.06) {
      if (bow.sounding) { bow.sounding = false; hit('vln', ['e']); }
    } else {
      const lvl = Math.round(bow.lvl * 100) / 100;
      if (!bow.sounding || note !== bow.note) {
        bow.sounding = true; bow.note = note; bow.sent = lvl;
        hit('vln', ['s', note, lvl]);
      } else if (Math.abs(lvl - bow.sent) >= 0.06) {
        bow.sent = lvl;
        hit('vln', ['v', lvl]);
      }
    }
    strings.forEach((s, r) => s.classList.toggle('bowed', bow.sounding && r === bow.row));
  };
  const moveBow = (p) => {
    const now = performance.now();
    const dist = Math.hypot(p.x - bow.x, p.y - bow.y);
    const speed = dist / Math.max(8, now - bow.t); // drawing units per ms
    bow.lvl = bow.lvl * 0.5 + Math.min(1, speed / 0.9) * 0.5;
    if (dist > 1) bow.moved = now;
    Object.assign(bow, { x: p.x, y: p.y, t: now, row: rowAt(p.y) });
    bowEl.setAttribute('transform', `translate(${Math.min(z.x1, Math.max(z.x0, p.x))} 0)`);
    sound();
  };
  const endBow = () => {
    bow.lvl = 0;
    sound();
    bow = null;
    clearInterval(decay);
    box.classList.remove('bowing');
    bowEl.setAttribute('transform', 'translate(730 0)');
    strings.forEach((s) => s.classList.remove('bowed'));
  };

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = toSvg(e);
    if (inBowZone(p)) {
      if (bow) endBow();
      bow = { id: e.pointerId, x: p.x, y: p.y, t: performance.now(), moved: 0, lvl: 0, row: rowAt(p.y), sounding: false, sent: 0 };
      box.classList.add('bowing');
      // When the bow stops moving, the note fades out.
      decay = setInterval(() => { if (bow && performance.now() - bow.moved > 70) { bow.lvl *= 0.55; sound(); } }, 40);
      moveBow(p);
      return;
    }
    const spot = spotAt(e);
    if (!spot) return;
    const r = Number(spot.dataset.r);
    const m = Number(spot.dataset.a);
    const mouse = e.pointerType === 'mouse';
    if (spot.classList.contains('open') || (mouse && pressed[r] === m)) pressed[r] = null;
    else pressed[r] = m;
    presses.set(e.pointerId, { r, m, mouse });
    renderPressed();
    sound();
  });
  box.addEventListener('pointermove', (e) => {
    if (bow && e.pointerId === bow.id) { moveBow(toSvg(e)); return; }
    const f = presses.get(e.pointerId);
    if (!f || f.mouse) return;
    const spot = spotAt(e);
    if (!spot || Number(spot.dataset.a) === f.m) return; // slide the finger to another spot
    if (pressed[f.r] === f.m) pressed[f.r] = null;
    f.r = Number(spot.dataset.r);
    f.m = Number(spot.dataset.a);
    pressed[f.r] = spot.classList.contains('open') ? null : f.m;
    renderPressed();
    sound();
  });
  const lift = (e) => {
    if (bow && e.pointerId === bow.id) { endBow(); return; }
    const f = presses.get(e.pointerId);
    if (!f) return;
    presses.delete(e.pointerId);
    if (!f.mouse && pressed[f.r] === f.m) pressed[f.r] = null;
    renderPressed();
    sound();
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
}

/**
 * Ao Tone (upright, an origami penguin): press along the stem for the pitch, higher toward the face,
 * and slide for smooth glides; hold the face to open the beak ("wah"). Tapping the face alone sings the last note.
 * A finger that wanders off the stem keeps playing until it is lifted.
 */
function buildWah(hit) {
  const box = $('#wah');
  const span = STEM.low - STEM.high;
  const marks = range(57, 81).filter(isNatural).map((m) => [STEM.low - ((m - 57) / 24) * span, m % 12 === 0]);
  box.innerHTML = wahSVG(marks);
  const svg = box.querySelector('svg');
  const toSvg = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  let stem = null; // pointerId on the stem
  let head = null; // pointerId on the face
  let pos = 0.5;
  const posAt = (p) => Math.min(1, Math.max(0, (STEM.low - p.y) / span));
  const onHead = (p) => p.x >= HEAD.x0 && p.x <= HEAD.x1 && p.y >= HEAD.y0 && p.y <= HEAD.y1;
  const send = () => hit('wah', ['s', Math.round(pos * 1000) / 1000]);

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const p = toSvg(e);
    if (onHead(p)) {
      head = e.pointerId;
      hit('wah', ['m', 1]);
      if (stem == null) send();
    } else if (p.y > HEAD.y1) {
      stem = e.pointerId;
      pos = posAt(p);
      send();
    }
  });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stem) return;
    const next = posAt(toSvg(e));
    if (Math.abs(next - pos) < 0.002) return;
    pos = next;
    send();
  });
  const lift = (e) => {
    if (e.pointerId === head) { head = null; hit('wah', ['m', 0]); if (stem == null) hit('wah', ['e']); }
    if (e.pointerId === stem) { stem = null; if (head == null) hit('wah', ['e']); }
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
}

/** Shows the Ao Tone's finger position, beak and eyes (used live and on replay). */
const face = { sounding: false, mouth: 0, eyes: 0, target: 0, raf: 0 };
export function showWah([phase, a]) {
  const box = $('#wah');
  const dot = box.querySelector('.wfinger');
  if (phase === 's') {
    dot.setAttribute('cy', STEM.low - a * (STEM.low - STEM.high));
    dot.classList.add('on');
    face.sounding = true;
  } else if (phase === 'm') {
    face.mouth = a;
    openBeak(box, a);
  } else {
    dot.classList.remove('on');
    face.sounding = false;
    face.mouth = 0;
    openBeak(box, 0);
  }
  // The louder it sings, the wider the eyes: silent = sleepy, singing = half open, beak open = wide.
  face.target = face.sounding ? 0.45 + 0.55 * face.mouth : 0;
  if (!face.raf) face.raf = requestAnimationFrame(() => tweenEyes(box));
}

function tweenEyes(box) {
  face.eyes += (face.target - face.eyes) * 0.35;
  if (Math.abs(face.target - face.eyes) < 0.01) face.eyes = face.target;
  const o = face.eyes;
  box.querySelector('.weyeclip').setAttribute('y', 228 - 24 * o);
  box.querySelector('.wlids').setAttribute('transform', `translate(0 ${-24 * o})`);
  box.querySelector('.wbrows').setAttribute('transform', `translate(0 ${-10 * o})`);
  box.querySelectorAll('.wiris').forEach((el) => el.setAttribute('ry', 22 + 4 * o));
  box.querySelector('.wsparkle').setAttribute('opacity', Math.max(0, (o - 0.5) * 2));
  face.raf = face.eyes === face.target ? 0 : requestAnimationFrame(() => tweenEyes(box));
}

function openBeak(box, a) {
  box.querySelector('.wjaw').style.transform = `translateY(${a * 26}px)`;
  box.querySelector('.wmouth').style.transform = `scaleY(${0.05 + a})`;
}

// ---------------------------------------------------------------- brass
// Natural notes (harmonics) available without valves, low to high.
const TRUMPET_PARTIALS = [60, 67, 72, 76, 79, 84]; // C4 G4 C5 E5 G5 C6 (C trumpet)
const TUBA_PARTIALS = [36, 43, 48, 52, 55, 60]; // C2 G2 C3 E3 G3 C4 (C tuba)
const TROMBONE_LANES = [65, 62, 58, 53, 46]; // lanes top to bottom in 1st position: F4 D4 B♭3 F3 B♭2
const VALVE_DROP = { 1: 2, 2: 1, 3: 3, 4: 5 };
// The fingering players learn for each drop in semitones (1+2 rather than 3; on the tuba the 4th valve replaces 1+3).
const FINGERING = { 0: [], 1: [2], 2: [1], 3: [1, 2], 4: [2, 3], 5: [1, 3], 6: [1, 2, 3] };
const FINGERING4 = { ...FINGERING, 5: [4], 6: [2, 4], 7: [1, 4], 8: [1, 2, 4], 9: [2, 3, 4], 10: [1, 3, 4], 11: [1, 2, 3, 4] };
const VALVE_BRASS = {
  tpt: { partials: TRUMPET_PARTIALS, fingering: FINGERING, maxDrop: 6 },
  tba: { partials: TUBA_PARTIALS, fingering: FINGERING4, maxDrop: 11 },
};

/** Standard fingering of a note: which harmonic (pad) and which valves; null if out of range. */
function brassFingering(kind, m) {
  const b = VALVE_BRASS[kind];
  const p = b.partials.findIndex((n) => n >= m && n - m <= b.maxDrop);
  return p < 0 ? null : { p, valves: b.fingering[b.partials[p] - m] };
}

/** Every note a brass instrument can play (used by Song Mode). */
export function brassNotes(kind) {
  const set = new Set();
  if (kind === 'trb') TROMBONE_LANES.forEach((m) => { for (let k = 0; k <= 6; k++) set.add(m - k); });
  else VALVE_BRASS[kind].partials.forEach((m) => { for (let k = 0; k <= VALVE_BRASS[kind].maxDrop; k++) set.add(m - k); });
  return set;
}

const fingerHints = {}; // kind -> (midi | null) => void, set by the builders

/** Song Mode: show how to play the next note (brass: pad + valves or lane + slide position; ocarina: holes). */
export function fingerHint(kind, m) { fingerHints[kind]?.(m); }

/**
 * Trumpet / tuba, played like the real thing: hold a breath pad (bottom) to blow a harmonic — on the
 * real instrument the lips choose it — and hold valves (on the instrument) to lower it: valve 1 by
 * 2 semitones, 2 by 1, 3 by 3 (tuba 4th: 5). The pads always show the note they would sound with
 * the valves held now. With a mouse, a click on a valve keeps it down until clicked again.
 */
function buildValveBrass(kind, svgHtml, hit) {
  const { partials } = VALVE_BRASS[kind];
  const box = $(`#${kind}`);
  box.innerHTML = svgHtml;
  responsiveViewBox(box.querySelector('svg'), BRASS_VIEW, BRASS_VIEW_LAND.pads, LANDSCAPE);
  const padEls = [...box.querySelectorAll('.bpad')];
  const padLabels = padEls.map((el) => el.querySelector('.lb'));
  const valveEls = [...box.querySelectorAll('.valve')];
  const down = new Map(); // pointerId -> { type: 'pad', i } | { type: 'valve', v }
  const latched = new Set();
  let sounding = null;
  let shownDrop = -1;
  const valvesDown = () => {
    const v = new Set(latched);
    down.forEach((d) => { if (d.type === 'valve') v.add(d.v); });
    return v;
  };
  const padNow = () => [...down.values()].filter((d) => d.type === 'pad').pop();
  const render = (drop) => {
    const v = valvesDown();
    valveEls.forEach((el) => el.classList.toggle('down', v.has(Number(el.dataset.v))));
    const pad = padNow();
    padEls.forEach((el, i) => el.classList.toggle('on', pad != null && i === pad.i));
    if (drop !== shownDrop) { // relabel the pads: what each would sound with these valves
      shownDrop = drop;
      padLabels.forEach((el, i) => { el.dataset.n = partials[i] - drop; el.textContent = noteName(partials[i] - drop); });
    }
  };
  const sound = (tongued = false) => {
    const pad = padNow();
    const drop = [...valvesDown()].reduce((sum, v) => sum + VALVE_DROP[v], 0);
    if (!pad) {
      if (sounding != null) { sounding = null; hit(kind, ['e']); }
    } else {
      const m = partials[pad.i] - drop;
      if (m !== sounding || tongued) { sounding = m; hit(kind, ['s', m, 1, tongued ? 1 : 0]); }
    }
    render(drop);
  };
  fingerHints[kind] = (m) => {
    padEls.forEach((el) => el.classList.remove('next'));
    valveEls.forEach((el) => el.classList.remove('next'));
    const f = m == null ? null : brassFingering(kind, m);
    if (!f) return;
    padEls[f.p].classList.add('next');
    f.valves.forEach((v) => valveEls[v - 1].classList.add('next'));
  };
  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    const valve = e.target.closest?.('.valve');
    const pad = e.target.closest?.('.bpad');
    if (valve) {
      const v = Number(valve.dataset.v);
      if (e.pointerType === 'mouse') { if (latched.has(v)) latched.delete(v); else latched.add(v); } else down.set(e.pointerId, { type: 'valve', v });
      sound();
    } else if (pad) {
      down.set(e.pointerId, { type: 'pad', i: Number(pad.dataset.p) });
      sound(true); // a new breath "tongues" the note
    }
  });
  box.addEventListener('pointermove', (e) => {
    const d = down.get(e.pointerId);
    if (!d || d.type !== 'pad') return;
    const pad = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.bpad');
    if (pad && Number(pad.dataset.p) !== d.i) { d.i = Number(pad.dataset.p); sound(); } // slur to another harmonic
  });
  const lift = (e) => { if (down.delete(e.pointerId)) sound(); };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
  render(0);
}

/**
 * Trombone: press in the lanes; left-right moves the slide (continuous pitch, positions spaced as on
 * the real slide, with a gentle pull toward each position), the lane is the lip position.
 */
function buildTrombone(hit) {
  const box = $('#trb');
  box.innerHTML = tromboneSVG(TROMBONE_LANES);
  const svg = box.querySelector('svg');
  responsiveViewBox(svg, BRASS_VIEW, BRASS_VIEW_LAND.lanes, LANDSCAPE);
  const lanesG = box.querySelector('.b-lanes');
  const slide = box.querySelector('.tslide');
  const dot = box.querySelector('.tfinger');
  const ghost = box.querySelector('.tghost');
  const laneEls = [...box.querySelectorAll('.lane')];
  const span = TRB.x1 - TRB.x0;
  // Coordinates inside the lanes group, wherever the layout has moved it.
  const toSvg = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(lanesG.getScreenCTM().inverse());
  let id = null;
  let last = null;
  const play = (p, start) => {
    const frac = Math.min(1, Math.max(0, (p.x - TRB.x0) / span));
    const lane = Math.min(TROMBONE_LANES.length - 1, Math.max(0, Math.floor((p.y - TRB.y0) / TRB.lane)));
    let semis = trbSemis(frac);
    const near = Math.round(semis);
    if (Math.abs(semis - near) < 0.25) semis = near + (semis - near) * 0.3; // easier to land in tune
    const m = Math.round((TROMBONE_LANES[lane] - semis) * 100) / 100;
    slide.setAttribute('transform', `translate(${frac * TRB.travel} 0)`);
    dot.setAttribute('cx', TRB.x0 + frac * span);
    dot.setAttribute('cy', TRB.y0 + (lane + 0.5) * TRB.lane);
    laneEls.forEach((el, i) => el.classList.toggle('on', i === lane));
    if (start || Math.abs(m - last) >= 0.02) { last = m; hit('trb', ['s', m, 1, start ? 1 : 0]); }
  };
  fingerHints.trb = (m) => {
    laneEls.forEach((el) => el.classList.remove('next'));
    ghost.classList.remove('on');
    if (m == null) return;
    const lane = TROMBONE_LANES.findIndex((n) => n >= m && n - m <= 6); // the closest position wins
    if (lane < 0) return;
    laneEls[lane].classList.add('next');
    ghost.setAttribute('cx', TRB.x0 + trbFrac(TROMBONE_LANES[lane] - m) * span);
    ghost.setAttribute('cy', TRB.y0 + (lane + 0.5) * TRB.lane);
    ghost.classList.add('on');
  };
  box.addEventListener('pointerdown', (e) => {
    const p = toSvg(e);
    if (p.y < TRB.y0 - 30) return;
    e.preventDefault();
    try { box.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    id = e.pointerId;
    dot.classList.add('on');
    play(p, true);
  });
  box.addEventListener('pointermove', (e) => { if (e.pointerId === id) play(toSvg(e), false); });
  const lift = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    dot.classList.remove('on');
    laneEls.forEach((el) => el.classList.remove('on'));
    hit('trb', ['e']);
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
}

/** Big note name while a brass instrument sounds (live and on replay). */
export function showBrass(kind, [phase, m]) {
  const label = document.querySelector(`#${kind} .bnote`);
  if (label) label.textContent = phase === 's' ? noteName(Math.round(m)) : '';
}

export function buildInstruments(hit) {
  buildPiano();
  buildBars();
  buildKalimba();
  buildPan();
  buildDrums();
  bindPlayable(hit);
  buildTheremin(hit);
  buildOcarina(hit);
  buildViolin(hit);
  buildWah(hit);
  document.body.insertAdjacentHTML('afterbegin', BRASS_DEFS);
  buildValveBrass('tpt', trumpetSVG(TRUMPET_PARTIALS), hit);
  buildValveBrass('tba', tubaSVG(TUBA_PARTIALS), hit);
  buildTrombone(hit);
  const guitar = buildGuitar(hit);
  return { guitar };
}

