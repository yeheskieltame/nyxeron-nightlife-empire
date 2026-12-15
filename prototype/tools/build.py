"""Inline src/sim.js into src/app.html -> prototype/index.html (single self-contained file)."""
import os
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app = open(os.path.join(P, 'src/app.html')).read()
sim = open(os.path.join(P, 'src/sim.js')).read()
open(os.path.join(P, 'index.html'), 'w').write(app.replace('/*__SIM__*/', sim))
print('built prototype/index.html')
