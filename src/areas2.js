// Missions 5b-10 and the epilogue: Computer Center, Temple, Lighthouse, Hidden Entrance, Tunnel, Rescue Station.
import { THREE, G, tween, camPos, camDir } from './core.js';
import { sfx } from './audio.js';
import { S, DMG, KEY_EVIDENCE, damage, give, has, evidence, once, setObjective } from './state.js';
import { label, picture, say, info, pages, quiz, multi, sequence, keypad, timedChoice, fadeTo } from './ui.js';
import { M, B, mesh, box, cyl, sph, ground, floor, water, scatter, trees, rocks, grass, room, table, terminal, crate, creature, stars, fireflies } from './builders.js';
import { goArea, moveTo, setEnv, hemi } from './world.js';
import { endScreen } from './menus.js';

const note = (text, w = 0.42, h = 0.3) => label(text, w, h, { bg: '#d8cfae', fg: '#2a2418', border: '#8a7a50', fs: 40 });
const stone = (text, w, h, fs) => label(text, w, h, { bg: '#3a352c', fg: '#ffd98a', border: '#6a5f48', fs });
// Wall-mounted helper: rotY 0 = north wall, PI/2 = west wall, -PI/2 = east wall, PI = south wall.
function mount(obj, x, y, z, rotY = 0) { obj.position.set(x, y, z); obj.rotation.y = rotY; return obj; }

