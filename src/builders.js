// Scenery building blocks: textured low-poly geometry, sky, water, weather, the creature, optional GLB models.
import { THREE, G } from './core.js';
import { label, canvasTex } from './ui.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// ---------------------------------------------------------------- materials and photo textures
// A surface can be a colour number, a ready material, or a texture name such as 'wood' (optionally 'wood#rrggbb' to tint it).
// tile = metres covered by one repeat of the photo. color = flat colour used if the image is missing.
const SURF = {
  sand: { tile: 4, color: 0x8a7a58, tint: 0xd8ccb0 },
  forest: { tile: 4, color: 0x1c2a1a, tint: 0x8a9a80 },
  dirt: { tile: 4, color: 0x2a2f22, tint: 0x9a9a88 },
  wood: { tile: 2.2, color: 0x5a4632, tint: 0xc8b8a0 },
  bark: { tile: 1.6, color: 0x33281c, tint: 0xa89888 },
  concrete: { tile: 3, color: 0x3c464e, tint: 0x9aa4ac },
  cfloor: { tile: 3, color: 0x24282c, tint: 0x8a8e92 },
  rock: { tile: 4, color: 0x3a3d40, tint: 0x9a9ea2 },
  metal: { tile: 2, color: 0x38424a, tint: 0x8a96a0 },
  stone: { tile: 2.6, color: 0x4a443a, tint: 0xb0a898 },
  leaves: { tile: 1, color: 0x1d4a28, tint: 0xffffff },
};
const TEX = {};

export function loadTextures() {
  const L = new THREE.TextureLoader();
  G.texReady = Promise.all(Object.keys(SURF).map((n) => L.loadAsync(`assets/textures/${n}.jpg`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.shared = true; TEX[n] = t;
  }).catch(() => { /* fall back to flat colour */ })));
  return G.texReady;
}

export const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const B = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

function surf(c) {
  if (typeof c !== 'string') return null;
  const [name, tint] = c.split('#');
  const s = SURF[name];
  return { ...s, name, map: TEX[name] || null, tintColor: tint ? parseInt(tint, 16) : s.tint };
}
// Returns { material, tile } for any surface description. tile is 0 for untextured surfaces.
function resolve(c, o = {}) {
  const s = surf(c);
  if (!s) return { material: typeof c === 'number' ? M(c, o) : c, tile: 0 };
  return s.map ? { material: M(s.tintColor, { map: s.map, ...o }), tile: s.tile } : { material: M(s.color, o), tile: 0 };
}
function scaleUV(geo, fn) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const [su, sv] = fn(i); uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
  return geo;
}

export function mesh(geo, material, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); return m; }

export function box(w, h, d, c, x = 0, y = 0, z = 0, o) {
  const { material, tile } = resolve(c, o), geo = new THREE.BoxGeometry(w, h, d);
  // Box faces come 4 vertices at a time in the order +x, -x, +y, -y, +z, -z.
  if (tile) scaleUV(geo, (i) => { const f = Math.floor(i / 4); return f < 2 ? [d / tile, h / tile] : f < 4 ? [w / tile, d / tile] : [w / tile, h / tile]; });
  return mesh(geo, material, x, y, z);
}
export function cyl(rt, rb, h, c, x = 0, y = 0, z = 0, seg = 10) {
  const { material, tile } = resolve(c), geo = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (tile) scaleUV(geo, () => [Math.max(1, Math.round((6.3 * Math.max(rt, rb)) / tile)), h / tile]);
  return mesh(geo, material, x, y, z);
}
export const sph = (r, c, x = 0, y = 0, z = 0, detail = 1) => mesh(new THREE.IcosahedronGeometry(r, detail), resolve(c).material, x, y, z);

export function ground(r, c, y = 0) {
  const { material, tile } = resolve(c, { flatShading: false }), geo = new THREE.CircleGeometry(r, 40);
  if (tile) scaleUV(geo, () => [(2 * r) / tile, (2 * r) / tile]);
  const m = mesh(geo, material, 0, y, 0); m.rotation.x = -Math.PI / 2; return m;
}
export function floor(w, d, c, x = 0, y = 0, z = 0) {
  const { material, tile } = resolve(c), geo = new THREE.PlaneGeometry(w, d);
  if (tile) scaleUV(geo, () => [w / tile, d / tile]);
  const m = mesh(geo, material, x, y, z); m.rotation.x = -Math.PI / 2; return m;
}

