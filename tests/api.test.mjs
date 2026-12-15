import assert from 'node:assert/strict';
import { makeEnv } from './support/gas-env.mjs';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('คำสั่งที่ไม่รู้จักตอบ ok:false', () => {
  const env = makeEnv();
  const r = env.call('nope', []);
  assert.equal(r.ok, false); assert.match(r.error, /ไม่รู้จักคำสั่ง/);
});

ok('seedDemo ไม่เปิดให้เรียกผ่าน API', () => {
  const env = makeEnv();
  assert.equal(env.call('seedDemo', []).ok, false);
});

ok('loadState ตอนยังไม่เคยเตรียมข้อมูลคืนค่าสตริงว่าง', () => {
  const env = makeEnv();
  const r = env.call('loadState', [env.token]);
  assert.equal(r.ok, true); assert.equal(r.data, '');
});

ok('loadState ไม่มีเซสชันถูกปฏิเสธ', () => {
  const env = makeEnv();
  const r = env.call('loadState', ['']);
  assert.equal(r.ok, false); assert.match(r.error, /กรุณาเข้าสู่ระบบ/);
});

ok('sendNotification ไม่มีผู้รับ คืน error', () => {
  const env = makeEnv();
  const r = env.call('sendNotification', [{ subject: 'ทดสอบ', body: 'x' }, env.token]);
  assert.equal(r.ok, false); assert.match(r.error, /ไม่มีผู้รับอีเมล/);
});

ok('sendNotification มีผู้รับ ส่งเมลและมี prefix ต้นแบบ', () => {
  const env = makeEnv();
  const r = env.call('sendNotification', [{ to: 'a@example.com', subject: 'ทดสอบ', body: 'x' }, env.token]);
  assert.equal(r.ok, true);
  assert.equal(env.mails.length, 1);
  assert.match(env.mails[0].subject, /^\[ต้นแบบ\] /);
});

ok('uploadEvidence ไฟล์ชนิดที่ไม่รองรับ คืน error', () => {
  const env = makeEnv();
  const r = env.call('uploadEvidence', ['AAAA', 'a.exe', 'application/x-msdownload', env.token]);
  assert.equal(r.ok, false); assert.match(r.error, /PDF, JPG และ PNG/);
});

console.log(`\nผ่านทั้งหมด ${n} กรณี`);