// ---------------------------------------------------------------- Mission 5b: the Forbidden System
function feed(name, withCreature) {
  return (c, w, h) => {
    c.fillStyle = '#0a1210'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#2f4a40'; c.lineWidth = 3;
    c.strokeRect(w * 0.3, h * 0.25, w * 0.4, h * 0.45);
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x ? w * 0.7 : w * 0.3, y ? h * 0.7 : h * 0.25); c.stroke(); }
    if (withCreature) {
      c.fillStyle = '#000'; c.fillRect(w * 0.56, h * 0.3, w * 0.045, h * 0.4);
      c.beginPath(); c.arc(w * 0.582, h * 0.28, w * 0.03, 0, 7); c.fill();
      c.fillStyle = '#ff4a3a'; c.fillRect(w * 0.568, h * 0.27, 5, 5); c.fillRect(w * 0.59, h * 0.27, 5, 5);
    }
    c.fillStyle = 'rgba(120,255,200,0.08)'; for (let i = 0; i < h; i += 6) c.fillRect(0, i, w, 2);
    c.fillStyle = '#7dffc8'; c.font = '600 26px monospace'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(name, 12, 10);
    c.fillStyle = '#ff5a4a'; c.fillText('REC', w - 70, 10);
  };
}
const noSignal = (c, w, h) => { c.fillStyle = '#050707'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a4a44'; c.font = '600 30px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NO SIGNAL', w / 2, h / 2); };

const CC_ENV = { bg: 0x030506, fog: 0.025, hemi: [0x7a8a98, 0x15181a, 0.95], sun: [0x8090a0, 0.15], amb: 'indoor' };

G.areas.compcenter = {
  title: 'Mission 5: The Forbidden System',
  env: CC_ENV,
  build(c) {
    c.add(room(14, 12, 3.4, 'concrete#8a94a0', 'cfloor'));
    const w0 = c.wp(0, 4.5);
    c.wp(-4.5, -3.3); c.wp(0, -3.3); c.wp(4.5, -3.3); c.wp(4.0, 0.6); c.wp(-4.2, 0.4);
    c.start(w0, 0, -6);
    let stage = 0; // 0 locked, 1 logged in, 2 network up, 3 code decoded, 4 CCTV solved, 5 server online
    const todo = ['Log in to the locked computer (left terminal).', 'Restore the network (middle terminal).', 'Decode the binary message (right terminal).',
      'Check the CCTV wall: find the camera that shows the creature.', 'Fix the server program (server rack on the west wall).', 'Run the secret program on the server and look for what was hidden.'];
    const next = () => { stage++; setObjective(todo[stage]); };
    setObjective(todo[0]);
    const locked = () => { sfx.bad(); say('Not yet. ' + todo[stage]); };

    // 1. The locked computer
    const t1 = terminal('LOCKED\nENTER PASSWORD'); t1.position.set(-4.5, 0, -5.3); c.add(t1);
    c.item(mount(note('HINT'), -5.6, 1.45, -5.9), 'Read: sticky note', () => info('Sticky note on the monitor', '"Password hint: PROJECT + ARRIVAL YEAR"\n\nSomeone left their password hint stuck to the screen. That is exactly what attackers look for: never write hints or passwords near a computer.'));
    c.item(t1, 'Use: locked computer', () => {
      quiz({
        title: 'Challenge 1: The Locked Computer',
        text: 'USER: A.PERERA\nPASSWORD: ________\n\nUse what you learned from the diary and the hint. Which password is it?',
        options: ['ISLAND2042', 'ECHO2031', 'AMARA1234', 'PASSWORD'], answer: 1, cols: 2,
        retryText: 'ACCESS DENIED. Check the diary in your ITEMS: project name + arrival year.',
        explain: 'LOGIN ACCEPTED: ECHO2031.\n\nCybersecurity lesson: a password built from facts other people know is easy to guess. Strong passwords are long, unusual and never written next to the computer.',
        onRight: () => { c.unmark(t1); t1.screen.setText('WELCOME\nA.PERERA'); next(); },
      });
    }, { hit: 0.5 });

    // 2. Restore the network
    const t2 = terminal('NETWORK\nOFFLINE', { fg: '#ffb84a' }); t2.position.set(0, 0, -5.3); c.add(t2);
    c.item(t2, 'Use: network terminal', () => {
      if (stage < 1) return locked();
      multi({
        title: 'Challenge 2: Restore the Network',
        text: 'Data must travel along this path:\nWORKSTATION  >  SWITCH  >  ROUTER  >  SERVER\n\nPlug in ONLY the cables that complete the path, then test the connection.',
        options: [{ label: 'Workstation to Switch', correct: true }, { label: 'Workstation to Printer' }, { label: 'Switch to Router', correct: true },
          { label: 'Printer to Server' }, { label: 'Router to Server', correct: true }, { label: 'Switch to Switch (loop)' }],
        testLabel: 'TEST CONNECTION',
        onDone: () => {
          c.unmark(t2); t2.screen.setText('NETWORK\nONLINE', { fg: '#59ffb0' }); next(); sfx.steps(5, 0.45);
          info('Network restored', 'The switch joins the devices in this room. The router passes data on to other networks. The server stores the records.\n\nFootsteps approach in the corridor... and stop outside the door.\n\nThe screen prints:\nWARNING: UNKNOWN USER CONNECTED TO THE SYSTEM.');
        },
      });
    }, { hit: 0.5 });

    // 3. Decode the message
    const t3 = terminal('0011 0111\n0001 1001', { fg: '#7db8ff' }); t3.position.set(4.5, 0, -5.3); c.add(t3);
    c.add(mount(label('BINARY PLACE VALUES\n8   4   2   1', 1.5, 0.5, { bg: '#10202c', fg: '#7db8ff', border: '#7db8ff' }), 4.5, 2.6, -5.9));
    c.item(t3, 'Use: message terminal', () => {
      if (stage < 2) return locked();
      keypad({
        title: 'Challenge 3: Decode the Message',
        text: 'Four binary groups: 0011  0111  0001  1001\nEach group is one digit. Place values are 8 4 2 1.\nExample: 0101 = 4 + 1 = 5.',
        code: '3719', onCancel: () => {},
        onDone: () => {
          c.unmark(t3); t3.screen.setText('STATION ACCESS\nCODE: 3719'); give('code'); next(); activateCCTV();
          info('Message decoded', '0011 = 3,  0111 = 7,  0001 = 1,  1001 = 9.\nSTATION ACCESS CODE: 3719 (saved in your ITEMS).\n\nThe CCTV wall flickers on. One monitor shows THIS room. In the picture, a tall figure is standing right behind you.\n\nYou turn around. The room is empty.');
        },
      });
    }, { hit: 0.5 });

    // 4. The moving shadow (CCTV)
    const cams = [['CAM 1  DOCK', false], ['CAM 2  CORRIDOR A', false], ['CAM 3  STAIRWELL', true], ['CAM 4  GENERATOR', false]];
    const screens = cams.map(([name, bad], i) => {
      const p = picture(1.3, 0.85, noSignal); mount(p, 6.92, 2.25 - Math.floor(i / 2) * 0.95, -0.1 + (i % 2) * 1.4, -Math.PI / 2); c.add(p);
      c.item(p, 'Select: ' + name, () => {
        if (stage < 3) return locked();
        if (stage > 3) return;
        if (bad) {
          sfx.good(); next();
          info('Challenge 4: The Moving Shadow', 'CAM 3 shows it: a tall shape on the stairwell, perfectly still, facing the lens.\n\nNow you know where it is. Corridor A is clear: that is your safe route out. Reading information carefully keeps you alive.');
          return;
        }
        sfx.alarm(4);
        const res = (ok) => { if (ok) say('You crouch under a desk. Footsteps cross the room... and leave.', 5); else damage(DMG.creature, 'It found you in the open!'); };
        timedChoice({
          title: 'ALARM!', text: 'Wrong camera. That feed was empty, and the system has noticed you looking. Something is running toward this room.', seconds: 8,
          options: [{ label: 'Hide under the desk', fn: () => res(true) }, { label: 'Stand still in the open', fn: () => res(false) }, { label: 'Open the door and look', fn: () => res(false) }],
          onTimeout: () => res(false),
        });
      }, { marker: false, hit: false, range: 8 });
      return p;
    });
    function activateCCTV() { screens.forEach((p, i) => p.redraw(feed(cams[i][0], cams[i][1]))); }

    // 5. Fix the system, then the two-reality program
    c.add(box(0.8, 2.2, 3, 0x1c2024, -6.5, 1.1, 0.4));
    for (let i = 0; i < 6; i++) c.add(box(0.05, 0.05, 0.05, B(i % 2 ? 0x30ff80 : 0xff8030), -6.08, 0.6 + i * 0.28, -0.6 + (i % 3) * 0.9));
    const srv = terminal('SERVER\nHALTED', { fg: '#ff5a4a' }); mount(srv, -5.8, 0, 2.6, Math.PI / 2); c.add(srv);
    const nm = new THREE.Group(); nm.visible = false; c.add(nm);
    const red = { bg: null, fg: '#ff3a2a', border: null };
    nm.add(mount(label('IT SEES THROUGH THE CAMERAS', 5, 0.6, red), 0, 2.7, -5.95));
    nm.add(mount(label('DO NOT TRUST THE CAMERAS', 4, 0.5, red), 6.95, 0.6, 0.5, -Math.PI / 2));
    nm.add(mount(label('WE NEVER LEFT', 3, 0.5, red), -6.95, 2.9, -3, Math.PI / 2));
    const door = mount(label('HIDDEN\nDOOR', 1.3, 2.3, { bg: '#1a0505', fg: '#ff6a5a', border: '#ff3a2a' }), 4.6, 1.2, 5.95, Math.PI); nm.add(door);
    let night = false;
    c.item(srv, 'Use: server console', () => {
      if (stage < 4) return locked();
      if (stage === 4) {
        sequence({
          title: 'Challenge 5: Fix the System', cols: 2,
          text: 'The server start-up program is scrambled. Put the steps back in a logical order.',
          steps: ['START', 'CHECK the power supply', 'IF power is OK THEN load the network drivers', 'CONNECT to the central server', 'DISPLAY "SYSTEM ONLINE"', 'END'],
          onMistake: () => sfx.static(0.4),
          onDone: () => {
            srv.screen.setText('SYSTEM ONLINE\n> REALITY.EXE', { fg: '#59ffb0' }); next();
            info('Server online', 'An algorithm is a list of steps in the right order. Check first (a condition), then act.\n\nA hidden program appears on the server: REALITY.EXE. Select the server console again to run it.');
            srv.userData.label = 'Run: REALITY.EXE';
          },
        });
        return;
      }
      night = !night; nm.visible = night; sfx.metal();
      setEnv(night ? { ...CC_ENV, bg: 0x140303, hemi: [0xff5a48, 0x200808, 0.9] } : CC_ENV);
      say(night ? 'NIGHTMARE MODE. The same room... but the walls are covered in writing. And there is a door that was not there before.' : 'NORMAL MODE. The writing and the door are gone.', 6);
      if (night && once('nmDoor')) c.item(door, 'Open: hidden door', () => moveTo(s0), { marker: false, hit: false, range: 14 });
    }, { hit: 0.5 });

    // Secret room: the truth
    const Y = -40, sr = room(6, 6, 3, 'concrete#8a6a6a', 'cfloor#6a5a5a'); sr.position.y = Y; c.add(sr);
    const s0 = c.wp(0, 1.6, { y: Y, hidden: true, lookAt: [0, -3], onArrive: () => { if (once('secretIn')) say('A concealed chamber. A screen is still playing.', 5); } });
    const vt = terminal('FINAL RECORDING\n> PLAY', { fg: '#ffd45a' }); vt.position.set(0, Y, -2.4); c.add(vt);
    c.item(vt, 'Play: final recording', () => {
      evidence('video'); sfx.static(1.2);
      pages('The research team\'s final video', [
        'A tired woman looks into the camera. Dr. Perera.\n\n"If you are watching this, the system has already detected you. Do not trust the cameras. It can see through them."',
        '"There is an emergency station under the island, connected to the open sea. The lighthouse relay will tell you where the entrance is. Use the code we left here."\n\nThe picture breaks into static.',
      ], () => { vt.screen.setText('END OF FILE'); setObjective('Collect everything in the secret room, then leave for the temple.'); });
    }, { hit: 0.5 });
    const tb = table(); tb.position.set(-2.1, Y, -1); c.add(tb);
    c.item(c.add(box(0.32, 0.05, 0.24, 0x8a2020, -2.1, Y + 0.81, -1)), 'Read: creature records', (o) => {
      c.remove(o); evidence('records'); sfx.pickup();
      info('Records: subject "ECHO"', 'It appeared the week the signals began. It avoids bright, steady light. It follows sound and movement. It is not hostile until it is watched.\n\nIt has learned to use our network. Every camera on the island is one of its eyes.\n\n(Evidence collected.)');
    });
    const tb2 = table(); tb2.position.set(2.1, Y, -1); c.add(tb2);
    const hm = note('HIDDEN\nMAP'); hm.position.set(2.1, Y + 0.8, -1); hm.rotation.x = -Math.PI / 2;
    c.pickup(c.add(hm), 'hiddenmap', () => say('The hidden map shows an ancient temple at B2, on the way to the lighthouse.', 5));
    c.pickup(c.add(mount(note('LH-52'), 2.95, Y + 1.5, 1, -Math.PI / 2)), 'lhcode', () => say('Lighthouse relay code: LH-52.'));
    c.exit(-2, 2.3, 'Back to the computer room', () => moveTo(w0), { y: Y });

    c.exit(-5, 4.9, 'Leave: to the temple', () => {
      const miss = [['code', 'the station access code'], ['lhcode', 'the lighthouse code from the hidden room'], ['hiddenmap', 'the hidden map from the hidden room']].filter(([k]) => !has(k));
      if (miss.length) { sfx.bad(); say('Not yet. You still need ' + miss[0][1] + '.'); } else goArea('temple');
    });
  },
};

// ---------------------------------------------------------------- Mission 6: Forgotten Temple
G.areas.temple = {
  title: 'Mission 6: Forgotten Temple',
  env: { bg: 0x020203, fog: 0.045, hemi: [0x8a7458, 0x0e0b08, 0.6], sun: [0x8a7458, 0.1], amb: 'cave' },
  build(c) {
    const ST = 'stone';
    // Corridor (z 11 to -5) with a stone door, then the chamber (z -5 to -16)
    c.add(floor(3.2, 16, 'stone#807868', 0, 0.01, 3), box(3.2, 0.2, 16, ST, 0, 3.3, 3), box(0.3, 3.2, 16, ST, -1.75, 1.6, 3), box(0.3, 3.2, 16, ST, 1.75, 1.6, 3), box(3.2, 3.2, 0.3, ST, 0, 1.6, 11.1));
    const ch = room(11, 11, 4.5, ST, 'stone#807868'); ch.position.z = -10.5; c.add(ch);
    const door = c.add(box(3.2, 3.2, 0.4, 'stone#d0c8b0', 0, 1.6, -5));
    for (const [x, z] of [[-1.5, 8], [1.5, 0], [-4.8, -8], [4.8, -13]]) c.add(sph(0.12, B(0xffa040), x, 2.3, z));
    setObjective('Explore the temple. Study the symbols on the walls.');

    const w0 = c.wp(0, 9.5), w1 = c.wp(0, 5), w2 = c.wp(0, -2.4, { hidden: true }), w3 = c.wp(0, -8.6, { hidden: true });
    c.start(w0, 0, -5);

    // Symbols glow only when you look at them
    const glow = [];
    const dim = (m) => { m.material.color.setScalar(0.3); glow.push(m); return m; };
    const to = new THREE.Vector3();
    c.tick((dt) => {
      const p = camPos(), d = camDir();
      for (const m of glow) {
        const near = to.copy(m.getWorldPosition(to)).sub(p).normalize().dot(d) > 0.9;
        const v = m.material.color.r + ((near ? 1 : 0.3) - m.material.color.r) * Math.min(1, dt * 4);
        m.material.color.setScalar(v);
      }
    });

    // Puzzle 1: matching symbols
    c.add(dim(mount(stone('▲   ■   ●   ▲   ■   ?', 2.6, 0.6), -1.58, 1.7, 5, Math.PI / 2)));
    const tiles = ['▲', '■', '●', '◆'].map((s, i) => {
      const t = dim(mount(stone(s, 0.55, 0.55, 110), 1.58, 1.55, 3.9 + i * 0.75, -Math.PI / 2)); c.add(t);
      c.item(t, 'Press: symbol ' + s, () => {
        if (s !== '●') { damage(DMG.minor, 'A stone dart shoots out of the wall!'); return; }
        sfx.good(); tiles.forEach((x) => c.unmark(x)); w2.enable();
        say('The pattern repeats: triangle, square, circle. Stone grinds somewhere ahead.', 5);
      }, { marker: false, hit: false, range: 7 });
      return t;
    });
    w1.onArrive = () => { if (once('whisper')) { sfx.whisper(); say('Whispers drift from the empty corridor. The symbols glow when you look at them.', 5); } };

    // Apparition behind you
    const ghost = c.add(creature(1, 0x9aa6b0)); ghost.visible = false;
    c.tick(() => {
      if (!ghost.visible || ghost.userData.hunt) return;
      to.copy(ghost.position).setY(1.6).sub(camPos()).normalize();
      if (to.dot(camDir()) > 0.985) { ghost.visible = false; say('A pale figure... gone the moment you saw it.'); }
    });

    // Puzzle 2: number pattern on the door
    const dl = c.add(dim(mount(stone('1    4    9    16    ?', 2.4, 0.6), 0, 1.7, -4.78)));
    w2.onArrive = () => { if (once('ghost1')) { ghost.position.set(0, 0, 9.5); ghost.lookAt(0, 0, -2); ghost.visible = true; sfx.whisper(); say('The door is sealed with numbers. Something cold is behind you.', 5); } };
    c.item(dl, 'Study: the sealed door', () => {
      quiz({
        title: 'The sealed door', text: 'Numbers are carved into the stone:  1,  4,  9,  16,  ?\n\n(Hint: 1 x 1,  2 x 2,  3 x 3 ...)',
        options: ['20', '24', '25', '32'], answer: 2, cols: 2,
        explain: 'Yes: these are square numbers, and 5 x 5 = 25. The door sinks into the floor.',
        onRight: () => { c.unmark(dl); sfx.door(); tween(2.5, (k) => { door.position.y = 1.6 - 3.3 * k; dl.position.y = 1.7 - 3.3 * k; }); w3.enable(); setObjective('Find the ancient record in the chamber.'); },
      });
    }, { marker: false, hit: false, range: 7 });

    // Puzzle 3: coordinates on the floor grid
    c.add(dim(mount(stone('The record sleeps where column C meets row 1.\nColumns run west to east: A B C.\nRows run north to south: 1 2 3.', 4.4, 1.1), 0, 2.6, -15.95)));
    ['A', 'B', 'C'].forEach((s, i) => { const l = stone(s, 0.5, 0.5, 100); l.position.set(-1.6 + i * 1.6, 0.03, -14.5); l.rotation.x = -Math.PI / 2; c.add(l); });
    ['1', '2', '3'].forEach((s, i) => { const l = stone(s, 0.5, 0.5, 100); l.position.set(-3, 0.03, -13.1 + i * 1.6); l.rotation.x = -Math.PI / 2; c.add(l); });
    const grid = [];
    for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) {
      const t = c.add(box(1.5, 0.12, 1.5, 'stone#c8c0a8', -1.6 + col * 1.6, 0.06, -13.1 + row * 1.6)); grid.push(t);
      c.item(t, 'Step on: floor tile', () => {
        if (!(col === 2 && row === 0)) { damage(DMG.minor, 'The tile sinks. A dart strikes you!'); return; }
        grid.forEach((x) => c.unmark(x)); sfx.good(); t.material.color.setHex(0x8a7a40);
        const rec = c.add(box(0.4, 0.3, 0.3, 0xc9a23a, 1.6, 0.3, -13.1));
        say('Column C, row 1. The tile lifts and an ancient record rises from beneath it.', 5);
        c.pickup(rec, 'record', escape);
      }, { marker: false, hit: false, range: 9 });
    }

    const exit = c.exit(0, -15, 'Passage to the lighthouse', () => goArea('lighthouse'), { hidden: true });
    function escape() {
      evidence('record'); sfx.door();
      ghost.userData.hunt = true; ghost.position.set(0, 0, -5.8); ghost.lookAt(0, 0, -9); ghost.visible = true; sfx.whisper();
      const drift = c.tick((dt) => { if (ghost.position.z > -7.4) ghost.position.z -= dt * 0.09; });
      const done = (ok) => {
        c.untick(drift); ghost.visible = false;
        if (ok) say('The wall splits open. The pale figure fades as the passage appears.', 5);
        else damage(DMG.creature, 'The figure passes straight through you. Ice in your chest.');
        exit.enable(); setObjective('Take the passage to the lighthouse.');
      };
      timedChoice({
        title: 'The way back is sealed!', seconds: 22, cols: 2,
        text: 'The record reads: circle, triangle, square ( ●  ▲  ■ ). Remember it.\n\nA pale figure drifts toward you. Symbols flare on the wall:\n◆  ◆  ●  ◆  ◆  ●  ◆  ◆  ?\nChoose the symbol that completes the pattern.',
        options: [{ label: '◆', fn: () => done(false) }, { label: '●', fn: () => done(true) }, { label: '▲', fn: () => done(false) }, { label: '■', fn: () => done(false) }],
        onTimeout: () => done(false),
      });
    }
  },
};

