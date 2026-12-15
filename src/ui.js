// World-space VR UI: text planes, gaze buttons, modal panels, reticle, subtitles, look-down belt menu.
import { THREE, G, tween, camPos, camDir, heading } from './core.js';
import { sfx } from './audio.js';
import { S, status, has } from './state.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const PX = 440; // panel pixels per metre

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.redraw = (fn) => { (fn || draw)(ctx, w, h); tex.needsUpdate = true; };
  tex.redraw();
  return tex;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}

export function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    if (para === '') { out.push(''); continue; }
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

function fitText(ctx, text, w, h, maxFs, weight = '600') {
  let fs = Math.floor(maxFs), lines;
  for (;;) {
    ctx.font = `${weight} ${fs}px ${FONT}`;
    lines = wrapLines(ctx, text, w);
    if (fs <= 12 || (lines.length * fs * 1.2 <= h && lines.every((l) => ctx.measureText(l).width <= w))) break;
    fs = Math.floor(fs * 0.9);
  }
  return { fs, lines };
}

function drawCentered(ctx, text, x, y, w, h, maxFs, color, weight) {
  const { fs, lines } = fitText(ctx, text, w, h, maxFs, weight);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lh = fs * 1.2;
  let yy = y + h / 2 - ((lines.length - 1) * lh) / 2;
  for (const l of lines) { ctx.fillText(l, x + w / 2, yy); yy += lh; }
}

// A plane with centred text. Used for signs, screens, notes and buttons. Faces +Z.
export function label(text, w, h, o = {}) {
  let cur = text, st = o;
  const ppm = o.ppm ?? 300;
  const draw = (c, cw, ch) => {
    c.clearRect(0, 0, cw, ch);
    if (st.bg !== null) {
      c.fillStyle = st.bg ?? '#0b151a';
      rr(c, 3, 3, cw - 6, ch - 6, st.radius ?? Math.min(cw, ch) * 0.1); c.fill();
      if (st.border !== null) { c.lineWidth = Math.max(3, ch * 0.03); c.strokeStyle = st.border ?? '#4fb3a8'; c.stroke(); }
    }
    drawCentered(c, cur, cw * 0.06, ch * 0.08, cw * 0.88, ch * 0.84, st.fs ?? ch * 0.5, st.fg ?? '#e8f6f4', st.weight);
  };
  const tex = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide }));
  m.setText = (t, ns) => { cur = t; if (ns) st = { ...st, ...ns }; tex.redraw(draw); };
  return m;
}

// A plane with a custom-drawn canvas.
export function picture(w, h, draw, ppm = 300) {
  const tex = canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.redraw = (fn) => tex.redraw(fn);
  return m;
}

const BTN = {
  normal: { bg: '#14323a', border: '#6fd3c7', fg: '#e8fffb' },
  good: { bg: '#1d5c2f', border: '#7be08f', fg: '#eaffea' },
  bad: { bg: '#6b1d1d', border: '#ff8a7a', fg: '#ffecec' },
  on: { bg: '#7a5a12', border: '#ffd45a', fg: '#fff6d8' },
};

export function makeButton(text, w, h, onSelect, o = {}) {
  const m = label(text, w, h, { ...BTN.normal, ppm: PX, fs: h * PX * 0.4, ...o.style });
  m.userData = {
    ui: true, dwell: o.dwell ?? 1.0, range: 99,
    onSelect: () => { if (!m.userData.disabled) { sfx.click(); onSelect(m); } },
    hover: (on) => m.scale.setScalar(on ? 1.05 : 1),
  };
  m.setState = (s) => m.setText(m.text, BTN[s]);
  m.setLabel = (t) => { m.text = t; m.setText(t); };
  m.text = text;
  return m;
}

function disposeTree(o) {
  o.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); }
  });
}

// ---------------------------------------------------------------- panels

