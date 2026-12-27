import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { generate } from '../provider.mjs'
import { assemble, grip, sample, V, times } from '../assembly.mjs'
import { orientation, glb } from '../studio/model.mjs'
import { inspect } from './inspect.mjs'
import { standardHall } from './brief.mjs'
import { lower } from './tools.mjs'
import { prayerHall } from '../temple/hall.mjs'
const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const saved = read('examples.json')
delete process.env.DEEPSEEK_API_KEY
delete process.env.DEEPSEEK_MODEL
const options = {
  provider: 'deepseek',
  temporary: 'dummy-test-token',
  arm: true,
  review: true,
  density: 3
}
function fake(replies) {
  let i = 0
  return async (url, init) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions')
    assert(!init.body.includes(options.temporary))
    const messages = JSON.parse(init.body).messages
    if (i > 1) assert.match(messages.at(-1).content, /检测|不能装配|请严格按/)
    const reply = replies[i++]
    if (reply == null) return new Response('', { status: 402 })
    return Response.json({ choices: [{ message: { content: reply } }] })
  }
}
for (const [key, text] of [
  ['hall', '搭建一个北京天坛'],
  ['pearl', '搭建东方明珠'],
  ['bridge', '搭建一座精细的金门大桥，两座橘红色主塔和悬索，深灰桥面带车道线']
]) {
  const replies = read(key + '-run.json'),
    events = []
  const result = await generate({ ...options, text }, fake(replies), (e) => events.push(e.stage))
  assert.deepEqual(result, saved[key])
  assert(events.includes('根据三视图返修'))
  const chosen = result.report.rounds[result.report.selected - 1]
  assert.equal(chosen.score, Math.max(...result.report.rounds.map((r) => r.score ?? 0)))
  assert.equal(chosen.detached, 0)
  for (const density of [1, 2, 3]) {
    const model = assemble(result.design, density)
    if (density !== 3) continue
    assert.equal(
      glb(model).readUInt32LE?.(0) ?? new DataView(glb(model).buffer).getUint32(0, true),
      0x46546c67
    )
    for (const p of model.parts) {
      const g = grip(p)
      for (const t of times) {
        const pose = sample(g, model.clearance, t)
        assert(Number.isFinite(pose.pos.length()))
        if (t === 0.71 || t === 0.77) {
          assert(pose.pos.distanceTo(V(...p.pos)) < 1e-6)
          assert(pose.rotation.angleTo(orientation(p)) < 1e-6)
        }
      }
    }
    console.log(key, chosen.score, model.parts.length, 'release poses OK')
  }
}
const [old, reference] = [read('../temple/deepseek.json'), prayerHall()].map((s) =>
  inspect(assemble(s, 3), null, true)
)
assert.deepEqual([old, reference], read('baseline.json'))
const hall = saved.hall.report
const winner = hall.rounds[hall.selected - 1]
assert(winner.score > old.score && winner.comparison.outline.every((x) => x >= 90))
assert(standardHall('搭建一个北京天坛'))
assert(!standardHall('天坛，改成紫色四层屋顶'))
const [goal, first, second] = read('hall-run.json')
const bad = JSON.stringify(read('../temple/deepseek.json'))
const fallback = await generate({ ...options, text: '祈年殿' }, fake([goal, '{}', second, bad, null]))
assert.equal(fallback.report.selected, 2)
assert.match(fallback.report.notice, /返修中断/)
assert.equal(fallback.report.rounds[0].score, undefined)
assert(!JSON.stringify(fallback).includes(options.temporary))
const once = await generate({ ...options, text: '祈年殿' }, fake([goal, first]))
assert(once.report.notice)
await assert.rejects(
  generate({ ...options, text: '天坛' }, fake([goal, '{}', '{}', '{}', '{}'])),
  /未生成可装配/
)
const fixture = (parts) => ({ name: '自由设计', groups: [{ name: '主体', parts }] })
const box = fixture([['box', 'FF0033', [0, 2, 0], [6, 4, 6]]])
box.groups.push({ name: '埋入内部的装饰', parts: [['box', 'FFFFFF', [0, 2, 0], [1, 1, 1]]] })
assert(inspect(assemble(box), hall.target).hidden.includes('埋入内部的装饰'))
assert.throws(() => lower(fixture([['lathe', '123456', [0, 0, 0], [10, 10, 1, 999999]]])))
for (const cmd of [
  ['facade', '739EC0', [0, 0, 0], [18, 8, 6, 3]],
  ['gallery', 'EC5324', [0, 0, 0], [18, 12, 32]],
  ['lathe', '456789', [0, 0, 0], [20, 10, 0, 10]],
  ['cable', '118822', [0, 0, 0], [90, 30, 18, 64, 0.64]]
]) {
  assert(assemble(lower(fixture([cmd]))).parts.length > 5)
}
console.log('Replay, reference, network fallback, invalid drafts, hidden geometry and limits OK')
