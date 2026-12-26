// All positions are measured from the bottom of the plinth. No imported scenery.
function builder(name) {
  const spec = { name, groups: [] }
  let list,
    seed = 92
  const group = (name) => {
    list = []
    spec.groups.push({ name, parts: list })
  }
  const add = (kind, c, x, y, z, w, h, d, rotation = [0, 0, 0]) =>
    list.push([kind, c, [x, y, z], [w, h, d], rotation])
  const box = (...a) => add('box', ...a),
    cyl = (...a) => add('cyl', ...a)
  const rod = (c, x, y, z, u, v, w, r) => list.push(['rod', c, [x, y, z], [u, v, w], r])
  const between = (c, x, y, z, u, v, w, t, d = t) => {
    const dx = u - x,
      dy = v - y,
      dz = w - z
    if (Math.abs(dz) < 1e-6)
      box(c, (x + u) / 2, (y + v) / 2, z, Math.hypot(dx, dy), t, d, [
        0,
        0,
        (Math.atan2(dy, dx) * 180) / Math.PI
      ])
    else rod(c, x, y, z, u, v, w, t)
  }
  const rng = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const pick = (arr) => arr[Math.floor(rng() * arr.length)]
  return { spec, group, box, cyl, rod, between, add, rng, pick }
}
const both = [-1, 1]
const cream = 'FFF0CF',
  gold = 'F1A937',
  stone = 'D6C5A7',
  iron = '33404B',
  slate = '233444'
