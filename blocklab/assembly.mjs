import * as T from 'three'
import { compile, limit, brief } from './studio/design.mjs'
import { orientation } from './studio/model.mjs'

export const armBrief =
  brief +
  `
机械臂会按你给出的组顺序逐块夹取装配，组名写作具体施工步骤。每组内部按从低到高安装，先底座和支撑，再主体、外壳、顶部与装饰。优先服从用户造型特征，任何类别都可组合积木来表达。先在心中明确物体特征和空间关系，最终只发一个紧凑 JSON 对象。
1. 设计独特轮廓，形体有纵深，多用同色系的阴影色、亮色和少许对比点缀。前立面在 Z 正方向。在前后两侧做细节，多用分层、镶边和沿轮廓的饰件。按比例设计，不必手动把大面拆成小块，程序会自动切砖。
2. 新增 arch（拱形门洞，开口朝 Z），也可用 ["ring","E04A32",[0,6,0],[2,3,1],[10,32,0]] 表示半径10的水平圆周上32块砖，最后一个0为起始度数。重复结构统一用六项指令，示例一排8扇窗为 ["box","7AB6D1",[-42,14,18],[9,7,1],[0,0,0],[8,12,0,0]]。每行分别给出。
3. 一排零件必须有非零间距。零件不要重叠，薄片必须与主体接触。轮辐、风叶、机翼和四肢都要连接到轴或主体。
4. 结合题材做足有意义的局部细节，如窗框、瓦片、曲线、轮毂、机械件、眼睛等。合理重复、左右对称。除非用户要求极简，给出约40–65条指令，用阵列增加精度；做出具体物体，不要仅放几块大方块。指令使用英文标点，颜色严格六位十六进制。第六项阵列前不可漏写旋转角或直径。避免装配途中悬空。`
export const V = (...a) => new T.Vector3(...a)
export const dock = V(-7.4, 0.07, 0.6),
  base = V(0, 1, -5.46),
  link = 7.55
export const names = {
  box: '方砖',
  rod: '连杆',
  cyl: '圆柱',
  roof: '三角顶',
  cone: '圆锥',
  ball: '球体',
  arch: '拱门'
}
const axes = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)]
const valid = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite)
const count = (n) => Number.isInteger(n) && n >= 1 && n <= 256
function expand(spec) {
  if (!Array.isArray(spec?.groups) || spec.groups.length > 12) throw Error('请提供不超过12个步骤组')
  let n = 0
  return {
    name: spec.name,
    groups: spec.groups.map((g) => {
      if (!Array.isArray(g?.parts)) throw Error('缺少零件列表')
      const parts = []
      for (const cmd of g.parts) {
        if (!Array.isArray(cmd)) throw Error('零件格式错误')
        const [raw, c, a, size, fifth, sixth] = cmd
        const aliases = { cylinder: 'cyl', sphere: 'ball', brick: 'box', cube: 'box', beam: 'box' }
        const op = Object.hasOwn(aliases, raw) ? aliases[raw] : raw
        let params = fifth
        // Accept the common abbreviated single row [count, dx, 0].
        if (op === 'grid' && valid(params, 3) && params[2] === 0) params = [params[0], params[1], 1, 0]
        if (op === 'ring' && valid(params, 2)) params = [...params, 0]
        if (op === 'ring' || op === 'grid') {
          if (!valid(a, 3) || !valid(size, 3) || cmd.length !== 5) throw Error('阵列格式错误')
          const [x, y, z] = a
          if (op === 'grid') {
            if (
              !valid(params, 4) ||
              !count(params[0]) ||
              !count(params[2]) ||
              params[0] * params[2] > 2048
            )
              throw Error('窗格阵列参数错误')
            const [nx, dx, ny, dy] = params
            for (let i = 0; i < ny; i++)
              parts.push(['box', c, [x, y + dy * i, z], size, [0, 0, 0], [nx, dx, 0, 0]])
          } else {
            if (!valid(params, 3) || !count(params[1]) || params[0] <= 0) throw Error('圆形阵列参数错误')
            const [radius, m, start] = params
            for (let i = 0; i < m; i++) {
              const angle = start + (i * 360) / m,
                t = (angle * Math.PI) / 180
              parts.push([
                'box',
                c,
                [x + radius * Math.sin(t), y, z + radius * Math.cos(t)],
                size,
                [0, angle, 0]
              ])
            }
          }
        } else {
          let args = cmd.slice(1)
          if (op !== 'rod' && cmd.length === 5 && valid(fifth, 4)) args = [c, a, size, [0, 0, 0], fifth]
          if (op !== 'rod' && cmd.length === 6 && fifth === null) args = [c, a, size, [0, 0, 0], sixth]
          parts.push([op, ...args])
        }
        if (n + parts.length > limit) throw Error('超过零件数量限制')
      }
      n += parts.length
      return { name: g.name, parts }
    })
  }
}

