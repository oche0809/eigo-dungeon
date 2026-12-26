# 全ての読み上げ文を Kokoro で音声ファイルにする(再実行しても作り済みはとばす)
import json, os, subprocess, sys
import numpy as np
from kokoro_onnx import Kokoro
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PH = os.path.expanduser('~/Desktop/アプリ開発/phonics-school/.tts/models/')
FFMPEG = os.path.expanduser('~/.local/bin/ffmpeg')
VOICES = [('af_heart','en-us'),('am_michael','en-us'),('bf_emma','en-gb'),('bm_george','en-gb')]
texts = json.load(open(os.path.join(ROOT,'tools','texts.json'), encoding='utf-8'))
k = Kokoro(PH+'kokoro-v1.0.onnx', PH+'voices-v1.0.bin')
for v, lang in VOICES:
    d = os.path.join(ROOT,'audio',v); os.makedirs(d, exist_ok=True)
    for h, t in texts.items():
        out = os.path.join(d, h+'.mp3')
        if os.path.exists(out): continue
        a, sr = k.create(t, voice=v, speed=1.0, lang=lang)
        a = np.concatenate([np.zeros(int(sr*0.08),dtype=a.dtype), a])
        p = subprocess.run([FFMPEG,'-y','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','48k',out], input=a.astype('float32').tobytes())
        if p.returncode: sys.exit('ffmpeg failed '+out)
    print('done', v, flush=True)
json.dump(texts, open(os.path.join(ROOT,'audio','manifest.json'),'w', encoding='utf-8'), ensure_ascii=False)
print('ALL DONE')
