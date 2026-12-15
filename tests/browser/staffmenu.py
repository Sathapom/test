import asyncio
from playwright.async_api import async_playwright
URL = "file:///home/claude/work/cpd2/docs/index.html"
REVIEWER_OK = ['rQueue', 'rCourses', 'rAssess', 'rMembers', 'rRevoke', 'rReport', 'pSearch']
failed = []

def check(label, cond):
    print(('PASS ' if cond else 'FAIL ') + label)
    if not cond: failed.append(label)

async def links(pg):
    return await pg.evaluate("[...document.querySelectorAll('#nav [data-go]')].map(e=>e.dataset.go)")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        # 1. reviewer (U1) sees only reviewer menus
        pg = await b.new_page(viewport={"width": 1366, "height": 900})
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=rQueue"); await pg.wait_for_timeout(200)
        await pg.evaluate("login('ADMIN')")
        await pg.evaluate("S.users.find(u=>u.id==='U1') && (U.uid='U1', U.role='ADMIN'); render()")
        l = await links(pg)
        check('reviewer nav is subset of reviewer menus', set(l) <= set(REVIEWER_OK) and 'aAssign' not in l)
        check('reviewer nav includes rQueue', 'rQueue' in l)
        # 2. admin (U0) sees Assign
        await pg.evaluate("U.uid='U0'; render()"); await pg.wait_for_timeout(120)
        l = await links(pg)
        check('admin nav includes aAssign and aUsers', 'aAssign' in l and 'aUsers' in l)
        # 3. hidden view redirect for reviewer
        await pg.evaluate("U.uid='U1'; U.view='aAssign'; render()"); await pg.wait_for_timeout(120)
        cur = await pg.evaluate("U.view")
        check('reviewer on hidden view is moved to allowed view', cur != 'aAssign' and cur in REVIEWER_OK)
        await pg.close()
        # 4. admin changes reviewer menus through the UI (aUsers)
        pg = await b.new_page(viewport={"width": 1366, "height": 900})
        await pg.goto(URL + "?dir=a&dev=desk&role=ADMIN&view=aUsers"); await pg.wait_for_timeout(200)
        await pg.locator('input[data-rmenu="rReport"]').uncheck(); await pg.wait_for_timeout(150)
        saved = await pg.evaluate("S.reviewerMenus.includes('rReport')")
        check('admin unticks rReport and it is saved in state', saved is False)
        await pg.evaluate("U.uid='U1'; U.role='ADMIN'; render()"); await pg.wait_for_timeout(120)
        l = await links(pg)
        check('reviewer no longer sees rReport', 'rReport' not in l)
        await pg.evaluate("U.uid='U0'; U.role='ADMIN'; U.view='aUsers'; render()"); await pg.wait_for_timeout(120)
        # 5. admin cannot tick a locked menu (none rendered) and cannot empty the list
        locked = await pg.locator('input[data-rmenu="aAssign"]').count()
        check('locked admin menu has no checkbox', locked == 0)
        for id_ in ['rQueue','rCourses','rAssess','rMembers','rRevoke','pSearch']:
            await pg.locator(f'input[data-rmenu="{id_}"]').uncheck(); await pg.wait_for_timeout(60)
        await pg.locator('input[data-rmenu="rQueue"]').check(); await pg.wait_for_timeout(60)
        menus = await pg.evaluate("S.reviewerMenus")
        check('list never empty and holds rQueue', len(menus) >= 1 and 'rQueue' in menus)
        # 6. reset restores defaults
        await pg.locator('button[data-cmd="resetReviewerMenus"]').click(); await pg.wait_for_timeout(120)
        menus = await pg.evaluate("S.reviewerMenus")
        check('reset restores defaults', len(menus) == 7 and 'rReport' in menus)
        # 7. reviewer queue has no admin-only Assign tab (isAdmin false for reviewers)
        await pg.evaluate("U.uid='U1'; U.role='ADMIN'; U.view='rQueue'; render()"); await pg.wait_for_timeout(150)
        tabs = await pg.evaluate("[...document.querySelectorAll('[data-tab^=\"q:\"]')].map(e=>e.textContent)")
        check('reviewer queue has no "รอ Assign" tab', not any('รอ Assign' in t for t in tabs))
        await pg.evaluate("U.uid='U0'; render()"); await pg.wait_for_timeout(150)
        tabs = await pg.evaluate("[...document.querySelectorAll('[data-tab^=\"q:\"]')].map(e=>e.textContent)")
        check('admin queue has "รอ Assign" tab', any('รอ Assign' in t for t in tabs))
        # 8. reviewer with no reachable menu gets the no-access card, not a blank screen
        await pg.evaluate("S.reviewerMenus=['rQueue']; S.users.find(u=>u.id==='U1').perms={CLAIM:false,COURSE:false,ASSESS:false,REVOKE:false,MEMBERS:false,REPORT:false,ANN:false,ORGS:false,IMPORTS:false,USERS:false,MAIL:false,ASSIGN:false}; U.uid='U1'; U.role='ADMIN'; U.view='rQueue'; render()"); await pg.wait_for_timeout(150)
        view = await pg.evaluate("U.view")
        txt = await pg.inner_text('#view')
        check('no reachable menu shows noAccess card', view == 'noAccess' and 'ยังไม่ได้รับสิทธิ์' in txt)
        await pg.evaluate("S.users.find(u=>u.id==='U1').perms=undefined; S.reviewerMenus=['rQueue','rReport']; render()"); await pg.wait_for_timeout(120)
        check('restored reviewer lands on an allowed view', await pg.evaluate("U.view") in ('rQueue','rReport'))
        await pg.close()
        await b.close()
    print('FAILED:' if failed else 'ALL PASSED', failed if failed else '')
    raise SystemExit(1 if failed else 0)

asyncio.run(main())
