import * as T from 'three'
import { prayerHall } from './temple/hall.mjs'
import saved from './refine/examples.json' with { type: 'json' }
import templeDS from './temple/deepseek.json' with { type: 'json' }
import * as C from '/physics'
import { examples, names, plan, local } from './plan.mjs'
import { workcell } from './studio/viewer.mjs'
import { samples, sampleName } from './samples.mjs'
import { V, dock, armBrief, assemble, names as labels, stages, times, motionPlan } from './assembly.mjs'
import { glb } from './studio/model.mjs'

const $ = (id) => document.getElementById(id)
const [promptBox, go, engine, msg, net, oneKey, log, via, pause, speed, seek, copyArea] = [
  'promptBox',
  'go',
  'engine',
  'msg',
  'net',
  'oneKey',
  'log',
  'via',
  'pause',
  'speed',
  'seek',
  'copyArea'
].map($)
const cell = workcell($('stage'))
const { box, cyl, mesh, arm, home, scene } = cell
const fmt = (n) => n.toLocaleString('en-US')
const colors = [
  0xf45840, 0x18ac97, 0xffb324, 0x447cef, 0xa679ed, 0x00a4cf, 0xf6789a, 0x6fa234, 0xff6233, 0x665ce0,
  0xffad12, 0x17b99a
]
function block(i) {
  let c = colors[i]
  if (i >= 5 && i <= 9) {
    const g = new T.CylinderGeometry(
      [0.49, 0.49, 0.34, 0, 0][i - 5],
      i === 9 ? 0.69 : 0.49,
      1,
      [6, 8, 32, 32, 4][i - 5]
    )
    if (i === 9) g.rotateY(Math.PI / 4)
    return mesh(g, c)
  }
  if (i === 10)
    return mesh(
      new T.SphereGeometry(0.49, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 1 / 0.49, 1)
        .translate(0, -0.5, 0),
      c
    )
  if (i === 1) return cyl(0.49, 1, c)
  if (i === 0 || i === 2) return box(i === 2 ? 2.98 : 0.98, 1, 0.98, c)
  let s = new T.Shape()
  if (i === 11) {
    s.moveTo(-0.49, -0.5)
    s.lineTo(0.49, 0.5)
    s.lineTo(0.49, -0.5)
  } else if (i === 4) {
    s.moveTo(-0.49, -0.5)
    s.lineTo(0, 0.5)
    s.lineTo(0.49, -0.5)
  } else {
    s.moveTo(-1.49, -0.5)
    s.lineTo(-0.8, -0.5)
    s.absarc(0, -0.5, 0.8, Math.PI, 0, true)
    s.lineTo(1.49, -0.5)
    s.lineTo(1.49, 0.5)
    s.lineTo(-1.49, 0.5)
  }
  return mesh(new T.ExtrudeGeometry(s, { depth: 0.98, bevelEnabled: false }).translate(0, 0, -0.49), c)
}
function release(m, { i, x, y, z, w }) {
  let b = new C.Body({ mass: w, position: new C.Vec3(x, y + 0.025, z) })
  const add = (a, h, u, v) => b.addShape(new C.Box(new C.Vec3(a / 2, h / 2, 0.49)), new C.Vec3(u, v, 0))
  if (i === 5 || i === 6 || i === 7 || i === 8)
    b.addShape(
      new C.Cylinder(i === 7 ? 0.34 : i === 8 ? 0.01 : 0.49, 0.49, 1, i === 5 ? 6 : i === 6 ? 8 : 20)
    )
  else if (i >= 9)
    for (let n = 0; n < 8; n++) {
      const r = 0.49 * (1 - n / 8),
        v = new C.Vec3(i === 11 ? 0.49 - r : 0, -0.4375 + n / 8, 0)
      b.addShape(
        i === 10
          ? new C.Cylinder(
              0.49 * Math.sqrt(1 - (n / 8) ** 2),
              0.49 * Math.sqrt(1 - (n / 8) ** 2),
              0.125,
              16
            )
          : new C.Box(new C.Vec3(r, 0.0625, i === 11 ? 0.49 : r)),
        v
      )
    }
  else if (i === 1) b.addShape(new C.Cylinder(0.49, 0.49, 1, 20))
  else if (i === 3) {
    add(2.98, 0.2, 0, 0.4)
    for (let sign of [-1, 1]) add(0.69, 0.8, sign * 1.145, -0.1)
  } else if (i === 4) for (let n = 0; n < 8; n++) add(0.98 * (1 - n / 8), 0.125, 0, -0.4375 + n / 8)
  else add(w - 0.02, 1, 0, 0)
  world.addBody(b)
  placed.push({ m, b })
  item = null
}
function show() {
  supplies.forEach((m, i) => (m.visible = i === tasks[index]?.i))
  log.replaceChildren(
    ...tasks.map(({ i, x, z }, j) => {
      let el = document.createElement('div')
      el.style.color = j === index ? '#147a69' : '#728380'
      el.textContent =
        (j < index ? '✓ ' : j === index ? '▸ ' : '　') +
        (j + 1) +
        '　' +
        names[i] +
        '　(' +
        x +
        ', ' +
        z +
        ')'
      return el
    })
  )
  progress(index, tasks.length)
  cell.draw()
}
function step(dt) {
  let t = tasks[index]
  if (t) {
    let a = dock.clone().add(V(0, 0.5, 0)),
      b = V(t.x, t.y + 0.025, t.z)
    const high = (p) => V(p.x, 7.92, p.z)
    let path = [index ? high(a) : home, high(a), a, high(a), high(b), b, high(b), high(a)]
    let n = Math.floor(time),
      u = time - n,
      p = path[n].clone().lerp(path[n + 1], u * u * (3 - 2 * u))
    if (n >= 2 && n < 5) {
      supplies[t.i].visible = false
      item ??= block(t.i)
      item.position.copy(p)
    }
    if (n >= 5 && item) release(item, t)
    arm(p, Number(!!item), 0.98, 1)
    msg.textContent =
      index +
      1 +
      ' / ' +
      tasks.length +
      '　' +
      ['接近', '下探', '抓取', '搬运', '放置', '松开', '返回'][n] +
      ' · ' +
      names[t.i]
    time += dt * 2
    if (time >= 7) {
      time = 0
      index++
      show()
    }
  } else if ((time += dt) <= 1) {
    arm(V(dock.x, 7.92, dock.z).lerp(home, time * time * (3 - 2 * time)))
  } else {
    running = false
    arm(home)
    controls()
    let bad = placed.filter(({ b }, i) => {
      let t = tasks[i]
      return b.position.distanceTo(new C.Vec3(t.x, t.y, t.z)) > 0.13 || Math.abs(b.quaternion.w) < 0.99
    })
    msg.textContent = bad.length
      ? '有 ' + bad.length + ' 块偏移，请检查结构'
      : '搭建完成 · ' + placed.length + ' 块位置正常'
  }
  world.step(1 / 120)
  for (let { m, b } of placed) {
    m.position.copy(b.position)
    m.quaternion.copy(b.quaternion)
  }
}
const supplies = colors.map((_, i) => {
  const m = block(i)
  m.position.copy(dock)
  m.position.y += 0.5
  m.visible = false
  return m
})
let world,
  placed = [],
  tasks = [],
  index = 0,
  time = 0,
  item,
  acc = 0,
  running = false,
  paused = false
