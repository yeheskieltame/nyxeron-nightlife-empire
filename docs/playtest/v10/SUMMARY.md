# Ringkasan uji ulang agen AI, build v1.0 RC (15 Desember 2026)

Penguji: 5 agen AI (LLM) dengan persona yang sama seperti uji v0.5, bermain lewat Chrome dan Playwright, satu minggu penuh per agen, tingkat kesulitan Standard. Build yang diuji adalah v1.0 RC (itch build 1.0.0-rc1). Protokol: `docs/playtest/protocol.md`. Data mentah: `AI-P1.json` sampai `AI-P5.json`, log permainan `AI-P*_log.json` (hasil `window.__nyx.exportLog()`), dan catatan `.md` per agen. Tidak ada pemain manusia di data ini.

## Hasil per agen

| ID | Persona | Hasil | Rep akhir | Coin akhir | Strike | Detik ke Open Club | DROP (perfect) | Alert terlewat | Kejelasan | Keseruan | Kesulitan |
|---|---|---|---|---|---|---|---|---|---|---|---|
| AI-P1 | Pemula kasual | Victory | 89 | 95.624 | 0 | 748 | 10 (7) | 0 | 3 | 3 | 2 |
| AI-P2 | Perencana min-max | Victory | 95 | 101.572 | 0 | 642 | 9 (2) | 0 | 4 | 3 | 1 |
| AI-P3 | Pemain aksi/ritme | Victory | 84 | 66.003 | 0 | 727 | 104 (28) | 0 | 4 | 4 | 2 |
| AI-P4 | Pemain hati-hati | Victory | 86 | 95.722 | 0 | 192 | 85 (24) | 2 | 3 | 4 | 2 |
| AI-P5 | Pemain tidak sabar | Survived | 72 | 48.266 | 1 | 203 | 32 (10) | 0 | 4 | 3 | 2 |

## Sebelum dan sesudah

| Metrik | v0.5 | v1.0 RC |
|---|---|---|
| Menang | 4 dari 5 | 4 dari 5 (P5 mencapai Rep 72 tetapi kena 1 strike) |
| Rep akhir rata-rata | 68,4 | 85,2 |
| Coin akhir rata-rata | 56.318 | 81.437 |
| Rabu (Express habis) | 4 dari 4 agen yang mencatat rugi | 3 dari 5 untung, 2 rugi (P3 dan P5) |
| Agen yang memakai DROP | 4 dari 5 (P5 nol) | 5 dari 5 |
| Kejelasan rata-rata (1 sampai 5) | 3,2 | 3,6 |
| Keseruan rata-rata | 3,2 | 3,4 |
| Kesulitan rata-rata | 2,4 | 1,8 |
| Detik ke Open Club pertama | 22 sampai 81 | 192 sampai 748 |

Catatan pembacaan:

- **Detik ke Open Club naik**, karena v1.0 menambah layar pilih club dan kesulitan, pembuat karakter, tutorial 8 langkah, dan cek Ready to open. P1, P2 dan P3 membaca seluruh tutorial dan angka hari pertama. Ini bukan tanda pemain tersesat (tidak ada agen yang membuka Help karena bingung), tetapi layar awal memang lebih panjang.
- **Stockout mingguan tidak terukur di v1.0 RC.** Log RC tidak menyimpan stockout per hari, jadi kolom `stockouts` di JSON bernilai null. Yang terlihat agen di layar hasil malam: P1 3, 1 dan 2 stockout pada hari 3 sampai 5; P2 14 lost sales pada hari Rabu; P3 8 stockout dan 781 lost sales dalam 4 malam, 706 di antaranya pada hari Rabu. Di v0.5 angkanya 24 sampai 28 stockout per minggu. Field stockout dan lost sales per hari sudah ditambahkan ke log build final.

## Status temuan v0.5

| # | Temuan v0.5 | Status di v1.0 RC |
|---|---|---|
| T1 | Stok habis setiap malam | Membaik: stockout per malam turun ke 1 sampai 3 bagi agen yang memakai Recommended order. Masih terjadi pada hari Rabu kalau pemain tidak memesan Standard sehari sebelumnya |
| T2 | Rabu selalu rugi | Membaik: 3 dari 5 agen untung di hari Rabu. P3 menghabiskan energi untuk upgrade dan P5 melewati semua teks, jadi keduanya tidak memesan Standard |
| T3 | Klub bisa dibuka tanpa DJ | Membaik: cek Ready to open muncul. P5 sengaja menekan Open anyway di hari 1, rep turun ke 35, lalu memesan DJ di semua hari berikutnya |
| T4 | Malam terlalu cepat | Selesai: malam mulai dalam keadaan pause di 1x. Durasi malam 35 sampai 160 detik, kecuali P5 yang memilih 3x (sekitar 21 detik) |
| T5 | DROP tidak dipahami | Membaik: kelima agen memakai DROP. Rasio miss masih tinggi (P2 7 dari 9, P4 41 dari 85) |
| T6 | Info bertentangan atau tersembunyi | Sebagian: teks lisensi sudah benar. Temuan baru: checklist "Too few guards" tetap kuning padahal tab Staff bilang ok (P1, P2, P4), dan tombol Open di layar Your look serta Next day di layar hasil terpotong di layar 720p (P1, P3, P4, P5) |
| T7 | Minggu terlalu mudah bagi perencana | Belum: kesulitan rata-rata turun ke 1,8 dan Coin menumpuk (rata-rata 81.437). Masuk daftar temuan terbuka |
| T8 | Metrik hanya malam terakhir | Selesai untuk data harian (log 7 hari per sesi). Stockout per hari ditambahkan setelah uji ini |

## Perbaikan setelah uji ulang (masuk build final v1.0)

1. Tombol Open di layar Your look dan tombol Next day di layar hasil malam dibuat sticky di bawah panel, sehingga selalu terlihat di layar 1280x720 (dicek dengan Playwright di 1280x650, 1280x720, 1291x720 dan 1366x768).
2. Checklist "Too few guards" sekarang memakai aturan yang sama dengan tab Staff (`recommendedStaff`), jadi keduanya tidak lagi bertentangan.
3. Label stok untuk supplier Standard berbunyi "Shelf covers tonight; this order is for tomorrow", supaya tidak terbaca seolah pesanan Standard tiba malam itu (P4).
4. Log playtest menyimpan `stockouts` dan `lostSales` per hari.

## Temuan terbuka

- **O1 Minggu terlalu mudah di Standard.** Empat agen menutup minggu dengan Rep 84 sampai 95. Rencana: target Rep naik atau biaya operasional naik di tingkat Standard, lalu diuji ulang dengan sweep bot sebelum diubah.
- **O2 Gelembung minuman sulit diklik** karena ikut bergerak bersama tamu (P3, P4). Rencana: area klik lebih besar atau hotkey layani.
- **O3 DJ harus dipesan ulang setiap hari** (P3). Rencana: opsi "keep DJ" untuk hari berikutnya.
- **O4 Express habis hari Rabu masih menjebak pemain yang tidak membaca.** Rencana: peringatan merah di dock pada hari Selasa.
