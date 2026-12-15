# Figures for GDD v1.0 / slides. Reuses v0.1 figure code (svgs.py) with the new body font.
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)

src = open(os.path.join(HERE, 'svgs.py')).read()
src = src[:src.index("\np = '/home/claude/gdd.html'")]
src = src.replace('FONT = \'font-family="DejaVu Sans"\'', 'FONT = \'font-family="IBM Plex Sans, DejaVu Sans, sans-serif"\'')
ns = {}
exec(src, ns)
svg, box, arrow, label, esc = ns['svg'], ns['box'], ns['arrow'], ns['label'], ns['esc']
old = ns['figs']
F = {
    'coreloop_v01': old[0], 'systemmap': old[1], 'flowchart': old[2], 'screenflow': old[3],
    'hud': old[4], 'office': old[5], 'blockout4': old[6], 'challenge': old[7], 'tokenflow': old[8],
}


def cycle(x0, y0, names, dark_idx=None, w=86, h=40, gx=26, gy=40):
    """2x2 clockwise cycle: TL -> TR -> BR -> BL -> TL"""
    xs = [x0, x0 + w + gx, x0 + w + gx, x0]
    ys = [y0, y0, y0 + h + gy, y0 + h + gy]
    b = ''
    for i, (t, s) in enumerate(names):
        b += box(xs[i], ys[i], w, h, t, s, dark=(i == dark_idx), fs=9)
    b += arrow((xs[0] + w, ys[0] + h / 2), (xs[1] - 2, ys[1] + h / 2))
    b += arrow((xs[1] + w / 2, ys[1] + h), (xs[2] + w / 2, ys[2] - 2))
    b += arrow((xs[2], ys[2] + h / 2), (xs[3] + w + 2, ys[3] + h / 2))
    b += arrow((xs[3] + w / 2, ys[3]), (xs[0] + w / 2, ys[0] + h + 2))
    return b


# A. Three-layer gameplay loop
b = ''
panels = [
    (8, 'MICRO LOOP', 'tiap 5 menit in-game (malam)',
     [('Observe', 'HUD · alert'), ('Decide', 'pilih aksi'), ('Act', 'klik / CEO Call'), ('Feedback', 'angka · feed')], 2),
    (228, 'DAILY LOOP', 'satu hari in-game',
     [('Plan', 'Office · siang'), ('Operate', 'Night · malam'), ('Report', 'Night Report'), ('Adjust', 'stok · staf · promo')], 1),
    (448, 'META LOOP', 'kampanye 60 hari',
     [('Earn', 'Coin + Rep'), ('Level Up', 'syarat R18'), ('Unlock', 'sistem baru'), ('Harder', 'tantangan naik')], 1),
]
for x0, t, sub, names, dk in panels:
    b += f'<rect x="{x0}" y="8" width="206" height="196" rx="8" fill="#f7f7f7" stroke="#bbb" stroke-dasharray="5 4"/>'
    b += f'<text x="{x0 + 103}" y="28" text-anchor="middle" font-size="10.5" font-weight="bold">{t}</text>'
    b += f'<text x="{x0 + 103}" y="42" text-anchor="middle" font-size="8.5" fill="#555">{esc(sub)}</text>'
    b += cycle(x0 + 11, 56, names, dk, w=82, gx=20)
b += arrow((214, 106), (226, 106)) + arrow((434, 106), (446, 106))
b += label(330, 222, 'Malam = ±70 micro loop · Report menutup daily loop · 7–20 daily loop per level (meta loop)', fs=8.5, bg=False)
F['loop3'] = svg(660, 232, b)

# B. Night Report wireframe
b = '<rect x="1" y="1" width="658" height="298" fill="#fff" stroke="#111" stroke-width="2"/>'
b += '<rect x="1" y="1" width="658" height="28" fill="#eee" stroke="#111"/><text x="10" y="19" font-weight="bold">NIGHT REPORT · Day 5</text><text x="650" y="19" text-anchor="end">4/4 objectives</text>'
for i, (k, v, s) in enumerate([('Net profit tonight', '5,995', 'Coin'), ('Reputation', '+4', 'now 59/100 · avg satisfaction 76%'), ('Guests', '224', 'peak inside 158 · 8 underage turned away')]):
    x = 10 + i * 216
    b += f'<rect x="{x}" y="38" width="208" height="62" rx="4" fill="#fff" stroke="#111"/>'
    b += f'<text x="{x + 8}" y="53" font-size="7.5" fill="#555">{k.upper()}</text><text x="{x + 8}" y="78" font-size="20" font-weight="bold">{v}</text><text x="{x + 8}" y="92" font-size="7.5" fill="#555">{esc(s)}</text>'