let density = 2,
  design,
  model,
  source,
  selected = '',
  classicRows = null,
  stopAt = Infinity,
  currentGroup = -1
let config = {},
  online = false,
  checking = 0,
  working = false,
  version = 0,
  lastQuery = null
const seconds = 3.25
function message(s = '') {
  $('feedback').hidden = !s
  $('feedback').textContent = s
}
function active(id, n) {
  Array.from($(id).children).forEach((b, i) => {
    b.classList.toggle('active', n === i)
    b.setAttribute('aria-pressed', n === i)
  })
}
function buttons(id, keys, fn) {
  for (const k of keys) {
    const b = document.createElement('button')
    b.textContent = k
    b.onclick = () => fn(k)
    $(id).append(b)
  }
}
function bind(id, fn) {
  Array.from($(id).children).forEach((b, i) => (b.onclick = () => fn(i)))
}
function progress(n, total) {
  seek.max = total
  seek.value = n
  $('count').textContent = fmt(n) + ' / ' + fmt(total) + ' 件'
}
function clear() {
  version++
  currentGroup = -1
  running = paused = false
  stopAt = Infinity
  index = time = acc = 0
  for (const obj of [...placed.map((p) => p.m), item])
    if (obj) {
      scene.remove(obj)
      obj.geometry.dispose()
      obj.material.dispose()
    }
  supplies.forEach((s) => (s.visible = false))
  placed = []
  item = null
  cell.clear()
  model = design = classicRows = null
  message()
  $('partInfo').hidden = true
  log.replaceChildren()
}
function controls() {
  const detailed = !!model
  for (const id of ['one', 'finish', 'download', 'seek', 'route']) $(id).disabled = !detailed
  $('densityRow').hidden = !detailed && !promptBox.value.trim() && engine.value === 'local'
  pause.textContent =
    running && !paused ? 'Ⅱ 暂停' : paused ? '▶ 继续' : index > 0 ? '↻ 重放' : '▶ 开始'
  ready()
}
function selectView(i) {
  active('views', i)
  cell.frame(i)
}
bind('views', selectView)
$('plus').onclick = () => cell.zoom(0.8)
$('minus').onclick = () => cell.zoom(1.25)
function updateHeading(name, detail, description) {
  showReview(model?.reviewed)
  $('templePanel').hidden = !model?.comparison
  if (!model?.savedExample && new URL(location.href).searchParams.has('reviewed')) {
    const url = new URL(location.href)
    url.searchParams.delete('reviewed')
    history.replaceState(null, '', url)
  }
  if (!model?.comparison && new URL(location.href).searchParams.has('temple')) {
    const url = new URL(location.href)
    url.searchParams.delete('temple')
    history.replaceState(null, '', url)
  }
  $('title').textContent = name
  $('meta').textContent = detail
  via.textContent =
    description +
    (model?.duplicates ? ' · 去重 ' + model.duplicates + ' 件' : '') +
    (model?.joins ? ' · 补连接 ' + model.joins + ' 处' : '')
  active('quick', Object.keys(samples).indexOf(selected))
  active('choices', Object.keys(examples).indexOf(selected))
  $('mode').textContent = model ? '逐件抓放 · 定位装配' : '释放后模拟重力'
  $('explanation').textContent = model
    ? '点分组可跳到该组开头，拖动进度条可查看装配状态。夹爪按规划轨迹运动，松开后零件固定在设计位置。'
    : '经典实验在松开夹爪后用重力模拟积木是否稳定。'
}
function classic(rows, title, description, play = true) {
  const checked = plan(rows)
  clear()
  tasks = checked
  classicRows = rows
  world = new C.World({ gravity: new C.Vec3(0, -9.81, 0) })
  world.solver.iterations = 24
  world.addBody(
    new C.Body({ shape: new C.Box(new C.Vec3(9.47, 0.1, 6.45)), position: new C.Vec3(0, -0.1, 0) })
  )
  updateHeading(title, checked.length + ' 件 · 经典积木', description)
  show()
  selectView(0)
  msg.textContent = '就绪 · ' + title
  running = play
  controls()
}
function choose(k, play = false) {
  selected = k
  promptBox.value = ''
  oneKey.value = ''
  classic(examples[k], k, '本地示例 · ' + k, play)
}
function load(spec, description, play = true, k = '', prepared = null) {
  const assembled = prepared || assemble(spec, density)
  const preserveView = model?.comparison && assembled.comparison && !play && index === model.parts.length
  clear()
  selected = k
  design = spec
  model = assembled
  source = description
  cell.mount(model)
  if (!preserveView) selectView(model.comparison && !play ? 1 : 0)
  updateHeading(
    model.name,
    fmt(model.parts.length) + ' 件 · ' + model.groups.length + ' 个步骤组',
    description
  )
  for (const [i, g] of model.groups.entries()) {
    const b = document.createElement('button')
    const [number, chip, text, qty] = ['b', 'i', 'span', 'em'].map((x) => document.createElement(x))
    number.textContent = String(i + 1).padStart(2, '0')
    chip.style.background = '#' + model.parts[g.start].color
    text.textContent = g.name
    qty.textContent = fmt(g.count)
    b.append(number, chip, text, qty)
    b.onclick = () => jump(g.start)
    log.append(b)
  }
  if (play) start(0)
  else jump(model.parts.length)
}
function quick(k, play = true) {
  promptBox.value = ''
  oneKey.value = ''
  load(
    samples[k]({ density }),
    k === '双层巴士'
      ? 'DeepSeek 图纸 · 已补充车窗、车门和轮毂'
      : k === '荷兰风车'
        ? 'DeepSeek 图纸 · 本地回放'
        : '本地图纸 · ' + k,
    play,
    k
  )
}
buttons('quick', Object.keys(samples), (k) => quick(k))
const templeKeys = ['deepseek', 'codex', 'refined']
function compareTemple(key, play = false, first = false) {
  const n = templeKeys.indexOf(key)
  if (n < 0) return
  if (first) {
    density = 3
    active('density', 2)
  }
  const spec = n === 0 ? structuredClone(templeDS) : n === 1 ? prayerHall() : saved.hall.design
  const job = assemble(spec, density)
  job.comparison = key
  const author = ['DeepSeek', 'Codex', 'DeepSeek 精修'][n]
  if (n === 2) job.reviewed = saved.hall
  load(spec, author + ' · 天坛对比 · 已保存', play, '', job)
  $('title').textContent = '祈年殿 · ' + author
  $('compareNote').textContent =
    n === 0
      ? 'deepseek-flash 对“搭建一个北京天坛”的重新生成结果。观察台基和金色檐口的轮廓。'
      : n === 1
        ? 'Codex 编写的参数化图纸。观察三层圆台、蓝瓦檐口和沿墙排列的窗格。'
        : 'DeepSeek 使用参数化组件，按样例比例规划，经三视图检查后选优。'
  active('templeSwitch', n)
  const url = new URL(location.href)
  url.searchParams.set('temple', key)
  history.replaceState(null, '', url)
}
const entry = document.createElement('button')
entry.id = 'templeEntry'
entry.textContent = '天坛对比'
entry.onclick = () => {
  compareTemple('refined', false, true)
  document.querySelector('aside').scrollTop = 0
}
$('quick').append(entry)
function savedExample(play = false, first = false, key = 'bridge') {
  if (first) {
    density = 3
    active('density', 2)
  }
  const data = saved[key],
    job = assemble(data.design, density)
  job.savedExample = key
  job.reviewed = data
  load(data.design, 'DeepSeek 精修 · 已保存', play, '', job)
  if (!play) selectView(1)
  const url = new URL(location.href)
  url.searchParams.set('reviewed', key)
  history.replaceState(null, '', url)
}
const bridge = document.createElement('button')
bridge.textContent = '悬索桥 · 精修'
bridge.id = 'bridgeReview'
const pearlButton = document.createElement('button')
pearlButton.textContent = '东方明珠 · 精修'
pearlButton.onclick = () => {
  savedExample(false, true, 'pearl')
  document.querySelector('aside').scrollTop = 0
}
$('quick').append(pearlButton)
bridge.onclick = () => {
  savedExample(false, true)
  document.querySelector('aside').scrollTop = 0
}
$('quick').append(bridge)
bind('templeSwitch', (i) => compareTemple(templeKeys[i]))
buttons('choices', Object.keys(examples), (k) => choose(k, true))
buttons('palette', names, (k) => {
  if (engine.value !== 'local') {
    engine.value = 'local'
    engine.onchange()
    promptBox.value = ''
  }
  promptBox.value += (promptBox.value ? '，' : '') + k
  promptBox.oninput()
  promptBox.focus()
})
Array.from($('palette').children).forEach(
  (b, i) => (b.style.borderLeft = '4px solid #' + colors[i].toString(16).padStart(6, '0'))
)
bind('density', (i) => {
  if (i + 1 === density) return
  const old = density
  density = i + 1
  try {
    if (
      model &&
      (model.comparison ||
        model.reviewed ||
        !promptBox.value.trim() ||
        lastQuery?.text === promptBox.value.trim()) &&
      !working
    ) {
      const preview = index === model.parts.length
      if (model.comparison) compareTemple(model.comparison, !preview)
      else if (model.savedExample) savedExample(!preview, false, model.savedExample)
      else if (model.reviewed) loadReviewed(model.reviewed, !preview)
      else if (Object.hasOwn(samples, selected)) quick(selected, !preview)
      else load(design, source, !preview)
    }
  } catch (e) {
    density = old
    message(e.message)
  }
  active('density', density - 1)
})
function stamp() {
  const state = cell.animate(index, time)
  const done = index === model.parts.length
  const n = done ? index : index + Number(state.placed)
  const part = done ? null : model.parts[index]
  const g = done ? model.groups.length : part.group
  if (currentGroup !== g) {
    currentGroup = g
    Array.from(log.children).forEach((b, i) => {
      b.classList.toggle('active', i === g)
      b.classList.toggle('done', i < g)
      b.firstChild.textContent = i < g ? '✓' : String(i + 1).padStart(2, '0')
    })
  }
  const text = done
    ? '装配完成 · 可重放'
    : (paused ? '已暂停 · ' : '') +
      stages[state.phase] +
      ' · ' +
      labels[part.shape] +
      ' · ' +
      model.groups[g].name
  if (msg.textContent !== text) msg.textContent = text
  progress(n, model.parts.length)
}
function jump(n) {
  stopAt = Infinity
  index = Math.max(0, Math.min(n, model.parts.length))
  time = 0
  running = false
  paused = index > 0 && index < model.parts.length
  $('partInfo').hidden = true
  stamp()
  controls()
}
function start(n) {
  if (model.comparison) selectView(0)
  jump(n)
  paused = false
  running = true
  last = performance.now()
  stamp()
  controls()
}
function advance(dt) {
  // Process every crossed waypoint, even if a frame spans several pick/place cycles.
  let end = time + dt / seconds
  while (index < model.parts.length) {
    for (const t of times) if (time < t && t <= end) cell.animate(index, t)
    if (end < 1) {
      time = end
      break
    }
    end -= 1
    time = 0
    index++
    if (index === model.parts.length || index === stopAt) {
      running = false
      paused = index < model.parts.length
      stopAt = Infinity
      controls()
      break
    }
  }
  stamp()
}
cell.onSelect = (i) => {
  const info = $('partInfo')
  if (i === null) {
    info.hidden = true
    return
  }
  const p = model.parts[i]
  info.textContent =
    '#' +
    (i + 1) +
    ' · ' +
    model.groups[p.group].name +
    ' · ' +
    labels[p.shape] +
    '　' +
    p.dim.map((x) => Number(x.toFixed(3))).join(' × ') +
    '　#' +
    p.color
  const x = document.createElement('button')
  x.textContent = '关闭'
  x.onclick = () => (info.hidden = true)
  info.append(x)
  info.hidden = false
}
seek.oninput = () => {
  if (model) jump(+seek.value)
}
$('finish').onclick = () => {
  if (model) {
    jump(model.parts.length)
    selectView(1)
  }
}
$('one').onclick = () => {
  if (!model) return
  if (index === model.parts.length) {
    if (model.comparison) selectView(0)
    jump(0)
  }
  stopAt = index + 1
  running = true
  paused = false
  last = performance.now()
  controls()
}
pause.onclick = () => {
  if (running && !paused) paused = true
  else if (paused) {
    paused = false
    running = true
  } else if (model) start(0)
  else classic(classicRows, $('title').textContent, via.textContent)
  last = performance.now()
  if (model) stamp()
  controls()
}
$('reset').onclick = () => {
  if (model) jump(0)
  else classic(classicRows, $('title').textContent, via.textContent, false)
}
let last = performance.now()
rendererLoop()
function rendererLoop() {
  cell.renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000))
    last = now
    if (running && !paused) {
      if (model) advance(dt * (Number.isFinite(stopAt) ? Math.min(4, +speed.value) : +speed.value))
      else {
        acc += dt * Math.min(+speed.value, 12)
        while (acc >= 1 / 120 && running) {
          step(1 / 120)
          acc -= 1 / 120
        }
        cell.draw()
      }
    }
    cell.render()
  })
}