// Things that animate every frame (waves, rain, fireflies, creatures). Cleared when the area changes.
const anim = (fn) => { (G.anims || (G.anims = [])).push(fn); };

// Moving water with moonlight glints.
export function water(w, d, color = 0x12304a) {
  const sx = Math.min(48, Math.max(4, Math.round(w / 6))), sz = Math.min(32, Math.max(4, Math.round(d / 5)));
  const geo = new THREE.PlaneGeometry(w, d, sx, sz); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color, specular: 0x8fa8c8, shininess: 70, transparent: true, opacity: 0.93, flatShading: true }));
  const pos = geo.attributes.position, base = Float32Array.from(pos.array);
  let acc = 0;
  anim((dt, t) => {
    acc += dt; if (acc < 0.045) return; acc = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      pos.setY(i, Math.sin(x * 0.11 + t * 0.9) * 0.16 + Math.sin(z * 0.17 + t * 1.3) * 0.13 + Math.sin((x + z) * 0.05 + t * 0.5) * 0.2);
    }
    pos.needsUpdate = true;
  });
  return m;
}

// Night sky: gradient dome, optional moon, drifting cloud layer. opts: { top, horizon, moon, cloud (0-1) }
export function sky(o = {}) {
  const g = new THREE.Group(), top = new THREE.Color(o.top ?? 0x02040a), hor = new THREE.Color(o.horizon ?? 0x0a1522);
  const css = (c) => '#' + c.getHexString();
  const dt = canvasTex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(top)); gr.addColorStop(0.5, css(hor)); gr.addColorStop(1, css(hor)); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 12), new THREE.MeshBasicMaterial({ map: dt, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  if (o.moon !== false) {
    const mt = canvasTex(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      const gl = c.createRadialGradient(128, 128, 20, 128, 128, 128); gl.addColorStop(0, 'rgba(200,215,255,0.55)'); gl.addColorStop(0.3, 'rgba(160,185,240,0.16)'); gl.addColorStop(1, 'rgba(160,185,240,0)');
      c.fillStyle = gl; c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#eef2ff'; c.beginPath(); c.arc(128, 128, 30, 0, 7); c.fill();
      c.fillStyle = 'rgba(150,160,190,0.5)'; for (const [x, y, r] of [[118, 120, 8], [138, 136, 6], [132, 114, 4], [120, 140, 5]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    });
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshBasicMaterial({ map: mt, transparent: true, fog: false, depthWrite: false }));
    moon.position.set(-170, 300, 120).normalize().multiplyScalar(430); moon.lookAt(0, 0, 0); moon.renderOrder = -9; g.add(moon);
  }
  const cloud = o.cloud ?? 0.45;
  if (cloud > 0) {
    const ct = canvasTex(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      let a = 12345; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
      for (let i = 0; i < 70; i++) {
        const x = rnd() * 256, y = rnd() * 256, r = 18 + rnd() * 46;
        for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
          const gr = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gr; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
    });
    ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(3, 3);
    // Fade the cloud layer out toward the horizon so it has no visible edge.
    const fadeT = canvasTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#888'); gr.addColorStop(1, '#000'); c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshBasicMaterial({ map: ct, alphaMap: fadeT, color: o.cloudColor ?? 0x55627a, transparent: true, opacity: cloud, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    cl.rotation.x = Math.PI / 2; cl.position.y = 150; cl.renderOrder = -8; g.add(cl);
    anim((d) => { ct.offset.x += d * 0.004; ct.offset.y += d * 0.0015; });
  }
  return g;
}

// Rain that follows the player.
export function rain(n = 700) {
  const H = 14, R = 16, pos = [];
  let a = 99; const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * 2 * R, z = (rnd() - 0.5) * 2 * R, y = rnd() * H;
    for (const oy of [0, H]) pos.push(x, y + oy, z, x + 0.03, y + oy + 0.45, z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fb4d0, transparent: true, opacity: 0.32 }));
  m.frustumCulled = false;
  anim((dt, t) => { m.position.set(G.rig.position.x, G.rig.position.y - ((t * 17) % H), G.rig.position.z); });
  return m;
}

