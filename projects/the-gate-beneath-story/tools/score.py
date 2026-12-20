"""Score for the trailer, made only from the game's own sounds (game repo: assets/sound/*.wav).
Drums and metal are the files as they are; the bell is CuePerfect pitched down; the pad and horns are
ShipEngine and ShipTakeoff passed through narrow filters tuned to notes. No outside sample, no oscillator."""
import numpy as np, wave, os, sys
HERE=os.path.dirname(os.path.abspath(__file__)); SND=os.path.join(HERE,'../assets/game-sound'); SR=48000; BPM=120; B=60/BPM
rng=np.random.default_rng(7)
def load(n):
    w=wave.open(f'{SND}/{n}.wav'); sr=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
    x=x.reshape(-1,w.getnchannels()).mean(1)
    return res(x,sr/SR)
def res(x,r):
    n=max(8,int(len(x)/r)); return np.interp(np.arange(n)*r,np.arange(len(x)),x,right=0)
C={}
def S(n,take=None):
    k=f'{n}{(take or rng.integers(1,6)):02d}'
    if k not in C: C[k]=load(k)
    return C[k]
BEATS=float(sys.argv[2]) if len(sys.argv)>2 else 174
N=int((BEATS*B+3)*SR); dry=np.zeros((N,2)); wet=np.zeros((N,2))
def put(b,x,g=1,pan=0,send=.15,rate=1,lp=None,hp=None):
    if rate!=1: x=res(x,rate)
    if lp or hp:
        X=np.fft.rfft(x,len(x)*2); f=np.fft.rfftfreq(len(x)*2,1/SR)
        if lp: X*=1/np.sqrt(1+(f/lp)**6)
        if hp: X*=1/np.sqrt(1+(hp/np.maximum(f,1))**6)
        x=np.fft.irfft(X)[:len(x)]
    i=int(b*B*SR); 
    if i>=N: return
    if i<0: x=x[-i:]; i=0
    x=x[:N-i]; a=(pan+1)*np.pi/4; st=np.stack([x*np.cos(a),x*np.sin(a)],1)*g*1.41
    dry[i:i+len(x)]+=st; wet[i:i+len(x)]+=st*send
hz=lambda m:440*2**((m-69)/12)
def loop(x,n):
    f=int(.25*SR); out=np.zeros(n+len(x)); i=0; w=np.ones(len(x)); w[:f]=np.linspace(0,1,f)**.5; w[-f:]=np.linspace(1,0,f)**.5
    while i<n: out[i:i+len(x)]+=x*w; i+=len(x)-f
    return out[:n]
def tuned(src,notes,secs,width=.0035,harm=6,tilt=1.2):
    n=int(secs*SR); x=loop(src,n); X=np.fft.rfft(x); f=np.fft.rfftfreq(n,1/SR); g=np.zeros_like(f)
    mag=np.abs(X); k=np.ones(801)/801; mag=np.convolve(mag,k,'same')+1e-6; X=X/mag
    for m in notes:
        for h in range(1,harm+1):
            c=hz(m)*h; g+=np.exp(-.5*((f-c)/(c*width+.4))**2)/h**tilt/np.sqrt(c*width+.4)
    y=np.fft.irfft(X*g,n); return y/np.abs(y).max()
