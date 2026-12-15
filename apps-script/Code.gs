/**
 * Apps Script backend สำหรับต้นแบบการศึกษาต่อเนื่อง (Demo)
 *
 * ฟังก์ชันหลัก
 *  - doGet()           เสิร์ฟหน้าเว็บ index.html เป็น Web App
 *  - doPost(e)         API ให้หน้า GitHub Pages เรียก (loadState, saveState, uploadEvidence, sendNotification)
 *  - sendNotification  ส่งอีเมลแจ้งเตือนผ่าน MailApp
 *  - setupSheet()      สร้างชีตและหัวตาราง (ครั้งแรกครั้งเดียว หรือเมื่อแก้คอลัมน์)
 *  - saveState(json, token)  บันทึกรายแถวตามสิทธิ์ของผู้ใช้ (ดู Store.gs)
 *  - loadState(token)        โหลดเฉพาะรายการที่ผู้ใช้มีสิทธิ์อ่าน (ดู Store.gs)
 *  - seedDemo()        ล้างข้อมูลเดิมในชีต เพื่อให้เปิดเว็บครั้งถัดไปเขียนข้อมูล demo ลงชีต
 *  - uploadEvidence()  เก็บไฟล์หลักฐานใน Google Drive (โฟลเดอร์ของต้นแบบ)
 *
 * ขั้นตอนตั้งค่า
 *  1) วางโค้ดนี้ใน Apps Script ของโปรเจกต์ และตรวจว่า DB_SHEET_ID ถูกต้อง
 *  2) เรียก setupSheet() หนึ่งครั้งจาก Editor (Run) แล้วอนุญาตสิทธิ์ที่ระบบขอ
 *  3) Deploy เป็น Web App โดย Execute as = User deploying (บัญชีต้องแก้ไขชีตได้)
 *  4) ในหน้าเว็บ บทบาท ADMIN กด "รีเซ็ต" จะเขียนข้อมูล demo ลงชีตทั้งหมด
 */
const DB_SHEET_ID = '1cmEH4L69T8MHNX16Q0pSXGxlyPPxnayZ1mRMG2LH0HQ';
const DB_TZ = 'Asia/Bangkok';
const DEMO_RECIPIENT = ''; // เช่น 'committee-demo@example.com' เพื่อไม่ส่งไปยังอีเมลจำลอง
const SUBJECT_PREFIX = '[ต้นแบบ] ';

/**
 * นิยามตาราง: ชื่อชีต, คีย์ข้อมูลในหน้าเว็บ (key), และคอลัมน์ [ชื่อฟิลด์, หัวคอลัมน์]
 * ทุกตารางมีคอลัมน์สุดท้าย "JSON ทั้งหมด" เก็บข้อมูลเต็มของแถว เพื่อไม่ให้ข้อมูลหาย
 */
