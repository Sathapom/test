/**
 * Store.gs — เก็บข้อมูลเป็นรายแถว และกรองข้อมูลตามบทบาท (Phase 2)
 *
 * หลักการ
 *  - แต่ละคอลเลกชัน (สมาชิก, หน่วยงาน, กิจกรรม, ...) มีชีตของตัวเอง หนึ่งแถวต่อหนึ่งรายการ
 *    คอลัมน์สุดท้ายเก็บ JSON ของรายการทั้งก้อน ใช้เป็นข้อมูลจริง (ส่วนคอลัมน์อื่นไว้อ่านง่ายในชีต)
 *  - loadState  คืนเฉพาะรายการที่ผู้ใช้มีสิทธิ์อ่าน (กรองตามบทบาทที่เซิร์ฟเวอร์ยืนยัน)
 *  - saveState  เปรียบเทียบกับแถวเดิม อัปเดตเฉพาะแถวที่เปลี่ยน และข้ามรายการที่ผู้ใช้ไม่มีสิทธิ์เขียน
 *               (นับจำนวนที่ถูกข้ามใน denied เพื่อแจ้งหน้าเว็บ) รายการที่ไม่ได้ส่งมาจะไม่ถูกลบ
 *               เว้นแต่ผู้ใช้มีสิทธิ์ลบรายการนั้น
 *  - ข้อมูลตั้งค่า (วันที่ระบบ, ข้อความประกาศ, การตั้งค่าเมนูผู้ตรวจ ฯลฯ) เก็บแถวเดียวในชีต "ระบบ"
 *    อ่านได้ทุกคน แก้ได้เฉพาะเจ้าหน้าที่
 *
 * สิทธิ์ (สรุป) — ดูรายละเอียดใน docs/superpowers/specs/2026-12-15-phase2-row-storage-design.md
 *  - ADMIN (เจ้าหน้าที่): อ่าน/เขียนทุกคอลเลกชัน ยกเว้นผู้ตรวจ (REVIEWER) ที่แก้กิจกรรมได้เฉพาะรายการที่ assign ให้ตนเอง
 *  - MEMBER: อ่าน/เขียนเฉพาะข้อมูลของตนเอง (สมาชิก, กิจกรรม, ศตน.2)
 *  - ORG: อ่าน/เขียนเฉพาะหน่วยงานของตนเอง (หลักสูตร, การนำเข้าคะแนน, กิจกรรมที่นำเข้า) อ่านรายชื่อสมาชิกทั้งหมดได้
 */

/** คอลเลกชันที่เก็บเป็นรายแถว: key = ชื่อฟิลด์ในหน้าเว็บ, tab = ชื่อชีต */
const STORE = [
  { key: 'members', tab: 'สมาชิก' },
  { key: 'orgs', tab: 'หน่วยงาน' },
  { key: 'courses', tab: 'หลักสูตร' },
  { key: 'claims', tab: 'กิจกรรม' },
  { key: 'assess', tab: 'ศตน2' },
  { key: 'imports', tab: 'นำเข้าคะแนน' },
  { key: 'announcements', tab: 'ประกาศ' },
  { key: 'mails', tab: 'อีเมล' },
];
/** ฟิลด์ระดับบนสุดที่เก็บเป็นแถวตั้งค่า (แถว key = "settings" ในชีต "ระบบ") */
const SETTINGS_FIELDS = ['today', 'pub', 'ui', 'reviewerMenus', 'approvedDbAdded', 'dbTypes'];
const ROW_LIMIT = 49000; // เพดานความยาวของเซลล์ JSON (Google Sheets รับได้ประมาณ 50,000)
const ORG_LOOKUP_LIMIT = 200; // จำนวนครั้งที่หน่วยงานหนึ่งค้นหาสมาชิกได้ต่อชั่วโมง
const SYSTEM_USER = { id: 'SYSTEM', role: 'ADMIN', subRole: '' }; // ใช้เฉพาะงานย้ายข้อมูลและรีเซ็ตจาก Editor

/* ---------- การอ่าน ---------- */

function tabDef_(name) { return TABS.find(t => t.name === name); }

