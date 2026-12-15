# Island of the Forgotten (VR)

An educational horror survival adventure for Android phones in a Google Cardboard viewer, built from
`Island_of_the_Forgotten_Full_Story_and_Game_Design.pdf`. It runs in the phone's browser using WebXR: there is nothing to install.

All ten missions, the three endings, health and permadeath, inventory, map, compass and the five Computer Science
challenges are playable from start to finish.

## Run it

You need Node.js.

| Where | Command | Open |
|---|---|---|
| On this computer | `npm start` | http://localhost:8080 |
| On a phone (same Wi-Fi) | `npm run start:phone` | the `https://192.168...:8443` address it prints |

Phones only allow VR and motion sensors over HTTPS. The phone server makes its own certificate, so the browser
shows a warning the first time: choose **Advanced**, then **Proceed**. Hosting the folder on any HTTPS static
host (GitHub Pages, Netlify) avoids the warning.

Then pick a mode on the start screen:

- **Enter VR**: real WebXR. Use this in Chrome on Android with a Cardboard viewer.
- **Cardboard split-screen**: side-by-side view driven by the phone's motion sensors, for browsers without WebXR (iPhone Safari).
- **Play on screen**: no headset. Drag to look, click or tap to select.

## Controls (design document, section 9)

| Action | How |
|---|---|
| Look around | Move your head |
| Select | Aim the centre dot and hold still until the ring fills, or press the Cardboard button / tap |
| Move | Select a glowing blue marker (short fade-teleport, no sliding camera) |
| Doors and exits | Gold markers |
| Health, compass, objective, Map, Items, Pause | Look down |

## Layout

| File | What it holds |
|---|---|
| `index.html` | Start screen and mode buttons |
| `src/main.js` | Renderer, the three view modes, gaze selection, main loop |
| `src/ui.js` | Panels, buttons, quizzes, keypad, sequence puzzles, reticle, subtitles, look-down menu |
| `src/world.js` | Areas, waypoints, interactable items, timers |
| `src/state.js` | Health, damage values, items, evidence, save and load |
| `src/menus.js` | Inventory, island map, pause, game over |
| `src/builders.js` | Low-poly scenery and optional model loading |
| `src/areas1.js` | Menu, prologue, Missions 1 to 5 (beach, jungle, village, laboratory, bridge) |
| `src/areas2.js` | Missions 5 to 10 and the epilogue |
| `src/audio.js` | All sound, generated in code |
| `assets/textures/` | Photo textures from Poly Haven (CC0) |
| `assets/models/` | Optional Sketchfab models: see the README in that folder |
| `vendor/three/` | three.js r187 (MIT) |

Progress is saved at the start of each area. Dying wipes the save and restarts at the Arrival Beach.

## Credits

three.js (MIT). Textures from Poly Haven (CC0). Optional models: "Fantasy House (with interior)" by CGMeller (CC BY-NC 4.0) and
"Free Pack - Stylized Grass" by PolyOne Studio (CC BY 4.0), both from Sketchfab.
