import json, os, subprocess, tempfile, concurrent.futures, time

EDGE = '/tmp/tts-venv/bin/edge-tts'
VOICE = os.environ.get('TTS_VOICE', 'zh-CN-XiaoxiaoNeural')
RATE = os.environ.get('TTS_RATE', '-8%')
items = json.load(open('data/audio-manifest.json', encoding='utf-8'))
outdir = 'public/audio'
os.makedirs(outdir, exist_ok=True)

def gen(it):
    out = os.path.join(outdir, it['file'])
    mp3 = os.path.join(tempfile.gettempdir(), 'edge_' + it['file'] + '.mp3')
    last = None
    for attempt in range(4):
        try:
            subprocess.run([EDGE, '--voice', VOICE, f'--rate={RATE}', '--text', it['text'], '--write-media', mp3],
                           check=True, timeout=40, capture_output=True)
            if os.path.getsize(mp3) > 800:
                break
        except Exception as e:
            last = e
        time.sleep(1.5 * (attempt + 1))
    else:
        return (it, str(last))
    try:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp3, '-c:a', 'aac', '-b:a', '64k', '-ar', '44100', '-ac', '1', out],
                       check=True, timeout=40)
        os.remove(mp3)
        return None
    except Exception as e:
        return (it, str(e))

if __name__ == '__main__':
    todo = items if os.environ.get('FORCE') else [it for it in items if not os.path.exists(os.path.join(outdir, it['file'])) or os.path.getsize(os.path.join(outdir, it['file'])) < 1000]
    print('voice', VOICE, 'rate', RATE, 'total', len(items), 'todo', len(todo), flush=True)
    errs = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for i, r in enumerate(ex.map(gen, todo)):
            if r: errs.append(r)
            if (i+1) % 100 == 0: print('done', i+1, 'errors', len(errs), flush=True)
    print('finished errors', len(errs), flush=True)
    for e in errs[:10]: print(e, flush=True)
