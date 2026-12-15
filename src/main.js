// Bootstrap: renderer, VR modes (WebXR / Cardboard split-screen / flat screen), gaze input, main loop.
import { THREE, G } from './core.js';
import { initAudio, sfx } from './audio.js';
import { S, hooks, newRun, has } from './state.js';
import { initHud, setHoverLabel, setReticle, say, flashDamage, refreshBelt } from './ui.js';
import { loadModels, loadTextures } from './builders.js';
import { goArea, updateWorld } from './world.js';
import { openInventory, openMap, openPause, gameOver } from './menus.js';
import './areas1.js';
import './areas2.js';

const $ = (id) => document.getElementById(id);
const EYE = 1.6;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 600);
const rig = new THREE.Group();
camera.position.y = EYE; camera.rotation.order = 'YXZ';
rig.add(camera); scene.add(rig);
Object.assign(G, { renderer, scene, camera, rig });

G.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); scene.add(G.hemi);
G.sun = new THREE.DirectionalLight(0xffffff, 1); G.sun.position.set(-30, 60, 20); scene.add(G.sun);
G.flash = new THREE.SpotLight(0xfff0d0, 9, 26, 0.5, 0.6, 1);
G.flash.position.set(0.15, -0.15, 0); camera.add(G.flash);
const ft = new THREE.Object3D(); ft.position.set(0, 0, -1); camera.add(ft); G.flash.target = ft; G.flash.visible = false;

newRun();
initHud();
loadModels();
loadTextures();
G.beltActions = { MAP: openMap, ITEMS: openInventory, PAUSE: openPause };
hooks.onChange = refreshBelt;
hooks.onDamage = (n, msg) => { sfx.hurt(); flashDamage(); say(`${msg ? msg + '  ' : ''}-${n} HP`); };
hooks.onDeath = gameOver;

// ---------------------------------------------------------------- gaze selection
const ray = new THREE.Raycaster(); ray.far = 60;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
let dwell = 0, cool = 0;

function findTarget() {
  camera.getWorldPosition(v1); camera.getWorldDirection(v2);
  ray.set(v1, v2);
  const list = G.modal ? G.modal.targets : G.playing ? G.interactables.concat(G.beltTargets) : G.interactables;
  for (const h of ray.intersectObjects(list, true)) {
    let o = h.object, vis = true, t = null;
    while (o) {
      if (!o.visible) vis = false;
      if (!t) { if (o.userData.proxyFor) t = o.userData.proxyFor; else if (o.userData.onSelect) t = o; }
      o = o.parent;
    }
    if (!vis || !t || !t.userData.onSelect || t.userData.disabled) continue;
    for (o = t; o; o = o.parent) if (!o.visible) vis = false;
    if (!vis || h.distance > (t.userData.range ?? 5.5)) continue;
    return t;
  }
  return null;
}

function activate(t) { dwell = 0; cool = 0.7; setReticle(0); t.userData.onSelect(t); }

function updateGaze(dt) {
  const blocked = G.busy || G.switching || G.fade > 0.6;
  const t = blocked ? null : findTarget();
  if (t !== G.hover) {
    if (G.hover && G.hover.userData.hover) G.hover.userData.hover(false);
    G.hover = t; dwell = 0;
    if (t && t.userData.hover) t.userData.hover(true);
    setHoverLabel(t && !t.userData.ui ? t.userData.label : null);
  }
  cool = Math.max(0, cool - dt);
  if (!t || cool > 0) { setReticle(0); return; }
  dwell += dt;
  const need = t.userData.dwell ?? 1.2;
  setReticle(dwell / need);
  if (dwell >= need) activate(t);
}

// Cardboard button / screen tap / mouse click: select immediately.
function trigger() { initAudio(); if (G.hover && !G.busy && !G.switching) activate(G.hover); }

// ---------------------------------------------------------------- modes
let yaw = 0, pitch = 0, drag = null, moved = 0, orient = null;
const stereo = new THREE.StereoCamera(); stereo.aspect = 0.5; stereo.eyeSep = 0.064;
const zee = new THREE.Vector3(0, 0, 1), eul = new THREE.Euler(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

function onOrient(e) { if (e.alpha !== null || e.beta !== null) orient = e; }

function begin(mode) {
  initAudio();
  G.mode = mode;
  $('overlay').style.display = 'none';
  $('exit').style.display = mode === 'cardboard' ? 'block' : 'none';
  $('divider').style.display = mode === 'cardboard' ? 'block' : 'none';
  if (!G.started) { G.started = true; goArea('menu'); }
}

async function startXR() {
  initAudio();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    session.addEventListener('select', trigger);
    session.addEventListener('end', () => { camera.position.set(0, EYE, 0); camera.quaternion.identity(); yaw = pitch = 0; showOverlay(); });
    await renderer.xr.setSession(session);
    camera.position.set(0, 0, 0);
    begin('xr');
  } catch (e) {
    console.warn(e);
    $('btn-xr').querySelector('small').textContent = 'Could not start VR: ' + e.message;
  }
}

