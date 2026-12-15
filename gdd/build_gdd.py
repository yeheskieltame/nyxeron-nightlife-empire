# Builds the identity page + GDD v1.0 (A4) for NYXERON UTS.
import json, os, html
from figs_v1 import F

import os
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = REPO
DIST = os.path.join(REPO, 'dist'); os.makedirs(DIST, exist_ok=True)
FONTDIR = os.environ.get('NYX_FONTS', os.path.join(REPO, 'fonts')) + '/'
SH = ROOT + '/prototype/shots'
bot = json.load(open(ROOT + '/prototype/data/bot.json'))
PT = json.load(open(ROOT + '/gdd/playtest.json')) if os.path.exists(ROOT + '/gdd/playtest.json') else None
FONTS = FONTDIR
e = html.escape


def T(headers, rows, widths=None, cls=''):
    w = widths or [None] * len(headers)
    h = ''.join(f'<th{f" style=\"width:{x}\"" if x else ""}>{c}</th>' for c, x in zip(headers, w))
    b = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="{cls}"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table>'


def KV(rows):
    return '<table class="kv"><tbody>' + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows) + '</tbody></table>'


def fig(key, n, cap):
    return f'<div class="fig">{F[key]}<div class="cap">Gambar {n}. {cap}</div></div>'


def shot(file, n, cap, w='100%'):
    return f'<div class="fig"><img src="{SH}/{file}.png" style="width:{w}"><div class="cap">Gambar {n}. {cap}</div></div>'


def tag(t, dark=False):
    return f'<span class="tag{" tbd" if dark else ""}">{t}</span>'


def f(x):
    return f'{x:,.0f}'.replace(',', '.')


def fd(x, d=1):
    return f'{x:.{d}f}'.replace('.', ',')


css = f"""
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-400-normal.ttf); font-weight: 400; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-400-italic.ttf); font-weight: 400; font-style: italic; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-500-normal.ttf); font-weight: 500; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-600-normal.ttf); font-weight: 600; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-700-normal.ttf); font-weight: 700; }}
@font-face {{ font-family: PlexMono; src: url({FONTS}ibm-plex-mono-400-normal.ttf); }}
@font-face {{ font-family: Shoulders; src: url({FONTS}big-shoulders-display-800-normal.ttf); font-weight: 800; }}
@page {{ size: A4; margin: 17mm 16mm 17mm 16mm;
  @bottom-left {{ content: "NYXERON · GDD v1.0 · Kelompok Empuy"; font: 7.5pt Plex; color: #777; }}
  @bottom-right {{ content: "Hal. " counter(page); font: 7.5pt Plex; color: #777; }} }}
@page :first {{ @bottom-left {{ content: none; }} @bottom-right {{ content: none; }} }}
* {{ box-sizing: border-box; }}
body {{ font-family: Plex, 'DejaVu Sans', sans-serif; font-size: 9.2pt; line-height: 1.45; color: #111; }}
h1.doc {{ font-family: Shoulders, Plex; font-weight: 800; font-size: 54pt; letter-spacing: 6px; margin: 0; line-height: .95; }}
h2 {{ font-size: 14.5pt; font-weight: 700; border-bottom: 2px solid #111; padding-bottom: 3px; margin: 16px 0 8px; page-break-after: avoid; }}
h2 .no {{ font-family: Shoulders; font-weight: 800; font-size: 17pt; margin-right: 6px; }}
h3 {{ font-size: 10.5pt; font-weight: 700; margin: 12px 0 5px; page-break-after: avoid; }}
p {{ margin: 4px 0 6px; }}
.lead {{ font-size: 10pt; }}
table {{ width: 100%; border-collapse: collapse; margin: 5px 0 10px; font-size: 8.4pt; }}
th {{ background: #111; color: #fff; text-align: left; padding: 4px 6px; font-weight: 600; }}
td {{ border-bottom: 1px solid #ccc; padding: 4px 6px; vertical-align: top; }}
tr {{ page-break-inside: avoid; }}
table.kv td:first-child {{ width: 30%; font-weight: 600; }}
table.num td:not(:first-child) {{ text-align: right; font-family: PlexMono; }}
.rule td {{ font-size: 8.1pt; }}
.tag {{ display: inline-block; font-size: 6.8pt; font-weight: 700; padding: 1px 5px; border: 1px solid #111; border-radius: 3px; margin-left: 6px; vertical-align: middle; letter-spacing: .04em; }}
.tag.tbd {{ background: #111; color: #fff; }}
.box {{ border: 1px solid #111; border-radius: 4px; padding: 8px 10px; margin: 8px 0; page-break-inside: avoid; }}
.box.soft {{ border-color: #999; background: #f6f6f6; }}
.muted {{ color: #555; }}
.fig {{ page-break-inside: avoid; margin: 8px 0 12px; }}
.fig img {{ border: 1px solid #ccc; }}
.cap {{ font-size: 7.8pt; color: #444; margin-top: 3px; text-align: center; }}
ul, ol {{ margin: 3px 0 6px 16px; padding: 0; }} li {{ margin: 1px 0; }}
.pb {{ page-break-before: always; }}
.two {{ display: flex; gap: 10px; }} .two > div {{ flex: 1; min-width: 0; }}
.mono {{ font-family: PlexMono; font-size: 8.2pt; }}
.ref {{ font-size: 7.8pt; color: #555; font-style: italic; }}
.formula {{ font-family: PlexMono; font-size: 8.2pt; background: #f4f4f4; border-left: 3px solid #111; padding: 6px 9px; margin: 6px 0; }}
.toc td {{ border: 0; padding: 1.5px 4px; }}
.sb {{ display: flex; flex-wrap: wrap; gap: 8px; }}
.sb .cell {{ width: calc(50% - 4px); page-break-inside: avoid; }}
.sb img {{ width: 100%; border: 1px solid #ccc; }}
.sb .t {{ font-size: 8pt; font-weight: 700; margin-top: 3px; }}
.sb .d {{ font-size: 7.8pt; color: #333; }}
"""

H = []
A = H.append

# ---------------- Identity page ----------------
A(f"""
<div style="height:258mm;display:flex;flex-direction:column;justify-content:space-between">
 <div>
  <div class="muted" style="font-size:8.5pt;letter-spacing:2px">UJIAN TENGAH SEMESTER · DESAIN GAME (IT9063) · SEMESTER GASAL 2026/2027</div>
  <div style="margin-top:48mm">
   <h1 class="doc">NYXERON</h1>
   <div style="font-size:15pt;margin-top:6px">Nightlife Empire</div>
   <div style="font-size:10.5pt;margin-top:14px;border-top:1px solid #111;padding-top:8px;width:78%">Game Design Document <b>v1.0</b> + Conceptual Prototype + Slide Deck Presentasi</div>
   <p class="muted" style="max-width:150mm">Business simulation untuk PC. Pemain berperan sebagai CEO yang membangun usaha minuman dari sebuah booth eceran di pasar malam hingga memiliki venue nightlife premium di kota fiksi Veltra City.</p>
  </div>
 </div>
 <div>
  {KV([
    ('Nama game', 'NYXERON: Nightlife Empire'),
    ('Kelompok', 'Empuy'),
    ('Anggota', '1. Yeheskiel Yunus Tame (NIM 71220903)<br>2. Gabriel Sachio Atmadjaja (NIM 71231052)<br>3. Benedictus Karol Wojtyfa Putra Santoso (NIM 71231054)'),
    ('Dosen pengampu', 'Matahari Bhakti Nendya, S.Kom., M.T.'),
    ('Jadwal UTS', 'Rabu, 21 Oktober 2026'),
    ('Isi berkas', '1. Halaman identitas · 2. Game Design Document v1.0 · 3. Slide deck presentasi'),
  ])}
 </div>
</div>
""")

# ---------------- Page 2: version history + TOC + rubric map ----------------
A('<h2 class="pb"><span class="no">0</span>Riwayat Versi, Daftar Isi &amp; Peta Penilaian</h2>')
A(T(['Versi', 'Tanggal', 'Ringkasan perubahan'], [
    ['v0.1', '29 Sep 2026 (Tugas 2)', 'Konsep, rules R1–R19, system map, flowchart, wireframe HUD/Office, blockout Level 4, ekonomi Web3 opsional.'],
    ['<b>v1.0</b>', '<b>21 Okt 2026 (UTS)</b>', 'Target player &amp; intended experience diperjelas; tabel mechanic–rule–feedback; loop 3 lapis; formula sistem; narasi &amp; karakter lengkap; wireframe Night Report; blockout Level 1; pacing; <b>conceptual prototype interaktif</b>; validasi (simulasi 5.000 malam + protokol playtest); rebalancing ekonomi; risiko &amp; rencana revisi.'],
], ['12%', '20%', '68%']))
toc = [('1', 'Game Concept &amp; Intended Player Experience'), ('2', 'Rules, Core Mechanics &amp; Gameplay Loop'), ('3', 'Game System, Formula &amp; Data'),
       ('4', 'Narrative, Character &amp; Worldbuilding'), ('5', 'UI/UX &amp; Control Mapping'), ('6', 'Level Design, Challenge Flow, Pacing &amp; Progression'),
       ('7', 'Conceptual Prototype'), ('8', 'Validasi Awal: Simulasi &amp; Playtest'), ('9', 'Design Justification &amp; Rencana Revisi'),
       ('10', 'Risiko &amp; Inkonsistensi'), ('11', 'Economy &amp; Web3 Layer (opsional)'), ('12', 'Kontribusi, Referensi, Aset &amp; Penggunaan AI')]
