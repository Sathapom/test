// ทดสอบชั้นเรียกเซิร์ฟเวอร์ฝั่งหน้าเว็บ (src/js/04-transport.js) ด้วย fetch จำลอง
// รัน: node tests/transport.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('✓', name); };

function load(apiUrl, fetchImpl) {
  const ctx = { window: {}, fetch: fetchImpl, console, JSON, Promise, Error };
  vm.createContext(ctx);
  vm.runInContext(`var CPD_API_URL = ${JSON.stringify(apiUrl)};`, ctx);
  vm.runInContext(readFileSync('src/js/04-transport.js', 'utf8'), ctx);
  return ctx;
}

await ok('ไม่มี URL และไม่ได้อยู่ใน Apps Script → โหมดจำลอง', () => {
  const c = load('', () => { throw new Error('ไม่ควรเรียก fetch'); });
  assert.equal(vm.runInContext('HAS_SERVER()', c), false);
});

await ok('มี URL → HAS_SERVER เป็นจริง และส่ง POST แบบ text/plain พร้อม JSON', async () => {
  let seen = null;
  const c = load('https://example.test/exec', async (url, opts) => {
    seen = { url, opts };
    return { ok: true, status: 200, json: async () => ({ ok: true, data: 'สวัสดี' }) };
  });
  assert.equal(vm.runInContext('HAS_SERVER()', c), true);
  const data = await vm.runInContext("callServer('loadState', [])", c);
  assert.equal(data, 'สวัสดี');
  assert.equal(seen.url, 'https://example.test/exec');
  assert.equal(seen.opts.method, 'POST');
  assert.match(seen.opts.headers['Content-Type'], /^text\/plain/);
  assert.deepEqual(JSON.parse(seen.opts.body), { action: 'loadState', args: [''] }); // ยังไม่มีโทเคน จึงส่งค่าว่างต่อท้าย
});

await ok('ส่ง args ไปครบและคืนค่า data', async () => {
  let body = null;
  const c = load('https://example.test/exec', async (u, o) => { body = JSON.parse(o.body);
    return { ok: true, status: 200, json: async () => ({ ok: true, data: { at: 'x' } }) }; });
  const r = await vm.runInContext("callServer('uploadEvidence', ['AAA', 'a.pdf', 'application/pdf'])", c);
  assert.deepEqual(body.args, ['AAA', 'a.pdf', 'application/pdf', '']); // โทเคนต่อท้ายเสมอ (ว่างเมื่อยังไม่เข้าระบบ)
  assert.deepEqual(r, { at: 'x' });
});

await ok('ผลลัพธ์ ok:false → reject พร้อมข้อความจากเซิร์ฟเวอร์', async () => {
  const c = load('https://example.test/exec', async () => ({ ok: true, status: 200,
    json: async () => ({ ok: false, error: 'ไม่มีผู้รับอีเมล' }) }));
  await assert.rejects(vm.runInContext("callServer('sendNotification', [{}])", c), /ไม่มีผู้รับอีเมล/);
});

await ok('HTTP ไม่สำเร็จ → reject', async () => {
  const c = load('https://example.test/exec', async () => ({ ok: false, status: 500, json: async () => ({}) }));
  await assert.rejects(vm.runInContext("callServer('saveState', ['{}'])", c), /เซิร์ฟเวอร์ตอบ 500/);
});

console.log(`\nผ่านทั้งหมด ${n} กรณี`);