// ---------------------------------------------------------------- Mission 7: Lighthouse
G.areas.lighthouse = {
  title: 'Mission 7: The Lighthouse',
  env: { bg: 0x05080d, fog: 0.012, hemi: [0x66727c, 0x15181a, 0.6], sun: [0x8fa8d8, 0.3], amb: 'indoor', sky: {} },
  build(c) {
    const r = c.rng, Y = 40;
    c.add(mesh(new THREE.CylinderGeometry(5, 5, 4.5, 16), M(0x6a665e, { side: THREE.BackSide }), 0, 2.25, 0));
    c.add(mesh(new THREE.CircleGeometry(5, 16), M(0x2a2826), 0, 0.01, 0)).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 5; i++) c.add(box(1.2, 0.25, 0.5, 0x3a3632, 3.2, 0.12 + i * 0.25, -0.4 - i * 0.5));
    // Outside world, seen from the lamp room
    const land = c.add(ground(400, 0x0a120c)); land.position.y = -0.3;
    c.add(trees(scatter(r, 140, -130, 130, -130, 130, (x, z) => x * x + z * z < 30 * 30, 1.4, 2.4)));
    c.add(stars(300));
    // Lamp room
    c.add(cyl(4.2, 4.2, 0.3, 0x3a3632, 0, Y - 0.15, 0, 16), mesh(new THREE.ConeGeometry(4.6, 1.6, 16), M(0x2a2024), 0, Y + 3.6, 0));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; c.add(cyl(0.09, 0.09, 2.8, 0x3a3632, Math.cos(a) * 4, Y + 1.4, Math.sin(a) * 4)); }
    c.add(mesh(new THREE.CylinderGeometry(4.05, 4.05, 0.9, 16, 1, true), M(0x4a4640, { side: THREE.DoubleSide }), 0, Y + 0.45, 0));
    const lamp = c.add(sph(0.35, B(0x33301c), 0, Y + 2.5, 0));
    const beam = c.add(new THREE.Group()); beam.position.set(0, Y + 2.5, 0); beam.visible = false;
    const cone = mesh(new THREE.ConeGeometry(14, 160, 12, 1, true), B(0xfff2a8, { transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, fog: false }), 0, -10, -80);
    cone.rotation.x = Math.PI / 2 - 0.12; beam.add(cone);
    c.tick((dt) => { if (beam.visible) beam.rotation.y -= dt * 0.5; });
    const giant = c.add(creature(11, 0x1a242c)); giant.position.set(-38, -0.3, -62); giant.lookAt(0, 0, 0); giant.visible = false;
    giant.traverse((o) => { if (o.material) o.material.fog = false; });

    const w0 = c.wp(0, 3), wG = c.wp(-1, -0.4);
    const up0 = c.wp(0, 1.4, { y: Y, hidden: true, lookAt: [0, -3] });
    c.start(w0, 0, -3);
    c.exit(3.1, 0.8, 'Stairs: radio room', () => moveTo(up0));
    c.exit(2.4, 2.2, 'Stairs down', () => moveTo(w0), { y: Y });
    setObjective('Start the generator, then use the radio room at the top.');

    let gen = false;
    const g = new THREE.Group(); g.add(box(1.8, 1.1, 1, 0x4a5a3a, 0, 0.55, 0), cyl(0.3, 0.3, 1.2, 0x33383a, 0.4, 1.5, 0), box(0.5, 0.4, 0.1, 0x1a1d20, -0.5, 0.8, 0.52));
    g.position.set(-2.4, 0, -2.6); g.rotation.y = 0.6; c.add(g);
    c.item(g, 'Use: generator', () => {
      sequence({
        title: 'Start the generator',
        text: 'A system only works if its steps happen in the right order. Start the generator safely.',
        steps: ['Check the fuel level', 'Open the fuel valve', 'Set the breaker to START', 'Press the starter button', 'Wait for steady power, then connect the radio room'],
        onMistake: () => { sfx.static(0.5); say('The engine coughs and dies. Start again from the first step.'); },
        onDone: () => {
          c.unmark(g); gen = true; sfx.engine(); hemi(1.1); lamp.material.color.setHex(0xfff2a8); beam.visible = true;
          say('The generator roars. High above, the great lamp begins to turn.', 5); setObjective('Climb to the radio room and restore the transmission.');
        },
      });
    }, { hit: 0.8 });

    c.add(mount(label('MARINE DISTRESS\nCHANNEL 16 = 156.8 MHz', 1.5, 0.5, { bg: '#8a6a20', fg: '#1a1400', border: '#1a1400' }), -2.2, Y + 0.5, -3.3, 0.55));
    const radio = terminal('RADIO RELAY\nNO POWER', { fg: '#4a5a52' }); radio.position.set(0, Y, -2.9); c.add(radio);
    const exit = c.exit(-3, 2.6, 'Leave: to the hidden entrance', () => goArea('entrance'), { hidden: true });
    c.item(radio, 'Use: radio relay', () => {
      if (!gen) { say('No power. A communication system needs a working power source first.'); return; }
      radio.screen.setText('RADIO RELAY\nONLINE', { fg: '#59ffb0' });
      info('Relay login', 'RELAY CODE REQUIRED.\n\nYou enter the code from the secret room: LH-52.\n\nCODE ACCEPTED. SELECT A CHANNEL.', () => quiz({
        title: 'Select the channel', text: 'The relay must use the marine distress channel. A brass plaque in this room names its frequency.\n\nWhich frequency do you select?',
        options: ['121.5 MHz', '156.8 MHz', '162.4 MHz', '243.0 MHz'], answer: 1, cols: 2,
        onWrong: () => sfx.static(1),
        retryText: 'Only static. A radio must be tuned to the correct channel as well as powered. Look for the plaque.',
        explain: 'Channel 16, 156.8 MHz. The static clears. A voice is already speaking...',
        onRight: () => {
          sfx.static(1.5); giant.visible = true; c.after(3.2, () => { giant.visible = false; });
          info('The last transmission', 'The lighthouse beam swings across the island. For one moment it lights up a HUGE figure standing at the edge of the jungle. Then darkness.\n\nThe radio speaks by itself:\n"If you can hear this message, you are close to the truth. Do not wait for rescue. Find the underground station. The island is watching you."', () => quiz({
            title: 'Read the coordinates', text: 'The voice gives a position:\n"From the lighthouse, go TWO squares EAST and ONE square SOUTH."\n\nOn your map the lighthouse is at C1. Columns run A to F from west to east. Rows run 1 to 6 from north to south.\nWhich square hides the entrance?',
            options: ['A2', 'E2', 'D3', 'E1'], answer: 1, cols: 2,
            explain: 'C to D to E is two squares east. Row 1 to row 2 is one square south. The entrance is at E2. It now appears on your map.',
            onRight: () => { c.unmark(radio); S.flags.entranceKnown = 1; exit.enable(); setObjective('Go down and travel to the hidden entrance at E2.'); },
          }));
        },
      }));
    }, { hit: 0.5 });
  },
};

