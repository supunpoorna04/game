// Main menu, prologue and Missions 1-5a: Beach, Jungle, Village, Laboratory, Bridge.
import { THREE, G, tween, camPos, camDir } from './core.js';
import { sfx } from './audio.js';
import { S, DMG, damage, give, has, evidence, once, setObjective, newRun, loadSave, hasSave, clearSave } from './state.js';
import { label, say, info, pages, quiz, multi, timedChoice, openPanel, fadeTo } from './ui.js';
import { M, B, mesh, box, cyl, sph, ground, floor, water, scatter, trees, rocks, grass, cabin, room, table, terminal, crate, creature, stars, rain, fireflies } from './builders.js';
import { goArea, moveTo, hemi } from './world.js';
import { HOW_TO } from './menus.js';

const NIGHT = { bg: 0x0a1522, fog: 0.02, hemi: [0x5a7096, 0x2a2418, 1.15], sun: [0x8fa8d8, 0.9], sky: {} };

// Place a flat sign/note so that it faces a point.
function facing(obj, x, y, z, tx, tz) { obj.position.set(x, y, z); obj.lookAt(tx, y, tz); return obj; }
const put = (parent, obj) => { parent.add(obj); return obj; };
const note = (text, w = 0.42, h = 0.3) => label(text, w, h, { bg: '#d8cfae', fg: '#2a2418', border: '#8a7a50', fs: 40 });

function lighthouseFar(c, x, z, lampY) {
  c.add(mesh(new THREE.ConeGeometry(70, lampY - 20, 8), B(0x05080b), x, (lampY - 20) / 2 - 2, z));
  c.add(cyl(1.6, 2.4, 24, B(0x1a2026), x, lampY - 12, z));
  const lamp = c.add(sph(1.5, B(0xfff2a8, { fog: false }), x, lampY + 1, z));
  c.tick(() => { lamp.visible = (G.now % 3.2) < 0.5; });
}

// ---------------------------------------------------------------- main menu
G.areas.menu = {
  env: { bg: 0x060c14, fog: 0.008, hemi: [0x40506a, 0x0a0c10, 0.8], sun: [0x9fb5e0, 0.9], amb: 'beach', sky: { cloud: 0.3 } },
  build(c) {
    c.add(water(500, 500, 0x0b2233));
    c.add(box(4, 0.3, 4, 'wood', 0, 0.12, 0));
    c.add(stars(350));
    lighthouseFar(c, 0, -170, 60);
    const w = c.wp(0, 0, { hidden: true });
    c.start(w, 0, -1);
    c.onEnter(showMenu);
  },
};

function showMenu() {
  G.dead = false;
  const buttons = [{ label: 'New Game', fn: prologue }];
  if (hasSave()) buttons.push({ label: 'Continue', fn: () => { if (loadSave()) goArea(S.area); else showMenu(); } });
  buttons.push({ label: 'How to play', fn: () => info('How to play', HOW_TO, showMenu, 'Back', { fontSize: 32 }) });
  buttons.push({
    label: 'Credits',
    fn: () => info('Credits', 'Island of the Forgotten: an educational horror survival adventure for Google Cardboard.\nBuilt with three.js (MIT licence). Photo textures from Poly Haven (CC0).\nOptional models: "Fantasy House (with interior)" by CGMeller, CC BY-NC 4.0, and "Free Pack - Stylized Grass" by PolyOne Studio, CC BY 4.0, both from Sketchfab.', showMenu, 'Back', { fontSize: 32 }),
  });
  openPanel({ title: 'ISLAND OF THE FORGOTTEN', text: 'Survive the Island. Solve the Mysteries. Find Your Way Home.\n\nAim the dot at a button and hold still, or tap.', buttons });
}

function prologue() {
  clearSave(); newRun(); sfx.thunder();
  pages('Prologue: The Last Voyage', [
    'The year is 2042. You are part of a small research team, sailing to a remote tropical island to investigate strange signals and an old research site that stopped sending reports years ago.',
    'Without warning the sky turns black. The sea rises. The navigation system fails, the radio fills with static and the engine dies.\n\nA team member shouts a warning. Then a crash, and darkness.',
    'You wake on an unfamiliar beach beside the wrecked boat. You are alone. No phone signal. No radio.\n\nFar away, a lighthouse flashes.\n\n"The signal was not a warning about the storm. It was a warning about the island."',
  ], () => goArea('beach'));
}

