# Builds the FINAL Game Design Document (UAS, build v1.0) for NYXERON: dist/GDD_Final_NYXERON_v1.0.html + .pdf
# Every game number is read from the game code at build time (gdd/figs_final/extract_data.ts + regex on main/audio/render),
# so a rebuild after a retune stays correct. Playtest v1.0 re-test data is picked up from docs/playtest/v10/*.json.
# Run from anywhere:  python3 gdd/build_gdd_final.py   (needs node >= 23, Google Chrome, poppler pdftotext)
import glob, hashlib, html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(HERE, 'figs_final'))
import diagrams as G  # noqa: E402

GAME = os.path.join(REPO, 'game')
DIST = os.path.join(REPO, 'dist'); os.makedirs(DIST, exist_ok=True)
FIG = os.path.join(HERE, 'figs_final'); IMG = os.path.join(FIG, 'img'); os.makedirs(IMG, exist_ok=True)
FONTS = os.path.join(REPO, 'fonts')
OUT = os.path.join(DIST, 'GDD_Final_NYXERON_v1.0')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
e = html.escape


def rd(p):
    return open(p, encoding='utf-8').read()


# ---------------------------------------------------------------- data from the game code
SRC = {k: rd(os.path.join(GAME, 'src', k)) for k in ('sim.ts', 'bots.ts', 'main.ts', 'audio.ts', 'render.ts', 'sim.test.ts')}
key = hashlib.sha1((SRC['sim.ts'] + SRC['bots.ts'] + rd(os.path.join(FIG, 'extract_data.ts'))).encode()).hexdigest()[:12]
cache = os.path.join(FIG, f'game_data.json')
data = json.load(open(cache)) if os.path.exists(cache) else {}
if data.get('key') != key:
    print('extracting game data (bot weeks, about a minute)...')
    subprocess.run(['node', os.path.join(FIG, 'extract_data.ts'), cache, '200', '100'], check=True, cwd=REPO, stderr=subprocess.DEVNULL)
    data = json.load(open(cache)); data['key'] = key; json.dump(data, open(cache, 'w'), indent=1)
D, W, CL, Z = data['DATA'], data['WEEK'], data['CLUBS'], data['ZONES']
V, P, AI, CEO, UP, DIF = D['venue'], D['pulse'], D['ai'], D['ceo'], D['upgrades'], D['difficulty']
BAL, SW = data['balance'], data['sweeps']


def rx(pat, src, cast=float, default=None, group=1):
    m = re.search(pat, SRC[src], re.S)
    if not m:
        print(f'WARN: pattern not found in {src}: {pat}')
        return default
    return cast(m.group(group))


VERSION = rx(r"VERSION = '([^']+)'", 'main.ts', str, 'v1.0')
SPEEDS = {n: rx(r'SPEEDS[^=]*=\s*\{\s*1:\s*(\d+),\s*2:\s*(\d+),\s*3:\s*(\d+)', 'main.ts', int, 850, n) for n in (1, 2, 3)}
TUTK = rx(r'tutOn \? ([\d.]+) : 1', 'main.ts', float, 1.6)
STEPS = re.findall(r"\{ phase: '(day|night)', text: '([^']*)'", SRC['main.ts'])
PERF_MS, GOOD_MS = (rx(r"a <= (\d+) \* k \? 'perfect' : a <= (\d+) \* k", 'audio.ts', int, 90, g) for g in (1, 2))
WIDE = rx(r'wide \? ([\d.]+) : 1', 'audio.ts', float, 1.4)
CAP_TOUCH, CAP_DESK = (rx(r'const cap = o\.touch \? (\d+) : (\d+)', 'render.ts', int, 40, g) for g in (1, 2))
PR_TOUCH, PR_DESK = (rx(r'o\.touch \? ([\d.]+) : ([\d.]+), window\.devicePixelRatio', 'render.ts', float, 1.5, g) for g in (1, 2))
HITK = rx(r'hitK = o\.touch \? ([\d.]+)', 'render.ts', float, 1.6)
NTESTS = len(re.findall(r'^test\(', SRC['sim.test.ts'], re.M))
TRACKS = dict(re.findall(r"'?([\w-]+)'?: \{ file: '\w+', bpm: (\d+)", SRC['audio.ts']))
zr = SRC['render.ts'][SRC['render.ts'].index('const ZRECT'):]
zr = zr[:zr.index('};')]
ZRECT = {m.group(1): json.loads(m.group(2)) for m in re.finditer(r'^\s*(\w+): (\[\[.*\]\]),\s*$', zr, re.M)}
zl = re.search(r'const ZLABEL[^=]*= \{(.*?)\};', SRC['render.ts']).group(1)
ZLABEL = {m.group(1): (float(m.group(2)), float(m.group(3)), m.group(4)) for m in re.finditer(r"(\w+): \[([\d.]+), ([\d.]+), '([^']+)'\]", zl)}
PKG = json.load(open(os.path.join(GAME, 'package.json')))
THREE = 'r' + PKG['dependencies']['three'].lstrip('^~').split('.')[1]
VITE = PKG['devDependencies']['vite'].lstrip('^~').split('.')[0]
TSV = PKG['devDependencies']['typescript'].lstrip('^~')
NIGHT_S = {n: V['ticks'] * SPEEDS[n] / 1000 for n in SPEEDS}


# ---------------------------------------------------------------- playtest data (AI agents)
def load_pt(ver):
    out = []
    for p in sorted(glob.glob(os.path.join(REPO, 'docs', 'playtest', ver, '*.json'))):
        try:
            d = json.load(open(p))
        except Exception:
            continue
        if isinstance(d, dict) and d.get('id'):
            out.append(d)
    return out


PT5, PT10 = load_pt('v05'), load_pt('v10')


def agg(pts):
    def mean(k):
        vs = [p.get(k) for p in pts if isinstance(p.get(k), (int, float))]
        return (sum(vs) / len(vs), len(vs)) if vs else (None, 0)
    a = {'n': len(pts), 'win': sum(1 for p in pts if p.get('outcome') == 'victory')}
    for k in ('finalRep', 'stockouts', 'lostSales', 'secondsToFirstOpen', 'ratingClarity', 'ratingFun', 'ratingDifficulty', 'drops', 'invalidActions', 'helpOpens', 'finalCoin'):
        a[k] = mean(k)
    return a


A5, A10 = agg(PT5), (agg(PT10) if PT10 else None)


# ---------------------------------------------------------------- formatting
def f(x):
    return f'{x:,.0f}'.replace(',', '.')


def fd(x, d=1):
    return f'{x:,.{d}f}'.replace(',', '_').replace('.', ',').replace('_', '.')


def pct(x, d=0):
    return fd(x * 100, d) + '%'


def T(headers, rows, widths=None, cls=''):
    w = widths or [None] * len(headers)
    h = ''.join(f'<th{f" style=\"width:{x}\"" if x else ""}>{c}</th>' for c, x in zip(headers, w))
    b = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in r) + '</tr>' for r in rows)
    return f'<table class="{cls}"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table>'


def KV(rows, cls='kv'):
    return f'<table class="{cls}"><tbody>' + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows) + '</tbody></table>'


FIGN = [0]


def figure(inner, cap, cls=''):
    FIGN[0] += 1
    return f'<div class="fig {cls}">{inner}<div class="cap">Gambar {FIGN[0]}. {cap}</div></div>'


SHOTS = {}


def shot(name, width=1400):
    """PNG screenshot -> small JPEG (sips), returns path relative to dist/."""
    src = os.path.join(GAME, 'shots', 'v10', name + '.png')
    if name == 'canvas':
        src = os.path.join(REPO, 'docs', 'devlog', 'canvas', 'publishing_canvas.png')
    dst = os.path.join(IMG, name + '.jpg')
    if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', str(width), src, '--out', dst], check=True, capture_output=True)
    return os.path.relpath(dst, DIST)


def img(name, cap, w='100%'):
    return figure(f'<img src="{shot(name)}" style="width:{w}">', cap)


def grid(items, cols=2):
    cells = ''.join(f'<div class="cell"><img src="{shot(n)}"><div class="t">{t}</div><div class="d">{d}</div></div>' for n, t, d in items)
    return f'<div class="sb c{cols}">{cells}</div>'


def tag(t, dark=False):
    return f'<span class="tag{" tbd" if dark else ""}">{t}</span>'


# ---------------------------------------------------------------- derived numbers used in the text
smart, rel = BAL['smart'], BAL['smart@relaxed']
win = lambda k: BAL[k]['victory'] / BAL[k]['n']
NB = smart['n']


def sweep(label):
    return [s for s in SW if s['label'] == label]


def repdelta(sat):
    R = D['repGain']
    if sat >= 70:
        return min(R['max'], round((sat - R['pivot']) / R['per']))
    return 1 if sat >= 55 else 0 if sat >= 40 else -5


V05 = {'drinksPerGuest': 4, 'pivot': 52, 'per': 6, 'fightChance': 0.008, 'safety': 1.10, 'missLock': 4}  # v0.5 values (SUMMARY.md, sim.ts comments)
basement = CL['basement']
d1 = data['day1']['basement']
tick_min = V['tickMinutes']
first_open_day = next((i + 1 for i, w in enumerate(W) if w.get('noInspection')), 1)
liquor_exp = re.search(r'liquorOnPremise: \{ expires: (\d+) \}', SRC['sim.ts'])
LIQ_EXP = int(liquor_exp.group(1)) if liquor_exp else 5
START_STOCK = dict((k, int(v)) for k, v in re.findall(r'(\w+): (\d+)', re.search(r'stock: \{([^}]*)\}, incoming', SRC['sim.ts']).group(1)))
START_STAFF = re.search(r'security: (\d+), bartenders: (\d+), booked', SRC['sim.ts'])

# ---------------------------------------------------------------- CSS
css = f"""
@font-face {{ font-family: Plex; src: url(file://{FONTS}/ibm-plex-sans-400-normal.ttf); font-weight: 400; }}
@font-face {{ font-family: Plex; src: url(file://{FONTS}/ibm-plex-sans-400-italic.ttf); font-weight: 400; font-style: italic; }}
@font-face {{ font-family: Plex; src: url(file://{FONTS}/ibm-plex-sans-500-normal.ttf); font-weight: 500; }}
@font-face {{ font-family: Plex; src: url(file://{FONTS}/ibm-plex-sans-600-normal.ttf); font-weight: 600; }}
@font-face {{ font-family: Plex; src: url(file://{FONTS}/ibm-plex-sans-700-normal.ttf); font-weight: 700; }}
@font-face {{ font-family: PlexMono; src: url(file://{FONTS}/ibm-plex-mono-400-normal.ttf); }}
@font-face {{ font-family: Shoulders; src: url(file://{FONTS}/big-shoulders-display-800-normal.ttf); font-weight: 800; }}
@font-face {{ font-family: Serif; src: url(file://{FONTS}/instrument-serif-latin-400-italic.woff2); font-style: italic; }}
@page {{ size: A4; margin: 16mm 15mm 17mm 15mm;
  @bottom-left {{ content: "NYXERON: Nightlife Empire  |  GDD Final v1.0  |  Kelompok Empuy"; font: 7.5pt Plex; color: #777; }}
  @bottom-right {{ content: "Hal. " counter(page) " dari " counter(pages); font: 7.5pt Plex; color: #777; }} }}
@page :first {{ @bottom-left {{ content: none; }} @bottom-right {{ content: none; }} }}
* {{ box-sizing: border-box; }}
html {{ -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
body {{ font-family: Plex, 'DejaVu Sans', sans-serif; font-size: 9.3pt; line-height: 1.45; color: #111; margin: 0; }}
h1.doc {{ font-family: Shoulders, Plex; font-weight: 800; font-size: 60pt; letter-spacing: 7px; margin: 0; line-height: .95; }}
h2 {{ font-size: 15pt; font-weight: 700; border-bottom: 2px solid #111; padding-bottom: 3px; margin: 0 0 8px; break-after: avoid; position: relative; }}
h2 .no {{ font-family: Shoulders; font-weight: 800; font-size: 18pt; margin-right: 8px; color: #d6336c; }}
h3 {{ font-size: 10.6pt; font-weight: 700; margin: 13px 0 5px; break-after: avoid; }}
h3 + * {{ break-before: avoid; }}
section {{ break-before: page; }}
p {{ margin: 4px 0 6px; }}
table {{ width: 100%; border-collapse: collapse; margin: 5px 0 10px; font-size: 8.4pt; }}
thead {{ display: table-header-group; }}
th {{ background: #111; color: #fff; text-align: left; padding: 4px 6px; font-weight: 600; }}
td {{ border-bottom: 1px solid #ccc; padding: 3.5px 6px; vertical-align: top; }}
tr {{ break-inside: avoid; }}
table.kv td:first-child {{ width: 28%; font-weight: 600; }}
table.num td:not(:first-child), table.num th:not(:first-child) {{ text-align: right; }}
table.num td:not(:first-child) {{ font-family: PlexMono; font-size: 8.1pt; }}
table.small {{ font-size: 7.9pt; }}
tr.cur td {{ background: #fbe7ef; font-weight: 600; }}
.tag {{ display: inline-block; font-size: 6.8pt; font-weight: 700; padding: 0 5px; border: 1px solid #111; border-radius: 3px; vertical-align: middle; letter-spacing: .04em; }}
.tag.tbd {{ background: #d6336c; border-color: #d6336c; color: #fff; }}
.box {{ border: 1px solid #111; border-radius: 4px; padding: 7px 10px; margin: 8px 0; break-inside: avoid; }}
.box.soft {{ border-color: #bbb; background: #f6f6f6; }}
.box.acc {{ border-color: #d6336c; border-left-width: 4px; }}
.muted {{ color: #555; }}
.fig {{ break-inside: avoid; margin: 8px 0 12px; }}
.fig img {{ border: 1px solid #ccc; display: block; margin: 0 auto; }}
.cap {{ font-size: 7.8pt; color: #444; margin-top: 4px; text-align: center; }}
ul, ol {{ margin: 3px 0 6px 16px; padding: 0; }} li {{ margin: 1.5px 0; }}
.two {{ display: flex; gap: 12px; }} .two > div {{ flex: 1; min-width: 0; }}
.formula {{ font-family: PlexMono; font-size: 8.2pt; background: #f4f4f4; border-left: 3px solid #d6336c; padding: 6px 9px; margin: 6px 0; break-inside: avoid; }}
.toc td {{ border: 0; padding: 2px 4px; font-size: 9.2pt; }}
.toc td.pg {{ text-align: right; font-family: PlexMono; width: 10%; }}
.toc td.dots {{ border-bottom: 1px dotted #999; }}
.sb {{ display: flex; flex-wrap: wrap; gap: 8px; }}
.sb .cell {{ break-inside: avoid; }}
.sb.c2 .cell {{ width: calc(50% - 4px); }} .sb.c3 .cell {{ width: calc(33.3% - 6px); }}
.sb img {{ width: 100%; border: 1px solid #ccc; display: block; }}
.sb .t {{ font-size: 8pt; font-weight: 700; margin-top: 3px; }}
.sb .d {{ font-size: 7.7pt; color: #333; }}
.mk {{ position: absolute; left: 0; top: 0; font-size: 2pt; color: #fff; }}
.cover {{ height: 258mm; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; }}
.cover .eyebrow {{ font-size: 8.3pt; letter-spacing: 2px; color: #555; }}
.cover .sub {{ font-family: Serif, Plex; font-style: italic; font-size: 21pt; color: #d6336c; margin-top: 4px; }}
.cover .ver {{ font-size: 12pt; margin-top: 16px; border-top: 2px solid #111; padding-top: 8px; width: 80%; font-weight: 700; }}
.cover .hero {{ width: 100%; height: 74mm; object-fit: cover; object-position: center 40%; border: 1px solid #111; margin-top: 10px; }}
.legend-num {{ display: inline-block; width: 16px; height: 16px; border-radius: 50%; background: #d6336c; color: #fff; font-size: 7.5pt; font-weight: 700; text-align: center; line-height: 16px; margin-right: 4px; }}
.keep {{ break-inside: avoid; }}
"""