// ---------------------------------------------------------------- Mission 8: The Hidden Entrance
G.areas.entrance = {
  title: 'Mission 8: The Hidden Entrance',
  env: { bg: 0x070c14, fog: 0.028, hemi: [0x55688a, 0x1a1c18, 1.0], sun: [0x8fa8d8, 0.7], amb: 'jungle', sky: {} },
  build(c) {
    const r = c.rng;
    c.add(ground(60, 'forest'), box(40, 9, 8, 'rock', 0, 4.5, -12));
    c.add(rocks(scatter(r, 26, -16, 16, -9.5, -7.2, (x) => Math.abs(x) < 4.6, 0.6, 1.8)));
    c.add(fireflies(scatter(r, 24, -10, 10, -4, 12)));
    c.add(trees(scatter(r, 110, -45, 45, -6, 45, (x, z) => Math.abs(x) < 4 && z < 14, 0.9, 1.5)));
    c.add(grass(scatter(r, 420, -14, 14, -7.5, 14, (x) => Math.abs(x) < 0.9, 0.9, 2)));
    c.add(stars(200));
    const w0 = c.wp(0, 9), w1 = c.wp(0, -4.6);
    c.start(w0, 0, -8);
    setObjective('Find the access panel hidden in the rock face.');

    c.add(box(2.3, 3.1, 0.1, B(0x000000), 0, 1.55, -7.97));
    const door = c.add(box(2.4, 3.2, 0.3, 'rock#b0b4b8', 0, 1.6, -7.82));
    const warn = c.add(mount(label('CONTAINMENT SYSTEM FAILURE', 3, 0.4, { bg: '#1a0505', fg: '#ff4a3a', border: '#ff4a3a' }), 0, 3.6, -7.9)); warn.visible = false;
    const lights = [0.1, 0.075, 0.055, 0.04, 0.03].map((s, i) => { const l = c.add(sph(s, B(0xfff2c0), 0, 2.75 - i * 0.24, -7.9)); l.visible = false; return l; });
    const exit = c.exit(0, -6.6, 'Enter the tunnel', () => goArea('tunnel'), { hidden: true });

    const pad = c.add(box(0.5, 0.7, 0.12, 0x20262a, -2.1, 1.4, -7.9));
    c.add(mount(label('ACCESS', 0.44, 0.16, { bg: '#0a1410', fg: '#59ffb0', border: null }), -2.1, 1.6, -7.83));
    const syms = ['■', '◆', '●', '▲'].map((s, i) => { const t = mount(label(s, 0.5, 0.5, { bg: '#20262a', fg: '#9fd', border: '#4fb3a8', fs: 100 }), 1.9 + i * 0.6, 1.45, -7.9); t.visible = false; c.add(t); return t; });
    w1.onArrive = () => { if (once('rockface')) say('This rock is too smooth. It is a door. There is a keypad set into the stone.', 5); };

    const verify = () => {
      const want = ['●', '▲', '■']; let n = 0;
      syms.forEach((t, i) => {
        t.visible = true;
        c.item(t, 'Press: ' + ['■', '◆', '●', '▲'][i], () => {
          if (['■', '◆', '●', '▲'][i] === want[n]) {
            n++; sfx.click(); t.setText(['■', '◆', '●', '▲'][i], { bg: '#1d5c2f' });
            if (n < 3) return;
            syms.forEach((x) => c.unmark(x)); sfx.door(); setObjective('Enter the tunnel.');
            say('The rock wall begins to move...', 4);
            tween(5, (k) => { door.position.y = 1.6 - 3.3 * k; });
            lights.forEach((l, j) => c.after(2 + j * 0.8, () => { l.visible = true; sfx.click(); }));
            c.after(6.5, () => { warn.visible = true; sfx.alarm(2); sfx.growl(); say('Tunnel lights switch on one by one. Far inside, something answers.', 5); exit.enable(); });
          } else {
            n = 0; syms.forEach((x, j) => x.setText(['■', '◆', '●', '▲'][j], { bg: '#20262a' }));
            damage(DMG.minor, 'Wrong sequence! The panel sparks.');
          }
        }, { marker: false, hit: false, range: 7 });
      });
    };
    c.item(pad, 'Use: access panel', () => {
      keypad({
        title: 'Access panel', text: 'ENTER STATION ACCESS CODE.\n(The code you decoded in the computer center is in your ITEMS.)', code: '3719', onCancel: () => {},
        onMistake: () => sfx.static(0.4),
        onDone: () => {
          c.unmark(pad); setObjective('Second check: press the temple symbols in the order from the Temple Record.');
          info('Code accepted', 'SECOND VERIFICATION REQUIRED.\n\nFour symbols light up beside the door. Press three of them in the order written on the Temple Record.', verify);
        },
      });
    }, { range: 6 });
  },
};

