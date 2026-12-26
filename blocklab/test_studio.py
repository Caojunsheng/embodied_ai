"""Run against a local test server with Chromium and Python Playwright."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

shots = Path(__file__).resolve().parent.parent / 'outputs'
shots.mkdir(exist_ok=True)
base = os.getenv('LAB_URL', 'http://127.0.0.1:3000').rstrip('/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/status', lambda r: r.fulfill(json={'openai': False, 'deepseek': False}))
    page.goto(base + '/')
    page.locator('#choices button').first.wait_for()
    page.fill('#promptBox', '帮我组装一个精细的金门大桥')
    page.click('#go')
    expect(page.locator('#meta')).to_contain_text('8,037', timeout=15000)
    def shot(name):
        expect(page.locator('#fail')).to_be_hidden()
        page.mouse.move(15, 18)
        page.wait_for_timeout(450)
        page.screenshot(path=shots / (name + '.png'))
    def set_range(sel, value):
        page.eval_on_selector(sel, '(el,n)=>{el.value=n;el.dispatchEvent(new Event("input"))}', value)
    shot('golden-gate')
    page.get_by_text('特写', exact=True).click()
    shot('tower')
    page.locator('#stage').click(position={'x':487, 'y':400})  # left leg of the near tower
    expect(page.locator('#info')).to_be_visible()
    page.locator('#info button').click()
    page.locator('#groups button').nth(3).click()
    expect(page.locator('#count')).to_contain_text('2,304 / 2,304')
    page.click('#all')
    set_range('#split', 65)
    shot('disassembled')
    set_range('#split', 0)
    set_range('#seek', 4300)
    page.click('#next')
    expect(page.locator('#count')).to_contain_text('4,301 / 8,037')
    page.select_option('#speed', '0')
    page.click('#play')
    page.wait_for_timeout(3000)
    page.click('#play')
    assert int(page.input_value('#seek')) > 4301
    page.click('#end')
    print('Picker, group filtering, exploded view, kinematic placement OK')
    for selector, suffix in [('#save','json'),('#download','glb')]:
        with page.expect_download() as download:
            page.click(selector)
        download.value.save_as(shots / ('golden-gate.'+suffix))
    page.locator('#density button').first.click()
    expect(page.locator('#meta')).to_contain_text('2,710')
    page.locator('#kits button').nth(1).click()
    page.locator('#density button').last.click()
    expect(page.locator('#meta')).to_contain_text('1,348')
    shot('lighthouse')
    page.set_input_files('#file', shots / 'golden-gate.json')
    expect(page.locator('#meta')).to_contain_text('8,037')
    print('Downloads, density, second kit, JSON round trip OK')
    def mock(route):
        d = route.request.post_data_json
        assert d['precision'] and d['text'] == '设计拱廊'
        design = {'name':'柱廊','groups':[{'name':'石柱','parts':[['cyl','C03F24',[0,10,0],[3,20,3],[0,0,0],[6,6,0,0]]]}]}
        route.fulfill(json={'model':'fixture','attempts':1,'design':design})
    page.route('**/plan', mock)
    page.select_option('#engine', 'deepseek')
    page.fill('#prompt', '设计拱廊')
    page.fill('#key', 'dummy-test-token')
    page.click('#generate')
    expect(page.locator('#title')).to_have_text('柱廊')
    expect(page.locator('#meta')).to_contain_text('6 件')
    assert not page.input_value('#key')
    page.locator('#kits button').first.click()
    page.set_viewport_size({'width':390,'height':844})
    shot('bridge-mobile')
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    assert not errors, errors
    print('Mock API, mobile layout OK')
    browser.close()
