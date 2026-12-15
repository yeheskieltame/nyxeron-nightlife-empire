# Pitch deck v2: flat colour fields, giant condensed type, minimal copy (direction from user's references).
import json, os
from figs_v1 import F

import os
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = REPO
DIST = os.path.join(REPO, 'dist'); os.makedirs(DIST, exist_ok=True)
FONTDIR = os.environ.get('NYX_FONTS', os.path.join(REPO, 'fonts')) + '/'
SH = 'file://' + ROOT + '/prototype/shots'
FT = 'file://' + FONTDIR
bot = json.load(open(ROOT + '/prototype/data/bot.json'))
nov, mat, risky, bal = bot['Novice'], bot['Matched'], bot['Risky'], bot['Balanced']


def fd(x, d=1):
    return f'{x:.{d}f}'.replace('.', ',')


def f0(x):
    return f'{x:,.0f}'.replace(',', '.')


css = f"""
@font-face {{ font-family: Anton; src: url({FT}anton-400-normal.ttf); }}
@font-face {{ font-family: Nunito; src: url({FT}nunito-400-normal.ttf); font-weight: 400; }}
@font-face {{ font-family: Nunito; src: url({FT}nunito-600-normal.ttf); font-weight: 600; }}
@font-face {{ font-family: Nunito; src: url({FT}nunito-700-normal.ttf); font-weight: 700; }}
@font-face {{ font-family: Nunito; src: url({FT}nunito-800-normal.ttf); font-weight: 800; }}
:root {{
  --violet: #7f72ee; --teal: #4a95b5; --ink: #16141f; --coral: #e8604c; --paper: #f4f2ee;
  --white: #ffffff; --soft: rgba(255,255,255,.72); --line: rgba(255,255,255,.28);
}}
@page {{ size: 1280px 720px; margin: 0; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ font-family: Nunito, sans-serif; color: var(--white); }}
.s {{ width: 1280px; height: 720px; position: relative; overflow: hidden; page-break-after: always; padding: 56px 88px; }}
.violet {{ background: var(--violet); }} .teal {{ background: var(--teal); }} .ink {{ background: var(--ink); }} .coral {{ background: var(--coral); }}
.mega {{ font-family: Anton, Impact, sans-serif; text-transform: uppercase; line-height: .86; letter-spacing: -.005em; }}
.kick {{ font-weight: 700; font-size: 13px; letter-spacing: .22em; text-transform: uppercase; color: var(--soft); }}
.body {{ font-size: 21px; line-height: 1.45; color: var(--white); }}
.small {{ font-size: 15px; line-height: 1.45; color: var(--soft); }}
.list {{ display: grid; grid-template-columns: 1fr 1fr; column-gap: 56px; }}
.list.one {{ grid-template-columns: 1fr; }}
.item {{ display: flex; gap: 20px; align-items: baseline; border-top: 1px solid var(--line); padding: 16px 0 18px; }}
.item .n {{ font-family: Anton; font-size: 30px; color: rgba(255,255,255,.55); min-width: 22px; }}
.item .t {{ font-size: 19px; line-height: 1.4; font-weight: 600; }}
.item .t span {{ font-weight: 400; color: var(--soft); }}
.pill {{ display: inline-flex; align-items: center; gap: 12px; background: var(--white); color: var(--ink); font-weight: 800; letter-spacing: .1em; font-size: 15px;
  padding: 16px 28px; border-radius: 16px; box-shadow: 0 5px 0 rgba(0,0,0,.28); text-transform: uppercase; }}
.top {{ position: absolute; top: 34px; left: 88px; right: 88px; display: flex; justify-content: space-between; align-items: center; }}
.logo {{ display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 15px; }}
.pg {{ font-family: Anton; font-size: 18px; color: rgba(255,255,255,.55); letter-spacing: .04em; }}
.shot {{ border-radius: 14px; box-shadow: 0 22px 50px rgba(0,0,0,.38); display: block; }}
.tag {{ font-family: Anton; font-size: 15px; letter-spacing: .06em; padding: 3px 10px; border: 1.5px solid currentColor; border-radius: 99px; margin-left: 10px; vertical-align: 3px; }}
"""

LOGO = ('<svg width="28" height="28" viewBox="0 0 28 28"><rect x="1.5" y="1.5" width="25" height="25" rx="7" fill="none" stroke="#fff" stroke-width="3"/>'
        '<path d="M9 20 V8 L19 20 V8" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>')


def top(n):
    return f'<div class="top"><div class="logo">{LOGO}NYXERON</div><div class="pg">{n:02d} / 15</div></div>'


def items(rows, one=False):
    return f'<div class="list{" one" if one else ""}">' + ''.join(f'<div class="item"><div class="n">{i + 1}</div><div class="t">{r}</div></div>' for i, r in enumerate(rows)) + '</div>'


