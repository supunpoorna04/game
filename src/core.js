// Shared engine state and small utilities.
import * as THREE from 'three';
export { THREE };

export const G = {
  areas: {},            // area definitions, registered by areas1.js / areas2.js
  interactables: [],    // gaze targets of the current area
  beltTargets: [],      // look-down menu buttons
  modal: null,          // open panel (blocks world interaction)
  tickers: new Set(),   // global per-frame callbacks (dt)
  areaTickers: new Set(), // per-area callbacks, cleared on area change, frozen while paused
  timers: [],           // per-area timers
  models: {},           // optional GLB models (house, grass)
  modelsReady: Promise.resolve(),
  mode: 'screen',       // 'xr' | 'cardboard' | 'screen'
  hover: null, now: 0, fade: 0,
  playing: false, paused: false, busy: false, switching: false, dead: false,
};

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Global tween: fn(k) with k from 0 to 1 over dur seconds. Not tied to an area.
export function tween(dur, fn, done) {
  let t = 0;
  const tk = (dt) => {
    t += dt;
    const k = dur <= 0 ? 1 : Math.min(1, t / dur);
    fn(k);
    if (k >= 1) { G.tickers.delete(tk); if (done) done(); }
  };
  G.tickers.add(tk);
  return tk;
}

export function camPos(v = new THREE.Vector3()) { return G.camera.getWorldPosition(v); }
export function camDir(v = new THREE.Vector3()) { return G.camera.getWorldDirection(v); }

// Compass heading in degrees, 0 = north (-Z), 90 = east (+X).
export function heading() {
  const d = camDir();
  return (Math.atan2(d.x, -d.z) * 180 / Math.PI + 360) % 360;
}
