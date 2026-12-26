import * as T from 'three'
import { OrbitControls } from '/orbit'
import { compile } from './design.mjs'
import { goldenGate, lighthouse, recognize } from './kits.mjs'
import { shapes, orientation, glb } from './model.mjs'
const $ = (id) => document.getElementById(id)
const fmt = (n) => n.toLocaleString('en-US')
const vec = (...a) => new T.Vector3(...a)
const stage = $('stage'),
  scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1300)
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
stage.append(renderer.domElement)
renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const orbit = new OrbitControls(camera, renderer.domElement)
orbit.maxZoom = 120
orbit.minZoom = 0.25
orbit.maxPolarAngle = Math.PI * 0.96
orbit.zoomToCursor = true
const light = new T.DirectionalLight(0xfff8eb, 2.14)
light.position.set(-78, 172, 83)
light.castShadow = true
Object.assign(light.shadow.camera, { left: -127, right: 127, bottom: -122, top: 122, far: 500 })
light.shadow.mapSize.set(2048, 2048)
light.shadow.normalBias = 0.06
light.shadow.bias = -0.00014
const fill = new T.DirectionalLight(0xfff1e0, 0.82)
fill.position.set(20, 35, -80)
scene.add(new T.HemisphereLight(0xfffaff, 0xcedfed, 1.97), light, fill)
// Soft contact shadow outside the plinth. The pieces themselves cast real shadows.
const mask = document.createElement('canvas')
mask.width = 1024
mask.height = 512
const ctx = mask.getContext('2d')
const shadow = new T.Mesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(mask),
    transparent: true,
    opacity: 0.24,
    color: 0x24495e,
    depthWrite: false
  })
)
shadow.rotation.x = -Math.PI / 2
scene.add(shadow)
function ground() {
  ctx.clearRect(0, 0, 1024, 512)
  ctx.filter = 'blur(22px)'
  ctx.beginPath()
  if (kit === 'bridge') ctx.rect(80, 70, 864, 372)
  else ctx.ellipse(512, 256, 432, 186, 0, 0, Math.PI * 2)
  ctx.fill()
  shadow.material.map.needsUpdate = true
  if (kit === 'bridge') shadow.scale.set(259, 79, 1)
  else shadow.scale.set(71, 82, 1)
  shadow.position.set(1, -0.4, -0.8)
}
const mat = new T.MeshStandardMaterial({ roughness: 0.78 })
const outline = new T.LineSegments(
  new T.EdgesGeometry(shapes.box),
  new T.LineBasicMaterial({ color: 0xffe663, depthTest: false, transparent: true })
)
outline.renderOrder = 9
outline.visible = false
scene.add(outline)
// A kinematic placement head for close inspection of one step. It shows a
// nominal approach, without inferring grasp stability or collision clearance.
const head = new T.Group()
const toolMaterial = new T.MeshStandardMaterial({ color: 0x174755 })
const trim = new T.MeshStandardMaterial({ color: 0xffb641 })
function tip(d, h, y, m) {
  const section = new T.Mesh(shapes.cyl, m)
  section.scale.set(d, h, d)
  section.position.y = y
  head.add(section)
}
tip(0.72, 0.32, 0.16, trim)
tip(0.42, 2.1, 1.33, toolMaterial)
tip(1.15, 1.22, 2.93, toolMaterial)
tip(1.18, 0.18, 3.1, trim)
tip(0.55, 3.4, 5.23, toolMaterial)
const moving = new T.Mesh(shapes.box, new T.MeshStandardMaterial({ roughness: 0.78 }))
moving.castShadow = moving.receiveShadow = true
head.visible = moving.visible = false
scene.add(head, moving)
function place(f) {
  const item = parts[cursor]
  if (!item) return
  const { position, quaternion, scale, p } = item
  const t = T.MathUtils.smoothstep(f, 0.08, 0.81)
  const height = kit === 'light' ? 9 : 13
  moving.geometry = shapes[p.shape]
  moving.material.color.set('#' + p.color)
  moving.position.copy(position)
  moving.position.y += height * (1 - t)
  moving.quaternion.copy(quaternion)
  moving.scale.copy(scale)
  head.position.copy(moving.position)
  if (p.direction) {
    head.position.addScaledVector(vec(...p.direction), Math.sign(p.direction[1]) * 0.5)
    head.position.y += p.dim[0] / 2
  } else head.position.y += p.extent[1]
  head.position.y += height * T.MathUtils.smoothstep(f, 0.82, 1)
  head.visible = moving.visible = dirty = true
}
const params = new URLSearchParams(location.search)
const colors = ['orange', 'blue', 'white']
let kit = params.get('kit') === 'light' ? 'light' : 'bridge',
  density = [1, 2, 3].includes(+params.get('density')) ? +params.get('density') : 3
