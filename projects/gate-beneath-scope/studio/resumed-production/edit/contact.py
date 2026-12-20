from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess as sp,io
P=Path.home()/'dev/trailer-studio/projects'; output=Path(__file__).resolve().parent/'review';output.mkdir(exist_ok=True)
def frame(arg):
    f,t=arg
    c=['ffmpeg','-v','error','-ss',str(t),'-i',str(f),'-frames:v','1','-vf','scale=300:168:force_original_aspect_ratio=decrease,pad=300:168:(ow-iw)/2:(oh-ih)/2','-threads','1','-f','image2pipe','-vcodec','mjpeg','pipe:']
    b=sp.run(c,stdout=sp.PIPE,stderr=sp.DEVNULL).stdout
    return Image.open(io.BytesIO(b)).convert('RGB') if b else Image.new('RGB',(300,168))
for p in ['the-gate-beneath-story','the-gate-beneath-freestyle']:
    allf=sorted((P/p/'footage').glob('*.mp4')); jobs=[(f,t) for f in allf for t in (1.0,3.4,5.8)]
    with ThreadPoolExecutor(4) as tp: frames=list(tp.map(frame,jobs))
    for offset in range(0,len(allf),7):
        d=Image.new('RGB',(900,190*min(7,len(allf)-offset)),'#161616');draw=ImageDraw.Draw(d)
        for r,f in enumerate(allf[offset:offset+7]):
            for k,t in enumerate((1,3.4,5.8)):d.paste(frames[3*(r+offset)+k],(300*k,r*190))
            draw.text((7,r*190+169),f'{f.stem} / {p} / 1s, 3.4s, 5.8s',fill='white')
        d.save(output/f'{p}-{offset}.jpg')
