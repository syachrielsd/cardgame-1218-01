// audio.js — tiny WebAudio chimes, unlocked on the first user gesture.

let ctx = null;
export function unlockAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ctx.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.02);
}

export const sfx = {
  pick: () => tone(660, 0, 0.09, 'triangle'),
  play: () => { tone(392, 0, 0.12, 'triangle'); tone(587, 0.07, 0.16, 'triangle'); },
  foePlay: () => { tone(311, 0, 0.12, 'triangle'); tone(233, 0.08, 0.18, 'triangle'); },
  combo: () => [523, 659, 784].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.14)),
  hurt: () => tone(147, 0, 0.3, 'sawtooth', 0.07),
  heal: () => [440, 554, 659].forEach((f, i) => tone(f, i * 0.08, 0.2, 'sine', 0.1)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.15)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.17, 0.36, 'triangle', 0.13)),
};
