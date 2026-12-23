// Game flow: gift → opening → packing → ready → playing → result, then packing again.
import { LEVELS, PERFECT_WINDOW } from './song.js';
import * as audio from './audio.js';
import * as effects from './effects.js';
import { FallingCookie, bounce, buildTin, forgetMeasurements, glideTin, keyByNote, measure, setAnticipation, showHint, tuneTin } from './tin.js';

const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const COUNT_IN = 3;          // seconds before the first cookie starts to fall
const ANTICIPATION = .42;    // how long before landing its match starts to swell
const UNWRAP_MS = 850;
const CLEAR_MS = 240;       // how long the old cookies take to fade before a new level
const PACK_MS = 180 + 7 * 108 + 760 + 40; // matches pack-cookie in style.css

const stage = () => document.body.dataset.stage;
const announce = text => { $('status').textContent = text; };

function setStage(next) {
  glideTin(() => {
    document.body.dataset.stage = next;
    $('keys').inert = !['ready', 'playing', 'result'].includes(next);
  });
}

// ---- Arriving ----

/** Drop the tin in once its artwork is ready, or after a moment on a slow connection. */
async function arrive() {
  const artwork = ['tin', 'cookies', 'ribbon-bands', 'ribbon-bow', 'lace-soft'].map(name => {
    const image = new Image();
    image.src = `assets/${name}.webp`;
    return image.decode();
  });
  await Promise.race([
    Promise.allSettled([...artwork, document.fonts.load('16px "Jingle Ink"')]),
    new Promise(resolve => setTimeout(resolve, 4000)),
  ]);
  await new Promise(resolve => setTimeout(resolve, 350)); // time to draw everything once, see .arrived in style.css
  document.body.classList.add('arrived');
}

/** Fetch the cookies of the later levels early, so they are there when the level changes. */
const laterCookies = [];
function loadLaterCookies() {
  for (const name of ['cookie-dog', 'cookie-cat-dog']) {
    const image = new Image();
    image.src = `assets/${name}.webp`;
    image.decode().catch(() => {}); // style.css asks for it again when it is needed
    laterCookies.push(image); // kept, so the browser keeps it ready
  }
}

// ---- Opening the gift ----

let openTimer = 0;

function openGift() {
  if (stage() !== 'gift') return;
  audio.unlock();
  setStage('opening');
  openTimer = setTimeout(reducedMotion.matches ? showReady : packTin, reducedMotion.matches ? 220 : UNWRAP_MS);
}

function packTin() {
  setStage('packing');
  openTimer = setTimeout(showReady, PACK_MS);
}

/** Clear the tin, then drop in fresh cookies for a level. */
let clearing = false;
function repackTin(next) {
  if (clearing) return;
  stopFinale();
  if (reducedMotion.matches) {
    chooseLevel(next);
    showReady();
    return;
  }
  clearing = true;
  const fades = [...keyByNote.values()].map(({ el }) => el.animate({ opacity: [1, 0] }, { duration: CLEAR_MS, fill: 'forwards' }));
  setTimeout(() => {
    clearing = false;
    chooseLevel(next);
    packTin();
    for (const fade of fades) fade.cancel();
  }, CLEAR_MS);
}

function showReady() {
  clearTimeout(openTimer);
  stopFinale();
  stopGame();
  setStage('ready');
}

// ---- Levels ----

// What the card says before each level: a title, then the lines under it.
const CARDS = [
  ['Baked some cookies for you', 'Turn on your sound.', 'Tap to pack the cookie when it drops.'],
  ['Joy to the World', 'This one uses every cookie.', 'Watch for the quick little runs.'],
  ['Jingle Bell Rock', 'The last one has harmony.', 'Tap glowing cookies two at a time.'],
];
const BAR_COLORS = ['#8b906a', '#365a2e', '#961f1f']; // for the browser's own bars, to match style.css
let level = LEVELS[0];
const levelAfter = current => LEVELS[LEVELS.indexOf(current) + 1]; // undefined after the last one