A('<table class="toc"><tbody>' + ''.join(f'<tr><td style="width:8%"><b>§{a}</b></td><td>{b}</td></tr>' for a, b in toc) + '</tbody></table>')
A('<h3>Peta butir UTS → bagian dokumen</h3>')
A(T(['Butir UTS', 'Poin', 'Dijawab di'], [
    ['1. Game Concept &amp; Intended Player Experience', '15', '§1 (high concept, target player, 5 key features, genre–motivasi–experience, game referensi)'],
    ['2. Rules, Core Mechanics &amp; Gameplay Loop', '20', '§2 (core verbs, 6 mechanics, rules R1–R19, tabel mechanic–rule–feedback, loop, skenario runtut)'],
    ['3. Integrasi GDD v1.0', '20', '§3–§6 (sistem, narasi, UI, level, pacing, progression) + §10 (risiko &amp; inkonsistensi)'],
    ['4. Conceptual Prototype &amp; Validasi Awal', '20', '§7 (prototype, storyboard, cara demo) + §8 (indikator, temuan, bukti)'],
    ['5. Design Justification &amp; Rencana Revisi', '15', '§9 (keputusan desain, tabel isu–bukti–dampak–usulan–prioritas, metrik balancing)'],
    ['6. Presentasi &amp; Tanya Jawab', '10', 'Slide deck (setelah GDD) + demo prototype + §12 (kontribusi anggota)'],
], ['42%', '8%', '50%']))
A('<div class="box soft"><b>Konvensi.</b> Dokumen ditulis dalam Bahasa Indonesia untuk keperluan kuliah, sedangkan <b>seluruh teks di dalam game berbahasa Inggris</b> karena target pemain global. Karena itu label UI, nama tombol, dan teks prototype ditulis dalam Bahasa Inggris. Rujukan antarbagian ditulis sebagai §nomor. Angka ekonomi adalah nilai tuning v1.0 yang masih akan diuji (§9.3).</div>')

# ---------------- 1. Concept ----------------
A('<h2 class="pb"><span class="no">1</span>Game Concept &amp; Intended Player Experience</h2>')
A('<h3>1.1 Identitas Game</h3>')
A(KV([
    ('Judul', 'NYXERON: Nightlife Empire (dari <i>Nyx</i>, dewi malam dalam mitologi Yunani)'),
    ('Genre', 'Simulation / Management (business tycoon) dengan elemen light city-builder (tata ruang venue)'),
    ('Platform', 'PC (Windows/macOS) lewat browser; resolusi acuan 1920×1080; mouse + keyboard'),
    ('Bahasa game', 'English (target global). Lokalisasi Bahasa Indonesia direncanakan pasca-rilis.'),
    ('Mode', 'Single-player: Career (60 hari in-game) dan Sandbox'),
    ('Rating target', '18+ (tema minuman beralkohol, tanpa konten seksual, tanpa gacha berbayar)'),
    ('Sesi bermain', '±8–10 menit per hari in-game (siang 2–3 menit, malam ±6 menit, laporan 1 menit); kampanye ±8–10 jam'),
]))
A('<h3>1.2 High Concept, Premise &amp; Tujuan Pemain</h3>')
A('<div class="box"><b>High concept:</b> “Dari segelas minuman eceran sampai venue premium. Siang kamu merencanakan, malam kamu bertahan, pagi kamu melihat akibatnya.”</div>')
A('<p><b>Premise.</b> Pemain adalah pendatang baru di Veltra City, kota pelabuhan yang hidup di malam hari tetapi punya aturan perizinan ketat. Dengan modal 10.000 Coin dan sebuah booth minuman di pasar malam, pemain membangun usaha naik lima tingkat hingga memiliki venue premium di Skyline Bay, sambil bersaing dengan grup nightlife besar milik Dante Rook (§4).</p>')
A('<p><b>Tujuan pemain.</b> Mencapai <b>Level 5 (Premium Venue)</b> dengan <b>Reputation ≥ 80</b> sebelum Day 60, tanpa bangkrut dan tanpa izin dicabut (§2.6).</p>')
A('<h3>1.3 Masalah Pengalaman yang Dijawab</h3>')
A(T(['Kebutuhan / masalah', 'Jawaban NYXERON'], [
    ['Game tycoon populer umumnya bertema generik (rumah sakit, taman hiburan) dan jarang menampilkan kendala bisnis nyata seperti pajak dan perizinan.', 'Ekonomi dan aturan diadaptasi dari cara kerja bisnis nightlife di Indonesia: pajak hiburan 40%, jenis izin minuman, inspeksi, segmentasi venue (§3.5, §12).'],
    ['Management sim sering terasa datar bila semua keputusan bisa di-pause, atau kacau bila semuanya real-time.', 'Dua fase per hari: <b>Plan</b> (pause, strategis) lalu <b>Operate</b> (real-time, reaktif), ditutup <b>Report</b> yang menjelaskan sebab-akibat (§2.7).'],
    ['Pemain yang tertarik dunia bisnis ingin memahami “dari mana cuan dan di mana risikonya” tanpa risiko nyata.', 'Night Report menampilkan rincian uang dan alasan tiap perubahan, sehingga pemain belajar lewat konsekuensi (§5.6).'],
], ['50%', '50%']))
A('<h3>1.4 Target Player Profile</h3>')
A(T(['Aspek', 'Persona utama: “Raka, 21”', 'Persona sekunder: “Nadia, 26”'], [
    ['Gambaran', 'Mahasiswa/pekerja muda, main di PC 30–60 menit di malam hari.', 'Pekerja kreatif yang aktif di komunitas crypto.'],
    ['Game yang dimainkan', 'Two Point Hospital, Game Dev Tycoon, game tycoon mobile.', 'Game strategi + game Web3 dengan kepemilikan aset.'],
    ['Motivasi (model Quantic Foundry)', '<b>Strategy</b> (merencanakan), <b>Challenge</b> (bertahan di bawah tekanan), <b>Power</b> (naik level).', '<b>Design</b> (identitas venue), <b>Power</b>, kepemilikan aset.'],
    ['Yang dicari', 'Keputusan yang terasa berarti dan hasil yang bisa dijelaskan.', 'Progres yang bisa dipamerkan dan dimiliki.'],
    ['Yang dihindari', 'Micromanagement, angka “misterius”, pay-to-win.', 'Ekonomi token yang inflasi atau pay-to-win.'],
], ['22%', '39%', '39%']))
A('<p class="muted">Persona sekunder dilayani oleh layer Web3 opsional (§11). Seluruh desain inti tetap untuk persona utama dan bisa dimainkan tanpa wallet.</p>')
A('<h3>1.5 Key Features</h3>')
A(T(['#', 'Fitur', 'Alasan menarik / pembeda'], [
    ['1', '<b>Plan → Operate → Report</b>', 'Ritme tenang–tegang–refleksi setiap hari; keputusan siang langsung diuji malam itu.'],
    ['2', '<b>Crowd–DJ–Channel matching</b>', 'Channel promo menentukan siapa yang datang; DJ harus cocok dengan selera crowd. Bukan sekadar “DJ mahal = bagus”.'],
    ['3', '<b>Compliance &amp; tax berbasis riset</b>', 'Izin minuman, izin keramaian, ID check, inspeksi, dan pajak hiburan menjadi risiko yang harus dikelola.'],
    ['4', '<b>Empire Ladder 5 level</b>', 'Booth → Drink Shop → Bar → Nightclub → Premium Venue. Sistem dibuka bertahap (progressive disclosure).'],
    ['5', '<b>Explainable Night Report</b>', 'Setiap angka punya penjelasan (“Stock ran out 6 times, 60 lost sales”), mendukung pembelajaran.'],
], ['5%', '28%', '67%']))
A('<h3>1.6 Hubungan Genre – Motivasi Pemain – Experience</h3>')
A(T(['Elemen genre (business sim)', 'Motivasi yang dilayani', 'Experience yang dituju (MDA: aesthetics)'], [
    ['Perencanaan sumber daya dengan CEO Energy terbatas', 'Strategy', '<b>Challenge</b>: merasa cerdas memilih prioritas'],
    ['Fase malam real-time dengan alert berbatas waktu', 'Challenge', '<b>Challenge</b> + ketegangan; lega saat berhasil'],
    ['Tangga level dan unlock venue', 'Power / Completion', '<b>Fantasy</b>: menjadi CEO nightlife; rasa progres'],
    ['Memilih genre DJ, channel promo, konsep venue', 'Design', '<b>Expression</b>: klub terasa “milik saya”'],
    ['Night Report yang menjelaskan sebab-akibat', 'Mastery', '<b>Discovery</b>: memahami sistem dan memperbaiki strategi'],
], ['38%', '20%', '42%']))
A('<p><b>Intended player experience:</b> “Saya CEO yang cerdas di bawah tekanan: siang saya menyusun rencana, malam saya bertahan dari kejutan, pagi saya mengerti kenapa hasilnya begitu dan ingin mencoba lagi.”</p>')
A('<h3>1.7 Game Referensi &amp; Keputusan Desain</h3>')
A(T(['Game referensi', 'Yang dipelajari', 'Keputusan desain NYXERON'], [
    ['SimCity (Maxis, 1989–)', 'Banyak sistem saling memengaruhi; pemain mengelola kebijakan, bukan unit.', 'System map dengan Guest AI sebagai pusat (§3.1); semua sistem memengaruhi crowd.'],
    ['Two Point Hospital (Two Point Studios, 2018)', 'Staf punya AI; pemain mengatur jumlah dan aturan, bukan tiap gerakan; humor ringan.', 'Prinsip anti-micromanagement: staf diatur lewat jumlah &amp; rasio (§2.2 M3); nada ringan (§4.5).'],
    ['Game Dev Tycoon (Greenheart Games, 2012)', 'Kombinasi topik–genre menentukan skor; perusahaan tumbuh dari garasi ke kantor.', 'Matching genre DJ dengan selera crowd (R4) dan tangga level dari booth ke venue premium (§6.6).'],
    ['Papers, Please (Lucas Pope, 2013)', 'Kepatuhan dokumen di bawah tekanan waktu; pelanggaran punya konsekuensi.', 'Inspeksi, ID check, dan izin sebagai risiko yang harus dicek sebelum dan saat malam (R6–R8, R16).'],
], ['24%', '38%', '38%']))