def env(x,a,r):
    n=len(x); e=np.ones(n); a=min(int(a*SR),n//2); r=min(int(r*SR),n-a); e[:a]=np.linspace(0,1,a)**1.5; e[-r:]*=np.linspace(1,0,r)**1.5; return x*e
def pad(b,beats,notes,g=.2,a=1,r=1.2,harm=5,send=.5):
    for p in (-.7,.7): put(b,env(tuned(res(S('ShipEngine',1),1+.01*p),notes,beats*B+r,harm=harm),a,r),g*.42,p,send)
def horn(b,beats,notes,g=.4,a=.06,r=.8):
    for p in (-.4,.4): put(b,env(tuned(S('ShipTakeoff',1+int(p>0)),notes,beats*B+r,width=.0022,harm=12,tilt=.85),a,r),g*.46,p,.35)
def bell(b,m,g=.4,pan=0):
    x=S('CuePerfect',1); base=4766.
    put(b,x,g*1.7,pan,.8,rate=hz(m)/base); put(b,x,g*.7,-pan,.6,rate=hz(m+12)/base)
def boom(b,g=1):
    put(b,S('ImpactSlam'),g*.9,0,.3,.8); put(b,S('ImpactShockwave'),g*.55,0,.5,.7); put(b,S('HitImpact',4),g*.9,0,.2,.75); put(b,S('ShipTakeoff'),g*.45,0,.3,.8)
def kick(b,g=.8): put(b,S('HitImpact'),g,0,.1,.9); put(b,S('MoveLandHeavy'),g*.5,0,.15,.8)
def tom(b,g=.5,r=1.,pan=0): put(b,S('MoveLandHeavy'),g,pan,.3,r); put(b,S('HitBareLight'),g*.6,pan,.25,r)
def clang(b,g=.35,pan=.2,r=1.): put(b,S('DefenseDeflect'),g*1.6,pan,.45,r)
def tick(b,g=.14,pan=-.3): put(b,S('SwingBlade'),g*2.2,pan,.1,1.5,hp=1800)
def riser(b1,beats,g=.5):
    n=int(beats*B*SR); x=loop(S('ShipTakeoff',3),n); e=np.linspace(0,1,n)**2.2; put(b1-beats,x*e,g,0,.3,1.); 
    r=res(S('ImpactShockwave',2)[::-1],.55); put(b1-len(r)/SR/B,r,g*.8,0,.3)
def groove(b,bars,g=1,full=True):
    for k in range(int(bars)):
        o=b+k*4
        kick(o,.85*g); kick(o+1.5,.5*g); kick(o+2.5,.65*g)
        clang(o+1,.26*g,.25); clang(o+3,.32*g,-.2,.9); tom(o+1,.35*g,1.1,-.4); tom(o+3,.45*g,.95,.4)
        for j in range(8): tick(o+j*.5,(.17 if j%2 else .1)*g,.5 if j%2 else -.5)
        if full:
            for j,r in ((.75,1.25),(1.75,1.15),(3.5,1.05),(3.75,.9)): tom(o+j,.3*g,r,(-1)**int(j*4)*.6)
Dm=[38,50,57,62,65]; Bb=[34,46,53,58,62]; F=[41,53,57,60,65]; Cc=[36,48,55,60,64]; Gm=[31,43,55,58,62]; A=[33,45,52,57,61]
theme=[(0,74),(1,77),(2,76),(3,69),(4,74),(5,77),(6,79),(7,81)]
def motif(b,g=.4,sp=1,cut=8):
    for i,(o,m) in enumerate(theme[:cut]): bell(b+o*sp,m,g,.3*(-1)**i)
exec(open(os.path.join(HERE,'arrangement.py')).read())
# room: decaying noise cut from the game's stone crack
ir=loop(load('ImpactFissure02')[4000:],int(2.2*SR)); ir=ir*np.exp(-np.arange(len(ir))/SR*2.6); F2=np.fft.rfftfreq(N+len(ir),1/SR)
out=dry.copy()
for c in range(2):
    I=np.fft.rfft(np.roll(ir,c*331),N+len(ir)); H=1/np.sqrt(1+(F2/4200)**4)*1/np.sqrt(1+(160/np.maximum(F2,1))**4)
    y=np.fft.irfft(np.fft.rfft(wet[:,c],N+len(ir))*I*H)[:N]; out[:,c]+=y*(.9/np.sqrt((ir**2).sum()))
for a,b in MUTE:
    i,j=int(a*B*SR),int(b*B*SR); f=int(.02*SR); out[i:i+f]*=np.linspace(1,0,f)[:,None]; out[i+f:j]=0
out=np.tanh(out*.85)/.9; end=int(BEATS*B*SR); out=out[:end]; f=int(1.5*SR); out[-f:]*=np.linspace(1,0,f)[:,None]
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out,-1,1)*32000).astype('<i2').tobytes()); w.close()
print('ok',len(out)/SR,np.abs(out).max())
