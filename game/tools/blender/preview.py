"""NYXERON: assemble a QA preview .blend from the exported GLBs (re-imported, so the preview
shows exactly what three.js will get). Renders happen on Oyen Render, never locally.

Run:  Blender -b --factory-startup -P game/tools/blender/preview.py -- <out.blend> [chars|furn|all]
"""
import sys
import os
import math
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyx_common import MODELS, hexcol

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.join(os.path.dirname(__file__), 'preview.blend')
MODE = argv[1] if len(argv) > 1 else 'all'

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30


def import_glb(path):
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    new_o = [o for o in bpy.data.objects if o not in before_o]
    new_a = [a for a in bpy.data.actions if a not in before_a]
    return new_o, new_a


def root_of(objs):
    return [o for o in objs if o.parent is None or o.parent not in objs]


def place(objs, loc, rot_z=0.0):
    for r in root_of(objs):
        r.location = Vector(loc) + r.location
        r.rotation_mode = 'XYZ'
        r.rotation_euler.z += rot_z


def tint(objs, mat_name, hexc, suffix):
    for o in objs:
        if o.type != 'MESH':
            continue
        for i, m in enumerate(o.data.materials):
            if m and m.name.split('.')[0] == mat_name:
                nm = m.copy()
                nm.name = mat_name + '_' + suffix
                bsdf = next(n for n in nm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                bsdf.inputs['Base Color'].default_value = hexcol(hexc)
                o.data.materials[i] = nm


def character(path, loc, clip, frame, show, colors, tag, rot_z=0.0, bake=True):
    objs, acts = import_glb(path)
    arm = next(o for o in objs if o.type == 'ARMATURE')
    for o in objs:
        base = o.name.split('.')[0]
        if o.type == 'MESH' and base != 'Body':
            hide = base not in show
            o.hide_render = hide
            o.hide_viewport = hide
    ad = arm.animation_data or arm.animation_data_create()
    for tr in list(ad.nla_tracks):
        ad.nla_tracks.remove(tr)
    act = next(a for a in acts if a.name.split('.')[0].startswith(clip) and
               a.name.split('.')[0].replace('_Armature', '') == clip)
    ad.action = act
    if act.slots:
        ad.action_slot = act.slots[0]
    if not bake:
        for k, v in colors.items():
            tint(objs, k, v, tag)
        place(objs, loc, rot_z)
        return objs
    # bake the pose at the wanted frame into a 1-key action so every character can use its own time
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    pose = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in arm.pose.bones}
    ad.action = None
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = pose[pb.name]
    for k, v in colors.items():
        tint(objs, k, v, tag)
    place(objs, loc, rot_z)
    return objs


def furniture(names_locs):
    objs, _ = import_glb(os.path.join(MODELS, 'furniture.glb'))
    by = {o.name: o for o in objs}
    for o in root_of(objs):
        o.hide_render = True
        for c in o.children_recursive:
            c.hide_render = True
    out = {}
    for name, loc, rz in names_locs:
        src = by[name]
        src.hide_render = False
        for c in src.children_recursive:
            c.hide_render = False
        src.location = Vector(loc)
        src.rotation_euler.z = rz
        out[name] = src
    return out


def dup(obj, loc, rz=0.0):
    new = obj.copy()
    sc.collection.objects.link(new)
    new.location = Vector(loc)
    new.rotation_euler.z = rz
    new.hide_render = False
    for c in obj.children:
        cc = c.copy()
        sc.collection.objects.link(cc)
        cc.parent = new
        cc.hide_render = False
    return new


def light(name, kind, loc, energy, color, size=1.0, rot=(0, 0, 0)):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == 'AREA':
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    lo.rotation_euler = rot
    sc.collection.objects.link(lo)
    return lo


def look_at(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


# ---------------------------------------------------------------- stage
floor_m = bpy.data.materials.new('PreviewFloor')
bsdf = floor_m.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value = (0.035, 0.03, 0.045, 1)
bsdf.inputs['Roughness'].default_value = 0.35
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
bpy.context.object.data.materials.append(floor_m)
wall_m = bpy.data.materials.new('PreviewWall')
wb = wall_m.node_tree.nodes['Principled BSDF']
wb.inputs['Base Color'].default_value = (0.05, 0.045, 0.07, 1)
wb.inputs['Roughness'].default_value = 0.8
bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 6.5, 5), rotation=(math.pi / 2, 0, 0))
bpy.context.object.data.materials.append(wall_m)

