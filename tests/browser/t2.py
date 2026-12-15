import asyncio, sys
from playwright.async_api import async_playwright
URL="file:///home/claude/work/cpd2/docs/index.html"
PLAN=[
 ("MEMBER","mDash",None),("MEMBER","mAdd",None),("MEMBER","mList",None),("MEMBER","mAssess",None),("MEMBER","pSearch",None),
 ("ORG","oDash",None),("ORG","oCourses",None),("ORG","oNew",None),
 ("REVIEWER","rQueue",None),("REVIEWER","rClaim","A-008"),("REVIEWER","rCourses",None),("REVIEWER","rCourse","K1"),
 ("REVIEWER","rAssess",None),("REVIEWER","rAssessDetail","M1"),("REVIEWER","rMembers",None),("REVIEWER","rMember","M1"),("REVIEWER","rReport",None),
 ("ADMIN","aAssign",None),("ADMIN","aOrgs",None),("ADMIN","aUsers",None),("ADMIN","aAnn",None),("ADMIN","aMail",None),
]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--allow-file-access-from-files"])
        errs=[]
        pg=await b.new_page(viewport={"width":1366,"height":900})
        pg.on("pageerror",lambda e: errs.append("PAGEERR "+str(e)))
        pg.on("console",lambda m: errs.append("CONSOLE "+m.text) if m.type=="error" and "ERR_" not in m.text and "fonts" not in m.text else None)
        for role,view,arg in PLAN:
            await pg.goto(URL+f"?dir=a&dev=desk&role={role}&view=rQueue")
            await pg.wait_for_timeout(120)
            try:
                if arg:
                    await pg.evaluate(f"go('{view}','{arg}')")
                else:
                    await pg.evaluate(f"go('{view}')")
            except Exception as ex:
                errs.append(f"NAV {role} {view}: {str(ex)[:160]}")
                continue
            await pg.wait_for_timeout(120)
            txt=await pg.inner_text("#view")
            ok = len(txt)>40
            print(("OK " if ok else "EMPTY ")+role+" "+view+" len="+str(len(txt)))
            await pg.screenshot(path=f"v_{role}_{view}.png",full_page=True)
        print("ERRORS:",errs or "none")
        await b.close()
asyncio.run(main())
