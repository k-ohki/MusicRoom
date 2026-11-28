// Guitar chords for any root and type, with a capo.
// Fingerings follow how guitarists actually play: the standard open chord when there is one,
// otherwise the movable E-shape (root on the 6th string) or A-shape (root on the 5th string)
// barre chord, whichever sits lower on the neck.

export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const TYPES = ['', 'm', '7', 'm7', 'M7', 'sus4', 'sus2', 'add9', '6', 'dim', 'aug', 'm7b5'];
export const OPEN = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4, low to high

const parseShape = (str) => [...str].map((c) => (c === 'x' ? null : Number(c)));

// Standard open chords (string 6 -> 1).
const OPEN_CHORDS = {
  C: 'x32010', D: 'xx0232', E: '022100', G: '320003', A: 'x02220',
  Am: 'x02210', Dm: 'xx0231', Em: '022000',
  C7: 'x32310', D7: 'xx0212', E7: '020100', G7: '320001', A7: 'x02020', B7: 'x21202',
  Am7: 'x02010', Em7: '022030', Dm7: 'xx0211',
  CM7: 'x32000', DM7: 'xx0222', EM7: '021100', FM7: 'xx3210', GM7: '320002', AM7: 'x02120',
  Asus4: 'x02230', Dsus4: 'xx0233', Esus4: '022200', Asus2: 'x02200', Dsus2: 'xx0230',
  Cadd9: 'x32030', Gadd9: '320203', Eadd9: '024100', C6: 'x32210', D6: 'xx0202', E6: '022120', G6: '320000', A6: 'x02222',
};

// Movable shapes as fret offsets from the root's fret on the 6th (E-shape) or 5th (A-shape) string.
const E_SHAPE = {
  '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0],
  M7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0], 6: [0, 2, 2, 1, 2, 0], aug: [0, 3, 2, 1, 1, 0],
  dim: [0, 1, 2, 0, null, null], m7b5: [0, 1, 0, 0, null, null],
};
const A_SHAPE = {
  '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], 7: [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0],
  M7: [null, 0, 2, 1, 2, 0], sus4: [null, 0, 2, 2, 3, 0], sus2: [null, 0, 2, 2, 0, 0], add9: [null, 0, 2, 4, 2, 0],
  6: [null, 0, 2, 2, 2, 2], dim: [null, 0, 1, 2, 1, null], aug: [null, 0, 3, 2, 2, 1], m7b5: [null, 0, 1, 0, 1, null],
};

const cache = new Map();

export const chordName = (root, type) => ROOTS[root] + type;

/** Frets for strings low E..high E (null = muted), e.g. C -> [null, 3, 2, 0, 1, 0]. */
export function shape(root, type) {
  const key = `${root}|${type}`;
  if (cache.has(key)) return cache.get(key);
  let best = OPEN_CHORDS[chordName(root, type)] ? parseShape(OPEN_CHORDS[chordName(root, type)]) : null;
  if (!best) {
    const place = (tpl, fret) => tpl.map((o) => (o == null ? null : o + fret));
    const eFret = (root - 4 + 12) % 12; // root on the low E string
    const aFret = (root - 9 + 12) % 12; // root on the A string
    const e = E_SHAPE[type] ? place(E_SHAPE[type], eFret) : null;
    const a = A_SHAPE[type] ? place(A_SHAPE[type], aFret) : null;
    best = !e ? a : !a ? e : eFret <= aFret ? e : a;
  }
  cache.set(key, best);
  return best;
}

/** Sounding MIDI notes for a chord with a capo (null = muted string). */
export function chordNotes(root, type, capo = 0) {
  const s = shape(root, type);
  return s ? s.map((f, i) => (f == null ? null : OPEN[i] + capo + f)) : [null, null, null, null, null, null];
}

/** A small chord diagram (strings vertical, nut on top). */
export function diagramSVG(root, type) {
  const s = shape(root, type) || [];
  const fretted = s.filter((x) => x != null && x > 0);
  const lo = fretted.length ? Math.min(...fretted) : 1;
  const start = Math.max(...fretted, 0) <= 4 ? 1 : lo; // first fret shown
  const x = (i) => 14 + i * 14;
  const y = (f) => 22 + (f - start + 0.5) * 16;
  return `<svg class="cdia" viewBox="0 0 98 110" aria-hidden="true">
    ${start === 1 ? '<rect x="12" y="18" width="74" height="5" rx="1" class="nut"/>' : `<text x="94" y="${y(start) + 4}" class="fr">${start}</text>`}
    ${[0, 1, 2, 3, 4].map((k) => `<line x1="14" x2="84" y1="${22 + k * 16}" y2="${22 + k * 16}"/>`).join('')}
    ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${x(i)}" x2="${x(i)}" y1="22" y2="86"/>`).join('')}
    ${s.map((f, i) => (f == null ? `<text x="${x(i)}" y="14" class="mx">×</text>`
      : f === 0 ? `<circle cx="${x(i)}" cy="10" r="4" class="op"/>`
        : `<circle cx="${x(i)}" cy="${y(f)}" r="5.5" class="dot"/>`)).join('')}
  </svg>`;
}
