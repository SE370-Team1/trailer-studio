import sharp from 'sharp';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const dir = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(dir, 'index.html'), 'utf8');
const shape = src.match(/<g id="sussy-name-ink" transform="([^"]+)">/)[1];
const strokes = [...src.matchAll(/<path data-pen="[^"]+" data-from="([^"]+)" data-to="([^"]+)" stroke-width="([^"]+)" d="([^"]+)"\s*\/>/g)];
if (strokes.length !== 13) throw Error('Expected 13 hand-drawn letter strokes');
const clamp = t => Math.max(0, Math.min(1, t));

function pathLength(d) {
  const tokens = d.match(/[MCl]|-?(?:\d+(?:\.\d*)?|\.\d+)/g);
  let i=0, x=0, y=0, total=0;
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') [x,y] = [Number(tokens[i++]),Number(tokens[i++])];
    else if (command === 'l') {
      const dx=Number(tokens[i++]), dy=Number(tokens[i++]);
      total += Math.hypot(dx,dy); x += dx; y += dy;
    } else if (command === 'C') {
      const [a,b,c,e,f,g] = tokens.slice(i,i+6).map(Number); i+=6;
      let px=x, py=y;
      for (let j=1;j<=24;j++) {
        const t=j/24, q=1-t;
        const sx=q*q*q*x+3*q*q*t*a+3*q*t*t*c+t*t*t*f;
        const sy=q*q*q*y+3*q*q*t*b+3*q*t*t*e+t*t*t*g;
        total += Math.hypot(sx-px,sy-py); px=sx; py=sy;
      }
      x=f;y=g;
    } else throw Error(`Unsupported path token ${command}`);
  }
  return total;
}
function frame(t) {
  const letters=strokes.map(([,from,to,width,d])=>{
    const p=clamp((t-Number(from))/(Number(to)-Number(from)));
    if (p===0) return '';
    const length=pathLength(d);
    const progress=.34*p+.66*p*p*(3-2*p);
    const dash=p===1 ? '' : `stroke-dasharray="${(length*progress).toFixed(3)} ${(length*2).toFixed(3)}"`;
    return `<path stroke="#141210" stroke-opacity=".79" stroke-width="${Number(width)+4.7}" ${dash} d="${d}"/><path stroke="#f1e7cf" stroke-width="${width}" ${dash} d="${d}"/>`;
  });
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="804" viewBox="0 0 1920 804"><g fill="none" stroke-linecap="round" stroke-linejoin="round" transform="${shape}" opacity="${clamp((1.50-t)/.19)}">${letters.join('')}</g></svg>`);
}
const temp=mkdtempSync(join(dir,'.render-vectors-'));
try {
  for(let i=0;i<45;i++) {
    const out=join(temp,String(i).padStart(3,'0')+'.png');
    await sharp(frame(i/30)).png().toFile(out);
    if ([0,27,44].includes(i)) await sharp(frame(i/30)).png().toFile(join(dir,`frame-${i}.png`));
  }
  const ff=spawnSync('ffmpeg',[
    '-y','-hide_banner','-loglevel','error','-framerate','30','-i',join(temp,'%03d.png'),
    '-frames:v','45','-an','-vf','format=yuva444p10le','-c:v','prores_ks','-profile:v','4','-alpha_bits','16','-threads','2',join(dir,'studio-name-alpha.mov')
  ],{stdio:'inherit'});
  if(ff.status!==0) throw Error('FFmpeg alpha export failed');
} finally { rmSync(temp,{force:true,recursive:true}); }