let paint = colors.includes(params.get('paint')) ? params.get('paint') : 'orange'
$('scene').checked = params.get('scene') !== 'false'
let design,
  model,
  group = -1,
  view = 0,
  parts = [],
  batches = [],
  cursor = 0,
  playing = false,
  dirty = true,
  requested = false
let fraction = 0,
  clock = 0
function draw() {
  dirty = true
  if (!requested) {
    requested = true
    requestAnimationFrame(frame)
  }
}
function frame(ms) {
  requested = false
  if (playing) {
    const seconds = +$('speed').value
    fraction +=
      Math.min((ms - clock) / 1000, 0.5) * (seconds ? Math.max(1, parts.length / seconds) : 0.65)
    clock = ms
    if (fraction >= 1) {
      progress(cursor + Math.floor(fraction))
      fraction %= 1
      if (cursor === parts.length) pause()
    }
    if (!seconds && playing) place(fraction)
  }
  if (dirty) {
    renderer.render(scene, camera)
    dirty = false
  }
  if (playing && !requested) {
    requested = true
    requestAnimationFrame(frame)
  }
}
orbit.addEventListener('change', draw)
function active(id, i) {
  Array.from($(id).children).forEach((b, n) => {
    b.classList.toggle('active', i === n)
    if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', i === n)
  })
}
function bind(id, fn) {
  Array.from($(id).querySelectorAll('button')).forEach((b, i) => (b.onclick = () => fn(i)))
}
function setView(i = view) {
  view = i
  active('views', view)
  const w = stage.clientWidth,
    h = stage.clientHeight
  if (!w || !h || !model) return
  const compact = w <= 600
  const dirs = [
    compact ? [1.4, 0.66, 1] : [0.65, 0.53, 1],
    [0, 0.014, 1],
    [0, 1, 0.0001],
    [1, 0.45, 0.84]
  ]
  const v = vec(...dirs[view])
  if (view === 0 && kit === 'light') v.set(0.57, 0.5, 1)
  const back = v.normalize(),
    right = vec(0, 1, 0).cross(back).normalize(),
    up = back.clone().cross(right)
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity
  for (const { p, position } of parts) {
    const [a, b, c] = p.extent
    const bound = (axis) => a * Math.abs(axis.x) + b * Math.abs(axis.y) + c * Math.abs(axis.z)
    const x = right.dot(position),
      y = up.dot(position),
      dx = bound(right),
      dy = bound(up)
    x0 = Math.min(x0, x - dx)
    x1 = Math.max(x1, x + dx)
    y0 = Math.min(y0, y - dy)
    y1 = Math.max(y1, y + dy)
  }
  const usableH = Math.max(0.44, (h - (compact ? 203 : 260)) / h)
  const scale = Math.max((x1 - x0) / (compact ? 0.94 : 0.89) / w, (y1 - y0) / usableH / h)
  const center = right
    .clone()
    .multiplyScalar((x0 + x1) / 2)
    .addScaledVector(up, (y0 + y1) / 2)
  let unit = scale
  if (view === 3) {
    unit = scale * 0.42
    if (group === -1 && +$('split').value === 0) {
      if (kit === 'bridge') {
        center.set(52, 23, 0)
        unit = Math.max(49 / w, 45 / usableH / h)
      }
      if (kit === 'light') {
        center.set(0, 45, 0)
        unit = Math.max(25 / w, 27 / usableH / h)
      }
    }
  }
  center.addScaledVector(up, unit * (compact ? 12 : 15))
  orbit.target.copy(center)
  camera.position.copy(center).addScaledVector(back, 540)
  Object.assign(camera, {
    left: (-w * unit) / 2,
    right: (w * unit) / 2,
    top: (h * unit) / 2,
    bottom: (-h * unit) / 2,
    zoom: 1
  })
  camera.updateProjectionMatrix()
  orbit.update()
  draw()
}
new ResizeObserver(() => {
  renderer.setSize(stage.clientWidth, stage.clientHeight, false)
  setView()
}).observe(stage)
bind('views', setView)
for (const [id, f] of [
  ['plus', 1.32],
  ['minus', 1 / 1.32]
])
  $(id).onclick = () => {
    camera.zoom = T.MathUtils.clamp(camera.zoom * f, orbit.minZoom, orbit.maxZoom)
    camera.updateProjectionMatrix()
    draw()
  }
