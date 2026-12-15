// Low-poly procedural building blocks and optional GLB model loading.
import { THREE, G } from './core.js';
import { label } from './ui.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const M = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
export const B = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const mat = (c) => (typeof c === 'number' ? M(c) : c);

export function mesh(geo, material, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); return m; }
export const box = (w, h, d, c, x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), mat(c), x, y, z);
export const cyl = (rt, rb, h, c, x = 0, y = 0, z = 0, seg = 10) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(c), x, y, z);
export const sph = (r, c, x = 0, y = 0, z = 0, detail = 1) => mesh(new THREE.IcosahedronGeometry(r, detail), mat(c), x, y, z);

export function ground(r, color, y = 0) {
  const m = mesh(new THREE.CircleGeometry(r, 40), M(color), 0, y, 0); m.rotation.x = -Math.PI / 2; return m;
}
export function floor(w, d, c, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.PlaneGeometry(w, d), mat(c), x, y, z); m.rotation.x = -Math.PI / 2; return m;
}
export function water(w, d, color = 0x12304a) {
  return floor(w, d, new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.9 }));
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
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(palm ? 0.11 : 0.2, palm ? 0.2 : 0.4, 1, 6).translate(0, 0.5, 0), M(palm ? 0x6b5a3e : 0x33281c), n);
  const crownGeo = palm ? frondGeo() : new THREE.IcosahedronGeometry(1, 0);
  const crown = new THREE.InstancedMesh(crownGeo, M(0xffffff, palm ? { side: THREE.DoubleSide } : {}), n);
  pts.forEach(([x, z, s = 1], i) => {
    const h = (palm ? 6 : 5.2) * s;
    d.position.set(x, 0, z); d.rotation.set(0, i * 1.7, 0); d.scale.set(s, h, s); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    const cs = palm ? s : 2.3 * s;
    d.position.set(x, h, z); d.rotation.set(0, i * 2.1, 0); d.scale.set(cs, palm ? s : cs * 1.25, cs); d.updateMatrix(); crown.setMatrixAt(i, d.matrix);
    col.setHSL(0.34 + (i % 5) * 0.012, 0.5, (palm ? 0.2 : 0.13) + (i % 4) * 0.025); crown.setColorAt(i, col);
  });
  trunk.frustumCulled = false; crown.frustumCulled = false;
  g.add(trunk, crown);
  return g;
}

export function rocks(pts, color = 0x4a4f52) {
  const d = new THREE.Object3D();
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), M(color), pts.length);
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
export function cabin(w = 5, d = 5, h = 2.8, color = 0x5a4632) {
  const g = new THREE.Group(), t = 0.15, dw = 1.4, sw = (w - dw) / 2;
  g.add(box(w, 0.1, d, 0x3d3226, 0, 0.05, 0));
  g.add(box(w, h, t, color, 0, h / 2, -d / 2), box(t, h, d, color, -w / 2, h / 2, 0), box(t, h, d, color, w / 2, h / 2, 0));
  g.add(box(sw, h, t, color, -(dw + sw) / 2, h / 2, d / 2), box(sw, h, t, color, (dw + sw) / 2, h / 2, d / 2));
  g.add(box(dw, h - 2.15, t, color, 0, 2.15 + (h - 2.15) / 2, d / 2));
  const roof = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 1.7, 4), M(0x2e241c), 0, h + 0.85, 0);
  roof.rotation.y = Math.PI / 4; g.add(roof);
  return g;
}

// Closed interior room; the player stands inside the box.
export function room(w, d, h, wall = 0x39424a, floorC = 0x2a2f33) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, d), M(wall, { side: THREE.BackSide }), 0, h / 2, 0));
  g.add(floor(w, d, floorC, 0, 0.01, 0));
  return g;
}

export function table(w = 1.2, d = 0.7, h = 0.75, c = 0x4a3a2a) {
  const g = new THREE.Group();
  g.add(box(w, 0.07, d, c, 0, h, 0), box(w * 0.9, h, 0.06, c, 0, h / 2, -d * 0.35));
  return g;
}

// Desk with a monitor. The screen faces local +Z. Use group.screen.setText() to change it.
export function terminal(text, o = {}) {
  const g = new THREE.Group();
  g.add(box(1.6, 0.08, 0.8, 0x40464c, 0, 0.78, 0), box(1.5, 0.76, 0.06, 0x30353a, 0, 0.38, -0.3), box(0.96, 0.66, 0.08, 0x15181b, 0, 1.27, -0.15));
  const scr = label(text, 0.86, 0.56, { bg: '#031a12', fg: '#59ffb0', border: null, ppm: 360, fs: 44, radius: 6, ...o });
  scr.position.set(0, 1.27, -0.1); g.add(scr); g.screen = scr;
  return g;
}

export function crate(s = 0.7, c = 0x6b5434) {
  const g = new THREE.Group();
  g.add(box(s, s, s, c, 0, s / 2, 0), box(s * 1.04, s * 0.12, s * 1.04, 0x4a3a24, 0, s * 0.5, 0));
  return g;
}

// The island's shadow creature. Faces local +Z.
export function creature(s = 1, bodyColor = 0x020304) {
  const g = new THREE.Group(), dark = B(bodyColor);
  g.add(mesh(new THREE.CapsuleGeometry(0.3, 1.3, 4, 8), dark, 0, 1.6, 0));
  g.add(mesh(new THREE.IcosahedronGeometry(0.24, 1), dark, 0, 2.62, 0));
  for (const sx of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.035, 1.7, 6), dark, sx * 0.42, 1.45, 0); arm.rotation.z = sx * 0.13; g.add(arm);
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 1.0, 6), dark, sx * 0.16, 0.5, 0));
    g.add(mesh(new THREE.IcosahedronGeometry(0.034, 0), B(0xff4a3a), sx * 0.09, 2.65, 0.21));
  }
  g.body = dark;
  g.scale.setScalar(s);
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
