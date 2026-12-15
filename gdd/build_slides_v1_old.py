# Slide deck (16:9) for NYXERON UTS presentation.
import json, os
from figs_v1 import F

import os
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = REPO
DIST = os.path.join(REPO, 'dist'); os.makedirs(DIST, exist_ok=True)
FONTDIR = os.environ.get('NYX_FONTS', os.path.join(REPO, 'fonts')) + '/'
SH = ROOT + '/prototype/shots'
FONTS = FONTDIR
bot = json.load(open(ROOT + '/prototype/data/bot.json'))
PT = json.load(open(ROOT + '/gdd/playtest.json')) if os.path.exists(ROOT + '/gdd/playtest.json') else None


def fd(x, d=1):
    return f'{x:.{d}f}'.replace('.', ',')


def f0(x):
    return f'{x:,.0f}'.replace(',', '.')


css = f"""
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-400-normal.ttf); font-weight: 400; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-500-normal.ttf); font-weight: 500; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-600-normal.ttf); font-weight: 600; }}
@font-face {{ font-family: Plex; src: url({FONTS}ibm-plex-sans-700-normal.ttf); font-weight: 700; }}
@font-face {{ font-family: PlexMono; src: url({FONTS}ibm-plex-mono-400-normal.ttf); }}
@font-face {{ font-family: Shoulders; src: url({FONTS}big-shoulders-display-800-normal.ttf); font-weight: 800; }}
@font-face {{ font-family: Shoulders; src: url({FONTS}big-shoulders-display-600-normal.ttf); font-weight: 600; }}
@page {{ size: 1280px 720px; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: Plex, 'DejaVu Sans', sans-serif; color: #ecebe8; }}
.s {{ width: 1280px; height: 720px; background: #0b0c0e; position: relative; padding: 52px 64px 60px; page-break-after: always; overflow: hidden; }}
.kick {{ font-size: 13px; letter-spacing: .16em; text-transform: uppercase; color: #e8c27a; font-weight: 600; }}
h1 {{ font-family: Shoulders; font-weight: 800; font-size: 50px; text-transform: uppercase; letter-spacing: .02em; margin: 4px 0 22px; line-height: 1; }}
.foot {{ position: absolute; left: 64px; right: 64px; bottom: 22px; display: flex; justify-content: space-between; font-size: 11.5px; color: #6f747d; letter-spacing: .06em; }}
.cols {{ display: flex; gap: 28px; }} .cols > div {{ flex: 1; min-width: 0; }}
.card {{ background: #141518; border: 1px solid #2a2d33; border-radius: 10px; padding: 16px 18px; }}
.white {{ background: #fff; border-radius: 10px; padding: 12px; }}
.big {{ font-family: Shoulders; font-weight: 800; font-size: 46px; line-height: 1; color: #fff; }}
.lab {{ font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: #8d9098; }}
p, li {{ font-size: 18px; line-height: 1.45; color: #d9d8d4; }}
ul {{ margin: 0; padding-left: 22px; }} li {{ margin: 5px 0; }}
.sm {{ font-size: 15px; }} .xs {{ font-size: 13px; color: #8d9098; }}
table {{ width: 100%; border-collapse: collapse; }}
th {{ text-align: left; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #8d9098; font-weight: 600; padding: 7px 8px; border-bottom: 1px solid #3a3e45; }}
td {{ font-size: 15px; padding: 8px; border-bottom: 1px solid #22252a; vertical-align: top; color: #d9d8d4; }}
.pill {{ display: inline-block; font-size: 12px; padding: 2px 9px; border-radius: 99px; border: 1px solid #e8c27a; color: #e8c27a; font-weight: 600; }}
.pill.w {{ border-color: #ecebe8; color: #ecebe8; }}
.accent {{ color: #e8c27a; }}
.quote {{ font-size: 24px; line-height: 1.35; color: #fff; border-left: 3px solid #e8c27a; padding-left: 18px; }}
.chips {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }}
.chip {{ background: #141518; border: 1px solid #2a2d33; border-radius: 10px; padding: 14px 16px; }}
.chip b {{ display: block; font-size: 17px; color: #fff; margin-bottom: 4px; }}
.chip .r {{ font-family: PlexMono; font-size: 12.5px; color: #e8c27a; margin-top: 6px; }}
.chip span {{ font-size: 14.5px; color: #c9c8c4; line-height: 1.4; }}
.shot {{ border: 1px solid #2a2d33; border-radius: 8px; width: 100%; display: block; }}
.step {{ display: flex; gap: 12px; align-items: stretch; }}
.step .lv {{ flex: 1; background: #141518; border: 1px solid #2a2d33; border-radius: 10px; padding: 12px 14px; }}
.step .lv.on {{ border-color: #e8c27a; box-shadow: 0 0 0 1px #e8c27a, 0 0 24px rgba(232,194,122,.18); }}
.step .n {{ font-family: Shoulders; font-weight: 800; font-size: 30px; color: #e8c27a; line-height: 1; }}
"""


