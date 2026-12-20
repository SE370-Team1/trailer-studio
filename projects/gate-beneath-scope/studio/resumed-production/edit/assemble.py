#!/usr/bin/env python3
"""Frame-accurate conform; no generated imagery or audio. Run here."""
import csv, argparse, collections, functools, hashlib, html, json, os, re, shutil, subprocess, sys
from pathlib import Path
from types import SimpleNamespace
D=Path(__file__).resolve().parent; S=D.parents[2]; P=S.parent
FPS=30; END=5400
def j(path): return json.loads(Path(path).read_text())
def dump(path,data): Path(path).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
def run(args): return subprocess.run([str(v) for v in args],capture_output=True,text=True,check=True).stdout
@functools.lru_cache(None)
def meta(p):
    p=Path(p).resolve()
    if not p.exists():raise FileNotFoundError(p)
    key=hashlib.sha256(str([str(p),p.stat().st_size,p.stat().st_mtime_ns]).encode()).hexdigest()
    root=D/'.cache'/'ffprobe'; root.mkdir(parents=True,exist_ok=True); cached=root/(key+'.json')
    if cached.exists():return j(cached)
    data=json.loads(run(['ffprobe','-v','error','-of','json','-show_streams','-show_format',p]));dump(cached,data);return data

def localized(src, sub, label):
    src=Path(src).resolve(strict=True)
    if not src.is_relative_to(P): raise ValueError('Source is not from this local project collection')
    safe=re.sub('[^A-Za-z0-9_.-]','-',label)[:70]
    dest=D/'assets'/sub/(safe+'-'+hashlib.sha256(str(src.relative_to(P)).encode()).hexdigest()[:12]+src.suffix.lower())
    dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists() or src.stat().st_mtime_ns>dest.stat().st_mtime_ns or src.stat().st_size!=dest.stat().st_size:
        # regular copy: later trimming/replacing local assets never changes their originals
        shutil.copy2(src,dest)
    return dest.relative_to(D).as_posix()
def source(name):
    p=Path(name); return p if p.is_absolute() else P/p
def shot_source(x): return source(x['source'])
@functools.lru_cache(None)
def sha(p,mtime):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
@functools.lru_cache(None)
def archive_allow():
    return {Path(r['path']).resolve():r for r in j(D/'archive-verified-sources.json')['selection']}

def check(edits):
    ids=set(); occupied=collections.defaultdict(list); cursor=0; gaps=[]
    for x in sorted(edits,key=lambda q:q['at']):
        assert all(isinstance(x[k],int) for k in ('at','duration','source_in')), x
        a,n,i=x['at'],x['duration'],x['source_in']; p=shot_source(x).resolve(strict=True)
        assert x['id'] not in ids and x.get('proof') and x.get('native') and x.get('seen') is True, ('Unconfirmed picture',x)
        assert isinstance(x.get('main_place_proof'),str) and len(x['main_place_proof'].strip())>=16 and 'QUARANTINE' not in x['proof'], ('Missing verified actual main-place provenance',x['id'])
        ids.add(x['id']); assert 0<=cursor<=a and n>0 and i>=0 and a+n<=END
        assert p.is_relative_to(P) and p.suffix.lower() in ('.mov','.mp4','.mkv')
        if x.get('acquisition_mode','').endswith('(older build)'):
            rec=archive_allow().get(p);assert rec and sha(p,p.stat().st_mtime_ns)==rec['sha256'],('Archive identity not independently verified',x['id'])
            assert i/FPS>=rec['from']-.5/FPS-.001 and (i+n)/FPS<=rec['until']+.5/FPS+.001,('Outside approved visual handles',x['id'])
        m=meta(p); st=next(z for z in m['streams'] if z['codec_type']=='video')
        assert (i+n)/FPS<=float(st.get('duration',m['format']['duration']))+.01, ('range exceeds file',x)
        identity=x.get('raw_take',str(p)); raw0=x.get('raw_offset',0)+i
        assert not any(max(old,raw0)<min(old+length,raw0+n) for old,length in occupied[identity]), ('duplicate source frames',x)
        occupied[identity].append((raw0,n))
        assert 0<=x.get('frame_y',.5)<=1
        if cursor<a: gaps.append([cursor,a])
        cursor=a+n
    if cursor<END:gaps.append([cursor,END])
    return gaps