/** คีย์ของรายการ: assess ใช้รหัสสมาชิก, mails ไม่มีรหัส จึงใช้ JSON ทั้งก้อนเป็นคีย์ */
function keyOf_(key, rec) {
  if (key === 'assess') return String(rec.memberId);
  if (key === 'mails') return JSON.stringify(rec);
  return String(rec.id);
}

/** อ่านแถวที่มีข้อมูลของชีต: คืน [{row, raw, rec}] (ข้ามแถวว่าง) */
function storedRows_(sh, width) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, width, last - 1, 1).getValues();
  const out = [];
  vals.forEach((r, i) => {
    const raw = String(r[0] || '');
    if (!raw) return;
    out.push({ row: i + 2, raw: raw, rec: JSON.parse(raw) });
  });
  return out;
}

/** รายการทั้งหมดของคอลเลกชัน (ไม่กรองสิทธิ์) */
function loadCollection_(ss, entry) {
  const tab = tabDef_(entry.tab);
  const sh = ss.getSheetByName(entry.tab);
  if (!sh) return [];
  return storedRows_(sh, headerOf_(tab).length);
}

/* ---------- สิทธิ์การอ่าน ---------- */

function isStaff_(u) { return u.role === 'ADMIN'; }

function canRead_(u, key, rec) {
  if (isStaff_(u)) return true;
  switch (key) {
    case 'members': return u.role === 'MEMBER' && rec.id === u.memberId; // หน่วยงานใช้การฉายข้อมูลใน loadState
    case 'orgs': return true;
    case 'courses': return true;
    case 'claims':
      return (u.role === 'MEMBER' && rec.memberId === u.memberId) || (u.role === 'ORG' && rec.orgId === u.orgId);
    case 'assess': return u.role === 'MEMBER' && String(rec.memberId) === u.memberId;
    case 'imports': return u.role === 'ORG' && rec.orgId === u.orgId;
    case 'announcements': return true;
    case 'mails': return false;
    default: return false;
  }
}

/* ---------- สิทธิ์การเขียน ----------
 * rec = รายการใหม่ที่ส่งมา (null เมื่อลบ), cur = รายการเดิมในชีต (null เมื่อสร้างใหม่) */
function canWrite_(u, key, rec, cur) {
  const del = rec === null;
  const x = rec || cur;
  if (isStaff_(u)) {
    if (key === 'claims' && u.subRole === 'REVIEWER') {
      // ผู้ตรวจแก้ได้เฉพาะรายการที่ assign ให้ตนเอง และห้ามเปลี่ยนผู้รับผิดชอบ/ลบ/สร้าง
      return !del && !!cur && cur.assigneeId === u.id && rec.id === cur.id && rec.assigneeId === cur.assigneeId;
    }
    return true;
  }
  switch (key) {
    case 'members':
      return u.role === 'MEMBER' && !del && rec.id === u.memberId && (!cur || cur.id === u.memberId);
    case 'orgs':
      return u.role === 'ORG' && !del && rec.id === u.orgId && (!cur || cur.id === u.orgId);
    case 'courses':
      return u.role === 'ORG' && x.orgId === u.orgId && (del || (rec.orgId === u.orgId && (!cur || cur.orgId === u.orgId)));
    case 'claims':
      if (u.role === 'MEMBER') {
        return x.memberId === u.memberId && (del || (rec.memberId === u.memberId && (!cur || cur.memberId === u.memberId)));
      }
      if (u.role === 'ORG') {
        return !del && rec.orgId === u.orgId && (!cur || cur.orgId === u.orgId);
      }
      return false;
    case 'assess':
      return u.role === 'MEMBER' && String(x.memberId) === u.memberId && (del || String(rec.memberId) === u.memberId);
    case 'imports':
      return u.role === 'ORG' && x.orgId === u.orgId && (del || rec.orgId === u.orgId);
    case 'mails':
      return !del && !cur; // ทุกบัญชีที่เข้าระบบแล้วบันทึกอีเมลใหม่ได้ แก้หรือลบไม่ได้ (เจ้าหน้าที่เท่านั้น)
    default:
      return false;
  }
}