def foot(n):
    return f'<div class="foot"><span>NYXERON · KELOMPOK EMPUY · UTS DESAIN GAME IT9063</span><span>{n} / 15</span></div>'


S = []
# 1 Cover
S.append(f"""<div class="s" style="display:flex;flex-direction:column;justify-content:space-between">
<div class="kick">UTS Desain Game IT9063 · GDD v1.0 · Rabu, 21 Oktober 2026</div>
<div><div style="font-family:Shoulders;font-weight:800;font-size:150px;letter-spacing:.12em;line-height:.9;color:#fff">NYXERON</div>
<div style="font-size:30px;margin-top:10px;color:#d9d8d4">Nightlife Empire · business simulation</div>
<p style="max-width:760px;margin-top:18px">Dari segelas minuman eceran sampai venue premium. Siang kamu merencanakan, malam kamu bertahan.</p></div>
<div class="cols" style="align-items:flex-end"><div><div class="lab">Kelompok Empuy</div>
<p class="sm" style="margin:6px 0 0">Yeheskiel Yunus Tame · 71220903<br>Gabriel Sachio Atmadjaja · 71231052<br>Benedictus Karol Wojtyfa Putra Santoso · 71231054</p></div>
<div style="text-align:right" class="xs">Dosen: Matahari Bhakti Nendya, S.Kom., M.T.</div></div></div>""")

# 2 Snapshot
S.append(f"""<div class="s"><div class="kick">Game snapshot</div><h1>CEO nightlife di Veltra City</h1>
<div class="cols"><div style="flex:.9">
<div class="quote">“Siang kamu merencanakan, malam kamu bertahan, pagi kamu melihat akibatnya.”</div>
<table style="margin-top:22px"><tbody>
<tr><td class="lab" style="width:34%">Genre</td><td>Management sim · business tycoon</td></tr>
<tr><td class="lab">Platform</td><td>PC browser · mouse + keyboard</td></tr>
<tr><td class="lab">Bahasa game</td><td>English (target global)</td></tr>
<tr><td class="lab">Tujuan</td><td>Level 5 + Reputation ≥ 80 sebelum Day 60</td></tr>
<tr><td class="lab">Sesi</td><td>±8–10 menit per hari in-game</td></tr></tbody></table></div>
<div style="flex:1.1"><img class="shot" src="{SH}/03_office_promo.png"><p class="xs" style="margin-top:6px">Prototype: Office, fase siang (Level 4, Jumat)</p></div></div>{foot(2)}</div>""")

# 3 Target player
S.append(f"""<div class="s"><div class="kick">Target player &amp; intended experience</div><h1>Untuk siapa, dan rasa apa yang dikejar</h1>
<div class="cols"><div style="flex:.8"><div class="card">
<div class="lab">Persona utama</div><div class="big" style="margin:6px 0 10px">RAKA, 21</div>
<ul class="sm"><li>Main Two Point Hospital, Game Dev Tycoon</li><li>30–60 menit di PC, malam hari</li><li>Ingin keputusan yang berarti dan hasil yang bisa dijelaskan</li><li>Benci micromanagement dan pay-to-win</li></ul></div></div>
<div><table><thead><tr><th>Motivasi</th><th>Elemen genre</th><th>Experience (MDA)</th></tr></thead><tbody>
<tr><td><b>Strategy</b></td><td>5 CEO Energy per hari</td><td>Challenge: merasa cerdas</td></tr>
<tr><td><b>Challenge</b></td><td>Alert malam berbatas waktu</td><td>Tegang, lalu lega</td></tr>
<tr><td><b>Power</b></td><td>5 level, booth → venue</td><td>Fantasy: naik kelas</td></tr>
<tr><td><b>Design</b></td><td>Genre DJ, channel promo</td><td>Expression: klub milik saya</td></tr>
<tr><td><b>Mastery</b></td><td>Night Report sebab-akibat</td><td>Discovery: paham sistem</td></tr></tbody></table>
<p class="sm" style="margin-top:14px"><span class="accent">Masalah yang dijawab:</span> tycoon jarang menampilkan kendala bisnis nyata (pajak, izin), dan sim sering terlalu datar (semua pause) atau kacau (semua real-time).</p></div></div>{foot(3)}</div>""")

