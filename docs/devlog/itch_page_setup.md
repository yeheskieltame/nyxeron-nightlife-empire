# Halaman itch.io NYXERON

Halaman game sudah ada sejak Tugas 03: **https://yeheskieltame.itch.io/nyxeron**. Jangan buat project baru. Semua update dilakukan lewat **Edit game** di halaman itu.

---

## UAS (build v1.0, final)

### 1. Build
Build diunggah dengan butler ke channel `html5` (`butler push game/dist yeheskieltame/nyxeron:html5 --userversion 1.0.0`). Sekali saja di **Edit game > Uploads**:
1. Pada upload `html5`, centang **"This file will be played in the browser"**.
2. Hapus upload zip v0.5 yang lama (supaya hanya ada satu build yang dimainkan).
3. **Embed options**: 1280 x 820, aktifkan **Fullscreen button**, **Mobile friendly** (Landscape), **Click to play**.
4. **Save**.

### 2. Metadata
- **Title:** NYXERON: Nightlife Empire
- **Short description:** Run a 3D nightclub for one week. Plan by day, work the floor by night.
- **Classification:** Games. **Kind of project:** HTML. **Genre:** Simulation. **Tags:** management, 3d, tycoon, rhythm, nightclub, singleplayer, browser
- **Release status:** Released. **Content:** 18+ notice ada di deskripsi.
- **AI disclosure:** Game ini tidak memakai art, model, atau musik buatan AI. AI (Claude) dipakai sebagai asisten kode dan teks serta untuk playtest agen AI.
- **Screenshots:** isi dari `game/shots/v10/` (night iso, character creator, club upgrades, Night Report, week result). Cover 630 x 500 dari screenshot malam.

### 3. Description (ganti seluruh teks lama)

> **NYXERON: Nightlife Empire** v1.0 (Desain Game IT9063, UKDW, Kelompok Empuy)
>
> Take over a nightclub in Veltra City and win the week. Plan by day, run the party by night, walk your CEO to wherever the club needs you, and grow a bare room into a VIP venue in seven nights. A real-time 3D club: the crowd dances to real club tracks, security patrols and answers fights, and every drink you sell ends up on the night's receipt.
>
> **How to play**
> - **Day:** 5 CEO Energy for stock, a DJ, promos, permits and club upgrades. Book a DJ whose genre matches your crowd. The Recommended order fills the bar from tonight's forecast. Day 1 has a short tutorial.
> - **Night:** tap drink bubbles to serve, walk your CEO to the Door, Bar, Dance floor, Lounge or VIP (each zone gives a bonus), hit DROP on the beat, send security to fights.
> - **Grow:** build the Lounge, Light Rig and VIP Room from your profit.
> - **Goal:** finish Sunday with 65+ reputation and zero strikes. Pick Relaxed for a gentler week or Standard for the full challenge.
>
> **Controls:** mouse or touch. Wheel or pinch to zoom, drag to pan. F drop, Z X C V B walk to Door, Bar, Floor, Lounge, VIP, S send security, Space pause, 1 2 3 speed, Q happy hour, I AI view, M music, Esc help. Progress saves every morning.
>
> **Content notice (18+):** the game is about running a nightclub and includes selling alcoholic drinks, drunk guests and fights (shown as icons, no graphic violence). Play money only.
>
> **Privacy:** no account, no analytics, no ads. Your save and an anonymous playtest log stay in your own browser.
>
> **Credits:** game code, UI and the 3D club by Kelompok Empuy: Yeheskiel Yunus Tame, Gabriel Sachio Atmadjaja, Benedictus Karol Wojtyfa Putra Santoso. Human bodies and some clothes from MPFB / MakeHuman (CC0). Music from OpenGameArt.org: Starting Over, Flying Temple and Ascend by Tricks & Traps (CC0), Coffee House Bump by OatCog (CC0), Gang$tazz by Alexandr Zhelanov (CC BY 4.0). Fonts: Inter, Instrument Serif, Big Shoulders Display, IBM Plex Mono (SIL OFL 1.1). Made with three.js, TypeScript and Vite. Source: https://github.com/yeheskieltame/nyxeron-nightlife-empire

### 4. Devlog terbaru
Tab **Devlog > Create devlog post**, judul `Devlog Update 05 | Final Release v1.0`, isi dari `docs/devlog/Devlog_05_itch_post.html` (versi Markdown: `Devlog_05_Final_v1.md`). Gambar, letakkan tepat di bawah caption masing-masing:
   - Gambar 1: `gdd/figs_final/img/ui_22_night_day6.jpg` (jadikan juga cover devlog)
   - Gambar 2: `gdd/figs_final/img/ui_03_look.jpg`
   - Gambar 3: `gdd/figs_final/img/ui_09_club_upgrades.jpg`
   - Gambar 4: grafik Rep akhir per agen AI dari GDD final halaman 29 (`gdd/figs_final/img/devlog05_rep.png`)

### 5. Cek sebelum Eclass
- [ ] Buka halaman di jendela incognito: tombol Run game muncul, game v1.0 bisa dimainkan sampai Night Report
- [ ] Versi di layar judul (v1.0) sama dengan versi di Submission Hub
- [ ] Devlog 05 terlihat di bagian Development log

---

## Arsip: Tugas 06 (Devlog 04, build v0.5)