function chooseLevel(next) {
  level = next;
  tuneTin(level);
  document.body.dataset.level = LEVELS.indexOf(level) + 1; // style.css gives each level its backdrop
  document.querySelector('meta[name="theme-color"]').content = BAR_COLORS[LEVELS.indexOf(level)];
  const [title, ...lines] = CARDS[LEVELS.indexOf(level)];
  $('soundHint').textContent = title;
  $('feedback').innerHTML = lines.join('<br>');
  $('otherLevel').hidden = !levelAfter(level); // the last level only offers Play again
  $('otherLevel').textContent = `Play level ${LEVELS.indexOf(level) + 2}`;
}

// ---- Playing ----

let game = null;

function startGame(event) {
  audio.unlock();
  stopGame();
  setStage('playing');
  if (event.detail === 0) $('restart').focus({ preventScroll: true }); // started from the keyboard
  const countdownEnd = performance.now() + COUNT_IN * 1000;
  game = {
    countdownEnd,
    // Song time zero: the first cookie lands one full fall after the count-in.
    start: countdownEnd + measure().slots.get(level.gameSong[0].note).lead * 1000,
    next: 0,          // the first note not settled yet
    settled: new Set(), // song indexes already hit or missed; a pair can settle in either order
    spawned: 0,
    falling: new Map(), // song index → FallingCookie
    hits: 0,
    streak: 0,
    count: 0,
    beat: -1,
    pausedAt: null,
    frame: requestAnimationFrame(playFrame),
  };
}

function stopGame() {
  $('countdown').hidden = true;
  if (!game) return;
  cancelAnimationFrame(game.frame);
  for (const cookie of game.falling.values()) cookie.remove();
  for (const note of keyByNote.keys()) setAnticipation(note, false, false);
  game = null;
}

function playFrame(now) {
  if (now < game.countdownEnd) countIn(now);
  else advance((now - game.start) / 1000);
  if (game) game.frame = requestAnimationFrame(playFrame);
}

function countIn(now) {
  const count = Math.max(1, Math.min(COUNT_IN, Math.ceil((game.countdownEnd - now) / 1000)));
  if (count === game.count) return;
  game.count = count;
  $('countdown').hidden = false;
  $('countdownNumber').textContent = count;
  audio.play(count === 1 ? 'accent' : 'tick');
}

function advance(elapsed) {
  if (!$('countdown').hidden) {
    $('countdown').hidden = true;
    tell(level.gameSong[0].note, 'Tap when it lands', 'cue');
  }

  const beat = Math.floor(elapsed / level.beat);
  if (beat >= 0 && beat !== game.beat) {
    game.beat = beat;
    audio.play((beat - level.upbeat) % level.meter === 0 ? 'accent' : 'tick');
  }

  const missed = settleExpired(elapsed);
  if (missed) tell(missed.note, 'Missed a beat', 'error');

  const { slots } = measure();
  for (let i = game.spawned; i < level.gameSong.length; i++) {
    const n = level.gameSong[i];
    // Lanes differ in length, so a later note can start falling before an earlier one.
    if (!game.settled.has(i) && !game.falling.has(i) && elapsed >= n.time - slots.get(n.note).lead) game.falling.set(i, new FallingCookie(n, elapsed, i));
    if (n.time - elapsed > 3) break;
  }
  while (game.spawned < level.gameSong.length && (game.falling.has(game.spawned) || game.settled.has(game.spawned))) game.spawned++;

  updateAnticipation(elapsed);
  if (game.next === level.gameSong.length && elapsed >= level.gameEndTime) finishGame();
}