/* ---------- การบันทึกคอลเลกชัน ---------- */

function rowVals_(tab, rec, raw, width) {
  return padTo_(tab.cols.map(c => cell_(rec[c[0]])).concat([raw]), width);
}

/**
 * บันทึกรายการของคอลเลกชันหนึ่ง
 * @returns {{total:number, denied:number}}
 */
function saveCollection_(ss, u, entry, incoming) {
  // หน่วยงานไม่แก้ข้อมูลสมาชิก: รายชื่อที่หน้าเว็บส่งมาเป็นภาพฉาย (ชื่อกับรหัสเท่านั้น) จึงข้ามทั้งหมดโดยไม่นับว่าปฏิเสธ
  if (entry.key === 'members' && u.role === 'ORG') return { total: 0, denied: 0, changed: 0 };
  const tab = tabDef_(entry.tab);
  const width = headerOf_(tab).length;
  const sh = getOrCreateTab_(ss, entry.tab, false);
  sh.getRange(1, 1, 1, width).setValues([headerOf_(tab)]);
  const stored = storedRows_(sh, width);
  const byKey = {};
  stored.forEach(s => { byKey[keyOf_(entry.key, s.rec)] = s; });

  const seen = {};
  let denied = 0;
  const updates = [];
  const appends = [];
  incoming.forEach(rec => {
    const k = keyOf_(entry.key, rec);
    seen[k] = true;
    const raw = JSON.stringify(rec);
    const cur = byKey[k] ? byKey[k].rec : null;
    if (byKey[k] && byKey[k].raw === raw) return; // ไม่เปลี่ยน
    if (!canWrite_(u, entry.key, rec, cur)) { denied++; return; }
    if (raw.length > ROW_LIMIT) throw new Error('รายการใหญ่เกินไปสำหรับชีต ' + entry.tab + ' (' + k + ')');
    if (byKey[k]) updates.push({ row: byKey[k].row, vals: rowVals_(tab, rec, raw, width) });
    else appends.push(rowVals_(tab, rec, raw, width));
  });

  // ลบรายการที่หายไปจากข้อมูลที่ส่งมา เฉพาะที่ผู้ใช้มีสิทธิ์ลบ
  let removed = 0;
  stored.forEach(s => {
    const k = keyOf_(entry.key, s.rec);
    if (seen[k]) return;
    if (canWrite_(u, entry.key, null, s.rec)) {
      sh.getRange(s.row, 1, 1, width).clearContent();
      removed++;
    }
  });
  updates.forEach(up => sh.getRange(up.row, 1, 1, width).setValues([up.vals]));
  if (appends.length) {
    const start = Math.max(sh.getLastRow(), 1) + 1;
    sh.getRange(start, 1, appends.length, width).setValues(appends);
  }
  return { total: incoming.length - denied, denied: denied, changed: updates.length + appends.length + removed };
}

/** ตรวจความยาวของทุกรายการก่อนเขียนอะไรลงชีต (ป้องกันการบันทึกครึ่งทาง) */
function checkSizes_(data) {
  STORE.forEach(entry => {
    const list = normalizeIncoming_(entry.key, data[entry.key]) || [];
    list.forEach(rec => {
      if (JSON.stringify(rec).length > ROW_LIMIT) {
        throw new Error('รายการใหญ่เกินไปสำหรับชีต ' + entry.tab + ' (' + keyOf_(entry.key, rec) + ') · ไม่มีการบันทึกใดๆ');
      }
    });
  });
  const picked = {};
  SETTINGS_FIELDS.forEach(f => { if (data[f] !== undefined) picked[f] = data[f]; });
  if (JSON.stringify(picked).length > ROW_LIMIT) throw new Error('ข้อมูลตั้งค่ายาวเกินไป · ไม่มีการบันทึกใดๆ');
}

/** แปลงค่าที่ส่งมาให้เป็นรายการ: assess เป็นอ็อบเจกต์คีย์ด้วยรหัสสมาชิก อื่นๆ เป็นอาร์เรย์ */
function normalizeIncoming_(key, value) {
  if (value === undefined || value === null) return null;
  if (key === 'assess') {
    return Object.keys(value).map(mid => Object.assign({ memberId: mid }, value[mid]));
  }
  return Array.isArray(value) ? value : [];
}