// Convert large shapes to bricks that fit on the tray. All offsets use the
// component's local frame. Thin rods and slender columns retain their axis.
function cut(piece, scale, detail, emit) {
  const d = piece.dim.map((x) => x * scale)
  const q = orientation(piece),
    kind = piece.shape
  const gap = 0.007
  const put = (shape, dim, delta) => {
    const offset = V(...delta).applyQuaternion(q)
    const extent = V()
    const m = new T.Matrix4().makeRotationFromQuaternion(q).elements
    for (let j = 0; j < 3; j++)
      extent.setComponent(
        j,
        dim.reduce((sum, v, i) => sum + (Math.abs(m[4 * i + j]) * v) / 2, 0)
      )
    emit({
      shape,
      dim,
      color: piece.color,
      rotation: piece.rotation,
      direction: piece.direction,
      group: piece.group,
      extent: extent.toArray(),
      offset
    })
  }
  const [w, h, z] = d
  const large = Math.max(...d) > 2.18 || Math.hypot(...d) > 2.85
  if (kind === 'box' || ((kind === 'rod' || kind === 'cyl') && w <= 1.8 && z <= 1.8)) {
    const cube = kind === 'box'
    const ns = cube
      ? [Math.ceil(w / detail), Math.ceil(h / (detail * 0.67)), Math.ceil(z / detail)]
      : [1, Math.ceil(h / 1.55), 1]
    const step = d.map((s, i) => s / ns[i])
    const size = step.map((s, i) => (ns[i] === 1 ? s : s - Math.min(gap, s * 0.018)))
    for (let j = 0; j < ns[1]; j++)
      for (let k = 0; k < ns[2]; k++)
        for (let i = 0; i < ns[0]; i++) {
          put(
            kind,
            size,
            [i, j, k].map((v, ax) => (v + 0.5) * step[ax] - d[ax] / 2)
          )
        }
  } else if (!large) put(kind, d, [0, 0, 0])
  else {
    // Discretise broad curved solids in horizontal slices. Retain the void of an arch.
    const nx = Math.max(1, Math.ceil(w / (detail * 0.42))),
      ny = Math.ceil(h / (detail * 0.39)),
      nz = Math.ceil(z / (detail * 0.48))
    const step = [w / nx, h / ny, z / nz]
    const inside = (a, b, c) => {
      if (kind === 'roof') return Math.abs(a) <= 1 - b
      if (kind === 'arch')
        return Math.abs(a) > 0.66 || b > 0.41 + Math.sqrt(Math.max(0, 0.33 ** 2 - (a / 2) ** 2))
      return (
        a * a + c * c <= (kind === 'ball' ? 1 - (2 * b - 1) ** 2 : kind === 'cone' ? (1 - b) ** 2 : 1)
      )
    }
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        const b = (j + 0.5) / ny,
          c = ((k + 0.5) / nz) * 2 - 1
        let i = 0
        while (i < nx) {
          const ok = (u) => inside(((u + 0.5) * 2) / nx - 1, b, c)
          if (!ok(i)) {
            i++
            continue
          }
          const start = i++
          while (i < nx && i - start < 3 && ok(i)) i++
          put(
            'box',
            step.map((s, axis) => s * (axis ? 1 : i - start) * 0.986),
            [((start + i - nx) * step[0]) / 2, h * (b - 0.5), (z * c) / 2]
          )
        }
      }
  }
}
function bounds(parts) {
  const lo = [Infinity, Infinity, Infinity],
    hi = lo.map(() => -Infinity)
  for (const p of parts)
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.min(lo[i], p.pos[i] - p.extent[i])
      hi[i] = Math.max(hi[i], p.pos[i] + p.extent[i])
    }
  return { lo, hi, span: hi.map((x, i) => x - lo[i]) }
}
// Model output may contain repeated commands or arrays with a zero stride.
// Keep the first exact copy. Connect small, aligned gaps in floating details
// only when both endpoints belong to the same assembly group.
function tidy(draft) {
  const seen = new Set(),
    pieces = [],
    groups = []
  let duplicates = 0,
    joins = 0
  for (const g of draft.groups) {
    const start = pieces.length
    for (const p of draft.parts.slice(g.start, g.end)) {
      const id = JSON.stringify([p.shape, p.pos, p.dim, p.rotation, p.direction])
      if (seen.has(id)) {
        duplicates++
        continue
      }
      seen.add(id)
      p.group = groups.length
      pieces.push(p)
    }
    if (start < pieces.length) groups.push({ name: g.name, start, end: pieces.length })
  }
  if (pieces.length > 550) return { ...draft, groups, parts: pieces, duplicates, joins }
  const { span, lo } = bounds(pieces)
  const tolerance = Math.max(...span) * 0.034
  const labels = pieces.map((_, i) => i)
  const root = (i) => (labels[i] === i ? i : (labels[i] = root(labels[i])))
  const baseParts = new Set()
  const edges = []
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]
    if (p.pos[1] - p.extent[1] <= lo[1] + 1e-6) baseParts.add(i)
    for (let j = 0; j < i; j++) {
      const q = pieces[j]
      const gaps = p.pos.map((v, a) => Math.abs(v - q.pos[a]) - p.extent[a] - q.extent[a])
      const gap = Math.max(...gaps)
      if (gap < 1e-5) labels[root(i)] = root(j)
      else if (p.group === q.group && gap <= tolerance && gaps.filter((d) => d > 0).length === 1) {
        const axis = gaps.indexOf(gap)
        if (gaps.some((d, k) => k !== axis && d > -0.0001)) continue
        edges.push({ i, j, gap, axis })
      }
    }
  }
  const add = groups.map(() => [])
  const grounded = new Set([...baseParts].map((i) => root(i)))
  for (const { i, j, gap, axis } of edges.sort((a, b) => a.gap - b.gap)) {
    if (root(i) === root(j) || (grounded.has(root(i)) && grounded.has(root(j)))) continue
    if (grounded.has(root(i))) grounded.add(root(j))
    const p = pieces[i],
      q = pieces[j]
    const low = p.pos.map((v, k) => Math.max(v - p.extent[k], q.pos[k] - q.extent[k]))
    const high = p.pos.map((v, k) => Math.min(v + p.extent[k], q.pos[k] + q.extent[k]))
    const pos = low.map((v, k) => (v + high[k]) / 2)
    const dim = low.map((v, k) => (k === axis ? gap : Math.min(high[k] - v, tolerance * 0.45)))
    add[p.group].push({
      shape: 'box',
      pos,
      dim,
      color: q.color,
      rotation: [0, 0, 0],
      direction: null,
      group: p.group,
      extent: dim.map((n) => n / 2)
    })
    labels[root(i)] = root(j)
    joins++
  }
  const parts = []
  for (const [i, g] of groups.entries()) {
    const batch = pieces.slice(g.start, g.end)
    g.start = parts.length
    parts.push(...batch, ...add[i])
    g.end = parts.length
  }
  return { ...draft, groups, parts, duplicates, joins }
}
export function assemble(spec, density = 2) {
  if (![1, 2, 3].includes(density)) throw Error('请选择有效的精度')
  const draft = tidy(compile(expand(spec), true))
  const { lo, hi, span } = bounds(draft.parts)
  const scale = Math.min(12.5 / span[0], 5.65 / span[1], 7.8 / span[2], 10)
  const origin = V(
    0.85 - ((lo[0] + hi[0]) * scale) / 2,
    0.027 - lo[1] * scale,
    0.22 - ((lo[2] + hi[2]) * scale) / 2
  )
  const parts = [],
    groups = []
  for (const g of draft.groups) {
    const start = parts.length
    const pieces = []
    for (const p of draft.parts.slice(g.start, g.end)) {
      const center = V(...p.pos)
        .multiplyScalar(scale)
        .add(origin)
      cut(p, scale, [0, 1.53, 1.05, 0.71][density], (a) => {
        if (start + pieces.length >= limit) throw Error('拆分超过 12000 件，请降低精度或减少重复零件')
        a.pos = center.clone().add(a.offset).toArray()
        delete a.offset
        pieces.push(a)
      })
    }
    if (!pieces.length) throw Error('存在过小的零件组')
    pieces.sort(
      (a, b) =>
        a.pos[1] - a.extent[1] - (b.pos[1] - b.extent[1]) || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]
    )
    parts.push(...pieces)
    groups.push({ name: g.name, count: pieces.length, start, end: parts.length })
  }
  const top = bounds(parts).hi[1]
  return {
    name: draft.name,
    parts,
    groups,
    density,
    duplicates: draft.duplicates,
    joins: draft.joins,
    clearance: Math.max(2.3, top + 1.52)
  }
}