H = []
A = H.append
SECS = []  # (no, title)


def sec(no, title):
    SECS.append((no, title))
    A(f'</section><section><h2><span class="mk">@@S{no}@@</span><span class="no">{no}</span>{title}</h2>')


# ================================================================ COVER
A(f"""<div class="cover">
 <div>
  <div class="eyebrow">UJIAN AKHIR SEMESTER  |  DESAIN GAME (IT9063)  |  UNIVERSITAS KRISTEN DUTA WACANA  |  SEMESTER GASAL 2026/2027</div>
  <div style="margin-top:18mm">
   <h1 class="doc">NYXERON</h1>
   <div class="sub">Nightlife Empire. Own the night.</div>
   <div class="ver">Game Design Document: GDD Final v1.0</div>
   <p class="muted" style="max-width:165mm;margin-top:6px">Game simulasi manajemen nightclub di browser. Pemain menjadi CEO sebuah club di kota fiksi Veltra City dan harus melewati satu minggu: siang merencanakan, malam menjalankan pesta di venue 3D real-time, pagi membaca laporan. Dokumen ini menjelaskan game sesuai build {e(VERSION)} yang dinilai.</p>
  </div>
  <img class="hero" src="{shot('render_01_title')}">
 </div>
 <div>
  {KV([
    ('Kelompok', 'Kelompok Empuy'),
    ('Anggota', '1. Yeheskiel Yunus Tame (NIM 71220903)<br>2. Gabriel Sachio Atmadjaja (NIM 71231052)<br>3. Benedictus Karol Wojtyfa Putra Santoso (NIM 71231054)'),
    ('Dosen pengampu', 'Matahari Bhakti Nendya, S.Kom., M.T.'),
    ('Build yang dinilai', f'NYXERON {e(VERSION)} (HTML5), tag GitHub <b>v1.0-uas</b>'),
    ('Tanggal finalisasi', '15 Desember 2026'),
  ])}
  {T(['Versi dokumen', 'Tanggal', 'Keterangan'], [
    ['v0.1', '29 September 2026', 'GDD awal (Tugas 2): konsep, rules, system map, wireframe.'],
    ['v1.0', '21 Oktober 2026', 'GDD UTS: target player, loop, formula, narasi, conceptual prototype, validasi bot.'],
    ['<b>v2.0</b>', '<b>15 Desember 2026</b>', f'<b>GDD final untuk build game {e(VERSION)}</b> (judul sampul: GDD Final v1.0). Disesuaikan dengan game yang benar-benar dibuat, ditambah hasil playtest dan refinement.'],
  ], ['17%', '20%', '63%'], 'small')}
 </div>
</div>""")

# ================================================================ LINKS + TOC (placeholder, filled after pass 1)
A('<section><h2>Tautan, Daftar Isi, dan Konvensi</h2>')
A(T(['Artefak', 'Tautan'], [
    ['Game (itch.io, HTML5, main di browser)', '<b>https://yeheskieltame.itch.io/nyxeron</b>'],
    ['Source code (GitHub, versi yang dinilai: tag <b>v1.0-uas</b>)', '<b>https://github.com/yeheskieltame/nyxeron-nightlife-empire</b>'],
], ['46%', '54%']))
A('<h3>Daftar isi</h3>@@TOC@@')
A(f'<div class="box soft"><b>Konvensi.</b> Dokumen berbahasa Indonesia; teks di dalam game berbahasa Inggris, jadi nama tombol, layar, dan istilah game ditulis apa adanya (misalnya <i>Open club</i>, <i>Send security</i>, <i>DROP</i>). Satu <b>tick</b> = {tick_min} menit waktu game. Angka tuning dibaca langsung dari kode game (<span style="font-family:PlexMono">game/src/sim.ts</span>) saat dokumen dibangun, sehingga tabel selalu sama dengan build. Semua playtest di dokumen ini dilakukan oleh <b>agen AI berpersona</b>, bukan pemain manusia (bagian 12).</div>')

# ================================================================ 1 CONCEPT
sec(1, 'Game Concept dan Value Proposition')
A('<h3>1.1 Identitas game</h3>')
A(KV([
    ('Judul', 'NYXERON: Nightlife Empire (dari <i>Nyx</i>, dewi malam dalam mitologi Yunani)'),
    ('Genre', 'Simulation / management (business tycoon) dengan fase malam real-time dan elemen ritme (DROP on the beat)'),
    ('Platform', 'Browser HTML5 (itch.io). Desktop dengan mouse + keyboard, tablet landscape dengan sentuhan'),
    ('Bahasa game', 'Inggris'),
    ('Mode', f'Single-player. Satu tantangan: <b>Week 1 Challenge</b> ({len(W)} hari) di salah satu dari {len(CL)} club, dengan dua tingkat kesulitan (Relaxed, Standard)'),
    ('Durasi sesi', f'Satu malam sekitar {fd(NIGHT_S[1], 0)} detik pada kecepatan 1x ({V["ticks"]} tick x {SPEEDS[1]} ms). Satu minggu penuh sekitar 15 sampai 30 menit termasuk fase siang'),
    ('Rating', '18+ (penjualan minuman beralkohol, tamu mabuk, perkelahian sebagai ikon). Uang main saja, tanpa gacha, iklan, atau pembelian'),
]))
A('<h3>1.2 High concept dan tujuan pemain</h3>')
A('<div class="box acc"><b>High concept:</b> “Kelola nightclub selama satu minggu. Siang kamu merencanakan, malam kamu berdiri di tempat yang paling butuh kamu, pagi kamu tahu kenapa hasilnya begitu.”</div>')
A(f'<p><b>Premis.</b> Pemain mengambil alih sebuah club di Veltra City. Ada tiga lokasi yang bisa dipilih: The Basement, Neon Pier, dan Skyline 88. Pemain punya {f(DIF["standard"]["coin"])} Coin (Standard) atau {f(DIF["relaxed"]["coin"])} Coin (Relaxed), Reputation {D["start"]["rep"]}, dan satu minggu untuk membuktikan diri di depan kota.</p>')
A(f'<p><b>Tujuan.</b> Menutup hari Minggu dengan <b>Reputation {D["goal"]["rep"]} atau lebih</b> dan <b>nol strike</b> (pelanggaran) untuk memenangkan <i>Veltra Night Awards</i>. Pemain kalah lebih cepat jika mendapat 3 strike, Reputation jatuh ke 0, atau Coin minus tiga hari berturut-turut (bagian 4.4).</p>')
A('<h3>1.3 Value proposition</h3>')
A(T(['Untuk pemain yang...', 'NYXERON memberi...', 'Berbeda dari tycoon umum karena...'], [
    ['suka merencanakan', 'Keputusan siang yang langsung diuji malam itu juga: stok, DJ, promo, staf, izin, upgrade.', 'Setiap aksi siang memakai 1 dari 5 CEO Energy, jadi pemain harus memilih, bukan membeli semuanya.'],
    ['ingin ikut “turun ke lantai”', 'Avatar CEO yang berjalan ke Door, Bar, Dance floor, Lounge, atau VIP. Zona tempat CEO berdiri mengubah malam.', 'Pemain mengatur kebijakan dan juga hadir secara fisik di satu tempat, bukan klik di mana saja.'],
    ['menikmati musik dan ritme', 'Crowd Pulse dan tombol DROP yang dinilai terhadap jam audio lagu asli.', 'Ritme menjadi mekanik manajemen: DROP yang tepat menaikkan pulse, spam DROP membuat lantai overheat dan memicu fight.'],
    ['ingin mengerti sebab-akibat', 'Night Report dengan struk pengeluaran dan daftar “Why it went this way”.', 'Setiap angka punya penjelasan, sehingga kalah terasa adil dan bisa diperbaiki.'],
], ['22%', '39%', '39%']))
A('<h3>1.4 Key features</h3>')
A(T(['#', 'Fitur', 'Isi di build ' + e(VERSION)], [
    ['1', '<b>Day, Night, Report</b>', 'Ritme tenang, tegang, refleksi. Malam dimulai dalam keadaan pause dengan kartu “Doors open at 22:00”.'],
    ['2', '<b>Crowd, DJ, channel matching</b>', 'Channel promo menentukan segmen tamu yang datang; setiap segmen punya genre musik favorit. DJ yang cocok menaikkan kepuasan.'],
    ['3', '<b>CEO presence</b>', f'{len(Z)} zona dengan efek berbeda; berpindah zona butuh waktu jalan (bagian 3.3).'],
    ['4', '<b>Game AI yang terlihat</b>', 'Guest FSM, Security FSM (patrol, respond, calm, return), dan Crowd Pulse. Tombol AI view (I) menampilkan state tiap guard.'],
    ['5', '<b>Club upgrades</b>', f'Lounge, Light Rig, VIP Room dibeli dari profit, tampil di venue 3D, dan bertahan sepanjang minggu.'],
    ['6', '<b>Compliance dan pajak</b>', f'Izin minuman, izin keramaian, cek ID, inspeksi mendadak, pajak hiburan {int(V["taxRate"] * 100)}%.'],
], ['5%', '25%', '70%']))
A('<h3>1.5 Genre, motivasi, dan experience (MDA)</h3>')
A(T(['Elemen game', 'Motivasi (Quantic Foundry)', 'Aesthetic yang dituju'], [
    ['CEO Energy terbatas di siang hari', 'Strategy', '<b>Challenge</b>: memilih prioritas'],
    ['Malam real-time, alert dengan timer, inspeksi mendadak', 'Challenge', '<b>Challenge</b>: tegang lalu lega'],
    ['DROP on the beat, musik per genre, venue yang bereaksi', 'Excitement', '<b>Sensation</b>: club terasa hidup'],
    ['Nama club, warna neon, avatar CEO, upgrade yang tampil di venue', 'Design', '<b>Expression</b>: club milik saya'],
    ['Night Report yang menjelaskan hasil', 'Mastery', '<b>Discovery</b>: memahami sistem'],
], ['42%', '24%', '34%']))
A('<p><b>Intended player experience:</b> “Saya CEO yang cerdas di bawah tekanan: siang menyusun rencana, malam bertahan dari kejutan di tempat yang tepat, pagi mengerti kenapa hasilnya begitu dan ingin mencoba lagi.”</p>')
A('<h3>1.6 Game referensi dan keputusan desain</h3>')
A(T(['Game referensi', 'Yang dipelajari', 'Diterapkan di NYXERON'], [
    ['SimCity (Maxis, 1989)', 'Banyak sistem saling memengaruhi; pemain mengatur kebijakan.', 'System map dengan crowd sebagai pusat (bagian 4.5); semua sistem bermuara ke kepuasan tamu.'],
    ['Two Point Hospital (Two Point Studios, 2018)', 'Staf punya AI; pemain mengatur jumlah dan aturan, bukan tiap langkah.', 'Guard dan bartender diatur lewat jumlah; Security FSM bergerak sendiri, pemain hanya memberi perintah Send security.'],
    ['Game Dev Tycoon (Greenheart Games, 2012)', 'Kombinasi topik dan genre menentukan hasil.', 'Matching channel promo, segmen tamu, dan genre DJ.'],
    ['Papers, Please (Lucas Pope, 2013)', 'Kepatuhan dokumen di bawah tekanan waktu.', 'Izin dengan masa berlaku, cek ID, inspeksi dengan jendela waktu.'],
], ['25%', '35%', '40%']))

# ================================================================ 2 TARGET PLAYER
sec(2, 'Target Player')
A('<p>Persona disusun saat UTS dan dipertahankan karena game final tetap ditujukan ke pemain yang sama. Satu perubahan: persona sekunder tidak lagi dikaitkan dengan Web3, karena fitur token dan NFT tidak masuk build publik (bagian 14 dan 15).</p>')
A(T(['Aspek', 'Persona utama: “Raka, 21”', 'Persona sekunder: “Nadia, 26”'], [
    ['Gambaran', 'Mahasiswa atau pekerja muda. Main 30 sampai 60 menit di malam hari, di laptop atau tablet.', 'Pekerja kreatif yang suka game manajemen dan membangun identitas tempat.'],
    ['Game yang dimainkan', 'Two Point Hospital, Game Dev Tycoon, game tycoon mobile.', 'Game simulasi dan dekorasi, game manajemen kafe atau restoran.'],
    ['Motivasi utama', '<b>Strategy</b>, <b>Challenge</b>, <b>Excitement</b>.', '<b>Design</b> (nama club, neon, avatar, upgrade), <b>Mastery</b>.'],
    ['Yang dicari', 'Keputusan yang berarti, hasil yang bisa dijelaskan, momen seru di malam hari.', 'Club yang terasa miliknya, progres yang kelihatan di venue.'],
    ['Yang dihindari', 'Micromanagement, angka misterius, pay to win.', 'Grinding panjang, iklan, mekanik yang memaksa kembali setiap hari.'],
    ['Dilayani oleh', 'CEO Energy, alert malam, DROP, Night Report.', 'Pilih club, nama dan neon, Your look, upgrade yang tampil di 3D.'],
], ['18%', '41%', '41%']))
A(KV([
    ('Usia', '18 tahun ke atas (tema nightclub dan alkohol, bagian 8.5).'),
    ('Pengalaman', 'Pernah main game manajemen ringan. Tidak perlu paham bisnis nightclub; tutorial Day 1 dan petunjuk <i>Next</i> menuntun langkah pertama.'),
    ('Perangkat', f'Laptop atau PC dengan browser modern; tablet landscape didukung (kerumunan dibatasi {CAP_TOUCH} tamu animasi pada perangkat sentuh).'),
    ('Konteks main', 'Satu minggu dalam satu sesi santai, bisa dilanjutkan karena progres tersimpan setiap pagi.'),
]))