# 4 References
S.append(f"""<div class="s"><div class="kick">Referensi → keputusan desain</div><h1>Belajar dari 4 game, beda di 3 hal</h1>
<table><thead><tr><th style="width:26%">Game referensi</th><th style="width:37%">Yang dipelajari</th><th>Keputusan NYXERON</th></tr></thead><tbody>
<tr><td><b>SimCity</b></td><td>Sistem saling memengaruhi</td><td>System map, Guest AI sebagai pusat</td></tr>
<tr><td><b>Two Point Hospital</b></td><td>Atur kebijakan staf, bukan gerakan</td><td>Anti-micromanagement: staf lewat jumlah &amp; rasio</td></tr>
<tr><td><b>Game Dev Tycoon</b></td><td>Kombinasi topik–genre; garasi → kantor</td><td>Crowd–DJ matching; tangga booth → venue</td></tr>
<tr><td><b>Papers, Please</b></td><td>Kepatuhan di bawah tekanan waktu</td><td>Izin, ID check, inspeksi mendadak</td></tr></tbody></table>
<div class="chips" style="margin-top:22px">
<div class="chip"><b>Plan → Operate → Report</b><span>Tenang, tegang, refleksi setiap hari.</span></div>
<div class="chip"><b>Riset bisnis nyata</b><span>Pajak hiburan 40%, jenis izin minuman, kasus pencabutan izin 2022.</span></div>
<div class="chip"><b>Report yang menjelaskan</b><span>Setiap kerugian punya alasan yang bisa dipelajari.</span></div></div>{foot(4)}</div>""")

# 5 Mechanics
S.append(f"""<div class="s"><div class="kick">Core mechanics &amp; rules</div><h1>6 mechanics, 19 rules</h1>
<div class="chips">
<div class="chip"><b>M1 Stock &amp; Supply</b><span>Stok habis real-time. Express +40% tiba malam ini; emergency 2×.</span><div class="r">R1 · R2</div></div>
<div class="chip"><b>M2 Crowd Building</b><span>Channel promo menentukan siapa yang datang; DJ harus cocok selera.</span><div class="r">R3 · R4 · R5</div></div>
<div class="chip"><b>M3 Night Operations</b><span>1 security di pintu; rasio &gt;1:40 → fight 3×; respons ≤15 menit.</span><div class="r">R8 · R9 · R10</div></div>
<div class="chip"><b>M4 Compliance &amp; Tax</b><span>Inspeksi 15% (40% bila izin mati); pajak hiburan 40%.</span><div class="r">R6 · R7 · R15 · R16</div></div>
<div class="chip"><b>M5 Reputation</b><span>Kepuasan ≥70% → Rep +3..+8; Coin + Rep membuka level.</span><div class="r">R11 · R18</div></div>
<div class="chip"><b>M6 CEO Energy</b><span>5 aksi strategis per hari; 1 CEO Call per malam.</span><div class="r">R12</div></div></div>
<div class="cols" style="margin-top:20px"><div class="card"><div class="lab">Contoh rule</div><p class="sm" style="margin:6px 0 0"><b>WHEN</b> tamu memesan · <b>IF</b> stok = 0 · <b>THEN</b> kepuasan −10, lost sale, alert merah</p></div>
<div class="card"><div class="lab">Menang / kalah</div><p class="sm" style="margin:6px 0 0">Menang: Level 5 + Rep ≥ 80 (Day ≤ 60). Kalah: Coin &lt; 0 tiga hari, 3 pelanggaran, atau Rep 0.</p></div></div>{foot(5)}</div>""")

