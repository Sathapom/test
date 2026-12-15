// ทดสอบข้อมูลสาธารณะสำหรับผู้เยี่ยมชม (ไม่ต้องเข้าสู่ระบบ)
import assert from 'node:assert/strict';
import { makeEnv, login, createAccount } from './support/gas-env.mjs';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('ก่อนเริ่มระบบ คืนค่าว่าง และหลังเริ่มระบบคืนเฉพาะกิจกรรมที่รับรองกับข่าว', () => {
  const env = makeEnv();
  const before = env.call('loadPublicState', []);
  assert.equal(before.ok, true); assert.equal(before.data, '');
  createAccount(env, { username: 'mem1', name: 'สมาชิก', email: 'm@x.test', role: 'MEMBER', memberId: 'M1' });
  const data = {
    today: '2026-12-02T00:00:00.000Z',
    members: [{ id: 'M1', name: 'ห้ามเปิดเผย', citizenId: '1101700000011' }],
    orgs: [{ id: 'O1', name: 'หน่วยทดสอบ', contact: 'ภายใน', email: 'secret@x.test' }], courses: [{ id: 'K1', title: 'หลักสูตรอนุมัติ', status: 'APPROVED', startDate: '2026-12-20', endDate: '2026-12-21', orgId: 'O1', contactEmail: 'hidden@x.test', internalNote: 'ภายใน' }, { id: 'K2', title: 'ยังรอ', status: 'SUBMITTED', startDate: '2026-12-22' }], claims: [{ id: 'A1', memberId: 'M1', status: 'APPROVED' }], assess: {}, imports: [],
    pub: [{ id: 'CPD-1', title: 'อบรมสาธารณะ', org: 'สถาบัน', date: '2026-12-20' }],
    announcements: [{ id: 'N1', title: 'ประกาศ', body: 'ข้อความ' }],
    mails: [], reviewerMenus: ['rQueue'], ui: {}, approvedDbAdded: [], dbTypes: {},
  };
  const saved = env.call('saveState', [JSON.stringify(data), env.token]);
  assert.equal(saved.ok, true);
  const r = env.call('loadPublicState', []);
  assert.equal(r.ok, true);
  const out = JSON.parse(r.data);
  assert.deepEqual(Object.keys(out).sort(), ['announcements', 'courses', 'orgs', 'pub']);
  assert.deepEqual(out.courses.map(k => k.id), ['K1']);
  assert.equal(out.courses[0].contactEmail, undefined);
  assert.equal(out.courses[0].internalNote, undefined);
  assert.deepEqual(out.orgs, [{ id: 'O1', name: 'หน่วยทดสอบ' }]);
  assert.equal(out.pub[0].title, 'อบรมสาธารณะ');
  assert.equal(out.announcements[0].title, 'ประกาศ');
  assert.equal(JSON.stringify(out).includes('ห้ามเปิดเผย'), false);
});

console.log(`\nผ่านทั้งหมด ${n} กรณี (ข้อมูลสาธารณะ)`);
