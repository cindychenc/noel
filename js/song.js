// The two songs and their timing rules. Both fit the eight cookies, C4 to C5.

export const FREQUENCIES = {
  C: 261.626, D: 293.665, E: 329.628, F: 349.228,
  G: 391.995, A: 440, Bb: 466.164, B: 493.883, C5: 523.251,
};

// Each phrase: notes, then their lengths in beats.

// "We Wish You a Merry Christmas" in 3/4, transposed down a perfect fifth.
const MERRY_CHRISTMAS = [
  ['C', [1]], // upbeat: "We"
  ['F F G F E', [1, .5, .5, .5, .5]], ['D D D', [1, 1, 1]],
  ['G G A G F', [1, .5, .5, .5, .5]], ['E C C', [1, 1, 1]],
  ['A A Bb A G', [1, .5, .5, .5, .5]], ['F D C C', [1, 1, .5, .5]],
  ['D G E', [1, 1, 1]], ['F C', [2, 1]],
  ['F F F', [1, 1, 1]], ['E E', [2, 1]], ['F E D', [1, 1, 1]], ['C G', [2, 1]],
  ['A G G F', [1, .5, .5, 1]], ['C5 C C C', [1, 1, .5, .5]],
  ['D G E', [1, 1, 1]], ['F', [2]], // followed by a one-beat rest
];

// "Joy to the World" in 2/4, in C major. It needs a B natural, so in this level
// the Bb cookie sounds as B (see `tuning` below).
const JOY_TO_THE_WORLD = [
  ['C5 Bb A', [1, .75, .25]], ['G F', [1.5, .5]], ['E D', [1, 1]],
  ['C G', [1.5, .5]], ['A A', [1.5, .5]], ['Bb Bb', [1.5, .5]], ['C5 C5', [1.5, .5]],
  ['C5 Bb A G', [.5, .5, .5, .5]], ['G F E C5', [.75, .25, .5, .5]],
  ['C5 Bb A G', [.5, .5, .5, .5]], ['G F E E', [.75, .25, .5, .5]],
  ['E E E E F', [.5, .5, .5, .25, .25]], ['G F E', [1.5, .25, .25]],
  ['D D D D E', [.5, .5, .5, .25, .25]], ['F E D', [1.5, .25, .25]],
  ['C C5 A', [.5, 1, .5]], ['G F E F', [.75, .25, .5, .5]],
  ['E D', [1, 1]], ['C', [2]], // followed by a two-beat rest
];

const HIT_WINDOW = .28;          // how early or late a tap can be, in seconds
export const PERFECT_WINDOW = .115;

/**
 * @param beat       seconds per beat while playing
 * @param finaleBeat seconds per beat when the cookies perform it at the end
 * @param meter      beats per bar, for the accented tick
 * @param upbeat     beats before the first full bar
 * @param gameNotes  how many notes the challenge uses; all of them if left out
 * @param tuning     cookies that play a different pitch in this level: { cookie: pitch }
 * @param rest       beats of silence before the finale repeats
 */
function createLevel({ title, phrases, beat, finaleBeat, meter, upbeat = 0, gameNotes, rest = 0, tuning = {} }) {
  let beats = 0;
  const melody = phrases.flatMap(([notes, lengths]) => notes.split(' ').map((note, i) => {
    const at = beats;
    beats += lengths[i];
    return { note, at };
  }));

  // Neighbouring notes must not share a tap window, so quick notes get narrower ones.
  const reach = (a, b) => (a && b ? Math.min(HIT_WINDOW, (b.at - a.at) * beat * .49) : HIT_WINDOW);
  const gameSong = melody.slice(0, gameNotes).map((n, i) => ({
    note: n.note,
    time: n.at * beat,
    before: reach(melody[i - 1], n),
    after: reach(n, melody[i + 1]),
  }));

  return {
    title, beat, meter, upbeat, tuning, gameSong,
    gameEndTime: gameSong.at(-1).time + .5,
    finaleSong: melody.map(({ note, at }) => ({ note, time: at * finaleBeat })),
    finaleLength: (beats + rest) * finaleBeat,
  };
}

export const LEVELS = [
  // The challenge ends on the first "Year".
  createLevel({ title: 'We Wish You a Merry Christmas', phrases: MERRY_CHRISTMAS, beat: 60 / 50, finaleBeat: 60 / 100, meter: 3, upbeat: 1, gameNotes: 30, rest: 1 }),
  createLevel({ title: 'Joy to the World', phrases: JOY_TO_THE_WORLD, beat: 60 / 54, finaleBeat: 60 / 92, meter: 2, rest: 2, tuning: { Bb: 'B' } }),
];