# ================================================================ 3 CORE MECHANICS
sec(3, 'Core Mechanics')
A('<h3>3.1 Core verbs</h3>')
A(T(['Fase', 'Tindakan utama pemain'], [
    ['Siang (Office)', '<b>Order</b> stok, <b>Book</b> DJ, <b>Post</b> promo, <b>Set</b> jumlah staf, <b>Renew/Apply</b> izin, <b>Build</b> upgrade, lalu <b>Open club</b>.'],
    ['Malam (Venue)', '<b>Walk</b> ke zona, <b>Serve</b> minuman dengan tap bubble, <b>DROP</b> on the beat, <b>Send security</b>, <b>Rush</b> restock, satu <b>CEO Call</b> (Happy hour atau Close door), <b>Pause</b> dan atur kecepatan.'],
    ['Pagi (Report)', '<b>Review</b> profit, Rep, dan alasan; lanjut ke hari berikutnya.'],
], ['18%', '82%']))
A('<h3>3.2 Tabel mechanic, rule, dan feedback</h3>')
A(T(['Mechanic', 'Rule inti (angka build)', 'Feedback ke pemain'], [
    ['<b>M1 Stock dan supplier</b>', f'Express tiba malam ini dengan harga x{fd(D["supplier"]["expressMult"])}; Standard tiba besok harga normal. <i>Recommended order</i> mengisi keranjang sampai forecast x{fd(D["supplier"]["safety"], 2)}. Forecast memakai {fd(V["drinksPerGuest"])} minuman per tamu. Rush restock malam: {D["supplier"]["emergencyQty"]} unit, biaya x{fd(D["supplier"]["emergencyMult"])}, tiba {D["supplier"]["emergencyDelay"] * tick_min} menit.', 'Gauge per minuman dengan garis kebutuhan, tulisan “short N” merah, total <i>Expected shortfall tonight</i>; malam: rak Shelves, alert “running low” di bawah 20%, alert Out of stock dengan tombol Rush.'],
    ['<b>M2 Crowd building</b>', 'Setiap channel promo menambah Hype dan bobot satu segmen tamu; segmen punya genre favorit. DJ menambah Hype (fame x 0,15).', 'Persentase <i>Crowd likes</i> di kartu DJ, bar selera musik di panel <i>Tonight\'s forecast</i>, checklist “N% of the crowd loves the music”.'],
    ['<b>M3 Bar service</b>', f'Bartender melayani {V["barPerBartender"]} pesanan per tick masing-masing. Pemain bisa melayani sendiri maksimal {V["ceoServesPerTick"]} per tick (tip +{int((V["ceoTip"] - 1) * 100)}%). Pesanan menunggu lebih dari {V["barPatience"]} tick: tamu pergi.', 'Bubble minuman di atas bar (bisa diklik), angka +Coin melayang, monitor Bar line (waiting, served by you, gave up).'],
    ['<b>M4 CEO presence</b>', 'Avatar berdiri di satu zona; berpindah butuh tick sesuai jarak; selama berjalan tidak ada efek zona (bagian 3.3).', 'Zone bar dengan efek tertulis, tag YOU di venue, toast “Walking to the Bar, 10 min”.'],
    ['<b>M5 Crowd Pulse dan DROP</b>', f'Energy crowd 0 sampai 100 mengikuti kecocokan DJ dan BPM. DROP: perfect ≤ {PERF_MS} ms, good ≤ {GOOD_MS} ms dari beat; cooldown {P["cooldown"] * tick_min} menit.', 'Detak jantung dan angka BPM crowd, ring yang menutup di setiap kick, 4 titik beat, tulisan PERFECT/GOOD/OFF BEAT dan selisih ms.'],
    ['<b>M6 Security dan fight</b>', f'Tamu dengan drunk ≥ {AI["fightDrunk"]} bisa memulai fight; guard harus sampai dalam {V["fightTimer"] * tick_min} menit (Relaxed +{DIF["relaxed"]["fightTimerAdd"] * tick_min}).', 'Banner merah dengan hitung mundur, tombol Send security (S), cincin di venue, AI view.'],
    ['<b>M7 Compliance dan pajak</b>', f'Inspeksi memeriksa izin minuman, izin keramaian (&gt; {V["crowdPermitThreshold"]} tamu), dan tamu di bawah umur. Pajak hiburan {int(V["taxRate"] * 100)}% dari pendapatan kotor.', 'Checklist dan badge “!” di Office, kartu izin dengan status, banner Inspector, baris pajak dan denda di struk.'],
    ['<b>M8 Club upgrades</b>', 'Lounge, Light Rig, VIP Room: Coin + 1 energy, permanen seminggu (bagian 3.4).', 'Badge “!” di tab Club saat terjangkau, area terkunci gelap bertali di venue sampai dibangun.'],
    ['<b>M9 CEO Energy dan CEO Call</b>', f'{D["energyPerDay"]} energy per hari untuk aksi strategis; staf gratis. Satu CEO Call per malam: Happy hour (harga −30% selama 30 menit, tamu +10 kepuasan) atau Close door 30 menit.', 'Pip energy di HUD; tombol yang tidak bisa dipakai menulis alasannya (“No energy left today”, “Need 1.200 more”).'],
], ['19%', '45%', '36%'], 'small'))

A('<h3>3.3 CEO presence: zona tempat CEO berdiri</h3>')
A(f'<p>Mekanik baru di v1.0. Avatar CEO (dibuat pemain di layar <i>Your look</i>) mulai malam di <b>{Z[CEO["start"]]["name"]}</b>. Pemain memindahkannya dengan tombol zona, tombol keyboard, atau tap lantai venue. Kecepatan jalan {CEO["speed"]} tile per tick, sehingga perpindahan memakan 1 sampai 3 tick (5 sampai 15 menit). Efek hanya berlaku saat avatar sudah sampai.</p>')
zrows = []
detail = {
    'door': f'Throughput pintu +{CEO["doorAdmit"]} tamu per tick, antrean sabar {CEO["doorPatience"]} tick lebih lama, semua ID diperiksa (tidak ada yang lolos saat antrean panjang). Saat inspektur menunggu: <i>ID sweep</i> mengeluarkan tamu di bawah umur.',
    'bar': f'CEO menuang {CEO["barAuto"]} pesanan per tick sendiri, masing-masing tip +{int((V["ceoTip"] - 1) * 100)}% dan tamu +3 kepuasan.',
    'dance': f'Pulse turun dengan kecepatan x{fd(CEO["danceDecay"])}, DROP x{fd(CEO["danceDrop"])}, tamu fan +{fd(CEO["danceSat"])} kepuasan per tick.',
    'lounge': f'Tamu yang duduk di Lounge +{fd(CEO["loungeSat"])} kepuasan per tick dan memesan x{fd(CEO["loungeSpend"])}.',
    'vip': f'Tamu Premium +{fd(CEO["vipSat"])} kepuasan per tick, peluang bottle service x{fd(CEO["vipBottle"])}.',
}
for z, zz in Z.items():
    zrows.append([f'<b>{zz["name"]}</b>', zz['key'], UP[zz['needs']]['name'] if zz.get('needs') else 'terbuka', e(data['zoneFx'][z]), detail[z]])
A(T(['Zona', 'Key', 'Syarat', 'Teks di HUD', 'Efek di simulasi'], zrows, ['12%', '5%', '11%', '27%', '45%'], 'small'))
tr = data['travel']
A('<div class="two"><div>' + T(['Waktu jalan (tick)'] + [Z[z]['name'] for z in Z], [[f'<b>{Z[a]["name"]}</b>'] + [str(tr[a][b]) for b in Z] for a in Z], None, 'num small') + '</div><div>')
A(f'<p class="muted" style="font-size:8.4pt">Waktu jalan dihitung dari jarak titik zona di grid simulasi dibagi {CEO["speed"]}, dibulatkan, minimal 1 tick. Bar ke Lounge atau VIP adalah perjalanan terjauh ({tr["bar"]["lounge"] * tick_min} menit), jadi pemain harus memilih kapan meninggalkan bar.</p><p class="muted" style="font-size:8.4pt">Bot <i>noZones</i> (CEO diam di pintu) menang {pct(win("noZones"))} dan bot <i>barOnly</i> {pct(win("barOnly"))}, dibanding {pct(win("smart"))} untuk bot yang berpindah zona sesuai kebutuhan (bagian 10.4). Berpindah ke zona yang tepat memang menambah peluang menang.</p></div></div>')

A('<h3>3.4 Club upgrades</h3>')
A(T(['Upgrade', 'Biaya', 'Efek (dari kode)', 'Disarankan brief', 'Zona baru'], [
    ['<b>Lounge</b>', f(UP['lounge']['cost']), f'Kapasitas +{UP["lounge"]["capacity"]}; tamu yang duduk +{fd(UP["lounge"]["sat"])} kepuasan per tick; 1 dari 6 lagu tamu duduk di sofa.', W[UP['lounge']['best'] - 1]['weekday'], 'Lounge (V)'],
    ['<b>Light Rig</b>', f(UP['lights']['cost']), f'Target pulse +{UP["lights"]["pulse"]}; DROP x{fd(UP["lights"]["drop"], 2)}; Hype +{UP["lights"]["hype"]} saat dibangun dan setiap pagi.', W[UP['lights']['best'] - 1]['weekday'], 'tidak ada'],
    ['<b>VIP Room</b>', f(UP['vip']['cost']), f'Bobot segmen Premium +{UP["vip"]["weight"]}; tamu Premium membeli bottle service (peluang {fd(UP["vip"]["bottleChance"] * 100, 1)}% per tamu per tick, harga {UP["vip"]["bottlePrice"]}, modal {UP["vip"]["bottleCost"]}, tanpa memakai stok rak).', W[UP['vip']['best'] - 1]['weekday'], 'VIP (B)'],
], ['13%', '9%', '52%', '13%', '13%'], 'small'))
A(f'<p>Setiap upgrade juga memakai 1 CEO Energy. Upgrade adalah <b>coin sink</b>: pada v0.5 Coin menumpuk tanpa tujuan (temuan T7, bagian 12.4). Bot pintar membangun upgrade pertama rata-rata di hari {fd(smart["upgDay"])} dan memiliki {fd(smart["upgrades"])} upgrade di akhir minggu; bot yang sama tanpa upgrade hanya menang {pct(win("noUpgrades"))} (bagian 10.4).</p>')
A(img('ui_09_club_upgrades', 'Tab Club di Office: tiga upgrade dengan efek, hari yang disarankan, biaya, dan tombol Build', '82%'))

# ================================================================ 4 RULES
sec(4, 'Rules')
A('<h3>4.1 Resource dan state</h3>')
A(T(['State', 'Rentang', 'Nilai awal', 'Berubah karena'], [
    ['Coin', 'boleh minus sementara', f'{f(DIF["standard"]["coin"])} (Standard), {f(DIF["relaxed"]["coin"])} (Relaxed)', 'Cover, penjualan bar, bottle VIP, pajak, gaji, sewa, belanja siang, denda'],
    ['Reputation', '0 sampai 100', str(D['start']['rep']), 'Kepuasan rata-rata malam, fight lolos, temuan inspeksi'],
    ['Hype', '0 sampai 100', str(D['start']['hype']), 'Promo, DJ, Light Rig (+), −10 tiap pagi, rival Obsidian hari Sabtu'],
    ['Safety', '0 sampai 100', str(D['start']['safety']), 'Fight dilerai (−2), fight lolos (−15)'],
    ['CEO Energy', f'0 sampai {D["energyPerDay"]}', f'{D["energyPerDay"]} tiap pagi', 'Order, Book, Post, Renew/Apply, Build (masing-masing −1)'],
    ['Stok per minuman', 'unit', ', '.join(f'{k} {v}' for k, v in START_STOCK.items()), 'Order, penjualan, Rush restock'],
    ['Staf', f'guard 0 sampai {V["maxSecurity"]}, bartender 1 sampai {V["maxBartenders"]}', f'{START_STAFF.group(1)} guard, {START_STAFF.group(2)} bartender', 'Diatur gratis di tab Staff'],
    ['Izin', 'berlaku selama hari &lt; tanggal habis', f'Business sampai Day 40, Liquor sampai Day {LIQ_EXP} (malam terakhir: {W[LIQ_EXP - 2]["weekday"]}), Crowd belum ada', f'Renew/Apply: berlaku {V["permitDays"]} hari'],
    ['Strike (violations)', '0 sampai 3', '0', 'Setiap temuan inspeksi'],
    ['Per tamu', 'kepuasan dan drunk 0 sampai 100', 'kepuasan 60, drunk 0', 'DJ, pulse, antre, stok habis, zona CEO, minum'],
], ['15%', '20%', '27%', '38%'], 'small'))
A('<h3>4.2 Rules (WHEN, IF, THEN)</h3>')
rules = [
    ['R1', 'Pemain order stok', 'Energy ≥ 1, Coin cukup; Express tidak habis', f'Express: stok bertambah sekarang, biaya x{fd(D["supplier"]["expressMult"])}. Standard: tiba besok pagi.'],
    ['R2', 'Tamu di dalam memutuskan minum (tiap tick)', f'peluang 13% x kebiasaan (0,6 sampai 1,8) x kepuasan x zona pulse', 'Stok ada: masuk bar queue. Stok 0: kepuasan −10, lost sale, alert.'],
    ['R3', 'Bar melayani (tiap tick)', f'{V["barPerBartender"]} per bartender, lalu CEO di Bar {CEO["barAuto"]}', f'Terjual, Coin +harga. Menunggu &gt; {V["barPatience"]} tick: tamu pergi, kepuasan −8, lost sale.'],
    ['R4', 'Setiap tick DJ main', 'genre DJ = genre segmen tamu', f'Fan +{fd(P["fanSat"])}, bukan fan {fd(P["offSat"])}, tanpa DJ {fd(P["noDjSat"])} kepuasan per tick, ditambah efek zona pulse.'],
    ['R5', 'Pemain posting promo', 'Energy, Coin, channel belum dipakai hari ini', 'Hype naik, bobot segmen channel naik.'],
    ['R6', 'Klub dibuka', f'tidak ada larangan; hari {W[first_open_day - 1]["weekday"]} tanpa inspeksi', f'Peluang inspeksi {int(V["inspectionBase"] * 100)}%, +{int(V["inspectionExpired"] * 100)}% jika izin minuman mati, +{int(W[-1].get("extraInspection", 0) * 100)}% di hari Minggu.'],
    ['R7', 'Inspektur tiba', f'Standard: cek {DIF["standard"]["inspectWarn"] * tick_min} menit kemudian; Relaxed: {DIF["relaxed"]["inspectWarn"] * tick_min} menit dan diumumkan sejak pagi', f'Izin minuman tidak valid: denda {f(V["liquorFine"])}; &gt; {V["crowdPermitThreshold"]} tamu tanpa crowd permit: {f(V["fine"])}; ada tamu di bawah umur: {f(V["fine"])}. Tiap temuan = 1 strike dan Rep −3.'],
    ['R8', 'Tamu sampai di pintu', f'kapasitas belum penuh; throughput 8 (+4 jika ada guard, +{CEO["doorAdmit"]} jika CEO di Door)', f'4% tamu di bawah umur. Guard menolak mereka, kecuali antrean ≥ {D["door"]["rushQueue"]}: hanya {int(D["door"]["rushCatch"] * 100)}% tertangkap. Antre 6 tick: pulang kecewa.'],
    ['R9', 'Tamu drunk ≥ 80 (tiap tick)', f'peluang {fd(V["fightChance"] * 100, 1)}% x3 jika lebih dari 40 tamu per guard patroli, x{fd(P["hotFights"])} saat pulse hot, x{fd(DIF["relaxed"]["fightMult"])} di Relaxed', f'Fight dimulai, timer {V["fightTimer"] * tick_min} menit. Lolos: Safety −15, tamu diusir, Rep −5 di laporan. {W[1]["weekday"]}: satu fight dijamin muncul pukul 00:50.'],
    ['R10', 'Pemain menekan DROP', f'ada DJ, cooldown selesai, tidak sedang pause', f'Perfect +{P["perfect"]}, good +{P["good"]}, miss {P["miss"]} energy. Miss hanya mengunci {DIF["standard"]["missCooldown"] * tick_min} menit (Relaxed {DIF["relaxed"]["missCooldown"] * tick_min}).'],
    ['R11', 'Pemain pindah zona', 'zona sudah dibangun', 'CEO berjalan sesuai tabel 3.3; efek zona aktif saat sampai.'],
    ['R12', 'Pemain membangun upgrade', 'siang, Energy ≥ 1, Coin cukup', 'Upgrade aktif sepanjang minggu; zona terbuka.'],
    ['R13', 'Night Report', 'kepuasan rata-rata semua tamu malam itu', f'≥ 70: Rep +round((sat − {D["repGain"]["pivot"]}) / {D["repGain"]["per"]}), maks +{D["repGain"]["max"]}; 55 sampai 69: +1; 40 sampai 54: 0; &lt; 40: −5.'],
    ['R14', 'Night Report', 'pendapatan kotor = cover + bar + bottle VIP', f'Pajak {int(V["taxRate"] * 100)}%, gaji, sewa, denda dipotong dari Coin.'],
    ['R15', 'Pagi berikutnya', 'tidak ada', f'Energy = {D["energyPerDay"]}, Hype −10 (+{UP["lights"]["hype"]} dengan Light Rig), DJ dan promo kosong lagi, stok Standard tiba.'],
    ['R16', 'Setiap Night Report', '3 strike, ATAU Rep 0, ATAU Coin &lt; 0 tiga hari berturut-turut', 'Defeat (bagian 4.4).'],
    ['R17', f'Akhir hari ke-{len(W)}', f'Rep ≥ {D["goal"]["rep"]} DAN strike = 0', 'Victory; selain itu Survived.'],
]
A(T(['#', 'WHEN', 'IF', 'THEN'], rules, ['5%', '22%', '30%', '43%'], 'small'))
A('<h3>4.3 Goal malam (bintang di Night Report)</h3>')
A(T(['Goal', 'Syarat'], [
    ['Open with a valid liquor license', 'Izin minuman berlaku saat Open club.'],
    ['Welcome N+ guests', f'Tamu masuk ≥ round(100 x DayBonus), misalnya {round(100 * W[0]["bonus"])} di Senin dan {round(100 * W[-1]["bonus"])} di Minggu.'],
    ['No fight left unresolved', 'Tidak ada fight yang lolos dari timer.'],
    ['End the night with a profit', 'Profit malam &gt; 0.'],
], ['40%', '60%']))
A('<p>Empat goal = 3 bintang, tiga goal = 2 bintang, dua goal = 1 bintang. Bintang hanya umpan balik; yang menentukan menang adalah Rep dan strike.</p>')
A('<h3>4.4 Kondisi akhir</h3>')
A(T(['Hasil', 'Judul di layar', 'Kondisi'], [
    ['Victory (3 bintang)', 'Veltra Night Awards', f'Akhir hari {len(W)}: Rep ≥ {D["goal"]["rep"]} dan 0 strike.'],
    ['Survived (2 atau 1 bintang)', 'Survived the Week', f'Akhir hari {len(W)} tanpa Victory. 2 bintang jika Rep ≥ {D["goal"]["rep"] - 5}, selain itu 1.'],
    ['Defeat', 'Club Sealed', 'Tiga strike.'],
    ['Defeat', 'Nobody Comes Anymore', 'Reputation 0.'],
    ['Defeat', 'Bankrupt', 'Coin di bawah nol tiga hari berturut-turut.'],
], ['22%', '24%', '54%']))
A(f'<p class="muted">Target kemenangan sama di kedua tingkat kesulitan; Relaxed hanya melunakkan malam, bukan tujuan.</p>')

