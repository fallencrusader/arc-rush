// ARC RUSH audio: procedural WebAudio only — an engine drone that tracks speed,
// a tyre scrape on drift and simple chimes for the countdown and the flag.
// Everything is synthesised in the browser, so no sound files load over the network.
let ctx = null;
let engine = null;
let scrape = null;

function ensureAudio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

// A steady engine drone whose pitch and volume rise with speed.
export function startEngine() {
  if (!ensureAudio() || engine) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 60;
  gain.gain.value = 0.04;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  engine = { osc, gain, filter };
}

// Update the drone from the player's current speed (0..1).
export function setEngineSpeed(t) {
  if (!engine) return;
  engine.osc.frequency.value = 55 + t * 95;
  engine.filter.frequency.value = 300 + t * 1400;
  engine.gain.gain.value = 0.025 + t * 0.045;
}

// A short filtered-noise scrape while the car is sliding.
export function startScrape() {
  if (!ensureAudio() || scrape) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
  scrape = { noise, gain };
}

export function setScrapeLevel(t) {
  if (!scrape) return;
  scrape.gain.gain.value = t * 0.05;
}

// Countdown beeps and the finish chime.
export function beep(freq, duration, type = 'square', volume = 0.08) {
  if (!ensureAudio()) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

export function playStartBeep() {
  beep(880, 0.12);
}

export function playGoBeep() {
  beep(1320, 0.35, 'square', 0.1);
}

export function playCountdown() {
  beep(440, 0.14, 'square', 0.06);
}

export function playFinishChime() {
  beep(660, 0.18, 'triangle', 0.09);
  setTimeout(() => beep(880, 0.22, 'triangle', 0.09), 140);
}