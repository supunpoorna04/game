// Procedural audio (Web Audio). No sound files are needed.
let ac = null, master = null, noiseBuf = null, amb = [], ambKind = null;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  const n = ac.sampleRate * 2;
  noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  if (ambKind) { const k = ambKind; ambKind = null; ambience(k); }
}

function tone(f, d, type = 'sine', vol = 0.2, when = 0, f2 = 0) {
  if (!ac) return;
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
}

function noise(d, { type = 'lowpass', f = 800, q = 1, vol = 0.3, when = 0, f2 = 0 } = {}) {
  if (!ac) return;
  const t = ac.currentTime + when, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, d / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + d + 0.05);
}

export const sfx = {
  click: () => tone(660, 0.07, 'square', 0.05),
  pickup: () => { tone(520, 0.1, 'triangle', 0.16); tone(780, 0.16, 'triangle', 0.16, 0.09); },
  good: () => { tone(523, 0.12, 'triangle', 0.16); tone(659, 0.12, 'triangle', 0.16, 0.1); tone(784, 0.22, 'triangle', 0.16, 0.2); },
  bad: () => { tone(196, 0.25, 'sawtooth', 0.12); tone(147, 0.35, 'sawtooth', 0.12, 0.18); },
  hurt: () => { noise(0.25, { f: 300, vol: 0.5 }); tone(90, 0.3, 'sawtooth', 0.22, 0, 50); },
  thunder: () => noise(3.2, { f: 140, vol: 0.9, f2: 40 }),
  static: (d = 1.5) => noise(d, { type: 'bandpass', f: 2500, q: 0.7, vol: 0.16 }),
  growl: () => { tone(55, 1.6, 'sawtooth', 0.28, 0, 38); noise(1.6, { f: 220, vol: 0.25 }); },
  steps: (n = 4, gap = 0.5) => { for (let i = 0; i < n; i++) noise(0.12, { f: 180, vol: 0.45, when: i * gap }); },
  alarm: (n = 4) => { for (let i = 0; i < n; i++) tone(880, 0.3, 'square', 0.1, i * 0.6, 660); },
  heartbeat: () => { tone(60, 0.12, 'sine', 0.6); tone(50, 0.14, 'sine', 0.5, 0.22); },
  breath: () => { noise(0.9, { type: 'bandpass', f: 700, q: 1.5, vol: 0.07 }); noise(1.1, { type: 'bandpass', f: 500, q: 1.5, vol: 0.06, when: 1.2 }); },
  door: () => { noise(0.5, { f: 150, vol: 0.6 }); tone(70, 0.4, 'triangle', 0.3); },
  creak: () => { tone(180, 0.7, 'sawtooth', 0.08, 0, 320); noise(0.3, { type: 'bandpass', f: 1200, q: 3, vol: 0.2, when: 0.6 }); },
  whisper: () => { noise(2.2, { type: 'bandpass', f: 1800, q: 6, vol: 0.14 }); noise(1.8, { type: 'bandpass', f: 2600, q: 8, vol: 0.09, when: 0.7 }); },
  metal: () => { tone(310, 1.2, 'triangle', 0.2); tone(467, 1.0, 'sine', 0.12); noise(0.2, { type: 'bandpass', f: 3000, q: 2, vol: 0.2 }); },
  sonar: () => tone(1200, 1.4, 'sine', 0.2),
  steam: () => noise(2.5, { type: 'highpass', f: 2500, vol: 0.3 }),
  engine: () => { tone(48, 3, 'sawtooth', 0.18, 0, 75); noise(3, { f: 160, vol: 0.3 }); },
  voice: () => { for (let i = 0; i < 5; i++) tone(500 + (i % 3) * 90, 0.16, 'sine', 0.07, i * 0.2, 430 + (i % 2) * 80); },
};

function loopNoise(type, f, q, vol, lfoRate = 0, lfoDepth = 0) {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol;
  s.connect(fl); fl.connect(g); g.connect(master); s.start();
  const nodes = [s];
  if (lfoRate) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = lfoRate; lg.gain.value = lfoDepth; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l);
  }
  return { nodes, out: g };
}

function loopTone(f, type, vol, lfoRate = 0, lfoDepth = 0, lfoType = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(master); o.start();
  const nodes = [o];
  if (lfoRate) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.type = lfoType; l.frequency.value = lfoRate; lg.gain.value = lfoDepth; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l);
  }
  return { nodes, out: g };
}

// Background loop for an area: 'beach' | 'jungle' | 'indoor' | 'cave' | 'alarm' | 'sub' | null
export function ambience(kind) {
  if (kind === ambKind) return;
  ambKind = kind;
  if (!ac) return;
  for (const a of amb) { for (const n of a.nodes) { try { n.stop(); } catch { /* already stopped */ } } a.out.disconnect(); }
  amb = [];
  if (kind === 'beach') amb.push(loopNoise('lowpass', 420, 0.5, 0.22, 0.11, 0.16), loopNoise('bandpass', 900, 0.6, 0.05, 0.07, 0.04));
  else if (kind === 'jungle') amb.push(loopNoise('bandpass', 600, 0.6, 0.07, 0.09, 0.04), loopTone(4300, 'sine', 0.006, 13, 0.006, 'square'), loopTone(3100, 'sine', 0.003, 0.4, 0.003, 'square'));
  else if (kind === 'indoor') amb.push(loopTone(55, 'sine', 0.05), loopNoise('lowpass', 220, 0.5, 0.035));
  else if (kind === 'cave') amb.push(loopTone(41, 'sine', 0.08, 0.13, 0.04), loopNoise('lowpass', 160, 0.5, 0.07, 0.2, 0.04));
  else if (kind === 'alarm') amb.push(loopTone(46, 'sine', 0.08), loopNoise('lowpass', 200, 0.5, 0.06), loopTone(620, 'square', 0.012, 0.7, 0.012, 'square'));
  else if (kind === 'sub') amb.push(loopTone(62, 'triangle', 0.09, 6, 0.02), loopNoise('lowpass', 260, 0.5, 0.09, 0.15, 0.03));
}
