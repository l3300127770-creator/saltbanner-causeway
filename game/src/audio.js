// Tiny WebAudio bleeps, synthesised live — no audio assets. The context is
// only created after the first user gesture, per browser autoplay rules.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = "sine", gain = 0.06, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.04),
  move: () => tone(300, 0.12, "sine", 0.035, 420),
  hit: () => { tone(160, 0.16, "square", 0.07, 70); tone(90, 0.2, "sine", 0.09, 50); },
  miss: () => tone(900, 0.14, "sine", 0.03, 1400),
  ability: () => { tone(520, 0.12, "triangle", 0.05); tone(780, 0.16, "triangle", 0.05, null, 0.09); },
  heal: () => { tone(620, 0.14, "sine", 0.045); tone(930, 0.2, "sine", 0.045, null, 0.1); },
  death: () => tone(220, 0.4, "sawtooth", 0.05, 55),
  turn: () => { tone(440, 0.1, "triangle", 0.05); tone(587, 0.14, "triangle", 0.05, null, 0.1); },
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, "triangle", 0.06, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "triangle", 0.06, null, i * 0.17)),
};
