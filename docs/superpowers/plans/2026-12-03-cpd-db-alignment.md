# ปรับระบบการศึกษาต่อเนื่องให้สอดคล้องกับฐานข้อมูลกิจกรรมที่รับรองแล้ว Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทำให้กิจกรรมที่อยู่ในฐานข้อมูลที่สภาฯ รับรองแล้วได้คะแนนจากฐานข้อมูลโดยไม่ต้องใช้ดุลยพินิจผู้ตรวจ และกิจกรรมนอกฐานข้อมูลคำนวณจากกฎพร้อมให้ผู้ตรวจลดได้เฉพาะเมื่อมีเหตุผล

**Architecture:** ตรรกะการตัดสินคะแนนทั้งหมดอยู่ในโมดูล TypeScript ใหม่ `src/rules/approvedDb.ts` (คอมไพล์และทดสอบได้ด้วย Node) ส่วน UI ใน `src/js/*.js` เรียกฟังก์ชันจากโมดูลนี้ผ่าน `RULES` เท่านั้น ฐานข้อมูลเก็บในสถานะ `S.approvedDb` ซึ่งบันทึกลงชีต "ระบบ" ผ่าน `saveState` เดิม ไม่สร้างชีตใหม่

**Tech Stack:** TypeScript 5.6.3 (tsc), Node built-in test runner (`node --test`), JavaScript แบบ plain script ที่ build.mjs รวมเป็น HTML เดียว, Google Apps Script (Code.gs) สำหรับการบันทึกลงชีต, Playwright (ทดสอบหน้าจอ, ไม่บังคับในทุกงาน)

**Spec:** `docs/superpowers/specs/2026-12-03-cpd-db-alignment-design.md`

## Global Constraints

- โฟลเดอร์ `/home/claude/cpd_src` ไม่ใช่ git repo ไม่มีขั้นตอน commit ก่อนเริ่มแต่ละงานให้ `cp -r /home/claude/cpd_src /home/claude/checkpoints/task-N` เพื่อเทียบผลภายหลัง
- ทุกงานต้องจบด้วย `npm run build && npm test` ผ่านทั้งหมด (ผลพื้นฐานก่อนเริ่มต้อง: `node tests/rules.test.mjs` ได้ "10 tests passed")
- เพดานคงเดิมห้ามเปลี่ยน: รับกิจกรรมปิดที่หมวด 1 = 50 และหมวด 2 = 20 · เกณฑ์ต่ออายุ 40/10 · ข้อ 2.9 = 3 หน่วยต่อชั่วโมง เพดาน 15 · ข้อ 2.14 ผู้รับผิดชอบหลัก 5 (ในประเทศ) / 8 (ระหว่างประเทศ), คณะกรรมการ 3 / 5
- ฐานข้อมูลชนะกฎเสมอเมื่อค่าขัดกัน (ยืนยันแล้ว)
- คีย์ภายใน = `ปี|หน่วยงาน(normalize)|ชื่อโครงการ(normalize)|วันที่ YYYY-MM-DD`
- ห้ามแก้รายการที่อนุมัติไปแล้วโดยอัตโนมัติ การเปลี่ยนคะแนนต้องผ่าน `adjustPoints` และบันทึก events

## Blocked Decision (ต้องได้คำตอบก่อนเริ่มงานที่ 4)

**D1 ชั่วโมงรวมของโครงการ:** สูตรเข้าร่วมไม่ครบเวลาในเอกสารออกแบบเขียนว่า `min(เพดาน, อัตราต่อชั่วโมง × ชั่วโมงที่เข้าร่วม)` แต่ฐานข้อมูลให้คะแนนเป็นค่าต่อโครงการ เช่น โครงการ 3 ชั่วโมงให้ 6 หน่วย อัตราในกฎ 1 หน่วยต่อชั่วโมงจะให้เพียง 3 หน่วยกับผู้เข้าครบ สูตรที่ถูกคือ `เพดาน × ชั่วโมงที่เข้าร่วม ÷ ชั่วโมงรวมของโครงการ` ซึ่งต้องรู้ชั่วโมงรวม ฐานข้อมูลปัจจุบันไม่มีคอลัมน์นี้ ตัวเลือกคือ
- (ก) เพิ่มคอลัมน์ "ชั่วโมงรวม" ให้แถวใหม่ (จากหลักสูตรที่อนุมัติในระบบมีอยู่แล้วที่ `k.hours`) และให้ผู้ดูแลกรอกแถวเดิมจากชีต
- (ข) ใช้อัตราจากกฎ (สูตรในเอกสารเดิม) และยอมรับว่าค่าจะไม่ตรงกับฐานข้อมูลสำหรับข้อที่อัตราไม่เท่ากับ เพดาน ÷ ชั่วโมง

