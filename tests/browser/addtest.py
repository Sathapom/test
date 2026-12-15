import asyncio
from playwright.async_api import async_playwright
URL="file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL+"?dir=a&dev=desk&role=MEMBER&view=mAdd"); await pg.wait_for_timeout(250)
        print("type options:", await pg.locator("#fType option").count(), "items:", await pg.locator("#fCode option").count())
        await pg.select_option("#fType","2"); await pg.wait_for_timeout(100)
        print("type2 first item:", await pg.locator("#fCode option").first.inner_text())
        await pg.select_option("#fType","1"); await pg.wait_for_timeout(100)
        await pg.select_option("#fCode","1.1.1"); await pg.wait_for_timeout(100)
        print("evidence slots for 1.1.1:", await pg.locator('[data-slot^="e"]').count())
        await pg.fill("input[name=title]","ประชุมวิชาการทดสอบ"); await pg.fill("textarea[name=detail]","สถานที่: ห้องประชุม ก")
        await pg.fill("#fDate","2026-11-10"); await pg.fill("#fAmount","6")
        await pg.set_input_files('[data-slot="e0"]', ["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.set_input_files('[data-slot="o1"]', ["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.click("#fSubmit"); await pg.wait_for_timeout(250)
        print("modal:", (await pg.inner_text("#modal"))[:40].replace("\n"," "))
        print("last claim:", await pg.evaluate("(()=>{const c=S.claims[0]; return [c.id,c.itemCode,c.detail,c.files.length].join(' | ')})()"))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
