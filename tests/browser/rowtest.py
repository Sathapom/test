import asyncio
from playwright.async_api import async_playwright
URL="file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.goto(URL+"?dir=c&dev=desk&role=MEMBER&view=mList"); await pg.wait_for_timeout(200)
        await pg.locator('[data-cmd="editClaim"][data-arg="A-008"]').first.click(); await pg.wait_for_timeout(150)
        print("member open A-008 (ขอเอกสารเพิ่ม) -> view:", await pg.evaluate("U.view"))
        await pg.goto(URL+"?dir=c&dev=desk&role=MEMBER&view=mAssess"); await pg.wait_for_timeout(200)
        print("member assess buttons:", await pg.evaluate("[...document.querySelectorAll('#view button')].map(b=>b.textContent.trim().slice(0,30)).join(' | ')"))
        await pg.goto(URL+"?dir=c&dev=desk&role=REVIEWER&view=rQueue"); await pg.wait_for_timeout(200)
        n=await pg.locator('[data-cmd="openClaim"]').count(); print("reviewer queue rows:", n)
        await pg.locator('[data-cmd="openClaim"]').first.click(); await pg.wait_for_timeout(150)
        print("reviewer view after row click:", await pg.evaluate("U.view+' '+U.arg"))
        await pg.goto(URL+"?dir=c&dev=desk&role=REVIEWER&view=rAssess"); await pg.wait_for_timeout(200)
        n=await pg.locator('[data-cmd="openAssess"]').count(); print("assess rows:", n)
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
