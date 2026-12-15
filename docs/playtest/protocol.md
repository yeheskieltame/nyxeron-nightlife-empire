# Protokol playtest agen AI (UAS)

Playtest UAS NYXERON memakai **agen AI** sebagai penguji, bukan pemain manusia. Setiap agen adalah model bahasa yang memainkan build asli di browser (Chromium lewat Playwright) hanya melalui layar dan input yang sama dengan pemain: klik, tombol keyboard, dan screenshot. Agen tidak membaca kode game dan tidak memakai cheat. Hasilnya ditulis apa adanya sebagai data agen AI.

## Pertanyaan desain
1. Apakah pemain baru paham apa yang harus dilakukan di Day 1 tanpa penjelasan lisan?
2. Apakah tantangan satu minggu (Rep 65+, nol strike) bisa dicapai dan terasa adil?
3. Bagian mana yang paling membingungkan atau paling sering memicu kesalahan?

## Persona (semua agen AI, terinspirasi target player di GDD bagian 1.4)
| ID | Persona | Gaya main |
|---|---|---|
| AI-P1 | Pemula kasual, 21 tahun, biasa main game sim di HP | Jarang membaca teks panjang, langsung coba tombol |
| AI-P2 | Perencana min-max, 26 tahun | Membaca angka, mengoptimalkan profit |
| AI-P3 | Pemain aksi/ritme | Fokus ke malam, DROP, dan fight, cepat bosan dengan menu |
| AI-P4 | Pemain hati-hati | Membuka Help, mengikuti aturan, takut kena denda |
| AI-P5 | Pemain tidak sabar | Pakai kecepatan 3x, melewati tutorial |

## Prosedur
1. Build dibuka di Chromium 1600 x 1000, save dihapus.
2. Instruksi ke agen hanya teks halaman itch.io (cara main dan kontrol).
3. Agen bermain satu minggu (7 hari) atau sampai kalah, maksimal 60 menit nyata.
4. Agen mencatat think-aloud singkat setiap hari: apa yang ingin dilakukan, apa yang membingungkan.
5. Setelah sesi, metrik diambil dari state game (localStorage) dan agen memberi rating 1 sampai 5.

## Metrik
- M1 Waktu nyata dari Start sampai Open Club pertama (detik)
- M2 Hasil akhir dan hari yang dicapai, Rep akhir, Coin akhir, strike
- M3 Aksi invalid (tombol ditolak karena Coin, Energy, atau aturan)
- M4 Alert terlewat dan fight tidak tertangani
- M5 DROP: total dan persentase perfect
- M6 Stok habis (stockout) dan lost sales
- M7 Help dibuka
- M8 Rating kejelasan, keseruan, dan tingkat kesulitan (1 sampai 5)

## Etika data
Tidak ada data pribadi: penguji adalah agen AI dengan persona fiktif. Data mentah ada di `docs/playtest/<versi>/`.
