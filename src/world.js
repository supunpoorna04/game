// Area management: build / tear down areas, waypoints (teleport movement), interactable items, timers.
import { THREE, G, mulberry32, sleep, camPos } from './core.js';
import { label, say, fadeTo, closePanel, refreshBelt } from './ui.js';
import { sfx, ambience } from './audio.js';
import { S, ITEMS, give, has, save, slow } from './state.js';
import { mesh, B, sky } from './builders.js';

let cur = null;          // waypoint the player stands on
const markers = [];      // floating "you can use this" markers
const bills = [];        // labels that turn to face the player

// three.js lights are physically based, so plain 0-1 intensities come out very dim. LIGHT rescales them.
const LIGHT = 3.2;
export function hemi(v) { G.hemi.intensity = v * LIGHT; }

export function setEnv(e) {
  G.scene.background = new THREE.Color(e.bg);
  G.scene.fog = new THREE.FogExp2(e.fogColor ?? e.bg, e.fog);
  G.hemi.color.set(e.hemi[0]); G.hemi.groundColor.set(e.hemi[1]); G.hemi.intensity = e.hemi[2] * LIGHT;
  G.sun.color.set(e.sun[0]); G.sun.intensity = e.sun[1] * LIGHT;
  G.env = e;
}

function dispose(o) {
  if (o.userData.keep) return;
  for (const c of [...o.children]) dispose(c);
  if (o.geometry) o.geometry.dispose();
  if (o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.map && !m.map.userData.shared) m.map.dispose(); if (m.alphaMap) m.alphaMap.dispose(); m.dispose(); }
}

function teardown() {
  closePanel();
  if (G.root) { G.scene.remove(G.root); dispose(G.root); G.root = null; }
  G.interactables.length = 0; G.areaTickers.clear(); G.timers.length = 0; if (G.anims) G.anims.length = 0;
  markers.length = 0; bills.length = 0; cur = null; G.hover = null;
}

// Turn the rig so the player's current head direction looks at (x, z).
export function face(x, z) {
  const p = G.rig.position;
  const want = Math.atan2(-(x - p.x), -(z - p.z));
  const e = new THREE.Euler().setFromQuaternion(G.camera.quaternion, 'YXZ');
  G.rig.rotation.y = want - e.y;
  G.rig.updateMatrixWorld(true);
}

export function moveTo(w, instant) {
  const go = () => {
    G.rig.position.set(w.x, w.y, w.z); G.rig.updateMatrixWorld(true);
    const prev = cur; cur = w;
    if (prev) prev.refresh();
    w.refresh();
    if (w.lookAt) face(w.lookAt[0], w.lookAt[1]);
    if (!instant) G.busy = false;
    if (w.onArrive) w.onArrive(w);
  };
  if (instant) { go(); return; }
  if (G.busy) return;
  G.busy = true; sfx.steps(2, 0.3);
  const k = slow();
  fadeTo(0.94, 0.2 * k, () => { go(); fadeTo(0, 0.3 * k); });
}

export function later(sec, fn) { const t = { t: sec, fn }; G.timers.push(t); return t; }
export function cancel(t) { const i = G.timers.indexOf(t); if (i >= 0) G.timers.splice(i, 1); }

