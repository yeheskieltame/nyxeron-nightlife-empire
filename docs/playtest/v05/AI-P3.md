# AI-P3 playtest v0.5 (pemain aksi dan ritme)

Hasil: victory, Rep 73, 0 strike, 54.958 coin. Sekitar 35 menit nyata. Help dibuka 0 kali.
Catatan waktu: secondsToFirstOpen = 22 detik sampai klik "Open The Basement" di layar pilih klub. Klik "Open club" malam pertama terjadi beberapa menit kemudian dan tidak saya catat.
Skrip tester ikut menekan tombol UI lewat Playwright; Space dipakai untuk pause saat malam.

## Catatan per hari
- Hari 1 (Opening Night): langsung pilih Basement. Book DJ Kalu (hip-hop cocok 100%), tambah guard jadi 3. Malam berjalan real-time saat saya membaca screenshot, jadi malam selesai sebelum saya sempat melayani atau DROP. Rep 52, profit +5.501, stok habis 2x.
- Hari 2 (Rowdy Tuesday): DJ harus di-book ulang tiap hari. Order stok pertama tidak berefek tanpa pesan; klik kedua berhasil (Express x1,4). Mulai pause pakai Space. 17 minuman dilayani sendiri, DROP sering "Off beat". Fight dihentikan guard. Rep 57, profit +1.922.
- Hari 3 (Midweek Rush): Express sold out, hanya Standard (datang besok), jadi malam tanpa stok: bar sales 0, 41 tamu pergi kecewa, -2.530, rep +0. Satu-satunya malam rugi.
- Hari 4 (Paperwork Day): izin liquor kedaluwarsa besok, renew 5.000. Stok Standard tiba, malam bagus. Rep 63, +6.433.
- Hari 5 (Friday Heat): +30% tamu, izin liquor kedaluwarsa hari ini. Satu fight tidak sempat dijangkau (-5 rep), 1 bintang. Rep 63.
- Hari 6 (Rival Move): hype -15. Promo Posters (hip-hop) 500. Rep 68.
- Hari 7 (Finale): ~112 tamu, tidak perlu crowd permit. Rep 73, 0 violation, VICTORY 3 bintang.

## Yang membosankan atau membingungkan (sudut pandang persona)
- Siang harian (stok, DJ, izin, staff) terasa seperti isian formulir yang diulang tiap hari; saya ingin langsung ke malam.
- Malam 1x tetap cepat bagi yang membaca sambil memutuskan; tanpa pause pemain baru kehilangan satu malam penuh.
- Ring DROP menyala "on the beat" adalah petunjuk bagus, tapi tidak jelas bahwa menekan di luar itu menghukum groove.

## 3 saran konkret
1. Pause otomatis atau hitung mundur 5 detik di awal malam pertama, dengan tulisan "Space = pause", supaya pemain tidak kehilangan malam sambil membaca HUD.
2. Tampilkan jumlah stok yang dibutuhkan malam ini langsung di dok (badge "Stock ! 4 akan habis" dengan tombol Auto-fill satu klik) dan beri peringatan sehari sebelumnya jika Express akan sold out; tombol Order yang diklik tanpa efek harus memberi pesan.
3. Beri umpan balik jelas untuk DROP: tampilkan jendela beat (ring penuh/berkedip) dan jangan hukum tekan di luar jendela dengan "crowd lost the groove" tanpa cooldown yang terlihat; juga jelaskan atau hapus baris kuning "Too few guards: fights x3" yang tidak hilang setelah guard ditambah.
