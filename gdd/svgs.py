# Generates clean, orthogonal SVG figures for the NYXERON GDD and swaps them into gdd.html
import re

FONT = 'font-family="DejaVu Sans"'
DEFS = ('<defs><marker id="ah" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse">'
        '<path d="M0,0 L9,4.5 L0,9 z" fill="#111"/></marker>'
        '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
        '<line x1="0" y1="0" x2="0" y2="7" stroke="#bbb" stroke-width="2.5"/></pattern></defs>')


def svg(w, h, body, fs=10):
    return f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg" {FONT} font-size="{fs}">{DEFS}{body}</svg>'


def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def box(x, y, w, h, title, sub=None, dark=False, dash=False, rx=5, fill=None, fs=10, bold=True):
    f = fill or ('#111' if dark else '#fff')
    tc = '#fff' if dark else '#111'
    d = ' stroke-dasharray="5 4"' if dash else ''
    out = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="#111" stroke-width="1.3"{d}/>'
    cx = x + w / 2
    lines = [title] + ([sub] if isinstance(sub, str) else (sub or []))
    n = len(lines)
    lh = fs + 3
    y0 = y + h / 2 - (n - 1) * lh / 2 + fs * 0.35
    for i, t in enumerate(lines):
        wgt = ' font-weight="bold"' if (i == 0 and bold) else ''
        size = fs if i == 0 else fs - 1.5
        out += f'<text x="{cx}" y="{y0 + i * lh:.1f}" text-anchor="middle" font-size="{size}" fill="{tc}"{wgt}>{esc(t)}</text>'
    return out


def arrow(*pts, dash=False, head=True):
    d = ' stroke-dasharray="5 3"' if dash else ''
    m = ' marker-end="url(#ah)"' if head else ''
    p = ' '.join(f'{x},{y}' for x, y in pts)
    return f'<polyline points="{p}" fill="none" stroke="#111" stroke-width="1.3"{d}{m}/>'


def label(x, y, t, fs=8, anchor='middle', bg=True, color='#333', bold=False):
    w = len(t) * fs * 0.58 + 6
    bx = x - w / 2 if anchor == 'middle' else (x - 3 if anchor == 'start' else x - w + 3)
    r = f'<rect x="{bx:.1f}" y="{y - fs + 0.5:.1f}" width="{w:.1f}" height="{fs + 4}" fill="#fff"/>' if bg else ''
    b = ' font-weight="bold"' if bold else ''
    return r + f'<text x="{x}" y="{y + 1.5:.1f}" text-anchor="{anchor}" font-size="{fs}" fill="{color}"{b}>{esc(t)}</text>'


def title(x, y, t, fs=11):
    return f'<text x="{x}" y="{y}" text-anchor="middle" font-size="{fs}" font-weight="bold">{esc(t)}</text>'


figs = []

# 1. Core loop
b = ''
xs = [10, 176, 342, 508]
data = [('1. PLANNING', ['Stock · Talent · Promo', 'Permits · Staff'], False),
        ('2. OPERATION', ['Guests · Sales', 'Incidents'], True),
        ('3. NIGHT REPORT', ['Revenue · Tax', 'Reputation ±'], False),
        ('4. PROGRESS', ['Upgrade · Unlock', 'Win / Lose check'], False)]
for x, (t, s, dk) in zip(xs, data):
    b += box(x, 40, 142, 62, t, s, dark=dk)
for i in range(3):
    b += arrow((xs[i] + 142, 71), (xs[i + 1] - 2, 71))
b += arrow((579, 102), (579, 130), (81, 130), (81, 104))
b += label(330, 130, 'Day +1 (hari berikutnya)', fs=8.5)
b += label(81, 24, 'Siang (pause)', fs=8, bg=False) + label(247, 24, 'Malam (real-time)', fs=8, bg=False)
figs.append(svg(660, 145, b))

# 2. System map
b = ''
W, H = 140, 40
C = {0: 20, 1: 260, 2: 500}          # column x
R = {0: 25, 1: 115, 2: 205, 3: 295}  # row y
def node(c, r, t, sub=None, dk=False):
    return box(C[c], R[r], W, H, t, sub, dark=dk)