/** แปลงรายการของ assess กลับเป็นอ็อบเจกต์คีย์ด้วยรหัสสมาชิก (รูปแบบเดิมของหน้าเว็บ) */
function assessToMap_(list) {
  const out = {};
  list.forEach(r => { const rest = Object.assign({}, r); delete rest.memberId; out[String(r.memberId)] = rest; });
  return out;
}

/* ---------- ตั้งค่าและสถานะ ---------- */

function metaSheet_(ss) { return getOrCreateTab_(ss, 'ระบบ', false); }

function metaRows_(ss) {
  const sh = metaSheet_(ss);
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 2).getValues().map((r, i) => ({ row: i + 2, key: String(r[0]), value: String(r[1]) }));
}

function metaSet_(ss, key, value) {
  const sh = metaSheet_(ss);
  const hit = metaRows_(ss).find(r => r.key === key);
  const vals = [[key, value]];
  if (hit) sh.getRange(hit.row, 1, 1, 2).setValues(vals);
  else sh.getRange(Math.max(sh.getLastRow(), 1) + 1, 1, 1, 2).setValues(vals);
}

function isInitialized_(ss) {
  return metaRows_(ss).some(r => r.key === 'initialized' && r.value === 'yes');
}

function settingsOf_(ss) {
  const hit = metaRows_(ss).find(r => r.key === 'settings');
  return hit ? JSON.parse(hit.value) : {};
}

function saveSettings_(ss, u, data) {
  if (!isStaff_(u)) return; // ผู้ที่ไม่ใช่เจ้าหน้าที่ไม่แก้การตั้งค่า (ค่าที่ส่งมาจะถูกละเว้น)
  const picked = {};
  SETTINGS_FIELDS.forEach(f => { if (data[f] !== undefined) picked[f] = data[f]; });
  const raw = JSON.stringify(picked);
  if (raw.length > ROW_LIMIT) throw new Error('ข้อมูลตั้งค่ายาวเกินไป');
  metaSet_(ss, 'settings', raw);
}

/* ---------- API ที่หน้าเว็บเรียก ---------- */

/**
 * บันทึกข้อมูลจากหน้าเว็บ (ตรวจสิทธิ์ทุกรายการ)
 * @returns {{ok, at, counts, denied}}
 */
function saveState(json, token) {
  const u = requireSession_(token);
  const data = JSON.parse(json);
  checkSizes_(data);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(DB_SHEET_ID);
    const now = Utilities.formatDate(new Date(), DB_TZ, 'yyyy-MM-dd HH:mm:ss');
    const counts = {};
    let denied = 0;
    STORE.forEach(entry => {
      const list = normalizeIncoming_(entry.key, data[entry.key]);
      if (list === null) return; // ไม่ได้ส่งมา: ไม่แตะ
      const r = saveCollection_(ss, u, entry, list);
      counts[entry.key] = r.total;
      denied += r.denied;
    });
    saveSettings_(ss, u, data);
    if (isStaff_(u)) metaSet_(ss, 'initialized', 'yes');
    metaSet_(ss, 'last_saved', now);
    return { ok: true, at: now, counts: counts, denied: denied };
  } finally {
    lock.releaseLock();
  }
}

/** รายชื่อบัญชีสำหรับหน้าเว็บ: เจ้าหน้าที่เห็นทั้งหมด ผู้อื่นเห็นเฉพาะบัญชีของตนเอง */
function usersFor_(u) {
  const all = readSheet_(sheetOf_(USERS_TAB()), USERS_KEYS()).map(x => ({
    id: x.id, role: x.role, subRole: x.subRole || '', name: x.name, username: x.username,
    email: x.email, orgId: x.orgId || '', memberId: x.memberId || '', active: !!x.active }));
  return isStaff_(u) ? all : all.filter(x => x.id === u.id);
}

