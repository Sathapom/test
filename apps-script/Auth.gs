/**
 * ระบบยืนยันตัวตน · เฟส 1 (ใช้ชีตเดียวกับ DB_SHEET_ID)
 *
 *  - รหัสผ่าน รหัสยืนยันอีเมล และโทเคนเซสชันเก็บเป็นแฮชเท่านั้น ไม่เก็บตัวอักษรจริง
 *  - เข้าสู่ระบบ 2 ขั้น: ชื่อผู้ใช้ + รหัสผ่าน แล้วรหัส 6 หลักที่ส่งไปอีเมลของบัญชี (อายุ 10 นาที)
 *  - ใส่รหัสผิด 5 ครั้งติดกัน ล็อกบัญชี 15 นาที
 *  - เซสชันมีอายุ 8 ชั่วโมง ออกจากระบบแล้วโทเคนใช้ไม่ได้
 *  - ฟังก์ชันที่เปลี่ยนข้อมูลสำคัญใช้ LockService กันการเขียนชนกัน
 *
 * ฟังก์ชันที่เรียกจากหน้าเว็บ (ผ่าน API หรือ google.script.run) ได้แก่
 *   login(username, password)              → {challengeId, emailHint}
 *   verifyLogin(challengeId, code)         → {token, user, expiresAt}
 *   logout(token)
 *   whoAmI(token)                          → user
 *   changePassword(token, oldPwd, newPwd)  → ออกจากระบบทุกเครื่อง ต้องเข้าใหม่
 *   adminCreateAccount(token, acct)        → เฉพาะผู้ดูแลระบบ (ADMIN ที่ไม่ใช่ REVIEWER)
 *   adminResetPassword(token, userId, newPwd)
 *
 * ฟังก์ชันสำหรับรันจาก Apps Script Editor เท่านั้น (ไม่อยู่ใน API)
 *   setupAuth()                            สร้างชีตของระบบยืนยันตัวตน
 *   bootstrapAdmin(username, pwd, email, name)  สร้างผู้ดูแลระบบคนแรก (ทำได้เมื่อยังไม่มี ADMIN)
 */

const AUTH_TABS = {
  cred: { name: 'รหัสผ่าน', cols: ['userId', 'username', 'salt', 'hash', 'failCount', 'lockedUntil', 'updatedAt'] },
  chal: { name: 'คำขอเข้าสู่ระบบ', cols: ['challengeId', 'userId', 'salt', 'codeHash', 'expiresAt', 'attempts'] },
  sess: { name: 'เซสชัน', cols: ['tokenHash', 'userId', 'createdAt', 'expiresAt'] },
};
const AUTH_HASH_ROUNDS = 5000;      // จำนวนรอบการแฮชรหัสผ่าน (Apps Script ไม่มี PBKDF2/bcrypt ในตัว)
const AUTH_MAX_FAILS = 5;
const AUTH_LOCK_MINUTES = 15;
const AUTH_CHALLENGE_MINUTES = 10;
const AUTH_SESSION_HOURS = 8;
const AUTH_MIN_PASSWORD = 10;
const AUTH_ROLES = ['MEMBER', 'ORG', 'LEAD', 'ADMIN'];
const AUTH_GENERIC_ERROR = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';

/* ---------- การเข้าสู่ระบบ ---------- */