b += node(0, 0, 'Marketing') + node(2, 0, 'Inventory')
b += node(0, 1, 'Talent Booking') + node(1, 1, 'Guest AI', '(crowd)', True) + node(2, 1, 'Economy (Coin)')
b += node(1, 2, 'Security') + node(2, 2, 'Legal / Permit')
b += node(1, 3, 'Reputation') + node(2, 3, 'Progression')
# edges
b += arrow((160, 45), (295, 45), (295, 113))                  # marketing -> guest
b += label(228, 45, 'Hype → jumlah tamu')
b += arrow((160, 135), (258, 135))                            # talent -> guest
b += label(209, 135, 'set DJ → kepuasan')
b += arrow((365, 115), (365, 45), (498, 45))                  # guest -> inventory
b += label(432, 45, 'konsumsi stok')
b += arrow((570, 65), (570, 113))                             # inventory -> economy
b += label(570, 89, 'penjualan')
b += arrow((640, 125), (655, 125), (655, 8), (90, 8), (90, 23))  # economy -> marketing (budget)
b += label(372, 8, 'budget: promo · fee DJ · order stok')
b += arrow((330, 155), (330, 203))                            # guest -> security
b += label(330, 179, 'mabuk / ramai → insiden')
b += arrow((330, 245), (330, 293))                            # security -> reputation
b += label(330, 269, 'insiden → Rep −')
b += arrow((570, 205), (570, 157))                            # legal -> economy (fine)
b += label(570, 181, 'denda')
b += arrow((530, 245), (530, 270), (380, 270), (380, 293))    # legal -> reputation
b += label(455, 270, 'pelanggaran')
b += arrow((400, 315), (498, 315))                            # rep -> progression
b += label(449, 315, 'level check')
b += arrow((640, 145), (650, 145), (650, 315), (642, 315))    # economy -> progression
b += label(650, 230, 'aset', anchor='middle')
b += arrow((260, 322), (225, 322), (225, 145), (258, 145))    # rep -> guest
b += label(225, 235, 'Rep → daya tarik')
figs.append(svg(665, 345, b))

# 3. Game flowchart
b = ''
cx = 330
def cbox(y, h, t, sub=None, dk=False, w=140, rx=5):
    return box(cx - w / 2, y, w, h, t, sub, dark=dk, rx=rx)
b += cbox(10, 30, 'START / Splash', rx=15)
b += cbox(62, 38, 'Main Menu')
b += cbox(122, 34, 'Club Setup / Load', bold=False) if False else cbox(122, 34, 'Club Setup / Load')
b += cbox(178, 42, 'DAY PHASE', 'Office Planning', True)
b += cbox(248, 42, 'NIGHT PHASE', 'Club Operation', True)
b += cbox(318, 34, 'Night Report')
# diamond
b += '<polygon points="330,372 400,400 330,428 260,400" fill="#fff" stroke="#111" stroke-width="1.3"/>'
b += '<text x="330" y="398" text-anchor="middle" font-size="9">Win / Lose</text><text x="330" y="410" text-anchor="middle" font-size="9">check</text>'
b += box(40, 66, 120, 30, 'Settings', bold=False)
b += box(500, 58, 120, 26, 'Exit Game', bold=False)
b += box(500, 180, 120, 108, 'PAUSE MENU', ['Resume', 'Save', 'Quit to Menu'])
b += box(40, 385, 120, 30, 'DEFEAT')
b += box(500, 385, 120, 30, 'VICTORY')
b += box(40, 445, 120, 26, 'Retry / Main Menu', bold=False, rx=13)
b += box(500, 445, 120, 26, 'Sandbox / Main Menu', bold=False, rx=13)
b += arrow((cx, 40), (cx, 60))
b += arrow((260, 81), (162, 81))
b += arrow((400, 71), (498, 71))
b += arrow((cx, 100), (cx, 120))
b += arrow((cx, 156), (cx, 176))
b += arrow((cx, 220), (cx, 246))
b += label(cx + 6, 234, 'Open Club', anchor='start', bg=False)
b += arrow((400, 199), (498, 199))
b += label(449, 199, 'Esc')
b += arrow((400, 269), (498, 269))
b += label(449, 269, 'Esc')
b += arrow((620, 234), (645, 234), (645, 92), (402, 92))
b += label(645, 160, 'Quit', anchor='middle')
b += arrow((cx, 290), (cx, 316))
b += label(cx + 6, 304, '04:00', anchor='start', bg=False)
b += arrow((cx, 352), (cx, 370))
b += arrow((260, 400), (162, 400))
b += label(211, 400, 'Lose')
b += arrow((400, 400), (498, 400))
b += label(449, 400, 'Win')
b += arrow((cx, 428), (cx, 440), (225, 440), (225, 199), (258, 199))
b += label(278, 440, 'Lanjut: Day +1')
b += arrow((100, 415), (100, 443))
b += arrow((560, 415), (560, 443))
figs.append(svg(660, 480, b))

