"""Quantise RGBA PNGs to 256-colour palette PNGs (PLTE + tRNS), keeping alpha. Image processing only.

Run:  Blender -b --factory-startup -P game/tools/blender/png_quantize.py -- in1.png:out1.png [in2.png:out2.png ...]
(uses Blender's bundled numpy; the system python here has no numpy/PIL)
"""
import sys
import struct
import zlib
import numpy as np
import bpy


def load_rgba(path):
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'Non-Color'  # read stored bytes, no transform
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    a = (px.reshape(h, w, 4)[::-1] * 255.0 + 0.5).clip(0, 255).astype(np.uint8)
    bpy.data.images.remove(img)
    return a


def kmeans(samples, k, iters=14, seed=1):
    rng = np.random.default_rng(seed)
    c = samples[rng.choice(len(samples), k, replace=False)].astype(np.float32)
    for _ in range(iters):
        lab = assign(samples, c)
        for j in range(k):
            m = samples[lab == j]
            if len(m):
                c[j] = m.mean(axis=0)
            else:
                c[j] = samples[rng.integers(len(samples))]
    return c


def assign(x, c, chunk=65536):
    out = np.empty(len(x), dtype=np.int32)
    cc = (c ** 2).sum(1)
    for i in range(0, len(x), chunk):
        xs = x[i:i + chunk].astype(np.float32)
        d = cc[None, :] - 2 * xs @ c.T
        out[i:i + chunk] = d.argmin(1)
    return out


def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)


def quantise(src, dst, k=255):
    a = load_rgba(src)
    h, w = a.shape[:2]
    flat = a.reshape(-1, 4).astype(np.float32)
    flat[flat[:, 3] == 0] = 0
    vis = flat[:, 3] > 0
    pts = flat[vis]
    # weight alpha more so edges keep a smooth falloff
    wv = np.array([1, 1, 1, 1.5], dtype=np.float32)
    rng = np.random.default_rng(0)
    samp = pts[rng.choice(len(pts), min(len(pts), 60000), replace=False)] * wv
    cent = kmeans(samp, k) / wv
    idx = np.zeros(len(flat), dtype=np.uint8)
    idx[vis] = assign(pts * wv, cent * wv) + 1
    pal = np.vstack([[0, 0, 0, 0], cent.round().clip(0, 255)]).astype(np.uint8)
    rows = idx.reshape(h, w)
    raw = b''.join(b'\x00' + rows[y].tobytes() for y in range(h))
    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0))
    png += chunk(b'PLTE', pal[:, :3].tobytes())
    png += chunk(b'tRNS', pal[:, 3].tobytes())
    png += chunk(b'IDAT', zlib.compress(raw, 9))
    png += chunk(b'IEND', b'')
    with open(dst, 'wb') as f:
        f.write(png)
    err = np.abs(pal[idx].astype(np.int16) - a.reshape(-1, 4).astype(np.int16))[vis].mean()
    print('quantised', dst, len(png), 'bytes, mean abs error %.2f' % err)


for pair in sys.argv[sys.argv.index('--') + 1:]:
    s, d = pair.rsplit(':', 1)
    quantise(s, d)