def frames(n): return round(n/FPS,9)
def build(edits,sound):
    gaps=check(edits); rows=sorted(edits,key=lambda x:x['at']); audio=[]
    for r in rows:
        if r.get('overlay'):
            o=r['overlay'];assert r['source_in']<=o['source_at_frame'] and o['source_at_frame']+o['duration_frames']<=r['source_in']+r['duration'] and (D.parent/'main-capture'/o['proof']).is_file()
            o['local']=localized(D.parent/'main-capture'/o['file'],'overlays','verified-hurt-capsule')
            o['at_frame']=r['at']+o['source_at_frame']-r['source_in']
        src=shot_source(r); r['region_in']=r['source_in']
        if r.get('crop'):
            w,h,x,y=map(int,r['crop']);m=meta(src);v=next(z for z in m['streams'] if z['codec_type']=='video')
            assert min(w,h)>0 and min(x,y)>=0 and x+w<=v['width'] and y+h<=v['height']
            st=hashlib.sha256(str([str(src),src.stat().st_mtime_ns,r['crop']]).encode()).hexdigest()[:12]
            dest=D/'assets'/'picture-reframes'/(r['id']+'-'+st+'.mp4');dest.parent.mkdir(exist_ok=True,parents=True)
            if not dest.exists():run(['ffmpeg','-nostdin','-v','error','-i',src,'-an','-vf',f'crop={w}:{h}:{x}:{y},setsar=1','-c:v','libx264','-threads','3','-preset','veryfast','-crf','16','-movflags','+faststart',dest])
            r['local']=str(dest.relative_to(D))
        else:r['local']=localized(src,'picture',src.stem)
    if sound:
        for k in sound.get('clips',[]):
            c=dict(k); p=(S/c['source']).resolve(); assert p.is_relative_to(P)
            m=meta(p); assert any(s['codec_type']=='audio' for s in m['streams'])
            assert c['source_in_s']>=0 and c['start_s']>=0 and c['duration_s']>0 and c['start_s']+c['duration_s']<=180.001
            assert c['source_in_s']+c['duration_s']<=float(m['format']['duration'])+.002
            c['source_original']=str(p.relative_to(S))
            if c['fade_in_s'] or c['fade_out_s'] or p.suffix.lower()!='.wav':
                signature=hashlib.sha256(json.dumps([str(p),p.stat().st_mtime_ns,c['source_in_s'],c['duration_s'],c['fade_in_s'],c['fade_out_s']]).encode()).hexdigest()[:12]
                path=D/'assets'/'sound-regions'/(c['id']+'-'+signature+'.wav');path.parent.mkdir(parents=True,exist_ok=True)
                hz=48000; samp=lambda t:round(float(t)*hz)
                filters=['aresample=48000','aformat=sample_fmts=fltp:channel_layouts=stereo',f"atrim=start_sample={samp(c['source_in_s'])}:end_sample={samp(c['source_in_s']+c['duration_s'])}",'asetpts=PTS-STARTPTS']
                if c['fade_in_s']:filters.append(f"afade=t=in:ss=0:ns={samp(c['fade_in_s'])}")
                if c['fade_out_s']:filters.append(f"afade=t=out:ss={samp(c['duration_s']-c['fade_out_s'])}:ns={samp(c['fade_out_s'])}")
                if not path.exists():run(['ffmpeg','-nostdin','-v','error','-i',p,'-vn','-af',','.join(filters),'-c:a','pcm_s24le',path])
                c['local']=path.relative_to(D).as_posix();c['region_in_s']=0
            else:
                c['local']=localized(p,'sound',c['id']);c['region_in_s']=c['source_in_s']
            c['gain']=10**((c['gain_db']+sound.get('master_gain_db',0))/20); audio.append(c)
    rep={'fps':30,'target_frames':END,'covered_frames':END-sum(b-a for a,b in gaps),'missing_intervals_frames':gaps,'shots':rows,'sound':audio}
    dump(D/'coverage.json',rep)
    aroot=S/'studio'/'the-gate-beneath-trailer'/'assets'
    (D/'assets/vendor').mkdir(parents=True,exist_ok=True);shutil.copy2(aroot/'vendor/gsap.min.js',D/'assets/vendor/gsap.min.js')
    shutil.copytree(aroot/'studio-name-overlay',D/'assets/studio-name-overlay',dirs_exist_ok=True)
    esc=lambda x:html.escape(str(x),quote=True)
    page=['<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=1920,height=804"><title>The Route Was Below | The Gate Beneath</title><script src="assets/vendor/gsap.min.js"></script><style>*{box-sizing:border-box;margin:0}html,body,#root{position:relative;overflow:hidden;width:1920px;height:804px;background:#070809}.shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#title{position:absolute;inset:0;display:grid;place-content:center;font-family:Georgia,serif;font-variant:small-caps;font-size:104px;letter-spacing:5px;color:#f0ebe1;z-index:4;text-shadow:0 2px 16px #110f0e;text-align:center;background:linear-gradient(0deg,rgba(9,10,18,.46),rgba(9,10,18,.20))}</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="180" data-fps="30" data-width="1920" data-height="804">']
    specshots=[]; cursor=0
    def missing(a,b):
        specshots.append(dict(id=f'capture-needed-{a}',source='placeholder',length=frames(b-a),label=f'OPEN PICTURE: frames {a}–{b} (exclusive)'))
    for r in rows:
        if r['at']>cursor: missing(cursor,r['at'])
        x=dict(id=r['id'],file=r['local'],length=frames(r['duration']),label=r['name'],frame_y=r.get('frame_y',.5)); x['from']=frames(r['source_in'])
        specshots.append(x);cursor=r['at']+r['duration']
        page.append(f'<video id="shot-{esc(r["id"])}" class="clip shot" muted playsinline src="{esc(r["local"])}" data-start="{frames(r["at"])}" data-duration="{frames(r["duration"])}" data-media-start="{frames(r["source_in"])}" data-track-index="0" data-timeline-label="{esc(r["name"])}" style="object-position:50% {100*r.get("frame_y",.5)}%"></video>')
    for r in rows:
        if r.get('overlay'):
            o=r['overlay']
            page.append(f'<img id="native-hurt-capsule" class="clip" src="{esc(o["local"])}" data-start="{frames(o["at_frame"])}" data-duration="{frames(o["duration_frames"])}" data-track-index="2" data-timeline-label="{esc(o["label"])}" aria-label="{esc(o["label"])}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% {100*r.get("frame_y",.5)}%;z-index:3;pointer-events:none">')
    if cursor<END:missing(cursor,END)
    with (D.parent/'DIRECTION-180.csv').open() as csvf:
        for slot in csv.DictReader(csvf):
            if not gaps: break
            a=int(slot['edit_in_frame_30fps']); b=int(slot['edit_out_frame_exclusive'])
            for ga,gb in gaps:
                u,v=max(a,ga),min(b,gb)
                if v>u:
                    page.append(f'<div class="clip" id="reserve-{esc(slot["slot"])}-{u}" data-start="{frames(u)}" data-duration="{frames(v-u)}" data-track-index="3" data-timeline-label="CAPTURE NEEDED · {esc(slot["slot"])}" aria-hidden="true" style="display:none"></div>')
    if rows and rows[0]['at']==0:
        page.append('<div id="signature" class="clip" data-composition-id="studio-name-overlay" data-composition-src="assets/studio-name-overlay/index.html" data-start="0" data-duration="1.5" data-track-index="1" style="position:absolute;inset:0;z-index:3;pointer-events:none"></div>')
    if rows and rows[-1]['at']+rows[-1]['duration']==END:
        page.append('<img id="title" class="clip" src="assets/title/title.png" alt="The Gate Beneath" data-track-index="2" data-start="174" data-duration="6" data-timeline-label="The Gate Beneath · game title" style="position:absolute;inset:0;width:1920px;height:804px;background:transparent">')
    stems=[]; fade=[]
    for c in audio:
        ident=esc(c['id']); start=c['start_s']; dur=c['duration_s']; vol=c['gain']
        page.append(f'<audio id="cue-{ident}" class="clip" src="{esc(c["local"])}" data-start="{start}" data-duration="{dur}" data-media-start="{c["region_in_s"]}" data-track-index="{c["track_index"]}" data-timeline-label="{esc(c["track_name"])}" data-volume="{vol:.10f}"></audio>')
        stems.append(dict(name=c['track_name'][:64],file=c['local'],at=start,offset=c['region_in_s'],duration=min(dur,round(float(meta((D/c['local']).resolve())['format']['duration'])-c['region_in_s'],6)),volume=round(vol,10),role='ambience' if '/cc0/' in c['source'] else 'music'))
    page.append('</div><script>const tl=gsap.timeline({paused:true});if(document.getElementById("title")){tl.fromTo("#title",{opacity:0},{opacity:1,duration:0.6,ease:"none"},174);}window.__timelines=window.__timelines||{};window.__timelines.main=tl;</script></body></html>')
    (D/'index.html').write_text('\n'.join(page))
    dump(D/'hyperframes.json',{'name':'The Gate Beneath | The Route Was Below'+(' · INCOMPLETE PICTURE' if gaps else '')})
    spec=dict(title='The Gate Beneath | The Route Was Below',length='3:00',fps=30,size=[1920,804],captions=False,segments=[dict(id='picture',chapter=False,shots=specshots)],stems=stems)
    dump(D/'trailer.yaml',spec) # JSON is valid YAML; supports local GarageBand MCP.
    print(f'{len(rows)} shots; {rep["covered_frames"]} / 5400 picture frames; {len(audio)} audio regions. Missing frame ranges: {gaps}.')
    return rep
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--gate',action='store_true');parser.add_argument('--rebuild',action='store_true',help='Overwrite generated index and trailer.yaml, including any manual edits; never touches source EDL or WAVs.')
    args=parser.parse_args(); edits=j(D/'picture.edl.json')
    if args.gate:
        gaps=check(edits); print('Open picture frame intervals:',gaps)
        if gaps:sys.exit(2)
        if not (D.parent/'sound/picture-mix-180.wav').is_file(): sys.exit('Missing source mix')
        print('Picture duration and source checks pass. Human content QA is still required.');return
    if not args.rebuild and (D/'index.html').exists():sys.exit('Refusing to overwrite editable timeline; use --rebuild explicitly.')
    sp=D.parent/'sound/picture-cues.json';build(edits,j(sp) if sp.exists() else None)
if __name__=='__main__':main()
