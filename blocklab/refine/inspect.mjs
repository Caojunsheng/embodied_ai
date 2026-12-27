import { hallProfile } from './brief.mjs'
import { Vector3 } from 'three'
import { orientation, shapes } from '../studio/model.mjs'
import { assemble } from '../assembly.mjs'
import { prayerHall } from '../temple/hall.mjs'

// Software depth buffers from the same meshes as the browser, after the arm's brick splitting.
const N = 180,
  size = N * N
const clamp = (v) => Math.max(0, Math.min(1, v)),
  pct = (v) => Math.round(v * 100)
const rgb = (hex) => hex.match(/../g).map((x) => parseInt(x, 16))
const delta = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const mesh = Object.fromEntries(
  Object.entries(shapes).map(([k, g]) => [k, (g.index ? g.toNonIndexed() : g).attributes.position.array])
)
function buffer() {
  return { id: new Int32Array(size).fill(-1), depth: new Float32Array(size).fill(-Infinity) }
}
function raster({ id, depth }, p, a, b, c, i) {
  const X = p[a],
    Y = p[b],
    Z = p[c],
    dx = p[a + 3] - X,
    dy = p[b + 3] - Y,
    ex = p[a + 6] - X,
    ey = p[b + 6] - Y
  const det = dx * ey - ex * dy
  if (Math.abs(det) < 1e-7) return
  const x0 = Math.max(0, Math.ceil(X + Math.min(0, dx, ex))),
    x1 = Math.min(N - 1, Math.floor(X + Math.max(0, dx, ex)))
  const y0 = Math.max(0, Math.ceil(Y + Math.min(0, dy, ey))),
    y1 = Math.min(N - 1, Math.floor(Y + Math.max(0, dy, ey)))
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = ((x - X) * ey - (y - Y) * ex) / det,
        v = ((y - Y) * dx - (x - X) * dy) / det
      if (u < 0 || v < 0 || u + v > 1) continue
      const z = Z + u * (p[c + 3] - Z) + v * (p[c + 6] - Z),
        k = y * N + x
      if (z > depth[k]) {
        depth[k] = z
        id[k] = i
      }
    }
}
function project(model) {
  const lo = [Infinity, Infinity, Infinity],
    hi = lo.map(() => -Infinity),
    front = buffer(),
    side = buffer(),
    top = buffer()
  for (const p of model.parts)
    for (let j = 0; j < 3; j++) {
      lo[j] = Math.min(lo[j], p.pos[j] - p.extent[j])
      hi[j] = Math.max(hi[j], p.pos[j] + p.extent[j])
    }
  const span = hi.map((v, j) => v - lo[j]),
    v = new Vector3(),
    t = new Float64Array(9)
  const colors = model.parts.map((p) => rgb(p.color))
  for (const [i, p] of model.parts.entries()) {
    const q = orientation(p),
      m = mesh[p.shape],
      scale = new Vector3(...p.dim)
    for (let k = 0; k < m.length; k += 9) {
      for (let j = 0; j < 9; j += 3) {
        v.fromArray(m, k + j)
          .multiply(scale)
          .applyQuaternion(q)
        for (let d = 0; d < 3; d++)
          t[j + d] = ((p.pos[d] + v.getComponent(d) - lo[d]) * N) / span[d] - 0.5
      }
      raster(front, t, 0, 1, 2, i)
      raster(side, t, 2, 1, 0, i)
      raster(top, t, 0, 2, 1, i)
    }
  }
  return { views: [front.id, side.id, top.id], colors, span, lo }
}
function iou(a, b) {
  let both = 0,
    all = 0
  for (let i = 0; i < size; i++) {
    if (a[i] >= 0 || b[i] >= 0) all++
    if (a[i] >= 0 && b[i] >= 0) both++
  }
  return both / Math.max(1, all)
}
// Conservative proximity proxy: AABBs separated by less than the cut seam are adjacent.
function islands(parts, lo) {
  const parent = parts.map((_, i) => i),
    start = parts.length
  parent.push(start)
  function root(i) {
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  const sorted = parts.map((p, i) => ({ p, i, x: p.pos[0] - p.extent[0] })).sort((a, b) => a.x - b.x)
  const gap = 0.018
  for (let i = 0; i < sorted.length; i++) {
    const { p, i: a } = sorted[i]
    if (p.pos[1] - p.extent[1] <= lo[1] + gap) parent[root(a)] = root(start)
    for (let j = i + 1; j < sorted.length && sorted[j].x <= p.pos[0] + p.extent[0] + gap; j++) {
      const { p: q, i: b } = sorted[j]
      if (
        Math.abs(p.pos[1] - q.pos[1]) <= p.extent[1] + q.extent[1] + gap &&
        Math.abs(p.pos[2] - q.pos[2]) <= p.extent[2] + q.extent[2] + gap
      )
        parent[root(b)] = root(a)
    }
  }
  return parts.filter((p, i) => root(i) !== root(start))
}
const ratio = (a, b) => Math.min(a / b, b / a)
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
const refs = new Map()
export function inspect(model, target, matched = false, sketches) {
  if (matched) target = hallProfile
  const { views, colors, span, lo } = project(model),
    [front, side, top] = views,
    [w, h, d] = target.size
  if (sketches)
    for (const view of views) {
      const lines = []
      for (let y = N - 9; y >= 0; y -= 9) {
        let row = ''
        for (let x = 0; x < N; x += 6) {
          let n = 0
          for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) if (view[(y + j) * N + x + i] >= 0) n++
          row += n > 40 ? '#' : n > 12 ? '+' : n ? '.' : ' '
        }
        lines.push(row)
      }
      sketches.push(lines.join('\n'))
    }
  const issues = [],
    parts = model.parts
  const aspect = mean([ratio(span[1] / span[0], h / w), ratio(span[2] / span[0], d / w)])
  if (aspect < 0.88) issues.push('高宽深比例偏离目标，请检查整体尺寸')
  const flipped = front.map((_, k) => front[k + N - 1 - 2 * (k % N)])
  const symmetry = target.symmetry === 'free' ? 1 : iou(front, flipped)
  let shape = symmetry
  if (target.symmetry === 'round') {
    const disk = top.map((_, k) =>
      Math.hypot((k % N) + 0.5 - N / 2, Math.floor(k / N) + 0.5 - N / 2) <= N / 2 ? 0 : -1
    )
    shape = mean([symmetry, iou(front, side), iou(top, disk), ratio(span[0], span[2])])
    if (shape < 0.9) issues.push('俯视圆度或正侧面一致性不足，检查偏心和方形外框')
  } else if (symmetry < 0.91) issues.push('左右轮廓不对称，请检查镜像坐标')
  const visible = new Set(),
    groups = new Set()
  let transitions = 0,
    pixels = 0
  for (const view of views)
    for (let k = 0; k < size; k++) {
      const id = view[k]
      if (id < 0) continue
      visible.add(id)
      groups.add(parts[id].group)
      pixels++
      for (const j of [k - 1, k - N])
        if (j >= 0 && (j !== k - 1 || k % N) && view[j] >= 0 && delta(colors[id], colors[view[j]]) > 48)
          transitions++
    }
  const hidden = model.groups.filter((_, i) => !groups.has(i)).map((g) => g.name)
  if (hidden.length) issues.push('三面均未见的分组（核对遮挡） ' + hidden.join('、'))
  const disconnected = islands(parts, lo)
  if (disconnected.length)
    issues.push(
      '包围盒疑似脱离底座 ' +
        disconnected.length +
        ' 件，检查 ' +
        [...new Set(disconnected.map((p) => model.groups[p.group].name))].slice(0, 4).join('、')
    )
  if (model.duplicates) issues.push('发现重复零件 ' + model.duplicates + ' 件')
  const bands = target.features.map(([name, bottom, end, width, hex]) => {
    const desired = rgb(hex)
    let widest = 0,
      count = 0,
      hit = 0
    const margin = (end - bottom) * 0.2
    for (
      let y = Math.max(0, Math.floor(((bottom + margin) * N) / h));
      y <= Math.min(N - 1, Math.floor(((end - margin) * N) / h));
      y++
    ) {
      let l = N,
        r = -1
      for (let x = 0; x < N; x++) {
        const k = y * N + x,
          i = front[k]
        if (i >= 0) {
          l = Math.min(l, x)
          r = x
        }
        for (const j of [i, side[k]]) {
          if (j < 0) continue
          count++
          const a = desired,
            b = colors[j]
          if (
            delta(a, b) <= 90 &&
            Math.abs(a[0] - a[2] - (b[0] - b[2])) < 76 &&
            Math.abs(a[1] - a[2] - (b[1] - b[2])) < 60
          )
            hit++
        }
      }
      widest = Math.max(widest, r - l + 1)
    }
    const actual = (widest * w) / N,
      match = hit / Math.max(1, count)
    const widthFit = ratio(actual, width)
    if (match < 0.025) issues.push(name + ' 正侧面目标色 #' + hex + ' 很少可见，检查遮挡和高度')
    if (widthFit < 0.69)
      issues.push(name + ' 该高度总宽约' + Math.round(actual) + '，目标' + width + '，核对相邻层')
    return {
      name,
      width: +actual.toFixed(1),
      color: pct(match),
      fit: 0.48 * widthFit + 0.52 * clamp(match / 0.17)
    }
  })
  const detail = mean([
    clamp(Math.sqrt(visible.size / 1250)),
    clamp(transitions / Math.max(1, pixels) / 0.17)
  ])
  if (detail < 0.72) issues.push('可见细节稀少，补外露的格栅、边线、分层或构造件')
  const connected = clamp(
    1 -
      Math.sqrt(disconnected.length / parts.length) * 2.2 -
      Math.min(0.3, model.duplicates / parts.length) -
      (0.35 * hidden.length) / model.groups.length
  )
  let comparison = null,
    referenceFit = 0
  if (matched) {
    if (!refs.has(model.density)) refs.set(model.density, project(assemble(prayerHall(), model.density)))
    const ref = refs.get(model.density)
    const outline = views.map((v, i) => iou(v, ref.views[i]))
    const paint = views.map((view, i) => {
      let total = 0,
        n = 0
      view.forEach((j, k) => {
        const other = ref.views[i][k]
        if (other < 0 || j < 0) return
        total += clamp(1 - delta(colors[j], ref.colors[other]) / 230)
        n++
      })
      return total / Math.max(n, 1)
    })
    comparison = { outline: outline.map(pct), paint: paint.map(pct) }
    referenceFit = mean(outline) * 0.57 + mean(paint) * 0.43
    if (Math.min(...outline) < 0.9) issues.push('对照样例檐口高度、收分或台基边缘有偏差')
    if (Math.min(...paint) < 0.78) issues.push('参照样例的蓝瓦和檐间配色分布需要核对')
  }
  const measures = {
    aspect: pct(aspect),
    shape: pct(shape),
    features: pct(mean(bands.map((x) => x.fit))),
    detail: pct(detail),
    connected: pct(connected)
  }
  const general =
    0.18 * measures.aspect +
    0.17 * measures.shape +
    0.31 * measures.features +
    0.18 * measures.detail +
    0.16 * measures.connected
  const score = Math.round(
    (matched ? 0.45 * general + 55 * referenceFit : general) -
      Math.min(14, disconnected.length ? 3 + Math.log2(disconnected.length) : 0)
  )
  return {
    score: Math.max(0, score),
    measures,
    comparison,
    issues,
    bands: bands.map(({ name, width, color }) => ({ name, width, color })),
    visible: visible.size,
    detached: disconnected.length,
    hidden,
    count: parts.length,
    density: model.density
  }
}