const TABS = [
  { name: 'สมาชิก', key: 'members', cols: [
    ['id', 'รหัสสมาชิก'], ['memberNo', 'เลขที่สมาชิก'], ['name', 'ชื่อ-สกุล'], ['citizenId', 'เลขบัตรประชาชน'], ['licenseNo', 'เลขใบอนุญาต'],
    ['issued', 'วันออกใบอนุญาต'], ['expires', 'วันหมดอายุใบอนุญาต'], ['email', 'อีเมล'] ] },
  { name: 'หน่วยงาน', key: 'orgs', cols: [
    ['id', 'รหัสหน่วยงาน'], ['name', 'ชื่อหน่วยงาน'], ['kind', 'ประเภท (COUNCIL/ORG)'] ] },
  { name: 'ผู้ใช้', key: 'users', serverOwned: true, cols: [
    ['id', 'รหัสผู้ใช้'], ['role', 'บทบาท'], ['name', 'ชื่อ'], ['username', 'ชื่อผู้ใช้'], ['email', 'อีเมล'],
    ['orgId', 'รหัสหน่วยงาน'], ['active', 'ใช้งานอยู่'], ['subRole', 'สถานะย่อย'], ['memberId', 'รหัสสมาชิกที่ผูก'] ] },
  { name: 'กิจกรรม', key: 'claims', cols: [
    ['id', 'เลขกิจกรรม'], ['memberId', 'รหัสสมาชิก'], ['itemCode', 'ข้อกิจกรรม'], ['variant', 'รูปแบบ'],
    ['title', 'ชื่อกิจกรรม'], ['category', 'หมวด'], ['activityDate', 'วันที่จัดกิจกรรม'], ['hours', 'ชั่วโมง'],
    ['quantity', 'จำนวน'], ['requested', 'หน่วยที่ขอ'], ['approved', 'หน่วยที่อนุมัติ'], ['status', 'สถานะ'],
    ['reason', 'เหตุผล'], ['courseId', 'รหัสหลักสูตร'], ['assigneeId', 'ผู้ตรวจที่รับผิดชอบ'], ['deadline', 'กำหนดตอบกลับ'] ] },
  { name: 'หลักสูตร', key: 'courses', cols: [
    ['id', 'รหัสหลักสูตร'], ['orgId', 'รหัสหน่วยงาน'], ['title', 'ชื่อหลักสูตร'], ['itemCode', 'ข้อกิจกรรม'],
    ['startDate', 'วันเริ่ม'], ['endDate', 'วันสิ้นสุด'], ['hours', 'ชั่วโมงรวม'], ['scope', 'ขอบเขต (DOM/INTL)'],
    ['status', 'สถานะ'], ['approvedAt', 'วันอนุมัติ'] ] },
  { name: 'ศตน2', key: 'assess', cols: [
    ['memberId', 'รหัสสมาชิก'], ['status', 'สถานะการขอประเมิน'], ['at', 'วันที่ส่ง'], ['passedAt', 'วันที่ผ่าน'] ] },
  { name: 'นำเข้าคะแนน', key: 'imports', cols: [
    ['id', 'รหัสการนำเข้า'], ['orgId', 'รหัสหน่วยงาน'], ['courseId', 'รหัสหลักสูตร'], ['createdAt', 'วันที่สร้าง'],
    ['status', 'สถานะ (ร่าง/Finish)'], ['count', 'จำนวนราย'] ] },
  { name: 'ประกาศ', key: 'announcements', cols: [
    ['id', 'รหัสประกาศ'], ['title', 'หัวข้อ'], ['body', 'เนื้อหา'] ] },
  { name: 'อีเมล', key: 'mails', cols: [
    ['at', 'วันที่ส่ง'], ['to', 'ผู้รับ'], ['subject', 'หัวข้อ'], ['mode', 'โหมด (ส่งจริง/จำลอง)'] ] },
  { name: 'ระบบ', key: null, cols: [
    ['key', 'รายการ'], ['value', 'ค่า'] ] },
];
const RAW_HEADER = 'JSON ทั้งหมด';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ระบบการศึกษาต่อเนื่อง · สภาวิชาชีพสังคมสงเคราะห์ (ต้นแบบ)')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * API สำหรับหน้าเว็บที่โฮสต์แยก (เช่น GitHub Pages) เรียกด้วย POST ที่ตัวเนื้อความเป็น JSON
 *   body: {"action": "loadState", "args": [...]}   (Content-Type: text/plain)
 *   ตอบ: {"ok": true, "data": ...} หรือ {"ok": false, "error": "..."}
 * seedDemo ไม่อยู่ในรายการนี้ เพื่อไม่ให้ล้างชีตผ่าน URL สาธารณะ (รันจาก Editor เท่านั้น)
 */
