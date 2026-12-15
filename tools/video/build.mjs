// UAS demo video, step 2: cuts the recorded segments (edl.json), burns in captions, adds the CC0 soundtrack, encodes.
// Usage: node tools/video/build.mjs   -> dist/NYXERON_v1.0_demo.mp4 + dist/NYXERON_v1.0_thumb.jpg + qa/ frames
// edl.json: { clips: [{ seg, from, to }], captions: [{ text, start, end, pos }], thumb: { seg, t } }
//   from/to are seconds from the segment's first frame, or "mark+0.4" relative to a capture mark.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('../../node_modules/playwright');
const HERE = new URL('./', import.meta.url).pathname, ROOT = new URL('../../', import.meta.url).pathname;
const FF = '/opt/homebrew/bin/ffmpeg', FP = '/opt/homebrew/bin/ffprobe';
const MUSIC = ROOT + 'game/public/music/house.mp3'; // "Starting Over" by Tricks & Traps, CC0
const FONT = ROOT + 'fonts/ibm-plex-sans-600-normal.ttf', FONT5 = ROOT + 'fonts/ibm-plex-sans-500-normal.ttf';
const OUT = ROOT + 'dist/NYXERON_v1.0_demo.mp4', THUMB = ROOT + 'dist/NYXERON_v1.0_thumb.jpg';
const FPS = 30, W = 1920, H = 1080;
const edl = JSON.parse(readFileSync(HERE + 'edl.json', 'utf8'));
const stderr = args => spawnSync(FF, args, { maxBuffer: 1 << 26 }).stderr.toString();
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString();

// ---------- 1. cut list -> concat demuxer with real frame durations ----------
const segs = {};
const seg = name => (segs[name] ||= JSON.parse(readFileSync(`${HERE}frames/${name}/index.json`, 'utf8')));
const at = (s, v) => { if (typeof v === 'number') return s.ts[0] + v; const [m, off] = v.split(/(?=[+-])/); if (s.marks[m] == null) throw new Error('no mark ' + m); return s.marks[m] + (+off || 0); };
let lines = [], total = 0, last = '';
for (const c of edl.clips) {
  const s = seg(c.seg), a = at(s, c.from), b = at(s, c.to);
  let i = s.ts.findLastIndex(t => t <= a); if (i < 0) i = 0;
  let t = a;
  while (t < b - 1e-6) {
    const next = Math.min(b, i + 1 < s.ts.length ? s.ts[i + 1] : b), d = next - t;
    if (d > 0) { last = `${HERE}frames/${c.seg}/${String(i).padStart(5, '0')}.jpg`; lines.push(`file '${last}'`, `duration ${d.toFixed(5)}`); total += d; }
    t = next; i++;
    if (i >= s.ts.length && t < b) { lines.push(`file '${last}'`, `duration ${(b - t).toFixed(5)}`); total += b - t; break; }
  }
  console.log(`clip ${c.seg} ${typeof c.from === 'number' ? c.from : c.from}..${c.to}: ${(b - a).toFixed(2)} s`);
}
lines.push(`file '${last}'`);
writeFileSync(HERE + 'concat.txt', lines.join('\n') + '\n');
const D = Math.round(total * FPS) / FPS;
console.log('video length', D.toFixed(2), 's');
if (D >= 60) throw new Error('too long');

// ---------- 2. captions: rendered as transparent full-frame PNGs (this ffmpeg has no drawtext) ----------
rmSync(HERE + 'caps', { recursive: true, force: true }); mkdirSync(HERE + 'caps');
const b = await chromium.launch({ headless: true });
const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
const css = `@font-face{font-family:Plex;src:url(data:font/ttf;base64,${readFileSync(FONT).toString('base64')});font-weight:600}@font-face{font-family:Plex;src:url(data:font/ttf;base64,${readFileSync(FONT5).toString('base64')});font-weight:500}
  html,body{margin:0;background:transparent;width:${W}px;height:${H}px;overflow:hidden}
  .cap{position:absolute;display:flex;align-items:center;gap:14px;padding:13px 24px 14px 18px;border-radius:12px;background:rgba(9,7,13,.78);
    border:1px solid rgba(255,255,255,.14);box-shadow:0 10px 30px rgba(0,0,0,.45);color:#f6f3ee;font:600 31px/1.2 Plex,sans-serif;letter-spacing:.1px;white-space:nowrap}
  .cap i{width:4px;align-self:stretch;border-radius:2px;background:#f95a99}
  .cap small{display:block;font:500 24px/1.3 Plex,sans-serif;color:rgba(246,243,238,.72);margin-top:3px}
  .cap .url{color:#f95a99}`;
