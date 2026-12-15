# Devlog Update 05 | Final Release v1.0

NYXERON: Nightlife Empire, build v1.0 (HTML5, 3D), Kelompok Empuy

Ini build final NYXERON untuk UAS Desain Game. Sejak v0.5 kami mengganti hampir seluruh tampilan 3D, menambah tiga mekanik baru, memakai lagu sungguhan untuk DJ, lalu menguji ulang game dengan protokol playtest yang sama seperti sebelumnya. Devlog ini merangkum apa yang berubah, kenapa berubah, dan apa yang terjadi setelah perubahan itu diuji.

**Gambar 1.** Malam ke-6 di v1.0. Semua upgrade club sudah terbangun dan CEO sedang membantu di bar.

## 1. Yang baru di v1.0

**Club 3D baru.** Venue sekarang satu model 3D utuh berukuran 22 x 41 meter, dibangun dengan script Blender buatan tim, lengkap dengan dance floor LED, bar, lounge, ruang VIP, dan panggung DJ. Pencahayaannya sudah di-bake ke model supaya tetap ringan di browser.

**Tamu yang terlihat seperti orang.** Tamu dan staf memakai tubuh MPFB / MakeHuman (CC0) dengan 26 potong pakaian, dan punya animasi idle, dua gaya dansa, jalan, bartending, dan sorak. Pada laptop biasa game tetap berjalan sekitar 60 fps dengan batas 40 tamu beranimasi.

**Kamu sebagai CEO di lantai club.** Pemain sekarang punya avatar sendiri yang bisa diatur di layar Your look. Saat malam, CEO bisa dipindah ke lima zona: Door, Bar, Dance Floor, Lounge, dan VIP. Setiap zona memberi efek berbeda. Di pintu antrean bergerak lebih cepat, di bar CEO ikut menuang minuman, dan di dance floor Crowd Pulse turun lebih lambat dan DROP lebih kuat.

**Upgrade club.** Coin yang menumpuk sekarang punya tujuan. Lounge (12.000) menambah kapasitas 30 tamu, Light Rig (9.000) memperkuat DROP, dan VIP Room (15.000) membuka penjualan botol 450 per botol. Setiap upgrade memakai 1 energi CEO.

**Dua tingkat kesulitan dan tutorial.** Relaxed memberi coin awal lebih besar, perkelahian lebih jarang, inspeksi yang diumumkan, dan jendela beat yang lebih lebar. Standard adalah pengalaman normal. Hari pertama dipandu tutorial 8 langkah, dan sebelum membuka club muncul cek Ready to open yang menyebut apa saja yang belum siap.

**Lagu DJ sungguhan.** Musik sintetis kami ganti dengan lima lagu legal dari OpenGameArt.org, satu untuk setiap genre DJ. Ketukan DROP sekarang mengikuti waktu lagu yang sedang diputar, jadi "tepat di beat" benar-benar terdengar.

**Gambar 2.** Layar Your look, tempat pemain mengatur avatar CEO.

**Gambar 3.** Tab Club dengan tiga upgrade.

## 2. Dari temuan v0.5 ke perubahan v1.0

Pada v0.5 kami menjalankan playtest dengan lima agen AI. Setiap agen punya persona berbeda: pemula kasual, perencana min-max, pemain aksi, pemain hati-hati, dan pemain tidak sabar. Kami menyebut mereka agen AI karena memang bukan pemain manusia. Dari playtest itu kami mencatat delapan temuan (T1 sampai T8), dan setiap perubahan besar di v1.0 berasal dari salah satunya.

| Temuan v0.5 | Perubahan di v1.0 |
|---|---|
| T1 Stok habis setiap malam (24 sampai 28 stockout per minggu) | Recommended order mengisi sampai forecast x1,15, dan forecast naik dari 4 menjadi 5,5 minuman per tamu |
| T2 Rabu selalu rugi karena supplier Express habis | Brief hari Selasa memperingatkan, kartu Next menyarankan pesan Standard hari itu |
| T3 Club bisa dibuka tanpa DJ | Cek Ready to open dengan tombol Fix untuk setiap masalah |
| T4 Malam terlalu cepat untuk dibaca | Setiap malam mulai dalam keadaan pause, dan kecepatan kembali ke 1x |
| T5 DROP tidak dipahami | Langkah tutorial DROP, empat titik beat, dan DROP saat pause tidak dinilai |
| T6 Info bertentangan | Teks izin dan aturan staf ditulis ulang |
| T7 Coin menumpuk tanpa tujuan | Upgrade club sebagai tempat membelanjakan coin, kurva reputasi lebih ketat |
| T8 Metrik hanya malam terakhir | Logger sesi menyimpan tujuh hari |