const API_ACTIONS = {
  login: login,
  verifyLogin: verifyLogin,
  logout: logout,
  whoAmI: whoAmI,
  changePassword: changePassword,
  adminCreateAccount: adminCreateAccount,
  adminResetPassword: adminResetPassword,
  loadState: loadState,
  findMemberForOrg: findMemberForOrg,
  previewMemberImport: previewMemberImport,
  importMembers: importMembers,
  loadPublicState: loadPublicState,
  saveState: saveState,
  uploadEvidence: uploadEvidence,
  sendNotification: sendNotification,
};

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const fn = Object.prototype.hasOwnProperty.call(API_ACTIONS, req.action) ? API_ACTIONS[req.action] : null;
    if (!fn) throw new Error('ไม่รู้จักคำสั่ง: ' + req.action);
    out = { ok: true, data: fn.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** เรียกจากหน้าเว็บผ่าน google.script.run.sendNotification({to, subject, body}) หรือ API doPost */
function sendNotification(payload, token) {
  requireSession_(token);
  if (!payload || !payload.subject) throw new Error('ไม่มีหัวข้ออีเมล');
  const to = DEMO_RECIPIENT || payload.to;
  if (!to) throw new Error('ไม่มีผู้รับอีเมล');
  MailApp.sendEmail({ to: to, subject: SUBJECT_PREFIX + payload.subject, body: payload.body || '',
    htmlBody: mailHtml_(payload.subject, payload.body),
    name: 'ระบบการศึกษาต่อเนื่อง (ต้นแบบ)' });
  return { ok: true, to: to, at: new Date().toISOString() };
}

/** อีเมลแบบ HTML: หัวกระดาษสีสภาฯ ชื่อหัวข้อ เนื้อหาย่อหน้า และท้ายจดหมาย (ข้อความธรรมดายังคงแนบเป็น body) */
function mailHtml_(subject, body) {
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const paras = String(body || '').split('\n').map((l) => l.trim() ? `<p style="margin:0 0 10px;line-height:1.7">${esc(l)}</p>` : '').join('');
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#EEF2F7;font-family:'Sarabun',Tahoma,Arial,sans-serif;color:#1F2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F7;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="580" cellpadding="0" cellspacing="0" style="max-width:580px;width:100%;background:#FFFFFF;border-radius:14px;overflow:hidden;box-shadow:0 2px 10px rgba(15,26,46,.08)">
<tr><td style="background:#1C3D74;padding:20px 26px;color:#FFFFFF">
  <div style="font-size:12px;opacity:.85;letter-spacing:.2px">สภาวิชาชีพสังคมสงเคราะห์</div>
  <div style="font-size:18px;font-weight:700;margin-top:2px">ระบบการศึกษาต่อเนื่อง</div>
</td></tr>
<tr><td style="padding:26px">
  <div style="display:inline-block;font-size:11px;color:#1C3D74;background:#E7EEF9;border-radius:999px;padding:3px 10px;margin-bottom:12px">แจ้งเตือนจากระบบ</div>
  <h2 style="margin:0 0 16px;font-size:19px;line-height:1.4;color:#0F1A2E">${esc(subject)}</h2>
  <div style="font-size:15px">${paras}</div>
</td></tr>
<tr><td style="padding:16px 26px;background:#F8FAFC;border-top:1px solid #E5E7EB;font-size:12px;color:#6B7280;line-height:1.6">
  อีเมลนี้ส่งจากระบบโดยอัตโนมัติ ไม่ต้องตอบกลับ<br>หากมีข้อสงสัยให้เข้าสู่ระบบเพื่อดูรายละเอียดของรายการนี้
</td></tr>
</table></td></tr></table></body></html>`;
}

/** สร้าง/ตั้งค่าหัวตารางทุกชีต (ปลอดภัยต่อการเรียกซ้ำ) */
function setupSheet() {
  const ss = SpreadsheetApp.openById(DB_SHEET_ID);
  TABS.forEach((tab, i) => {
    const sh = getOrCreateTab_(ss, tab.name, i === 0);
    const header = headerOf_(tab);
    sh.getRange(1, 1, 1, header.length).setValues([header])
      .setFontWeight('bold').setBackground('#1F4E79').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.autoResizeColumns(1, header.length);
  });
  return 'ตั้งค่า ' + TABS.length + ' ชีตเรียบร้อย';
}

/**
 * อัปโหลดเอกสารหลักฐานไปยังโฟลเดอร์ Drive ของโปรเจกต์ (สร้างให้ถ้ายังไม่มี)
 * @param {string} base64 เนื้อไฟล์แบบ base64 (ไม่มี prefix data:)
 * @returns {{id: string, url: string}}
 */
function uploadEvidence(base64, name, mime, token) {
  requireSession_(token);
  const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];
  if (ALLOWED.indexOf(mime) < 0) throw new Error('รองรับเฉพาะ PDF, JPG และ PNG');
  if (base64.length * 0.75 > 5 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 5 MB');
  const FOLDER = 'หลักฐานการศึกษาต่อเนื่อง (ต้นแบบ)';
  const it = DriveApp.getFoldersByName(FOLDER);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
  const blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, String(name).slice(0, 120));
  const file = folder.createFile(blob);
  return { id: file.getId(), url: file.getUrl() };
}

/**
 * seedDemo() — เรียกจาก Apps Script Editor (Run) เพื่อล้างข้อมูลทุกคอลเลกชันและเตรียมข้อมูล demo ใหม่
 * หลังล้างแล้ว เปิดเว็บด้วยบัญชี ADMIN หนึ่งครั้ง ระบบจะเขียนข้อมูล demo ลงชีต
 */
function seedDemo() {
  setupSheet();
  clearStore_(SpreadsheetApp.openById(DB_SHEET_ID));
  return 'ล้างข้อมูลเดิมแล้ว · เปิดเว็บหนึ่งครั้ง (บทบาท ADMIN) ระบบจะเขียนข้อมูล demo ลงชีต';
}

/* ---------- helpers ---------- */

function headerOf_(tab) {
  return tab.cols.map(c => c[1]).concat([RAW_HEADER]);
}

function getOrCreateTab_(ss, name, isFirst) {
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  // ใช้ชีตเปล่าที่ชื่อ "ชีต1" เป็นชีตแรก (ไม่ลบข้อมูลเดิม)
  const blank = isFirst ? ss.getSheetByName('ชีต1') : null;
  if (blank && blank.getLastRow() === 0) { blank.setName(name); return blank; }
  return ss.insertSheet(name);
}

function padTo_(row, width) {
  const out = row.slice(0, width);
  while (out.length < width) out.push('');
  return out;
}

/** แปลงค่าให้ปลอดภัยในเซลล์: วันที่เป็นข้อความ เวลาไทย, ป้องกันสูตรที่ฝังมา */
function cell_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean' || typeof v === 'number') return v;
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return Utilities.formatDate(new Date(v), DB_TZ, 'yyyy-MM-dd HH:mm');
    const s = v.length > 49000 ? v.slice(0, 49000) : v;
    return /^[=+\-@]/.test(s) ? "'" + s : s;
  }
  return cell_(JSON.stringify(v));
}
