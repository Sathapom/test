# ทดสอบโหมด API: หน้าเว็บ (ที่ตั้ง CPD_API_URL) ส่ง POST ไปยังเซิร์ฟเวอร์จำลอง
# ต้อง build ก่อน แล้วสร้างสำเนาที่ตั้ง URL: cp docs/index.html /tmp/apitest/ และ echo "window.CPD_API_URL = 'https://api.test/exec';" > /tmp/apitest/config.js
import asyncio, json
from playwright.async_api import async_playwright
URL = "file:///tmp/apitest/index.html"
store = {"json": "", "calls": []}
async def handle(route):
    req = route.request
    body = json.loads(req.post_data or "{}")
    store["calls"].append(body["action"])
    if body["action"] == "loadState": data = store["json"]
    elif body["action"] == "saveState": store["json"] = body["args"][0]; data = {"ok": True, "at": "2026-12-02 14:10", "counts": {}}
    elif body["action"] == "sendNotification": data = {"ok": True}
    else: data = None
    await route.fulfill(status=200, content_type="application/json",
                        headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps({"ok": True, "data": data}))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(viewport={"width": 1366, "height": 900}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.route("https://api.test/exec", handle)
        await pg.goto(URL + "?dir=a&dev=desk"); await pg.wait_for_timeout(800)
        print("boot calls:", store["calls"])
        print("empty sheet seeded:", "saveState" in store["calls"], "stored chars>0:", len(store["json"]) > 0)
        store["calls"].clear()
        await pg.evaluate("S.members[0].name='ทดสอบ API'; pushState()"); await pg.wait_for_timeout(900)
        saved = json.loads(store["json"])
        print("saved name:", saved["members"][0]["name"], "| calls:", store["calls"])
        store["calls"].clear()
        await pg.evaluate("mail('a@example.com','ทดสอบ','เนื้อหา')"); await pg.wait_for_timeout(300)
        print("mail via API:", store["calls"], "| mode label:", await pg.evaluate("S.mails[0].mode"))
        print("sync label:", await pg.inner_text("#syncLbl"))
        print("ERRORS:", errs or "none")
        await b.close()
asyncio.run(main())
