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
        pg = await b.new_page(viewport={"width": 1280, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL + "?dir=a&dev=desk&role=MEMBER&mid=M1"); await pg.wait_for_timeout(250)
        check('cycle has 5 steps', await pg.locator('.sp').count() == 5)
        check('exactly one current step', await pg.locator('.sp.now').count() == 1)
        check('two category meters', await pg.locator('.mt').count() == 2)
        check('each meter has a minimum marker', await pg.locator('.mt .mk').count() == 2)
        check('ศตน.2 button is present on dashboard', await pg.locator('button[data-go="mAssess"]').count() >= 1)
        check('application-window status shown', 'เปิดขอประเมินแล้ว' in await pg.inner_text('#view') or 'ยังไม่เปิดขอประเมิน' in await pg.inner_text('#view'))
        check('no page errors', not errs)
        await pg.close()
        await b.close()
    print('FAILED:' if failed else 'ALL PASSED', failed if failed else '')
    raise SystemExit(1 if failed else 0)
asyncio.run(main())