// Drifting points of light.
export function fireflies(pts, color = 0xd8ff7a) {
  const n = pts.length, arr = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dot = canvasTex(32, 32, (c) => { c.clearRect(0, 0, 32, 32); const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32); });
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color, map: dot, size: 0.11, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.frustumCulled = false;
  anim((dt, t) => {
    for (let i = 0; i < n; i++) {
      arr[i * 3] = pts[i][0] + Math.sin(t * 0.4 + i * 1.7) * 1.2; arr[i * 3 + 1] = 0.7 + (i % 5) * 0.35 + Math.sin(t * 0.7 + i) * 0.3; arr[i * 3 + 2] = pts[i][1] + Math.cos(t * 0.33 + i * 2.3) * 1.2;
    }
    g.attributes.position.needsUpdate = true;
    m.material.opacity = 0.55 + 0.4 * Math.sin(t * 2.2);
  });
  return m;
}

// Random points in a rectangle, skipping any the reject() test refuses. Returns [x, z, scale].
export function scatter(rng, n, x0, x1, z0, z1, reject, sMin = 0.8, sMax = 1.3) {
  const out = [];
  for (let i = 0, guard = 0; i < n && guard < n * 20; guard++) {
    const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0);
    if (reject && reject(x, z)) continue;
    out.push([x, z, sMin + rng() * (sMax - sMin)]); i++;
  }
  return out;
}

function frondGeo() {
  const pos = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), w = 0.38, lift = i % 2 ? 0.35 : 0.15;
    const P = (r, y, side) => [ca * r - sa * side, y, sa * r + ca * side];
    const b0 = P(0.1, 0, -0.08), b1 = P(0.1, 0, 0.08), m0 = P(1.3, lift, -w), m1 = P(1.3, lift, w), t = P(2.7, -0.75, 0);
    pos.push(...b0, ...b1, ...m1, ...b0, ...m1, ...m0, ...m0, ...m1, ...t);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function trees(pts, kind = 'jungle') {
  const g = new THREE.Group(), n = pts.length, d = new THREE.Object3D(), col = new THREE.Color(), palm = kind === 'palm';
  const bark = resolve(palm ? 'bark#c8b8a0' : 'bark');
  const tg = new THREE.CylinderGeometry(palm ? 0.11 : 0.2, palm ? 0.2 : 0.4, 1, 7).translate(0, 0.5, 0);
  if (bark.tile) scaleUV(tg, () => [1, 3]);
  const trunk = new THREE.InstancedMesh(tg, bark.material, n);
  const lobes = palm ? 1 : 3;
  const leaf = palm ? null : TEX.leaves;
  const crownGeo = palm ? frondGeo() : scaleUV(new THREE.IcosahedronGeometry(1, 1), () => [3, 2]);
  const crown = new THREE.InstancedMesh(crownGeo, M(0xffffff, palm ? { side: THREE.DoubleSide } : leaf ? { map: leaf } : {}), n * lobes);
  pts.forEach(([x, z, s = 1], i) => {
    const h = (palm ? 6 : 5.2) * s;
    d.position.set(x, 0, z); d.rotation.set(0, i * 1.7, 0); d.scale.set(s, h, s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    for (let k = 0; k < lobes; k++) {
      const cs = palm ? s : (k ? 1.5 : 2.2) * s, a = i * 2.1 + k * 2.4, off = k ? 1.3 * s : 0;
      d.position.set(x + Math.cos(a) * off, h + (k ? -0.9 * s * k * 0.6 : 0.3 * s), z + Math.sin(a) * off);
      d.rotation.set(k * 0.4, a, 0); d.scale.set(cs, palm ? s : cs * (k ? 0.85 : 1.1), cs); d.updateMatrix(); crown.setMatrixAt(i * lobes + k, d.matrix);
      if (palm) col.setHSL(0.34 + (i % 5) * 0.012, 0.5, 0.2 + (i % 4) * 0.025);
      else col.setHSL(0.3 + ((i + k) % 5) * 0.015, leaf ? 0.75 : 0.5, (leaf ? 0.42 : 0.13) + ((i + k) % 4) * (leaf ? 0.05 : 0.025));
      crown.setColorAt(i * lobes + k, col);
    }
  });
  trunk.frustumCulled = false; crown.frustumCulled = false;
  g.add(trunk, crown);
  return g;
}

export function rocks(pts, c = 'rock') {
  const d = new THREE.Object3D(), r = resolve(c);
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), r.material, pts.length);
  pts.forEach(([x, z, s = 1], i) => {
    d.position.set(x, s * 0.25, z); d.rotation.set(i * 0.9, i * 1.3, i * 0.5); d.scale.set(s, s * 0.7, s * 0.85); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
  });
  im.frustumCulled = false;
  return im;
}

