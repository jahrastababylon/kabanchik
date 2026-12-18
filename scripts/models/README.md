# 3D creatures

Stylized, animated 3D models of the hunt animals, generated with the [Meshy API](https://docs.meshy.ai):

1. `gen.mjs` – text-to-3D from `species.json` (real-animal reference + shared style), auto-rig as a quadruped,
   then library animations in role order **idle, alt, walk, run** (one GLB with all clips). Birds are not riggable
   and stay static meshes – the app animates them procedurally. Progress per species is kept in `state/`.
2. `build.mjs` – meshopt + WebP (≤1024 px) into `app/models/<id>.glb`, clip names → roles in `manifest.json`.
3. `thumbs.mjs` – renders `app/models/<id>.webp` thumbnails with the app's own renderer and `sheet.png` for review.

The app (`app/creature3d.js`) shows a model wherever the manifest has one and falls back to the SVG art otherwise.
Workflow: `.github/workflows/gen3d.yml` (secret `MESHY_API_KEY`). Typical cost per rigged species ≈ 30 (model)
+ 5 (rig) + 4×3 (animations) = 47 Meshy credits; birds 30.

To redo one animal: run the workflow with `species: fox` and `force: true`, or tweak its prompt in `species.json` first.
