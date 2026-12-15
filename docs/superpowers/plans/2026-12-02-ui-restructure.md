# ปรับโครงสร้างหน้าจอตามดีไซน์ต้นแบบ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (Native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เปลี่ยนเปลือกและจัดโครงหน้าหลักของระบบการศึกษาต่อเนื่องให้ตรงกับดีไซน์ต้นแบบ โดยรวมผู้ตรวจเป็นสถานะย่อยของเจ้าหน้าที่สภาฯ และให้ผู้ดูแลระบบปรับเมนูของผู้ตรวจได้ คงฟังก์ชันหลักเดิมทั้งหมด

**Architecture:** ระบบยังเป็นไฟล์เดียวที่ `build.mjs` รวมจาก `src/js/*.js` และ `src/css/app.css` ตรรกะบทบาทและเมนูแยกเป็นฟังก์ชันบริสุทธิ์ใน `src/js/01-roles.js` เพื่อทดสอบด้วย Node โดยไม่ต้องใช้ DOM ส่วนการแสดงผลแก้ใน `10-ui.js` และ view ที่เกี่ยวข้อง สีและธีม A/B/C เดิมคงไว้ ธีม A เป็นค่าเริ่มต้น

**Tech Stack:** JavaScript แบบ vanilla (browser), CSS, Node 22 สำหรับ `node:test`/`vm`, Playwright (Python) สำหรับ browser tests, `build.mjs` สำหรับรวมไฟล์

**Spec:** `docs/superpowers/specs/2026-12-02-ui-restructure-design.md`

## Global Constraints

- สีและตัวแปรธีม A/B/C เดิมใน `src/css/app.css` คงไว้ ธีม A เป็นค่าเริ่มต้น ห้ามใช้ #1C3D74 เป็นสีตายตัว
- ฟอนต์ IBM Plex Sans Thai และ Material Symbols Rounded (ผ่าน Google Fonts ใน `src/index.template.html`)
- ฟังก์ชันหลักต้องทำงานเหมือนเดิม: คิวพิจารณา, ศตน.2, นำเข้าคะแนน, รายงาน CSV/xlsx, ยกเลิกคืนคะแนน, Assign งาน, ค้นหา, seedDemo
- ห้ามลบหรือเปลี่ยนชื่อ `API_ACTIONS` และ action ใน `Code.gs` (`loadState`, `saveState`, `uploadEvidence`, `sendNotification`)
- ห้ามแก้ `src/rules/` และรูปแบบข้อมูลในชีต ยกเว้นฟิลด์ `subRole` และ `reviewerMenus` ที่เพิ่มในข้อ 1 และ 2
- ใช้ `node build.mjs` รวมไฟล์ทุกครั้งหลังแก้ `src/`
- ไม่ commit หรือ push จนกว่าผู้ใช้จะสั่ง

## Review Focus

1. ผู้ดูแลระบบยกเลิกทุกเมนูของผู้ตรวจ → ผู้ตรวจต้องเห็นอย่างน้อยคิวพิจารณา (ห้ามบันทึกรายการว่าง)
2. ข้อมูลเดิมที่ยังเป็น `role: 'REVIEWER'` ในชีต → ต้องเข้าสู่ระบบเป็นผู้ตรวจได้ทันทีโดยไม่ต้องย้ายข้อมูล
3. ผู้ตรวจที่กำลังเปิดหน้าที่ถูกซ่อน → ระบบต้องพาไปหน้าแรกที่ได้รับอนุญาต ไม่ค้างหน้าว่าง
4. รีเซ็ตข้อมูลตัวอย่าง → ค่าเมนูของผู้ตรวจต้องกลับเป็นค่าเริ่มต้น
5. เมนูมากกว่า 5 รายการบนมือถือ → แถบล่างต้องแสดงได้โดยไม่ล้นหน้าจอ และยังเข้าถึงทุกเมนูได้

---

### Task 1: บทบาทและสถานะย่อยของเจ้าหน้าที่สภาฯ