// ---------------------------------------------------------------- Mission 1: Arrival Beach
G.areas.beach = {
  title: 'Mission 1: Arrival Beach',
  env: { ...NIGHT, amb: 'beach', sky: { moon: false, cloud: 0.85, cloudColor: 0x3a4456 } },
  build(c) {
    const r = c.rng;
    c.add(ground(70, 'sand'));
    c.add(rain());
    const sea = c.add(water(400, 140, 0x12304a)); sea.position.set(0, 0.06, 82);
    c.tick(() => { sea.position.y = 0.06 + Math.sin(G.now * 0.8) * 0.04; });
    c.add(trees(scatter(r, 70, -48, 48, -50, -14, (x) => Math.abs(x) < 2.6), 'palm'));
    c.add(trees([[-14, 2, 1.1], [15, -3, 1], [-18, -6, 1.2], [19, 5, 0.9], [11, -9, 1.1]], 'palm'));
    c.add(grass(scatter(r, 260, -30, 30, -18, -8, (x) => Math.abs(x) < 1.2, 0.8, 1.6)));
    c.add(rocks([[8, -7, 0.9], [9.5, -8.2, 0.6], [-11, -4, 1.1], [13, 6, 0.7], [-3, 10.5, 0.5]]));
    lighthouseFar(c, 0, -190, 66);

    // The wreck
    const boat = new THREE.Group();
    boat.add(box(5.6, 1.3, 2.2, 'wood#a89078', 0, 0.5, 0), box(1.9, 1.2, 1.6, 'wood#e8e4d6', -0.9, 1.6, 0));
    const mast = cyl(0.06, 0.08, 3.4, 0x40342a, 1.2, 1.9, 0); mast.rotation.z = -0.9; boat.add(mast);
    boat.position.set(4.6, 0, 9.6); boat.rotation.set(0, 0.5, 0.16); c.add(boat);

    const w0 = c.wp(0, 6), wBoat = c.wp(2.6, 7.4), wCr = c.wp(-5.6, 3.6), wMid = c.wp(0, -3), wEdge = c.wp(0, -10.5);
    c.start(w0, 0, -10);

    let exit;
    const check = () => {
      const left = ['flashlight', 'map', 'compass', 'bandage'].filter((k) => !has(k)).length + (S.flags.note ? 0 : 1);
      if (left) setObjective(`Search the wreck and the beach for supplies (${left} left to find).`);
      else { setObjective('Follow the path north into the jungle, toward the lighthouse.'); exit.enable(); }
    };

    c.pickup(facing(cyl(0.05, 0.065, 0.3, 0xd0a020), 1.7, 0.1, 9, 0, 0), 'flashlight', () => { G.flash.visible = true; say('Flashlight on. It will light dark places.'); check(); }).rotation.z = Math.PI / 2;
    c.item(facing(note('TEAM LOG'), 3.0, 1.35, 8.2, 2.6, 7.4), 'Read: team log', (o) => {
      c.remove(o); S.flags.note = 1; sfx.static(1.8);
      pages('Research team log', [
        'Day 1. We have lost the engine and the navigation system. If anyone finds this: the path into the jungle starts at the north end of the beach. The village is beyond it.',
        'The radio is dead, but I can still hear a voice in the static.\n\nThe signal was not a warning about the storm. It was a warning about the island.',
      ], () => { say('The broken radio hisses... then falls silent.'); check(); });
    });
    c.pickup(cyl(0.09, 0.09, 0.03, 0xc9a23a, 3.6, 0.06, 6.0), 'compass', () => {
      quiz({
        title: 'Using the compass',
        text: 'The compass needle points NORTH, toward the flashing lighthouse. Look down to see which way you are facing.\n\nIf you stand facing north, which direction is on your LEFT hand?',
        options: ['East', 'West', 'South', 'North'], answer: 1, cols: 2,
        explain: 'Right. Facing north, west is on your left and east is on your right. South is behind you.',
        onRight: check,
      });
    });
    const kit = crate(0.6, 'wood#c04a3a'); kit.position.set(-7.0, 0, 3.0); kit.add(facing(label('+', 0.3, 0.3, { bg: '#fff', fg: '#c00', border: null, fs: 80 }), 0, 0.3, 0.31, 0, 5));
    c.item(c.add(kit), 'Open: survival kit', (o) => { c.unmark(o); give('bandage', 2); sfx.pickup(); say('Survival kit: you take 2 bandages.'); check(); });
    c.add(crate(0.6)).position.set(-5.4, 0, 5.2);
    const mp = note('MAP'); mp.position.set(-5.4, 0.63, 5.2); mp.rotation.x = -Math.PI / 2;
    c.pickup(c.add(mp), 'map', () => { say('Island map. Look down and select MAP to read it.'); check(); });

    // Optional: weather signs
    c.item(facing(note('WEATHER\nLOG', 0.36, 0.3), -6.3, 0.9, 2.2, -5.6, 3.6), 'Read: weather log', (o) => {
      quiz({
        title: 'Reading the weather',
        text: 'The log lists what the crew saw before the storm: tall dark clouds, a sudden cold wind and falling air pressure.\n\nWhat do these signs usually mean?',
        options: ['A storm is coming', 'A clear, calm night', 'An earthquake', 'High tide only'], answer: 0, cols: 2,
        explain: 'Yes. Towering dark clouds, rising wind and falling pressure are classic warnings of an approaching storm.',
        onRight: () => c.unmark(o),
      });
    });

    exit = c.exit(0, -14.5, 'Jungle path (north)', () => goArea('jungle'), { hidden: true });

    // Horror: a silhouette between the trees that vanishes when you look straight at it.
    const fig = c.add(creature()); fig.position.set(-8, 0, -15.5); fig.visible = false; fig.lookAt(0, 0, -3);
    wMid.onArrive = () => { if (once('beachFig')) { fig.visible = true; say('...Is someone standing between the trees?'); } };
    const to = new THREE.Vector3();
    c.tick(() => {
      if (!fig.visible) return;
      to.copy(fig.position).setY(1.6).sub(camPos()).normalize();
      if (to.dot(camDir()) > 0.992) { fig.visible = false; say('It is gone. There is nobody there.'); }
    });
    wEdge.onArrive = () => { if (!exit.enabled) say('You should not enter the jungle without supplies.'); };

    // Storm
    let th = 9;
    c.tick((dt) => {
      th -= dt;
      if (th <= 0) { th = 12 + r() * 10; sfx.thunder(); const base = G.env.hemi[2]; hemi(base * 3.2); tween(0.35, (k) => { hemi(base * (3.2 - 2.2 * k)); }); }
    });

    c.onEnter(() => {
      check();
      if (once('tutorial')) info('You are alive', 'LOOK around by moving your head. AIM the centre dot at a glowing marker and hold still to move there.\n\nThings you can use have a small gold diamond above them. LOOK DOWN for your health, map and items.\n\nSearch the wreck and the beach.', null, 'Begin');
    });
  },
};