# ---------------- 2. Rules & mechanics ----------------
A('<h2 class="pb"><span class="no">2</span>Rules, Core Mechanics &amp; Gameplay Loop</h2>')
A('<h3>2.1 Core Verbs</h3>')
A(T(['Fase', 'Core verbs (tindakan utama pemain)'], [
    ['Siang (Office)', '<b>Order</b> stok · <b>Book</b> DJ/performer · <b>Promote</b> di channel · <b>Staff</b> (atur security &amp; bartender) · <b>Renew/Apply</b> izin · <b>Upgrade</b> level'],
    ['Malam (Venue)', '<b>Monitor</b> HUD · <b>Respond</b> ke alert (Send Security, Emergency Restock) · <b>Call</b> (CEO Call: Happy Hour / Close Door) · <b>Control</b> waktu (pause, 1×/2×/3×)'],
    ['Pagi (Report)', '<b>Review</b> sebab-akibat · <b>Adjust</b> rencana hari berikutnya'],
], ['20%', '80%']))
A('<h3>2.2 Core Mechanics</h3>')
A(T(['ID', 'Mechanic', 'Cara kerja (parameter utama)'], [
    ['M1', '<b>Stock &amp; Supply</b>', 'Stok per minuman berkurang real-time. Supplier Standard (harga normal, tiba besok) vs Express (+40%, tiba malam ini). Emergency restock saat malam: 40 unit, biaya 2×, tiba 10 menit.'],
    ['M2', '<b>Crowd Building</b> (Promo + Talent)', 'Channel promo menambah Hype dan bobot segmen tamu. DJ menambah Hype (fanbase × 0,15) dan memengaruhi kepuasan berdasarkan kecocokan genre.'],
    ['M3', '<b>Night Operations</b> (Security &amp; Incidents)', '1 security di pintu (ID check), sisanya patroli. Rasio patroli &gt; 1:40 membuat fight 3× lebih mungkin. Fight harus ditangani ≤15 menit.'],
    ['M4', '<b>Compliance &amp; Tax</b>', 'Izin usaha, izin minuman on-premise, izin keramaian (&gt;150 tamu). Inspeksi 15% per malam (40% bila izin mati). Pajak hiburan 40% dari pendapatan kotor.'],
    ['M5', '<b>Reputation &amp; Progression</b>', 'Rata-rata kepuasan menentukan perubahan Reputation. Coin + Reputation membuka level berikutnya.'],
    ['M6', '<b>CEO Energy &amp; CEO Call</b>', '5 Energy per hari untuk keputusan strategis (stok, DJ, tiap promo, tiap izin). 1 CEO Call per malam untuk aksi darurat.'],
], ['6%', '24%', '70%']))
A('<h3>2.3 Resources &amp; State</h3>')
A(T(['State', 'Rentang', 'Nilai awal', 'Berubah karena'], [
    ['Coin', '≥ 0 (boleh minus sementara)', '10.000 (Level 1)', 'Penjualan, cover charge, pajak, biaya, denda'],
    ['Reputation', '0–100', '20', 'Kepuasan malam, fight tak tertangani, pelanggaran'],
    ['Hype', '0–100 (−10/hari)', '30', 'Promo, DJ, event'],
    ['Safety', '0–100', '80', 'Fight, rasio security'],
    ['CEO Energy', '0–5', '5 per hari', 'Aksi strategis siang'],
    ['Stock (per minuman)', 'unit', 'per level', 'Order, penjualan, restock'],
    ['Violations', '0–3', '0', 'Inspeksi gagal'],
    ['Satisfaction (per tamu)', '0–100', '60', 'Kecocokan DJ, antre, stok habis, keramaian, fight'],
], ['20%', '24%', '16%', '40%']))
A('<h3>2.4 Rules (WHEN + IF → THEN) beserta Parameter v1.0</h3>')
rules = [
    ['R1', 'Pemain order stok', 'Coin ≥ biaya, Energy ≥ 1', 'Coin −biaya, Energy −1; Express: stok + malam ini (biaya ×1,4); Standard: tiba besok'],
    ['R2', 'Tamu memesan (peluang 13% × kebiasaan minum per 5 menit)', 'Stok &gt; 0 dan bar belum penuh', 'Stok −1, Coin +harga; stok 0 → kepuasan −10, lost sale, alert. Bar penuh → kepuasan −2'],
    ['R3', 'Pemain booking DJ', 'Coin ≥ fee, Level ≥ syarat DJ, 1 DJ/malam', 'DJ tampil; Hype + fanbase × 0,15; Energy −1'],
    ['R4', 'Setiap 5 menit DJ tampil', 'Genre DJ = selera tamu', 'Kepuasan tamu +1,2; tidak cocok −0,5; tanpa DJ −0,8'],
    ['R5', 'Pemain memasang promo', 'Coin ≥ biaya, Energy ≥ 1, channel belum dipakai', 'Hype +nilai channel; bobot segmen channel naik'],
    ['R6', 'Klub dibuka', 'Izin minuman on-premise tidak valid', 'Peluang inspeksi 15% → 40% malam itu'],
    ['R7', 'Inspeksi memeriksa', 'Tamu di dalam &gt; 150 tanpa izin keramaian', '+1 pelanggaran, denda 5.000'],
    ['R8', 'Tamu tiba di pintu', 'Security ≥ 1', 'ID check: tamu di bawah umur (4%) ditolak; throughput pintu 12/5 menit (8 tanpa security)'],
    ['R9', 'Tamu dengan drunk ≥ 80', 'Rasio patroli &gt; 1:40', 'Peluang fight 0,8% → 2,4% per 5 menit; tidak ditangani 15 menit → Safety −15, Rep −5'],
    ['R10', 'Tamu di dalam ≥ kapasitas (190)', '—', 'Tamu antre; antre ≥ 30 menit → pulang kecewa'],
    ['R11', 'Night Report', 'Rata-rata kepuasan', '≥70 → Rep +3..+8; 55–69 → +1; 40–54 → 0; &lt;40 → −5'],
    ['R12', 'Hari baru', '—', 'Energy = 5; gaji (security 400, bartender 300) &amp; sewa (2.500 di Level 4) dibayar'],
    ['R13', 'Akhir hari', 'Coin &lt; 0 selama 3 hari, ATAU 3 pelanggaran, ATAU Rep = 0', 'Defeat'],
    ['R14', 'Akhir hari', 'Level 5 DAN Rep ≥ 80', 'Victory'],
    ['R15', 'Night Report', '—', 'Pajak hiburan 40% × (cover + bar) dipotong'],
    ['R16', 'Inspeksi memeriksa', 'Alkohol disajikan tanpa izin on-premise; ada tamu di bawah umur', '+1 pelanggaran per temuan, denda 5.000 per temuan, Rep −3'],
    ['R17', 'Promo “kontroversial”', '—', 'Hype +30; 25% peluang viral negatif: Rep −20 dan inspeksi pasti datang ' + tag('BELUM DI PROTOTYPE')],
    ['R18', 'Pemain klik Upgrade', 'Coin ≥ biaya level DAN Rep ≥ syarat (§6.6)', 'Level naik; venue dan sistem baru terbuka'],
    ['R19', 'Pakai $NYX untuk speed-up', 'Wallet terhubung, saldo cukup', 'Efek instan; 30% token dibakar ' + tag('WEB3 OPSIONAL')],
]
A(T(['#', 'WHEN', 'IF', 'THEN'], rules, ['5%', '27%', '27%', '41%'], 'rule'))
A('<h3>2.5 Tabel Mechanic – Rule / State Change – Feedback</h3>')
A(T(['Mechanic', 'Rule', 'State change', 'Feedback ke pemain'], [
    ['M1 Stock &amp; Supply', 'R1, R2', 'Stock −1 per gelas; Coin +harga; stok 0 → kepuasan −10', 'Bar stok di panel kanan; alert kuning “running low” (&lt;20%); feed merah “OUT OF STOCK”; baris lost sales di Report'],
    ['M2 Crowd Building', 'R3, R4, R5', 'Hype naik; bobot segmen berubah; kepuasan ±/5 menit', 'Office: “Expected guests”, bar crowd mix per genre, “Crowd–DJ match %”. Malam: titik tamu putih (cocok) vs abu (tidak cocok)'],
    ['M3 Night Operations', 'R8, R9, R10', 'Fight muncul; Safety turun bila terlambat; antrean', 'Ikon “!” merah di lantai dansa (bisa diklik); alert dengan hitung mundur menit; jumlah antre di peta'],
    ['M4 Compliance &amp; Tax', 'R6, R7, R15, R16', 'Violation +1; denda; pajak 40%', 'Peringatan merah di Office sebelum buka; banner “Inspector has arrived”; counter Violations di HUD; baris pajak/denda di Report'],
    ['M5 Reputation &amp; Progression', 'R11, R18', 'Rep ±; Level naik; unlock', 'Angka Rep besar di Report + alasan; item terkunci berlabel “Requires Level X”'],
    ['M6 CEO Energy &amp; Call', 'R12', 'Energy −1 per aksi strategis; CEO Call 1×', 'Titik Energy di HUD; toast merah “Not enough CEO Energy”; tombol CEO Call menjadi nonaktif'],
], ['18%', '11%', '30%', '41%']))
A('<h3>2.6 Kondisi Berhasil, Gagal &amp; Reward</h3>')
A(T(['Jenis', 'Kondisi'], [
    ['Victory', 'Level 5 dan Reputation ≥ 80 paling lambat Day 60 (R14).'],
    ['Defeat', 'Coin &lt; 0 tiga hari berturut-turut, atau 3 pelanggaran, atau Reputation 0 (R13).'],
    ['Termination', 'Day 60 selesai tanpa Victory → status “Survived” dengan skor (Coin, Rep, Level).'],
    ['Objective harian', 'Contoh Level 4: buka dengan izin minuman valid, ≥120 tamu, tidak ada fight tak tertangani, profit &gt; 0.'],
    ['Reward', 'Coin (modal), Reputation (akses level dan tamu lebih banyak), unlock (venue, DJ, VIP), achievement, review tamu di Report.'],
], ['18%', '82%']))
A('<h3>2.7 Core Gameplay Loop</h3>')
A(fig('loop3', 1, 'Loop tiga lapis: micro loop (tiap 5 menit malam), daily loop (Plan → Operate → Report → Adjust), meta loop (Earn → Level Up → Unlock → Harder)'))
A('<h3>2.8 Hubungan Mechanics – Challenge – Progression – Experience</h3>')
A(T(['Mechanics', 'Challenge yang muncul', 'Progression', 'Player experience'], [
    ['M1 Stock', 'Memprediksi kebutuhan per minuman sesuai crowd', 'Supplier lebih banyak di Level 2+', 'Puas saat prediksi tepat'],
    ['M2 Crowd', 'Menyelaraskan channel promo dan genre DJ', 'DJ tier lebih tinggi di Level 4–5', 'Expression + Discovery'],
    ['M3 Operations', 'Merespons fight dan antrean tepat waktu', 'Security baru wajib di Level 4', 'Ketegangan lalu lega'],
    ['M4 Compliance', 'Menimbang biaya izin vs risiko inspeksi', 'Izin bertambah tiap level', 'Tanggung jawab sebagai CEO'],
    ['M5 Reputation', 'Menjaga kepuasan rata-rata ≥70%', 'Syarat Rep tiap level', 'Rasa naik kelas'],
    ['M6 Energy', 'Memilih 5 aksi dari banyak pilihan', 'Tetap 5 (keputusan makin sulit)', 'Strategy, identitas gaya main'],
], ['17%', '33%', '25%', '25%']))
A('<h3>2.9 Contoh Skenario Bermain Runtut (Level 4, Day 5, Jumat)</h3>')
A('<p class="muted">Diambil dari satu sesi conceptual prototype (seed 7). Angka adalah hasil nyata prototype.</p>')
A(T(['Waktu', 'Yang dilakukan pemain', 'Respons sistem'], [
    ['Siang', 'Membuka tab Permits: izin minuman <i>Expires today</i>.', 'Peringatan merah di panel Tonight (R6).'],
    ['Siang', 'Posting promo Instagram (1.500) dan Influencer (5.000).', 'Hype 30 → 65; crowd mix: House 71%, Hip-hop 29%; forecast ~211 tamu (R5).'],
    ['Siang', 'Mencoba booking DJ Orion (Techno).', 'Toast merah “DJ Orion requires Level 5”; tercatat sebagai aksi invalid (R3).'],
    ['Siang', 'Booking DJ Sol (House, 5.000).', 'Hype +9; Crowd–DJ match naik ke 71% (R4).'],
    ['Siang', 'Order Express whisky; renew izin minuman (5.000); security 4, bartender 4.', 'Energy habis (5/5); peringatan izin hilang (R1, R12).'],
    ['22:00', 'Klik <b>Open Club</b>.', 'Tamu mulai datang; titik putih = suka House.'],
    ['00:20', 'Alert “Cocktail running low”.', 'Pemain memilih Emergency restock (biaya 2×, tiba 10 menit) (M1).'],
    ['01:30', 'Fight di lantai dansa (ikon “!” merah).', 'Pemain klik Send Security sebelum 15 menit; Safety −2 saja (R9).'],
    ['01:35', 'Banner “Inspector has arrived”.', 'Pemeriksaan lulus karena izin sudah diperpanjang (R6, R16).'],
    ['04:00', 'Night Report.', 'Profit 5.995 Coin, Rep +4 (55 → 59), 224 tamu, kepuasan 76%, 4/4 objective (R11, R15).'],
], ['10%', '45%', '45%']))