function makeCtx(seed) {
  const root = new THREE.Group();
  const c = {
    root, rng: mulberry32(seed),
    add(...objs) { root.add(...objs); return objs[0]; },
    tick(fn) { G.areaTickers.add(fn); return fn; },
    untick(fn) { G.areaTickers.delete(fn); },
    after: later, cancel,

    // Teleport waypoint. Options: y, hidden, label, text (floating sign), color, onArrive, onSelect, lookAt:[x,z]
    wp(x, z, o = {}) {
      const g = new THREE.Group(), color = o.color ?? 0x58e0d0, y = o.y || 0;
      g.position.set(x, y, z);
      const ring = mesh(new THREE.RingGeometry(0.3, 0.45, 24), B(color, { transparent: true, opacity: 0.85, side: THREE.DoubleSide }), 0, 0.05, 0);
      ring.rotation.x = -Math.PI / 2;
      g.add(ring, mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), B(color, { transparent: true, opacity: 0.4 }), 0, 0.8, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.9, 8), B(0, { visible: false }), 0, 0.95, 0));
      if (o.text) {
        const l = label(o.text, 1.7, 0.36, { bg: 'rgba(8,16,20,0.85)', border: o.color ? '#ffd45a' : '#4fb3a8', fg: '#fff', fs: 60 });
        l.position.y = 2.15; g.add(l); bills.push(l);
      }
      const w = {
        x, y, z, obj: g, enabled: !o.hidden, onArrive: o.onArrive, lookAt: o.lookAt,
        refresh() { g.visible = w.enabled && cur !== w; },
        enable(b = true) { w.enabled = b; w.refresh(); return w; },
      };
      g.userData = { onSelect: () => (o.onSelect ? o.onSelect(w) : moveTo(w)), label: o.label ?? o.text ?? 'Move here', range: o.range ?? 26, dwell: 1.1 };
      root.add(g); G.interactables.push(g); w.refresh();
      return w;
    },

    // Gold marker that triggers fn (area exits, doors).
    exit(x, z, text, fn, o = {}) { return c.wp(x, z, { color: 0xffc94a, text, onSelect: fn, ...o }); },

    // Make an object selectable by gaze. Adds a floating marker and a generous invisible hit area.
    item(obj, lab, fn, o = {}) {
      if (!obj.parent) root.add(obj);
      obj.updateWorldMatrix(true, true);
      const b = new THREE.Box3().setFromObject(obj);
      if (o.marker !== false) {
        const mk = mesh(new THREE.OctahedronGeometry(0.07), B(0xffd45a));
        b.getCenter(mk.position); mk.position.y = b.max.y + 0.22; mk.userData.baseY = mk.position.y;
        root.add(mk); obj.userData.marker = mk; markers.push(mk);
      }
      if (o.hit !== false) {
        const hit = mesh(new THREE.SphereGeometry(o.hit ?? 0.32, 8, 6), B(0, { visible: false }));
        b.getCenter(hit.position); root.add(hit);
        hit.userData.proxyFor = obj; obj.userData.proxy = hit; G.interactables.push(hit);
      }
      obj.userData.onSelect = () => fn(obj); obj.userData.label = lab; obj.userData.range = o.range ?? 5.5; obj.userData.dwell = o.dwell ?? 1.2;
      G.interactables.push(obj);
      return obj;
    },
    // Stop an object being selectable (it stays in the world).
    unmark(obj) {
      for (const t of [obj, obj.userData.proxy]) { const i = G.interactables.indexOf(t); if (i >= 0) G.interactables.splice(i, 1); }
      if (obj.userData.proxy) { obj.userData.proxy.removeFromParent(); obj.userData.proxy = null; }
      if (obj.userData.marker) { const i = markers.indexOf(obj.userData.marker); if (i >= 0) markers.splice(i, 1); obj.userData.marker.removeFromParent(); obj.userData.marker = null; }
      obj.userData.onSelect = null;
      if (G.hover === obj) G.hover = null;
    },
    remove(obj) { c.unmark(obj); obj.removeFromParent(); },
    pickup(obj, id, fn, n = 1) {
      return c.item(obj, 'Take: ' + ITEMS[id].name, () => { c.remove(obj); give(id, n); sfx.pickup(); say('Picked up: ' + ITEMS[id].name); if (fn) fn(); });
    },
    // start(waypoint, lookX, lookZ)
    start(w, lx, lz) { c._start = { w, lx, lz }; },
    onEnter(fn) { c._enter = fn; },
    // Countdown shown as subtitles. Returns a function that cancels it.
    countdown(sec, text, onExpire) {
      let t = sec, shown = -1;
      const tk = c.tick((dt) => {
        t -= dt;
        const s = Math.ceil(t);
        if (s !== shown && s > 0) { shown = s; say(`${text}  ${s}`, 1.3); }
        if (t <= 0) { c.untick(tk); onExpire(); }
      });
      return () => c.untick(tk);
    },
  };
  return c;
}

export function goArea(name) {
  if (G.switching) return;
  G.switching = true; G.busy = true;
  closePanel();
  fadeTo(1, 0.6, async () => {
    teardown();
    const def = G.areas[name];
    if (def.waitModels) { say('Loading...', 30); await Promise.race([G.modelsReady, sleep(def.waitModels)]); }
    if (G.texReady) await Promise.race([G.texReady, sleep(8000)]);
    S.area = name;
    if (def.title && !S.found.includes(name)) S.found.push(name);
    if (def.title) save();
    setEnv(def.env); ambience(def.env.amb);
    const c = makeCtx(name.length * 7919 + name.charCodeAt(0));
    G.root = c.root; G.scene.add(c.root);
    G.playing = !!def.title;
    G.rig.position.set(0, 0, 0); G.rig.rotation.set(0, 0, 0);
    if (def.env.sky) c.root.add(sky({ horizon: def.env.bg, ...def.env.sky }));
    def.build(c);
    if (c._start) { moveTo(c._start.w, true); face(c._start.lx, c._start.lz); }
    G.flash.visible = G.playing && has('flashlight');
    refreshBelt();
    G.switching = false; G.busy = false;
    fadeTo(0, 0.9);
    if (def.title) say(def.title, 4.5);
    if (c._enter) c._enter();
  });
}

const tmp = new THREE.Vector3();
// Per-frame world update (markers bob, signs face the player, area timers).
export function updateWorld(dt) {
  for (let i = 0; i < markers.length; i++) { const m = markers[i]; m.position.y = m.userData.baseY + Math.sin(G.now * 2.5 + i) * 0.04; m.rotation.y = G.now * 1.5; }
  if (bills.length) {
    camPos(tmp);
    for (const b of bills) { const p = b.getWorldPosition(new THREE.Vector3()); b.lookAt(tmp.x, p.y, tmp.z); }
  }
  if (G.anims) for (const fn of G.anims) fn(dt, G.now);
  if (G.paused || G.dead) return;
  for (const fn of [...G.areaTickers]) fn(dt);
  for (const t of [...G.timers]) {
    t.t -= dt;
    if (t.t <= 0) { const i = G.timers.indexOf(t); if (i >= 0) { G.timers.splice(i, 1); t.fn(); } }
  }
}