# 4. Screen flow
b = ''
xs = [5, 110, 215, 320, 425]
names = [('Main Menu', None), ('Club Setup', None), ('Office', '(Day HUD)'), ('Venue', '(Night HUD)'), ('Night Report', None)]
for x, (t, s) in zip(xs, names):
    b += box(x, 60, 92, 40, t, s, fs=9.5)
for i in range(4):
    b += arrow((xs[i] + 92, 80), (xs[i + 1] - 2, 80))
b += box(545, 15, 110, 32, 'Victory', fs=9.5)
b += box(545, 113, 110, 32, 'Defeat', fs=9.5)
b += arrow((517, 80), (530, 80), (530, 31), (543, 31))
b += arrow((530, 80), (530, 129), (543, 129))
b += arrow((471, 60), (471, 30), (261, 30), (261, 58))
b += label(366, 30, 'Day +1')
b += box(230, 128, 162, 30, 'Pause Menu', dash=True, fs=9.5)
b += arrow((261, 100), (261, 126))
b += arrow((366, 100), (366, 126))
b += label(261, 114, 'Esc') + label(366, 114, 'Esc')
b += arrow((600, 145), (600, 175), (51, 175), (51, 102))
b += label(326, 175, 'Retry / Main Menu')
figs.append(svg(660, 185, b))

# 5. HUD wireframe (in-game text in English)
b = '<rect x="1" y="1" width="658" height="378" fill="#fff" stroke="#111" stroke-width="2"/>'
b += '<rect x="1" y="1" width="658" height="32" fill="#eee" stroke="#111"/>'
top = [(8, 88, 'Day 4 · 23:40'), (102, 96, 'Coin 382,400'), (204, 92, 'Rep ★★☆☆☆ 34'),
       (302, 80, 'Hype 62'), (388, 76, 'Safety 71'), (470, 92, 'Permits ✓ ✓ !'), (568, 84, '❚❚  1×  2×  3×')]
for x, w, t in top:
    b += f'<rect x="{x}" y="8" width="{w}" height="18" rx="3" fill="#fff" stroke="#111"/><text x="{x + w / 2}" y="20.5" text-anchor="middle" font-size="8">{esc(t)}</text>'
b += '<rect x="1" y="33" width="84" height="265" fill="#f5f5f5" stroke="#111"/>'
for i, t in enumerate(['Stock', 'Staff', 'Talent', 'Promo', 'Permits', 'Build']):
    y = 42 + i * 32
    b += f'<rect x="9" y="{y}" width="68" height="24" rx="3" fill="#fff" stroke="#111"/><text x="43" y="{y + 15.5}" text-anchor="middle" font-size="8.5">{t}</text>'