# ---------------- 3. System ----------------
A('<h2 class="pb"><span class="no">3</span>Game System, Formula &amp; Data</h2>')
A('<h3>3.1 System Map</h3>')
A(fig('systemmap', 2, 'System map: Guest AI (crowd) menerima input dari Marketing dan Talent, lalu memicu Inventory, Security, Economy dan Reputation'))
A('<div class="box soft"><b>Contoh alur Action → Mechanic → State → Feedback → Decision:</b> pemain memasang promo Influencer (Action) → bobot segmen Premium +30 (Mechanic) → Hype 35 → 60, tamu Premium meningkat (State) → bar crowd mix House naik, forecast tamu naik (Feedback) → pemain menambah stok whisky dan security karena tamu Premium banyak minum whisky (Decision).</div>')
A('<h3>3.2 Game Flowchart &amp; Game States</h3>')
A(fig('flowchart', 3, 'Game flowchart: menu → day/night → pause → report → victory/defeat → replay/exit'))
A(T(['State', 'Masuk ketika', 'Keluar ke'], [
    ['Main Menu', 'Game dibuka / Quit to Menu', 'Club Setup, Continue, Settings, Exit'],
    ['Day Phase (Office)', 'Setup selesai / Report ditutup', 'Night Phase (Open Club), Pause, Level Up'],
    ['Night Phase (Venue)', 'Klik Open Club', 'Night Report (04:00), Pause'],
    ['Pause', 'Tekan Esc / tombol Rules', 'State sebelumnya, Save, Main Menu'],
    ['Night Report', 'Malam berakhir', 'Day Phase (Day +1), Victory, Defeat'],
    ['Victory / Defeat', 'R13/R14 terpenuhi atau Day 60', 'Sandbox, Retry, Main Menu'],
], ['22%', '38%', '40%']))
A('<h3>3.3 Formula Inti (dipakai di prototype)</h3>')
A('<div class="formula">Expected guests = 150 × (0,4 + Hype/100) × (0,7 + 0,6 × Rep/100) × DayBonus<br>DayBonus: Jumat/Sabtu 1,3 · Rabu 1,15 · lainnya 1,0 · kedatangan mengikuti kurva normal, puncak 00:30</div>')
A('<div class="formula">Segment weight = Locals 25 + Σ bobot channel promo (Instagram→Urban 30, TikTok→Gen-Z 35, X→Community 20, Posters→Locals 15, Influencer→Premium 30)</div>')
A('<div class="formula">Order per tamu per 5 menit = 13% × kebiasaan minum (0,6–1,8) × (Happy Hour ? 1,3 : 1)<br>Kapasitas bar per 5 menit = bartender × 8</div>')
A('<div class="formula">Profit malam = (cover + bar) − pajak 40% − COGS − gaji − sewa − fee DJ − promo − izin/30 − premium supplier − denda</div>')
A('<h3>3.4 Tabel Data (Level 4, nilai v1.0)</h3>')
A('<div class="two"><div>' + T(['Minuman', 'Biaya', 'Harga', 'Drunk'], [
    ['Beer', '12', '50', '+9'], ['Vodka Mix', '18', '80', '+15'], ['Whisky', '28', '110', '+17'], ['Cocktail', '18', '85', '+13'], ['Soft Drink', '5', '25', '0']], None, 'num')
  + T(['DJ', 'Genre', 'Fee', 'Fan', 'Level'], [
    ['Kalu', 'Hip-hop', '4.000', '55', '3'], ['Sol', 'House', '5.000', '60', '4'], ['Rhea', 'EDM', '6.000', '70', '4'], ['Orion', 'Techno', '9.000', '92', '5']], None, 'num')
  + '</div><div>' + T(['Channel', 'Biaya', 'Hype', 'Segmen (selera)'], [
    ['Instagram', '1.500', '+10', 'Urban 25+ (House)'], ['TikTok', '2.000', '+14', 'Gen-Z (EDM)'], ['X', '800', '+6', 'Community (Techno)'],
    ['Posters', '500', '+4', 'Locals (Hip-hop)'], ['Influencer', '5.000', '+25', 'Premium (House)']])
  + T(['Izin (30 hari)', 'Biaya'], [['Business License', '3.000'], ['Liquor License (On-Premise)', '5.000'], ['Crowd Permit (150+ tamu)', '4.000']], None, 'num')
  + T(['Lainnya', 'Nilai'], [['Kapasitas The Basement', '190'], ['Cover charge', '75'], ['Gaji security / bartender', '400 / 300'], ['Sewa per malam', '2.500']], None, 'num')
  + '</div></div>')
