"""NYXERON: verify exported GLBs. Parses the glTF JSON directly (authoritative for three.js) and
re-imports each file in a fresh Blender scene. Exits non-zero on any failed assertion.

Run:  Blender -b --factory-startup -P game/tools/blender/verify.py
"""
import sys
import os
import json
import struct
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nyx_common import MODELS

ANIMS = {'Idle': 2.0, 'Walk': 1.0, 'Dance': 1.0, 'DanceHype': 1.0, 'Sit': 2.0, 'Serve': 2.0,
         'DJ': 1.0, 'Fight': 1.0, 'Calm': 2.0}
CHAR_MATS = ['Skin', 'Shirt', 'Pants', 'Shoes', 'Hair', 'Eyes', 'Vest', 'VestStripe', 'Apron',
             'Headphones', 'Flashlight', 'Lens']
CHAR_OBJS = {'human_m': ['Body', 'Hair_Short', 'Hair_Buzz', 'Cap', 'Vest', 'Apron', 'Headphones', 'Flashlight'],
             'human_f': ['Body', 'Hair_Long', 'Hair_Bun', 'Vest', 'Apron', 'Headphones', 'Flashlight']}
BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head'] + [b + s for s in ('.L', '.R') for b in (
    'Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot')]
FURN = ['Sofa', 'Armchair', 'LoungeTable', 'CocktailTable', 'BarCounter', 'BackBar', 'BarStool', 'DJBooth',
        'Speaker', 'Plant', 'Stanchion', 'Rope', 'Door', 'Truss', 'MovingHead', 'PendantLamp', 'Rug']
FURN_MATS = ['SofaFabric', 'Candle', 'LedStrip', 'Backlight', 'StoolSeat', 'BoothLED', 'Rope', 'DoorSign',
             'HeadLens', 'LampGlow']

fails = []


def check(cond, msg):
    if not cond:
        fails.append(msg)
        print('  FAIL', msg)


def read_gltf(path):
    with open(path, 'rb') as f:
        data = f.read()
    magic, ver, length = struct.unpack_from('<III', data, 0)
    assert magic == 0x46546C67
    clen, ctype = struct.unpack_from('<II', data, 12)
    return json.loads(data[20:20 + clen])


def gltf_tris(g):
    tris = {}
    for node in g.get('nodes', []):
        if 'mesh' not in node:
            continue
        m = g['meshes'][node['mesh']]
        n = 0
        for p in m['primitives']:
            if 'indices' in p:
                n += g['accessors'][p['indices']]['count'] // 3
        tris[node.get('name')] = n
    return tris


def anim_durations(g):
    out = {}
    for a in g.get('animations', []):
        mx = 0.0
        for s in a['samplers']:
            acc = g['accessors'][s['input']]
            mx = max(mx, acc['max'][0])
            mn = acc['min'][0]
        out[a['name']] = (round(mn, 4), round(mx, 4), len(a['channels']))
    return out


