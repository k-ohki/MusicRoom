// Vector illustrations for the instruments. Each function returns an SVG string.
// Playable parts carry data-k / data-a so the same touch code works on them.
// Wide and narrow (phone) layouts use different viewBoxes of the same drawing.

const lbl = (m, x, y, cls = 'lb') => `<text class="${cls}" x="${x}" y="${y}" data-n="${m}"></text>`;

/** Switch an SVG between its wide and phone viewBox, following the same 600px breakpoint as the CSS. */
export function responsiveViewBox(svg, wide, narrow, query = '(max-width: 600px)') {
  const mq = matchMedia(query);
  const apply = () => svg.setAttribute('viewBox', mq.matches ? narrow : wide);
  mq.addEventListener?.('change', apply);
  apply();
}

// ---------------------------------------------------------------- guitar
// Acoustic guitar lying sideways: headstock left, body right. Strings are horizontal (low E on top).
// Phones show the neck and sound hole, so the chord's fingers on the frets stay in view.
export const GUITAR_VIEW = { wide: '0 0 1200 520', narrow: '96 0 700 520' };
export const GUITAR_STRING_Y = [197, 222, 247, 272, 297, 322];

/** x of the nut (0) and of each fret (1..15). */
export const GUITAR_FRET_X = Array.from({ length: 16 }, (_, i) => 150 + 860 * (1 - 2 ** (-i / 12)));

/**
 * The chord's left hand drawn on the neck: a dot per fretted string (a bar for a barre), ○ / × at
 * the nut for open / muted strings, and the capo. `frets` are relative to the capo, low E first.
 */
export function guitarFingers(frets, capo) {
  const X = GUITAR_FRET_X;
  const Y = GUITAR_STRING_Y;
  const at = (f) => X[f] - (X[f] - X[f - 1]) * 0.42; // just behind the fret, where the finger goes
  const fretted = frets.filter((f) => f != null && f > 0);
  const lo = fretted.length ? Math.min(...fretted) : 0;
  const first = frets.findIndex((f) => f === lo);
  const barre = lo > 0 && frets[5] === lo && fretted.filter((f) => f === lo).length >= 2;
  const nutX = capo ? at(capo) : X[0];
  let out = '';
  if (capo) out += `<rect class="gcapo" x="${at(capo) - 9}" y="${Y[0] - 22}" width="18" height="${Y[5] - Y[0] + 44}" rx="8"/>`;
  if (barre) out += `<rect class="gdot" x="${at(capo + lo) - 12}" y="${Y[first] - 12}" width="24" height="${Y[5] - Y[first] + 24}" rx="12"/>`;
  frets.forEach((f, i) => {
    if (f == null) out += `<text class="gx" x="${nutX - 20}" y="${Y[i] + 1}">×</text>`;
    else if (f === 0) out += `<circle class="gopen" cx="${nutX - 20}" cy="${Y[i]}" r="8"/>`;
    else if (!(barre && f === lo)) out += `<circle class="gdot" cx="${at(capo + f)}" cy="${Y[i]}" r="11"/>`;
  });
  return out;
}

