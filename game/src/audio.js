// Tiny synthesized sound effects — no audio files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, when = 0, slide = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  draw()   { tone(660, 0.09, "triangle", 0.05, 0, 240); },
  play()   { tone(392, 0.12, "triangle", 0.09); tone(587, 0.16, "triangle", 0.07, 0.06); },
  spell()  { tone(880, 0.22, "sine", 0.08, 0, -420); tone(1320, 0.18, "sine", 0.04, 0.05, -500); },
  hit()    { tone(160, 0.14, "square", 0.07, 0, -70); },
  hurt()   { tone(220, 0.18, "sawtooth", 0.06, 0, -110); },
  heal()   { tone(523, 0.16, "sine", 0.06); tone(784, 0.22, "sine", 0.06, 0.09); },
  sigil()  { tone(1046, 0.14, "sine", 0.06); tone(1568, 0.2, "sine", 0.05, 0.07); },
  turn()   { tone(440, 0.1, "triangle", 0.06); },
  win()    { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.09, i * 0.13)); },
  lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.09, i * 0.16)); },
  click()  { tone(740, 0.05, "triangle", 0.04); },
  error()  { tone(185, 0.14, "square", 0.05); },
};