function login(username, password) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const user = findUserByName_(String(username || '').trim());
    const cred = user ? findCred_(user.id) : null;
    if (!user || !user.active || !cred || !user.email) throw new Error(AUTH_GENERIC_ERROR);
    if (Number(cred.lockedUntil) > Date.now()) throw new Error('บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ภายหลัง');
    if (hashPassword_(String(password || ''), cred.salt) !== cred.hash) {
      cred.failCount = Number(cred.failCount || 0) + 1;
      if (cred.failCount >= AUTH_MAX_FAILS) {
        cred.lockedUntil = Date.now() + AUTH_LOCK_MINUTES * 60000;
        cred.failCount = 0;
      }
      putRow_(sheetOf_(AUTH_TABS.cred), AUTH_TABS.cred.cols, cred, cred._row);
      throw new Error(AUTH_GENERIC_ERROR);
    }
    cred.failCount = 0;
    cred.lockedUntil = 0;
    putRow_(sheetOf_(AUTH_TABS.cred), AUTH_TABS.cred.cols, cred, cred._row);

    const code = newOtp_();
    const salt = newSalt_();
    const challengeId = newToken_().slice(0, 24);
    putRow_(sheetOf_(AUTH_TABS.chal), AUTH_TABS.chal.cols, {
      challengeId: challengeId, userId: user.id, salt: salt, codeHash: hashPassword_(code, salt),
      expiresAt: Date.now() + AUTH_CHALLENGE_MINUTES * 60000, attempts: 0,
    });
    MailApp.sendEmail({
      to: user.email,
      subject: SUBJECT_PREFIX + 'รหัสยืนยันการเข้าสู่ระบบ',
      body: 'รหัสยืนยันของคุณคือ ' + code + '\nรหัสมีอายุ ' + AUTH_CHALLENGE_MINUTES + ' นาที\nหากคุณไม่ได้เป็นผู้เข้าสู่ระบบ กรุณาแจ้งผู้ดูแลระบบ',
      htmlBody: mailHtml_('รหัสยืนยันการเข้าสู่ระบบ', 'รหัสยืนยันของคุณคือ ' + code + '\nรหัสมีอายุ ' + AUTH_CHALLENGE_MINUTES + ' นาที\nหากคุณไม่ได้เป็นผู้เข้าสู่ระบบ กรุณาแจ้งผู้ดูแลระบบ'),
      name: 'ระบบการศึกษาต่อเนื่อง (ต้นแบบ)',
    });
    return { challengeId: challengeId, emailHint: maskEmail_(user.email) };
  } finally {
    lock.releaseLock();
  }
}

function verifyLogin(challengeId, code) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const chalSh = sheetOf_(AUTH_TABS.chal);
    const chal = rowsOf_(chalSh, AUTH_TABS.chal.cols).find(r => r.challengeId === String(challengeId || ''));
    if (!chal || Number(chal.expiresAt) < Date.now() || Number(chal.attempts) >= AUTH_MAX_FAILS) {
      throw new Error('รหัสยืนยันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่');
    }
    if (hashPassword_(String(code || '').trim(), chal.salt) !== chal.codeHash) {
      chal.attempts = Number(chal.attempts) + 1;
      putRow_(chalSh, AUTH_TABS.chal.cols, chal, chal._row);
      throw new Error('รหัสยืนยันไม่ถูกต้อง');
    }
    chal.expiresAt = 0;   // ใช้ได้ครั้งเดียว
    putRow_(chalSh, AUTH_TABS.chal.cols, chal, chal._row);

    const user = findUser_(chal.userId);
    if (!user || !user.active) throw new Error('บัญชีนี้ไม่สามารถใช้งานได้');
    const token = newToken_() + newToken_();
    const expiresAt = Date.now() + AUTH_SESSION_HOURS * 3600000;
    putRow_(sheetOf_(AUTH_TABS.sess), AUTH_TABS.sess.cols, {
      tokenHash: digest_(token), userId: user.id, createdAt: Date.now(), expiresAt: expiresAt,
    });
    return { token: token, user: publicUser_(user), expiresAt: expiresAt };
  } finally {
    lock.releaseLock();
  }
}

function logout(token) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheetOf_(AUTH_TABS.sess);
    const s = rowsOf_(sh, AUTH_TABS.sess.cols).find(r => r.tokenHash === digest_(String(token || '')));
    if (s) { s.expiresAt = 0; putRow_(sh, AUTH_TABS.sess.cols, s, s._row); }
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function whoAmI(token) {
  return publicUser_(requireSession_(token));
}