b += '<rect x="9" y="244" width="68" height="44" rx="3" fill="#111"/><text x="43" y="262" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#fff">CEO CALL</text><text x="43" y="276" text-anchor="middle" font-size="7.5" fill="#fff">[Q] 1× / night</text>'
b += '<rect x="93" y="41" width="440" height="249" fill="#fff" stroke="#999" stroke-dasharray="5 4"/>'
b += '<text x="313" y="160" text-anchor="middle" font-size="11" fill="#777">[ VENUE VIEW · isometric ]</text><text x="313" y="176" text-anchor="middle" font-size="8.5" fill="#777">guests · staff · DJ booth · bar counter</text>'
b += '<circle cx="180" cy="92" r="10" fill="#fff" stroke="#111" stroke-width="1.3"/><text x="180" y="96" text-anchor="middle" font-weight="bold">!</text>'
b += '<rect x="194" y="84" width="120" height="16" rx="3" fill="#fff" stroke="#111"/><text x="254" y="95" text-anchor="middle" font-size="7.5">Fight! [Send Security]</text>'
b += '<rect x="541" y="41" width="112" height="120" fill="#f5f5f5" stroke="#111"/>'
b += '<text x="549" y="56" font-weight="bold" font-size="8.5">OBJECTIVES</text>'
for i, t in enumerate(['☐ Reach 120 guests', '☑ Book an EDM DJ', '☐ Renew liquor license']):
    b += f'<text x="549" y="{73 + i * 14}" font-size="7.8">{esc(t)}</text>'
b += '<text x="549" y="126" font-weight="bold" font-size="8.5">CAPACITY</text><rect x="549" y="132" width="96" height="9" fill="#fff" stroke="#111"/><rect x="549" y="132" width="78" height="9" fill="#111"/><text x="549" y="154" font-size="7.8">156 / 190 · queue 24</text>'
b += '<rect x="541" y="168" width="112" height="122" fill="#f5f5f5" stroke="#111"/><text x="549" y="183" font-weight="bold" font-size="8.5">STOCK</text>'
for i, (t, v) in enumerate([('Beer', 30), ('Vodka', 6), ('Whisky', 22), ('Cocktail', 38), ('Soft drink', 40)]):
    y = 198 + i * 15
    b += f'<text x="549" y="{y}" font-size="7.8">{t}</text><rect x="601" y="{y - 7}" width="44" height="8" fill="#fff" stroke="#111"/><rect x="601" y="{y - 7}" width="{v}" height="8" fill="#111"/>'
b += '<text x="549" y="282" font-size="7.8" font-weight="bold">⚠ Vodka running low</text>'
b += '<rect x="1" y="298" width="658" height="81" fill="#eee" stroke="#111"/><text x="10" y="314" font-weight="bold" font-size="8.5">EVENT FEED</text>'
for i, t in enumerate(['23:38  Drunk guest on dance floor  [Send Security]', '23:31  TikTok promo trending: Hype +12',
                       '23:20  DJ Rhea started set (EDM) · crowd match 88%']):
    b += f'<text x="10" y="{331 + i * 14}" font-size="7.8">{esc(t)}</text>'
b += '<rect x="392" y="306" width="261" height="66" rx="3" fill="#fff" stroke="#111"/><text x="400" y="321" font-weight="bold" font-size="8.5">NOW PLAYING</text>'
b += '<text x="400" y="337" font-size="7.8">DJ Rhea · EDM · 01:20 left</text><text x="400" y="351" font-size="7.8">Crowd mood ▮▮▮▮▯</text><text x="400" y="365" font-size="7.8">Tonight\'s revenue: 14,600 Coin</text>'
figs.append(svg(660, 380, b, fs=9))

# 6. Office wireframe
b = '<rect x="1" y="1" width="658" height="262" fill="#fff" stroke="#111" stroke-width="2"/>'
b += '<rect x="1" y="1" width="658" height="28" fill="#eee" stroke="#111"/><text x="10" y="19" font-weight="bold">OFFICE · Day 4 · Daytime</text><text x="650" y="19" text-anchor="end">CEO Energy ● ● ● ○ ○</text>'
for i, t in enumerate(['Stock', 'Talent', 'Promo', 'Staff', 'Permits']):
    x = 10 + i * 66
    dk = t == 'Talent'
    b += f'<rect x="{x}" y="36" width="60" height="20" rx="3" fill="{"#111" if dk else "#fff"}" stroke="#111"/><text x="{x + 30}" y="49.5" text-anchor="middle" font-size="8.5" fill="{"#fff" if dk else "#111"}">{t}</text>'
b += '<text x="10" y="76" font-weight="bold">DJs &amp; Performers</text>'
djs = [('DJ Rhea', 'EDM · Fanbase 70 · 6,000 C', 'BOOK', True), ('DJ Kalu', 'Hip-hop · Fanbase 55 · 4,000 C', 'BOOK', False),
       ('DJ Orion', 'Techno · Fanbase 92 · Requires Level 5', 'LOCKED', False)]