function updateAnticipation(elapsed) {
  const soon = new Set(), ready = new Set();
  for (let i = game.next; i < level.gameSong.length && level.gameSong[i].time - elapsed <= ANTICIPATION; i++) {
    if (game.settled.has(i)) continue;
    soon.add(level.gameSong[i].note);
    if (level.gameSong[i].time - elapsed <= level.gameSong[i].before) ready.add(level.gameSong[i].note);
  }
  for (const note of keyByNote.keys()) setAnticipation(note, soon.has(note), ready.has(note));
}

/** Count every note whose time has passed as missed. Returns the last one. */
function settleExpired(elapsed) {
  let expired = null;
  while (game.next < level.gameSong.length && elapsed > level.gameSong[game.next].time + level.gameSong[game.next].after) {
    expired = level.gameSong[game.next];
    settle(game.next, 'miss');
  }
  return expired;
}

/** @param {'perfect' | 'good' | 'miss'} result */
function settle(index, result) {
  game.settled.add(index);
  while (game.settled.has(game.next)) game.next++;
  const { note } = level.gameSong[index];
  const { slots, tin } = measure();
  const cookie = game.falling.get(index);
  game.falling.delete(index);
  cookie?.land(result !== 'miss');
  effects.landingBurst(slots.get(note), result);
  if (result === 'miss') {
    game.streak = 0;
    return;
  }
  game.hits++;
  game.streak++;
  bounce(keyByNote.get(note), 'match');
  if (game.streak % 5 === 0) effects.streakSparkles(tin);
}

function tell(note, text, kind) {
  announce(text);
  showHint(note, text, kind);
}

/** The song indexes still waiting to be tapped at the next moment: one note, or a pair. */
function waitingNotes() {
  const { time } = level.gameSong[game.next];
  const waiting = [];
  for (let i = game.next; level.gameSong[i]?.time === time; i++) if (!game.settled.has(i)) waiting.push(i);
  return waiting;
}

/** Which of these notes a tap was meant for: its own, or else the closest one. */
function aimedAt(key, waiting) {
  const { slots } = measure();
  const tapped = slots.get(key.note);
  const distance = i => {
    const slot = slots.get(level.gameSong[i].note);
    return Math.hypot(slot.x - tapped.x, slot.y - tapped.y);
  };
  return waiting.reduce((best, i) => (distance(i) < distance(best) ? i : best));
}

function press(key, time = performance.now()) {
  if (stage() !== 'ready' && stage() !== 'playing') return;
  if (audio.isSilent()) audio.unlock();
  effects.tapCrumbs(measure().slots.get(key.note), key.type);

  const elapsed = game && time >= game.countdownEnd ? (time - game.start) / 1000 : null;
  if (elapsed !== null) settleExpired(elapsed);
  if (elapsed === null || game.next === level.gameSong.length) { // free play before the song, in the count-in, or after the last note
    audio.play(key.sound);
    bounce(key, 'tap');
    return;
  }

  const index = aimedAt(key, waitingNotes());
  const target = level.gameSong[index];
  const error = elapsed - target.time;
  const early = error < -target.before;
  // Tapping one half of a pair twice should not cost the other half.
  const again = level.gameSong.some((n, i) => n.time === target.time && n.note === key.note && game.settled.has(i));
  if (again) {
    audio.play(key.sound);
    bounce(key, 'tap');
    return;
  }
  if (early || key.note !== target.note) {
    audio.play(key.sound);
    bounce(key, 'tap');
    if (!early) settle(index, 'miss');
    tell(key.note, early ? 'Too early!' : 'Wrong cookie!', 'error');
    return;
  }
  const perfect = Math.abs(error) <= PERFECT_WINDOW;
  audio.play(key.sound, { pop: true });
  settle(index, perfect ? 'perfect' : 'good');
  game.pairHits = target.paired && game.pairTime === target.time ? game.pairHits + 1 : 1;
  game.pairTime = target.time;
  tell(key.note, game.pairHits === 2 ? 'In harmony!' : perfect ? 'Perfect!' : 'Nice timing!', 'success');
}