// The closest upward face is the approach direction. Rotate the stock in its
// feeder so that the jaw starts upright and the narrow dimension is clamped.
export function grip(part) {
  const rotation = orientation(part)
  const basis = axes.map((v, i) => ({ i, v: v.clone().applyQuaternion(rotation), len: part.dim[i] }))
  basis.sort((a, b) => Math.abs(b.v.y) - Math.abs(a.v.y))
  const [up, ...sides] = basis
  const normal = up.v.clone().multiplyScalar(up.v.y < 0 ? -1 : 1)
  const narrow = sides.sort((a, b) => a.len - b.len)[0]
  const across = narrow.v.clone().multiplyScalar(narrow.v.z < 0 ? -1 : 1)
  const along = normal.clone().cross(across)
  const tool = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(along, normal, across))
  const stock = tool.clone().invert().multiply(rotation)
  const origin = dock.clone()
  origin.y += up.len / 2
  return { origin, tool, stock, target: V(...part.pos), width: narrow.len, height: up.len }
}
export const stages = [
  '接近料盘',
  '合拢夹爪',
  '提起零件',
  '搬运转向',
  '对准下放',
  '松开夹爪',
  '垂直撤离',
  '返回料盘'
]
export const times = [0, 0.15, 0.21, 0.34, 0.56, 0.71, 0.77, 0.86, 1]
export function sample(grasp, height, fraction) {
  const t = Math.min(1, Math.max(0, fraction))
  const phase = times.slice(1).findIndex((end, i) => t < end || i === 7)
  const u = T.MathUtils.smoothstep(t, times[phase], times[phase + 1])
  const { origin, target, stock, tool } = grasp
  const a = V(origin.x, height, origin.z),
    b = V(target.x, height, target.z)
  const path = [a, origin, origin, a, b, target, target, b, a]
  const pos = path[phase].clone().lerp(path[phase + 1], u)
  const r = phase < 3 ? 0 : phase === 3 ? u : phase < 7 ? 1 : 1 - u
  const q = new T.Quaternion().slerp(tool, r)
  const closed = phase === 1 ? u : phase === 5 ? 1 - u : phase > 1 && phase < 5 ? 1 : 0
  return {
    pos,
    q,
    rotation: q.clone().multiply(stock),
    phase,
    closed,
    attached: phase >= 2 && phase <= 5,
    placed: t >= times[6]
  }
}
export function elbowPoint(wrist) {
  const d = wrist.clone().sub(base),
    l2 = d.lengthSq()
  if (l2 > 4 * link * link + 0.00001) throw Error('腕部目标超出臂展')
  const normal = V(-d.x * d.y, d.x * d.x + d.z * d.z, -d.z * d.y).normalize()
  return base
    .clone()
    .lerp(wrist, 0.5)
    .addScaledVector(normal, Math.sqrt(Math.max(0, link * link - l2 / 4)))
}

export function motionPlan(model) {
  return {
    name: model.name,
    coordinates: 'X 右，Y 上，Z 前。位置为工作台单位，四元数为 XYZW。仅供仿真。',
    phases: stages,
    phaseStart: times.slice(0, -1),
    secondsPerPart: 3.25,
    clearance: model.clearance,
    groups: model.groups,
    steps: model.parts.map((p, i) => {
      const g = grip(p)
      return {
        id: i + 1,
        group: p.group + 1,
        shape: p.shape,
        color: p.color,
        dimensions: p.dim,
        graspWidth: g.width,
        stockRotation: g.stock.toArray(),
        targetRotation: orientation(p).toArray(),
        waypoints: times.slice(1).map((t) => {
          const state = sample(g, model.clearance, t)
          return [...state.pos.toArray(), ...state.q.toArray(), state.closed].map((n) => +n.toFixed(7))
        })
      }
    })
  }
}