export function closePanel() {
  const p = G.modal;
  if (!p) return;
  G.modal = null; G.paused = false;
  if (p.ticker) G.tickers.delete(p.ticker);
  G.scene.remove(p.group);
  disposeTree(p.group);
}

/* openPanel({ title, text, buttons:[{label, fn, close}], cols, width, btnH, fontSize, reserve, custom:{h, draw},
               seconds, onTimeout, pause, system }) */
export function openPanel(o) {
  if (G.dead && !o.system) return null;
  closePanel();
  const W = o.width ?? 2.2, cw = Math.round(W * PX), pad = 40, titleFs = 50, fs = o.fontSize ?? 36, lh = Math.round(fs * 1.32);
  const scratch = document.createElement('canvas').getContext('2d');
  scratch.font = `400 ${fs}px ${FONT}`;
  const count = (t) => (t ? wrapLines(scratch, t, cw - pad * 2).length : 0);
  const nLines = Math.max(count(o.text), count(o.reserve));
  const titleH = o.title ? titleFs + 26 : 0;
  const textH = pad + titleH + nLines * lh + (nLines ? pad * 0.6 : 0);
  const customH = o.custom ? o.custom.h + pad * 0.5 : 0;
  const ch = Math.round(textH + customH + pad * 0.4);
  let body = o.text || '', title = o.title || '';
  const draw = (c) => {
    c.clearRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(6,14,18,0.95)'; rr(c, 4, 4, cw - 8, ch - 8, 26); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#3f8f86'; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'top';
    let y = pad;
    if (title) { c.font = `700 ${titleFs}px ${FONT}`; c.fillStyle = '#e8c15a'; c.fillText(title, pad, y, cw - pad * 2); y += titleFs + 26; }
    c.font = `400 ${fs}px ${FONT}`; c.fillStyle = '#e6eef0';
    for (const l of wrapLines(c, body, cw - pad * 2)) { c.fillText(l, pad, y); y += lh; }
    if (o.custom) { c.save(); c.translate(pad, textH); o.custom.draw(c, cw - pad * 2, o.custom.h); c.restore(); }
  };
  const tex = canvasTex(cw, ch, draw);
  const H = ch / PX;
  const group = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  const defs = o.buttons || [];
  const cols = o.cols ?? (defs.length > 4 ? 2 : 1), gap = 0.05, bh = o.btnH ?? 0.24;
  const bw = (W - (cols - 1) * gap) / cols, rows = Math.ceil(defs.length / cols);
  const total = H + rows * (bh + gap);
  bg.position.y = total / 2 - H / 2;
  group.add(bg);
  const panel = { group, buttons: [], targets: [], ticker: null };
  defs.forEach((d, i) => {
    const b = makeButton(d.label, bw, bh, (btn) => { if (d.close !== false) closePanel(); if (d.fn) d.fn(btn); });
    if (d.state) b.setState(d.state);
    b.position.set(-W / 2 + bw / 2 + (i % cols) * (bw + gap), total / 2 - H - gap - bh / 2 - Math.floor(i / cols) * (bh + gap), 0.01);
    group.add(b); panel.buttons.push(b); panel.targets.push(b);
  });
  panel.setText = (t) => { body = t; tex.redraw(draw); };
  panel.redraw = () => tex.redraw(draw);

  if (o.seconds) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.05), new THREE.MeshBasicMaterial({ color: 0xff6a4a }));
    bar.position.set(0, total / 2 + 0.06, 0); group.add(bar);
    let t = o.seconds;
    panel.ticker = (dt) => {
      t -= dt; bar.scale.x = Math.max(0.001, t / o.seconds);
      if (t <= 0) { closePanel(); if (o.onTimeout) o.onTimeout(); }
    };
    G.tickers.add(panel.ticker);
  }

  const p = camPos(), d = camDir(); d.y = 0;
  if (d.lengthSq() < 1e-4) d.set(0, 0, -1);
  d.normalize();
  group.position.copy(p).addScaledVector(d, o.dist ?? 2.5);
  group.position.y = p.y - 0.05;
  group.lookAt(p.x, group.position.y, p.z);
  G.scene.add(group);
  G.modal = panel; G.paused = !!o.pause;
  return panel;
}

