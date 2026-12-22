// Crumbs, sparkles, the finale burst and the sugar snow, all drawn on a single
// canvas. It only runs while something is on screen.

const canvas = document.getElementById('effects');
const glints = document.getElementById('glints');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer: coarse), (max-width: 819px)');

const random = (min, max) => min + Math.random() * (max - min);
const TAU = Math.PI * 2;
let context = null;
let area = null; // the part of the screen the canvas covers: [x, y, width, height]
let frame = 0;
let particles = [];
let snow = [];

// ---- Sprites: soft shapes drawn once, then stamped ----

const FOUR_POINT = [[50, 0], [60, 38], [100, 50], [60, 61], [50, 100], [39, 61], [0, 50], [39, 38]];
const FIVE_POINT = [[50, 1], [63, 33], [98, 36], [72, 59], [81, 95], [50, 76], [18, 95], [26, 59], [1, 36], [37, 31]];

/** The shape fills the middle half of the sprite, which leaves room for its glow. */
function starSprite(points, color, glow) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  const c = sprite.getContext('2d');
  if (glow) {
    const halo = c.createRadialGradient(64, 64, 0, 64, 64, 60);
    halo.addColorStop(0, `rgba(255,248,215,${glow})`);
    halo.addColorStop(1, 'rgba(255,244,206,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, 128, 128);
  }
  c.beginPath();
  for (const [x, y] of points) c.lineTo(32 + x * .64, 32 + y * .64);
  c.closePath();
  c.fillStyle = color;
  c.fill();
  return sprite;
}

function softDotSprite() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const c = sprite.getContext('2d');
  const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,254,244,1)');
  gradient.addColorStop(.3, 'rgba(255,253,236,.85)');
  gradient.addColorStop(.6, 'rgba(255,250,224,.32)');
  gradient.addColorStop(1, 'rgba(255,248,211,0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 64, 64);
  return sprite;
}

let sprites = null;
function getSprites() {
  return sprites ??= {
    dot: softDotSprite(),
    four: starSprite(FOUR_POINT, '#fffbe8', .4),
    five: starSprite(FIVE_POINT, '#fffbe8', .4),
    bright: starSprite(FOUR_POINT, '#fffdf4', .75),
    landingStar: starSprite(FIVE_POINT, '#fff8dc', 0),
  };
}

// ---- Drawing ----

/** Read a value from [time, value] stops, with time from 0 to 1. */
function sample(stops, t) {
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, a] = stops[i - 1], [t1, b] = stops[i];
      return a + (b - a) * (t - t0) / (t1 - t0);
    }
  }
  return stops.at(-1)[1];
}

const easeOut = t => 1 - (1 - t) ** 2.2;
const shoot = t => 1 - (1 - t) ** 4; // quick start with a long glide

function stamp(sprite, x, y, size, scale, rotation, alpha) {
  if (alpha <= .01) return;
  // Star sprites carry a margin for the glow, so they are drawn at twice their nominal size.
  const drawn = size * scale * (sprite.width === 128 ? 2 : 1);
  context.globalAlpha = Math.min(1, alpha);
  if (rotation) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.drawImage(sprite, -drawn / 2, -drawn / 2, drawn, drawn);
    context.restore();
  } else {
    context.drawImage(sprite, x - drawn / 2, y - drawn / 2, drawn, drawn);
  }
}

function crumb(x, y, size, color, alpha) {
  context.globalAlpha = Math.max(0, alpha);
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, size / 2, 0, TAU);
  context.fill();
}

/** @param draw called with progress from 0 to 1 */
function emit(duration, delay, draw) {
  particles.push({ start: performance.now() + delay * 1000, duration: duration * 1000, draw });
}

function run() {
  if (frame) return;
  canvas.hidden = false; // even an idle canvas costs the browser time on every frame
  fit();
  frame = requestAnimationFrame(tick);
}

function tick(now) {
  context.clearRect(...area);
  for (const flake of snow) flake(now / 1000);
  particles = particles.filter(p => now < p.start + p.duration);
  for (const p of particles) if (now >= p.start) p.draw((now - p.start) / p.duration);
  canvas.hidden = !particles.length && !snow.length;
  frame = canvas.hidden ? 0 : requestAnimationFrame(tick);
}

let tinBounds = () => null;
/** While playing, the canvas only covers the tin. `getTin` returns null when it should fill the screen. */
export function followTin(getTin) { tinBounds = getTin; }

function fit() {
  const tin = tinBounds();
  const margin = tin && tin.width * .15;
  const left = tin ? Math.max(0, tin.x - tin.width / 2 - margin) : 0;
  const top = tin ? Math.max(0, tin.y - tin.height / 2 - margin) : 0;
  const right = tin ? Math.min(innerWidth, tin.x + tin.width / 2 + margin) : innerWidth;
  const bottom = tin ? Math.min(innerHeight, tin.y + tin.height / 2 + margin) : innerHeight;
  const next = [left, top, right - left, bottom - top].map(Math.round);
  if (area && next.every((value, i) => value === area[i])) return;
  area = next;
  const [x, y, width, height] = area;
  const ratio = Math.min(1.5, devicePixelRatio || 1); // the shapes are soft, so more would be wasted work
  Object.assign(canvas.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context ??= canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio); // draw in page coordinates
}