function tuftGeo() {
  const pos = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, r = 0.05 + (i % 3) * 0.03, h = 0.3 + (i % 4) * 0.07, w = 0.035;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx * 2.6, h, cz * 2.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Grass tufts. Uses the stylized grass GLB when it is present, otherwise procedural blades.
export function grass(pts) {
  const g = new THREE.Group(), d = new THREE.Object3D(), col = new THREE.Color();
  const variants = G.models.grass && G.models.grass.length
    ? G.models.grass
    : [{ geometry: tuftGeo(), material: M(0xffffff, { side: THREE.DoubleSide }), tint: true, scale: 1 }];
  variants.forEach((v, vi) => {
    const subset = pts.filter((_, i) => i % variants.length === vi);
    if (!subset.length) return;
    const im = new THREE.InstancedMesh(v.geometry, v.material, subset.length);
    subset.forEach(([x, z, s = 1], i) => {
      d.position.set(x, 0, z); d.rotation.set(0, i * 2.4 + vi, 0); d.scale.setScalar(s * v.scale); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      if (v.tint) { col.setHSL(0.27 + ((i * 7) % 10) * 0.012, 0.5, 0.13 + ((i * 3) % 7) * 0.02); im.setColorAt(i, col); }
    });
    im.frustumCulled = false;
    if (!v.tint) im.userData.keep = true;
    g.add(im);
  });
  return g;
}

// Wooden cabin with a doorway on its local +Z side. The inside is open so the player can stand in it.
export function cabin(w = 5, d = 5, h = 2.8, c = 'wood') {
  const g = new THREE.Group(), t = 0.15, dw = 1.4, sw = (w - dw) / 2;
  g.add(box(w, 0.1, d, 'wood#8a7a68', 0, 0.05, 0));
  g.add(box(w, h, t, c, 0, h / 2, -d / 2), box(t, h, d, c, -w / 2, h / 2, 0), box(t, h, d, c, w / 2, h / 2, 0));
  g.add(box(sw, h, t, c, -(dw + sw) / 2, h / 2, d / 2), box(sw, h, t, c, (dw + sw) / 2, h / 2, d / 2));
  g.add(box(dw, h - 2.15, t, c, 0, 2.15 + (h - 2.15) / 2, d / 2));
  const roof = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 1.7, 4), resolve('wood#5a4a40').material, 0, h + 0.85, 0);
  roof.rotation.y = Math.PI / 4; g.add(roof);
  return g;
}

// Closed interior room; the player stands inside the box.
export function room(w, d, h, wall = 'concrete', floorC = 'cfloor') {
  const g = new THREE.Group();
  g.add(box(w, h, d, wall, 0, h / 2, 0, { side: THREE.BackSide }));
  g.add(floor(w, d, floorC, 0, 0.01, 0));
  return g;
}

export function table(w = 1.2, d = 0.7, h = 0.75, c = 'wood#a89078') {
  const g = new THREE.Group();
  g.add(box(w, 0.07, d, c, 0, h, 0), box(w * 0.9, h, 0.06, c, 0, h / 2, -d * 0.35));
  return g;
}

// Desk with a monitor. The screen faces local +Z. Use group.screen.setText() to change it.
export function terminal(text, o = {}) {
  const g = new THREE.Group();
  g.add(box(1.6, 0.08, 0.8, 'metal', 0, 0.78, 0), box(1.5, 0.76, 0.06, 'metal#707a84', 0, 0.38, -0.3), box(0.96, 0.66, 0.08, 0x15181b, 0, 1.27, -0.15));
  const scr = label(text, 0.86, 0.56, { bg: '#031a12', fg: '#59ffb0', border: null, ppm: 360, fs: 44, radius: 6, ...o });
  scr.position.set(0, 1.27, -0.1); g.add(scr); g.screen = scr;
  return g;
}

export function crate(s = 0.7, c = 'wood#b09a78') {
  const g = new THREE.Group();
  g.add(box(s, s, s, c, 0, s / 2, 0), box(s * 1.04, s * 0.12, s * 1.04, 'wood#6a5a48', 0, s * 0.5, 0));
  return g;
}

