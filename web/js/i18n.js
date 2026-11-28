// Localized strings. English is the base language; Japanese is the second.
const STRINGS = {
  en: {
    title: 'Music Room',
    lang_btn: '日本語',
    tab_piano: 'Piano', tab_xylo: 'Xylophone', tab_glock: 'Glockenspiel', tab_kalimba: 'Kalimba',
    tab_pan: 'Steel Pan', tab_oca: 'Ocarina', tab_vln: 'Violin', tab_tpt: 'Trumpet', tab_trb: 'Trombone', tab_tba: 'Tuba', tab_thr: 'Theremin', tab_wah: 'Ao Tone', tab_drum: 'Drums', tab_guitar: 'Guitar',
    lower: '◀ Lower', higher: 'Higher ▶', strum: 'Strum', capo: 'Capo', chord_add: '＋ Add to my chords', chord_remove: '− Remove from my chords', chord_edit: 'Reorder', chord_done: 'Done',
    key_width: 'Key width', auto: 'Auto', lock: 'Lock', locked: 'Locked',
    d_kick: 'Bass drum', d_snare: 'Snare', d_hat: 'Hi-hat', d_tom1: 'Tom 1', d_tom2: 'Tom 2', d_ftom: 'Floor tom', d_crash: 'Crash', d_ride: 'Ride',
    song_mode: 'Song Mode', pick_song: 'Choose a song', start: 'Start', restart: 'Restart', again: 'Play again',
    listen: 'Listen', prompt: 'Tap the glowing keys in order', next: 'Next', misses: 'Misses: {n}', done: 'You did it!',
    recorder: 'Recorder', rec: 'Record', overdub: 'Record a new track', stop: 'Stop', play: 'Play all', clear: 'Clear all',
    mute: 'Mute', del: 'Delete track', sec: '{s} s',
    save: 'Save', saved: 'Saved recordings', load: 'Load', del_rec: 'Delete recording', rec_name: 'Recording', tracks_n: '{n} tracks',
    r_saved: 'Saved “{name}”', r_loaded: 'Loaded “{name}”',
    r_on: 'Recording track {n}… {c} sounds', r_done: 'Track {n} saved ({s} s)', r_empty: 'Nothing recorded',
    r_play: 'Playing…', r_end: 'Finished', r_clear: 'All tracks cleared',
  },
  ja: {
    title: 'おんがくルーム',
    lang_btn: 'English',
    tab_piano: 'ピアノ', tab_xylo: '木琴', tab_glock: '鉄琴', tab_kalimba: 'カリンバ',
    tab_pan: 'スティールパン', tab_oca: 'オカリナ', tab_vln: 'バイオリン', tab_tpt: 'トランペット', tab_trb: 'トロンボーン', tab_tba: 'チューバ', tab_thr: 'テルミン', tab_wah: 'アオトーン', tab_drum: 'ドラム', tab_guitar: 'ギター',
    lower: '◀ 低い音へ', higher: '高い音へ ▶', strum: 'ジャーン', capo: 'カポ', chord_add: '＋ マイコードに追加', chord_remove: '− マイコードから外す', chord_edit: '並べ替え', chord_done: '完了',
    key_width: '鍵盤の幅', auto: '自動', lock: '固定する', locked: '固定中',
    d_kick: 'バスドラム', d_snare: 'スネア', d_hat: 'ハイハット', d_tom1: 'タム1', d_tom2: 'タム2', d_ftom: 'フロアタム', d_crash: 'クラッシュ', d_ride: 'ライド',
    song_mode: 'お手本モード', pick_song: '曲をえらぶ', start: 'スタート', restart: '最初から', again: 'もう一度',
    listen: 'お手本を聴く', prompt: '光る鍵盤を順番にタップしよう', next: 'つぎは', misses: 'ミス {n}', done: 'できた！',
    recorder: '録音', rec: '録音する', overdub: '重ねて録音', stop: '止める', play: '全部再生', clear: '全部けす',
    mute: 'ミュート', del: 'トラックを削除', sec: '{s}秒',
    save: '保存', saved: '保存した録音', load: '読み込む', del_rec: '録音を削除', rec_name: '録音', tracks_n: '{n}トラック',
    r_saved: '「{name}」を保存しました', r_loaded: '「{name}」を読み込みました',
    r_on: 'トラック{n}を録音中… {c}音', r_done: 'トラック{n}を保存しました（{s}秒）', r_empty: '何も録音されませんでした',
    r_play: '再生中…', r_end: '再生おわり', r_clear: '全部けしました',
  },
};

const NOTE_NAMES = {
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
  ja: ['ド', 'ド♯', 'レ', 'レ♯', 'ミ', 'ファ', 'ファ♯', 'ソ', 'ソ♯', 'ラ', 'ラ♯', 'シ'],
};

const STORAGE_KEY = 'musicroom.lang';
const listeners = [];

function detect() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && STRINGS[saved]) return saved;
  } catch { /* storage unavailable */ }
  // A page can pick its own default with <html data-lang="ja">; otherwise follow the device.
  const forced = document.documentElement.dataset.lang;
  if (forced && STRINGS[forced]) return forced;
  const langs = navigator.languages || [navigator.language || 'en'];
  return langs.some((l) => /^ja\b/i.test(l)) ? 'ja' : 'en';
}

let lang = detect();

export const getLang = () => lang;

export function setLang(next) {
  if (!STRINGS[next] || next === lang) return;
  lang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  listeners.forEach((fn) => fn(lang));
}

export const onLangChange = (fn) => listeners.push(fn);

export function t(key, vars = {}) {
  const s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** Note name for a MIDI number. withOctave adds the scientific octave (C4 = middle C). */
export function noteName(midi, withOctave = false) {
  const name = NOTE_NAMES[lang][midi % 12];
  return withOctave ? name + (Math.floor(midi / 12) - 1) : name;
}

export const isNatural = (midi) => ![1, 3, 6, 8, 10].includes(midi % 12);