# ================================================================ 5 LOOP
sec(5, 'Gameplay Loop')
A(figure(G.loop(D, W), 'Gameplay loop: daily loop (Day, Night, Report), micro loop tiap tick di malam hari, dan meta loop satu minggu'))
A('<h3>5.1 Day (Office)</h3>')
A(f'<p>Venue 3D tetap tampil di belakang HUD. Panel kiri berisi tantangan hari itu (judul, brief, goal minggu, checklist), panel kanan <i>Tonight\'s forecast</i> (perkiraan tamu, goal tamu, kapasitas, DJ, crowd match, kesulitan, selera musik). Tombol <b>Next</b> di atas dock selalu menunjukkan satu langkah berikutnya dan alasannya. Dock membuka enam tab: Stock, DJ, Promo, Staff, Permits, Club. Contoh angka hari pertama di The Basement tanpa promo: perkiraan {d1["expected"]} tamu, goal {d1["target"]} tamu, saran staf {d1["staff"]["security"]} guard dan {d1["staff"]["bartenders"]} bartender.</p>')
A('<h3>5.2 Night (Venue)</h3>')
A(f'<p>Malam berlangsung dari {V["startHour"]}:00 sampai 04:00 dalam {V["ticks"]} tick. Kedatangan tamu mengikuti kurva normal dengan puncak sekitar 00:30. Setiap tick berjalan berurutan: pengiriman Rush tiba, tamu datang dan diperiksa di pintu, bar melayani lalu tamu memesan, bottle VIP, Crowd Pulse dan kepuasan, peluang fight, Security FSM, inspeksi, tamu pulang. Waktu nyata satu malam: {fd(NIGHT_S[1], 0)} detik pada 1x, {fd(NIGHT_S[2], 0)} detik pada 2x, {fd(NIGHT_S[3], 0)} detik pada 3x; malam tutorial berjalan x{fd(TUTK)} lebih lambat ({fd(NIGHT_S[1] * TUTK, 0)} detik).</p>')
A('<h3>5.3 Night Report</h3>')
A('<p>Kartu hasil (judul, bintang, Profit, Reputation, Guests, Crowd pulse, Security, “You”), daftar goal, daftar <i>Why it went this way</i> yang dibangun dari kejadian malam itu, preview tantangan besok, dan struk (receipt) pendapatan serta pengeluaran baris per baris.</p>')
A('<h3>5.4 Week</h3>')
A(f'<p>Tujuh siklus Senin sampai Minggu dengan tantangan bertingkat (bagian 7.4). Setelah malam Minggu atau saat kalah, muncul <b>Week result</b>: judul hasil, Rep akhir, profit seminggu, strike, grafik profit per malam, daftar upgrade, dan tombol unduh log playtest. Progres tersimpan otomatis setiap pagi (localStorage).</p>')

# ================================================================ 6 UI/UX
sec(6, 'UI/UX')
A('<h3>6.1 Prinsip UX</h3>')
A(T(['Prinsip', 'Penerapan di build'], [
    ['HUD di atas venue, bukan halaman web', 'Satu kanvas 3D penuh layar selalu tampil; panel gelap transparan dengan garis tipis dan satu aksen pink melayang di atasnya.'],
    ['Prediksi sebelum keputusan', 'Forecast tamu, selera musik crowd, kebutuhan minuman per jenis, dan shortfall terlihat sebelum Open club.'],
    ['Peringatan sebelum hukuman', 'Checklist dan badge “!” di Office, lalu dialog <i>Ready to open?</i> jika ada masalah (bagian 13).'],
    ['Setiap penolakan menjelaskan solusi', 'Tombol nonaktif menulis alasannya: “No energy left today”, “Need 2.400 more”, “Sold out today”.'],
    ['Satu langkah berikutnya selalu terlihat', 'Kartu <i>Next</i> di atas dock dengan alasan singkat.'],
    ['Hasil menjelaskan sebab', 'Night Report dengan “Why it went this way” dan struk.'],
], ['32%', '68%']))
A('<h3>6.2 Peta HUD malam</h3>')
hsvg, callouts = G.hud_map(shot('ui_22_night_day6'))
A(figure(hsvg, 'Peta HUD malam (screenshot build v1.0, Sabtu, VIP dan Lounge sudah dibangun). Nomor dijelaskan di tabel berikut'))
A(T(['#', 'Elemen', 'Isi dan fungsi'], [[f'<span class="legend-num">{n}</span>', ['Resource bar', 'Jam', 'Tombol sistem', 'Monitor', 'Ticker', 'Zone bar', 'Dock malam', 'Dunia 3D'][n - 1], e(txt)] for n, *_, txt in callouts], ['6%', '18%', '76%'], 'small'))
A('<p>Saat ada kejadian, kartu alert (fight, stok, antrean, inspektur) muncul bertumpuk di kiri atas dengan tombol aksinya, dan banner merah fight atau banner inspektur muncul di tengah atas.</p>')
A('<h3>6.3 Screen flow</h3>')
A(figure(G.screen_flow(), 'Screen flow build v1.0'))
A('<h3>6.4 Layar utama</h3>')
A(grid([
    ('ui_02_clubs_difficulty', 'Pick your club', 'Tiga club, nama club, warna neon, dan tingkat kesulitan.'),
    ('ui_03_look', 'Your look', 'Membuat avatar CEO: body, rambut, atasan, bawahan, sepatu, aksesori.'),
    ('ui_07b_stock_cart', 'Office: Stock', 'Supplier Express/Standard, gauge kebutuhan, Recommended order, shortfall.'),
    ('ui_08_staff_rule', 'Office: Staff', 'Aturan guard dan bartender ditulis dengan jumlah saran dan gaji.'),
    ('ui_17_report_day1', 'Night Report', 'Kartu hasil, goal, alasan, preview besok, dan struk.'),
    ('ui_24_week_result', 'Week result', 'Hasil minggu, grafik profit per malam, upgrade, unduh log.'),
]))
A(f'<div class="cap">Gambar {FIGN[0] + 1}. Layar utama build v1.0</div>'); FIGN[0] += 1
A('<h3>6.5 Kontrol</h3>')
A(T(['Aksi', 'Mouse', 'Keyboard', 'Sentuh (tablet)'], [
    ['Menekan tombol, tab, kartu', 'Klik', 'Tab + Enter (fokus terlihat)', 'Tap'],
    ['Melayani minuman', 'Klik bubble di atas bar', 'tidak ada', 'Tap bubble (area tap diperbesar x' + fd(HITK) + ')'],
    ['Pindah zona CEO', 'Klik tombol zona atau lantai zona', 'Z Door, X Bar, C Dance floor, V Lounge, B VIP', 'Tap tombol zona atau lantai'],
    ['DROP', 'Klik tombol DROP', 'F', 'Tap DROP'],
    ['Send security', 'Klik tombol di banner/alert atau cincin fight', 'S', 'Tap'],
    ['Happy hour / Close door', 'Klik tombol CEO Call', 'Q (Happy hour)', 'Tap'],
    ['Pause / kecepatan', 'Tombol pause, 1x, 2x, 3x', 'Space, 1, 2, 3', 'Tap'],
    ['Kamera', 'Scroll zoom, drag geser', 'tidak ada', 'Pinch zoom, drag geser'],
    ['AI view, musik, Help', 'Tombol kanan atas', 'I, M, Esc', 'Tap'],
], ['26%', '26%', '26%', '22%'], 'small'))
A('<h3>6.6 Tutorial Day 1</h3>')
A(f'<p>Tutorial berupa <i>coach mark</i> yang menyorot kontrol asli, bukan layar terpisah. Tutorial bisa dilewati (Skip tutorial), tidak pernah memblokir input, diingat di browser, dan bisa diulang dari Help. Malam tutorial berjalan x{fd(TUTK)} lebih lambat. Langkah fight di tutorial memancing satu fight setelah ada lebih dari 12 tamu dan memberi waktu tambahan 3 tick.</p>')
A(T(['#', 'Fase', 'Teks coach mark (dari game)'], [[str(i + 1), ph.title(), e(tx.replace('’', "'"))] for i, (ph, tx) in enumerate(STEPS)], ['5%', '10%', '85%'], 'small'))
A('<div style="width:76%;margin:0 auto">' + grid([
    ('ui_05_tutorial_dj', 'Langkah 1: Book a DJ', 'Kartu DJ dengan persentase crowd yang suka.'),
    ('ui_14_night_tutorial_drop', 'Langkah 7: DROP', 'Ring menutup di beat; DROP berdenyut saat crowd dingin.'),
]) + '</div>')
A(f'<div class="cap">Gambar {FIGN[0] + 1}. Coach mark tutorial pada kontrol asli</div>'); FIGN[0] += 1
A('<h3>6.7 Feedback design</h3>')
A(T(['Kejadian', 'Visual', 'Audio'], [
    ['Penjualan', 'Angka +Coin melayang dari bar, takings bertambah', 'Blip pendek'],
    ['DROP', f'PERFECT/GOOD/OFF BEAT besar di venue, toast dengan selisih ms', 'Horn; filter lagu terbuka lebar (good) atau tercekik sesaat (miss)'],
    ['Crowd Pulse', 'Detak jantung membesar di setiap kick, warna zona chill/groove/hot', 'Lagu ikut terfilter sesuai energy crowd'],
    ['Stok menipis / habis', 'Rak kuning lalu merah, alert dengan Rush', 'tidak ada'],
    ['Fight', 'Banner merah + hitung mundur, cincin di venue, guard berlari', 'tidak ada'],
    ['Inspektur', 'Banner ungu dengan jam pemeriksaan, pin di venue', 'tidak ada'],
    ['Aksi ditolak', 'Toast merah dengan alasan dan solusi', 'tidak ada'],
    ['Hasil malam', 'Angka menghitung naik, bintang, struk', 'Musik lounge'],
], ['22%', '50%', '28%'], 'small'))
A('<h3>6.8 Catatan aksesibilitas</h3>')
A('<ul>'
  '<li>Semua aksi malam bisa dilakukan dengan keyboard, mouse, atau sentuh; game bisa di-pause kapan saja dan Help otomatis menjeda malam.</li>'
  '<li>Fokus keyboard terlihat (outline pink), tombol ikon punya <i>aria-label</i>, dialog memakai <i>role="dialog"</i>, tumpukan alert memakai <i>aria-live</i>.</li>'
  '<li>Pengaturan sistem <i>prefers-reduced-motion</i> dihormati: animasi angka dan gerak dunia dimatikan.</li>'
  '<li>Warna tidak pernah menjadi satu-satunya penanda: status selalu disertai teks (misalnya “short 40”, “Expired”, “Overheated”).</li>'
  f'<li>Mode <b>Relaxed</b> memperlebar jendela DROP x{fd(WIDE)} ({round(PERF_MS * WIDE)} ms perfect, {round(GOOD_MS * WIDE)} ms good), memperlambat fight, dan mengumumkan inspeksi sejak pagi.</li>'
  '<li>Musik bisa dimatikan (M); tidak ada suara yang membawa informasi penting.</li>'
  '<li>Keterbatasan: teks hanya bahasa Inggris, tombol keyboard belum bisa diubah, ukuran teks belum bisa diatur (bagian 14).</li></ul>')

# ================================================================ 7 LEVEL DESIGN
sec(7, 'Level Design')
A('<h3>7.1 Venue dan zona</h3>')
A(figure(G.zone_map(ZRECT, ZLABEL, Z, {z for z, zz in Z.items() if zz.get('needs')}), 'Denah zona venue (tampak atas, dibaca dari koordinat zona di <i>render.ts</i>)'))
A(T(['Area', 'Fungsi gameplay', 'Keputusan pemain'], [
    ['Door (tenggara)', 'Kapasitas, antrean, cek ID, tempat inspektur memeriksa', 'Jumlah guard; kapan CEO berdiri di Door; Close door'],
    ['Island bar (tengah)', 'Sumber pendapatan utama, hazard antrean', 'Bartender, stok, Rush, melayani sendiri, CEO di Bar'],
    ['Dance floor + stage (utara)', 'Sumber kepuasan dan pulse, tempat fight paling sering', 'Genre DJ, DROP, patroli guard, CEO di Dance floor'],
    ['Lounge (tengah, terkunci)', 'Sofa: kapasitas dan kepuasan tambahan', 'Kapan membangun Lounge; CEO di Lounge'],
    ['VIP (barat, terkunci)', 'Bottle service tamu Premium', 'Kapan membangun VIP; promo Influencer'],
], ['24%', '40%', '36%'], 'small'))
A(f'<p>Rute patroli guard berupa {len(data["PATROL"])} waypoint melingkari dance floor dan lounge. Guard pertama selalu menjaga pintu.</p>')
A(grid([
    ('render_10_night_ceo_locked', 'Zona terkunci', 'Lounge dan VIP gelap di balik tali sebelum dibangun.'),
    ('render_27_night_after', 'Setelah upgrade', 'Lounge, VIP, dan Light Rig aktif di venue yang sama.'),
]))
A(f'<div class="cap">Gambar {FIGN[0] + 1}. Venue sebelum dan sesudah upgrade</div>'); FIGN[0] += 1
A('<h3>7.2 Tiga club</h3>')
A(T(['Club', 'Distrik', 'Kapasitas', 'Demand dasar', 'Cover', 'Sewa/malam', 'Walk-in (genre)', 'Win bot smart'], [
    [f'<b>{c["name"]}</b>', c['area'], str(c['capacity']), str(c['baseDemand']), str(c['cover']), f(c['rent']), f'{D["segments"][c["local"]]["name"]} ({D["segments"][c["local"]]["genre"]})',
     pct(win('smart' if k == 'basement' else f'smart@{k}'))] for k, c in CL.items()], ['15%', '15%', '10%', '11%', '8%', '11%', '18%', '12%'], 'num small'))
A('<p>Satu gedung 3D dipakai untuk ketiga club; yang berubah adalah angka di atas, nama, warna neon, dan gaya papan nama (neon, wave, marquee). The Basement adalah club acuan untuk balancing.</p>')
A('<h3>7.3 Challenge flow tujuh hari</h3>')
A(figure(G.challenge(W, D), 'Pengali tamu per hari dan twist harian: introduce, practice, escalate, climax'))
A(T(['Hari', 'Tahap', 'Judul', 'Brief di game (teks asli)', 'Skill yang dilatih'], [
    [w['weekday'], w['stage'], f'<b>{e(w["title"])}</b>', e(w['brief']), s] for w, s in zip(W, [
        'Book DJ yang cocok, membaca HUD', 'Respons fight, rencana stok dua hari', 'Stok tanpa Express, kapasitas',
        'Prioritas energy: izin vs promo', 'Semua sistem sekaligus', 'Menjawab rival dengan upgrade', 'Izin keramaian, eksekusi akhir'])],
    ['11%', '10%', '14%', '43%', '22%'], 'small'))
