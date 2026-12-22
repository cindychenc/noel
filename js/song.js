// The three songs and their timing rules. They all fit the eight cookies, C4 to C5.

export const FREQUENCIES = {
  C: 261.626, D: 293.665, E: 329.628, F: 349.228,
  G: 391.995, A: 440, Bb: 466.164, B: 493.883, C5: 523.251,
};

// Each phrase: notes, then their lengths in beats. Notes joined by + are tapped
// together, with the melody last (old iPhones can only sound the last one).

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

// "Good King Wenceslas" in 4/4, in F major, with harmony below some of the melody.
// It starts plain, and the pairs get closer together towards the end.
const GOOD_KING_WENCESLAS = [
  ['F F F G', [1, 1, 1, 1]], ['F F C', [1, 1, 2]], ['D C D E', [1, 1, 1, 1]], ['F C+F', [2, 2]],
  ['C+F F F G', [1, 1, 1, 1]], ['F F C', [1, 1, 2]], ['D C D E', [1, 1, 1, 1]], ['C+F C+F', [2, 2]],
  ['F+C5 Bb F+A G', [1, 1, 1, 1]], ['F+A E+G F', [1, 1, 2]], ['D C D E', [1, 1, 1, 1]], ['C+F C+F', [2, 2]],
  ['C C D E', [1, 1, 1, 1]], ['F F E+G', [1, 1, 2]],
  ['F+C5 D+Bb F+A E+G', [1, 1, 1, 1]], ['C+F D+Bb', [2, 2]], ['C+F', [4]],
];

const HIT_WINDOW = .28;          // how early or late a tap can be, in seconds
export const PERFECT_WINDOW = .115;

/**
 * @param beat       seconds per beat while playing
 * @param finaleBeat seconds per beat when the cookies perform it at the end
 * @param meter      beats per bar, for the accented tick
 * @param upbeat     beats before the first full bar
 * @param gameNotes  how many moments of the song the challenge uses; all of them if left out
 * @param tuning     cookies that play a different pitch in this level: { cookie: pitch }
 * @param rest       beats of silence before the finale repeats
 */
function createLevel({ title, phrases, beat, finaleBeat, meter, upbeat = 0, gameNotes, rest = 0, tuning = {} }) {
  let beats = 0;
  // One moment is a single note, or a pair to tap together.
  const moments = phrases.flatMap(([notes, lengths]) => notes.split(' ').map((names, i) => {
    const at = beats;
    beats += lengths[i];
    return { notes: names.split('+'), at };
  }));

  // Neighbouring moments must not share a tap window, so quick notes get narrower ones.
  const reach = (a, b) => (a && b ? Math.min(HIT_WINDOW, (b.at - a.at) * beat * .49) : HIT_WINDOW);
  const gameSong = moments.slice(0, gameNotes).flatMap((moment, i) => moment.notes.map(note => ({
    note,
    time: moment.at * beat,
    before: reach(moments[i - 1], moment),
    after: reach(moment, moments[i + 1]),
    paired: moment.notes.length > 1,
  })));

  // The shortest time between two cookies in the same lane, which sets how fast they fall.
  const lastTime = {};
  let laneGap = Infinity;
  for (const { note, time } of gameSong) {
    laneGap = Math.min(laneGap, time - (lastTime[note] ?? -Infinity));
    lastTime[note] = time;
  }

  return {
    title, beat, meter, upbeat, tuning, gameSong, laneGap,
    gameEndTime: gameSong.at(-1).time + .5,
    finaleSong: moments.flatMap(({ notes, at }) => notes.map(note => ({ note, time: at * finaleBeat }))),
    finaleLength: (beats + rest) * finaleBeat,
  };
}

export const LEVELS = [
  // The challenge ends on the first "Year".
  createLevel({ title: 'We Wish You a Merry Christmas', phrases: MERRY_CHRISTMAS, beat: 60 / 50, finaleBeat: 60 / 100, meter: 3, upbeat: 1, gameNotes: 30, rest: 1 }),
  createLevel({ title: 'Joy to the World', phrases: JOY_TO_THE_WORLD, beat: 60 / 54, finaleBeat: 60 / 92, meter: 2, rest: 2, tuning: { Bb: 'B' } }),
  createLevel({ title: 'Good King Wenceslas', phrases: GOOD_KING_WENCESLAS, beat: 60 / 112, finaleBeat: 60 / 132, meter: 4 }),
];