งาน 4 และ 8 ใช้ฟังก์ชันที่รับ `projectHours` อยู่แล้ว เมื่อได้คำตอบจะเลือกสูตรได้โดยไม่แก้โครงสร้าง

---

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `src/rules/approvedDb.ts` (ใหม่) | ตรรกะฐานข้อมูล: normalize, คีย์, แยกชีต, คำนวณคะแนนจากฐานข้อมูล, ปรับคะแนน, เลื่อนระดับเป็นแถวฐานข้อมูล |
| `build.mjs` (แก้) | คอมไพล์ไฟล์ใหม่ และรวมเข้า `RULES` |
| `tools/import-sheet.mjs` (ใหม่) | อ่านไฟล์ส่งออกชีต (รูปแบบ `## Sheet name:`) แล้วสร้าง `src/js/01-approved-db-seed.js` |
| `src/js/01-approved-db-seed.js` (สร้างจากสคริปต์) | ข้อมูลตั้งต้น `APPROVED_DB_SEED` |
| `src/js/00-core.js` (แก้) | `addClaim` รับ `route`/`dbKey`/`org`, `reviewerApprove` ใช้ `adjustPoints`, `approveCourse` เขียนฐานข้อมูล |
| `src/js/20-member.js` (แก้) | ฟอร์มเพิ่มกิจกรรม: เลือกเส้นทาง, ค้นฐานข้อมูล, ช่องหน่วยงาน |
| `src/js/40-review.js` (แก้) | ฟอร์มอนุมัติ: เส้นทาง 1 อ่านอย่างเดียว, เส้นทาง 2 ลดได้พร้อมเหตุผล; ฟอร์มหลักสูตร |
| `src/js/99-boot.js` (แก้) | migration: ถ้า `S.approvedDb` ไม่มี ให้ใช้ `APPROVED_DB_SEED` |
| `tests/approvedDb.test.mjs` (ใหม่) | ทดสอบโมดูลใหม่ทั้งหมด |
| `tests/fixtures/sheet-sample.txt` (ใหม่) | ตัวอย่างจากไฟล์ชีตจริง 6 แถวสำหรับทดสอบ |

---

### Task 1: ต่อท่อการ build และเก็บผลพื้นฐาน

