import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e.stack)[:400]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=MEMBER&view=mAdd"); await pg.wait_for_timeout(300)
        await pg.evaluate("""(()=>{const c=S.claims.find(x=>x.id==='A-011'); c.status='APPROVED'; c.approved=50; c.assigneeId='U1'; U.mid='M2'; go('mAdd');})()""")
        await pg.wait_for_timeout(200)
        print("waived:", await pg.evaluate("intakeStatus('M2').waived"), "closed:", await pg.evaluate("intakeStatus('M2').closed"))
        print("shows shortcut:", "ได้รับยกเว้นตามข้อ 2.2" in await pg.inner_text("body"))
        await pg.evaluate("go('mAssess')"); await pg.wait_for_timeout(150)
        print("can apply:", await pg.evaluate("evalMember('M2').canApply"), "| gate ok:", "ผ่านเกณฑ์" in await pg.inner_text("body"))
        # reviewer edit course smoke
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=REVIEWER&view=rCourse"); await pg.wait_for_timeout(200)
        await pg.evaluate("U.uid='U1'; go('rCourseEdit','K1')"); await pg.wait_for_timeout(150)
        print("edit form:", await pg.locator('form[data-form=editCourse]').count(), "prefilled speakers:", await pg.locator('input[name^=sp_name_]').count())
        await pg.fill('input[name=title]', "อบรม แก้ไขโดยผู้ตรวจ")
        await pg.click('form[data-form=editCourse] button[type=submit]'); await pg.wait_for_timeout(200)
        print("edited:", await pg.evaluate("S.courses.find(c=>c.id==='K1').title"), "| log:", await pg.evaluate("S.courses.find(c=>c.id==='K1').editLog.length"))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