export function info(title, text, then, btn = 'Continue', extra = {}) {
  return openPanel({ title, text, buttons: [{ label: btn, fn: then }], ...extra });
}

export function pages(title, arr, then) {
  let i = 0;
  const next = () => { if (i >= arr.length) { if (then) then(); return; } const t = arr[i++]; info(title, t, next, i < arr.length ? 'Next' : 'Continue'); };
  next();
}

// Multiple choice. onWrong may return false to stop the automatic retry.
export function quiz({ title, text, options, answer, onRight, onWrong, explain, cols, retryText }) {
  const show = () => openPanel({
    title, text, cols,
    buttons: options.map((l, i) => ({
      label: l,
      fn: () => {
        if (i === answer) { sfx.good(); info('Correct', explain || 'Well done.', onRight); return; }
        sfx.bad();
        if (onWrong && onWrong(i) === false) return;
        info('Not quite', retryText || 'That is not the right answer. Think about the clues and try again.', show, 'Try again');
      },
    })),
  });
  show();
}

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (n > 1 && a.every((v, i) => v === i)) [a[0], a[1]] = [a[1], a[0]];
  return a;
}

// Put steps in the correct order by selecting them one at a time.
export function sequence({ title, text, steps, onDone, onMistake, cols = 1 }) {
  let n = 0;
  const body = () => text + '\n\n' + (n ? steps.slice(0, n).map((s, i) => `${i + 1}. ${s}`).join('\n') : 'Select the first step.');
  const reserve = text + '\n\n' + steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
  const p = openPanel({
    title, text: body(), reserve, cols, btnH: 0.2,
    buttons: shuffled(steps.length).map((idx) => ({
      label: steps[idx], close: false,
      fn: (btn) => {
        if (idx === n) {
          n++; btn.setState('good'); btn.userData.disabled = true; p.setText(body());
          if (n === steps.length) { sfx.good(); G.busy = true; tween(0.9, () => {}, () => { G.busy = false; closePanel(); onDone(); }); }
        } else {
          sfx.bad(); n = 0;
          for (const b of p.buttons) { b.userData.disabled = false; b.setState('normal'); }
          p.setText(body() + '\nWrong step. The order was reset.');
          if (onMistake) onMistake();
        }
      },
    })),
  });
  return p;
}

// Numeric keypad.
export function keypad({ title, text, code, onDone, onMistake, onCancel }) {
  let entry = '';
  const body = (msg = '') => `${text}\n\nCODE:  ${entry.padEnd(code.length, '_').split('').join(' ')}${msg ? '\n' + msg : '\n '}`;
  const press = (k) => () => {
    if (k === 'CLEAR') entry = '';
    else if (k === 'ENTER') {
      if (entry === code) { sfx.good(); closePanel(); onDone(); return; }
      sfx.bad(); entry = ''; p.setText(body('Code rejected.'));
      if (onMistake) onMistake();
      return;
    } else if (entry.length < code.length) entry += k;
    p.setText(body());
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLEAR', '0', 'ENTER'];
  const buttons = keys.map((k) => ({ label: k, close: false, fn: press(k) }));
  if (onCancel) buttons.push({ label: 'Step away', fn: onCancel });
  const p = openPanel({ title, text: body(), width: 1.7, cols: 3, btnH: 0.2, buttons });
  return p;
}

// Toggle several options, then test. options: [{label, correct}]
export function multi({ title, text, options, testLabel = 'TEST', onDone, onMistake, cols = 2 }) {
  const on = options.map(() => false);
  const p = openPanel({
    title, text, cols,
    buttons: [
      ...options.map((op, i) => ({ label: op.label, close: false, fn: (btn) => { on[i] = !on[i]; btn.setState(on[i] ? 'on' : 'normal'); } })),
      {
        label: testLabel, close: false,
        fn: () => {
          if (options.every((op, i) => !!op.correct === on[i])) { sfx.good(); closePanel(); onDone(); return; }
          sfx.bad(); p.setText(text + '\n\nThat did not work. Check the rule and try again.');
          if (onMistake) onMistake();
        },
      },
    ],
  });
  return p;
}

export function timedChoice({ title, text, seconds, options, onTimeout, cols }) {
  return openPanel({ title, text, seconds, onTimeout, cols, buttons: options });
}

// ---------------------------------------------------------------- HUD

let prog, hoverLbl, sub, vign, fadeMesh, belt, beltPic, subT = 0, flash = 0, beltYaw = 0, beltDirty = true, beltT = 0, lastHead = '', fadeTk = null, fadeDone = null;
const hudMat = (m) => { m.depthTest = false; m.depthWrite = false; m.transparent = true; m.fog = false; return m; };

export function headingName(h = heading()) { return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(h / 45) % 8]; }

