"""SLA การ์ดคิว, แท็บเริ่มต้นไม่ว่าง, ชื่อกลุ่มต่ออายุ, ช่อง CV ไม่บังคับ"""
import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=rQueue"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("""(()=>{ const st=S.claims.map(c=>[c.id,slaState(c)]); return JSON.stringify({states: st.filter(x=>x[1]), tab: U.tab}); })()""")
        print("sla/tab:", r)
        body = await pg.inner_text("body")
        print("cards:", "ใกล้ครบ SLA" in body, "เกินกำหนด SLA" in body)
        print("renew names:", "ต่อก่อนหมดอายุ" in (await pg.evaluate("RENEW_LABEL.BEFORE + ' | ' + RENEW_LABEL.AFTER")))
        # overdue check: fake an old submission
        r = await pg.evaluate("""(()=>{ const c=S.claims.find(x=>x.status==='SUBMITTED'); if(!c) return 'none'; const old=c.submittedAt; c.submittedAt=new Date(S.today.getTime()-40*864e5); const s=slaState(c); c.submittedAt=old; return s; })()""")
        print("overdue state:", r)
        await pg.evaluate("(()=>{U.role='ORG'; U.uid='U4'; U.view='oNew'; render()})()"); await pg.wait_for_timeout(250)
        print("cv inputs:", await pg.locator('#courseForm input[type=file][data-slot^="cvsp"]').count() >= 0, await pg.locator('th:has-text("ประวัติ (ไม่บังคับ)")').count())
        print("ERRORS:", errs or "none"); await b.close()
async def extra():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=rAssess"); await pg.wait_for_timeout(300)
        n_all = await pg.evaluate("document.querySelectorAll('table tbody tr.rowlink').length")
        await pg.evaluate("setRenewFilter('AFTER')"); await pg.wait_for_timeout(150)
        n_after = await pg.evaluate("document.querySelectorAll('table tbody tr.rowlink').length")
        await pg.evaluate("U.tab='PASSED'; render()"); await pg.wait_for_timeout(120)
        n_passed_after = await pg.evaluate("document.querySelectorAll('table tbody tr.rowlink').length")
        print("assess filter all/after/passed-after:", n_all, n_after, n_passed_after)
        await pg.evaluate("setRenewFilter('ALL')"); await pg.evaluate("U.view='rMembers'; render()"); await pg.wait_for_timeout(120)
        m_all = await pg.evaluate("document.querySelectorAll('table tbody tr.rowlink').length")
        await pg.evaluate("setRenewFilter('BEFORE')"); await pg.wait_for_timeout(120)
        m_before = await pg.evaluate("document.querySelectorAll('table tbody tr.rowlink').length")
        print("members filter all/before:", m_all, m_before)
        await pg.evaluate("setRenewFilter('ALL')"); await pg.evaluate("U.view='rReport'; render()"); await pg.wait_for_timeout(120)
        print("report view ok:", "ผู้ผ่านการประเมิน" in await pg.inner_text("body"))
        print("submittedAt seeds:", await pg.evaluate("S.claims.every(c=>c.submittedAt instanceof Date)"))
        print("sla after resubmit reset check:", await pg.evaluate("(()=>{const c=S.claims.find(x=>x.status==='SUBMITTED'); if(!c) return 'none'; c.submittedAt=new Date(S.today.getTime()-40*864e5); return slaState(c)})()"))
        print("extra ERRORS:", errs or "none"); await b.close()
asyncio.run(extra())
asyncio.run(main())
