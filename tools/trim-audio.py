import os, subprocess, concurrent.futures, json
items = json.load(open('data/audio-manifest.json'))
files = [it['file'] for it in items]
FILTER = "silenceremove=start_periods=1:start_threshold=-45dB:start_duration=0.02,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_duration=0.02,areverse,adelay=50,apad=pad_dur=0.10"
def work(f):
    src = os.path.join('public/audio', f)
    tmp = os.path.join('/tmp', 'trim_' + f)
    try:
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',src,'-af',FILTER,'-c:a','aac','-b:a','64k','-ar','44100','-ac','1',tmp], check=True, timeout=30)
        if os.path.getsize(tmp) > 500:
            os.replace(tmp, src)
            return None
        return (f, 'small output')
    except Exception as e:
        return (f, str(e))
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    errs = [r for r in ex.map(work, files) if r]
print('done', len(files), 'errors', len(errs))
for e in errs[:10]: print(e)