/** Call when the layout changed while something may be on screen. */
export function resize() { if (frame) fit(); }

export function clearEffects() {
  particles = [];
  snow = [];
  glints.classList.remove('on');
  // If the loop is running, its next frame clears the canvas and stops.
}

// ---- Gameplay ----

// How far the baked edge sits from the centre, as a share of the key's size.
const EDGES = {
  house: [.37, .39], cat: [.43, .36], biscotti: [.38, .44], palmier: [.43, .36],
  jam: [.41, .41], crosshatch: [.42, .42], almond: [.43, .43], chocolate: [.44, .44],
};
const BAKED = ['#d9944c', '#b97439', '#e8bc77'];
const COCOA = ['#a66c47', '#7d4a35', '#c69668'];

/** A few crumbs drop from the edge of a tapped cookie. */
export function tapCrumbs({ x, y, width: w, height: h }, type) {
  if (reducedMotion.matches) return;
  const colors = type === 'chocolate' ? COCOA : BAKED;
  const [edgeX, edgeY] = EDGES[type];
  const size = Math.min(w, h);
  for (let i = 0; i < (touch.matches ? 5 : 8); i++) {
    const side = i % 2 ? 1 : -1;
    const angle = random(.18, 1.33);
    const fromX = x + side * Math.cos(angle) * w * edgeX, fromY = y + Math.sin(angle) * h * edgeY;
    const driftX = side * size * random(.12, .4), drop = size * random(.28, .64), radius = random(2.5, 6);
    emit(.46, random(0, .05), t => crumb(
      fromX + driftX * sample([[0, 0], [.25, .38], [1, 1]], t),
      fromY + sample([[0, 0], [.25, -3], [.6, drop * .35], [1, drop]], t),
      radius * (1 - .25 * t), colors[i % 3],
      sample([[0, 1], [.25, .96], [.75, .7], [1, 0]], t),
    ));
  }
  run();
}

/** Crumbs, and little stars for a perfect hit, scatter where a cookie lands. */
export function landingBurst({ x, y, size }, result) {
  if (reducedMotion.matches) return;
  const missed = result === 'miss', perfect = result === 'perfect';
  const crumbs = missed ? (touch.matches ? 4 : 6) : perfect ? (touch.matches ? 10 : 15) : (touch.matches ? 6 : 9);
  if (perfect) {
    emit(.38, 0, t => stamp(getSprites().dot, x, y, size * 1.7, sample([[0, .65], [.25, 1], [1, 1.35]], t), 0, sample([[0, 0], [.25, .7], [1, 0]], t)));
  }
  scatter({ x, y, size, crumbs, stars: perfect ? 3 : 0, edge: size * .39, reach: missed ? .52 : 1, missed, duration: missed ? .3 : .36 });
}

/** A ring of sparkles around the whole tin, every five hits in a row. */
export function streakSparkles({ x, y, width: w }) {
  if (reducedMotion.matches) return;
  scatter({ x, y, size: w * .68, crumbs: touch.matches ? 5 : 9, stars: touch.matches ? 5 : 8, edge: 0, reach: 1.05, duration: .52 });
}

function scatter({ x, y, size, crumbs, stars, edge, reach, missed = false, duration }) {
  const { landingStar } = getSprites();
  const total = crumbs + stars;
  for (let i = 0; i < total; i++) {
    const star = i >= crumbs;
    const angle = i / total * TAU + random(-.175, .175);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const start = star ? 0 : edge;
    const distance = size * reach * (!star && edge ? random(.14, .4) : random(.34, .73));
    const diameter = star ? random(8, 13) : random(2, 6);
    const color = missed ? '#d99a5c' : i % 3 ? '#fff3dc' : '#e5ad68';
    emit(star && edge ? .4 : duration, random(0, .045), t => {
      const far = start + distance * easeOut(t);
      const scale = sample([[0, .25], [.18, .9], [1, .24]], t);
      const alpha = sample([[0, 0], [.18, 1], [1, 0]], t) * (missed ? .7 : 1);
      if (star) stamp(landingStar, x + dx * far, y + dy * far, diameter, scale, 0, alpha);
      else crumb(x + dx * far, y + dy * far, diameter * scale, color, alpha);
    });
  }
  run();
}

// ---- Finale ----