A('<h3>7.4 Pacing</h3>')
A(f'<p><b>Dalam satu hari:</b> siang tenang tanpa batas waktu, malam tegang dengan puncak tamu sekitar 00:30 dan inspeksi antara tick 24 dan 53 (00:00 sampai 02:25), lalu Night Report yang tenang. <b>Dalam satu minggu:</b> pengali tamu naik dari x{fd(W[0]["bonus"], 2)} (Senin) ke x{fd(W[-1]["bonus"], 2)} (Minggu), sementara Hype turun 10 setiap pagi. Pemain harus terus menambah promo, menjaga Rep, dan membeli upgrade untuk mengikuti kurva itu. Setiap malam dimulai dalam keadaan pause di kartu “Doors open at 22:00”, dan kecepatan kembali ke 1x.</p>')
A('<h3>7.5 Tingkat kesulitan</h3>')
dr, ds = DIF['relaxed'], DIF['standard']
A(T(['Parameter', 'Relaxed', 'Standard'], [
    ['Coin awal', f(dr['coin']), f(ds['coin'])],
    ['Peluang fight', f'x{fd(dr["fightMult"])}', f'x{fd(ds["fightMult"])}'],
    ['Waktu menghentikan fight', f'{(V["fightTimer"] + dr["fightTimerAdd"]) * tick_min} menit', f'{(V["fightTimer"] + ds["fightTimerAdd"]) * tick_min} menit'],
    ['Inspeksi', f'diumumkan pagi hari, cek {dr["inspectWarn"] * tick_min} menit setelah tiba', f'mendadak, cek {ds["inspectWarn"] * tick_min} menit setelah tiba'],
    ['Jendela DROP', f'x{fd(WIDE)} lebih lebar', 'normal'],
    ['Kunci setelah DROP miss', f'{dr["missCooldown"] * tick_min} menit', f'{ds["missCooldown"] * tick_min} menit'],
    ['Tujuan menang', 'sama', 'sama'],
    [f'Win rate bot smart ({NB} minggu)', pct(win('smart@relaxed')), pct(win('smart'))],
], ['34%', '33%', '33%'], 'small'))

# ================================================================ 8 NARRATIVE
sec(8, 'Narrative')
A('<p>NYXERON adalah game sistem, jadi narasi berfungsi sebagai bingkai motivasi dan konteks, bukan cerita sinematik. Narasi disampaikan lewat teks singkat di tempat pemain sudah melihat: brief harian, preview besok, alasan di Night Report, dan judul hasil minggu. Tidak ada cutscene.</p>')
A('<h3>8.1 Dunia: Veltra City</h3>')
A(f'<p>Kota pelabuhan fiksi yang hidup di malam hari, dengan aturan ketat: izin per jenis usaha, batas kerumunan, cek usia, dan pajak hiburan {int(V["taxRate"] * 100)}%. Tiga club yang bisa dipilih mewakili tiga wajah kota:</p>')
A(T(['Club', 'Deskripsi di game'], [[f'<b>{c["name"]}</b> ({c["area"]})', e(c['blurb'])] for c in CL.values()], ['30%', '70%']))
A('<h3>8.2 Konflik dan rival</h3>')
rv = next((w for w in W if w.get('rivalHype')), None)
A(f'<p>Konflik utama adalah satu minggu pembuktian di depan kota, ditutup <b>Veltra Night Awards</b> bagi yang menang. Rival club <b>Obsidian</b> muncul di hari {rv["weekday"] if rv else "Sabtu"}: promo besar mereka mencuri sorotan (Hype −{rv["rivalHype"] if rv else 15}), dan brief menyarankan Light Rig atau VIP Room untuk merebut crowd kembali. Tantangan lain datang dari kota sendiri: inspektur dan izin yang habis.</p>')
A('<h3>8.3 Karakter</h3>')
A(T(['Karakter', 'Peran gameplay', 'Bentuk di game'], [
    ['<b>The CEO</b> (pemain)', 'Avatar yang berjalan ke zona di malam hari', 'Dibuat pemain di <i>Your look</i>; tag YOU di venue; tidak punya dialog agar pemain merasa “ini saya”.'],
] + [[f'<b>{t["name"]}</b>', f'DJ {t["genre"]}, fee {f(t["fee"])}, fame {t["fan"]}{", butuh Level " + str(t["minLevel"]) if t["minLevel"] > V["level"] else ""}',
      'Potret dan model 3D di panggung; kartu DJ dengan bintang fame' + ('; terkunci di build ini (Level 5 adalah rencana lanjutan)' if t['minLevel'] > V['level'] else '')] for t in D['talent'].values()] + [
    ['<b>Security guards</b>', 'Agen Security FSM', 'Rompi hi-vis dan senter; label state di AI view.'],
    ['<b>Bartenders</b>', 'Kapasitas bar', 'Berdiri di balik island bar dengan animasi melayani.'],
    ['<b>Inspector</b>', 'Inspeksi mendadak', 'Banner, pin, dan hasil di laporan (tanpa model khusus).'],
    ['<b>Tamu</b>', 'Guest FSM, lima segmen', 'Manusia ber-rig dengan pakaian acak; segmen dibedakan oleh selera musik dan minuman, bukan suku, agama, atau gender.'],
], ['18%', '36%', '46%'], 'small'))
A(img('render_25_guests_closeup', 'Tamu dan staf di venue (model tubuh MakeHuman CC0, pakaian dan animasi dari script Blender tim)', '80%'))
A('<h3>8.4 Segmen tamu</h3>')
A(T(['Segmen', 'Genre favorit', 'Minuman favorit', 'Datang lewat'], [
    [s['name'], s['genre'], ', '.join(f'{D["drinks"][k]["name"]} {int(v * 100)}%' for k, v in sorted(s['pref'].items(), key=lambda x: -x[1]) if v > 0),
     ', '.join([D['channels'][c]['name'] for c, ch in D['channels'].items() if ch['seg'] == sid] + [CL[c]['name'] + ' (walk-in)' for c in CL if CL[c]['local'] == sid] + (['VIP Room'] if sid == 'premium' else []))]
    for sid, s in D['segments'].items()], ['16%', '14%', '42%', '28%'], 'small'))
A('<h3>8.5 Nada dan etika konten</h3>')
A('<p>Nada stylish dan ringan. Alkohol selalu punya konsekuensi: tamu yang terlalu banyak minum menjadi rowdy lalu bisa berkelahi; izin minuman wajib; cek usia wajib. Perkelahian hanya berupa ikon dan cincin, tanpa kekerasan grafis. Soft drink selalu tersedia. Tidak ada merek minuman atau platform asli: channel promo memakai nama fiksi (Lumo, Reelr, Buzzline). Tidak ada konten seksual, gacha, loot box, atau iklan. Layar judul menampilkan label 18+ dan ringkasan konten.</p>')

# ================================================================ 9 GAME AI
sec(9, 'Game AI')
A(f'<p>AI di NYXERON memakai <b>finite state machine (FSM)</b> karena perilaku tamu dan security berupa kondisi yang jelas, bisa dijelaskan ke pemain, dan bisa diuji. Seluruh AI berjalan di <i>sim.ts</i> tanpa DOM dan deterministik per seed. Ada {NTESTS} test otomatis di <i>sim.test.ts</i>, termasuk test perilaku Security FSM, Crowd Pulse, dan zona CEO.</p>')
A('<h3>9.1 Guest FSM</h3>')
A(figure(G.guest_fsm(D), 'Guest FSM: state tamu dan transisinya'))
A(T(['State', 'Masuk ketika', 'Perilaku'], [
    ['Queue', 'Tamu dibuat oleh kurva kedatangan', f'Menunggu di pintu; pulang setelah 6 tick (+{CEO["doorPatience"]} jika CEO di Door).'],
    ['Dance', 'Default di dalam', 'Posisi di dance floor berganti setiap lagu (5 tick).'],
    ['Lounge', '1 dari 6 lagu, hanya jika Lounge dibangun', f'Duduk di sofa, +{fd(UP["lounge"]["sat"])} kepuasan per tick.'],
    ['Bar', 'Tamu punya pesanan di bar queue', f'Kepuasan −1,5 per tick menunggu; pergi setelah {V["barPatience"]} tick.'],
    ['Rowdy', f'drunk ≥ {AI["rowdyDrunk"]}', 'Target guard patroli untuk ditenangkan.'],
    ['Fight', f'drunk ≥ {AI["fightDrunk"]} dan lolos roll peluang (R9)', 'Berhenti memesan; timer alert berjalan.'],
    ['Leave', 'Lama tinggal (18 sampai 43 tick) habis, atau kepuasan &lt; 25 (20% per tick)', 'Kepuasannya masuk rata-rata malam.'],
], ['12%', '38%', '50%'], 'small'))
A('<p>Drunk tamu turun 0,5 per tick dan naik sesuai minuman (Beer +9, Vodka Mix +15, Whisky +14, Cocktail +13, Soft Drink 0).</p>')
A('<h3>9.2 Security FSM</h3>')
A(figure(G.security_fsm(D), 'Security FSM: patrol, respond, calm, return; guard pertama tetap di pintu'))
A(T(['Parameter', 'Nilai', 'Arti'], [
    ['guardSpeed', f'{fd(AI["guardSpeed"])} tile/tick', 'Kecepatan jalan guard'],
    ['detectRadius', f'{fd(AI["detectRadius"])} tile', 'Radius guard patroli melihat fight atau tamu rowdy'],
    ['rowdyDrunk / fightDrunk', f'{AI["rowdyDrunk"]} / {AI["fightDrunk"]}', 'Ambang state tamu'],
    ['calmDrunk', f'−{AI["calmDrunk"]}', 'Pengurangan drunk saat ditenangkan'],
    ['reach', f'{fd(AI["reach"])} tile', 'Jarak dianggap sampai'],
    ['fightTimer', f'{V["fightTimer"]} tick ({V["fightTimer"] * tick_min} menit)', 'Batas waktu guard sampai (Relaxed +' + str(DIF['relaxed']['fightTimerAdd']) + ' tick)'],
], ['28%', '24%', '48%'], 'num small'))
A('<p>Persepsi guard patroli berurutan: fight lebih dulu, lalu tamu rowdy paling mabuk yang belum ditangani guard lain. Perintah <i>Send security</i> memilih guard bebas terdekat (greedy). Jika hanya ada guard pintu, perintah ditolak dengan alasan “No security on the floor. Hire more for tomorrow.” Tombol AI view (I) menampilkan label state, radius deteksi, dan panel AI monitor.</p>')
A(img('render_14_night_ai_fight', 'AI view: label state tiap guard (DOOR, PATROL, RESPOND), radius deteksi, dan panel AI monitor saat fight', '86%'))
A('<h3>9.3 Crowd Pulse</h3>')
A(figure(G.pulse(D), 'Crowd Pulse: energy crowd, BPM jantung (70 + 0,9 x energy), dan efek tiap zona'))
bpms = ', '.join(f'{g} {b}' for g, b in data['BPM'].items())
A(f'<p>BPM lagu per genre: {bpms}. Lagu yang lebih cepat mendorong energy lebih tinggi. Spam DROP mendorong lantai ke zona hot sehingga fight x{fd(P["hotFights"])} lebih mungkin; bot <i>spamDrop</i> mengalami {fd(BAL["spamDrop"]["fights"])} fight per minggu dibanding {fd(smart["fights"])} untuk bot smart (bagian 10.4). DROP dinilai terhadap jam audio lagu yang sedang diputar, bukan jam layar, sehingga tap selaras dengan kick yang terdengar.</p>')
A('<h3>9.4 Aturan pintu sebagai AI sederhana</h3>')
A(f'<p>Guard pintu memeriksa semua ID, kecuali saat antrean ≥ {D["door"]["rushQueue"]} orang: ia terburu-buru dan hanya menangkap {int(D["door"]["rushCatch"] * 100)}% tamu di bawah umur. CEO yang berdiri di Door tidak pernah melewatkan satu pun. Aturan ini membuat pilihan zona CEO punya risiko nyata saat inspeksi.</p>')

# ================================================================ 10 BALANCING
sec(10, 'Balancing')
A('<h3>10.1 Ekonomi: tabel data (dibaca dari kode)</h3>')
A('<div class="two"><div>' + T(['Minuman', 'Modal', 'Harga', 'Drunk'], [[d['name'], str(d['cost']), str(d['price']), f'+{d["drunk"]}'] for d in D['drinks'].values()], None, 'num small')
  + T(['DJ', 'Genre', 'Fee', 'Fame', 'Level'], [[t['name'].replace('DJ ', ''), t['genre'], f(t['fee']), str(t['fan']), str(t['minLevel'])] for t in D['talent'].values()], None, 'num small')
  + T(['Izin (30 hari)', 'Biaya'], [[p['name'], f(p['cost'])] for p in D['permits'].values()], None, 'num small')
  + '</div><div>' + T(['Channel', 'Biaya', 'Hype', 'Segmen'], [[c['name'], f(c['cost']), f'+{c["hype"]}', D['segments'][c['seg']]['name']] for c in D['channels'].values()], None, 'num small')
  + T(['Lainnya', 'Nilai'], [
      ['Gaji guard (guard pintu gratis)', f(V['securityWage'])], ['Gaji bartender', f(V['bartenderWage'])], ['Pajak hiburan', f'{int(V["taxRate"] * 100)}%'],
      ['Denda izin minuman / lainnya', f'{f(V["liquorFine"])} / {f(V["fine"])}'], ['Express / Rush', f'x{fd(D["supplier"]["expressMult"])} / x{fd(D["supplier"]["emergencyMult"])}'],
      ['Minuman per tamu (forecast)', fd(V['drinksPerGuest'])], ['Margin Recommended order', f'x{fd(D["supplier"]["safety"], 2)}']], None, 'num small')
  + '</div></div>')
A('<h3>10.2 Formula inti</h3>')
A(f'<div class="formula">Expected guests = demand club x (0,4 + Hype/100) x (0,7 + 0,6 x Rep/100) x DayBonus</div>')
A(f'<div class="formula">Forecast minuman = min(expected, kapasitas x 1,6) x {fd(V["drinksPerGuest"])} x porsi segmen x preferensi minuman<br>Recommended order = forecast x {fd(D["supplier"]["safety"], 2)} − stok di rak, dibulatkan ke atas per 10</div>')
A('<div class="formula">Profit malam = (cover + bar + bottle VIP) − pajak − modal minuman terjual − gaji − sewa − fee DJ − promo − izin/30 − premium Express − premium Rush − denda</div>')
A(f'<div class="formula">Rep malam (kepuasan ≥ 70) = min({D["repGain"]["max"]}, round((kepuasan − {D["repGain"]["pivot"]}) / {D["repGain"]["per"]})); contoh: kepuasan 75 memberi +{repdelta(75)}, 85 memberi +{repdelta(85)}, 95 memberi +{repdelta(95)}</div>')
A('<h3>10.3 Metode: bot playtest</h3>')
A(f'<p>Bot memainkan simulasi yang sama dengan game (tanpa layar), satu minggu penuh per seed. Tabel di bawah dihitung ulang dari kode saat dokumen dibangun: {NB} minggu per strategi, seed {data["seed0"]} sampai {data["seed0"] + NB - 1}. Ini setara dengan <i>BALANCE=1 npm test</i>.</p>')
A(T(['Strategi bot', 'Perilaku'], [
    ['smart', 'Promo Lumo + DJ Mira (House), izin saat perlu, Recommended order, upgrade berurutan dengan cadangan Coin, staf 4 sampai 5 guard dan 4 bartender; malam: tangani alert, pilih zona sesuai prioritas, layani 3 pesanan, DROP di beat (70% perfect).'],
    ['noUpgrades / noZones / barOnly', 'Sama seperti smart, tetapi tanpa upgrade / CEO diam di Door / CEO diam di Bar.'],
    ['mismatch', 'Smart ditambah promo Buzzline (crowd Techno) untuk DJ House: menguji crowd matching.'],
    ['spamDrop / noDrop', 'DROP setiap cooldown selesai / tidak pernah DROP.'],
    ['idle', 'Tidak melakukan apa pun (batas bawah).'],
    ['@relaxed, @pier, @skyline', 'Smart di tingkat Relaxed atau di club lain.'],
], ['26%', '74%'], 'small'))
A('<h3>10.4 Hasil bot v1.0 (build yang dinilai)</h3>')
order = ['smart', 'noUpgrades', 'noZones', 'barOnly', 'mismatch', 'spamDrop', 'noDrop', 'idle', 'smart@relaxed', 'idle@relaxed', 'smart@pier', 'smart@skyline']
rows = []
for k in [k for k in order if k in BAL] + [k for k in BAL if k not in order]:
    b = BAL[k]
    rows.append([k, pct(b['victory'] / b['n']), pct(b['survived'] / b['n']), pct(b['defeat'] / b['n']), fd(b['rep']), f(b['profitNight']), fd(b['stockouts']), fd(b['fights']), fd(b['unresolved']), f'{fd(b["groove"], 0)}%', fd(b['upgrades'])])