**Files:**
- Create: `src/js/01-roles.js`
- Modify: `src/js/00-core.js:17` (ROLE_LABEL), `src/js/00-core.js:45-47` (seed ผู้ตรวจ U1–U3), `src/js/00-core.js:100` (reviewers), `src/js/00-core.js:30-93` (seed ฟิลด์ `reviewerMenus`)
- Test: `tests/roles.test.mjs`

**Interfaces:**
- Produces:
  - `const SUB_ROLE = { ADMIN: 'ADMIN', REVIEWER: 'REVIEWER' }`
  - `const LOCKED_ADMIN_VIEWS = ['aAssign','aOrgs','aImports','aUsers','aAnn','aMail']`
  - `const DEFAULT_REVIEWER_MENUS = ['rQueue','rCourses','rAssess','rMembers','rRevoke','rReport','pSearch']`
  - `normalizeUser(u) -> u'` : ถ้า `u.role === 'REVIEWER'` คืนค่า `{...u, role:'ADMIN', subRole:'REVIEWER'}`; ถ้า `role === 'ADMIN'` และไม่มี `subRole` ตั้งเป็น `'ADMIN'`; อื่นคืนค่าเดิม
  - `normalizeState(s) -> s'` : แปลงทุก `s.users` ด้วย `normalizeUser` และถ้าไม่มี `s.reviewerMenus` หรือเป็นอาร์เรย์ว่าง ตั้งเป็น `DEFAULT_REVIEWER_MENUS.slice()`
- Consumes: ไม่มี

- [ ] **Step 1: เขียนชุดทดสอบที่ล้มเหลวสำหรับ `normalizeUser` และ `normalizeState`**

ใน `tests/roles.test.mjs` โหลด `src/js/01-roles.js` ด้วย `vm.runInContext` แล้วทดสอบ:
- `REVIEWER` → `role 'ADMIN'`, `subRole 'REVIEWER'`
- `ADMIN` ไม่มี subRole → `subRole 'ADMIN'`
- สมาชิก (`MEMBER`) และ `ORG` ไม่ถูกแก้ไข
- `normalizeState({users:[...]})` ใส่ `reviewerMenus` เท่ากับ `DEFAULT_REVIEWER_MENUS`

- [ ] **Step 2: รันทดสอบให้ล้มเหลว**

Run: `node tests/roles.test.mjs`
Expected: FAIL เพราะยังไม่มี `01-roles.js`

- [ ] **Step 3: สร้าง `src/js/01-roles.js` ตาม Interfaces ด้านบน**

- [ ] **Step 4: แก้ `00-core.js`**
  - `ROLE_LABEL` เพิ่ม `ADMIN: 'เจ้าหน้าที่สภาฯ'` (ยังคงคีย์ `REVIEWER` ไว้เพื่อความเข้ากันได้)
  - seed: U1–U3 ใช้ `role: 'ADMIN', subRole: 'REVIEWER'`, ผู้ดูแลหลัก `subRole: 'ADMIN'`, และ `reviewerMenus: DEFAULT_REVIEWER_MENUS.slice()`
  - `reviewers()` ใช้เงื่อนไขเดิม (`role` เป็น `ADMIN` หรือ `REVIEWER`) ไม่เปลี่ยน
  - ที่ `99-boot.js` หลัง `S = JSON.parse(...)` เรียก `S = normalizeState(S)`

- [ ] **Step 5: รันทดสอบให้ผ่าน**

Run: `node tests/roles.test.mjs`
Expected: PASS ทั้งหมด

- [ ] **Step 6: รัน `node build.mjs` แล้วรัน `node tests/rules.test.mjs tests/api.test.mjs tests/transport.test.mjs`**
Expected: ทั้งสามชุดผ่านตามจำนวนเดิม

---

### Task 2: กฎการมองเห็นเมนูและค่าที่ผู้ดูแลตั้งได้

**Files:**
- Modify: `src/js/01-roles.js` (เพิ่มฟังก์ชัน)
- Test: `tests/roles.test.mjs` (เพิ่มกรณี)