/** One airy burst of rays and stars from behind the tin as the greeting appears. */
export function holidayBurst({ x, y, width: w }) {
  if (reducedMotion.matches) return;
  const unit = w / 2, small = innerWidth < 600;
  const { dot, four, five, bright } = getSprites();

  emit(.95, 0, t => stamp(dot, x, y, unit * 2.3, sample([[0, .55], [1, 1.42]], t), 0, sample([[0, 0], [.25, .24], [1, 0]], t)));

  const rays = small ? 8 : 20;
  for (let i = 0; i < rays; i++) {
    const angle = i / rays * TAU + random(-.12, .12);
    const length = unit * random(.17, .49), from = unit * random(.09, .28), to = unit * random(.77, 1.3), thickness = random(2.5, 5);
    emit(1, random(0, .1), t => {
      const begin = from + (to - from) * shoot(t);
      const stretch = sample([[0, .1], [.3, 1], [1, 1.25]], t);
      const alpha = sample([[0, 0], [.2, .9], [.54, .8], [1, 0]], t);
      for (let d = 0; d < length; d += thickness * 2.5) {
        const r = begin + d * stretch;
        stamp(dot, x + Math.cos(angle) * r, y + Math.sin(angle) * r, thickness * 1.6, 1, 0, alpha);
      }
    });
  }

  const count = small ? 30 : 82;
  for (let i = 0; i < count; i++) {
    const large = i % 9 === 0, star = i % 3 !== 0 || large;
    const sprite = large ? bright : !star ? dot : i % 4 ? four : five;
    const angle = i / count * TAU + random(-.16, .16);
    const from = unit * random(.02, .28), to = unit * random(.7, 1.55);
    const size = large ? random(20, 35) : star ? random(6, 16) : random(3, 8);
    const tilt = random(-.4, .4), spin = random(-1.3, 1.3);
    emit(random(.7, 1.25), random(0, .14), t => {
      const far = from + (to - from) * shoot(t);
      stamp(sprite, x + Math.cos(angle) * far, y + Math.sin(angle) * far, size,
        sample([[0, .16], [.2, 1.12], [1, .45]], t), tilt + (spin - tilt) * t,
        sample([[0, 0], [.2, 1], [.52, .95], [1, 0]], t));
    });
  }
  run();
}

/** Powdered sugar and small stars drift down until clearEffects() is called. */
export function startSnow() {
  if (reducedMotion.matches) return;
  const { dot, four, five } = getSprites();
  const small = innerWidth < 600;

  const dust = Array.from({ length: small ? 58 : 120 }, (_, i) => {
    const fine = i % 5 !== 0;
    const x = Math.random(), drift = random(-50, 50), duration = random(8, 21), offset = random(0, duration);
    const size = fine ? random(1.8, 5.5) : random(6, 13);
    const opacity = fine ? random(.35, .85) : random(.48, .86);
    return now => {
      const t = (now + offset) % duration / duration;
      stamp(dot,
        x * innerWidth + sample([[0, 0], [.45, drift * .35 - 10], [1, drift]], t),
        sample([[0, -18], [.45, innerHeight * .44], [1, innerHeight + 28]], t),
        size, sample([[0, .75], [.45, 1.03], [1, .78]], t), 0,
        opacity * sample([[0, 0], [.12, 1], [.45, .75], [.82, 1], [1, 0]], t));
    };
  });

  const stars = Array.from({ length: small ? 11 : 18 }, (_, i) => {
    const sprite = i % 3 ? four : five;
    const x = Math.random(), drift = random(-50, 50), duration = random(9, 18), offset = random(0, duration);
    const size = random(7, 19), opacity = random(.62, .98), tilt = random(-.28, .28);
    return now => {
      const t = (now + offset) % duration / duration;
      stamp(sprite,
        x * innerWidth + drift * sample([[0, 0], [.32, .3], [.62, .75], [1, 1]], t),
        sample([[0, -12], [.32, innerHeight * .3], [.62, innerHeight * .61], [1, innerHeight + 30]], t),
        size, sample([[0, .4], [.32, .8], [.62, 1.02], [1, .55]], t),
        sample([[0, tilt], [.32, .12], [.62, -.14], [1, tilt]], t),
        opacity * sample([[0, 0], [.16, .7], [.32, 1], [.46, .22], [.62, 1], [.8, .5], [1, 0]], t));
    };
  });

  snow = [...dust, ...stars];
  glints.classList.add('on');
  run();
  fit(); // crumbs from the last tap may still be running on the smaller canvas
}

// The four large glints at the sides. Each moves to a fresh spot while it is invisible.
[...glints.children].forEach((glint, i) => {
  const left = i % 2 === 0, upper = i < 2;
  let lastY = [31, 40, 72, 77][i];
  glint.addEventListener('animationiteration', () => {
    const base = upper ? 19 : 61, span = upper ? 31 : 27;
    let y = random(base, base + span);
    if (Math.abs(y - lastY) < 8) y = base + (y - base + span / 2) % span;
    lastY = y;
    const edge = random(6, 14), offset = random(385, 467);
    const x = innerWidth < 820 ? `${left ? edge : 100 - edge}%`
      : left ? `max(${edge}%,calc(50% - ${offset}px))` : `min(${100 - edge}%,calc(50% + ${offset}px))`;
    glint.style.left = x;
    glint.style.top = `${y}%`;
  });
});
