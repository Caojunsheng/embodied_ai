// Hall of Prayer for Good Harvests, authored as a compact BlockLab blueprint.
// This file produces ordinary box / cylinder / ring / ball instructions.
// All parts still go through the same public compiler, tray and arm as the API design.
export function prayerHall() {
  const groups = []
  let parts
  const phase = (name) => {
    parts = []
    groups.push({ name, parts })
  }
  const put = (...args) => parts.push(args)
  const cyl = (color, r, y, h) => put('cyl', color, [0, y, 0], [2 * r, h, 2 * r])
  const band = (color, r, y, h, d, n = 84, ratio = 1.015, origin = 0) => {
    // Brick width is the chord of a sector at the outer edge.
    const w = 2 * (r + d / 2) * Math.tan(Math.PI / n) * ratio
    put('ring', color, [0, y, 0], [w, h, d], [r, n, origin])
  }
  const stone = 'F1EBDD',
    alabaster = 'FFFAE8',
    dove = 'C6C7BF',
    slate = '989E9E'
  const red = 'B4281B',
    ochre = 'EC552A',
    darkRed = '721F1A',
    gold = 'F6BE49',
    amber = 'CF801E'
  const teal = '136766',
    jade = '2FA393',
    ink = '123752',
    navy = '102C62',
    azure = '1657A2',
    blue = '124482'
  // Three circular terraces, each with a projecting coping course.
  phase('三层汉白玉台基')
  for (let j = 0; j < 3; j++) {
    const R = 43.6 - j * 6.25,
      top = (j + 1) * 2.45
    cyl(dove, R - 1.6, top - 1.225, 2.45)
    band(dove, R - 1, top - 1.24, 2.42, 1.96, 96)
    band(stone, R - 0.88, top - 0.26, 0.52, 2.26, 96)
    band(alabaster, R - 0.41, top + 1.05, 2.1, 0.54, 48, 0.15, 3.75)
    band(stone, R - 0.41, top + 0.78, 1.1, 0.38, 48, 0.975)
    band(alabaster, R - 0.41, top + 1.66, 0.32, 0.6, 48)
  }
  phase('御路与正阶')
  // Rise from the south forecourt toward the central doorway.
  put('box', stone, [0, 0.2, 46.65], [10.7, 0.4, 1.2], [0, 0, 0], [21, 0, 0.35, -0.985])
  put('box', slate, [0, 3.99, 36.8], [2.35, 0.23, 22.1], [19.56, 0, 0])
  for (const x of [-5.26, 5.26]) {
    put('box', alabaster, [x, 4.39, 36.8], [0.68, 0.9, 22.3], [19.56, 0, 0])
    put('box', alabaster, [x, 1.16, 46.65], [0.78, 2.05, 0.8], [0, 0, 0], [6, 0, 1.4, -3.94])
  }
  phase('朱漆柱网与隔扇门')
  cyl(darkRed, 17.8, 12.8, 10.9)
  band(red, 17.82, 12.8, 10.9, 0.94, 48)
  band(ink, 18.33, 13.77, 5.55, 0.24, 48, 0.83, 3.75)
  band(ochre, 18.49, 13.77, 5.68, 0.17, 144, 0.19, 1.25)
  band(red, 18.5, 12.8, 10.9, 0.37, 48, 0.135)
  for (const y of [10.78, 13.7, 16.74]) band(gold, 18.52, y, 0.13, 0.22, 48)
  band(alabaster, 19.16, 7.87, 1.04, 1.69, 12, 0.164, 15)
  band(red, 19.16, 13.41, 10.08, 1.19, 12, 0.119, 15)
  band(ochre, 19.74, 13.41, 10.08, 0.11, 12, 0.046, 15)
  band(amber, 19.16, 18.22, 0.49, 1.42, 12, 0.158, 15)
  band(teal, 19.35, 18.85, 1.02, 3.1, 72)
  band(jade, 20.98, 18.9, 0.59, 0.26, 72, 0.6)
  band(gold, 21.12, 18.9, 0.39, 0.19, 36, 0.21)
  const roof = (R, Y, inner, rise, rows) => {
    // The rim turns up slightly. Increasing rise towards the apex gives the
    // concave outline of glazed tiles rather than a straight-sided cone.
    band(darkRed, R - 2.6, Y - 0.62, 0.67, 4.8, 72)
    band(jade, R - 2.4, Y - 0.73, 0.98, 4.6, 72, 0.33, 2.5)
    band(gold, R - 0.36, Y - 0.46, 0.25, 0.81, 96)
    band(navy, R - 0.19, Y + 0.07, 0.82, 0.93, 96)
    band('3076BC', R + 0.22, Y + 0.19, 0.36, 0.26, 120, 0.77)
    for (let i = 0; i < rows; i++) {
      const a = i / rows,
        b = (i + 1) / rows
      const r0 = R - (R - inner) * a,
        r1 = R - (R - inner) * b
      const low = Y + rise * Math.pow(a, 1.63),
        high = Y + rise * Math.pow(b, 1.63)
      band(
        [azure, blue, '184F92'][i % 3],
        (r0 + r1) / 2,
        (low + high) / 2 + 0.15,
        high - low + 0.44,
        r0 - r1 + 0.16,
        Math.max(24, Math.round(r0 / 3.7) * 12)
      )
    }
  }
  const drum = (r, y) => {
    band(ink, r - 1, y + 1.83, 3.9, 2.2, 72)
    band(teal, r + 0.1, y + 1.89, 2.1, 0.38, 48, 0.9)
    band(gold, r + 0.29, y + 1.89, 0.81, 0.2, 48, 0.31)
    band(jade, r + 0.18, y + 1.89, 2.99, 0.48, 24, 0.18, 3.75)
    band(gold, r + 0.16, y + 3.47, 0.27, 0.49)
  }
  phase('下檐与青绿斗拱')
  roof(25.9, 20.4, 15.25, 5.15, 7)
  phase('二层彩画与中檐')
  drum(15.95, 25.6)
  roof(21.45, 30.42, 11.85, 5.13, 7)
  phase('三层檐座与攒尖顶')
  drum(12.65, 35.62)
  roof(17.2, 40.45, 1.05, 11.66, 12)
  phase('鎏金宝顶')
  cyl(amber, 1.97, 52.36, 0.58)
  cyl(gold, 1.52, 53.05, 0.89)
  put('ball', gold, [0, 54.54, 0], [3.14, 3.17, 3.14])
  cyl(amber, 0.85, 56.06, 0.32)
  put('ball', 'FFDC71', [0, 56.72, 0], [1.32, 1.36, 1.32])
  return JSON.parse(
    JSON.stringify({ name: '北京天坛 · 祈年殿', groups }, (_, v) =>
      typeof v === 'number' ? Number(v.toFixed(3)) : v
    )
  )
}