/**
 * โหลดข้อมูลตามสิทธิ์ของผู้ใช้ (คืน JSON เดียวกับรูปแบบสถานะของหน้าเว็บ)
 * คืนสตริงว่างเมื่อยังไม่เคยเตรียมข้อมูล (หน้าเว็บจะเตรียม demo ให้เฉพาะเจ้าหน้าที่)
 */
function loadState(token) {
  const u = requireSession_(token);
  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  if (!isInitialized_(ss)) return '';
  const out = {};
  const claimRecs = loadCollection_(ss, STORE.find(e => e.key === 'claims')).map(s => s.rec);
  // หน่วยงานเห็นสมาชิกเฉพาะที่มีกิจกรรมกับหน่วยงานตน และเห็นเพียงรหัสกับชื่อ (ไม่เห็นเลขบัตรและอีเมล)
  const orgMemberIds = {};
  claimRecs.forEach(c => { if (u.role === 'ORG' && c.orgId === u.orgId) orgMemberIds[c.memberId] = true; });
  STORE.forEach(entry => {
    if (entry.key === 'members' && u.role === 'ORG') {
      out.members = loadCollection_(ss, entry).map(s => s.rec)
        .filter(m => orgMemberIds[m.id]).map(m => ({ id: m.id, name: m.name }));
      return;
    }
    const rows = entry.key === 'claims' ? claimRecs : loadCollection_(ss, entry).map(s => s.rec);
    const visible = rows.filter(rec => canRead_(u, entry.key, rec));
    out[entry.key] = entry.key === 'assess' ? assessToMap_(visible) : visible;
  });
  out.users = usersFor_(u);
  return JSON.stringify(Object.assign(out, settingsOf_(ss)));
}

/**
 * หน่วยงานค้นหาสมาชิกเพื่อนำเข้าคะแนน ด้วยเลขใบอนุญาตหรือเลขบัตรประชาชนเท่านั้น
 * คืนเฉพาะรหัสกับชื่อ (ไม่คืนเลขบัตร อีเมล หรือข้อมูลอื่น) หรือ null เมื่อไม่พบ
 */
function findMemberForOrg(token, idNo) {
  const u = requireSession_(token);
  if (u.role !== 'ORG') throw new Error('สิทธิ์ไม่เพียงพอ');
  const key = String(idNo == null ? '' : idNo).trim();
  if (!/^\d{4,13}$/.test(key)) throw new Error('กรุณาใส่เลขใบอนุญาตหรือเลขบัตรประชาชนให้ถูกต้อง');
  const cache = CacheService.getScriptCache();
  const ck = 'orglookup:' + u.id;
  const used = Number(cache.get(ck) || 0);
  if (used >= ORG_LOOKUP_LIMIT) throw new Error('ค้นหาบ่อยเกินไป กรุณารอสักครู่');
  cache.put(ck, String(used + 1), 3600);
  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  const members = loadCollection_(ss, STORE.find(e => e.key === 'members')).map(s => s.rec);
  const hit = members.find(m => String(m.licenseNo || '').trim() === key || String(m.citizenId || '').trim() === key);
  return hit ? { id: hit.id, name: hit.name } : null;
}

/* ---------- ย้ายข้อมูลและรีเซ็ต (เรียกจาก Editor เท่านั้น) ---------- */

/** อ่านข้อมูลก้อนเดิมจากชีต "ระบบ" (รูปแบบก่อน Phase 2) */
function loadLegacyBlob_(ss) {
  const rows = metaRows_(ss).filter(r => r.key.indexOf('state#') === 0)
    .sort((a, b) => parseInt(a.key.split('#')[1], 10) - parseInt(b.key.split('#')[1], 10));
  return rows.map(r => r.value).join('');
}

/**
 * ย้ายข้อมูลจากรูปแบบก้อนเดิม (ชีต "ระบบ" แถว state#) มาเป็นรายแถว
 * เรียกจาก Apps Script Editor ด้วยมือ ครั้งเดียว (หลังรัน setupSheet แล้ว)
 */