// ---------------------------------------------------------------- Mission 9: Underground Tunnel
G.areas.tunnel = {
  title: 'Mission 9: The Final Chase',
  env: { bg: 0x050202, fog: 0.03, hemi: [0xb05040, 0x180a0a, 0.85], sun: [0x802020, 0.1], amb: 'alarm' },
  build(c) {
    const reds = [];
    const seg = (cx, cz, alongX) => {
      const g = room(alongX ? 20 : 4, alongX ? 4 : 20, 3.2, 'concrete#a08a88', 'cfloor'); g.position.set(cx, 0, cz); c.add(g);
      for (let i = -2; i <= 2; i++) reds.push(c.add(sph(0.1, B(0xff3020), cx + (alongX ? i * 4 : 0), 3.05, cz + (alongX ? 0 : i * 4))));
    };
    seg(0, 0, false); seg(60, 0, true); seg(0, -80, false);
    let failing = false;
    c.tick(() => { const on = (G.now % 1.2) < 0.7; for (const l of reds) l.visible = on; if (failing) hemi(Math.random() < 0.3 ? 0.15 : 0.85); });
    const steel = (x, z, rot) => c.add(mount(box(1.3, 2.2, 0.12, 'metal'), x, 1.1, z, rot));
    setObjective('Follow the tunnel. Use the signs to find the rescue station.');

    // Segment 1: steam hazard and the first junction
    const a0 = c.wp(0, 8), a1 = c.wp(0, 2), a2 = c.wp(0, -5, { hidden: true });
    c.start(a0, 0, -10);
    c.item(mount(note('EVACUATION\nPLAN', 0.5, 0.36), 1.95, 1.5, 7, -Math.PI / 2), 'Read: evacuation plan', () => info('Evacuation plan', 'IN AN EMERGENCY: follow the signs to the DOCK.\nThe rescue submarine is berthed at the dock, at the NORTH end of the station.\n\nDo not enter storage areas: they are dead ends.'));
    a1.onArrive = () => {
      if (!once('steam')) return;
      sfx.steam();
      const res = (ok) => { if (ok) say('The burst stops. You slip past before the next one.', 4); else damage(DMG.major, 'Scalding steam!'); a2.enable(); };
      timedChoice({
        title: 'A pipe bursts!', text: 'Steam blasts across the tunnel in short bursts, a few seconds apart.', seconds: 9,
        options: [{ label: 'Wait for the burst to stop, then pass', fn: () => res(true) }, { label: 'Run straight through it', fn: () => res(false) }, { label: 'Grab the pipe to close it', fn: () => res(false) }],
        onTimeout: () => res(false),
      });
    };
    c.add(mount(label('B2  STORAGE', 1.4, 0.34, { bg: '#20262a', fg: '#ddd', border: '#888' }), -1.95, 2.55, -7, Math.PI / 2));
    c.add(mount(label('B1  DOCK ACCESS', 1.4, 0.34, { bg: '#20262a', fg: '#ddd', border: '#888' }), 1.95, 2.55, -7, -Math.PI / 2));
    c.item(steel(-1.93, -7, Math.PI / 2), 'Open: B2 door', () => { sfx.growl(); damage(DMG.fall, 'A dead end! Something lunges at you from the dark storage room.'); }, { hit: 0.7, range: 6 });
    c.item(steel(1.93, -7, Math.PI / 2), 'Open: B1 door', () => { sfx.door(); moveTo(b0); }, { hit: 0.7, range: 6 });

    // Segment 2 (runs east): medical pack, the creature appears, compass junction
    const beast = c.add(creature(1.2)); beast.visible = false;
    const b0 = c.wp(52, 0, { hidden: true, lookAt: [70, 0] }), b1 = c.wp(59, 0, { hidden: true }), b2 = c.wp(66, 0, { hidden: true });
    b0.onArrive = () => { b1.enable(); if (once('seg2')) say('A long service tunnel. Emergency lights flash red.'); };
    c.add(crate(0.7)).position.set(59, 0, -1.5);
    c.pickup(c.add(box(0.4, 0.2, 0.3, 0xd03030, 59, 0.82, -1.5)), 'medpack', () => say('Emergency Medical Pack: restores 60 HP. Open ITEMS to use it.', 5));
    b1.onArrive = () => {
      b2.enable();
      if (once('seg2beast')) { beast.position.set(51, 0, 0); beast.lookAt(70, 0, 0); beast.visible = true; sfx.door(); sfx.growl(); say('Behind you a door slams. It is in the tunnel with you.', 5); }
    };
    c.item(mount(note('STATION:\nDUE NORTH', 0.6, 0.4), 64, 1.6, 1.95, Math.PI), 'Read: wall sign', () => info('Wall sign', 'RESCUE STATION: DUE NORTH.\n\nThree unmarked steel doors. Look down at your compass and choose the door that faces north.'));
    b2.onArrive = () => { if (once('junction2')) say('Three steel doors, no labels. Which one faces north? Check your compass.', 6); };
    const wrong = () => { sfx.growl(); beast.position.x = Math.min(63, beast.position.x + 5); damage(DMG.major, 'Wrong way! A blast door slams shut as you pull back.'); };
    c.item(steel(67.6, -1.93, 0), 'Open: steel door', () => { sfx.door(); beast.visible = false; moveTo(c0); }, { hit: 0.7, range: 6 });
    c.item(steel(67.6, 1.93, 0), 'Open: steel door', wrong, { hit: 0.7, range: 6 });
    c.item(steel(69.93, 0, Math.PI / 2), 'Open: steel door', wrong, { hit: 0.7, range: 6 });

    // Segment 3: the final run
    const c0 = c.wp(0, -72, { hidden: true, lookAt: [0, -90] }), c1 = c.wp(0, -79, { hidden: true }), c2 = c.wp(0, -86, { hidden: true });
    const exit = c.exit(0, -89, 'Rescue station', () => goArea('station'), { hidden: true, range: 8 });
    c0.onArrive = () => {
      c1.enable();
      if (!once('finalRun')) return;
      failing = true; beast.position.set(0, 0, -70.6); beast.lookAt(0, 0, -90); beast.visible = true; sfx.growl();
      say('North. The lights are failing. It is right behind you. MOVE!', 5);
      const run = c.tick((dt) => { beast.position.z -= dt * 0.55; });
      c.after(22, () => { c.untick(run); if (S.area === 'tunnel') damage(DMG.creature, 'It caught up with you!'); beast.visible = false; });
    };
    c1.onArrive = () => { c2.enable(); sfx.door(); say('A blast door drops behind you. Keep going!'); };
    c2.onArrive = () => { exit.enable(); say('A heavy hatch ahead: RESCUE STATION.'); };
  },
};

