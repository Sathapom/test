"""ส่ง ศตน.2 กลับแก้ไข: คงวันที่ยื่นครั้งแรก เก็บประวัติการส่งซ้ำ, Excel รายชื่อสมาชิกตามตัวกรอง"""
import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL + "?dir=a&dev=desk&role=MEMBER&view=mAssess&mid=M1"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("""(()=>{
          U.mid='M4'; const a=S.assess.M4; const first=a.at.getTime(); a.status='NEED_INFO';
          FORMS.assessFix({msg:{value:'แนบเอกสารแล้ว'}});
          return [a.at.getTime()===first, a.status, (a.resubmits||[]).length].join(' | ');
        })()""")
        print("resubmit keeps first date | status | resubmits:", r)
        r = await pg.evaluate("""(()=>{ U.rRenew='BEFORE'; const n=S.members.filter(m=>renewMatch(m.id)).length; U.rRenew='ALL'; return n+' of '+S.members.length; })()""")
        print("export filter count:", r)
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