const orange = ['C03319', 'E84B20', 'FF7137', '8D231B']
const blue = ['1557A2', '198AD0', '64CFFF', '133253']
const white = ['C9C9BA', 'FFF5D9', 'FFFDEA', '6E8395']
const palettes = { orange, blue, white }
export function goldenGate({ density = 2, paint = 'orange', scene = true } = {}) {
  const { spec, group, box, cyl, rod, between, rng, pick } = builder('金门大桥')
  const [red, bright, edge, deep] = palettes[paint] || orange
  const full = density >= 2,
    micro = density === 3
  const W = 106,
    T = 52
  group('海湾底座')
  box('182F3B', 0, 0.65, 0, 220, 1.3, 58)
  box('B58849', 0, 1.435, 0, 219.6, 0.27, 57.6)
  box('104B61', 0, 1.92, 0, 219.4, 0.7, 57.4)
  const nx = micro ? 80 : full ? 55 : 22,
    nz = micro ? 16 : full ? 11 : 6,
    dx = 219 / nx,
    dz = 57 / nz
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = (i - (nx - 1) / 2) * dx,
        z = (j - (nz - 1) / 2) * dz
      const shades =
        Math.abs(x) > 90
          ? ['3BB8BE', '42B8BF', '29A6B3']
          : Math.abs(z) < 6
            ? ['176F87', '1A8191', '197D94']
            : ['1589A2', '168FA5', '1A95AA', '1A90A9', '218EA6']
      box(pick(shades), x, 2.4 + rng() * 0.04, z, dx - 0.025, 0.35, dz - 0.025)
    }
  for (let i = 0; i < (full ? 155 : 52); i++) {
    const x = rng() * 179 - 89,
      z = (rng() * 19 + 7) * pick(both)
    if (Math.abs(Math.abs(x) - T) < 6 && Math.abs(z) < 12) continue
    box(pick(['7DDADA', '4AB8C6', '8AD9DE']), x, 2.62, z, 1 + rng() * 2.6, 0.055, 0.1 + rng() * 0.11)
  }
  group('岸基与桥墩')
  for (const sign of both) {
    const x = sign * T
    for (const side of both) {
      const u = sign * 101
      for (let n = 0; n < 5; n++) {
        const h = 8.8 - n * 1.8
        box(
          pick(['D7AF78', 'C3935C', 'B68353']),
          u + sign * n * 0.55,
          2.58 + h / 2,
          side * (5.25 + n * 5.05),
          16 - n * 1.3,
          h,
          5.1
        )
        box(
          pick(['819454', '879959', 'A0AC63']),
          u + sign * n * 0.55,
          2.7 + h,
          side * (5.25 + n * 5.05),
          16 - n * 1.3,
          0.35,
          5.12
        )
      }
      for (let n = 0; n < 18; n++) {
        const sz = 1.5 + rng() * 3.2
        box(
          pick(['B28A66', 'A47855', 'C7A16F', 'AD997C']),
          sign * (92 + rng() * 3.2),
          2.53 + sz / 2,
          side * (1.5 + n * 1.34),
          sz,
          sz,
          sz,
          [0, rng() * 44, 0]
        )
      }
      if (scene)
        for (let n = 0; n < 7; n++) {
          const i = 1 + Math.floor(rng() * 3),
            h = 8.8 - i * 1.8,
            px = sign * (97 + rng() * 10),
            pz = side * (4.3 + i * 5.05 + rng() * 2)
          cyl('60442A', px, 3.2 + h, pz, 0.28, 1, 0.28)
          const c = pick(['214C45', '417257', '355F46'])
          box(c, px, 4.35 + h, pz, 1.1, 2 + rng() * 1.2, 1.15)
        }
    }
    box('A59988', x, 3.1, 0, 9, 1.35, 17)
    box(stone, x, 3.99, 0, 8.2, 0.48, 16.2)
    box('ACA08F', x, 4.65, 0, 6.8, 0.91, 15.2)
    box(cream, x, 5.24, 0, 7.35, 0.32, 15.75)
    for (const side of both) {
      const z = side * 5.22
      box('A89D90', x, 6, z, 4.7, 1.3, 4.56)
      box(stone, x, 6.74, z, 4.98, 0.38, 4.75)
      for (const t of both) box('807B72', x + 2.22 * t, 5.91, z, 0.22, 1.25, 4.52)
    }
    for (const a of [80, 99]) {
      const col = sign * a
      box('BCA98C', col, 3.24, 0, 5.1, 1.4, 12)
      for (const side of both) box('D7C4A4', col, 7.6, side * 3.4, 3.2, 7.5, 2.85)
      box('B3A187', col, 11.3, 0, 4.6, 0.8, 11.3)
    }
    box('B7AC93', sign * 100, 8, 0, 14, 9.2, 8.5)
  }
  group('双塔钢架')
  for (const sign of both) {
    const x = sign * T
    for (const side of both) {
      const z = side * 5.22
      for (let n = 0; n < 10; n++) {
        const w = 3.45 - 0.115 * n,
          d = 2.32 - 0.075 * n,
          y = 6.95 + 3.5 * n
        box(n % 2 ? red : bright, x, y + 1.75, z, w, 3.48, d)
        for (const a of both) {
          box(bright, x + a * w * 0.43, y + 1.75, z, w * 0.18, 3.51, d + 0.29)
          if (full)
            for (const b of both)
              box(edge, x + a * w * 0.49, y + 1.75, z + b * d * 0.46, 0.095, 3.51, 0.18)
          if (full) box(deep, x + a * (w / 2 + 0.008), y + 1.75, z, 0.03, 3.15, 0.19)
        }
        box(red, x, y + 0.09, z, w + 0.14, 0.17, d + 0.38)
      }
      box(red, x, 42.13, z, 2.62, 0.4, 1.95)
      box(bright, x, 42.6, z, 2.18, 0.58, 1.69)
      for (const a of both) box(edge, x + a * 0.88, 42.94, z, 0.24, 0.45, 1.65)
      cyl(iron, x, 43.1, z, 0.33, 0.54, 0.33)
      cyl('FFDB82', x, 43.49, z, 0.3, 0.3, 0.3)
    }
    for (const [idx, y] of [11.65, 21.1, 27.2, 32.5, 36.9, 40.54].entries()) {
      const w = idx ? 1.65 : 2.5
      box(red, x, y, 0, w, 1.02, 9.55)
      for (const a of both) {
        box(bright, x, y + a * 0.47, 0, w + 0.28, 0.2, 9.56)
        box(deep, x, y - 0.84, a * 3.82, w, 0.74, 1.42)
        box(red, x, y - 1.22, a * 4.06, w, 0.36, 0.9)
      }
      if (full)
        for (let k = -6; k <= 6; k++)
          for (const a of both) box(bright, x + a * (w / 2 + 0.02), y, k * 0.62, 0.1, 0.9, 0.095)
    }
  }
  group('桥下加劲桁架')
  const count = micro ? 144 : full ? 96 : 48,
    step = (2 * W) / count
  for (let k = 0; k < count; k++) {
    const x = -W + (k + 0.5) * step
    box(deep, x, 11.78, 0, 0.23, 0.3, 8.55)
    for (let side of both) {
      const z = side * 4.22
      for (let y of [11.75, 13.54]) box(red, x, y, z, step, 0.25, 0.27)
      box(bright, x - step / 2, 12.65, z, 0.18, 1.86, 0.26)
      between(bright, x - step / 2, 11.82, z, x + step / 2, 13.5, z, 0.185, 0.19)
      between(red, x - step / 2, 13.5, z, x + step / 2, 11.82, z, 0.17, 0.12)
      if (micro)
        for (const y of [11.85, 13.45]) box(edge, x - step / 2, y, z + side * 0.14, 0.32, 0.23, 0.085)
    }
    if (full) rod(red, x - step / 2, 11.85, -4.16, x + step / 2, 11.85, 4.16, 0.16)
  }
  group('六车道桥面')
  const bays = 53
  for (let n = 0; n < bays; n++) {
    const x = -104 + n * 4
    box(iron, x, 13.83, 0, 3.99, 0.36, 8.6)
    box(gold, x, 14.03, 0, 3.98, 0.04, 0.11)
    for (let side of both) {
      box('C8B299', x, 14.06, side * 3.96, 3.99, 0.15, 0.58)
      box(cream, x, 14.03, side * 3.55, 3.99, 0.04, 0.063)
      for (let k = 1; k < 3; k++) box(cream, x, 14.03, side * k * 1.17, 1.64, 0.045, 0.066)
      for (const a of [0, 1]) box(bright, x, 14.35 + a * 0.3, side * 4.24, 4, 0.104, 0.13)
      for (let k = 0; k < (micro ? 5 : full ? 3 : 1); k++)
        box(red, x - 1.96 + k * (4 / (micro ? 5 : 3)), 14.36, side * 4.24, 0.093, 0.74, 0.14)
      if (n % 3 === 1) {
        const z = side * 3.83
        cyl('6A5650', x, 15.13, z, 0.11, 2.16, 0.11)
        rod(iron, x, 16.18, z, x, 16.43, z - side * 0.76, 0.09)
        box(cream, x, 16.39, z - side * 0.67, 0.21, 0.13, 0.42)
      }
    }
  }
  group('悬索与吊杆')
  const cable = (x) => {
    const a = Math.abs(x)
    return a < T ? 17.15 + 24.8 * (a / T) ** 2 : 41.95 - 26.86 * ((a - T) / (W - T)) ** 0.86
  }
  const segments = micro ? 240 : full ? 160 : 80
  for (let side of both) {
    const z = side * 4.99
    for (const [start, end, n] of [
      [-W, -T, segments / 4],
      [-T, T, segments / 2],
      [T, W, segments / 4]
    ]) {
      const pitch = (end - start) / n
      for (let k = 0; k < n; k++) {
        const x = start + k * pitch,
          u = x + pitch,
          y = cable(x)
        rod(bright, x, y, z, u, cable(u), z, 0.52)
        if (k === 0 || Math.abs(x) > W - 2 || Math.abs(Math.abs(x) - T) < 1.9) continue
        if (k % 2 === 0) {
          const l = 14.03
          cyl(red, x, (y + l) / 2, z, 0.118, y - l, 0.118)
          cyl(deep, x, y, z, 0.29, 0.5, 0.29)
          box(red, x, l, z * 0.923, 0.23, 0.25, 0.96)
          if (full) rod(bright, x, l, z, x, 12.66, side * 4.26, 0.115)
          if (micro) cyl(edge, x, 14.6, z, 0.21, 0.62, 0.21)
        }
      }
    }
  }
  group('锚座与交通细节')
  for (let side of both)
    for (let a of both) {
      box('AD9D81', a * 102, 13.68, side * 5.4, 7.8, 3.65, 2.15)
      box(stone, a * 102, 15.58, side * 5.4, 7.85, 0.25, 2.23)
      box(red, a * 103.9, 15.91, side * 5, 1.9, 0.5, 0.84)
    }
  if (scene) {
    for (let i = 0; i < 30; i++) {
      const x = -101 + 6.9 * i + rng() * 2,
        side = pick(both)
      const z = side * (0.58 + 1.16 * (i % 3)),
        color = pick(['E8E7CC', 'E6E1D5', 'F4AE26', '458C9A', 'F7DAB3', 'D84C2A', '4781BD'])
      box(color, x, 14.35, z, 1.79, 0.43, 0.82)
      box('213D4B', x, 14.69, z, 0.99, 0.27, 0.77)
      box(color, x, 14.85, z, 0.76, 0.09, 0.76)
      if (full)
        for (const sign of both)
          for (const b of both) box('242C30', x + 0.55 * sign, 14.17, z + b * 0.39, 0.34, 0.31, 0.11)
    }
    for (const [x, z, s] of [
      [-24, 16, 1],
      [24, -18, 0.76],
      [68, 17, 0.58]
    ]) {
      box(cream, x, 2.95, z, 7 * s, 0.78, 2.18 * s)
      box('0E4D66', x, 3.32, z, 6.98 * s, 0.24, 2.2 * s)
      cyl(cream, x, 3.35 + 4 * s, z, 0.15, 8 * s, 0.15)
      for (let k = 0; k < 12; k++) {
        const n = (12 - k) / 12
        box('FFF5D8', x - 1.32 * s * n - 0.21, 3.85 + k * 0.58 * s, z, 2.6 * s * n, 0.6 * s, 0.19)
        if (k < 9)
          box(
            k < 2 ? gold : cream,
            x + 1.21 * s * n + 0.23,
            3.85 + k * 0.58 * s,
            z,
            2.33 * s * n,
            0.6 * s,
            0.17
          )
      }
      for (const a of both)
        rod('AEF2E5', x - 3 * s, 2.65, z + a * s, x - 8 * s, 2.65, z + a * 2.18 * s, 0.08)
    }
  }
  return spec
}

