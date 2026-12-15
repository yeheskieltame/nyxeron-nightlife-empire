"""Shared helpers for the NYXERON asset build scripts (Blender 5.x, background mode).

Everything here is generated in code: meshes from bmesh, textures from numpy noise.
No external files are read.
"""
import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.abspath(os.path.join(HERE, '..', '..'))
MODELS = os.path.join(GAME, 'public', 'models')


# ---------------------------------------------------------------- scene
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = 30
    sc.unit_settings.system = 'METRIC'
    sc.frame_start = 0
    return sc


def srgb_to_lin(c):
    c = c / 255.0 if c > 1.0 else c
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h):
    h = h.lstrip('#')
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


# ---------------------------------------------------------------- textures
def spectral_noise(n, beta=1.5, seed=0, aniso=(1.0, 1.0), m=None):
    """Tileable fractal noise via FFT filtering of white noise. Returns 0..1 float (m x n)."""
    m = m or n
    rng = np.random.default_rng(seed)
    w = rng.standard_normal((m, n))
    F = np.fft.fft2(w)
    fy = np.fft.fftfreq(m)[:, None] * aniso[1]
    fx = np.fft.fftfreq(n)[None, :] * aniso[0]
    k = np.sqrt(fx ** 2 + fy ** 2)
    k[0, 0] = 1.0
    F = F / (k ** beta)
    F[0, 0] = 0
    r = np.real(np.fft.ifft2(F))
    return (r - r.min()) / (r.max() - r.min())


def height_to_normal(h, strength=2.0):
    """Tileable height field (0..1) to a tangent-space normal map (0..1 rgb)."""
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    nx, ny, nz = -dx, -dy, np.ones_like(h)
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / l * 0.5 + 0.5, ny / l * 0.5 + 0.5, nz / l * 0.5 + 0.5], axis=-1)


def make_image(name, rgb, non_color=False):
    """rgb: (h, w, 3) or (h, w) float array 0..1 (sRGB-encoded for colour maps). Packed into the .blend."""
    if rgb.ndim == 2:
        rgb = np.stack([rgb] * 3, axis=-1)
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False, is_data=non_color)
    if non_color:
        # set before writing pixels: changing the colour space of a generated image regenerates it
        img.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.update()
    img.file_format = 'PNG'
    img.pack()
    return img


