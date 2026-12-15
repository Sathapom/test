// ทดสอบการเก็บข้อมูลรายแถวและการกรอง/ตรวจสิทธิ์ตามบทบาท (Phase 2)
import assert from 'node:assert/strict';
import { makeEnv, login, createAccount } from './support/gas-env.mjs';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

const DATA = () => ({
  today: '2026-12-02T00:00:00.000Z',
  members: [{ id: 'M1', name: 'สมาชิก หนึ่ง', citizenId: '1' }, { id: 'M2', name: 'สมาชิก สอง' }],
  orgs: [{ id: 'O1', name: 'หน่วย 1' }, { id: 'O2', name: 'หน่วย 2' }],
  courses: [{ id: 'K1', orgId: 'O1', title: 'หลักสูตร 1' }, { id: 'K2', orgId: 'O2', title: 'หลักสูตร 2' }],
  claims: [
    { id: 'A1', memberId: 'M1', itemCode: '2.9', status: 'SUBMITTED', assigneeId: 'REV' },
    { id: 'A2', memberId: 'M2', itemCode: '2.9', status: 'SUBMITTED', assigneeId: 'OTHER' },
    { id: 'A3', memberId: 'M2', orgId: 'O1', itemCode: '2.9', status: 'APPROVED', assigneeId: 'ORG1' },
  ],
  assess: { M1: { status: 'DRAFT' }, M2: { status: 'PASSED' } },
  imports: [{ id: 'I1', orgId: 'O1' }, { id: 'I2', orgId: 'O2' }],
  announcements: [{ id: 'N1', title: 'ประกาศ' }],
  mails: [],
  reviewerMenus: ['rQueue'], ui: {}, pub: {}, approvedDbAdded: [], dbTypes: {},
});

/** ฉากทดสอบ: เจ้าหน้าที่บันทึกข้อมูลตั้งต้น แล้วสร้างบัญชีผู้ตรวจ สมาชิก และหน่วยงาน */
function scenario() {
  const env = makeEnv();
  const rev = createAccount(env, { username: 'rev1', name: 'ผู้ตรวจ', email: 'r@x.test', role: 'ADMIN', subRole: 'REVIEWER' });
  createAccount(env, { username: 'mem1', name: 'สมาชิก หนึ่ง', email: 'm1@x.test', role: 'MEMBER', memberId: 'M1' });
  createAccount(env, { username: 'mem2', name: 'สมาชิก สอง', email: 'm2@x.test', role: 'MEMBER', memberId: 'M2' });
  createAccount(env, { username: 'org1', name: 'หน่วย 1', email: 'o1@x.test', role: 'ORG', orgId: 'O1' });
  createAccount(env, { username: 'org2', name: 'หน่วย 2', email: 'o2@x.test', role: 'ORG', orgId: 'O2' });
  const tokens = {
    admin: env.token,
    rev: login(env, 'rev1', 'Pass-word-123'),
    mem1: login(env, 'mem1', 'Pass-word-123'),
    mem2: login(env, 'mem2', 'Pass-word-123'),
    org1: login(env, 'org1', 'Pass-word-123'),
    org2: login(env, 'org2', 'Pass-word-123'),
  };
  const data = DATA();
  data.claims[0].assigneeId = rev.id;
  const saved = env.call('saveState', [JSON.stringify(data), tokens.admin]);
  assert.equal(saved.ok, true);
  return { env, tokens, revId: rev.id };
}

const save = (env, token, obj) => env.call('saveState', [JSON.stringify(obj), token]);
const loadAs = (env, token) => {
  const r = env.call('loadState', [token]);
  assert.equal(r.ok, true, r.error);
  return JSON.parse(r.data);
};

ok('เจ้าหน้าที่บันทึกข้อมูลตั้งต้นได้และไม่มีรายการถูกปฏิเสธ', () => {
  const { env, tokens } = scenario();
  const r = env.call('saveState', [JSON.stringify(DATA()), tokens.admin]);
  assert.equal(r.data.denied, 0);
  const all = loadAs(env, tokens.admin);
  assert.equal(all.claims.length, 3);
  assert.equal(all.members.length, 2);
  assert.deepEqual(all.assess, { M1: { status: 'DRAFT' }, M2: { status: 'PASSED' } });
  assert.equal(all.assess.M1.memberId, undefined);
});