// ---------------------------------------------------------------- Mission 10: Underground Rescue Station
G.areas.station = {
  title: 'Mission 10: The Last System',
  env: { bg: 0x04070a, fog: 0.012, hemi: [0x7088a0, 0x10161a, 0.95], sun: [0x8fa8d8, 0.2], amb: 'alarm' },
  build(c) {
    c.add(room(26, 20, 7, 'metal#8a98a8', 'cfloor'));
    // Submarine dock
    const pool = c.add(water(8, 15, 0x06202e)); pool.position.set(9, 0.04, -1);
    const sub = mesh(new THREE.CapsuleGeometry(1.3, 7, 6, 12), M(0xb89b2e, { flatShading: false }), 9, 0.5, -1); sub.rotation.x = Math.PI / 2; c.add(sub);
    c.add(box(1.2, 1.2, 2, 0xa08a28, 9, 2.1, -1), cyl(0.5, 0.5, 0.12, 0x33383a, 9, 2.76, -1), box(2.2, 0.12, 1.2, 0x50585e, 6.9, 0.3, -1));
    // Reinforced glass and the outer chamber
    c.add(mount(mesh(new THREE.PlaneGeometry(16, 4), M(0x88aacc, { transparent: true, opacity: 0.16, side: THREE.DoubleSide })), -8, 2.2, 0, Math.PI / 2));
    c.add(box(0.3, 0.3, 16, 0x50585e, -8, 4.3, 0), box(0.3, 0.3, 16, 0x50585e, -8, 0.15, 0));
    const beast = c.add(creature(1.4)); beast.position.set(-12.5, 0, -1); beast.lookAt(0, 0, -1); beast.visible = false;
    // Consoles
    const term = terminal('EMERGENCY\nEVACUATION STATION', { fg: '#ffd45a' }); term.position.set(0, 0, -4); c.add(term);
    c.add(box(1.4, 0.9, 0.7, 0x38424a, -2, 0.45, -4), box(1.4, 0.9, 0.7, 0x38424a, 2, 0.45, -4));
    const w0 = c.wp(0, 7); c.wp(0, -2.2);
    c.start(w0, 0, -4);
    const wSub = c.exit(6.3, -1, 'Board the submarine', () => { sfx.door(); goArea('epilogue'); }, { hidden: true });
    setObjective('Activate the submarine from the central computer.');

    let step = 0, fm = 0, ended = false, flick = 0;
    c.tick((dt) => { if (flick > 0) { flick -= dt; hemi(Math.random() < 0.5 ? 0.2 : 0.95); if (flick <= 0) hemi(0.95); } });
    const fail = () => {
      fm++; flick = 1.2; sfx.alarm(2); beast.visible = true; beast.position.x = Math.min(-8.7, -12.5 + fm * 1.6);
      if (fm >= 3) {
        ended = true; c.unmark(term); sfx.growl(); fadeTo(0.5, 2);
        endScreen('BAD ENDING: TRAPPED', 'Three errors. SYSTEM LOCKDOWN.\n\nThe docking bay doors seal. The lights go out one by one. Behind you, the reinforced glass begins to crack.\n\nYou never left the island.');
      } else say(`ERROR ${fm} of 3. The lights flicker. Something moves behind the glass.`, 5);
    };
    const wrongQ = () => { fail(); return ended ? false : undefined; };
    const run = () => {
      if (ended) return;
      if (step === 0) {
        info('Central computer', 'ISLAND EMERGENCY EVACUATION STATION.\nA rescue submarine is docked and ready.\n\nFour checks are needed to launch it. The system locks after THREE errors, so take your time: there is no clock.\n\nAn alarm sounds. Something has entered the outer chamber.', () => { step = 1; beast.visible = true; run(); });
      } else if (step === 1) {
        keypad({ title: 'Check 1 of 4: access code', text: 'ENTER THE STATION ACCESS CODE.\n(Decoded from binary in the computer center.)', code: '3719', onCancel: () => {}, onMistake: fail, onDone: () => { step = 2; run(); } });
      } else if (step === 2) {
        sequence({
          title: 'Check 2 of 4: launch commands', text: 'Arrange the launch commands in a logical order.',
          steps: ['Switch on main power', 'Run system diagnostics', 'Load navigation data', 'Flood the docking bay', 'Release the docking clamps'],
          onMistake: fail, onDone: () => { step = 3; term.screen.setText('LAUNCH SEQUENCE\nLOADED'); run(); },
        });
      } else if (step === 3) {
        quiz({
          title: 'Check 3 of 4: navigation', text: 'Arrival Beach is at C6 on your map. The escape channel reaches the open sea ONE square WEST of the beach.\n\nWhich square do you set as the destination?',
          options: ['A6', 'B6', 'D6', 'C5'], answer: 1, cols: 2, onWrong: wrongQ,
          explain: 'B6. Columns run A to F from west to east, so one square west of C is B.',
          onRight: () => { step = 4; run(); },
        });
      } else if (step === 4) {
        quiz({
          title: 'Check 4 of 4: final verification', text: 'CONFIRM YOU ARE HUMAN.\nConvert the binary number 0110 to a decimal number.\n(Place values: 8 4 2 1.)',
          options: ['4', '5', '6', '7'], answer: 2, cols: 2, onWrong: wrongQ,
          explain: '0110 = 4 + 2 = 6.\n\nSUBMARINE SYSTEM ACTIVE. DOCKING BAY OPEN.',
          onRight: () => {
            step = 5; c.unmark(term); term.screen.setText('SUBMARINE READY\nBOARD NOW', { fg: '#59ffb0' }); sfx.engine();
            beast.visible = true; beast.position.x = -8.7; sfx.growl();
            say('The creature slams against the glass. BOARD THE SUBMARINE!', 6); setObjective('Board the submarine!'); wSub.enable();
          },
        });
      }
    };
    c.item(term, 'Use: central computer', run, { hit: 0.5 });
  },
};

