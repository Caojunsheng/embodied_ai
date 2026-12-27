// Only unmodified landmark requests use the constrained parametric tower.
export const isPearl = (text) =>
  /^(?:请|帮我|给我|想|我|来|搭建|搭|做|制作|设计|拼装|建造|一座|一个|上海|中国|的|精致|精细|积木|模型|\s)*东方明珠(?:广播电视塔|电视塔|塔)?(?:模型|积木|[！。,，.\s])*$/u.test(
    text
  )
export const pearlPrompt =
  '只输出东方明珠的参数JSON，程序自动生成三脚支撑、三根通天柱、十一球、观景层与天线。总高120。{"levels":[下球中心高度27至30,上球中心高度68至72,太空舱高度91至94],"radii":[下球半径7.5至8.5,上球半径6.6至7.3,太空舱半径3至3.6],"colors":["玫红玻璃","高光粉红","深蓝玻璃","银白混凝土","天线红"],"rows":18}。rows为16至22的偶数。颜色用六位十六进制。轮廓要修长，球体醒目。'
export const pearlGoal = {
  size: [44, 120, 44],
  symmetry: 'mirror',
  notes: '三脚斜撑、三根通天柱、两颗玫红主球和小太空舱，层间五颗小球，红白天线。',
  features: [
    ['塔基', 0, 3, 44, 'C5D0DA'],
    ['三脚斜撑', 4, 18, 28, 'D9DFE5'],
    ['下球', 22, 34, 16, 'CB3665'],
    ['通天柱', 39, 60, 8, 'D9DFE5'],
    ['上球', 64, 76, 14, 'CB3665'],
    ['太空舱', 90, 95, 7, 'CB3665'],
    ['天线', 98, 120, 1.6, 'E83636']
  ]
}
export function pearl({ levels, radii, colors, rows }) {
  const field = (a, min, max) => {
    if (!Number.isFinite(a) || a < min || a > max) throw Error('塔身参数超出范围')
    return a
  }
  if (
    !Array.isArray(colors) ||
    colors.length !== 5 ||
    colors.some((c) => typeof c !== 'string' || !/^#?[a-f0-9]{6}$/i.test(c)) ||
    rows % 2
  )
    throw Error('色板或球面圈数错误')
  field(rows, 16, 22)
  const [pink, shine, glass, white, red] = colors
  const L = field(levels[0], 27, 30),
    U = field(levels[1], 68, 72),
    T = field(levels[2], 91, 94)
  const R = field(radii[0], 7.5, 8.5),
    S = field(radii[1], 6.6, 7.3),
    A = field(radii[2], 3, 3.6)
  const groups = []
  let parts
  function group(name) {
    parts = []
    groups.push({ name, parts })
  }
  const put = (...args) => parts.push(args)
  const cyl = (c, y, h, r, x = 0, z = 0) => put('cyl', c, [x, y, z], [2 * r, h, 2 * r])
  const band = (c, y, h, r, d, n = 56, f = 1, angle = 0) =>
    put('ring', c, [0, y, 0], [2 * (r + d / 2) * Math.tan(Math.PI / n) * f, h, d], [r, n, angle])
  const tripod = (fn) => {
    for (let i = 0; i < 3; i++) {
      const a = ((i * 120 + 60) * Math.PI) / 180
      fn(Math.sin(a), Math.cos(a))
    }
  }
  function globe(y, r, n) {
    put('ball', pink, [0, y, 0], [r * 1.87, r * 1.99, r * 1.87])
    // Latitude belts with staggered glass joints and a double observation deck.
    for (let j = 0; j < n; j++) {
      const t = (2 * j + 1) / n - 1,
        b = r * Math.sqrt(1 - t * t),
        m = Math.max(12, Math.round(b * 1.65) * 4)
      const c = Math.abs(t) < 0.2 ? glass : Math.abs(t) > 0.89 ? white : j % 4 === 0 ? shine : pink
      band(c, y + r * t, (r * 2) / n, b * 0.952, b * 0.108, m, 0.991, j % 2 ? 180 / m : 0)
      if (Math.abs(t) < 0.2) band('9AC7DB', y + r * t, (2 * r) / n, b * 1.007, 0.12, m, 0.09)
    }
    for (const f of [-0.21, 0, 0.21])
      band(white, y + r * f, 0.038 * r, r * Math.sqrt(1 - f * f), 0.06 * r)
    band('688B9C', y - r * 0.29, 0.05 * r, r * 0.98, 0.15 * r)
  }
  group('圆形广场与展馆')
  cyl('46647B', 0.44, 0.88, 22)
  cyl('D0D9DE', 1.08, 0.46, 21.8)
  for (const r of [12, 15, 19, 21.5]) band('8CAABC', 1.32, 0.08, r, 0.24, 96)
  cyl(glass, 2.49, 2.4, 10)
  band(white, 2.49, 2.4, 10, 0.36, 64, 0.22)
  cyl(white, 3.76, 0.44, 10.6)
  cyl('90AABC', 4.17, 0.45, 8)
  group('三角斜撑与塔脚球舱')
  tripod((x, z) => {
    cyl('829CAD', 1.95, 1.35, 2.28, x * 17, z * 17)
    put('rod', white, [17 * x, 2.4, 17 * z], [3 * x, L - 2, 3 * z], 2.38)
    const k = 17 - (14 * 5.6) / (L - 4.4)
    put('ball', pink, [k * x, 8, k * z], [5, 5, 5])
    cyl(glass, 8, 0.8, 2.54, k * x, k * z)
  })
  group('下段通天柱')
  const pillars = (a, b) =>
    tripod((x, z) => {
      cyl(white, (a + b) / 2, b - a, 1.26, x * 3, z * 3)
      cyl('7C9CAE', (a + b) / 2, b - a, 0.23, x * 4.17, z * 4.17)
      for (let y = a + 1; y < b; y += 1.6) cyl('B2C0CC', y, 0.085, 1.29, x * 3, z * 3)
    })
  pillars(4, L)
  group('下球与环形观景廊')
  globe(L, R, rows)
  group('塔间五座空中球舱')
  pillars(L, U)
  cyl('6589A0', (L + U) / 2, U - L, 1.79)
  for (let i = 1; i <= 5; i++) {
    const y = L + R + ((U - S - L - R) * i) / 6
    put('ball', pink, [0, y, 0], [6, 4.3, 6])
    cyl(glass, y, 0.89, 3.04)
    for (const sign of [-1, 1]) cyl(white, y + sign * 0.57, 0.18, 3.05)
  }
  group('上球与旋转餐厅')
  globe(U, S, rows)
  group('高空观光层与太空舱')
  cyl(white, (U + T) / 2, T - U, 1.64)
  band(glass, (U + T) / 2, T - U, 1.66, 0.14, 12, 0.22)
  globe(T, A, 12)
  group('红白发射天线')
  const start = T + A * 0.8
  for (let i = 0; i < 14; i++) {
    const h = (119.5 - start) / 14
    cyl(i % 2 ? white : red, start + h * (i + 0.5), h, 1.02 - i * 0.061)
  }
  put('ball', red, [0, 119.65, 0], [0.7, 0.7, 0.7])
  return { name: '上海东方明珠电视塔', groups }
}
