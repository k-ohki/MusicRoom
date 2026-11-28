// Song Mode library. Every melody is in the public domain (traditional tunes, or composers who
// died long enough ago). Notes are written as NAME+OCTAVE (C4 = middle C, sharps as C#4) with an
// optional :beats length (default 1). Most songs stay within C4–F5 on white notes, so they work on
// every Song Mode instrument; the few that need more are offered only where every note exists.

const SONG_LIST = [
  { ja: 'きらきら星', en: 'Twinkle, Twinkle, Little Star', bpm: 100,
    score: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
  { ja: 'かえるの合唱', en: 'The Frog Song', bpm: 110,
    score: 'C4 D4 E4 F4 E4 D4 C4:2 E4 F4 G4 A4 G4 F4 E4:2 C4:2 C4:2 C4:2 C4:2 C4:.5 C4:.5 D4:.5 D4:.5 E4:.5 E4:.5 F4:.5 F4:.5 E4 D4 C4:2' },
  { ja: 'メリーさんのひつじ', en: 'Mary Had a Little Lamb', bpm: 110,
    score: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 D4 D4 E4 D4 C4:4' },
  { ja: 'よろこびの歌', en: 'Ode to Joy', bpm: 110,
    score: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:.5 C4:2' },
  { ja: 'ちょうちょう', en: 'Lightly Row', bpm: 110,
    score: 'G4 E4 E4:2 F4 D4 D4:2 C4 D4 E4 F4 G4 G4 G4:2 G4 E4 E4:2 F4 D4 D4:2 C4 E4 G4 G4 E4 E4 E4:2 D4 D4 D4 D4 D4 E4 F4:2 E4 E4 E4 E4 E4 F4 G4:2 G4 E4 E4:2 F4 D4 D4:2 C4 E4 G4 G4 C4:4' },
  { ja: 'ロンドン橋', en: 'London Bridge', bpm: 110,
    score: 'G4:1.5 A4:.5 G4 F4 E4 F4 G4:2 D4 E4 F4:2 E4 F4 G4:2 G4:1.5 A4:.5 G4 F4 E4 F4 G4:2 D4:2 G4:2 E4 C4:3' },
  { ja: 'ホット・クロス・バンズ', en: 'Hot Cross Buns', bpm: 100,
    score: 'E4 D4 C4:2 E4 D4 C4:2 C4:.5 C4:.5 C4:.5 C4:.5 D4:.5 D4:.5 D4:.5 D4:.5 E4 D4 C4:2' },
  { ja: 'かねがなる', en: 'Frère Jacques', bpm: 110,
    score: 'G4 A4 B4 G4 G4 A4 B4 G4 B4 C5 D5:2 B4 C5 D5:2 D5:.75 E5:.25 D5:.5 C5:.5 B4 G4 D5:.75 E5:.25 D5:.5 C5:.5 B4 G4 G4 D4 G4:2 G4 D4 G4:2' },
  { ja: 'ロウ・ロウ・ロウ・ユア・ボート', en: 'Row, Row, Row Your Boat', bpm: 100,
    score: 'C4:1.5 C4:1.5 C4 D4:.5 E4:1.5 E4 D4:.5 E4 F4:.5 G4:3 C5:.5 C5:.5 C5:.5 G4:.5 G4:.5 G4:.5 E4:.5 E4:.5 E4:.5 C4:.5 C4:.5 C4:.5 G4 F4:.5 E4 D4:.5 C4:3' },
  { ja: 'ゆかいな牧場', en: 'Old MacDonald Had a Farm', bpm: 120,
    score: 'F4 F4 F4 C4 D4 D4 C4:2 A4 A4 G4 G4 F4:3 C4 F4 F4 F4 C4 D4 D4 C4:2 A4 A4 G4 G4 F4:3 C4:.5 C4:.5 F4 F4 F4:2 C4:.5 C4:.5 F4 F4 F4:2 F4:.5 F4:.5 F4 F4:.5 F4:.5 F4 F4:.5 F4:.5 F4:.5 F4:.5 F4 F4 F4 F4 F4 C4 D4 D4 C4:2 A4 A4 G4 G4 F4:4' },
  { ja: 'ジングルベル', en: 'Jingle Bells', bpm: 120,
    score: 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 E4 D4 D4 E4 D4:2 G4:2 E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5 G4 G4 F4 D4 C4:4' },
  { ja: 'きよしこの夜', en: 'Silent Night', bpm: 140,
    score: 'G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:.5 D4 C4:4' },
  { ja: '聖者の行進', en: 'When the Saints Go Marching In', bpm: 130,
    score: 'C4 E4 F4 G4:4 C4 E4 F4 G4:4 C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 E4 E4 D4 C4:3 C4 E4:2 G4:2 G4 F4:3 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4' },
  { ja: 'アメイジング・グレイス', en: 'Amazing Grace', bpm: 90,
    score: 'D4 G4:2 B4:.5 G4:.5 B4:2 A4 G4:2 E4 D4:2 D4 G4:2 B4:.5 G4:.5 B4:2 A4 D5:3 B4 D5:1.5 B4:.5 D5:.5 B4:.5 G4:2 D4 E4:1.5 G4:.5 G4:.5 E4:.5 D4:2 D4 G4:2 B4:.5 G4:.5 B4:2 A4 G4:3' },
  { ja: '蛍の光', en: 'Auld Lang Syne', bpm: 100,
    score: 'C4 F4:1.5 F4:.5 F4 A4 G4:1.5 F4:.5 G4 A4 F4:1.5 F4:.5 A4 C5 D5:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3 D5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 D5 C5:1.5 A4:.5 A4 C5 D5:3 F5 C5:1.5 A4:.5 A4 F4 G4:1.5 F4:.5 G4 A4 F4:1.5 D4:.5 D4 C4 F4:3' },
  { ja: 'ブラームスの子守歌', en: "Brahms' Lullaby", bpm: 110,
    score: 'E4:.5 E4:.5 G4:2 E4:.5 E4:.5 G4:2 E4:.5 G4:.5 C5 B4:1.5 A4:.5 A4 G4 D4:.5 E4:.5 F4 D4 D4:.5 E4:.5 F4:2 D4:.5 F4:.5 B4 A4 G4 B4 C5:2 C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4 G4 A4 G4:2 C4:.5 C4:.5 C5:2 A4:.5 F4:.5 G4:2 E4:.5 C4:.5 F4 E4 D4 C4:3' },
  { ja: 'ハッピーバースデー', en: 'Happy Birthday', bpm: 120,
    score: 'G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 G4:.75 G4:.25 G5 E5 C5 B4 A4:2 F5:.75 F5:.25 E5 C5 D5 C5:3' },
  { ja: 'さくらさくら', en: 'Sakura Sakura', bpm: 80,
    score: 'A5 A5 B5:2 A5 A5 B5:2 A5 B5 C6 B5 A5 B5:.5 A5:.5 F5:2 E5 C5 E5 F5 E5 E5:.5 C5:.5 B4:2 A5 B5 C6 B5 A5 B5:.5 A5:.5 F5:2 E5 C5 E5 F5 E5 E5:.5 C5:.5 B4:2 A5 A5 B5:2 A5 A5 B5:2 E5 F5 B5:.5 A5:.5 F5 E5:4' },
  { ja: 'メヌエット', en: 'Minuet in G', bpm: 120,
    score: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3' },
  { ja: 'エリーゼのために', en: 'Für Elise', bpm: 130,
    score: 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 G#4:.5 B4:.5 C5:1.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 C5:.5 B4:.5 A4:3' },
];

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "G4:1.5" -> [67, 1.5] */
function parse(score) {
  return score.trim().split(/\s+/).map((tok) => {
    const m = /^([A-G])(#?)(\d)(?::([\d.]+))?$/.exec(tok);
    if (!m) throw new Error(`Bad note "${tok}"`);
    return [12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] ? 1 : 0), m[4] ? Number(m[4]) : 1];
  });
}

export const SONGS = SONG_LIST.map((s) => {
  const parsed = parse(s.score);
  return { ...s, notes: parsed.map((n) => n[0]), beats: parsed.map((n) => n[1]) };
});