for i, (n, s, btn, dk) in enumerate(djs):
    y = 84 + i * 42
    locked = btn == 'LOCKED'
    b += f'<rect x="10" y="{y}" width="330" height="36" rx="3" fill="{"#f0f0f0" if locked else "#fff"}" stroke="#111"/>'
    b += f'<rect x="17" y="{y + 6}" width="24" height="24" fill="#fff" stroke="#111"/>'
    b += f'<text x="50" y="{y + 15}" font-weight="bold" font-size="8.5">{n}</text><text x="50" y="{y + 28}" font-size="7.8">{esc(s)}</text>'
    b += f'<rect x="274" y="{y + 9}" width="58" height="18" rx="3" fill="{"#111" if dk else "#fff"}" stroke="#111"/><text x="303" y="{y + 21.5}" text-anchor="middle" font-size="7.8" fill="{"#fff" if dk else "#111"}">{btn}</text>'
b += '<text x="355" y="76" font-weight="bold">Promote Tonight\'s Event</text>'
b += '<rect x="355" y="84" width="295" height="120" rx="3" fill="#fff" stroke="#111"/>'
cols = [363, 450, 505, 555]
for j, h in enumerate(['Channel', 'Cost', 'Hype', 'Audience']):
    b += f'<text x="{cols[j]}" y="98" font-size="7.8" font-weight="bold">{h}</text>'
rows = [('☑ Instagram', '1,500', '+10', 'Urban 25+'), ('☑ TikTok', '2,000', '+14', 'Gen-Z'), ('☐ X', '800', '+6', 'Community'),
        ('☐ Posters', '500', '+4', 'Locals'), ('☐ Influencer', '5,000', '+25', 'Premium')]
for i, r in enumerate(rows):
    for j, t in enumerate(r):
        b += f'<text x="{cols[j]}" y="{114 + i * 14}" font-size="7.8">{esc(t)}</text>'
b += '<line x1="363" y1="182" x2="642" y2="182" stroke="#ccc"/><text x="363" y="196" font-size="7.8" font-weight="bold">Total 3,500 C · Expected guests 130–150</text>'
b += '<rect x="10" y="216" width="640" height="38" rx="3" fill="#f5f5f5" stroke="#111"/>'
b += '<text x="18" y="232" font-size="7.8">Tonight: DJ Rhea (EDM) · 2 channels · 4 security</text><text x="18" y="246" font-size="7.8">Crowd permit: MISSING (required above 150 guests)</text>'
b += '<rect x="552" y="223" width="90" height="24" rx="3" fill="#111"/><text x="597" y="239" text-anchor="middle" fill="#fff" font-weight="bold" font-size="8.5">OPEN CLUB ▶</text>'
figs.append(svg(660, 265, b, fs=9))

# 7. Level blockout
b = '<rect x="20" y="20" width="500" height="340" fill="#fff" stroke="#111" stroke-width="3"/>'
b += '<rect x="20" y="368" width="500" height="26" fill="#eee" stroke="#111"/><text x="30" y="385" font-size="8.5">STREET · guest queue</text>'
b += '<rect x="155" y="15" width="60" height="10" fill="#111"/><text x="185" y="11" text-anchor="middle" font-size="7.5">FIRE EXIT</text>'
b += box(30, 30, 110, 66, 'CEO OFFICE', 'day-phase hub', fs=9)
b += box(235, 30, 120, 30, 'DJ BOOTH', dark=True, fs=9)
b += box(210, 66, 170, 32, 'STAGE', '(performers)', fill='#ddd', fs=9)
b += box(400, 30, 110, 108, 'VIP LOUNGE', 'locked: Level 5', dash=True, fs=9)
b += '<rect x="210" y="106" width="170" height="140" fill="url(#hatch)" stroke="#111" stroke-width="1.3"/>'
b += box(240, 158, 110, 36, 'DANCE FLOOR', 'cap. 120', fs=9)
b += box(30, 150, 140, 44, 'BAR COUNTER', '3 bartender slots', fill='#ddd', fs=9)
b += box(30, 206, 100, 62, 'STOCK ROOM', fs=9)
b += box(400, 150, 110, 90, 'SEATING', 'tables & sofas', fs=9)
b += box(400, 252, 110, 56, 'RESTROOMS', fs=9)
b += box(235, 300, 120, 60, 'ENTRANCE', 'ID check · tickets', fill='#eee', fs=9)
b += arrow((295, 392), (295, 362), dash=True)
b += arrow((295, 300), (295, 248), dash=True)
b += arrow((235, 330), (190, 330), (190, 172), (172, 172), dash=True)
b += arrow((355, 330), (455, 330), (455, 310), dash=True)
b += arrow((380, 195), (398, 195), dash=True)
b += arrow((80, 206), (80, 196), head=True)
def mk(x, y, t):
    return f'<circle cx="{x}" cy="{y}" r="10" fill="#fff" stroke="#111" stroke-width="1.3"/><text x="{x}" y="{y + 3.5}" text-anchor="middle" font-size="8.5" font-weight="bold">{t}</text>'