export function guitarSVG() {
  const frets = GUITAR_FRET_X.slice(1);
  const inlays = [3, 5, 7, 9].map((n) => (frets[n - 2] + frets[n - 1]) / 2);
  const twelve = (frets[10] + frets[11]) / 2;
  const body = 'M590 260C590 150 640 92 722 92C792 92 802 140 834 140C872 140 884 42 990 42C1112 42 1178 150 1178 260C1178 370 1112 478 990 478C884 478 872 380 834 380C802 380 792 428 722 428C640 428 590 370 590 260Z';
  return `<svg class="art" viewBox="${GUITAR_VIEW.wide}" aria-hidden="true">
  <defs>
    <radialGradient id="g-top" cx="62%" cy="45%" r="62%"><stop offset="0" stop-color="#ffd58f"/><stop offset=".55" stop-color="#f0a948"/><stop offset=".85" stop-color="#b8611f"/><stop offset="1" stop-color="#6e3210"/></radialGradient>
    <linearGradient id="g-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2c1c"/><stop offset=".5" stop-color="#2c1810"/><stop offset="1" stop-color="#1c0f09"/></linearGradient>
    <linearGradient id="g-head" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3f17"/><stop offset="1" stop-color="#4a230b"/></linearGradient>
    <linearGradient id="g-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset=".5" stop-color="#b9c0c8"/><stop offset="1" stop-color="#7d8792"/></linearGradient>
    <radialGradient id="g-hole" cx="50%" cy="50%" r="50%"><stop offset=".7" stop-color="#120804"/><stop offset="1" stop-color="#2d160a"/></radialGradient>
  </defs>
  <path d="${body}" fill="#000" opacity=".35" transform="translate(6 14)"/>
  <path d="${body}" fill="url(#g-top)" stroke="#fff3d6" stroke-width="7"/>
  <path d="${body}" fill="none" stroke="#3b1c09" stroke-width="2" transform="translate(884 260) scale(.965) translate(-884 -260)" opacity=".6"/>
  <path d="M808 330C860 330 905 360 905 400C905 432 870 446 836 436C800 424 790 380 808 330Z" fill="#3a1608" opacity=".85"/>
  <circle cx="762" cy="260" r="80" fill="none" stroke="#5a2a0c" stroke-width="10"/>
  <circle cx="762" cy="260" r="72" fill="none" stroke="#fff3d6" stroke-width="4" stroke-dasharray="6 5"/>
  <circle cx="762" cy="260" r="64" fill="url(#g-hole)"/>
  <rect x="982" y="168" width="54" height="184" rx="18" fill="#2b140a"/>
  <rect x="1000" y="182" width="7" height="156" rx="3" fill="#f6ecd2"/>
  ${GUITAR_STRING_Y.map((y) => `<circle cx="1022" cy="${y}" r="5" fill="#f6ecd2"/>`).join('')}
  <path d="M40 196L150 214L150 306L40 324Q16 260 40 196Z" fill="url(#g-head)" stroke="#2a1206" stroke-width="3"/>
  ${[0, 1, 2].map((i) => `<circle cx="${62 + i * 32}" cy="198" r="13" fill="url(#g-chrome)"/><circle cx="${62 + i * 32}" cy="322" r="13" fill="url(#g-chrome)"/>`).join('')}
  ${[0, 1, 2].map((i) => `<rect x="${56 + i * 32}" y="176" width="12" height="16" rx="4" fill="url(#g-chrome)"/><rect x="${56 + i * 32}" y="328" width="12" height="16" rx="4" fill="url(#g-chrome)"/>`).join('')}
  <path d="M150 182L720 176L720 344L150 338Z" fill="url(#g-neck)"/>
  <rect x="146" y="180" width="10" height="160" rx="3" fill="#f6ecd2"/>
  ${frets.map((x) => `<rect x="${x - 2.5}" y="180" width="5" height="162" rx="2" fill="url(#g-chrome)"/>`).join('')}
  ${inlays.map((x) => `<circle cx="${x}" cy="260" r="9" fill="#f6ecd2" opacity=".9"/>`).join('')}
  <circle cx="${twelve}" cy="230" r="8" fill="#f6ecd2" opacity=".9"/><circle cx="${twelve}" cy="290" r="8" fill="#f6ecd2" opacity=".9"/>
  ${GUITAR_STRING_Y.map((y, i) => `<line class="str" data-k="guitar" data-a="${i}" x1="150" y1="${y}" x2="1022" y2="${y}" stroke-width="${5.4 - i * 0.65}"/>`).join('')}
  <g class="gfing"></g>
</svg>`;
}

// ---------------------------------------------------------------- violin
// Violin lying sideways: scroll left, body right. Strings E (top) .. G (bottom).
// Left hand: finger spots on the fingerboard. Right hand: the bowing zone between fingerboard and bridge.
export const VIOLIN_VIEW = { wide: '0 0 1100 520', narrow: '118 96 752 352' };
export const VLN_Y = [170, 230, 290, 350];
// Where the finger stops each semitone, as on a real fingerboard: the vibrating length shrinks by
// 2^(-1/12) per semitone, so the spots get closer together up the neck. Index 0 (open string) sits by the pegs.
const NUT = 206;
const SCALE = 1155; // nut-to-bridge length in drawing units, so the 7th semitone lands just before the bow zone
const VLN_X = Array.from({ length: 8 }, (_, j) => (j ? NUT + SCALE * (1 - 2 ** (-j / 12)) : 150));
const vlnGap = (j) => {
  if (!j) return 70;
  const next = j < 7 ? VLN_X[j + 1] : 2 * VLN_X[7] - VLN_X[6];
  return Math.min(66, (next - (j > 1 ? VLN_X[j - 1] : NUT)) / 2);
};
const isNat = (m) => ![1, 3, 6, 8, 10].includes(m % 12);
// Beginners' tapes: 1st finger (whole tone), high 2nd (major third) and 3rd finger (fourth).
const TAPES = [2, 4, 5];
export const BOW_ZONE = { x0: 612, x1: 846, y0: 120, y1: 400 };