export function lighthouse({ paint = 'orange', density = 2, scene = true } = {}) {
  const { spec, group, box, cyl, rod, add, rng, pick } = builder('海湾灯塔')
  const [red, bright, edge, deep] = palettes[paint] || orange
  group('海水底座')
  cyl(slate, 0, 1, 0, 60, 2, 60)
  cyl('1196AB', 0, 2.3, 0, 59.6, 0.75, 59.6)
  for (let k = 0; k < 96; k++) {
    const a = rng() * 6.283,
      r = 18 + rng() * 10
    box(
      pick(['5DC7C5', 'B1E6D5']),
      r * Math.cos(a),
      2.712,
      r * Math.sin(a),
      rng() * 1.8 + 0.25,
      0.09,
      0.13
    )
  }
  group('礁石岛')
  for (let j = 0; j < 3; j++) {
    const n = 48 - 8 * j,
      r = 17 - j * 2.3
    cyl('998370', 0, 3.65 + j * 1.8, 0, r * 2, 2.2, r * 2)
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n
      box(
        pick(['877565', 'C4A882', 'DCC197', '9B8D82']),
        r * Math.cos(a),
        3.7 + j * 1.8,
        r * Math.sin(a),
        3,
        2 + rng(),
        3.5,
        [0, (i * 360) / n, 0]
      )
    }
  }
  cyl('86A568', 0, 8.48, 0, 25, 0.76, 25)
  group('环形塔身')
  const n = density === 1 ? 16 : density === 3 ? 40 : 28
  for (let k = 0; k < 24; k++) {
    const r = 6 - k * 0.084
    for (let j = 0; j < n; j++) {
      const a = ((j + (k % 2) * 0.5) * 2 * Math.PI) / n
      let c = k % 10 >= 5 ? red : 'F2E3C8'
      if (k % 6 < 2 && j % Math.floor(n / 4) === 0) c = slate
      box(
        c,
        Math.sin(a) * r,
        9.57 + 1.44 * k,
        Math.cos(a) * r,
        2 * r * Math.tan(Math.PI / n) + 0.015,
        1.424,
        1.02,
        [0, (a * 180) / Math.PI, 0]
      )
    }
  }
  group('瞭望台')
  cyl(deep, 0, 43.6, 0, 11.2, 0.7, 11.2)
  cyl(slate, 0, 44.1, 0, 13, 0.5, 13)
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16,
      b = ((j + 1) * Math.PI) / 16
    cyl(slate, 6 * Math.cos(a), 45.38, 6 * Math.sin(a), 0.18, 2.18, 0.18)
    for (const y of [45.25, 46.4])
      rod(iron, 6 * Math.cos(a), y, 6 * Math.sin(a), 6 * Math.cos(b), y, 6 * Math.sin(b), 0.17)
  }
  group('灯室与圆顶')
  cyl(bright, 0, 45, 0, 8, 1.5, 8)
  cyl('FFCB66', 0, 48, 0, 6.8, 4.6, 6.8)
  for (let j = 0; j < 12; j++)
    cyl(slate, 3.6 * Math.cos((j * Math.PI) / 6), 48, 3.6 * Math.sin((j * Math.PI) / 6), 0.33, 4.8, 0.33)
  cyl(deep, 0, 50.55, 0, 9.65, 0.72, 9.65)
  add('cone', red, 0, 52.85, 0, 10, 4, 10)
  cyl(iron, 0, 55.6, 0, 0.33, 3.2, 0.33)
  add('ball', gold, 0, 57.25, 0, 1.28, 1.28, 1.28)
  group('门廊与松林')
  box('423F3A', 0, 11.35, 6.23, 3.2, 5, 1.04)
  box(gold, 1, 11, 6.8, 0.35, 0.35, 0.24)
  for (let j = 0; j < 4; j++) box(stone, 0, 9.21 - j * 0.13, 7.65 + j * 0.85, 4.98, 0.8 - j * 0.13, 1)
  if (scene)
    for (let j = 0; j < 11; j++) {
      const a = 0.64 + j * 0.49,
        x = 10.1 * Math.sin(a),
        z = 10.1 * Math.cos(a)
      cyl('594130', x, 9.7, z, 0.46, 2.1, 0.46)
      for (let k = 0; k < 3; k++)
        add(
          'cone',
          pick(['326B4C', '2E5541', '458855']),
          x,
          11 + k * 1.42,
          z,
          3 - k * 0.5,
          4,
          3 - k * 0.5
        )
    }
  return spec
}

export function recognize(text) {
  const kit = /金门|金門|golden\s*gate|悬索桥|吊桥/i.test(text)
    ? 'bridge'
    : /灯塔|燈塔|lighthouse/i.test(text)
      ? 'light'
      : null
  if (!kit) return null
  return {
    kit,
    paint: /蓝色|蓝白|海蓝/.test(text) ? 'blue' : /白色|象牙白/.test(text) ? 'white' : 'orange',
    density: /简洁|简约|简单/.test(text) ? 1 : /标准/.test(text) ? 2 : 3,
    scene: !/不要车|无车|不要点缀|不要装饰|去掉装饰/.test(text)
  }
}
