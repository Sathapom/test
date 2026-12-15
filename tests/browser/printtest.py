import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=MEMBER&view=mAssess"); await pg.wait_for_timeout(300)
        await pg.evaluate("window.print=()=>{window.__printed=(window.__printed||0)+1}")
        await pg.evaluate("CMDS.printAssess(U.mid)"); await pg.wait_for_timeout(100)
        txt = await pg.inner_text("#printArea")
        print("printed:", await pg.evaluate("window.__printed"), "has part2:", "ส่วนที่ 2" in txt, "rows:", txt.count("ข้อ") )
        await pg.evaluate("CMDS.form()"); await pg.wait_for_timeout(150)
        print("modal preview:", await pg.locator(".ศตน2-preview .ศตน2").count())
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
