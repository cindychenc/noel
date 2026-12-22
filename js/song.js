// "We Wish You a Merry Christmas" in 3/4, transposed down a perfect fifth so
// that it fits the eight cookie pitches, C4 to C5.

export const FREQUENCIES = {
  C: 261.626, D: 293.665, E: 329.628, F: 349.228,
  G: 391.995, A: 440, Bb: 466.164, C5: 523.251,
};

// Each phrase: notes, then their lengths in beats.
const PHRASES = [
  ['C', [1]], // upbeat: "We"
  ['F F G F E', [1, .5, .5, .5, .5]], ['D D D', [1, 1, 1]],
  ['G G A G F', [1, .5, .5, .5, .5]], ['E C C', [1, 1, 1]],
  ['A A Bb A G', [1, .5, .5, .5, .5]], ['F D C C', [1, 1, .5, .5]],
  ['D G E', [1, 1, 1]], ['F C', [2, 1]],
  ['F F F', [1, 1, 1]], ['E E', [2, 1]], ['F E D', [1, 1, 1]], ['C G', [2, 1]],
  ['A G G F', [1, .5, .5, 1]], ['C5 C C C', [1, 1, .5, .5]],
  ['D G E', [1, 1, 1]], ['F', [2]], // followed by a one-beat rest
];

export const BEAT = 60 / 50;     // seconds per beat while playing
const FINALE_BEAT = 60 / 100;    // the finale runs at double speed
const HIT_WINDOW = .28;          // how early or late a tap can be, in seconds
export const PERFECT_WINDOW = .115;
const GAME_NOTES = 30;           // the challenge ends on the first "Year"

let beats = 0;
const melody = PHRASES.flatMap(([notes, lengths]) => notes.split(' ').map((note, i) => {
  const beat = beats;
  beats += lengths[i];
  return { note, beat };
}));

// Neighbouring notes must not share a tap window, so eighth notes get narrower ones.
export const gameSong = melody.slice(0, GAME_NOTES).map(({ note, beat }, i) => {
  const previous = melody[i - 1], next = melody[i + 1];
  return {
    note,
    time: beat * BEAT,
    before: Math.min(HIT_WINDOW, previous ? (beat - previous.beat) * BEAT * .49 : HIT_WINDOW),
    after: Math.min(HIT_WINDOW, (next.beat - beat) * BEAT * .49),
  };
});
export const gameEndTime = gameSong.at(-1).time + .5;

export const finaleSong = melody.map(({ note, beat }) => ({ note, time: beat * FINALE_BEAT }));
export const finaleLength = (beats + 1) * FINALE_BEAT;
