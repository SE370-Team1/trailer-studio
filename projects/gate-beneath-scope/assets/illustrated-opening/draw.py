from PIL import Image, ImageDraw, ImageFont, ImageFilter
from random import Random
from math import sin
from pathlib import Path
import sys
W,H=1440,604
ink='#211c18'; pale='#d4bd93'; red='#903625'; dark='#30271f'
def paper(seed):
 r=Random(seed)
 im=Image.new('RGB',(W,H)); pix=im.load()
 for y in range(H):
  for x in range(W):
   n=r.randrange(-9,10) - int(14*((x-W/2)/(W/2))**2+17*((y-H/2)/(H/2))**2)
   pix[x,y]=(218+n,196+n,155+n)
 return im
def font(n): return ImageFont.truetype('/System/Library/Fonts/Supplemental/Baskerville.ttc',n)
def title(d,x,y,s,n,c=ink,anchor='mm'):
 d.text((x,y),s,font=font(n),fill=c,anchor=anchor)
def rule(d,x,y,k=1,c=red):
 d.line((x-90*k,y,x-9*k,y),fill=c,width=2);d.line((x+9*k,y,x+90*k,y),fill=c,width=2)
 d.polygon([(x-5*k,y),(x,y-5*k),(x+5*k,y),(x,y+5*k)],fill=c)
def ridge(d, points, y, shade):
 d.polygon(points+[(W,y),(0,y)],fill=shade)
