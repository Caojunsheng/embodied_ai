import assert from 'node:assert/strict'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { compile } from './studio/design.mjs'
import { goldenGate, lighthouse, recognize } from './studio/kits.mjs'
import { glb } from './studio/model.mjs'
import { plan, local } from './plan.mjs'
import { generate } from './provider.mjs'

for (const kit of [goldenGate, lighthouse]) {
  for (const paint of ['orange', 'blue', 'white'])
    for (const scene of [true, false]) {
      let count = 0
      for (const density of [1, 2, 3]) {
        const { parts, groups } = compile(kit({ paint, density, scene }))
        assert.ok(parts.length > count)
        assert.equal(
          parts.length,
          groups.reduce((n, g) => n + g.count, 0)
        )
        count = parts.length
      }
    }
}
assert.equal(recognize('帮我搭金门大桥').kit, 'bridge')
assert.equal(recognize('蓝色的灯塔').paint, 'blue')
assert.equal(recognize('house'), null)
const bridge = compile(goldenGate({ density: 3 }))
assert.equal(bridge.parts.length, 8037)
const buf = glb(bridge)
const { scene } = await new GLTFLoader().parseAsync(buf.buffer, '')
assert.deepEqual(
  scene.children.map((g) => g.children.length),
  bridge.groups.map((g) => g.count)
)
for (const [i, mesh] of scene.children.flatMap((g) => g.children).entries()) {
  assert.ok(mesh.isMesh)
  assert.deepEqual(mesh.position.toArray(), bridge.parts[i].pos)
  assert.deepEqual(mesh.scale.toArray(), bridge.parts[i].dim)
  assert.equal(mesh.material.color.getHexString().toUpperCase(), bridge.parts[i].color)
  assert.ok(Math.abs(mesh.quaternion.length() - 1) < 1e-6)
}
const make = (parts) => ({ name: 'test', groups: [{ name: 'group', parts }] })
const cmd = ['box', 'abcdef', [0, 10, 0], [4, 3, 4], [0, 0, 90]]
const design = make([
  [...cmd, [8, 10, 0, 0]],
  ['rod', '357add', [0, 1, 0], [3, 5, 0], 0.4]
])
const sample = compile(design)
assert.deepEqual(sample.parts[7].pos, [70, 10, 0])
assert.equal(sample.parts[8].dim[1], 5)
assert.ok(Math.abs(sample.parts[0].extent[0] - 1.5) < 1e-6)
for (const bad of [
  [[...cmd, [2, 123, 0, 0]]],
  [[...cmd, [257, 0, 0, 0]]],
  [['box', 'ffffff', [0, 1.6, 0], [4, 3, 4], [0, 0, 90]]],
  [['rod', 'ffeecc', [2, 2, 2], [2, 2, 2], 1]],
  [['sphere', 'eeeeee', [2, 2, 2], [1, 1, 1]]],
  [['box', 'eeeeee', [2, 2, 2], [1, 1, -1]]],
  Array(47).fill([...cmd, [256, 0, 0, 0]])
])
  assert.throws(() => compile(make(bad)))
delete process.env.DEEPSEEK_API_KEY
const data = {
  provider: 'deepseek',
  temporary: 'dummy-test-token',
  text: '一排彩色方块',
  precision: true
}
let calls = 0
const result = await generate(data, async (url, init) => {
  const payload = JSON.parse(init.body)
  assert.ok(payload.messages[0].content.includes('rod'))
  assert.ok(!init.body.includes(data.temporary))
  return Response.json({
    choices: [{ message: { content: JSON.stringify(calls++ ? design : make([])) } }]
  })
})
assert.equal(result.attempts, 2)
assert.deepEqual(result.design, design)
assert.equal(plan(local('七层塔')).at(-1).y, 6.5)
assert.equal(
  plan([
    [0, 5, -4],
    [0, -5, 4],
    [2, 4, 4]
  ]).length,
  3
)
for (const bad of [
  [[0, 6, 0]],
  [[0, 0, -5]],
  [[2, -5, 2]],
  Array(8).fill([0, 0, 0]),
  Array(97).fill([0, 0, 0])
])
  assert.throws(() => plan(bad))
console.log('36 kit configurations, 8037 GLB nodes, bounds, array expansion, API repair, grid limits OK')
