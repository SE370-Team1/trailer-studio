import { run } from './exec.js'

// Finish the exported film's sound: one steady gain to -14 LUFS (what YouTube plays at) and a limiter at -1 dB.
// No dynamic levelling: the distance between a whisper and a hit is the drama, and it stays as it was cut.
export const TARGET_LUFS = -14
export const CEILING_DB = -1

export async function loudness(file) {
  const { out } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { quiet: true })
  const tail = out.slice(out.lastIndexOf('Summary:'))
  const num = re => Number(tail.match(re)?.[1])
  return { lufs: num(/I:\s+(-?[\d.]+) LUFS/), range: num(/LRA:\s+(-?[\d.]+) LU/), peak: num(/Peak:\s+(-?[\d.]+) dBFS/) }
}

// The limiter may take at most 6 dB off the loudest moments; past that a quiet, spiky film is left a little under -14.
export function masterFilter({ lufs, peak }) {
  if (!Number.isFinite(lufs) || lufs < -60) return null
  const gain = Math.min(TARGET_LUFS - lufs, CEILING_DB - (Number.isFinite(peak) ? peak : 0) + 6)
  // Limited at four times the sample rate, so peaks between samples are caught too.
  return `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${(10 ** ((CEILING_DB - 0.2) / 20)).toFixed(4)}:attack=3:release=80:level=false,aresample=48000`
}