b += mk(222, 318, 'S') + mk(368, 45, 'G') + mk(222, 118, 'H1') + mk(160, 140, 'H2') + mk(40, 140, 'R') + mk(128, 40, 'C')
leg = [('LEGENDA', True), ('S   Start: tamu masuk, ID check', False), ('G   Goal: DJ set sukses', False),
       ('H1  Hazard: overcrowd / fight', False), ('H2  Hazard: antrean bar, stok habis', False),
       ('R   Resource: penjualan', False), ('C   Checkpoint: autosave', False), ('', False),
       ('- - ▶  jalur utama tamu', False), ('▨   area padat (risiko)', False), ('┅   area terkunci', False), ('', False),
       ('ALT ROUTE', True), ('Fire exit untuk evakuasi', False), ('dan CEO Call “Close Door”', False)]
for i, (t, bd) in enumerate(leg):
    b += f'<text x="532" y="{36 + i * 15}" font-size="7.6"{" font-weight=\"bold\"" if bd else ""}>{esc(t)}</text>'
figs.append(svg(660, 400, b, fs=9))

# 8. Challenge curve
b = '<line x1="40" y1="140" x2="640" y2="140" stroke="#111" stroke-width="1.3"/><line x1="40" y1="20" x2="40" y2="140" stroke="#111" stroke-width="1.3"/>'
pts = [(70, 124), (160, 116), (250, 104), (340, 86), (430, 70), (520, 56), (610, 28)]
b += '<polyline points="' + ' '.join(f'{x},{y}' for x, y in pts) + '" fill="none" stroke="#111" stroke-width="2"/>'
for i, (x, y) in enumerate(pts):
    b += f'<circle cx="{x}" cy="{y}" r="{6 if i == 6 else 4}" fill="#111"/><text x="{x}" y="156" text-anchor="middle" font-size="8.5">Day {i + 1}</text>'
for x0, x1, t in [(55, 205, 'INTRODUCE'), (205, 385, 'PRACTICE'), (385, 565, 'ESCALATE'), (565, 640, 'CLIMAX')]:
    b += f'<line x1="{x1}" y1="30" x2="{x1}" y2="140" stroke="#ccc" stroke-dasharray="3 3"/>' if x1 < 640 else ''
    b += f'<text x="{(x0 + x1) / 2}" y="16" text-anchor="middle" font-size="8.5" font-weight="bold">{t}</text>'
b += '<text x="30" y="80" text-anchor="middle" font-size="8" transform="rotate(-90 30 80)">intensitas</text>'
figs.append(svg(660, 165, b))