// ---------------------------------------------------------------- Mission 2: Dark Jungle
G.areas.jungle = {
  title: 'Mission 2: Dark Jungle',
  env: { bg: 0x050b08, fog: 0.05, hemi: [0x4a6a52, 0x101810, 1.0], sun: [0x6f8f7a, 0.4], amb: 'jungle', sky: { cloud: 0.5 } },
  build(c) {
    const r = c.rng;
    c.add(ground(80, 'forest'));
    c.add(box(2.4, 0.02, 64, 'dirt#b0a080', 0, 0.01, -7));
    c.add(fireflies(scatter(r, 36, -9, 9, -34, 24)));
    const clear = (x, z) => Math.abs(x) < 2.4 || (Math.abs(x) < 7 && z > -5 && z < 3) || (Math.abs(x) < 6 && z < -24 && z > -32);
    c.add(trees(scatter(r, 190, -34, 34, -46, 28, clear, 0.8, 1.6)));
    c.add(grass(scatter(r, 420, -10, 10, -40, 26, (x) => Math.abs(x) < 1.1, 0.8, 1.8)));
    c.add(rocks(scatter(r, 14, -12, 12, -40, 24, (x) => Math.abs(x) < 2.5, 0.3, 0.8)));
    setObjective('Follow the jungle path north. Watch for warning signs.');

    const w0 = c.wp(0, 22), w1 = c.wp(0.4, 14), w2 = c.wp(-0.3, 6);
    const wL = c.wp(-4.6, -1, { label: 'Left path: dark, wet ground' }), wR = c.wp(4.2, -1, { label: 'Right path: stepping stones' });
    const w4 = c.wp(0.4, -9, { hidden: true }), w5 = c.wp(0, -17, { hidden: true }), w6 = c.wp(0, -25, { hidden: true });
    const exit = c.exit(0, -35, 'To the village', () => goArea('village'), { hidden: true });
    c.start(w0, 0, 0);

    // Marked tree with a number pattern
    c.add(cyl(0.45, 0.6, 5, 'bark', 2.9, 2.5, 13));
    const marks = facing(label('3   6   9   12   ?', 0.9, 0.26, { bg: '#2a2016', fg: '#f0e6c8', border: '#5a4a30' }), 2.4, 1.5, 13.3, 0.4, 14);
    c.item(c.add(marks), 'Inspect: marks cut into the tree', (o) => {
      quiz({
        title: 'Marks on the tree', text: 'Someone carved numbers into the bark: 3, 6, 9, 12, ?\n\nWhich number comes next?',
        options: ['13', '14', '15', '18'], answer: 2, cols: 2,
        explain: 'Yes: the pattern adds 3 each time. Fifteen paces from the tree you find a hidden pouch with a bandage inside.',
        onRight: () => { c.unmark(o); give('bandage'); sfx.pickup(); },
      });
    });

    // Fork: warning sign, unstable mud on the left, stepping stones on the right
    c.add(cyl(0.05, 0.05, 1.5, 0x4a3a24, -1.9, 0.75, 4.2));
    const sign = facing(label('!  UNSTABLE GROUND\n<<< WEST', 0.9, 0.42, { bg: '#c9a21a', fg: '#1a1400', border: '#1a1400' }), -1.9, 1.5, 4.2, -0.3, 6);
    c.item(c.add(sign), 'Read: warning sign', () => info('Warning sign', 'A yellow sign with an exclamation mark is a hazard warning. The arrows point WEST: the ground on the west (left) path is unstable.\n\nOn a map, symbols like this tell you which routes are safe before you walk them.'));
    const mud = c.add(mesh(new THREE.CircleGeometry(2.6, 16), M(0x0b0d08), -4.6, 0.03, -1)); mud.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) c.add(cyl(0.38, 0.42, 0.1, 0x5a5d5a, 2.4 + (i % 3) * 1.1, 0.05, -2.2 + Math.floor(i / 3) * 1.6 + (i % 2) * 0.4, 7));
    wL.onArrive = () => {
      sfx.door(); damage(DMG.fall, 'The wet ground collapses under you!');
      c.after(1.2, () => { moveTo(w2); say('You drag yourself back to the fork. The other path looked firmer.'); });
    };
    wR.onArrive = () => { w4.enable(); if (once('stones')) say('The stones hold. Broken branches show someone came this way recently.'); };

    // Trap: something falls from the branches
    const net = c.add(mesh(new THREE.PlaneGeometry(2.6, 2.6, 6, 6), B(0x6b5a3a, { wireframe: true }), 0.4, 6, -11)); net.rotation.x = -Math.PI / 2; net.visible = false;
    w4.onArrive = () => {
      if (!once('netTrap')) return;
      sfx.creak();
      const drop = (hit) => { net.visible = true; tween(0.5, (k) => { net.position.y = 6 - 5.8 * k; }); if (hit) damage(DMG.minor, 'A heavy net crashes down on you!'); else say('A weighted net slams into the path where you would have been standing.'); w5.enable(); };
      timedChoice({
        title: 'CRACK!', text: 'A branch groans above the path just ahead. Something heavy is shifting in the leaves.', seconds: 8,
        options: [
          { label: 'Stop and step back', fn: () => drop(false) },
          { label: 'Keep walking forward', fn: () => drop(true) },
          { label: 'Run under it quickly', fn: () => drop(true) },
        ],
        onTimeout: () => drop(true),
      });
    };

    // Abandoned equipment
    c.add(crate(0.7)).position.set(1.8, 0, -17.6);
    c.add(box(0.5, 0.6, 0.35, 0x2f4a3a, 1.7, 0.3, -16.6));
    c.pickup(c.add(box(0.14, 0.08, 0.2, 0x2a2a2a, 1.8, 0.78, -17.6)), 'battery');
    c.item(facing(note('TORN NOTE'), -1.5, 0.9, -17.4, 0, -17), 'Read: torn note', (o) => {
      c.remove(o); evidence('jclue');
      info('Torn note', '"Day 41. It follows the paths at dusk. It does not like to be seen, but it is not afraid of us.\n\nIf it comes for you, do not run. It is faster than you. HIDE, and wait until it passes.  - K."');
    });
    c.add(cyl(0.03, 0.03, 0.9, 0x4a3a24, -1.5, 0.45, -17.4));
    w5.onArrive = () => { w6.enable(); if (once('equip')) say('Abandoned equipment. Someone left in a hurry.'); };

    // Creature encounter with two hiding places
    const tree = new THREE.Group();
    tree.add(cyl(1.0, 1.25, 4.5, 'bark', 0, 2.25, 0, 9), box(0.9, 1.7, 0.2, B(0x000000), 0, 0.85, 1.1));
    tree.position.set(-3.8, 0, -27); tree.lookAt(0, 0, -25); c.add(tree);
    const shelter = new THREE.Group();
    const s1 = box(2.4, 0.1, 2.6, 'wood', 0, 1.1, 0); s1.rotation.x = 0.7; shelter.add(s1, cyl(0.06, 0.06, 1.9, 0x3a2c1e, -1.1, 0.95, 0.9), cyl(0.06, 0.06, 1.9, 0x3a2c1e, 1.1, 0.95, 0.9));
    shelter.position.set(3.8, 0, -28.5); shelter.lookAt(0, 0, -25); c.add(shelter);
    const beast = c.add(creature(1.15)); beast.visible = false;
    w6.onArrive = () => {
      if (!once('chase')) return;
      beast.position.set(0, 0, -11); beast.lookAt(0, 0, -25); beast.visible = true; sfx.growl();
      setObjective('HIDE! Choose a hiding place.');
      let hidden = false;
      const walk = c.tick((dt) => { beast.position.z -= dt * (hidden ? 3.2 : 1.25); });
      const finish = () => { c.untick(walk); beast.visible = false; exit.enable(); setObjective('Reach the abandoned village to the north.'); };
      const stop = c.countdown(10, 'Something is coming down the path behind you. HIDE!', () => {
        c.unmark(tree); c.unmark(shelter); sfx.growl();
        damage(DMG.creature, 'The creature strikes you and melts back into the trees.');
        finish();
      });
      const hide = (name) => () => {
        stop(); c.unmark(tree); c.unmark(shelter); hidden = true; G.busy = true;
        fadeTo(0.82, 0.5); sfx.steps(6, 0.6);
        say(`You slip into the ${name} and hold your breath...`, 5);
        c.after(5.5, () => { G.busy = false; fadeTo(0, 0.9); say('It searched... and moved on. It is gone, for now.'); finish(); });
      };
      c.item(tree, 'HIDE: hollow tree', hide('hollow tree'), { range: 12, hit: 1.2 });
      c.item(shelter, 'HIDE: abandoned shelter', hide('abandoned shelter'), { range: 12, hit: 1.2 });
    };
  },
};

