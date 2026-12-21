import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { BAD_PORTS, portProblem, nearbyPort, startServer } from '../src/server.js'

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'trailer.js')
const cli = (...args) => new Promise(resolve => execFile(process.execPath, [BIN, ...args], { timeout: 15000 }, (e, stdout, stderr) => resolve({ code: e?.code ?? 0, out: stdout + stderr })))

test('ports browsers refuse are rejected, for the studio and for port + 1', () => {
  for (const p of [4190, 6000, 6665, 6669, 6697, 10080]) assert.ok(BAD_PORTS.has(p), String(p))
  assert.match(portProblem(4190), /port 4190 is on the browsers' restricted list/)
  assert.match(portProblem(4189), /port 4190 \(port \+ 1/)
  assert.match(portProblem(6664), /port 6665/)
  assert.equal(portProblem(4180), null)
  assert.equal(portProblem(43917), null)
  for (const p of [0, -1, 65535, 41.5, NaN]) assert.match(portProblem(p), /whole number/)
})

test('a nearby port suggestion skips restricted ports', async () => {
  const p = await nearbyPort(4189)
  assert.ok(p >= 4191 && portProblem(p) === null, String(p))
})

test('startServer refuses a restricted port before listening', async () => {
  await assert.rejects(startServer({ port: 4190, projectsRoot: tmpdir(), open: false }), /restricted list.*--port \d+/s)
})

test('a taken port names the other Trailer Studio and its projects root', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ts-port-'))
  const port = 43941
  const server = await startServer({ port, projectsRoot: root, open: false })
  try {
    await assert.rejects(startServer({ port, projectsRoot: root, open: false }), e => e.message.includes(`taken by another Trailer Studio serving ${root}`) && /--port \d+/.test(e.message))
    const other = http.createServer().listen(port + 10, '127.0.0.1')
    await new Promise(r => other.once('listening', r))
    await assert.rejects(startServer({ port: port + 10, projectsRoot: root, open: false }), /already in use by another program/)
    other.close()
  } finally {
    server.closeAllConnections()
    server.close()
    await rm(root, { recursive: true, force: true })
  }
})

test('trailer studio checks --port and --project before starting', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ts-cli-'))
  try {
    const bad = await cli('studio', '--port', '4190', '--no-open')
    assert.equal(bad.code, 1)
    assert.match(bad.out, /4190 is on the browsers' restricted list.*trailer studio --port \d+/)
    await mkdir(path.join(root, 'film'))
    assert.match((await cli('studio', '--project', path.join(root, 'film'), '--port', '4190', '--no-open')).out, /no trailer\.yaml; for a folder of projects use --projects/)
    await writeFile(path.join(root, 'film', 'trailer.yaml'), 'title: x\n')
    assert.match((await cli('studio', '--project', path.join(root, 'film'), '--projects', tmpdir(), '--no-open')).out, /not inside/)
    assert.match((await cli('studio', '--projects', path.join(root, 'nope'), '--no-open')).out, /does not exist/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
