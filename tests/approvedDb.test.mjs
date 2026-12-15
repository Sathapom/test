// ทดสอบโมดูลฐานข้อมูลกิจกรรมที่รับรองแล้ว (ใช้โค้ดที่คอมไพล์แล้ว)
// รัน: npm run build && node tests/approvedDb.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../build/rules/approvedDb.js');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('โมดูลฐานข้อมูลถูกคอมไพล์แล้ว', () => {
  assert.equal(A.APPROVED_DB_VERSION, 'db-1');
});

/* ---------- งาน 2: normalize และคีย์ภายใน ---------- */
ok('normText ยุบช่องว่างและการขึ้นบรรทัดใหม่', () => {
  assert.equal(A.normText('ก   ข\n\nค'), 'ก ข ค');
  assert.equal(A.normText('  x\r\ny  '), 'x y');
});
ok('dbKey เหมือนกันแม้ต่างกันที่ช่องว่างและการขึ้นบรรทัด', () => {
  const k1 = A.dbKey({ year: 2569, org: 'กลุ่มงานสังคมสงเคราะห์\nโรงพยาบาลเชียงรายประชานุเคราะห์', title: '  การประชุมเชิงปฏิบัติการ  “การพัฒนาเครือข่าย”', date: '2025-12-26' });
  const k2 = A.dbKey({ year: 2569, org: 'กลุ่มงานสังคมสงเคราะห์ โรงพยาบาลเชียงรายประชานุเคราะห์', title: 'การประชุมเชิงปฏิบัติการ “การพัฒนาเครือข่าย”', date: '2025-12-26' });
  assert.equal(k1, k2);
});
ok('dbKey ต่างกันเมื่อปีต่างกัน', () => {
  assert.notEqual(A.dbKey({ year: 2569, org: 'ก', title: 'ข', date: '2025-01-01' }), A.dbKey({ year: 2568, org: 'ก', title: 'ข', date: '2025-01-01' }));
});

/* ---------- งาน 3: แยกแถวจากชีต ---------- */
const sample = readFileSync(new URL('./fixtures/sheet-sample.txt', import.meta.url), 'utf8');
const parsed = A.parseSheetText(sample);
const rowsOf = (id) => parsed.rows.find(r => r.key.includes(id));
ok('ชีต 2569: แยกได้ 7 แถว ข้าม 2 แถวที่ไม่มีคะแนนที่ใช้ได้', () => {
  assert.equal(parsed.rows.length, 7);
  assert.equal(parsed.skipped.length, 2);
});
ok('ข้ามแถวที่คะแนนเป็น "-" ทั้งสองหมวด พร้อมเหตุผล', () => {
  const s = parsed.skipped.find(x => x.id === 'ID 99');
  assert.ok(s && s.reason.includes('ไม่มีคะแนน'));
});
ok('ข้ามแถวที่คะแนนเป็นข้อความ พร้อมเหตุผล', () => {
  const s = parsed.skipped.find(x => x.id === 'ID 98');
  assert.ok(s && s.reason.includes('ไม่ใช่ตัวเลข'));
});
ok('หมวด 1 = 5.5 และหมวด 2 = 0 สำหรับ ID 82 และแปลงวันที่พุทธศักราช', () => {
  const r = parsed.rows.find(x => x.org.startsWith('กลุ่มสงเคราะห์ทางสาธารณสุข') && x.title.includes('ครั้งที่ 1'));
  assert.equal(r.cat1, 5.5);
  assert.equal(r.cat2, 0);
  assert.equal(r.date, '2026-02-27');
  assert.equal(r.itemCode, '1.1.2');
  assert.equal(r.source, 'ชีต 2569');
  assert.equal(r.year, 2569);
});
ok('ID 85 อยู่หมวด 2 และได้รหัสข้อ 1.1.6', () => {
  const r = parsed.rows.find(x => x.org.startsWith('ชมรมจิตเวช'));
  assert.equal(r.cat1, 0); assert.equal(r.cat2, 3); assert.equal(r.itemCode, '1.1.6');
  assert.equal(r.date, '2025-10-18');
});
ok('ID 86 ที่หน่วยงานมีการขึ้นบรรทัดใหม่ ยังเป็นแถวเดียว และ normalize แล้ว', () => {
  const r = parsed.rows.find(x => x.title.includes('การพัฒนาเครือข่าย'));
  assert.equal(r.org, 'กลุ่มงานสังคมสงเคราะห์ โรงพยาบาลเชียงรายประชานุเคราะห์');
  assert.equal(r.cat1, 6);
  assert.equal(r.date, '2025-12-26');
});
ok('ประเภทกิจกรรมว่างยังนำเข้าได้ (itemCode = null)', () => {
  const r = parsed.rows.find(x => x.cat1 === 1 && x.itemCode === null);
  assert.ok(r);
});
ok('รหัสข้อย่อย 2.14.2 แมปเป็นข้อ 2.14 ที่มีในกฎ', () => {
  const r = parsed.rows.find(x => x.title.includes('บริการวิชาการระหว่างประเทศ'));
  assert.equal(r.itemCode, '2.14');
  assert.equal(r.cat1, 4);
});
ok('หมวด 2 ที่ยังไม่มีประเภทยังนำเข้าได้', () => {
  const r = parsed.rows.find(x => x.title.includes('หมวด 2 ที่ยังไม่ระบุประเภท'));
  assert.equal(r.cat2, 3); assert.equal(r.cat1, 0); assert.equal(r.itemCode, null);
});
ok('parseCsv รองรับเซลล์ที่มีเครื่องหมายคำพูดซ้อนและการขึ้นบรรทัดใหม่', () => {
  const recs = A.parseCsv('a,"b ""x""",\n"c\nd",e\n');
  assert.deepEqual(recs, [['a', 'b "x"', ''], ['c\nd', 'e']]);
});

