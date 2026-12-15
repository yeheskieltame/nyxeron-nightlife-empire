# One-slide UAS pitch for NYXERON: Nightlife Empire v1.0 (Desain Game IT9063, UKDW, Kelompok Empuy).
# Output: dist/UAS_Slide_NYXERON_v1.0.html, .pdf (one 16:9 page, 1920 x 1080) and .png preview.
# The playtest numbers are computed from docs/playtest/v05/AI-P*.json and docs/playtest/v10/AI-P*.json.
# If the v1.0 files are not there yet the slide says "v1.0: pending"; just rerun: python3 gdd/build_slide.py
import glob, json, os, subprocess, tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(REPO, 'dist'); os.makedirs(DIST, exist_ok=True)
NAME = 'UAS_Slide_NYXERON_v1.0'
FONTS = 'file://' + os.path.join(REPO, 'fonts') + '/'
SHOT = 'file://' + os.path.join(REPO, 'game', 'shots', 'v10', 'ui_22_night_day6.png')
URL = 'https://yeheskieltame.itch.io/nyxeron'

# QR code for URL: made with segno (version 3, error level M) and checked with a QR decoder.
# Stored as rows of modules so rerunning the slide needs no extra package.
QR = """
11111110000111110111001111111
10000010111110111101001000001
10111010001100110001001011101
10111010011101000010001011101
10111010110100110001101011101
10000010010111010111101000001
11111110101010101010101111111
00000000010101000101100000000
10101010010010100100100010010
10010100010100001100101001001
10110110000001000110001110111
01011000111100011111101000010
10110011001010001101111001011
10001000101001001000111001001
10100010011000101010000011011
11111100111001110101001111010
01001010001110110110111001011
00011101010010101000111001101
10111111101001000100100110011
01100101001010010101100001010
10000010100100010100111110000
00000000100101001000100010111
11111110011000101011101011011
10000010010011101110100011000
10111010111010111100111110011
10111010010001101001000110111
10111010111100000101000111001
10000010011111001111100000010
11111110111001011111111001011
""".split()


# ---------- playtest numbers ----------
def load(ver):
    runs = []
    d = os.environ.get('NYX_PLAYTEST_' + ver.upper()) or os.path.join(REPO, 'docs', 'playtest', ver)  # override only for testing
    for f in sorted(glob.glob(os.path.join(d, 'AI-P*.json'))):
        try:
            d = json.load(open(f))
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get('id'):  # skip AI-P*_log.json raw logs
            runs.append({**d.get('metrics', {}), **d})
    return runs


def num(x):
    return x if isinstance(x, (int, float)) and not isinstance(x, bool) else None


def stats(runs):
    so = [num(r.get('stockouts')) for r in runs]
    so = [v for v in so if v is not None]
    wins = sum(1 for r in runs if str(r.get('outcome', '')).lower() in ('victory', 'win', 'won'))
    rep = [num(r.get('finalRep')) for r in runs]
    rep = [v for v in rep if v is not None]
    return {'n': len(runs), 'so': (sum(so) / len(so)) if so else None, 'so_n': len(so), 'wins': wins,
            'rep': (sum(rep) / len(rep)) if rep else None}


def fmt(x):
    s = f'{x:.1f}'.replace('.', ',')
    return s[:-2] if s.endswith(',0') else s


before, after = stats(load('v05')), stats(load('v10'))
pending = after['n'] == 0
# ponytail: v1.0 playtest log had no weekly stockout total, so the slide shows mean Reputation instead
use_rep = not pending and after['so_n'] < after['n']

# ---------- pieces ----------
MOTH = ('<svg class="moth" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">'
        '<path d="M45.5 45.5 C 39 27, 25 13, 3 11 C 13 19, 20 31, 23 46.5 C 30.5 45, 38 44.6, 45.5 45.5 Z"/>'
        '<path d="M54.5 45.5 C 61 27, 75 13, 97 11 C 87 19, 80 31, 77 46.5 C 69.5 45, 62 44.6, 54.5 45.5 Z"/>'
        '<path d="M45.5 54.5 C 41 66, 31 79, 15 89 C 21 78, 24 66, 24.5 53.5 C 31.5 55, 38.5 55.4, 45.5 54.5 Z"/>'
        '<path d="M54.5 54.5 C 59 66, 69 79, 85 89 C 79 78, 76 66, 75.5 53.5 C 68.5 55, 61.5 55.4, 54.5 54.5 Z"/>'
        '<path d="M54 18 C 55.6 36, 53.4 60, 46 82 C 44.4 64, 46.6 40, 54 18 Z"/></svg>')


def qr_svg(rows, quiet=2):
    n = len(rows) + 2 * quiet
    rects = ''.join(f'<rect x="{x + quiet}" y="{y + quiet}" width="1" height="1"/>'
                    for y, r in enumerate(rows) for x, c in enumerate(r) if c == '1')
    return (f'<svg class="qr" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
            f'<rect width="{n}" height="{n}" fill="#f4f1ea"/><g fill="#07070b">{rects}</g></svg>')