export function violinSVG(rows) {
  const body = 'M600 250C600 138 650 66 728 66C776 66 798 78 806 100C816 132 822 146 838 146C854 146 860 118 868 92C884 56 936 44 998 44C1078 44 1128 136 1128 250C1128 364 1078 456 998 456C936 456 884 444 868 408C860 382 854 354 838 354C822 354 816 368 806 400C798 422 776 434 728 434C650 434 600 362 600 250Z';
  const fit = 'translate(560 260) scale(.947 1.068) translate(-600 -250)';
  const fhole = (y, flip) => `<path d="M914 ${y}c22 ${flip * 14} -18 ${flip * 40} 6 ${flip * 62}" fill="none" stroke="#2b0f02" stroke-width="7" stroke-linecap="round"/><circle cx="914" cy="${y}" r="6" fill="#2b0f02"/><circle cx="920" cy="${y + flip * 62}" r="6" fill="#2b0f02"/>`;
  const names = ['E', 'A', 'D', 'G'];
  const z = BOW_ZONE;
  return `<svg class="art" viewBox="${VIOLIN_VIEW.wide}">
  <defs>
    <radialGradient id="v-wood" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#ffb35c"/><stop offset=".45" stop-color="#d9711f"/><stop offset=".85" stop-color="#9a3f0c"/><stop offset="1" stop-color="#5e2205"/></radialGradient>
    <linearGradient id="v-ebony" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2c2c"/><stop offset=".5" stop-color="#1b1414"/><stop offset="1" stop-color="#0c0909"/></linearGradient>
    <linearGradient id="v-maple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d9a6"/><stop offset="1" stop-color="#c9935a"/></linearGradient>
    <linearGradient id="v-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c26a24"/><stop offset="1" stop-color="#7a3a0e"/></linearGradient>
    <linearGradient id="v-stick" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a2a0c"/><stop offset=".5" stop-color="#a45a22"/><stop offset="1" stop-color="#4a2008"/></linearGradient>
  </defs>
  <g transform="${fit}">
    <path d="${body}" fill="#000" opacity=".35" transform="translate(6 14)"/>
    <path d="${body}" fill="url(#v-wood)"/>
    <path d="${body}" fill="none" stroke="#3b1503" stroke-width="3" transform="translate(864 250) scale(.955) translate(-864 -250)"/>
    <path d="${body}" fill="none" stroke="#ffd59a" stroke-width="2" opacity=".5"/>
    ${fhole(150, 1)}${fhole(350, -1)}
    <path d="M1036 196L1104 214Q1120 250 1104 286L1036 304Q1024 250 1036 196Z" fill="#1a1010"/>
    <ellipse cx="1112" cy="250" rx="16" ry="44" fill="#22160f"/>
  </g>
  <g transform="translate(0 10)">
    <circle cx="62" cy="250" r="44" fill="url(#v-neck)"/>
    <path d="M62 250m-30 0a30 30 0 1 1 30 30a20 20 0 1 1 -14 -20a10 10 0 1 1 8 10" fill="none" stroke="#5a2508" stroke-width="6" stroke-linecap="round"/>
    <path d="M96 200L206 186L206 314L96 300Z" fill="url(#v-neck)"/>
    <rect x="112" y="226" width="84" height="48" rx="10" fill="#2a1206"/>
    ${[0, 1].map((i) => `<path d="M${128 + i * 42} 208l-8 -44h24l-8 44z" fill="#1a1010"/><circle cx="${132 + i * 42}" cy="160" r="14" fill="#1a1010"/><path d="M${128 + i * 42} 292l-8 44h24l-8 -44z" fill="#1a1010"/><circle cx="${132 + i * 42}" cy="340" r="14" fill="#1a1010"/>`).join('')}
  </g>
  <path d="M200 146L604 130Q646 260 604 390L200 374Z" fill="url(#v-ebony)"/>
  <rect x="196" y="144" width="10" height="232" rx="3" fill="#f3e7cf"/>
  <rect class="bowzone" x="${z.x0}" y="${z.y0}" width="${z.x1 - z.x0}" height="${z.y1 - z.y0}" rx="24"/>
  <rect x="852" y="148" width="16" height="224" rx="5" fill="url(#v-maple)"/>
  ${VLN_Y.map((y, r) => `<line x1="200" y1="${y}" x2="980" y2="${y}" stroke-width="${2.6 + r * 1.2}" class="vstr" data-r="${r}"/>`).join('')}
  ${VLN_Y.map((y, r) => `<text class="vname" x="186" y="${y + 1}">${names[r]}</text>`).join('')}
  ${TAPES.map((j) => `<rect x="${VLN_X[j] - 3}" y="${142 + j}" width="6" height="${236 - 2 * j}" fill="#f6efdc" opacity=".55"/>`).join('')}
  ${rows.map((notes, r) => notes.map((m, j) => {
    const x = VLN_X[j];
    const w = vlnGap(j);
    const nat = isNat(m);
    const pw = nat ? w - 8 : w - 22;
    const ph = nat ? 40 : 26;
    return `<g class="vn${j === 0 ? ' open' : ''}${nat ? '' : ' acc'}" data-k="vln" data-a="${m}" data-r="${r}"><rect class="hit" x="${x - w / 2}" y="${VLN_Y[r] - 30}" width="${w}" height="60"/><rect class="pill" x="${x - pw / 2}" y="${VLN_Y[r] - ph / 2}" width="${pw}" height="${ph}" rx="${ph / 2}"/>${nat ? lbl(m, x, VLN_Y[r] + 1) : ''}</g>`;
  }).join('')).join('')}
  <g class="bow" transform="translate(730 0)">
    <path d="M0 96L0 424" stroke="#f6efdc" stroke-width="7" stroke-linecap="round"/>
    <path d="M-16 86Q-26 260 -16 432" fill="none" stroke="url(#v-stick)" stroke-width="9" stroke-linecap="round"/>
    <path d="M-18 84l16 -8l4 22z" fill="#f6efdc"/>
    <rect x="-24" y="412" width="30" height="34" rx="6" fill="#1a1010"/><circle cx="-9" cy="429" r="6" fill="#e8c35a"/>
  </g>
</svg>`;
}

