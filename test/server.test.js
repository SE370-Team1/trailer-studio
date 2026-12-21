import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startServer } from '../src/server.js'
import { parseProject } from '../src/spec.js'

const port = 43917
const call = (method, url, body, headers = {}) => new Promise((resolve, reject) => {
  const r = http.request({ host: '127.0.0.1', port, path: url, method, headers: { 'content-type': 'application/json', ...headers } }, res => {
    let s = ''
    res.on('data', d => (s += d)).on('end', () => { let json = null; try { json = JSON.parse(s) } catch {} resolve({ status: res.statusCode, type: res.headers['content-type'], json }) })
  })
  r.on('error', reject)
  r.end(body ? JSON.stringify(body) : undefined)
})

test('projects, style and export over the local API', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'ts-srv-'))
  const server = await startServer({ port, projectsRoot: root, open: false })
  try {
    const made = await call('POST', '/ts/api/projects', { name: 'film', title: 'The Hollow', genre: 'horror', length: '0:20' })
    assert.equal(made.status, 200, JSON.stringify(made.json))
    assert.equal((await call('POST', '/ts/api/projects', { name: 'film' })).status, 409)
    assert.equal((await call('POST', '/ts/api/projects', { name: 'x', length: 'soon' })).status, 400)
    assert.equal((await call('POST', '/ts/api/projects', { name: '../x' })).status, 400)
    const file = path.join(root, 'film', 'trailer.yaml')
    const before = parseProject(await readFile(file, 'utf8'))
    const r = await call('PUT', '/ts/api/style', { p: 'film', genre: 'battlegrounds', display: 'Bangers', look: 'anime', letterbox: false, color: '#ff0000' })
    assert.deepEqual(r.json, { saved: true })
    const text = await readFile(file, 'utf8'), p = parseProject(text)
    assert.deepEqual([p.genre, p.brand.display, p.look, p.letterbox, p.score.mood], ['battlegrounds', 'Bangers', 'anime', null, 'lament'])
    assert.equal(p.duration, before.duration) // a new genre does not re-cut the film
    assert.match(text, /Every placeholder says what to film/)
    assert.equal((await call('PUT', '/ts/api/style', { p: 'film', display: 'Comic Nope' })).json.saved, false)
    const sfx = p.segments[0].sfx
    await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', vo: 'Hello', sfx })
    assert.deepEqual(parseProject(await readFile(file, 'utf8')).segments[0].sfx.map(x => x.kit), sfx.map(x => x.kit))
    const shotId = p.segments[0].shots[0].id
    const cams = async () => parseProject(await readFile(file, 'utf8')).segments[0].shots[0].camera
    await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: shotId, camera: { move: 'crash', hits: [{ at: 0.1, power: 'finisher' }] } }] })
    assert.deepEqual(await cams(), { move: 'crash', hits: [{ at: 0.1, power: 'finisher' }], energy: 1, stop: true })
    assert.equal((await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: shotId, camera: { move: 'spin' } }] })).json.saved, false)
    await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: shotId, camera: null }] })
    assert.equal(await cams(), undefined)
    // A shot's action is written into its own entry; other fields and unknown keys stay.
    const shot = p.segments[0].shots[0]
    assert.deepEqual((await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: shot.id, action: 'Hero draws the sword' }] })).json, { saved: true })
    let after = parseProject(await readFile(file, 'utf8')).segments[0].shots[0]
    assert.equal(after.action, 'Hero draws the sword')
    assert.deepEqual([after.id, after.source, after.length, after.label], [shot.id, shot.source, shot.length, shot.label])
    assert.equal((await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: 'nope', action: 'x' }] })).status, 404)
    await call('PUT', '/ts/api/segment', { p: 'film', id: 'hook', shots: [{ id: shot.id, action: '' }] })
    after = parseProject(await readFile(file, 'utf8')).segments[0].shots[0]
    assert.equal(after.action, undefined)
    const status = (await call('GET', '/ts/api/project?p=film')).json
    assert.equal(status.health[shot.id].state, 'missing')
    assert.ok(status.notes.length === status.warnings.length && status.notes.every(n => n.group && Array.isArray(n.targets)))
    const style = (await call('GET', '/ts/api/style')).json
    assert.ok(style.genres.length >= 10 && style.fonts.length >= 50)
    assert.equal((await call('GET', style.fonts.find(f => f.url).url)).type, 'font/woff2')
    assert.notEqual((await call('GET', '/ts/fonts/..%2fpackage.json')).status, 200)
    assert.equal((await call('POST', '/ts/api/run', { p: 'film', step: 'export', quality: 'best;rm' })).status, 400)
    assert.equal((await call('POST', '/ts/api/run', { p: 'film', step: 'export', maxMB: 1 })).status, 400)
    assert.equal((await call('GET', '/ts/api/projects', null, { host: 'evil.example' })).status, 403)
  } finally {
    server.closeAllConnections()
    server.close()
    await rm(root, { recursive: true, force: true })
  }
})
