import os
from pathlib import Path
shots=Path(__file__).resolve().parent.parent/'outputs'
shots.mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':865})
 p.on('pageerror',lambda err:print(err))
 p.route('**/deepseek-health',lambda route:route.fulfill(json={'online':False}))
 p.route('**/status',lambda route:route.fulfill(json={'openai':False,'deepseek':False}))
 p.goto(os.getenv('LAB_URL','http://127.0.0.1:3000')+'/')
 p.locator('#quick button').first.wait_for()
 p.select_option('#engine','deepseek')
 p.fill('#promptBox','搭一座有双塔的古代城楼')
 p.locator('#net').filter(has_text='当前云端无法连接').wait_for(timeout=10000)
 assert p.is_disabled('#go')
 p.screenshot(path=shots/'deepseek.png')
 p.click('#more summary')
 p.click('#paste')
 p.fill('#copyArea','{"blocks":[[1,-1,0],[1,1,0],[2,0,0]]}')
 p.select_option('#speed','4')
 p.click('#importPlan')
 p.locator('#msg').filter(has_text='3 块位置正常').wait_for(timeout=45000)
 print('import OK')
 p.get_by_text('七轴机械臂实验室').click()
 p.locator('#run:enabled').wait_for()
 print(p.title())
 b.close()