if pending:
    metric = f'''<div class="nums"><div><div class="big">{fmt(before["so"])}</div><div class="cap">v0.5</div></div>
      <div class="arrow">&rarr;</div><div><div class="big pend">pending</div><div class="cap">v1.0</div></div></div>
      <p class="note">Stockout per minggu, rata-rata</p>'''
elif use_rep:
    metric = f'''<div class="nums"><div><div class="big">{fmt(before["rep"])}</div><div class="cap">v0.5</div></div>
      <div class="arrow">&rarr;</div><div><div class="big pink">{fmt(after["rep"])}</div><div class="cap">v1.0</div></div></div>
      <p class="note">Reputation akhir minggu, rata-rata 5 agen AI<br>Menang {before["wins"]}/{before["n"]} &rarr; {after["wins"]}/{after["n"]}</p>'''
else:
    metric = f'''<div class="nums"><div><div class="big">{fmt(before["so"])}</div><div class="cap">v0.5</div></div>
      <div class="arrow">&rarr;</div><div><div class="big pink">{fmt(after["so"])}</div><div class="cap">v1.0</div></div></div>
      <p class="note">Stockout per minggu, rata-rata<br>Menang {before["wins"]}/{before["n"]} &rarr; {after["wins"]}/{after["n"]}</p>'''

