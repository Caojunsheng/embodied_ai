// Offline reproduction of the two blueprints, with no request to a paid model.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { prayerHall } from './hall.mjs'
import { assemble, grip, sample, base, link, elbowPoint, V, times } from '../assembly.mjs'
import { glb, orientation } from '../studio/model.mjs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const dir = new URL('.', import.meta.url)
const ds = JSON.parse(readFileSync(new URL('deepseek.json', dir)))
const records = {}
for (const [key, spec] of Object.entries({ deepseek: ds, codex: prayerHall() })) {
  const commands = spec.groups.flatMap((g) => g.parts)
  assert.equal(commands.length, 95)
  const counts = [1, 2, 3].map((t) => assemble(spec, t).parts.length)
  const model = assemble(spec, 3)
  assert.equal(counts[2], key === 'codex' ? 5674 : 1273)
  let worst = 0
  for (const p of model.parts) {
    const g = grip(p)
    for (const t of times) {
      const state = sample(g, model.clearance, t)
      const wrist = V(0, g.height / 2 + 0.595, 0)
        .applyQuaternion(state.q)
        .add(state.pos)
      const elbow = elbowPoint(wrist)
      assert.ok(
        Math.abs(elbow.distanceTo(base) - link) < 1e-6 && Math.abs(elbow.distanceTo(wrist) - link) < 1e-6
      )
      if (t === 0.71 || t === 0.77) {
        worst = Math.max(worst, state.pos.distanceTo(V(...p.pos)))
        assert.ok(state.rotation.angleTo(orientation(p)) < 1e-6)
      }
    }
  }
  assert.ok(worst < 1e-6)
  const buf = glb(model)
  const { scene } = await new GLTFLoader().parseAsync(buf.buffer, '')
  assert.deepEqual(
    scene.children.map((g) => g.children.length),
    model.groups.map((g) => g.count)
  )
  writeFileSync(new URL(key + '.glb', dir), buf)
  writeFileSync(new URL(key + '-plan.json', dir), JSON.stringify({ ...spec, density: 3 }) + '\n')
  records[key] = {
    commands: commands.length,
    rings: commands.filter((a) => a[0] === 'ring').length,
    counts,
    groups: model.groups.map(({ name, count }) => ({ name, count })),
    joins: model.joins,
    duplicates: model.duplicates,
    worst
  }
  console.log(key, records[key].rings, counts, 'max simulated target error', worst)
}
writeFileSync(new URL('results.json', dir), JSON.stringify(records, null, 2) + '\n')
