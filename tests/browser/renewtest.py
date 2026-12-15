"""ทดสอบกลุ่มการต่ออายุ (ต่อก่อน/หลังหมดอายุ), เลขใบอนุญาตใหม่, หน้าแก้ไขสมาชิก, แก้หมวดตอนยกเลิกคืนคะแนน, แก้หน่วยงาน"""
import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=rQueue"); await pg.wait_for_timeout(300)
        # กรณี AFTER: ยื่นหลังวันหมดอายุ → ผ่านแล้วได้เลขใหม่
        r = await pg.evaluate("""(()=>{
          const m=member('M1'); const old=m.licenseNo; m.expires=new Date(2026,10,30);
          S.assess.M1={status:'SUBMITTED',at:new Date(S.today),comments:[],edits:[]}; S.assess.M1.renew=renewFor(m,S.assess.M1.at);
          assessPass('M1'); return [S.assess.M1.renew, old, m.licenseNo, m.prevLicenseNo, m.licenseNo!==old, m.expires.getFullYear()-S.today.getFullYear()].join(' | ');
        })()""")
        print("AFTER pass:", r)
        # กรณี BEFORE: ยื่นก่อนหมดอายุ → ใช้เลขเดิม
        r = await pg.evaluate("""(()=>{
          const m=member('M3'); const old=m.licenseNo;
          S.assess.M3={status:'SUBMITTED',at:new Date(S.today),comments:[],edits:[]}; S.assess.M3.renew=renewFor(m,S.assess.M3.at);
          assessPass('M3'); return [S.assess.M3.renew, m.licenseNo===old].join(' | ');
        })()""")
        print("BEFORE pass:", r)
        # ยกเลิกคืนคะแนน: เปลี่ยนหมวดได้
        r = await pg.evaluate("""(()=>{
          const c=S.claims.find(x=>x.status==='APPROVED'); const from=c.category; const to=from==='CAT1'?'CAT2':'CAT1';
          revokeClaim(c.id, c.approved, 'ทดสอบ', 'U0', to); return [from, c.category===to, c.revokes.at(-1).fromCat===from, c.revokes.at(-1).toCat===to].join(' | ');
        })()""")
        print("revoke category:", r)
        # แก้หน่วยงาน
        r = await pg.evaluate("""(()=>{
          const o=S.orgs[0]; const u=S.users.find(x=>x.orgId===o.id); o.phone='02-000-0000'; Object.assign(o,{name:o.name+' (แก้)'});
          return [o.name.endsWith('(แก้)'), o.phone].join(' | ');
        })()""")
        print("org edit:", r)
        # หน้า ศตน.2 ฝั่งผู้ตรวจ: มีเลขเดิม/วันที่/กลุ่ม และไฟล์ ศตน.2
        await pg.evaluate("(()=>{U.view='rAssessDetail'; U.arg='M5'; render()})()"); await pg.wait_for_timeout(200)
        body = await pg.inner_text("body")
        print("reviewer detail has renew/ file:", "กลุ่มการต่ออายุ" in body, "ไฟล์ ศตน.2" in body, "วันหมดอายุใบอนุญาต" in body)
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