world = bpy.data.worlds.new('W')
sc.world = world
world.color = (0.02, 0.018, 0.03)
if world.node_tree:
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.03, 0.025, 0.045, 1)
        bg.inputs['Strength'].default_value = 1.0

M = os.path.join(MODELS, 'human_m.glb')
F = os.path.join(MODELS, 'human_f.glb')

if MODE in ('chars', 'all'):
    cy = -1.5 if MODE == 'all' else 0.0
    xs = [-4.5 + i * 1.0 for i in range(10)]
    character(M, (xs[0], cy, 0), 'Idle', 10, {'Hair_Short'}, {'Shirt': '#3a5fa8', 'Pants': '#2b2b33'}, 'a')
    character(F, (xs[1], cy, 0), 'Idle', 25, {'Hair_Long'}, {'Shirt': '#c2185b', 'Pants': '#1f1f28', 'Skin': '#e0b494', 'Hair': '#5a3420'}, 'b')
    character(M, (xs[2], cy, 0), 'Walk', 4, {'Cap', 'Hair_Buzz'}, {'Shirt': '#e7e2d6', 'Pants': '#3b4a5e', 'Skin': '#8d5b3e'}, 'c')
    character(F, (xs[3], cy, 0), 'Dance', 0, {'Hair_Bun'}, {'Shirt': '#13c4a3', 'Pants': '#24202e', 'Skin': '#a8714e', 'Hair': '#141010'}, 'd')
    character(M, (xs[4], cy, 0), 'DanceHype', 0, {'Hair_Short'}, {'Shirt': '#f5b700', 'Pants': '#222233', 'Hair': '#c79a5a'}, 'e')
    character(F, (xs[5], cy, 0), 'DanceHype', 8, {'Hair_Long'}, {'Shirt': '#7b3fe4', 'Pants': '#2a2a2a', 'Hair': '#b0482a'}, 'f')
    character(M, (xs[6], cy, 0), 'Calm', 15, {'Vest', 'Flashlight', 'Hair_Buzz'}, {'Shirt': '#1b1b22', 'Pants': '#1b1b22', 'Skin': '#6b4430'}, 'g')
    character(F, (xs[7], cy, 0), 'Serve', 12, {'Apron', 'Hair_Bun'}, {'Shirt': '#f0f0f0', 'Pants': '#1b1b22'}, 'h')
    character(M, (xs[8], cy, 0), 'DJ', 0, {'Headphones', 'Hair_Short'}, {'Shirt': '#111111', 'Pants': '#2b2b33'}, 'i')
    character(M, (xs[9], cy, 0), 'Fight', 7, {'Hair_Short'}, {'Shirt': '#b71c1c', 'Pants': '#30303a', 'Skin': '#d8a984'}, 'j')

if MODE == 'anim':
    for i, (path, clip, show) in enumerate(((M, 'Walk', {'Hair_Short'}), (F, 'Walk', {'Hair_Long'}),
                                             (F, 'Dance', {'Hair_Bun'}), (M, 'DanceHype', {'Hair_Short'}),
                                             (M, 'Fight', {'Hair_Buzz'}), (M, 'DJ', {'Headphones', 'Hair_Short'}))):
        character(path, (-2.5 + i * 1.0, 0, 0), clip, 0, show, {'Shirt': ['#3a5fa8', '#c2185b', '#13c4a3', '#f5b700', '#b71c1c', '#222222'][i]},
                  'n%d' % i, rot_z=-0.6 if clip == 'Walk' else 0.0, bake=False)
    sc.frame_start, sc.frame_end = 1, 30