def verify_char(name):
    path = os.path.join(MODELS, name + '.glb')
    print('==', name, os.path.getsize(path), 'bytes')
    g = read_gltf(path)
    durs = anim_durations(g)
    for a, d in ANIMS.items():
        check(a in durs, f'{name}: animation {a} missing')
        if a in durs:
            check(abs(durs[a][1] - d) < 0.02 and durs[a][0] == 0.0, f'{name}: {a} duration {durs[a]} != {d}')
    print('  animations (start s, end s, channels):', durs)
    mats = [m['name'] for m in g['materials']]
    for m in CHAR_MATS:
        check(m in mats, f'{name}: material {m} missing')
    if name == 'human_m':
        check('Cap' in [n.get('name') for n in g['nodes']], 'Cap missing')
    print('  materials:', mats)
    nodes = [n.get('name') for n in g['nodes']]
    for o in CHAR_OBJS[name]:
        check(o in nodes, f'{name}: object {o} missing')
    for b in BONES:
        check(b in nodes, f'{name}: bone {b} missing')
    skinned = [n.get('name') for n in g['nodes'] if 'mesh' in n and 'skin' in n]
    unskinned = [n.get('name') for n in g['nodes'] if 'mesh' in n and 'skin' not in n]
    check(not unskinned, f'{name}: unskinned meshes {unskinned}')
    tris = gltf_tris(g)
    print('  skinned meshes:', skinned)
    print('  triangles:', tris, 'total', sum(tris.values()))
    # loop check: first == last keyframe values on every channel
    blob = open(path, 'rb').read()
    clen = struct.unpack_from('<I', blob, 12)[0]
    boff = 20 + clen + 8

    def acc_data(i):
        a = g['accessors'][i]
        bv = g['bufferViews'][a['bufferView']]
        ncomp = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        start = boff + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        vals = struct.unpack_from('<%df' % (a['count'] * ncomp), blob, start)
        return [vals[k * ncomp:(k + 1) * ncomp] for k in range(a['count'])]
    worst = {}
    for a in g['animations']:
        w = 0.0
        for ch in a['channels']:
            s = a['samplers'][ch['sampler']]
            out = acc_data(s['output'])
            first, last = out[0], out[-1]
            if ch['target']['path'] == 'rotation':
                d = 1 - abs(sum(x * y for x, y in zip(first, last)))
            else:
                d = max(abs(x - y) for x, y in zip(first, last))
            w = max(w, d)
        worst[a['name']] = round(w, 6)
        check(w < 1e-4, f'{name}: {a["name"]} does not loop (diff {w})')
    print('  loop first-vs-last max diff:', worst)

    # Blender re-import
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    acts = sorted(a.name for a in bpy.data.actions)
    for a in ANIMS:
        check(any(x == a or x.startswith(a + '_') or x.startswith(a + '.') for x in acts), f'{name}: reimport action {a} missing')
    objs = {o.name: o for o in bpy.data.objects}
    for o in CHAR_OBJS[name]:
        check(o in objs, f'{name}: reimport object {o} missing')
    mnames = {m.name for m in bpy.data.materials}
    for m in CHAR_MATS:
        check(m in mnames, f'{name}: reimport material {m} missing')
    body = objs['Body']
    co = [body.matrix_world @ v.co for v in body.data.vertices]
    mn = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
    mx = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
    allz = [o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Hair')
            for v in o.data.vertices]
    print('  reimport actions:', acts)
    print('  Body bbox (Blender Z-up, rest pose): min', tuple(round(c, 3) for c in mn), 'max', tuple(round(c, 3) for c in mx),
          'size', tuple(round(c, 3) for c in (mx - mn)))
    print('  height incl. hair: %.3f' % max(c.z for c in allz + co))


def verify_furn():
    path = os.path.join(MODELS, 'furniture.glb')
    print('== furniture', os.path.getsize(path), 'bytes')
    g = read_gltf(path)
    mats = [m['name'] for m in g['materials']]
    for m in FURN_MATS:
        check(m in mats, f'furniture: material {m} missing')
    print('  materials:', mats)
    print('  images:', [(i.get('name'), g['bufferViews'][i['bufferView']]['byteLength']) for i in g.get('images', [])])
    roots = [g['nodes'][i].get('name') for i in g['scenes'][0]['nodes']]
    for f in FURN:
        check(f in roots, f'furniture: top-level {f} missing')
    print('  top-level nodes:', roots)
    tris = gltf_tris(g)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = {o.name: o for o in bpy.data.objects}
    print('  %-14s %7s  %-26s %-26s %s' % ('piece', 'tris', 'bbox min (x,y,z)', 'bbox max', 'size W x D x H'))
    for f in FURN:
        o = objs.get(f)
        if not o:
            continue
        group = [o] + list(o.children_recursive)
        pts = [c.matrix_world @ v.co for c in group if c.type == 'MESH' for v in c.data.vertices]
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        t = sum(tris.get(c.name, 0) for c in group)
        print('  %-14s %7d  %-26s %-26s %s' % (f, t, str(tuple(round(c, 3) for c in mn)), str(tuple(round(c, 3) for c in mx)),
                                              'x'.join('%.3f' % c for c in (mx - mn))))
        check(t < 8500, f'{f} has {t} tris')


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['human_m', 'human_f', 'furniture']
    for a in argv:
        if a == 'furniture':
            verify_furn()
        else:
            verify_char(a)
    print('VERIFY', 'OK' if not fails else 'FAILED (%d)' % len(fails))
    if fails:
        sys.exit(1)