## 3. Hasil uji ulang

Lima agen AI dengan persona dan protokol yang sama memainkan v1.0 pada tingkat Standard, masing-masing satu minggu penuh.

| Metrik | v0.5 | v1.0 |
|---|---|---|
| Menang | 4 dari 5 | 4 dari 5 |
| Reputation akhir rata-rata | 68,4 | 85,2 |
| Malam Rabu | 4 agen rugi | 3 untung, 2 rugi |
| Agen yang memakai DROP | 4 dari 5 | 5 dari 5 |
| Rating kejelasan (1 sampai 5) | 3,2 | 3,6 |
| Rating keseruan (1 sampai 5) | 3,2 | 3,4 |
| Rating kesulitan (1 sampai 5) | 2,4 | 1,8 |

**Gambar 4.** Reputation akhir setiap agen AI di v0.5 dan v1.0.

Stok yang habis sudah jauh berkurang. Agen yang memakai Recommended order hanya kehabisan 1 sampai 3 kali per malam, sedangkan di v0.5 bisa 24 sampai 28 kali per minggu. Rabu masih menjadi jebakan bagi pemain yang melewatkan peringatan hari Selasa. Dua agen yang rugi di hari itu sama-sama tidak memesan stok Standard.

Uji ulang juga memunculkan masalah baru, dan semuanya sudah kami perbaiki di build final:

- Tombol Open di layar Your look dan tombol Next day di layar hasil malam terpotong pada layar 720p. Keduanya sekarang menempel di bawah panel sehingga selalu terlihat.
- Daftar cek di kiri bilang "Too few guards" padahal tab Staff sudah bilang cukup. Keduanya sekarang memakai aturan yang sama.
- Label stok untuk supplier Standard terbaca seolah pesanan tiba malam itu. Sekarang tertulis "Shelf covers tonight; this order is for tomorrow".
- Log playtest sekarang mencatat stockout dan lost sales setiap hari.

## 4. Yang belum selesai

Kami mencatat temuan yang belum kami selesaikan supaya jelas apa yang dikerjakan berikutnya:

- **Standard masih terlalu mudah** bagi pemain yang merencanakan. Empat agen menutup minggu dengan Reputation 84 sampai 95. Rencana kami adalah menambah tingkat Hard yang diuji dulu dengan bot.
- **Gelembung minuman sulit diklik** karena ikut bergerak bersama tamu.
- **DJ harus dipesan ulang setiap hari.**
- **Belum ada pemain manusia.** Semua playtest sejauh ini dijalankan agen AI. Langkah berikutnya adalah playtest dengan lima pemain manusia memakai protokol dan logger yang sama.

## 5. Aset dan lisensi

Kode game, model club 3D, pakaian buatan tim, animasi, ikon, dan efek suara adalah buatan tim. Tubuh karakter dan sebagian pakaian berasal dari MPFB / MakeHuman (CC0). Musik berasal dari OpenGameArt.org:

- Starting Over, Flying Temple, dan Ascend oleh Tricks & Traps (CC0)
- Coffee House Bump oleh OatCog (CC0)
- "Gang$tazz" oleh Alexandr Zhelanov, https://opengameart.org/content/gangtazz, dilisensikan CC BY 4.0

Daftar lengkapnya ada di layar Credits di dalam game dan di file ATTRIBUTION.md di repository. Kota Veltra City, semua club, DJ, dan saluran promo adalah fiktif. Semua uang di game adalah uang permainan.

## 6. Main dan baca lebih lanjut

- Game: https://yeheskieltame.itch.io/nyxeron
- Source code (tag v1.0-uas): https://github.com/yeheskieltame/nyxeron-nightlife-empire

Terima kasih sudah mengikuti NYXERON dari prototipe 2D sampai club 3D ini.