function changePassword(token, oldPassword, newPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const user = requireSession_(token);
    const cred = findCred_(user.id);
    if (!cred || hashPassword_(String(oldPassword || ''), cred.salt) !== cred.hash) throw new Error('รหัสผ่านเดิมไม่ถูกต้อง');
    checkNewPassword_(newPassword);
    setCredential_(user.id, user.username, newPassword);
    revokeSessions_(user.id);
    return { ok: true, message: 'เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบใหม่' };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- ผู้ดูแลระบบ ---------- */

function adminCreateAccount(token, acct) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    requireStaffAdmin_(token);
    const username = String((acct && acct.username) || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{4,30}$/.test(username)) throw new Error('ชื่อผู้ใช้ต้องเป็นอักษรอังกฤษ ตัวเลข . _ - ยาว 4-30 ตัว');
    if (findUserByName_(username)) throw new Error('มีชื่อผู้ใช้นี้แล้ว');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(acct.email || ''))) throw new Error('อีเมลไม่ถูกต้อง');
    if (AUTH_ROLES.indexOf(acct.role) < 0) throw new Error('บทบาทไม่ถูกต้อง');
    if (acct.role === 'MEMBER' && !acct.memberId) throw new Error('บัญชีสมาชิกต้องผูกกับรหัสสมาชิก');
    if (acct.role === 'ORG' && !acct.orgId) throw new Error('บัญชีหน่วยงานต้องผูกกับหน่วยงาน');
    checkNewPassword_(acct.password);
    const id = 'U' + newToken_().slice(0, 8);
    appendUser_({
      id: id, role: acct.role, subRole: acct.subRole || '', name: String(acct.name || username),
      username: username, email: String(acct.email), orgId: acct.orgId || '', active: true, memberId: acct.memberId || '',
    });
    setCredential_(id, username, acct.password);
    return { id: id, username: username };
  } finally {
    lock.releaseLock();
  }
}

function adminResetPassword(token, userId, newPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    requireStaffAdmin_(token);
    const user = findUser_(userId);
    if (!user) throw new Error('ไม่พบผู้ใช้');
    checkNewPassword_(newPassword);
    setCredential_(user.id, user.username, newPassword);
    revokeSessions_(user.id);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- เรียกจาก Apps Script Editor เท่านั้น ---------- */

function setupAuth() {
  sheetOf_(AUTH_TABS.cred); sheetOf_(AUTH_TABS.chal); sheetOf_(AUTH_TABS.sess);
  return 'ตั้งค่าชีตยืนยันตัวตนแล้ว';
}

function bootstrapAdmin(username, password, email, name) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const hasAdmin = readSheet_(sheetOf_(USERS_TAB()), USERS_KEYS()).some(u => u.role === 'ADMIN' && u.subRole !== 'REVIEWER');
    if (hasAdmin) throw new Error('มีผู้ดูแลระบบอยู่แล้ว ใช้ adminCreateAccount แทน');
    const id = 'U' + newToken_().slice(0, 8);
    const uname = String(username).trim().toLowerCase();
    appendUser_({ id: id, role: 'ADMIN', subRole: 'ADMIN', name: name || uname, username: uname, email: email, orgId: '', active: true });
    checkNewPassword_(password);
    setCredential_(id, uname, password);
    return { id: id, username: uname };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- ตัวช่วย ---------- */

/** ตรวจโทเคนเซสชัน คืนข้อมูลผู้ใช้จากชีต ไม่รับบทบาทจากหน้าเว็บ */
function requireSession_(token) {
  if (!token) throw new Error('กรุณาเข้าสู่ระบบ');
  const s = rowsOf_(sheetOf_(AUTH_TABS.sess), AUTH_TABS.sess.cols).find(r => r.tokenHash === digest_(String(token)));
  if (!s || Number(s.expiresAt) < Date.now()) throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  const user = findUser_(s.userId);
  if (!user || !user.active) throw new Error('บัญชีนี้ไม่สามารถใช้งานได้');
  return user;
}

function requireStaffAdmin_(token) {
  const u = requireSession_(token);
  if (u.role !== 'ADMIN' || u.subRole === 'REVIEWER') throw new Error('สิทธิ์ไม่เพียงพอ');
  return u;
}

function checkNewPassword_(pwd) {
  const p = String(pwd || '');
  if (p.length < AUTH_MIN_PASSWORD) throw new Error('รหัสผ่านต้องยาวอย่างน้อย ' + AUTH_MIN_PASSWORD + ' ตัวอักษร');
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) throw new Error('รหัสผ่านต้องมีทั้งตัวอักษรและตัวเลข');
}

