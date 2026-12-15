// ทดสอบการนำเข้าสมาชิกจากไฟล์ CSV (เจ้าหน้าที่เท่านั้น ทำทั้งหมดหรือไม่ทำเลย)
import assert from 'node:assert/strict';
import { makeEnv, login, createAccount } from './support/gas-env.mjs';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const HEAD = 'รหัสสมาชิก,คำนำหน้า,ชื่อ-นามสกุล,เลขใบอนุญาต,เลขบัตรประชาชน,อีเมล,เบอร์โทร,ประเภทสมาชิก,วันที่ออกใบอนุญาต,วันหมดอายุ,สถานะ';
const LINE_A = 'S001,นางสาว,"ทดสอบ, หนึ่ง",0877,1101700000011,one@test.example,0811111111,ปริญญาตรี,01/06/2567,31/05/2569,ใช้งาน';
const LINE_B = 'S002,นาย,ทดสอบ สอง,1848,1101700000022,two@test.example,,ปริญญาโท,2024-01-10,2026-12-31,';
const csv = (...lines) => '﻿' + [HEAD, ...lines].join('\r\n') + '\r\n';

function setup() {
  const env = makeEnv();
  const rev = createAccount(env, { username: 'rev1', name: 'ผู้ตรวจ', email: 'r@x.test', role: 'ADMIN', subRole: 'REVIEWER' });
  createAccount(env, { username: 'mem1', name: 'สมาชิก', email: 'm@x.test', role: 'MEMBER', memberId: 'S001' });
  return { env, admin: env.token, rev: login(env, 'rev1', 'Pass-word-123'), mem: login(env, 'mem1', 'Pass-word-123') };
}
const members = (env, token) => {
  const r = env.call('loadState', [token]);
  assert.equal(r.ok, true);
  return r.data ? JSON.parse(r.data).members : [];
};

ok('ไฟล์ที่ไม่มีคอลัมน์ครบถูกปฏิเสธ', () => {
  const { env, admin } = setup();
  const r = env.call('previewMemberImport', [admin, '﻿รหัสสมาชิก,ชื่อ-นามสกุล\r\nS1,ทดสอบ\r\n']);
  assert.equal(r.ok, false);
  assert.match(r.error, /ไม่พบคอลัมน์/);
});

ok('ตรวจไฟล์ถูกต้อง: แปลงวันที่ พ.ศ. และ ค.ศ. และคงเลขที่มีศูนย์นำหน้า', () => {
  const { env, admin } = setup();
  const p = env.call('previewMemberImport', [admin, csv(LINE_A, LINE_B)]);
  assert.equal(p.ok, true); assert.equal(p.data.created, 2); assert.equal(p.data.errorCount, 0);
  const r = env.call('importMembers', [admin, csv(LINE_A, LINE_B)]);
  assert.equal(r.ok, true); assert.equal(r.data.created, 2);
  const a = members(env, admin).find(m => m.id === 'S001');
  assert.equal(a.name, 'ทดสอบ, หนึ่ง');
  assert.equal(a.licenseNo, '0877');
  assert.equal(a.citizenId, '1101700000011');
  assert.equal(a.expires, '2026-05-30T17:00:00.000Z');   // 31/05/2569 (พ.ศ.) = 31 พ.ค. 2026 เที่ยงคืนเวลาไทย
  assert.equal(a.status, 'ใช้งาน');
  const b = members(env, admin).find(m => m.id === 'S002');
  assert.equal(b.status, 'ใช้งาน');                       // สถานะว่าง = ใช้งาน
  assert.equal(b.phone, undefined);
});

ok('แถวที่มีอยู่แล้วถูกอัปเดต เฉพาะช่องที่ไม่ว่างในไฟล์', () => {
  const { env, admin } = setup();
  env.call('importMembers', [admin, csv(LINE_A)]);
  const before = members(env, admin).find(m => m.id === 'S001');
  env.call('importMembers', [admin, csv('S001,,ชื่อใหม่,0877,1101700000011,one@test.example,,,,,ระงับ')]);
  const after = members(env, admin).find(m => m.id === 'S001');
  assert.equal(after.name, 'ชื่อใหม่');
  assert.equal(after.status, 'ระงับ');
  assert.equal(after.phone, '0811111111');                 // ช่องว่างในไฟล์ไม่ลบค่าเดิม
  assert.equal(after.expires, before.expires);
  assert.equal(members(env, admin).length, 1);
});

ok('มีแถวผิดแม้แถวเดียว จะไม่เขียนอะไรเลย', () => {
  const { env, admin } = setup();
  env.call('importMembers', [admin, csv(LINE_A)]);
  const bad = 'S003,,ทดสอบ สาม,1234,123,bad-email,,,,31/02/2569,';
  const r = env.call('importMembers', [admin, csv(LINE_B, bad)]);
  assert.equal(r.ok, false);
  assert.match(r.error, /ยังไม่ได้นำเข้า/);
  assert.equal(members(env, admin).length, 1);
});

ok('ตรวจข้อผิดรายช่อง: เลขบัตรไม่ครบ อีเมลผิด วันที่ไม่มีจริง สถานะไม่รู้จัก', () => {
  const { env, admin } = setup();
  const p = env.call('previewMemberImport', [admin, csv(
    'S010,,ก,1,123,x@y,,,,31/02/2569,ไม่รู้',
  )]);
  assert.equal(p.ok, true); assert.equal(p.data.errorCount, 1);
  const msg = p.data.errors[0].message;
  assert.match(msg, /เลขบัตรประชาชน ต้องมี 13 หลัก/);
  assert.match(msg, /อีเมล รูปแบบไม่ถูกต้อง/);
  assert.match(msg, /วันหมดอายุ ต้องเป็นรูปแบบ/);
  assert.match(msg, /สถานะ ต้องเป็น/);
});

ok('รหัสซ้ำในไฟล์ และเลขบัตรซ้ำกับสมาชิกรหัสอื่น ถูกปฏิเสธ', () => {
  const { env, admin } = setup();
  env.call('importMembers', [admin, csv(LINE_A)]);
  const dupFile = env.call('previewMemberImport', [admin, csv(LINE_B, LINE_B)]);
  assert.match(dupFile.data.errors[0].message, /รหัสสมาชิกซ้ำในไฟล์/);
  const conflict = env.call('previewMemberImport', [admin, csv('S009,,ก,9999,1101700000011,a@b.cd,,,,31/12/2569,')]);
  assert.match(conflict.data.errors[0].message, /เลขบัตรประชาชนนี้เป็นของสมาชิกรหัสอื่นแล้ว/);
});

ok('ผู้ตรวจและสมาชิกนำเข้าไม่ได้', () => {
  const { env, rev, mem } = setup();
  assert.equal(env.call('previewMemberImport', [rev, csv(LINE_A)]).ok, false);
  assert.equal(env.call('importMembers', [rev, csv(LINE_A)]).ok, false);
  assert.equal(env.call('importMembers', [mem, csv(LINE_A)]).ok, false);
});

console.log(`\nผ่านทั้งหมด ${n} กรณี (นำเข้าสมาชิก)`);