// ---------------------------------------------------------------- ocarina
// A 12-hole alto C ocarina (the two small sub-holes left out): 8 finger holes on top, 2 thumb holes
// underneath (drawn dashed). It is played with the note pads below; the holes show the real fingering
// of the note — filled = covered.
export const OCARINA_VIEW = { wide: '0 0 1000 570', narrow: '0 0 1000 570' };
// [id, x, y, r] in the body's own coordinates. L = left hand (near the mouthpiece), R = right hand.
const OCA_HOLES = [
  ['Li', 330, 236, 30], ['Lm', 420, 200, 30], ['Lr', 510, 186, 30], ['Lp', 440, 300, 20],
  ['Ri', 640, 186, 30], ['Rm', 730, 200, 30], ['Rr', 820, 236, 30], ['Rp', 760, 300, 20],
  ['Lt', 400, 404, 28], ['Rt', 660, 404, 28],
];
// Covered holes for each note (pureocarinas.com, Asian 12-hole system).
const L4 = ['Lt', 'Li', 'Lm', 'Lr', 'Lp'];
export const OCA_FINGERING = {
  60: [...L4, 'Rt', 'Ri', 'Rm', 'Rr', 'Rp'], 62: [...L4, 'Rt', 'Ri', 'Rm', 'Rr'], 64: [...L4, 'Rt', 'Ri', 'Rm'],
  65: [...L4, 'Rt', 'Ri'], 67: [...L4, 'Rt'], 69: ['Lt', 'Li', 'Lm', 'Lp', 'Rt'], 71: ['Lt', 'Li', 'Lp', 'Rt'],
  72: ['Lt', 'Lp', 'Rt'], 74: ['Lp', 'Rt'], 76: ['Lp'], 77: [],
};

export function ocarinaSVG(notes) {
  const body = 'M170 300C170 150 330 70 560 80C760 88 930 180 962 290C978 352 932 402 842 432C690 482 420 502 280 456C200 430 170 370 170 300Z';
  const low = notes.filter((m) => m < 71);
  const high = notes.filter((m) => m >= 71);
  const padRow = (row, y) => row.map((m, i) => {
    const w = 940 / 6;
    const x = 30 + (i + (6 - row.length) / 2) * w;
    return `<g class="opad" data-k="oca" data-a="${m}"><rect class="hit" x="${x}" y="${y}" width="${w}" height="104"/><rect class="pd" x="${x + 6}" y="${y + 6}" width="${w - 12}" height="92" rx="24"/>${lbl(m, x + w / 2, y + 54)}</g>`;
  }).join('');
  return `<svg class="art" viewBox="${OCARINA_VIEW.wide}">
  <defs>
    <radialGradient id="o-glaze" cx="35%" cy="25%" r="80%"><stop offset="0" stop-color="#d8f3ff"/><stop offset=".25" stop-color="#7fcaf2"/><stop offset=".65" stop-color="#3a94d0"/><stop offset="1" stop-color="#1d5f93"/></radialGradient>
    <linearGradient id="o-mouth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3f7"/><stop offset="1" stop-color="#2c79b3"/></linearGradient>
    <radialGradient id="o-hole" cx="50%" cy="62%" r="60%"><stop offset="0" stop-color="#06131d"/><stop offset=".8" stop-color="#123650"/><stop offset="1" stop-color="#1d4c6e"/></radialGradient>
  </defs>
  <g transform="translate(176 -34) scale(.66)">
  <path d="${body}" fill="#000" opacity=".35" transform="translate(8 16)"/>
  <path d="M232 300L70 318Q38 322 40 346Q42 370 70 374L240 388Z" fill="url(#o-mouth)" stroke="#1d5f93" stroke-width="3"/>
  <path d="${body}" fill="url(#o-glaze)"/>
  <path d="M260 190C340 120 470 104 600 112" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".45"/>
  <path d="M206 360C300 452 560 470 800 410" fill="none" stroke="#f7e08a" stroke-width="10" opacity=".7"/>
  <rect x="214" y="262" width="58" height="36" rx="8" fill="#0b2233"/>
  <path d="M272 262l22 18l-22 18" fill="#5ab0e2"/>
  <path d="M954 280q34 -6 30 22q-4 26 -30 18" fill="none" stroke="#e8412c" stroke-width="8" stroke-linecap="round"/>
  ${OCA_HOLES.map(([id, x, y, r]) => `<g class="ohole${id.endsWith('t') ? ' thumb' : ''}" data-h="${id}"><circle class="rim" cx="${x}" cy="${y}" r="${r + 6}"/><circle class="in" cx="${x}" cy="${y}" r="${r}"/></g>`).join('')}
  </g>
  ${padRow(high, 330)}${padRow(low, 446)}
</svg>`;
}

