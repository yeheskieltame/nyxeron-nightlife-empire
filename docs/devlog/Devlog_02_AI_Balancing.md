# Devlog Update 02 | AI Implementation & Game Balancing

NYXERON: Nightlife Empire · build v0.3 (HTML5) · Kelompok Empuy

## A. Progress Saat Ini

### AI Implementation: Finite State Machine (FSM)

Kami memakai FSM karena perilaku security dan tamu di club berupa kondisi yang jelas dan bisa diuji.

**Security FSM**

| State | Perilaku | Pindah ke |
|---|---|---|
| Door | Guard pertama jaga pintu dan cek ID | (tetap di pintu) |
| Patrol | Keliling dance floor, memindai radius 3,2 tile | Respond (lihat fight) / Calm (lihat tamu mabuk) |
| Respond | Jalan ke lokasi fight, lalu melerai | Return |
| Calm | Menenangkan tamu mabuk sebelum terjadi fight | Return |
| Return | Kembali ke rute patroli | Patrol |

Pemain tetap jadi manajer: tombol **Send security** mengirim guard terdekat, dan guard harus sampai dalam 20 menit waktu game. Kalau terlambat, Safety dan Reputation turun.

**Guest FSM:** Dance, Bar, Lounge, Rowdy (mabuk ≥ 65), dan Fight (mabuk ≥ 80).

**Sudah berjalan:** guard patroli, mendeteksi, merespons, dan kembali patroli. Tombol **AI view (V)** menampilkan state dan radius tiap guard di layar. Ada 7 test perilaku AI dan semuanya lolos.

### Balancing & Tuning

Setiap parameter diuji dengan bot yang memainkan 200 minggu per nilai.

| Parameter | Nilai awal → baru | Alasan | Pengamatan |
|---|---|---|---|
| Batas waktu fight | 15 → 20 menit | Guard sekarang harus berjalan ke lokasi fight | Pada 15 menit, hanya 88% fight yang terkejar. Pada 20 menit, 96%. |
| Kecepatan guard | baru, 2,6 tile/tick | Uji 1,5 / 2,0 / 2,6 / 3,5 | 1,5 terlalu lambat (bot menang 20%), 3,5 terlalu kuat (98,5%). |
| Radius deteksi guard | 0 → 3,2 tile | Menguji apakah AI patroli membantu | Fight turun dari 25,9 ke 14,4 per minggu. |
| Target Reputation untuk menang | 60 → 65 | Game terlalu mudah (bot menang 100%) | Win rate bot jadi 81%. Strategi buruk tetap kalah (0%). |

### Prototype Refinement (revisi dari masukan dosen)

- **Vibe club dan musik:** musik dibuat sendiri dengan synth. Ada **Crowd Pulse**, yaitu detak jantung crowd yang mengikuti musik, dan tombol **DROP** yang harus ditekan tepat di beat. Kalau DROP di-spam, crowd jadi overheated dan fight lebih sering terjadi.
- **Security lebih jelas:** rompi hi-vis, senter, dan lampu berkedip saat merespons.
- **Visual club:** lampu disko, laser, disco ball, LED floor yang ikut beat, plus furnitur (sofa, speaker, DJ booth, bar stool), tidak lagi kotak-kotak.
- **Multi-club:** 3 lokasi dengan ukuran, sewa, dan crowd yang berbeda. Nama club dan warna neon bisa diganti.
- **Tablet:** tombol dan area tap diperbesar, sudah dites di iPad landscape.

## B. Kendala (Blockers)

**Sudah selesai**
- Fight dulu langsung hilang saat diklik. Sekarang guard harus berjalan ke lokasi, dan batas waktunya dinaikkan supaya tetap adil.
- Bonus crowd pulse sempat membuat strategi salah tetap menang. Sekarang bonusnya hanya untuk tamu yang suka genre DJ.
- Timing DROP sempat tidak pas dengan suara. Sekarang dinilai pakai jam audio.

**Masih terbuka**
- Guard berjalan lurus dan bisa menembus sofa. Rencananya pakai A\* pathfinding.
- Club Skyline 88 masih terlalu mudah (bot menang 100%).
- Timing DROP belum dites dengan pemain asli.

## C. Bukti Visual

1. **GIF AI Security:** guard berpindah dari PATROL ke RESPOND, berjalan ke fight, melerai, lalu kembali patroli. Di build sebelumnya fight hilang begitu diklik.
2. **AI view:** label state tiap guard (DOOR, PATROL, RESPOND), radius deteksi, dan panel AI monitor.
3. **DROP on beat:** tekan DROP pas di beat, muncul "PERFECT!", crowd masuk zona groove.
4. **Tampilan club baru:** lampu, laser, dan security bersenter. Sebelumnya masih kotak-kotak.
5. **Pilih club:** 3 lokasi, nama dan neon bisa di-custom.
6. **Tablet:** game dimainkan di iPad landscape.

## D. Target Sprint Selanjutnya

- **Fitur:** A\* pathfinding untuk guard, balancing Skyline 88, dan desain awal mode multiplayer (pemain lain datang sebagai customer, kita tetap manajer).
- **Validasi AI:** radius deteksi dan frekuensi Calm, serta jendela timing DROP di tablet.
- **Playtest:** 5 pemain di luar kelompok (desktop dan tablet). Metrik yang dicatat: win rate, jumlah fight yang tidak terselesaikan, waktu respons security, persentase DROP yang pas, dan durasi main.