# ---------------------------------------------------------------- materials
def make_mat(name, color='#808080', rough=0.5, metal=0.0, emission=None, strength=0.0,
             alpha=1.0, base_tex=None, rough_tex=None, normal_tex=None, normal_strength=1.0,
             double=False, spec=0.5, uv_scale=None):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = hexcol(color) if isinstance(color, str) else color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    m.diffuse_color = hexcol(color) if isinstance(color, str) else color
    m.roughness = rough
    m.metallic = metal
    if emission:
        bsdf.inputs['Emission Color'].default_value = hexcol(emission)
        bsdf.inputs['Emission Strength'].default_value = strength
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
        try:
            m.blend_method = 'BLEND'
        except Exception:
            pass
    m.use_backface_culling = not double

    def tex(img, x):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        t.location = (x, 0)
        return t
    if base_tex is not None:
        t = tex(base_tex, -500)
        nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
    if rough_tex is not None:
        t = tex(rough_tex, -500)
        nt.links.new(t.outputs['Color'], bsdf.inputs['Roughness'])
    if normal_tex is not None:
        t = tex(normal_tex, -700)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = normal_strength
        nt.links.new(t.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return m


# ---------------------------------------------------------------- mesh builder
class MB:
    """Accumulates geometry with per-face material names and UVs into one bmesh."""

    def __init__(self):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.mats = []

    def mi(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def face(self, verts, mat, uvs=None):
        try:
            f = self.bm.faces.new(verts)
        except ValueError:
            return None
        f.material_index = self.mi(mat)
        f.smooth = True
        if uvs:
            for l, uv in zip(f.loops, uvs):
                l[self.uv].uv = uv
        return f

    def merge(self, src, mat, uv_mode='box', uv_scale=1.0, mats=None):
        """Append bmesh `src`. mats: list mapping src material_index -> material name."""
        src.verts.index_update()
        suv = src.loops.layers.uv.active
        vm = [self.bm.verts.new(v.co) for v in src.verts]
        for f in src.faces:
            try:
                nf = self.bm.faces.new([vm[v.index] for v in f.verts])
            except ValueError:
                continue
            name = mats[f.material_index] if mats else mat
            nf.material_index = self.mi(name)
            nf.smooth = True
            if uv_mode == 'keep' and suv is not None:
                for a, b in zip(nf.loops, f.loops):
                    a[self.uv].uv = b[suv].uv
            else:
                n = f.normal
                ax = max(range(3), key=lambda i: abs(n[i]))
                for a in nf.loops:
                    c = a.vert.co
                    if ax == 2:
                        uv = (c.x, c.y)
                    elif ax == 0:
                        uv = (c.y, c.z)
                    else:
                        uv = (c.x, c.z)
                    a[self.uv].uv = (uv[0] * uv_scale, uv[1] * uv_scale)
        src.free()

    def to_object(self, name, materials, collection=None):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for mname in self.mats:
            me.materials.append(materials[mname])
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        return ob


def _new_bm():
    bm = bmesh.new()
    bm.loops.layers.uv.new('UVMap')
    return bm


def bevel_box(size, center=(0, 0, 0), bevel=0.01, segs=2, rot=None):
    """Hard-surface box with bevelled edges. Returns bmesh (caller merges)."""
    bm = _new_bm()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel, segments=segs,
                        profile=0.5, affect='EDGES', clamp_overlap=True)
    M = Matrix.Translation(Vector(center))
    if rot is not None:
        M = M @ rot.to_4x4()
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    bm.normal_update()
    return bm


def _coords(h, r, n_inner, n_round=3):
    """Axis coordinates for a soft box: dense near the edges for a round profile."""
    out = []
    for i in range(n_round):
        a = (math.pi / 2) * i / n_round
        out.append(-h + r * (1 - math.cos(a)))
    inner = [(-h + r) + (2 * (h - r)) * j / (n_inner) for j in range(n_inner + 1)]
    out += inner
    for i in range(n_round - 1, -1, -1):
        a = (math.pi / 2) * i / n_round
        out.append(h - r * (1 - math.cos(a)))
    return out


def soft_box(size, center=(0, 0, 0), r=0.04, inner=(3, 3, 2), puff_top=0.0, puff_front=0.0,
             tuft_depth=0.0, n_round=2):
    """Upholstered cushion: rounded box with dense edge rows, optional puffed top/front and a
    diamond tufting pattern on the front (-Y) face. Returns (bmesh, dimple_points)."""
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    r = min(r, hx * 0.95, hy * 0.95, hz * 0.95)
    X, Y, Z = _coords(hx, r, inner[0], n_round), _coords(hy, r, inner[1], n_round), _coords(hz, r, inner[2], n_round)
    bm = _new_bm()
    verts = {}
    dimple = set()

    def V(x, y, z):
        k = (round(x, 6), round(y, 6), round(z, 6))
        if k not in verts:
            verts[k] = bm.verts.new((x, y, z))
        return verts[k]

    def grid(a_list, b_list, fn, flip, front=False):
        for i in range(len(a_list) - 1):
            for j in range(len(b_list) - 1):
                q = [fn(a_list[i], b_list[j]), fn(a_list[i + 1], b_list[j]),
                     fn(a_list[i + 1], b_list[j + 1]), fn(a_list[i], b_list[j + 1])]
                if flip:
                    q.reverse()
                try:
                    bm.faces.new(q)
                except ValueError:
                    pass
        if front and tuft_depth:
            for i in range(len(a_list)):
                for j in range(len(b_list)):
                    ii, jj = i - n_round, j - n_round
                    if 0 < ii < inner[0] and 0 < jj < inner[2] and ii % 2 == jj % 2:
                        dimple.add(fn(a_list[i], b_list[j]))
    grid(X, Y, lambda a, b: V(a, b, hz), False)
    grid(X, Y, lambda a, b: V(a, b, -hz), True)
    grid(X, Z, lambda a, b: V(a, -hy, b), False, front=True)
    grid(X, Z, lambda a, b: V(a, hy, b), True)
    grid(Y, Z, lambda a, b: V(hx, a, b), False)
    grid(Y, Z, lambda a, b: V(-hx, a, b), True)
    ix, iy, iz = hx - r, hy - r, hz - r
    for v in bm.verts:
        p = v.co.copy()
        inn = Vector((max(-ix, min(ix, p.x)), max(-iy, min(iy, p.y)), max(-iz, min(iz, p.z))))
        d = p - inn
        if d.length > 1e-9:
            p = inn + d.normalized() * r
        fx = max(0.0, 1 - (p.x / hx) ** 2)
        if puff_top and p.z > 0:
            fy = max(0.0, 1 - (p.y / hy) ** 2)
            p.z += puff_top * fx * fy * (p.z / hz)
        if puff_front and p.y < 0:
            fz = max(0.0, 1 - (p.z / hz) ** 2)
            p.y -= puff_front * fx * fz * (-p.y / hy)
        if v in dimple:
            p.y += tuft_depth
        v.co = p
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(center)), verts=bm.verts)
    bm.normal_update()
    return bm, [v.co.copy() for v in dimple]