// ---------------------------------------------------------------- theremin
// A wooden theremin cabinet at the bottom of the play area: volume loop left, pitch rod right.
export function thereminSVG() {
  return `<svg class="thr-art" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <defs>
    <linearGradient id="t-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b7672a"/><stop offset=".5" stop-color="#8a4518"/><stop offset="1" stop-color="#5a2a0c"/></linearGradient>
    <linearGradient id="t-rod" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b949e"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#7a838d"/></linearGradient>
  </defs>
  <g class="waves" fill="none" stroke="#ffd84a" stroke-width="3">
    <path d="M730 150a40 40 0 0 1 0 80"/><path d="M750 120a70 70 0 0 1 0 140" opacity=".6"/><path d="M770 90a100 100 0 0 1 0 200" opacity=".35"/>
  </g>
  <rect x="694" y="70" width="14" height="420" rx="7" fill="url(#t-rod)"/>
  <circle cx="701" cy="68" r="11" fill="#fff"/>
  <path d="M330 480C300 480 290 455 240 452C170 448 150 500 210 512C260 522 300 500 330 500" fill="none" stroke="url(#t-rod)" stroke-width="12" stroke-linecap="round"/>
  <rect x="300" y="470" width="420" height="110" rx="22" fill="url(#t-wood)"/>
  <rect x="320" y="486" width="380" height="16" rx="8" fill="#ffffff22"/>
  <rect x="350" y="516" width="190" height="46" rx="10" fill="#2a1406"/>
  ${Array.from({ length: 8 }, (_, i) => `<rect x="${362 + i * 22}" y="524" width="10" height="30" rx="4" fill="#5a2a0c"/>`).join('')}
  <circle cx="600" cy="539" r="16" fill="#f3e7cf"/><circle cx="660" cy="539" r="16" fill="#f3e7cf"/>
  <path d="M600 539l0 -12M660 539l8 -9" stroke="#2a1406" stroke-width="4" stroke-linecap="round"/>
</svg>`;
}

// ---------------------------------------------------------------- drum kit pieces (3/4 view)
const shell = (c, top, h, legs = false) => `
  ${legs ? `<path d="M14 ${top + h - 4}L6 ${top + h + 26}M86 ${top + h - 4}L94 ${top + h + 26}" stroke="#c4ccd4" stroke-width="3.5" stroke-linecap="round"/>` : ''}
  <path d="M4 ${top}V${top + h}A46 15 0 0 0 96 ${top + h}V${top}Z" fill="${c}"/>
  <path d="M4 ${top}V${top + h}A46 15 0 0 0 96 ${top + h}V${top}Z" fill="url(#dk-shade)"/>
  ${[18, 38, 62, 82].map((x) => `<rect x="${x - 3}" y="${top + h * 0.22}" width="6" height="${h * 0.56}" rx="3" fill="url(#dk-chrome)"/>`).join('')}
  <ellipse cx="50" cy="${top}" rx="47" ry="16" fill="url(#dk-chrome)"/>
  <ellipse cx="50" cy="${top}" rx="43" ry="13.5" fill="url(#dk-head)"/>`;

export const DRUM_ART = {
  drum: { view: '0 0 100 96', draw: (c, id) => (id === 'ftom' ? shell(c, 20, 50, true) : id === 'snare' ? shell(c, 26, 28) : shell(c, 22, 42)) },
  kick: {
    view: '0 0 100 104',
    draw: (c) => `
      <path d="M12 80L2 103M88 80L98 103" stroke="#c4ccd4" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="49" fill="url(#dk-chrome)"/>
      <circle cx="50" cy="50" r="45" fill="${c}"/>
      <circle cx="50" cy="50" r="38" fill="url(#dk-head)"/>
      <circle cx="50" cy="50" r="38" fill="none" stroke="${c}" stroke-width="5" opacity=".9"/>
      ${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return `<circle cx="${50 + 47 * Math.cos(a)}" cy="${50 + 47 * Math.sin(a)}" r="2.6" fill="#7d8792"/>`; }).join('')}`,
  },
  cym: {
    view: '0 0 100 74',
    draw: (_, id) => `
      <path d="M50 24V70M50 70L30 74M50 70L70 74" stroke="#c4ccd4" stroke-width="3" stroke-linecap="round"/>
      ${id === 'hat' ? '<ellipse cx="50" cy="30" rx="44" ry="8" fill="url(#dk-brass)"/><ellipse cx="50" cy="30" rx="44" ry="8" fill="url(#dk-lathe)" opacity=".5"/>' : ''}
      <ellipse cx="50" cy="${id === 'hat' ? 21 : 22}" rx="${id === 'ride' ? 49 : 46}" ry="10" fill="url(#dk-brass)"/>
      <ellipse cx="50" cy="${id === 'hat' ? 21 : 22}" rx="${id === 'ride' ? 49 : 46}" ry="10" fill="url(#dk-lathe)" opacity=".55"/>
      <ellipse cx="50" cy="${id === 'hat' ? 19 : 20}" rx="10" ry="4" fill="#ffe9a0"/>
      <circle cx="50" cy="${id === 'hat' ? 17 : 18}" r="2.4" fill="#7d8792"/>`,
  },
};