S = []

# 1 COVER
S.append(f"""<section class="s ink">
<div class="top"><div class="logo">{LOGO}NYXERON</div><div class="pill" style="padding:12px 22px;font-size:13px">UTS · DESAIN GAME IT9063</div></div>
<div class="mega" style="position:absolute;left:58px;top:118px;font-size:318px;color:#fff">NYXERON</div>
<img class="shot" src="{SH}/07_night_alert.png" style="position:absolute;width:640px;left:560px;top:330px;transform:rotate(-4deg)">
<div style="position:absolute;left:88px;bottom:72px;width:430px">
<div class="mega" style="font-size:44px">Nightlife Empire</div>
<p class="small" style="margin-top:10px">Business simulation. Bangun usaha dari booth minuman eceran sampai venue premium.</p>
<p class="small" style="margin-top:18px;color:#fff;font-weight:700">Kelompok Empuy</p>
<p class="small">Yeheskiel Yunus Tame 71220903 · Gabriel Sachio Atmadjaja 71231052 · Benedictus Karol Wojtyfa Putra Santoso 71231054</p></div>
</section>""")

# 2 SNAPSHOT
S.append(f"""<section class="s violet">{top(2)}
<div class="kick" style="margin-top:70px">Game snapshot</div>
<div class="mega" style="font-size:150px;margin-top:14px">Siang rencana.<br>Malam bertahan.</div>
<div style="margin-top:34px">{items(['Management sim · business tycoon <span>untuk PC (browser)</span>', 'Tujuan: <span>Level 5 dan Reputation 80 sebelum Day 60</span>',
     'Bahasa game English <span>karena target pemain global</span>', 'Satu hari in-game <span>±8–10 menit: rencana, malam, laporan</span>'])}</div>
</section>""")

# 3 TARGET PLAYER
S.append(f"""<section class="s teal">{top(3)}
<div style="display:flex;gap:70px;margin-top:70px">
<div style="width:470px"><div class="kick">Target player</div>
<div class="mega" style="font-size:190px;margin-top:12px">Raka,<br>21.</div>
<p class="body" style="margin-top:22px">Main Two Point Hospital dan Game Dev Tycoon. Mau keputusan yang berarti. Benci micromanagement.</p></div>
<div style="flex:1;padding-top:34px"><div class="kick" style="margin-bottom:12px">Motivasi → pengalaman</div>
{items(['Strategy <span>→ merasa cerdas memilih 5 aksi per hari</span>', 'Challenge <span>→ tegang saat alert malam, lega saat beres</span>',
         'Power <span>→ naik kelas dari booth ke venue premium</span>', 'Mastery <span>→ paham sebab-akibat lewat Night Report</span>'], True)}</div></div>
</section>""")

# 4 REFERENCES
refs = [('SimCity', 'Semua sistem saling memengaruhi'), ('Two Point Hospital', 'Atur kebijakan staf, bukan gerakannya'),
        ('Game Dev Tycoon', 'Cocokkan genre dengan selera crowd'), ('Papers, Please', 'Patuhi aturan di bawah tekanan')]
rows = ''.join(f'<div style="display:flex;align-items:baseline;justify-content:space-between;border-top:1px solid var(--line);padding:10px 0 12px">'
               f'<div class="mega" style="font-size:78px">{a}</div><div class="body" style="color:var(--soft);text-align:right;width:420px">{b}</div></div>' for a, b in refs)
S.append(f"""<section class="s ink">{top(4)}<div class="kick" style="margin-top:58px;margin-bottom:16px">Referensi → keputusan desain</div>{rows}</section>""")

# 5 MECHANICS
S.append(f"""<section class="s coral">{top(5)}
<div class="kick" style="margin-top:62px">Core mechanics</div>
<div class="mega" style="font-size:170px;margin-top:10px">6 mekanik.<br>19 rules.</div>
<div style="margin-top:28px">{items(['Stock &amp; Supply <span>stok habis real-time</span>', 'Crowd Building <span>promo menentukan siapa yang datang</span>',
     'Night Operations <span>fight harus ditangani ≤ 15 menit</span>', 'Compliance &amp; Tax <span>izin, inspeksi, pajak 40%</span>',
     'Reputation <span>kepuasan ≥ 70% membuka level</span>', 'CEO Energy <span>cuma 5 aksi strategis per hari</span>'])}</div>
</section>""")

# 6 LOOP
cols = [('Plan', 'Siang · Office', 'Order stok, booking DJ, promo, izin, staf. Waktu berhenti.'),
        ('Operate', 'Malam · Venue', 'Tamu datang real-time. Tangani fight, stok habis, inspektur.'),
        ('Report', 'Pagi · Night Report', 'Uang, Reputation, dan alasan di balik setiap angka.')]