export function initHud() {
  const cam = G.camera;
  const ret = new THREE.Mesh(new THREE.RingGeometry(0.006, 0.011, 24), hudMat(new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.9 })));
  ret.position.z = -1.2; ret.renderOrder = 1002; cam.add(ret);
  prog = new THREE.Mesh(new THREE.RingGeometry(0.017, 0.027, 32, 1, Math.PI / 2, -Math.PI * 2), hudMat(new THREE.MeshBasicMaterial({ color: 0x6fffe0, side: THREE.DoubleSide })));
  prog.position.z = -1.2; prog.renderOrder = 1002; prog.geometry.setDrawRange(0, 0); cam.add(prog);

  hoverLbl = label('', 0.5, 0.07, { bg: 'rgba(0,0,0,0.6)', border: null, ppm: 900, fs: 34, weight: '500' });
  hudMat(hoverLbl.material); hoverLbl.position.set(0, -0.085, -1.2); hoverLbl.renderOrder = 1001; hoverLbl.visible = false; cam.add(hoverLbl);

  sub = label('', 1.3, 0.27, { bg: 'rgba(4,10,12,0.74)', border: null, ppm: 520, fs: 44, weight: '500' });
  hudMat(sub.material); sub.position.set(0, -0.44, -1.6); sub.renderOrder = 999; sub.visible = false; cam.add(sub);

  const vt = canvasTex(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 60, 128, 128, 130);
    g.addColorStop(0, 'rgba(160,0,0,0)'); g.addColorStop(1, 'rgba(160,0,0,1)');
    c.clearRect(0, 0, 256, 256); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  });
  vign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), hudMat(new THREE.MeshBasicMaterial({ map: vt, opacity: 0 })));
  vign.position.z = -0.5; vign.renderOrder = 998; vign.visible = false; cam.add(vign);

  fadeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), hudMat(new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, opacity: 1 })));
  fadeMesh.renderOrder = 1000; cam.add(fadeMesh); G.fade = 1;

  belt = new THREE.Group(); belt.visible = false; G.scene.add(belt); G.belt = belt;
  beltPic = picture(1.3, 0.3, drawBelt, 520); beltPic.position.y = 0.2; belt.add(beltPic);
  ['MAP', 'ITEMS', 'PAUSE'].forEach((t, i) => {
    const b = makeButton(t, 0.4, 0.15, () => G.beltActions && G.beltActions[t]());
    b.position.set(-0.45 + i * 0.45, -0.06, 0); belt.add(b); G.beltTargets.push(b);
  });
  G.tickers.add(updateHud);
}