/* ---------- งาน 4: คำนวณคะแนนจากฐานข้อมูลและตัดสินเส้นทาง ---------- */
const row = (over) => Object.assign({ key: 'k', year: 2569, org: 'o', title: 't', date: '2026-01-01', itemCode: '1.1.1', cat1: 6, cat2: 0, source: 'ชีต 2569' }, over);
ok('คะแนนตามฐานข้อมูลแสดงเต็มโดยไม่คิดตามชั่วโมงที่เข้าร่วม', () => {
  assert.equal(A.quoteFromDb(row({ cat1: 6 }), 'CAT1').points, 6);
  assert.equal(A.quoteFromDb(row({ cat1: 6, itemCode: '3.3' }), 'CAT1').points, 6);
});
ok('หมวดที่เลือกไม่มีคะแนน → error', () => {
  assert.ok(A.quoteFromDb(row({ cat1: 6, cat2: 0 }), 'CAT2').errors.length > 0);
});
ok('ข้อที่ไม่ใช่รายชั่วโมง (เช่น 2.14) ได้คะแนนตามแถว', () => {
  assert.equal(A.quoteFromDb(row({ itemCode: '2.14', cat1: 10 }), 'CAT1').points, 10);
});
ok('resolveSubmission เส้นทาง DB: ขอได้ไม่เกินเพดานของหมวดที่เลือก และไม่สนใจชั่วโมง', () => {
  const r = A.resolveSubmission({ route: 'DB', dbKey: 'k', dbRows: [row({ cat1: 6 })], itemCode: '', variant: null, hours: 1, quantity: 1, category: 'CAT1', requestedPoints: 4 });
  assert.equal(r.points, 4); assert.deepEqual(r.errors, []); assert.equal(r.source, 'DB'); assert.equal(r.itemCode, '1.1.1');
  const over = A.resolveSubmission({ route: 'DB', dbKey: 'k', dbRows: [row({ cat1: 6 })], itemCode: '', variant: null, hours: 1, quantity: 1, category: 'CAT1', requestedPoints: 99 });
  assert.equal(over.points, 0); assert.equal(over.errors.length, 1);
  const def = A.resolveSubmission({ route: 'DB', dbKey: 'k', dbRows: [row({ cat1: 6 })], itemCode: '', variant: null, hours: 1, quantity: 1, category: 'CAT1' });
  assert.equal(def.points, 6);
});
ok('แถวที่ยังไม่มีประเภท: สมาชิกต้องเลือกประเภท และคะแนนยังเป็นตามฐานข้อมูล', () => {
  const none = A.resolveSubmission({ route: 'DB', dbKey: 'k', dbRows: [row({ itemCode: null, cat1: 5 })], itemCode: '', variant: null, hours: 3, quantity: 1, category: 'CAT1' });
  assert.ok(none.errors.length > 0);
  const chosen = A.resolveSubmission({ route: 'DB', dbKey: 'k', dbRows: [row({ itemCode: null, cat1: 5 })], itemCode: '1.1.2', variant: null, hours: 3, quantity: 1, category: 'CAT1' });
  assert.deepEqual(chosen.errors, []); assert.equal(chosen.points, 5); assert.equal(chosen.itemCode, '1.1.2');
});
ok('resolveSubmission เส้นทาง DB: ไม่พบคีย์ → error', () => {
  const r = A.resolveSubmission({ route: 'DB', dbKey: 'ไม่มี', dbRows: [row({})], itemCode: '', variant: null, hours: 6, quantity: 1, category: 'CAT1' });
  assert.ok(r.errors.includes('ไม่พบรายการในฐานข้อมูล'));
});
ok('resolveSubmission เส้นทาง RULE: ขอเกินเพดานที่คำนวณได้ → error', () => {
  const r = A.resolveSubmission({ route: 'RULE', dbRows: [], itemCode: '1.1.1', variant: 'standard', hours: 6, quantity: 1, category: 'CAT1', requestedPoints: 7 });
  assert.ok(r.errors.length > 0);
});
ok('resolveSubmission เส้นทาง RULE: ไม่ระบุคะแนนที่ขอ ใช้เพดานที่คำนวณ', () => {
  const r = A.resolveSubmission({ route: 'RULE', dbRows: [], itemCode: '1.1.1', variant: 'standard', hours: 6, quantity: 1, category: 'CAT1' });
  assert.equal(r.points, 6); assert.deepEqual(r.errors, []); assert.equal(r.source, 'RULE');
});