def prism_x(profile, x0, x1, caps=True):
    """Extrude a closed (y, z) profile along X from x0 to x1."""
    bm = _new_bm()
    a = [bm.verts.new((x0, y, z)) for y, z in profile]
    b = [bm.verts.new((x1, y, z)) for y, z in profile]
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([a[i], a[j], b[j], b[i]])
    if caps:
        bm.faces.new(list(reversed(a)))
        bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return bm


def plate_holes(w, h, holes=(), rect_holes=(), n=32):
    """Flat plate in the XZ plane (normal -Y) with circular / rectangular holes."""
    bm = _new_bm()
    edges = []

    def loop(pts):
        vs = [bm.verts.new((x, 0.0, z)) for x, z in pts]
        for i in range(len(vs)):
            edges.append(bm.edges.new((vs[i], vs[(i + 1) % len(vs)])))
    loop([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)])
    for cx, cz, r in holes:
        loop([(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)])
    for cx, cz, hw, hh in rect_holes:
        loop([(cx - hw, cz - hh), (cx + hw, cz - hh), (cx + hw, cz + hh), (cx - hw, cz + hh)])
    bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges, normal=(0, -1, 0))
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    bm.normal_update()
    return bm


def lathe(profile, segs=24, matrix=None, mats=None, cap=True, u_scale=1.0, phase=0.0):
    """Revolve a (r, z) profile around Z. mats: per profile-edge material local index list.
    Rings with r == 0 become poles. Returns bmesh with UVs (cylindrical)."""
    bm = _new_bm()
    uvl = bm.loops.layers.uv.active
    rings = []
    vacc = [0.0]
    for i in range(1, len(profile)):
        (r0, z0), (r1, z1) = profile[i - 1], profile[i]
        vacc.append(vacc[-1] + math.hypot(r1 - r0, z1 - z0))
    for (r, z) in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            ring = []
            for s in range(segs):
                a = 2 * math.pi * s / segs + phase
                ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
            rings.append(ring)
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        mi = mats[i] if mats else 0
        for s in range(segs):
            s1 = (s + 1) % segs
            u0, u1 = s / segs * u_scale, (s + 1) / segs * u_scale
            v0, v1 = vacc[i], vacc[i + 1]
            if len(A) == 1 and len(B) == 1:
                continue
            if len(A) == 1:
                q, uv = [A[0], B[s1], B[s]], [(u0, v0), (u1, v1), (u0, v1)]
            elif len(B) == 1:
                q, uv = [A[s], A[s1], B[0]], [(u0, v0), (u1, v0), (u0, v1)]
            else:
                q, uv = [A[s], A[s1], B[s1], B[s]], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
            try:
                f = bm.faces.new(q)
            except ValueError:
                continue
            f.material_index = mi
            for l, t in zip(f.loops, uv):
                l[uvl].uv = t
    if cap:
        for ring, last in ((rings[0], False), (rings[-1], True)):
            if len(ring) > 2:
                try:
                    f = bm.faces.new(ring if last else list(reversed(ring)))
                    f.material_index = (mats[-1] if last else mats[0]) if mats else 0
                    for l in f.loops:
                        l[uvl].uv = (l.vert.co.x, l.vert.co.y)
                except ValueError:
                    pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if matrix is not None:
        bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts)
    bm.normal_update()
    return bm


