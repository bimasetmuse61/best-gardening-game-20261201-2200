// Sunpetal Acres: every sound is synthesized with WebAudio, so the game
// ships no audio files. A tiny synth: short tones for actions, filtered
// noise for water, a little arpeggio when a day ends.
let context = null;
let muted = false;

/** Silence all game sounds (the M key). */
export function setMuted(value) {
  muted = value;
}

/** Create the audio context on the first user gesture; safe to call any time. */
export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') void context.resume();
    return context;
  }
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    context = new AC();
  } catch {
    context = null;
  }
  return context;
}

function tone(freq, seconds, type = 'sine', volume = 0.12, when = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

function splash(seconds = 0.35) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, t0);
  filter.frequency.exponentialRampToValueAtTime(500, t0 + seconds);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t0);
}

/** Play the named game sound: plant, water, harvest, coin, till, weed, day, error. */
export function playSound(name) {
  if (typeof window === 'undefined' || muted) return;
  switch (name) {
    case 'plant':
      tone(520, 0.12, 'triangle', 0.12);
      tone(780, 0.14, 'triangle', 0.09, 0.07);
      break;
    case 'water':
      splash(0.4);
      break;
    case 'harvest':
      tone(660, 0.1, 'sine', 0.12);
      tone(880, 0.12, 'sine', 0.12, 0.08);
      tone(1320, 0.16, 'sine', 0.09, 0.16);
      break;
    case 'coin':
      tone(988, 0.09, 'square', 0.05);
      tone(1319, 0.18, 'square', 0.05, 0.07);
      break;
    case 'till':
      tone(180, 0.1, 'sawtooth', 0.06);
      tone(140, 0.12, 'sawtooth', 0.05, 0.06);
      break;
    case 'weed':
      tone(300, 0.08, 'triangle', 0.09);
      tone(420, 0.1, 'triangle', 0.08, 0.06);
      break;
    case 'day':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.09, i * 0.09));
      break;
    case 'error':
      tone(160, 0.16, 'square', 0.06);
      break;
    case 'click':
      tone(700, 0.05, 'sine', 0.07);
      break;
    default:
      break;
  }
}
