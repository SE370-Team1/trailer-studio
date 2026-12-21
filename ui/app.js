const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const api = async (path, opts = {}) => {
  const res = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts, body: opts.body ? JSON.stringify(opts.body) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? res.statusText)
  return data
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const icon = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const secs = s => `${Math.round(s * 10) / 10}s`
const enc = encodeURIComponent

const STEPS = {
  validate: ['Kiểm tra', 'đọc kịch bản, báo lỗi'],
  voice: ['Giọng đọc', 'tạo lời thoại và mốc chữ'],
  capture: ['Quay cảnh', 'lấy cảnh từ Roblox Studio, file, giữ chỗ'],
  sound: ['Âm nhạc', 'viết nhạc dàn nhạc theo bản dựng'],
  compose: ['Lên timeline', 'mỗi cảnh, chữ, tiếng là một clip sửa được'],
}
const STATE_TEXT = { '': 'Chờ', running: 'Đang chạy', done: 'Xong', failed: 'Lỗi' }

const state = { project: null, data: null, job: null, sel: null, view: 'board', fresh: new Set(), dirty: false, steps: {}, editFor: null }

// ---------- views ----------
const VIEWS = ['board', 'edit', 'library', 'script', 'connect']
function setView(name, focus = false) {
  state.view = name
  for (const b of $$('.views [role=tab]')) {
    const on = b.dataset.view === name
    b.setAttribute('aria-selected', on)
    b.tabIndex = on ? 0 : -1
    if (on && focus) b.focus()
  }
  for (const v of VIEWS) $('#view-' + v).hidden = v !== name
  if (name === 'edit') openEditor()
  if (name === 'library') showLib(state.lib ?? 'audio')
  if (name === 'connect') refreshRoblox()
}
function tablist(sel, attr, onSelect) {
  const tabs = $$(sel)
  tabs.forEach((b, i) => {
    b.onclick = () => onSelect(b.dataset[attr])
    b.onkeydown = e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!d) return
      e.preventDefault()
      const next = tabs[(i + d + tabs.length) % tabs.length]
      onSelect(next.dataset[attr])
      next.focus()
    }
  })
}
tablist('.views [role=tab]', 'view', v => setView(v))

// ---------- projects ----------
async function loadProjects(select) {
  const r = await api('/ts/api/projects')
  $('#project').innerHTML = `<optgroup label="${esc(r.root)}">${r.projects.map(p => `<option>${esc(p)}</option>`).join('')}</optgroup>`
  $('#project').title = `Thư mục dự án: ${r.root}`
  // trailer studio --project <dir> opens with ?p=<name>; drop it so a reload keeps the user's later choice.
  const asked = new URLSearchParams(location.search).get('p')
  if (asked) history.replaceState(null, '', location.pathname)
  const want = select ?? asked ?? localStorage.getItem('project') ?? r.projects[0]
  if (want && r.projects.includes(want)) $('#project').value = want
  state.project = $('#project').value || null
  setJob(r.job)
  drawSteps(r.steps)
  if (state.project) await loadProject()
  else $('#strips').innerHTML = `<li class="empty"><h2>Chưa có dự án</h2><p>Chọn thể loại và độ dài, studio sẽ lên sẵn bản cắt đầu tiên.</p><p>Không có dự án nào trong <code>${esc(r.root)}</code>. Dự án ở thư mục khác? Mở studio với <code>trailer studio --projects &lt;thư mục&gt;</code> hoặc <code>--project &lt;thư mục dự án&gt;</code>.</p><button class="primary" onclick="document.getElementById('newProject').click()">Tạo dự án</button></li>`
}

async function loadProject() {
  localStorage.setItem('project', state.project)
  const want = state.project
  const d = await api(`/ts/api/project?p=${enc(want)}`)
  if (want !== state.project) return // switched projects while this loaded
  state.data = d
  const p = d.project
  if (!p.segments.some(s => s.id === state.sel)) state.sel = p.segments[0]?.id ?? null
  $('#title').textContent = p.title || state.project
  $('#meta').textContent = `${mmss(p.duration ?? 0)} · ${p.segments.length} đoạn · ${p.width}×${p.height}, ${p.fps} fps · giọng ${p.voice?.engine ?? '?'}`
  if (document.activeElement !== $('#yaml') || state.yamlOf !== d.name) { $('#yaml').value = d.yaml; state.yamlOf = d.name }
  drawRuler(p)
  drawProblems(d)
  drawStrips(p, d)
  if (!state.dirty) drawDetail()
  drawOutput(d)
}

// ---------- strip board ----------
function kindOf(s, i, n) {
  const id = s.id.toLowerCase()
  if (i === 0) return ['s-yellow', 'Mở đầu']
  if (/climax|boss|final|finale/.test(id)) return ['s-pink', 'Cao trào']
  if (/cta|outro|play|end/.test(id) || i === n - 1) return ['s-orange', 'Kêu gọi']
  if (/title|logo/.test(id) || (s.title?.style === 'impact' && !s.vo)) return ['s-white', 'Tiêu đề']
  if (s.shots.length && s.shots.filter(x => x.source === 'file').length >= s.shots.length / 2) return ['s-green', 'Gameplay']
  return ['s-blue', 'Cảnh dựng']
}
const pad2 = n => String(n).padStart(2, '0')

