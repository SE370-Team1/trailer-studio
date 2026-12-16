import path from 'node:path'
import { mkdir } from 'node:fs/promises'

// Everything the pipeline makes lives in <project>/.trailer, so the project folder stays the user's own.
export function paths(p) {
  const work = path.join(p.dir, '.trailer')
  return {
    work,
    voice: path.join(work, 'voice'),
    voiceManifest: path.join(work, 'voice', 'manifest.json'),
    shots: path.join(work, 'shots'),
    frames: path.join(work, 'frames'),
    audio: path.join(work, 'audio'),
    mix: path.join(work, 'audio', 'mix.wav'),
    hf: path.join(work, 'hf'),
    out: path.join(p.dir, 'out'),
  }
}

export const ensure = (...dirs) => Promise.all(dirs.map(d => mkdir(d, { recursive: true })))
