# Devlog Update 04 | Publishing Strategy Canvas

NYXERON: Nightlife Empire, build v0.5 (HTML5, 3D), Kelompok Empuy

Devlog kali ini tidak membahas fitur baru. Kami menjelaskan bagaimana NYXERON akan dirilis: dari mana asal semua asetnya, bagaimana kami memperlakukan tema alkohol, data apa saja yang disimpan game, bagaimana game ini akan menghasilkan uang, dan kapan setiap versinya keluar. Semuanya kami rangkum dalam satu Publishing Strategy Canvas yang kami susun bersama di kelas.

**Gambar 1.** Publishing Strategy Canvas NYXERON. Sembilan blok, dari produk sampai risiko.

## 1. Game dan pemain yang kami tuju

NYXERON adalah business simulation. Pemain menjadi pemilik nightclub di kota fiktif Veltra City dan harus bertahan selama satu minggu. Siang hari dipakai untuk merencanakan stok, DJ, promosi, dan izin. Malam hari pemain menjaga crowd tetap di zona groove, melayani tamu, dan mengandalkan security AI untuk menangani keributan.

- **Sesi:** 15 sampai 30 menit untuk satu minggu, dimainkan langsung di browser.
- **Pemain target:** usia 18 tahun ke atas yang suka game tycoon dan management.
- **Perangkat:** desktop dan tablet (landscape). Bahasa game: Inggris.

## 2. Legal: semua aset milik kami atau berlisensi jelas

Sejak awal kami memutuskan tidak memakai gambar, musik, atau sound effect dari internet. Hasilnya, setiap bagian game punya asal yang bisa kami pertanggungjawabkan.

| Bagian game | Sumber | Status hak |
|---|---|---|
| Kode game (simulasi, AI, UI) | Ditulis tim dalam TypeScript | Milik tim |
| Ruangan club 3D, lampu, lantai LED | Dibangun dengan kode three.js | Milik tim |
| Karakter 3D (rig dan 9 animasi) dan 17 jenis furnitur | Dibangun dengan script Blender buatan tim, preview dan potret dirender di Oyen Render | Milik tim |
| Ikon dan logo ngengat | Digambar lewat kode SVG | Milik tim |
| Musik dan efek suara | Disintesis langsung dengan Web Audio API | Milik tim |
| Font (Lilita One, Nunito, Big Shoulders Display, IBM Plex Mono) | Dibundel lewat Fontsource | SIL Open Font License 1.1, boleh dipakai di produk komersial |
| Engine dan build tool | three.js (MIT), Vite (MIT), TypeScript (Apache 2.0), Blender (GPL, tapi file buatan kami tetap milik kami) | Lisensi open source |
| Nama kota, club, dan DJ | Dibuat tim (Veltra City, The Basement, DJ Mira, dan lain-lain) | Fiktif |

Dua keputusan legal dari canvas ini:

- **Nama merek pihak ketiga.** Sampai v0.3, menu promosi memakai nama Instagram, TikTok, dan X. Di build v0.4 ketiganya sudah kami ganti dengan nama fiktif, yaitu Lumo, Reelr, dan Buzzline, supaya game tidak terkesan bekerja sama dengan platform tersebut. Cara kerja promosinya tidak berubah.
- **Nama NYXERON.** Sebelum ada versi berbayar, kami akan mengecek nama ini di Pangkalan Data Kekayaan Intelektual (PDKI) milik DJKI supaya tidak bentrok dengan merek terdaftar.

Build v0.4 juga sudah punya layar **Credits** (tombol di layar judul). Isinya nama tim, asal setiap aset, daftar font beserta lisensi OFL-nya, lisensi tools, rating, dan catatan privasi.

Soal alat bantu: kami memakai AI coding assistant untuk membantu menulis sebagian kode. Semua model 3D, gambar, dan musik di game dihasilkan oleh kode dan script Blender yang kami tulis dan periksa sendiri, bukan dari generator gambar, model 3D, atau musik AI, dan bukan aset unduhan. Hal ini juga kami cantumkan di kolom AI disclosure pada halaman itch.io.

## 3. Etika: tema dewasa tanpa menjebak pemain

**Tema alkohol.** Inti game adalah menjalankan bisnis nightclub, jadi menjual minuman beralkohol tidak bisa dihindari. Kami tidak menjadikannya sesuatu yang glamor tanpa risiko. Dalam aturan game:

- Tamu yang terlalu banyak minum menjadi rowdy, lalu bisa berkelahi. Safety dan Reputation turun kalau security terlambat.
- Club wajib punya Liquor License. Tiga pelanggaran berarti club ditutup.
- Soft drink selalu tersedia, dan tidak ada merek minuman asli di dalam game.
- Perkelahian hanya ditampilkan sebagai ikon dan peringatan, tanpa kekerasan grafis.

**Rating usia.** Kami memberi rating mandiri 18+ dengan mengacu pada Indonesia Game Rating System (Permenkominfo No. 2 Tahun 2024), karena game ini menampilkan penjualan dan konsumsi minuman beralkohol. Di build v0.4, layar judul sudah menampilkan label 18+ beserta ringkasan kontennya, dan halaman itch.io memuat peringatan konten yang sama.

**Gambar 2.** Layar judul v0.4 dengan label 18+ dan ringkasan konten di kiri bawah, plus tombol Credits.

**Gambar 3.** Layar Credits: tim, asal aset, lisensi font, rating, dan privasi.

**Desain tanpa dark pattern.** Tidak ada loot box, gacha, iklan, atau timer yang memaksa pemain kembali. CEO Energy adalah aturan harian di dalam cerita, selalu terisi ulang di hari berikutnya, dan tidak bisa dibeli dengan uang.

**Representasi.** Segmen tamu (Locals, Gen-Z, Urban 25+, Community, Premium) dibedakan oleh selera musik dan minuman, bukan oleh suku, agama, atau gender.

## 4. Data pemain: tidak ada yang kami kumpulkan

| Pertanyaan | Jawaban |
|---|---|
| Perlu akun atau login? | Tidak |
| Ada analytics, iklan, atau cookie dari game? | Tidak ada |
| Data apa yang disimpan? | Hanya save game (uang, reputasi, hari, nama club) di localStorage browser pemain |
| Dikirim ke server? | Tidak. Game tidak melakukan request jaringan sama sekali, font pun dibundel dan tidak diambil dari Google Fonts |
| Bagaimana menghapusnya? | Mulai minggu baru menimpa save lama, atau hapus data situs di pengaturan browser |

Halaman game dihosting oleh itch.io, yang punya kebijakan privasinya sendiri. Dari dashboard itch.io kami hanya melihat angka agregat seperti jumlah view, play, dan download, tanpa identitas pemain.

**Data playtest.** Untuk playtest, kami meminta persetujuan peserta sebelum mencatat apa pun. Setiap peserta diberi kode anonim (P1, P2, dan seterusnya). Spreadsheet yang dibagikan hanya berisi kode dan angka. Kami tidak memuat nama asli atau foto wajah di devlog, dan catatan nama peserta hanya disimpan oleh tim, lalu dihapus setelah semester selesai. Prinsip ini kami ambil dari UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.

Kalau nanti kami menambah leaderboard atau analytics, fitur itu bersifat opt-in, tidak meminta data pribadi, dan akan kami umumkan lebih dulu lewat devlog.

## 5. Model bisnis

| Tahap | Harga | Alasan |
|---|---|---|
| Sekarang (prototype kuliah) | Gratis | Fokus mendapat pemain dan masukan |
| v1.0 demo publik | Gratis dengan opsi pay what you want | Pemain yang suka bisa mendukung, tanpa paksaan |
| Versi lengkap (kalau minat terbukti) | Sekali bayar, sekitar US$2,99 | Harga wajar untuk game browser indie, demo tetap gratis |

Indikator "minat terbukti" yang kami pakai: dalam dua bulan setelah v1.0, halaman game mencapai minimal 500 play dan ada masukan aktif di kolom komentar. Kalau belum tercapai, game tetap gratis dan kami fokus memperbaiki demo.

Biaya publikasi kami hampir nol. Upload ke itch.io gratis, dan dari setiap penjualan itch.io mengambil bagian yang bisa diatur kreator (bawaan 10%) ditambah biaya pemroses pembayaran. Biaya terbesar kami adalah waktu tim.

**Yang tidak akan ada:** iklan, pembelian dalam game, loot box, dan pay to win.

**Soal Web3.** Rencana awal kami (di GDD dan plan pengembangan) sempat memuat token $NYX dan Venue NFT. Setelah menyusun canvas ini, kami memutuskan fitur itu tidak masuk ke build publik. Aset kripto di Indonesia diawasi OJK dan tidak sah sebagai alat pembayaran, token yang punya nilai uang bisa mendorong pemain berspekulasi, dan fitur itu tidak menambah keseruan inti game. Web3 tetap menjadi bahan riset terpisah, di luar game yang kami rilis untuk publik.

