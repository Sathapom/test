"""ทดสอบรอบ v25: ช่องติดต่อ ศตน.2 แก้ได้ตลอด · ไม่มีช่องลงชื่อเจ้าหน้าที่ · ลายเซ็นนายกฯ ในหนังสือรับรอง ·
รายงานการนำเข้าหน่วยคะแนน · บันทึกรายการที่เปลี่ยนเมื่อส่งใหม่ · รูปแบบเลขใบอนุญาตเป็นตัวเลข"""
import asyncio
from playwright.async_api import async_playwright
BASE = "file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        ok = []
        def check(name, cond):
            ok.append(bool(cond)); print(("PASS " if cond else "FAIL ") + name)
        await pg.goto(BASE + "?dir=a&dev=desk&role=MEMBER&view=mAssess&mid=M2"); await pg.wait_for_timeout(300)
        await pg.evaluate("S.assess.M2.status = 'PASSED'; render()"); await pg.wait_for_timeout(200)
        check("contact fields editable after PASSED", await pg.locator('input[name=phone]').is_enabled() and await pg.locator('input[name=orgName]').is_enabled())
        check("save button shown after PASSED", await pg.locator('button:has-text("บันทึกข้อมูลส่วนที่ 1")').count() == 1)
        html = await pg.evaluate("ศตน2Html('M2')")
        check("ศตน.2 has no เจ้าหน้าที่ตรวจสอบ signature", "เจ้าหน้าที่ตรวจสอบ" not in html)
        check("ศตน.2 keeps member signature", "ผู้ขอประเมิน" in html)
        check("license number is digits only", await pg.evaluate("/^\\d{4}$/.test(newLicenseNo())"))
        check("act row shows category and points separately", await pg.locator('.act-row .pts .cat-tag').count() >= 1)
        # หนังสือรับรอง: ลายเซ็นนายกสภาฯ
        await pg.evaluate("window.print = () => {}; CMDS.printCourse('K2')"); await pg.wait_for_timeout(100)
        cert = await pg.evaluate("document.getElementById('printArea').innerHTML")
        check("certificate has council president signature", "นายกสภาวิชาชีพสังคมสงเคราะห์" in cert and "ลงชื่อ" in cert)
        # รายงานการนำเข้าหน่วยคะแนนของหน่วยงาน
        await pg.goto(BASE + "?dir=a&dev=desk&role=ORG&view=oReport"); await pg.wait_for_timeout(300)
        check("org report has import report card", await pg.locator('text=รายงานการนำเข้าหน่วยคะแนน').count() >= 1)
        # บันทึกรายการที่เปลี่ยนเมื่อส่งใหม่
        r = await pg.evaluate("""(()=>{ const c=S.claims[0]; const b={title:c.title,category:c.category,activityDate:c.activityDate,hours:c.hours,requested:c.requested};
          c.title = c.title + ' (แก้)'; return claimChanges(b, c, [{name:'x'}]).join(' | '); })()""")
        check("changes list includes title and new file", "ชื่อกิจกรรม" in r and "แนบเอกสารเพิ่ม 1 ไฟล์" in r)
        check("demo import record present for O2", await pg.evaluate("S.imports.some(i => i.id === 'IMP-2026-001' && i.orgId === 'O2')"))
        check("no page errors", not errs)
        print("ERRORS:", errs or "none")
        await b.close()
        print("ALL PASSED" if all(ok) else f"{ok.count(False)} FAILED")
asyncio.run(main())
