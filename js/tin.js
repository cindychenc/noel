// The tin of cookies: builds the eight cookie keys, measures where they sit,
// and plays their bounces and landings.

// Position and size are in thousandths of the packing area. `cell` is the
// cookie's rectangle in assets/cookies.webp, and `fit` is how far the artwork
// extends past its key.
const COOKIES = [
  { note: 'C5', type: 'jam', name: 'Jam flower cookie', box: [192, 55, 320, 320], cell: [372, 462, 362, 354], fit: 1.039 },
  { note: 'A', type: 'crosshatch', name: 'Crosshatch butter cookie', box: [65, 528, 290, 290], cell: [738, 462, 330, 322], fit: 1.044 },
  { note: 'F', type: 'palmier', name: 'Palmier cookie', box: [535, 611, 325, 325], cell: [770, 0, 368, 360], fit: 1.037 },
  { note: 'Bb', type: 'almond', name: 'Almond cookie', box: [50, 301, 244, 244], cell: [306, 826, 290, 278], fit: 1.089 },
  { note: 'D', type: 'house', name: 'Florentine house cookie', box: [531, 76, 280, 280], cell: [0, 462, 368, 360], fit: 1.204, angle: -7 },
  { note: 'E', type: 'biscotti', name: 'Biscotti', box: [751, 282, 180, 400], cell: [0, 0, 196, 458], fit: 1.05, angle: 6 },
  { note: 'C', type: 'cat', name: 'Christmas cat cookie', box: [255, 322, 486, 324], cell: [200, 0, 566, 372], fit: 1.069 },
  { note: 'G', type: 'chocolate', name: 'Chocolate cookie', box: [283, 695, 260, 260], cell: [0, 826, 302, 300], fit: 1.066 },
];
const ATLAS = [1190, 1126];
const SPOKEN = { C: 'lower C', C5: 'higher C', Bb: 'B-flat' };
const FALL_SECONDS = 1.95;
const FALL_SCALE = .8; // falling cookies are a bit smaller than the ones in the tin

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const instrument = document.getElementById('instrument');
const tin = document.getElementById('photo');
const keys = document.getElementById('keys');

/** @type {Map<string, object>} note name → key, in tin order */
export const keyByNote = new Map();

function createArt({ type, cell: [x, y, w, h], fit }, boxW, boxH) {
  const art = document.createElement('span');
  art.className = 'art';
  art.dataset.type = type; // style.css swaps the cat's picture in levels 2 and 3
  const scale = Math.min(boxW / w, boxH / h) * fit;
  const width = w * scale / boxW * 100, height = h * scale / boxH * 100;
  Object.assign(art.style, {
    width: `${width}%`, height: `${height}%`,
    left: `${(100 - width) / 2}%`, top: `${(100 - height) / 2}%`,
  });
  art.style.setProperty('--sheet-size', `${ATLAS[0] / w * 100}% ${ATLAS[1] / h * 100}%`);
  art.style.setProperty('--sheet-position', `${x / (ATLAS[0] - w) * 100}% ${y / (ATLAS[1] - h) * 100}%`);
  return art;
}

/** Build the keys. `onPress(key, time)` runs on every tap, click or Enter. */
export function buildTin(onPress) {
  for (const cookie of COOKIES) {
    const { note, type, box: [x, y, w, h], angle = 0 } = cookie;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cookie';
    el.dataset.note = note;
    el.dataset.type = type;
    Object.assign(el.style, { left: `${x / 10}%`, top: `${y / 10}%`, width: `${w / 10}%`, height: `${h / 10}%`, rotate: `${angle}deg` });

    const art = createArt(cookie, w, h);
    const spark = document.createElement('span');
    spark.className = 'music-spark';
    spark.textContent = '♪';
    spark.ariaHidden = 'true';
    el.append(art, spark);
    keys.append(el);

    const key = { note, sound: note, type, angle, cookie, el, art, spark, bounces: 0 };
    keyByNote.set(note, key);

    // Pointer-down answers a finger immediately. Click is left for keyboards and screen readers.
    el.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (event.pointerType !== 'mouse') event.preventDefault();
      const now = performance.now();
      onPress(key, Math.abs(now - event.timeStamp) < 1000 ? event.timeStamp : now);
    });
    el.addEventListener('click', event => { if (event.detail === 0) onPress(key, performance.now()); });
  }
  // The tin is packed from the bottom row up.
  [...keyByNote.values()]
    .sort((a, b) => b.cookie.box[1] - a.cookie.box[1])
    .forEach((key, i) => key.el.style.setProperty('--pack-order', i));
}

