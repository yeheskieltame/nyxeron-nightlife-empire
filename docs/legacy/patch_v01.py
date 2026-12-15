import re
p = '/home/claude/gdd.html'
s = open(p, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    assert old in s, "MISSING: " + old[:70]
    s = s.replace(old, new) if count == 0 else s.replace(old, new, count)

# renumber later sections first
for a, b in [('20. Revision', '22. Revision'), ('19. Status TBD', '21. Status TBD'),
             ('18. Keputusan', '20. Keputusan'), ('17. Detailed Level', '19. Detailed Level'),
             ('16. Narrative', '18. Narrative')]:
    rep(a, b)

# name
rep('NOCTERA', 'NYXERON', 0)
rep('Bar &amp; Nightclub Tycoon', 'Nightlife Empire', 0)
rep('<p class="muted" style="margin-top:8px;">Business simulation. Pemain berperan sebagai CEO yang membangun bar kecil yang hampir bangkrut menjadi nightclub nomor satu di kota.</p>',
    '<p class="muted" style="margin-top:8px;">Business simulation. Pemain berperan sebagai CEO yang memulai dari booth minuman eceran hingga memiliki venue premium. Dilengkapi layer ekonomi Web3 opsional di Monad (token $NYX).</p><p class="muted">nyxeron.xyz</p>')

# section 1
rep('<tr><td>High concept</td>',
    '<tr><td>Makna nama</td><td>Dari <i>Nyx</i>, dewi malam dalam mitologi Yunani. Token ekonomi: <b>$NYX</b>. Domain: nyxeron.xyz</td></tr>\n  <tr><td>High concept</td>')
rep('“Jalankan nightclub dari balik meja CEO: siang kamu merencanakan, malam kamu bertahan.”',
    '“Dari segelas minuman eceran sampai venue premium: siang kamu merencanakan, malam kamu bertahan.”')

# objective
rep('Menaikkan <b>Club Tier</b> dari Tier 1 (Local Bar) ke Tier 3 (City Icon) dalam 30 hari in-game tanpa bangkrut atau kehilangan izin.',
    'Membangun bisnis dari <b>Level 1 (Drink Booth)</b> hingga <b>Level 5 (Premium Venue)</b> dalam 60 hari in-game tanpa bangkrut atau kehilangan izin.')
rep('<tr><td><b>Resources</b></td><td>Cash, Stock',
    '<tr><td><b>Resources</b></td><td>Coin (mata uang in-game), Stock')

# tech specs: web3 row
rep('<tr><td>Save system</td>',
    '<tr><td>Web3 layer <span class="tag">OPSIONAL</span></td><td>Monad (EVM, Solidity): token ERC-20 $NYX + venue NFT ERC-721. Wallet login opsional; game tetap bisa dimainkan tanpa wallet. SDK Unity-EVM: TBD.</td></tr>\n  <tr><td>Save system</td>')

# gameplay outline
rep('<b>Career Mode</b> (30 hari, target Tier 3)', '<b>Career Mode</b> (60 hari, target Level 5)')
rep('Mencapai Club Tier 3: Reputation ≥ 80 <b>dan</b> total aset ≥ Rp 500 juta sebelum atau pada Day 30.',
    'Mencapai <b>Level 5 (Premium Venue)</b> dengan Reputation ≥ 80 sebelum atau pada Day 60.')
rep('Pemain mewarisi “The Basement”, bar kecil yang hampir bangkrut di kota fiksi Veltra City.',
    'Pemain datang ke kota fiksi Veltra City hanya dengan modal 10.000 Coin dan sebuah booth minuman, lalu membangun kerajaan nightlife.')

# key features
kf_old = s[s.index('<h2>7. Key Features</h2>'):s.index('<!-- 8 -->')]
kf_new = '''<h2>7. Key Features</h2>
<table>
  <tr><th style="width:28%">Fitur</th><th>Kenapa menarik / membedakan</th></tr>
  <tr><td><b>Empire Progression 5 Level</b></td><td>Mulai dari booth minuman eceran per gelas, lalu kedai, bar, nightclub, hingga premium venue. Setiap level membuka sistem baru, jadi kompleksitas naik bertahap. Terinspirasi segmentasi grup nightlife nyata (budget, mid, premium).</td></tr>
  <tr><td><b>Dual Phase Day/Night</b></td><td>Siang tenang dan strategis, malam tegang dan reaktif. Keputusan siang langsung terasa akibatnya di malam hari.</td></tr>
  <tr><td><b>Talent, Crowd &amp; Channel Strategy</b></td><td>DJ/performer punya genre dan fanbase; channel promo (Instagram, TikTok, X, poster, influencer) menjangkau segmen berbeda. Kecocokan menentukan kepuasan, bukan sekadar mahal.</td></tr>
  <tr><td><b>Realistic Legal &amp; Tax Risk</b></td><td>Pajak hiburan, jenis izin minol (bawa pulang vs minum di tempat), inspeksi, dan promo kontroversial yang bisa berujung penutupan, diadaptasi dari kasus industri nyata.</td></tr>
  <tr><td><b>Web3 Ownership di Monad (opsional)</b></td><td>Venue premium bisa di-mint sebagai NFT, prestasi memberi token $NYX, dan pemain bisa membeli time-saver/kosmetik dengan crypto tanpa pay-to-win.</td></tr>
</table>

'''
s = s.replace(kf_old, kf_new)

# design guidelines
rep('<tr><td>Scope (semester)</td><td>1 venue, 1 kota, 30 hari, ±8 DJ, ±6 performer, 5 channel promo, 3 jenis izin, 6 jenis minuman.</td></tr>',
    '<tr><td>Scope (semester)</td><td>1 kota, 5 level venue (prototype fokus Level 1 dan Level 4), ±8 DJ, ±6 performer, 5 channel promo, 4 jenis izin, 6 jenis minuman. Web3 hanya didesain di GDD, belum wajib di prototype UTS.</td></tr>\n  <tr><td>Anti pay-to-win</td><td>Uang/crypto tidak bisa membeli Level atau Reputation. Yang bisa dibeli hanya time-saver dan kosmetik. Venue NFT tidak bisa hangus saat bangkrut (hanya tutup sementara).</td></tr>')
rep('Game menampilkan konsekuensi konsumsi berlebih (keributan, reputasi) dan kewajiban cek usia.',
    'Game menampilkan konsekuensi konsumsi berlebih (keributan, reputasi) dan kewajiban cek usia. Tidak ada gacha berbayar.')

# definitions
rep('<tr><td>Win condition</td><td>Reputation ≥ 80 dan total aset ≥ Rp 500 juta paling lambat Day 30.</td></tr>',
    '<tr><td>Win condition</td><td>Mencapai Level 5 dan Reputation ≥ 80 paling lambat Day 60.</td></tr>')
rep('Cash &lt; 0 selama 3 hari berturut-turut, ATAU', 'Coin &lt; 0 selama 3 hari berturut-turut, ATAU')
rep('Day 30 selesai tanpa mencapai win condition', 'Day 60 selesai tanpa mencapai win condition')
rep('<td>Tier 1 Local Bar (Rep 0–39) → Tier 2 Hot Spot (Rep 40–79, unlock VIP Lounge &amp; DJ tier B) → Tier 3 City Icon (Rep ≥ 80, unlock DJ tier A &amp; festival event). Transisi fase',
    '<td>5 level bisnis (lihat 9.4): Drink Booth → Kedai Minuman → Bar &amp; Live Music → Nightclub → Premium Venue. Naik level butuh Coin <b>dan</b> Reputation. Transisi fase')
rep('Cash ≥ fee DAN Tier klub ≥ tier DJ', 'Coin ≥ fee DAN Level venue ≥ syarat DJ')
rep('<td>Rep ≥ 80 DAN aset ≥ Rp 500 jt</td>', '<td>Level = 5 DAN Rep ≥ 80</td>')

# extra rules
rep('''  <tr><td>R14</td>''', '''  <tr><td>R15</td><td>Night Report dihitung</td><td>—</td><td>Pajak hiburan 40% × pendapatan (cover + table + bar) dipotong otomatis</td></tr>
  <tr><td>R16</td><td>Inspeksi terjadi</td><td>Tamu minum di tempat TAPI izin minol hanya “bawa pulang”</td><td>Pelanggaran +1, denda, venue disegel 1 malam</td></tr>
  <tr><td>R17</td><td>Pemain pasang promo “kontroversial”</td><td>—</td><td>Hype +30, tetapi 25% peluang viral negatif → Rep −20 dan inspeksi pasti datang</td></tr>
  <tr><td>R18</td><td>Pemain klik Upgrade Level</td><td>Coin ≥ biaya level DAN Rep ≥ syarat</td><td>Level naik, venue baru terbuka, sistem baru ter-unlock</td></tr>
  <tr><td>R19</td><td>Pemain memakai $NYX untuk time-saver</td><td>Wallet terhubung DAN saldo cukup</td><td>Efek instan (mis. restock tanpa lead time); 30% token di-burn</td></tr>
  <tr><td>R14</td>''')
rep('<tr><td>R12, R13</td><td>Daily upkeep, action point, bankruptcy timer</td><td>Economy System</td></tr>',
    '<tr><td>R12, R13, R15</td><td>Daily upkeep, action point, bankruptcy timer, pajak hiburan</td><td>Economy System</td></tr>\n  <tr><td>R16, R17</td><td>Jenis izin minol, risiko promo kontroversial</td><td>Legal/Permit + Marketing System</td></tr>\n  <tr><td>R18</td><td>Level cost, reputation gate, system unlock</td><td>Progression System</td></tr>\n  <tr><td>R19</td><td>Token spend, burn rate, wallet check</td><td>Token Economy (Web3)</td></tr>')

# progression table after the action-flow box (before flowchart)
prog = '''
<h3>9.4 Progression Level (Empire Ladder)</h3>
<table>
  <tr><th style="width:8%">Lv</th><th style="width:20%">Bisnis</th><th style="width:18%">Syarat naik</th><th>Sistem yang ter-unlock</th><th style="width:22%">Sumber pendapatan</th></tr>
  <tr><td>1</td><td>Drink Booth</td><td>Modal awal 10.000 Coin</td><td>Stok dasar, harga jual, 1 channel promo (poster)</td><td>Minuman eceran per gelas</td></tr>
  <tr><td>2</td><td>Kedai Minuman</td><td>50.000 Coin + Rep 20</td><td>Staf, supplier, izin minol bawa pulang</td><td>Per gelas + botol take-away</td></tr>
  <tr><td>3</td><td>Bar &amp; Live Music</td><td>250.000 Coin + Rep 40</td><td>Band lokal, izin minum di tempat, open table</td><td>Bar + open table (minimum spend)</td></tr>
  <tr><td>4</td><td>Nightclub</td><td>1.000.000 Coin + Rep 60</td><td>DJ, security, fase malam penuh, izin keramaian</td><td>Cover charge + bar + table</td></tr>
  <tr><td>5</td><td>Premium Venue</td><td>5.000.000 Coin + Rep 75</td><td>VIP Lounge, bottle service, festival, DJ legendary</td><td>Bottle service premium + event</td></tr>
</table>
<p class="muted">Desain ini membuat sistem diperkenalkan bertahap: Level 1 hanya mengajarkan stok dan harga, sedangkan security, izin keramaian, dan DJ baru muncul di Level 4.</p>
'''
rep('<!-- 10 Flowchart -->', prog + '\n<!-- 10 Flowchart -->')

rep('<td>Rule R13/R14 terpenuhi atau Day 30 selesai</td>', '<td>Rule R13/R14 terpenuhi atau Day 60 selesai</td>')
rep('<tr><td>Cash</td><td>Rp 50 jt</td>', '<tr><td>Coin</td><td>10.000 (Level 1)</td>')
rep('bar Cash berkedip merah', 'saldo Coin berkedip merah')
rep('<tr><td>Unlock (Tier)</td><td>Tier 2 &amp; Tier 3</td><td>VIP Lounge, DJ tier B/A, event festival, supplier premium</td></tr>',
    '<tr><td>Unlock (Level)</td><td>Level 2–5</td><td>Venue baru, staf, DJ, VIP Lounge, festival, supplier premium</td></tr>\n  <tr><td>$NYX (opsional)</td><td>Achievement mingguan, leaderboard, event musiman</td><td>Kosmetik, mint venue NFT, time-saver</td></tr>')
rep('<tr><td>Revenue (Cash)</td>', '<tr><td>Revenue (Coin)</td>')

# HUD & wireframe currency
rep('Cash Rp 38.200.000', 'Coin 382.400')
rep('Revenue malam ini: Rp 14,6 jt', 'Revenue malam ini: 14.600 Coin')
rep('Fanbase 70 · Rp 6 jt', 'Fanbase 70 · 6.000 Coin')
rep('Fanbase 55 · Rp 4 jt', 'Fanbase 55 · 4.000 Coin')
rep('Butuh Tier 2', 'Butuh Level 5')
for a, b in [('Rp 1,5 jt ', '1.500 C  '), ('Rp 2 jt   ', '2.000 C  '), ('Rp 0,8 jt ', '800 C    '),
             ('Rp 0,5 jt ', '500 C    '), ('Rp 5 jt   ', '5.000 C  ')]:
    rep(a, b)
rep('Total Rp 3,5 jt', 'Total 3.500 Coin')
rep('Angka “+Rp” kecil', 'Angka “+Coin” kecil')
rep('(“Cash kurang Rp 1,2 jt”)', '(“Coin kurang 1.200”)')
rep('🔒 unlock Tier 2', '🔒 unlock Level 5')
rep('Revenue premium setelah Tier 2', 'Revenue premium (bottle service) setelah Level 5')

# level design
rep('Representative level: <b>The Basement – Week 1</b>.',
    'Representative level: <b>Level 4 Nightclub “The Basement” – minggu pertama setelah pemain naik ke Level 4</b> (level pertama di mana semua sistem aktif).')
rep('Goal: Rep ≥ 40 → buka Tier 2', 'Goal: Rep ≥ 60 dan tanpa pelanggaran → progres menuju Level 5')
rep('DRAFT: pemain mewarisi “The Basement” dari paman yang berutang; harus membuktikan klub bisa bertahan dalam 30 hari.',
    'DRAFT: pendatang baru di Veltra City memulai dari booth minuman dan bersaing dengan grup nightlife besar untuk menjadi pemilik venue paling ikonik di kota.')

# new sections before narrative
new = '''
<!-- BUSINESS & WEB3 -->
<h2 class="pb">16. Referensi Bisnis Nyata <span class="tag">RISET</span></h2>
<p>Ekonomi NYXERON diadaptasi dari cara kerja industri nightlife di Indonesia agar keputusan di game terasa masuk akal.</p>
<table>
  <tr><th style="width:26%">Temuan riset</th><th>Diterapkan di game sebagai</th></tr>
  <tr><td>Grup nightlife besar punya banyak brand dengan kelas berbeda (budget self-service, mid-market, premium bottle service)</td><td>5 level venue dengan konsep, harga, dan crowd berbeda</td></tr>
  <tr><td>Sumber pendapatan: minuman per gelas/botol, open table dengan minimum spend, cover charge, event besar</td><td>3 revenue stream (bar, table, cover) + event, dibuka bertahap per level</td></tr>
  <tr><td>Harga bergantung pada kelas venue dan hari (weekday/weekend/event)</td><td>Pengaturan harga per level; Rabu, Jumat, Sabtu bonus jumlah tamu</td></tr>
  <tr><td>Pajak hiburan untuk diskotek/klub/bar 40–75% (UU HKPD), Jakarta 40%</td><td>Rule R15, pajak 40% dipotong di Night Report</td></tr>
  <tr><td>Kasus pencabutan izin 2022: promo kontroversial dan izin minol yang tidak sesuai (bawa pulang vs minum di tempat)</td><td>Rule R16 dan R17</td></tr>
  <tr><td>Ekspansi didahului riset pasar dan kompetitor</td><td>Sistem klub rival &amp; laporan pasar sebelum upgrade (DRAFT)</td></tr>
</table>

<h2>17. Economy &amp; Web3 Integration (Monad) <span class="tag">OPSIONAL</span></h2>
<p>Ekonomi memakai <b>dua mata uang</b> agar inflasi terkendali: Coin untuk operasional harian, $NYX untuk kepemilikan dan percepatan. Core game tetap lengkap tanpa wallet.</p>
<table>
  <tr><th style="width:20%">Aspek</th><th>Coin (off-chain)</th><th>$NYX (on-chain, Monad)</th></tr>
  <tr><td>Cara didapat</td><td>Hasil jualan di game</td><td>Achievement, leaderboard mingguan, event musiman (reward pool terbatas); beli dengan crypto</td></tr>
  <tr><td>Dipakai untuk</td><td>Stok, gaji, fee DJ, izin, pajak, upgrade level</td><td>Mint venue NFT, kosmetik, DJ legendary, time-saver</td></tr>
  <tr><td>Bisa ditarik keluar?</td><td>Tidak</td><td>Ya (ERC-20)</td></tr>
  <tr><td>Sink</td><td>Pajak 40%, gaji, sewa, denda, upgrade</td><td>Burn 30% per pemakaian, fee marketplace 5%</td></tr>
</table>

<div class="fig">
<svg viewBox="0 0 660 300" width="100%" xmlns="http://www.w3.org/2000/svg" font-family="DejaVu Sans" font-size="10">
  <defs><marker id="t" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#111"/></marker></defs>
  <rect x="5" y="20" width="310" height="130" rx="6" fill="#f6f6f6" stroke="#999" stroke-dasharray="5 4"/>
  <text x="15" y="36" font-size="9" fill="#555">OFF-CHAIN (game server)</text>
  <rect x="335" y="20" width="320" height="270" rx="6" fill="#f6f6f6" stroke="#999" stroke-dasharray="5 4"/>
  <text x="345" y="36" font-size="9" fill="#555">ON-CHAIN (Monad)</text>
  <g stroke="#111" stroke-width="1.3" fill="#fff">
    <rect x="20" y="50" width="110" height="36" rx="4"/>
    <rect x="190" y="50" width="110" height="36" rx="4" fill="#111"/>
    <rect x="190" y="105" width="110" height="36" rx="4"/>
    <rect x="20" y="105" width="110" height="36" rx="4"/>
    <rect x="360" y="50" width="120" height="36" rx="4" fill="#111"/>
    <rect x="520" y="50" width="120" height="36" rx="4"/>
    <rect x="360" y="130" width="120" height="36" rx="4"/>
    <rect x="520" y="130" width="120" height="36" rx="4"/>
    <rect x="360" y="220" width="120" height="36" rx="4"/>
    <rect x="520" y="220" width="120" height="36" rx="4"/>
    <rect x="20" y="220" width="130" height="36" rx="4"/>
  </g>
  <g text-anchor="middle">
    <text x="75" y="72">Gameplay</text>
    <text x="245" y="72" fill="#fff" font-weight="bold">Coin</text>
    <text x="245" y="121" font-size="9">Sink: pajak, gaji,</text><text x="245" y="133" font-size="9">izin, upgrade</text>
    <text x="75" y="121" font-size="9">Achievement /</text><text x="75" y="133" font-size="9">Leaderboard</text>
    <text x="420" y="72" fill="#fff" font-weight="bold">$NYX</text>
    <text x="580" y="66" font-size="9">Crypto (MON/USDC)</text><text x="580" y="78" font-size="9">via swap</text>
    <text x="420" y="146" font-size="9">Venue NFT /</text><text x="420" y="158" font-size="9">Kosmetik / Time-saver</text>
    <text x="580" y="146" font-size="9">Marketplace NFT</text><text x="580" y="158" font-size="9">fee 5%</text>
    <text x="420" y="242">Burn 30%</text>
    <text x="580" y="236" font-size="9">Treasury</text><text x="580" y="248" font-size="9">(platform)</text>
    <text x="85" y="236" font-size="9">Reward pool</text><text x="85" y="248" font-size="9">(terbatas / season)</text>
  </g>
  <g stroke="#111" stroke-width="1.2" fill="none">
    <line x1="130" y1="68" x2="188" y2="68" marker-end="url(#t)"/>
    <line x1="245" y1="86" x2="245" y2="103" marker-end="url(#t)"/>
    <line x1="75" y1="86" x2="75" y2="103" marker-end="url(#t)"/>
    <path d="M130,123 L160,123 L160,170 L380,170 L380,88" marker-end="url(#t)"/>
    <line x1="520" y1="68" x2="482" y2="68" marker-end="url(#t)"/>
    <line x1="420" y1="86" x2="420" y2="128" marker-end="url(#t)"/>
    <line x1="420" y1="166" x2="420" y2="218" marker-end="url(#t)"/>
    <line x1="480" y1="148" x2="518" y2="148" marker-end="url(#t)"/>
    <line x1="580" y1="166" x2="580" y2="218" marker-end="url(#t)"/>
    <path d="M470,166 L540,218" marker-end="url(#t)"/>
    <path d="M520,250 L480,275 L160,275 L130,258" marker-end="url(#t)"/>
  </g>
  <g font-size="8" fill="#333">
    <text x="135" y="62">jualan</text>
    <text x="165" y="165">klaim reward</text>
    <text x="428" y="110">spend</text>
    <text x="428" y="200">30%</text>
    <text x="495" y="200">50%</text>
    <text x="280" y="290">20% treasury → reward pool season berikutnya</text>
  </g>
</svg>
<div class="cap">Gambar 9. Token flow: Coin berputar di dalam game, $NYX masuk dari reward terbatas atau pembelian crypto, keluar lewat burn, treasury, dan reward pool</div>
</div>

<h3>17.1 Pendapatan Platform</h3>
<ul>
  <li>Penjualan $NYX primer (pemain yang ingin mempercepat).</li>
  <li>Fee 5% dari jual-beli venue NFT dan item kosmetik di marketplace.</li>
  <li>Season pass (kosmetik dan misi tambahan).</li>
  <li>Sponsorship brand minuman/DJ sebagai konten in-game (DRAFT).</li>
</ul>
<h3>17.2 Batasan Desain Ekonomi</h3>
<ul>
  <li>Level dan Reputation tidak bisa dibeli, hanya bisa dicapai dengan bermain (anti pay-to-win).</li>
  <li>Reward $NYX dari gameplay dibatasi per season agar tidak inflasi.</li>
  <li>Venue NFT tidak hangus saat bangkrut, hanya ditutup sampai pemain pulih.</li>
  <li>Tidak ada gacha atau loot box berbayar. Kepatuhan regulasi aset kripto di Indonesia dikaji sebelum rilis (TBD).</li>
</ul>

'''
rep('<!-- 16 -->', new + '<!-- 16 -->')

# roadmap/validate additions
rep('<li>Apakah sistem izin cukup jelas untuk pemain awam?</li>',
    '<li>Apakah sistem izin cukup jelas untuk pemain awam?</li>\n  <li>Biaya naik level (50K → 5M Coin) terlalu cepat atau lambat?</li>\n  <li>Apakah layer Web3 menambah motivasi tanpa mengganggu pemain non-crypto?</li>')

open(p, 'w', encoding='utf-8').write(s)
print('ok')
