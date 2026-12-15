"""Merge dist/gdd_v1.pdf + dist/deck.pdf -> dist/UTS_DesainGame_KelompokEmpuy_Nyxeron.pdf"""
import os
from pypdf import PdfWriter
D = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist')
w = PdfWriter()
for f in ['gdd_v1.pdf', 'deck.pdf']: w.append(os.path.join(D, f))
w.add_metadata({'/Title': 'UTS Desain Game - Kelompok Empuy - NYXERON (GDD v1.0 + Slide Deck)', '/Author': 'Kelompok Empuy'})
w.write(os.path.join(D, 'UTS_DesainGame_KelompokEmpuy_Nyxeron.pdf'))
print('merged')
