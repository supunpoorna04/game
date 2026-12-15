// Run state: health, inventory, flags, evidence, save/load.
import { G } from './core.js';

export const S = {};
export const hooks = { onDeath() {}, onDamage() {}, onChange() {} };

// Suggested damage values from the design document.
export const DMG = { minor: 10, major: 20, creature: 25, fall: 15, hazard: 5 };

export const ITEMS = {
  flashlight: { name: 'Flashlight', desc: 'Lights up dark places. It switches on by itself whenever you need it.' },
  map: { name: 'Island Map', desc: 'A folded map of the island. Look down and select MAP to open it.' },
  compass: { name: 'Compass', desc: 'Shows which way you are facing. Look down to read your heading. North is toward the lighthouse.' },
  bandage: { name: 'Bandage', heal: 15, use: 'You wrap the wound with a clean bandage.' },
  firstaid: { name: 'First-Aid Kit', heal: 40, use: 'You clean and dress your injuries with the first-aid kit.' },
  medpack: { name: 'Emergency Medical Pack', heal: 60, use: 'You use the emergency medical pack.' },
  battery: { name: 'Batteries', charge: 100, use: 'You swap in fresh batteries.' },
  key: { name: 'Laboratory Key', desc: 'A key tagged "LAB / STORE". It opens the village storage and the research laboratory.' },
  rope: { name: 'Rope', desc: 'A strong coil of rope. Useful for holding on in dangerous places.' },
  food: { name: 'Food and Water', desc: 'A tin of food and a bottle of clean water.' },
  diary: { name: 'Research Diary', desc: 'Dr. Amara Perera\'s diary. "I can never remember passwords, so I used our project name, ECHO, followed by the year we arrived: 2031."' },
  mapfrag: { name: 'Map Fragment', desc: 'A torn piece of map. It marks the route from the village to the research laboratory (grid D4).' },
  card: { name: 'Access Card', desc: 'A staff access card for the computer center across the river.' },
  datakey: { name: 'Data Key', desc: 'A data key from the laboratory. It unlocks the central computer system.' },
  code: { name: 'Station Access Code', desc: 'Decoded from binary in the computer center: 3 7 1 9.' },
  lhcode: { name: 'Lighthouse Relay Code', desc: 'From the secret room: relay code LH-52.' },
  hiddenmap: { name: 'Hidden Island Map', desc: 'Shows an ancient temple at grid B2 and a signal relay inside the lighthouse (C1).' },
  record: { name: 'Temple Record', desc: 'An ancient stone record. Its key sequence reads: circle, triangle, square  ( ●  ▲  ■ ).' },
};

// Evidence ids: jclue, diary, labnotes, video, records, record. The Good Ending needs the three research records.
export const KEY_EVIDENCE = ['labnotes', 'video', 'records'];

const KEY = 'iotf-save-v1';

export function newRun() {
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, { hp: 100, battery: 100, area: 'beach', inv: {}, flags: {}, found: [], evidence: [], objective: '' });
  hooks.onChange();
}
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage unavailable */ } }
export function hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }
export function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.area && d.hp > 0) { newRun(); Object.assign(S, d); hooks.onChange(); return true; }
  } catch { /* corrupt save */ }
  return false;
}

export function damage(n, msg) {
  if (G.dead) return;
  S.hp = Math.max(0, S.hp - n);
  hooks.onDamage(n, msg);
  hooks.onChange();
  if (S.hp <= 0) hooks.onDeath();
}
export function heal(n) { S.hp = Math.min(100, S.hp + n); hooks.onChange(); }
export function status() { const h = S.hp; return h > 70 ? 'NORMAL' : h > 40 ? 'INJURED' : h > 20 ? 'WEAK' : h > 0 ? 'CRITICAL' : 'DEAD'; }
// Movement slow-down factor: the weaker the player, the slower each move.
export function slow() { const h = S.hp; return h > 70 ? 1 : h > 40 ? 1.5 : h > 20 ? 2.2 : 3.2; }

export function give(id, n = 1) { S.inv[id] = (S.inv[id] || 0) + n; hooks.onChange(); }
export const has = (id) => (S.inv[id] || 0) > 0;
export function take(id) { if (has(id)) { S.inv[id]--; hooks.onChange(); } }
export function evidence(id) { if (!S.evidence.includes(id)) S.evidence.push(id); }
export function once(k) { if (S.flags[k]) return false; S.flags[k] = 1; return true; }
export function setObjective(t) { S.objective = t; hooks.onChange(); }