**Files:**
- Create: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`
- Modify: `build.mjs` (บรรทัด `execSync` และ `rulesBundle`)

**Interfaces:**
- Produces: `export const APPROVED_DB_VERSION = 'db-1'` จากโมดูลใหม่ และ `RULES.APPROVED_DB_VERSION` ในเบราว์เซอร์

- [ ] **Step 1: บันทึกผลพื้นฐาน**

Run: `npm install && npm run build && npm test`
Expected: ทุกชุดผ่าน ให้จดจำนวนการทดสอบที่ผ่านไว้เทียบกับงานสุดท้าย

- [ ] **Step 2: เขียนการทดสอบที่ล้มเหลว**

```js
// tests/approvedDb.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../build/rules/approvedDb.js');
assert.equal(A.APPROVED_DB_VERSION, 'db-1');
console.log('✓ โมดูลฐานข้อมูลถูกคอมไพล์แล้ว');
```

- [ ] **Step 3: รันให้ล้มเหลว**

Run: `node tests/approvedDb.test.mjs`
Expected: FAIL เพราะยังไม่มี `build/rules/approvedDb.js`

- [ ] **Step 4: สร้างโมดูลและต่อ build**

สร้าง `src/rules/approvedDb.ts` โดยมีแค่ `export const APPROVED_DB_VERSION = 'db-1';` แก้ `build.mjs` ให้:
- เพิ่ม `src/rules/approvedDb.ts` ต่อท้ายรายการไฟล์ใน `execSync(\`${TSC} ... src/rules/catalog.ts src/rules/engine.ts\`)`
- อ่าน `build/rules/approvedDb.js` และ `strip` เหมือน `catalog`/`engine` แล้วเพิ่มบล็อก `var m3 = { exports: {} }` ที่เรียก `req` เหมือนเดิม ตั้ง `mods.approvedDb = m3.exports` และรวมด้วย `Object.assign({}, mods.catalog, mods.engine, mods.approvedDb)`

- [ ] **Step 5: รันให้ผ่าน**

Run: `npm run build && node tests/approvedDb.test.mjs && npm test`
Expected: ผ่านทั้งหมด และ `docs/index.html` มีคำว่า `APPROVED_DB_VERSION`

---

### Task 2: normalize ข้อความและคีย์ภายใน

**Files:**
- Modify: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`

**Interfaces:**
- Produces: `normText(s: string): string`, `dbKey(p: { year: number; org: string; title: string; date: string }): string`

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว**

```js
const k1 = A.dbKey({ year: 2569, org: 'กลุ่มงานสังคมสงเคราะห์\nโรงพยาบาลเชียงรายประชานุเคราะห์', title: '  การประชุมเชิงปฏิบัติการ  “การพัฒนาเครือข่าย”', date: '2025-12-26' });
const k2 = A.dbKey({ year: 2569, org: 'กลุ่มงานสังคมสงเคราะห์ โรงพยาบาลเชียงรายประชานุเคราะห์', title: 'การประชุมเชิงปฏิบัติการ “การพัฒนาเครือข่าย”', date: '2025-12-26' });
assert.equal(k1, k2);
assert.notEqual(A.dbKey({ year: 2569, org: 'ก', title: 'ข', date: '2025-01-01' }), A.dbKey({ year: 2568, org: 'ก', title: 'ข', date: '2025-01-01' }));
assert.equal(A.normText('ก   ข\n\nค'), 'ก ข ค');
```

- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL (`A.dbKey is not a function`)

- [ ] **Step 3: implement**

`normText`: `trim()` แล้วแทนช่องว่างทุกชนิด (รวม `\n`, `\r`, NBSP) ด้วยช่องว่างเดียว ไม่ลบเครื่องหมายคำพูดภาษาไทย (เพื่อไม่ให้ชื่อโครงการสองชื่อที่ต่างกันเพียงเครื่องหมายชนกัน)
`dbKey`: คืน `` `${p.year}|${normText(p.org)}|${normText(p.title)}|${p.date}` ``

- [ ] **Step 4: รันให้ผ่าน** — Run: `npm run build && node tests/approvedDb.test.mjs` — Expected: ผ่าน

---

### Task 3: แยกแถวจากชีต

**Files:**
- Create: `tests/fixtures/sheet-sample.txt` (คัดลอก 6 บรรทัดจากส่วน `## Sheet name: 2569` ของไฟล์แนบ รวมบรรทัด header)
- Modify: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`, สร้าง `tools/import-sheet.mjs`

**Interfaces:**
- Produces: `interface DbRow { key: string; year: number; org: string; title: string; date: string; itemCode: string | null; cat1: number; cat2: number; projectHours: number | null; source: string }`
- Produces: `parseSheetRows(sheet: string, header: string[], rows: string[][]): { rows: DbRow[]; skipped: { line: number; reason: string }[] }`

หมายเหตุ: ชีต 2569 ใช้หัวคอลัมน์ "รหัสโครงการ" ชีต 2566 ใช้ "ลำดับโครงการ" ให้ `parseSheetRows` ไม่อ้างหัวคอลัมน์ด้วยชื่อตายตัว แต่ใช้ตำแหน่ง: 0 รหัส, 1 หน่วยงาน, 2 ชื่อโครงการ, 3 วันที่ (ข้อความ), 4 หมวด 1, 5 หมวด 2, 10 ประเภทกิจกรรม (ว่างได้)

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว**

ทดสอบว่า: แถวที่ช่องคะแนนเป็น `-` และ `-` ทั้งสองหมวดถูกข้ามพร้อมเหตุผล · แถวที่หมวด 2 = `3` ได้ `cat2: 3, cat1: 0` · แถว `ID 92` ที่มี `20` ได้ `cat1: 20` · แถวที่คอลัมน์ประเภทว่างได้ `itemCode: null` แต่ยังนำเข้า · `year` ดึงจากชื่อชีต (`'2569'` → 2569; `'2559-2563'` → ปีเริ่มต้น 2559 และให้ `source` ระบุช่วงเดิม)

- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL

- [ ] **Step 3: implement** `parseSheetRows` และ `tools/import-sheet.mjs` (อ่าน `## Sheet name:`, แยก CSV ที่รองรับเซลล์ขึ้นบรรทัดใหม่ในเครื่องหมายคำพูด, เรียก `parseSheetRows` ผ่าน `build/rules/approvedDb.js`, เขียนรายงานจำนวนแถวที่นำเข้า/ข้ามต่อชีต)

- [ ] **Step 4: รันให้ผ่าน** — Run: `npm run build && node tests/approvedDb.test.mjs` — Expected: ผ่าน และรายงานจำนวนแถวตรงกับที่ผู้ตรวจยอมรับ (ไฟล์ทั้งหมดประมาณ 500 แถวข้อมูล แยกตามชีต)

---

### Task 4: คำนวณคะแนนจากฐานข้อมูลและตัดสินเส้นทาง

**Files:**
- Modify: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`

**Interfaces:**
- Consumes: `DbRow`, `RULES.quoteClaim`, `RULES.isWithinLicense` จาก `engine.ts`
- Produces:
  - `quoteFromDb(row: DbRow, category: 'CAT1' | 'CAT2', attendedHours: number | null, projectHours: number | null): { max: number; errors: string[]; explanation: string }`
  - `resolveSubmission(input: { route: 'DB' | 'RULE'; dbKey?: string; dbRows: DbRow[]; itemCode: string; variant: string | null; hours: number; quantity: number; category: 'CAT1' | 'CAT2'; requestedPoints?: number }): { points: number; errors: string[]; source: 'DB' | 'RULE' }`

กติกา `resolveSubmission`:
- route `DB` หาแถวด้วย `dbKey`; ไม่พบ → errors `["ไม่พบรายการในฐานข้อมูล"]`
- route `DB` แถวที่ `itemCode` เป็น null → errors `["รายการนี้ยังไม่ระบุประเภท ยื่นผ่านเส้นทางกิจกรรมอื่นได้"]`
- route `DB` คะแนน = `quoteFromDb(...)` ตามสูตรที่ตกลงใน D1 (ดู Blocked Decision); ถ้า `projectHours` เป็น null และยังไม่ได้ตัดสิน D1 ให้คืน errors `["ยังไม่มีชั่วโมงรวมของโครงการ"]`
- route `RULE` ใช้ `RULES.quoteClaim` ตามเดิม และ `requestedPoints` ถ้ามีต้องไม่เกิน max

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว**

กรณีที่ต้องมี: (1) แถวเพดาน 6 หมวด 1 ผู้เข้าครบ → 6 · (2) ชั่วโมงเข้าร่วมเกินชั่วโมงรวม → เพดาน (ไม่เกิน) · (3) ค่าฐานข้อมูลขัดกับกฎ (เช่น ข้อ 1.1.1 กฎ 1 หน่วย/ชม. × 6 = 6 แต่แถว DB ระบุ 5) → 5 (ฐานข้อมูลชนะ) · (4) route `RULE` กับ `requestedPoints` มากกว่า max → errors · (5) `dbKey` ไม่พบ → errors · (6) แถวไม่มีประเภท → errors

- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL

- [ ] **Step 3: implement** ตามกติกาข้างบน ทั้ง `quoteFromDb` และ `resolveSubmission` ใช้ `RULES` จาก build (`require('./engine.js')`, `require('./catalog.js')`) ห้ามคำนวณ max ซ้ำจากตารางในไฟล์นี้

- [ ] **Step 4: รันให้ผ่าน** — Run: `npm run build && node tests/approvedDb.test.mjs && npm test` — Expected: ผ่านทั้งหมด

---

### Task 5: ปรับคะแนนโดยผู้ตรวจ (ลดได้อย่างเดียว พร้อมเหตุผล)

**Files:**
- Modify: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`

**Interfaces:**
- Produces: `adjustPoints(max: number, requested: number, reason: string | null): { pts: number; error?: string }`

กติกา: `requested > max` → `pts = max` และ error `"คะแนนเกินเพดาน"` · `requested < max` และ `reason` ว่างหรือมีแต่ช่องว่าง → error `"ต้องกรอกเหตุผลเมื่อลดคะแนน"` · ไม่มี error เมื่อเท่ากับ max หรือลดพร้อมเหตุผล · `requested` ติดลบหรือ NaN → 0

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว** — ครอบคลุมทุกกติกาข้างบน
- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL
- [ ] **Step 3: implement** — Expected behavior ตามกติกา
- [ ] **Step 4: รันให้ผ่าน** — Expected: ผ่าน

---

### Task 6: เกณฑ์เลื่อนระดับรายการรายบุคคลเป็นแถวฐานข้อมูล

**Files:**
- Modify: `src/rules/approvedDb.ts`, `tests/approvedDb.test.mjs`

**Interfaces:**
- Produces: `promotionCandidate(approved: { key: string; category: 'CAT1' | 'CAT2'; points: number; claimId: string }[], threshold?: number): { key: string; category: 'CAT1' | 'CAT2'; points: number; count: number; source: string } | null`

กติกา: จัดกลุ่มตาม `key` + `category` + `points` · กลุ่มที่มี `count >= threshold` (ค่าเริ่มต้น 5) คืนรายการแรกที่เข้าเงื่อนไข พร้อม `source: 'บันทึกจากระบบ (ยื่นรายบุคคล อนุมัติ ${count} ครั้ง)'` · ถ้าไม่มีกลุ่มใดถึงเกณฑ์คืน `null` · ค่าคะแนนต่างกันไม่นับรวมกัน

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว** — 5 ครั้งคะแนนเหมือนกัน → คืนค่า · 4 ครั้งเหมือนกันและ 1 ครั้งต่าง → `null` · หมวดต่างกันแม้คะแนนเท่ากัน → ไม่นับรวม · `count` ที่คืนมาตรงจำนวนจริง
- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL
- [ ] **Step 3: implement** — Expected behavior ตามกติกา
- [ ] **Step 4: รันให้ผ่าน** — Expected: ผ่าน

---

### Task 7: ข้อมูลตั้งต้นและ migration

**Files:**
- Create: `src/js/01-approved-db-seed.js` (สร้างจาก `tools/import-sheet.mjs`)
- Modify: `src/js/99-boot.js`, `tests/approvedDb.test.mjs`

**Interfaces:**
- Produces: global `APPROVED_DB_SEED` (array ของ `DbRow`)
- Consumes: `S` จาก `00-core.js`

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว** — ใช้ `tools/import-sheet.mjs` สร้างไฟล์ seed จากไฟล์ตัวอย่างใน `tests/fixtures/` แล้วตรวจว่า (1) คีย์ทุกแถวไม่ซ้ำ (2) จำนวนแถวตรงกับ Task 3 (3) ไม่มีแถวที่ `source` ว่าง
- [ ] **Step 2: รันให้ล้มเหลว** — Expected: FAIL
- [ ] **Step 3: implement** — ใน `99-boot.js` ก่อนเริ่มแสดงหน้า: `if (!Array.isArray(S.approvedDb)) S.approvedDb = APPROVED_DB_SEED.slice();` และให้ `pushState` บันทึกตามปกติ
- [ ] **Step 4: ตรวจขนาดข้อมูล** — Run: `node -e "const s=require('fs').statSync('src/js/01-approved-db-seed.js');console.log(s.size)"` — Expected: ไม่เกิน 150 KB; ถ้าเกิน ต้องแบ่งข้อมูลก่อนบันทึกชีต (ตรวจการแบ่งชิ้นใน `Code.gs` `saveState`)
- [ ] **Step 5: รันให้ผ่าน** — Run: `npm run build && npm test`

---

### Task 8: ฟอร์มเพิ่มกิจกรรมของสมาชิก (สองเส้นทาง + หน่วยงาน)

**Files:**
- Modify: `src/js/20-member.js` (ฟอร์ม `addClaim` ราวบรรทัด 146 และ `FORMS.addClaim` ราวบรรทัด 269), `src/js/00-core.js` (`addClaim` ราวบรรทัด 247)

**Interfaces:**
- Consumes: `RULES.resolveSubmission`, `S.approvedDb`
- Produces: claim มีฟิลด์ใหม่ `route: 'DB' | 'RULE'`, `dbKey: string | null`, `org: string`

- [ ] **Step 1: ตรวจด้วยการทดสอบโมดูล** — เพิ่มใน `tests/approvedDb.test.mjs`: `resolveSubmission` route `DB` ไม่สนใจ `requestedPoints` ที่ผู้ใช้พิมพ์ (ค่าจากฐานข้อมูลเท่านั้น)
- [ ] **Step 2: ปรับ UI** — ฟอร์มมีขั้นแรกให้เลือก "จากรายการที่สภาฯ รับรองแล้ว" หรือ "กิจกรรมอื่น" เส้นทางแรกมีช่องค้นหาจาก `S.approvedDb` (ชื่อโครงการ/หน่วยงาน) และแสดงคะแนนที่ล็อกไว้เป็นข้อความอ่านอย่างเดียว ทั้งสองเส้นทางมีช่อง "หน่วยงาน" ที่จำเป็น (ใช้สร้างคีย์ภายในเมื่อเลื่อนระดับในงาน 10)
- [ ] **Step 3: `addClaim`** — เรียก `RULES.resolveSubmission` แทน `quoteNew` สำหรับเส้นทางที่เลือก ถ้า `errors` ไม่ว่าง ให้ส่งกลับและไม่สร้างเคลม
- [ ] **Step 4: ตรวจด้วยการรันแอป** — เปิด `docs/index.html` (หลัง build) แล้วยืนยันว่าเส้นทางแรกไม่มีช่องคะแนนให้พิมพ์
- [ ] **Step 5: รัน** — Run: `npm run build && npm test`

---

### Task 9: ฟอร์มอนุมัติของผู้ตรวจ

**Files:**
- Modify: `src/js/00-core.js` (`reviewerApprove` ราวบรรทัด 389), `src/js/40-review.js` (ฟอร์ม `rApprove` ราวบรรทัด 170 และ `FORMS.rApprove` ราวบรรทัด 190)

**Interfaces:**
- Consumes: `RULES.adjustPoints`

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว** — ทดสอบ `adjustPoints` ผ่าน `RULES` (รวมในไฟล์ทดสอบ) ว่าเท่ากับค่าที่ `reviewerApprove` ใช้
- [ ] **Step 2: implement** — `reviewerApprove(id, points, byId, reason)` เรียก `adjustPoints(max, points, reason)` และถ้ามี `error` ให้คืนค่าโดยไม่เปลี่ยนสถานะ · เคลมเส้นทาง DB แสดงคะแนนเป็นข้อความอ่านอย่างเดียว ไม่มีช่องพิมพ์ · เคลมเส้นทาง RULE มีช่องเหตุผลที่แสดงเมื่อลดคะแนน
- [ ] **Step 3: บันทึกประวัติ** — `events` ของเคลมต้องมี `ค่าเดิม → ค่าใหม่ · เหตุผล · ผู้ตรวจ` เมื่อมีการลด
- [ ] **Step 4: รัน** — Run: `npm run build && npm test` — Expected: ผ่านทั้งหมด

---

### Task 10: การอนุมัติหลักสูตรเขียนฐานข้อมูล และเลื่อนระดับรายบุคคล

**Files:**
- Modify: `src/js/00-core.js` (`approveCourse` ราวบรรทัด 419, `reviewerApprove`), `src/js/40-review.js` (`FORMS.cApprove` ราวบรรทัด 316)

**Interfaces:**
- Consumes: `RULES.adjustPoints`, `RULES.dbKey`, `RULES.promotionCandidate`

- [ ] **Step 1: เขียนการทดสอบที่ล้มเหลว** — ทดสอบ `dbKey` ของหลักสูตรที่อนุมัติ (จาก `k.startDate`, `k.org`, `k.title`) ให้ไม่ซ้ำกับแถวเดิม
- [ ] **Step 2: implement `approveCourse`** — ใช้ `adjustPoints(courseMaxPts(k), pts, reason)` · หลังนำเข้าคะแนนแล้ว ถ้าคีย์ยังไม่มีใน `S.approvedDb` ให้เพิ่มแถวใหม่ที่มี `source: 'หลักสูตรที่อนุมัติในระบบ'` · ถ้าซ้ำ ไม่เพิ่มและแจ้งผู้ตรวจในประวัติ
- [ ] **Step 3: implement การเลื่อนระดับ** — หลัง `reviewerApprove` ของเคลมเส้นทาง RULE ให้เรียก `promotionCandidate` บนเคลมที่อนุมัติแล้วของคีย์เดียวกัน ถ้าได้ค่า ให้เพิ่มแถวลง `S.approvedDb` พร้อมแหล่งที่มา
- [ ] **Step 4: ฟอร์มหลักสูตร** — `FORMS.cApprove` เรียก `adjustPoints` แทนการ clamp เดิม และแสดงช่องเหตุผลเมื่อผู้ตรวจลดคะแนน
- [ ] **Step 5: รัน** — Run: `npm run build && npm test` — Expected: ผ่านทั้งหมด

---

### Task 11: ตรวจสอบครบวงจรและปรับเอกสาร

**Files:**
- Modify: `README.md` (เพิ่มหัวข้อ "ฐานข้อมูลกิจกรรมที่รับรองแล้ว"), `DEPLOY.md` ถ้าจำเป็น
- Build outputs: `docs/index.html`, `apps-script/index.html`

- [ ] **Step 1: ทดสอบทั้งหมด** — Run: `npm run build && npm test` — Expected: ผ่านทั้งหมด จำนวนมากกว่าผลพื้นฐานใน Task 1
- [ ] **Step 2: ทดสอบหน้าจอ (Playwright)** — รัน `tests/browser/addtest.py` และ `tests/browser/rowtest.py` ที่มีอยู่ (ต้องเปิด `docs/index.html` ผ่าน `file://`) ถ้ามี selector ที่เปลี่ยน ให้แก้ไขการทดสอบให้ตรงกับ UI ใหม่
- [ ] **Step 3: ตรวจกติกาที่ยืนยันแล้ว** — ค้นหาในไฟล์ผลลัพธ์ว่าไม่มีช่องพิมพ์คะแนนในเส้นทาง DB (`grep -n "name=\"points\"" docs/index.html` ควรเหลือเฉพาะเส้นทาง RULE)
- [ ] **Step 4: อัปเดตเอกสาร** — README: อธิบายการสร้างคีย์ภายใน, สองเส้นทาง, กติกาฐานข้อมูลชนะกฎ, และขั้นตอน `node tools/import-sheet.mjs <ไฟล์>`

---

## Review Focus

ข้อมูลและพฤติกรรมที่สมาชิกจริงน่าจะเจอ ซึ่งงานข้างบนต้องทดสอบโดยตรง:

1. **เซลล์ที่มีการขึ้นบรรทัดใหม่หรือช่องว่างซ้อน** ทำให้คีย์ไม่ตรงกันทั้งที่เป็นโครงการเดียวกัน (ทดสอบในงาน 2)
2. **ชื่อโครงการเดียวกันในปีหรือหน่วยงานต่างกัน** ต้องไม่ถูกนับรวม (ทดสอบในงาน 2 และ 6)
3. **ผู้เข้าร่วมกรอกชั่วโมงเป็น 0 หรือมากกว่าชั่วโมงรวมของโครงการ** ต้องได้เพดานหรือ error ไม่ใช่คะแนนติดลบหรือเกิน (ทดสอบในงาน 4)
4. **แถวที่คะแนนเป็น `-` ทั้งสองหมวดหรือเป็นข้อความ เช่น "ไม่เกิน 5"** ต้องถูกข้ามพร้อมเหตุผล ไม่ทำให้นำเข้าพัง (ทดสอบในงาน 3)
5. **ผู้ตรวจสองคนอนุมัติโครงการเดียวกันด้วยคะแนนต่างกัน** การเลื่อนระดับต้องไม่นับรวม (ทดสอบในงาน 6)

## Self-Review

- **ความครอบคลุมของสเปก:** เส้นทาง 1 (งาน 4, 8), เส้นทาง 2 (งาน 8, 9), ลดคะแนนมีเหตุผล (งาน 5, 9), ฐานข้อมูลชนะกฎ (งาน 4), การเขียนกลับจากหลักสูตร (งาน 10), การเลื่อนระดับรายบุคคล 5 ครั้ง (งาน 6, 10), แหล่งที่มา (งาน 6, 7, 10), migration (งาน 7) ครบ
- **ช่องโหว่ที่พบระหว่างเขียนแผน:** สูตรเข้าร่วมไม่ครบเวลาในสเปกไม่ถูกต้องเมื่ออัตรากฎไม่เท่ากับ เพดาน÷ชั่วโมงรวม จึงตั้ง D1 เป็นงานบล็อก ผู้ใช้ต้องตัดสิน
- **ช่องโหว่ที่พบระหว่างเขียนแผน:** เคลมเส้นทาง 2 เดิมไม่มีหน่วยงาน แต่การเลื่อนระดับต้องใช้คีย์ภายใน จึงเพิ่มช่อง "หน่วยงาน" ในงาน 8
- **ความสอดคล้องของชนิดข้อมูล:** `DbRow`, `adjustPoints`, `promotionCandidate`, `resolveSubmission` ใช้ชื่อเดียวกันทุกงาน
- **สัดส่วน:** แผนนี้ยาวกว่าสเปกมาก แต่โค้ดส่วนใหญ่ยังไม่มี ส่วนใหญ่เป็นลายเซ็นฟังก์ชันและกรณีทดสอบ

---

## Execution Handoff

แผนถูกบันทึกที่ `docs/superpowers/plans/2026-12-03-cpd-db-alignment.md` ก่อนเริ่มลงมือ ต้องตอบ 2 ข้อ:

1. **D1 (บล็อกงาน 4 และ 8):** ฐานข้อมูลต้องมี "ชั่วโมงรวมของโครงการ" หรือไม่ (ก) หรือใช้อัตราจากกฎและยอมรับค่าที่อาจไม่ตรงฐานข้อมูล (ข)
2. **วิธีดำเนินการ:**
   - **Native** (แนะนำ): ผมทำทุกงานในเซสชันนี้ แล้วให้ผู้ตรวจอิสระอ่านทั้งสาขาเมื่อเสร็จ เร็วและถูกที่สุด เพราะแผนระบุลายเซ็นทุกตัวแล้ว
   - **Subagent-driven:** ใช้ subagent แยกต่อแต่ละงาน มีผู้ตรวจต่องานก่อนไปงานถัดไป ละเอียดกว่าแต่ใช้ทรัพยากรมากกว่า

ยังไม่เริ่มแก้โค้ด จนกว่าจะได้คำตอบทั้งสองข้อ
