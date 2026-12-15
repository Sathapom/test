// สภาพแวดล้อมจำลองของ Apps Script สำหรับทดสอบฝั่งเซิร์ฟเวอร์ (ชีต, เมล, ล็อก, ยูทิลิตี้)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';

// ลำดับโหลดให้ตรงกับการรวมไฟล์ของ Apps Script (ฟังก์ชันถูกยกขึ้นเป็นสากลในสคริปต์เดียวกัน)
const SOURCES = ['apps-script/Auth.gs', 'apps-script/Store.gs', 'apps-script/Code.gs'];

function makeSheet(name) {
  const sh = { name, grid: [] };
  sh.getLastRow = () => sh.grid.length;
  sh.getLastColumn = () => Math.max(0, ...sh.grid.map(r => r.length));
  sh.setName = (nm) => { sh.name = nm; return sh; };
  sh.setFrozenRows = () => sh; sh.autoResizeColumns = () => sh;
  sh.getRange = (row, col, nr = 1, nc = 1) => {
    const cells = {
      setValues(v) {
        v.forEach((r, i) => {
          sh.grid[row - 1 + i] = sh.grid[row - 1 + i] || [];
          r.forEach((x, j) => { sh.grid[row - 1 + i][col - 1 + j] = x; });
        });
        return cells;
      },
      getValues() {
        const out = [];
        for (let i = 0; i < nr; i++) {
          const src = sh.grid[row - 1 + i] || [];
          const r = [];
          for (let j = 0; j < nc; j++) r.push(src[col - 1 + j] ?? '');
          out.push(r);
        }
        return out;
      },
      clearContent() {
        for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
          if (sh.grid[row - 1 + i]) sh.grid[row - 1 + i][col - 1 + j] = '';
        }
        return cells;
      },
      setFontWeight() { return cells; }, setBackground() { return cells; }, setFontColor() { return cells; },
    };
    return cells;
  };
  return sh;
}

/** สร้างสภาพแวดล้อม: โหลดไฟล์ฝั่งเซิร์ฟเวอร์ทั้งหมด และสร้างบัญชีเจ้าหน้าที่ผู้ดูแลหนึ่งบัญชี */
export function makeEnv({ bootstrap = true } = {}) {
  const tabs = {};
  const ss = {
    getSheetByName: (n) => tabs[n] || null,
    insertSheet: (n) => (tabs[n] = makeSheet(n)),
  };
  const mails = [];
  const ctx = {
    SpreadsheetApp: { openById: () => ss },
    Utilities: {
      formatDate: (d) => new Date(d).toISOString().slice(0, 16).replace('T', ' '),
      base64Decode: () => [], newBlob: () => ({}),
      DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
      computeDigest: (alg, text) => Array.from(createHash('sha256').update(String(text), 'utf8').digest(), b => (b > 127 ? b - 256 : b)),
      getUuid: () => randomUUID(),
    },
    CacheService: (() => {
      const store = new Map();
      const cache = { get: (k) => (store.has(k) ? store.get(k) : null), put: (k, v) => store.set(k, String(v)) };
      return { getScriptCache: () => cache };
    })(),
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => mails.push(m) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => ({ createFile: () => ({ getId: () => 'f1', getUrl: () => 'u' }) }) },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(s) { const o = { s, setMimeType() { return o; }, getContent() { return s; } }; return o; },
    },
    HtmlService: {}, JSON, Date, Math, Object, Array, String, Number, Error, console,
  };
  vm.createContext(ctx);
  for (const f of SOURCES) vm.runInContext(readFileSync(f, 'utf8'), ctx);

  const call = (action, args) => {
    const body = JSON.stringify({ action, args });
    return JSON.parse(vm.runInContext('doPost(e).getContent()', Object.assign(ctx, { e: { postData: { contents: body } } })));
  };
  // เรียกฟังก์ชันภายในของไฟล์ฝั่งเซิร์ฟเวอร์โดยตรง (เช่น migrateBlobToRows จาก Editor)
  const run = (expr) => vm.runInContext(expr, ctx);

  if (bootstrap) run("setupAuth(); bootstrapAdmin('admin.test', 'Test-pass-123', 'admin@example.com', 'ผู้ดูแลทดสอบ');");
  const env = { call, run, tabs, mails, ctx };
  if (bootstrap) {
    env.token = login(env, 'admin.test', 'Test-pass-123');
    mails.length = 0; // ไม่นับเมลรหัสยืนยันของการเข้าระบบครั้งแรก
  }
  return env;
}

/** เข้าระบบด้วยชื่อผู้ใช้และรหัสผ่าน แล้วอ่านรหัสยืนยันจากเมลล่าสุด คืนโทเคนเซสชัน */
export function login(env, username, password) {
  const ch = env.call('login', [username, password]);
  if (!ch.ok) throw new Error('login: ' + ch.error);
  const otp = env.mails[env.mails.length - 1].body.match(/(\d{6})/)[1];
  const r = env.call('verifyLogin', [ch.data.challengeId, otp]);
  if (!r.ok) throw new Error('verifyLogin: ' + r.error);
  return r.data.token;
}

/** สร้างบัญชีผ่าน API ของเจ้าหน้าที่ผู้ดูแล */
export function createAccount(env, acct) {
  const r = env.call('adminCreateAccount', [env.token, Object.assign({ password: 'Pass-word-123' }, acct)]);
  if (!r.ok) throw new Error('adminCreateAccount: ' + r.error);
  return r.data;
}