**Interfaces:**
- Produces:
  - `visibleViews(user, reviewerMenus, navIds) -> string[]`: ถ้า `subRole === 'ADMIN'` คืนทุก id ใน `navIds`; ถ้า `subRole === 'REVIEWER'` คืนเฉพาะ id ที่อยู่ใน `reviewerMenus` และไม่อยู่ใน `LOCKED_ADMIN_VIEWS`; อื่น (MEMBER, ORG, PUBLIC) คืน `navIds`
  - `sanitizeReviewerMenus(ids) -> string[]`: กรองเอาเฉพาะ id ที่ไม่ล็อก และถ้าผลลัพธ์ว่างคืน `['rQueue']`
- Consumes: Task 1 (`LOCKED_ADMIN_VIEWS`, `DEFAULT_REVIEWER_MENUS`)

- [ ] **Step 1: เขียนทดสอบ**
  - ผู้ดูแลได้ทุกเมนูที่ส่งเข้ามา
  - ผู้ตรวจไม่ได้ `aAssign` แม้ค่า `reviewerMenus` จะใส่มา
  - `sanitizeReviewerMenus(['aAssign'])` คืน `['rQueue']`
  - `sanitizeReviewerMenus(['rReport','aUsers'])` คืน `['rReport']`

- [ ] **Step 2: รันให้ล้มเหลว** → `node tests/roles.test.mjs`
- [ ] **Step 3: เขียนฟังก์ชันใน `01-roles.js`**
- [ ] **Step 4: รันให้ผ่าน** → `node tests/roles.test.mjs`

---

### Task 3: เชื่อมบทบาทเข้าเมนูและการเข้าสู่ระบบ

**Files:**
- Modify: `src/js/10-ui.js:7-27` (NAV, DEFAULT_VIEW), `src/js/10-ui.js:77-90` (renderNav), `src/js/10-ui.js:55-75` (viewLogin), `src/js/10-ui.js:129-140` (login), `src/js/10-ui.js:147-160` (can, render)

**Interfaces:**
- Consumes: Task 2 `visibleViews`
- Produces:
  - `can(view) -> boolean` ใช้ `visibleViews(currentUser(), S.reviewerMenus, NAV[U.role].map(([id])=>id)).includes(view)` สำหรับบทบาท ADMIN; บทบาทอื่นยังใช้เงื่อนไขเดิม
  - `currentUser() -> user | null`
  - หน้าเข้าสู่ระบบเจ้าหน้าที่: ตัวเลือกผู้ใช้แสดงชื่อพร้อมป้ายสถานะ `(ผู้ดูแลระบบ)` หรือ `(ผู้ตรวจ)`
  - `login('ADMIN')` หรือ `login('REVIEWER')` ตั้ง `U.role='ADMIN'`, `U.uid` ตามที่เลือก และ `U.view` เป็น `rQueue` เมื่อผู้ตรวจ หรือ `aAssign` เมื่อผู้ดูแล

- [ ] **Step 1: ทดสอบในเบราว์เซอร์ (Playwright)**
  เพิ่มไฟล์ `tests/browser/staffmenu.py` ที่:
  - เข้าเป็นผู้ตรวจ `U1` → เมนูมีเฉพาะที่อยู่ใน `reviewerMenus`
  - เข้าเป็นผู้ดูแล → เห็นเมนู Assign งาน
  - ส่ง URL ไปหน้าที่ถูกซ่อนของผู้ตรวจ → แสดงหน้าแรกที่อนุญาต (ข้อ Review Focus 3)

- [ ] **Step 2: รันให้ล้มเหลว** → `python3 tests/browser/staffmenu.py` (ต้องมี `/tmp/` ตามที่ใช้ใน browser tests เดิม)
- [ ] **Step 3: แก้ `10-ui.js`**
  - `NAV`: ค่า `REVIEWER` ใช้รายการเดียวกับเจ้าหน้าที่ แต่ถูกกรองด้วย `can()`; คงรายการเดิมทั้งหมด
  - `DEFAULT_VIEW.ADMIN` คงเป็น `aAssign` และให้ `render()` เลือกหน้าแรกที่ `can()` อนุญาตเมื่อหน้าปัจจุบันถูกซ่อน
