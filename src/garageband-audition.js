// Offline audition of rendered stems. No native app, audio device, or project mutation.
import path from 'node:path'
import { mkdir, mkdtemp, lstat, realpath, rm } from 'node:fs/promises'
import { run } from './exec.js'

async function checkedDirectory(root, component) {
  const dir = path.join(root, component)
  try { await mkdir(dir, { mode: 0o700 }) } catch (error) { if (error.code !== 'EEXIST') throw error }
  if (!(await lstat(dir)).isDirectory() || await realpath(dir) !== dir) throw new Error('auditions require a real project output directory, not a link')
  return dir
}

// Inputs have already passed bounce()'s PCM/path checks. Source seek is bounded
// to this audition range; do not decode the entire track or alter its pitch/tempo.
export async function renderStemWindow(root, regions, duration, check) {
  const parent = await checkedDirectory(await checkedDirectory(root, '.trailer'), 'garageband-auditions')
  const dir = await mkdtemp(path.join(parent, 'take-'))
  try {
    const output = path.join(dir, 'audition.wav'), rate = 48000
    const samples = Math.round(duration * rate), secs = n => n.toFixed(9)
    const cmd = ['-hide_banner', '-nostdin', '-loglevel', 'error', '-n']
    const filter = ['anullsrc=r=48000:cl=stereo,atrim=end_sample=' + samples + '[bed]']
    for (const [i, r] of regions.entries()) {
      cmd.push('-protocol_whitelist','file','-f','wav','-ss',secs(r.sourceStart),'-t',secs(r.length),'-i',path.join(root,r.file))
      filter.push('['+i+':a]aformat=sample_fmts=flt:sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS,volume=' + r.volume
        + ',adelay=delays=' + Math.round(r.delay*rate) + 'S:all=1[a'+i+']')
    }
    filter.push('[bed]' + regions.map((_,i) => '[a'+i+']').join('') + 'amix=inputs=' + (regions.length+1)
      + ':normalize=0:duration=first,atrim=end_sample=' + samples + '[mix]')
    await run('ffmpeg', [...cmd,'-filter_complex',filter.join(';'),'-map','[mix]','-c:a','pcm_f32le',output], { quiet: true })
    await check()
    return { file: path.relative(root, output), sampleRate: rate, channels: 2, sampleFrames: samples, format: 'pcm_f32le' }
  } catch (error) { await rm(dir, { recursive: true, force: true }); throw error }
}
