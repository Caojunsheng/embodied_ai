import { goldenGate, lighthouse } from './studio/kits.mjs'
import windmill from './windmill.json' with { type: 'json' }
import bus from './bus.json' with { type: 'json' }
export const samples = {
  双层巴士: busDemo,
  古代城楼: gate,
  海湾灯塔: lighthouse,
  荷兰风车: () => structuredClone(windmill),
  金门大桥: goldenGate
}
export const sampleName = (s) =>
  /荷兰风车|风车磨坊/.test(s)
    ? '荷兰风车'
    : /双层巴士|双层观光巴士|伦敦巴士/.test(s)
      ? '双层巴士'
      : /中国城楼|古代城楼|拱形城门/.test(s)
        ? '古代城楼'
        : /金门|金門|golden\s*gate/i.test(s)
          ? '金门大桥'
          : /海湾灯塔|精细灯塔/.test(s)
            ? '海湾灯塔'
            : null
function gate() {
  const groups = []
  let parts
  const group = (name) => {
    parts = []
    groups.push({ name, parts })
  }
  const box = (c, x, y, z, w, h, d, r = 0) => parts.push(['box', c, [x, y, z], [w, h, d], [0, 0, r]])
  const pillar = (c, x, y, z, r, h) => parts.push(['cyl', c, [x, y, z], [r, h, r]])
  const gold = 'F7B946',
    tile = '146462',
    dark = '213749',
    red = 'BD3824',
    white = 'FFE2A8',
    stone = 'A39681'
  group('铺设基座与台阶')
  box(dark, 0, 1, 0, 127, 2, 47)
  box(gold, 0, 2.3, 0, 126, 0.6, 46)
  box('CCC1A4', 0, 3, 0, 125, 1, 45)
  for (let k = 0; k < 5; k++) box('C4B9A1', 0, 4 + k * 0.61, 15 - k * 1.88, 29, 1.12, 2)
  group('砌筑城墙与门洞')
  parts.push(['arch', 'AD9F86', [0, 16, 0], [31, 25, 17]])
  parts.push(['arch', 'D6C49E', [0, 14.5, 0], [29, 22, 18]])
  for (const s of [-1, 1]) {
    box(stone, s * 36, 15, 0, 41, 23, 17)
    box('BEAF95', s * 36, 6, 0, 42, 5, 19)
    for (const z of [-1, 1]) {
      box('8C806D', s * 36, 23, 8.5 * z, 42, 1, 1)
      for (let k = 0; k < 7; k++) box('766E62', s * (17 + k * 6), 15, 8.6 * z, 1.2, 5, 0.18)
    }
  }
  box('E2D4B2', 0, 27.7, 0, 116, 2.5, 20)
  for (let k = -11; k <= 11; k++) for (const s of [-1, 1]) box(stone, k * 5, 30, 9 * s, 3, 2.2, 2)
  function hall(x, b, w, h) {
    box(red, x, b + h / 2, 0, w - 3, h, 13)
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const a = x + ((k - 2) * (w - 3)) / 5
        box(dark, a, b + h * 0.55, 6.55 * s, (w - 5) / 5, h * 0.58, 0.45)
        for (let i = -1; i <= 1; i++)
          box(gold, a + i * 1.14, b + h * 0.55, 6.86 * s, 0.15, h * 0.56, 0.18)
        box(red, a, b + h * 0.52, 6.85 * s, (w - 4) / 5, 0.33, 0.24)
      }
      for (let j = -3; j <= 3; j++) {
        const a = x + (j * (w - 2)) / 6
        pillar(red, a, b + h / 2, s * 7.55, 1.26, h)
        pillar(gold, a, b + h - 1, s * 7.55, 1.63, 0.78)
      }
    }
    box('692C22', x, b + h, 0, w + 3, 1.65, 17.2)
    box(gold, x, b + h + 1, 0, w + 5, 0.62, 18.4)
  }
  function roof(x, y, w, h) {
    for (let k = 0; k < h; k++) {
      const a = k / (h - 1),
        ww = (w + 9) * (1 - 0.69 * a)
      box(k % 2 ? tile : '1D7970', x, y + k, 0, ww, 1.07, 24 - 19 * a)
      if (k === 0)
        for (let i = -1; i <= 1; i += 2)
          for (let z of [-1, 1]) {
            box(tile, x + i * (ww / 2 + 1.5), y + 1.1, z * 10.5, 5, 1, 3, i * 28)
            parts.push(['ball', gold, [x + i * (ww / 2 + 3.6), y + 2.35, z * 10.5], [1.5, 1.5, 1.5]])
          }
    }
    box(gold, x, y + h - 0.1, 0, (w + 9) * 0.34, 1.25, 3.5)
    parts.push(['cone', gold, [x, y + h + 2, 0], [3, 4, 3]])
  }
  group('组装两座瞭望塔')
  for (const x of [-39, 39]) {
    hall(x, 28.95, 22, 12)
    roof(x, 42.5, 22, 6)
    hall(x, 48, 15, 9)
    roof(x, 58.5, 15, 7)
  }
  group('安装中央楼阁')
  hall(0, 28.95, 37, 15)
  roof(0, 45.5, 37, 9)
  group('悬挂灯笼与匾额')
  for (const x of [-48, -30, -15, 15, 30, 48]) {
    const y = Math.abs(x) < 20 ? 41 : 38
    pillar(gold, x, y + 2.15, 10, 0.3, 3.5)
    parts.push(['ball', 'EA4027', [x, y, 10], [3, 4, 3]])
    pillar(gold, x, y - 2, 10, 1.38, 0.56)
  }
  box(dark, 0, 41.55, 8.43, 12, 4, 0.63)
  for (const i of [-1, 0, 1]) box(gold, i * 2.75, 41.55, 8.8, 1.5, 2, 0.3)
  return { name: '双塔古城楼', groups }
}