// ---- Measuring ----

let measured = null;
let laneGap = .6; // shortest time between two cookies in one lane, in seconds
export function forgetMeasurements() { measured = null; }

/** Set up the cookies for a level: their pitches, names, and how fast they fall. */
export function tuneTin(level) {
  for (const key of keyByNote.values()) {
    key.sound = level.tuning[key.note] ?? key.note;
    key.el.setAttribute('aria-label', `${level.names[key.note] ?? key.cookie.name}, note ${SPOKEN[key.sound] ?? key.sound}`);
  }
  laneGap = level.laneGap; // faster songs need faster falls, to keep repeated cookies in one lane apart
  forgetMeasurements();
}

/** Where each cookie is on screen. Read once and reused until the layout changes. */
export function measure() {
  if (measured) return measured;
  const frame = tin.getBoundingClientRect();
  const area = { left: frame.left + keys.offsetLeft * frame.width / tin.offsetWidth, top: frame.top + keys.offsetTop * frame.height / tin.offsetHeight };
  const unitX = keys.offsetWidth * frame.width / tin.offsetWidth / 1000;
  const unitY = keys.offsetHeight * frame.height / tin.offsetHeight / 1000;
  const slots = new Map();
  for (const { note, cookie: { box: [x, y, w, h] } } of keyByNote.values()) {
    const width = w * unitX, height = h * unitY;
    const centerY = area.top + y * unitY + height / 2;
    const size = Math.max(54, Math.min(158, Math.min(width, height) * 1.02)); // for the crumbs and sparkles
    const fallHeight = height * FALL_SCALE;
    // A little faster in the shortest lanes, to keep neighbouring large cookies apart.
    const lead = Math.min(FALL_SECONDS, Math.max(1.18, (centerY + fallHeight / 2) * laneGap / (fallHeight * .8)));
    slots.set(note, { x: area.left + x * unitX + width / 2, y: centerY, width, height, size, fallWidth: width * FALL_SCALE, fallHeight, lead });
  }
  measured = { slots, tin: { x: frame.left + frame.width / 2, y: frame.top + frame.height / 2, width: frame.width, height: frame.height } };
  return measured;
}

// ---- Bounces ----
// These run through the Web Animations API on transform and opacity only, so
// the browser can play them on the GPU and a repeat needs no class juggling.