async function startCardboard() {
  initAudio();
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission();
  } catch (e) { console.warn(e); }
  window.addEventListener('deviceorientation', onOrient);
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not supported */ }
  try { await screen.orientation.lock('landscape'); } catch { /* not supported */ }
  try { G.wake = await navigator.wakeLock.request('screen'); } catch { /* not supported */ }
  begin('cardboard');
}

function showOverlay() {
  G.mode = 'screen';
  window.removeEventListener('deviceorientation', onOrient); orient = null;
  if (G.wake) { G.wake.release().catch(() => {}); G.wake = null; }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $('exit').style.display = 'none'; $('divider').style.display = 'none';
  $('overlay').style.display = 'flex';
  onResize();
}

G.exitVR = () => { const s = renderer.xr.getSession(); if (s) s.end(); else showOverlay(); };

$('btn-xr').addEventListener('click', startXR);
$('btn-cb').addEventListener('click', startCardboard);
$('btn-screen').addEventListener('click', () => begin('screen'));
$('exit').addEventListener('click', (e) => { e.stopPropagation(); G.exitVR(); });

if (navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
    $('btn-xr').disabled = !ok;
    $('btn-xr').querySelector('small').textContent = ok ? 'Google Cardboard and other WebXR headsets (recommended on Android Chrome).' : 'WebXR VR is not available in this browser. Use Cardboard split-screen instead.';
  }).catch(() => { $('btn-xr').querySelector('small').textContent = 'WebXR VR is not available here.'; });
} else {
  $('btn-xr').querySelector('small').textContent = window.isSecureContext ? 'WebXR is not available in this browser. Use Cardboard split-screen instead.' : 'WebXR needs HTTPS. Open the https:// address, or use the modes below.';
}

// Flat-screen look (mouse / touch drag) and tap-to-select for the non-XR modes.
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; moved = 0; });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (G.mode === 'screen') { yaw -= dx * 0.0045; pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * 0.0045)); }
});
window.addEventListener('pointerup', () => { if (drag && moved < 8 && G.mode !== 'xr') trigger(); drag = null; });
window.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') trigger(); });

function onResize() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);
document.addEventListener('visibilitychange', () => { if (document.hidden && G.playing && !G.modal && !G.dead) openPause(); });

// ---------------------------------------------------------------- loop
let last = performance.now(), beat = 0, breath = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min(0.1, (time - last) / 1000); last = time; G.now += dt;

  if (G.mode === 'screen') camera.rotation.set(pitch, yaw, 0);
  else if (G.mode === 'cardboard' && orient) {
    const r = Math.PI / 180, so = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * r;
    eul.set((orient.beta || 0) * r, (orient.alpha || 0) * r, -(orient.gamma || 0) * r, 'YXZ');
    camera.quaternion.setFromEuler(eul).multiply(q1).multiply(q0.setFromAxisAngle(zee, -so));
  }

  for (const fn of [...G.tickers]) fn(dt);
  updateWorld(dt);
  updateGaze(dt);

  if (G.playing && !G.dead && !G.paused) {
    // Flashlight battery: about 7 minutes per charge, then a weak emergency glow.
    if (has('flashlight')) {
      const before = Math.ceil((S.battery ?? 100) / 5);
      S.battery = Math.max(0, (S.battery ?? 100) - dt * (100 / 420));
      if (Math.ceil(S.battery / 5) !== before) refreshBelt();
      if (S.battery <= 25 && !S.flags.lowBatt) { S.flags.lowBatt = 1; say(has('battery') ? 'The flashlight is getting dim. Use the spare batteries in ITEMS.' : 'The flashlight is getting dim. Look for batteries.', 5); }
      if (S.battery <= 0 && !S.flags.deadBatt) { S.flags.deadBatt = 1; say('The flashlight is almost dead. Only a faint glow is left.', 5); }
      G.flash.intensity = S.battery > 25 ? 9 : S.battery > 0 ? (Math.random() < 0.06 ? 2 : 5.5) : 1.6;
    }
    if (S.hp <= 20) { beat -= dt; if (beat <= 0) { beat = 0.95; sfx.heartbeat(); } }
    if (S.hp <= 40) { breath -= dt; if (breath <= 0) { breath = S.hp <= 20 ? 3 : 4.5; sfx.breath(); } }
  }

  if (G.mode === 'cardboard') {
    const w = window.innerWidth, h = window.innerHeight;
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    stereo.update(camera);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, w / 2, h); renderer.setScissor(0, 0, w / 2, h); renderer.render(scene, stereo.cameraL);
    renderer.setViewport(w / 2, 0, w / 2, h); renderer.setScissor(w / 2, 0, w / 2, h); renderer.render(scene, stereo.cameraR);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  } else renderer.render(scene, camera);
});

// Small hook for testing from the browser console.
window.__game = { G, S, goArea, trigger, look: (y, p) => { yaw = y; pitch = p; } };