function setCredential_(userId, username, password) {
  const sh = sheetOf_(AUTH_TABS.cred);
  const salt = newSalt_();
  const existing = findCred_(userId);
  putRow_(sh, AUTH_TABS.cred.cols, {
    userId: userId, username: username, salt: salt, hash: hashPassword_(String(password), salt),
    failCount: 0, lockedUntil: 0, updatedAt: Date.now(),
  }, existing ? existing._row : null);
}

function revokeSessions_(userId) {
  const sh = sheetOf_(AUTH_TABS.sess);
  rowsOf_(sh, AUTH_TABS.sess.cols).filter(r => r.userId === userId && Number(r.expiresAt) > Date.now())
    .forEach(r => { r.expiresAt = 0; putRow_(sh, AUTH_TABS.sess.cols, r, r._row); });
}

function hashPassword_(password, salt) {
  let h = salt + password;
  for (let i = 0; i < AUTH_HASH_ROUNDS; i++) h = digest_(h + salt);
  return h;
}

function digest_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map(b => ((b & 0xff) + 0x100).toString(16).slice(1)).join('');
}

function newToken_() { return Utilities.getUuid().replace(/-/g, ''); }
function newSalt_() { return newToken_().slice(0, 32); }
function newOtp_() {
  const n = parseInt(newToken_().slice(0, 12), 16) % 1000000;
  return ('00000' + n).slice(-6);
}
function maskEmail_(email) {
  const [name, domain] = String(email).split('@');
  return name.slice(0, 2) + '•••@' + domain;
}
function publicUser_(u) {
  return { id: u.id, name: u.name, role: u.role, subRole: u.subRole || '', orgId: u.orgId || '', memberId: u.memberId || '', username: u.username };
}

/** อ่านแถวทั้งหมดของชีต โดยใช้ลำดับคอลัมน์ตาม keys */
function readSheet_(sh, keys) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, keys.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    keys.forEach((k, j) => { o[k] = r[j]; });
    return o;
  });
}
function rowsOf_(sh, keys) { return readSheet_(sh, keys); }

/** เขียนแถว: row = null เพิ่มท้ายชีต, มีค่า = เขียนทับแถวนั้น */
function putRow_(sh, keys, obj, row) {
  const vals = keys.map(k => (obj[k] === undefined || obj[k] === null) ? '' : obj[k]);
  if (row) sh.getRange(row, 1, 1, keys.length).setValues([vals]);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, keys.length).setValues([vals]);
}

/** ชีตที่ระบบยืนยันตัวตนใช้ (สร้างพร้อมหัวตารางถ้ายังไม่มี) */
function sheetOf_(def) {
  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  let sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function USERS_TAB() { return TABS.find(t => t.key === 'users'); }
function USERS_KEYS() { return USERS_TAB().cols.map(c => c[0]); }
function findUser_(id) { return readSheet_(sheetOf_(USERS_TAB()), USERS_KEYS()).find(u => u.id === id) || null; }
function findUserByName_(name) {
  return readSheet_(sheetOf_(USERS_TAB()), USERS_KEYS()).find(u => String(u.username).toLowerCase() === name.toLowerCase()) || null;
}
function findCred_(userId) {
  return readSheet_(sheetOf_(AUTH_TABS.cred), AUTH_TABS.cred.cols).find(c => c.userId === userId) || null;
}
/** เพิ่มผู้ใช้ในชีต "ผู้ใช้" (ชีตนี้เป็นของเซิร์ฟเวอร์ หน้าเว็บบันทึกทับไม่ได้) */
function appendUser_(u) {
  const sh = sheetOf_(USERS_TAB());
  const keys = USERS_KEYS();
  const width = Math.max(sh.getLastColumn(), keys.length + 1);
  const row = keys.map(k => (u[k] === undefined || u[k] === null) ? '' : u[k]).concat([JSON.stringify(u)]);
  sh.getRange(sh.getLastRow() + 1, 1, 1, width).setValues([row.concat(Array(width - row.length).fill(''))]);
}
