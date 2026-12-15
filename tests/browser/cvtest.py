"""ไฟล์ CV ของวิทยากร/ผู้จัดเป็นไม่บังคับ และเก็บใน docs กลุ่ม cv พร้อมชื่อเจ้าของ"""
import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL + "?dir=a&dev=desk&role=ORG&view=oNew"); await pg.wait_for_timeout(300)
        for k_ in ["sp", "og"]:
            await pg.click(f'[data-cmd="addRow"][data-arg="{k_}"]')
        await pg.fill("input[name=title]", "อบรม CV ทดสอบ")
        await pg.fill("input[name=startDate]", "2026-12-10"); await pg.fill("input[name=endDate]", "2026-12-11")
        await pg.fill("input[name=hours]", "6"); await pg.fill("input[name=coordEmail]", "coord@test.org")
        await pg.fill("input[name=sp_name_0]", "วิทยากร ก"); await pg.fill("input[name=sp_lic_0]", "1287"); await pg.fill("input[name=sp_c1_0]", "2")
        await pg.fill("input[name=og_name_0]", "ผู้จัด ข"); await pg.fill("input[name=og_lic_0]", "1848"); await pg.fill("input[name=og_c1_0]", "3")
        # ยังไม่แนบ CV ก็ต้องส่งได้ (CV ไม่บังคับ) โดยต้องมีเอกสารหลักอย่างน้อย 1 ไฟล์
        await pg.locator('[data-slot="dtl"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.click("#courseForm button[type=submit]"); await pg.wait_for_timeout(300)
        print("submit without CV ->", await pg.evaluate("S.courses[0].docs.map(d=>d.group).join(',')"))
        # ส่งอีกรายการ พร้อม CV ของวิทยากรและผู้จัด
        await pg.evaluate("(()=>{closeModal(); U.view='oNew'; render()})()"); await pg.wait_for_timeout(200)
        for k_ in ["sp", "og"]:
            await pg.click(f'[data-cmd="addRow"][data-arg="{k_}"]')
        await pg.fill("input[name=title]", "อบรม CV ทดสอบ 2")
        await pg.fill("input[name=startDate]", "2026-12-12"); await pg.fill("input[name=endDate]", "2026-12-12")
        await pg.fill("input[name=hours]", "3"); await pg.fill("input[name=coordEmail]", "coord@test.org")
        await pg.fill("input[name=sp_name_0]", "วิทยากร ก"); await pg.fill("input[name=sp_lic_0]", "1287"); await pg.fill("input[name=sp_c1_0]", "1")
        await pg.fill("input[name=og_name_0]", "ผู้จัด ข"); await pg.fill("input[name=og_lic_0]", "1848"); await pg.fill("input[name=og_c1_0]", "1")
        await pg.locator('[data-slot="dtl"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.locator('[data-slot="cvsp_0"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.locator('[data-slot="cvog_0"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.click("#courseForm button[type=submit]"); await pg.wait_for_timeout(300)
        k = await pg.evaluate("S.courses[0]")
        print("with CV groups:", [d["group"] for d in k["docs"]], "owners:", [d.get("owner") for d in k["docs"] if d["group"] == "cv"])
        print("speaker object has cv field:", await pg.evaluate("'cv' in S.courses[0].speakers[0]"))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