def scratch(d,p,seed,n=170,col='#65503d',th=22):
 r=Random(seed); lo=min(x for x,y in p); hi=max(x for x,y in p); top=min(y for x,y in p); bot=max(y for x,y in p)
 def inside(x,y):
  return sum(((ay>y)!=(by>y)) and x < (bx-ax)*(y-ay)/(by-ay)+ax for (ax,ay),(bx,by) in zip(p,p[1:]+p[:1]))%2
 for _ in range(n):
  x=r.randrange(lo,hi+1);y=r.randrange(top,bot+1);l=r.randrange(4,th)
  if inside(x,y) and inside(x+l,y-l//2):d.line((x,y,x+l,y-l//2),fill=col,width=r.choice([1,1,2]))
def mark(d,x,y,scale=1,fill=red):
 pts=[(0,-36),(29,-25),(34,1),(12,27),(4,34),(-24,14),(-33,-10),(-20,-29)]
 d.polygon([(x+a*scale,y+b*scale) for a,b in pts],fill=fill)
 d.line([(x-11*scale,y+13*scale),(x-11*scale,y-11*scale),(x,y-18*scale),(x+11*scale,y-11*scale),(x+11*scale,y+13*scale)],fill=pale,width=max(1,int(scale*3)),joint='curve')
 d.line((x-13*scale,y+13*scale,x+13*scale,y+13*scale),fill=pale,width=max(1,int(scale*2)))
def plate(i):
 im=paper(19+i);d=ImageDraw.Draw(im)
 if i==1:
  d.ellipse((937,102,1042,207),fill='#b55a37'); d.arc((941,105,1040,205),-63,140,fill='#824332',width=2)
  for o in [0,11,24]:
   d.line([(890-o,213+o),(947,211+o),(985,217+o),(1048+o,212+o)],fill='#aa8c6c',width=1)
  ridge(d,[(0,309),(184,249),(267,251),(417,186),(501,226),(561,208),(699,288),(822,243),(975,290),(1127,220),(1288,290),(1440,269)],H,'#b39774')
  ridge(d,[(0,373),(125,350),(254,272),(319,294),(472,252),(514,312),(571,324),(727,279),(823,335),(952,364),(1114,296),(1316,355),(1440,320)],H,'#806c53')
  p=[(0,469),(148,402),(220,411),(313,366),(379,394),(487,355),(602,384),(674,339),(755,357),(810,321),(864,380),(923,411),(1064,413),(1199,466),(1440,405),(1440,H),(0,H)]
  d.polygon(p,fill=dark);scratch(d,p,9,950,'#524132',42)
  for x,y,l in [(109,440,60),(286,405,39),(569,400,35),(867,388,24),(1245,487,61),(1320,466,45)]:
   d.line((x,y,x+4,y-l),fill=ink,width=3)
   for j in range(4):
    h=y-l+5+j*l/7; w=4+3*j
    d.polygon([(x+3,h-7),(x-w,h+12),(x+w,h+8)],fill=ink)
  d.line([(715,357),(727,348),(750,346),(760,354)], fill='#d3ad7a',width=2)
  d.rectangle((731,330,750,352),fill=ink)
  d.polygon([(728,332),(728,323),(740,316),(753,323),(753,332)],fill=ink)
  title(d,72,88,'WINDFALL',47,ink,'lm');title(d,74,129,'From the field notes',24,ink,'lm')
  d.line((75,151,221,151),fill=red,width=2)
 if i==2:
  d.ellipse((221,33,1248,685),fill='#d0b58a')
  # Sleeve, glove, blank margin. A diagonal blade is the visual lead into the gate.
  p=[(185,604),(251,527),(407,446),(518,402),(576,420),(619,491),(595,604)]
  d.polygon(p,fill=dark);scratch(d,p,11,590,'#7c6346',34)
  hand=[(477,471),(484,431),(527,393),(569,389),(588,362),(612,351),(633,362),(654,401),(639,443),(596,469),(562,494),(518,509)]
  d.polygon(hand,fill='#72553e',outline=ink,width=5);scratch(d,hand,16,185,'#493729',20)
  for o in range(4):d.line([(503+o*17,450-o*12),(530+o*17,448-o*12),(553+o*17,466-o*12)],fill='#3a2920',width=3)
  d.line((568,485,696,364),fill=ink,width=26)
  d.line((664,350,721,408),fill=ink,width=13)
  d.line((665,351,720,405),fill='#a67b4b',width=4)
  blade=[(693,367),(1033,76),(1072,58),(1050,99),(713,387)]
  d.polygon(blade,fill='#a98f68',outline=ink,width=4)
  d.line((710,374,1055,71),fill='#e7d1a6',width=3)
  d.line((734,366,1038,97),fill='#614a35',width=2)
  d.line([(602,495),(616,514),(614,539),(637,553)],fill=red,width=8)
  d.line([(606,497),(629,510),(635,533),(650,539)],fill='#b65e3b',width=4)
  for x,y in [(900,231),(939,249),(922,282),(973,275)]:d.line((x,y,x+18,y-3),fill='#a58b6e',width=2)
 if i==3:
  d.ellipse((463,78,985,592),fill='#b7a07a')
  for j in range(13):
   d.line((0,490+j*9,1440,475+j*12), fill=('#ac926b' if j%2==0 else '#ba9f75'),width=1)
  l=[(0,604),(0,230),(109,216),(228,300),(278,276),(396,418),(486,397),(545,492),(616,503),(651,604)]
  r=[(1440,604),(1440,190),(1299,239),(1234,293),(1163,265),(1052,362),(990,338),(932,438),(856,458),(823,604)]
  for s in [l,r]:d.polygon(s,fill='#554636');scratch(d,s,10+len(s),630,'#807057',43)
  a=[(541,497),(545,239),(590,184),(622,126),(697,85),(766,89),(837,142),(873,214),(909,241),(902,497),(838,514),(831,273),(791,224),(766,192),(717,161),(673,187),(629,229),(616,283),(616,508)]
  d.polygon(a,fill=ink);scratch(d,a,44,1180,'#766047',28)
  d.polygon([(619,507),(621,285),(642,245),(671,210),(717,175),(762,204),(800,248),(830,283),(835,505)],fill='#34231e')
  d.line([(724,490),(713,442),(726,403),(720,368),(734,324),(732,283),(739,243)],fill=red,width=5,joint='curve')
  d.line([(724,490),(713,442),(726,403),(720,368),(734,324)],fill='#b6603b',width=2)
  for j in range(21):
   x=562+j*15
   if j%3: d.line((x,505,x+(x-720)//3,559+j%4*11),fill='#48392d',width=2)
  d.ellipse((706,529,725,550),fill=ink)
  d.polygon([(708,542),(728,543),(736,589),(700,588)],fill=ink)
  d.line((725,562,751,587),fill=ink,width=3)
 if i==4:
  d.rectangle((0,0,W,H),fill='#201a17')
  speck=Random(42)
  for _ in range(23000):
   x,y=speck.randrange(W),speck.randrange(H);z=speck.randrange(17,40)
   d.point((x,y),fill=(z+10,z+4,z))
  mark(d,720,169,1.1)
  title(d,720,261,'THE GATE BENEATH',91,'#ead6ab')
  rule(d,720,328,0.94,'#a65139')
  title(d,720,371,'SE370 TEAM 1',25,'#e0be98')
 return im
for i in range(1,5):plate(i).save(f'plate-{i:02d}.png')
