"""NYXERON: build the UI portrait .blend (6 characters, one per frame 1..6) from the exported GLBs.
Rendered on Oyen Render (frames 1-6), never locally. Transparent background, 640x800.

Run:  Blender -b --factory-startup -P game/tools/blender/portraits.py -- <out.blend>
Frame -> portrait: 1 kalu, 2 mira, 3 rhea, 4 orion, 5 security, 6 bartender
"""
import sys
import os
import math
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyx_common import MODELS, hexcol

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.join(os.path.dirname(__file__), 'portraits.blend')

M = os.path.join(MODELS, 'human_m.glb')
F = os.path.join(MODELS, 'human_f.glb')

# name, file, clip, frame, visible accessories, colours, mirrored (holds headphones with the other hand)
CAST = [
    ('kalu', M, 'DJ', 8, {'Hair_Buzz', 'Cap', 'Headphones'},
     {'Skin': '#8d5a3b', 'Hair': '#1c1c1c', 'Shirt': '#ff7a45', 'Pants': '#141416'}, False),
    ('mira', F, 'DJ', 8, {'Hair_Long', 'Headphones'},
     {'Skin': '#e2b48f', 'Hair': '#2b1a12', 'Shirt': '#4cc9f0'}, False),
    ('rhea', F, 'DJ', 23, {'Hair_Long', 'Headphones'},
     {'Skin': '#f0c7a5', 'Hair': '#f25cc1', 'Shirt': '#f25cc1'}, True),
    ('orion', M, 'DJ', 23, {'Hair_Short', 'Headphones'},
     {'Skin': '#c58c63', 'Hair': '#111111', 'Shirt': '#9b7bff'}, True),
    ('security', M, 'Idle', 20, {'Hair_Buzz', 'Cap', 'Vest', 'Flashlight'},
     {'Skin': '#8d5a3b', 'Hair': '#1c1c1c', 'Shirt': '#141418', 'Pants': '#141418'}, False),
    ('bartender', F, 'Idle', 20, {'Hair_Bun', 'Apron'},
     {'Skin': '#f1c9a8', 'Hair': '#3b2416', 'Shirt': '#ece8f6', 'Pants': '#151517'}, False),
]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'CONSTANT'


def import_glb(path):
    before_o, before_a = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before_o], [a for a in bpy.data.actions if a not in before_a]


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


def key_vis(ob, visible_frame, n):
    for f in range(0, n + 2):
        ob.hide_render = (f != visible_frame)
        ob.keyframe_insert('hide_render', frame=f)


CHIN = {'kalu': -19.0, 'security': -11.0, 'bartender': -6.0}
TURN = math.radians(-28)  # faces slightly to the left of camera
n = len(CAST)
for idx, (name, path, clip, frame, show, cols, mirror) in enumerate(CAST):
    objs, acts = import_glb(path)
    arm = next(o for o in objs if o.type == 'ARMATURE')
    ad = arm.animation_data or arm.animation_data_create()
    for tr in list(ad.nla_tracks):
        ad.nla_tracks.remove(tr)
    act = next(a for a in acts if a.name.split('.')[0] == clip)
    ad.action = act
    if act.slots:
        ad.action_slot = act.slots[0]
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    pose = {pb.name: (pb.location.copy(), pb.rotation_quaternion.copy()) for pb in arm.pose.bones}
    ad.action = None
    for pb in arm.pose.bones:
        pb.location, pb.rotation_quaternion = pose[pb.name]
        if clip == 'DJ' and pb.name in ('Neck', 'Head'):
            pb.rotation_quaternion = (1, 0, 0, 0)  # level gaze for a portrait (no beat nod / tilt)
    # chin up (cap wearers more, so the brim does not hide the eyes); rotation about armature X
    chin = CHIN.get(name, -4.0)
    hb = arm.data.bones['Head']
    Qb = hb.matrix_local.to_quaternion()
    from mathutils import Quaternion
    R = Quaternion((1, 0, 0), math.radians(chin))
    pbh = arm.pose.bones['Head']
    pbh.rotation_quaternion = pbh.rotation_quaternion @ (Qb.inverted() @ R @ Qb)
    for k, v in cols.items():
        tint(objs, k, v, name)
    for r in [o for o in objs if o.parent is None]:
        r.rotation_mode = 'XYZ'
        r.rotation_euler.z += TURN
        if mirror:
            r.scale.x *= -1
    f = idx + 1
    for o in objs:
        base = o.name.split('.')[0]
        if o.type == 'MESH' and base != 'Body' and base not in show:
            o.hide_render = True
            o.hide_viewport = True
            continue
        if o.type == 'MESH':
            key_vis(o, f, n)

# ---------------------------------------------------------------- camera (keyed per frame for male / female height)
cam_d = bpy.data.cameras.new('Cam')
cam_d.lens = 70
cam_d.sensor_fit = 'VERTICAL'
cam_d.sensor_height = 24
cam = bpy.data.objects.new('Cam', cam_d)
sc.collection.objects.link(cam)
sc.camera = cam
for idx, (name, path, *_rest) in enumerate(CAST):
    f = idx + 1
    male = path == M
    tz = 1.47 if male else 1.40
    dist = 2.9 if male else 2.8
    cam.location = Vector((0.0, -dist, tz + 0.08))
    d = Vector((0, 0, tz)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.keyframe_insert('location', frame=f)
    cam.keyframe_insert('rotation_euler', frame=f)


# ---------------------------------------------------------------- lights
def light(name, kind, loc, energy, color, size=1.0):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = color
    if kind == 'AREA':
        ld.size = size
    lo = bpy.data.objects.new(name, ld)
    lo.location = loc
    sc.collection.objects.link(lo)
    d = Vector((0, 0, 1.35)) - lo.location
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return lo


light('Key', 'AREA', (-1.3, -2.6, 1.95), 210, (1.0, 0.95, 0.9), size=2.0)
light('Fill', 'AREA', (2.2, -1.6, 1.4), 70, (0.85, 0.9, 1.0), size=2.5)
rim1 = light('Rim', 'AREA', (1.4, 1.3, 2.0), 300, (1, 1, 1), size=1.0)
rim2 = light('Rim2', 'AREA', (-1.5, 1.2, 1.7), 220, (1, 1, 1), size=0.8)
for idx, (name, path, clip, frame, show, cols, mirror) in enumerate(CAST):
    c = hexcol(cols['Shirt'])[:3]
    if name == 'security':
        c = hexcol('#d8ff2e')[:3]  # black shirt: rim in the hi-vis colour instead
    for lo in (rim1, rim2):
        lo.data.color = c
        lo.data.keyframe_insert('color', frame=idx + 1)

world = bpy.data.worlds.new('W')
sc.world = world
if world.node_tree:
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = (0.05, 0.05, 0.06, 1)
        bg.inputs['Strength'].default_value = 0.6

sc.render.engine = 'BLENDER_EEVEE'
try:
    sc.eevee.taa_render_samples = 64
    sc.eevee.use_raytracing = True
except Exception as e:
    print('eevee opt', e)
sc.render.resolution_x, sc.render.resolution_y = 640, 800
sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'  # keep the genre shirt colours true (AgX desaturates them)
sc.view_settings.look = 'None'
sc.frame_start, sc.frame_end = 1, n
sc.frame_set(1)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('saved', OUT, os.path.getsize(OUT))