/** Gradients shared by every drum piece (defined once in a hidden SVG). */
export const DRUM_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="dk-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
  <linearGradient id="dk-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#b9c0c8"/><stop offset="1" stop-color="#6f7984"/></linearGradient>
  <radialGradient id="dk-head" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#e6dcc6"/></radialGradient>
  <radialGradient id="dk-brass" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="#fff1b0"/><stop offset=".5" stop-color="#f0c24a"/><stop offset="1" stop-color="#b8860b"/></radialGradient>
  <radialGradient id="dk-lathe" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity="0"/>${Array.from({ length: 9 }, (_, i) => `<stop offset="${0.1 + i * 0.1}" stop-color="${i % 2 ? '#8a6200' : '#fff7d0'}" stop-opacity=".5"/>`).join('')}</radialGradient>
</defs></svg>`;

// ---------------------------------------------------------------- Ao Tone
// A singing toy, standing upright: an origami-penguin face on top, a long, wide stem below.
// Press along the stem for the pitch (higher toward the face); hold the face to open the beak ("wah").
export const WAH_VIEW = { wide: '0 0 480 1100', narrow: '0 0 480 1100' };
export const STEM = { x: 240, low: 1010, high: 400 }; // y of the lowest and highest note on the ribbon
export const HEAD = { x0: 20, x1: 460, y0: 24, y1: 364 }; // the face's tappable box

export function wahSVG(marks) {
  const mirror = (pts) => pts.map(([x, y]) => [480 - x, y]);
  const poly = (pts) => pts.map((p) => p.join(',')).join(' ');
  const flapL = [[118, 30], [52, 64], [28, 170], [34, 300], [66, 336], [80, 210], [78, 120]];
  const flapR = mirror(flapL);
  return `<svg class="art" viewBox="${WAH_VIEW.wide}">
  <defs>
    <linearGradient id="w-stem" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#123c6e"/><stop offset=".45" stop-color="#2f7fd0"/><stop offset="1" stop-color="#123c6e"/></linearGradient>
  </defs>
  <rect x="168" y="320" width="144" height="758" rx="72" fill="#000" opacity=".3" transform="translate(8 8)"/>
  <rect x="168" y="320" width="144" height="758" rx="72" fill="url(#w-stem)"/>
  <rect class="ribbon" x="184" y="${STEM.high - 30}" width="112" height="${STEM.low - STEM.high + 60}" rx="56"/>
  ${marks.map(([y, big]) => `<rect x="${big ? 204 : 220}" y="${y - (big ? 3 : 2)}" width="${big ? 72 : 40}" height="${big ? 6 : 4}" rx="3" fill="#fff" opacity="${big ? 0.85 : 0.45}"/>`).join('')}
  <circle class="wfinger" cx="${STEM.x}" cy="${STEM.low}" r="44"/>
  <g class="whead" stroke="#16263a" stroke-width="5" stroke-linejoin="round">
    <polygon points="70,120 410,120 428,364 52,364" fill="#000" opacity=".28" stroke="none" transform="translate(7 10)"/>
    <polygon points="70,120 410,120 428,364 52,364" fill="#fff"/>
    <polygon points="92,124 240,212 388,124 388,140 240,228 92,140" fill="#d6dbe2" stroke="none"/>
    <polygon points="${poly(flapL)}" fill="#1f6fc0"/>
    <polygon points="${poly(flapR)}" fill="#1f6fc0"/>
    <polygon points="118,30 362,30 404,120 240,206 76,120" fill="#2a7fd4"/>
    <path d="M118 30L150 70L240 58L330 70L362 30" fill="none" stroke-width="3" opacity=".55"/>
    <path d="M52 64L80 118M428 64L400 118" fill="none" stroke-width="3" opacity=".6"/>
    <polygon points="34,300 66,336 80,210" fill="#175a9e" stroke="none"/>
    <polygon points="446,300 414,336 400,210" fill="#175a9e" stroke="none"/>
    <g stroke="none">
      <!-- Eyes open with the loudness: sleepy half-eyes at rest, wide and sparkling at full "wah".
           The lid line and the clip edge move up together; JS sets them from 0 (sleepy) to 1 (wide). -->
      <clipPath id="w-eyes"><rect class="weyeclip" x="140" y="228" width="200" height="60"/></clipPath>
      <g class="wbrows"><path d="M148 186Q176 168 206 184M274 184Q304 168 332 186" fill="none" stroke="#16263a" stroke-width="4" stroke-linecap="round"/></g>
      <g clip-path="url(#w-eyes)">
        <ellipse class="wiris" cx="178" cy="230" rx="22" ry="22" fill="#4a4a4a"/>
        <ellipse class="wiris" cx="302" cy="230" rx="22" ry="22" fill="#4a4a4a"/>
        <g class="wsparkle" opacity="0"><circle cx="186" cy="220" r="7" fill="#fff"/><circle cx="310" cy="220" r="7" fill="#fff"/><circle cx="172" cy="238" r="3" fill="#fff"/><circle cx="296" cy="238" r="3" fill="#fff"/></g>
      </g>
      <g class="wlids"><path d="M148 230Q178 210 208 230M272 230Q302 210 332 230" fill="none" stroke="#16263a" stroke-width="4" stroke-linecap="round"/></g>
      <circle cx="122" cy="300" r="36" fill="#f29aa8"/>
      <circle cx="358" cy="300" r="36" fill="#f29aa8"/>
    </g>
    <g class="wbeak">
      <ellipse class="wmouth" cx="240" cy="306" rx="30" ry="22" fill="#8a1c2c" stroke="none" style="transform-origin: 240px 300px"/>
      <polygon class="wjaw" points="214,304 266,304 240,330" fill="#e9a400" stroke-width="4"/>
      <polygon points="204,280 276,280 240,312" fill="#ffc62a" stroke-width="4"/>
      <polygon points="240,312 276,280 254,284" fill="#e9a400" stroke="none"/>
    </g>
  </g>