function drawBelt(c, w, h) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(6,14,18,0.85)'; rr(c, 3, 3, w - 6, h - 6, 20); c.fill();
  const hp = S.hp ?? 100;
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `700 30px ${FONT}`;
  c.fillStyle = '#e6eef0'; c.fillText(`HP ${hp}`, 22, 34);
  c.fillStyle = '#263238'; c.fillRect(130, 20, 250, 28);
  c.fillStyle = hp > 70 ? '#4fd07a' : hp > 40 ? '#e0c24a' : hp > 20 ? '#e08a3a' : '#e04a3a'; c.fillRect(130, 20, 2.5 * hp, 28);
  c.fillStyle = '#9fb4b8'; c.font = `600 24px ${FONT}`; c.fillText(status(), 392, 35);
  c.textAlign = 'right'; c.fillStyle = '#e8c15a'; c.font = `700 30px ${FONT}`;
  c.fillText(has('compass') ? `Facing ${lastHead}` : 'No compass', w - 22, 34);
  if (has('flashlight')) { const b = Math.round(S.battery ?? 100); c.fillStyle = b > 25 ? '#9fb4b8' : '#ff8a5a'; c.font = `600 22px ${FONT}`; c.fillText(`Flashlight ${b}%`, w - 22, 76); }
  c.textAlign = 'left'; c.fillStyle = '#6fd3c7'; c.font = `600 22px ${FONT}`; c.fillText('OBJECTIVE', 22, 76);
  c.fillStyle = '#e6eef0'; c.font = `500 26px ${FONT}`;
  const lines = wrapLines(c, S.objective || '—', w - 44).slice(0, 2);
  lines.forEach((l, i) => c.fillText(l, 22, 106 + i * 30));
}

export function refreshBelt() { beltDirty = true; }

export function say(text, dur) {
  sub.setText(text); sub.visible = true; sub.material.opacity = 1;
  subT = dur ?? 2.6 + text.length * 0.055;
}

export function setHoverLabel(t) { if (t) { hoverLbl.setText(t); hoverLbl.visible = true; } else hoverLbl.visible = false; }
export function setReticle(p) { prog.geometry.setDrawRange(0, 6 * Math.round(Math.min(1, Math.max(0, p)) * 32)); }
export function flashDamage() { flash = 0.7; }

// Fade the view to black (v = 1) or back (v = 0). A fade that is interrupted still runs its callback.
export function fadeTo(v, dur, done) {
  if (fadeTk) { G.tickers.delete(fadeTk); fadeTk = null; const d = fadeDone; fadeDone = null; if (d) d(); }
  const a = G.fade;
  fadeDone = done || null;
  fadeTk = tween(dur, (k) => { G.fade = a + (v - a) * k; fadeMesh.material.opacity = G.fade; fadeMesh.visible = G.fade > 0.01; },
    () => { fadeTk = null; const d = fadeDone; fadeDone = null; if (d) d(); });
}

function updateHud(dt) {
  if (subT > 0) { subT -= dt; sub.material.opacity = Math.min(1, Math.max(0, subT / 0.5)); if (subT <= 0) sub.visible = false; }
  flash = Math.max(0, flash - dt * 1.4);
  const hp = S.hp ?? 100;
  let v = flash;
  if (G.playing && !G.dead) v += hp <= 20 ? 0.32 + 0.12 * Math.sin(G.now * 5) : hp <= 40 ? 0.1 : 0;
  vign.visible = v > 0.01; vign.material.opacity = Math.min(0.85, v);

  belt.visible = G.playing && !G.modal && !G.dead;
  if (!belt.visible) return;
  const p = camPos(), d = camDir();
  const yaw = Math.atan2(d.x, -d.z), pitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
  if (pitch > -0.35) {
    let diff = yaw - beltYaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    beltYaw += diff * Math.min(1, dt * 5);
  }
  belt.position.set(p.x + Math.sin(beltYaw) * 0.8, p.y - 0.95, p.z - Math.cos(beltYaw) * 0.8);
  belt.lookAt(p);
  beltT -= dt;
  if (beltT <= 0) {
    beltT = 0.25;
    const hn = headingName();
    if (hn !== lastHead) { lastHead = hn; beltDirty = true; }
    if (beltDirty) { beltDirty = false; beltPic.redraw(drawBelt); }
  }
}
