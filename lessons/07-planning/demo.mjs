import assert from 'node:assert/strict'
import {plan, names} from '../../blocklab/plan.mjs'
const good = {blocks:[[1,-1,0],[1,1,0],[2,0,0],[9,0,0]]}
const unsupported = {blocks:[[1,-1,0],[2,0,0]]}
assert.throws(()=>plan(unsupported.blocks),/支撑不足/)
assert.throws(()=>plan([[4,0,0],[0,0,0]]))
assert.throws(()=>plan([[0,6,0]]))
const steps = plan(good.blocks)
assert.deepEqual(steps.map(t=>t.y),[0.5,0.5,1.5,2.5])
console.table(steps.map(({i,x,y,z})=>({block:names[i],x,y,z})))
