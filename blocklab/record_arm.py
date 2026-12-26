"""Render a silent time-lapse of the saved DeepSeek windmill, using the same IK and scene."""
import base64
import os
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

dest=Path(__file__).resolve().parent.parent/'outputs'
dest.mkdir(exist_ok=True)
fps=18
controls="""
window.prepare=()=>{
 cell.renderer.setAnimationLoop(null)
 cell.renderer.setPixelRatio(1)
 quick('荷兰风车')
 cell.renderer.setSize(960,660,false)
 cell.camera.aspect=960/660
 cell.camera.updateProjectionMatrix()
 selectView(0)
}
const film=document.createElement('canvas')
film.width=960;film.height=660
const ctx=film.getContext('2d')
window.captureFrame=([value,fast])=>{
 const n=model.parts.length
 const prev=index+time
 if(value>prev)advance((value-prev)*seconds)
 if(value>=n)jump(n)
 cell.draw();cell.render()
 const bg=ctx.createLinearGradient(0,0,0,660)
 bg.addColorStop(0,'#f4f9fa');bg.addColorStop(1,'#d7e5e7')
 ctx.fillStyle=bg;ctx.fillRect(0,0,960,660)
 ctx.drawImage(cell.renderer.domElement,0,0)
 ctx.fillStyle='#096b60';ctx.font='bold 16px sans-serif';ctx.fillText('BLOCKLAB    /    机械臂逐件搭建',26,38)
 ctx.fillStyle='#17373c';ctx.font='bold 25px sans-serif';ctx.fillText('荷兰风车磨坊',26,76)
 ctx.fillStyle='#ffffffee';ctx.beginPath();ctx.roundRect(100,568,760,72,14);ctx.fill()
 ctx.fillStyle='#17373c';ctx.font='bold 17px sans-serif'
 ctx.fillText(value>=n?'装配完成':(fast?'加速回放    ':'')+msg.textContent,122,600)
 ctx.fillStyle='#096b60';ctx.fillText(cell.placed+' / '+n+' 件',706,600)
 ctx.fillStyle='#d8e6e4';ctx.fillRect(122,616,710,5)
 ctx.fillStyle='#096b60';ctx.fillRect(122,616,710*cell.placed/n,5)
 return film.toDataURL('image/jpeg',.93).split(',')[1]
}
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
 t=b.new_page(viewport={'width':1320,'height':724})
 t.route('**/app.mjs',lambda r:r.fulfill(response=(res:=r.fetch()),body=res.text()+controls))
 t.route('**/status',lambda r:r.fulfill(json={'openai':False,'deepseek':False}))
 t.route('**/deepseek-health',lambda r:r.fulfill(json={'online':False}))
 t.goto(os.getenv('LAB_URL','http://127.0.0.1:3000'))
 t.locator('#quick button').first.wait_for()
 t.wait_for_timeout(500)
 t.evaluate('prepare()')
 proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',str(fps),'-i','-','-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','17','-threads','2','-movflags','+faststart',str(dest/'arm-windmill.mp4')],stdin=subprocess.PIPE)
 last=0
 for to,frames in [(1,40),(103,63),(104,40),(212,67),(213,40)]:
  for j in range(1,frames+1):
   value=last+(to-last)*j/frames
   frame=base64.b64decode(t.evaluate('a=>captureFrame(a)',[value,to-last>1]))
   proc.stdin.write(frame)
  last=to
  print('Rendered through',to,flush=True)
 for _ in range(24):proc.stdin.write(frame)
 proc.stdin.close()
 assert proc.wait()==0
 b.close()
