"""NYXERON: build nightclub furniture -> public/models/furniture.glb

Run:  Blender -b --factory-startup -P game/tools/blender/build_furniture.py

Each piece is a separate top-level object at the world origin: origin on the floor, centred on
its footprint, guest/front side facing Blender -Y (glTF +Z). Exceptions noted per piece.
All textures are generated here with numpy (tileable spectral noise) and packed in the GLB.
"""
import sys
import os
import math
import random
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyx_common import (reset_scene, make_mat, make_image, spectral_noise, height_to_normal, MB,
                        bevel_box, soft_box, lathe, tube, cylinder, sphere, prism_x, plate_holes,
                        finish_hard, tri_count, bbox, export_glb, MODELS)

V = Vector
TAU = 2 * math.pi


# ======================================================================= textures
def tex_marble(n=512):
    base = spectral_noise(n, 1.7, seed=11)
    warp = spectral_noise(n, 2.0, seed=12)
    y, x = np.mgrid[0:n, 0:n] / n
    phase = TAU * (2 * x + 1 * y) + 7.0 * warp + 2.0 * base
    veins = (1 - np.abs(np.sin(phase))) ** 14
    fine = (1 - np.abs(np.sin(TAU * (5 * x - 3 * y) + 9.0 * spectral_noise(n, 1.6, seed=13)))) ** 30
    v = np.clip(veins + 0.45 * fine, 0, 1)
    dark = np.array([0.055, 0.052, 0.06])
    mid = np.array([0.11, 0.105, 0.115])
    vein = np.array([0.80, 0.74, 0.62])
    col = dark + (mid - dark) * base[..., None] ** 2
    col = col + (vein - col) * v[..., None]
    rough = 0.12 + 0.12 * base + 0.1 * v
    return col, rough


def tex_wood(n=512):
    streak = spectral_noise(n, 1.2, seed=21, aniso=(1.0, 14.0))  # stretched along Y (vertical grain)
    warp = spectral_noise(n, 1.8, seed=22)
    y, x = np.mgrid[0:n, 0:n] / n
    rings = 0.5 + 0.5 * np.sin(TAU * (9 * x) + 5.0 * warp + 3.0 * streak)
    a = np.array([0.075, 0.042, 0.026])
    b = np.array([0.17, 0.10, 0.06])
    col = a + (b - a) * (rings ** 2)[..., None]
    col *= (0.82 + 0.3 * streak)[..., None]
    return col


def tex_velvet(n=256):
    h = 0.7 * spectral_noise(n, 1.3, seed=31) + 0.3 * spectral_noise(n, 0.6, seed=32)
    return height_to_normal(h, 4.0), 0.75 + 0.2 * h


def tex_leather(n=256):
    a = spectral_noise(n, 0.9, seed=41)
    ridges = 1 - np.abs(2 * a - 1)
    h = 0.6 * ridges ** 3 + 0.4 * spectral_noise(n, 1.4, seed=42)
    return height_to_normal(h, 5.0)


