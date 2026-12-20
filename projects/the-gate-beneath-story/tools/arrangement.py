# beats at 120 BPM; section starts match trailer.yaml
MUTE=[(9,10),(134,136)]
def slash(b,g=.6): put(b-.25,S('SwingBlade'),g,-.2,.15); put(b,S('HitBlade'),g,.15,.2)
def scribble(a,b,g=.05):
    t=a
    while t<b: put(t,S('MoveLandLight'),g*(.6+.8*rng.random()),.2,.05,2.4+rng.random(),hp=900); t+=.16+.1*rng.random()
def page(b,lead=2.4): put(b,S('SwingHeft'),.45,0,.3,.7); put(b+.2,S('MoveLandLight'),.35,0,.3,.8); scribble(b+lead,b+lead+4.6)
def soul(b,g=.8):
    for i,m in enumerate((62,65,69,74,77,81,86)): bell(b+i*.22,m,g*.45,(-1)**i*.5)
    put(b,S('ShipTakeoff',2),g*.5,0,.4,1.3)
# hook
boom(0,1.1); horn(0,3,[38,50,57],.6); soul(3.2); boom(3,.5); pad(3,3,Dm,.3,.05,.3)
for i in range(6): tom(3+i*.5,.35+i*.06,1.2-.05*i,(-1)**i*.5)
for i,b in enumerate((6,7,8)): kick(b,1); clang(b,.5,(-1)**i*.3); slash(b,.7); horn(b,.8,[38,50,57,62][:3],.4)
riser(9,3,.5)
# grandpa, the heir
pad(10,8,Dm,.3); pad(18,8,Bb,.3); motif(10.5,.5,1); motif(18.5,.42,1,6)
for b in range(10,26,2): kick(b,.4); kick(b+.5,.22)
riser(26,5,.6)
# steal
boom(26,.9); groove(26,2,.95); groove(42,1.5,1)
for b,n in ((26,Dm),(30,Bb),(42,F),(45,Cc)): pad(b,3.5,n,.22,.1,.3); horn(b,1.5,n[:3],.34)
for b in (26.6,27.9,29,30.2,33,42.4,44.6,46.6): slash(b,.5)
boom(32.3,.5)
pad(34,8,Dm,.32,.05,.5); kick(34,.7); slash(34.5,.6); soul(35.6,1); motif(38,.36,.5)
for i in range(8): tom(36+i*.75,.25+.03*i,1.3-.05*i,(-1)**i*.5)
boom(41,.45)
# A stitch on the sail
page(48); pad(48,10,Bb,.24); bell(48,81,.45); bell(49,77,.34); bell(50,74,.34)
riser(58,4,.5); boom(58,.7); groove(58,2.5,.6,False)
for b,n in ((58,F),(62,Cc),(65,Dm)): pad(b,3.5,n,.34,.3,.5); horn(b,2.5,n[:4],.3)
put(58,loop(S('ShipEngine',1),int(5*SR)),.12,0,.2); motif(58,.42,1)
# The Brute's count
page(68); pad(68,10,Dm,.22); bell(68,74,.42); bell(69,77,.34); bell(70,76,.3)
for i in range(8): tom(70+i,.18+.025*i,1.4)
riser(78,3,.5)
for i,b in enumerate((79,82,85,88)):
    boom(b,1); horn(b,1.6,[[38,50,57],[38,50,58],[39,51,58],[38,50,62]][i],.5); clang(b,.5)
    for j in range(3): tom(b+1+j*.5,.25+.06*j,1.2-.06*j,(-1)**j*.5)
slash(88,1)
groove(90,3,1.1)
for b,n in ((90,Dm),(94,Bb),(98,Cc)): pad(b,4,n,.22,.1,.3); horn(b,1.5,n[:3],.4); horn(b+2.5,1,n[:3],.3)
for b in (91,93.4,94.6,96.8,98.6,100.6): slash(b,.55)
boom(91,.5)
# The view from below: no drums
page(102); pad(102,10,Gm,.26); bell(102,79,.45); bell(103,74,.34); bell(104,70,.34)
boom(112,.7); pad(112,7,Gm,.42,.6); pad(118,7,A,.4); motif(113,.5,1); bell(121,76,.4); bell(122.5,73,.4)
for b in range(112,124,2): kick(b,.35)
# The ledge on the west edge, silence, the S gate
page(124); pad(124,10,Dm,.24,1,.3); bell(124,74,.42); bell(125,77,.34)
for i in range(15): kick(126+i*.53,.2+.035*i)
riser(134,5,.7)
boom(136,1.3); horn(136,6,[38,50,57,62],.75); pad(136,12,Dm,.36,.1); motif(140,.45,1)
for b in (138,140,142,144,146): kick(b,.8); tom(b+.5,.45,.9)
for i in range(6): put(144.6+i*.42,S('MoveLandLight'),.5,0,.2)
riser(148,4,.8)
# go deeper
groove(148,4,1.15)
for i in range(16): clang(156+i*.5,.24+.014*i,(-1)**i*.4,1+.02*i); tom(156+i*.5+.25,.4,1.2-.02*i,(-1)**i*.6)
for b in (148,150,152,156,157,158,159,160,162): slash(b,.65)
for b,n in ((148,Dm),(150,Bb),(152,F),(154,Cc),(156,Dm),(158,Bb),(160,Gm),(162,A)): pad(b,2,n,.26,.05,.2); horn(b,1.2,n[:4],.5)
boom(156,.8); riser(164,5,.8)
# logo
boom(164,1.35); horn(164,5,[38,50,57,62],.75); pad(164,13,[38,50,57,62,66],.36,.1,1.5); motif(166,.55,1)