ok('สมาชิกเห็นเฉพาะข้อมูลของตนเอง', () => {
  const { env, tokens } = scenario();
  const m = loadAs(env, tokens.mem1);
  assert.deepEqual(m.members.map(x => x.id), ['M1']);
  assert.deepEqual(m.claims.map(x => x.id), ['A1']);
  assert.deepEqual(m.assess, { M1: { status: 'DRAFT' } });
  assert.equal(m.imports.length, 0);
  assert.equal(m.mails.length, 0);
  assert.equal(m.courses.length, 2);             // ข้อมูลอ้างอิงอ่านได้ทั้งหมด
  assert.equal(m.users.length, 1);               // เห็นเฉพาะบัญชีของตนเอง
});

ok('หน่วยงานเห็นเฉพาะกิจกรรมและการนำเข้าของตน แต่อ่านรายชื่อสมาชิกได้ทั้งหมด', () => {
  const { env, tokens } = scenario();
  const o = loadAs(env, tokens.org1);
  assert.deepEqual(o.claims.map(x => x.id), ['A3']);
  assert.deepEqual(o.imports.map(x => x.id), ['I1']);
  assert.deepEqual(o.courses.map(x => x.id), ['K1', 'K2']);
  assert.deepEqual(o.members, [{ id: 'M2', name: 'สมาชิก สอง' }]); // เฉพาะสมาชิกที่มีกิจกรรมกับหน่วยงานนี้ และไม่มีเลขบัตร/อีเมล
  assert.deepEqual(o.assess, {});
});

ok('ผู้ตรวจเห็นกิจกรรมทั้งหมด แต่แก้ได้เฉพาะรายการที่ assign ให้ตนเอง', () => {
  const { env, tokens, revId } = scenario();
  const r = loadAs(env, tokens.rev);
  assert.equal(r.claims.length, 3);
  const data = DATA();
  data.claims[0].assigneeId = revId;
  data.claims[0].status = 'APPROVED';            // ที่ได้รับมอบหมาย: แก้ได้
  data.claims[1].status = 'APPROVED';            // ของผู้อื่น: ปฏิเสธ
  const res = save(env, tokens.rev, { claims: data.claims });
  assert.equal(res.data.denied, 1);
  const all = loadAs(env, tokens.admin);
  assert.equal(all.claims.find(c => c.id === 'A1').status, 'APPROVED');
  assert.equal(all.claims.find(c => c.id === 'A2').status, 'SUBMITTED');
});

ok('ผู้ตรวจเปลี่ยนผู้รับผิดชอบของรายการที่ได้รับมอบหมายไม่ได้', () => {
  const { env, tokens, revId } = scenario();
  const claims = [{ id: 'A1', memberId: 'M1', itemCode: '2.9', status: 'SUBMITTED', assigneeId: 'SOMEONE' }];
  const res = save(env, tokens.rev, { claims });
  assert.equal(res.data.denied, 1);
  assert.equal(loadAs(env, tokens.admin).claims.find(c => c.id === 'A1').assigneeId, revId);
});

ok('สมาชิกแก้ข้อมูลของสมาชิกอื่นไม่ได้ (ถูกปฏิเสธและข้อมูลเดิมไม่เปลี่ยน)', () => {
  const { env, tokens } = scenario();
  const payload = { claims: [
    { id: 'A1', memberId: 'M1', itemCode: '2.9', status: 'WITHDRAWN', assigneeId: 'REV' },
    { id: 'A2', memberId: 'M2', itemCode: '2.9', status: 'WITHDRAWN', assigneeId: 'OTHER' },
  ] };
  const res = save(env, tokens.mem1, payload);
  assert.equal(res.data.denied, 1);
  const all = loadAs(env, tokens.admin);
  assert.equal(all.claims.find(c => c.id === 'A1').status, 'WITHDRAWN');
  assert.equal(all.claims.find(c => c.id === 'A2').status, 'SUBMITTED');
});

ok('สมาชิกสร้างกิจกรรมให้ตนเองได้ แต่สร้างให้สมาชิกคนอื่นไม่ได้', () => {
  const { env, tokens } = scenario();
  const mine = { id: 'A4', memberId: 'M1', itemCode: '2.1', status: 'SUBMITTED' };
  const other = { id: 'A5', memberId: 'M2', itemCode: '2.1', status: 'SUBMITTED' };
  const res = save(env, tokens.mem1, { claims: [{ id: 'A1', memberId: 'M1', itemCode: '2.9', status: 'SUBMITTED', assigneeId: 'REV' }, mine, other] });
  assert.equal(res.data.denied, 1);
  const ids = loadAs(env, tokens.admin).claims.map(c => c.id);
  assert.ok(ids.includes('A4')); assert.ok(!ids.includes('A5'));
});

