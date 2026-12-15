# Ringkasan playtest agen AI, build v0.5 (15 Desember 2026)

Penguji: 5 agen AI (LLM) dengan persona berbeda, bermain lewat Chromium dan Playwright, satu minggu penuh per agen. Protokol: `docs/playtest/protocol.md`. Data mentah: `AI-P1.json` sampai `AI-P5.json` dan catatan `.md` per agen.

| ID | Persona | Hasil | Rep akhir | Coin akhir | Detik ke Open Club | Stockout seminggu | Lost sales | Kejelasan | Keseruan | Kesulitan |
|---|---|---|---|---|---|---|---|---|---|---|
| AI-P1 | Pemula kasual | Victory | 68 | 49.852 | 27 | 26 | 1.328 | 4 | 4 | 3 |
| AI-P2 | Perencana min-max | Victory | 76 | 86.463 | 39 | 24 | 1.900 | 3 | 3 | 2 |
| AI-P3 | Pemain aksi/ritme | Victory | 73 | 54.958 | 22 | 26 | 1.732 | 3 | 3 | 2 |
| AI-P4 | Pemain hati-hati | Victory | 77 | 51.340 | 81 | 28 | 1.435 | 3 | 4 | 2 |
| AI-P5 | Pemain tidak sabar | Survived | 48 | 38.978 | 71 | tidak terukur | tidak terukur | 3 | 2 | 3 |

Rata-rata: Rep akhir 68,4; 4 dari 5 menang; kejelasan 3,2; keseruan 3,2; kesulitan 2,4 dari 5.

## Temuan
| # | Temuan | Bukti |
|---|---|---|
| T1 | Stok habis setiap malam walau memakai Auto-fill | 24 sampai 28 stockout per minggu pada 4 penguji yang mengukur, lost sales 1.328 sampai 1.900 |
| T2 | Rabu (Express supplier habis) selalu jadi malam terburuk dan tidak ada peringatan sehari sebelumnya | 5 dari 5 penguji; P1 rugi 4.600, P2 rugi 3.463, P3 rugi 2.530, P4 rugi 2.940 |
| T3 | Klub bisa dibuka tanpa DJ dan tanpa stok, tanpa peringatan | P1 dan P5 membuka Day 1 tanpa DJ, Rep turun 5 dan 10 |
| T4 | Malam berjalan terlalu cepat untuk dibaca; kecepatan 3x terbawa ke malam berikutnya | P1 satu malam 15 detik, P4 tidak melayani satu minuman pun di hari 1 sampai 3, P3 malam pertama selesai sebelum sempat bertindak |
| T5 | DROP tidak dipahami: tidak dipakai sama sekali atau gagal di percobaan pertama, tetap dinilai saat pause | P5 0 DROP selama 7 malam; P1 gagal lalu kena cooldown; P3 "Missed the beat" saat pause |
| T6 | Info yang bertentangan atau tersembunyi | Teks "liquor license expires TODAY" saat izin masih valid (P1, P2, P4); "Too few guards" tanpa aturan yang jelas (P2, P3, P4); tombol Order tersembunyi di bawah scroll (P4); klik Order pertama tidak bereaksi (P3) |
| T7 | Minggu terlalu mudah bagi pemain yang merencanakan, Coin menumpuk tanpa tujuan | P2 menutup minggu dengan 86.463 Coin dan profit malam terakhir +17.361; rating kesulitan rata-rata 2,4 |
| T8 | Metrik di save hanya menyimpan malam terakhir dan Help dari layar judul tidak tercatat | Semua penguji harus menjumlah manual dari laporan malam |

Temuan ini adalah dasar perubahan di v1.0 (lihat GDD final, bagian refinement).