A('<h3>3.5 Model Bisnis Nyata yang Diadaptasi</h3>')
A(T(['Temuan riset industri', 'Diterapkan sebagai'], [
    ['Grup nightlife besar memiliki beberapa brand dengan kelas berbeda: self-service murah, mid-market, premium bottle service.', 'Tangga 5 level dengan crowd, harga dan sumber pendapatan berbeda (§6.6).'],
    ['Pendapatan utama: minuman per gelas/botol, open table (minimum spend), cover charge, event.', 'Sumber pendapatan dibuka bertahap per level.'],
    ['Pajak hiburan diskotek/klub/bar 40–75% (UU No. 1/2022 HKPD), Jakarta menetapkan 40%.', 'R15: pajak 40% di Night Report.'],
    ['Kasus pencabutan izin 12 outlet bar di Jakarta (2022): promo kontroversial dan izin minuman yang hanya untuk dibawa pulang.', 'R16 (jenis izin) dan R17 (promo kontroversial).'],
    ['Harga minuman bergantung kelas venue dan hari; Rabu, Jumat, Sabtu paling ramai.', 'DayBonus pada formula tamu (§3.3).'],
], ['55%', '45%']))

# ---------------- 4. Narrative ----------------
A('<h2 class="pb"><span class="no">4</span>Narrative, Character &amp; Worldbuilding</h2>')
A('<h3>4.1 Premis &amp; Struktur Cerita</h3>')
A('<p>NYXERON adalah game sistem, jadi cerita berfungsi sebagai <b>bingkai motivasi dan penanda progres</b>, bukan alur sinematik. Cerita dibagi lima babak yang sama dengan lima level, sehingga setiap kenaikan level terasa sebagai babak baru.</p>')
A(T(['Babak', 'Level &amp; distrik', 'Konflik utama', 'Beat penutup'], [
    ['1. One Cup at a Time', 'Lv1 · Old Market (pasar malam)', 'Bersaing harga dengan dua stall rival; belajar stok dan harga.', 'Mara Quinn menawarkan jadi manajer operasional.'],
    ['2. Shopfront', 'Lv2 · Canal Row', 'Supplier pertama (Benny Sato) dan izin take-away.', 'Inspektur Lena Hale mulai mengenal nama pemain.'],
    ['3. Live on Lumen', 'Lv3 · Lumen Street', 'Band lokal, open table, izin minum di tempat.', 'Dante Rook (Obsidian Group) menawarkan akuisisi; pemain menolak.'],
    ['4. Underground', 'Lv4 · Southside, The Basement', 'DJ, security, inspeksi mendadak, promo agresif Obsidian.', 'Obsidian terkena razia karena promo kontroversial.'],
    ['5. Skyline', 'Lv5 · Skyline Bay', 'Tender venue premium melawan Obsidian; festival akhir pekan.', 'Veltra Night Awards: Victory atau “Survived”.'],
], ['18%', '22%', '34%', '26%']))
A('<h3>4.2 Worldbuilding: Veltra City</h3>')
A('<p>Kota pelabuhan fiksi di Asia Tenggara yang ekonominya hidup di malam hari. Pemerintah kota menerapkan <b>Night Ordinance</b>: izin per jenis usaha, batas kapasitas, cek usia, dan pajak hiburan 40%. Lima distrik mewakili lima kelas usaha: Old Market (rakyat, murah), Canal Row (toko kecil), Lumen Street (bar dan musik live), Southside (gudang bekas jadi klub underground), dan Skyline Bay (rooftop dan beach club premium). Gaya visual: isometrik 2D, palet hitam-putih dengan aksen lampu panggung hangat, tanpa neon berlebihan.</p>')
A('<h3>4.3 Karakter</h3>')
A(T(['Karakter', 'Peran gameplay', 'Kepribadian &amp; fungsi naratif'], [
    ['<b>The Founder</b> (pemain)', 'CEO; nama dan avatar dipilih pemain', 'Mantan bartender. Tidak punya dialog panjang agar pemain merasa “ini saya”.'],
    ['<b>Mara Quinn</b>', 'Ops Manager, pemandu tutorial, briefing pagi', 'Pragmatis, mantan event organizer. Memberi petunjuk singkat, bukan menggurui.'],
    ['<b>Dante Rook</b>', 'Rival, pemilik Obsidian Group (12 venue)', 'Karismatik dan oportunis. Mewakili gaya main “Risky”: promo agresif, mengabaikan izin; jatuh di Babak 4.'],
    ['<b>Inspector Lena Hale</b>', 'Inspeksi (R6–R8, R16)', 'Tegas tetapi adil; dialognya menjelaskan aturan yang dilanggar.'],
    ['<b>Benny Sato</b>', 'Supplier (Standard / Express)', 'Ramah, suka tawar-menawar; sumber tips stok.'],
    ['<b>Tomas Ward</b>', 'Kepala security (Level 4)', 'Tenang; memberi laporan insiden.'],
    ['<b>DJ Kalu, Sol, Rhea, Orion</b>', 'Talent (§3.4)', 'Kalu (hip-hop lokal), Sol (house veteran), Rhea (EDM viral), Orion (techno legendaris, Level 5).'],
], ['22%', '30%', '48%']))
A('<h3>4.4 Cara Narasi Disampaikan</h3>')
A('<ul><li><b>Morning briefing</b> Mara (2–3 kalimat) di awal fase siang: konteks hari itu (cuaca, event kota, gosip rival).</li><li><b>Event card</b> saat level naik atau beat cerita (gambar diam + 1 paragraf), bisa dilewati.</li><li><b>Review tamu</b> di Night Report sebagai suara dunia (“The House set was perfect!”).</li><li>Tidak ada cutscene panjang; cerita tidak pernah memblokir gameplay lebih dari 15 detik.</li></ul>')
A('<h3>4.5 Nada &amp; Etika Konten</h3>')
A('<p>Nada stylish dan sedikit jenaka seperti Two Point Hospital. Konsumsi berlebihan selalu punya konsekuensi (fight, Safety, Reputation); cek usia wajib; tidak ada konten seksual; dancer diperlakukan sebagai performer panggung; tidak ada gacha atau loot box berbayar.</p>')

# ---------------- 5. UI/UX ----------------
A('<h2 class="pb"><span class="no">5</span>UI/UX &amp; Control Mapping</h2>')
A('<h3>5.1 Prinsip UX</h3>')
A(T(['Prinsip', 'Penerapan'], [
    ['Summary sebelum detail', 'HUD atas menampilkan 7 stat inti; detail ada di tab Office dan panel kanan.'],
    ['Prediksi sebelum keputusan', 'Office menampilkan forecast tamu, crowd mix, dan Crowd–DJ match sebelum pemain klik Open Club.'],
    ['Peringatan sebelum hukuman', 'Masalah izin, rasio security, dan DJ kosong ditampilkan sebagai peringatan sebelum malam.'],
    ['State terlihat lewat bentuk', 'Warna titik tamu (cocok/tidak/kecewa), pill status izin, hitung mundur alert.'],
    ['Setiap error menjelaskan solusi', '“Not enough Coin: 1,200 short”, “DJ Orion requires Level 5”.'],
], ['30%', '70%']))
A('<h3>5.2 Screen Flow</h3>')
A(fig('screenflow', 4, 'Screen flow utama. Office memiliki sub-tab Stock, Talent, Promo, Staff, Permits'))
A('<h3>5.3 Control Mapping (PC)</h3>')
A(T(['Input', 'Aksi', 'Input', 'Aksi'], [
    ['Left click', 'Pilih objek, alert, tombol', 'Space', 'Pause / resume (malam)'],
    ['Right drag / WASD', 'Pan kamera', '1 / 2 / 3', 'Kecepatan 1× / 2× / 3×'],
    ['Scroll', 'Zoom (3 level)', 'Q', 'CEO Call'],
    ['Tab', 'Buka/tutup panel manajemen', 'Esc', 'Pause menu / Rules'],
], ['17%', '33%', '17%', '33%']))
A('<h3>5.4 Wireframe HUD Fase Malam</h3>')
A(fig('hud', 5, 'Wireframe HUD malam: top bar stat inti, kiri panel manajemen dan CEO Call, kanan objective/kapasitas/stok, bawah event feed'))
A('<h3>5.5 Wireframe Office (Fase Siang)</h3>')
A(fig('office', 6, 'Wireframe Office: tab Talent aktif dan panel promosi dengan prediksi dampak'))
A('<h3>5.6 Wireframe Night Report</h3>')
A(fig('report', 7, 'Wireframe Night Report: tiga angka utama, alasan (“Why it happened”), objective, dan rincian uang'))
A('<h3>5.7 Feedback Design</h3>')
A(T(['Kejadian', 'Visual', 'Audio'], [
    ['Penjualan', '“+Coin” kecil dari bar counter', 'Bunyi kasir halus'],
    ['Stok menipis / habis', 'Bar stok kuning → merah; alert; feed merah', 'Ping peringatan'],
    ['Fight', 'Ikon “!” merah di posisi tamu; alert berhitung mundur', 'Musik meredam'],
    ['Inspeksi', 'Banner “Inspector has arrived” + jam pemeriksaan', 'Sirene pelan'],
    ['Aksi tidak valid', 'Toast merah dengan alasan dan solusi', 'Buzz pendek'],
    ['Objective selesai', 'Checklist tercentang', 'Jingle pendek'],
], ['24%', '50%', '26%']))
A('<h3>5.8 Onboarding</h3>')
A('<p>Tutorial disebar sesuai progressive disclosure: Level 1 hanya mengajarkan stok dan harga; Level 2 staf dan supplier; Level 3 izin dan open table; Level 4 DJ, security, dan malam penuh. Mara memberi satu tip kontekstual per hari dan tombol <b>Rules</b> selalu tersedia (jumlah klik Rules dicatat di playtest, §8).</p>')