def tube(points, radius, segs=8, caps=True, closed=False, up=Vector((0, 0, 1))):
    """Sweep a circle along a polyline (parallel transport). radius: float or list."""
    bm = _new_bm()
    uvl = bm.loops.layers.uv.active
    pts = [Vector(p) for p in points]
    n = len(pts)
    rad = radius if isinstance(radius, (list, tuple)) else [radius] * n
    tangents = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[i - 1]
        else:
            t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        tangents.append(t.normalized())
    ref = up if abs(tangents[0].dot(up)) < 0.95 else Vector((1, 0, 0))
    nrm = (ref - tangents[0] * ref.dot(tangents[0])).normalized()
    rings = []
    acc = 0.0
    vs = [0.0]
    for i in range(1, n):
        acc += (pts[i] - pts[i - 1]).length
        vs.append(acc)
    for i in range(n):
        t = tangents[i]
        nrm = (nrm - t * nrm.dot(t)).normalized()
        b = t.cross(nrm)
        ring = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            ring.append(bm.verts.new(pts[i] + (nrm * math.cos(a) + b * math.sin(a)) * rad[i]))
        rings.append(ring)
    m = n if closed else n - 1
    for i in range(m):
        A, B = rings[i], rings[(i + 1) % n]
        for s in range(segs):
            s1 = (s + 1) % segs
            try:
                f = bm.faces.new([A[s], A[s1], B[s1], B[s]])
            except ValueError:
                continue
            uv = [(s / segs, vs[i]), ((s + 1) / segs, vs[i]), ((s + 1) / segs, vs[(i + 1) % n]), (s / segs, vs[(i + 1) % n])]
            for l, t in zip(f.loops, uv):
                l[uvl].uv = t
    if caps and not closed:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            try:
                f = bm.faces.new(list(reversed(ring)) if rev else ring)
                for l in f.loops:
                    l[uvl].uv = (0, 0)
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    return bm


def cylinder(r, h, center=(0, 0, 0), segs=16, axis='Z', bevel=0.0):
    prof = [(0, 0)]
    if bevel > 0:
        prof += [(r - bevel, 0), (r - bevel * 0.3, bevel * 0.3), (r, bevel), (r, h - bevel),
                 (r - bevel * 0.3, h - bevel * 0.3), (r - bevel, h)]
    else:
        prof += [(r, 0), (r, h)]
    prof += [(0, h)]
    M = Matrix.Translation(Vector(center))
    if axis == 'X':
        M = M @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    elif axis == 'Y':
        M = M @ Matrix.Rotation(-math.pi / 2, 4, 'X')
    M = M @ Matrix.Translation((0, 0, -h / 2))
    return lathe(prof, segs, M)


def sphere(r, center=(0, 0, 0), segs=12, rings=8, scale=(1, 1, 1)):
    prof = []
    for i in range(rings + 1):
        a = -math.pi / 2 + math.pi * i / rings
        prof.append((r * math.cos(a) if 0 < i < rings else 0.0, r * math.sin(a)))
    M = Matrix.Translation(Vector(center)) @ Matrix.Diagonal(Vector(scale + (1,) if len(scale) == 3 else scale))
    return lathe(prof, segs, M, cap=False)


# ---------------------------------------------------------------- finishing
def finish_hard(ob, angle=40, weighted=True):
    me = ob.data
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    if weighted:
        mod = ob.modifiers.new('WN', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        mod.weight = 50
        apply_modifiers(ob)


def apply_modifiers(ob):
    vl = bpy.context.view_layer
    vl.objects.active = ob
    for o in vl.objects:
        o.select_set(o == ob)
    with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
        for m in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)


def tri_count(ob):
    me = ob.data
    return sum(len(p.vertices) - 2 for p in me.polygons)


def bbox(ob, world=True):
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box] if world else [Vector(c) for c in ob.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx


def export_glb(path, **kw):
    args = dict(filepath=path, export_format='GLB', export_yup=True, export_apply=False,
                export_image_format='AUTO', export_materials='EXPORT', export_texcoords=True,
                export_normals=True, export_extras=False, use_selection=False)
    args.update(kw)
    bpy.ops.export_scene.gltf(**args)