A(T(['Strategi', 'Victory', 'Survived', 'Defeat', 'Rep akhir', 'Profit/malam', 'Stockout/mgg', 'Fight/mgg', 'Fight lolos', 'Groove', 'Upgrade'], rows, ['14%'] + ['8.6%'] * 10, 'num small'))
bal10 = os.path.join(REPO, 'docs', 'devlog', 'data', 'balance_v10.txt')
A(f'<p class="muted" style="font-size:8pt">Dihitung {data["generated"][:10]} dari kode build. {"Tabel konsol yang sama juga tersimpan di docs/devlog/data/balance_v10.txt." if os.path.exists(bal10) else ""}</p>')
obs = [
    f'Skill berpengaruh: smart menang {pct(win("smart"))}, idle {pct(win("idle"))} ({pct(BAL["idle"]["defeat"] / BAL["idle"]["n"])} defeat).',
    f'Crowd matching berpengaruh: mismatch hanya menang {pct(win("mismatch"))} walau profit per malamnya {f(BAL["mismatch"]["profitNight"])} (setara smart). Rep, bukan Coin, yang membedakan.',
    f'Upgrade dan zona CEO berpengaruh: tanpa upgrade {pct(win("noUpgrades"))}, tanpa pindah zona {pct(win("noZones"))}, diam di bar {pct(win("barOnly"))}.',
    f'DROP berpengaruh dua arah: noDrop groove {fd(BAL["noDrop"]["groove"], 0)}% dan menang {pct(win("noDrop"))}; spamDrop groove {fd(BAL["spamDrop"]["groove"], 0)}%, fight {fd(BAL["spamDrop"]["fights"])} per minggu, menang {pct(win("spamDrop"))}.',
    f'Relaxed lebih mudah: smart@relaxed menang {pct(win("smart@relaxed"))}.',
]
if 'smart@skyline' in BAL and win('smart@skyline') > 0.95:
    obs.append(f'Skyline 88 masih terlalu mudah bagi bot ({pct(win("smart@skyline"))}). Dicatat sebagai temuan terbuka (bagian 14.1).')
A('<ul>' + ''.join(f'<li>{o}</li>' for o in obs) + '</ul>')
A('<h3>10.5 Sweep parameter v1.0</h3>')
A(f'<p>Satu nilai diubah, yang lain tetap; {data["sweepWeeks"]} minggu per baris. Baris berwarna adalah nilai di build.</p>')
srows = []
for s in SW:
    for k, r in s['rows'].items():
        cls = ' class="cur"' if s['current'] else ''
        srows.append((cls, [s['label'], fd(s['value'], 3).rstrip('0').rstrip(','), k, pct(r['victory'] / r['n']), fd(r['rep']), fd(r['stockouts']), f(r['lostSales']), fd(r['fights']), fd(r['unresolved'], 2)]))
hdr = ['Parameter', 'Nilai', 'Bot', 'Victory', 'Rep', 'Stockout/mgg', 'Lost sales/mgg', 'Fight/mgg', 'Fight lolos']
A('<table class="num small"><thead><tr>' + ''.join(f'<th>{h}</th>' for h in hdr) + '</tr></thead><tbody>'
  + ''.join(f'<tr{c}>' + ''.join(f'<td>{x}</td>' for x in r) + '</tr>' for c, r in srows) + '</tbody></table>')
sp = {s['value']: s['rows'] for s in sweep('repGain.pivot')}
dp = {s['value']: s['rows'] for s in sweep('venue.drinksPerGuest')}
cur_p, cur_d = D['repGain']['pivot'], V['drinksPerGuest']
notes = []
if V05['pivot'] in sp and cur_p in sp:
    a, b = sp[V05['pivot']], sp[cur_p]
    notes.append(f'Kurva Rep v0.5 (pivot {V05["pivot"]}) membuat bot smart menang {pct(a["smart"]["victory"] / a["smart"]["n"])} dan bot tanpa upgrade {pct(a["noUpgrades"]["victory"] / a["noUpgrades"]["n"])}: upgrade tidak dibutuhkan. Dengan pivot {cur_p}: {pct(b["smart"]["victory"] / b["smart"]["n"])} dan {pct(b["noUpgrades"]["victory"] / b["noUpgrades"]["n"])}.')
if V05['drinksPerGuest'] in dp and cur_d in dp:
    a, b = dp[V05['drinksPerGuest']]['smart'], dp[cur_d]['smart']
    notes.append(f'Dengan forecast lama {V05["drinksPerGuest"]} minuman per tamu, bot smart yang memakai Recommended order tetap kehabisan stok {fd(a["stockouts"])} kali dan kehilangan {f(a["lostSales"])} penjualan per minggu. Dengan {fd(cur_d)}: {fd(b["stockouts"])} kali dan {f(b["lostSales"])}.')
A('<ul>' + ''.join(f'<li>{n}</li>' for n in notes) + '</ul>')
A('<h3>10.6 Hasil bot v0.3 (Devlog 02) sebagai pembanding</h3>')
v03 = []
for line in rd(os.path.join(REPO, 'docs', 'devlog', 'data', 'balance_final_v03.txt')).splitlines():
    c = [x.strip() for x in line.split('│')]
    if len(c) > 10 and c[1] and c[1] != '(index)':
        v03.append(c[1:12])
if v03:
    A(T(['Strategi', 'Victory', 'Survived', 'Defeat', 'Profit/malam', 'Rep akhir', 'Fight/mgg', 'Fight lolos', 'Calm', 'Respons (menit)', 'Groove'],
        [[r[0], pct(int(r[1]) / 200), pct(int(r[2]) / 200), pct(int(r[3]) / 200), f(float(r[4])), fd(float(r[5])), fd(float(r[6])), fd(float(r[7])), f(float(r[8])), fd(float(r[9])), f'{fd(float(r[10]), 0)}%'] for r in v03],
        ['14%'] + ['8.6%'] * 10, 'num small'))
A(f'<p>Di v0.3 bot smart menang 81% dan Skyline 88 sudah 100%. v0.3 belum punya zona CEO, upgrade, dan tingkat kesulitan. Sweep v0.3 menetapkan kecepatan guard 2,6 (1,5 terlalu lambat: menang 20%; 3,5 terlalu kuat: 98,5%), radius deteksi 3,2 (fight turun dari 25,9 ke 14,4 per minggu), timer fight 4 tick, dan target Rep 65. Nilai itu dipertahankan di v1.0; sweep guard speed v1.0 ada di tabel 10.5.</p>')

# ================================================================ 11 PROGRESSION
sec(11, 'Progression')
A('<p>Progres di build v1.0 terjadi dalam satu minggu, pada tiga skala.</p>')
A(T(['Skala', 'Yang tumbuh', 'Cara mendapatkannya', 'Yang dilihat pemain'], [
    ['Malam', 'Bintang (0 sampai 3), Coin', '4 goal malam; profit', 'Bintang besar, struk, angka menghitung naik'],
    ['Minggu: Reputation', f'Rep {D["start"]["rep"]} ke goal {D["goal"]["rep"]}', 'Kepuasan rata-rata ≥ 70 setiap malam (R13)', 'Meter Rep dengan goal di HUD, delta Rep di laporan'],
    ['Minggu: club', 'Lounge, Light Rig, VIP Room', 'Profit dibelanjakan di tab Club', 'Area venue terbuka, zona CEO baru, efek di laporan (bottle VIP, groove)'],
    ['Minggu: tantangan', 'Pengali tamu, inspeksi, rival', 'Otomatis per hari (bagian 7.3)', 'Brief harian dan preview besok'],
    ['Akhir minggu', 'Victory, Survived, Defeat', 'Rep dan strike di hari 7', 'Week result dengan bintang dan grafik profit'],
], ['16%', '22%', '30%', '32%'], 'small'))
A('<h3>11.1 Kurva Reputation</h3>')
A(T(['Kepuasan rata-rata malam'] + [str(x) for x in (35, 45, 60, 70, 75, 80, 85, 90, 95)], [['Delta Rep'] + [f'{repdelta(x):+d}' for x in (35, 45, 60, 70, 75, 80, 85, 90, 95)]], None, 'num'))
A(f'<p>Dari Rep {D["start"]["rep"]}, pemain butuh +{D["goal"]["rep"] - D["start"]["rep"]} dalam {len(W)} malam, rata-rata sekitar +{fd((D["goal"]["rep"] - D["start"]["rep"]) / len(W))} per malam. Kepuasan rata-rata harus konsisten di atas 70, yang sulit dicapai tanpa DJ yang cocok, zona CEO yang tepat, dan upgrade. Setiap fight yang lolos −5 dan setiap temuan inspeksi −3.</p>')
A('<h3>11.2 Rencana upgrade dalam minggu</h3>')
A(f'<p>Brief harian menyarankan Lounge di {W[UP["lounge"]["best"] - 1]["weekday"]} (rush +15%), Light Rig di {W[UP["lights"]["best"] - 1]["weekday"]}, dan VIP Room di {W[UP["vip"]["best"] - 1]["weekday"]}, sebelum Sabtu (rival) dan Minggu (finale). Dengan bot smart, upgrade pertama terjadi rata-rata hari {fd(smart["upgDay"])}, dan Relaxed (Coin awal lebih besar) memungkinkan upgrade sejak hari {fd(rel["upgDay"])}.</p>')
A(img('ui_23_report_day5', 'Night Report hari Jumat setelah upgrade: tiga bintang, zona CEO terlama, dan struk', '86%'))

# ================================================================ 12 PLAYTEST
sec(12, 'Playtesting dan Gameplay Metrics')
A('<div class="box acc"><b>Penting.</b> Semua playtest di bagian ini dilakukan oleh <b>agen AI berpersona</b> (model bahasa yang memainkan build asli di browser lewat Chromium dan Playwright), <b>bukan pemain manusia</b>. Agen hanya melihat layar dan memakai input yang sama dengan pemain (klik, keyboard, screenshot), tidak membaca kode, dan tidak memakai cheat. Data ini dipakai sebagai bukti awal; uji dengan pemain manusia masuk rencana lanjutan (bagian 14).</div>')
A('<h3>12.1 Protokol</h3>')
A(T(['Bagian', 'Isi'], [
    ['Pertanyaan desain', '(1) Apakah pemain baru paham apa yang harus dilakukan di Day 1 tanpa penjelasan lisan? (2) Apakah tantangan satu minggu bisa dicapai dan terasa adil? (3) Bagian mana yang paling membingungkan?'],
    ['Penguji', '5 agen AI dengan persona berbeda, diturunkan dari target player (bagian 2): AI-P1 pemula kasual, AI-P2 perencana min-max, AI-P3 pemain aksi/ritme, AI-P4 pemain hati-hati, AI-P5 pemain tidak sabar.'],
    ['Prosedur', 'Chromium 1600 x 1000, save dihapus, instruksi hanya teks halaman itch.io. Satu minggu atau sampai kalah, maksimal 60 menit nyata. Think-aloud singkat per hari. Setelah sesi: metrik dari state game dan rating 1 sampai 5.'],
    ['Metrik', 'M1 detik sampai Open club pertama, M2 hasil dan Rep akhir, M3 aksi invalid, M4 alert terlewat dan fight lolos, M5 DROP, M6 stockout dan lost sales, M7 Help dibuka, M8 rating kejelasan, keseruan, kesulitan.'],
    ['Data mentah', 'docs/playtest/v05/ dan docs/playtest/v10/ (AI-P1.json sampai AI-P5.json, log AI-P*_log.json, catatan .md, screenshot, SUMMARY.md) dan protocol.md.'],
], ['18%', '82%'], 'small'))
A('<h3>12.2 Hasil uji agen AI pada build v0.5</h3>')
na = lambda v: 'tidak terukur' if v is None else (f(v) if isinstance(v, (int, float)) else e(str(v)))
A(T(['Agen AI', 'Persona', 'Hasil', 'Rep akhir', 'Detik ke Open', 'Stockout/mgg', 'Lost sales', 'Kejelasan', 'Keseruan', 'Kesulitan'], [
    [p['id'], e(p['persona'].split(',')[0].split('.')[0]), e(p.get('outcome', '').title()), na(p.get('finalRep')), na(p.get('secondsToFirstOpen')), na(p.get('stockouts')), na(p.get('lostSales')),
     na(p.get('ratingClarity')), na(p.get('ratingFun')), na(p.get('ratingDifficulty'))] for p in PT5], ['8%', '22%', '9%', '8%', '9%', '9%', '9%', '9%', '9%', '8%'], 'num small'))