function migrateBlobToRows() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(DB_SHEET_ID);
    const json = loadLegacyBlob_(ss);
    if (!json) return 'ไม่พบข้อมูลรูปแบบเดิมในชีต "ระบบ" (ไม่มีอะไรต้องย้าย)';
    const data = JSON.parse(json);
    checkSizes_(data);
    const counts = {};
    STORE.forEach(entry => {
      const list = normalizeIncoming_(entry.key, data[entry.key]) || [];
      counts[entry.key] = saveCollection_(ss, SYSTEM_USER, entry, list).total;
    });
    saveSettings_(ss, SYSTEM_USER, data);
    metaSet_(ss, 'initialized', 'yes');
    return 'ย้ายข้อมูลแล้ว: ' + JSON.stringify(counts) + ' (ข้อมูลเดิมในแถว state# ยังคงอยู่เป็นสำรอง)';
  } finally {
    lock.releaseLock();
  }
}

/** ล้างข้อมูลทุกคอลเลกชันและการตั้งค่า (ใช้โดยฟังก์ชันรีเซ็ตที่เรียกจาก Editor เท่านั้น) */
function clearStore_(ss) {
  STORE.forEach(entry => {
    const sh = ss.getSheetByName(entry.tab);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  });
  const sh = ss.getSheetByName('ระบบ');
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
}

/* ---------- นำเข้ารายชื่อสมาชิกจากไฟล์ CSV (เจ้าหน้าที่) ---------- */

/** คอลัมน์ของไฟล์นำเข้า: [หัวคอลัมน์ในไฟล์, ฟิลด์ของสมาชิก, บังคับหรือไม่, ชนิดข้อมูล] */
const MEMBER_IMPORT_COLS = [
  ['รหัสสมาชิก', 'id', true, 'text'],
  ['คำนำหน้า', 'prefix', false, 'text'],
  ['ชื่อ-นามสกุล', 'name', true, 'text'],
  ['เลขใบอนุญาต', 'licenseNo', true, 'digits'],
  ['เลขบัตรประชาชน', 'citizenId', true, 'citizen'],
  ['อีเมล', 'email', true, 'email'],
  ['เบอร์โทร', 'phone', false, 'text'],
  ['ประเภทสมาชิก', 'memberType', false, 'text'],
  ['วันที่ออกใบอนุญาต', 'issued', false, 'date'],
  ['วันหมดอายุ', 'expires', true, 'date'],
  ['สถานะ', 'status', false, 'status'],
];
const MEMBER_STATUS = ['ใช้งาน', 'ระงับ'];
const MEMBER_IMPORT_MAX_ROWS = 5000;

/**
 * แยกไฟล์ CSV เป็นแถวของช่อง (รองรับ BOM, เครื่องหมายคำพูด, ขึ้นบรรทัดใหม่ในช่อง)
 * คืนทุกแถวรวมแถวว่าง เพื่อให้เลขแถวตรงกับไฟล์ที่เจ้าหน้าที่เปิด
 */
function parseCsv_(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; }
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(cell); cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += c;
    }
  }
  if (quoted) throw new Error('ไฟล์มีเครื่องหมายคำพูดที่ไม่ปิด');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/**
 * วันที่ในไฟล์: วว/ดด/ปปปป (พ.ศ. หรือ ค.ศ. ก็ได้ ปีตั้งแต่ 2400 ขึ้นไปถือเป็น พ.ศ.) หรือ ปปปป-ดด-วว
 * คืนสตริง ISO ของเที่ยงคืนตามเวลาไทย (เหมือนที่หน้าเว็บบันทึก) หรือ null ถ้าไม่ถูกต้อง
 */
function parseMemberDate_(s) {
  let y, mo, d;
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) {
    d = Number(m[1]); mo = Number(m[2]); y = Number(m[3]);
    if (y >= 2400) y -= 543;
  } else {
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (!m) return null;
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]);
  }
  const utc = Date.UTC(y, mo - 1, d);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return new Date(utc - 7 * 3600 * 1000).toISOString();
}

/**
 * ตรวจทุกแถวของไฟล์โดยไม่เขียนชีต
 * @returns {{total:number, created:number, updated:number, errors:Array<{row:number,message:string}>, plan:Array<{mode:string,rec:Object}>}}
 */
