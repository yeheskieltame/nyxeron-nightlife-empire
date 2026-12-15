# NYXERON: Nightlife Empire (Desain Game IT9063)

Proyek semester mata kuliah Desain Game IT9063, UKDW.
Kelompok Empuy: Yeheskiel Yunus Tame (71220903), Gabriel Sachio Atmadjaja (71231052), Benedictus Karol Wojtyfa Putra Santoso (71231054).

Business simulation: pemain jadi CEO yang membangun usaha dari booth minuman eceran sampai venue nightlife premium di Veltra City.
Game berbahasa Inggris; dokumen kuliah berbahasa Indonesia.

## Struktur

```
game/                 PROTOTYPE v0.5 (Tugas 06: club 3D three.js, credits, 18+, nama promo fiktif): Vite + TypeScript, HTML5 untuk itch.io
  src/sim.ts          Simulation core + Game AI: Security FSM, Guest FSM, Crowd Pulse, 3 club. Tanpa DOM.
  src/sim.test.ts     Bot playtest (7 bot × 200 minggu) + 7 tes perilaku AI + tes aturan. `npm test`
  src/render.ts       Venue 3D real-time (three.js): ruangan 27x21 m, lantai/dinding LED sinkron beat, moving head, karakter ber-animasi, overlay klik
  public/models/      human_m.glb, human_f.glb, furniture.glb (hasil tools/blender/, jangan diedit manual)
  public/portraits/   Potret DJ/security/bartender, dirender di Oyen Render
  tools/blender/      Script Blender pembuat model (build_characters.py, build_furniture.py, verify.py, preview.py, portraits.py)
  src/audio.ts        Musik club disintesis Web Audio (buatan sendiri) + jam beat untuk tombol DROP
  src/main.ts         UI: Title, Pick your club, Office, Night (pulse/DROP, AI monitor), Report, save/load
  tools/sweep.ts      Sweep parameter balancing -> docs/devlog/data/sweep_v03.txt
  tools/shots_v03.mjs Screenshot + GIF bukti visual Devlog 02 (desktop + iPad) -> game/shots/v03/
  tools/shots.mjs     Screenshot Devlog 01 (v0.2, arsip)
  nyxeron-itch.zip    Build siap upload ke itch.io (npm run zip)
prototype/            Conceptual prototype UTS (arsip)
  index.html          Prototype siap main (hasil build, satu file). Buka langsung di browser.
  src/sim.js          Simulation core: rules R1–R16, ekonomi, satu malam Level 4. Tanpa DOM.
  src/app.html        UI prototype (isometric venue, karakter blocky). Placeholder /*__SIM__*/.
  tools/build.py      Inline sim.js ke app.html -> index.html
  tools/botplaytest.js  Simulasi bot 5 strategi x 1.000 malam -> data/bot.json
  tools/shots.js      Screenshot storyboard (Playwright) -> shots/
  data/bot.json       Hasil simulasi yang dikutip di GDD §8
  shots/              Screenshot untuk GDD §7.2 dan deck
gdd/
  build_gdd.py        Generator GDD v1.0 (WeasyPrint) -> dist/gdd_v1.pdf
  build_deck.py       Generator pitch deck 15 slide -> dist/deck.html (render: tools/render_deck.js)
  figs_v1.py, svgs.py Diagram SVG (loop, system map, flowchart, wireframe, blockout, pacing, chart bot)
  playtest.json       Data walkthrough internal P1 (GDD §8.4–8.5)
  build_slides_v1_old.py  Deck versi lama (card-based), disimpan sebagai arsip
tools/
  render_deck.js      deck.html -> deck.pdf (Chromium)
  merge_uts.py        gdd_v1.pdf + deck.pdf -> UTS_DesainGame_KelompokEmpuy_Nyxeron.pdf
docs/
  submitted/          PDF yang sudah dikumpulkan (Tugas 2, UTS, deck) dan plan awal
  briefs/             Soal Tugas 2 dan UTS
  references/         Referensi visual deck dan UI
  legacy/             GDD v0.1 (HTML) dan script patch lama
fonts/                Font OFL untuk build (IBM Plex, Big Shoulders, Anton, Nunito, Plus Jakarta Sans, JetBrains Mono)
dist/                 Output build
plan.md               Rencana development (stack web TypeScript, fase P0–P7, Web3 di Monad)
```

## Menjalankan

```bash
# functional prototype (Tugas 03)
cd game && npm install
npm run dev          # main di browser
npm test             # bot playtest + rules (BALANCE=1 npm test untuk tabel)
npm run zip          # -> game/nyxeron-itch.zip untuk itch.io

# prototype: cukup buka prototype/index.html di browser
python3 prototype/tools/build.py            # setelah mengubah src/

# simulasi bot (Node 18+)
node prototype/tools/botplaytest.js 1000 > prototype/data/bot.json

# dokumen (Python 3 + weasyprint + pypdf, Node + playwright)
pip install weasyprint pypdf
npm i -D playwright && npx playwright install chromium
npm run shots        # screenshot prototype
npm run build:uts    # GDD + deck + PDF gabungan ke dist/
```

Catatan: hasil build ulang bisa beda jumlah halaman dari PDF yang dikumpulkan karena versi WeasyPrint. Versi final yang dinilai ada di `docs/submitted/`.

## Tugas 03 (itch.io)

Draft devlog: `docs/devlog/Devlog_01_Functional_Prototype.md`. Setup halaman + checklist: `docs/devlog/itch_page_setup.md`.

## Tugas 04 (Devlog 02)

Devlog: `docs/devlog/Devlog_02_AI_Balancing.md` (versi HTML untuk paste ke itch.io: `Devlog_02_itch_post.html`). Data balancing ada di `docs/devlog/data/`, langkah upload di `docs/devlog/itch_page_setup.md` (bagian Tugas 04).

## Tugas 06 (Devlog 04)

Publishing Strategy Canvas: `docs/devlog/Devlog_04_Publishing_Strategy.md` (HTML: `Devlog_04_itch_post.html`), gambar canvas di `docs/devlog/canvas/`, screenshot build v0.4 di `game/shots/v04/`. Langkah upload di `itch_page_setup.md` (bagian Tugas 06).

## Langkah berikutnya

Ikuti `plan.md`. Revisi prioritas P1 dari GDD §9.2: denda izin lebih berat, kepuasan memengaruhi belanja tamu, auto-pause saat fight/inspektur, checklist "Ready to open?".