// ---------------------------------------------------------------- Epilogue: Deep Ocean Escape
G.areas.epilogue = {
  env: { bg: 0x01060c, fog: 0.022, hemi: [0x5a7a90, 0x0a1014, 0.9], sun: [0x406080, 0.2], amb: 'sub' },
  build(c) {
    const H = 0x39444c;
    c.add(floor(3.4, 4.4, 0x20262a, 0, 0.01, 0), box(3.4, 0.2, 4.4, H, 0, 2.4, 0), box(0.2, 2.4, 4.4, H, -1.7, 1.2, 0), box(0.2, 2.4, 4.4, H, 1.7, 1.2, 0), box(3.4, 2.4, 0.2, H, 0, 1.2, 2.2));
    // Front wall with a viewing window
    c.add(box(3.4, 0.9, 0.2, H, 0, 0.45, -2.2), box(3.4, 0.5, 0.2, H, 0, 2.15, -2.2), box(0.5, 1.0, 0.2, H, -1.45, 1.4, -2.2), box(0.5, 1.0, 0.2, H, 1.45, 1.4, -2.2));
    const scr = label('ENGINE START', 1.2, 0.34, { bg: '#031a12', fg: '#59ffb0', border: '#2a6a50' }); scr.position.set(0, 0.72, -2.08); scr.rotation.x = -0.5; c.add(scr);
    const w = c.wp(0, 0.9, { hidden: true }); c.start(w, 0, -2);
    const island = c.add(mesh(new THREE.ConeGeometry(30, 34, 7), B(0x02070b), 0, 2, -55));
    const shape = c.add(mesh(new THREE.IcosahedronGeometry(1, 2), B(0x000102), -70, -9, -38)); shape.scale.set(12, 3.5, 30); shape.rotation.y = 0.9;
    const eye = c.add(sph(0.5, B(0xff4a3a, { fog: false }), 0, 0, 0)); eye.visible = false;
    let moving = false;
    c.tick((dt) => {
      island.position.z -= dt * 5; island.position.y -= dt * 0.25;
      if (moving) { shape.position.x += dt * 7; eye.visible = shape.position.x > -30 && shape.position.x < 25; eye.position.set(shape.position.x + 9, -6.6, -30); }
    });
    c.onEnter(() => {
      sfx.engine(); say('The hatch seals. The engine starts. The docking bay opens to the sea.', 6);
      c.after(7, () => say('Through the viewing window, the island sinks away into darkness.', 6));
      c.after(15, () => { sfx.sonar(); scr.setText('SONAR CONTACT', { fg: '#ff5a4a' }); moving = true; say('WARNING: UNKNOWN SIGNAL DETECTED BELOW THE SUBMARINE.', 7); });
      c.after(19, () => sfx.sonar());
      c.after(24, () => { sfx.static(1.5); scr.setText('SIGNAL LOST'); });
      c.after(28, () => {
        const good = KEY_EVIDENCE.every((k) => S.evidence.includes(k));
        endScreen(good ? 'GOOD ENDING: TRUE ESCAPE' : 'NORMAL ENDING: ESCAPE',
          (good
            ? 'You escaped by submarine, carrying the research notes, the final recording and the creature records: enough evidence for the world to understand what happened on the island.'
            : 'You escaped by submarine. But some of the research records were left behind, and the full truth about the island remains unknown.')
          + `\n\nEvidence collected: ${S.evidence.length} of 6.  Health: ${S.hp} / 100.\n\nA large shape moved in the deep water below. The radio gave one last burst of static.\n\n"You escaped the island... But did you really escape?"`);
      });
    });
  },
};
