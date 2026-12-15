// ทดสอบกฎ (ใช้เอนจินตัวจริงที่คอมไพล์จาก catalog.ts + engine.ts)
// รัน: node tests/rules.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const E = require('../build/rules/engine.js');
const C = require('../build/rules/catalog.js');

const lic = { issuedAt: new Date(2022, 2, 15), expiresAt: new Date(2027, 2, 14) };
const today = new Date(2026, 11, 2);
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const cl = (o) => Object.assign({ id: 'x', quantity: 1, hours: 0, category: 'CAT1', status: 'APPROVED', requestedPoints: 0 }, o);

ok('ข้อ 3.3: การอบรม 3 ชม. ได้ 1 หน่วย ไม่มีชั่วโมงขั้นต่ำ (30 ชม. = 10 หน่วย, เพดาน 20)', () => {
  assert.equal(E.quoteClaim({ itemCode: '3.3', variant: 'default', hours: 30 }).max, 10);
  assert.equal(E.quoteClaim({ itemCode: '3.3', variant: 'default', hours: 20 }).errors.length, 0);
});
ok('ข้อ 2.9: วิทยากร 3 หน่วยต่อชั่วโมง', () => {
  assert.equal(E.quoteClaim({ itemCode: '2.9', variant: 'default', hours: 3 }).max, 9);
});
ok('ข้อ 1: เพดานต่อหลักสูตร 10 หน่วย (6 ชม. × 2 รายการในหลักสูตรเดียวกัน = 10)', () => {
  const ev = E.evaluate([
    cl({ id: 'a', itemCode: '1.1.1', variant: 'standard', hours: 6, requestedPoints: 6, activityDate: new Date(2026, 1, 1), courseKey: 'K1', approvedPoints: 6 }),
    cl({ id: 'b', itemCode: '1.1.1', variant: 'standard', hours: 6, requestedPoints: 6, activityDate: new Date(2026, 1, 2), courseKey: 'K1', approvedPoints: 6 }),
  ], lic, today);
  assert.equal(ev.approved.cat1, 10);
});
ok('ข้อ 2.3: เพดานรายข้อ 20 หน่วยต่อการต่ออายุ (ตัดรายการหลังสุด)', () => {
  const rows = [1, 2, 3].map((i) => cl({ id: 's' + i, itemCode: '2.3', variant: 'nat_first', requestedPoints: 8, approvedPoints: 8, activityDate: new Date(2026, i, 1), category: 'CAT1' }));
  const ev = E.evaluate(rows, lic, today);
  assert.equal(ev.approved.cat1, 20);
  assert.ok(ev.counted.at(-1).notes.length > 0);
});
ok('กิจกรรมนอกช่วงถือใบอนุญาตไม่นับ', () => {
  const ev = E.evaluate([cl({ id: 'o', itemCode: '1.1.1', variant: 'standard', hours: 6, requestedPoints: 6, activityDate: new Date(2021, 5, 1), approvedPoints: 6 })], lic, today);
  assert.equal(ev.approved.total, 0);
});
ok('ยกเว้น 2.2 ทั้งเล่ม ครบ 50 โดยไม่ต้องมีประเภทอื่น', () => {
  const ev = E.evaluate([cl({ id: 'b', itemCode: '2.2', variant: 'full_book', requestedPoints: 50, approvedPoints: 50, activityDate: new Date(2025, 3, 1) })], lic, today);
  assert.ok(ev.waiver.met);
  assert.ok(ev.meetsCredits);
});
ok('ยกเว้น 3.1 บัณฑิตศึกษา ครบ 50 และบังคับหมวด 1', () => {
  const ev = E.evaluate([cl({ id: 'g', itemCode: '3.1', variant: 'default', category: 'CAT2', requestedPoints: 50, approvedPoints: 50, activityDate: new Date(2024, 3, 1) })], lic, today);
  assert.ok(ev.waiver.met);
  assert.equal(ev.approved.cat1, 50);
});
ok('ไม่มียกเว้น: ต้องหมวด 1 ≥ 40 หมวด 2 ≥ 10 และ 2 ประเภท', () => {
  const ev = E.evaluate([
    cl({ id: 'p', itemCode: '2.1.1', variant: 'nat_first', requestedPoints: 40, approvedPoints: 40, activityDate: new Date(2025, 1, 1) }),
    cl({ id: 'q', itemCode: '4', variant: 'default', category: 'CAT2', hours: 10, requestedPoints: 10, approvedPoints: 10, activityDate: new Date(2025, 2, 1) }),
  ], lic, today);
  assert.equal(ev.approved.cat1, 5); // ข้อ 2.1.1 ระดับชาติ ชื่อแรก ได้สูงสุด 5 หน่วยต่อบทความ (เอนจินตัดจาก 40)
  assert.equal(ev.meetsCredits, false);
});
ok('ปุ่มขอประเมิน: ผ่านเกณฑ์ + ใบอนุญาตเหลือ ≤ 180 วัน เท่านั้น', () => {
  const claims = [
    cl({ id: 'w', itemCode: '2.2', variant: 'full_book', requestedPoints: 50, approvedPoints: 50, activityDate: new Date(2025, 3, 1) }),
  ];
  const far = E.evaluate(claims, { issuedAt: new Date(2022, 2, 15), expiresAt: new Date(2029, 2, 14) }, today);
  const near = E.evaluate(claims, lic, today); // เหลือ 102 วัน
  assert.equal(far.canApply, false);
  assert.equal(near.canApply, true);
});
ok('ข้อ 2.16 และ 2.18 นับได้ 1 รายการต่อการต่ออายุ', () => {
  const ev = E.evaluate([
    cl({ id: 'c1', itemCode: '2.16', variant: 'default', requestedPoints: 5, approvedPoints: 5, activityDate: new Date(2025, 1, 1) }),
    cl({ id: 'c2', itemCode: '2.16', variant: 'default', requestedPoints: 5, approvedPoints: 5, activityDate: new Date(2025, 2, 1) }),
  ], lic, today);
  assert.equal(ev.approved.total, 5);
});
console.log(`\n${n} tests passed`);