/* ---------- งาน 5: ปรับคะแนนโดยผู้ตรวจ ---------- */
ok('adjustPoints: ขอเท่ากับเพดาน ไม่ต้องมีเหตุผล', () => {
  assert.deepEqual(A.adjustPoints(6, 6, null), { pts: 6 });
});
ok('adjustPoints: ขอเกินเพดาน ถูกตัดเหลือเพดานและมี error', () => {
  const r = A.adjustPoints(6, 9, 'เหตุผล');
  assert.equal(r.pts, 6); assert.equal(r.error, 'คะแนนเกินเพดาน');
});
ok('adjustPoints: ลดโดยไม่มีเหตุผล → error', () => {
  const r = A.adjustPoints(6, 4, '   ');
  assert.equal(r.error, 'ต้องกรอกเหตุผลเมื่อลดคะแนน');
});
ok('adjustPoints: ลดพร้อมเหตุผล ผ่าน', () => {
  assert.deepEqual(A.adjustPoints(6, 4, 'เข้าร่วมไม่ครบ'), { pts: 4 });
});
ok('adjustPoints: ค่าติดลบหรือ NaN เป็น 0', () => {
  assert.equal(A.adjustPoints(6, -3, 'x').pts, 0);
  assert.equal(A.adjustPoints(6, NaN, 'x').pts, 0);
});

/* ---------- งาน 6: เกณฑ์เลื่อนระดับรายการรายบุคคล ---------- */
const ap = (i, over = {}) => Object.assign({ key: 'K', category: 'CAT1', points: 3, claimId: 'A' + i }, over);
ok('เลื่อนระดับเมื่ออนุมัติซ้ำ 5 ครั้งด้วยคะแนนและหมวดเดียวกัน', () => {
  const c = A.promotionCandidate([1, 2, 3, 4, 5].map(i => ap(i)));
  assert.equal(c.count, 5); assert.equal(c.key, 'K'); assert.equal(c.points, 3);
  assert.equal(c.source, 'บันทึกจากระบบ (ยื่นรายบุคคล อนุมัติ 5 ครั้ง)');
});
ok('ไม่เลื่อนระดับเมื่อ 4 ครั้งเหมือนกันและ 1 ครั้งคะแนนต่าง', () => {
  const list = [1, 2, 3, 4].map(i => ap(i)).concat([ap(5, { points: 2 })]);
  assert.equal(A.promotionCandidate(list), null);
});
ok('หมวดต่างกันแม้คะแนนเท่ากันไม่นับรวม', () => {
  const list = [1, 2, 3].map(i => ap(i, { category: 'CAT1' })).concat([4, 5].map(i => ap(i, { category: 'CAT2' })));
  assert.equal(A.promotionCandidate(list), null);
});
ok('ค่าเริ่มต้นเกณฑ์คือ 5 และรับค่าอื่นได้', () => {
  assert.equal(A.promotionCandidate([ap(1), ap(2)], 2).count, 2);
});

/* ---------- งาน 7: ข้อมูลตั้งต้น ---------- */
import { runInNewContext } from 'node:vm';
const seedText = readFileSync(new URL('../src/js/00-approved-db-seed.js', import.meta.url), 'utf8');
const SEED = runInNewContext(seedText + ';APPROVED_DB_SEED', {});
ok('ข้อมูลตั้งต้นมีคีย์ไม่ซ้ำและทุกแถวมีแหล่งที่มา', () => {
  const keys = SEED.map(r => r.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(SEED.every(r => r.source && r.source.startsWith('ชีต ')));
});
// ตัวเลข 544 = ผลการนำเข้าครั้งล่าสุดจาก tools/import-sheet.mjs (หลังตัดคีย์ซ้ำ 1 แถว) ถ้าสร้างข้อมูลใหม่ให้ปรับตัวเลขนี้
ok('จำนวนข้อมูลตั้งต้นตรงกับผลการนำเข้าครั้งล่าสุด', () => {
  assert.equal(SEED.length, 544);
});

console.log(`\n${n} tests passed`);