function ready() {
  promptBox.disabled = engine.disabled = working
  for (const b of $('density').children) b.disabled = working
  const text = promptBox.value.trim()
  const remote = engine.value !== 'local' && text
  const cached = remote && lastQuery?.text === text && lastQuery.provider === engine.value
  go.disabled = working || !!(remote && !cached && engine.value === 'deepseek' && !online)
  $('reload').disabled = working || !remote
  go.textContent = working
    ? '模型正在规划…'
    : cached
      ? '按已有图纸重新搭建'
      : remote
        ? engine.value === 'deepseek'
          ? 'DeepSeek 精修并预览'
          : 'GPT 规划并搭建'
        : text
          ? '按本地规则搭建'
          : model
            ? '▶ 机械臂逐件搭建'
            : '▶ 开始搭建'
  $('engineNote').textContent =
    engine.value === 'local'
      ? '输入本地作品名、逐层描述或 JSON。任意新造型可选 DeepSeek。'
      : text
        ? engine.value === 'deepseek'
          ? '自动检查三视图并返修，按 API 用量计费。完成后可重放机械臂搭建。'
          : '发送造型和积木规则，按 API 用量计费。'
        : '输入造型后自动规划。留空可重放当前作品。'
}
async function checkNetwork() {
  const id = ++checking
  online = false
  oneKey.value = ''
  oneKey.hidden = true
  net.textContent = '正在检查 DeepSeek…'
  ready()
  try {
    const [s, h] = await Promise.all([
      fetch('/status').then((r) => r.json()),
      fetch('/deepseek-health').then((r) => r.json())
    ])
    if (id !== checking) return
    config = s
    online = h.online
    engine.options[2].hidden = !config.openai
  } catch {
    if (id !== checking) return
  }
  net.textContent = online
    ? config.deepseek
      ? '已连接 · 使用云端密钥'
      : '已连接 · 本次密钥不保存'
    : '当前云端无法连接 DeepSeek，可导入图纸'
  oneKey.hidden = !online || config.deepseek
  ready()
}
engine.onchange = () => {
  checking++
  $('extra').hidden = engine.value !== 'deepseek'
  oneKey.value = ''
  if (!$('extra').hidden) checkNetwork()
  ready()
}
$('check').onclick = checkNetwork
promptBox.oninput = () => {
  message()
  $('densityRow').hidden = false
  ready()
}
$('copy').onclick = async () => {
  copyArea.value = armBrief + '\n造型：' + promptBox.value.trim()
  copyArea.hidden = false
  copyArea.select()
  try {
    await navigator.clipboard.writeText(copyArea.value)
  } catch {}
}
$('paste').onclick = () => {
  copyArea.value = ''
  copyArea.hidden = $('importPlan').hidden = false
  copyArea.focus()
}
function imported(raw) {
  const data = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/, '')
  )
  if (data?.groups) {
    const level = [1, 2, 3].includes(data.density) ? data.density : density
    const job = assemble(data, level)
    density = level
    active('density', density - 1)
    load(data, '已导入精细图纸', true, '', job)
  } else {
    selected = ''
    classic(data.blocks || data, '导入方案', '导入的 JSON · 已通过结构校验')
  }
  promptBox.value = ''
  ready()
}
$('importPlan').onclick = () => {
  try {
    imported(copyArea.value)
  } catch (e) {
    message('图纸无效 · ' + e.message)
  }
}
$('open').onclick = () => $('file').click()
$('file').onchange = async () => {
  const f = $('file').files[0]
  if (!f) return
  try {
    if (f.size > 4000000) throw Error('文件超过 4 MB')
    imported(await f.text())
  } catch (e) {
    message('图纸无效 · ' + e.message)
  } finally {
    $('file').value = ''
  }
}
function save(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 12000)
}
$('save').onclick = () =>
  save(
    JSON.stringify(design ? { ...design, density: model.density } : { blocks: classicRows }),
    $('title').textContent + '.json',
    'application/json'
  )