function clearPick() {
  $('info').hidden = true
  outline.visible = false
  draw()
}
function positionParts() {
  clearPick()
  const gap = +$('split').value * (kit === 'light' ? 0.105 : 0.16)
  for (const { mesh, items } of batches) {
    items.forEach(({ p, position, quaternion, scale }, j) => {
      position.y = p.pos[1] + p.group * gap
      mesh.setMatrixAt(j, new T.Matrix4().compose(position, quaternion, scale))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.boundingSphere = null
  }
  setView()
}
function display(g = -1) {
  pause()
  group = g
  active('groups', g)
  $('split').value = 0
  $('split').disabled = g >= 0 || model.groups.length < 2
  for (const { mesh } of batches) {
    scene.remove(mesh)
    mesh.dispose()
  }
  const byShape = new Map()
  parts = []
  model.parts.forEach((p, index) => {
    if (group >= 0 && group !== p.group) return
    const a = {
      p,
      index,
      position: vec(...p.pos),
      quaternion: orientation(p),
      scale: vec(...p.dim),
      order: parts.length
    }
    parts.push(a)
    if (!byShape.has(p.shape)) byShape.set(p.shape, [])
    byShape.get(p.shape).push(a)
  })
  batches = Array.from(byShape, ([shape, items]) => {
    const mesh = new T.InstancedMesh(shapes[shape], mat, items.length)
    items.forEach(({ p }, i) => mesh.setColorAt(i, new T.Color('#' + p.color)))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    scene.add(mesh)
    return { mesh, items }
  })
  $('seek').max = parts.length
  view = 0
  positionParts()
  progress(parts.length)
  pause()
}
function progress(value) {
  head.visible = moving.visible = false
  if (!playing) fraction = 0
  if (outline.visible) clearPick()
  cursor = T.MathUtils.clamp(value, 0, parts.length)
  for (const { mesh, items } of batches) {
    let l = 0,
      r = items.length
    while (l < r) {
      const m = (l + r) >> 1
      if (items[m].order < cursor) l = m + 1
      else r = m
    }
    if (mesh.count !== l) mesh.boundingSphere = null
    mesh.count = l
  }
  shadow.visible = cursor > 0 && kit !== 'custom' && group === -1
  $('seek').value = cursor
  const label = model.groups[parts[Math.min(cursor, parts.length - 1)].p.group].name
  $('step').textContent =
    cursor === parts.length ? (group === -1 ? '装配完成' : label + ' · 单组查看') : '装配中 · ' + label
  $('count').textContent = fmt(cursor) + ' / ' + fmt(parts.length) + ' 件'
  draw()
}
function pause() {
  playing = false
  $('play').textContent = cursor === parts.length ? '↻' : '▶'
}
function play() {
  clearPick()
  if (cursor === parts.length) progress(0)
  playing = true
  clock = performance.now()
  $('play').textContent = 'Ⅱ'
  draw()
}
$('play').onclick = () => (playing ? pause() : play())
$('speed').onchange = () => {
  fraction = 0
  progress(cursor)
}
function seek(n) {
  progress(n)
  pause()
}
$('seek').oninput = () => seek(+$('seek').value)
$('next').onclick = () => seek(cursor + 1)
$('prev').onclick = () => seek(cursor - 1)
$('end').onclick = () => seek(parts.length)
$('all').onclick = () => display()
$('split').oninput = () => {
  if (cursor < parts.length) seek(parts.length)
  positionParts()
}
const ray = new T.Raycaster(),
  pointer = new T.Vector2()
let down
stage.onpointerdown = (e) => (down = [e.clientX, e.clientY])
stage.onpointerup = (e) => {
  if (!down || e.button !== 0 || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
  const rect = stage.getBoundingClientRect()
  pointer.set(
    (2 * (e.clientX - rect.left)) / rect.width - 1,
    1 - (2 * (e.clientY - rect.top)) / rect.height
  )
  ray.setFromCamera(pointer, camera)
  const hit = ray.intersectObjects(
    batches.map((b) => b.mesh),
    false
  )[0]
  if (!hit) return clearPick()
  pause()
  const { p, index, position, quaternion, scale } = batches.find((b) => b.mesh === hit.object).items[
    hit.instanceId
  ]
  outline.position.copy(position)
  outline.quaternion.copy(quaternion)
  outline.scale.copy(scale).multiplyScalar(1.015)
  outline.visible = true
  const name = { box: '长方体', cyl: '圆柱', rod: '杆件', cone: '圆锥', ball: '球体', roof: '三角柱' }[
    p.shape
  ]
  const info = $('info')
  info.hidden = false
  info.textContent =
    '#' +
    (index + 1) +
    '　' +
    model.groups[p.group].name +
    ' · ' +
    name +
    '　' +
    p.dim.map((v) => +v.toFixed(3)).join(' × ') +
    '　#' +
    p.color
  const close = document.createElement('button')
  close.textContent = '关闭'
  close.onclick = clearPick
  info.append(close)
  draw()
}
function note(text) {
  $('note').textContent = text
  $('note').hidden = !text
}
function tabs(n) {
  active('kits', n)
  $('custom').hidden = n !== 2
  $('options').hidden = n === 2
  note('')
}
function load(spec, id) {
  const result = compile(spec)
  model = result
  kit = id
  design = spec
  $('title').textContent = model.name
  document.title = model.name + ' · 积木实验室'
  $('meta').textContent = fmt(model.parts.length) + ' 件　/　' + model.groups.length + ' 组'
  $('total').textContent = fmt(model.parts.length) + ' 件'
  const list = $('groups')
  list.replaceChildren()
  model.groups.forEach(({ name, start, count }, i) => {
    const row = document.createElement('button')
    const nodes = ['b', 'i', 'span', 'em'].map((t) => document.createElement(t))
    nodes[0].textContent = String(i + 1).padStart(2, '0')
    nodes[1].style.background = '#' + model.parts[start].color
    nodes[2].textContent = name
    nodes[3].textContent = fmt(count)
    row.append(...nodes)
    row.onclick = () => display(i === group ? -1 : i)
    list.append(row)
  })
  tabs(id === 'bridge' ? 0 : id === 'light' ? 1 : 2)
  active('density', density - 1)
  active('colors', colors.indexOf(paint))
  ground()
  display()
  pause()
  $('fail').hidden = true
}
function build(id = kit) {
  const make = id === 'bridge' ? goldenGate : lighthouse
  load(make({ paint, density, scene: $('scene').checked }), id)
}
bind('kits', (i) => (i === 2 ? tabs(2) : build(i ? 'light' : 'bridge')))
bind('density', (i) => {
  density = i + 1
  build()
})
bind('colors', (i) => {
  paint = colors[i]
  build()
})
$('scene').onchange = () => build()
function save(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
$('save').onclick = () => save(JSON.stringify(design), model.name + '.json', 'application/json')
$('download').onclick = () => save(glb(model), model.name + '.glb', 'model/gltf-binary')
$('open').onclick = () => $('file').click()
$('file').onchange = async () => {
  const file = $('file').files[0]
  if (!file) return
  try {
    if (file.size > 4000000) throw Error('图纸超过 4 MB')
    load(JSON.parse(await file.text()), 'custom')
    note('已载入完整图纸')
  } catch (e) {
    note(e instanceof SyntaxError ? '图纸不是有效的 JSON' : e.message)
  }
  $('file').value = ''
}
let config = {}
function explain() {
  const provider = $('engine').value
  $('key').hidden = provider !== 'deepseek' || config.deepseek
  $('explain').textContent =
    provider === 'local'
      ? '支持金门大桥和灯塔，可加“蓝色”“简洁”等。其它造型请选择模型或导入图纸。'
      : '按 API 用量计费，格式校验失败会重试一次。模型生成的零件可能有悬空或交叠。'
}
$('engine').onchange = () => {
  $('key').value = ''
  explain()
}
fetch('/status')
  .then((r) => r.json())
  .then((c) => {
    config = c
    $('engine').options[2].hidden = !c.openai
    explain()
  })
  .catch(() => {})
$('generate').onclick = async () => {
  const text = $('prompt').value.trim(),
    provider = $('engine').value
  if (!text) return note('请先描述想搭建的物体')
  if (provider === 'local') {
    const options = recognize(text)
    if (!options) return note('本地仅支持金门大桥和灯塔，其他作品可用 DeepSeek 或导入图纸。')
    density = options.density
    paint = options.paint
    $('scene').checked = options.scene
    build(options.kit)
    play()
    return
  }
  const temporary = $('key').value.trim()
  $('key').value = ''
  if (provider === 'deepseek' && !config.deepseek && !temporary)
    return note('需要本次请求用的 DeepSeek API Key')
  $('generate').disabled = true
  note('正在设计零件和装配顺序…')
  const previous = model
  try {
    const r = await fetch('/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, temporary, text, precision: true })
    })
    const raw = await r.text()
    if (previous !== model || $('custom').hidden) return
    if (!r.ok) throw Error(raw.slice(0, 140))
    const data = JSON.parse(raw)
    load(data.design, 'custom')
    note(data.model + ' · ' + data.attempts + ' 次请求')
    play()
  } catch (e) {
    if (previous === model) note(e.message)
  } finally {
    $('generate').disabled = false
  }
}
if (matchMedia('(pointer:coarse)').matches)
  $('hint').textContent = '单指旋转　·　双指平移或缩放　·　轻触查看单件'
explain()
build()
