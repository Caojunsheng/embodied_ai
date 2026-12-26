// Independent of WebGL: the server and the viewer validate exactly the same design.
export const limit = 12000
export const brief = `你是精细积木模型设计师。只返回 JSON，对象为 {"name":"作品名","groups":[{"name":"底座","parts":[["box","31556A",[0,1,0],[48,2,32]]]}, {"name":"柱子","parts":[["cyl","DE5431",[-12,12,0],[3,20,3],[0,0,0],[5,6,0,0]]]}]}。
目标是一个看起来像实物的精美桌面微缩作品。先设计比例、轮廓与统一色板，然后按安装先后分 3–8 组，加上重复的结构细节、边缘线条、窗格或饰件。可用 25–75 条零件指令，巧用阵列生成数百个细小零件。
坐标系 X 左右，Y 向上，Z 前后，尺寸允许小数，建议宽 80–180，深 30–70，高 20–70。每个零件都要显式指定空间位置，考虑接触和支撑。边界 |X|≤120，|Z|≤48，0≤Y≤96。
每条指令：[形状,六位十六进制色,中心[x,y,z],尺寸[宽,高,深],可选旋转角[x,y,z],可选阵列[个数,dx,dy,dz]]。形状 box 长方体、cyl 竖向圆柱、cone 圆锥、ball 球体、roof 三角屋顶（脊沿 Z）。杆件用 ["rod","A44523",[起点x,y,z],[终点x,y,z],直径,[个数,dx,dy,dz]]，杆件阵列可省。阵列包括自身，沿增量排列。不要返回任何代码。只实现可见部分，避免共面、重叠、悬空和穿插。最多12组，每条最多256件，总数不超过12000。 `
const prim = new Set(['box', 'cyl', 'cone', 'ball', 'roof', 'rod', 'arch'])
const vec = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)
function check(ok, msg) {
  if (!ok) throw Error(msg)
}
function label(s) {
  check(typeof s === 'string' && s.trim() && s.length <= 60, '作品与分组需要简短名称')
  return s.trim()
}
export function compile(spec, fit = false) {
  const name = label(spec?.name)
  check(
    Array.isArray(spec.groups) && spec.groups.length > 0 && spec.groups.length <= 12,
    '需要 1–12 组零件'
  )
  const parts = [],
    groups = []
  for (const group of spec.groups) {
    const title = label(group?.name),
      start = parts.length
    check(
      Array.isArray(group.parts) && group.parts.length > 0 && group.parts.length <= limit,
      '分组为空或过大'
    )
    for (const cmd of group.parts) {
      const prefix = title + ' · 第 ' + (parts.length - start + 1) + ' 件'
      check(Array.isArray(cmd) && cmd.length >= 4 && cmd.length <= 6, prefix + '格式错误')
      const [shape, c, a, b, r = shape === 'rod' ? 0.2 : [0, 0, 0], rep = [1, 0, 0, 0]] = cmd
      check(
        prim.has(shape) && typeof c === 'string' && /^#?[a-f\d]{6}$/i.test(c),
        prefix + '形状或颜色错误'
      )
      const color = c.replace('#', '').toUpperCase()
      check(vec(a) && vec(b), prefix + '需要三维坐标')
      check(
        Array.isArray(rep) &&
          rep.length === 4 &&
          Number.isInteger(rep[0]) &&
          rep[0] >= 1 &&
          rep[0] <= 256 &&
          rep.every(Number.isFinite),
        prefix + '阵列参数错误'
      )
      check(parts.length + rep[0] <= limit, '超出 12000 件限制')
      const rod = shape === 'rod'
      if (rod)
        check(
          Number.isFinite(r) && r >= 0.015 && r <= 24 && Math.hypot(...b.map((v, i) => v - a[i])) > 0.01,
          prefix + '杆件尺寸错误'
        )
      else
        check(
          vec(r) && r.every((v) => Math.abs(v) <= 3600) && b.every((v) => v >= 0.01 && v <= 240),
          prefix + '尺寸或旋转错误'
        )
      // Extents of a rotated local bounding box, with XYZ Euler angles (degrees).
      const [x, y, z] = (rod ? [0, 0, 0] : r).map((v) => (v * Math.PI) / 180)
      const A = Math.cos(x),
        B = Math.sin(x),
        C = Math.cos(y),
        D = Math.sin(y),
        E = Math.cos(z),
        F = Math.sin(z)
      const basis = [
        [C * E, -C * F, D],
        [A * F + B * E * D, A * E - B * F * D, -B * C],
        [B * F - A * E * D, B * E + A * F * D, A * C]
      ]
      const size = rod
        ? b.map((v, i) => Math.abs(v - a[i]) / 2 + r / 2)
        : basis.map((row) => row.reduce((t, v, i) => t + (Math.abs(v) * b[i]) / 2, 0))
      for (let j = 0; j < rep[0]; j++) {
        const offset = (v) => v.map((q, i) => q + rep[i + 1] * j)
        const pos = offset(rod ? a.map((v, i) => (v + b[i]) / 2) : a)
        check(
          pos.every((v, i) =>
            fit
              ? Math.abs(v) + size[i] <= 500
              : Math.abs(v - [0, 48, 0][i]) + size[i] <= [120, 48, 48][i] + 0.00001
          ),
          prefix + '超出工作台'
        )
        parts.push({
          group: groups.length,
          shape,
          color,
          pos,
          dim: rod ? [r, Math.hypot(...b.map((v, i) => v - a[i])), r] : b,
          rotation: rod ? null : [x, y, z],
          direction: rod ? b.map((v, i) => v - a[i]) : null,
          extent: size
        })
      }
    }
    groups.push({ name: title, start, end: parts.length, count: parts.length - start })
  }
  return { name, groups, parts }
}