# ---------------- 6. Level ----------------
A('<h2 class="pb"><span class="no">6</span>Level Design, Challenge Flow, Pacing &amp; Progression</h2>')
A('<h3>6.1 Struktur Level</h3>')
A(T(['Lv', 'Venue · distrik', 'Ukuran / kapasitas', 'Sistem baru', 'Tantangan khas'], [
    ['1', 'Drink Booth · Old Market', '1 booth · ±80 gelas/malam', 'Stok, harga', 'Rival banting harga, hujan'],
    ['2', 'Drink Shop · Canal Row', 'Toko kecil · ±150 transaksi', 'Staf, supplier, izin take-away', 'Lead time supplier'],
    ['3', 'Bar &amp; Live Music · Lumen St.', '±90 tamu', 'Band, izin on-premise, open table, bartender', 'Bar backlog, izin'],
    ['4', 'Nightclub · The Basement', '190 tamu', 'DJ, security, izin keramaian, cover, CEO Call', 'Fight, inspeksi, crowd matching'],
    ['5', 'Premium Venue · Skyline Bay', '350 tamu + VIP', 'VIP, bottle service, festival, DJ legendary', 'Event besar, tender vs rival'],
], ['5%', '26%', '20%', '27%', '22%']))
A('<h3>6.2 Blockout Level 1: Drink Booth (Old Market)</h3>')
A(fig('blockout1', 8, 'Blockout Level 1: booth di jalur pasar malam. Hanya stok dan harga yang aktif'))
A('<h3>6.3 Blockout Level 4: The Basement (level representatif)</h3>')
A(fig('blockout4', 9, 'Blockout Level 4 (190 tamu): entrance (ID check), bar, stock room, dance floor, DJ booth, seating, VIP terkunci, fire exit'))
A(T(['Area', 'Fungsi gameplay', 'Keputusan pemain'], [
    ['Entrance', 'Kapasitas &amp; legalitas (ID check)', 'Jumlah security, Close Door'],
    ['Bar + Stock Room', 'Sumber pendapatan utama; hazard antre', 'Bartender, stok, emergency restock'],
    ['Dance Floor + DJ Booth', 'Sumber kepuasan; hazard fight', 'Genre DJ, patroli security'],
    ['Seating / Restrooms', 'Meredam kelelahan tamu', 'Upgrade (Level 5)'],
    ['VIP Lounge (terkunci)', 'Bottle service Level 5', 'Kapan dibuka, harga'],
], ['24%', '40%', '36%']))
A('<h3>6.4 Challenge Flow: Minggu Pertama di Level 4</h3>')
A(fig('challenge', 10, 'Kurva intensitas minggu pertama: introduce → practice → escalate → climax'))
A(T(['Hari', 'Tahap', 'Tantangan baru', 'Skill dilatih'], [
    ['Day 1 (Senin)', 'Introduce', 'DJ pertama, 100 tamu, tanpa inspeksi', 'Membaca HUD, crowd match'],
    ['Day 2', 'Introduce', 'Security pertama, fight pertama (dijamin muncul)', 'Respons alert'],
    ['Day 3 (Rabu)', 'Practice', 'Rabu +15% tamu, stok terbatas', 'Forecast stok'],
    ['Day 4', 'Practice', 'Notifikasi izin minuman habis besok', 'Prioritas Energy'],
    ['<b>Day 5 (Jumat)</b>', '<b>Escalate</b>', '<b>Izin habis hari ini, Jumat +30%, inspeksi mungkin</b> ' + tag('DI PROTOTYPE'), 'Semua sistem bersamaan'],
    ['Day 6', 'Escalate', 'Obsidian promo besar (Hype −15), supplier telat', 'Respons kompetisi'],
    ['Day 7 (Sabtu)', 'Climax', 'Saturday Night Event: 180+ tamu, wajib izin keramaian', 'Goal: Rep ≥ 60, 0 pelanggaran'],
], ['16%', '12%', '44%', '28%']))
A('<h3>6.5 Pacing</h3>')
A('<p><b>Pacing sesi:</b> siang 2–3 menit (tenang) → malam ±6 menit (tegang, puncak 00:00–01:30) → report 1 menit (refleksi). <b>Pacing kampanye:</b> tiap level berlangsung 9–20 hari; minggu pertama di level baru selalu mengikuti pola introduce → climax (§6.4).</p>')
A(fig('pacing', 11, 'Hari yang dibutuhkan untuk mencapai Level 5. Nilai v0.1 mustahil dalam 60 hari; nilai v1.0 ±55 hari'))
A('<h3>6.6 Progression (v1.0)</h3>')
A(T(['Lv', 'Biaya naik', 'Syarat Rep', 'Target net/malam', 'Hari di level', 'Sumber pendapatan'], [
    ['1', 'Modal 10.000', '—', '±1.500*', '10', 'Per gelas'],
    ['2', '15.000', '15', '±4.000*', '9', 'Gelas + botol take-away'],
    ['3', '36.000', '30', '±7.000*', '16', 'Bar + open table'],
    ['4', '110.000', '50', '7.600–8.100 (simulasi)', '20', 'Cover + bar + table'],
    ['5', '160.000', '70', '±15.000*', 'sisa', 'Bottle service + event'],
], ['6%', '16%', '12%', '24%', '14%', '28%']))
A('<p class="muted">* Target desain untuk Level 1–3 dan 5 yang akan divalidasi pada functional prototype. Nilai Level 4 berasal dari simulasi prototype (§8.2). Revisi ini memperbaiki inkonsistensi v0.1 (biaya 50K/250K/1M/5M Coin) yang membutuhkan ±864 hari (§10).</p>')

# ---------------- 7. Prototype ----------------
A('<h2 class="pb"><span class="no">7</span>Conceptual Prototype</h2>')
A('<h3>7.1 Tujuan &amp; Bagian GDD yang Diprototipekan</h3>')
A(KV([
    ('Bagian kritis', 'Daily loop <b>Plan → Operate → Report</b> di Level 4, Day 5 (Jumat) “The Basement” (§6.4).'),
    ('Rules yang diuji', 'R1–R5, R6–R12 (sebagian), R15, R16; mechanics M1–M6.'),
    ('Pertanyaan desain', '(1) Apakah aturan bisa dipahami tanpa penjelasan lisan? (2) Apakah 5 CEO Energy memaksa trade-off? (3) Apakah alert malam bisa ditangani tepat waktu? (4) Apakah Night Report menjelaskan hasil?'),
    ('Bentuk', 'Prototype interaktif berbasis browser (HTML + JavaScript), UI dalam Bahasa Inggris. Simulasi dan bot playtest memakai kode sistem yang sama.'),
    ('Di luar cakupan', 'Level 1–3 dan 5, R17, upgrade level, save/load, art final, audio, Web3. Malam dipadatkan ±1 menit pada 1× (game penuh ±6 menit).'),
]))
A('<h3>7.2 Storyboard Interaksi (screenshot prototype)</h3>')
sb = [
    ('01_briefing', '1. Briefing', 'Tester memasukkan ID; 4 objective dan aturan Energy ditampilkan.'),
    ('03_office_promo', '2. Office · Promo', 'Instagram + Influencer dipasang; crowd mix House 71%; peringatan izin, DJ, security.'),
    ('04_office_talent_locked', '3. Office · Talent', 'Klik DJ terkunci → toast merah (aksi invalid dicatat).'),
    ('06_office_staff', '4. Office · Staff', 'Security 4, bartender 4; rasio lantai dan kapasitas bar terlihat.'),
    ('07_night_alert', '5. Night · Alert', 'Fight (ikon merah), stok menipis, inspektur datang; event feed real-time.'),
    ('08_night_resolved', '6. Night · Respons', 'Send Security menutup alert; feed mencatat “Security broke up the fight”.'),
]
A('<div class="sb">' + ''.join(f'<div class="cell"><img src="{SH}/{a}.png"><div class="t">{b}</div><div class="d">{c}</div></div>' for a, b, c in sb) + '</div>')
A('<div class="cap">Gambar 12. Storyboard interaksi prototype, langkah 1–6</div>')
A('<div class="fig" style="margin-top:10px"><img src="' + SH + '/09_report.png" style="width:78%;display:block;margin:0 auto"><div class="cap">Gambar 13. Langkah 7: Night Report dengan rincian uang, alasan, objective, dan pertanyaan playtest</div></div>')
A('<h3>7.3 Cara Demonstrasi (±3 menit)</h3>')
A('<ol><li>Buka prototype di browser, isi Tester ID, klik <b>Start the day</b>.</li><li>Tunjukkan tab Permits (izin habis), lalu Promo dan Talent: crowd mix berubah dan Crowd–DJ match naik.</li><li>Coba aksi tidak valid (DJ Orion) untuk menunjukkan feedback error.</li><li>Klik <b>Open Club</b>, gunakan 2×; tangani fight dan stok menipis lewat klik ikon di peta.</li><li>Tunjukkan Night Report: profit, alasan, objective; isi rating dan tampilkan log playtest.</li></ol>')