// The island's shadow creature. Faces local +Z. It sways and breathes while visible.
export function creature(s = 1, bodyColor = 0x020304) {
  const g = new THREE.Group(), dark = B(bodyColor), arms = [], eyes = [];
  const torso = mesh(new THREE.CapsuleGeometry(0.3, 1.3, 4, 8), dark, 0, 1.6, 0); g.add(torso);
  const head = mesh(new THREE.IcosahedronGeometry(0.24, 1), dark, 0, 2.62, 0); g.add(head);
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.4, 2.2, 0);
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.03, 1.8, 6), dark, 0, -0.9, 0); pivot.add(arm);
    for (let f = -1; f <= 1; f++) { const claw = mesh(new THREE.ConeGeometry(0.018, 0.3, 4), dark, f * 0.035, -1.9, 0); claw.rotation.x = Math.PI; pivot.add(claw); }
    pivot.rotation.z = sx * 0.13; pivot.userData.sx = sx; g.add(pivot); arms.push(pivot);
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 1.0, 6), dark, sx * 0.16, 0.5, 0));
    const eye = mesh(new THREE.IcosahedronGeometry(0.034, 0), B(0xff4a3a), sx * 0.09, 2.65, 0.21); g.add(eye); eyes.push(eye);
  }
  g.body = dark;
  g.scale.setScalar(s);
  const ph = Math.random() * 6;
  anim((dt, t) => {
    if (!g.visible) return;
    for (const a of arms) { a.rotation.x = Math.sin(t * 1.1 + ph + a.userData.sx) * 0.16; a.rotation.z = a.userData.sx * (0.13 + Math.sin(t * 0.7 + ph) * 0.04); }
    torso.scale.set(1 + Math.sin(t * 1.6 + ph) * 0.03, 1, 1 + Math.sin(t * 1.6 + ph) * 0.05);
    head.rotation.z = Math.sin(t * 0.5 + ph) * 0.22; head.position.x = Math.sin(t * 0.5 + ph) * 0.03;
    const blink = (t + ph) % 5 < 0.12; for (const e of eyes) e.visible = !blink;
  });
  return g;
}

export function stars(n = 300, r = 320, seed = 7) {
  const pos = []; let a = seed;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < n; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 0.95 + 0.05);
    pos.push(Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r, Math.sin(ph) * Math.sin(th) * r);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, fog: false }));
  p.frustumCulled = false;
  return p;
}

// ---------------------------------------------------------------- optional models
// Drop the Sketchfab downloads in assets/models/ (see assets/models/README.md). The game runs without them.

const MODEL_FILES = {
  house: ['assets/models/fantasy_house.glb', 'assets/models/fantasy_house/scene.gltf'],
  grass: ['assets/models/stylized_grass.glb', 'assets/models/stylized_grass/scene.gltf'],
};

async function tryLoad(loader, urls) {
  for (const url of urls) {
    try {
      const head = await fetch(url, { method: 'HEAD' });
      if (!head.ok) continue;
      return await loader.loadAsync(url);
    } catch (e) { console.warn('Model failed to load:', url, e); }
  }
  return null;
}

export function loadModels() {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  G.modelsReady = (async () => {
    const [house, gr] = await Promise.all([tryLoad(loader, MODEL_FILES.house), tryLoad(loader, MODEL_FILES.grass)]);
    if (gr) {
      const list = [];
      gr.scene.updateMatrixWorld(true);
      gr.scene.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        geo.computeBoundingBox();
        const b = geo.boundingBox, hgt = Math.max(0.001, b.max.y - b.min.y);
        geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        m.side = THREE.DoubleSide;
        list.push({ geometry: geo, material: m, tint: false, scale: 0.5 / hgt });
      });
      G.models.grass = list;
    }
    if (house) {
      const sc = house.scene, wrap = new THREE.Group();
      sc.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(sc), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      sc.position.set(-c.x, -b.min.y, -c.z);
      wrap.add(sc);
      wrap.scale.setScalar(HOUSE_FOOTPRINT / Math.max(size.x, size.z, 0.001));
      wrap.userData.keep = true;
      G.models.house = wrap;
    }
  })();
  return G.modelsReady;
}

// Width in metres the fantasy house model is scaled to in the village. Change this if it looks too big or small.
export const HOUSE_FOOTPRINT = 24;