# 6 Loop
S.append(f"""<div class="s"><div class="kick">Gameplay loop</div><h1>Tiga lapis loop</h1>
<div class="white">{F['loop3']}</div>
<div class="cols" style="margin-top:18px"><p class="sm"><span class="accent">Micro:</span> setiap 5 menit malam pemain membaca HUD lalu merespons alert.</p>
<p class="sm"><span class="accent">Daily:</span> keputusan siang langsung diuji malam itu dan dijelaskan di Report.</p>
<p class="sm"><span class="accent">Meta:</span> Coin + Rep membuka level; sistem baru muncul bertahap.</p></div>{foot(6)}</div>""")

# 7 Narrative
S.append(f"""<div class="s"><div class="kick">Narrative &amp; world</div><h1>Lima babak, lima distrik Veltra City</h1>
<div class="step">
<div class="lv"><div class="n">1</div><b>One Cup at a Time</b><p class="xs">Old Market · booth</p></div>
<div class="lv"><div class="n">2</div><b>Shopfront</b><p class="xs">Canal Row · drink shop</p></div>
<div class="lv"><div class="n">3</div><b>Live on Lumen</b><p class="xs">Lumen St. · bar &amp; band</p></div>
<div class="lv on"><div class="n">4</div><b>Underground</b><p class="xs">Southside · The Basement</p></div>
<div class="lv"><div class="n">5</div><b>Skyline</b><p class="xs">Skyline Bay · premium</p></div></div>
<div class="cols" style="margin-top:22px"><div><table><thead><tr><th>Karakter</th><th>Fungsi</th></tr></thead><tbody>
<tr><td><b>Mara Quinn</b></td><td>Ops manager, tutorial, briefing pagi</td></tr>
<tr><td><b>Dante Rook</b></td><td>Rival Obsidian Group; gaya main “Risky”</td></tr>
<tr><td><b>Inspector Lena Hale</b></td><td>Inspeksi; menjelaskan aturan</td></tr>
<tr><td><b>DJ Kalu · Sol · Rhea · Orion</b></td><td>Talent dengan genre berbeda</td></tr></tbody></table></div>
<div><p class="sm">Cerita adalah <b>bingkai motivasi</b>, bukan sinematik: briefing 2–3 kalimat, event card saat naik level, review tamu di Report.</p>
<p class="sm"><span class="accent">Night Ordinance</span> kota Veltra (izin, kapasitas, cek usia, pajak 40%) membuat compliance terasa masuk akal di dalam dunia game.</p></div></div>{foot(7)}</div>""")

# 8 UI/UX
S.append(f"""<div class="s"><div class="kick">UI/UX</div><h1>Prediksi sebelum keputusan</h1>
<div class="cols"><div style="flex:1.35"><div class="white">{F['hud']}</div></div>
<div><ul class="sm"><li><b>Summary dulu:</b> 7 stat inti di top bar.</li><li><b>Forecast:</b> expected guests, crowd mix, Crowd–DJ match sebelum Open Club.</li>
<li><b>Peringatan sebelum hukuman:</b> izin, rasio security, DJ kosong.</li><li><b>Error menjelaskan solusi:</b> “DJ Orion requires Level 5”.</li>
<li><b>Kontrol:</b> Space pause · 1/2/3 speed · Q CEO Call · Esc rules.</li></ul></div></div>{foot(8)}</div>""")

# 9 Level design
S.append(f"""<div class="s"><div class="kick">Level design</div><h1>The Basement &amp; Drink Booth</h1>
<div class="cols"><div style="flex:1.25"><div class="white">{F['blockout4']}</div><p class="xs" style="margin-top:6px">Level 4 (190 tamu): Start di entrance, hazard di dance floor dan bar, goal di DJ booth.</p></div>
<div><div class="white">{F['blockout1']}</div><p class="xs" style="margin-top:6px">Level 1: hanya stok dan harga aktif (progressive disclosure).</p></div></div>{foot(9)}</div>""")