const at = (offset, y, scaleX = 1, scaleY = scaleX) => ({ offset, transform: `translateY(${y}%) scale(${scaleX},${scaleY})` });
const hop = [at(0, 0), at(.25, -16, 1.13, .96), at(.49, -3, .99, 1.07), at(.7, 1, 1.03, .97), at(1, 0)];
const dance = [at(0, 0), at(.2, -5, 1.06, .96), at(.42, -10, .98, 1.08), at(.65, -1, 1.03, .98), at(1, 0)];
const squash = [at(0, 0), at(.18, 8, 1.1, .86), at(.4, -11, .96, 1.11), at(.64, 2, 1.04, .97), at(1, 0)];
const BOUNCES = {
  tap: { frames: [at(0, 0, .93, .91), at(.54, -4, 1.045, 1.02), at(1, 0)], duration: 190, easing: 'ease-out' },
  match: { frames: [at(0, 0, .88, .84), at(.3, -6, 1.13, 1.08), at(.58, 1, .98), at(1, 0)], duration: 340, easing: 'cubic-bezier(.18,.65,.32,1)' },
  perform: { duration: 290, easing: 'cubic-bezier(.22,.65,.38,1)' },
};
const PERFORMANCES = { cat: dance, house: squash, palmier: squash };
const GLOW = [{ opacity: 1 }, { offset: .4, opacity: .7 }, { opacity: 1 }];
const SPARK = [
  { offset: 0, opacity: 0, transform: 'translate(-10px,10px) scale(.6)' },
  { offset: .2, opacity: 1, transform: 'translate(0,0) rotate(-8deg) scale(1.25)' },
  { offset: .8, opacity: .8, transform: 'translate(12px,-24px) rotate(8deg) scale(.9)' },
  { offset: 1, opacity: 0, transform: 'translate(17px,-35px) scale(.7)' },
];

/** @param {'tap' | 'match' | 'perform'} kind */
export function bounce(key, kind) {
  // `easing` belongs to each keyframe, as it does in a CSS animation.
  const { frames = PERFORMANCES[key.type] ?? hop, duration, easing } = BOUNCES[kind];
  key.bounce?.cancel();
  key.el.classList.add('bouncing');
  const animation = key.bounce = reducedMotion.matches
    ? key.art.animate(GLOW, 250)
    : key.art.animate(frames.map(frame => ({ ...frame, easing })), duration);
  animation.onfinish = () => key.el.classList.remove('bouncing');
  if (kind === 'perform' && !reducedMotion.matches) key.spark.animate(SPARK.map(frame => ({ ...frame, easing: 'ease-out' })), duration);
}

/** Grow a cookie slightly as its match approaches. */
export function setAnticipation(note, anticipate, ready) {
  const { classList } = keyByNote.get(note).el;
  classList.toggle('anticipate', anticipate);
  classList.toggle('landing-ready', ready);
}

// ---- Moving the tin between stages ----

let glide = null;

/** Run `change`, then glide the tin from where it was to its new place. */
export function glideTin(change) {
  const from = tin.getBoundingClientRect();
  glide?.cancel();
  glide = null;
  change();
  forgetMeasurements();
  const to = tin.getBoundingClientRect();
  const dx = from.left - to.left, dy = from.top - to.top, scale = from.width / to.width;
  if (reducedMotion.matches || !from.width || (Math.abs(dx) < .5 && Math.abs(dy) < .5 && Math.abs(scale - 1) < .002)) return;
  const animation = glide = instrument.animate(
    [{ transform: `translate(${dx}px,${dy}px) scale(${scale})` }, { transform: 'none' }],
    { duration: 720, easing: 'cubic-bezier(.22,.72,.25,1)' },
  );
  animation.onfinish = () => { glide = null; forgetMeasurements(); };
}

// ---- Falling cookies ----

const stream = document.getElementById('stream');
const spares = new Map(); // note name → elements waiting to be reused

const MERGE = [
  { offset: 0, transform: 'scale(1.18)', opacity: 1 },
  { offset: .22, transform: 'scale(1.31,1.24)', opacity: .9 },
  { offset: .62, transform: 'scale(.72,.58)', opacity: .58 },
  { offset: 1, transform: 'scale(.25)', opacity: 0 },
].map(frame => ({ ...frame, easing: 'cubic-bezier(.18,.68,.37,1)' }));

/** A missed cookie hops up and tumbles off to one side: -1 is left, 1 is right. */
const bounceAway = side => [
  { offset: 0, transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.7,.4,1)' },
  { offset: .32, transform: `translate(${side * 34}%,-36%) rotate(${side * 14}deg) scale(.95)`, easing: 'cubic-bezier(.5,.1,.8,.6)' },
  { offset: .65, opacity: 1 },
  { offset: 1, transform: `translate(${side * 100}%,75%) rotate(${side * 50}deg) scale(.7)`, opacity: 0 },
];