def tex_grille(n=256):
    y, x = np.mgrid[0:n, 0:n]
    k = 16
    cx = (x % k) - k / 2 + 0.5
    cy = ((y + (x // k % 2) * k // 2) % k) - k / 2 + 0.5
    d = np.sqrt(cx ** 2 + cy ** 2)
    hole = np.clip((5.0 - d) / 1.2, 0, 1)
    col = np.stack([0.16 - 0.15 * hole] * 3, axis=-1)
    hgt = 1 - hole
    return col, height_to_normal(hgt, 3.0)


def tex_leaf(n=256):
    y, x = np.mgrid[0:n, 0:n] / n  # u across (x), v along (y)
    mid = np.exp(-((x - 0.5) / 0.018) ** 2)
    side = np.exp(-((np.abs(np.sin(TAU * 5 * (y - np.abs(x - 0.5) * 0.9))) - 0.0) / 0.12) ** 2) * (np.abs(x - 0.5) < 0.47)
    noise = spectral_noise(n, 1.5, seed=51)
    g0 = np.array([0.05, 0.16, 0.05])
    g1 = np.array([0.12, 0.30, 0.08])
    col = g0 + (g1 - g0) * (0.4 + 0.6 * noise)[..., None]
    col = col + (np.array([0.45, 0.55, 0.25]) - col) * (0.8 * mid + 0.25 * side)[..., None]
    edge = np.clip((np.abs(x - 0.5) - 0.42) / 0.08, 0, 1)
    col = col * (1 - 0.35 * edge)[..., None]
    return col


def tex_rug(w=512, h=352):
    y, x = np.mgrid[0:h, 0:w].astype(float)
    u, v = x / w, y / h
    # distances from the edge in rug metres (3 x 2)
    dx = np.minimum(u, 1 - u) * 3.0
    dy = np.minimum(v, 1 - v) * 2.0
    de = np.minimum(dx, dy)
    plum = np.array([0.16, 0.05, 0.13])
    deep = np.array([0.08, 0.025, 0.07])
    gold = np.array([0.78, 0.60, 0.30])
    teal = np.array([0.05, 0.30, 0.30])
    noise = spectral_noise(w, 1.2, seed=61, m=h)
    col = deep + (plum - deep) * noise[..., None] * 0.8
    band = lambda a, b: ((de > a) & (de < b)).astype(float)[..., None]
    col = col * (1 - band(0.0, 0.08)) + deep * band(0.0, 0.08)
    col = col * (1 - band(0.10, 0.13)) + gold * band(0.10, 0.13)
    col = col * (1 - band(0.13, 0.22)) + teal * band(0.13, 0.22)
    col = col * (1 - band(0.22, 0.245)) + gold * band(0.22, 0.245)
    # field: diamond lattice in metres
    X, Y = (u - 0.5) * 3.0, (v - 0.5) * 2.0
    lat = np.abs(((X + Y) / 0.25) % 1 - 0.5) < 0.04
    lat |= np.abs(((X - Y) / 0.25) % 1 - 0.5) < 0.04
    field = (de > 0.30)
    col = np.where((lat & field)[..., None], col * 0.4 + gold * 0.6, col)
    # central medallion: concentric diamonds
    dd = np.abs(X) / 1.0 + np.abs(Y) / 0.65
    for r0, c in ((0.55, gold), (0.48, teal), (0.30, gold), (0.18, plum * 1.6)):
        ring = (np.abs(dd - r0) < 0.025)
        col = np.where(ring[..., None], c, col)
    inner = dd < 0.16
    col = np.where(inner[..., None], gold * 0.9, col)
    pile = spectral_noise(256, 0.5, seed=62)
    return np.clip(col * (0.9 + 0.2 * noise[..., None]), 0, 1), height_to_normal(pile, 2.0)


def build_materials():
    mc, mr = tex_marble()
    marble_c = make_image('marble_color', mc)
    marble_r = make_image('marble_rough', mr, non_color=True)
    wood_c = make_image('wood_color', tex_wood())
    vn, vr = tex_velvet()
    velvet_n = make_image('velvet_normal', vn, non_color=True)
    velvet_r = make_image('velvet_rough', vr, non_color=True)
    leather_n = make_image('leather_normal', tex_leather(), non_color=True)
    gc, gn = tex_grille()
    grille_c = make_image('grille_color', gc)
    grille_n = make_image('grille_normal', gn, non_color=True)
    leaf_c = make_image('leaf_color', tex_leaf())
    rc, rn = tex_rug()
    rug_c = make_image('rug_color', rc)
    rug_n = make_image('rug_normal', rn, non_color=True)
    M = {}

    def add(name, **kw):
        M[name] = make_mat(name, **kw)
    add('SofaFabric', color='#7a1f4a', rough=0.85, normal_tex=velvet_n, rough_tex=velvet_r, normal_strength=0.6)
    add('LegMetal', color='#1b1a1f', rough=0.35, metal=1.0)
    add('Marble', color='#ffffff', rough=0.2, base_tex=marble_c, rough_tex=marble_r)
    add('Brass', color='#c9a04a', rough=0.25, metal=1.0)
    add('Chrome', color='#e8e8f0', rough=0.07, metal=1.0)
    add('Glass', color='#e8f2ff', rough=0.04, alpha=0.22)
    add('Candle', color='#ffb347', rough=0.5, emission='#ffb347', strength=3.0)
    add('Wood', color='#ffffff', rough=0.45, base_tex=wood_c)
    add('LedStrip', color='#ffffff', rough=0.4, emission='#ffffff', strength=4.0)
    add('Black', color='#0e0d12', rough=0.55)
    add('Mirror', color='#d0d0d8', rough=0.04, metal=1.0)
    add('Backlight', color='#ffb85c', rough=0.5, emission='#ffb85c', strength=2.0)
    for n, c, a in (('GlassAmber', '#b8661c', 0.6), ('GlassClear', '#dfe8ee', 0.35), ('GlassGreen', '#2f6e34', 0.6),
                    ('GlassRed', '#9e1b22', 0.65), ('GlassBlue', '#1f4fa8', 0.6)):
        add(n, color=c, rough=0.05, alpha=a)
    add('BottleCap', color='#b08a3c', rough=0.3, metal=1.0)
    add('LabelCream', color='#e9dcc0', rough=0.6)
    add('LabelBlack', color='#141216', rough=0.5)
    add('LabelRed', color='#8a1620', rough=0.5)
    add('StoolSeat', color='#1d1a26', rough=0.45, normal_tex=leather_n, normal_strength=0.5)
    add('DeckBody', color='#17171b', rough=0.5)
    add('DeckMetal', color='#9a9aa4', rough=0.3, metal=1.0)
    add('Screen', color='#4aa8ff', rough=0.3, emission='#4aa8ff', strength=1.6)
    add('BoothLED', color='#ffffff', rough=0.4, emission='#ffffff', strength=3.0)
    add('BoothPanel', color='#0b0a0e', rough=0.35)
    add('SpeakerBox', color='#121115', rough=0.75, normal_tex=leather_n, normal_strength=0.3)
    add('Cone', color='#161618', rough=0.85)
    add('DustCap', color='#26262a', rough=0.35)
    add('Grille', color='#ffffff', rough=0.45, metal=0.6, base_tex=grille_c, normal_tex=grille_n)
    add('Ceramic', color='#e6e0d4', rough=0.22)
    add('Soil', color='#2a1d14', rough=0.95)
    add('Bark', color='#4a3527', rough=0.8)
    add('Leaf', color='#ffffff', rough=0.45, base_tex=leaf_c, double=True)
    add('Rope', color='#a3102e', rough=0.8, normal_tex=velvet_n, normal_strength=0.8)
    add('DoorLeather', color='#1c1a22', rough=0.5, normal_tex=leather_n, normal_strength=0.5)
    add('DoorSign', color='#ffffff', rough=0.4, emission='#ffffff', strength=2.5)
    add('Aluminium', color='#c4c8ce', rough=0.32, metal=1.0)
    add('FixtureBody', color='#141417', rough=0.45, metal=0.3)
    add('HeadLens', color='#ffffff', rough=0.1, emission='#ffffff', strength=3.0)
    add('LampGlow', color='#ffe4a8', rough=0.3, emission='#ffe4a8', strength=3.0)
    add('Rug', color='#ffffff', rough=0.95, base_tex=rug_c, normal_tex=rug_n, normal_strength=0.6)
    return M


MATS = {}


def make(name, mb, weighted=True, angle=40):
    ob = mb.to_object(name, MATS)
    finish_hard(ob, angle=angle, weighted=weighted)
    return ob


def Tm(x=0, y=0, z=0):
    return Matrix.Translation((x, y, z))


def xf(bm, M):
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    bm.normal_update()
    return bm


# ======================================================================= pieces
def build_sofa(name='Sofa', W=2.2, seats=3):
    mb = MB()
    D, H = 0.95, 0.85
    leg_h = 0.10
    base_top = 0.30
    # plinth
    mb.merge(bevel_box((W - 0.02, D - 0.04, base_top - leg_h), (0, 0.0, (leg_h + base_top) / 2), 0.025, 3),
             'SofaFabric', uv_scale=2.0)
    # tufted back (full width)
    bd = 0.36  # deep tufted back: leaves a 0.59 m seat so a seated character's knees sit at the front edge
    back_c = (0, D / 2 - bd / 2, (base_top + H) / 2)
    ncol = 12 if seats > 1 else 6
    bm, dimples = soft_box((W, bd, H - base_top), back_c, r=0.06, inner=(ncol, 1, 6), puff_top=0.012,
                           puff_front=0.025, tuft_depth=0.03, n_round=2)
    mb.merge(bm, 'SofaFabric', uv_scale=2.0)
    for p in dimples:
        mb.merge(sphere(0.011, center=(p.x, p.y - 0.004, p.z), segs=5, rings=3, scale=(1, 0.6, 1)), 'SofaFabric')
    # arms
    aw, ah = 0.20, 0.36
    ad = D - bd + 0.02
    for sx in (1, -1):
        bm, _ = soft_box((aw, ad, ah), (sx * (W / 2 - aw / 2), -D / 2 + ad / 2, base_top + ah / 2 - 0.02), r=0.07,
                         inner=(1, 3, 1), puff_top=0.02)
        mb.merge(bm, 'SofaFabric', uv_scale=2.0)
    # seat cushions
    inner_w = W - 2 * aw
    cw = inner_w / seats
    cd = D - bd
    for i in range(seats):
        x = -inner_w / 2 + cw * (i + 0.5)
        bm, _ = soft_box((cw - 0.006, cd - 0.01, 0.15), (x, -D / 2 + cd / 2, base_top + 0.075), r=0.045,
                         inner=(2, 2, 1), puff_top=0.016, puff_front=0.01)
        mb.merge(bm, 'SofaFabric', uv_scale=2.0)
    # legs (tapered, dark metal)
    for sx in (1, -1):
        for sy in (1, -1):
            mb.merge(lathe([(0, 0), (0.017, 0), (0.019, 0.004), (0.024, leg_h), (0, leg_h)], 10,
                           Tm(sx * (W / 2 - 0.08), sy * (D / 2 - 0.08), 0)), 'LegMetal', uv_mode='keep')
    return make(name, mb)


def build_lounge_table():
    mb = MB()
    top = [(0, 0.468), (0.37, 0.468), (0.392, 0.472), (0.4, 0.482), (0.4, 0.49), (0.394, 0.498), (0.382, 0.5), (0, 0.5)]
    mb.merge(lathe(top, 48), 'Marble', uv_scale=1.0)
    base = [(0, 0), (0.21, 0), (0.212, 0.008), (0.2, 0.018), (0.09, 0.03), (0.045, 0.06), (0.036, 0.1),
            (0.036, 0.40), (0.05, 0.43), (0.13, 0.455), (0.14, 0.468), (0, 0.468)]
    mb.merge(lathe(base, 32), 'Brass', uv_mode='keep')
    # candle holder: glass tumbler + candle + flame
    g = [(0, 0.5), (0.036, 0.5), (0.038, 0.505), (0.038, 0.585), (0.034, 0.585), (0.034, 0.508), (0, 0.508)]
    mb.merge(lathe(g, 16, Tm(0.12, -0.08, 0)), 'Glass', uv_mode='keep')
    mb.merge(cylinder(0.025, 0.04, (0.12, -0.08, 0.528), 14), 'Candle', uv_mode='keep')
    mb.merge(sphere(1.0, (0.12, -0.08, 0.558), 8, 5, (0.006, 0.006, 0.012)), 'Candle', uv_mode='keep')
    return make('LoungeTable', mb)


def build_cocktail_table():
    mb = MB()
    top = [(0, 1.072), (0.28, 1.072), (0.296, 1.078), (0.3, 1.086), (0.296, 1.096), (0.284, 1.1), (0, 1.1)]
    mb.merge(lathe(top, 40), 'Marble', uv_scale=1.0)
    mb.merge(lathe([(0, 1.06), (0.09, 1.06), (0.1, 1.072), (0, 1.072)], 24), 'Chrome', uv_mode='keep')
    stem = [(0, 0), (0.24, 0), (0.242, 0.008), (0.23, 0.016), (0.08, 0.035), (0.045, 0.06), (0.032, 0.1),
            (0.032, 1.03), (0.045, 1.06), (0, 1.06)]
    mb.merge(lathe(stem, 32), 'Chrome', uv_mode='keep')
    # foot ring
    ring = [V((0.17 * math.cos(a), 0.17 * math.sin(a), 0.32)) for a in [TAU * i / 24 for i in range(24)]]
    mb.merge(tube(ring, 0.01, 6, closed=True), 'Chrome', uv_mode='keep')
    for k in range(3):
        a = TAU * k / 3
        mb.merge(tube([V((0.03 * math.cos(a), 0.03 * math.sin(a), 0.32)), V((0.165 * math.cos(a), 0.165 * math.sin(a), 0.32))],
                      0.007, 6), 'Chrome', uv_mode='keep')
    return make('CocktailTable', mb)


def build_bar_counter():
    mb = MB()
    x0, x1 = -0.5, 0.5
    # marble top with bullnose front edge, overhang to the guest side
    prof = [(-0.385, 1.012), (-0.39, 1.02), (-0.392, 1.031), (-0.389, 1.042), (-0.38, 1.05),
            (0.35, 1.05), (0.35, 1.012)]
    mb.merge(prism_x(prof, x0, x1), 'Marble', uv_scale=1.0)
    # carcass (black), inset
    mb.merge(prism_x([(-0.31, 0.0), (0.33, 0.0), (0.33, 1.012), (-0.31, 1.012)], x0, x1), 'Black', uv_scale=1.0)
    # fluted dark wood front: 20 flutes per metre -> tiles seamlessly
    pts = []
    nfl, per = 20, 6
    for i in range(nfl * per + 1):
        x = x0 + (x1 - x0) * i / (nfl * per)
        ph = (i % per) / per
        pts.append((x, -0.328 - 0.012 * math.sin(math.pi * ph)))
    bm = bmesh.new()
    bm.loops.layers.uv.new('UVMap')
    lo = [bm.verts.new((x, y, 0.11)) for x, y in pts]
    hi = [bm.verts.new((x, y, 0.965)) for x, y in pts]
    for i in range(len(pts) - 1):
        bm.faces.new([lo[i], lo[i + 1], hi[i + 1], hi[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    mb.merge(bm, 'Wood', uv_scale=1.0)
    # brass trims above and below the flutes
    mb.merge(prism_x([(-0.346, 0.965), (-0.31, 0.965), (-0.31, 0.985), (-0.346, 0.985)], x0, x1), 'Brass', uv_scale=1.0)
    mb.merge(prism_x([(-0.344, 0.095), (-0.31, 0.095), (-0.31, 0.11), (-0.344, 0.11)], x0, x1), 'Brass', uv_scale=1.0)
    # recessed kick plate
    mb.merge(prism_x([(-0.30, 0.0), (-0.29, 0.0), (-0.29, 0.095), (-0.30, 0.095)], x0, x1), 'Black', uv_scale=1.0)
    # LED strip under the top lip (faces down / forward)
    mb.merge(prism_x([(-0.372, 1.0), (-0.355, 1.0), (-0.355, 1.012), (-0.372, 1.012)], x0, x1), 'LedStrip', uv_scale=1.0)
    # brass foot rail on the guest side + 2 brackets per module
    mb.merge(tube([V((x0, -0.46, 0.2)), V((x1, -0.46, 0.2))], 0.025, 12, caps=False), 'Brass', uv_mode='keep')
    for x in (-0.25, 0.25):
        mb.merge(tube([V((x, -0.46, 0.2)), V((x, -0.40, 0.17)), V((x, -0.335, 0.17))], 0.012, 8), 'Brass', uv_mode='keep')
        mb.merge(cylinder(0.03, 0.01, (x, -0.338, 0.17), 12, axis='Y'), 'Brass', uv_mode='keep')
    # bartender side: steel speed-rail shelf
    mb.merge(prism_x([(0.33, 0.74), (0.43, 0.74), (0.43, 0.75), (0.33, 0.75)], x0, x1), 'DeckMetal', uv_scale=1.0)
    mb.merge(prism_x([(0.425, 0.75), (0.43, 0.75), (0.43, 0.82), (0.425, 0.82)], x0, x1), 'DeckMetal', uv_scale=1.0)
    return make('BarCounter', mb, angle=35)


BOTTLES = {
    'wine': ([(0, 0), (0.036, 0), (0.037, 0.006), (0.037, 0.08), (0.037, 0.17), (0.037, 0.2), (0.032, 0.232),
              (0.015, 0.262), (0.013, 0.29), (0.015, 0.292), (0.015, 0.31), (0, 0.31)],
             [0, 0, 0, 1, 0, 0, 0, 0, 2, 2, 2], 8, 0.0),
    'whisky': ([(0, 0), (0.044, 0), (0.048, 0.008), (0.048, 0.04), (0.048, 0.12), (0.048, 0.15), (0.04, 0.172),
                (0.018, 0.186), (0.016, 0.205), (0.021, 0.21), (0.021, 0.235), (0, 0.235)],
               [0, 0, 0, 1, 0, 0, 0, 0, 2, 2, 2], 4, math.pi / 4),
    'vodka': ([(0, 0), (0.034, 0), (0.036, 0.008), (0.036, 0.07), (0.036, 0.17), (0.036, 0.22), (0.026, 0.245),
               (0.014, 0.255), (0.014, 0.272), (0.016, 0.274), (0.016, 0.29), (0, 0.29)],
              [0, 0, 0, 1, 0, 0, 0, 0, 2, 2, 2], 8, 0.0),
    'gin': ([(0, 0), (0.04, 0), (0.044, 0.01), (0.044, 0.06), (0.044, 0.15), (0.044, 0.17), (0.034, 0.19),
             (0.017, 0.2), (0.016, 0.215), (0.02, 0.218), (0.02, 0.24), (0, 0.24)],
            [0, 0, 0, 1, 0, 0, 0, 0, 2, 2, 2], 6, 0.0),
    'liqueur': ([(0, 0), (0.035, 0), (0.05, 0.03), (0.056, 0.07), (0.05, 0.12), (0.035, 0.15), (0.02, 0.17),
                 (0.012, 0.19), (0.012, 0.215), (0.015, 0.217), (0.015, 0.235), (0, 0.235)],
                [0, 0, 1, 1, 0, 0, 0, 0, 2, 2, 2], 8, 0.0),
}


def bottle(mb, kind, loc, glass, label, cap='BottleCap', rot=0.0):
    prof, mats, segs, phase = BOTTLES[kind]
    names = [glass, label, cap]
    bm = lathe(prof, segs, Tm(*loc) @ Matrix.Rotation(rot, 4, 'Z'), mats=mats, phase=phase)
    mb.merge(bm, None, uv_mode='keep', mats=names)


def build_back_bar():
    mb = MB()
    W, D = 2.0, 0.4
    # lower cabinet
    mb.merge(bevel_box((W, D - 0.02, 0.88), (0, 0.01, 0.44), 0.01, 2), 'Wood', uv_scale=1.0)
    for i in range(4):
        x = -W / 2 + W / 4 * (i + 0.5)
        mb.merge(bevel_box((W / 4 - 0.03, 0.02, 0.74), (x, -0.2, 0.46), 0.008, 2), 'Wood', uv_scale=1.0)
        hx = x + (0.17 if i % 2 == 0 else -0.17)
        mb.merge(tube([V((hx, -0.215, 0.62)), V((hx, -0.235, 0.62)), V((hx, -0.235, 0.80)), V((hx, -0.215, 0.80))],
                      0.007, 6), 'Brass', uv_mode='keep')
    mb.merge(bevel_box((W, 0.02, 0.06), (0, -0.19, 0.03), 0.004, 1), 'Black', uv_scale=1.0)
    # marble work top
    mb.merge(bevel_box((W + 0.04, D + 0.04, 0.04), (0, 0.0, 0.9), 0.008, 2), 'Marble', uv_scale=1.0)
    # upper frame: sides, crown, mirror back
    for sx in (1, -1):
        mb.merge(bevel_box((0.05, 0.32, 1.46), (sx * (W / 2 - 0.025), 0.04, 0.92 + 0.73), 0.008, 2), 'Wood', uv_scale=1.0)
        mb.merge(bevel_box((0.012, 0.012, 1.30), (sx * (W / 2 - 0.056), -0.08, 0.92 + 0.70), 0.0, 1), 'Backlight')
    mb.merge(bevel_box((W + 0.06, 0.38, 0.12), (0, 0.02, 2.34), 0.01, 2), 'Wood', uv_scale=1.0)
    mb.merge(bevel_box((W - 0.1, 0.012, 0.012), (0, -0.15, 2.272), 0.0, 1), 'Backlight')
    mb.merge(bevel_box((W - 0.1, 0.02, 1.36), (0, 0.19, 0.92 + 0.68), 0.0, 1), 'Mirror', uv_scale=1.0)
    shelves = [1.30, 1.66, 2.02]
    for z in shelves:
        mb.merge(bevel_box((W - 0.1, 0.27, 0.012), (0, 0.04, z), 0.002, 1), 'Glass', uv_scale=1.0)
        mb.merge(bevel_box((W - 0.1, 0.01, 0.006), (0, -0.09, z - 0.009), 0.0, 1), 'Backlight')
        # brass shelf brackets
        for x in (-0.6, 0.0, 0.6):
            mb.merge(bevel_box((0.012, 0.2, 0.012), (x, 0.08, z - 0.012), 0.0, 1), 'Brass')
    # bottles
    rnd = random.Random(7)
    kinds = list(BOTTLES)
    glasses = ['GlassAmber', 'GlassClear', 'GlassGreen', 'GlassRed', 'GlassBlue', 'GlassAmber', 'GlassClear']
    labels = ['LabelCream', 'LabelBlack', 'LabelRed', 'LabelCream']
    rows = [(0.92, 10, -0.02), (shelves[0] + 0.006, 7, 0.06), (shelves[1] + 0.006, 7, 0.06), (shelves[2] + 0.006, 7, 0.06)]
    count = 0
    for z, n, y in rows:
        span = W - 0.3
        for i in range(n):
            x = -span / 2 + span * (i + 0.5) / n + rnd.uniform(-0.03, 0.03)
            k = kinds[(i * 3 + int(z * 10)) % len(kinds)]
            bottle(mb, k, (x, y + rnd.uniform(-0.03, 0.03), z), rnd.choice(glasses), rnd.choice(labels),
                   'BottleCap' if rnd.random() < 0.6 else 'LabelBlack', rot=rnd.uniform(0, 1.0))
            count += 1
    print('  BackBar bottles:', count)
    return make('BackBar', mb, angle=35)


def build_bar_stool():
    mb = MB()
    seat = [(0, 0.708), (0.17, 0.708), (0.192, 0.714), (0.2, 0.728), (0.2, 0.75), (0.194, 0.766), (0.178, 0.776),
            (0.14, 0.78), (0, 0.782)]
    mb.merge(lathe(seat, 28), 'StoolSeat', uv_scale=3.0)
    mb.merge(lathe([(0, 0.69), (0.16, 0.69), (0.165, 0.7), (0.16, 0.708), (0, 0.708)], 24), 'Chrome', uv_mode='keep')
    stem = [(0, 0), (0.2, 0), (0.202, 0.008), (0.19, 0.016), (0.07, 0.03), (0.04, 0.05), (0.025, 0.07),
            (0.025, 0.45), (0.032, 0.46), (0.032, 0.66), (0.06, 0.69), (0, 0.69)]
    mb.merge(lathe(stem, 24), 'Chrome', uv_mode='keep')
    ring = [V((0.16 * math.cos(a), 0.16 * math.sin(a), 0.30)) for a in [TAU * i / 24 for i in range(24)]]
    mb.merge(tube(ring, 0.011, 6, closed=True), 'Chrome', uv_mode='keep')
    for k in range(3):
        a = TAU * k / 3 + 0.5
        mb.merge(tube([V((0.024 * math.cos(a), 0.024 * math.sin(a), 0.30)), V((0.155 * math.cos(a), 0.155 * math.sin(a), 0.30))],
                      0.008, 6), 'Chrome', uv_mode='keep')
    return make('BarStool', mb)


def cdj(mb, cx, cy, z0):
    mb.merge(bevel_box((0.32, 0.40, 0.075), (cx, cy, z0 + 0.0375), 0.012, 2), 'DeckBody', uv_scale=1.0)
    mb.merge(bevel_box((0.30, 0.38, 0.006), (cx, cy, z0 + 0.077), 0.004, 1), 'DeckBody')
    jy = cy + 0.06
    jog = [(0, z0 + 0.08), (0.106, z0 + 0.08), (0.108, z0 + 0.088), (0.104, z0 + 0.094), (0.09, z0 + 0.095),
           (0.088, z0 + 0.092), (0.035, z0 + 0.092), (0.034, z0 + 0.096), (0, z0 + 0.096)]
    mb.merge(lathe(jog, 22, Tm(cx, jy, 0), mats=[0, 0, 0, 0, 0, 1, 1, 2], cap=False), None, uv_mode='keep',
             mats=['DeckMetal', 'DeckBody', 'Screen'])
    mb.merge(bevel_box((0.13, 0.06, 0.004), (cx, cy - 0.15, z0 + 0.081), 0.002, 1), 'Screen')
    for i, (bx, by) in enumerate(((-0.12, 0.17), (-0.12, 0.12), (0.12, 0.17))):
        mb.merge(cylinder(0.016, 0.01, (cx + bx, cy + by, z0 + 0.084), 10), 'Screen' if i < 2 else 'DeckMetal', uv_mode='keep')
    # pitch fader
    mb.merge(bevel_box((0.012, 0.13, 0.004), (cx + 0.13, cy + 0.02, z0 + 0.081), 0.001, 1), 'Black')
    mb.merge(bevel_box((0.03, 0.014, 0.012), (cx + 0.13, cy + 0.01, z0 + 0.088), 0.003, 1), 'DeckMetal')


def build_dj_booth():
    mb = MB()
    W, D = 2.6, 1.0
    top_z = 0.95
    # carcass + top slab with rounded front edge
    mb.merge(bevel_box((W - 0.04, D - 0.12, top_z - 0.05), (0, 0.04, (top_z - 0.05) / 2), 0.01, 1), 'BoothPanel', uv_scale=1.0)
    mb.merge(bevel_box((W, D, 0.05), (0, 0.0, top_z - 0.025), 0.02, 3), 'BoothPanel', uv_scale=1.0)
    # front frame around the LED slats
    mb.merge(bevel_box((W, 0.04, 0.06), (0, -0.46, 0.03), 0.006, 1), 'BoothPanel')
    mb.merge(bevel_box((W - 0.06, 0.02, 0.82), (0, -0.43, 0.48), 0.0, 1), 'Black')
    for sx in (1, -1):
        mb.merge(bevel_box((0.05, 0.08, top_z - 0.05), (sx * (W / 2 - 0.025), -0.46, (top_z - 0.05) / 2), 0.008, 2), 'BoothPanel')
    # decks, mixer, laptop on top
    cdj(mb, -0.42, 0.25, top_z)
    cdj(mb, 0.42, 0.25, top_z)
    mz = top_z
    mb.merge(bevel_box((0.30, 0.38, 0.07), (0, 0.24, mz + 0.035), 0.012, 2), 'DeckBody', uv_scale=1.0)
    for c in range(4):
        x = -0.105 + c * 0.07
        for r in range(4):
            y = 0.08 + r * 0.045
            mb.merge(cylinder(0.011, 0.016, (x, y, mz + 0.078), 7), 'DeckMetal', uv_mode='keep')
        mb.merge(bevel_box((0.008, 0.09, 0.004), (x, 0.31, mz + 0.072), 0.001, 1), 'Black')
        mb.merge(bevel_box((0.026, 0.012, 0.014), (x, 0.30 + 0.02 * (c % 2), mz + 0.08), 0.003, 1), 'DeckMetal')
        mb.merge(bevel_box((0.006, 0.05, 0.003), (x + 0.03, 0.17, mz + 0.072), 0.0, 1), 'Screen')
    mb.merge(bevel_box((0.12, 0.008, 0.004), (0, 0.405, mz + 0.072), 0.001, 1), 'Black')
    mb.merge(bevel_box((0.024, 0.016, 0.014), (0.02, 0.405, mz + 0.08), 0.003, 1), 'DeckMetal')
    # laptop on a stand (screen faces the DJ at +Y)
    lx, ly = 0.98, 0.18
    for sx in (-1, 1):
        mb.merge(tube([V((lx + sx * 0.12, ly + 0.12, top_z)), V((lx + sx * 0.12, ly - 0.08, top_z + 0.14))], 0.008, 6), 'DeckMetal', uv_mode='keep')
    tilt = Matrix.Rotation(math.radians(-22), 4, 'X')
    base = bevel_box((0.33, 0.23, 0.014), (0, 0, 0), 0.005, 1)
    mb.merge(xf(base, Tm(lx, ly + 0.02, top_z + 0.09) @ tilt), 'DeckMetal')
    scr = bevel_box((0.33, 0.008, 0.22), (0, 0, 0.11), 0.004, 1)
    mb.merge(xf(scr, Tm(lx, ly - 0.085, top_z + 0.135) @ Matrix.Rotation(math.radians(-12), 4, 'X')), 'DeckBody')
    pan = bevel_box((0.30, 0.002, 0.19), (0, 0.005, 0.11), 0.0, 1)
    mb.merge(xf(pan, Tm(lx, ly - 0.085, top_z + 0.135) @ Matrix.Rotation(math.radians(-12), 4, 'X')), 'Screen')
    booth = make('DJBooth', mb, angle=35)
    # LED slats (separate object, child of DJBooth)
    led = MB()
    n = 14
    pitch = (W - 0.1) / n
    for i in range(n):
        x = -(W - 0.1) / 2 + pitch * (i + 0.5)
        led.merge(bevel_box((pitch * 0.62, 0.03, 0.80), (x, -0.455, 0.47), 0.008, 2), 'BoothLED', uv_scale=1.0)
    led_ob = make('DJBooth_LED', led)
    led_ob.parent = booth
    return booth


def build_speaker():
    mb = MB()
    W, D = 0.8, 0.7
    fy = -D / 2
    # sub cabinet with two woofer holes in the baffle
    z0, z1 = 0.035, 1.23
    bm = bevel_box((W, D, z1 - z0), (0, 0, (z0 + z1) / 2), 0.015, 2)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y < -0.99], context='FACES')
    mb.merge(bm, 'SpeakerBox', uv_scale=2.0)
    holes = [(0.0, 0.36, 0.176), (0.0, 0.88, 0.176)]
    plate = plate_holes(W - 0.03, z1 - z0 - 0.03, [(x, z - (z0 + z1) / 2, r) for x, z, r in holes], n=32)
    mb.merge(xf(plate, Tm(0, fy, (z0 + z1) / 2)), 'SpeakerBox', uv_scale=2.0)
    drv = [(0.19, 0.0), (0.19, 0.01), (0.178, 0.013), (0.166, 0.008), (0.152, 0.018), (0.136, 0.006),
           (0.06, -0.075), (0.054, -0.073), (0.05, -0.064), (0.032, -0.05), (0.0, -0.046)]
    dm = [0, 0, 0, 1, 1, 2, 2, 3, 3, 3]
    for x, z, r in holes:
        M = Tm(x, fy, z) @ Matrix.Rotation(math.pi / 2, 4, 'X')
        mb.merge(lathe(drv, 32, M, mats=dm, cap=False), None, uv_mode='keep', mats=['DeckMetal', 'Cone', 'Cone', 'DustCap'])
        # back can inside (hides the cabinet interior)
        mb.merge(lathe([(0.18, 0.0), (0.18, -0.09), (0.0, -0.09)], 24, M, cap=False), 'Cone', uv_mode='keep')
    # top box: horn + grilles
    t0, t1 = 1.25, 1.88
    bm = bevel_box((W, D, t1 - t0), (0, 0, (t0 + t1) / 2), 0.015, 2)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y < -0.99], context='FACES')
    mb.merge(bm, 'SpeakerBox', uv_scale=2.0)
    tc = (t0 + t1) / 2
    hw, hh = 0.17, 0.12
    plate = plate_holes(W - 0.03, t1 - t0 - 0.03, rect_holes=[(0, 0, hw, hh)])
    mb.merge(xf(plate, Tm(0, fy, tc)), 'SpeakerBox', uv_scale=2.0)
    # horn: rectangular flare from the throat to the baffle opening
    horn = bmesh.new()
    horn.loops.layers.uv.new('UVMap')
    rings = []
    for k, (sx, sz, d) in enumerate(((hw, hh, 0.0), (hw * 0.62, hh * 0.7, 0.08), (hw * 0.3, hh * 0.38, 0.16), (0.03, 0.03, 0.22))):
        rings.append([horn.verts.new((x * sx, fy + d, tc + z * sz)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            horn.faces.new([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]])
    throat = horn.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(horn, faces=horn.faces)
    horn.normal_update()
    if throat.normal.y > 0:
        bmesh.ops.reverse_faces(horn, faces=list(horn.faces))
    mb.merge(horn, 'Cone', uv_scale=2.0)
    for sx in (1, -1):
        mb.merge(bevel_box((0.17, 0.012, 0.5), (sx * 0.28, fy - 0.004, tc), 0.004, 1), 'Grille', uv_scale=2.5)
    mb.merge(bevel_box((0.7, 0.012, 0.05), (0, fy - 0.004, t1 - 0.05), 0.004, 1), 'Grille', uv_scale=2.5)
    # feet and rigging plates
    for sx in (1, -1):
        for sy in (1, -1):
            mb.merge(cylinder(0.03, 0.035, (sx * 0.33, sy * 0.28, 0.0175), 10), 'Black', uv_mode='keep')
        mb.merge(bevel_box((0.012, 0.5, 0.09), (sx * (W / 2 + 0.006), 0.0, t0 - 0.01), 0.003, 1), 'DeckMetal')
        mb.merge(tube([V((sx * (W / 2 + 0.01), -0.08, 0.95)), V((sx * (W / 2 + 0.05), -0.08, 0.95)),
                       V((sx * (W / 2 + 0.05), 0.08, 0.95)), V((sx * (W / 2 + 0.01), 0.08, 0.95))], 0.011, 6), 'Black', uv_mode='keep')
    return make('Speaker', mb, angle=35)


def leaf_mesh(L, Wd, droop, fold=0.25):
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    rows = []
    n = 6
    for i in range(n + 1):
        t = i / n
        w = Wd * (math.sin(math.pi * min(1.0, t * 1.08)) ** 0.75) * (0.55 + 0.45 * t)
        if i == n:
            w = 0.0
        y = L * t
        z = -droop * t * t
        rows.append([bm.verts.new((-w, y, z + w * fold)), bm.verts.new((0, y, z)), bm.verts.new((w, y, z + w * fold))])
    for i in range(n):
        a, b = rows[i], rows[i + 1]
        for j in range(2):
            f = bm.faces.new([a[j], a[j + 1], b[j + 1], b[j]]) if i < n - 1 or True else None
            for l in f.loops:
                co = l.vert.co
                l[uvl].uv = (0.5 + co.x / (2 * Wd + 1e-6), co.y / L)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.normal_update()
    return bm


def build_plant():
    mb = MB()
    pot = [(0, 0), (0.14, 0), (0.155, 0.012), (0.17, 0.08), (0.205, 0.36), (0.212, 0.42), (0.216, 0.445),
           (0.208, 0.452), (0.196, 0.448), (0.19, 0.415), (0, 0.415)]
    mb.merge(lathe(pot, 28, mats=[0] * 9 + [1]), None, uv_mode='keep', mats=['Ceramic', 'Soil'])
    rnd = random.Random(5)
    trunk = [V((0, 0, 0.40)), V((0.01, 0.0, 0.65)), V((-0.01, 0.02, 0.9)), V((0.02, 0.0, 1.12))]
    mb.merge(tube(trunk, [0.025, 0.021, 0.017, 0.012], 7), 'Bark', uv_mode='keep')
    branches = [(1, 0.4, 0.28, 0.45), (2, 2.2, 0.26, 0.5), (2, 4.0, 0.22, 0.42), (1, 5.4, 0.3, 0.4), (3, 1.2, 0.2, 0.45)]
    tips = []
    for idx, ang, ln, rise in branches:
        s = trunk[idx]
        e = s + V((math.cos(ang) * ln, math.sin(ang) * ln, rise * ln + 0.05))
        mid = s.lerp(e, 0.5) + V((0, 0, 0.04))
        mb.merge(tube([s, mid, e], [0.012, 0.009, 0.006], 6), 'Bark', uv_mode='keep')
        tips.append((s, e))
    tips.append((trunk[2], trunk[3] + V((0, 0, 0.12))))
    count = 0
    for s, e in tips:
        for k in range(13):
            t = 0.3 + 0.7 * k / 12
            p = s.lerp(e, t)
            yaw = rnd.uniform(0, TAU)
            pitch = rnd.uniform(15, 55)
            L = rnd.uniform(0.2, 0.3) * (0.85 + 0.3 * t)
            lb = leaf_mesh(L, L * 0.33, rnd.uniform(0.03, 0.08))
            M = Tm(*p) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(math.radians(pitch), 4, 'X') \
                @ Matrix.Rotation(rnd.uniform(-0.4, 0.4), 4, 'Y')
            mb.merge(xf(lb, M), 'Leaf', uv_mode='keep')
            count += 1
    print('  Plant leaves:', count)
    return make('Plant', mb, angle=60, weighted=False)


def build_stanchion():
    mb = MB()
    prof = [(0, 0), (0.165, 0), (0.166, 0.01), (0.15, 0.028), (0.09, 0.05), (0.045, 0.07), (0.026, 0.1),
            (0.024, 0.9), (0.032, 0.912), (0.032, 0.94), (0.02, 0.95), (0.034, 0.958), (0.041, 0.985),
            (0.034, 1.012), (0.02, 1.022), (0, 1.025)]
    mb.merge(lathe(prof, 28), 'Brass', uv_mode='keep')
    for sx in (1, -1):
        ring = [V((sx * (0.042 + 0.012 * (1 + math.cos(a))), 0.0, 0.9 + 0.012 * math.sin(a))) for a in [TAU * i / 12 for i in range(12)]]
        mb.merge(tube(ring, 0.004, 6, closed=True), 'Brass', uv_mode='keep')
    return make('Stanchion', mb)


def build_rope():
    mb = MB()
    half, z, sag = 0.6 - 0.07, 0.90, 0.2
    pts = []
    c = 1.6
    for i in range(25):
        x = -half + 2 * half * i / 24
        k = (math.cosh(c * x / half) - 1) / (math.cosh(c) - 1)
        pts.append(V((x, 0, z - sag * (1 - k))))
    mb.merge(tube(pts, 0.018, 10, caps=False), 'Rope', uv_scale=1.0, uv_mode='keep')
    for sx in (1, -1):
        end = V((sx * half, 0, z))
        mb.merge(lathe([(0, 0), (0.021, 0), (0.022, 0.005), (0.022, 0.04), (0.012, 0.05), (0, 0.05)], 12,
                       Tm(*end) @ Matrix.Rotation(sx * math.pi / 2, 4, 'Y')), 'Brass', uv_mode='keep')
        hook = [end + V((sx * 0.05, 0, 0)), end + V((sx * 0.062, 0, 0.004)), end + V((sx * 0.07, 0, 0.012))]
        mb.merge(tube(hook, 0.005, 6), 'Brass', uv_mode='keep')
    return make('Rope', mb)


def build_door():
    mb = MB()
    W, H = 1.0, 2.2
    jw = 0.08
    for sx in (1, -1):
        mb.merge(bevel_box((jw, 0.12, H), (sx * (W / 2 - jw / 2), 0, H / 2), 0.006, 2), 'Black', uv_scale=1.0)
    mb.merge(bevel_box((W, 0.12, jw), (0, 0, H - jw / 2), 0.006, 2), 'Black', uv_scale=1.0)
    lw, lh = W - 2 * jw - 0.01, H - jw - 0.01
    bm, dimples = soft_box((lw, 0.06, lh), (0, 0.0, lh / 2 + 0.005), r=0.02, inner=(4, 1, 10),
                           puff_front=0.01, tuft_depth=0.016, n_round=2)
    mb.merge(bm, 'DoorLeather', uv_scale=2.0)
    for p in dimples:
        mb.merge(sphere(0.008, (p.x, p.y - 0.004, p.z), 6, 4), 'Brass', uv_mode='keep')
    # brass pull handle and kick plate on the guest side
    hx = lw / 2 - 0.1
    mb.merge(tube([V((hx, -0.03, 0.85)), V((hx, -0.08, 0.87)), V((hx, -0.08, 1.33)), V((hx, -0.03, 1.35))], 0.013, 10), 'Brass', uv_mode='keep')
    mb.merge(bevel_box((lw - 0.02, 0.006, 0.2), (0, -0.032, 0.11), 0.002, 1), 'Brass')
    # backlit sign box above
    mb.merge(bevel_box((0.66, 0.12, 0.22), (0, -0.02, H + 0.13), 0.012, 2), 'Black', uv_scale=1.0)
    mb.merge(bevel_box((0.6, 0.012, 0.16), (0, -0.083, H + 0.13), 0.004, 1), 'DoorSign')
    return make('Door', mb, angle=35)


def build_truss():
    mb = MB()
    L, s = 8.0, 0.126
    corners = [V((0, -s, -s)), V((0, s, -s)), V((0, s, s)), V((0, -s, s))]
    for c in corners:
        mb.merge(tube([c + V((-L / 2, 0, 0)), c + V((L / 2, 0, 0))], 0.024, 10), 'Aluminium', uv_mode='keep')
    bays = 16
    bl = L / bays
    for f in range(4):
        a, b = corners[f], corners[(f + 1) % 4]
        for i in range(bays):
            x0, x1 = -L / 2 + i * bl, -L / 2 + (i + 1) * bl
            p, q = (a, b) if i % 2 == 0 else (b, a)
            mb.merge(tube([p + V((x0 + 0.03, 0, 0)), q + V((x1 - 0.03, 0, 0))], 0.0095, 6, caps=False), 'Aluminium', uv_mode='keep')
    for x in (-L / 2, L / 2):
        for c in corners:
            mb.merge(cylinder(0.03, 0.05, tuple(c + V((x - math.copysign(0.025, x), 0, 0))), 10, axis='X'), 'Aluminium', uv_mode='keep')
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            mb.merge(tube([a + V((x - math.copysign(0.03, x), 0, 0)), b + V((x - math.copysign(0.03, x), 0, 0))], 0.0095, 6), 'Aluminium', uv_mode='keep')
    return make('Truss', mb, angle=35)


def build_moving_head():
    # base (root)
    mb = MB()
    mb.merge(bevel_box((0.27, 0.21, 0.085), (0, 0, 0.0425), 0.015, 3), 'FixtureBody', uv_scale=2.0)
    mb.merge(bevel_box((0.06, 0.004, 0.03), (0.06, -0.106, 0.045), 0.002, 1), 'Screen')
    mb.merge(cylinder(0.09, 0.012, (0, 0, 0.091), 24, bevel=0.003), 'FixtureBody', uv_mode='keep')
    base = make('MovingHead', mb)
    # yoke (pan), origin on the pan axis at the top of the base
    pivot_pan = V((0, 0, 0.097))
    yk = MB()
    yk.merge(bevel_box((0.25, 0.09, 0.03), (0, 0, 0.015), 0.01, 2), 'FixtureBody', uv_scale=2.0)
    for sx in (1, -1):
        yk.merge(bevel_box((0.028, 0.08, 0.19), (sx * 0.112, 0, 0.11), 0.01, 2), 'FixtureBody', uv_scale=2.0)
        yk.merge(cylinder(0.03, 0.012, (sx * 0.1, 0, 0.155), 16), 'DeckMetal', uv_mode='keep')
    yoke = make('MovingHead_Yoke', yk)
    yoke.parent = base
    yoke.location = pivot_pan
    # head (tilt), origin on the tilt axis; lens faces -Y
    hd = MB()
    prof = [(0, 0.10), (0.05, 0.10), (0.072, 0.085), (0.082, 0.05), (0.084, -0.06), (0.078, -0.1), (0.074, -0.112),
            (0.064, -0.112), (0.062, -0.104), (0, -0.104)]
    M = Matrix.Rotation(-math.pi / 2, 4, 'X')  # lathe -Z (lens) -> -Y
    hd.merge(lathe(prof, 24, M, mats=[0, 0, 0, 0, 0, 0, 0, 0, 1]), None, uv_mode='keep', mats=['FixtureBody', 'HeadLens'])
    for k in range(10):
        a = TAU * k / 10
        hd.merge(bevel_box((0.004, 0.1, 0.004), (0.085 * math.cos(a), 0.0, 0.085 * math.sin(a)), 0.0, 1), 'Black')
    head = make('MovingHead_Head', hd)
    head.parent = yoke
    head.location = V((0, 0, 0.155))
    return base


def build_pendant():
    mb = MB()
    globe = []
    r = 0.15
    for i in range(13):
        a = -math.pi / 2 + math.pi * i / 12 * 0.92
        globe.append((r * math.cos(a) if i > 0 else 0.0, r + r * math.sin(a)))
    globe.append((0.0, globe[-1][1]))
    mb.merge(lathe(globe, 28), 'LampGlow', uv_mode='keep')
    ztop = globe[-2][1]
    cap = [(0, ztop - 0.01), (0.062, ztop - 0.01), (0.066, ztop + 0.01), (0.04, ztop + 0.04), (0.012, ztop + 0.05), (0, ztop + 0.05)]
    mb.merge(lathe(cap, 20), 'Brass', uv_mode='keep')
    rod_top = ztop + 0.05 + 1.0
    mb.merge(cylinder(0.006, 1.0, (0, 0, ztop + 0.05 + 0.5), 8), 'Brass', uv_mode='keep')
    mb.merge(lathe([(0, rod_top), (0.03, rod_top), (0.06, rod_top + 0.025), (0.06, rod_top + 0.035), (0, rod_top + 0.035)], 24), 'Brass', uv_mode='keep')
    return make('PendantLamp', mb)


def build_rug():
    mb = MB()
    bm = bevel_box((3.0, 2.0, 0.01), (0, 0, 0.005), 0.004, 1)
    uvl = bm.loops.layers.uv.active
    for f in bm.faces:
        for l in f.loops:
            co = l.vert.co
            l[uvl].uv = ((co.x + 1.5) / 3.0, (co.y + 1.0) / 2.0)
    mb.merge(bm, 'Rug', uv_mode='keep')
    return make('Rug', mb)


def build_armchair():
    return build_sofa('Armchair', W=0.9, seats=1)


# ======================================================================= main
def main():
    reset_scene()
    MATS.update(build_materials())
    pieces = [build_sofa(), build_armchair(), build_lounge_table(), build_cocktail_table(), build_bar_counter(),
              build_back_bar(), build_bar_stool(), build_dj_booth(), build_speaker(), build_plant(), build_stanchion(),
              build_rope(), build_door(), build_truss(), build_moving_head(), build_pendant(), build_rug()]
    for ob in pieces:
        group = [ob] + list(ob.children_recursive)
        t = sum(tri_count(o) for o in group)
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ v.co for o in group for v in o.data.vertices]
        mn = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        print('  %-14s tris %5d  size %.3f x %.3f x %.3f  z %.3f..%.3f' % (ob.name, t, *(mx - mn), mn.z, mx.z))
    out = os.path.join(MODELS, 'furniture.glb')
    export_glb(out, export_animations=False, export_skins=False)
    print('  wrote', out, os.path.getsize(out))


if __name__ == '__main__':
    main()
