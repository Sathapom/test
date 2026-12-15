import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=ADMIN&view=aAssign"); await pg.wait_for_timeout(300)
        print("claim rows:", await pg.locator("[data-pick]").count())
        await pg.click('[data-tab="a:ASSESS"]'); await pg.wait_for_timeout(150)
        print("assess rows:", await pg.locator("[data-pick]").count())
        await pg.click('[data-pick="S-M3"]'); await pg.click('[data-form=bulkAssign] button[type=submit]'); await pg.wait_for_timeout(200)
        print("M3 assignee:", await pg.evaluate("S.assess.M3.assigneeId"))
        await pg.click('[data-tab="a:CLAIM"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-cmd="memberHist"][data-arg="M1"]'); await pg.wait_for_timeout(150)
        print("history modal rows:", await pg.locator("#modal tbody tr").count())
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