# ---------------- 8. Validation ----------------
A('<h2 class="pb"><span class="no">8</span>Validasi Awal: Simulasi &amp; Playtest</h2>')
A('<h3>8.1 Metode</h3>')
A(T(['Metode', 'Pelaksanaan', 'Tujuan'], [
    ['A. Simulasi bot (automated playtest)', 'Kode sistem prototype dijalankan headless untuk 5 strategi × 1.000 malam (seed 1000–1999). Strategi: Balanced, Matched, Risky, Safe, Novice (aksi acak dan respons lambat).', 'Menguji balancing dan rules secara kuantitatif.'],
    ['B. Walkthrough playtest pemain', 'Pemain di luar kelompok memainkan satu malam tanpa penjelasan lisan; prototype mencatat metrik otomatis; pemain mengisi 3 rating (1–5) dan komentar.', 'Menguji kejelasan aturan, UI, dan pengalaman.'],
], ['24%', '52%', '24%']))
A('<h3>8.2 Hasil Simulasi Bot (rata-rata per malam, n = 1.000 tiap strategi)</h3>')
keys = [('guests', 'Tamu masuk', 0), ('avgSat', 'Kepuasan rata-rata (%)', 1), ('profit', 'Profit (Coin)', 0), ('repDelta', 'Δ Reputation', 2), ('stockouts', 'Stok habis (kali)', 2),
        ('lostSales', 'Lost sales', 1), ('barBacklog', 'Pesanan tertunda di bar', 1), ('fights', 'Fight', 2), ('fightsUnresolved', 'Fight tak tertangani', 2),
        ('invalid', 'Aksi invalid', 2), ('violationNightRate', 'Malam dgn pelanggaran (%)', 1), ('lossRate', 'Malam rugi (%)', 1), ('allObjectivesRate', '4/4 objective (%)', 1)]
names = list(bot.keys())
rows = []
for k, lab, d in keys:
    rows.append([lab] + [fd(bot[n][k], d) if d else f(bot[n][k]) for n in names])
A(T(['Metrik'] + names, rows, ['28%'] + ['14.4%'] * 5, 'num'))
A(fig('botchart', 14, 'Tiga indikator utama per strategi (hitam = strategi yang memakai aturan dengan benar)'))
A('<h3>8.3 Temuan Simulasi</h3>')
nov, mat, risky, safe, bal = bot['Novice'], bot['Matched'], bot['Risky'], bot['Safe'], bot['Balanced']
A(T(['#', 'Temuan', 'Bukti', 'Bagian GDD terkait'], [
    ['S1', 'Profit tidak membedakan pemain terampil dan pemula; hanya Reputation yang membedakan.', f'Profit Novice {f(nov["profit"])} vs Matched {f(mat["profit"])}; ΔRep Novice {fd(nov["repDelta"], 2)} vs Matched +{fd(mat["repDelta"], 2)}.', '§3.3 formula order, §2.4 R11'],
    ['S2', 'Melanggar izin terlalu murah.', f'Risky melanggar di {fd(risky["violationNightRate"])}% malam, tetapi hanya {fd(risky["lossRate"])}% malam rugi; denda 5.000 = biaya izin.', '§2.4 R6, R16'],
    ['S3', 'Beban kognitif Level 4 tinggi untuk pemula.', f'Novice: {fd(nov["barBacklog"])} pesanan tertunda, stok habis {fd(nov["stockouts"], 2)}×, {fd(nov["fightsUnresolved"], 2)} fight tak tertangani, {fd(nov["invalid"], 2)} aksi invalid, hanya {fd(nov["allObjectivesRate"])}% malam 4/4 objective.', '§5.8 onboarding, §6.1'],
    ['S4', 'Crowd matching bekerja sesuai desain.', f'Matched (DJ cocok dengan channel) kepuasan {fd(mat["avgSat"])}% vs Balanced {fd(bal["avgSat"])}% dengan biaya serupa.', '§2.2 M2 (dipertahankan)'],
    ['S5', 'Strategi paling sukses memicu fight terbanyak.', f'Matched {fd(mat["fights"], 2)} fight/malam (crowd Premium minum whisky) vs Safe {fd(safe["fights"], 2)}.', '§2.4 R9, §3.4 drunk'],
    ['S6', 'Skala ekonomi v0.1 mustahil dalam 60 hari.', 'Dengan profit Level 4 ±8.000/malam, biaya 5.000.000 ke Level 5 butuh ±625 malam (Gambar 11).', '§6.6 (sudah direvisi)'],
], ['5%', '30%', '43%', '22%']))
A('<h3>8.4 Walkthrough Playtest Pemain</h3>')
A(T(['Indikator', 'Cara ukur (otomatis di prototype)', 'Target'], [
    ['I1 Keberhasilan tujuan', 'Objective selesai (0–4)', '≥ 3 dari 4'],
    ['I2 Waktu menyusun rencana', 'Detik dari Start sampai Open Club', '≤ 180 detik'],
    ['I3 Jumlah kesalahan', 'Aksi invalid (Energy/Coin kurang, item terkunci) + alasan', '≤ 2 per sesi'],
    ['I4 Respons alert', 'Alert terlewat dan rata-rata waktu respons (menit in-game)', '0 fight terlewat'],
    ['I5 Kejelasan aturan &amp; UI', 'Rating 1–5 dari pemain + jumlah klik Rules', 'Rata-rata ≥ 4'],
], ['26%', '50%', '24%']))
if PT:
    A('<p><b>Pelaksanaan:</b> ' + e(PT.get('note', '')) + '</p>')
    A(T(PT['headers'], PT['rows'], None, 'num'))
    A('<h3>8.5 Temuan Playtest Pemain</h3>')
    A(T(['#', 'Temuan', 'Bukti', 'Bagian GDD terkait'], PT['findings'], ['5%', '30%', '43%', '22%']))
else:
    A('<div class="box"><b>Status:</b> protokol dan alat ukur sudah siap di prototype (log otomatis + tombol <i>Copy all sessions</i>). Sesi walkthrough dengan pemain di luar kelompok dijalankan sebelum presentasi; hasilnya dibawakan saat demo dan dimasukkan ke revisi v1.1. Dokumen ini tidak mencantumkan angka playtest manusia yang belum dilakukan.</div>')
A('<h3>8.6 Dari Temuan ke Revisi GDD</h3>')
A('<p>Temuan S1–S6 menjadi dasar tabel isu di §9.2. Temuan S4 menguatkan keputusan desain crowd matching (§9.1). Temuan S6 sudah diperbaiki di v1.0 (§6.6).</p>')

# ---------------- 9. Justification ----------------
A('<h2 class="pb"><span class="no">9</span>Design Justification &amp; Rencana Revisi</h2>')
A('<h3>9.1 Keputusan Desain Utama</h3>')
A(T(['Keputusan', 'Prinsip game design', 'Target player', 'Referensi', 'Bukti validasi'], [
    ['<b>D1.</b> Hari dibagi fase siang (pause) dan malam (real-time)', 'Variasi intensitas &amp; pacing (tension–release)', 'Strategy + Challenge', 'Two Point Hospital (real-time), Game Dev Tycoon (keputusan berkala)', 'Prototype: alert malam tertangani oleh strategi yang merespons ≤1 tick (0 fight terlewat)'],
    ['<b>D2.</b> CEO Energy 5/hari', 'Meaningful choice: sumber daya langka memaksa trade-off', 'Strategy', 'Action point di game strategi', 'Skenario §2.9: renew izin bersaing dengan promo ketiga; Energy habis sebelum semua opsi dipakai'],
    ['<b>D3.</b> Crowd–DJ–Channel matching', 'Sistem saling terkait; keputusan punya interaksi', 'Design + Mastery', 'Game Dev Tycoon (topik–genre)', 'S4: kepuasan 78,7% (cocok) vs 64,0% (tidak fokus)'],
    ['<b>D4.</b> Compliance sebagai risiko, bukan hambatan wajib', 'Risk–reward; konsekuensi terlihat', 'Challenge', 'Papers, Please; kasus izin 2022', 'S2: risiko perlu diperberat (lihat isu #2)'],
    ['<b>D5.</b> Tangga 5 level dengan progressive disclosure', 'Kurva belajar bertahap; kurangi beban kognitif', 'Power + pemula', 'Game Dev Tycoon (garasi → kantor)', 'S3: pemula kewalahan bila semua sistem muncul sekaligus'],
    ['<b>D6.</b> Night Report yang menjelaskan sebab-akibat', 'Feedback jelas, mendukung mastery', 'Mastery', 'Management sim modern', 'Prototype menampilkan alasan untuk setiap kerugian'],
], ['21%', '21%', '13%', '20%', '25%']))
A('<h3>9.2 Tabel Isu – Bukti – Dampak – Usulan Perbaikan – Prioritas</h3>')
issues = [
    ['1', 'Skala ekonomi v0.1 tidak tercapai', 'S6, Gambar 11', 'Progression mustahil; pemain menyerah', 'Biaya level 15K/36K/110K/160K, syarat Rep 15/30/50/70 (sudah di v1.0)', '<b>P1</b> · selesai, uji ulang'],
    ['2', 'Pelanggaran izin terlalu murah', 'S2', 'Strategi curang dominan; tema tanggung jawab melemah', 'Denda izin minuman 15.000; venue disegel 1 malam pada pelanggaran ke-2; inspeksi 60% bila izin mati', '<b>P1</b>'],
    ['3', 'Profit tidak menghargai skill', 'S1', 'Pesan desain kabur; main asal tetap untung', 'Peluang order × (0,7 + 0,6 × kepuasan/100); Report menampilkan “Reputation = future guests”', '<b>P1</b>'],
    ['4', 'Beban kognitif Level 4 bagi pemula', 'S3', 'Objective gagal; frustrasi', 'Tab Stock menampilkan kebutuhan per minuman dari crowd mix; peringatan kapasitas bar; tutorial Level 1–3', '<b>P2</b>'],
    ['5', 'Fight meningkat pada strategi sukses', 'S5', 'Terasa dihukum karena berhasil', 'Forecast menampilkan risiko fight; drunk whisky 17 → 14; security pertama gratis di Level 4', '<b>P3</b>'],
    ['6', 'Durasi malam 6 menit belum diuji', 'Prototype memakai ±1 menit', 'Pacing bisa terlalu lambat', 'Uji 3, 4, 6 menit pada functional prototype; ukur retensi sesi', '<b>P2</b>'],
]
A(T(['#', 'Isu', 'Bukti', 'Dampak', 'Usulan perbaikan', 'Prioritas'], issues, ['4%', '17%', '12%', '20%', '33%', '14%']))
A('<h3>9.3 Parameter &amp; Metrik untuk Functional Prototype</h3>')
A(T(['Metrik', 'Parameter yang di-tuning', 'Target'], [
    ['Hari mencapai Level 5', 'Biaya level, harga minuman, cover', '50–58 hari'],
    ['Tingkat bangkrut 10 hari pertama', 'Modal awal, sewa Level 1', '&lt; 15% pemain'],
    ['Stok habis per malam (pemain median)', 'Stok awal, kebutuhan per segmen', '≤ 1'],
    ['Alert terlewat', 'Jendela respons (3 tick), frekuensi fight', '&lt; 20%'],
    ['Kepuasan rata-rata pemain kompeten', 'Bobot R4, penalti antre', '65–80%'],
    ['Malam dengan pelanggaran (pemain patuh)', 'Peluang inspeksi', '&lt; 2%'],
    ['Durasi satu hari', 'Panjang malam, kecepatan', '8–10 menit'],
    ['Rating kejelasan aturan', 'Onboarding, teks UI', '≥ 4 dari 5'],
], ['34%', '40%', '26%']))

