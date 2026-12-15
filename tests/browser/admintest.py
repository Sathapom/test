import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=ADMIN&view=aUsers"); await pg.wait_for_timeout(300)
        await pg.evaluate("CMDS.perm('U2')"); await pg.wait_for_timeout(100)
        await pg.uncheck('[data-form=perms] input[name=perm_REVOKE]'); await pg.uncheck('[data-form=perms] input[name=perm_CLAIM]')
        await pg.click('[data-form=perms] button[type=submit]'); await pg.wait_for_timeout(150)
        print("U2 perms:", await pg.evaluate("JSON.stringify(userById('U2').perms)"))
        await pg.evaluate("login('REVIEWER')"); await pg.wait_for_timeout(100)
        await pg.evaluate("U.uid='U2'; U.role='ADMIN'; render()"); await pg.wait_for_timeout(100)
        print("U2 nav has revoke:", await pg.locator('#nav a[data-go="rRevoke"]').count(), "queue:", await pg.locator('#nav a[data-go="rQueue"]').count())
        print("go blocked:", await pg.evaluate("(()=>{U.view='x'; go('rRevoke'); return U.view})()"))
        await pg.evaluate("U.uid='U0'; U.role='ADMIN'; go('aOrgs')"); await pg.wait_for_timeout(100)
        await pg.fill('[data-form=addOrg] input[name=username]',"newagency"); await pg.fill('[data-form=addOrg] input[name=password]',"secret1")
        await pg.fill('[data-form=addOrg] input[name=name]',"หน่วยงานทดสอบ"); await pg.fill('[data-form=addOrg] input[name=email]',"ag@test.org"); await pg.fill('[data-form=addOrg] input[name=contact]',"ผู้ประสาน ก")
        await pg.click('[data-form=addOrg] button[type=submit]'); await pg.wait_for_timeout(150)
        print("org added:", await pg.evaluate("S.orgs.some(o=>o.name==='หน่วยงานทดสอบ')"), "user:", await pg.evaluate("S.users.some(u=>u.username==='newagency')"))
        await pg.evaluate("go('aImports')"); await pg.wait_for_timeout(100)
        print("import rows:", await pg.locator("tbody tr").count())
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
