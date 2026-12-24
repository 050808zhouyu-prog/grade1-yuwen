import json, os, subprocess, tempfile, concurrent.futures, sys
items = json.load(open('data/audio-manifest.json', encoding='utf-8'))
outdir = 'public/audio'
os.makedirs(outdir, exist_ok=True)
missing = [it for it in items if not os.path.exists(os.path.join(outdir, it['file']))]
print('total', len(items), 'to generate', len(missing))

def gen(it):
    aiff = os.path.join(tempfile.gettempdir(), 'tts_' + it['file'] + '.aiff')
    out = os.path.join(outdir, it['file'])
    try:
        subprocess.run(['say', '-v', 'Tingting', '-r', '160', '-o', aiff, it['text']], check=True, timeout=30)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', aiff, '-c:a', 'aac', '-b:a', '56k', '-ar', '44100', '-ac', '1', out], check=True, timeout=30)
        os.remove(aiff)
        return None
    except Exception as e:
        return (it, str(e))

with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    errs = [r for r in ex.map(gen, missing) if r]
print('errors', len(errs))
for e in errs[:5]: print(e)