$('route').onclick = () => {
  if (model) save(JSON.stringify(motionPlan(model)), model.name + '-动作.json', 'application/json')
}
$('download').onclick = () => {
  if (model) save(glb(model), model.name + '.glb', 'model/gltf-binary')
}
function showReview(data) {
  const report = data?.report
  $('reviewPanel').hidden = !report
  if (!report) return
  const r = report.rounds.find((item) => item.round === report.selected)
  const stale = r.density !== density
  $('reviewPanel').toggleAttribute('data-caution', !report.passed || stale)
  $('reviewTitle').textContent = stale
    ? '原精度的检测记录'
    : report.passed
      ? '三视图检查通过'
      : '三视图检查 · 待复核'
  $('grade').textContent = r.score + ' / 100'
  const status = r.comparison
    ? '与 Codex 样例的正面、侧面、俯视轮廓重合度分别为 ' + r.comparison.outline.join('%、') + '%。'
    : data.design.name === '上海东方明珠电视塔'
      ? '按塔身比例和分层配色检查。分数不代表实物相似度。'
      : '按本次分层目标检查，未使用参考模型。'
  $('reviewText').textContent =
    (stale ? '已改变拆分精度。评分对应原图纸的 ' + fmt(r.count) + ' 件。' : '') +
    status +
    (r.issues.length ? r.issues.slice(0, 2).join('。') + '。' : '') +
    report.notice
  $('reviewDetails').open = false
  const body = $('reviewBody')
  body.replaceChildren()
  function line(text) {
    const p = document.createElement('p')
    p.textContent = text
    body.append(p)
  }
  const m = r.measures
  line('几何估分，不能验证审美、语义完整性或真实承重。')
  line(
    '比例 ' +
      m.aspect +
      ' · 轮廓 ' +
      m.shape +
      ' · 分层 ' +
      m.features +
      ' · 细节 ' +
      m.detail +
      ' · 连接 ' +
      m.connected
  )
  if (r.comparison) line('三个视角的表面颜色相似度 ' + r.comparison.paint.join('%、') + '%')
  line('三面可见 ' + fmt(r.visible) + ' 件，疑似未连接 ' + fmt(r.detached) + ' 件。')
  if (r.fixes?.length) line('自动校正 · ' + r.fixes.join('、'))
  line('设计目标 · ' + report.target.notes)
  for (const item of report.rounds)
    line(
      '第 ' +
        item.round +
        ' 稿 · ' +
        (item.score == null ? '不可装配' : item.score + ' 分') +
        (item.round === report.selected ? ' · 已选用' : '') +
        '　' +
        (item.issues.join('。') || '未检测到明显问题')
    )
  line(data.model + ' · ' + data.attempts + ' 次模型请求')
}
$('look').onclick = () => $('finish').click()
$('rebuild').onclick = () => start(0)
async function readPlan(r, progress) {
  if (!r.ok) throw Error(r.status >= 500 ? '规划服务超时，请稍后再试' : (await r.text()).slice(0, 140))
  if (!r.headers.get('content-type')?.includes('ndjson')) return r.json()
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) throw Error('规划传输中断，已保留当前作品')
    const lines = (pending + value).split('\n')
    pending = lines.pop()
    for (const line of lines) {
      if (!line) continue
      const event = JSON.parse(line)
      if (event.error) throw Error(event.error)
      if (event.stage) progress(event.stage)
      if (event.result) return event.result
    }
  }
}