</svg>`;
}

// ---------------------------------------------------------------- brass
// Shared layout (1000 x 820): the instrument on top, big "breath" pads (one per natural harmonic) along the bottom.
// Valves are drawn on the instrument; hold them to lower the note (1st: -2, 2nd: -1, 3rd: -3, tuba 4th: -5 semitones).
export const BRASS_VIEW = '0 0 1000 820';
// Landscape phones: the picture shrinks and the pads / lanes move up beside it (see style.css).
export const BRASS_VIEW_LAND = { pads: '0 0 1000 540', lanes: '0 0 1000 640' };
export const LANDSCAPE = '(orientation: landscape) and (max-height: 540px)';
// Defined once, outside the (hidden) tabs, so every brass drawing can use them.
export const BRASS_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="b-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".35" stop-color="#f3c14a"/><stop offset=".7" stop-color="#c8901e"/><stop offset="1" stop-color="#8a5a0c"/></linearGradient>
  <radialGradient id="b-cap" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fffdf2"/><stop offset=".6" stop-color="#e9dfc4"/><stop offset="1" stop-color="#a8956a"/></radialGradient>
  <linearGradient id="b-silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset=".5" stop-color="#b9c0c8"/><stop offset="1" stop-color="#6f7984"/></linearGradient>
</defs></svg>`;
const tube = (d, w) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#5a3a06" stroke-width="${w + 6}"/><path d="${d}" stroke="#d9a531" stroke-width="${w}"/><path d="${d}" stroke="#ffe9a0" stroke-width="${Math.max(3, w * 0.3)}" opacity=".75"/></g>`;
const valve = (n, x, top, bottom) => `
  <rect x="${x}" y="${top}" width="56" height="${bottom - top}" rx="12" fill="url(#b-brass)" stroke="#5a3a06" stroke-width="4"/>
  <rect x="${x + 4}" y="${top + 16}" width="48" height="10" fill="#8a5a0c" opacity=".5"/><rect x="${x + 4}" y="${bottom - 26}" width="48" height="10" fill="#8a5a0c" opacity=".5"/>
  <g class="valve" data-v="${n}">
    <circle class="hit" cx="${x + 28}" cy="${top - 70}" r="64"/>
    <g class="vmove"><rect x="${x + 20}" y="${top - 60}" width="16" height="64" fill="url(#b-silver)"/>
    <ellipse cx="${x + 28}" cy="${top - 56}" rx="46" ry="16" fill="#8a7a55"/><ellipse cx="${x + 28}" cy="${top - 64}" rx="46" ry="16" fill="url(#b-cap)" stroke="#6b5a30" stroke-width="3"/>
    <text class="vlb" x="${x + 28}" y="${top - 62}">${n}</text></g>
  </g>`;
const pads = (notes) => notes.map((m, i) => {
  const w = 940 / notes.length;
  const x = 30 + i * w;
  return `<g class="bpad" data-p="${i}"><rect class="hit" x="${x}" y="580" width="${w}" height="210"/><rect class="pd" x="${x + 8}" y="600" width="${w - 16}" height="180" rx="28"/><text class="lb" x="${x + w / 2}" y="692" data-n="${m}"></text></g>`;
}).join('');

