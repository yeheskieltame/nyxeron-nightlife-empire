# sheet.py <out.jpg> <segment> <t1> <t2> ... -> 3-column contact sheet of the frames nearest those times, with labels via filenames printed
import json, sys, subprocess
out, seg, times = sys.argv[1], sys.argv[2], list(map(float, sys.argv[3:]))
ts = json.load(open(f'frames/{seg}/index.json'))['ts']; t0 = ts[0]
files = [f'frames/{seg}/{min(range(len(ts)), key=lambda k: abs(ts[k]-t0-t)):05d}.jpg' for t in times]
cols = 3; rows = (len(files) + cols - 1) // cols
while len(files) < rows * cols: files.append(files[-1])
args = ['ffmpeg', '-v', 'error', '-y']
for f in files: args += ['-i', f]
fc = ''.join(f'[{i}]scale=640:360[v{i}];' for i in range(len(files)))
lay = '|'.join(f'{(i % cols) * 640}_{(i // cols) * 360}' for i in range(len(files)))
fc += ''.join(f'[v{i}]' for i in range(len(files))) + f'xstack=inputs={len(files)}:layout={lay}[o]'
subprocess.run(args + ['-filter_complex', fc, '-map', '[o]', '-q:v', '3', out], check=True)
print(out, times)