ok('หน่วยงานนำเข้ากิจกรรมให้สมาชิกใดก็ได้ แต่ระบุหน่วยงานอื่นไม่ได้', () => {
  const { env, tokens } = scenario();
  const good = { id: 'A6', memberId: 'M1', orgId: 'O1', itemCode: '2.9', status: 'APPROVED' };
  const bad = { id: 'A7', memberId: 'M1', orgId: 'O2', itemCode: '2.9', status: 'APPROVED' };
  const own = loadAs(env, tokens.org1).claims;
  const res = save(env, tokens.org1, { claims: own.concat([good, bad]) });
  assert.equal(res.data.denied, 1);
  const ids = loadAs(env, tokens.admin).claims.map(c => c.id);
  assert.ok(ids.includes('A6')); assert.ok(!ids.includes('A7'));
});

ok('หน่วยงานไม่ลบกิจกรรมของตน แม้ไม่ได้ส่งมาในการบันทึก', () => {
  const { env, tokens } = scenario();
  save(env, tokens.org1, { claims: [] });
  assert.ok(loadAs(env, tokens.admin).claims.some(c => c.id === 'A3'));
});

ok('การบันทึกที่ไม่ได้ส่งคอลเลกชันมาจะไม่แตะคอลเลกชันนั้น', () => {
  const { env, tokens } = scenario();
  const r = save(env, tokens.admin, { today: '2026-12-03T00:00:00.000Z' });
  assert.equal(r.data.denied, 0);
  assert.equal(loadAs(env, tokens.admin).claims.length, 3);
});

ok('เจ้าหน้าที่ลบรายการที่ไม่ได้ส่งมาได้', () => {
  const { env, tokens } = scenario();
  const data = DATA(); data.claims = data.claims.filter(c => c.id !== 'A2');
  save(env, tokens.admin, data);
  assert.ok(!loadAs(env, tokens.admin).claims.some(c => c.id === 'A2'));
});

ok('สมาชิกบันทึกอีเมลใหม่ได้ แต่อ่านอีเมลไม่ได้', () => {
  const { env, tokens } = scenario();
  const mail = { at: '2026-12-15 10:00', to: 'a@x.test', subject: 'ทดสอบ', body: 'x', mode: 'ส่งจริง' };
  const r = save(env, tokens.mem1, { mails: [mail] });
  assert.equal(r.data.denied, 0);
  assert.equal(loadAs(env, tokens.mem1).mails.length, 0);
  assert.equal(loadAs(env, tokens.admin).mails.length, 1);
});

ok('การตั้งค่าแก้ได้เฉพาะเจ้าหน้าที่', () => {
  const { env, tokens } = scenario();
  save(env, tokens.mem1, { today: '2030-01-01T00:00:00.000Z' });
  assert.equal(loadAs(env, tokens.admin).today, '2026-12-02T00:00:00.000Z');
  save(env, tokens.admin, { today: '2026-12-20T00:00:00.000Z' });
  assert.equal(loadAs(env, tokens.mem2).today, '2026-12-20T00:00:00.000Z');
});

ok('ก่อนเตรียมข้อมูล การโหลดคืนค่าว่าง และการบันทึกของผู้ที่ไม่ใช่เจ้าหน้าที่ไม่ทำให้ถือว่าเตรียมแล้ว', () => {
  const env = makeEnv();
  createAccount(env, { username: 'mem9', name: 'ม', email: 'm9@x.test', role: 'MEMBER', memberId: 'M9' });
  const t = login(env, 'mem9', 'Pass-word-123');
  save(env, t, { members: [{ id: 'M9', name: 'ม' }] });
  assert.equal(env.call('loadState', [t]).data, '');
});

ok('ย้ายข้อมูลจากรูปแบบก้อนเดิมมาเป็นรายแถวด้วย migrateBlobToRows', () => {
  const env = makeEnv();
  env.run('setupSheet()');
  const legacy = DATA();
  legacy.claims = legacy.claims.map(c => Object.assign({}, c));
  env.ctx.LEGACY = JSON.stringify(legacy);
  env.run("SpreadsheetApp.openById(DB_SHEET_ID).getSheetByName('ระบบ').getRange(2, 1, 1, 2).setValues([['state#1', LEGACY]])");
  const msg = env.run('migrateBlobToRows()');
  assert.match(msg, /ย้ายข้อมูลแล้ว/);
  assert.equal(loadAs(env, env.token).claims.length, 3);
  const again = env.call('loadState', [env.token]);
  assert.notEqual(again.data, '');
});