# 9. Token flow
b = ''
b += '<rect x="8" y="20" width="310" height="205" rx="6" fill="#f7f7f7" stroke="#aaa" stroke-dasharray="5 4"/><text x="18" y="36" font-size="8.5" fill="#555" font-weight="bold">OFF-CHAIN · game server</text>'
b += '<rect x="342" y="20" width="310" height="330" rx="6" fill="#f7f7f7" stroke="#aaa" stroke-dasharray="5 4"/><text x="352" y="36" font-size="8.5" fill="#555" font-weight="bold">ON-CHAIN · Monad</text>'
b += box(30, 55, 120, 40, 'Gameplay')
b += box(180, 55, 120, 40, 'Coin', 'soft currency', dark=True)
b += box(30, 140, 120, 40, 'Achievements', 'leaderboard')
b += box(180, 140, 120, 40, 'Coin Sinks', 'tax · wages · permits')
b += box(365, 55, 120, 40, '$NYX', 'ERC-20', dark=True)
b += box(515, 55, 120, 40, 'Crypto', 'MON / USDC swap')
b += box(365, 140, 120, 40, 'Spend', 'NFT · cosmetics · speed-up')
b += box(515, 140, 120, 40, 'NFT Marketplace', 'fee 5%')
b += box(365, 225, 120, 40, 'Burn', '30% of spend')
b += box(515, 225, 120, 40, 'Treasury', 'platform revenue')
b += box(515, 295, 120, 40, 'Reward Pool', 'capped per season')
b += arrow((150, 75), (178, 75)) + label(164, 66, 'sales', bg=False)
b += arrow((240, 95), (240, 138))
b += arrow((90, 95), (90, 138))
b += arrow((515, 75), (487, 75))
b += arrow((425, 95), (425, 138))
b += arrow((425, 180), (425, 223))
b += arrow((485, 170), (500, 170), (500, 245), (513, 245)) + label(500, 208, '70%')
b += arrow((575, 180), (575, 223))
b += arrow((575, 265), (575, 293))
b += arrow((150, 160), (165, 160), (165, 205), (330, 205), (330, 65), (363, 65)) + label(248, 205, 'claim $NYX')
b += arrow((515, 315), (90, 315), (90, 182)) + label(300, 315, 'season rewards')
figs.append(svg(660, 355, b))

p = '/home/claude/gdd.html'
s = open(p, encoding='utf-8').read()
blocks = list(re.finditer(r'<svg.*?</svg>', s, flags=re.S))
assert len(blocks) == 9, len(blocks)
out, last = [], 0
for m, f in zip(blocks, figs):
    out.append(s[last:m.start()]); out.append(f); last = m.end()
out.append(s[last:])
s = ''.join(out)

# language notes + English in-game strings
def rep(a, bb):
    global s
    assert a in s, a[:60]
    s = s.replace(a, bb, 1)
rep('<tr><td>Save system</td>', '<tr><td>Bahasa game</td><td><b>English</b> (seluruh UI, dialog, dan teks in-game) karena target pemain global. Dokumen GDD ini ditulis dalam Bahasa Indonesia untuk keperluan tugas kuliah. Lokalisasi Bahasa Indonesia: TBD pasca-rilis.</td></tr>\n  <tr><td>Save system</td>')
rep('<td>Usia 18–30, pemain PC', '<td>Pemain global (berbahasa Inggris), usia 18–30, pemain PC')
rep('<tr><td>Anti micromanagement</td>', '<tr><td>Bahasa &amp; konsistensi teks</td><td>Semua teks in-game berbahasa Inggris dengan istilah bisnis nightlife yang umum (cover charge, bottle service, open table). Karena itu wireframe di dokumen ini juga memakai teks Inggris.</td></tr>\n  <tr><td>Anti micromanagement</td>')
rep('(“Coin kurang 1.200”)', '(“Not enough Coin: 1,200 short”)')
rep('“Inspektur tiba”', '“Inspector has arrived”')
rep('<h3>14.1 Control Mapping (PC)</h3>', '<p class="muted">Catatan: seluruh label UI pada wireframe ditulis dalam Bahasa Inggris sesuai bahasa game.</p>\n<h3>14.1 Control Mapping (PC)</h3>')
rep('Gambar 9. Token flow: Coin berputar di dalam game, $NYX masuk dari reward terbatas atau pembelian crypto, keluar lewat burn, treasury, dan reward pool',
    'Gambar 9. Token flow: Coin berputar di dalam game; $NYX masuk dari reward season (terbatas) atau pembelian crypto, keluar lewat burn 30% dan treasury 70% yang mendanai reward pool')
open(p, 'w', encoding='utf-8').write(s)
print('done')