// Restore external window frames and a working door in the saved demonstration.
// The live DeepSeek path accepts the user's reply independently of these samples.
function busDemo() {
  const d = structuredClone(bus)
  const glass = '19465D',
    trim = 'F8DEAE',
    red = 'AF2A20'
  const front = (d.groups[2].parts = []),
    upper = (d.groups[4].parts = [])
  for (const z of [-1, 1]) {
    for (const [level, y] of [
      [front, 17],
      [upper, 30]
    ]) {
      const n = y === 17 ? 7 : 9
      level.push(['box', trim, [-47, y, z * 17.08], [10.5, 9, 0.33], [0, 0, 0], [n, 11.65, 0, 0]])
      level.push(['box', glass, [-47, y, z * 17.38], [9.8, 8, 0.42], [0, 0, 0], [n, 11.65, 0, 0]])
      level.push([
        'box',
        '9ACCD5',
        [-47, y + 2.65, z * 17.62],
        [9.4, 1.98, 0.22],
        [0, 0, 0],
        [n, 11.65, 0, 0]
      ])
      level.push(['box', trim, [-47, y + 1.35, z * 17.7], [9.9, 0.33, 0.2], [0, 0, 0], [n, 11.65, 0, 0]])
      for (const end of [-1, 1]) {
        level.push(['box', glass, [end * 55.42, y, 7.7 * z], [1, 8, 14.9]])
        level.push(['box', '94C9D4', [end * 56, y + 2.65, z * 7.7], [0.25, 2, 14.2]])
      }
    }
    front.push(['box', red, [38, 16, 17.9 * z], [23, 16, 1]])
    front.push(['box', glass, [37, 15, 18.7 * z], [14.5, 15.8, 0.72]])
    for (const x of [30, 37, 44]) front.push(['box', trim, [x, 15, z * 19.1], [0.5, 15.6, 0.4]])
    for (const x of [-38, 38])
      for (let j = 0; j < 6; j++) {
        const a = (Math.PI * j) / 3
        front.push([
          'cyl',
          '4A5256',
          [x + 2.75 * Math.cos(a), 6 + 2.75 * Math.sin(a), z * 21.55],
          [0.85, 0.38, 0.85],
          [90, 0, 0]
        ])
      }
    upper.push(['box', trim, [0, 36.5, z * 17.8], [107, 0.6, 0.85]])
    front.push(['box', '382D26', [56.4, 23, z * 7], [0.5, 2, 13]])
  }
  return d
}