html = f"""<!doctype html><html lang="id"><head><meta charset="utf-8"><title>NYXERON v1.0, pitch UAS</title><style>
@font-face {{ font-family: Inter; src: url({FONTS}inter-latin-wght-normal.woff2) format('woff2'); font-weight: 100 900; }}
@font-face {{ font-family: 'Instrument Serif'; src: url({FONTS}instrument-serif-latin-400-normal.woff2) format('woff2'); }}
@font-face {{ font-family: 'Instrument Serif'; src: url({FONTS}instrument-serif-latin-400-italic.woff2) format('woff2'); font-style: italic; }}
@page {{ size: 1920px 1080px; margin: 0; }}
:root {{ --night: #07070b; --line: rgba(255,255,255,.09); --ink: #f4f1ea; --dim: rgba(244,241,234,.66); --mute: rgba(244,241,234,.44); --pink: #f95a99; }}
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
html, body {{ width: 1920px; height: 1080px; background: var(--night); }}
body {{ color: var(--ink); font: 450 22px/1.4 Inter, sans-serif; -webkit-font-smoothing: antialiased; font-feature-settings: 'cv11', 'ss01'; letter-spacing: -.005em; overflow: hidden; }}
.slide {{ position: relative; width: 1920px; height: 1080px; padding: 52px 80px 0; }}
.serif {{ font-family: 'Instrument Serif', Georgia, serif; font-weight: 400; }}
.cap {{ font-size: 15px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: var(--mute); }}
.top {{ display: flex; justify-content: space-between; align-items: center; height: 40px; }}
.brand {{ display: flex; align-items: center; gap: 14px; color: var(--ink); }}
.moth {{ width: 34px; height: 34px; }}
.top .r {{ display: flex; gap: 36px; }}
.main {{ display: grid; grid-template-columns: 1fr 880px; gap: 64px; margin-top: 30px; height: 586px; }}
h1 {{ font-size: 164px; line-height: .82; letter-spacing: -.02em; }}
h2 {{ font-size: 62px; line-height: 1; font-style: italic; color: var(--pink); margin-top: 14px; letter-spacing: -.01em; }}
h2 span {{ color: var(--mute); font-style: normal; font-size: 40px; margin-left: 10px; letter-spacing: 0; }}
.value {{ font-size: 31px; line-height: 1.3; margin-top: 34px; letter-spacing: -.015em; max-width: 690px; }}
.meta {{ margin-top: 36px; border-top: 1px solid var(--line); }}
.meta div {{ display: grid; grid-template-columns: 150px 1fr; align-items: baseline; padding: 15px 0; border-bottom: 1px solid var(--line); }}
.meta p {{ font-size: 23px; }}
.shot {{ width: 880px; height: 550px; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; margin-top: 12px; }}
.shot img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.shotcap {{ display: flex; justify-content: space-between; }}
.band {{ display: grid; grid-template-columns: 400px 330px 1fr 350px; margin-top: 30px; border-top: 1px solid var(--line); }}
.band > div {{ padding: 24px 36px 0 0; }}
.band > div + div {{ padding-left: 36px; border-left: 1px solid var(--line); }}
.band > div:last-child {{ padding-right: 0; }}
.band .cap {{ display: block; margin-bottom: 12px; }}
.band p {{ font-size: 21px; line-height: 1.42; color: var(--dim); }}
.band p b {{ color: var(--ink); font-weight: 600; }}
.find {{ font-size: 25px !important; color: var(--ink) !important; font-weight: 550; }}
.nums {{ display: flex; align-items: flex-end; gap: 22px; margin: 6px 0 2px; }}
.nums .cap {{ margin: 0; font-size: 13px; }}
.big {{ font-family: 'Instrument Serif', Georgia, serif; font-size: 78px; line-height: .95; }}
.big.pink {{ color: var(--pink); }}
.big.pend {{ font-size: 46px; color: var(--mute); font-style: italic; padding-bottom: 8px; }}
.arrow {{ font-size: 34px; color: var(--mute); padding-bottom: 34px; }}
.note {{ font-size: 18px !important; color: var(--mute) !important; }}
.pt {{ display: grid; grid-template-columns: auto 1fr; gap: 30px; align-items: start; margin-top: 4px; }}
.qr {{ width: 148px; height: 148px; border-radius: 8px; display: block; }}
.url {{ font-size: 20px !important; color: var(--ink) !important; font-weight: 600; margin-top: 14px; white-space: nowrap; letter-spacing: -.01em; }}
.foot {{ position: absolute; left: 80px; right: 80px; bottom: 30px; display: flex; justify-content: space-between; color: var(--mute); font-size: 18px; }}
.foot b {{ color: var(--dim); font-weight: 600; }}
</style></head><body><div class="slide">
<div class="top">
  <div class="brand">{MOTH}<span class="cap" style="color:var(--ink)">NYXERON</span></div>
  <div class="r"><span class="cap">UAS Desain Game IT9063</span><span class="cap">UKDW 2026</span></div>
</div>
<div class="main">
  <div>
    <h1 class="serif">NYXERON</h1>
    <h2 class="serif">Nightlife Empire<span>v1.0</span></h2>
    <p class="value">Rencanakan bisnis klub di siang hari, lalu turun ke lantai dansa saat malam dan DROP tepat di beat lagu asli.</p>
    <div class="meta">
      <div><span class="cap">Genre</span><p>Simulasi manajemen klub 3D dengan aksi malam real-time</p></div>
      <div><span class="cap">Target</span><p>Pemain 18+ penyuka game tycoon dan musik klub</p></div>
    </div>
  </div>
  <div><div class="shotcap"><span class="cap">Gameplay v1.0</span><span class="cap">Malam ke-6, semua upgrade terbangun</span></div><div class="shot"><img src="{SHOT}" alt="Gameplay malam NYXERON v1.0"></div></div>
</div>
<div class="band">
  <div><span class="cap">Mekanik inti</span>
    <p><b>7 malam:</b> Rep 65+, nol strike.<br><b>Siang:</b> stok, DJ sesuai crowd, promo, izin, upgrade.<br><b>Malam:</b> layani bar, CEO ke zona, DROP, security.</p></div>
  <div><span class="cap">Game AI</span>
    <p><b>Guest FSM</b><br><b>Security FSM:</b> patroli, deteksi, respon, tenangkan, kembali<br><b>Crowd Pulse</b></p></div>
  <div><span class="cap">Playtest: 5 agen AI berpersona</span>
    <p class="find">Stok habis setiap malam</p>
    <div class="pt"><div>{metric}</div>
    <p><b>Perubahan:</b> Recommended order forecast &times;1,15, 5,5 minuman per tamu (dari 4), cek siap sebelum buka.</p></div></div>
  <div><span class="cap">Main sekarang</span>
    {qr_svg(QR)}<p class="url">yeheskieltame.itch.io/nyxeron</p><p>Gratis di browser, HTML5</p></div>
</div>
<div class="foot"><span><b>Kelompok Empuy</b>&nbsp;&nbsp; Yeheskiel Yunus Tame, Gabriel Sachio Atmadjaja, Benedictus Karol Wojtyfa Putra Santoso</span></div>
</div></body></html>"""

out_html = os.path.join(DIST, NAME + '.html')
open(out_html, 'w').write(html)

js = f"""
const {{ chromium }} = require({json.dumps(os.path.join(REPO, 'node_modules', 'playwright'))});
(async () => {{
  const b = await chromium.launch();
  const p = await b.newPage({{ viewport: {{ width: 1920, height: 1080 }} }});
  await p.goto({json.dumps('file://' + out_html)}, {{ waitUntil: 'networkidle' }});
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({{ path: {json.dumps(os.path.join(DIST, NAME + '.png'))} }});
  await p.pdf({{ path: {json.dumps(os.path.join(DIST, NAME + '.pdf'))}, width: '1920px', height: '1080px', printBackground: true, pageRanges: '1' }});
  await b.close();
}})();
"""
with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as f:
    f.write(js)
subprocess.run(['node', f.name], check=True)
os.unlink(f.name)

print('v0.5:', before, '| v1.0:', 'pending' if pending else after)
print('wrote', out_html.replace('.html', '.{html,pdf,png}'))