## 6. Platform dan distribusi

- **itch.io (HTML5)** adalah platform utama: tanpa biaya upload, bisa langsung dimainkan di browser, dan sudah kami pakai sejak Tugas 03.
- **Steam** baru kami pertimbangkan setelah v1.0 menunjukkan minat, karena butuh biaya Steam Direct US$100 per judul dan build desktop terpisah.
- **App store mobile** belum kami tuju, karena tema 18+ dan biaya akun developer.

## 7. Pemasaran dan komunitas

- Devlog rutin di itch.io setiap ada perubahan besar.
- GIF pendek momen yang paling mudah dipahami: DROP tepat di beat dan security AI yang melerai keributan.
- Showcase di kampus dan di komunitas game developer Indonesia.
- Masukan pemain dikumpulkan lewat kolom komentar itch.io dan dijawab di devlog berikutnya.

## 8. Rencana rilis

| Versi | Waktu | Isi | Status |
|---|---|---|---|
| v0.3 | November 2026 | AI security dan balancing, playable di itch.io | Sudah rilis |
| v0.4 | Desember 2026 (Pertemuan 15) | Layar Credits, label 18+, nama promo fiktif, tampilan UI baru | Selesai |
| v0.5 | Desember 2026 | Club 3D real-time, karakter dan furnitur dari script Blender | Selesai |
| v0.5 | Januari 2027 (UAS) | Refinement lanjutan berdasarkan hasil playtest | Rencana |
| v1.0 demo | Februari 2027 | Demo publik gratis dengan pay what you want | Rencana |
| Evaluasi | Maret sampai April 2027 | Cek angka itch.io, putuskan versi lengkap | Rencana |

Rencana ini kami buat realistis untuk tim tiga orang yang masih kuliah. Scope v1.0 dikunci: tiga club, satu minggu permainan, tanpa multiplayer dan tanpa Web3. Ide baru masuk daftar setelah v1.0, bukan sebelumnya.

## Bonus: dari 2D ke 3D di v0.5

Sambil mengerjakan poin-poin di atas, kami merombak tampilan. Di v0.4, UI berganti ke panel gelap transparan dengan satu warna aksen pink. Di v0.5, venue yang tadinya digambar 2D dengan karakter kotak-kotak kami ganti menjadi club 3D real-time (three.js) seluas 27 x 21 meter. Karakternya manusia ber-rig dengan animasi jalan, dansa mengikuti beat, duduk, melayani di bar, DJ, berkelahi, dan menenangkan tamu. Furniturnya juga lengkap: bar dengan botol, sofa, meja marmer, DJ booth, speaker, dan lampu. Semua model dibangun dengan script Blender buatan kami, dan pratinjaunya dirender di layanan render Oyen. Pemain bisa zoom dan memutar kamera. Logika game tidak berubah, jadi semua tes simulasi tetap lolos.

**Gambar 4.** Club 3D v0.5 di malam hari: crowd berdansa di lantai LED, bar, lounge, dan moving head.

**Gambar 5.** Karakter dan furnitur hasil script Blender, dirender di Oyen Render.

## 9. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Tema alkohol dianggap mempromosikan minum | Rating 18+, peringatan konten, dan konsekuensi jelas di gameplay |
| Klaim merek dari nama platform atau nama game | Nama promo fiktif, cek PDKI sebelum versi berbayar |
| Jadwal molor karena tim kecil dan sambil kuliah | Scope v1.0 dikunci, fitur baru ditunda |
| Game sepi pemain | Demo gratis lebih dulu, baru menjual kalau indikator tercapai |

## Checklist sebelum rilis publik v1.0

Sudah selesai di v0.4:

- Layar Credits berisi tim, asal aset, dan lisensi font
- Label 18+ dan ringkasan konten di layar judul
- Nama promo diganti nama fiktif (Lumo, Reelr, Buzzline)
- Peringatan konten dan catatan privasi di deskripsi halaman itch.io

Masih harus dikerjakan sebelum v1.0:

- Cek nama NYXERON di PDKI
- Pricing itch.io diubah ke pay what you want

Kelompok Empuy: Yeheskiel Yunus Tame, Gabriel Sachio Atmadjaja, Benedictus Karol Wojtyfa Putra Santoso
