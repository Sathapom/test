import asyncio, zipfile, io
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}, accept_downloads=True); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=ADMIN&view=rReport"); await pg.wait_for_timeout(300)
        print("filter present:", await pg.locator("#rRenew").count())
        await pg.select_option("#rRenew","BEFORE"); await pg.click('[data-cmd="applyRange"]'); await pg.wait_for_timeout(150)
        async with pg.expect_download() as d:
            await pg.click('[data-cmd="exportXlsx"]')
        dl = await d.value; path = await dl.path()
        z = zipfile.ZipFile(path); print("zip ok:", z.testzip() is None, z.namelist())
        print("sheet has rows:", z.read('xl/worksheets/sheet1.xml').decode('utf-8').count('<row '))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
