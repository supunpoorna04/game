# Optional 3D models

The game runs without these files (it uses built-in low-poly stand-ins). To use the Sketchfab models:

1. Sign in to Sketchfab, open each model page, choose **Download 3D Model**, and pick the **glTF** or **GLB** format.
2. Put the files here with exactly these names:

| Model | Save as | Used for |
|---|---|---|
| Fantasy House (with interior) by CGMeller | `fantasy_house.glb` (or unzip the glTF download into `fantasy_house/` so that `fantasy_house/scene.gltf` exists) | The researcher's house in the Abandoned Village (Mission 3) |
| Free Pack - Stylized Grass by PolyOne Studio | `stylized_grass.glb` (or `stylized_grass/scene.gltf`) | Grass on the beach, in the jungle, the village, the bridge and the hidden entrance |

3. Reload the game.

## Performance warning for the house

The house is about 537,000 triangles with textures up to 4K. That is too heavy for most phones in VR. Shrink it first:

```
npx @gltf-transform/cli optimize fantasy_house.glb fantasy_house.glb --simplify-ratio 0.15 --texture-size 1024 --compress meshopt
```

If the house looks too big or too small in the village, change `HOUSE_FOOTPRINT` at the bottom of `src/builders.js`.

## Licences (you must keep these credits)

- "Fantasy House (with interior)" by CGMeller: CC BY-NC 4.0. Credit the author; **non-commercial use only**.
  https://sketchfab.com/3d-models/fantasy-house-with-interior-68f07f44addf4b44b137e0d2d5a9d0e4
- "Free Pack - Stylized Grass" by PolyOne Studio: CC BY 4.0. Credit the author.
  https://sketchfab.com/3d-models/free-pack-stylized-grass-94d59aa1c7414a4c9fa2ea1646ab1758

Both credits are already shown on the in-game Credits screen.