function finishGame() {
  const { hits } = game;
  const percent = Math.round(hits / level.gameSong.length * 100);
  stopGame();
  $('resultScore').textContent = `Your cookie score: ${percent}%`;
  $('resultScore').setAttribute('aria-label', `Your cookie score: ${percent} percent, ${hits} of ${level.gameSong.length} notes matched`);
  setStage('result');
  startFinale();
}

// ---- Finale: the cookies perform the whole song on repeat ----

let finale = null;

function startFinale() {
  finale = { start: performance.now() + 100, next: 0, pausedAt: null, frame: requestAnimationFrame(finaleFrame) };
  announce(`The cookies are performing ${level.title}.`);
  effects.startSnow();
  effects.holidayBurst(measure().tin);
}

function stopFinale() {
  audio.hush();
  effects.clearEffects();
  if (finale) cancelAnimationFrame(finale.frame);
  finale = null;
}

function finaleFrame(now) {
  const elapsed = (now - finale.start) / 1000;
  while (finale.next < level.finaleSong.length && elapsed >= level.finaleSong[finale.next].time) {
    const { note } = level.finaleSong[finale.next++];
    const key = keyByNote.get(note);
    audio.play(key.sound);
    bounce(key, 'perform');
  }
  if (elapsed >= level.finaleLength) {
    finale.start += level.finaleLength * 1000;
    finale.next = 0;
  }
  finale.frame = requestAnimationFrame(finaleFrame);
}

// ---- Leaving and returning to the page ----

function pause() {
  audio.hush();
  if (stage() === 'opening' || stage() === 'packing') showReady();
  for (const run of [game, finale]) {
    if (!run || run.pausedAt !== null) continue;
    run.pausedAt = performance.now();
    cancelAnimationFrame(run.frame);
  }
  game?.falling.forEach(cookie => cookie.pause());
}

function resume() {
  audio.wake();
  for (const [run, step] of [[game, playFrame], [finale, finaleFrame]]) {
    if (!run || run.pausedAt === null) continue;
    const away = performance.now() - run.pausedAt;
    run.start += away;
    if (run.countdownEnd) run.countdownEnd += away;
    run.pausedAt = null;
    run.frame = requestAnimationFrame(step);
  }
  game?.falling.forEach(cookie => cookie.resume());
}

function layoutChanged() {
  forgetMeasurements();
  effects.resize();
  if (!game) return;
  const elapsed = ((game.pausedAt ?? performance.now()) - game.start) / 1000;
  game.falling.forEach(cookie => {
    cookie.fall(elapsed);
    if (game.pausedAt !== null) cookie.pause();
  });
}

// ---- Wiring ----

buildTin(press);
chooseLevel(LEVELS[0]);
effects.followTin(() => (stage() === 'result' ? null : measure().tin));
arrive().then(() => { audio.prepare(); loadLaterCookies(); }); // synthesising sound first could make the drop stutter

$('giftStart').addEventListener('click', openGift);
$('start').addEventListener('click', startGame);
$('restart').addEventListener('click', startGame);
$('again').addEventListener('click', () => repackTin(level));
$('otherLevel').addEventListener('click', () => repackTin(levelAfter(level)));

// Letter keys play their notes. Shift+C is the higher C.
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const letter = event.key.toUpperCase();
  const key = keyByNote.get(letter === 'B' ? 'Bb' : letter === 'C' && event.shiftKey ? 'C5' : letter);
  if (!key) return;
  event.preventDefault();
  press(key);
});

// iOS can suspend sound at any time, and only a tap may bring it back. Any tap will do,
// because there may be no button to press, for example during the finale.
document.addEventListener('pointerup', () => {
  if (stage() !== 'gift' && audio.isSilent()) audio.unlock();
}, { passive: true });

document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
window.addEventListener('pageshow', audio.wake);
window.addEventListener('resize', layoutChanged);
window.addEventListener('scroll', forgetMeasurements, { passive: true });