b += '<rect x="10" y="108" width="316" height="146" rx="4" fill="#f6f6f6" stroke="#111"/><text x="18" y="123" font-weight="bold" font-size="8.5">WHY IT HAPPENED</text>'
for i, t in enumerate(['• DJ Sol played House; matching guests gained satisfaction.', '• Stock ran out 6 times, 60 lost sales.', '• Entertainment tax took 40% of gross revenue.',
                       '', 'OBJECTIVES', '☑ Open with a valid liquor license', '☑ Welcome 120+ guests', '☑ No fight left unresolved', '☑ End the night with a profit']):
    b += f'<text x="18" y="{139 + i * 12.5}" font-size="7.8"{" font-weight=\"bold\"" if t == "OBJECTIVES" else ""}>{esc(t)}</text>'
b += '<rect x="334" y="108" width="316" height="146" rx="4" fill="#fff" stroke="#111"/><text x="342" y="123" font-weight="bold" font-size="8.5">MONEY</text>'
rows = [('Cover charge', '+16,800'), ('Bar sales', '+68,375'), ('Entertainment tax (40%)', '−34,070'), ('Drinks used (COGS)', '−15,911'),
        ('Wages + rent', '−5,300'), ('DJ + promotions', '−11,500'), ('Permits · premiums', '−12,399'), ('Net profit', '5,995')]
for i, (k, v) in enumerate(rows):
    y = 139 + i * 14
    bold = ' font-weight="bold"' if k == 'Net profit' else ''
    b += f'<text x="342" y="{y}" font-size="7.8"{bold}>{esc(k)}</text><text x="642" y="{y}" font-size="7.8" text-anchor="end"{bold}>{v}</text>'
b += '<rect x="10" y="262" width="640" height="30" rx="4" fill="#f6f6f6" stroke="#111"/><text x="18" y="281" font-size="7.8">Playtest questions (prototype only): rule clarity · UI clarity · fun (1–5)</text>'
b += '<rect x="548" y="267" width="96" height="20" rx="3" fill="#111"/><text x="596" y="281" text-anchor="middle" fill="#fff" font-size="8" font-weight="bold">NEXT DAY ▶</text>'
F['report'] = svg(660, 300, b, fs=9)

# C. Level 1 blockout: Drink Booth at Old Market night market
b = '<rect x="20" y="20" width="500" height="300" fill="#fff" stroke="#111" stroke-width="2"/>'
b += '<rect x="20" y="130" width="500" height="80" fill="url(#hatch)" stroke="#111"/>'
b += '<rect x="170" y="150" width="200" height="40" fill="#fff" stroke="#111"/><text x="270" y="174" text-anchor="middle" font-size="9" font-weight="bold">PEDESTRIAN FLOW · night market lane</text>'
b += box(200, 60, 140, 50, 'DRINK BOOTH', 'counter · 1 player-CEO', fill='#ddd', fs=9)
b += box(350, 60, 70, 50, 'COOLER', 'stock', fs=9)
b += box(120, 60, 70, 50, 'PRICE', 'board', fs=9)
b += box(40, 40, 70, 80, 'RIVAL', 'stall A', dash=True, fs=9)
b += box(430, 40, 80, 80, 'RIVAL', 'stall B', dash=True, fs=9)
b += box(60, 230, 120, 70, 'FOOD STALLS', 'traffic source', fs=9)
b += box(360, 230, 140, 70, 'STAGE CORNER', 'busker · events', fs=9)
b += box(210, 230, 120, 70, 'SEATING', 'shared tables', fs=9)
b += arrow((30, 170), (166, 170), dash=True) + arrow((374, 170), (510, 170), dash=True)
b += arrow((270, 148), (270, 113), dash=True)


def mk(x, y, t):
    return f'<circle cx="{x}" cy="{y}" r="10" fill="#fff" stroke="#111" stroke-width="1.3"/><text x="{x}" y="{y + 3.5}" text-anchor="middle" font-size="8.5" font-weight="bold">{t}</text>'


b += mk(250, 135, 'S') + mk(342, 52, 'R') + mk(110, 32, 'H1') + mk(520, 32, 'H2') + mk(196, 52, 'G') + mk(30, 310, 'C')
leg = [('LEGENDA', True), ('S   Start: pembeli belok dari lane', False), ('G   Goal: jual 80 gelas/malam', False), ('R   Resource: stok di cooler', False),
       ('H1  Rival banting harga', False), ('H2  Event hujan: traffic −40%', False), ('C   Checkpoint: autosave', False), ('', False),
       ('- - ▶  arus pengunjung', False), ('▨   area lalu-lalang', False), ('┅   kompetitor (AI)', False), ('', False),
       ('FOKUS LEVEL 1', True), ('Stok + harga saja.', False), ('Sistem lain belum muncul', False), ('(progressive disclosure).', False)]
for i, (t, bd) in enumerate(leg):
    fw = ' font-weight="bold"' if bd else ''
    b += f'<text x="532" y="{36 + i * 15}" font-size="7.6"{fw}>{esc(t)}</text>'