S.append(f"""<section class="s violet">{top(6)}
<div class="kick" style="margin-top:62px">Core gameplay loop</div>
<div style="display:flex;gap:40px;margin-top:34px">""" + ''.join(
    f'<div style="flex:1"><div class="mega" style="font-size:118px">{a}{" →" if i < 2 else ""}</div><div class="kick" style="margin-top:22px;color:#fff">{b}</div>'
    f'<p class="body" style="margin-top:8px;color:var(--soft)">{c}</p></div>' for i, (a, b, c) in enumerate(cols)) + """</div>
<div style="position:absolute;left:88px;right:88px;bottom:60px;border-top:1px solid var(--line);padding-top:16px;display:flex;justify-content:space-between" class="small">
<span>Micro loop · tiap 5 menit malam</span><span>Daily loop · satu hari</span><span>Meta loop · Coin + Rep membuka level</span></div>
</section>""")

# 7 NARRATIVE
acts = [('Old Market', 'Booth'), ('Canal Row', 'Drink shop'), ('Lumen Street', 'Bar &amp; band'), ('Southside', 'The Basement'), ('Skyline Bay', 'Premium')]
S.append(f"""<section class="s ink">{top(7)}
<div class="kick" style="margin-top:62px">Narrative &amp; world</div>
<div class="mega" style="font-size:176px;margin-top:10px">Veltra City</div>
<div style="display:flex;gap:28px;margin-top:40px">""" + ''.join(
    f'<div style="flex:1;border-top:1px solid var(--line);padding-top:14px"><div class="mega" style="font-size:54px;color:{"var(--coral)" if i == 3 else "#fff"}">{i + 1}</div>'
    f'<div class="body" style="font-weight:700;margin-top:6px">{a}</div><div class="small">{b}</div></div>' for i, (a, b) in enumerate(acts)) + """</div>
<p class="body" style="margin-top:34px;color:var(--soft);max-width:900px">Mara Quinn memandu. Dante Rook jadi rival. Inspector Lena Hale menegakkan aturan kota.</p>
</section>""")

# 8 UI/UX
S.append(f"""<section class="s teal">{top(8)}
<div style="position:absolute;left:88px;top:120px;width:470px">
<div class="kick">UI/UX</div>
<div class="mega" style="font-size:118px;margin-top:12px">Prediksi dulu, baru putuskan.</div>
<p class="body" style="margin-top:26px">Sebelum klub dibuka, pemain melihat perkiraan tamu, selera musik crowd, dan peringatan izin.</p></div>
<img class="shot" src="{SH}/03_office_promo.png" style="position:absolute;width:760px;left:600px;top:150px">
</section>""")

# 9 LEVEL
S.append(f"""<section class="s violet" style="padding:0">
<div style="position:absolute;left:0;top:0;width:700px;height:720px;background:#fff;display:flex;align-items:center;padding:40px">{F['blockout4']}</div>
<div style="position:absolute;left:760px;top:120px;right:70px">
<div class="kick">Level design · Level 4</div>
<div class="mega" style="font-size:132px;margin-top:12px">The Base&shy;ment.</div>
<div style="margin-top:26px">{items(['Start di pintu: <span>ID check</span>', 'Hazard: <span>dance floor penuh, bar macet</span>', 'Goal: <span>DJ set sukses tanpa pelanggaran</span>'], True)}</div></div>
<div class="pg" style="position:absolute;top:34px;right:88px">09 / 15</div>
</section>""")

# 10 PROGRESSION
S.append(f"""<section class="s coral">{top(10)}
<div class="kick" style="margin-top:62px">Progression · hari menuju Level 5</div>
<div style="display:flex;align-items:flex-end;gap:40px;margin-top:6px">
<div><div class="mega" style="font-size:300px;color:rgba(255,255,255,.45);text-decoration:line-through;text-decoration-thickness:10px">864</div><div class="kick" style="color:#fff">v0.1</div></div>
<div class="mega" style="font-size:150px;margin-bottom:60px">→</div>
<div><div class="mega" style="font-size:300px">55</div><div class="kick" style="color:#fff">v1.0</div></div></div>
<p class="body" style="position:absolute;left:88px;bottom:64px;width:1100px">Biaya level lama mustahil dicapai dalam 60 hari. Biaya baru: 15K, 36K, 110K, 160K Coin dengan syarat Reputation 15, 30, 50, 70.</p>
</section>""")