# 10 Challenge & progression
S.append(f"""<div class="s"><div class="kick">Challenge &amp; progression</div><h1>Ekonomi v0.1 tidak bisa dimenangkan</h1>
<div class="cols"><div style="flex:1.3"><div class="white">{F['pacing']}</div>
<p class="sm" style="margin-top:12px">Dengan profit Level 4 ±8.000/malam (simulasi), biaya v0.1 butuh <b class="accent">864 hari</b>. Biaya v1.0: <b>15K · 36K · 110K · 160K</b>, syarat Rep <b>15 · 30 · 50 · 70</b> → ±55 hari.</p></div>
<div><div class="lab">Minggu pertama di Level 4</div><table><tbody>
<tr><td>Day 1–2</td><td>Introduce: DJ &amp; security pertama</td></tr>
<tr><td>Day 3–4</td><td>Practice: Rabu +15%, izin hampir habis</td></tr>
<tr><td><b>Day 5</b></td><td><b>Escalate: Jumat +30%, izin habis</b> <span class="pill">prototype</span></td></tr>
<tr><td>Day 6</td><td>Rival promo, supplier telat</td></tr>
<tr><td>Day 7</td><td>Climax: Saturday Night Event 180+</td></tr></tbody></table></div></div>{foot(10)}</div>""")

# 11 Prototype
S.append(f"""<div class="s"><div class="kick">Conceptual prototype · demo</div><h1>Satu malam Jumat di The Basement</h1>
<div class="cols" style="gap:14px"><div><img class="shot" src="{SH}/04_office_talent_locked.png"><p class="xs">1 · Plan: promo, DJ, stok, izin, staf</p></div>
<div><img class="shot" src="{SH}/07_night_alert.png"><p class="xs">2 · Operate: fight, stok menipis, inspektur</p></div>
<div><img class="shot" src="{SH}/09_report.png" style="height:205px;object-fit:cover;object-position:top"><p class="xs">3 · Report: uang, alasan, objective</p></div></div>
<div class="cols" style="margin-top:14px"><div class="card"><div class="lab">Yang diuji</div><p class="sm" style="margin:6px 0 0">Daily loop Plan → Operate → Report · rules R1–R12, R15, R16 · mechanics M1–M6</p></div>
<div class="card"><div class="lab">Bentuk</div><p class="sm" style="margin:6px 0 0">Browser (HTML + JS), UI English, log playtest otomatis. Malam ±1 menit di 1×.</p></div></div>{foot(11)}</div>""")

# 12 Validation
nov, mat, risky = bot['Novice'], bot['Matched'], bot['Risky']
pt_block = ''
if PT:
    pt_block = f'<div class="card" style="margin-top:12px"><div class="lab">Playtest pemain</div><p class="sm" style="margin:6px 0 0">{PT["slide"]}</p></div>'
else:
    pt_block = '<div class="card" style="margin-top:12px"><div class="lab">Playtest pemain</div><p class="sm" style="margin:6px 0 0">Indikator: objective selesai, waktu rencana, aksi invalid, alert terlewat, rating kejelasan 1–5. Dicatat otomatis oleh prototype.</p></div>'
S.append(f"""<div class="s"><div class="kick">Validasi awal</div><h1>5.000 malam disimulasikan</h1>
<div class="cols"><div style="flex:1.35"><div class="white">{F['botchart']}</div>
<p class="xs" style="margin-top:6px">5 strategi bot × 1.000 malam, memakai kode sistem yang sama dengan prototype.</p></div>
<div><table><tbody>
<tr><td>Kepuasan, DJ cocok vs tidak fokus</td><td class="accent"><b>{fd(mat['avgSat'])}% vs {fd(bot['Balanced']['avgSat'])}%</b></td></tr>
<tr><td>Risky: malam dengan pelanggaran</td><td class="accent"><b>{fd(risky['violationNightRate'])}%</b></td></tr>
<tr><td>Profit Novice vs Matched</td><td class="accent"><b>{f0(nov['profit'])} vs {f0(mat['profit'])}</b></td></tr>
<tr><td>Novice: objective 4/4</td><td class="accent"><b>{fd(nov['allObjectivesRate'])}%</b></td></tr></tbody></table>{pt_block}</div></div>{foot(12)}</div>""")

