"""Test the integrated arm page. No paid calls, even on a configured server."""
import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

here=Path(__file__).resolve().parent
shots=here.parent/'outputs'
shots.mkdir(exist_ok=True)
base=os.getenv('LAB_URL','http://127.0.0.1:3000').rstrip('/')
# Inspect intermediate kinematic states deterministically, independent of display FPS.
instrumentation="""
window.probe = (i,f=0) => {
 jump(i);time=f;paused=true;stamp();controls();cell.render()
 return {visible:cell.placed,carried:cell.piece.visible,
    delta:cell.hand.position.distanceTo(cell.piece.position),
    pose:cell.piece.position.toArray(),target:model.parts[i]?.pos}
}
window.completeCycles = () => {
 const phases=new Set(), installed=new Set()
 const play=cell.animate
 cell.animate=(i,f)=>{
  const action=play(i,f)
  phases.add(action.phase)
  if(action.phase===6)installed.add(i)
  return action
 }
 start(0);advance(seconds*model.parts.length);cell.render();cell.animate=play
 return [installed.size,cell.placed,phases.size]
}
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':1440,'height':900})
 errors=[];calls=[]
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.route('**/app.mjs',lambda r:r.fulfill(response=(res:=r.fetch()),body=res.text()+instrumentation))
 t.route('**/status',lambda r:r.fulfill(json={'openai':False,'deepseek':True}))
 t.route('**/deepseek-health',lambda r:r.fulfill(json={'online':True}))
 def model(r):
  data=r.request.post_data_json
  assert data['arm'] and data['provider']=='deepseek' and not data['temporary']
  calls.append(data['text'])
  if data['text']=='无效方案':
   r.fulfill(status=400,body='设计未通过校验')
  else:
   r.fulfill(json={'model':'fixture','design':json.loads((here/'windmill.json').read_text()),'attempts':1})
 t.route('**/plan',model)
 t.goto(base+'/studio/')
 expect(t.locator('#net')).to_contain_text('云端密钥',timeout=18000)
 assert t.url==base+'/' and not t.is_visible('#oneKey')
 def shot(name):
  t.mouse.move(10,20);t.wait_for_timeout(350)
  t.screenshot(path=shots/(name+'.png'))
 shot('arm-home')
 t.fill('#promptBox','设计红屋顶的荷兰风车')
 t.click('#go')
 expect(t.locator('#title')).to_have_text('荷兰风车磨坊')
 assert calls==['设计红屋顶的荷兰风车']
 t.click('#pause')
 for f in [.1,.21,.43,.71,.80]:
  info=t.evaluate('f=>probe(12,f)',f)
  assert info['visible']==(13 if f>=.77 else 12)
  assert info['carried']==(f<.77)
  if .21<=f<=.71: assert info['delta']<1e-6
  if f==.71:assert info['pose']==info['target']
  if f==.43:shot('arm-transit')
 print('One page, no temporary credential, verified pickup and release.')
 t.click('#go')
 assert len(calls)==1
 assert t.evaluate('completeCycles()')==[213,213,9]
 t.click('#finish')
 shot('arm-mill')
 for action,suffix in [('#save','json'),('#download','glb')]:
  with t.expect_download() as download:t.click(action)
  download.value.save_as(shots/('arm-windmill.'+suffix))
 t.click('#more summary')
 with t.expect_download() as download:t.click('#route')
 download.value.save_as(shots/'motions.json')
 steps=json.loads((shots/'motions.json').read_text())['steps']
 assert len(steps)==213 and all(len(s['waypoints'])==8 for s in steps)
 t.fill('#promptBox','无效方案')
 t.click('#go')
 expect(t.locator('#feedback')).to_contain_text('校验')
 assert t.inner_text('#title')=='荷兰风车磨坊'
 t.select_option('#engine','local')
 t.fill('#promptBox','金门大桥')
 t.click('#go')
 assert t.url==base+'/'
 expect(t.locator('#title')).to_have_text('金门大桥')
 assert t.evaluate('completeCycles()')==[5483,5483,9]
 print('Completed all cycles, same-page bridge, retained previous plan on network errors.')
 t.click('#finish');shot('arm-bridge')
 t.set_input_files('#file',shots/'arm-windmill.json')
 expect(t.locator('#title')).to_have_text('荷兰风车磨坊')
 t.click('#reset');t.click('#one')
 expect(t.locator('#pause')).to_contain_text('继续',timeout=16000)
 expect(t.locator('#count')).to_have_text('1 / 213 件')
 t.locator('#density button').last.click()
 expect(t.locator('#meta')).to_contain_text('352')
 t.locator('#quick button').nth(1).click()
 t.evaluate('probe(1170,.49)')
 shot('arm-castle')
 t.set_viewport_size({'width':390,'height':844})
 t.click('#finish');t.evaluate('window.scrollTo(0,0)')
 shot('arm-mobile')
 assert t.evaluate('document.body.scrollWidth<=innerWidth')
 assert not errors,errors
 print('File import, precision, one cycle, export and mobile OK')
 b.close()
