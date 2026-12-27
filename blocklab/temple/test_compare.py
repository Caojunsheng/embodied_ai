"""Exercise the workcell with the two saved plans and make a matched camera contact sheet."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
dest=Path(__file__).resolve().parent
url=os.environ.get('LAB_URL','http://127.0.0.1:3000').rstrip('/')
probe="""
window.readCamera=()=>[...cell.camera.position.toArray(),...cell.camera.quaternion.toArray(),cell.camera.zoom]
window.pauseBuild=()=>{
 start(0)
 advance(seconds*(Math.floor(model.parts.length*.83)+.56))
 paused=true
 stamp()
 controls()
 cell.render()
}
window.completeBuild=()=>{
 const release=new Set(), original=cell.animate
 let worst=0
 cell.animate=(i,t)=>{
   const state=original(i,t)
   if(i<model.parts.length&&t===.71){
     worst=Math.max(worst,cell.piece.position.distanceTo(V(...model.parts[i].pos)))
   }
   if(state.phase===6)release.add(i)
   return state
 }
 start(0)
 advance(seconds*model.parts.length)
 cell.animate=original
 cell.render()
 return [index,release.size,cell.placed,worst]
}
window.shot=(key)=>{
 compareTemple(key);selectView(1);cell.renderer.setPixelRatio(1.6);cell.renderer.setSize(870,730,false)
 cell.draw();cell.render()
 return cell.renderer.domElement.toDataURL()
}
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':1440,'height':940})
 errors=[];calls=[]
 t.on('pageerror',lambda e: errors.append(str(e)))
 t.route('**/app.mjs',lambda r:r.fulfill(response=(res:=r.fetch()),body=res.text()+probe))
 t.route('**/plan',lambda r:(calls.append('plan'),r.abort()))
 t.goto(url+'/?temple=codex')
 expect(t.locator('#title')).to_have_text('祈年殿 · Codex', timeout=16000)
 switch=t.locator('#templeSwitch button')
 camera=t.evaluate('readCamera()')
 for i,n in [(1,5674),(0,1273)]:
  switch.nth(i).click()
  assert camera==t.evaluate('readCamera()')
  done=t.evaluate('completeBuild()')
  print('finished',i,done,flush=True)
  assert done[:3]==[n]*3 and done[3]<1e-6
  t.click('#finish')
  t.mouse.move(10,10)
  t.wait_for_timeout(350)
  t.screenshot(path=dest/('codex.png' if i else 'deepseek.png'))
  assert t.evaluate('readCamera()')==camera
 switch.nth(1).click()
 t.evaluate('pauseBuild()')
 t.wait_for_timeout(300)
 t.screenshot(path=dest/'arm.png')
 t.click('#finish')
 t.locator('#views button').nth(2).click()
 top=t.evaluate('readCamera()')
 switch.nth(1).click()
 assert top==t.evaluate('readCamera()')
 t.locator('#density button').nth(1).click()
 expect(t.locator('#meta')).to_contain_text('5,268')
 t.locator('#quick button').first.click()
 assert not t.is_visible('#templePanel')
 t.click('#templeEntry')
 expect(t.locator('#meta')).to_contain_text('7,306')
 t.set_viewport_size({'width':390,'height':844})
 t.wait_for_timeout(300)
 assert t.evaluate('document.body.scrollWidth<=innerWidth')
 t.screenshot(path='/tmp/temple-mobile.png')
 # Both panels are rendered from the regular arm scene. No camera change between variants.
 t.set_viewport_size({'width':870,'height':730})
 t.add_style_tag(content='body{display:block}main{height:100vh}header,aside,main>*:not(#stage){display:none}')
 t.wait_for_timeout(400)
 panels=[]
 for key in ['deepseek','codex']:
  panels.append(t.evaluate('key=>shot(key)',key))
 assert not errors and not calls,(errors,calls)
 sheet=b.new_page(viewport={'width':1620,'height':826})
 sheet.set_content("""<!doctype html><html lang="zh"><meta charset=utf-8><style>
 *{box-sizing:border-box}body{margin:0;background:#e9f0f2;color:#18373d;font:20px system-ui;display:flex;gap:2px}
 section{width:809px;height:826px;background:radial-gradient(ellipse at 50% 43%,#f9fcfd,#dfebee);display:flex;flex-direction:column}
 header{background:white;display:flex;align-items:center;padding:22px 38px;gap:18px}
 b{font-size:31px}span{margin-left:auto;color:#396362;font-size:21px}
 i{display:inline-block;width:10px;height:31px;border-radius:3px;background:#12776a}
 img{width:100%;min-height:0;flex:1;object-fit:contain}
 footer{background:#fff;padding:17px 38px;font-size:21px;color:#38585c}
 </style><body>
 <section><header><i style="background:#4264c3"></i><b>DeepSeek</b><span>95 条指令　1,273 件</span></header><img><footer>矩形台基　·　椭圆殿身　·　圆锥叠加金色圆盘</footer></section>
 <section><header><i></i><b>Codex</b><span>95 条指令　5,674 件</span></header><img><footer>三层圆台　·　环形门窗　·　逐圈收拢的蓝瓦屋面</footer></section>""")
 sheet.evaluate('imgs=>Promise.all([...document.images].map((el,i)=>{el.src=imgs[i];return el.decode()}))',panels)
 sheet.screenshot(path=dest/'comparison.png')
 b.close()