if MODE in ('furn', 'all'):
    lay = [
        ('BackBar', (0.0, 4.6, 0), 0.0),
        ('BarCounter', (-1.0, 3.4, 0), 0.0),
        ('BarStool', (-1.4, 2.7, 0), 0.0),
        ('Sofa', (-5.2, 1.6, 0), 0.0),
        ('Armchair', (-3.3, 0.9, 0), 0.5),
        ('LoungeTable', (-4.6, 0.6, 0), 0.0),
        ('CocktailTable', (2.4, 1.6, 0), 0.0),
        ('DJBooth', (5.4, 3.6, 0), 0.0),
        ('Speaker', (7.4, 4.3, 0), 0.0),
        ('Plant', (-7.0, 3.8, 0), 0.0),
        ('Stanchion', (2.4, -0.2, 0), 0.0),
        ('Rope', (3.0, -0.2, 0), 0.0),
        ('Door', (-2.6, 5.95, 0), 0.0),
        ('Truss', (0.0, 2.0, 3.6), 0.0),
        ('MovingHead', (1.0, 2.0, 0), 0.0),
        ('PendantLamp', (-4.2, 1.0, 1.6), 0.0),
        ('Rug', (-4.6, 0.8, 0.0), 0.0),
    ]
    fo = furniture(lay)
    dup(fo['BarCounter'], (0.0, 3.4, 0))
    dup(fo['BarCounter'], (1.0, 3.4, 0))
    dup(fo['BarStool'], (-0.4, 2.7, 0))
    dup(fo['BarStool'], (0.6, 2.7, 0))
    dup(fo['Stanchion'], (3.6, -0.2, 0))
    dup(fo['Speaker'], (3.4, 4.3, 0))
    if MODE == 'all':
        character(M, (-5.2, 1.6 - 0.075, 0), 'Sit', 10, {'Hair_Short'}, {'Shirt': '#2e7d32'}, 's1')
        character(F, (-5.8, 1.6 - 0.075, 0), 'Sit', 40, {'Hair_Long'}, {'Shirt': '#ad1457'}, 's2')
        character(F, (0.0, 4.05, 0), 'Serve', 20, {'Apron', 'Hair_Bun'}, {'Shirt': '#eeeeee'}, 's3')
        character(M, (5.4, 4.3, 0), 'DJ', 15, {'Headphones', 'Hair_Short'}, {'Shirt': '#101010'}, 's4')
        character(M, (-3.3 + 0.075 * math.sin(0.5), 0.9 - 0.075 * math.cos(0.5), 0), 'Sit', 30, {'Cap', 'Hair_Buzz'}, {'Shirt': '#455a64'}, 's5', rot_z=0.5)

# ---------------------------------------------------------------- lights + camera
light('Key', 'AREA', (-3, -6, 7), 2500, (1.0, 0.86, 0.75), size=6, rot=(math.radians(50), 0, math.radians(-25)))
light('Fill', 'AREA', (6, -4, 4), 900, (0.55, 0.65, 1.0), size=5, rot=(math.radians(60), 0, math.radians(50)))
light('RimM', 'AREA', (-6, 5, 4), 900, (1.0, 0.25, 0.7), size=4, rot=(math.radians(-60), 0, math.radians(-30)))
light('RimC', 'AREA', (6, 5, 4), 900, (0.2, 0.8, 1.0), size=4, rot=(math.radians(-60), 0, math.radians(30)))
light('Top', 'AREA', (0, 0, 8), 700, (1, 1, 1), size=10)

cam_d = bpy.data.cameras.new('Cam')
cam = bpy.data.objects.new('Cam', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
if MODE == 'anim':
    cam.location = (0.0, -8.0, 2.6)
    cam_d.lens = 50
    look_at(cam, (0.0, 0.0, 0.9))
    sc.render.resolution_x, sc.render.resolution_y = 1600, 700
elif MODE == 'chars':
    cam.location = (0.0, -10.5, 3.4)
    cam_d.lens = 50
    look_at(cam, (0.0, 0.0, 0.95))
    sc.render.resolution_x, sc.render.resolution_y = 2400, 900
elif MODE == 'furn':
    cam.location = (0.0, -11.0, 7.5)
    cam_d.lens = 35
    look_at(cam, (0.0, 2.2, 0.6))
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
else:
    cam.location = (0.0, -11.0, 7.0)
    cam_d.lens = 33
    look_at(cam, (0.0, 1.5, 0.7))
    sc.render.resolution_x, sc.render.resolution_y = 2400, 1350

sc.render.engine = 'BLENDER_EEVEE'
try:
    sc.eevee.taa_render_samples = 64
    sc.eevee.use_shadows = True
    sc.eevee.use_raytracing = True
except Exception as e:
    print('eevee opt', e)
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [
    i.identifier for i in sc.view_settings.bl_rna.properties['look'].enum_items] else 'None'
sc.render.film_transparent = False
sc.frame_set(0)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('saved', OUT, os.path.getsize(OUT))