# 11 PROTOTYPE
S.append(f"""<section class="s ink">{top(11)}
<div style="position:absolute;left:88px;top:118px;width:420px">
<div class="kick">Conceptual prototype</div>
<div class="mega" style="font-size:150px;margin-top:12px">Main satu malam.</div>
<p class="body" style="margin-top:22px;color:var(--soft)">Jumat di The Basement. Rencanakan, buka pintu, tangani kekacauan, baca laporannya.</p>
<div class="pill" style="margin-top:30px">Demo live →</div></div>
<img class="shot" src="{SH}/02_office_stock.png" style="position:absolute;width:520px;left:600px;top:96px;transform:rotate(3deg)">
<img class="shot" src="{SH}/09_report.png" style="position:absolute;width:440px;left:790px;top:360px;height:300px;object-fit:cover;object-position:top;transform:rotate(-3deg)">
<img class="shot" src="{SH}/07_night_alert.png" style="position:absolute;width:520px;left:560px;top:300px;transform:rotate(-1deg)">
</section>""")

# 12 VALIDATION
S.append(f"""<section class="s violet">{top(12)}
<div style="display:flex;gap:70px;margin-top:70px">
<div style="width:430px"><div class="kick">Validasi awal</div>
<div class="mega" style="font-size:160px;margin-top:12px">5.000<br>malam.</div>
<p class="body" style="margin-top:20px">Disimulasikan oleh 5 tipe pemain bot, ditambah 1 walkthrough manusia.</p></div>
<div style="flex:1;padding-top:30px">""" + ''.join(
    f'<div style="border-top:1px solid var(--line);padding:12px 0 14px;display:flex;align-items:baseline;gap:22px"><div class="mega" style="font-size:64px;width:250px">{a}</div><div class="body" style="color:var(--soft)">{b}</div></div>'
    for a, b in [(fd(mat['avgSat'], 0) + '%', f'kepuasan saat DJ cocok dengan crowd (vs {fd(bal["avgSat"], 0)}%)'), (fd(risky['violationNightRate'], 0) + '%', 'malam melanggar izin pada pemain “Risky”'),
                 (fd(nov['allObjectivesRate'], 0) + '%', 'pemula yang menyelesaikan 4/4 objective'), ('0/12', 'alert yang ditangani tester saat main di 2–3×')]) + """</div></div>
</section>""")

# 13 FINDINGS
fix = [('Ekonomi mustahil', 'biaya level baru (sudah di v1.0)'), ('Langgar izin terlalu murah', 'denda 15K, segel venue di pelanggaran ke-2'),
       ('Profit tak menghargai skill', 'kepuasan tamu menaikkan belanja'), ('Alert malam diabaikan', 'auto-pause saat fight dan inspektur'),
       ('Peringatan siang diabaikan', 'checklist “Ready to open?”'), ('Pemula kewalahan di Level 4', 'forecast stok dan tutorial Level 1–3')]
S.append(f"""<section class="s teal">{top(13)}
<div class="kick" style="margin-top:62px">Temuan → revisi</div>
<div class="mega" style="font-size:132px;margin-top:10px">Yang kami ubah.</div>
<div style="margin-top:26px">{items([f'{a} <span>→ {b}</span>' for a, b in fix])}</div>
</section>""")

# 14 JUSTIFICATION
dec = [('Siang pause, malam real-time.', 'Tension lalu release. Strategy dan Challenge dalam satu hari.'),
       ('Crowd harus cocok dengan DJ.', f'Kepuasan {fd(mat["avgSat"], 0)}% vs {fd(bal["avgSat"], 0)}% di simulasi.'),
       ('Naik dari booth, bukan langsung klub.', f'Pemula hanya {fd(nov["allObjectivesRate"], 0)}% sukses bila semua sistem muncul sekaligus.')]
S.append(f"""<section class="s ink">{top(14)}
<div class="kick" style="margin-top:62px;margin-bottom:10px">Keputusan yang kami pertahankan</div>""" + ''.join(
    f'<div style="border-top:1px solid var(--line);padding:16px 0 18px"><div class="mega" style="font-size:72px">{a}</div><p class="body" style="color:var(--soft);margin-top:8px">{b}</p></div>' for a, b in dec) + """
</section>""")

# 15 Q&A
S.append(f"""<section class="s coral">{top(15)}
<div class="mega" style="font-size:300px;margin-top:70px">Tanya<br>kami.</div>
<div style="position:absolute;right:88px;bottom:70px;width:470px">{items(['Yeheskiel <span>konsep, sistem, prototype</span>', 'Gabriel <span>UI/UX, flow, wireframe</span>', 'Benedictus <span>level, narasi, playtest</span>'], True)}</div>
</section>""")

open(DIST + '/deck.html', 'w').write(f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{css}</style></head><body>{"".join(S)}</body></html>')
print('ok', len(S))
