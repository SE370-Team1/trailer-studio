import path from 'node:path'
import { copyFile, mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { hyperframes, STUDIO_ROOT } from './exec.js'
import { verifyVideo } from './delivery.js'

export const BUMPER_SECONDS = 3
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function bumperHTML(name) {
  name = name.trim()
  if (!name || Array.from(name).length > 32 || /[\r\n]/.test(name)) throw new Error('studio name must be one line, 1–32 characters')
  const size = name.length > 20 ? 102 : 144
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Studio bumper</title><style>
    *{box-sizing:border-box}body{margin:0;background:#090909}#root{width:1920px;height:1080px;position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 54%,#20201f,#090909 66%);color:#f7f3eb;font-family:Arial,Helvetica,sans-serif}
    #floor{position:absolute;left:570px;top:643px;width:780px;height:1px;background:linear-gradient(90deg,transparent,#5c5952,transparent)}
    #shadow{position:absolute;left:-57px;top:638px;width:114px;height:17px;background:#000;filter:blur(9px);border-radius:50%;opacity:0}
    #dot{position:absolute;left:-52px;top:-52px;width:104px;height:104px;border-radius:50%;background:radial-gradient(circle at 34% 27%,#fffdfa,#eee5d5 63%,#c6b7a1);box-shadow:0 0 22px #fff2cc47}
    #face{position:absolute;left:37px;top:48px;width:10px;height:12px;background:#171515;border-radius:55%;box-shadow:22px 0 #171515}
    #steam{position:absolute;left:960px;top:570px} .cloud{position:absolute;border-radius:50%;width:164px;height:104px;left:-82px;top:-52px;background:radial-gradient(ellipse,#f1e9da9c,#ede8e44d 45%,transparent 72%);opacity:0}
    .spark{position:absolute;width:9px;height:9px;border-radius:50%;background:#f0d3a3;left:-4px;top:-4px;opacity:0}
    #word{position:absolute;left:120px;right:120px;top:449px;text-align:center;font-size:${size}px;line-height:1.1;font-weight:800;letter-spacing:-.065em;opacity:0;white-space:nowrap}
    #present{position:absolute;top:631px;left:0;right:0;text-align:center;font-size:26px;letter-spacing:.47em;opacity:0;color:#d3bd96}
  </style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="3" data-width="1920" data-height="1080" data-fps="30">
    <div id="floor"></div><div id="shadow"></div><div id="dot"><i id="face"></i></div>
    <div id="steam">${'<div class="cloud"></div>'.repeat(10)}${'<div class="spark"></div>'.repeat(6)}</div>
    <div id="word">${esc(name)}</div><div id="present">P R E S E N T S</div>
  </div><script src="gsap.min.js"></script><script>
    window.__timelines = window.__timelines || {};
    const tl = gsap.timeline({ paused: true }); window.__timelines.main = tl;
    tl.set('#dot', {x:315,y:337}, 0).set('#shadow',{x:315,opacity:.6},0);
    tl.to('#dot',{x:682,duration:.46,ease:"none"},0).to('#dot',{y:591,duration:.46,ease:"power2.in"},0)
      .to('#shadow',{x:682,duration:.46,ease:"none"},0)
      .to('#dot',{scaleX:1.27,scaleY:.74,duration:.07},.43)
      .to('#dot',{scaleX:.91,scaleY:1.12,duration:.09},.50)
      .to('#dot',{x:1070,duration:.52,ease:"power1.out"},.50)
      .to('#shadow',{x:1070,duration:.52,ease:"power1.out"},.50)
      .to('#dot',{y:405,duration:.25,ease:"power2.out"},.50)
      .to('#dot',{y:594,duration:.27,ease:"power2.in"},.75)
      .to('#dot',{scaleX:1.23,scaleY:.78,duration:.09},.97)
      .to('#dot',{x:960,y:569,scaleX:1,scaleY:1,duration:.23,ease:"back.out(1.4)"},1.06)
      .to('#shadow',{x:960,duration:.23},1.06).to('#shadow',{opacity:0,duration:.2},1.27)
      .to('#dot',{scale:1.26,duration:.07},1.25).to('#dot',{scale:.12,opacity:0,duration:.10},1.32);
    document.querySelectorAll('.cloud').forEach((node,i)=>{
      const p = i/9, start = 1.32 + (i%3)*.035;
      tl.set(node,{x:0,y:8,scale:.15,opacity:.8},start)
        .to(node,{x:(p-.5)*1020,y:-95-92*Math.sin(p*Math.PI)+(i%3)*24,scale:2.3,opacity:0,duration:.74,ease:"power2.out"},start);
    });
    document.querySelectorAll('.spark').forEach((node,i)=>{
      const a=i*Math.PI/3;
      tl.set(node,{opacity:.95},1.35).to(node,{x:Math.cos(a)*(85+12*i),y:Math.sin(a)*(105+9*i)-55,opacity:0,duration:.51,ease:"power3.out"},1.35);
    });
    tl.fromTo('#word',{y:19,opacity:0,filter:"blur(14px)"},{y:0,opacity:1,filter:"blur(0px)",duration:.46,ease:"power3.out"},1.43)
      .to('#floor',{opacity:.22,duration:.32},1.4)
      .to('#present',{opacity:.85,duration:.18},1.83)
      .to({}, {duration:.25}, 2.75);
  </script></body></html>`
}

export async function renderBumper(name, project, { log = () => {} } = {}) {
  const html = bumperHTML(name)
  const target = path.join(project, 'assets', 'branding')
  await mkdir(target, { recursive: true })
  const dir = await mkdtemp(path.join(target, 'studio-bumper-'))
  await writeFile(path.join(dir, 'index.html'), html)
  await copyFile(path.join(STUDIO_ROOT, 'node_modules/gsap/dist/gsap.min.js'), path.join(dir, 'gsap.min.js'))
  const file = path.join(dir, 'studio-bumper.mp4')
  await hyperframes(['lint', dir], { log })
  await hyperframes(['render', dir, '-o', file, '--quality', 'looks', '--fps', '30'], { log })
  const r = await verifyVideo(file, { expected: { width: 1920, height: 1080, fps: 30, duration: BUMPER_SECONDS } })
  if (r.errors.length || r.audio) throw new Error([...r.errors, ...(r.audio ? ['picture-only bumper unexpectedly contains audio'] : [])].join('; '))
  return { file, dir, duration: BUMPER_SECONDS }
}