const POS = { bl: 'left:56px;bottom:56px', br: 'right:56px;bottom:56px', bc: 'left:50%;bottom:56px;transform:translateX(-50%)', tc: 'left:50%;top:132px;transform:translateX(-50%)', tl: 'left:56px;top:132px', tr: 'right:56px;top:132px' };
for (const [k, c] of edl.captions.entries()) {
  const pos = c.css || POS[c.pos || 'bl'];
  await p.setContent(`<style>${css}</style><div class="cap" style="${pos}"><i></i><div>${c.text}${c.sub ? `<small>${c.sub}</small>` : ''}</div></div>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${HERE}caps/cap${k}.png`, omitBackground: true });
}

// ---------- 3. thumbnail 1280x720: a real frame + the game's name ----------
if (edl.thumb) {
  const s = seg(edl.thumb.seg), t = at(s, edl.thumb.t), i = Math.max(0, s.ts.findLastIndex(x => x <= t));
  const img = readFileSync(`${HERE}frames/${edl.thumb.seg}/${String(i).padStart(5, '0')}.jpg`).toString('base64');
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.setContent(`<style>${css}
    body{background:#000 url(data:image/jpeg;base64,${img}) center/cover no-repeat}
    .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,4,10,.92) 0%,rgba(6,4,10,.7) 34%,rgba(6,4,10,0) 62%)}
    .t{position:absolute;left:64px;top:50%;transform:translateY(-50%);color:#f6f3ee;font-family:Plex,sans-serif}
    .t h1{margin:0;font:600 92px/1 Plex,sans-serif;letter-spacing:-1px}
    .t h2{margin:14px 0 0;font:500 34px/1.2 Plex,sans-serif;color:rgba(246,243,238,.86)}
    .t h2 b{color:#f95a99;font-weight:600}
    .t p{margin:26px 0 0;font:500 20px/1.4 Plex,sans-serif;color:rgba(246,243,238,.66)}</style>
    <div class="shade"></div><div class="t"><h1>NYXERON</h1><h2>Nightlife Empire <b>v1.0</b></h2><p>Gameplay demo. Kelompok Empuy, Desain Game IT9063 UKDW</p></div>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: THUMB, type: 'jpeg', quality: 92 });
  console.log('thumb', THUMB);
}
await b.close();

// ---------- 4. soundtrack: two-pass loudnorm to about -16 LUFS ----------
const afade = `atrim=0:${D},afade=t=in:d=0.6,afade=t=out:st=${(D - 2.8).toFixed(2)}:d=2.8`;
const meas = stderr(['-hide_banner', '-i', MUSIC, '-af', `${afade},loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-']);
const m = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1));

// ---------- 5. encode ----------
const capIn = edl.captions.flatMap((c, k) => ['-loop', '1', '-t', String(D), '-i', `${HERE}caps/cap${k}.png`]);
let fc = `[0:v]fps=${FPS},scale=${W}:${H}:flags=lanczos,format=rgba[v0];`, cur = 'v0';
edl.captions.forEach((c, k) => {
  const f = 0.28, n = k + 2;
  fc += `[${n}:v]format=rgba,fade=t=in:st=${c.start}:d=${f}:alpha=1,fade=t=out:st=${(c.end - f).toFixed(2)}:d=${f}:alpha=1[c${k}];[${cur}][c${k}]overlay=0:0:enable='between(t,${c.start},${c.end})'[v${k + 1}];`;
  cur = `v${k + 1}`;
});
fc += `[${cur}]fade=t=in:st=0:d=0.4,fade=t=out:st=${(D - 0.7).toFixed(2)}:d=0.7,format=yuv420p[vout];`;
fc += `[1:a]${afade},loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000[aout]`;
mkdirSync(ROOT + 'dist', { recursive: true });
run(FF, ['-hide_banner', '-y', '-f', 'concat', '-safe', '0', '-i', HERE + 'concat.txt', '-i', MUSIC, ...capIn,
  '-filter_complex', fc, '-map', '[vout]', '-map', '[aout]', '-t', String(D), '-r', String(FPS),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-maxrate', '8M', '-bufsize', '16M', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', OUT]);
console.log('wrote', OUT, (statSync(OUT).size / 1e6).toFixed(1), 'MB');

// ---------- 6. QA: 12 evenly spaced frames + loudness ----------
rmSync(HERE + 'qa', { recursive: true, force: true }); mkdirSync(HERE + 'qa');
for (let k = 0; k < 12; k++) { const t = (D * (k + 0.5) / 12).toFixed(2); run(FF, ['-v', 'error', '-y', '-ss', t, '-i', OUT, '-frames:v', '1', '-q:v', '3', `${HERE}qa/qa_${String(k + 1).padStart(2, '0')}_${t}s.jpg`]); }
console.log(run(FP, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate,sample_rate', '-of', 'compact', OUT]));
const ln = stderr(['-hide_banner', '-i', OUT, '-af', 'ebur128', '-f', 'null', '-']);
console.log('loudness', ln.slice(ln.lastIndexOf('Integrated loudness')).replace(/\s+/g, ' ').slice(0, 120));
