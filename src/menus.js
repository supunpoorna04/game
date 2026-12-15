// Inventory, island map, pause menu, game over.
import { G } from './core.js';
import { openPanel, info, closePanel, fadeTo, refreshBelt } from './ui.js';
import { sfx } from './audio.js';
import { S, ITEMS, has, take, heal, status, newRun, clearSave } from './state.js';
import { goArea } from './world.js';

export const HOW_TO = 'LOOK around by moving your head.\nSELECT by aiming the centre dot at something and holding still until the ring fills. You can also press the Cardboard button or tap the screen.\nMOVE by selecting the glowing blue markers. Gold markers are doors and exits.\nLOOK DOWN to see your health, compass and objective, and to open the MAP, your ITEMS or PAUSE.\nIf your health reaches zero the whole story restarts from the beach.';

export function openInventory() {
  const ids = Object.keys(S.inv).filter(has);
  const buttons = ids.map((id) => {
    const it = ITEMS[id];
    return { label: it.name + (S.inv[id] > 1 ? ' x' + S.inv[id] : '') + (it.heal ? `  (+${it.heal} HP)` : it.charge ? '  (recharge light)' : ''), fn: () => useItem(id) };
  });
  buttons.push({ label: 'Close' });
  openPanel({
    title: 'Inventory', pause: true, width: 2.6, cols: 3, btnH: 0.22,
    text: `Health: ${S.hp} / 100 (${status()}).  Flashlight: ${has('flashlight') ? Math.round(S.battery) + '%' : 'none'}.  Evidence: ${S.evidence.length} of 6.\n${ids.length ? 'Select an item to use it or read about it.' : 'You are carrying nothing yet.'}`,
    buttons,
  });
}

function useItem(id) {
  const it = ITEMS[id], back = { pause: true };
  if (it.charge) {
    if (S.battery > 70) { info(it.name, `The flashlight still has ${Math.round(S.battery)}% power. Save these for later.`, openInventory, 'Back', back); return; }
    take(id); S.battery = 100; S.flags.lowBatt = 0; S.flags.deadBatt = 0; sfx.good(); refreshBelt();
    info(it.name, `${it.use} The flashlight is back to full power.`, openInventory, 'Back', back); return;
  }
  if (!it.heal) { info(it.name, it.desc, openInventory, 'Back', back); return; }
  if (S.hp >= 100) { info(it.name, 'You are already at full health. Save it for later.', openInventory, 'Back', back); return; }
  take(id); heal(it.heal); sfx.good();
  info(it.name, `${it.use} Health is now ${S.hp} / 100.`, openInventory, 'Back', back);
}

// Map grid: columns A-F (west to east), rows 1-6 (north to south).
const LOC = {
  beach: ['C', 6, 'Arrival Beach'], jungle: ['C', 5, 'Dark Jungle'], village: ['B', 4, 'Village'], lab: ['D', 4, 'Laboratory'],
  bridge: ['E', 4, 'Old Bridge'], compcenter: ['F', 3, 'Computer Center'], temple: ['B', 2, 'Temple'], lighthouse: ['C', 1, 'Lighthouse'],
  entrance: ['E', 2, 'Hidden Entrance'],
};
const ORDER = ['beach', 'jungle', 'village', 'lab', 'bridge', 'compcenter', 'temple', 'lighthouse', 'entrance'];
const HERE = { tunnel: 'entrance', station: 'entrance' };

export function openMap() {
  if (!has('map')) { info('Island Map', 'You do not have a map yet.', null, 'Close', { pause: true }); return; }
  const known = (k) => S.found.includes(k) || k === 'lighthouse' || (k === 'temple' && has('hiddenmap')) || (k === 'entrance' && S.flags.entranceKnown)
    || (k === 'lab' && has('mapfrag'));
  const here = HERE[S.area] || S.area;
  openPanel({
    title: 'Island Map', pause: true, width: 2.4,
    text: `You are at: ${LOC[here] ? LOC[here][2] + ' (' + LOC[here][0] + LOC[here][1] + ')' : 'unknown'}.  North is up.\nNext: ${S.objective || '—'}`,
    custom: {
      h: 560,
      draw(c, w, h) {
        const m = 46, cw = (w - m) / 6, chh = (h - m) / 6;
        c.fillStyle = '#0d2530'; c.fillRect(m, m, w - m, h - m);
        c.fillStyle = '#23402c'; c.beginPath(); c.ellipse(m + (w - m) / 2, m + (h - m) / 2, (w - m) * 0.46, (h - m) * 0.45, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1;
        c.font = '600 26px system-ui, sans-serif'; c.fillStyle = '#9fb4b8'; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let i = 0; i < 6; i++) {
          c.fillText('ABCDEF'[i], m + cw * (i + 0.5), m / 2); c.fillText(String(i + 1), m / 2, m + chh * (i + 0.5));
          c.strokeRect(m + cw * i, m, cw, h - m); c.strokeRect(m, m + chh * i, w - m, chh);
        }
        const pos = (k) => [m + cw * ('ABCDEF'.indexOf(LOC[k][0]) + 0.5), m + chh * (LOC[k][1] - 0.5)];
        c.strokeStyle = '#e8c15a'; c.lineWidth = 3; c.setLineDash([8, 8]); c.beginPath();
        let first = true;
        for (const k of ORDER) { if (!S.found.includes(k)) continue; const [x, y] = pos(k); if (first) { c.moveTo(x, y); first = false; } else c.lineTo(x, y); }
        c.stroke(); c.setLineDash([]);
        for (const k of ORDER) {
          const [x, y] = pos(k);
          if (!known(k)) continue;
          c.fillStyle = k === here ? '#ff6a4a' : S.found.includes(k) ? '#6fd3c7' : '#e8c15a';
          c.beginPath(); c.arc(x, y - 14, k === here ? 12 : 9, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#fff'; c.font = '600 21px system-ui, sans-serif'; c.fillText(LOC[k][2], x, y + 14, cw * 1.6);
        }
        if (S.found.includes('village')) { c.fillStyle = '#ff8a8a'; c.font = '700 22px system-ui, sans-serif'; const [x, y] = pos('village'); c.fillText('+ medical', x, y + 38); }
      },
    },
    buttons: [{ label: 'Close' }],
  });
}

export function openPause() {
  const buttons = [
    { label: 'Resume' },
    { label: 'How to play', fn: () => info('How to play', HOW_TO, openPause, 'Back', { pause: true, fontSize: 32 }) },
    { label: 'Quit to main menu', fn: () => goArea('menu') },
  ];
  if (G.mode !== 'screen') buttons.push({ label: 'Take off headset (exit VR)', fn: () => G.exitVR && G.exitVR() });
  openPanel({ title: 'Paused', pause: true, text: 'The island waits. Your progress is saved at the start of each area.', buttons });
}

export function gameOver() {
  G.dead = true; G.busy = false;
  G.timers.length = 0; G.areaTickers.clear();
  clearSave(); closePanel();
  fadeTo(0.55, 1.2);
  openPanel({
    system: true, title: 'YOU DIED',
    text: 'The island has taken another visitor.\n\nAll progress, items and clues are lost. The story begins again at the Arrival Beach.',
    buttons: [{ label: 'Restart Game', fn: () => { G.dead = false; newRun(); goArea('beach'); } }],
  });
}

// Shared failed-ending / final screens.
export function endScreen(title, text) {
  clearSave();
  openPanel({ system: true, title, text, fontSize: 34, buttons: [{ label: 'Return to main menu', fn: () => { G.dead = false; goArea('menu'); } }] });
}