### 1. Ganti build
1. Buka https://yeheskieltame.itch.io/nyxeron, lalu klik **Edit game**.
2. Bagian **Uploads**: hapus zip lama, upload `game/nyxeron-itch.zip` (v0.5, sekitar 3,7 MB karena berisi model 3D di `models/` dan potret di `portraits/`), lalu centang **"This file will be played in the browser"**.
3. **Embed options**: tetap 1280 × 820. Aktifkan **Fullscreen button** (zoom dan putar kamera lebih enak di layar penuh), biarkan **Mobile friendly** (Landscape) dan **Click to play** menyala.
4. **Screenshots** halaman game: ganti dengan isi `game/shots/v05/` (`02_night_3d`, `03_zoom_characters`, `04_dj_portraits`, `01_title_3d`).
5. **Metadata/Details**: isi kolom **AI disclosure** sesuai paragraf "Soal alat bantu" di bagian 2 devlog. Tags boleh ditambah `3d`.
6. **Save**.

### 2. Deskripsi halaman game
Ganti seluruh Description lama (yang masih menyebut v0.2) dengan teks ini:

> **NYXERON: Nightlife Empire** · Prototype v0.5 (Desain Game IT9063, UKDW)
>
> Take over a nightclub in Veltra City and survive one week. Plan by day, run the party by night, and win the **Veltra Night Awards**. A real-time 3D club: the crowd dances on the beat, security patrols with flashlights, and every drink you sell shows up on the night's receipt.
>
> **How to play**
> - **Day:** spend 5 CEO Energy on stock, a DJ, promos and permits. Book a DJ whose genre matches the crowd you promote to.
> - **Night:** tap drink bubbles to serve guests yourself, hit **DROP** on the beat to keep the crowd in the groove, send security to fights.
> - **Goal:** finish Sunday with 65+ reputation and zero strikes.
>
> **Controls:** Mouse or touch. Scroll or pinch to zoom, drag to turn the camera. F drop · V AI view · Space pause · 1/2/3 speed · Q happy hour · M music · Esc help. Progress saves at the start of every day.
>
> **Content notice (18+):** this game is about running a nightclub and includes selling alcoholic drinks, drunk guests and fights (shown as icons, no graphic violence).
>
> **Privacy:** no account, no analytics, no ads. Your save stays in your own browser (localStorage) and is never sent anywhere.
>
> **Credits:** code, 3D models (built with our own Blender scripts) and music by Kelompok Empuy: Yeheskiel Yunus Tame, Gabriel Sachio Atmadjaja, Benedictus Karol Wojtyfa Putra Santoso. Made with three.js, TypeScript and Vite. Fonts: Inter, Instrument Serif, Big Shoulders Display, IBM Plex Mono (SIL Open Font License 1.1).

### 3. Post devlog
1. Masih di **Edit game**, buka tab **Devlog**, lalu **Create devlog post**.
2. **Title:** `Devlog Update 04 | Publishing Strategy Canvas` (sesuaikan kalau soal Eclass menyebut judul lain). **Type:** Article.
3. **Body:** buka `docs/devlog/Devlog_04_itch_post.html` di browser, select all, copy, paste ke editor itch. Versi teks: `Devlog_04_Publishing_Strategy.md`.
4. **Gambar**, letakkan tepat di bawah caption masing-masing:
   - Gambar 1: `docs/devlog/canvas/publishing_canvas.png` (jadikan juga cover devlog)
   - Gambar 2: `game/shots/v05/01_title_3d.png`
   - Gambar 3: `game/shots/v04/02_credits.png`
   - Gambar 4: `game/shots/v05/02_night_3d.png`
   - Gambar 5: `game/shots/v05/assets_preview.png`
5. **Publish**, lalu pastikan post muncul di bagian "Development log" halaman game.

### 4. Checklist sebelum Eclass
- [ ] Buka https://yeheskieltame.itch.io/nyxeron di jendela incognito: game v0.5 (3D) bisa dimainkan dan devlog terbaru terlihat
- [ ] Main sampai Night Report sekali, coba zoom dan putar kamera
- [ ] Coba di tablet kalau ada (versi 3D lebih berat dari versi 2D)
- [ ] Kirim URL `https://yeheskieltame.itch.io/nyxeron` ke Eclass

Canvas dibuat dari `docs/devlog/canvas/publishing_canvas.html`. Render ulang setelah mengedit (jalankan dari `docs/devlog/canvas/`):
`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --allow-file-access-from-files --window-size=1920,1200 --screenshot="$PWD/publishing_canvas.png" "file://$PWD/publishing_canvas.html"`

---

## Arsip: Tugas 04 (Devlog 02, build v0.3), sudah dikerjakan

1. Uploads: zip v0.3, played in browser. Embed 1280 × 820, Mobile friendly (Landscape).
2. Inputs: tambah Touchscreen. Tags: tambah `rhythm`.
3. Devlog `Devlog Update 02 | AI Implementation & Game Balancing` dari `Devlog_02_itch_post.html`, gambar dari `game/shots/v03/`.

## Arsip: Tugas 03 (setup awal project), sudah dikerjakan

Project dibuat sekali di sini: Title `NYXERON: Nightlife Empire`, Project URL `nyxeron`, Kind of project HTML, Release status Prototype, Pricing No payments, Visibility Public, Genre Simulation. Devlog pertama dari `Devlog_01_Functional_Prototype.md`.