# ---------------- 10. Risks ----------------
A('<h2 class="pb"><span class="no">10</span>Risiko &amp; Inkonsistensi</h2>')
A(T(['#', 'Risiko / inkonsistensi', 'Status', 'Penanganan'], [
    ['K1', 'Biaya level v0.1 (50K–5M) tidak sejalan dengan pendapatan per malam.', tag('DIPERBAIKI'), 'Tabel progression baru §6.6; diuji ulang di functional prototype.'],
    ['K2', 'Syarat Rep Level 4 (60) lebih tinggi dari Rep skenario Level 4 (55).', tag('DIPERBAIKI'), 'Syarat Rep diturunkan menjadi 50.'],
    ['K3', 'v0.1 menyebut Unity, tetapi prototype dan layer Web3 berbasis web.', tag('DIPERBAIKI'), 'Platform v1.0: browser (TypeScript + renderer 2D). Alasan: prototype langsung dapat dimainkan, integrasi wallet EVM native.'],
    ['K4', 'Durasi malam 6 menit (GDD) vs ±1 menit (prototype).', tag('PERLU DIUJI', True), 'Isu #6 §9.2.'],
    ['K5', 'Level representatif adalah Level 4, tetapi pemain mulai di Level 1.', tag('DIPERBAIKI'), 'Blockout Level 1 dan rencana onboarding bertahap (§6.2, §5.8).'],
    ['K6', 'R17 dan level 1–3, 5 belum diprototipekan.', tag('PERLU DIUJI', True), 'Masuk functional prototype setelah UTS.'],
    ['K7', 'Reward token dari hasil simulasi di sisi klien bisa dicurangi.', tag('PERLU DIUJI', True), 'Reward hanya dari server yang memvalidasi replay (seed + log aksi) (§11).'],
], ['5%', '42%', '16%', '37%']))

# ---------------- 11. Web3 ----------------
A('<h2><span class="no">11</span>Economy &amp; Web3 Layer (Opsional)</h2>')
A('<p>Ekonomi memakai dua mata uang. <b>Coin</b> (off-chain) untuk semua operasional. <b>$NYX</b> (on-chain, EVM, kandidat Monad) hanya untuk kepemilikan dan kosmetik. Core game lengkap tanpa wallet, sehingga layer ini tidak memengaruhi penilaian desain inti.</p>')
A(fig('tokenflow', 15, 'Token flow: Coin berputar di dalam game; $NYX masuk dari reward season terbatas atau pembelian crypto; keluar lewat burn 30% dan treasury 70%'))
A('<ul><li>Level dan Reputation <b>tidak bisa dibeli</b> (anti pay-to-win). Yang bisa dibeli: speed-up dan kosmetik.</li><li>Venue NFT tidak hangus saat bangkrut; tidak ada gacha atau loot box berbayar.</li><li>Kepatuhan regulasi aset kripto di Indonesia dikaji sebelum rilis.</li></ul>')

# ---------------- 12. Contribution & refs ----------------
A('<h2 class="pb"><span class="no">12</span>Kontribusi, Referensi, Aset &amp; Penggunaan AI</h2>')
A('<h3>12.1 Kontribusi Anggota</h3>')
A(T(['Anggota', 'Kontribusi GDD', 'Peran presentasi'], [
    ['Yeheskiel Yunus Tame (71220903)', 'Konsep, rules &amp; mechanics, system map, formula, ekonomi &amp; Web3, conceptual prototype, simulasi', 'Concept → mechanics → loop; demo prototype'],
    ['Gabriel Sachio Atmadjaja (71231052)', 'Gameplay outline, flowchart, UI/UX, wireframe, feedback design, control mapping', 'UI/UX dan alur layar'],
    ['Benedictus Karol Wojtyfa Putra Santoso (71231054)', 'Level design, blockout, challenge flow, pacing, narasi &amp; karakter, riset bisnis, koordinasi playtest', 'Level, narasi, hasil validasi &amp; revisi'],
], ['30%', '45%', '25%']))
A('<h3>12.2 Game Referensi</h3>')
A('<ul><li>Maxis. <i>SimCity</i> (1989–).</li><li>Two Point Studios. <i>Two Point Hospital</i> (2018).</li><li>Greenheart Games. <i>Game Dev Tycoon</i> (2012).</li><li>Lucas Pope. <i>Papers, Please</i> (2013).</li></ul>')
A('<h3>12.3 Referensi Riset &amp; Teori</h3>')
A('<ul class="ref">'
  '<li>Hunicke, R., LeBlanc, M., &amp; Zubek, R. (2004). MDA: A Formal Approach to Game Design and Game Research.</li>'
  '<li>Quantic Foundry. Gamer Motivation Model (Action, Social, Mastery, Achievement, Immersion, Creativity).</li>'
  '<li>Undang-Undang No. 1 Tahun 2022 tentang Hubungan Keuangan Pusat dan Daerah (pajak hiburan 40–75%); Klikpajak, “Pajak Hiburan”.</li>'
  '<li>Bisnis.com (28 Jun 2022). Kronologi pencabutan izin usaha 12 outlet Holywings di Jakarta.</li>'
  '<li>CNBC Indonesia (17 Sep 2023). Pendapatan per outlet grup nightlife; Holywings.com, artikel harga minuman dan konsep Helen’s Night Mart.</li>'
  '<li>What’s New Indonesia &amp; Jakarta100bars: panduan nightlife Yogyakarta (kapasitas, cover charge, hari ramai).</li>'
  '<li>Materi kuliah Desain Game IT9063 dan Game-Design-Document-Template.</li></ul>')
A('<h3>12.4 Sumber Aset</h3>')
A('<p>Semua diagram, wireframe, blockout, dan UI prototype dibuat sendiri. Font: IBM Plex Sans/Mono dan Big Shoulders Display (SIL Open Font License). Tidak ada gambar, logo, atau musik pihak ketiga. Nama tempat, karakter, dan brand di dalam game adalah fiksi.</p>')
A('<h3>12.5 Pernyataan Penggunaan AI Generatif</h3>')
A('<div class="box">Kelompok menggunakan <b>Claude (Anthropic)</b> sebagai asisten untuk: menyusun draf teks GDD dan slide, merapikan diagram/wireframe dalam format SVG, menulis kode conceptual prototype dan skrip simulasi bot, serta merangkum riset bisnis dari sumber di §12.3. Ide game, keputusan desain, pemilihan nama, dan validasi isi dilakukan dan dipertanggungjawabkan oleh anggota kelompok. Data simulasi di §8.2 dihasilkan oleh kode prototype dan dapat dijalankan ulang (seed 1000–1999).</div>')
A('<h3>12.6 Revision Notes (diisi saat design review)</h3>')
A(T(['#', 'Sumber', 'Masukan', 'Tindak lanjut / versi'], [['1', 'Dosen', '', ''], ['2', 'Kelas', '', ''], ['3', 'Playtest', '', '']], ['5%', '15%', '50%', '30%']))

doc = f'<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>NYXERON GDD v1.0</title><style>{css}</style></head><body>{"".join(H)}</body></html>'
open(DIST + '/gdd_v1.html', 'w').write(doc)
import weasyprint
weasyprint.HTML(DIST + '/gdd_v1.html').write_pdf(DIST + '/gdd_v1.pdf')
print('ok')
