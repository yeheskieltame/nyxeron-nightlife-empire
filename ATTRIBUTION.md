# Credits and licences (NYXERON: Nightlife Empire v1.0)

Everything shipped in the game build is listed here. Rule: only our own work, CC0, or open licences that allow redistribution. No AI-generated art, models, music or voice is used in the game.

## Code
| What | Source | Licence |
|---|---|---|
| Game code (`game/src/`), tools, GDD and slide builders | Kelompok Empuy | own work |
| three.js r187 | https://threejs.org | MIT |
| Vite, TypeScript | https://vitejs.dev, https://www.typescriptlang.org | MIT, Apache-2.0 (build tools, not shipped) |

## 3D models (`game/public/models/mobile/`)
Exported for the web from the NYXERON mobile project builder scripts (`blender/build_venue.py`, `blender/build_character.py`, by the same team lead).

| What | Source | Licence |
|---|---|---|
| Club venue `venue.glb` (hall, bar, booths, stage, lights, Shiba Inu bar mascot) and its textures | made in code (Blender Python, textures from numpy noise) | own work |
| Human body meshes, rig and morphs (`female/body.glb`, `male/body.glb`) | MPFB 2.0.18 Blender extension, MakeHuman project, https://static.makehumancommunity.org/about/license.html | output CC0 (the GPL tool itself is not shipped) |
| Skin, eyes, eyebrows, eyelashes, hair styles, clothes `female_elegantsuit01`, `male_elegantsuit01`, `female_casualsuit01`, `male_casualsuit06`, shoes `shoes01/03/04/05` | MakeHuman system assets pack, http://files.makehumancommunity.org/asset_packs/makehuman_system_assets/ | CC0 |
| Shirt, camisole, dress, trousers, mini skirt, accessories, fabric textures, all animations (Idle, Walk, Dance1, Dance2, Bartend, Cheer) | made in code in `build_character.py` | own work |

The MakeHuman logo printed on one tee texture and the brand marks on one sneaker texture were painted out in the build. No MakeHuman branding is shown in the game.

Older v0.5 models (`game/public/models/human_*.glb`, `furniture.glb`, `game/tools/blender/`) were made by our own scripts and are kept for history.

## Images
DJ and staff portraits (`game/public/portraits/`): rendered from our own Blender scenes. Screenshots: captured from the game.

## Music and sound
Club music (`game/public/music/`, full details in `game/public/music/CREDITS.md`). Human-made tracks from OpenGameArt.org, each cut to a beat-exact loop and loudness normalised by us:

| Genre | Title | Artist | Source | Licence |
|---|---|---|---|---|
| Hip-hop | Gang$tazz | Alexandr Zhelanov | https://opengameart.org/content/gangtazz | CC-BY 4.0 |
| House | Starting Over | Tricks & Traps | https://opengameart.org/content/free-rhythm-game-music-pack-1 | CC0 |
| EDM | Flying Temple | Tricks & Traps | https://opengameart.org/content/free-rhythm-game-music-pack-1 | CC0 |
| Techno | Ascend | Tricks & Traps | https://opengameart.org/content/free-rhythm-game-music-pack-1 | CC0 |
| Daytime lounge | Coffee House Bump | OatCog | https://opengameart.org/content/coffee-house-bump | CC0 |

Required credit: "Gang$tazz" by Alexandr Zhelanov (https://soundcloud.com/alexandr-zhelanov), https://opengameart.org/content/gangtazz, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Shortened to a loop and loudness normalised.

Sound effects (button tick, serve blip, drop horn) and the backup music used when a track cannot load are synthesised live in the browser with the Web Audio API (`game/src/audio.ts`): own work, no samples.

## Fonts (SIL Open Font License 1.1)
Inter, Instrument Serif, Big Shoulders Display, IBM Plex Mono (in the game, via @fontsource); IBM Plex Sans, Anton, Nunito, Plus Jakarta Sans, JetBrains Mono (documents only, `fonts/`).

## Names
Promo channels (Lumo, Reelr, Buzzline), DJs, the city Veltra and the rival club Obsidian are fictional. Stock tickers shown on the bar ring are plain text, no logos.
