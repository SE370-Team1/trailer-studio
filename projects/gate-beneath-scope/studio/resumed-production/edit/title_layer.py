"""Editable minimal game-title layer for identical scope preview/export pixels."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
root=Path(__file__).resolve().parent
W,H=1920,804
text='THE GATE BENEATH'
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Georgia.ttf',87)
out=Image.new('RGBA',(W,H));draw=ImageDraw.Draw(out)
for y in range(H):draw.line((0,y,W,y),fill=(9,10,18,round(45+68*y/H)))
mask=Image.new('L',(W,H));pen=ImageDraw.Draw(mask);gap=8;length=sum(font.getlength(x) for x in text)+gap*(len(text)-1);x=(W-length)/2;y=H/2+4
for ch in text:
 pen.text((round(x),y),ch,font=font,fill=255,anchor='lm');x+=font.getlength(ch)+gap
shadow=Image.new('RGBA',out.size,(7,6,9));shadow.putalpha(mask.filter(ImageFilter.GaussianBlur(9)));out.alpha_composite(shadow)
ink=Image.new('RGBA',out.size,(244,239,227));ink.putalpha(mask);out.alpha_composite(ink)
d=root/'assets/title';d.mkdir(exist_ok=True,parents=True);out.save(d/'title.png')