- [ ] **Step 4: รันให้ผ่าน** → `python3 tests/browser/staffmenu.py` และ `python3 tests/browser/navtest.py` (ปรับ selector ถ้าโครงเมนูเปลี่ยน)

---

### Task 4: ผู้ดูแลระบบปรับเมนูของผู้ตรวจ

**Files:**
- Modify: `src/js/40-review.js:334-350` (VIEWS.aUsers), เพิ่ม `CMDS.saveReviewerMenus` และ `CMDS.toggleReviewerMenu` ใน `40-review.js`

**Interfaces:**
- Consumes: Task 2 `sanitizeReviewerMenus`, `LOCKED_ADMIN_VIEWS`
- Produces:
  - `CMDS.toggleReviewerMenu(viewId)`: เพิ่มหรือลบ `viewId` ใน `S.reviewerMenus` แล้วเรียก `pushState()`
  - `CMDS.resetReviewerMenus()`: ตั้ง `S.reviewerMenus = DEFAULT_REVIEWER_MENUS.slice()`
  - ในหน้า `aUsers` มีตารางเมนูผู้ตรวจ แต่ละแถวมีช่องทำเครื่องหมาย (`data-cmd="toggleReviewerMenu" data-arg="<id>"`) และแถวของเมนูที่ล็อกแสดงเป็นข้อความอย่างเดียวไม่มีช่อง
  - ฟอร์มผู้ใช้ (`aUsers`) เลือกบทบาท `ADMIN` หรือ `REVIEWER` และแปลงเป็น `role:'ADMIN'` + `subRole` ตอนบันทึก

- [ ] **Step 1: ทดสอบ** ใน `tests/browser/staffmenu.py` เพิ่มกรณี: ผู้ดูแลติ๊กเอา `rReport` ออก → ผู้ตรวจไม่เห็น `rReport` หลังเข้าสู่ระบบใหม่; ผู้ดูแลพยายามเปิดช่อง `aAssign` ไม่มีให้ติ๊ก; ยกเลิกทุกเมนู → ระบบเก็บ `rQueue` อย่างน้อย 1 รายการ (ข้อ Review Focus 1)
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เขียน VIEWS.aUsers และ CMDS ตาม Interfaces**
- [ ] **Step 4: รันให้ผ่าน** → `python3 tests/browser/staffmenu.py`

---

### Task 5: เปลือกหน้าจอ (แถบเมนูซ้าย ส่วนหัว โลโก้ และแถบมือถือ)

**Files:**
- Create: `src/assets/logo-swpc.png` (ย่อจาก `Continuous_Education_System_UI_Mockups.zip/assets/logo-swpc.png` ขนาด 1964×1964 เป็น 128×128)
- Modify: `build.mjs` (อ่านภาพแล้วฝังเป็น data URI ในตัวแปร `LOGO_SRC` ผ่านการแทนที่ `/*@LOGO@*/` ใน template)
- Modify: `src/index.template.html` (เพิ่ม Google Font Material Symbols Rounded ตามต้นแบบ)
- Modify: `src/css/app.css` (เพิ่มกฎ `.nav` ให้เป็นแถบขาว 252px ในทุกธีม, `.topbar` ส่วนหัวพร้อมกระดิ่ง, `.tabbar` ให้เลื่อนแนวนอนได้เมื่อเกิน 5 รายการ)
- Modify: `src/js/10-ui.js` `renderNav()` เพิ่ม `<header class="topbar">` ที่มีชื่อหน้า กระดิ่ง และอวาตาร์

**Interfaces:**
- Produces: `renderTopbar()` เรียกจาก `render()` ทุกครั้ง, `pageTitle(view) -> string` ใช้ชื่อจาก `NAV`
- Consumes: Task 3 `can()`

