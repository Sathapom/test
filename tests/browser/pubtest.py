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
        await pg.goto(URL + "?dir=a&dev=desk&role=PUBLIC"); await pg.wait_for_timeout(250)
        check('public lands on home view', await pg.evaluate("U.view") == 'pHome')
        txt = await pg.inner_text('#view')
        check('home shows 40 and 10 thresholds', '40' in txt and '10' in txt and 'หน่วยคะแนน' in txt)
        check('home lists type section', 'ประเภทกิจกรรม' in txt or 'ประเภทที่ 1' in txt)
        check('public header nav present with org link', await pg.locator('.pubnav a').count() == 6)
        check('public nav has calendar link', await pg.locator('.pubnav a', has_text='ปฏิทินการอบรม').count() == 1)
        check('public nav has news link', await pg.locator('.pubnav a[data-go="pNews"]').count() == 1)
        check('home has a search box', await pg.locator('input[name=q]').count() == 1)
        check('public has no side nav', await pg.evaluate("getComputedStyle(document.querySelector('.nav')).display") == 'none')
        await pg.locator('.pubnav a', has_text='ค้นหากิจกรรม').click(); await pg.wait_for_timeout(120)
        check('search link opens pSearch', await pg.evaluate("U.view") == 'pSearch')
        await pg.close()
        pg = await b.new_page(viewport={"width": 1280, "height": 860})
        await pg.goto(URL + "?dir=a&dev=desk"); await pg.wait_for_timeout(250)
        await pg.evaluate("U.role=null; render()"); await pg.wait_for_timeout(120)
        check('login card has three tabs', await pg.locator('.login-card [data-tab^="lg:"]').count() == 3)
        await pg.locator('.login-card [data-tab="lg:staff"]').click(); await pg.wait_for_timeout(120)
        check('staff tab shows user dropdown with sub-status', await pg.locator('#loginStaff option').count() >= 4)
        await pg.locator('.login-card [data-login="ADMIN"]').click(); await pg.wait_for_timeout(120)
        check('staff login lands on an app page', await pg.evaluate("U.role") == 'ADMIN' and await pg.evaluate("U.view") in ('aAssign','rQueue'))
        await pg.close()
        await b.close()
    print('FAILED:' if failed else 'ALL PASSED', failed if failed else '')
    raise SystemExit(1 if failed else 0)
asyncio.run(main())