function loadReviewed(data, play) {
  const job = assemble(data.design, density)
  job.reviewed = data
  load(data.design, data.model + ' · 自动精修', play, '', job)
  if (!play) selectView(1)
}
function result(data) {
  if (data.report) {
    loadReviewed(data, false)
    document.querySelector('aside').scrollTop = 0
    return
  }
  const label = data.model + ' · ' + data.attempts + ' 次请求'
  if (data.design) load(data.design, label)
  else {
    selected = ''
    classic(data.blocks, '经典积木', label)
  }
}
async function run(force = false) {
  if (working) return
  const text = promptBox.value.trim(),
    provider = engine.value
  message()
  try {
    if (!text) {
      if (model) {
        if (density !== model.density) load(design, source, true, selected)
        else start(0)
      } else classic(classicRows, $('title').textContent, via.textContent)
      return
    }
    if (provider === 'local') {
      if (text.startsWith('{') || text.startsWith('[')) return imported(text)
      if (/东方明珠/.test(text)) return savedExample(true, false, 'pearl')
      if (/天坛|祈年殿/.test(text)) return compareTemple('codex', true)
      const key = sampleName(text)
      if (key) quick(key)
      else {
        selected = ''
        classic(local(text), '自定义积木', '本地规则 · 未请求模型')
      }
      return
    }
    if (!force && lastQuery?.provider === provider && lastQuery.text === text) {
      if (lastQuery.data.report) loadReviewed(lastQuery.data, true)
      else result(lastQuery.data)
      return
    }
    const temporary = oneKey.value.trim()
    oneKey.value = ''
    if (provider === 'deepseek' && !online) throw Error('请检查 DeepSeek 连接')
    if (provider === 'deepseek' && !config.deepseek && !temporary) throw Error('请先输入 DeepSeek 密钥')
    const request = ++version
    working = true
    ready()
    const started = performance.now()
    const stage = $('liveStage')
    stage.hidden = provider !== 'deepseek'
    stage.textContent = '分析比例与辨识特征…'
    const tick = setInterval(() => {
      go.textContent = '模型正在规划 · ' + Math.floor((performance.now() - started) / 1000) + ' 秒'
    }, 1000)
    try {
      const r = await fetch('/plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: provider === 'deepseek' ? 'application/x-ndjson' : 'application/json'
        },
        body: JSON.stringify({
          provider,
          text,
          temporary,
          arm: true,
          density,
          review: provider === 'deepseek'
        })
      })
      const data = await readPlan(r, (s) => (stage.textContent = s + '…'))
      if (request !== version) return
      result(data)
      lastQuery = { provider, text, data }
    } finally {
      clearInterval(tick)
      stage.hidden = true
    }
  } catch (e) {
    message(e.message)
  } finally {
    working = false
    ready()
  }
}
go.onclick = () => run()
$('reload').onclick = () => run(true)
const initialTemple = new URL(location.href).searchParams.get('temple')
if (templeKeys.includes(initialTemple)) compareTemple(initialTemple, false, true)
else if (new URL(location.href).searchParams.get('reviewed') === 'pearl')
  savedExample(false, true, 'pearl')
else if (new URL(location.href).searchParams.get('reviewed') === 'bridge') savedExample(false, true)
else quick('古代城楼', false)
$('fail').hidden = true
engine.onchange()