- [ ] **Step 1: ทดสอบ** สร้าง `tests/browser/shelltest.py` ตรวจว่า `.nav` กว้าง 252px ที่ความกว้าง 1280px และ `.topbar` มีกระดิ่งอยู่ในทุกหน้าที่เข้าระบบ
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: ทำการแก้ไข** และ `node build.mjs`
- [ ] **Step 4: รันให้ผ่าน** → `python3 tests/browser/shelltest.py`

  ข้อ Review Focus 5: ที่ความกว้างมือถือ `.tabbar` ต้องมี `overflow-x:auto` และทดสอบว่าเมนูที่ 6 เข้าถึงได้

---

### Task 6: หน้าแรกสาธารณะและหน้าเข้าสู่ระบบ

**Files:**
- Modify: `src/js/50-public.js` (เพิ่ม `VIEWS.pHome`, คง `VIEWS.pSearch` ไว้เป็นหน้าค้นหา)
- Modify: `src/js/10-ui.js:55-75` (`viewLogin` เปลี่ยนเป็นการ์ดเข้าสู่ระบบแบบต้นแบบ มีแท็บ "สมาชิก (OTP)" และ "เจ้าหน้าที่สภาฯ / หน่วยงาน")

**Interfaces:**
- Produces:
  - `VIEWS.pHome`: hero (ช่องค้นหา + ปุ่มเข้าสู่ระบบ), การ์ดเกณฑ์ 50 หน่วย (หมวด 1 = 40, หมวด 2 = 10), สถิติ, ประเภทกิจกรรม 4 ช่อง, ข่าวประชาสัมพันธ์จาก `S.announcements`, กิจกรรมที่รับรองจาก `S.pub`
  - ตัวเลขทั้งหมดดึงจากค่าคงที่ (`CAT_NAME`, `TYPE_LABEL`, `S.pub`) ไม่ฮาร์ดโค้ดในหน้า
  - เข้าสู่ระบบ: ถ้าเลือกแท็บสมาชิก แสดงช่องเบอร์และ OTP ที่เป็นการสาธิต ไม่ส่ง SMS จริง ยกเว้นส่วนนี้ การเข้าสู่ระบบยังผ่าน `login(role)` เดิม

- [ ] **Step 1: ทดสอบ** ใน `tests/browser/pubtest.py` ตรวจว่าหน้าแรกแสดงสองช่องเกณฑ์ (40, 10) และการ์ดกิจกรรมที่รับรองมีอย่างน้อย 1 รายการเมื่อมีข้อมูล
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เขียน `VIEWS.pHome` และแก้ `viewLogin`**
- [ ] **Step 4: รันให้ผ่าน** → `python3 tests/browser/pubtest.py` และ `python3 tests/browser/membertest.py` (ตรวจว่าปุ่มเข้าสู่ระบบยังทำงาน)

---

### Task 7: แดชบอร์ดสมาชิกตามดีไซน์

**Files:**
- Modify: `src/js/20-member.js:8-50` (`VIEWS.mDash`)
- Modify: `src/css/app.css` (กฎ `.cycle-steps`, `.cat-meter` ที่มีเส้นเกณฑ์)

**Interfaces:**
- Consumes: `evalMember(U.mid)` เดิม (คืน `approved`, `daysToExpiry`, `conditions`, `items`, `canApply`, `inApplyWindow`)
- Produces: `cycleSteps(ev) -> {title, state:'done'|'now'|'todo', hint}[]` ใน `20-member.js` ใช้สร้างแถบขั้นตอน 5 ขั้นตามดีไซน์ (ตัวสถานะคำนวณจาก `ev` ไม่ใช่จาก state ใหม่)

- [ ] **Step 1: ทดสอบ** ใน `tests/browser/membertest.py` เพิ่มกรณี: `cycleSteps` มี 5 รายการ และขั้นตอนที่ `now` ตรงกับ `ev.inApplyWindow`; หน้ามีมาตรวัด 2 แถบที่มีเส้นเกณฑ์ที่ 40 และ 10
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เขียน `cycleSteps` และปรับ `VIEWS.mDash`** คงปุ่ม "ขอประเมินหน่วยคะแนน (ศตน.2)" และ notice เดิม
- [ ] **Step 4: รันให้ผ่าน** → `python3 tests/browser/membertest.py`

