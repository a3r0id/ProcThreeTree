# Grove

Open **Grove.html** at the repository root in Edge or Chrome. This offline companion to TreeGen Studio uses the same species, growth, material, LOD and export modules. The original Studio is still in index.html.

## Make a family

1. Select an exact species, a starting seed and 1–32 variants. Try English Oak, seed 413 and count 3.
2. Click **Preview family**. Select a seed under the viewer. Drag to rotate and scroll to zoom. The preview menu shows Godot levels 0–2 and a branches-only view for woody plants. These controls leave exports unchanged.
3. Use **Tree shape variation** to adjust the family. At zero, each seed still changes branching. At 12%, tree height, fork and branch counts, spread, lift, twist, bend and irregularity vary around the preset. Trunk radius follows height with some extra variation. The generator rounds counts and applies species limits. Other plants use TreeGen's native seed behavior. Some foliage uses crossed textured cards.
4. **Export both engines** writes a ZIP containing Godot, Roblox, editable recipes and a manifest. Use 128–256 px for quick trials. The CLI streams one variant at a time for larger batches.

The seed and settings identify a specimen independently of its batch. Seed 415 by itself matches the third member of a family starting at 413. Seeds wrap after 999999. Keep the manifest for exact settings. A recipe override such as `{"height": 12, "spread": 0.7}` changes the base values before shape variation. To lock them, set variation to zero.

## Command line

Run from the repository root with Node.js and the locked dependencies installed (`npm ci` on a fresh clone). The CLI uses a temporary headless Edge profile on Windows or Chrome elsewhere. Set GROVE_BROWSER to a Chromium executable to override it.

```powershell
npm run grove -- --build
npm run grove -- --list oak
npm run grove -- --species "English Oak" --count 8 --seed 501 --variation 12 --cap 16000 --out output/Stand
npm run grove -- --species "Western Sword Fern" --seed 210 --count 2 --out output/Understory
npm run grove -- --recipe output/Stand/manifest.json --out output/Repeat
node grove/bake.js output/Ready output/Stand output/Understory
node --test test/grove.test.js
```

The builder regenerates Grove.html from grove/ on each run. Use a new output directory or pass --force to replace matching files. The CLI also accepts --recipe with a TreeGen plant JSON or a configuration object. Use --profile mobile or game for Godot, --resolution 128, 256 or 512 and --wind between 0 and 2. Run inside this repository to use the installed TreeGen version.

## Godot

**Ready scenes** — copy the contents of output/GodotReady into the project root, preserving addons/treegen and trees. Drag a .scn from trees into a scene. The packed examples were tested in Godot 4.7 Forward+. The bake command above makes the same layout from any generated packs. Set GODOT_BIN to the full Godot editor executable path if the local 4.7 install differs. Bake with the target engine version.

**Editable imports** — for browser ZIPs follow IMPORT.txt to enable the included plugin and import .treegen files. Use one workflow per plant. Copy src/ as well as addons/ and trees/. Keep your project and grove/runtime drivers in sync when rebaking.

New tree packs require WebGL2 during generation. Each embeds a 16-view horizontal ring (4×4 tiles of 128 px). The editor shows the closest mesh. In play, DynamicFoliageObject uses native visibility ranges at 20, 60, 125 and 850 metres with a 3 m margin. Keep the distances increasing. LOD2 drops flutter and shadows. The final upright card is designed for ground-level cameras. Trunk capsules remain active at every distance. Studio Wind runs without a script tick. Assigning a Wind Area enables per-frame updates. Older packs and non-tree species retain screen-height switching. Regenerate old recipes before baking to add impostors.

## Roblox

Use Studio's 3D Importer on the LOD0 GLB in each Roblox subfolder. Mesh coordinates already use studs. Anchor the model and use Automatic RenderFidelity for built-in distance reduction. The separately exported LOD1 and LOD2 GLBs are cheaper alternatives for manual placement or a separate switching system. Their filenames alone do not activate switching. See [RenderFidelity](https://create.roblox.com/docs/reference/engine/enums/RenderFidelity).

The cap is the sum across all primitives of each exported GLB. It defaults to 18,000 and cannot exceed [20,000](https://create.roblox.com/docs/art/modeling/specifications). Grove tries successively simpler versions of the same tree, skips duplicate costs and checks the encoded index counts. A tiny or heavily reduced plant can have fewer than three distinct levels. If none fit, raise the cap or lower branch count, forks or density. Roblox wind is outside this export.

## Source map

- src/rules.js, src/grow.js and src/tree.js handle the native species recipes, growth and mesh construction.
- grove/core.js adds deterministic family variation, engine budgets and reports. src/lod.js simplifies the same specimen for each distance.
- editor/engine-pack.js and plugins/godot export and read the wind-enabled scene format. editor/roblox-mesh.js converts units and splits parts. editor/export.js embeds textures in GLB.
- grove/app.js and grove/cli.js use the same batch function. grove/bake.js runs the Godot importer in an isolated temporary project.

Based on [TreeGen Studio](https://github.com/SamG-Coder/ProcThreeTree), local revision 478bc102. Keep the MIT notice when redistributing the software.
