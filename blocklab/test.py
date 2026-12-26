import os
from pathlib import Path
shots=Path(__file__).resolve().parent.parent/'outputs'
shots.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on("pageerror",lambda e:print(e))
 t.route('**/app.mjs',lambda route:route.fulfill(response=(r:=route.fetch()),body=r.text()+'\nwindow.testRun=async k=>{if(examples[k])choose(k);else promptBox.value=k;await go.onclick();for(let i=0;i<12000&&running;i++)step(1/120);cell.render();return msg.textContent}'))
 t.route('**/status',lambda route:route.fulfill(json={'openai':False,'deepseek':False}))
 t.goto(os.getenv('LAB_URL','http://127.0.0.1:3000'))
 t.locator("#choices button").first.wait_for(state="attached",timeout=10000)
 t.select_option('#engine','local')
 for k in t.locator('#choices button').all_text_contents()+["两根六棱柱，横梁，三个圆锥","八棱柱，四棱锥","搭一座灯塔","帮我搭一个城门楼"]:
  result=t.evaluate('k=>testRun(k)',k); print(k,result); assert '位置正常' in result
  if k.startswith("帮我"):assert "13 块" in result; t.screenshot(path=shots/'gate.png')
  if k=='双塔城堡':t.screenshot(path=shots/'castle.png')
 t.route('**/deepseek-health',lambda route:route.fulfill(json={"online":True}))
 t.route('**/plan',lambda route:route.fulfill(json={"model":"fixture","attempts":1,"blocks":[[1,-1,0],[1,1,0],[2,0,0],[9,0,0]]}))
 t.select_option('#engine','deepseek')
 t.locator('#oneKey').wait_for()
 t.fill('#oneKey','dummy-test-token')
 result=t.evaluate("k=>testRun(k)","设计一个双柱尖顶礼堂")
 assert '4 块位置正常' in result and 'fixture' in t.inner_text('#via') and not t.input_value('#oneKey')
 print('DeepSeek mock response',result)
 b.close()
