// Placeholder sounds, made in the browser with no audio files.
const MUTE = 'little-mage-mute';
let audio: AudioContext | undefined;
let quiet = (() => { try { return localStorage.getItem(MUTE) === '1'; } catch { return false; } })();

export const muted = () => quiet;
export const toggleMute = () => { quiet = !quiet; try { localStorage.setItem(MUTE, quiet ? '1' : '0'); } catch { /* not saved */ } return quiet; };

/** Browsers only allow sound after a key press or click. */
export const wakeSound = () => { audio ??= new AudioContext(); void audio.resume(); };

const tone = (from: number, to: number, length: number, volume = .12, type: OscillatorType = 'triangle', late = 0) => {
  if (quiet || !audio) return;
  const t = audio.currentTime + late, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + length);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
};
const hiss = (from: number, to: number, length: number, volume = .2, late = 0) => {
  if (quiet || !audio) return;
  const t = audio.currentTime + late, n = Math.ceil(audio.sampleRate * length), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + length);
  s.connect(f).connect(g).connect(audio.destination); s.start(t);
};
const tune = (notes: number[], gap: number, volume = .1) => notes.forEach((f, i) => tone(f, f, gap * 2.2, volume, 'triangle', i * gap));

export const SOUND = {
  click: () => tone(620, 760, .07, .06),
  step: () => hiss(500, 260, .06, .05),
  dice: () => { for (let i = 0; i < 6; i++) hiss(2600 - i * 200, 1500, .04, .12, i * .09); },
  land: () => tone(300, 160, .12, .14),
  spell: () => { hiss(500, 2200, .5, .12); tone(260, 640, .5, .06); },
  hit: () => { hiss(900, 120, .3, .35); tone(190, 60, .28, .2); },
  shield: () => tune([520, 660, 780], .07, .07),
  heal: () => tune([523, 659, 784, 1047], .08),
  coin: () => tune([988, 1319], .08, .08),
  spotted: () => tune([392, 392, 587], .11, .12),
  win: () => tune([523, 659, 784, 659, 784, 1047], .13, .12),
  lose: () => tune([392, 370, 349, 262], .24, .1),
};