// ---------------------------------------------------------------- Mission 3: Abandoned Village
function placeCabin(c, x, z, name, color) {
  const g = cabin(5, 5, 2.8, color);
  g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, 4 - z);
  const s = label(name, 2.2, 0.42, { bg: '#1a1410', fg: '#f0e6c8', border: '#8a7a50' }); s.position.set(0, 3.05, 2.62); g.add(s);
  c.add(g);
  return g;
}

G.areas.village = {
  title: 'Mission 3: Abandoned Village', waitModels: 20000,
  env: { ...NIGHT, bg: 0x080f18, fog: 0.028, amb: 'jungle' },
  build(c) {
    const r = c.rng;
    c.add(ground(60, 'dirt'));
    c.add(fireflies(scatter(r, 30, -18, 18, -8, 18)));
    const clearing = (x, z) => x * x + z * z < 23 * 23;
    c.add(trees(scatter(r, 150, -50, 50, -50, 50, clearing, 0.9, 1.6)));
    c.add(grass(scatter(r, 500, -22, 22, -22, 22, (x, z) => Math.abs(x) < 1 && z > -8, 0.8, 1.7)));
    c.add(stars(200));

    const w0 = c.wp(0, 18), wC = c.wp(0, 5);
    c.start(w0, 0, 0);
    const check = () => {
      const need = [['diary', 'the research diary'], ['key', 'a key'], ['mapfrag', 'the map fragment'], ['firstaid', 'first-aid supplies']].filter(([k]) => !has(k)).map(([, n]) => n);
      setObjective(need.length ? 'Search the village. Still to find: ' + need.join(', ') + '.' : 'Follow the map fragment east to the research laboratory.');
    };

    // House B: key, rope, food. A shadow passes the door.
    const hb = placeCabin(c, -11, 0, 'HOUSE', 'wood');
    const tb = table(); tb.position.set(0, 0, -1.7); hb.add(tb);
    const wB = c.wp(-11, 0, { label: 'Enter the house' });
    c.pickup(put(hb, box(0.2, 0.04, 0.08, 0xd0b040, -0.3, 0.82, -1.7)), 'key', check);
    c.pickup(put(hb, mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12), M(0xb89a6a), 0.3, 0.84, -1.7)), 'rope');
    const fc = crate(0.5); fc.position.set(1.7, 0, -1.2); hb.add(fc);
    c.item(fc, 'Take: food and water', (o) => { c.unmark(o); give('food'); sfx.pickup(); say('A tin of food and a bottle of water. Still sealed.'); });
    const shade = c.add(creature()); shade.visible = false;
    wB.onArrive = () => {
      if (!once('windowShadow')) return;
      say('Personal belongings, still here. They left in a hurry.');
      c.after(3, () => {
        shade.visible = true; shade.position.set(-6.5, 0, -6); sfx.steps(4, 0.35);
        const tk = c.tick((dt) => { shade.position.z += dt * 5; if (shade.position.z > 6) { shade.visible = false; c.untick(tk); say('A shadow crossed the doorway. When you look, nothing is there.'); } });
      });
    };

    // Storage: locked. Batteries and the map fragment.
    const st = placeCabin(c, 11, 0, 'STORAGE', 'wood#8a8478');
    const wS = c.wp(11, 0, { label: 'Storage (locked)', onSelect: (w) => { if (has('key')) moveTo(w); else { sfx.bad(); say('The storage door is locked. You need a key.'); } } });
    put(st, crate(0.8)).position.set(-1.5, 0, -1.5); put(st, crate(0.6)).position.set(1.6, 0, -1.6);
    c.pickup(put(st, box(0.14, 0.08, 0.2, 0x2a2a2a, 1.6, 0.66, -1.6)), 'battery');
    const mf = note('MAP\nFRAGMENT', 0.4, 0.3); mf.position.set(-1.5, 0.83, -1.5); mf.rotation.x = -Math.PI / 2; st.add(mf);
    c.pickup(mf, 'mapfrag', () => { say('The fragment marks a laboratory east of the village, at grid D4.'); check(); });
    wS.onArrive = () => { if (once('storeOpen')) say('The key turns. Dust hangs in the air.'); };

    // Medical room
    const md = placeCabin(c, 9, 12, 'MEDICAL ROOM  +', 'wood#d0d4d0');
    c.wp(9, 12, { label: 'Enter the medical room' });
    const cab = box(1.2, 1.6, 0.4, 0xd8dcdc, 0, 0.8, -2.1); md.add(cab);
    c.item(cab, 'Open: first-aid cabinet', (o) => {
      quiz({
        title: 'First-aid cabinet', text: 'The cabinet holds bandages, a first-aid kit, a torch and a tin of paint.\n\nWhich item is used to cover a wound and help stop bleeding?',
        options: ['Bandage', 'Torch', 'Paint', 'Compass'], answer: 0, cols: 2,
        explain: 'Correct. A clean bandage covers a wound and applies gentle pressure. In this game a bandage restores 15 HP and a first-aid kit restores 40 HP. (This is a game: for real injuries, get help from a trained adult.)',
        onRight: () => { c.unmark(o); give('bandage', 2); give('firstaid'); sfx.pickup(); say('You take 2 bandages and a first-aid kit.'); check(); },
      });
    });
    const poster = label('THE HUMAN BODY', 0.9, 0.5, { bg: '#e8e4d8', fg: '#7a1a1a', border: '#7a1a1a' }); poster.position.set(-2.4, 1.5, 0); poster.rotation.y = Math.PI / 2; md.add(poster);
    c.item(poster, 'Read: body poster', (o) => {
      quiz({
        title: 'The human body', text: 'The poster shows the organs of the body. One line is underlined in red:\n\n"This muscle pumps blood to every part of the body, about 70 times a minute."\n\nWhich organ is it?',
        options: ['Lungs', 'Heart', 'Stomach', 'Brain'], answer: 1, cols: 2,
        explain: 'Yes, the heart. When you are badly hurt in the game you will hear it beating faster. Behind the poster you find one more bandage.',
        onRight: () => { c.unmark(o); give('bandage'); sfx.pickup(); },
      });
    });

    // Radio with a damaged recording
    c.add(cyl(0.35, 0.35, 0.8, 0x3a4a52, 1.6, 0.4, 3.4));
    c.item(c.add(box(0.4, 0.26, 0.2, 0x22262a, 1.6, 0.93, 3.4)), 'Listen: radio', () => {
      sfx.static(2);
      info('Damaged recording', '"...signals are coming from BENEATH the island, not from the sea...\n...the main laboratory is still connected to the hidden network...\n...if the lights in the lab are on, it already knows you are..."\n\nThe recording loops back to static.');
    });

    // The researcher's house (the Fantasy House model when it is installed)
    if (G.models.house) { const h = G.models.house; h.position.set(0, 0, -24); c.add(h); } else {
      const big = cabin(9, 7, 3.4, 'wood#a08a78'); big.position.set(0, 0, -15); c.add(big);
      c.add(box(5, 2.4, 4, 'wood#907a68', 0, 4.4, -15.5), mesh(new THREE.ConeGeometry(4, 1.8, 4), M(0x2e241c), 0, 6.5, -15.5));
      c.add(cyl(0.5, 0.6, 6, 'stone', 3.6, 3, -17.5));
    }
    const inner = room(8, 7, 3, 'wood#a08a78', 'wood#7a6a58'); inner.position.y = -40; c.add(inner);
    const Y = -40;
    const in0 = c.wp(0, 2, { y: Y }), in1 = c.wp(0, -1.3, { y: Y });
    c.exit(0, -10, "Researcher's house", () => moveTo(in0));
    c.exit(2.8, 2.6, 'Leave the house', () => moveTo(wC), { y: Y });
    const desk = table(1.6, 0.8); desk.position.set(0, Y, -2.8); c.add(desk);
    c.add(box(1.9, 0.45, 0.95, 0x5a5048, -2.8, Y + 0.25, 0.5), box(0.9, 2.1, 0.35, 0x3a2c20, 3.4, Y + 1.05, -2));
    const diary = box(0.3, 0.06, 0.22, 0x7a1f1f, 0, Y + 0.82, -2.8);
    c.item(c.add(diary), 'Read: research diary', (o) => {
      c.remove(o); give('diary'); evidence('diary'); sfx.pickup();
      pages('Diary of Dr. Amara Perera', [
        'Final entries.\n"The signals are not natural. They repeat, like a program running in a loop. We have moved all our records to the central system across the river."',
        '"I can never remember passwords, so I built mine from two facts everyone here knows: our project name, ECHO, and the year we arrived, 2031. Kasun says that is a terrible idea. He is probably right."',
        '"The others are leaving tonight. The cameras keep turning to follow me, even when the power is off. If you are reading this, go to the laboratory. Take the key."',
      ], () => { sfx.voice(); say('A child\'s voice, from the empty corner: "...are you coming back?"', 5); check(); });
    });
    in0.onArrive = () => { if (once('doorSlam')) { sfx.door(); say('The door slams shut behind you.'); } };

    c.exit(17, -6, 'Path to the laboratory', () => {
      const miss = [['mapfrag', 'the route: find the map fragment'], ['key', 'a key for the laboratory'], ['diary', 'to know why they left: find the diary']].filter(([k]) => !has(k));
      if (miss.length) { sfx.bad(); say('Not yet. You still need ' + miss[0][1] + '.'); } else goArea('lab');
    });
    c.onEnter(() => { check(); if (once('villageIn')) say('Wooden houses. Open doors. A radio is still playing somewhere.', 5); });
  },
};

