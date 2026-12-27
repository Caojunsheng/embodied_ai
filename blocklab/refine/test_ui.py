"""Replay saved drafts in the regular workcell without calling any provider."""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright, expect

dest = Path(__file__).resolve().parent
url = os.environ.get('LAB_URL', 'http://127.0.0.1:3000').rstrip('/')
examples = json.loads((dest/'examples.json').read_text())
probe = """
window.runAll=()=>{
 const released=new Set(),fn=cell.animate
 cell.animate=(i,f)=>{const action=fn(i,f);if(action.phase===6)released.add(i);return action}
 start(0);advance(model.parts.length*seconds);cell.animate=fn
 return [released.size,index,cell.placed]
}
window.shot=key=>{
 compareTemple(key);selectView(1);cell.renderer.setPixelRatio(1.5);cell.renderer.setSize(870,730,false)
 cell.draw();cell.render();return cell.renderer.domElement.toDataURL()
}
"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
    t=b.new_page(viewport={'width':1440,'height':945})
    errors=[]
    calls=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.route('**/app.mjs',lambda r:r.fulfill(response=(res:=r.fetch()),body=res.text()+probe))
    t.route('**/deepseek-health',lambda r:r.fulfill(json={'online':True}))
    t.route('**/status',lambda r:r.fulfill(json={'deepseek':True,'openai':False}))
    def request(r):
        calls.append(r.request.post_data_json['review'])
        r.fulfill(content_type='application/x-ndjson',body='{"stage":"返修"}\n'+json.dumps({'result':examples['hall']})+'\n')
    t.route('**/plan',request)
    t.goto(url+'/?temple=refined')
    expect(t.locator('#grade')).to_contain_text('92',timeout=16000)
    for key,n in [('hall',7306),('bridge',2523)]:
        if key=='bridge':
            t.click('#bridgeReview')
        t.mouse.move(0,0)
        t.wait_for_timeout(500)
        t.screenshot(path=dest/(key+'.png'))
        assert t.evaluate('runAll()')==[n]*3
        print(key,n,'releases OK',flush=True)
    assert not calls
    t.fill('#promptBox','搭建一个北京天坛')
    t.click('#go')
    expect(t.locator('#grade')).to_contain_text('92',timeout=16000)
    t.click('#reviewDetails summary')
    expect(t.locator('#reviewBody')).to_contain_text('已选用')
    t.click('#go')
    t.click('#finish')
    assert calls==[True]
    t.set_viewport_size({'width':390,'height':844})
    assert t.evaluate('document.body.scrollWidth<=innerWidth')
    t.set_viewport_size({'width':870,'height':730})
    t.add_style_tag(content='body{display:block}main{height:100vh}header,aside,main>*:not(#stage){display:none}')
    t.wait_for_timeout(500)
    panels=[t.evaluate('key=>shot(key)',k) for k in ['deepseek','refined','codex']]
    assert not errors,errors
    sheet=b.new_page(viewport={'width':1804,'height':590})
    sheet.set_content("""<!doctype html><meta charset=utf-8><style>
    body{margin:0;background:#cbdedd;display:flex;gap:2px;color:#12383a;font:24px system-ui}
    section{width:600px;background:radial-gradient(ellipse,#fff,#dfebee)}
    header{padding:24px;background:white;font-weight:700;border-top:6px solid #92b0bb}
    section:nth-child(2) header{border-color:#00806e;color:#007565}
    span{float:right;font-weight:400;color:#446464}img{width:100%}
    </style><body>
    <section><header>DeepSeek 旧版<span>1,273 件</span></header><img></section>
    <section><header>DeepSeek 自动精修<span>7,306 件</span></header><img></section>
    <section><header>Codex 参考样例<span>5,674 件</span></header><img></section>""")
    sheet.evaluate('imgs=>Promise.all([...document.images].map((el,i)=>{el.src=imgs[i];return el.decode()}))',panels)
    sheet.screenshot(path=dest/'comparison.png')
    b.close()
