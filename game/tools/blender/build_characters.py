"""NYXERON: build rigged, animated human characters -> public/models/human_m.glb, human_f.glb

Run:  Blender -b --factory-startup -P game/tools/blender/build_characters.py
Optional args after `--`:  m | f   (build only one)

Body = lofted cross-sections (elliptical rings along limb paths) with real clothing hems,
an own-weighting pass (distance to bone segments, restricted per body part), and procedural
keyframed animations authored as world-space deltas then converted to bone-local quaternions.
Characters face Blender -Y, origin on the floor between the feet.
"""
import sys
import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Quaternion, Euler

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyx_common import (reset_scene, make_mat, make_image, spectral_noise, height_to_normal, tube,
                        sphere, lathe, tri_count, bbox, export_glb, MODELS)
import numpy as np

V = Vector
TAU = 2 * math.pi

# ======================================================================= specs
SPECS = {
    'm': dict(
        name='human_m',
        pelvis=0.95, spine=1.05, chest=1.22, neck=1.45, headb=1.55, top=1.72,
        hip=(0.088, 0.0, 0.91), knee=(0.088, -0.012, 0.50), ankle=(0.088, 0.02, 0.085),
        toe=(0.088, -0.125, 0.02),
        clav=(0.025, -0.005, 1.415), shoulder=(0.185, 0.0, 1.425), arm_angle=50,
        upper=0.29, fore=0.255, hand=0.16,
        head_c=(0.0, 0.005, 1.615), head_r=(0.074, 0.094, 0.106),
        # z, rx, ry_front, ry_back, cy   (skin surface)
        torso=[(0.80, 0.06, 0.05, 0.05, 0.0), (0.84, 0.125, 0.075, 0.085, 0.0),
               (0.89, 0.152, 0.085, 0.10, 0.005), (0.95, 0.162, 0.09, 0.104, 0.005),
               (1.01, 0.154, 0.088, 0.094, 0.0), (1.07, 0.144, 0.088, 0.085, 0.0),
               (1.14, 0.150, 0.092, 0.085, 0.0), (1.21, 0.160, 0.10, 0.09, -0.005),
               (1.28, 0.172, 0.11, 0.095, -0.005), (1.34, 0.180, 0.11, 0.10, -0.003),
               (1.39, 0.184, 0.10, 0.10, 0.0), (1.43, 0.182, 0.085, 0.09, 0.005),
               (1.465, 0.158, 0.068, 0.072, 0.01), (1.49, 0.085, 0.058, 0.058, 0.01)],
        hem=1.00, bust=0.008, bust_z=1.27,
        neck_rings=[(1.43, 0.062), (1.47, 0.055), (1.52, 0.051), (1.57, 0.049), (1.60, 0.046)],
        # z, rx, ry_front, ry_back (pants, loose)
        legs=[(0.98, 0.074, 0.074, 0.074), (0.90, 0.082, 0.084, 0.092), (0.80, 0.080, 0.082, 0.087),
              (0.68, 0.071, 0.071, 0.074), (0.56, 0.062, 0.062, 0.062), (0.50, 0.060, 0.058, 0.060),
              (0.42, 0.058, 0.056, 0.062), (0.32, 0.056, 0.054, 0.058), (0.20, 0.054, 0.054, 0.055),
              (0.10, 0.055, 0.056, 0.056), (0.045, 0.058, 0.060, 0.058)],
        # s along arm, radius (sleeve radius includes cloth)
        arm=[(-0.04, 0.036), (0.0, 0.046), (0.06, 0.052), (0.12, 0.049), (0.165, 0.047),
             (0.168, 0.040), (0.22, 0.040), (0.29, 0.034), (0.33, 0.037), (0.42, 0.031),
             (0.53, 0.025), (0.545, 0.024)],
        sleeve=0.166,
        handp=[(-0.01, 0.026, 0.019), (0.02, 0.034, 0.021), (0.055, 0.040, 0.022), (0.09, 0.040, 0.021),
               (0.12, 0.035, 0.019), (0.145, 0.026, 0.015), (0.16, 0.011, 0.008)],
        # y, half width, bottom z, top z
        shoe=[(0.078, 0.028, 0.0, 0.055), (0.062, 0.041, 0.0, 0.085), (0.02, 0.046, 0.0, 0.10),
              (-0.03, 0.048, 0.0, 0.085), (-0.08, 0.050, 0.0, 0.065), (-0.13, 0.050, 0.0, 0.055),
              (-0.17, 0.045, 0.0, 0.048), (-0.195, 0.035, 0.002, 0.040), (-0.212, 0.016, 0.006, 0.027)],
        sit_hip=0.53,
    ),
    'f': dict(
        name='human_f',
        pelvis=0.92, spine=1.01, chest=1.17, neck=1.38, headb=1.475, top=1.64,
        hip=(0.085, 0.0, 0.88), knee=(0.08, -0.012, 0.48), ankle=(0.076, 0.02, 0.08),
        toe=(0.076, -0.115, 0.018),
        clav=(0.022, -0.005, 1.35), shoulder=(0.163, 0.0, 1.36), arm_angle=50,
        upper=0.27, fore=0.235, hand=0.15,
        head_c=(0.0, 0.006, 1.543), head_r=(0.069, 0.088, 0.098),
        torso=[(0.78, 0.06, 0.05, 0.05, 0.0), (0.82, 0.13, 0.075, 0.09, 0.005),
               (0.87, 0.163, 0.085, 0.11, 0.01), (0.93, 0.166, 0.085, 0.105, 0.008),
               (0.99, 0.148, 0.08, 0.09, 0.003), (1.04, 0.124, 0.075, 0.076, 0.0),
               (1.10, 0.127, 0.078, 0.075, 0.0), (1.16, 0.137, 0.088, 0.08, -0.005),
               (1.22, 0.146, 0.098, 0.085, -0.005), (1.27, 0.150, 0.098, 0.087, -0.005),
               (1.31, 0.155, 0.09, 0.087, 0.0), (1.35, 0.158, 0.078, 0.084, 0.003),
               (1.385, 0.142, 0.062, 0.066, 0.008), (1.41, 0.075, 0.05, 0.052, 0.008)],
        hem=0.975, bust=0.034, bust_z=1.235,
        neck_rings=[(1.36, 0.052), (1.40, 0.046), (1.45, 0.042), (1.49, 0.041), (1.52, 0.04)],
        legs=[(0.95, 0.072, 0.072, 0.072), (0.86, 0.084, 0.085, 0.092), (0.76, 0.077, 0.078, 0.083),
              (0.64, 0.066, 0.066, 0.07), (0.53, 0.056, 0.056, 0.058), (0.48, 0.054, 0.054, 0.056),
              (0.40, 0.052, 0.050, 0.058), (0.30, 0.048, 0.047, 0.052), (0.18, 0.045, 0.045, 0.046),
              (0.09, 0.046, 0.047, 0.047), (0.04, 0.048, 0.050, 0.048)],
        arm=[(-0.04, 0.032), (0.0, 0.041), (0.06, 0.045), (0.11, 0.042), (0.15, 0.040),
             (0.153, 0.034), (0.20, 0.034), (0.27, 0.029), (0.31, 0.031), (0.40, 0.026),
             (0.495, 0.021), (0.51, 0.021)],
        sleeve=0.151,
        handp=[(-0.01, 0.023, 0.017), (0.02, 0.031, 0.019), (0.05, 0.036, 0.020), (0.085, 0.036, 0.019),
               (0.112, 0.032, 0.017), (0.135, 0.024, 0.013), (0.15, 0.010, 0.007)],
        shoe=[(0.07, 0.026, 0.0, 0.055), (0.055, 0.036, 0.0, 0.08), (0.02, 0.040, 0.0, 0.092),
              (-0.03, 0.042, 0.0, 0.07), (-0.08, 0.043, 0.0, 0.05), (-0.12, 0.042, 0.0, 0.042),
              (-0.16, 0.036, 0.0, 0.036), (-0.18, 0.026, 0.003, 0.03), (-0.192, 0.011, 0.006, 0.021)],
        sit_hip=0.52,
    ),
}

SHIRT_OFF = 0.008
PANTS_OFF = 0.0  # leg table already describes trousers


