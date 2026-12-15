# NYXERON: Nightlife Empire

A 3D nightclub management game that runs in the browser. Plan by day, run the party by night, walk your CEO to wherever the club needs you, and grow a bare room into a VIP venue in seven nights.

Final project for **Desain Game IT9063**, Universitas Kristen Duta Wacana (UKDW), semester gasal 2026/2027.
**Kelompok Empuy:** Yeheskiel Yunus Tame (71220903), Gabriel Sachio Atmadjaja (71231052), Benedictus Karol Wojtyfa Putra Santoso (71231054).

| | |
|---|---|
| Play | https://yeheskieltame.itch.io/nyxeron (HTML5, free, runs in the browser) |
| Version graded for UAS | **v1.0**, git tag `v1.0-uas` |
| Genre | Management simulation with real-time night action |
| Engine | No game engine: three.js r187 (WebGL) + TypeScript 5.9 + Vite 7 |
| Platform | Desktop browsers (Chrome, Edge, Firefox, Safari), tablets in landscape |

## Run the project

Requires Node.js 18 or newer.

```bash
cd game
npm install
npm run dev        # play at http://localhost:5173
npm test           # 18 tests: rules, Game AI and bot playtests (BALANCE=1 npm test prints the balance table)
npm run build      # production build in game/dist
npm run zip        # game/nyxeron-itch.zip, the file uploaded to itch.io
```

There are no scenes as in Unity: the entry point is `game/index.html`, which loads `game/src/main.ts`.

| File | What it does |
|---|---|
| `game/src/sim.ts` | Game rules and Game AI (Guest FSM, Security FSM, Crowd Pulse, CEO zones, upgrades, difficulty). Pure logic, no DOM, deterministic per seed |
| `game/src/main.ts` | Screens and HUD: title, club and difficulty pick, character creator, day office, night HUD, tutorial, Night Report, week result, save, playtest logger |
| `game/src/render.ts` | Real-time 3D club: venue, people with animations, lights synced to the beat, world overlay and click picking |
| `game/src/audio.ts` | Club music player with a beat clock for DROP timing, synthesised sound effects |
| `game/src/look.ts` | Shared types for the character wardrobe and zones |
| `game/src/bots.ts`, `game/src/sim.test.ts`, `game/tools/sweep.ts` | Bot strategies, tests and balance sweeps |

## How to play

1. **Pick a club and a difficulty** (Relaxed or Standard), then create your CEO look.
2. **Day:** you have 5 CEO Energy. Order stock (the Recommended order fills it from tonight's forecast), book a DJ whose genre matches your crowd, post promos, keep permits valid, set staff, and build club upgrades (Lounge, Light Rig, VIP Room). Day 1 has a short guided tutorial.
3. **Night (22:00 to 04:00, real time):** tap drink bubbles to serve, walk your CEO to the Door, Bar, Dance floor, Lounge or VIP for that zone's bonus, hit DROP on the beat, and send security to fights.
4. **Night Report:** a receipt with takings, costs, reputation change and why.
5. **Goal:** finish Sunday with 65+ reputation and zero strikes.

### Controls

| Action | Mouse / keyboard | Touch |
|---|---|---|
| Serve, stop a fight, open alerts | Click | Tap |
| Walk the CEO to a zone | Click the floor or Z, X, C, V, B (Door, Bar, Floor, Lounge, VIP) | Tap the floor or a zone button |
| DROP on the beat | F | DROP button |
| Send security | S | Tap the fight |
| Pause, speed 1x/2x/3x | Space, 1, 2, 3 | Buttons |
| Happy hour, AI view, music, help | Q, I, M, Esc | Buttons |
| Camera | Wheel to zoom, drag to pan | Pinch, drag |

## Documents

| | |
|---|---|
| Final GDD | `dist/GDD_Final_NYXERON_v1.0.pdf` (builder `gdd/build_gdd_final.py`) |
| One-slide pitch | `dist/UAS_Slide_NYXERON_v1.0.pdf` (builder `gdd/build_slide.py`) |
| Demo video (56 s) | https://drive.google.com/file/d/1dAiGPxIa9COkdYUJJYmc3AZyJxqphjwv/view (also attached to the v1.0-uas release; tools in `tools/video/`) |
| Playtests | `docs/playtest/` (protocol, v0.5 and v1.0 results, raw JSON) |
| Devlogs | `docs/devlog/` |
| Balance data | `docs/devlog/data/` |

Playtests for this course were run with **AI agents** (language-model personas playing the real build through the browser), not human players. This is stated in every document that uses the data.

## Assets and licences

Full list: [`ATTRIBUTION.md`](ATTRIBUTION.md).

- Code, UI, icons and logo: Kelompok Empuy.
- 3D club and most clothing and all animations: made by code in Blender scripts by the team lead. Human bodies and some clothes: MPFB / MakeHuman assets, CC0.
- Music: CC0 tracks by Tricks & Traps and OatCog, and "Gang$tazz" by Alexandr Zhelanov (CC BY 4.0), all from OpenGameArt.org. Sound effects are synthesised in the browser.
- Fonts: Inter, Instrument Serif, Big Shoulders Display, IBM Plex Mono (SIL OFL 1.1).
- Libraries: three.js (MIT). Build tools: Vite (MIT), TypeScript (Apache-2.0).

No AI-generated art, models or music are used in the game. Claude (Anthropic) was used as a coding and writing assistant and to run the AI-agent playtests; see the GDD for the full statement.

## Older work in this repository

`prototype/` is the conceptual prototype from the midterm (UTS), `gdd/build_gdd.py` builds GDD v1.0 (UTS), and `docs/submitted/` holds the files submitted earlier. They are kept for history.