F['blockout1'] = svg(660, 330, b, fs=9)

# D. Pacing chart: days to reach Level 5, v0.1 vs v1.0
b = ''
X0, W, maxd = 120, 470, 120
sx = lambda d: X0 + W * d / maxd
for d in range(0, maxd + 1, 20):
    b += f'<line x1="{sx(d)}" y1="34" x2="{sx(d)}" y2="150" stroke="#e3e3e3"/><text x="{sx(d)}" y="164" text-anchor="middle" font-size="8">{d}</text>'
b += '<text x="355" y="180" text-anchor="middle" font-size="8.5">hari in-game (kumulatif)</text>'
shades = ['#111', '#555', '#888', '#bbb']
def bar(y, segs, name):
    out = f'<text x="{X0 - 8}" y="{y + 17}" text-anchor="end" font-size="9" font-weight="bold">{name}</text>'
    cum = 0
    for i, d in enumerate(segs):
        x1, x2 = sx(min(cum, maxd)), sx(min(cum + d, maxd))
        if x2 > x1:
            out += f'<rect x="{x1:.1f}" y="{y}" width="{x2 - x1:.1f}" height="26" fill="{shades[i]}" stroke="#fff"/>'
            if x2 - x1 > 22:
                out += f'<text x="{(x1 + x2) / 2:.1f}" y="{y + 17}" text-anchor="middle" font-size="8" fill="{"#fff" if i < 2 else "#111"}">{d}</text>'
        cum += d
    return out, cum
o1, t1 = bar(46, [33, 63, 143, 625], 'v0.1')
o2, t2 = bar(100, [10, 9, 16, 20], 'v1.0')
b += o1 + o2
b += f'<path d="M{sx(maxd) - 4},42 l8,8 l-8,8 l8,8 l-8,8" fill="none" stroke="#111"/>'
b += label(sx(maxd) - 6, 40, f'total {t1} hari', fs=8.5, anchor='end', bold=True)
b += f'<text x="{sx(t2) + 6}" y="{117}" font-size="8.5" font-weight="bold">total {t2} hari</text>'
b += f'<line x1="{sx(60)}" y1="28" x2="{sx(60)}" y2="150" stroke="#111" stroke-dasharray="4 3" stroke-width="1.3"/>'
b += label(sx(60), 24, 'batas kampanye: Day 60', fs=8, bold=True)
for i, t in enumerate(['Lv1→2', 'Lv2→3', 'Lv3→4', 'Lv4→5']):
    b += f'<rect x="{X0 + i * 90}" y="190" width="10" height="10" fill="{shades[i]}"/><text x="{X0 + 14 + i * 90}" y="199" font-size="8">{t}</text>'
F['pacing'] = svg(660, 206, b)

# E. Bot playtest small multiples
bot = json.load(open(os.path.join(REPO, 'prototype/data/bot.json')))
names = list(bot.keys())
b = ''
metrics = [('avgSat', 'Avg satisfaction (%)', 0, 100), ('repDelta', 'Reputation Δ / malam', -8, 8), ('violationNightRate', 'Malam dgn pelanggaran (%)', 0, 50)]
for j, (k, t, lo, hi) in enumerate(metrics):
    x0 = 10 + j * 218
    b += f'<text x="{x0 + 100}" y="16" text-anchor="middle" font-size="9" font-weight="bold">{t}</text>'
    top, bot_y = 28, 170
    zero = bot_y - (0 - lo) / (hi - lo) * (bot_y - top)
    b += f'<line x1="{x0 + 10}" y1="{zero:.1f}" x2="{x0 + 200}" y2="{zero:.1f}" stroke="#111"/>'
    for i, n in enumerate(names):
        v = bot[n][k]
        yv = bot_y - (v - lo) / (hi - lo) * (bot_y - top)
        x = x0 + 18 + i * 37
        y1, h = (yv, zero - yv) if v >= 0 else (zero, yv - zero)
        b += f'<rect x="{x}" y="{y1:.1f}" width="24" height="{max(h, 0.8):.1f}" fill="{"#111" if n in ("Matched", "Balanced") else "#999"}"/>'
        ty = (y1 - 4) if v >= 0 else (y1 + h + 10)
        b += f'<text x="{x + 12}" y="{ty:.1f}" text-anchor="middle" font-size="7.5">{v:g}</text>'
        b += f'<text x="{x + 12}" y="186" text-anchor="middle" font-size="7.2">{n}</text>'
F['botchart'] = svg(660, 194, b)

if __name__ == '__main__':
    for k, v in F.items():
        os.makedirs(os.path.join(REPO, 'dist/figs'), exist_ok=True); open(os.path.join(REPO, f'dist/figs/fig_{k}.svg'), 'w').write(v)
    print(list(F))
