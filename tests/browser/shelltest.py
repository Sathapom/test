import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
failed = []
def check(label, cond):
    print(('PASS ' if cond else 'FAIL ') + label)
    if not cond: failed.append(label)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1280, "height": 860})
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=aAssign"); await pg.wait_for_timeout(250)
        w = await pg.evaluate("document.querySelector('.nav').getBoundingClientRect().width")
        check('desktop nav is 252px wide', abs(w - 252) < 1)
        check('bell is in topbar on app pages', await pg.locator('#topbar .bell').count() == 1)
        check('brand logo is an embedded image', (await pg.locator('#nav img.logo').get_attribute('src') or '').startswith('data:image/png'))
        await pg.close()
        pg = await b.new_page(viewport={"width": 390, "height": 844})
        await pg.goto(URL + "?dir=a&dev=mob&role=ADMIN&view=aAssign"); await pg.wait_for_timeout(250)
        nav_n = await pg.evaluate("document.querySelectorAll('#nav [data-go]').length")
        tab_n = await pg.evaluate("document.querySelectorAll('#tabbar [data-go]').length")
        check('mobile tab bar lists every staff menu (not cut at 5)', tab_n == nav_n and nav_n > 5)
        sw = await pg.evaluate("getComputedStyle(document.getElementById('tabbar')).overflowX")
        check('mobile tab bar scrolls horizontally', sw in ('auto', 'scroll'))
        await pg.close()
        await b.close()
    print('FAILED:' if failed else 'ALL PASSED', failed if failed else '')
    raise SystemExit(1 if failed else 0)
asyncio.run(main())