export function trumpetSVG(partials) {
  return `<svg class="art" viewBox="${BRASS_VIEW}">
  <text class="bnote" x="40" y="80"></text>
  <g class="b-art">
  ${tube('M360 300C290 300 270 440 360 440L620 440C710 440 710 300 620 300', 24)}
  ${tube('M616 350C700 350 700 400 616 400', 16)}
  <path d="M40 278L130 292L130 308L40 322Z" fill="url(#b-silver)" stroke="#5a5f66" stroke-width="3"/>
  ${tube('M130 300L400 300', 18)}
  ${tube('M616 250L800 250', 24)}
  <path d="M800 236C880 228 920 160 958 96L972 404C920 340 880 272 800 264Z" fill="url(#b-brass)" stroke="#5a3a06" stroke-width="5"/>
  <ellipse cx="966" cy="250" rx="20" ry="156" fill="#8a5a0c" stroke="#5a3a06" stroke-width="5"/>
  ${valve(1, 400, 220, 460)}${valve(2, 480, 220, 460)}${valve(3, 560, 220, 460)}
  </g>
  <g class="b-pads">${pads(partials)}</g>
</svg>`;
}

export function tubaSVG(partials) {
  return `<svg class="art" viewBox="${BRASS_VIEW}">
  <text class="bnote" x="40" y="80"></text>
  <g class="b-art">
  ${tube('M760 420C760 540 440 540 440 420L440 300', 70)}
  <path d="M560 60C640 110 690 200 700 420L820 420C830 200 880 110 960 60Z" fill="url(#b-brass)" stroke="#5a3a06" stroke-width="6"/>
  <ellipse cx="760" cy="60" rx="200" ry="34" fill="#8a5a0c" stroke="#5a3a06" stroke-width="6"/>
  <ellipse cx="760" cy="56" rx="170" ry="22" fill="#3a2404"/>
  ${tube('M440 300C440 250 400 250 360 250', 40)}
  ${tube('M60 330L120 330', 18)}
  <path d="M30 312L70 322L70 338L30 348Z" fill="url(#b-silver)" stroke="#5a5f66" stroke-width="3"/>
  ${valve(1, 120, 250, 470)}${valve(2, 196, 250, 470)}${valve(3, 272, 250, 470)}${valve(4, 348, 250, 470)}
  </g>
  <g class="b-pads">${pads(partials)}</g>
</svg>`;
}

// Trombone: bell section on top, the slide below it. Press in the lanes underneath: left-right is the
// slide (1st position at the left, 7th at the right). As on the real slide, each position is a little
// farther from the last (the tube grows by 2^(1/12) per semitone). The lane is the lip position (harmonic).
export const TRB = { x0: 160, x1: 960, y0: 380, lane: 84, travel: 330 };
const TRB_EXT = 2 ** (6 / 12) - 1;
/** Slide fraction (0 = 1st position, 1 = 7th) for a pitch drop in semitones, and back. */
export const trbFrac = (semis) => (2 ** (semis / 12) - 1) / TRB_EXT;
export const trbSemis = (frac) => 12 * Math.log2(1 + frac * TRB_EXT);
export function tromboneSVG(lanes) {
  const marks = Array.from({ length: 7 }, (_, k) => TRB.x0 + trbFrac(k) * (TRB.x1 - TRB.x0));
  return `<svg class="art" viewBox="${BRASS_VIEW}">
  <text class="bnote" x="40" y="80"></text>
  <g class="b-art">
  ${tube('M140 120C80 120 80 230 140 230', 20)}
  ${tube('M140 120L800 120', 20)}
  <path d="M800 108C880 100 912 52 944 16L956 224C912 188 880 140 800 132Z" fill="url(#b-brass)" stroke="#5a3a06" stroke-width="5"/>
  <ellipse cx="950" cy="120" rx="16" ry="104" fill="#8a5a0c" stroke="#5a3a06" stroke-width="5"/>
  <rect x="294" y="120" width="12" height="110" fill="url(#b-brass)"/>
  <path d="M30 274L100 286L100 298L30 310Z" fill="url(#b-silver)" stroke="#5a5f66" stroke-width="3"/>
  ${tube('M100 292L560 292', 12)}${tube('M140 230L560 230', 12)}
  <g class="tslide">
    ${tube('M380 230L600 230', 22)}${tube('M380 292L600 292', 22)}
    ${tube('M600 230C664 230 664 292 600 292', 22)}
    <rect x="392" y="222" width="18" height="80" rx="6" fill="url(#b-silver)" stroke="#5a5f66" stroke-width="3"/>
  </g>
  </g>
  <g class="b-lanes">
  ${lanes.map((m, i) => `<g class="lane" data-l="${i}"><rect x="40" y="${TRB.y0 + i * TRB.lane + 6}" width="940" height="${TRB.lane - 12}" rx="26"/><text class="lb" x="96" y="${TRB.y0 + i * TRB.lane + TRB.lane / 2}" data-n="${m}"></text></g>`).join('')}
  ${marks.map((x, k) => `<line class="tmark" x1="${x}" y1="${TRB.y0 + 10}" x2="${x}" y2="${TRB.y0 + lanes.length * TRB.lane - 10}"/><text class="tnum" x="${x}" y="${TRB.y0 - 14}">${k + 1}</text>`).join('')}
  <circle class="tghost" cx="${TRB.x0}" cy="${TRB.y0}" r="34"/>
  <circle class="tfinger" cx="${TRB.x0}" cy="${TRB.y0}" r="40"/>
  </g>
</svg>`;
}
