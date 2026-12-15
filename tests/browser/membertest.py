import asyncio
from playwright.async_api import async_playwright
URL="file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL+"?dir=a&dev=desk&role=MEMBER&view=mAdd"); await pg.wait_for_timeout(300)
        print("range inputs:", await pg.locator("#fDateTo").count(), "points input:", await pg.locator("#fPoints").count())
        await pg.fill("#fDate","2026-11-10"); await pg.fill("#fDateTo","2026-11-12"); await pg.fill("#fAmount","6")
        print("preview pts:", await pg.inner_text("#pvPts"))
        await pg.fill("#fPoints","99"); await pg.wait_for_timeout(100)
        print("over-cap msg:", "เกิน" in (await pg.inner_text("#pvMsg")))
        await pg.fill("#fPoints","")
        await pg.fill("input[name=title]","ประชุมทดสอบ edit"); await pg.fill("textarea[name=detail]","รายละเอียดเดิม")
        await pg.locator('[data-slot="e0"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.click("#fSubmit"); await pg.wait_for_timeout(250)
        cid = await pg.evaluate("S.claims[0].id"); print("claim:", cid, await pg.evaluate("[S.claims[0].activityEnd.toISOString().slice(0,10), S.claims[0].requested]"))
        # reviewer asks for more info
        await pg.evaluate(f"(()=>{{const c=S.claims.find(x=>x.id==='{cid}'); c.status='NEED_INFO'; c.deadline=new Date(S.today.getTime()+14*864e5); c.comments.push({{by:'reviewer',userId:'U1',at:new Date(S.today),text:'ขอเอกสารเพิ่ม'}}); }})()")
        await pg.evaluate(f"(()=>{{closeModal(); U.view='mList'; U.open='{cid}'; render()}})()"); await pg.wait_for_timeout(200)
        print("member sees council label:", "สภาวิชาชีพสังคมสงเคราะห์" in await pg.inner_text("body"))
        await pg.click(f'[data-cmd="editClaim"][data-arg="{cid}"]'); await pg.wait_for_timeout(250)
        print("edit heading:", "แก้ไขกิจกรรมและส่งใหม่" in await pg.inner_text("body"), "title prefilled:", await pg.input_value("input[name=title]"))
        await pg.fill("input[name=title]","ประชุมทดสอบ แก้ไขแล้ว")
        await pg.locator('[data-slot="o1"]').set_input_files(["/home/claude/work/sample.pdf"]); await pg.wait_for_timeout(200)
        await pg.click("#fSubmit"); await pg.wait_for_timeout(250)
        print("after resubmit:", await pg.evaluate(f"(()=>{{const c=S.claims.find(x=>x.id==='{cid}'); return [c.status,c.title,c.files.length,c.events.at(-1).t].join(' | ')}})()"))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
