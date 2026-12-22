// All sound is synthesised here once and then replayed, so nothing is
// downloaded and a tap only has to start one ready-made buffer.
import { FREQUENCIES } from './song.js';

const RATE = 44100;
const SILENCE = .0001;
const NOTES = Object.keys(FREQUENCIES);
const NAMES = [...NOTES, 'tick', 'accent'];

// Bell-like partials: [frequency ratio, loudness, decay in seconds].
const PARTIALS = [[1, .24, .72], [2.002, .065, .38], [3.005, .027, .22], [4.21, .012, .13]];

function addTone(samples, { amp, attack, decay, phase }) {
  const length = Math.min(samples.length, Math.floor(decay * RATE));
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    const level = t < attack
      ? SILENCE * (amp / SILENCE) ** (t / attack)
      : amp * (SILENCE / amp) ** ((t - attack) / (decay - attack));
    samples[i] += level * Math.sin(2 * Math.PI * phase(t));
  }
}

function render(name) {
  if (name === 'pop') { // a soft falling thump under a well-timed tap
    const samples = new Float32Array(RATE * .07);
    const sweep = .035, bend = Math.log(115 / 250);
    const swept = t => 250 * sweep / bend * (Math.exp(bend * t / sweep) - 1);
    addTone(samples, { amp: .055, attack: .004, decay: .065, phase: t => t < sweep ? swept(t) : swept(sweep) + 115 * (t - sweep) });
    return samples;
  }
  if (name === 'tick' || name === 'accent') {
    const samples = new Float32Array(RATE * .05);
    const frequency = name === 'accent' ? 950 : 670;
    addTone(samples, { amp: .035, attack: 0, decay: .045, phase: t => frequency * t });
    return samples;
  }
  const samples = new Float32Array(RATE * .74);
  for (const [ratio, amp, decay] of PARTIALS) {
    addTone(samples, { amp, attack: .013, decay, phase: t => FREQUENCIES[name] * ratio * t });
  }
  return samples;
}

const rendered = new Map();
function samplesFor(name) {
  if (!rendered.has(name)) rendered.set(name, render(name));
  return rendered.get(name);
}

// ---- Web Audio: used by every current browser ----

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const buffers = new Map();
let context = null;
let unlocked = false;
let stale = false;     // the page was left since the last tap, so sound needs a tap to return
let broken = false;    // the last tap failed to start the context, so replace it on the next one
let resumedAt = -Infinity; // when we last asked the context to resume
let tappedAt = -Infinity;  // when a tap last asked for sound

function start(name) {
  if (!buffers.has(name)) {
    const samples = samplesFor(name);
    const buffer = context.createBuffer(1, samples.length, RATE);
    buffer.getChannelData(0).set(samples);
    buffers.set(name, buffer);
  }
  const source = context.createBufferSource();
  source.buffer = buffers.get(name);
  source.connect(context.destination);
  source.start();
}

// ---- Fallback: iPhones before iOS 16.4 mute Web Audio with the ring switch,
// but not media playback. They get the same sounds as one seekable WAV. ----

const appleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const needsMedia = !AudioContextClass || (appleMobile && !navigator.audioSession);
let media = null;
let mediaReady = false;
let mediaTimer = 0;

function wavUrl() {
  // One second of silence, then one sound at the start of each second.
  const rate = RATE / 2;
  const pcm = new Int16Array(rate * (NAMES.length + 1));
  NAMES.forEach((name, i) => {
    const samples = samplesFor(name);
    for (let j = 0; j * 2 < samples.length; j++) pcm[rate * (i + 1) + j] = samples[j * 2] * 32767;
  });
  const header = new DataView(new ArrayBuffer(44));
  const text = (at, value) => [...value].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); header.setUint32(4, 36 + pcm.byteLength, true); text(8, 'WAVEfmt ');
  header.setUint32(16, 16, true); header.setUint16(20, 1, true); header.setUint16(22, 1, true);
  header.setUint32(24, rate, true); header.setUint32(28, rate * 2, true);
  header.setUint16(32, 2, true); header.setUint16(34, 16, true);
  text(36, 'data'); header.setUint32(40, pcm.byteLength, true);
  return URL.createObjectURL(new Blob([header, pcm], { type: 'audio/wav' }));
}

function playMedia(name) {
  if (!mediaReady) return;
  const tick = name === 'tick' || name === 'accent';
  if (tick && !media.paused) return; // never cut a melody note short for the metronome
  clearTimeout(mediaTimer);
  media.pause();
  media.currentTime = 1 + NAMES.indexOf(name);
  media.play().catch(() => { mediaReady = false; });
  mediaTimer = setTimeout(() => media.pause(), tick ? 110 : 690);
}

// ---- Public API ----

export const isSilent = () => !unlocked || (needsMedia ? !mediaReady : stale || broken || context?.state !== 'running');

/** Browsers only allow sound after a real tap. Call this from that tap. */
export function unlock() {
  unlocked = true;
  if (navigator.audioSession) {
    try { navigator.audioSession.type = 'playback'; } catch { /* older drafts of the API are read-only */ }
  }
  if (needsMedia && !mediaReady) {
    if (!media) { media = new Audio(wavUrl()); media.playsInline = true; }
    media.play().then(() => { mediaReady = true; media.pause(); }).catch(() => {});
  }
  if (needsMedia) return;
  if (broken) {
    context?.close().catch(() => {});
    context = null;
    broken = false;
  }
  stale = false;
  tappedAt = performance.now();
  resumedAt = -Infinity; // an earlier attempt without a tap may hang for good, so always retry
  wake();
  checkClock();
}

/** Some iPhones leave a context that never resumes, or says it runs while its clock stands still. */
function checkClock() {
  const checked = context;
  const time = checked.currentTime;
  setTimeout(() => {
    if (checked === context && !document.hidden && !stale && checked.currentTime === time) broken = true;
  }, 400);
}

/** Restart the audio engine after the browser suspended it. */
export function wake() {
  if (!unlocked || needsMedia) return;
  if (!context || context.state === 'closed') context = new AudioContextClass({ latencyHint: 'interactive' });
  if (context.state === 'running' || performance.now() - resumedAt < 500) return;
  resumedAt = performance.now();
  context.resume().catch(() => {});
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !context) return;
  stale = true;
  // Safari can come back "running" but silent. Suspending here and resuming on return avoids that.
  context.suspend().catch(() => {});
});

export function play(name, { pop = false } = {}) {
  if (needsMedia) { playMedia(name); return; }
  wake();
  // Right after a tap the context may still be starting. It plays this sound as
  // soon as it runs. At any other time, dropping it beats a pile-up later.
  if (context?.state !== 'running' && performance.now() - tappedAt > 300) return;
  if (!context) return;
  start(name);
  if (pop) start('pop');
}

export function hush() {
  clearTimeout(mediaTimer);
  media?.pause();
}

/** Synthesise ahead of the first tap, one sound per idle moment. */
export function prepare() {
  const whenIdle = window.requestIdleCallback ?? (callback => setTimeout(callback, 60));
  const queue = [...NAMES, 'pop'];
  const next = () => {
    samplesFor(queue.shift());
    if (queue.length) whenIdle(next);
  };
  whenIdle(next);
}