# ======================================================================= materials
def build_materials():
    weave = spectral_noise(256, 1.1, seed=3)
    xs = np.arange(256)
    wv = 0.5 + 0.25 * np.sin(xs[None, :] * TAU * 32 / 256) * np.sign(np.sin(xs[:, None] * TAU * 32 / 256))
    fabric_n = make_image('fabric_normal', height_to_normal(0.6 * wv + 0.4 * weave, 1.2), non_color=True)
    mats = {
        'Skin': make_mat('Skin', '#c99a78', rough=0.55, spec=0.4),
        'Shirt': make_mat('Shirt', '#bbbbbb', rough=0.8, normal_tex=fabric_n, normal_strength=0.5),
        'Pants': make_mat('Pants', '#2b2b33', rough=0.75, normal_tex=fabric_n, normal_strength=0.5),
        'Shoes': make_mat('Shoes', '#16151a', rough=0.35),
        'Hair': make_mat('Hair', '#2a1d16', rough=0.6),
        'Eyes': make_mat('Eyes', '#120d0b', rough=0.15),
        'Cap': make_mat('Cap', '#23222e', rough=0.7),
        'Vest': make_mat('Vest', '#d8ff2e', rough=0.6),
        'VestStripe': make_mat('VestStripe', '#e8e8e8', rough=0.3, metal=0.6),
        'Apron': make_mat('Apron', '#1d1a26', rough=0.7, normal_tex=fabric_n, normal_strength=0.6),
        'Headphones': make_mat('Headphones', '#111111', rough=0.35, metal=0.8),
        'Flashlight': make_mat('Flashlight', '#c8c8d0', rough=0.3, metal=1.0),
        'Lens': make_mat('Lens', '#fffbe0', rough=0.1, emission='#fffbe0', strength=3.0),
    }
    return mats


# ======================================================================= geometry helpers
def _bm():
    bm = bmesh.new()
    bm.loops.layers.uv.new('UVMap')
    return bm


def loft(rings, segs, mats_per_seg, cap_start=True, cap_end=True, superp=2.0, uvscale=4.0):
    """rings: list of (center, N, B, rx, ry_neg, ry_pos, v) where ring point =
    center + N*rx*cos(a) + B*r_b(a)*sin(a), r_b blends ry_neg (sin<0) / ry_pos (sin>0).
    mats_per_seg: material index per ring gap. Returns bmesh."""
    bm = _bm()
    uvl = bm.loops.layers.uv.active
    vrings = []
    for (c, N, B, rx, rn, rp, v) in rings:
        ring = []
        for s in range(segs):
            a = TAU * s / segs
            ca, sa = math.cos(a), math.sin(a)
            if superp != 2.0:
                ca = math.copysign(abs(ca) ** (2.0 / superp), ca)
                sa = math.copysign(abs(sa) ** (2.0 / superp), sa)
            rb = rn * (1 - math.sin(a)) / 2 + rp * (1 + math.sin(a)) / 2
            ring.append(bm.verts.new(c + N * (rx * ca) + B * (rb * sa)))
        vrings.append(ring)
    for i in range(len(vrings) - 1):
        A, Bq = vrings[i], vrings[i + 1]
        v0, v1 = rings[i][6] * uvscale, rings[i + 1][6] * uvscale
        for s in range(segs):
            s1 = (s + 1) % segs
            f = bm.faces.new([A[s], A[s1], Bq[s1], Bq[s]])
            f.material_index = mats_per_seg[i]
            u0, u1 = s / segs * uvscale, (s + 1) / segs * uvscale
            for l, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                l[uvl].uv = uv
    for ring, do, mi in ((vrings[0], cap_start, mats_per_seg[0]), (vrings[-1], cap_end, mats_per_seg[-1])):
        if do:
            c = bm.verts.new(sum((v.co for v in ring), V()) / len(ring))
            for s in range(segs):
                f = bm.faces.new([ring[s], ring[(s + 1) % segs], c])
                f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def interp_table(tab, z, key=0):
    tab = sorted(tab, key=lambda r: r[key])
    if z <= tab[0][key]:
        return list(tab[0])
    for a, b in zip(tab, tab[1:]):
        if a[key] <= z <= b[key]:
            t = (z - a[key]) / (b[key] - a[key])
            return [x + (y - x) * t for x, y in zip(a, b)]
    return list(tab[-1])


def path_point(pts, z):
    """point on polyline (pts sorted by descending z) at height z (legs)."""
    for a, b in zip(pts, pts[1:]):
        if b.z <= z <= a.z:
            t = (a.z - z) / (a.z - b.z)
            return a.lerp(b, t)
    return (pts[0] if z > pts[0].z else pts[-1]).copy()


