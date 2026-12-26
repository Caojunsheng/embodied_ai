import assert from 'node:assert/strict'
import { samples } from './samples.mjs'
import { V, base, elbowPoint, link, assemble, grip, sample, times, motionPlan } from './assembly.mjs'
import { orientation } from './studio/model.mjs'
import { generate } from './provider.mjs'
import windmill from './windmill.json' with { type: 'json' }

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' versus ' + b)
let total = 0
for (const kit of Object.values(samples)) {
  let previous = 0
  for (const density of [1, 2, 3]) {
    const model = assemble(kit({ density }), density)
    assert.ok(model.parts.length > previous)
    previous = model.parts.length
    assert.equal(
      model.parts.length,
      model.groups.reduce((sum, g) => sum + g.count, 0)
    )
    for (const p of model.parts) {
      const g = grip(p)
      near(g.origin.y - g.height * 0.5, 0.07)
      assert.ok(Math.max(...p.dim) <= 2.2)
      for (const t of [...times, 0.42, 0.63]) {
        const s = sample(g, model.clearance, t)
        const wrist = V(0, g.height / 2 + 0.595, 0)
          .applyQuaternion(s.q)
          .add(s.pos)
        const elbow = elbowPoint(wrist)
        near(elbow.distanceTo(base), link)
        near(elbow.distanceTo(wrist), link)
        assert.equal(s.placed, t >= 0.77)
        if (t === 0.21) {
          near(s.pos.distanceTo(g.origin), 0)
          assert.equal(s.attached, true)
          near(s.closed, 1)
        }
        if (t === 0.71 || t === 0.77) {
          near(s.pos.distanceTo(V(...p.pos)), 0)
          near(s.rotation.angleTo(orientation(p)), 0)
        }
      }
      total++
    }
    console.log(model.name, density, model.parts.length)
  }
}
const draft = assemble(windmill, 2)
assert.equal(draft.duplicates, 18)
assert.equal(draft.joins, 3)
assert.equal(motionPlan(draft).steps.length, draft.parts.length)
const test = (parts) => ({ name: 't', groups: [{ name: 'p', parts }] })
const b = ['box', 'CCAA99', [0, 5, 0], [10, 1, 2]]
assert.throws(() => assemble(test([[...b, [0, 0, 0], [999, 1, 0, 0]]])))
assert.throws(() => assemble(test([['ring', 'FFFFFF', [0, 5, 0], [1, 1, 1], [20, 50000000, 1]]])))
assert.throws(() => assemble(test([['grid', 'FFFFFF', [0, 1, 0], [1, 2, 1], [256, 1, 256, 3]]])))
assert.throws(() => assemble(test([['xx', 'FFFFFF', [0, 1, 0], [1, 2, 1]]])))
assert.throws(() => assemble(test([['box', 'FFFFFF', [0, -800, 0], [1, 2, 1]]])))
const empty = test([])
delete process.env.DEEPSEEK_API_KEY
let attempts = 0
const reply = await generate(
  { provider: 'deepseek', temporary: 'dummy-test-token', text: '任意建筑', arm: true, density: 2 },
  async (url, init) => {
    const input = JSON.parse(init.body)
    assert.match(input.messages[0].content, /机械臂/)
    assert.ok(!init.body.includes('dummy-test-token'))
    return Response.json({
      choices: [{ message: { content: JSON.stringify(attempts++ ? windmill : empty) } }]
    })
  }
)
assert.equal(attempts, 2)
assert.equal(reply.count, draft.parts.length)
console.log('Validated', total, 'pick and place paths, all stages, gripper alignment and repair')

// Every GLB normal must have unit length. Protect the curved seam of the arch.
const { shapes } = await import('./studio/model.mjs')
for (const geometry of Object.values(shapes)) {
  const a = geometry.attributes.normal
  for (let i = 0; i < a.count; i++) near(Math.hypot(a.getX(i), a.getY(i), a.getZ(i)), 1)
}