// A hand edit is a clip id (shot-a, title-hook, sfx-hook-1) or a clip's own file (compositions/title-hook.html).
function editOf(edit, id) {
  const clip = edit.replace(/^compositions\//, '').replace(/\.html$/, '')
  const seg = state.data.project.segments.find(s => s.id === id)
  return seg.shots.some(x => clip === `shot-${x.id}` || clip === `tag-${x.id}`) || new RegExp(`^(title|fx|cap|vo|sfx)-${id}(-(\\d+|in|out))?$`).test(clip)
}
function marksOf(s, d) {
  const out = []
  if (s.vo) {
    const v = d.voices[s.id]
    out.push(v && v.text === s.vo.text ? ['ok', 'check', 'Thoại'] : ['warn', 'alert', 'Thoại chưa tạo'])
  }
  const shots = s.shots.filter(x => x.source !== 'black')
  if (shots.length) {
    const ready = shots.filter(x => d.shots[x.id] === 'ready').length
    const ph = shots.filter(x => x.source === 'placeholder').length
    const missing = shots.filter(x => !d.shots[x.id] || d.shots[x.id] === 'missing').length
    if (missing) out.push(['bad', 'x', `Cảnh ${ready}/${shots.length}`])
    else if (ready < shots.length) out.push(['warn', 'refresh', `${shots.length - ready} cần quay lại`])
    else if (ph) out.push(['warn', 'alert', `${ph} giữ chỗ`])
    else out.push(['ok', 'check', `Cảnh ${shots.length}`])
    const still = shots.filter(x => d.health?.[x.id]?.still).length
    if (still) out.push(['warn', 'alert', `${still} đứng hình?`])
  }
  if (d.studioEdits?.some(x => editOf(x, s.id))) out.push(['ok', 'pen', 'Đã chỉnh tay'])
  return out
}

function drawRuler(p) {
  const total = p.duration || 1
  const n = p.segments.length
  $('#ruler').innerHTML = p.segments.map((s, i) => `<div class="r ${kindOf(s, i, n)[0]}${s.id === state.sel ? ' sel' : ''}" data-id="${esc(s.id)}" style="flex:${s.duration} 1 0" title="${esc(s.id)} · ${mmss(s.start)}"><span>${pad2(i + 1)}</span></div>`).join('')
  $$('#ruler .r').forEach(el => (el.onclick = () => select(el.dataset.id, true)))
  const step = total > 120 ? 30 : total > 40 ? 10 : 5
  let ticks = ''
  for (let t = 0; t <= total + 0.01; t += step) ticks += `<span style="left: ${((t / total) * 100).toFixed(2)}%">${mmss(t)}</span>`
  let el = $('#ruler').nextElementSibling
  if (!el?.classList.contains('ticks')) { el = document.createElement('div'); el.className = 'ticks'; el.setAttribute('aria-hidden', 'true'); $('#ruler').after(el) }
  el.innerHTML = ticks
}

const CHAPTER_WARN = /^chapter "(.*)" is ([\d.]+)s; YouTube needs 10s or more$/
function viWarning(w) {
  const m = w.match(/^cut into (.+) at ([\d.]+)s is (\d+) frames off the beat \(([\d.]+)s\)$/)
  if (m) return `Cắt vào cảnh ${m[1]} lúc ${m[2]}s lệch beat nhạc ${m[3]} khung hình (beat gần nhất ở ${m[4]}s).`
  const n = w.match(/^the film is ([\d.]+)s but length asks for ([\d.]+)s$/)
  if (n) return `Phim đang dài ${n[1]}s, bạn muốn ${n[2]}s. Đổi độ dài các cảnh, hoặc sửa độ dài mong muốn trong Phong cách phim.`
  const g = w.match(/: (.+) has no letters (.+); they will show in another font$/)
  if (g) return `Font ${g[1]} thiếu chữ ${g[2]}, các chữ này sẽ hiện bằng font khác.`
  return w
}
// validate's warnings, grouped (src/shot-review.js sortWarnings); each links to the segment or shot it names.
const NOTE_GROUPS = { story: 'Câu chuyện', shots: 'Cảnh quay', titles: 'Chữ', rhythm: 'Nhịp dựng', capture: 'Quay', other: 'Khác' }
function drawProblems(d) {
  const list = (d.notes ?? d.warnings.map(text => ({ group: 'other', text, targets: [] }))).filter(n => !CHAPTER_WARN.test(n.text))
  const groups = Object.keys(NOTE_GROUPS).map(g => [g, list.filter(n => n.group === g)]).filter(([, l]) => l.length)
  const goto = t => `<button type="button" class="goto" data-seg="${esc(t.segment)}"${t.shot ? ` data-shot="${esc(t.shot)}"` : ''} aria-label="Mở đoạn ${esc(t.segment)}${t.shot ? ', cảnh ' + esc(t.shot) : ''}">${esc(t.segment)}</button>`
  const checks = list.length ? `<details class="gates"${state.checksClosed ? '' : ' open'}><summary>${icon('alert')}<b>Cần xem lại</b><span class="meta">${list.length} lưu ý · ${groups.map(([g, l]) => `${NOTE_GROUPS[g]} ${l.length}`).join(' · ')}</span></summary>
    ${groups.map(([g, l]) => `<div class="cg"><h4>${NOTE_GROUPS[g]}</h4><ul>${l.map(n => `<li><span>${esc(viWarning(n.text))}</span>${n.targets.map(goto).join('')}</li>`).join('')}</ul></div>`).join('')}</details>` : ''
  $('#problems').innerHTML = [...d.errors.map(e => `<div class="note bad">${icon('x')}<span><b>Lỗi trong kịch bản:</b> ${esc(e)}</span></div>`), checks].join('')
  const box = $('#problems .gates')
  if (box) box.ontoggle = () => { state.checksClosed = !box.open }
  for (const b of $$('#problems .goto')) b.onclick = () => {
    select(b.dataset.seg, true)
    const shot = b.dataset.shot && $(`#detail [data-shot="${CSS.escape(b.dataset.shot)}"]`)
    if (shot) { shot.scrollIntoView({ block: 'center' }); shot.querySelector('input')?.focus() }
  }
}

function drawStrips(p, d) {
  const n = p.segments.length
  // Group consecutive segments under their chapter; a segment without one joins the chapter before it.
  const groups = []
  p.segments.forEach((s, i) => {
    if (!groups.length || (s.chapter && s.chapter !== groups.at(-1).title)) groups.push({ title: s.chapter ?? null, start: s.start, length: 0, items: [] })
    const g = groups.at(-1)
    g.items.push([s, i])
    g.length += s.duration
  })
  $('#strips').innerHTML = groups.map((g, gi) => {
    const short = g.title && g.length < 10
    const head = g.title ? `<h3 class="chapter" id="ch-${gi}"><span>${esc(g.title)}</span><span class="chmeta">${short ? `${icon('alert')}Dưới 10s, YouTube có thể không hiện chapter · ` : ''}${mmss(g.start)} · ${secs(g.length)}</span></h3>` : ''
    const strips = g.items.map(([s, i]) => {
      const [cls, label] = kindOf(s, i, n)
      const marks = marksOf(s, d).map(([c, ic, t]) => `<span class="mk ${c}">${icon(ic)}${esc(t)}</span>`).join('')
      const vo = s.vo ? `<span class="vo"><span class="sr">Lời thoại: </span>“${esc(s.vo.text)}”</span>` : s.title?.text ? `<span class="vo">Chữ: ${esc(s.title.text)}</span>` : '<span class="vo none">Không có lời thoại</span>'
      const sel = s.id === state.sel
      return `<li><button type="button" class="strip ${cls}" data-id="${esc(s.id)}" aria-current="${sel}" tabindex="${sel ? 0 : -1}">
        <span class="num"><span class="sr">Đoạn </span>${pad2(i + 1)}</span>
        <span class="kind">${label}<small><span class="sr">, từ </span>${mmss(s.start)} · ${secs(s.duration)}</small></span>
        <span class="name">${esc(s.id)}</span>
        ${vo}
        <span class="marks">${sel ? '<span class="editing">Đang sửa</span>' : ''}${state.fresh.has(s.id) ? '<span class="fresh">Vừa sửa bên ngoài</span>' : ''}${marks}</span>
      </button></li>`
    }).join('')
    return `<li class="group"${g.title ? ` aria-labelledby="ch-${gi}"` : ''}>${head}<ol class="group-strips">${strips}</ol></li>`
  }).join('')
  $$('#strips .strip').forEach(b => {
    b.onclick = () => select(b.dataset.id)
    b.onkeydown = e => {
      const list = $$('#strips .strip')
      const i = list.indexOf(b)
      let next = null
      if (e.key === 'ArrowDown') next = list[Math.min(list.length - 1, i + 1)]
      if (e.key === 'ArrowUp') next = list[Math.max(0, i - 1)]
      if (e.key === 'Home') next = list[0]
      if (e.key === 'End') next = list.at(-1)
      if (next) { e.preventDefault(); select(next.dataset.id, true) }
      if (e.key === 'Enter') { e.preventDefault(); select(b.dataset.id); $('#fVo')?.focus() }
    }
  })
}

function select(id, focusStrip = false) {
  if (state.dirty && id !== state.sel && !confirm('Đoạn đang sửa chưa lưu. Bỏ thay đổi?')) return
  state.dirty = false
  state.sel = id
  state.fresh.delete(id)
  if (state.data) drawStrips(state.data.project, state.data)
  if (focusStrip) $(`#strips .strip[data-id="${CSS.escape(id)}"]`)?.focus()
  for (const r of $$('#ruler .r')) r.classList.toggle('sel', r.dataset.id === id)
  drawDetail()
}

// Contact times as typed: "0.4, 1.2 mạnh". No word means a normal heavy blow.
const HIT_WORDS = { light: 'nhẹ', finisher: 'mạnh' }
const hitText = c => (c?.hits ?? []).map(h => `${h.at}${HIT_WORDS[h.power] ? ' ' + HIT_WORDS[h.power] : ''}`).join(', ')
const readHits = text => text.split(/[,;]/).map(x => x.trim()).filter(Boolean).map(x => {
  const [n, ...rest] = x.split(/\s+/), word = rest.join(' ').toLowerCase()
  const power = word === '' ? 'heavy' : Object.keys(HIT_WORDS).find(k => HIT_WORDS[k] === word)
  if (!(Number(n) >= 0) || !power) throw new Error(`Không hiểu “${x}”. Viết như: 0.4, 1.2 mạnh`)
  return power === 'heavy' ? Number(n) : { at: Number(n), power }
})
const sfxName = f => (f.kit ? `${f.kit} (bộ dàn nhạc)` : f.file.split('/').pop())
function drawDetail() {
  const d = state.data
  const p = d?.project
  const i = p?.segments.findIndex(s => s.id === state.sel) ?? -1
  if (!p || i < 0) { $('#detail').innerHTML = '<h2 id="detailTitle">Chi tiết</h2><p class="meta">Chọn một đoạn trên bảng.</p>'; return }
  const s = p.segments[i]
  const [cls, label] = kindOf(s, i, p.segments.length)
  const v = d.voices[s.id]
  const health = x => d.health?.[x.id] ?? {}
  const shotState = x => x.source === 'placeholder' ? ['warn', 'alert', 'Giữ chỗ'] : d.shots[x.id] === 'ready' ? ['ok', 'check', 'Sẵn sàng'] : d.shots[x.id] === 'stale' ? ['warn', 'refresh', 'Cần quay lại'] : d.shots[x.id] === 'camera' ? ['warn', 'refresh', 'Cần build lại camera'] : ['bad', 'x', 'Chưa có']
  const srcText = x => x.source === 'scene' ? `Cảnh Eclipse “${x.scene}”, ${x.capture === 'frames' ? 'chụp từng khung' : 'quay thời gian thực'}` : x.source === 'file' ? `File ${x.file}` : x.source === 'black' ? 'Màn đen' : 'Giữ chỗ'
  $('#detail').innerHTML = `
    <div class="dhead"><span class="chip ${cls}" aria-hidden="true">${pad2(i + 1)}</span><div><h2 id="detailTitle">${esc(s.id)}</h2><p class="meta">${label} · ${mmss(s.start)}–${mmss(s.start + s.duration)} · ${secs(s.duration)}</p></div></div>
    <form id="segForm" class="detail-form">
      <label class="field"><span>Lời thoại</span><textarea id="fVo" rows="3" placeholder="Để trống nếu đoạn này không có lời">${esc(s.vo?.text ?? '')}</textarea></label>
      ${v ? `<div><p class="meta">Bản đọc hiện tại, ${secs(v.duration)}${v.text !== s.vo?.text ? ' (của câu cũ, build lại để cập nhật)' : ''}</p><audio controls preload="none" src="/files/${enc(state.project)}/.trailer/voice/${v.key}.wav"></audio></div>` : ''}
      <div class="row wrap"><button type="button" id="tryVo" class="ghost">${icon('mic')}Nghe thử câu này</button><span id="tryOut" class="meta" aria-live="polite"></span></div>
      <label class="field"><span>Chữ trên màn hình</span><input id="fTitle" value="${esc(s.title?.text ?? '')}" placeholder="Để trống nếu không có chữ"></label>
      <label class="field"><span>Dòng nhỏ phía trên chữ</span><input id="fKicker" value="${esc(s.title?.kicker ?? '')}" placeholder="Không bắt buộc"></label>
      <fieldset class="sfx"><legend>Hiệu ứng âm thanh</legend><ul id="sfxList" class="shots"></ul>
        <button type="button" id="addSfx" class="ghost">${icon('plus')}Thêm từ thư viện</button></fieldset>
      ${s.shots.some(x => x.source !== 'black') ? `<fieldset class="sfx"><legend>Camera</legend>
        <ul class="shots">${s.shots.filter(x => x.source !== 'black').map(x => `<li class="cam" data-cam="${esc(x.id)}"><span class="grow" title="${esc(x.label)}">${esc(x.label)}</span>
          <select class="camMove" aria-label="Chuyển động camera của ${esc(x.label)}"><option value="">Giữ nguyên</option>${Object.entries(d.cameraMoves).map(([k, v]) => `<option value="${k}"${x.camera?.move === k ? ' selected' : ''}>${esc(v)}</option>`).join('')}</select>
          <input class="camHits" value="${esc(hitText(x.camera))}" placeholder="Trúng đòn: 0.4, 1.2 mạnh" aria-label="Các lúc trúng đòn của ${esc(x.label)}, giây tính từ đầu cảnh"></li>`).join('')}</ul>
        <p class="meta">Giây tính từ đầu cảnh. Thêm “nhẹ” hoặc “mạnh” sau số để đổi lực đòn.</p></fieldset>` : ''}
      <div class="actions"><button type="submit" class="primary-2" aria-keyshortcuts="Control+S Meta+S">Lưu đoạn này</button><span id="segState" class="meta" aria-live="polite"></span></div>
    </form>
    <div class="block tight"><h3>Cảnh quay</h3><ul class="shots">${s.shots.map(x => {
      const [c, ic, t] = shotState(x), h = health(x)
      const still = h.still ? `<span class="state warn" title="Hình gần như không chuyển động (độ chuyển động ${h.motion}, dưới 0.4): tư thế đứng yên hoặc camera kẹt? Xem lại các khung hình.">${icon('alert')}đứng hình?</span>` : ''
      const hit = x.hit != null ? `<span class="meta">Cú đánh lúc ${secs(x.hit)}</span>` : ''
      const action = x.source === 'black' ? '' : `<label class="field inline action">Hành động <input class="shotAction" form="segForm" data-id="${esc(x.id)}" value="${esc(x.action ?? '')}" title="${esc(x.action ?? '')}" maxlength="400" placeholder="${x.source === 'scene' ? 'Cái gì chuyển động: clip, phản ứng trúng đòn, VFX' : 'Không bắt buộc'}"></label>${hit}`
      return `<li class="shot" data-shot="${esc(x.id)}"><div class="row1">${icon('film')}<span class="grow" title="${esc(srcText(x))}">${esc(x.label)} <span class="meta">· ${esc(srcText(x))} · ${secs(x.length)}</span></span>${still}<span class="state ${c}">${icon(ic)}${t}</span></div>${action ? `<div class="row2">${action}</div>` : ''}</li>`
    }).join('')}</ul>
    <div class="row wrap"><button type="button" id="capSeg" class="ghost">${icon('refresh')}Quay lại đoạn này</button></div></div>
`
  const form = $('#segForm')
  // Only cameras that were touched are sent, so times written in beats stay in beats.
  const cameras = () => $$('.cam').flatMap(li => {
    const was = s.shots.find(x => x.id === li.dataset.cam).camera
    const move = li.querySelector('.camMove').value, text = li.querySelector('.camHits').value.trim()
    if (move === (was?.move ?? '') && text === hitText(was)) return []
    if (!move && !text) return [{ id: li.dataset.cam, camera: null }]
    return [{ id: li.dataset.cam, camera: { move: move || 'still', hits: readHits(text) } }]
  })
  const sfx = s.sfx.map(f => ({ ...f }))
  const drawSfx = () => {
    $('#sfxList').innerHTML = sfx.length ? sfx.map((f, k) => `<li>${icon('music')}<span class="grow" title="${esc(sfxName(f))}">${esc(sfxName(f))}</span>
      <label class="field inline">Lúc <input type="number" class="sfxAt" data-k="${k}" min="0" max="${s.duration}" step="any" value="${Math.round(f.at * 1000) / 1000}" aria-label="Thời điểm ${f.align === 'hit' ? 'đỉnh tiếng' : 'bắt đầu phát'} của ${esc(sfxName(f))}, giây"> s</label>
      <button type="button" class="ghost danger sfxDel" data-k="${k}" aria-label="Bỏ ${esc(sfxName(f))}">Bỏ</button></li>`).join('')
      : '<li class="meta">Chưa có. Thêm tiếng đòn đánh, tiếng vút hay tiếng hô từ thư viện.</li>'
    for (const el of $$('.sfxAt')) el.oninput = () => { sfx[+el.dataset.k].at = Number(el.value) || 0 }
    for (const el of $$('.sfxDel')) el.onclick = () => { sfx.splice(+el.dataset.k, 1); drawSfx(); form.oninput(); $('#addSfx').focus() }
  }
  drawSfx()
  $('#addSfx').onclick = () => { state.lib = 'audio'; setView('library', true); $('#audTarget').value = s.id; $('#audQ').focus() }
  form.oninput = () => { state.dirty = true; $('#segState').textContent = 'Chưa lưu' }
  for (const el of $$('.shotAction')) el.oninput = () => form.oninput()
  form.onsubmit = async e => {
    e.preventDefault()
    $('#segState').textContent = 'Đang lưu…'
    try {
      const r = await api('/ts/api/segment', { method: 'PUT', body: { p: state.project, id: s.id, vo: $('#fVo').value.trim(), title: $('#fTitle').value.trim(), kicker: $('#fKicker').value.trim(), sfx, shots: [...cameras(), ...$$('.shotAction').filter(el => el.value.trim() !== (s.shots.find(x => x.id === el.dataset.id)?.action ?? '')).map(el => ({ id: el.dataset.id, action: el.value.trim() }))] } })
      if (!r.saved) { $('#segState').innerHTML = `<span class="err">Chưa lưu: ${esc(r.errors.join(' · '))}</span>`; return }
      state.dirty = false
      await loadProject()
      $('#segState').textContent = 'Đã lưu. Build để cập nhật giọng và video.'
    } catch (err) { $('#segState').innerHTML = `<span class="err">${esc(err.message)}</span>` }
  }
  $('#tryVo').onclick = async () => {
    const text = $('#fVo').value.trim()
    if (!text) { $('#tryOut').textContent = 'Chưa có lời thoại để đọc.'; return }
    $('#tryOut').textContent = 'Đang tạo giọng…'
    try {
      const r = await api('/ts/api/voice/try', { method: 'POST', body: { p: state.project, text } })
      $('#tryOut').innerHTML = `${secs(r.duration)}${r.duration > s.duration - (s.vo?.at ?? 0) ? ' · <span class="err">dài hơn đoạn</span>' : ''}`
      const a = new Audio(r.url); a.play()
    } catch (err) { $('#tryOut').innerHTML = `<span class="err">${esc(err.message)}</span>` }
  }
  $('#capSeg').onclick = () => run('capture', { only: [s.id], force: true })
}

// ---------- build ----------
const STATE_ICON = { '': 'dot', running: 'refresh', done: 'check', failed: 'x' }
function drawSteps(steps) {
  state.stepList = steps
  $('#steps').innerHTML = steps.map(s => `<li class="step ${state.steps[s] ?? ''}" data-row="${s}"><span class="st">${icon(STATE_ICON[state.steps[s] ?? ''])}<span class="s">${STATE_TEXT[state.steps[s] ?? '']}</span></span><span class="sname"><b>${STEPS[s]?.[0] ?? s}</b><span class="meta">${STEPS[s]?.[1] ?? ''}</span></span><button type="button" class="ghost small" data-step="${s}" aria-label="Chạy riêng bước ${STEPS[s]?.[0] ?? s}">Chạy</button></li>`).join('')
  $('#jobSteps').innerHTML = steps.map(s => `<li class="chipstep ${state.steps[s] ?? ''}" data-chip="${s}">${icon(STATE_ICON[state.steps[s] ?? ''])}<span>${STEPS[s]?.[0] ?? s}</span><span class="sr">: ${STATE_TEXT[state.steps[s] ?? '']}</span></li>`).join('')
  $$('[data-step]').forEach(b => (b.onclick = () => run(b.dataset.step)))
  setJob(state.job)
}
function stepState(step, st) {
  state.steps[step] = st
  for (const el of $$(`[data-row="${step}"], [data-chip="${step}"]`)) {
    el.className = `${el.dataset.row ? 'step' : 'chipstep'} ${st}`
    el.querySelector('use').setAttribute('href', '#i-' + STATE_ICON[st])
    const t = el.querySelector('.s, .sr')
    if (t) t.textContent = el.dataset.row ? STATE_TEXT[st] : ': ' + STATE_TEXT[st]
  }
}
function setJob(label) {
  state.job = label
  $('#jobPill').textContent = label ? 'Đang chạy' : 'Rảnh'
  $('#jobPill').className = `pill ${label ? 'busy' : ''}`
  $('#jobPill').title = label ? `Đang chạy: ${label}` : ''
  $$('[data-step], #buildAll, #capSeg, .openExport').forEach(b => (b.disabled = !!label))
  $('#jobStrip').hidden = !label
  if (label) $('#jobLabel').textContent = `Đang chạy: ${label}`
}
function setProgress(pct) {
  for (const el of $$('.progress')) { el.firstElementChild.style.width = pct + '%'; el.setAttribute('aria-valuenow', Math.round(pct)) }
}
function logLine(line) {
  const el = $('#log')
  if (/@hf-progress/.test(line)) { const m = line.match(/"pct":(\d+)/); if (m) setProgress(+m[1]); return }
  if (/[█░]/.test(line)) return
  const cls = line.startsWith('✗') ? 'e' : line.startsWith('✓') ? 'k' : line.startsWith('──') ? 'h' : ''
  el.insertAdjacentHTML('beforeend', `<span class="${cls}">${esc(line)}</span>\n`)
  el.scrollTop = el.scrollHeight
  if (cls === 'e') $('.logbox').open = true
}
async function run(step, extra = {}) {
  $('#log').innerHTML = ''
  setProgress(0)
  try { await api('/ts/api/run', { method: 'POST', body: { p: state.project, step, force: $('#force').checked, ...extra } }) }
  catch (e) { logLine('✗ ' + e.message); return false }
  return true
}
function drawOutput(d) {
  const mp4 = d.outputs.find(o => o.name.endsWith('.mp4'))
  if (!mp4) { $('#output').innerHTML = '<p class="meta">Chưa có video nào được xuất. Build đưa phim lên timeline; khi ưng, bạn tự bấm Xuất video.</p><div class="row"><button type="button" class="ghost openExport">Xuất video…</button></div>'; wireExport(); return }
  const base = `/files/${enc(state.project)}/out/`
  $('#output').innerHTML = `
    <div class="row between"><h3>Video mới nhất</h3><button type="button" class="ghost openExport">Xuất video…</button></div>
    <video controls preload="metadata" src="${base}${enc(mp4.name)}?t=${mp4.mtime}"></video>
    <div class="files">${d.outputs.map(o => `<a href="${base}${enc(o.name)}" target="_blank" rel="noopener">${esc(o.name)}</a>`).join('')}</div>
    <label class="field"><span>Chapter cho mô tả YouTube</span><textarea id="chapters" rows="${Math.min(10, d.chapters.count + 1)}" readonly>${esc(d.chapters.text)}</textarea></label>
    <div class="row"><button type="button" id="copyChapters" class="ghost">${icon('copy')}Chép chapter</button><span id="chapCopied" class="copied" aria-live="polite"></span></div>`
  wireExport()
  $('#copyChapters').onclick = () => copy(d.chapters.text, $('#chapCopied'))
}
async function copy(text, out) {
  try { await navigator.clipboard.writeText(text); if (out) { out.textContent = 'Đã chép'; setTimeout(() => (out.textContent = ''), 2000) } }
  catch { if (out) out.textContent = 'Không chép được, hãy chọn và chép tay' }
}

// ---------- live events ----------
function connect() {
  const es = new EventSource('/ts/api/events')
  es.onmessage = ev => {
    const { type, data } = JSON.parse(ev.data)
    if (type === 'hello') { setJob(data.job); data.history.slice(-200).forEach(m => logLine(m.data)) }
    if (type === 'log') logLine(data)
    if (type === 'progress' && data.step) {
      // A page opened mid-build missed the earlier steps' events: anything before the running step is finished.
      const order = state.stepList ?? Object.keys(STEPS)
      for (const s of order.slice(0, Math.max(0, order.indexOf(data.step)))) if (!state.steps[s]) stepState(s, 'done')
      stepState(data.step, data.state === 'done' ? 'done' : 'running')
      if (data.frames) setProgress((data.frame / data.frames) * 100)
    }
    if (type === 'job') {
      setJob(data.state === 'start' ? data.label : null)
      if (data.state === 'start') { state.steps = {}; setProgress(0); drawSteps(Object.keys(STEPS)) }
      else {
        for (const [k, v] of Object.entries(state.steps)) if (v === 'running') stepState(k, data.state === 'error' ? 'failed' : 'done')
        loadProject()
        // Only steps that write the timeline reload the editor; an export leaves it as you left it.
        const what = String(data.label).split(' ')[0]
        if (state.editFor && ['build', 'compose'].includes(what)) reloadEditor()
        if (data.state === 'done' && what === 'build' && state.builtHere && state.view === 'board' && !state.dirty) setView('edit')
        if (data.state === 'done' && what === 'export') $('#editNote').textContent = 'Đã xuất xong. Video nằm trong Bảng phân cảnh, mục Video mới nhất.'
        state.builtHere = false
        if (state.view === 'library' && state.lib === 'music') refreshMusic()
      }
    }
    if (type === 'yaml-changed' && data.p === state.project) {
      for (const c of data.changes) if (c.id) state.fresh.add(c.id)
      showBanner(data.changes)
      loadProject()
    }
  }
  es.onerror = () => setTimeout(() => { es.close(); connect() }, 2000)
}
function showBanner(changes) {
  const items = changes.map(c => `<li>${c.id ? esc(c.id) + ': ' : ''}${esc(c.what)}</li>`).join('')
  const b = $('#banner')
  b.innerHTML = `${icon('bot')}<span>Kịch bản vừa được sửa bên ngoài (Claude hoặc trình soạn thảo khác).</span><ul>${items}</ul><span class="spacer"></span><button type="button" class="ghost" id="bannerClose">Đã xem</button>`
  b.hidden = false
  $('#bannerClose').onclick = () => { b.hidden = true; state.fresh.clear(); if (state.data) drawStrips(state.data.project, state.data) }
}

// ---------- HyperFrames Studio ----------
async function openEditor() {
  if (!state.project) return
  const frame = $('#editFrame')
  const edits = state.data?.studioEdits ?? []
  $('#editReset').hidden = !edits.length
  $('#editNote').textContent = edits.length
    ? `Đã chỉnh tay ${edits.length} mục: ${edits.slice(0, 5).join(', ')}${edits.length > 5 ? '…' : ''}. Được giữ khi build lại.`
    : 'Mỗi cảnh, dòng chữ, tiếng động và nhạc là một clip. Kéo, cắt, xoá tuỳ ý; chỉnh sửa được giữ khi build lại.'
  if (state.editFor === state.project && frame.querySelector('iframe')) return
  frame.innerHTML = '<div class="empty"><p>Đang mở HyperFrames Studio…</p></div>'
  try {
    const r = await api('/ts/api/preview', { method: 'POST', body: { p: state.project } })
    state.editFor = state.project
    frame.innerHTML = `<iframe title="HyperFrames Studio: ${esc(state.project)}" src="${r.url}" allow="clipboard-read; clipboard-write; fullscreen; autoplay"></iframe>`
    $('#editPopout').href = r.direct + '/' + r.url.replace(/^\/hf\//, '')
  } catch (e) {
    state.editFor = null
    frame.innerHTML = `<div class="empty"><h2>Chưa mở được trình chỉnh sửa</h2><p>${esc(e.message)}</p><p>Nếu dự án chưa được dựng, hãy bấm <b>Build</b> trước.</p><button type="button" class="primary" id="composeNow">Dựng ngay</button></div>`
    $('#composeNow').onclick = () => { setView('board'); buildAll() }
  }
}
function reloadEditor() { const f = $('#editFrame iframe'); if (f) f.src = f.src }
$('#editReload').onclick = reloadEditor
$('#editReset').onclick = async () => {
  if (!confirm('Bỏ mọi chỉnh tay trong HyperFrames Studio và dựng lại từ kịch bản? Không hoàn tác được.')) return
  await run('compose', { reset: true })
}

// ---------- export, style ----------
function fail(el, message) { el.textContent = message; el.hidden = !message }
function wireExport() {
  for (const b of $$('.openExport')) { b.disabled = !!state.job; b.onclick = () => { fail($('#exportErr'), ''); $('#exportDlg').showModal() } }
}
wireExport()
$('#exportCancel').onclick = () => $('#exportDlg').close()
$('#exportForm').onsubmit = async e => {
  e.preventDefault()
  try {
    $('#log').innerHTML = ''
    await api('/ts/api/run', { method: 'POST', body: { p: state.project, step: 'export', quality: $('#quality').value, maxMB: $('#maxMB').value || null } })
    $('#exportDlg').close()
    $('#editNote').textContent = 'Đang xuất video… tiến độ ở Bảng phân cảnh. Đừng sửa timeline cho đến khi xong.'
  } catch (err) { fail($('#exportErr'), err.message) }
}
const buildAll = async () => { state.builtHere = await run('build') }

let styles = null
async function loadStyles() {
  if (styles) return styles
  styles = await api('/ts/api/style')
  const sheet = document.createElement('style')
  sheet.textContent = styles.fonts.filter(f => f.url).map(f => `@font-face { font-family: "${f.family}"; src: url("${f.url}"); font-weight: 100 900; font-display: swap; }`).join('\n')
  document.head.append(sheet)
  const genres = styles.genres.map(g => `<option value="${g.id}">${esc(g.label)}</option>`).join('')
  $('#newGenre').innerHTML = genres
  $('#stGenre').innerHTML = '<option value="">Chưa chọn</option>' + genres
  $('#stLook').innerHTML = '<option value="none">Giữ nguyên màu gốc</option>' + styles.looks.map(l => `<option value="${l.id}">${esc(l.label)}</option>`).join('')
  $('#stFont').innerHTML = styles.fonts.map(f => `<option>${esc(f.family)}</option>`).join('')
  return styles
}
function drawFonts(chosen) {
  const g = styles.genres.find(x => x.id === $('#stGenre').value)
  const list = $('#stAll').checked || !g ? styles.fonts : styles.fonts.filter(f => f.genres.includes(g.id) || f.family === g.display || g.alts.includes(f.family) || f.family === chosen)
  const text = state.data.project.title || 'The Gate'
  $('#stFonts').innerHTML = list.map(f => `<label class="fontcard"><input type="radio" name="display" value="${esc(f.family)}"${f.family === chosen ? ' checked' : ''}><span class="sample" style="font-family: '${esc(f.family)}', sans-serif${f.caps ? '; text-transform: uppercase' : ''}" aria-hidden="true">${esc(text)}</span><span class="fam">${esc(f.family)}${f.url ? '' : ' · không xem trước được'}</span></label>`).join('')
  $('#stFonts input:checked')?.closest('label').scrollIntoView({ block: 'nearest' })
}
const pickedFont = () => $('#stFonts input:checked')?.value
$('#styleBtn').onclick = async () => {
  if (!state.data) return
  await loadStyles()
  const p = state.data.project
  fail($('#styleErr'), '')
  $('#stGenre').value = p.genre ?? ''
  $('#stLength').value = p.target ? (p.target % 60 || p.target < 60 ? (p.target < 60 ? String(p.target) : mmss(p.target)) : mmss(p.target)) : ''
  $('#stLook').value = p.look ?? 'none'
  $('#stFont').value = p.brand.font
  $('#stColor').value = p.brand.color
  $('#stLetter').checked = !!p.letterbox
  $('#stAll').checked = !p.genre
  drawFonts(p.brand.display)
  $('#styleDlg').showModal()
}
$('#stAll').onchange = () => drawFonts(pickedFont())
$('#stGenre').onchange = () => {
  const g = styles.genres.find(x => x.id === $('#stGenre').value)
  if (!g) { drawFonts(pickedFont()); return }
  $('#stLook').value = g.look; $('#stFont').value = g.font; $('#stColor').value = g.color; $('#stLetter').checked = !!g.letterbox
  $('#stAll').checked = false
  drawFonts(g.display)
}
$('#styleCancel').onclick = () => $('#styleDlg').close()
$('#styleForm').onsubmit = async e => {
  e.preventDefault()
  const p = state.data.project, genre = $('#stGenre').value
  const body = { p: state.project, length: $('#stLength').value.trim(), look: $('#stLook').value, letterbox: $('#stLetter').checked ? p.letterbox || 2.39 : false, display: pickedFont() ?? p.brand.display, font: $('#stFont').value || p.brand.font, color: $('#stColor').value }
  if (genre && genre !== p.genre) body.genre = genre // only a change of genre re-tunes the score
  try {
    const r = await api('/ts/api/style', { method: 'PUT', body })
    if (!r.saved) { fail($('#styleErr'), 'Chưa lưu: ' + r.errors.join(' · ')); return }
    $('#styleDlg').close()
    await loadProject()
  } catch (err) { fail($('#styleErr'), err.message) }
}

// ---------- library ----------
function showLib(name) {
  state.lib = name
  for (const b of $$('.subtabs [role=tab]')) { const on = b.dataset.lib === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1 }
  for (const k of ['audio', 'anim', 'music']) $('#lib-' + k).hidden = k !== name
  if (name === 'audio') { fillTargets(); refreshAudio() }
  if (name === 'anim') refreshAnim()
  if (name === 'music') refreshMusic()
}
tablist('.subtabs [role=tab]', 'lib', showLib)
const LEVELS = ' .:-=+*#%@'
function envelope(strip, label, peakIndex = -1) {
  const n = strip.length, w = 160, h = 28, bw = w / n
  let bars = ''
  for (let i = 0; i < n; i++) {
    const v = Math.max(0, LEVELS.indexOf(strip[i])) / 9
    const bh = Math.max(1, v * h)
    bars += `<rect x="${(i * bw).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${bh.toFixed(1)}"${strip[i] === '@' ? ' class="hit"' : ''}/>`
  }
  return `<svg class="env" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${bars}</svg>`
}
const KIND = { hit: 'Đòn đánh', boom: 'Nổ trầm', whoosh: 'Vút', riser: 'Dâng lên', sting: 'Điểm nhấn', ambience: 'Nền', misc: 'Khác' }
const ROLE = { sfx: 'SFX', vo: 'Câu thoại', vox: 'Tiếng hô', music: 'Nhạc' }
let playing = null
function playBtn(url, label) { return `<button type="button" class="ghost icon-only play" data-url="${esc(url)}" aria-label="Nghe ${esc(label)}" aria-pressed="false">${icon('play')}</button>` }
function wirePlay(root) {
  for (const b of root.querySelectorAll('.play')) b.onclick = () => {
    const p = $('#player')
    if (playing === b) { p.pause(); return }
    if (playing) { playing.setAttribute('aria-pressed', 'false'); playing.innerHTML = icon('play') }
    playing = b
    p.src = b.dataset.url
    p.play()
    b.setAttribute('aria-pressed', 'true')
    b.innerHTML = icon('pause')
  }
}
$('#player').onpause = $('#player').onended = () => { if (playing) { playing.setAttribute('aria-pressed', 'false'); playing.innerHTML = icon('play'); playing = null } }

// Copies a library sound into the project and wires it in: music becomes the soundtrack, the rest joins a segment.
async function useSound(btn, segment) {
  const out = btn.nextElementSibling
  const asMusic = btn.dataset.role === 'music'
  if (!asMusic && !segment) { out.innerHTML = '<span class="err">Chọn đoạn cần thêm ở ô “Thêm vào đoạn” phía trên.</span>'; return }
  out.textContent = 'Đang thêm…'
  try {
    const r = await api('/ts/api/audio/use', { method: 'POST', body: { p: state.project, id: btn.dataset.id, segment, asMusic } })
    if (r.saved === false) { out.innerHTML = `<span class="err">Chưa thêm: ${esc(r.errors.join(' · '))}</span>`; return }
    out.innerHTML = asMusic ? 'Đã đặt làm nhạc nền. Build lại để nghe.' : `Đã thêm vào đoạn <b>${esc(segment)}</b>, phát lúc ${secs(r.at ?? 0)} (đỉnh tiếng trùng chữ tiêu đề). <a href="#" class="goSeg">Xem đoạn</a>`
    out.querySelector('.goSeg')?.addEventListener('click', e => { e.preventDefault(); state.sel = segment; setView('board', true); drawDetail(); $('#sfxList input')?.focus() })
    loadProject()
  } catch (e) { out.innerHTML = `<span class="err">${esc(e.message)}</span>` }
}
function fillTargets() {
  const sel = $('#audTarget')
  const segs = state.data?.project.segments ?? []
  sel.innerHTML = segs.map((s, i) => `<option value="${esc(s.id)}">${pad2(i + 1)} · ${esc(s.id)}</option>`).join('')
  if (state.sel) sel.value = state.sel
}
let audTimer
async function refreshAudio() {
  const q = new URLSearchParams({ q: $('#audQ').value, role: $('#audRole').value, kind: $('#audKind').value })
  const r = await api('/ts/api/audio?' + q).catch(e => ({ error: e.message }))
  if (r.error) { $('#audList').innerHTML = `<div class="note bad">${icon('x')}${esc(r.error)}</div>`; return }
  if (!r.total) { $('#audSummary').textContent = ''; $('#audList').innerHTML = '<div class="empty"><h2>Chưa có thư viện âm thanh</h2><p>Chạy <code>node bin/trailer.js audio import &lt;thư mục&gt;</code> để đo và chép lời các file âm thanh.</p></div>'; return }
  $('#audSummary').textContent = `${r.sounds.length} / ${r.total} âm thanh${r.sounds.length === 300 ? ' (hiện 300 đầu tiên, hãy lọc thêm)' : ''}`
  $('#audList').innerHTML = `<table class="list"><thead><tr><th scope="col"><span class="sr">Nghe</span></th><th scope="col">Âm thanh</th><th scope="col">Nhóm</th><th scope="col">Dài</th><th scope="col">Âm lượng theo thời gian</th><th scope="col"><span class="sr">Thao tác</span></th></tr></thead><tbody>${r.sounds.map(s => `
    <tr><td>${playBtn(s.url, s.id)}</td>
    <td class="say">${s.text ? `“${esc(s.text)}”` : esc(s.id.split('/').pop())}<div class="t">${esc(s.id)}</div></td>
    <td>${ROLE[s.role] ?? esc(s.role)}${s.kind ? `<div class="t">${KIND[s.kind] ?? esc(s.kind)}</div>` : ''}${s.bpm ? `<div class="t">${s.bpm} bpm</div>` : ''}</td>
    <td>${secs(s.duration)}<div class="t">đỉnh ${secs(s.peakAt)}</div></td>
    <td>${envelope(s.strip, `Đỉnh âm lượng ở ${secs(s.peakAt)}`)}</td>
    <td><button type="button" class="ghost use" data-id="${esc(s.id)}" data-role="${s.role}">${icon('plus')}${s.role === 'music' ? 'Dùng làm nhạc nền' : 'Thêm vào đoạn'}</button><div class="t used" aria-live="polite"></div></td></tr>`).join('')}</tbody></table>`
  wirePlay($('#audList'))
  for (const b of $$('#audList .use')) b.onclick = () => useSound(b, $('#audTarget').value)
}
$('#audQ').oninput = () => { clearTimeout(audTimer); audTimer = setTimeout(refreshAudio, 200) }
$('#audRole').onchange = refreshAudio
$('#audKind').onchange = refreshAudio

let animTimer, animLoaded = false
const TAG = { strike: 'Đòn đánh', block: 'Đỡ', dash: 'Lướt', reaction: 'Trúng đòn', locomotion: 'Di chuyển', cast: 'Chiêu', emote: 'Biểu cảm', finisher: 'Kết liễu', pair: 'Đánh đôi' }
async function refreshAnim() {
  const q = new URLSearchParams({ q: $('#animQ').value, tag: $('#animTag').value, pack: $('#animPack').value })
  const r = await api('/ts/api/anim?' + q)
  if (!animLoaded) {
    animLoaded = true
    $('#animTag').innerHTML += r.tags.map(t => `<option value="${esc(t)}">${esc(TAG[t] ?? t)}</option>`).join('')
    $('#animPack').innerHTML += r.packs.map(t => `<option>${esc(t)}</option>`).join('')
  }
  if (!r.total) { $('#animStyle').textContent = ''; $('#animList').innerHTML = '<div class="empty"><h2>Chưa có gói animation</h2><p>Chạy <code>node bin/trailer.js anim import gói.rbxm</code>.</p></div>'; return }
  const s = r.style.all
  $('#animStyle').textContent = `${r.clips.length} / ${r.total} clip · nhịp trung vị của nhóm này: dài ${s.length}s, lấy đà ${s.windup}s, hồi ${s.recover}s`
  $('#animList').innerHTML = `<table class="list"><thead><tr><th scope="col">Clip</th><th scope="col">Loại</th><th scope="col">Dài</th><th scope="col">Tốc độ (đỏ = cú đánh)</th><th scope="col"><span class="sr">Thao tác</span></th></tr></thead><tbody>${r.clips.map(c => `
    <tr><td><b>${esc(c.name)}</b><div class="t">${esc(c.id)}</div></td>
    <td>${esc(c.tags.map(t => TAG[t] ?? t).join(', ') || 'Khác')}${c.pair ? `<div class="t">vai ${esc(c.pair.role)}</div>` : ''}</td>
    <td>${secs(c.length)}<div class="t">đánh lúc ${secs(c.hit)}</div></td>
    <td>${envelope(c.strip, `Cú đánh lúc ${secs(c.hit)}`)}</td>
    <td><div class="row"><button type="button" class="ghost stage" data-id="${esc(c.id)}">Đưa vào rig</button><button type="button" class="ghost icon-only cp" data-id="${esc(c.id)}" aria-label="Chép lệnh dòng lệnh cho ${esc(c.name)}">${icon('copy')}</button></div><div class="t" aria-live="polite"></div></td></tr>`).join('')}</tbody></table>`
  const rig = () => $('#animRig').value.trim()
  for (const b of $$('#animList .cp')) b.onclick = () => copy(`node bin/trailer.js anim stage ${b.dataset.id} --rig "${rig() || 'Rig'}"`, b.closest('td').querySelector('.t'))
  for (const b of $$('#animList .stage')) b.onclick = async () => {
    const out = b.closest('td').querySelector('.t')
    if (!rig()) { out.innerHTML = '<span class="err">Nhập tên rig ở ô “Rig trong Roblox Studio”.</span>'; $('#animRig').focus(); return }
    try { await api('/ts/api/anim/stage', { method: 'POST', body: { ids: [b.dataset.id], rig: rig() } }); out.textContent = `Đang đưa vào ${rig()}, xem tiến độ ở Bảng phân cảnh › Nhật ký.` }
    catch (e) { out.innerHTML = `<span class="err">${esc(e.message)}</span>` }
  }
}
$('#animQ').oninput = () => { clearTimeout(animTimer); animTimer = setTimeout(refreshAnim, 200) }
$('#animTag').onchange = refreshAnim
$('#animPack').onchange = refreshAnim

async function refreshMusic() {
  const box = $('#musicBrief')
  box.innerHTML = '<p class="meta">Đang soạn yêu cầu nhạc…</p>'
  try {
    const [m, lib] = await Promise.all([api(`/ts/api/music?p=${enc(state.project)}`), api('/ts/api/audio?role=music')])
    const b = m.brief
    const own = m.engine === 'orchestra' && !m.file
    const v = Date.now(), at = `/files/${enc(state.project)}/.trailer/audio/`
    box.innerHTML = `<div class="brief">
      <div class="box"><h3>Dàn nhạc của studio</h3>
        <p class="meta">Nhạc viết riêng theo bản dựng, chơi bằng bản thu nhạc cụ thật (dây, kèn, trống, chuông), không dùng âm tổng hợp. Mỗi lần cắt lại phim, nhạc được viết lại cho khớp.</p>
        ${!m.orchestra ? '<div class="note warn">' + icon('alert') + '<span>Chưa cài dàn nhạc. Chạy <code>node bin/trailer.js sfx setup</code> một lần (tải khoảng 1,4 GB).</span></div>'
          : own ? (m.written ? `<audio controls preload="none" src="${at}score.wav?t=${v}"></audio>` : '<p class="meta">Chưa viết. Bấm Build để viết nhạc.</p>') + `<div class="row wrap"><button type="button" id="otherTune" class="ghost"${state.job ? ' disabled' : ''}>${icon('refresh')}Viết bản khác</button>${m.written ? `<a class="btn ghost" href="${at}score.mid" download="${esc(state.project)}-score.mid">${icon('music')}Tải MIDI để sửa trong GarageBand</a>` : ''}</div>`
          : `<p class="meta">${m.file ? `Phim đang dùng ${esc(m.file)}.` : 'Phim chưa có nhạc.'}</p><div class="row"><button type="button" id="useOrchestra" class="primary-2">Dùng dàn nhạc này</button></div>`}
        <p class="err" id="tuneErr" role="alert" hidden></p></div>
      <h3>Hoặc tạo nhạc ở nơi khác</h3>
      <div class="note info">${icon('music')}<span>Nhạc mặc định là dàn nhạc và nhạc cụ thật (trống taiko, dây, kèn, hợp xướng); tiếng điện tử bị loại trừ. Đổi trong <code>score.style</code> và <code>score.avoid</code> của kịch bản.</span></div>
      <div class="box"><div class="row between"><h3>1. Style of Music</h3><button type="button" class="ghost cp" data-k="style">${icon('copy')}Chép</button></div><pre>${esc(b.style)}</pre></div>
      <div class="box"><div class="row between"><h3>2. Exclude styles</h3><button type="button" class="ghost cp" data-k="avoid">${icon('copy')}Chép</button></div><pre>${esc(b.avoid)}</pre></div>
      <div class="box"><div class="row between"><h3>3. Lyrics (bật Instrumental)</h3><button type="button" class="ghost cp" data-k="lyrics">${icon('copy')}Chép</button></div><pre>${esc(b.lyrics)}</pre>
        <p class="meta">Dài ${b.duration}s, ${b.bpm} bpm. Tạo vài bản, chọn bản có cú nhấn gần các mốc dưới đây, tải WAV vào thư mục assets rồi đặt <code>music.file</code>. Dùng Suno cho bản phát hành cần gói trả phí.</p>
        <div class="row wrap"><a class="btn primary" href="https://suno.com/create" target="_blank" rel="noopener">${icon('external')}Mở Suno</a>${m.engine === 'acestep' ? `<button type="button" id="aceGen" class="primary-2">Tạo bằng ACE-Step trên máy</button>` : '<span class="meta">Hoặc đặt <code>score.engine: acestep</code> để tạo bằng ACE-Step chạy trên máy (MIT).</span>'}</div></div>
      <div class="box"><h3>Mốc nhạc theo đoạn</h3><table class="list"><thead><tr><th scope="col">Thời điểm</th><th scope="col">Đoạn</th><th scope="col">Nhạc cần làm gì</th></tr></thead><tbody>${b.sections.map(s => `<tr><td>${mmss(s.start)}</td><td>${esc(s.id)}</td><td>${esc(s.cue)}</td></tr>`).join('')}</tbody></table></div>
      ${lib.sounds?.length ? `<div class="box"><h3>Nhạc có sẵn trong thư viện</h3><table class="list"><tbody>${lib.sounds.map(s => `<tr><td>${playBtn(s.url, s.id)}</td><td>${esc(s.id)}</td><td>${secs(s.duration)}${s.bpm ? ` · ${s.bpm} bpm` : ''}</td><td><button type="button" class="ghost use" data-id="${esc(s.id)}" data-role="music">${icon('plus')}Dùng làm nhạc nền</button><div class="t" aria-live="polite"></div></td></tr>`).join('')}</tbody></table></div>` : ''}
    </div>`
    for (const btn of box.querySelectorAll('.cp')) btn.onclick = () => copy(b[btn.dataset.k], btn)
    wirePlay(box)
    for (const btn of box.querySelectorAll('.use')) btn.onclick = () => useSound(btn)
    const tune = async body => {
      try {
        const r = await api('/ts/api/style', { method: 'PUT', body: { p: state.project, ...body } })
        if (!r.saved) { fail($('#tuneErr'), r.errors.join(' · ')); return }
        await run('build')
      } catch (e) { fail($('#tuneErr'), e.message) }
    }
    if ($('#otherTune')) $('#otherTune').onclick = () => tune({ seed: m.seed + 1 })
    if ($('#useOrchestra')) $('#useOrchestra').onclick = () => { if (!m.file || confirm(`Thay ${m.file} bằng nhạc của dàn nhạc? File nhạc cũ vẫn còn trong dự án.`)) tune({ orchestra: true }) }
    if ($('#aceGen')) $('#aceGen').onclick = () => api('/ts/api/music/generate', { method: 'POST', body: { p: state.project, takes: 2 } }).catch(e => alert(e.message))
  } catch (e) { box.innerHTML = `<div class="note bad">${icon('x')}<span>${esc(e.message)}</span></div>` }
}

// ---------- script ----------
$('#saveYaml').onclick = async () => {
  if (!state.yamlOf || state.yamlOf !== state.project) return
  $('#yamlState').textContent = 'Đang lưu…'
  const r = await api(`/ts/api/project/yaml?p=${enc(state.yamlOf)}`, { method: 'PUT', body: { yaml: $('#yaml').value } }).catch(e => ({ errors: [e.message] }))
  $('#yamlState').innerHTML = r.saved ? 'Đã lưu' : `<span class="err">Chưa lưu: ${esc(r.errors.join(' · '))}</span>`
  if (r.saved) loadProject()
}
$('#yaml').addEventListener('keydown', e => {
  if (e.key === 'Tab' && !e.shiftKey && !e.altKey) { e.preventDefault(); document.execCommand('insertText', false, '  ') }
  if (e.key === 'Escape') $('#saveYaml').focus() // a way out of the Tab-trapping editor
})

// ---------- connect ----------
async function refreshRoblox() {
  $('#roblox').innerHTML = '<p class="meta">Đang hỏi Roblox Studio…</p>'
  const r = await api('/ts/api/roblox').catch(e => ({ error: e.message }))
  $('#studioPill').textContent = r.connected ? 'Roblox: đã kết nối' : 'Roblox: chưa kết nối'
  $('#studioPill').className = `pill ${r.connected ? 'ok' : 'bad'}`
  const show = v => `<pre class="json">${esc(typeof v === 'string' ? v : JSON.stringify(v, null, 2))}</pre>`
  $('#roblox').innerHTML = r.connected
    ? `<div class="note ok">${icon('check')}<span>Đã kết nối.</span></div><h3>Cảnh (scenes)</h3>${show(r.scenes)}<h3>Rig</h3>${show(r.rigs)}`
    : `<div class="note bad">${icon('x')}<span>Chưa kết nối được Roblox Studio. Mở Roblox Studio, bật plugin Eclipse Animator MCP, cho phép HTTP requests (Game Settings › Security), rồi bấm Kiểm tra lại. Cần Studio để quay cảnh Eclipse và đưa animation vào rig; các bước khác vẫn chạy được.</span></div>${r.error ? `<details><summary>Chi tiết kỹ thuật</summary><pre class="json">${esc(r.error)}</pre></details>` : ''}`
}
$('#robloxRefresh').onclick = refreshRoblox
$('#doctorBtn').onclick = async () => {
  $('#doctor').innerHTML = '<p class="meta">Đang kiểm tra…</p>'
  const r = await api(`/ts/api/doctor?p=${enc(state.project ?? 'demo')}`)
  $('#doctor').innerHTML = `<table class="checks">${r.checks.map(c => `<tr><td><span class="state ${c.ok ? 'ok' : 'bad'}">${icon(c.ok ? 'check' : 'x')}${c.ok ? 'Ổn' : 'Lỗi'}</span></td><td><b>${esc(c.name)}</b></td><td class="meta">${esc(c.detail)}</td></tr>`).join('')}</table>`
}

// ---------- header, dialogs, keys ----------
$('#project').onchange = () => {
  if (state.dirty && !confirm('Đoạn đang sửa chưa lưu. Bỏ thay đổi?')) { $('#project').value = state.project; return }
  state.dirty = false; state.project = $('#project').value; state.yamlOf = null; state.editFor = null; state.fresh.clear(); state.sel = null
  $('#banner').hidden = true
  loadProject()
  if (state.view === 'edit') openEditor()
}
$('#buildAll').onclick = buildAll
$('#newProject').onclick = async () => { fail($('#newErr'), ''); $('#newName').value = ''; $('#newGame').value = ''; await loadStyles(); $('#newDlg').showModal() }
$('#newCancel').onclick = () => $('#newDlg').close()
$('#newForm').onsubmit = async e => {
  e.preventDefault()
  const name = $('#newName').value.trim()
  try { await api('/ts/api/projects', { method: 'POST', body: { name, title: $('#newGame').value.trim(), genre: $('#newGenre').value, length: $('#newLength').value.trim() } }); $('#newDlg').close(); await loadProjects(name) }
  catch (err) { $('#newErr').textContent = err.message; $('#newErr').hidden = false }
}
$('#helpBtn').onclick = () => $('#help').showModal()
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
  const mod = e.metaKey || e.ctrlKey
  if (e.altKey && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); setView(VIEWS[+e.code.slice(5) - 1], true) }
  else if (mod && e.key === 'Enter') { e.preventDefault(); if (!state.job) buildAll() }
  else if (mod && e.key.toLowerCase() === 's') {
    e.preventDefault()
    if (state.view === 'script') $('#saveYaml').click()
    else if ($('#segForm')) $('#segForm').requestSubmit()
  }
  else if (e.key === '?' && !typing) { e.preventDefault(); $('#help').showModal() }
})
window.addEventListener('beforeunload', e => { if (state.dirty) e.preventDefault() })

connect()
loadProjects().catch(e => logLine('✗ ' + e.message))
refreshRoblox()