console.log(`\nผ่านทั้งหมด ${n} กรณี (store)`);

ok('รายการที่ยาวเกินเพดานถูกปฏิเสธด้วยข้อความภาษาไทย และไม่บันทึกข้อมูลครึ่งทาง', () => {
  const { env, tokens } = scenario();
  const data = DATA();
  data.claims.push({ id: 'AX', memberId: 'M1', itemCode: '2.9', status: 'SUBMITTED', title: 'x'.repeat(50000) });
  const r = env.call('saveState', [JSON.stringify(data), tokens.admin]);
  assert.equal(r.ok, false);
  assert.match(r.error, /รายการใหญ่เกินไป/);
  assert.equal(loadAs(env, tokens.admin).claims.length, 3);
  assert.equal(loadAs(env, tokens.admin).members.length, 2); // ไม่มีคอลเลกชันใดถูกเขียนทับ
});


ok('หน่วยงานค้นสมาชิกด้วยเลขใบอนุญาตหรือเลขบัตรได้ และได้เฉพาะรหัสกับชื่อ', () => {
  const { env, tokens } = scenario();
  const byLicense = env.call('findMemberForOrg', [tokens.org1, '1001']);
  assert.equal(byLicense.ok, true);
  assert.equal(byLicense.data, null); // ยังไม่มีสมาชิกที่มีเลขใบอนุญาตนี้ จึงไม่พบ
  // ใส่เลขใบอนุญาตให้สมาชิก M1 แล้วค้นใหม่
  const data = DATA(); data.members[0].licenseNo = '1001'; data.members[0].citizenId = '3101700000001';
  save(env, tokens.admin, data);
  const a = env.call('findMemberForOrg', [tokens.org1, '1001']);
  assert.equal(a.ok, true);
  assert.deepEqual(a.data, { id: 'M1', name: 'สมาชิก หนึ่ง' });
  const b = env.call('findMemberForOrg', [tokens.org2, '3101700000001']);
  assert.deepEqual(b.data, { id: 'M1', name: 'สมาชิก หนึ่ง' });
});

ok('ค้นด้วยชื่อหรือรูปแบบอื่นไม่ได้ และผู้ที่ไม่ใช่หน่วยงานค้นไม่ได้', () => {
  const { env, tokens } = scenario();
  const byName = env.call('findMemberForOrg', [tokens.org1, 'สมาชิก']);
  assert.equal(byName.ok, false); assert.match(byName.error, /ให้ถูกต้อง/);
  const asMember = env.call('findMemberForOrg', [tokens.mem1, '1001']);
  assert.equal(asMember.ok, false); assert.match(asMember.error, /สิทธิ์ไม่เพียงพอ/);
});

ok('หน่วยงานบันทึกรายชื่อสมาชิกที่ฉายมาโดยไม่ถูกนับว่าปฏิเสธ และไม่เปลี่ยนข้อมูลสมาชิก', () => {
  const { env, tokens } = scenario();
  const before = loadAs(env, tokens.admin).members;
  const r = save(env, tokens.org1, { members: [{ id: 'M2', name: 'เปลี่ยนชื่อ' }, { id: 'M1', name: 'สมาชิก หนึ่ง' }], claims: loadAs(env, tokens.org1).claims });
  assert.equal(r.data.denied, 0);
  assert.deepEqual(loadAs(env, tokens.admin).members, before);
});

console.log('\nผ่านทั้งหมด (store เพิ่มเติม)');

ok('สร้างบัญชีสมาชิกต้องผูกกับรหัสสมาชิก และเข้าระบบแล้วได้รหัสสมาชิกกลับมา', () => {
  const env = makeEnv();
  const bad = env.call('adminCreateAccount', [env.token, { username: 'nolink', name: 'ไม่มีลิงก์', email: 'n@x.test', password: 'Pass-word-123', role: 'MEMBER' }]);
  assert.equal(bad.ok, false); assert.match(bad.error, /ผูกกับรหัสสมาชิก/);
  createAccount(env, { username: 'memlink', name: 'ผูกแล้ว', email: 'l@x.test', role: 'MEMBER', memberId: 'M7' });
  const t = login(env, 'memlink', 'Pass-word-123');
  const me = env.call('whoAmI', [t]);
  assert.equal(me.ok, true);
  assert.equal(me.data.memberId, 'M7');
});
