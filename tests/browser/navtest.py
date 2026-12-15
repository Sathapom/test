import asyncio
from playwright.async_api import async_playwright
URL="file:///home/claude/work/cpd2/docs/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        for role,mid,uid in [("MEMBER","M1",None),("REVIEWER",None,"U1"),("ORG",None,"U4")]:
            pg=await b.new_page(viewport={"width":1366,"height":900}); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            await pg.goto(URL+f"?dir=c&dev=desk&role={role}"); await pg.wait_for_timeout(250)
            links=await pg.evaluate("[...document.querySelectorAll('#nav [data-go]')].map(e=>e.dataset.go)")
            for v in links:
                await pg.goto(URL+f"?dir=c&dev=desk&role={role}"); await pg.wait_for_timeout(150)
                el=pg.locator(f'#nav [data-go="{v}"]').first
                try:
                    await el.click(timeout=2000); await pg.wait_for_timeout(120)
                    cur=await pg.evaluate("U.view")
                    print(role, v, '-> view', cur, 'OK' if cur==v else 'MISMATCH')
                except Exception as e:
                    print(role, v, 'CLICK FAIL', str(e)[:120].replace('\n',' '))
            print(role,'errors:',errs or 'none')
            await pg.close()
        await b.close()
asyncio.run(main())