function planMemberImport_(text) {
  const rows = parseCsv_(text);
  const header = (rows[0] || []).map(h => String(h).trim());
  const missing = MEMBER_IMPORT_COLS.filter(c => header.indexOf(c[0]) < 0).map(c => c[0]);
  if (!rows.length || missing.length) {
    throw new Error('ไม่พบคอลัมน์: ' + (missing.length ? missing.join(', ') : 'หัวตารางว่าง'));
  }
  const body = rows.slice(1).map((r, i) => ({ row: i + 2, cells: r }))
    .filter(x => x.cells.some(v => String(v).trim() !== ''));
  if (!body.length) throw new Error('ไฟล์ไม่มีแถวข้อมูล');
  if (body.length > MEMBER_IMPORT_MAX_ROWS) throw new Error('ไฟล์มีเกิน ' + MEMBER_IMPORT_MAX_ROWS + ' แถว กรุณาแบ่งไฟล์');

  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  const existing = loadCollection_(ss, STORE.find(e => e.key === 'members')).map(s => s.rec);
  const byId = {}, byLicense = {}, byCitizen = {};
  existing.forEach(m => {
    byId[String(m.id)] = m;
    if (m.licenseNo) byLicense[String(m.licenseNo)] = m;
    if (m.citizenId) byCitizen[String(m.citizenId)] = m;
  });

  const errors = [], plan = [], seen = { id: {}, license: {}, citizen: {} };
  let created = 0, updated = 0;
  body.forEach(({ row, cells }) => {
    const rec = {};
    const errs = [];
    const missing = [];   // ช่องบังคับที่ว่าง: เป็นข้อผิดเฉพาะแถวสมาชิกใหม่
    const get = (label) => String(cells[header.indexOf(label)] == null ? '' : cells[header.indexOf(label)]).trim();
    MEMBER_IMPORT_COLS.forEach(([label, field, required, kind]) => {
      let v = get(label);
      if (kind === 'citizen' || kind === 'digits') v = v.replace(/[\s-]/g, '');
      if (!v) { if (required) missing.push(label + ' ว่าง'); return; }
      if (kind === 'digits' && !/^\d{1,20}$/.test(v)) errs.push(label + ' ต้องเป็นตัวเลขเท่านั้น');
      else if (kind === 'citizen' && !/^\d{13}$/.test(v)) errs.push(label + ' ต้องมี 13 หลัก');
      else if (kind === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) errs.push(label + ' รูปแบบไม่ถูกต้อง');
      else if (kind === 'date') {
        const iso = parseMemberDate_(v);
        if (!iso) errs.push(label + ' ต้องเป็นรูปแบบ วว/ดด/ปปปป'); else rec[field] = iso;
        return;
      } else if (kind === 'status' && MEMBER_STATUS.indexOf(v) < 0) errs.push(label + ' ต้องเป็น ใช้งาน หรือ ระงับ');
      rec[field] = v;
    });
    if (!rec.id) { errors.push({ row: row, message: errs.concat(missing).join(' · ') || 'ไม่มีรหัสสมาชิก' }); return; }

    const id = String(rec.id);
    if (!byId[id]) errs.push.apply(errs, missing);
    if (seen.id[id]) errs.push('รหัสสมาชิกซ้ำในไฟล์');
    if (rec.licenseNo && seen.license[rec.licenseNo]) errs.push('เลขใบอนุญาตซ้ำในไฟล์');
    if (rec.citizenId && seen.citizen[rec.citizenId]) errs.push('เลขบัตรประชาชนซ้ำในไฟล์');
    if (rec.licenseNo && byLicense[rec.licenseNo] && String(byLicense[rec.licenseNo].id) !== id) errs.push('เลขใบอนุญาตนี้เป็นของสมาชิกรหัสอื่นแล้ว');
    if (rec.citizenId && byCitizen[rec.citizenId] && String(byCitizen[rec.citizenId].id) !== id) errs.push('เลขบัตรประชาชนนี้เป็นของสมาชิกรหัสอื่นแล้ว');
    seen.id[id] = true;
    if (rec.licenseNo) seen.license[rec.licenseNo] = true;
    if (rec.citizenId) seen.citizen[rec.citizenId] = true;
    if (errs.length) { errors.push({ row: row, message: errs.join(' · ') }); return; }

    if (byId[id]) {
      // แถวที่มีอยู่แล้ว: อัปเดตเฉพาะช่องที่ไม่ว่างในไฟล์ ช่องอื่นคงเดิม
      plan.push({ mode: 'update', rec: Object.assign({}, byId[id], rec) });
      updated++;
    } else {
      if (!rec.status) rec.status = MEMBER_STATUS[0];
      plan.push({ mode: 'create', rec: rec });
      created++;
    }
  });
  return { total: body.length, created: created, updated: updated, errors: errors, plan: plan };
}