---

### Task 8: คิวและหน้ารายการของเจ้าหน้าที่ (ผู้ดูแลและผู้ตรวจ)

**Files:**
- Modify: `src/js/40-review.js:25-…` (`VIEWS.rQueue`) และ `src/css/app.css` (ตารางและแท็บคิว)

**Interfaces:**
- Consumes: Task 3 `can()`
- Produces: เปลี่ยนเฉพาะการจัดวาง ไม่เปลี่ยนชื่อ CMDS หรือ FORMS ที่มีอยู่ การเลือกงานหลายรายการ (`data-pick`) และตัวกรองแท็บ (`data-tab`) ยังทำงานเหมือนเดิม

- [ ] **Step 1: ทดสอบ** รันชุดเดิมที่เกี่ยวข้องก่อนแก้: `python3 tests/browser/assigntest.py`, `python3 tests/browser/admintest.py`, `python3 tests/browser/revoketest.py` ต้องผ่านก่อนเริ่มแก้
- [ ] **Step 2: จัดวาง `rQueue` ใหม่** ให้เป็นการ์ดหนึ่งใบต่อหนึ่งงานแบบต้นแบบ
- [ ] **Step 3: รัน `node build.mjs` แล้วรันชุดทดสอบเดิมซ้ำ**
- [ ] **Step 4: ตรวจว่า browser tests เดิมทั้งหมดผ่าน** ถ้า selector เปลี่ยน ให้แก้ selector เท่านั้น ห้ามลดการทดสอบ

---

### Task 9: รีเซ็ตข้อมูลและการตรวจรวม

**Files:**
- Modify: `src/js/10-ui.js:188` (รีเซ็ตใช้ `seed()` ซึ่งมี `reviewerMenus` เริ่มต้นแล้ว)
- Test: `tests/browser/staffmenu.py` (เพิ่มกรณี)

**Interfaces:**
- Consumes: Task 1 `seed`, Task 4 `resetReviewerMenus`

- [ ] **Step 1: ทดสอบ** ตั้งค่าเมนูผู้ตรวจเป็นค่าที่ผิด → กดรีเซ็ตข้อมูล → ค่ากลับเป็น `DEFAULT_REVIEWER_MENUS` (ข้อ Review Focus 4)
- [ ] **Step 2: รันให้ล้มเหลวหรือผ่าน** แล้วแก้ถ้าจำเป็น
- [ ] **Step 3: รันชุดทดสอบทั้งหมด**

  ```bash
  node tests/roles.test.mjs
  node tests/rules.test.mjs
  node tests/api.test.mjs
  node tests/transport.test.mjs
  node build.mjs
  for f in tests/browser/*.py; do python3 "$f" || echo "FAILED: $f"; done
  ```

  Expected: ทุกชุดผ่าน ไม่มีบรรทัด `FAILED`
- [ ] **Step 4: ตรวจด้วยสายตาเทียบต้นแบบ** เปิด `docs/index.html` ที่ความกว้าง 1280 และ 390 ทั้งธีม A, B และ C บันทึกภาพจากทุกหน้าหลักและแนบในรายงานสรุป

---

## หมายเหตุสำหรับผู้ปฏิบัติงาน

- การลบ action หรือเปลี่ยนชื่อฟังก์ชัน API ฝั่ง Apps Script เป็นสิ่งต้องห้าม (ดู Global Constraints)
- การซ่อนเมนูเป็นการแสดงผลฝั่ง client เท่านั้น เอกสารออกแบบข้อ 7 ระบุไว้แล้ว
- การ deploy ไปยัง Apps Script และ GitHub Pages อยู่นอกขอบเขตแผนนี้ ผู้ใช้ทำเอง ตาม `DEPLOY.md`