class Body:
    def __init__(self, S, mats):
        self.S = S
        self.mats = mats
        self.parts = []  # (obj)
        self.skel()

    # ------------------------------------------------------------ skeleton (rest, armature space)
    def skel(self):
        S = self.S
        J = {}
        J['Hips'] = (V((0, 0, S['pelvis'])), V((0, 0, S['spine'])), None)
        J['Spine'] = (V((0, 0, S['spine'])), V((0, 0, S['chest'])), 'Hips')
        J['Chest'] = (V((0, 0, S['chest'])), V((0, 0, S['neck'])), 'Spine')
        J['Neck'] = (V((0, 0.005, S['neck'])), V((0, 0.006, S['headb'])), 'Chest')
        J['Head'] = (V((0, 0.006, S['headb'])), V((0, 0.006, S['top'])), 'Neck')
        a = math.radians(S['arm_angle'])
        for side, sx in (('L', 1), ('R', -1)):
            cl = V(S['clav']); cl.x *= sx
            sh = V(S['shoulder']); sh.x *= sx
            d1 = V((sx * math.cos(a), -0.05, -math.sin(a))).normalized()
            d2 = V((sx * math.cos(a), -0.16, -math.sin(a))).normalized()
            el = sh + d1 * S['upper']
            wr = el + d2 * S['fore']
            tip = wr + d2 * S['hand']
            J['Shoulder.' + side] = (cl, sh, 'Chest')
            J['UpperArm.' + side] = (sh, el, 'Shoulder.' + side)
            J['LowerArm.' + side] = (el, wr, 'UpperArm.' + side)
            J['Hand.' + side] = (wr, tip, 'LowerArm.' + side)
            hp = V(S['hip']); hp.x *= sx
            kn = V(S['knee']); kn.x *= sx
            an = V(S['ankle']); an.x *= sx
            to = V(S['toe']); to.x *= sx
            J['UpperLeg.' + side] = (hp, kn, 'Hips')
            J['LowerLeg.' + side] = (kn, an, 'UpperLeg.' + side)
            J['Foot.' + side] = (an, to, 'LowerLeg.' + side)
        self.J = J

    # ------------------------------------------------------------ weights
    def weights_for(self, p, bones, k=0.03, penalty=None):
        penalty = penalty or {}
        ds = {}
        for b in bones:
            h, t, _ = self.J[b]
            ab = t - h
            tt = max(0.0, min(1.0, (p - h).dot(ab) / ab.length_squared))
            ds[b] = (p - (h + ab * tt)).length + penalty.get(b, 0.0)
        dmin = min(ds.values())
        w = sorted(((b, math.exp(-(d - dmin) / k)) for b, d in ds.items()), key=lambda x: -x[1])[:3]
        s = sum(x[1] for x in w)
        w = [(b, x / s) for b, x in w if x / s > 0.03]
        s = sum(x[1] for x in w)
        return [(b, x / s) for b, x in w]

    def make_obj(self, name, bm, matnames, bones=None, rigid=None, k=0.03, penalty=None, wfunc=None):
        me = bpy.data.meshes.new(name)
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        for mn in matnames:
            me.materials.append(self.mats[mn])
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        groups = {}

        def g(b):
            if b not in groups:
                groups[b] = ob.vertex_groups.new(name=b)
            return groups[b]
        for v in me.vertices:
            if wfunc:
                ws = wfunc(v.co)
            elif rigid:
                ws = [(rigid, 1.0)]
            else:
                ws = self.weights_for(v.co, bones, k, penalty)
            for b, w in ws:
                g(b).add([v.index], w, 'REPLACE')
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(75))
        return ob

    # ------------------------------------------------------------ parts
    def torso_ring(self, z, extra=0.0):
        S = self.S
        _, rx, rf, rb, cy = interp_table(S['torso'], z)
        off = (SHIRT_OFF if z >= S['hem'] - 1e-6 else PANTS_OFF + 0.004) + extra
        return rx + off, rf + off, rb + off, cy

    def bust(self, co):
        A, bz = self.S['bust'], self.S['bust_z']
        if co.y < 0:
            f = math.exp(-((abs(co.x) - 0.075) ** 2) / 0.045 ** 2 - (co.z - bz) ** 2 / 0.05 ** 2)
            co.y -= A * f * min(1.0, -co.y / 0.05)

    def build_torso(self):
        S = self.S
        zs = sorted(set([r[0] for r in S['torso']] + [S['hem'], S['hem'] - 0.004, 1.30 if S['name'] == 'human_m' else 1.24]))
        rings, mats = [], []
        for z in zs:
            rx, rf, rb, cy = self.torso_ring(z)
            if abs(z - (S['hem'] - 0.004)) < 1e-6:
                _, rx0, rf0, rb0, _c = interp_table(S['torso'], z)
                rx, rf, rb = rx0 + 0.004, rf0 + 0.004, rb0 + 0.004
            rings.append((V((0, cy, z)), V((1, 0, 0)), V((0, 1, 0)), rx, rf, rb, z))
        for i in range(len(zs) - 1):
            mats.append(0 if zs[i] >= S['hem'] - 0.0045 else 1)
        bm = loft(rings, 22, mats, superp=2.3)
        # bust / pecs
        for v in bm.verts:
            self.bust(v.co)
        bones = ['Hips', 'Spine', 'Chest', 'Neck', 'Shoulder.L', 'Shoulder.R', 'UpperLeg.L', 'UpperLeg.R']
        return self.make_obj('torso', bm, ['Shirt', 'Pants'], bones, k=0.035,
                             penalty={'UpperLeg.L': 0.035, 'UpperLeg.R': 0.035, 'Neck': 0.02})

    def build_neck(self):
        rings = [(V((0, 0.008, z)), V((1, 0, 0)), V((0, 1, 0)), r, r * 0.95, r, z) for z, r in self.S['neck_rings']]
        bm = loft(rings, 12, [0] * (len(rings) - 1))
        return self.make_obj('neck', bm, ['Skin'], ['Chest', 'Neck', 'Head'], k=0.025)

    def head_pt(self, u, inflate=0.0):
        """Point on the head surface for unit direction u, pushed out by inflate."""
        S = self.S
        c = V(S['head_c'])
        W, D, H = S['head_r']
        x, y, z = u.x * W, u.y * D, u.z * H
        if u.z < 0:  # jaw taper
            x *= 1 - 0.30 * (-u.z) ** 1.6
            if u.y > 0:
                y *= 1 - 0.35 * (-u.z) ** 1.5
        if u.y < 0:  # flatter face
            y *= 0.93
            if u.z < -0.3:
                y *= 1.03
        else:  # occipital
            y *= 1.0 + 0.06 * max(0.0, 1 - abs(u.z + 0.05) * 2)
        p = V((x, y, z))
        n = V((x / W ** 2, y / D ** 2, z / H ** 2)).normalized()
        return c + p + n * inflate

    def build_head(self):
        S = self.S
        bm = _bm()
        segs, rings = 24, 14
        grid = []
        for i in range(rings + 1):
            phi = math.pi * i / rings
            row = []
            for s in range(segs if 0 < i < rings else 1):
                a = TAU * s / segs
                u = V((math.sin(phi) * math.cos(a), math.sin(phi) * math.sin(a), math.cos(phi)))
                row.append(bm.verts.new(self.head_pt(u)))
            grid.append(row)
        for i in range(rings):
            A, B = grid[i], grid[i + 1]
            for s in range(segs):
                s1 = (s + 1) % segs
                if len(A) == 1:
                    bm.faces.new([A[0], B[s], B[s1]])
                elif len(B) == 1:
                    bm.faces.new([A[s], B[0], A[s1]])
                else:
                    bm.faces.new([A[s], B[s], B[s1], A[s1]])
        # nose: push front-centre vertices
        c = V(S['head_c'])
        W, D, H = S['head_r']
        for v in bm.verts:
            rel = v.co - c
            if rel.y < 0:
                f = math.exp(-(rel.x / 0.016) ** 2 - ((rel.z + 0.012) / 0.03) ** 2)
                v.co.y -= 0.022 * f
                # brow ridge
                f2 = math.exp(-((rel.z - 0.03) / 0.015) ** 2) * max(0.0, 1 - abs(rel.x) / 0.06)
                v.co.y -= 0.006 * f2
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            f.material_index = 0
        # ears
        for sx in (1, -1):
            e = sphere(1.0, segs=8, rings=6)
            ec = c + V((sx * (W + 0.002), 0.01, -0.005))
            for v in e.verts:
                v.co = ec + V((v.co.x * 0.012 * sx, v.co.y * 0.022, v.co.z * 0.032))
            self._append(bm, e, 0)
        # eyes
        for sx in (1, -1):
            u = V((sx * 0.36, -0.9, 0.13)).normalized()
            p = self.head_pt(u) + V((0, 0.004, 0))
            e = sphere(1.0, segs=8, rings=5)
            for v in e.verts:
                v.co = p + V((v.co.x * 0.0115, v.co.y * 0.006, v.co.z * 0.009))
            self._append(bm, e, 1)
            # brow
            ub = V((sx * 0.38, -0.88, 0.32)).normalized()
            pb = self.head_pt(ub, 0.002)
            b = sphere(1.0, segs=6, rings=4)
            for v in b.verts:
                v.co = pb + V((v.co.x * 0.02, v.co.y * 0.004, v.co.z * 0.0045))
            self._append(bm, b, 2)
        return self.make_obj('head', bm, ['Skin', 'Eyes', 'Hair'], rigid='Head')

    @staticmethod
    def _append(dst, src, mi):
        src.verts.index_update()
        vm = [dst.verts.new(v.co) for v in src.verts]
        for f in src.faces:
            nf = dst.faces.new([vm[v.index] for v in f.verts])
            nf.material_index = mi
        src.free()

    def build_arm(self, side):
        S = self.S
        sx = 1 if side == 'L' else -1
        sh, el, _ = self.J['UpperArm.' + side]
        _, wr, _ = self.J['LowerArm.' + side]
        L1 = (el - sh).length
        L2 = (wr - el).length
        rings, mats = [], []
        for s, r in S['arm']:
            if s <= L1:
                c = sh + (el - sh).normalized() * s
                t = (el - sh).normalized()
                if s > L1 - 0.04:  # blend direction around elbow
                    t = t.lerp((wr - el).normalized(), (s - (L1 - 0.04)) / 0.08).normalized()
            else:
                c = el + (wr - el).normalized() * (s - L1)
                t = (wr - el).normalized()
                if s < L1 + 0.04:
                    t = (el - sh).normalized().lerp(t, 0.5 + (s - L1) / 0.08).normalized()
            N = (V((0, 1, 0)) - t * t.y).normalized()
            B = t.cross(N)
            rx = r * (1.0 if s < 0.25 else 1.08)
            rings.append((c, N, B, rx, r, r, s))
        for i in range(len(rings) - 1):
            mats.append(0 if S['arm'][i][0] < S['sleeve'] else 1)
        bm = loft(rings, 12, mats, cap_start=True, cap_end=True)
        bones = ['Chest', 'Shoulder.' + side, 'UpperArm.' + side, 'LowerArm.' + side, 'Hand.' + side]
        return self.make_obj('arm' + side, bm, ['Shirt', 'Skin'], bones, k=0.03,
                             penalty={'Chest': 0.03, 'Hand.' + side: 0.01})

    def hand_frame(self, side):
        wr, tip, _ = self.J['Hand.' + side]
        A = (tip - wr).normalized()
        W = (V((0, 1, 0)) - A * A.y).normalized()  # width axis (front/back)
        T = A.cross(W)
        sx = 1 if side == 'L' else -1
        n_palm = (V((-sx, 0, 0)) - A * (-sx * A.x)).normalized()
        if T.dot(n_palm) < 0:
            T = -T
        return wr, A, W, T  # T points to the palm side

    def build_hand(self, side):
        S = self.S
        wr, A, W, T = self.hand_frame(side)
        rings = []
        for s, w, t in S['handp']:
            rings.append((wr + A * s + T * 0.002, W, T, w, t, t * 0.9, s))
        bm = loft(rings, 10, [0] * (len(rings) - 1))
        # thumb on the front side (-Y), palm side
        front = -W if W.y > 0 else W
        pts = [wr + A * 0.03 + front * 0.026 + T * 0.006,
               wr + A * 0.065 + front * 0.042 + T * 0.014,
               wr + A * 0.095 + front * 0.046 + T * 0.02]
        th = tube(pts, [0.012, 0.0105, 0.0085], segs=6)
        self._append(bm, th, 0)
        return self.make_obj('hand' + side, bm, ['Skin'], ['LowerArm.' + side, 'Hand.' + side], k=0.02)

    def build_leg(self, side):
        S = self.S
        sx = 1 if side == 'L' else -1
        hp, kn, _ = self.J['UpperLeg.' + side]
        _, an, _ = self.J['LowerLeg.' + side]
        pts = [hp + V((0, 0, 0.1)), hp, kn, an, an - V((0, 0, 0.1))]
        rings = []
        for z, rx, rf, rb in S['legs']:
            c = path_point(pts, z)
            c.x = sx * (abs(c.x) + (0.004 if z > 0.75 else 0.0))
            rings.append((c, V((1, 0, 0)), V((0, 1, 0)), rx, rf, rb, z))
        bm = loft(rings, 14, [0] * (len(rings) - 1))
        bones = ['Hips', 'UpperLeg.' + side, 'LowerLeg.' + side]
        return self.make_obj('leg' + side, bm, ['Pants'], bones, k=0.03, penalty={'Hips': 0.02})

    def build_shoe(self, side):
        S = self.S
        sx = 1 if side == 'L' else -1
        an = self.J['Foot.' + side][0]
        rings = []
        for y, hw, b, t in S['shoe']:
            c = V((an.x, y, (b + t) / 2))
            rings.append((c, V((1, 0, 0)), V((0, 0, 1)), hw, (t - b) / 2, (t - b) / 2, y))
        bm = loft(rings, 12, [0] * (len(rings) - 1), superp=3.0)
        for v in bm.verts:  # slight outward toe angle
            d = -(v.co.y - an.y)
            v.co.x += sx * 0.08 * max(0.0, d)
        return self.make_obj('shoe' + side, bm, ['Shoes'], rigid='Foot.' + side)

    # ------------------------------------------------------------ accessories
    def hair_cap(self, name, hl_front, hl_side, hl_back, inflate, vol, thick, mat='Hair', segs=20, rows=7):
        """Shell over the skull down to a smooth hairline. hairline = uz threshold by azimuth."""
        bm = _bm()

        def hl(a):
            dy = math.sin(a)
            if dy < 0:
                return hl_side + (hl_front - hl_side) * (-dy) ** 1.5
            return hl_side + (hl_back - hl_side) * dy ** 1.2
        top = bm.verts.new(self.head_pt(V((0, 0, 1)), inflate + vol))
        self._last_rows = rows
        grid = []
        for s in range(segs):
            a = TAU * s / segs
            pmax = math.acos(max(-0.99, min(0.99, hl(a))))
            col = []
            for i in range(1, rows + 1):
                phi = pmax * i / rows
                u = V((math.sin(phi) * math.cos(a), math.sin(phi) * math.sin(a), math.cos(phi)))
                extra = vol * max(0.0, u.z) ** 2 * (1.0 if i < rows else 0.4)
                col.append(bm.verts.new(self.head_pt(u, inflate + extra)))
            grid.append(col)
        for s in range(segs):
            s1 = (s + 1) % segs
            bm.faces.new([top, grid[s][0], grid[s1][0]])
            for i in range(rows - 1):
                bm.faces.new([grid[s][i], grid[s][i + 1], grid[s1][i + 1], grid[s1][i]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # ensure outward
        c = V(self.S['head_c'])
        f0 = bm.faces[0]
        if f0.normal.dot(f0.calc_center_median() - c) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        if thick > 0:
            bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=thick)
        return bm

    def build_hair(self, female):
        objs = []
        S = self.S
        c = V(S['head_c'])
        W, D, H = S['head_r']
        if not female:
            bm = self.hair_cap('Hair_Short', 0.38, 0.2, -0.52, 0.013, 0.03, 0.012)
            objs.append(self.make_obj('Hair_Short', bm, ['Hair'], rigid='Head'))
            bm = self.hair_cap('Hair_Buzz', 0.5, 0.25, -0.45, 0.004, 0.0, 0.0, rows=6)
            objs.append(self.make_obj('Hair_Buzz', bm, ['Hair'], rigid='Head'))
        else:
            # long: cap + back curtain
            bm = self.hair_cap('Hair_Long', 0.5, -0.05, -0.55, 0.013, 0.014, 0.012)
            cur = self.curtain()
            self._append(bm, cur, 0)
            neck_z = c.z - 0.16

            def wf(p):
                t = max(0.0, min(1.0, (p.z - (neck_z - 0.06)) / 0.12))
                if t >= 0.999:
                    return [('Head', 1.0)]
                if t <= 0.001:
                    return [('Chest', 1.0)]
                return [('Head', t), ('Chest', 1 - t)]
            objs.append(self.make_obj('Hair_Long', bm, ['Hair'], wfunc=wf))
            bm = self.hair_cap('Hair_Bun', 0.52, 0.05, -0.5, 0.008, 0.008, 0.008)
            u = V((0, 0.55, 0.62)).normalized()
            p = self.head_pt(u, 0.035)
            bun = sphere(1.0, segs=10, rings=6)
            for v in bun.verts:
                v.co = p + V((v.co.x * 0.048, v.co.y * 0.042, v.co.z * 0.044))
            self._append(bm, bun, 0)
            # hair tie ring
            ring = tube([p + V((0.04 * math.cos(a), -0.028, 0.04 * math.sin(a)) ) for a in [TAU * i / 10 for i in range(10)]],
                        0.006, segs=5, closed=True)
            self._append(bm, ring, 0)
            objs.append(self.make_obj('Hair_Bun', bm, ['Hair'], rigid='Head'))
        return objs

    def curtain(self):
        S = self.S
        c = V(S['head_c'])
        W, D, H = S['head_r']
        a0, a1, na = math.radians(-28), math.radians(208), 14
        levels = [  # dz from head centre, rx, ry, cy, flare
            (0.03, W + 0.016, D + 0.016, 0.0),
            (-0.04, W + 0.020, D + 0.010, 0.004),
            (-0.10, W + 0.018, 0.088, 0.016),
            (-0.16, W + 0.026, 0.086, 0.028),
            (-0.22, W + 0.034, 0.082, 0.036),
            (-0.28, W + 0.030, 0.076, 0.042),
            (-0.31, W + 0.018, 0.068, 0.046),
        ]
        bm = _bm()
        rows = []
        for dz, rx, ry, cy in levels:
            row = []
            for i in range(na + 1):
                a = a0 + (a1 - a0) * i / na
                y = math.sin(a) * ry
                row.append(bm.verts.new(c + V((math.cos(a) * rx, cy + y, dz))))
            rows.append(row)
        for j in range(len(rows) - 1):
            for i in range(na):
                bm.faces.new([rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        f0 = bm.faces[len(bm.faces) // 2]
        if f0.normal.dot(f0.calc_center_median() - V((c.x, c.y + 0.03, f0.calc_center_median().z))) < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.014)
        return bm

    def build_cap(self):
        bm = self.hair_cap('Cap', 0.22, 0.05, -0.12, 0.02, 0.004, 0.006, segs=20, rows=5)
        S = self.S
        c = V(S['head_c'])
        # brim
        brim = _bm()
        n = 12
        inner, outer = [], []
        for i in range(n + 1):
            a = math.radians(-90 - 75 + 150 * i / n)
            dy = math.sin(a)
            hlz = 0.05 + (0.22 - 0.05) * (-dy) ** 1.5
            phi = math.acos(hlz)
            u = V((math.sin(phi) * math.cos(a), math.sin(phi) * math.sin(a), math.cos(phi)))
            p = self.head_pt(u, 0.021)
            radial = V((math.cos(a), math.sin(a), 0))
            ln = 0.085 * math.cos(math.radians((150 * i / n - 75))) ** 0.7
            q = p + radial * ln + V((0, 0, -0.014 * (ln / 0.085)))
            inner.append(brim.verts.new(p))
            outer.append(brim.verts.new(q))
        for i in range(n):
            brim.faces.new([inner[i], inner[i + 1], outer[i + 1], outer[i]])
        bmesh.ops.recalc_face_normals(brim, faces=brim.faces)
        if brim.faces[0].normal.z < 0:
            bmesh.ops.reverse_faces(brim, faces=brim.faces)
        bmesh.ops.solidify(brim, geom=list(brim.faces), thickness=0.007)
        self._append(bm, brim, 0)
        btn = sphere(0.008, center=tuple(self.head_pt(V((0, 0, 1)), 0.026)), segs=8, rings=4)
        self._append(bm, btn, 0)
        return self.make_obj('Cap', bm, ['Cap'], rigid='Head')

    def build_headphones(self):
        S = self.S
        c = V(S['head_c'])
        W, D, H = S['head_r']
        bm = _bm()
        pts = []
        for i in range(13):
            t = math.pi * i / 12
            pts.append(c + V((math.cos(t) * (W + 0.03), 0.01, 0.005 + math.sin(t) * (H + 0.022))))
        self._append(bm, tube(pts, 0.009, segs=6), 0)
        for sx in (1, -1):
            cup = lathe([(0, 0), (0.036, 0), (0.042, 0.008), (0.043, 0.024), (0.036, 0.032), (0, 0.033)], 12,
                        Matrix.Translation(c + V((sx * (W + 0.006), 0.01, 0.0))) @ Matrix.Rotation(sx * math.pi / 2, 4, 'Y'))
            self._append(bm, cup, 0)
            yoke = tube([c + V((sx * (W + 0.03), 0.01, 0.005)), c + V((sx * (W + 0.03), 0.01, -0.02))], 0.008, segs=6)
            self._append(bm, yoke, 0)
        return self.make_obj('Headphones', bm, ['Headphones'], rigid='Head')

    def build_flashlight(self):
        wr, A, W, T = self.hand_frame('R')
        fwd = -W if W.y > 0 else W
        g = wr + A * 0.075 + T * 0.018
        bm = _bm()
        M = Matrix.Translation(g - fwd * 0.05) @ fwd.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        body = lathe([(0, 0), (0.014, 0), (0.016, 0.006), (0.016, 0.13), (0.023, 0.16), (0.024, 0.19),
                      (0.020, 0.192), (0, 0.192)], 12, M, mats=[0, 0, 0, 0, 0, 0, 1])
        body.verts.index_update()
        self._append_keepmats(bm, body)
        return self.make_obj('Flashlight', bm, ['Flashlight', 'Lens'], rigid='Hand.R')

    def _append_keepmats(self, dst, src):
        src.verts.index_update()
        vm = [dst.verts.new(v.co) for v in src.verts]
        for f in src.faces:
            nf = dst.faces.new([vm[v.index] for v in f.verts])
            nf.material_index = f.material_index
        src.free()

    def torso_bones_w(self, p):
        bones = ['Hips', 'Spine', 'Chest', 'Neck', 'Shoulder.L', 'Shoulder.R']
        return self.weights_for(p, bones, 0.035, {'Neck': 0.02})

    def build_vest(self):
        S = self.S
        top_inner = S['torso'][-1]
        zb = S['hem'] + 0.02
        stripes = [(zb + 0.11, zb + 0.14), (zb + 0.22, zb + 0.25)]
        z_top = S['torso'][-2][0]
        zs = [r[0] for r in S['torso'] if zb < r[0] <= z_top]
        zs = sorted(set(zs + [zb] + [z for s in stripes for z in s]))
        rings, mats = [], []
        # bottom inner lip
        rx, rf, rb, cy = self.torso_ring(zb, 0.003)
        rings.append((V((0, cy, zb)), V((1, 0, 0)), V((0, 1, 0)), rx, rf, rb, zb))
        for z in zs:
            rx, rf, rb, cy = self.torso_ring(z, 0.014)
            rings.append((V((0, cy, z)), V((1, 0, 0)), V((0, 1, 0)), rx, rf, rb, z))
        # shoulder top towards the neck
        _, rx, rf, rb, cy = top_inner
        zt = top_inner[0] - 0.008
        rings.append((V((0, cy, zt)), V((1, 0, 0)), V((0, 1, 0)), rx + 0.03, rf + 0.025, rb + 0.025, zt))
        rings.append((V((0, cy, zt)), V((1, 0, 0)), V((0, 1, 0)), rx + 0.012, rf + 0.008, rb + 0.008, zt + 0.01))
        allz = [r[6] for r in rings]
        for i in range(len(rings) - 1):
            zm = (allz[i] + allz[i + 1]) / 2
            mats.append(1 if any(a <= zm <= b for a, b in stripes) and i > 0 else 0)
        bm = loft(rings, 22, mats, cap_start=False, cap_end=False, superp=2.3)
        for v in bm.verts:
            self.bust(v.co)
        return self.make_obj('Vest', bm, ['Vest', 'VestStripe'], wfunc=self.torso_bones_w)

    def build_apron(self):
        S = self.S
        hip_z = S['hip'][2]
        z_top = S['bust_z'] + 0.09
        z_bot = S['knee'][2] + 0.05
        n_rows = 10
        na = 10
        bm = _bm()
        rows = []
        zw = S['hem'] + 0.02
        for j in range(n_rows + 1):
            z = z_top + (z_bot - z_top) * j / n_rows
            if z >= hip_z + 0.02:
                rx, rf, rb, cy = self.torso_ring(z, 0.012)
            else:
                rx, rf, rb, cy = self.torso_ring(hip_z + 0.02, 0.012)
                dz = hip_z + 0.02 - z
                rx += 0.02 + dz * 0.06
                rf += 0.025 + 0.03 * min(1.0, dz / 0.15) + dz * 0.05
            half = math.radians(42 if z > zw + 0.06 else (78 if z < zw - 0.02 else 42 + 36 * (zw + 0.06 - z) / 0.08))
            row = []
            for i in range(na + 1):
                a = -math.pi / 2 - half + 2 * half * i / na
                ca, sa = math.cos(a), math.sin(a)
                ca = math.copysign(abs(ca) ** (2 / 2.3), ca)
                sa = math.copysign(abs(sa) ** (2 / 2.3), sa)
                row.append(bm.verts.new(V((rx * ca, cy + rf * sa, z))))
            rows.append(row)
        for row in rows:
            for v in row:
                self.bust(v.co)
        for j in range(n_rows):
            for i in range(na):
                bm.faces.new([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bm.faces[0].normal.y > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.005)
        # neck strap
        tl, tr = rows[0][0].co.copy(), rows[0][-1].co.copy()
        nz = S['torso'][-1][0]
        strap = [tr, V((0.06, -0.035, nz - 0.01)), V((0.0, 0.06, nz + 0.005)), V((-0.06, -0.035, nz - 0.01)), tl]
        strap = [strap[0], strap[0].lerp(strap[1], 0.5) + V((0, 0, 0.0)), strap[1], strap[2], strap[3],
                 strap[4].lerp(strap[3], 0.5), strap[4]]
        self._append(bm, tube(strap, 0.006, segs=5), 0)
        # waist tie
        rx, rf, rb, cy = self.torso_ring(zw, 0.012)
        tie = []
        for i in range(15):
            a = math.radians(-20 + 220 * i / 14)
            tie.append(V((rx * math.cos(a), cy + rb * math.sin(a), zw)))
        self._append(bm, tube(tie, 0.007, segs=5), 0)

        def wf(p):
            if p.z >= hip_z:
                return self.torso_bones_w(p)
            f = max(0.0, min(1.0, (hip_z - p.z) / 0.25))
            t = max(0.0, min(1.0, 0.5 + p.x / 0.25))
            out = [('Hips', 1 - 0.5 * f)]
            if f > 0:
                out += [('UpperLeg.L', 0.5 * f * t), ('UpperLeg.R', 0.5 * f * (1 - t))]
            return [(b, w) for b, w in out if w > 0.001]
        return self.make_obj('Apron', bm, ['Apron'], wfunc=wf)


# ======================================================================= armature
def build_armature(body):
    arm = bpy.data.armatures.new('Armature')
    ob = bpy.data.objects.new('Armature', arm)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    order = ['Hips', 'Spine', 'Chest', 'Neck', 'Head']
    for s in ('L', 'R'):
        order += ['Shoulder.' + s, 'UpperArm.' + s, 'LowerArm.' + s, 'Hand.' + s]
    for s in ('L', 'R'):
        order += ['UpperLeg.' + s, 'LowerLeg.' + s, 'Foot.' + s]
    for n in order:
        h, t, p = body.J[n]
        eb = arm.edit_bones.new(n)
        eb.head, eb.tail, eb.roll = h, t, 0.0
        if p:
            eb.parent = arm.edit_bones[p]
            eb.use_connect = (arm.edit_bones[p].tail - h).length < 1e-5
    bpy.ops.object.mode_set(mode='OBJECT')
    return ob, order


# ======================================================================= posing
def rq(axis, deg):
    return Quaternion(V(axis), math.radians(deg))


def E(x=0.0, y=0.0, z=0.0):
    return Euler((math.radians(x), math.radians(y), math.radians(z)), 'XYZ').to_quaternion()


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def wrap(d):
    return (d + 0.5) % 1.0 - 0.5


def pulse(t, c, w):
    return math.exp(-(wrap(t - c) / w) ** 2)


class Rig:
    def __init__(self, ob, order):
        self.ob = ob
        self.order = order
        self.H, self.T, self.Q, self.P, self.L, self.dir = {}, {}, {}, {}, {}, {}
        for b in ob.data.bones:
            n = b.name
            self.H[n] = b.head_local.copy()
            self.T[n] = b.tail_local.copy()
            self.Q[n] = b.matrix_local.to_quaternion()
            self.P[n] = b.parent.name if b.parent else None
            self.L[n] = (self.T[n] - self.H[n]).length
            self.dir[n] = (self.T[n] - self.H[n]).normalized()


class Pose:
    def __init__(self, rig):
        self.r = rig
        self.D = {}
        self.off = V()

    def Dg(self, b):
        while b is not None and b not in self.D:
            b = self.r.P[b]
        return self.D[b] if b is not None else Quaternion()

    def head(self, b):
        p = self.r.P[b]
        if p is None:
            return self.r.H[b] + self.off
        return self.head(p) + self.Dg(p) @ (self.r.H[b] - self.r.H[p])

    def tail(self, b):
        return self.head(b) + self.Dg(b) @ (self.r.T[b] - self.r.H[b])

    def point(self, b, rest_pt):
        """posed position of a rest-space point rigidly attached to bone b"""
        return self.head(b) + self.Dg(b) @ (rest_pt - self.r.H[b])

    def rel(self, b, q):
        self.D[b] = self.Dg(self.r.P[b]) @ q

    def absq(self, b, q):
        self.D[b] = q

    def aim(self, b, d):
        carried = self.Dg(self.r.P[b])
        cur = carried @ self.r.dir[b]
        self.D[b] = cur.rotation_difference(V(d).normalized()) @ carried

    def ik(self, up, lo, target, pole):
        P = self.head(up)
        L1, L2 = self.r.L[up], self.r.L[lo]
        v = target - P
        d = max(abs(L1 - L2) + 1e-3, min(L1 + L2 - 1e-4, v.length))
        vh = v.normalized()
        n = V(pole) - vh * V(pole).dot(vh)
        n = n.normalized()
        ca = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)
        sa = math.sqrt(max(0.0, 1 - ca * ca))
        K = P + (vh * ca + n * sa) * L1
        self.aim(up, K - P)
        self.aim(lo, P + vh * d - K)

    def orient(self, b, A_des, n_des, A_rest, n_rest):
        """absolute rotation mapping rest (bone dir, palm normal) to desired."""
        def frame(A, n):
            A = V(A).normalized()
            n = (V(n) - A * V(n).dot(A)).normalized()
            return Matrix((A, n, A.cross(n))).transposed()
        M = frame(A_des, n_des) @ frame(A_rest, n_rest).inverted()
        self.D[b] = M.to_quaternion()


def apply_pose(rig, pose, prev):
    pbs = rig.ob.pose.bones
    for b in rig.order:
        Rrel = pose.Dg(rig.P[b]).inverted() @ pose.Dg(b) if rig.P[b] else pose.Dg(b)
        q = rig.Q[b].inverted() @ Rrel @ rig.Q[b]
        if b in prev and prev[b].dot(q) < 0:
            q = -q
        prev[b] = q
        pbs[b].rotation_mode = 'QUATERNION'
        pbs[b].rotation_quaternion = q
        pbs[b].location = V()
    pbs['Hips'].location = rig.Q['Hips'].inverted() @ pose.off


# ======================================================================= animation library
class Anim:
    def __init__(self, rig, body):
        self.r = rig
        self.b = body
        self.S = body.S
        S = body.S
        self.ankle0 = {s: rig.H['Foot.' + s].copy() for s in 'LR'}
        self.toe0 = {s: rig.T['Foot.' + s].copy() for s in 'LR'}
        wr = {s: body.hand_frame(s) for s in 'LR'}
        self.hand_rest = {s: (wr[s][1], wr[s][3]) for s in 'LR'}  # A, palm normal

    # -- helpers
    def legs(self, p, ankles, pitches=None, pole=(0, -1, 0.0)):
        for s in 'LR':
            p.ik('UpperLeg.' + s, 'LowerLeg.' + s, ankles[s], pole)
            ph = (pitches or {}).get(s, 0.0)
            yaw = p.Dg('Hips').to_euler('ZXY').z * 0.5
            p.absq('Foot.' + s, rq((0, 0, 1), math.degrees(yaw)) @ rq((1, 0, 0), -ph))

    def arm_hang(self, p, s, swing=0.0, spread=9.0, bend=14.0, twist_with_chest=True):
        sx = 1 if s == 'L' else -1
        Dc = p.Dg('Chest')
        sw, sp, bd = math.radians(swing), math.radians(spread), math.radians(swing + bend)
        up = V((sx * math.sin(sp), -math.sin(sw), -math.cos(sp) * math.cos(sw)))
        lo = V((sx * math.sin(sp) * 0.6, -math.sin(bd), -math.cos(bd)))
        p.aim('UpperArm.' + s, Dc @ up)
        p.aim('LowerArm.' + s, Dc @ lo)
        p.rel('Hand.' + s, E(0, 0, 0))

    def hand_orient(self, p, s, A_des, n_des):
        A0, n0 = self.hand_rest[s]
        p.orient('Hand.' + s, A_des, n_des, A0, n0)

    # -- clips (t in [0,1))
    def idle(self, t):
        p = Pose(self.r)
        w = math.sin(TAU * t)
        p.off = V((0.014 * w, 0.0, -0.012 - 0.003 * math.sin(TAU * t * 2)))
        p.rel('Hips', E(0, -2.0 * w, 1.5 * w))
        p.rel('Spine', E(1.0, 2.2 * w, -1.0 * w))
        p.rel('Chest', E(-1.2 * math.sin(TAU * t), 0.4 * w, 0))
        p.rel('Neck', E(1.0, 0, 0))
        p.rel('Head', E(2.0 + 1.5 * math.sin(TAU * t + 2), 0, 6.0 * math.sin(TAU * t + 1.0)))
        sh = 1.2 * math.sin(TAU * t)
        p.rel('Shoulder.L', E(0, -sh, 0))
        p.rel('Shoulder.R', E(0, sh, 0))
        self.legs(p, {s: self.ankle0[s] for s in 'LR'})
        self.arm_hang(p, 'L', swing=1.5 * math.sin(TAU * t + 0.5), spread=8, bend=12)
        self.arm_hang(p, 'R', swing=1.5 * math.sin(TAU * t + 0.9), spread=8, bend=14)
        return p

    def walk_foot(self, s, ph):
        """ankle position (world, relative to stance) and pitch for leg phase ph in [0,1)."""
        Sx = 0.52
        st = 0.6
        a0 = self.ankle0[s]
        heel_r = V((a0.x, a0.y + 0.05, 0.0))
        ball_r = V((a0.x, self.toe0[s].y, 0.0))

        def g(pp):
            return -Sx / 2 + Sx * (pp / st)

        def stance(pp):
            gy = g(pp)
            if pp < 0.08:
                phi = 14.0 * (1 - pp / 0.08)
                piv = heel_r + V((0, gy, 0))
                ank = piv + rq((1, 0, 0), -phi) @ (a0 - heel_r)
            elif pp < 0.42:
                phi = 0.0
                ank = a0 + V((0, gy, 0))
            else:
                k = (pp - 0.42) / (st - 0.42)
                phi = -38.0 * k ** 1.3
                piv = ball_r + V((0, gy, 0))
                ank = piv + rq((1, 0, 0), -phi) @ (a0 - ball_r)
            return ank, phi
        if ph < st:
            return stance(ph)
        u = (ph - st) / (1 - st)
        A0, p0 = stance(st - 1e-6)
        A1, p1 = stance(0.0)
        su = smooth(u)
        ank = A0.lerp(A1, su) + V((0, 0, 0.075 * math.sin(math.pi * u ** 0.85)))
        phi = p0 + (p1 - p0) * smooth(u * 1.3)
        return ank, phi

    def walk(self, t):
        p = Pose(self.r)
        c, s2 = math.cos(TAU * t), math.sin(TAU * t)
        p.off = V((0.016 * s2, 0.0, -0.028 - 0.014 * math.cos(2 * TAU * t)))
        p.rel('Hips', E(2.0, 2.5 * s2, -6.0 * c))
        p.rel('Spine', E(2.0, -2.0 * s2, 5.0 * c))
        p.rel('Chest', E(1.0 + 1.0 * math.cos(2 * TAU * t), -0.6 * s2, 5.0 * c))
        p.rel('Neck', E(-1.0, 0, -2.0 * c))
        p.rel('Head', E(-1.0, 0, -2.0 * c))
        ankles, pitches = {}, {}
        for s, o in (('L', 0.0), ('R', 0.5)):
            a, ph = self.walk_foot(s, (t + o) % 1.0)
            ankles[s], pitches[s] = a, ph
        self.legs(p, ankles, pitches)
        self.arm_hang(p, 'L', swing=-17 * c, spread=7, bend=12 + 10 * max(0, -c))
        self.arm_hang(p, 'R', swing=17 * c, spread=7, bend=12 + 10 * max(0, c))
        return p

    def dance(self, t, hype=False):
        p = Pose(self.r)
        b = 0.5 + 0.5 * math.cos(2 * TAU * t)  # 1 on the beat (frames 0, 15)
        s1 = math.sin(TAU * t)
        drop = (0.07 if hype else 0.045) * b ** 1.5
        p.off = V((0.035 * s1, 0.0, -0.025 - drop))
        p.rel('Hips', E(3.0 * b, 4.0 * s1, 10.0 * s1))
        p.rel('Spine', E(2.0 + 3.0 * b, -6.0 * s1, -4.0 * s1))
        if hype:
            p.rel('Chest', E(-6.0 + 4.0 * b, 2.0 * s1, -4.0 * s1))
            p.rel('Neck', E(-6.0 + 6 * b, 0, 0))
            p.rel('Head', E(-8.0 + 10.0 * b, 0, 0))
        else:
            p.rel('Chest', E(2.0 * b, 6.0 * math.sin(TAU * t + math.pi / 2), -5.0 * s1))
            p.rel('Neck', E(4.0 * b, 0, 0))
            p.rel('Head', E(6.0 * b, -3.0 * s1, 4.0 * s1))
        p.rel('Shoulder.L', E(0, -7.0 * (0.5 + 0.5 * s1) - (4 if hype else 0), 0))
        p.rel('Shoulder.R', E(0, 7.0 * (0.5 - 0.5 * s1) + (4 if hype else 0), 0))
        w = 0.13 if hype else 0.12
        self.legs(p, {'L': V((w, 0.0, self.ankle0['L'].z)), 'R': V((-w, 0.02, self.ankle0['R'].z))}, pole=(0, -1, 0))
        # knees out a bit
        Dc = p.Dg('Chest')
        for s, sx in (('L', 1), ('R', -1)):
            sh = p.head('UpperArm.' + s)
            if hype:
                reach = 0.47 + 0.065 * b
                d = (Dc @ V((sx * 0.32, -0.12, 1.0))).normalized()
                tgt = sh + d * reach
                p.ik('UpperArm.' + s, 'LowerArm.' + s, tgt, Dc @ V((sx * 1.0, 0.3, -0.2)))
                self.hand_orient(p, s, Dc @ V((sx * 0.1, -0.05, 1.0)), Dc @ V((0, -1, 0)))
            else:
                ph = s1 * sx
                local = V((sx * 0.13 + 0.07 * s1, -0.27 - 0.05 * b, -0.06 + 0.11 * ph))
                tgt = p.head('Chest') + Dc @ V((0, 0, 0.12)) + Dc @ local
                p.ik('UpperArm.' + s, 'LowerArm.' + s, tgt, Dc @ V((sx * 1.0, 0.7, -0.8)))
                self.hand_orient(p, s, Dc @ V((-sx * 0.25, -1.0, 0.15)), Dc @ V((-sx * 0.3, 0, -1)))
        return p

    def sit(self, t):
        p = Pose(self.r)
        S = self.S
        hip_z = S['hip'][2]
        w = math.sin(TAU * t)
        drop = hip_z - S['sit_hip']
        p.off = V((0.0, 0.0, -drop - 0.004 * math.sin(TAU * t * 2)))
        p.rel('Hips', E(-12.0, 0, 0))
        p.rel('Spine', E(5.0, 0, 0))
        p.rel('Chest', E(-1.0 - 1.0 * w, 0, 1.0 * w))
        p.rel('Neck', E(2.0, 0, 0))
        p.rel('Head', E(1.0 + 2.0 * math.sin(TAU * t + 1), 0, 9.0 * math.sin(TAU * t + 0.4)))
        L1 = self.r.L['UpperLeg.L']
        ank = {}
        for s, sx in (('L', 1), ('R', -1)):
            hj = p.head('UpperLeg.' + s)
            ank[s] = V((sx * (abs(hj.x) + 0.03), hj.y - L1 - 0.02, self.ankle0[s].z))
        self.legs(p, ank, pole=(0, -1, 1.2))
        for s, sx in (('L', 1), ('R', -1)):
            knee = p.head('LowerLeg.' + s)
            hj = p.head('UpperLeg.' + s)
            tgt = hj.lerp(knee, 0.55) + V((sx * 0.025, 0.0, 0.10))
            tgt.z += 0.006 * math.sin(TAU * t + (0 if s == 'L' else 2))
            Dc = p.Dg('Chest')
            p.ik('UpperArm.' + s, 'LowerArm.' + s, tgt, V((sx * 0.6, 1.0, -0.3)))
            self.hand_orient(p, s, V((sx * 0.05, -1.0, -0.35)), V((0, 0, -1)))
        return p

    def serve(self, t):
        p = Pose(self.r)
        w = math.sin(TAU * t)
        p.off = V((0.01 * w, 0.04, -0.02))
        p.rel('Hips', E(3.0, -1.0 * w, 0))
        p.rel('Spine', E(5.0, 1.0 * w, 0))
        p.rel('Chest', E(4.0, 0, 3.0 * math.sin(TAU * 2 * t)))
        p.rel('Neck', E(3.0, 0, 0))
        p.rel('Head', E(9.0, 0, -6.0 + 3 * math.sin(TAU * t)))
        self.legs(p, {s: self.ankle0[s] for s in 'LR'})
        a = TAU * 2 * t
        S = self.S
        cz = 1.075 if S['name'] == 'human_m' else 1.07
        tgt_r = V((-0.10 + 0.075 * math.cos(a), -0.36 + 0.05 * math.sin(a), cz + 0.03))
        tgt_l = V((0.17 + 0.015 * math.sin(TAU * t), -0.30, cz + 0.035))
        p.ik('UpperArm.R', 'LowerArm.R', tgt_r, V((-0.7, 1.0, -0.6)))
        p.ik('UpperArm.L', 'LowerArm.L', tgt_l, V((0.7, 1.0, -0.6)))
        self.hand_orient(p, 'R', V((0.15, -1.0, -0.25)), V((0, 0, -1)))
        self.hand_orient(p, 'L', V((-0.25, -1.0, -0.2)), V((0, 0, -1)))
        return p

    def dj(self, t):
        p = Pose(self.r)
        b = 0.5 + 0.5 * math.cos(2 * TAU * t)
        p.off = V((0.0, 0.0, -0.02 - 0.022 * b))
        p.rel('Hips', E(2.0 + 1.5 * b, 0, -4.0))
        p.rel('Spine', E(4.0, 0, -3.0))
        p.rel('Chest', E(2.0, 2.0, 0))
        p.rel('Neck', E(1.0 + 4 * b, 4.0, 0))
        p.rel('Head', E(1.0 + 8.0 * b, 8.0, -4.0))
        self.legs(p, {'L': V((0.12, 0.0, self.ankle0['L'].z)), 'R': V((-0.11, 0.03, self.ankle0['R'].z))})
        S = self.S
        tgt_r = V((-0.28, -0.36 + 0.018 * math.sin(2 * TAU * t), 1.07 + 0.012 * b))
        p.ik('UpperArm.R', 'LowerArm.R', tgt_r, V((-0.8, 1.0, -0.5)))
        self.hand_orient(p, 'R', V((0.2, -1.0, -0.35)), V((0, 0, -1)))
        W = S['head_r'][0]
        ear = p.point('Head', V(S['head_c']) + V((W + 0.045, 0.012, -0.012)))
        Dh = p.Dg('Head')
        p.ik('UpperArm.L', 'LowerArm.L', ear - (Dh @ V((0, 0, 0.075))), V((1.0, 0.2, -0.6)))
        self.hand_orient(p, 'L', Dh @ V((-0.1, -0.15, 1.0)), Dh @ V((-1, 0, 0)))
        return p

    def fight(self, t):
        p = Pose(self.r)
        eR = pulse(t, 0.22, 0.075)
        eL = pulse(t, 0.68, 0.065)
        bob = math.sin(2 * TAU * t)
        p.off = V((0.0, 0.02 - 0.03 * (eR + eL), -0.06 - 0.012 * bob))
        p.rel('Hips', E(6.0, 0, -14.0 + 8.0 * eR - 4 * eL))
        p.rel('Spine', E(5.0 + 6 * (eR + eL), 0, 10.0 + 10.0 * eR - 10.0 * eL))
        p.rel('Chest', E(4.0, 0, 8.0 + 12.0 * eR - 8.0 * eL))
        p.rel('Neck', E(6.0, 0, -8.0))
        p.rel('Head', E(4.0, 0, -10.0 - 6 * eR + 4 * eL))
        self.legs(p, {'L': V((0.12, -0.16, self.ankle0['L'].z)), 'R': V((-0.12, 0.17, self.ankle0['R'].z + 0.025))},
                  pitches={'R': -12.0})
        S = self.S
        top = S['head_c'][2]
        gL, gR = V((0.10, -0.26, top - 0.17)), V((-0.06, -0.22, top - 0.20))
        pL, pR = V((0.05, -0.62, top - 0.15)), V((-0.02, -0.62, top - 0.17))
        tl = gL.lerp(pL, eL)
        tr = gR.lerp(pR, eR)
        p.ik('UpperArm.L', 'LowerArm.L', tl, V((0.8, 0.4, -1.0)))
        p.ik('UpperArm.R', 'LowerArm.R', tr, V((-0.8, 0.4, -1.0)))
        self.hand_orient(p, 'L', V((0.0, -1.0, 0.2)).lerp(V((0, -1, 0)), eL), V((1, 0, 0)))
        self.hand_orient(p, 'R', V((0.0, -1.0, 0.2)).lerp(V((0, -1, 0)), eR), V((-1, 0, 0)))
        return p

    def calm(self, t):
        p = Pose(self.r)
        w = math.sin(TAU * t)
        pat = math.sin(2 * TAU * t)
        p.off = V((0.008 * w, 0.0, -0.018))
        p.rel('Hips', E(0, -1.5 * w, 3.0))
        p.rel('Spine', E(2.0, 1.5 * w, 4.0))
        p.rel('Chest', E(1.0, 0, 3.0))
        p.rel('Neck', E(1.0, 0, -3.0))
        p.rel('Head', E(-2.0 + 2 * pat, 0, -4.0 + 7.0 * math.sin(2 * TAU * t + 0.5)))
        self.legs(p, {'L': V((0.13, -0.03, self.ankle0['L'].z)), 'R': V((-0.13, 0.04, self.ankle0['R'].z))})
        S = self.S
        sh = S['shoulder'][2]
        tgt = V((0.21, -0.44, sh - 0.20 + 0.045 * pat))
        p.ik('UpperArm.L', 'LowerArm.L', tgt, V((1.0, 0.5, -0.8)))
        self.hand_orient(p, 'L', V((0.08, -0.25 + 0.1 * pat, 1.0)), V((0.0, -1.0, 0.0)))
        self.arm_hang(p, 'R', swing=22, spread=10, bend=32)
        p.rel('Hand.R', E(-10, 0, 0))
        return p


CLIPS = [  # name, frames, method
    ('Idle', 60, 'idle'), ('Walk', 30, 'walk'), ('Dance', 30, 'dance'), ('DanceHype', 30, 'hype'),
    ('Sit', 60, 'sit'), ('Serve', 60, 'serve'), ('DJ', 30, 'dj'), ('Fight', 30, 'fight'), ('Calm', 60, 'calm'),
]


def bake_actions(rig, anim):
    ob = rig.ob
    ob.animation_data_create()
    report = {}
    for name, n, meth in CLIPS:
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        ob.animation_data.action = act
        prev = {}
        for f in range(n + 1):
            t = (f % n) / n
            if meth == 'hype':
                pose = anim.dance(t, hype=True)
            else:
                pose = getattr(anim, meth)(t)
            apply_pose(rig, pose, prev)
            for b in rig.order:
                pb = ob.pose.bones[b]
                pb.keyframe_insert('rotation_quaternion', frame=f, group=b)
                if b == 'Hips':
                    pb.keyframe_insert('location', frame=f, group=b)
            if f in (0, n // 2):
                report.setdefault(name, {})[f] = probe(rig, pose)
        act.use_frame_range = True
        act.frame_start, act.frame_end = 0, n
        act.use_cyclic = True
    ob.animation_data.action = None
    for pb in ob.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = V()
    return report


def probe(rig, pose):
    return {k: tuple(round(c, 3) for c in v) for k, v in (
        ('hips', pose.head('Hips')), ('hipjoint', pose.head('UpperLeg.L')),
        ('wristL', pose.head('Hand.L')), ('wristR', pose.head('Hand.R')),
        ('ankleL', pose.head('Foot.L')), ('toeL', pose.tail('Foot.L')),
        ('head_top', pose.tail('Head')))}


def verify_fk(rig, report):
    """cross-check own FK against Blender's evaluated pose for the DJ clip."""
    ob = rig.ob
    act = bpy.data.actions['DJ']
    ob.animation_data.action = act
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()
    pb = ob.pose.bones
    got = tuple(round(c, 3) for c in (ob.matrix_world @ pb['Hand.R'].head))
    print('  FK check DJ f0 wristR own', report['DJ'][0]['wristR'], 'blender', got)
    ob.animation_data.action = None


# ======================================================================= main
def build(key):
    S = SPECS[key]
    reset_scene()
    mats = build_materials()
    body = Body(S, mats)
    parts = [body.build_torso(), body.build_neck(), body.build_head(),
             body.build_arm('L'), body.build_arm('R'), body.build_hand('L'), body.build_hand('R'),
             body.build_leg('L'), body.build_leg('R'), body.build_shoe('L'), body.build_shoe('R')]
    vl = bpy.context.view_layer
    with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts, object=parts[0]):
        bpy.ops.object.join()
    bodyob = parts[0]
    bodyob.name = 'Body'
    bodyob.data.name = 'Body'
    acc = body.build_hair(key == 'f')
    if key == 'm':
        acc.append(body.build_cap())
    acc += [body.build_vest(), body.build_apron(), body.build_headphones(), body.build_flashlight()]
    rig_ob, order = build_armature(body)
    for ob in [bodyob] + acc:
        ob.parent = rig_ob
        mod = ob.modifiers.new('Armature', 'ARMATURE')
        mod.object = rig_ob
    rig = Rig(rig_ob, order)
    anim = Anim(rig, body)
    report = bake_actions(rig, anim)
    verify_fk(rig, report)
    for name, fr in report.items():
        print('  pose', name, fr)
    tris = {ob.name: tri_count(ob) for ob in [bodyob] + acc}
    print('  tris', tris, 'total', sum(tris.values()))
    bpy.context.view_layer.update()
    co = [v.co for v in bodyob.data.vertices]
    mn = V((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
    mx = V((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
    hair = [o for o in acc if o.name.startswith('Hair')]
    hz = max(v.co.z for o in hair for v in o.data.vertices)
    print('  hair top z', round(hz, 3))
    print('  body bbox (rest)', tuple(round(c, 3) for c in mn), tuple(round(c, 3) for c in mx))
    out = os.path.join(MODELS, S['name'] + '.glb')
    export_glb(out, export_animation_mode='ACTIONS', export_force_sampling=True, export_skins=True,
               export_anim_single_armature=True, export_reset_pose_bones=True, export_def_bones=False,
               export_optimize_animation_size=False, export_rest_position_armature=True,
               export_frame_range=False, export_anim_slide_to_zero=False, export_morph=False)
    print('  wrote', out, os.path.getsize(out))
    return out


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    keys = argv or ['m', 'f']
    for k in keys:
        print('== building', k)
        build(k)