// ---------------------------------------------------------------- Mission 4: Research Laboratory
G.areas.lab = {
  title: 'Mission 4: Research Laboratory',
  env: { bg: 0x030506, fog: 0.03, hemi: [0x66727c, 0x15181a, 0.55], sun: [0x8090a0, 0.1], amb: 'indoor' },
  build(c) {
    c.add(room(12, 10, 3.2, 'concrete', 'cfloor'));
    setObjective('Restore power to the laboratory terminal.');
    const w0 = c.wp(0, 3.4), wT = c.wp(0, -2.5), wS = c.wp(-4, 0), wE = c.wp(4, 1);
    c.start(w0, 0, -5);

    let powered = false;
    const lamps = [-3, 3].map((x) => c.add(box(1.6, 0.06, 0.3, B(0x1a1d20), x, 3.15, 0)));
    c.tick(() => {
      if (!powered) return;
      const f = Math.random() < 0.05 ? 0.35 : 1;
      hemi(1.25 * f); for (const l of lamps) l.material.color.setHex(f < 1 ? 0x555a50 : 0xe8f0d8);
    });

    // Power panel (logic: output = MAIN AND BACKUP AND NOT OVERLOAD)
    c.add(box(0.12, 1.3, 1.7, 0x50585e, -5.9, 1.45, 0));
    const pl = label('POWER PANEL', 1.4, 0.3, { bg: '#1a1d20', fg: '#ffd45a', border: '#ffd45a' }); pl.position.set(-5.82, 2.3, 0); pl.rotation.y = Math.PI / 2; c.add(pl);
    const panel = c.add(box(0.1, 0.9, 1.3, 0x2a3036, -5.8, 1.4, 0));
    c.item(panel, 'Use: power panel', (o) => {
      multi({
        title: 'Power panel',
        text: 'A faded rule is printed inside the door:\n\nTERMINAL POWER = MAIN  AND  BACKUP  AND  NOT OVERLOAD\n\nSwitch ON only the switches that make the rule true, then test the circuit.',
        options: [{ label: 'MAIN breaker', correct: true }, { label: 'BACKUP fuse', correct: true }, { label: 'OVERLOAD bypass' }, { label: 'COOLING pump' }],
        testLabel: 'TEST CIRCUIT',
        onMistake: () => sfx.static(0.4),
        onDone: () => {
          c.unmark(o); powered = true; sfx.metal(); term.screen.setText('ISLAND RESEARCH\nTERMINAL 04\n> LOGIN REQUIRED');
          say('The lights flicker on. A terminal wakes up across the room.'); setObjective('Use the laboratory terminal.');
        },
      });
    });

    // Chemical shelf
    c.add(box(0.5, 2, 2.2, 0x4a4f52, 5.7, 1, 1));
    [0xb03030, 0x3060b0, 0x40a060, 0xc0a030].forEach((col, i) => c.add(cyl(0.07, 0.07, 0.26, col, 5.5, 1.35, 0.3 + i * 0.45)));
    const hz = label('HAZARD LABELS', 0.9, 0.3, { bg: '#c9a21a', fg: '#1a1400', border: '#1a1400' }); hz.position.set(5.42, 1.85, 1); hz.rotation.y = -Math.PI / 2;
    c.item(c.add(hz), 'Inspect: chemical shelf', (o) => {
      quiz({
        title: 'Laboratory safety', text: 'Each bottle has a warning label. One shows a FLAME inside a red diamond.\n\nWhat does that symbol warn you about?',
        options: ['Flammable: catches fire easily', 'Safe to drink', 'Radioactive', 'Very cold'], answer: 0,
        explain: 'Correct. The flame symbol means flammable. Never open or taste unknown chemicals: read the label first. A first-aid drawer under the shelf holds a bandage.',
        onRight: () => { c.unmark(o); give('bandage'); sfx.pickup(); },
      });
    });

    // Research notes (evidence)
    const nt = table(1.3, 0.7); nt.position.set(3.6, 0, -4.2); c.add(nt);
    const rn = note('RESEARCH\nNOTES', 0.4, 0.3); rn.position.set(3.6, 0.8, -4.1); rn.rotation.x = -Math.PI / 2;
    c.item(c.add(rn), 'Read: research notes', (o) => {
      info('Research record 17', 'SITE: Island Research Laboratory.\nPURPOSE: To record and study the repeating signals detected beneath the island.\nRESULT: The signal source is not geological. It reacts when it is observed.\nACTION: All records moved to the central server in the computer center beyond the river.', () => {
        quiz({
          title: 'Research record 17', text: 'According to the record, what was this laboratory built to study?',
          options: ['Signals from beneath the island', 'Ocean fish', 'The weather', 'Volcanic rock'], answer: 0, cols: 2,
          explain: 'Yes. Finding the PURPOSE line is how you pick out the key information in a scientific record. You keep the notes as evidence.',
          onRight: () => { c.remove(o); evidence('labnotes'); sfx.pickup(); },
        });
      });
    });

    // Terminal and the cabinet that opens by itself
    const term = terminal('NO POWER', { fg: '#4a5a52' }); term.position.set(0, 0, -4.3); c.add(term);
    c.add(box(1.1, 2.1, 0.7, 0x38424a, -3.6, 1.05, -4.5));
    const cdoor = c.add(box(1.0, 2.0, 0.06, 0x56626c, -3.6, 1.05, -4.12));
    const key = c.add(box(0.1, 0.05, 0.25, 0x30d0c0, -3.6, 1.2, -4.3)); key.visible = false;
    c.item(term, 'Use: terminal', () => {
      if (!powered) { say('The terminal is dead. Find a way to restore power.'); return; }
      quiz({
        title: 'Terminal 04: login check 1', text: 'ANSWER TO CONTINUE.\n\nA keyboard sends data INTO a computer. A monitor shows results coming OUT.\n\nWhat kind of device is a keyboard?',
        options: ['Input device', 'Output device', 'Storage device', 'Power supply'], answer: 0, cols: 2,
        explain: 'Correct. Input goes in (keyboard, mouse, sensor). The computer processes it. Output comes out (screen, speaker).',
        onRight: () => quiz({
          title: 'Terminal 04: login check 2', text: 'COMPLETE THE SEQUENCE.\n\n2,  3,  5,  8,  12,  ?\n\n(Hint: look at how much is added each time.)',
          options: ['15', '16', '17', '18'], answer: 2, cols: 2,
          explain: 'Correct: +1, +2, +3, +4, so next is +5. The answer is 17.\n\nACCESS GRANTED.',
          onRight: () => {
            c.unmark(term); term.screen.setText('USER DETECTED', { fg: '#ff5a4a' }); sfx.alarm(2);
            say('The monitor shows a live picture of YOU, from a camera you cannot see.', 5);
            c.after(4, () => {
              sfx.door(); tween(1.2, (k) => { cdoor.position.x = -3.6 - 1.05 * k; });
              key.visible = true;
              c.pickup(key, 'datakey', () => { give('card'); say('Beside the data key: an ACCESS CARD for the computer center across the river.', 5); setObjective('Leave the laboratory and cross the river to the computer center.'); });
              term.screen.setText('RECORDS MOVED TO\nCENTRAL SERVER\n> CONTROL ROOM', { fg: '#59ffb0' });
              say('A locked cabinet slides open by itself.');
            });
          },
        }),
      });
    }, { hit: 0.5 });

    c.exit(-3, 3.9, 'Leave: to the river', () => { if (has('datakey')) goArea('bridge'); else { sfx.bad(); say('The laboratory still holds what you need. Get into the terminal.'); } });
  },
};