/** A cookie dropping onto its match. The whole fall is one browser-driven animation. */
export class FallingCookie {
  /**
   * @param elapsed song time now, in seconds
   * @param order   place in the song; later cookies fall in front of earlier ones
   */
  constructor({ note, time, after, paired }, elapsed, order) {
    Object.assign(this, { note, time, after });
    this.key = keyByNote.get(note);
    this.el = spares.get(note)?.pop() ?? this.#create();
    this.el.hidden = false;
    this.el.style.zIndex = order;
    this.el.classList.toggle('paired', paired);
    this.fall(elapsed);
  }

  #create() {
    const el = document.createElement('div');
    el.className = 'fall-note';
    el.append(createArt(this.key.cookie, this.key.cookie.box[2], this.key.cookie.box[3]));
    stream.append(el);
    return el;
  }

  #place(slot, y, scale) {
    return `translate3d(${slot.x - slot.fallWidth / 2}px,${y - slot.fallHeight / 2}px,0) scale(${scale}) rotate(${this.key.angle}deg)`;
  }

  /** Start the fall, or restart it in the right place after the layout changed. */
  fall(elapsed) {
    const slot = this.slot = measure().slots.get(this.note);
    const { fallWidth, fallHeight, lead } = slot;
    const total = lead + this.after;
    const swellAt = lead - .27; // it swells just before it lands, then sinks slightly
    const y = seconds => -fallHeight / 2 + (slot.y + fallHeight / 2) * seconds / lead;
    this.el.style.width = `${fallWidth}px`;
    this.el.style.height = `${fallHeight}px`;
    this.motion?.cancel();
    this.motion = this.el.animate([
      { offset: 0, transform: this.#place(slot, y(0), 1), opacity: 0 },
      { offset: lead / 9 / total, transform: this.#place(slot, y(lead / 9), 1), opacity: 1 },
      { offset: swellAt / total, transform: this.#place(slot, y(swellAt), 1), opacity: 1 },
      { offset: lead / total, transform: this.#place(slot, slot.y, 1.28), opacity: 1 },
      { offset: 1, transform: this.#place(slot, slot.y + fallHeight * .12, 1.28), opacity: 1 },
    ], { duration: total * 1000, fill: 'both' });
    this.motion.currentTime = (elapsed - (this.time - lead)) * 1000;
  }

  pause() { this.motion.pause(); }
  resume() { this.motion.play(); }

  land(correct) {
    // A hit lands exactly on its match. A miss bounces off from wherever it has got to.
    const place = correct ? this.#place(this.slot, this.slot.y, 1) : getComputedStyle(this.el).transform;
    this.motion.cancel();
    this.el.classList.remove('paired');
    this.el.style.transform = place;
    const frames = reducedMotion.matches ? [{ opacity: 1 }, { opacity: 0 }]
      : correct ? MERGE : bounceAway(this.slot.x < innerWidth / 2 ? -1 : 1);
    const landing = this.el.firstChild.animate(frames, { duration: correct ? 310 : 620, fill: 'forwards' });
    landing.onfinish = () => { landing.cancel(); this.remove(); };
  }

  remove() {
    if (this.el.hidden) return;
    this.motion.cancel();
    this.el.hidden = true;
    if (!spares.has(this.note)) spares.set(this.note, []);
    spares.get(this.note).push(this.el);
  }
}

// ---- Tap feedback text ----

let hint = null;
export function showHint(note, text, kind) {
  hint?.remove();
  const { x, y, height } = measure().slots.get(note);
  const label = hint = document.createElement('span');
  label.className = `cookie-hint ${kind}`;
  label.textContent = text;
  label.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`;
  label.style.top = `${Math.max(28, y - height / 2 - 5)}px`;
  stream.append(label);
  setTimeout(() => label.remove(), 720);
}