A(f'<p>Rata-rata v0.5: {A5["win"]} dari {A5["n"]} agen AI menang, Rep akhir {fd(A5["finalRep"][0])}, rating kejelasan {fd(A5["ratingClarity"][0])}, keseruan {fd(A5["ratingFun"][0])}, kesulitan {fd(A5["ratingDifficulty"][0])} dari 5.</p>')
ids = [p['id'].replace('AI-', '') for p in PT5]
c1 = G.bars('Rep akhir per agen AI (v0.5)', ids, [('v0.5', [p.get('finalRep') for p in PT5])], ['#111'], goal=D['goal']['rep'], vmax=100)
c2 = G.bars('Stockout per minggu (v0.5)', ids, [('v0.5', [p.get('stockouts') for p in PT5])], ['#d6336c'])
A(figure(f'<div class="two"><div>{c1}</div><div>{c2}</div></div>', 'Hasil v0.5 per agen AI. Garis pink: goal Rep. n/a = tidak terukur (AI-P5 tidak menyimpan angka stockout)'))
A('<h3>12.3 Metrik di dalam game (logger)</h3>')
A('<p>Build v1.0 punya logger playtest lokal yang anonim: setiap sesi menyimpan versi, seed, kesulitan, club, status tutorial, dan satu catatan per hari (keputusan siang, Coin/Rep/Hype setelah malam, profit, tamu, kepuasan, alert terlewat, fight lolos, DROP perfect/good/miss, detik di tiap zona CEO, detik siang dan malam, Help dibuka, aksi invalid), plus total seminggu. Log hanya ada di browser dan keluar jika pemain menekan <i>Download playtest log (JSON)</i> di Help atau Week result.</p>')
A('<h3>12.4 Temuan v0.5 (T1 sampai T8)</h3>')
A(T(['#', 'Temuan', 'Bukti dari agen AI'], [
    ['T1', 'Stok habis setiap malam walau memakai Auto-fill', '24 sampai 28 stockout per minggu pada 4 agen AI yang mengukur; lost sales 1.328 sampai 1.900.'],
    ['T2', 'Rabu (Express habis) selalu malam terburuk, tanpa peringatan sehari sebelumnya', '5 dari 5 agen AI; AI-P1 rugi 4.600, AI-P2 3.463, AI-P3 2.530, AI-P4 2.940.'],
    ['T3', 'Club bisa dibuka tanpa DJ dan tanpa stok, tanpa peringatan', 'AI-P1 dan AI-P5 membuka Day 1 tanpa DJ; Rep turun 5 dan 10.'],
    ['T4', 'Malam terlalu cepat untuk dibaca; kecepatan 3x terbawa ke malam berikutnya', 'AI-P1 satu malam 15 detik; AI-P4 tidak melayani satu minuman pun di hari 1 sampai 3.'],
    ['T5', 'DROP tidak dipahami; tetap dinilai saat pause', 'AI-P5 0 DROP selama 7 malam; AI-P1 gagal lalu terkunci; AI-P3 “Missed the beat” saat pause.'],
    ['T6', 'Info bertentangan atau tersembunyi', 'Teks izin “expires TODAY” saat masih valid (AI-P1, P2, P4); “Too few guards” tanpa aturan (AI-P2, P3, P4); tombol Order di bawah scroll (AI-P4); klik Order pertama tidak bereaksi (AI-P3).'],
    ['T7', 'Terlalu mudah bagi perencana; Coin menumpuk tanpa tujuan', 'AI-P2 menutup minggu dengan 86.463 Coin; rating kesulitan rata-rata 2,4.'],
    ['T8', 'Metrik save hanya malam terakhir; Help dari layar judul tidak tercatat', 'Semua agen AI harus menjumlah manual dari laporan malam.'],
], ['5%', '40%', '55%'], 'small'))
A('<h3>12.5 Uji ulang v1.0 dengan protokol yang sama</h3>')
if A10:
    def cell(a, k, d=1, isint=False):
        v, n = a[k]
        return 'tidak terukur' if v is None else (f(v) if isint else fd(v, d))
    rows = [['Agen AI yang menang', f'{A5["win"]} dari {A5["n"]}', f'{A10["win"]} dari {A10["n"]}'],
            ['Rep akhir rata-rata', cell(A5, 'finalRep'), cell(A10, 'finalRep')],
            ['Stockout per minggu', cell(A5, 'stockouts'), cell(A10, 'stockouts')],
            ['Lost sales per minggu', cell(A5, 'lostSales', isint=True), cell(A10, 'lostSales', isint=True)],
            ['Coin akhir rata-rata', cell(A5, 'finalCoin', isint=True), cell(A10, 'finalCoin', isint=True)],
            ['Malam Rabu (Express habis)', '4 agen AI rugi', '3 untung, 2 rugi'],
            ['Agen AI yang memakai DROP', '4 dari 5', '5 dari 5'],
            ['Detik sampai Open club pertama (v1.0 menambah pilih club, karakter, tutorial)', cell(A5, 'secondsToFirstOpen', 0), cell(A10, 'secondsToFirstOpen', 0)],
            ['Rating kejelasan (1 sampai 5)', cell(A5, 'ratingClarity'), cell(A10, 'ratingClarity')],
            ['Rating keseruan (1 sampai 5)', cell(A5, 'ratingFun'), cell(A10, 'ratingFun')],
            ['Rating kesulitan (1 sampai 5)', cell(A5, 'ratingDifficulty'), cell(A10, 'ratingDifficulty')]]
    A(T(['Metrik (rata-rata agen AI)', 'v0.5', 'v1.0'], rows, ['50%', '25%', '25%'], 'num'))
    ids10 = [p['id'].replace('AI-', '') for p in PT10]
    allids = sorted(set(ids) | set(ids10))
    g = lambda pts, k: [next((p.get(k) for p in pts if p['id'].replace('AI-', '') == i), None) for i in allids]
    c1 = G.bars('Rep akhir per agen AI', allids, [('v0.5', g(PT5, 'finalRep')), ('v1.0', g(PT10, 'finalRep'))], ['#999', '#d6336c'], goal=D['goal']['rep'], vmax=100)
    c2 = G.bars('Stockout per minggu', allids, [('v0.5', g(PT5, 'stockouts')), ('v1.0', g(PT10, 'stockouts'))], ['#999', '#d6336c'])
    A(figure(f'<div>{c1}</div>', 'Sebelum dan sesudah refinement: Rep akhir agen AI yang sama pada build v0.5 dan v1.0'))
    A('<p><b>Stockout di v1.0 tidak tercatat per minggu.</b> Log build v1.0 RC belum menyimpan stockout per hari, jadi angkanya diambil dari layar hasil malam yang dilihat agen: AI-P1 3, 1 dan 2 stockout pada hari 3 sampai 5; AI-P2 14 lost sales pada hari Rabu; AI-P3 8 stockout dan 781 lost sales dalam 4 malam, 706 di antaranya pada hari Rabu. Di v0.5 angkanya 24 sampai 28 stockout per minggu. Field stockout dan lost sales per hari sudah ditambahkan ke logger build final.</p>')
    A(T(['Agen AI', 'Hasil', 'Rep', 'Stockout', 'Lost sales', 'Detik ke Open', 'Kejelasan', 'Keseruan', 'Kesulitan'], [
        [p['id'], e(str(p.get('outcome', '')).title()), na(p.get('finalRep')), na(p.get('stockouts')), na(p.get('lostSales')), na(p.get('secondsToFirstOpen')),
         na(p.get('ratingClarity')), na(p.get('ratingFun')), na(p.get('ratingDifficulty'))] for p in PT10], None, 'num small'))
    A('<p><b>Kebingungan yang masih disebut agen AI di v1.0 RC:</b></p><ul>'
      '<li>Tombol Open di layar Your look dan tombol Next day di layar hasil malam terpotong di layar 720p (AI-P1, P3, P4, P5).</li>'
      '<li>Checklist kiri tetap menulis “Too few guards: hire N” padahal tab Staff sudah “ok” (AI-P1, P2, P4).</li>'
      '<li>Label “Covers tonight’s forecast” tampil saat memilih supplier Standard yang baru tiba besok (AI-P4).</li>'
      '<li>Gelembung minuman ikut bergerak sehingga sulit diklik (AI-P3, P4), dan DJ harus dipesan ulang setiap hari (AI-P3).</li></ul>')
    A('<p><b>Perbaikan setelah uji ulang (masuk build final v1.0):</b></p><ol>'
      '<li>Tombol Open dan Next day dibuat sticky di bawah panel, dicek dengan Playwright di 1280x650, 1280x720, 1291x720 dan 1366x768.</li>'
      '<li>Checklist guard memakai aturan yang sama dengan tab Staff (recommendedStaff).</li>'
      '<li>Label stok Standard menjadi “Shelf covers tonight; this order is for tomorrow”.</li>'
      '<li>Logger menyimpan stockout dan lost sales per hari.</li></ol>')
else:
    A('<div class="box soft"><b>Hasil uji ulang v1.0 ditambahkan setelah sesi uji ulang.</b> Lima agen AI dengan persona dan protokol yang sama akan memainkan build v1.0. Tabel sebelum dan sesudah (win rate, Rep akhir rata-rata, stockout, lost sales, detik sampai Open club pertama, rating kejelasan, keseruan, dan kesulitan) dibangun otomatis dari docs/playtest/v10/*.json.</div>')

# ================================================================ 13 REFINEMENT
sec(13, 'Refinement yang Diterapkan')
A('<p>Setiap perubahan v1.0 di bawah diperiksa terhadap kode build. Kolom bukti memakai data agen AI v0.5 dan bot; kolom target adalah metrik yang dipakai pada uji ulang.</p>')
sb = lambda k: (dp.get(k) or {}).get('smart') if dp else None
old_d, new_d = sb(V05['drinksPerGuest']), sb(cur_d)
oldp, newp = sp.get(V05['pivot']), sp.get(cur_p)


RES10 = {
    'T1': 'Membaik: 1 sampai 3 stockout per malam bagi agen yang memakai Recommended order; Rabu masih bolong bila tidak pesan Standard',
    'T2': '3 dari 5 agen untung di Rabu; AI-P3 dan AI-P5 rugi (tidak pesan Standard)',
    'T3': 'Membaik: hanya AI-P5 yang sengaja menekan Open anyway di hari 1, lalu selalu memesan DJ',
    'T4': 'Selesai: malam 35 sampai 160 detik di 1x; AI-P5 memilih 3x',
    'T5': 'Membaik: 5 dari 5 agen memakai DROP; miss masih tinggi',
    'T6': 'Sebagian: kejelasan 3,6; dua info bertentangan baru diperbaiki setelah uji',
    'T7': 'Belum: kesulitan 1,8, Coin rata-rata 81.437; jadi temuan terbuka O6',
    'T8': 'Selesai: log 7 hari per sesi; stockout per hari ditambahkan setelah uji',
}


def res10(kind, tid=''):
    if not A10:
        return tag('MENUNGGU UJI ULANG', True)
    if tid in RES10:
        return RES10[tid]
    if kind == 'stock':
        v = A10['stockouts'][0]; return 'stockout ' + (fd(v) if v is not None else 'tidak terukur')
    if kind == 'open':
        v = A10['secondsToFirstOpen'][0]; return f'{fd(v, 0)} detik ke Open' if v is not None else 'lihat catatan agen'
    if kind == 'clar':
        v = A10['ratingClarity'][0]; return f'kejelasan {fd(v)}' if v is not None else 'lihat catatan agen'
    if kind == 'diff':
        v = A10['ratingDifficulty'][0]; return f'kesulitan {fd(v)}, menang {A10["win"]}/{A10["n"]}' if v is not None else 'lihat catatan agen'
    if kind == 'drop':
        v = A10['drops'][0]; return f'DROP rata-rata {fd(v)}' if v is not None else 'lihat catatan agen'
    return 'lihat catatan agen'


tue = W[1]
A(T(['#', 'Temuan', 'Perubahan di v1.0 (sesuai kode)', 'Bukti', 'Target metrik', 'Hasil v1.0'], [
    ['T1', 'Stok habis tiap malam', f'Recommended order mengisi sampai forecast x{fd(D["supplier"]["safety"], 2)}; forecast {V05["drinksPerGuest"]} menjadi {fd(cur_d)} minuman per tamu; keranjang menampilkan <i>Expected shortfall tonight</i> dan “short N” per minuman.',
     (f'Bot smart: {fd(old_d["stockouts"])} menjadi {fd(new_d["stockouts"])} stockout per minggu, lost sales {f(old_d["lostSales"])} menjadi {f(new_d["lostSales"])}.' if old_d and new_d else 'Sweep bagian 10.5.'), 'Stockout ≤ 1 per minggu bagi agen AI yang memakai Recommended order', res10('stock', 'T1')],
    ['T2', 'Rabu tanpa Express', f'Brief {tue["weekday"]}: “{e(next((x for x in tue["brief"].split(". ") if "Express" in x), tue["brief"]).rstrip("."))}.” Kartu Next: “Order Standard stock for tomorrow”. Supplier Express bertanda Sold out.', '5 dari 5 agen AI rugi di Rabu (v0.5).', 'Tidak ada agen AI yang rugi karena stok di Rabu', res10('', 'T2')],
    ['T3', 'Buka tanpa DJ/stok', 'Dialog <i>Ready to open?</i> mendaftar masalah (tanpa DJ, kurang stok, izin mati, crowd permit, tanpa guard lantai) dengan tombol Fix per baris dan <i>Open anyway</i>.', 'AI-P1 dan AI-P5 buka Day 1 tanpa DJ.', '0 malam dibuka tanpa DJ tanpa disengaja', res10('', 'T3')],
    ['T4', 'Malam terlalu cepat', f'Setiap malam mulai pause di kartu “Doors open at 22:00” dengan tombol <i>Start the night</i>; kecepatan kembali 1x setiap Open club; malam tutorial x{fd(TUTK)} lebih lambat ({fd(NIGHT_S[1] * TUTK, 0)} detik).', 'AI-P1 malam 15 detik; AI-P4 0 serve hari 1 sampai 3.', 'Setiap agen AI melayani minimal 1 minuman di malam 1', res10('open', 'T4')],
    ['T5', 'DROP tidak dipahami', f'Langkah tutorial DROP; 4 titik beat dan ring yang menutup; DROP berdenyut “now!” saat crowd chill; DROP saat pause diabaikan; miss hanya mengunci {DIF["standard"]["missCooldown"] * tick_min} menit (dulu {V05["missLock"] * tick_min}); Relaxed: jendela x{fd(WIDE)} dan kunci {DIF["relaxed"]["missCooldown"]} tick.', 'AI-P5 0 DROP; AI-P3 miss saat pause.', 'Semua agen AI memakai DROP; persentase perfect naik', res10('drop', 'T5')],
    ['T6', 'Info bertentangan', 'Teks izin: “Last night: expires tomorrow”, “Expired”, “Valid until Day N”; aturan staf “door + 1 per 40 guests” lengkap dengan jumlah saran dan gaji; bar Order menempel (sticky) di bawah jendela Stock; klik Order pertama diperbaiki (render ditunda sampai klik selesai).', 'Laporan AI-P1 sampai AI-P4.', 'Rating kejelasan ≥ 4', res10('clar', 'T6')],
    ['T7', 'Terlalu mudah, Coin menumpuk', f'Upgrade sebagai coin sink: Lounge {f(UP["lounge"]["cost"])}, Light Rig {f(UP["lights"]["cost"])}, VIP {f(UP["vip"]["cost"])}; kurva Rep pivot {V05["pivot"]}/{V05["per"]} menjadi {cur_p}/{D["repGain"]["per"]}; fight {fd(V05["fightChance"] * 100, 1)}% menjadi {fd(V["fightChance"] * 100, 1)}%; dua kesulitan (Relaxed, Standard).',
     (f'Bot smart {pct(oldp["smart"]["victory"] / oldp["smart"]["n"])} menjadi {pct(newp["smart"]["victory"] / newp["smart"]["n"])}; tanpa upgrade {pct(oldp["noUpgrades"]["victory"] / oldp["noUpgrades"]["n"])} menjadi {pct(newp["noUpgrades"]["victory"] / newp["noUpgrades"]["n"])}.' if oldp and newp else 'Sweep bagian 10.5.'), 'Bot smart Standard sekitar 85%, rating kesulitan sekitar 3', res10('diff', 'T7')],
    ['T8', 'Metrik hanya malam terakhir', 'Logger sesi dengan array per hari dan total minggu; Help dari layar judul dihitung (helpBeforeStart); ekspor JSON dari Help dan Week result.', 'Semua agen AI menjumlah manual.', 'Semua metrik protokol terbaca dari satu file log', res10('', 'T8')],
], ['4%', '11%', '33%', '20%', '18%', '14%'], 'small'))
A(grid([
    ('ui_11_night_doors_open', 'T4: kartu Doors open', 'Malam mulai pause; Start the night atau Space.'),
    ('ui_18_day2_hint', 'T2: brief Selasa', 'Peringatan Express habis besok dan saran Standard.'),
]))
A(f'<div class="cap">Gambar {FIGN[0] + 1}. Dua refinement yang terlihat di layar</div>'); FIGN[0] += 1

# ================================================================ 14 FINDINGS vs ROADMAP
sec(14, 'Temuan Terbuka dan Rencana Pengembangan Lanjutan')
A('<p>Bagian ini sengaja dipisah. <b>Temuan</b> adalah hal yang sudah terbukti dari data atau pengamatan build v1.0. <b>Rencana pengembangan lanjutan</b> adalah ide yang <b>belum ada di game</b>.</p>')
A('<h3>14.1 Temuan terbuka (belum diselesaikan di v1.0)</h3>')
open_rows = [['O1', 'Semua playtest dilakukan agen AI, belum ada pemain manusia.', 'Bagian 12', 'Kejelasan, keseruan, dan timing DROP pada manusia bisa berbeda dari agen AI.']]
if 'smart@skyline' in BAL:
    open_rows.append(['O2', 'Skyline 88 terlalu mudah bagi bot.', f'smart@skyline menang {pct(win("smart@skyline"))}, Rep akhir {fd(BAL["smart@skyline"]["rep"])}', 'Club ini kurang menantang untuk perencana.'])