// ---------------------------------------------------------------- Mission 5a: the old bridge
G.areas.bridge = {
  title: 'Mission 5: The Old Bridge',
  env: { bg: 0x070c14, fog: 0.024, hemi: [0x55688a, 0x1a1c18, 1.0], sun: [0x8fa8d8, 0.7], amb: 'beach', sky: {} },
  build(c) {
    const r = c.rng;
    c.add(box(120, 24, 44, 'rock#7a8470', 0, -12, 28), box(120, 24, 44, 'rock#7a8470', 0, -12, -36));
    c.add(floor(120, 44, 'forest', 0, 0.01, 28), floor(120, 44, 'forest', 0, 0.01, -36));
    const river = c.add(water(120, 22, 0x0d2a40)); river.position.set(0, -13, -4);
    for (let i = 0; i < 21; i++) c.add(box(1.8, 0.08, 0.82, i % 4 === 2 ? 'wood#786858' : 'wood', 0, 0.02, 5.8 - i * 0.98));
    for (const sx of [-1, 1]) {
      c.add(box(0.05, 0.05, 20.4, 0x8a7a5a, sx * 0.95, 1.0, -4), box(0.04, 0.04, 20.4, 0x8a7a5a, sx * 0.95, 0.5, -4));
      for (let i = 0; i < 6; i++) c.add(cyl(0.04, 0.04, 1.1, 0x4a3a2a, sx * 0.95, 0.5, 6 - i * 4));
    }
    const off = (x, z) => Math.abs(x) < 3 || (z < 7 && z > -15) || (Math.abs(x) < 8 && z < -19 && z > -32);
    c.add(trees(scatter(r, 120, -45, 45, -55, 46, off, 0.9, 1.5)));
    c.add(grass(scatter(r, 300, -14, 14, -19, 22, (x, z) => Math.abs(x) < 1.2 || (z < 6.5 && z > -14.5), 0.8, 1.6)));
    c.add(stars(200));
    // Computer center
    c.add(box(13, 5, 7, 'concrete', 0, 2.5, -27), box(1.4, 2.3, 0.2, 0x14181c, 0, 1.15, -23.45));
    const sg = label('COMPUTER CENTER', 3.2, 0.5, { bg: '#14181c', fg: '#9fd', border: '#4fb3a8' }); sg.position.set(0, 3.4, -23.45); c.add(sg);
    const lamps = [-3.2, 3.2].map((x) => c.add(sph(0.18, B(0xfff2c0), x, 3.4, -23.3)));
    let flick = false;
    c.tick(() => { for (const l of lamps) l.visible = flick ? Math.random() > 0.5 : true; });

    const w0 = c.wp(0, 13), w1 = c.wp(0, 7.2), w2 = c.wp(0, 1.5, { hidden: true }), w3 = c.wp(0, -4, { hidden: true });
    const w4 = c.wp(0, -9.5, { hidden: true }), w5 = c.wp(0, -16.5, { hidden: true });
    c.start(w0, 0, -20);
    setObjective('Cross the old bridge to the computer center.');
    const fig = c.add(creature(1.2)); fig.position.set(-9, 0, -18); fig.lookAt(0, 0, 7); fig.visible = false;
    w1.onArrive = () => { w2.enable(); if (once('bridgeFig')) { fig.visible = true; say('The wind rises. Something tall is standing among the trees on the far bank.', 5); } };
    w2.onArrive = () => { w3.enable(); say('The planks creak. Step by step. Do not look down.'); };
    w3.onArrive = () => {
      if (!once('plank')) return;
      fig.visible = false; flick = true; sfx.metal();
      const done = (ok) => {
        if (ok) say(has('rope') ? 'You loop your rope around the rail and hold on until the swaying stops.' : 'You grip the rails and keep your weight low until the swaying stops.', 5);
        else damage(DMG.fall, 'The bridge whips sideways and throws you against the rail!');
        c.after(3, () => { flick = false; });
        w4.enable(); w5.enable();
      };
      timedChoice({
        title: 'A plank snaps!', text: 'The bridge lurches and starts to swing. The lights on the far side flicker. A metallic sound echoes behind you.', seconds: 8,
        options: [
          { label: 'Hold the rope rails, stay low and still', fn: () => done(true) },
          { label: 'Run for the far side', fn: () => done(false) },
          { label: 'Jump back the way you came', fn: () => done(false) },
        ],
        onTimeout: () => done(false),
      });
    };
    w5.onArrive = () => { if (once('farSide')) say('Solid ground. Staying low and still kept your balance: a lower centre of mass is more stable.', 6); };
    c.exit(0, -22.2, 'Computer center door', () => {
      if (has('card')) { sfx.good(); goArea('compcenter'); } else { sfx.bad(); say('The door needs an access card.'); }
    }, { hidden: false, range: 9 });
  },
};
