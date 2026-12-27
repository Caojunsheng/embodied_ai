// Server-side parametric parts. Lower to public BlockLab JSON before storage or playback.
const hex = /^#?[0-9a-f]{6}$/i
const ok = (test, msg) => {
  if (!test) throw Error(msg)
}
function tint(color, factor) {
  return color
    .match(/../g)
    .map((x) =>
      Math.min(255, Math.round(parseInt(x, 16) * factor))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')
}
const macros = {
  // A turned surface. The last exponent controls concave and convex profiles.
  water: [3, 3],
  pier: [3, 3],
  finial: [2, 2],
  road: [4, 4],
  pylon: [3, 3],
  sling: [5, 5],
  lathe: [4, 4],
  terrace: [3, 3],
  gallery: [3, 3],
  eave: [4, 4],
  frieze: [2, 2],
  facade: [4, 4],
  cable: [5, 5],
  rail: [3, 3]
}
function component(cmd, put) {
  ok(Array.isArray(cmd), '每条指令应为数组')
  const [op, c, anchor, params, accent] = cmd
  if (op === 'ball' && Array.isArray(params) && params.length === 1) {
    put(op, c, anchor, Array(3).fill(params[0]), ...cmd.slice(4))
    return
  }
  if (!Object.hasOwn(macros, op)) {
    put(...cmd)
    return
  }
  const [n] = macros[op]
  const vector = (a, m) =>
    Array.isArray(a) && a.length === m && a.every((v) => Number.isFinite(v) && Math.abs(v) <= 240)
  ok(
    cmd.length <= 5 &&
      vector(anchor, 3) &&
      vector(params, n) &&
      typeof c === 'string' &&
      hex.test(c) &&
      (!accent || (typeof accent === 'string' && hex.test(accent))),
    op + ' 参数或颜色错误'
  )
  const [x, y, z] = anchor,
    color = c.replace('#', ''),
    gold = accent?.replace('#', '') || 'E6AF48'
  const light = tint(color, 1.22),
    dark = tint(color, 0.72)
  const [r, h, u, v, w] = params
  ok(r > 0 && h > 0, op + ' 尺寸需为正')
  const integer = (i, max, min = 1) =>
    ok(Number.isInteger(i) && i >= min && i <= max, op + ' 数量范围 ' + min + '–' + max)
  const box = (c, X, Y, Z, W, H, D, repeat) =>
    put('box', c, [x + X, y + Y, z + Z], [W, H, D], ...(repeat ? [[0, 0, 0], repeat] : []))
  const rod = (c, a, b, d) =>
    put(
      'rod',
      c,
      a.map((q, i) => q + anchor[i]),
      b.map((q, i) => q + anchor[i]),
      d
    )
  function band(c, R, Y, H, D, N = 72, ratio = 1.008, offset = 0) {
    const width = 2 * (R + D / 2) * Math.tan(Math.PI / N) * ratio
    put('ring', c, [x, y + Y, z], [width, H, D], [R, N, offset])
  }
  if (op === 'finial') {
    for (const [bottom, top, rad, paint] of [
      [0, 0.12, 1, dark],
      [0.12, 0.26, 0.79, color],
      [0.26, 0.33, 0.56, gold],
      [0.72, 0.81, 0.43, dark]
    ]) {
      put(
        'cyl',
        paint,
        [x, y + (h * (bottom + top)) / 2, z],
        [2 * r * rad, h * (top - bottom), 2 * r * rad]
      )
    }
    put('ball', color, [x, y + h * 0.52, z], [r * 1.54, h * 0.48, r * 1.54])
    put('ball', light, [x, y + h * 0.89, z], [r * 0.69, h * 0.22, r * 0.69])
  } else if (op === 'terrace') {
    // Trim the balustrade at the approach, allowing a projecting stair flight.
    ok(r >= 4 && h >= 0.5 && u >= 0 && u < r * 1.8, 'terrace 半径≥4，阶宽应小于直径的90%')
    const edge = Math.min(2, r * 0.14),
      a = Math.min(1, h * 0.38),
      N = 64
    put('cyl', tint(color, 0.85), [x, y + h / 2, z], [2 * (r - edge * 0.86), h, 2 * (r - edge * 0.86)])
    band(color, r - edge / 2, h / 2, h, edge, 96)
    band(light, r - edge / 2, h * 0.92, h * 0.16, edge * 1.14, 96)
    for (let i = 0; i < N; i++) {
      const angle = (360 * i) / N,
        s = Math.sin((angle * Math.PI) / 180),
        t = Math.cos((angle * Math.PI) / 180)
      const run = 2 * r * Math.tan(Math.PI / N)
      if (t > 0 && Math.abs(s * r) < u / 2 + run * 0.38) continue
      const one = (c, Y, H, W, D) =>
        put('box', c, [x + (r - 0.47 * a) * s, y + Y, z + (r - 0.47 * a) * t], [W, H, D], [0, angle, 0])
      one(color, h + 0.76 * a, 1.18 * a, run, 0.41 * a)
      one(light, h + 1.43 * a, 0.24 * a, run, 0.64 * a)
      if (i % 2 === 0) one(light, h + 0.94 * a, 1.88 * a, 0.7 * a, 0.75 * a)
    }
    if (u) {
      const count = Math.max(4, Math.min(12, Math.round(h * 3))),
        step = h / count,
        run = step * 1.8
      for (let i = 0; i < count; i++) {
        const L = (count - i) * run + 0.25,
          Z = r + L / 2 - 0.25
        box(light, 0, (i + 0.5) * step, Z, u, step, L)
        for (const side of [-1, 1])
          box(
            color,
            side * u * 0.48,
            (i + 1) * step + 0.22 * a,
            r + L - 0.25 - run / 2,
            0.065 * u,
            step + 0.45 * a,
            run
          )
      }
    }
  } else if (op === 'gallery') {
    integer(u, 32, 6)
    const d = Math.min(0.9, r / 16, h / 8),
      N = u * (u > 21 ? 2 : 4)
    band(color, r - 1.2 * d, h * 0.5, h, 2.5 * d, N)
    band('16394A', r + 0.08 * d, 0.56 * h, h * 0.57, 0.28 * d, N, 0.87, 180 / N)
    band(light, r + 0.27 * d, 0.56 * h, h * 0.6, 0.18 * d, N * 3, 0.16, 60 / N)
    band(color, r + 0.39 * d, h / 2, h, 0.35 * d, N, 0.15)
    for (const height of [0.25, 0.55, 0.87]) band(gold, r + 0.43 * d, h * height, d * 0.18, 0.22 * d, N)
    band('F9E9C8', r + 0.9 * d, 0.05 * h, 0.1 * h, 1.6 * d, u, 0.14, 180 / u)
    band(color, r + 0.9 * d, 0.52 * h, 0.88 * h, 1.35 * d, u, 0.116, 180 / u)
    band(light, r + 1.58 * d, 0.52 * h, 0.88 * h, 0.1 * d, u, 0.036, 180 / u)
    band(gold, r + 0.95 * d, h * 0.962, 0.076 * h, 1.8 * d, u, 0.16, 180 / u)
    band(color, r + 0.27 * d, h * 0.94, 0.12 * h, 1.4 * d, N)
  } else if (op === 'frieze') {
    const d = Math.min(h / 5, r / 12)
    for (let i = 0; i < 8; i++)
      put('box', dark, [x, y + h * 0.5, z], [1.91 * r, h, d * 0.8], [0, 22.5 * i, 0])
    band(dark, r - d, h / 2, h, 2 * d)
    band(color, r + 0.15 * d, h * 0.5, h * 0.64, d * 0.42, 48, 0.93)
    band(gold, r + 0.46 * d, h * 0.5, h * 0.24, d * 0.24, 48, 0.31)
    band(light, r + 0.37 * d, h * 0.5, h * 0.86, d * 0.7, 24, 0.16, 3.75)
    for (const j of [0.09, 0.91]) band(gold, r, h * j, h * 0.08, d)
  } else if (op === 'lathe' || op === 'eave') {
    // [base radius, height, final radius, rows] ; lathe is linear.
    integer(v, 24, 3)
    ok(u >= 0 && Math.max(r, u) <= 100 && h >= 0.5, '回转体半径0–100，高度至少0.5')
    const eave = op === 'eave',
      lip = eave ? Math.min(0.98, h * 0.21, r * 0.11) : 0
    if (eave) {
      ok(u < r, '檐口半径需大于顶部半径')
      // Radial corbels connect the outer eave to the recessed supporting wall.
      for (let i = 0; i < 12; i++) {
        put('box', '125752', [x, y + lip * 0.39, z], [1.88 * r, lip * 0.78, 0.68 * lip], [0, 15 * i, 0])
      }
      band('12615C', r - lip * 2, lip * 0.42, lip * 0.84, lip * 3.7, 72)
      band('38AB95', r - lip * 2, lip * 0.46, lip * 0.9, lip * 4, 72, 0.35, 2.5)
      band(gold, r - 0.28 * lip, lip * 0.56, lip * 0.21, 0.81 * lip, 96)
      band(dark, r - 0.21 * lip, lip * 1.06, lip * 0.78, 0.92 * lip, 96)
      band(light, r + 0.22 * lip, lip * 1.23, lip * 0.33, lip * 0.27, 120, 0.71)
    }
    for (let i = 0; i < v; i++) {
      const a = i / v,
        b = (i + 1) / v,
        r0 = r + (u - r) * a,
        r1 = r + (u - r) * b
      const lo = lip + (h - lip) * a ** (eave ? 1.62 : 1),
        hi = lip + (h - lip) * b ** (eave ? 1.62 : 1)
      const N = Math.max(16, Math.min(96, Math.ceil(Math.max(r0, r1) / 3) * 12))
      const D = Math.max(Math.abs(r1 - r0) + 0.12, Math.min(0.9, r0 + r1))
      band(
        i % 3 === 0 ? color : tint(color, i % 3 === 1 ? 0.91 : 1.055),
        (r0 + r1) / 2,
        (lo + hi) / 2,
        hi - lo + Math.min(0.23, (h / v) * 0.3),
        D,
        N
      )
    }
  } else if (op === 'facade') {
    integer(u, 32)
    integer(v, 16)
    const dx = r / u,
      dy = h / v,
      depth = Math.min(0.42, dx * 0.08, dy * 0.08)
    ok(u * v <= 256, '单片幕墙超过256个窗格')
    for (let i = 0; i < v; i++) {
      const Y = (i + 0.5) * dy,
        row = [u, dx, 0, 0],
        X = (dx - r) / 2
      box(color, X, Y, depth * 0.45, dx * 0.86, dy * 0.8, depth, row)
      for (const j of [-0.44, 0, 0.44])
        box(gold, X + j * dx, Y, depth, dx * 0.047, dy * 0.85, depth * 0.59, row)
      for (const j of [-0.42, 0.18, 0.42]) box(gold, 0, Y + j * dy, depth, r, dy * 0.052, depth * 0.66)
    }
  } else if (op === 'rail') {
    integer(u, 128, 2)
    box(color, -r / 2, h / 2, 0, Math.min(h * 0.15, (r / u) * 0.42), h, h * 0.14, [u + 1, r / u, 0, 0])
    for (const i of [0.36, 0.96]) box(i > 0.5 ? gold : color, 0, i * h, 0, r, h * 0.105, h * 0.13)
  } else if (op === 'water') {
    integer(u, 72, 4)
    const rows = Math.max(4, Math.min(16, Math.round((u * h) / r))),
      dx = r / u,
      dz = h / rows
    for (let i = 0; i < u; i++)
      for (let j = 0; j < rows; j++) {
        const noise = ((i * 31337 + j * 9721 + i * j * 23) % 137) / 137
        const X = (i + 0.5) * dx - r / 2,
          Z = (j + 0.5) * dz - h / 2
        box(tint(color, 0.92 + noise * 0.34), X, 0.5, Z, dx, 0.998, dz)
        if (noise > 0.82) box(light, X, 1.015, Z, dx * 0.73, 0.04, dz * 0.094)
      }
  } else if (op === 'pier') {
    ok(u > 0, '桥墩深度应为正')
    box(dark, 0, h * 0.08, 0, r, h * 0.16, u)
    box(color, 0, h * 0.51, 0, r * 0.79, h * 0.7, u * 0.92)
    box(light, 0, h * 0.93, 0, r * 0.95, h * 0.14, u)
    for (const j of [-1, 1]) {
      for (const t of [-1, 1])
        box(dark, r * 0.33 * t, h * 0.5, j * u * 0.46, r * 0.11, h * 0.7, u * 0.065)
      for (let i = 0; i < 4; i++)
        box(light, 0, h * (0.23 + i * 0.16), j * u * 0.46, r * 0.76, h * 0.022, u * 0.03)
    }
  } else if (op === 'pylon') {
    // Open portal frame. Pairs of legs straddle a deck rather than blocking it.
    integer(u, 12, 2)
    const a = Math.min(r * 0.18, Math.max(r * 0.133, h * 0.072)),
      step = h / u
    for (const s of [-1, 1]) {
      const z = (s * r) / 2
      box(color, 0, h / 2, z, a, h, a)
      for (const sign of [-1, 1]) {
        box(light, sign * a * 0.51, h / 2, z, a * 0.09, h, a * 0.68)
        for (const t of [-1, 1])
          box(dark, sign * a * 0.48, h / 2, z + t * a * 0.45, a * 0.2, h, a * 0.13)
      }
      box(light, 0, 0.04 * h, z, a * 1.27, h * 0.08, a * 1.25)
      box(gold, 0, h - 0.25 * a, z, a * 1.06, 0.5 * a, a * 1.06)
    }
    for (let i = 1; i <= u; i++) {
      const Y = i * step - 0.35 * a
      box(color, 0, Y, 0, a * 0.82, 0.65 * a, r - a)
      for (const s of [-1, 1]) {
        box(light, s * a * 0.44, Y, 0, 0.09 * a, 0.21 * a, r - a)
        rod(dark, [0, Y - 0.24 * a, s * r * 0.21], [0, Y - step * 0.35, s * r * 0.48], 0.27 * a)
      }
    }
  } else if (op === 'road') {
    // Continuous roadway with cross-braced side girders and a dashed centre line.
    integer(v, 96, 8)
    ok(u > 0, '路面厚度需为正')
    const step = r / v,
      row = [v, step, 0, 0]
    box(color, 0, u * 0.86, 0, r, u * 0.28, h)
    box('FFF3C6', (step - r) / 2, u * 1.015, 0, step * 0.51, u * 0.03, h * 0.016, row)
    for (const s of [-1, 1]) {
      const Z = s * h * 0.47
      box('FFF2DD', 0, u * 1.015, Z * 0.84, r, u * 0.03, h * 0.014)
      for (const j of [0.1, 0.73, 1.3]) box(gold, 0, u * j, Z, r, u * 0.085, u * 0.085)
      box(gold, (step - r) / 2, 0.69 * u, Z, 0.075 * u, 1.25 * u, 0.075 * u, row)
      put(
        'rod',
        gold,
        [x - r / 2, y + u * 0.1, z + Z],
        [x - r / 2 + step * 0.5, y + u * 0.73, z + Z],
        0.078 * u,
        row
      )
      put(
        'rod',
        gold,
        [x - r / 2 + step * 0.5, y + u * 0.73, z + Z],
        [x - r / 2 + step, y + u * 0.1, z + Z],
        0.078 * u,
        row
      )
    }
  } else if (op === 'sling') {
    // Double suspension system including both approach spans.
    integer(w, 96, 12)
    ok(v > 0 && u > 0 && u < r, '主跨应小于全长')
    const D = h * 0.019
    for (const side of [-1, 1]) {
      const Z = (side * v) / 2
      const curve = (x0, x1, fn, n) => {
        const node = (i) => [x0 + ((x1 - x0) * i) / n, h * fn(i / n), Z]
        for (let i = 0; i < n; i++) {
          rod(color, node(i), node(i + 1), D)
          if (i) rod(gold, [node(i)[0], 0, Z], node(i), D * 0.35)
        }
      }
      curve(-u / 2, u / 2, (t) => 0.105 + 0.895 * (2 * t - 1) ** 2, w)
      for (const s of [-1, 1]) curve((s * r) / 2, (s * u) / 2, (t) => t ** 1.55, Math.ceil(w * 0.38))
    }
  } else if (op === 'cable') {
    integer(v, 96, 4)
    ok(u >= 0 && u < h && w > 0.02, '索垂度需小于塔高，直径大于0.02')
    const node = (i) => [r * (i / v - 0.5), h - u * 4 * (i / v) * (1 - i / v), 0]
    for (let i = 0; i < v; i++) {
      rod(color, node(i), node(i + 1), w)
      if (i) rod(gold, [node(i)[0], 0, 0], node(i), w * 0.44)
    }
  }
}
// Resolve near-misses between coaxial, consecutive modules in design units.
// Never synthesize a missing floor or replace a user's custom parts with a reference.
function align(input, fixes) {
  const model = structuredClone(input)
  const all = model.groups
    .flatMap((g) => g.parts)
    .filter((a) => Array.isArray(a) && Array.isArray(a[2]) && Array.isArray(a[3]))
  const turned = all.filter((a) => ['terrace', 'frieze', 'gallery', 'eave', 'finial'].includes(a[0]))
  for (const [op, , [x, y, z], p] of turned) {
    if (op === 'finial') continue
    const next = turned
      .filter((a) => a[2][0] === x && a[2][2] === z && a[2][1] > y)
      .sort((a, b) => a[2][1] - b[2][1])[0]
    if (!next) continue
    const height = next[2][1] - y
    if (height > p[1] + 0.001 && height <= p[1] * 1.14) {
      p[1] = height
      fixes.push('对齐 ' + op + ' 与 ' + next[0] + ' 的相邻端面')
    }
  }
  const by = (op) => all.filter((a) => a[0] === op)
  const [road] = by('road'),
    [sling] = by('sling'),
    towers = by('pylon')
  if (road && sling && towers.length === 2) {
    const [x, y, z] = road[2],
      level = y + road[3][2]
    const [a, b] = towers.sort((a, b) => a[2][0] - b[2][0])
    const width = b[2][0] - a[2][0]
    if (
      width > 0 &&
      width < road[3][0] &&
      Math.abs((a[2][0] + b[2][0]) / 2 - x) < 0.1 &&
      a[3][0] === b[3][0] &&
      a[3][1] === b[3][1] &&
      a[2][1] === b[2][1] &&
      a[2][2] === z &&
      b[2][2] === z
    ) {
      const top = a[2][1] + a[3][1]
      if (top > level && a[2][1] <= level) {
        const before = JSON.stringify(sling)
        sling[2] = [x, level, z]
        sling[3] = [road[3][0], top - level, width, a[3][0], sling[3][4]]
        if (before !== JSON.stringify(sling)) fixes.push('将主缆端点与双塔和桥面锚点对齐')
      }
    }
  }
  // Segmented pylons may have been placed at half the intended anchor spacing.
  // Follow the common span defined by the suspension system, including its footings.
  if (road && sling && towers.length > 2) {
    const [cx] = road[2],
      xs = [...new Set(towers.map((p) => p[2][0]))].sort((a, b) => a - b)
    const span = sling[3][2]
    if (
      xs.length === 2 &&
      Math.abs(xs[0] + xs[1] - 2 * cx) < 0.01 &&
      span > 0 &&
      span < road[3][0] &&
      Math.abs(span - xs[1] + xs[0]) > 0.01
    ) {
      for (const [, , a] of all) {
        const j = xs.indexOf(a[0])
        if (j >= 0) a[0] = cx + (j - 0.5) * span
      }
      fixes.push('按主缆跨度对齐分段桥塔与桥墩')
    }
  }
  const [water] = by('water')
  if (water && road) {
    const [cx, cy, cz] = water[2]
    for (const part of by('box')) {
      const [, , a, b] = part
      if (
        a[0] === cx &&
        a[2] === cz &&
        b[0] >= water[3][0] * 0.98 &&
        b[2] >= water[3][1] * 0.98 &&
        a[1] < road[2][1] &&
        a[1] + b[1] / 2 > cy + 1
      ) {
        a[1] = cy - b[1] / 2
        fixes.push('将遮挡水面的整块底板移至水面下方')
      }
    }
  }
  return model
}
export function lower(input, fixes = []) {
  ok(Array.isArray(input?.groups) && input.groups.length <= 12, '需要 groups，最多12组')
  let total = 0
  const groups = align(input, fixes).groups.map((g) => {
    ok(Array.isArray(g?.parts) && g.parts.length <= 160, '需要 parts，单组不超过160条')
    const parts = []
    for (const [i, cmd] of g.parts.entries()) {
      try {
        if (['ring', 'grid'].includes(cmd?.[0]) && cmd.length !== 5)
          throw Error('阵列只能有五项，最后是阵列参数，不能附加旋转或重复项')
        component(cmd, (...p) => {
          ok(++total <= 3200, '展开指令过多，请减少重复模块')
          parts.push(p)
        })
      } catch (e) {
        throw Error(g.name + ' 第' + (i + 1) + '条 ' + e.message)
      }
    }
    return { name: g.name, parts }
  })
  return JSON.parse(
    JSON.stringify({ name: input.name, groups }, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v))
  )
}