open_rows.append(['O3', 'Guard berjalan lurus ke target di simulasi (tanpa pathfinding).', 'sim.ts: step() lurus; tampilan 3D memakai graf lorong', 'Waktu respons di simulasi sedikit lebih optimis dari jalur visual.'])
open_rows.append(['O4', 'DJ Orion terlihat tetapi terkunci (butuh Level 5) di seluruh minggu.', 'minLevel 5, venue Level 4', 'Pemain bisa mengira ada cara membukanya.'])
open_rows.append(['O5', 'Aksesibilitas belum lengkap: tanpa remap tombol, ukuran teks, atau terjemahan.', 'Bagian 6.8', 'Pemain dengan kebutuhan khusus atau non-Inggris terhambat.'])
open_rows.append(['O6', 'Tingkat Standard masih terlalu mudah bagi pemain yang merencanakan.', 'Uji ulang v1.0: 4 agen AI menang dengan Rep 84 sampai 95, kesulitan rata-rata 1,8, Coin rata-rata 81.437', 'Minggu kehilangan ketegangan setelah hari Kamis.'])
open_rows.append(['O7', 'Gelembung minuman sulit diklik karena ikut bergerak bersama tamu.', 'AI-P3 dan AI-P4 (v1.0)', 'Melayani manual terasa meleset; agen beralih ke bartender saja.'])
open_rows.append(['O8', 'DJ harus dipesan ulang setiap hari.', 'AI-P3 (v1.0)', 'Langkah berulang di fase Day.'])
A(T(['#', 'Temuan', 'Bukti', 'Dampak'], open_rows, ['5%', '37%', '28%', '30%'], 'small'))
A('<h3>14.2 Rencana pengembangan lanjutan (belum ada di build)</h3>')
A(T(['Prioritas', 'Rencana', 'Asal ide'], [
    ['P1', 'Playtest dengan 5 pemain manusia (desktop dan tablet) memakai protokol dan logger yang sama; bandingkan dengan hasil agen AI.', 'Temuan O1'],
    ['P1', 'Menyetel Skyline 88 (demand, sewa, atau cover) sampai bot smart sekitar 85 sampai 90%.', 'Temuan O2'],
    ['P1', 'Tingkat Hard: goal Rep lebih tinggi dan biaya operasional naik, diuji dulu dengan sweep bot lalu agen AI.', 'Temuan O6'],
    ['P2', 'Area klik gelembung minuman lebih besar dan hotkey layani; opsi “keep DJ” untuk hari berikutnya.', 'Temuan O7, O8'],
    ['P2', 'Pathfinding A* untuk guard di simulasi agar waktu respons sama dengan jalur 3D.', 'Devlog 02, temuan O3'],
    ['P2', 'Remap tombol, pengaturan ukuran teks, lokalisasi Bahasa Indonesia.', 'Temuan O5'],
    ['P3', 'Tangga bisnis lima level dari GDD UTS (Drink Booth sampai Premium Venue) dengan mode karier; DJ Orion terbuka di Level 5.', 'GDD v1.0 UTS, temuan O4'],
    ['P3', 'Karakter cerita dari GDD UTS: Mara Quinn (ops manager), Dante Rook (pemilik Obsidian), Inspector Lena Hale, Benny Sato (supplier), Tomas Ward (kepala security), dengan briefing pagi.', 'GDD v1.0 UTS'],
    ['P3', 'Promo kontroversial (Hype besar dengan risiko viral negatif dan razia).', 'GDD v1.0 UTS, rule R17 lama'],
    ['P3', 'Mode multiplayer: pemain lain datang sebagai tamu, pemilik tetap manajer.', 'Devlog 02'],
    ['Riset', 'Token dan NFT tetap di luar build publik; hanya bahan riset terpisah (pertimbangan OJK dan spekulasi).', 'Devlog 04'],
    ['Rilis', 'Steam setelah ada bukti minat di itch.io (500 play dalam dua bulan).', 'Devlog 04'],
], ['10%', '65%', '25%'], 'small'))

# ================================================================ 15 PUBLISHING
sec(15, 'Strategi Publikasi')
A('<p>Ringkasan dari Devlog 04 (Publishing Strategy Canvas yang disusun tim di kelas).</p>')
A(img('canvas', 'Publishing Strategy Canvas NYXERON (Devlog 04)', '92%'))
A(T(['Blok', 'Keputusan'], [
    ['Platform', 'itch.io HTML5 sebagai platform utama: tanpa biaya upload, langsung main di browser, dipakai sejak Tugas 03. Steam (US$100 per judul) setelah ada bukti minat; app store mobile belum karena tema 18+.'],
    ['Pemain target', 'Usia 18+, penggemar game tycoon dan management, desktop dan tablet landscape, sesi 15 sampai 30 menit.'],
    ['Saluran', 'Devlog rutin di itch.io, GIF pendek (DROP on the beat, security AI melerai), showcase kampus dan komunitas game developer Indonesia, masukan lewat komentar itch.io.'],
    ['Model bisnis', 'Sekarang gratis; demo publik gratis dengan pay what you want; versi lengkap sekali bayar sekitar US$2,99 jika minat terbukti. Tanpa iklan, pembelian dalam game, loot box, atau pay to win.'],
    ['Legal dan data', 'Aset milik tim atau berlisensi terbuka (bagian 18), nama fiksi, cek nama NYXERON di PDKI sebelum versi berbayar. Tanpa akun, analytics, atau request jaringan; save dan log hanya di browser.'],
], ['18%', '82%'], 'small'))

# ================================================================ 16 TECHNICAL
sec(16, 'Teknis')
A(KV([
    ('Engine dan bahasa', f'three.js {THREE} untuk venue 3D real-time, TypeScript {TSV.split(".")[0]}.x, Vite {VITE}. Tanpa game engine terpisah; build berupa HTML5 statis.'),
    ('Struktur kode', 'game/src/sim.ts (aturan, ekonomi, Game AI; tanpa DOM, deterministik per seed), main.ts (layar, HUD, tutorial, ready check, logger), render.ts (venue dan karakter three.js), audio.ts (musik dan jam beat untuk DROP), look.ts (kontrak avatar), bots.ts dan sim.test.ts (bot dan test).'),
    ('Aset 3D', 'venue.glb dan karakter (tubuh MPFB/MakeHuman, pakaian, animasi) dari script Blender tim; ruangan di-bake ke vertex colour, bagian emisif bersinar lewat bloom, lantai LED dan sorotan berupa shader yang mengikuti jam musik.'),
    ('Menjalankan', '<span style="font-family:PlexMono">cd game &amp;&amp; npm install &amp;&amp; npm run dev</span> untuk main lokal; <span style="font-family:PlexMono">npm test</span> untuk test; <span style="font-family:PlexMono">BALANCE=1 npm test</span> untuk tabel bot; <span style="font-family:PlexMono">npm run zip</span> membuat nyxeron-itch.zip.'),
    ('Save', 'localStorage setiap pagi (tidak di tengah malam). Save versi lama diabaikan dengan aman.'),
    ('Performance budget', f'Maksimal {CAP_DESK} tamu beranimasi di desktop dan {CAP_TOUCH} di perangkat sentuh (tamu lain tetap disimulasikan); pixel ratio dibatasi {fd(PR_DESK)} di desktop dan {fd(PR_TOUCH, 2)} di sentuh; jumlah lampu tetap agar material tidak dikompilasi ulang. Terukur sekitar 60 fps pada MacBook (pengukuran tim).'),
    ('Privasi', 'Tanpa akun, analytics, iklan, atau request jaringan. Font dibundel.'),
]))

# ================================================================ 17 CONTRIBUTIONS
sec(17, 'Kontribusi Anggota')
A('<p>Pembagian di UTS (GDD v1.0 bagian 12.1) dipertahankan dan diperluas untuk build final. Ditulis pada tingkat tanggung jawab.</p>')
A(T(['Anggota', 'Tanggung jawab sampai UTS', 'Tanggung jawab sampai build final'], [
    ['<b>Yeheskiel Yunus Tame</b><br>71220903', 'Konsep, rules dan mechanics, system map, formula, ekonomi, conceptual prototype, simulasi bot.', 'Pemrograman game (simulasi, Game AI, UI, venue 3D), pipeline model lewat script Blender, bot balancing dan sweep, setup playtest agen AI, build dan publikasi itch.io serta GitHub, penyusunan dokumen.'],
    ['<b>Gabriel Sachio Atmadjaja</b><br>71231052', 'Gameplay outline, flowchart, UI/UX, wireframe, feedback design, control mapping.', 'UI/UX dan alur layar, HUD, kontrol mouse/keyboard/sentuh, tutorial dan feedback, peninjauan temuan kejelasan dari playtest.'],
    ['<b>Benedictus Karol Wojtyfa Putra Santoso</b><br>71231054', 'Level design, blockout, challenge flow, pacing, narasi dan karakter, riset bisnis, koordinasi playtest.', 'Challenge flow tujuh hari dan pacing, narasi Veltra City dan karakter, protokol dan analisis playtest, peninjauan balancing.'],
], ['26%', '34%', '40%']))
A('<p>Publishing Strategy Canvas (Devlog 04) disusun bersama oleh ketiga anggota di kelas. Semua anggota siap menjelaskan keputusan desain dan teknis saat presentasi.</p>')

# ================================================================ 18 ASSETS
sec(18, 'Sumber Aset dan Lisensi')
A(T(['Aset', 'Sumber', 'Lisensi'], [
    ['Kode game, tools, builder dokumen', 'Kelompok Empuy', 'Milik tim'],
    ['Venue 3D (ruangan, bar, booth, panggung, lampu, maskot bar) dan teksturnya', 'Dibuat dengan kode: script Blender Python ketua tim, tekstur dari noise numpy', 'Milik tim'],
    ['Tubuh manusia, rig, morph', 'MPFB 2.0.18 (MakeHuman project)', 'Output CC0 (tool GPL tidak dikirim)'],
    ['Kulit, mata, rambut, beberapa pakaian dan sepatu', 'MakeHuman system assets pack', 'CC0'],
    ['Pakaian lain, aksesori, tekstur kain, semua animasi (Idle, Walk, Dance1, Dance2, Bartend, Cheer)', 'Dibuat dengan kode di script Blender tim', 'Milik tim'],
    ['Potret DJ dan staf', 'Dirender dari scene Blender tim', 'Milik tim'],
    ['Musik House, EDM, Techno', '“Starting Over”, “Flying Temple”, “Ascend” oleh Tricks &amp; Traps (OpenGameArt)', 'CC0'],
    ['Musik lounge siang', '“Coffee House Bump” oleh OatCog (OpenGameArt)', 'CC0'],
    ['Musik Hip-hop', '“Gang$tazz” oleh Alexandr Zhelanov (OpenGameArt)', '<b>CC-BY 4.0</b> (kredit wajib, di bawah)'],
    ['Efek suara dan musik cadangan', 'Disintesis langsung dengan Web Audio API', 'Milik tim'],
    ['Ikon dan logo ngengat', 'Digambar sebagai SVG oleh tim', 'Milik tim'],
    ['Font game: Inter, Instrument Serif, Big Shoulders Display, IBM Plex Mono', 'Fontsource', 'SIL OFL 1.1'],
    ['Library', f'three.js {THREE}; Vite dan TypeScript (alat build, tidak dikirim)', 'MIT; MIT dan Apache-2.0'],
    ['Nama kota, club, DJ, channel promo', 'Dibuat tim (fiksi)', 'Milik tim'],
], ['38%', '40%', '22%'], 'small'))
A('<div class="box"><b>Kredit CC-BY 4.0 (wajib):</b> “Gang$tazz” by Alexandr Zhelanov (https://soundcloud.com/alexandr-zhelanov), https://opengameart.org/content/gangtazz, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Shortened to a loop and loudness normalised.</div>')
A('<p class="muted">Logo MakeHuman pada satu tekstur kaos dan merek pada satu tekstur sepatu sudah dihapus saat build. Daftar lengkap: ATTRIBUTION.md dan game/public/music/CREDITS.md di repository.</p>')

# ================================================================ 19 AI + REFS
sec(19, 'Pernyataan Penggunaan AI dan Referensi')
A('<h3>19.1 Pernyataan penggunaan AI generatif</h3>')
A('<div class="box">Kelompok menggunakan <b>Claude (Anthropic)</b> sebagai asisten untuk: menulis dan merapikan kode game, tools, dan bot; menyusun draf teks dokumen, devlog, dan slide; serta menjalankan <b>playtest dengan agen AI berpersona</b> (bagian 12). Ide game, keputusan desain, pemilihan angka tuning, dan validasi isi dilakukan dan dipertanggungjawabkan oleh anggota kelompok. <b>Tidak ada art, model 3D, musik, atau suara hasil AI generatif di dalam game</b>: model dibuat oleh script Blender tim dan aset CC0 MakeHuman, musik berasal dari komposer manusia di OpenGameArt, dan efek suara disintesis oleh kode tim. Data bot di dokumen ini dihasilkan oleh kode game dan dapat dijalankan ulang (seed tercantum).</div>')
A('<h3>19.2 Game referensi</h3>')
A('<ul><li>Maxis. <i>SimCity</i> (1989).</li><li>Two Point Studios. <i>Two Point Hospital</i> (2018).</li><li>Greenheart Games. <i>Game Dev Tycoon</i> (2012).</li><li>Lucas Pope. <i>Papers, Please</i> (2013).</li></ul>')
A('<h3>19.3 Referensi teori, regulasi, dan dokumen proyek</h3>')
A('<ul style="font-size:8.4pt">'
  '<li>Hunicke, R., LeBlanc, M., &amp; Zubek, R. (2004). MDA: A Formal Approach to Game Design and Game Research.</li>'
  '<li>Quantic Foundry. Gamer Motivation Model.</li>'
  '<li>Undang-Undang No. 1 Tahun 2022 tentang Hubungan Keuangan Pusat dan Daerah (pajak hiburan 40 sampai 75%).</li>'
  '<li>Permenkominfo No. 2 Tahun 2024 tentang Klasifikasi Gim (Indonesia Game Rating System).</li>'
  '<li>Undang-Undang No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.</li>'
  '<li>Kelompok Empuy. GDD v0.1 (Tugas 2), GDD v1.0 (UTS), Devlog 01, Devlog 02, Devlog 04, docs/playtest/protocol.md.</li>'
  '<li>Materi kuliah Desain Game IT9063 dan Petunjuk UAS.</li></ul>')
A('</section>')


# ---------------------------------------------------------------- render (two passes: page numbers for the TOC)
def toc_html(pages):
    rows = ''.join(f'<tr><td style="width:6%"><b>{n}</b></td><td>{t}</td><td class="pg">{pages.get(str(n), "")}</td></tr>' for n, t in SECS)
    return f'<table class="toc"><tbody>{rows}</tbody></table>'


def build(pages, markers):
    body = ''.join(H).replace('@@TOC@@', toc_html(pages))
    if not markers:
        body = re.sub(r'<span class="mk">@@S\d+@@</span>', '', body)
    return f'<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>NYXERON GDD Final v1.0</title><style>{css}</style></head><body>{body}</body></html>'


def pdf(html_path, pdf_path):
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files',
                    f'--print-to-pdf={pdf_path}', 'file://' + html_path], check=True, capture_output=True, timeout=240)


tmp_html, tmp_pdf = OUT + '.pass1.html', OUT + '.pass1.pdf'
open(tmp_html, 'w').write(build({str(n): '00' for n, _ in SECS}, True))
pdf(tmp_html, tmp_pdf)
txt = subprocess.run(['pdftotext', '-layout', tmp_pdf, '-'], capture_output=True, text=True).stdout.split('\f')
pages = {}
for i, pg in enumerate(txt):
    for m in re.finditer(r'@@S(\d+)@@', pg):
        pages.setdefault(m.group(1), str(i + 1))
missing = [n for n, _ in SECS if str(n) not in pages]
if missing:
    print('WARN: no page found for sections', missing)
open(OUT + '.html', 'w').write(build(pages, False))
pdf(OUT + '.html', OUT + '.pdf')
os.remove(tmp_html); os.remove(tmp_pdf)
npages = len(subprocess.run(['pdftotext', OUT + '.pdf', '-'], capture_output=True, text=True).stdout.split('\f')) - 1
print(f'ok: {OUT}.pdf  pages={npages}  size={os.path.getsize(OUT + ".pdf") / 1e6:.1f} MB  figures={FIGN[0]}  playtest v1.0: {"yes" if PT10 else "pending"}')