/** ตรวจไฟล์นำเข้าสมาชิก (ไม่เขียนชีต) เจ้าหน้าที่เท่านั้น */
function previewMemberImport(token, text) {
  requireStaffAdmin_(token);
  const p = planMemberImport_(text);
  return { ok: true, total: p.total, created: p.created, updated: p.updated,
    errorCount: p.errors.length, errors: p.errors.slice(0, 200) };
}

/**
 * นำเข้าสมาชิกทั้งไฟล์ ทำทั้งหมดหรือไม่ทำเลย: ถ้ามีแถวผิดแม้แถวเดียวจะไม่เขียนอะไรเลย
 * ใช้ saveCollection_ เดิม จึงผ่านการตรวจสิทธิ์และขนาดเดียวกับการบันทึกปกติ
 */
function importMembers(token, text) {
  const u = requireStaffAdmin_(token);
  const p = planMemberImport_(text);
  if (p.errors.length) throw new Error('มี ' + p.errors.length + ' แถวที่ไม่ถูกต้อง · ยังไม่ได้นำเข้าข้อมูลใดๆ');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(DB_SHEET_ID);
    const entry = STORE.find(e => e.key === 'members');
    const all = {};
    loadCollection_(ss, entry).forEach(s => { all[String(s.rec.id)] = s.rec; });
    p.plan.forEach(x => { all[String(x.rec.id)] = x.rec; });
    const list = Object.keys(all).map(k => all[k]);
    saveCollection_(ss, u, entry, list);
    metaSet_(ss, 'initialized', 'yes');
    const now = Utilities.formatDate(new Date(), DB_TZ, 'yyyy-MM-dd HH:mm:ss');
    metaSet_(ss, 'last_saved', now);
    return { ok: true, created: p.created, updated: p.updated, at: now };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ข้อมูลสาธารณะสำหรับผู้เยี่ยมชมที่ยังไม่เข้าสู่ระบบ: กิจกรรมที่รับรอง (pub) และข่าวประชาสัมพันธ์
 * ไม่คืนข้อมูลสมาชิก กิจกรรมที่ยังไม่อนุมัติ หรือการนำเข้าคะแนน
 */
function loadPublicState() {
  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  if (!isInitialized_(ss)) return '';
  const pub = settingsOf_(ss).pub || [];
  const ann = loadCollection_(ss, STORE.find(e => e.key === 'announcements')).map(s => s.rec);
  // หลักสูตรที่สาธารณะเห็น: อนุมัติแล้วและมีวันเริ่ม (เงื่อนไขเดียวกับรุ่นเดโม) เฉพาะฟิลด์ที่หน้าสาธารณะแสดง
  const courses = loadCollection_(ss, STORE.find(e => e.key === 'courses')).map(s => s.rec)
    .filter(k => k.status === 'APPROVED' && k.startDate)
    .map(k => ({ id: k.id, title: k.title, status: k.status, startDate: k.startDate, endDate: k.endDate || '',
      delivery: k.delivery || '', hours: k.hours, itemCode: k.itemCode || '', orgId: k.orgId || '', approvedPts: k.approvedPts }));
  const orgIds = {};
  courses.forEach(k => { orgIds[k.orgId] = true; });
  const orgs = loadCollection_(ss, STORE.find(e => e.key === 'orgs')).map(s => s.rec)
    .filter(o => orgIds[o.id]).map(o => ({ id: o.id, name: o.name }));
  return JSON.stringify({ pub: pub, announcements: ann, courses: courses, orgs: orgs });
}
