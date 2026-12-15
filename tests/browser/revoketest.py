import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:300]))
        await pg.goto("file:///home/claude/work/cpd2/docs/index.html?dir=a&dev=desk&role=ADMIN&view=rRevoke"); await pg.wait_for_timeout(300)
        print("approved rows:", await pg.locator("tbody tr.rowlink").count())
        cid = await pg.locator("tbody tr.rowlink").first.locator("td.code").inner_text()
        await pg.click(f'tr.rowlink:has-text("{cid}")'); await pg.wait_for_timeout(150)
        await pg.fill('[data-form=revoke] input[name=pts]',"2"); await pg.fill('[data-form=revoke] input[name=reason]',"ทดสอบ")
        await pg.click('[data-form=revoke] button[type=submit]'); await pg.wait_for_timeout(200)
        print("claim:", await pg.evaluate(f"(()=>{{const c=S.claims.find(x=>x.id==='{cid}'); return [c.approved, c.revokes.length, c.revokes[0].from+'->'+c.revokes[0].to].join(' | ')}})()"))
        await pg.fill('[data-search=qText]', cid); await pg.wait_for_timeout(150)
        print("search still focused:", await pg.evaluate("document.activeElement && document.activeElement.dataset.search"))
        print("ERRORS:", errs or "none"); await b.close()
asyncio.run(main())