# 13 Findings -> revisions
S.append(f"""<div class="s"><div class="kick">Temuan → revisi</div><h1>Apa yang kami ubah</h1>
<table><thead><tr><th style="width:24%">Isu</th><th style="width:26%">Bukti</th><th>Usulan perbaikan</th><th style="width:9%">Prioritas</th></tr></thead><tbody>
<tr><td><b>Ekonomi v0.1 mustahil</b></td><td>864 hari ke Level 5</td><td>Biaya &amp; syarat Rep baru (sudah di v1.0)</td><td><span class="pill">P1</span></td></tr>
<tr><td><b>Melanggar izin terlalu murah</b></td><td>Risky melanggar {fd(risky['violationNightRate'])}% malam</td><td>Denda 15.000, segel 1 malam di pelanggaran ke-2, inspeksi 60%</td><td><span class="pill">P1</span></td></tr>
<tr><td><b>Profit tidak menghargai skill</b></td><td>Novice {f0(nov['profit'])} &gt; Matched {f0(mat['profit'])}</td><td>Kepuasan memengaruhi belanja tamu</td><td><span class="pill">P1</span></td></tr>
<tr><td><b>Level 4 berat bagi pemula</b></td><td>Novice: bar tertunda {fd(nov['barBacklog'])}, {fd(nov['fightsUnresolved'], 2)} fight terlewat</td><td>Forecast stok per minuman, peringatan bar, tutorial Level 1–3</td><td><span class="pill w">P2</span></td></tr>
<tr><td><b>Durasi malam belum teruji</b></td><td>Prototype ±1 menit</td><td>Uji 3 / 4 / 6 menit di functional prototype</td><td><span class="pill w">P2</span></td></tr></tbody></table>{foot(13)}</div>""")

# 14 Justification
S.append(f"""<div class="s"><div class="kick">Design justification</div><h1>Tiga keputusan yang kami pertahankan</h1>
<div class="chips">
<div class="chip"><b>Siang pause, malam real-time</b><span>Prinsip tension–release. Strategy + Challenge sekaligus. Referensi: Two Point Hospital, Game Dev Tycoon.</span><div class="r">Bukti: alert tertangani bila respons ≤ 5 menit in-game</div></div>
<div class="chip"><b>Crowd–DJ–Channel matching</b><span>Sistem yang saling terkait memberi keputusan yang bermakna. Referensi: Game Dev Tycoon.</span><div class="r">Bukti: kepuasan {fd(mat['avgSat'])}% vs {fd(bot['Balanced']['avgSat'])}%</div></div>
<div class="chip"><b>Tangga 5 level</b><span>Progressive disclosure menurunkan beban kognitif pemula; memberi rasa naik kelas.</span><div class="r">Bukti: pemula kewalahan di Level 4 ({fd(nov['allObjectivesRate'])}% 4/4)</div></div></div>
<p class="sm" style="margin-top:24px">Semua keputusan dirumuskan sebagai hipotesis yang punya metrik. Contoh target functional prototype: <b>50–58 hari</b> ke Level 5, <b>&lt;20%</b> alert terlewat, rating kejelasan aturan <b>≥ 4/5</b>.</p>{foot(14)}</div>""")

# 15 Team & next
S.append(f"""<div class="s"><div class="kick">Tim &amp; langkah berikutnya</div><h1>Terima kasih · Q&amp;A</h1>
<div class="cols"><div><table><thead><tr><th>Anggota</th><th>Kontribusi</th></tr></thead><tbody>
<tr><td><b>Yeheskiel</b><br><span class="xs">71220903</span></td><td>Konsep, rules &amp; mechanics, sistem &amp; formula, ekonomi, prototype &amp; simulasi</td></tr>
<tr><td><b>Gabriel</b><br><span class="xs">71231052</span></td><td>Gameplay flow, UI/UX, wireframe, feedback, control mapping</td></tr>
<tr><td><b>Benedictus</b><br><span class="xs">71231054</span></td><td>Level, challenge flow, pacing, narasi &amp; karakter, riset, playtest</td></tr></tbody></table></div>
<div><div class="lab">Menuju UAS</div><ul class="sm" style="margin-top:8px"><li>Functional prototype Level 1 → Level 4 (web, TypeScript)</li><li>Terapkan revisi P1, lalu ulangi playtest dan simulasi</li><li>Uji durasi malam dan onboarding</li><li>Layer Web3 tetap opsional, setelah core game stabil</li></ul>
<p class="xs" style="margin-top:14px">Bantuan AI generatif (Claude) dipakai untuk draf dokumen, diagram, dan kode prototype; dirinci di GDD §12.5.</p></div></div>{foot(15)}</div>""")

doc = f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{css}</style></head><body>{"".join(S)}</body></html>'
open(DIST + '/slides.html', 'w').write(doc)
import weasyprint
weasyprint.HTML(DIST + '/slides.html').write_pdf(DIST + '/slides.pdf')
print('ok', len(S))
