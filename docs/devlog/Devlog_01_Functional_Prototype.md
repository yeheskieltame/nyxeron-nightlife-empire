# Devlog #01: Functional Prototype v0.2

## 1. Identitas proyek

- **Nama game:** NYXERON: Nightlife Empire
- **Genre:** simulasi manajemen bisnis
- **Platform:** browser (HTML5)
- **Engine:** TypeScript + Vite (Canvas 2D)
- **Versi:** v0.2 Functional Prototype
- **Kelompok Empuy:** Yeheskiel Yunus Tame (71220903), Gabriel Sachio Atmadjaja (71231052), Benedictus Karol Wojtyfa Putra Santoso (71231054)

## 2. Ringkasan pengembangan

Tujuan sprint ini adalah membuat conceptual prototype UTS (satu malam saja) menjadi game yang bisa dimainkan dari awal sampai menang atau kalah. Perubahan utama dari GDD: game sekarang berjalan 7 hari sesuai challenge flow minggu pertama, ada mekanik melayani minuman langsung di bar, dan engine diganti dari Unity ke HTML5 supaya bisa langsung dimainkan di itch.io.

## 3. Core mechanics

- **Persiapan siang:** pemain punya 5 energy untuk order stok, booking DJ, promosi, dan izin. Setiap aksi memakai 1 energy dan uang.
- **Crowd matching:** setiap promo mendatangkan tamu dengan selera musik tertentu. Kalau genre DJ cocok, kepuasan tamu naik. Kalau tidak cocok, kepuasan turun.
- **Bar:** tamu antre dengan balon minuman. Bartender melayani otomatis, dan pemain bisa klik balon untuk melayani sendiri (tip +15%). Stok berkurang setiap ada penjualan.
- **Fight dan inspeksi:** fight harus ditangani dalam 15 menit game. Inspektur memeriksa izin, dan setiap pelanggaran memberi denda serta strike.
- **Kondisi akhir:** menang kalau di akhir hari ke-7 Reputation ≥ 60 dan tanpa pelanggaran. Kalah kalau dapat 3 strike, Reputation 0, atau 3 hari berturut-turut berutang.

## 4. Gameplay loop

Siang di office (atur stok, DJ, promo, staf, izin), lalu buka club. Malam berjalan real-time (layani bar, tangani fight dan stok habis), lalu muncul Night Report. Siklus ini diulang 7 hari sampai muncul hasil Victory, Survived, atau Defeat.

## 5. UI/UX dan fitur

Venue tampil penuh di layar dengan HUD di atasnya: resource di atas, checklist misi harian di kiri, dan dock tombol aksi di bawah. Menu office terbuka sebagai jendela popup. Saat malam ada notifikasi alert, panel stok, dan tombol kecepatan. Kontrol keyboard: Space untuk pause, 1/2/3 untuk kecepatan, Q untuk happy hour, M untuk musik.

Batasan: baru Level 4 yang bisa dimainkan, dan tampilan dirancang untuk desktop.

## 6. Evidence

**Gambar 1.** Siang hari: HUD, checklist misi, dan dock aksi.

**Gambar 2.** Memilih DJ beserta persentase kecocokan dengan crowd.

**Gambar 3.** Malam berjalan: tamu antre di bar dengan balon minuman.

**Gambar 4.** Night Report dengan bintang, skor, dan struk.

**Gambar 5.** Layar Victory di akhir minggu.

## 7. Testing awal

| Skenario | Hasil |
|---|---|
| Main dengan strategi baik (DJ cocok dengan promo, izin diperpanjang, stok cukup) | Menang di hari ke-7 |
| Promo dan genre DJ tidak cocok | Tidak menang karena Reputation tidak sampai 60 |
| Pemain pasif (tanpa DJ, promo, dan izin) | Kalah sebelum minggu selesai |

Pengujian dilakukan dengan bot yang memainkan 200 minggu per skenario, ditambah playthrough langsung di browser.

Bug yang ditemukan dan sudah diperbaiki: antrean bar tidak pernah terlihat karena pesanan langsung dilayani, dan beberapa karakter tergambar di belakang meja bar. Kendala yang masih ada: game mungkin terlalu mudah untuk pemain berpengalaman, dan belum diuji dengan pemain di luar kelompok.

## 8. Catatan proses

- **Yeheskiel:** sistem simulasi, build, dan publikasi itch.io.
- **Gabriel:** UI/UX dan feedback visual.
- **Benedictus:** challenge flow 7 hari, balancing, dan testing.

Rencana berikutnya: playtest dengan pemain lain, menyeimbangkan tingkat kesulitan, dan menambah aturan venue disegel pada pelanggaran kedua.
