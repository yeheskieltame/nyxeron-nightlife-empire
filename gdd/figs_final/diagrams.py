# Inline SVG diagrams for the final GDD (gdd/build_gdd_final.py). Numbers come from the extracted game data.
import html

INK, MUTE, LINE, SOFT, ACC = '#111', '#666', '#bbb', '#f3f3f3', '#d6336c'
FONT = "font-family=\"Plex, 'DejaVu Sans', sans-serif\""


def _svg(w, h, body):
    return (f'<svg viewBox="0 0 {w} {h}" width="100%" xmlns="http://www.w3.org/2000/svg" {FONT}>'
            '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
            f'<path d="M0 0 10 5 0 10z" fill="{INK}"/></marker>'
            '<marker id="arA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
            f'<path d="M0 0 10 5 0 10z" fill="{ACC}"/></marker></defs>{body}</svg>')


def t(x, y, s, size=11, w=400, anchor='middle', fill=INK, italic=False):
    st = ' font-style="italic"' if italic else ''
    return f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{w}" text-anchor="{anchor}" fill="{fill}"{st}>{html.escape(str(s))}</text>'


def box(x, y, w, h, title, lines=(), fill='#fff', stroke=INK, r=6, tsize=12, lsize=9.5, sw=1.4, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    o = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'
    o += t(x + w / 2, y + 18, title, tsize, 700)
    for i, ln in enumerate(lines):
        o += t(x + w / 2, y + 34 + i * (lsize + 3.5), ln, lsize, 400, fill='#333')
    return o


def arrow(x1, y1, x2, y2, label='', acc=False, lx=None, ly=None, size=9, curve=None):
    m = 'arA' if acc else 'ar'
    col = ACC if acc else INK
    if curve:
        cx, cy = curve
        p = f'<path d="M{x1} {y1} Q{cx} {cy} {x2} {y2}" fill="none" stroke="{col}" stroke-width="1.3" marker-end="url(#{m})"/>'
    else:
        p = f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{col}" stroke-width="1.3" marker-end="url(#{m})"/>'
    if label:
        p += t(lx if lx is not None else (x1 + x2) / 2, ly if ly is not None else (y1 + y2) / 2 - 4, label, size, 400, fill='#333')
    return p


def loop(D, W):
    v = D['venue']
    o = f'<rect x="8" y="8" width="664" height="250" rx="10" fill="{SOFT}" stroke="{LINE}"/>'
    o += t(22, 28, f'Satu minggu = {len(W)} hari (Senin sampai Minggu)', 11, 700, 'start')
    o += box(30, 52, 170, 112, 'DAY (Office)', [f'{D["energyPerDay"]} CEO Energy', 'Stock, DJ, Promo, Permits,', 'Club upgrade: 1 energy', 'Staff: gratis', 'Ready check lalu Open club'])
    o += box(255, 52, 170, 112, 'NIGHT (Venue)', [f'{v["ticks"]} tick x {v["tickMinutes"]} menit', f'{v["startHour"]}:00 sampai 04:00', 'Serve, walk ke zone,', 'DROP on the beat,', 'Send security'], stroke=ACC, sw=2)
    o += box(480, 52, 170, 112, 'NIGHT REPORT', ['Profit + receipt', 'Rep delta + alasan', '4 goal malam (bintang)', 'Preview hari besok', 'Cek kalah'])
    o += arrow(200, 108, 253, 108)
    o += arrow(425, 108, 478, 108)
    o += arrow(565, 166, 115, 166, 'Next day (Hype −10, Energy penuh, stok Standard tiba)', curve=(340, 236), lx=340, ly=222)
    o += box(270, 188, 140, 38, 'micro loop tiap tick', [], fill='#fff', stroke=ACC, tsize=10, dash='4 3')
    o += t(340, 240, 'tamu datang, pesan, pulse, AI security, alert', 8.5, fill=MUTE)
    o += arrow(340, 188, 340, 166, acc=True)
    o += box(486, 270, 180, 58, 'WEEK RESULT', ['Victory / Survived / Defeat'], stroke=ACC, sw=2)
    o += arrow(600, 164, 600, 268, 'hari 7 atau kalah', lx=640, ly=214)
    o += box(30, 270, 380, 58, 'Meta loop dalam satu minggu', ['Profit malam ke Coin, Coin ke upgrade (Lounge, Light Rig, VIP),', 'upgrade ke kepuasan lebih tinggi, kepuasan ke Rep dan tamu besok'], fill='#fff', stroke=LINE, tsize=10.5)
    return _svg(680, 336, o)


def system_map():
    o = ''
    o += box(250, 130, 180, 62, 'CROWD (Guest FSM)', ['jumlah, segmen, kepuasan,', 'drunk, state'], stroke=ACC, sw=2.2)
    nodes = {
        'promo': (20, 20, 'Promo / Hype', ['channel ke segmen']), 'dj': (250, 10, 'DJ / Talent', ['genre, fee, fame']),
        'pulse': (480, 20, 'Crowd Pulse', ['energy 0..100']), 'bar': (20, 130, 'Bar & Stock', ['order, stok, bartender']),
        'sec': (480, 130, 'Security FSM', ['patrol, respond, calm']), 'comp': (20, 245, 'Permits & Inspeksi', ['izin, ID, strike']),
        'econ': (250, 255, 'Economy', ['cover, bar, pajak 40%']), 'rep': (480, 245, 'Reputation', ['tamu besok, goal 65']),
    }
    for k, (x, y, ti, ls) in nodes.items():
        o += box(x, y, 180, 50, ti, ls, tsize=11)
    o += box(250, 330, 180, 44, 'CEO avatar (zone)', ['Door, Bar, Floor, Lounge, VIP'], stroke=ACC, tsize=11)
    A = arrow
    o += A(200, 50, 262, 128, 'bobot segmen', lx=212, ly=96)
    o += A(340, 60, 340, 128, 'genre cocok?', lx=380, ly=96)
    o += A(420, 60, 485, 70)
    o += A(500, 70, 425, 135, 'kepuasan, minum', lx=505, ly=112)
    o += A(250, 160, 202, 160, 'pesanan', lx=226, ly=152)
    o += A(430, 160, 478, 160, 'drunk, fight', lx=455, ly=152)
    o += A(110, 180, 300, 252, 'penjualan', lx=170, ly=230)
    o += A(110, 243, 110, 182)
    o += A(110, 295, 248, 285, 'denda', lx=175, ly=300)
    o += A(570, 180, 570, 243, 'fight lolos: Rep −5', lx=520, ly=214)
    o += A(340, 192, 480, 262, 'kepuasan rata-rata', lx=455, ly=230)
    o += A(570, 295, 432, 290, 'Rep naik/turun', lx=505, ly=312)
    o += A(340, 330, 340, 307)
    o += A(300, 330, 200, 278, acc=True)
    o += A(380, 330, 480, 285, acc=True)
    o += A(430, 345, 545, 182, 'zone effect', acc=True, lx=505, ly=250, curve=(600, 330))
    return _svg(680, 380, o)


def guest_fsm(D):
    a = D['ai']
    o = ''
    o += box(10, 120, 110, 56, 'QUEUE', ['antre di pintu', 'ID check'])
    o += box(170, 40, 120, 50, 'DANCE', ['default'], tsize=12)
    o += box(170, 205, 120, 50, 'LOUNGE', ['1 dari 6 lagu', '(Lounge dibangun)'], dash='5 3')
    o += box(340, 40, 120, 50, 'BAR', ['ada di bar queue'])
    o += box(340, 205, 120, 50, 'ROWDY', [f'drunk ≥ {a["rowdyDrunk"]}'], stroke=ACC)
    o += box(520, 120, 130, 56, 'FIGHT', [f'drunk ≥ {a["fightDrunk"]}, roll', 'timer berjalan'], stroke=ACC, sw=2.2)
    o += box(520, 270, 130, 46, 'LEAVE', ['stay habis / sat < 25'])
    o += arrow(120, 140, 168, 72, 'masuk', lx=132, ly=100)
    o += arrow(120, 160, 168, 225)
    o += arrow(230, 92, 230, 203, 'ganti lagu', lx=262, ly=150)
    o += arrow(290, 60, 338, 60, 'pesan', lx=314, ly=54)
    o += arrow(338, 76, 292, 76, 'dilayani', lx=314, ly=90)
    o += arrow(290, 222, 338, 222, 'minum terus', lx=314, ly=216)
    o += arrow(460, 215, 520, 165, 'roll fight', lx=470, ly=184)
    o += arrow(400, 203, 400, 92)
    o += arrow(340, 245, 292, 245, 'guard calm', acc=True, lx=314, ly=262)
    o += arrow(585, 176, 585, 268, 'fight lolos: diusir', lx=630, ly=226)
    o += arrow(520, 140, 462, 70, 'dilerai: drunk 40', acc=True, lx=500, ly=96)
    o += t(10, 300, 'Prioritas transisi: fight > bar > rowdy > lounge/dance', 9.5, 700, 'start')
    o += t(10, 314, 'Garis pink = transisi karena Security FSM', 9, 400, 'start', fill=ACC)
    return _svg(660, 322, o)


def security_fsm(D):
    a = D['ai']
    o = ''
    o += box(10, 110, 120, 56, 'DOOR', ['guard #1', 'cek ID, tidak pindah'])
    o += box(200, 110, 130, 56, 'PATROL', ['8 waypoint', f'scan r = {a["detectRadius"]} tile'], stroke=ACC, sw=2.2)
    o += box(420, 20, 140, 56, 'RESPOND', [f'jalan {a["guardSpeed"]} tile/tick', 'ke lokasi fight'], stroke=ACC)
    o += box(420, 200, 140, 56, 'CALM', ['jalan ke tamu rowdy', f'drunk −{a["calmDrunk"]}'])
    o += box(610, 110, 110, 56, 'RETURN', ['ke waypoint', 'terdekat'])
    o += arrow(330, 125, 418, 60, 'fight dalam radius', lx=345, ly=82)
    o += arrow(330, 150, 418, 220, f'rowdy dalam radius', lx=350, ly=206)
    o += arrow(560, 48, 640, 108, 'sampai: fight selesai', lx=640, ly=74)
    o += arrow(560, 228, 640, 168, 'sampai: tamu tenang', lx=642, ly=212)
    o += arrow(665, 168, 265, 168, 'sampai waypoint', curve=(470, 300), lx=470, ly=290)
    o += arrow(265, 30, 418, 36, 'Send security (pemain): guard bebas terdekat', acc=True, lx=300, ly=22, curve=(300, 20))
    o += arrow(610, 120, 562, 70, 'target hilang', lx=600, ly=96, size=8)
    o += t(10, 300, 'Guard dengan state Patrol, Calm, atau Return dianggap bebas dan bisa dikirim ke fight.', 9.5, 400, 'start')
    o += t(10, 314, f'Jarak sampai: {a["reach"]} tile. Kecepatan dan radius diuji dengan bot sweep (bagian 10).', 9.5, 400, 'start', fill=MUTE)
    return _svg(730, 322, o)


def pulse(D):
    P = D['pulse']
    x0, x1, y = 40, 640, 80
    sx = lambda e: x0 + (x1 - x0) * e / 100
    o = ''
    o += f'<rect x="{sx(0)}" y="{y}" width="{sx(P["chill"]) - sx(0)}" height="26" fill="#dfe8f5"/>'
    o += f'<rect x="{sx(P["chill"])}" y="{y}" width="{sx(P["hot"]) - sx(P["chill"])}" height="26" fill="#f8d7e3"/>'
    o += f'<rect x="{sx(P["hot"])}" y="{y}" width="{sx(100) - sx(P["hot"])}" height="26" fill="#f2b3b3"/>'
    o += f'<rect x="{x0}" y="{y}" width="{x1 - x0}" height="26" fill="none" stroke="{INK}"/>'
    o += t((sx(0) + sx(P['chill'])) / 2, y + 17, 'CHILL', 11, 700)
    o += t((sx(P['chill']) + sx(P['hot'])) / 2, y + 17, 'GROOVE', 11, 700, fill=ACC)
    o += t((sx(P['hot']) + sx(100)) / 2, y + 17, 'HOT', 11, 700)
    for e in (0, P['chill'], P['hot'], 100):
        o += f'<line x1="{sx(e)}" y1="{y + 26}" x2="{sx(e)}" y2="{y + 34}" stroke="{INK}"/>'
        o += t(sx(e), y + 46, f'energy {e}', 9)
        o += t(sx(e), y + 58, f'{round(70 + e * .9)} BPM', 9, fill=MUTE)
    o += t(x0, 30, 'Input ke target energy', 10.5, 700, 'start')
    o += t(x0, 46, f'DJ cocok: {P["base"]} + {P["match"]} x porsi fan + (BPM lagu − 120) x 0,4 (+ Light Rig); tanpa DJ: {P["noDj"]}', 9.5, 400, 'start')
    o += t(x0, 61, f'Energy mendekati target {int(P["follow"] * 100)}% per tick. DROP: perfect +{P["perfect"]}, good +{P["good"]}, miss {P["miss"]}.', 9.5, 400, 'start')
    yy = 160
    o += t(x0, yy, 'Efek per zona', 10.5, 700, 'start')
    rows = [('Kepuasan/tick', f'{P["chillSat"]:+} semua', f'{P["grooveSat"]:+} fan', f'{P["hotSat"]:+} semua'),
            ('Peluang order', 'x0,85', 'x1,2', 'x1,3'),
            ('Peluang fight', 'x1', 'x1', f'x{P["hotFights"]}')]
    for i, (k, c, g, h) in enumerate(rows):
        yy2 = yy + 18 + i * 16
        o += t(x0, yy2, k, 9.5, 600, 'start')
        o += t((sx(0) + sx(P['chill'])) / 2, yy2, c.replace('.', ','), 9.5)
        o += t((sx(P['chill']) + sx(P['hot'])) / 2, yy2, g.replace('.', ','), 9.5, 600, fill=ACC)
        o += t((sx(P['hot']) + sx(100)) / 2, yy2, h.replace('.', ','), 9.5)
    return _svg(680, 222, o)


def zone_map(zrect, zlabel, Z, upgrades_needed):
    # venue is 22 x 41 m (Blender x, y); y grows north (stage). Draw north up.
    sc = 7.0
    W, H = 22 * sc, 41 * sc
    ox, oy = 30, 20
    X = lambda x: ox + x * sc
    Y = lambda y: oy + (41 - y) * sc
    o = f'<rect x="{X(0)}" y="{Y(41)}" width="{W}" height="{H}" fill="#fafafa" stroke="{INK}" stroke-width="1.6"/>'
    fills = {'dance': '#f8d7e3', 'bar': '#e7e7e7', 'vip': '#efe6ff', 'lounge': '#e3f1ea', 'door': '#fff1cc'}
    for z, rects in zrect.items():
        locked = z in upgrades_needed
        for (x0, y0, x1, y1) in rects:
            o += (f'<rect x="{X(x0)}" y="{Y(y1)}" width="{(x1 - x0) * sc}" height="{(y1 - y0) * sc}" fill="{fills.get(z, "#eee")}" '
                  f'stroke="{ACC if locked else "#777"}" stroke-width="1" {"stroke-dasharray=\"4 3\"" if locked else ""} opacity=".95"/>')
    o += f'<rect x="{X(9.4)}" y="{Y(40.2)}" width="{5 * sc}" height="{4 * sc}" fill="#222"/>' + t(X(11.9), Y(37.6), 'STAGE / DJ', 8, 700, fill='#fff')
    o += f'<rect x="{X(8.8)}" y="{Y(16.6)}" width="{4.8 * sc}" height="{10.5 * sc}" rx="6" fill="#fff" stroke="{INK}"/>' + t(X(11.2), Y(11.4), 'island bar', 8, fill=MUTE)
    for z, (x, y, name) in zlabel.items():
        o += t(X(x), Y(y) + 4, name, 9, 700)
    o += t(X(16), Y(0) + 14, 'pintu masuk', 8.5, fill=MUTE)
    o += t(X(11), oy - 6, 'Utara: panggung', 8.5, fill=MUTE)
    # legend + table on the right
    lx = ox + W + 30
    o += t(lx, 40, 'Zone CEO (tombol)', 11, 700, 'start')
    for i, z in enumerate(Z):
        y = 62 + i * 20
        o += f'<rect x="{lx}" y="{y - 10}" width="14" height="12" fill="{fills[z]}" stroke="{ACC if z in upgrades_needed else "#777"}" {"stroke-dasharray=\"3 2\"" if z in upgrades_needed else ""}/>'
        o += t(lx + 22, y, f'{Z[z]["name"]} ({Z[z]["key"]}){"  terkunci sampai dibangun" if z in upgrades_needed else ""}', 9.5, 400, 'start')
    o += t(lx, 182, 'Garis putus-putus pink: area dengan tali beludru', 9, 400, 'start', fill=ACC)
    o += t(lx, 196, 'dan gelap sampai upgrade dibeli di tab Club.', 9, 400, 'start', fill=ACC)
    o += t(lx, 222, 'Ukuran venue 22 x 41 m. Satu gedung dipakai', 9, 400, 'start', fill=MUTE)
    o += t(lx, 236, 'ketiga club; nama, neon, dan papan nama', 9, 400, 'start', fill=MUTE)
    o += t(lx, 250, 'mengikuti club yang dipilih.', 9, 400, 'start', fill=MUTE)
    return _svg(ox + W + 300, H + 50, o)


def screen_flow():
    o = ''
    S = [('Title', 10, 20), ('Pick your club', 140, 20), ('Your look', 270, 20), ('Day (Office)', 400, 20),
         ('Ready to open?', 400, 120), ('Doors open card', 530, 120), ('Night (live HUD)', 530, 210),
         ('Night Report', 400, 210), ('Week result', 140, 210)]
    pos = {}
    for n, x, y in S:
        acc = n in ('Day (Office)', 'Night (live HUD)', 'Night Report')
        o += box(x, y, 118, 40, n, [], stroke=ACC if acc else INK, sw=2 if acc else 1.3, tsize=10.5)
        pos[n] = (x, y)
    A = arrow
    o += A(128, 40, 138, 40) + A(258, 40, 268, 40) + A(388, 40, 398, 40)
    o += A(459, 60, 459, 118, 'Open club', lx=490, ly=92)
    o += A(518, 140, 528, 140)
    o += t(470, 176, 'Fix: kembali ke tab', 8.5, fill=MUTE)
    o += A(589, 160, 589, 208, 'Start the night', lx=630, ly=188)
    o += A(528, 230, 520, 230)
    o += A(400, 222, 360, 80, 'Next day', curve=(380, 140), lx=345, ly=160)
    o += A(398, 240, 260, 240, 'hari 7 / kalah', lx=330, ly=256)
    o += A(140, 250, 70, 62, 'Play again / Title', curve=(60, 200), lx=60, ly=180)
    o += box(10, 120, 118, 40, 'Help (Esc)', [], tsize=10.5, dash='4 3')
    o += box(140, 120, 118, 40, 'Credits', [], tsize=10.5, dash='4 3')
    o += t(10, 290, 'Garis putus-putus: overlay yang bisa dibuka dari banyak layar. Help menjeda malam.', 9, 400, 'start', fill=MUTE)
    return _svg(660, 300, o)


def challenge(W, D):
    x0, base, wbar = 50, 200, 66
    mx = max(d['bonus'] for d in W)
    o = f'<line x1="{x0 - 10}" y1="{base}" x2="{x0 + len(W) * 86}" y2="{base}" stroke="{INK}"/>'
    stages = {'Introduce': '#cfcfcf', 'Practice': '#9a9a9a', 'Escalate': '#555', 'Climax': ACC}
    for i, d in enumerate(W):
        h = 150 * d['bonus'] / mx
        x = x0 + i * 86
        o += f'<rect x="{x}" y="{base - h}" width="{wbar}" height="{h}" fill="{stages.get(d["stage"], "#999")}"/>'
        o += t(x + wbar / 2, base - h - 6, f'x{d["bonus"]:.2f}'.replace('.', ','), 9.5, 700)
        o += t(x + wbar / 2, base + 14, d['weekday'][:3], 10, 700)
        o += t(x + wbar / 2, base + 27, d['stage'], 8.5, fill=MUTE)
        tw = []
        if d.get('noInspection'): tw.append('no inspector')
        if d.get('forceFight'): tw.append('fight pasti')
        if d.get('noExpress'): tw.append('Express habis')
        if d.get('rivalHype'): tw.append(f'Hype −{d["rivalHype"]}')
        if d.get('extraInspection'): tw.append(f'inspeksi +{int(d["extraInspection"] * 100)}%')
        if d['weekday'] == 'Thursday': tw.append('izin minuman')
        for j, s in enumerate(tw[:2]):
            o += t(x + wbar / 2, base + 41 + j * 11, s, 8, fill=ACC)
    o += t(x0 - 10, 18, 'Pengali tamu harian (DayBonus) dan twist tiap hari', 10.5, 700, 'start')
    return _svg(x0 + len(W) * 86 + 10, 268, o)


def hud_map(img_uri):
    # callout boxes in screenshot pixels (1600 x 1000)
    C = [(1, 12, 12, 515, 50, 'Resource: Coin, Rep + goal, Hype, Safety, Strikes'),
         (2, 915, 12, 152, 80, 'Jam malam, hari, 7 titik minggu'),
         (3, 1452, 8, 140, 50, 'AI view, musik, Help'),
         (4, 1338, 76, 250, 470, 'Monitor: Bar line, Goals, Shelves'),
         (5, 12, 716, 290, 98, 'Ticker kejadian'),
         (6, 545, 826, 512, 76, 'Zone bar: tempat CEO + efek'),
         (7, 357, 900, 886, 88, 'Dock: speed, CEO Call, DJ, pulse, DROP, takings'),
         (8, 690, 570, 260, 250, 'Dunia 3D: bubble minuman, tag YOU, label zone')]
    o = f'<image href="{img_uri}" x="0" y="0" width="1600" height="1000"/>'
    for n, x, y, w, h, _ in C:
        o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="none" stroke="{ACC}" stroke-width="4"/>'
        cx, cy = (x + w - 4, y + 4) if n not in (7, 6) else (x + 4, y - 4)
        o += f'<circle cx="{cx}" cy="{cy}" r="22" fill="{ACC}"/>' + f'<text x="{cx}" y="{cy + 9}" font-size="26" font-weight="700" text-anchor="middle" fill="#fff">{n}</text>'
    return (f'<svg viewBox="0 0 1600 1000" width="100%" xmlns="http://www.w3.org/2000/svg" {FONT}>{o}</svg>', C)


def bars(title, labels, series, colors, goal=None, unit='', vmax=None, w=320, h=190, fmt=lambda v: str(v)):
    """Grouped bar chart. series = list of (name, [values or None])."""
    x0, y0, ch = 34, 34, h - 70
    allv = [v for _, vs in series for v in vs if v is not None] + ([goal] if goal else [])
    m = vmax or (max(allv) * 1.15 if allv else 1)
    gw = (w - x0 - 10) / len(labels)
    bw = min(22, (gw - 10) / len(series))
    o = t(4, 16, title, 10.5, 700, 'start')
    o += f'<line x1="{x0}" y1="{y0 + ch}" x2="{w - 6}" y2="{y0 + ch}" stroke="{INK}"/>'
    for i, lab in enumerate(labels):
        gx = x0 + i * gw + (gw - bw * len(series)) / 2
        for j, (name, vs) in enumerate(series):
            v = vs[i]
            x = gx + j * bw
            if v is None:
                o += t(x + bw / 2, y0 + ch - 4, 'n/a', 7.5, fill=MUTE)
                continue
            hh = ch * v / m
            o += f'<rect x="{x + 1}" y="{y0 + ch - hh}" width="{bw - 2}" height="{hh}" fill="{colors[j]}"/>'
            o += t(x + bw / 2, y0 + ch - hh - 3, fmt(v), 7.5, 600)
        o += t(x0 + i * gw + gw / 2, y0 + ch + 13, lab, 8.5, 600)
    if goal:
        gy = y0 + ch - ch * goal / m
        o += f'<line x1="{x0}" y1="{gy}" x2="{w - 6}" y2="{gy}" stroke="{ACC}" stroke-dasharray="4 3" stroke-width="1.3"/>' + t(w - 8, gy - 3, f'goal {goal}', 8, 700, 'end', fill=ACC)
    if len(series) > 1:
        for j, (name, _) in enumerate(series):
            lx = x0 + j * 90
            o += f'<rect x="{lx}" y="{h - 16}" width="10" height="10" fill="{colors[j]}"/>' + t(lx + 14, h - 7, name, 8.5, 400, 'start')
    return _svg(w, h, o)
