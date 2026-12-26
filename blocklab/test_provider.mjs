import assert from 'node:assert/strict'
import {generate,reachable} from './provider.mjs'
delete process.env.DEEPSEEK_API_KEY
const data={provider:'deepseek',temporary:'dummy-test-token',text:'建一座有两个门柱的尖顶礼堂'}
const good=[[1,-1,0],[1,1,0],[2,0,0],[9,0,0]]
let calls=0
const response=blocks=>Response.json({choices:[{message:{content:JSON.stringify({blocks})}}]})
const res=await generate(data,async (url,init)=>{
 assert.equal(url,'https://api.deepseek.com/chat/completions')
 assert.equal(init.headers.Authorization,'Bearer '+data.temporary)
 const input=JSON.parse(init.body)
 assert.equal(input.response_format.type,'json_object')
 assert.equal(input.messages[1].content,data.text)
 assert.ok(!init.body.includes(data.temporary))
 return response(calls++?good:[[1,-1,0],[2,0,0]])
})
assert.deepEqual(res.blocks,good)
assert.equal(calls,2)
await assert.rejects(generate(data,async()=>response([[1,6,0]])),/校验/)
for(const status of [401,402,403,429])await assert.rejects(generate(data,async()=>new Response(data.temporary,{status})),e=>!e.message.includes(data.temporary))
assert.equal(await reachable(async()=>new Response('',{status:401})),true)
assert.equal(await reachable(async()=>{throw Error()}),false)
console.log('DeepSeek protocol fixture: validation, repair, network and error handling OK')
