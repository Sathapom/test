/* =====================================================================
   แกนกลาง: ข้อมูลตัวอย่าง สถานะ และขั้นตอนการทำงานของทุกบทบาท
   กฎคำนวณทั้งหมดเรียกจาก RULES (คอมไพล์จาก catalog.ts + engine.ts ตัวจริง)
   ===================================================================== */
const TH_M = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const DAY = 864e5;
const D = (y, m, d) => new Date(y, m - 1, d);
const fmt = (d) => d ? `${new Date(d).getDate()} ${TH_M[new Date(d).getMonth()]} ${new Date(d).getFullYear() + 543}` : '-';
const fmtT = (d) => { const x = new Date(d); return `${fmt(x)} ${String(x.getHours()).padStart(2,'0')}:${String(x.getMinutes()).padStart(2,'0')}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY);
const dayCount = (from, to) => Math.floor((new Date(to).setHours(0,0,0,0) - new Date(from).setHours(0,0,0,0)) / DAY);
let _seq = 100;
const nid = (p) => `${p}${++_seq}`;
const CAT_NAME = { CAT1: 'หมวด 1 · สังคมสงเคราะห์', CAT2: 'หมวด 2 · ความรู้ทั่วไป' };
const TYPE_LABEL = { 1: 'ประเภท 1', 2: 'ประเภท 2', 3: 'ประเภท 3', 4: 'ประเภท 4' };
const ROLE_LABEL = { PUBLIC: 'สาธารณะ', MEMBER: 'สมาชิก', ORG: 'หน่วยงาน', REVIEWER: 'ผู้ตรวจ', ADMIN: 'เจ้าหน้าที่สภาฯ' };
const SUB_LABEL = { ADMIN: 'ผู้ดูแลระบบ', REVIEWER: 'ผู้ตรวจ' };
const CLAIM_LABEL = { SUBMITTED: 'แนบไฟล์สำเร็จ', IN_REVIEW: 'เริ่มการพิจารณา', NEED_INFO: 'ขอเอกสารเพิ่มเติม', APPROVED: 'อนุมัติแล้ว', REJECTED: 'ไม่อนุมัติ' };
const CLAIM_TONE = { SUBMITTED: 'up', IN_REVIEW: 'rev', NEED_INFO: 'need', APPROVED: 'ok', REJECTED: 'no' };
const COURSE_LABEL = { SUBMITTED: 'รอพิจารณา', NEED_INFO: 'ขอเอกสารเพิ่มเติม', APPROVED: 'อนุมัติแล้ว', REJECTED: 'ไม่อนุมัติ' };
const PUB_STATUS = { IMPORTED: ['ผู้จัดนำเข้าคะแนนให้ผู้เข้าร่วมแล้ว', 'ok'], REQUESTING: ['อยู่ระหว่างขอคะแนน', 'rev'], ANNOUNCED: ['ประกาศรายชื่อผู้เข้าอบรมแล้ว', 'gray'], CONTACT: ['ติดต่อผู้จัดเพื่อขอหลักฐานเข้าร่วม', 'need'] };
const ASSESS_LABEL = { IDLE: 'ยังไม่ขอประเมิน', SUBMITTED: 'ขอประเมินหน่วยคะแนนการศึกษาต่อเนื่องแล้ว', NEED_INFO: 'ขอเอกสารเพิ่มเติม', PASSED: 'ผ่านการประเมินหน่วยคะแนนการศึกษาต่อเนื่อง', REJECTED: 'ไม่ผ่านการประเมินหน่วยคะแนน', MEETING: 'รอเข้าที่ประชุมกรรมการสภาฯ', ANNOUNCED: 'ประกาศรายชื่อแล้ว รอสอบสัมภาษณ์', RENEW_REQ: 'ขอต่ออายุแล้ว รอเข้าที่ประชุมรอบสอง', AWAIT_PAY: 'กรรมการอนุมัติแล้ว รอชำระเงิน' };
const ASSESS_TONE = { IDLE: 'gray', SUBMITTED: 'sub', NEED_INFO: 'need', PASSED: 'ok', REJECTED: 'no', MEETING: 'sub', ANNOUNCED: 'need', RENEW_REQ: 'sub', AWAIT_PAY: 'need' };
const chip = (s, map, label) => `<span class="st ${map[s]}">${label[s]}</span>`;
const claimChip = (s) => chip(s, CLAIM_TONE, CLAIM_LABEL);
const courseChip = (s) => `<span class="st ${({SUBMITTED:'rev',NEED_INFO:'need',APPROVED:'ok',REJECTED:'no'})[s]}">${COURSE_LABEL[s]}</span>`;
const assessChip = (s) => `<span class="st ${ASSESS_TONE[s]}">${ASSESS_LABEL[s]}</span>`;

const TYPE_NAMES = {
  1: 'ประเภทที่ 1 · การเพิ่มพูนความรู้ ความสามารถทางวิชาชีพหรือวิชาการ',
  2: 'ประเภทที่ 2 · การมีส่วนร่วมในการดำเนินกิจกรรมการพัฒนาบุคลากร หรือพัฒนาวิชาชีพในรูปแบบที่หลากหลาย',
  3: 'ประเภทที่ 3 · การเข้าศึกษาในหลักสูตรด้านสังคมสงเคราะห์ หรือหลักสูตรที่เกี่ยวข้องกับการปฏิบัติงานสังคมสงเคราะห์',
  4: 'ประเภทที่ 4 · การศึกษาหรือเรียนรู้ด้วยตนเอง ผ่านเทคโนโลยีสารสนเทศ เช่น หลักสูตรออนไลน์ E-learning E-book หรือจากบทความ',
};
let S = null; // กำหนดค่าเริ่มต้นใน 99-boot.js ตามรุ่นที่ build (ข้อมูลตัวอย่างหรือข้อมูลว่าง)

/* ---------------- ฐานข้อมูลกิจกรรมที่รับรองแล้ว ----------------
   ข้อมูลตั้งต้น APPROVED_DB_SEED อยู่ในโค้ด ไม่บันทึกซ้ำลงสถานะ (ขนาดใหญ่)
   เฉพาะรายการที่เพิ่มภายหลังจากระบบ (หลักสูตรที่อนุมัติ/เลื่อนระดับ) เก็บใน S.approvedDbAdded */
function approvedDbRows() {
  const seen = new Set(), out = [], types = S.dbTypes || {};
  for (const r of [...APPROVED_DB_SEED, ...(S.approvedDbAdded || [])]) {
    if (seen.has(r.key)) continue;
    seen.add(r.key);
    // แถวที่ยังไม่มีประเภท จะได้ประเภทเมื่ออนุมัติซ้ำ 5 ครั้งด้วยประเภทเดียวกัน (เก็บใน S.dbTypes)
    out.push(!r.itemCode && types[r.key] ? { ...r, itemCode: types[r.key] } : r);
  }
  return out;
}
/** รายการในฐานข้อมูลที่เลือกได้: วันที่กิจกรรมต้องอยู่ในช่วงใบอนุญาตที่สมาชิกถืออยู่ (วันที่ออกใบ–วันหมดอายุ) */
const dbRowInPeriod = (mid, r) => !!r && r.date >= isoDay(member(mid).issued) && r.date <= isoDay(member(mid).expires);
const dbRowsForMember = (mid) => approvedDbRows().filter(r => dbRowInPeriod(mid, r));
/** เพิ่มแถวใหม่ คืน false ถ้าคีย์นี้มีอยู่แล้ว (ไม่เพิ่มซ้ำ) */
function addApprovedDbRow(row) {
  if (approvedDbRows().some(r => r.key === row.key)) return false;
  S.approvedDbAdded = [...(S.approvedDbAdded || []), row];
  return true;
}

/* ---------------- อ่านข้อมูลจากสถานะ ---------------- */
const member = (id) => S.members.find(m => m.id === id);
const userById = (id) => S.users.find(u => u.id === id);
const orgById = (id) => S.orgs.find(o => o.id === id);
const memberByLicense = (no) => S.members.find(m => m.licenseNo === no.trim());
const reviewers = () => S.users.filter(u => (u.role === 'REVIEWER' || u.role === 'ADMIN') && u.active);
/** ผู้ตรวจที่เป็นนักวิชาการฯ: รับงานกิจกรรมข้อ 2.1 และ 2.2 ทุกรูปแบบ */
const acadReviewers = () => reviewers().filter(u => u.academic);
const isAcademicItem = (code) => /^2\.(1|2)(\.|$)/.test(code || '');
const memberClaims = (mid) => S.claims.filter(c => c.memberId === mid);
const license = (mid) => { const m = member(mid); return { issuedAt: m.issued, expiresAt: m.expires, membershipExpiresAt: m.memberExpires }; };
const ITEM = (code) => RULES.CATALOG.find(i => i.code === code);
const itemFull = (code) => ITEM(code) ? `${code} · ${ITEM(code).name}` : (code || '-');
const VARIANTS = (code) => ITEM(code).variants;
const isHour = (code, variant) => {
  const v = RULES.getVariant(code, variant);
  return v.per === 'hour';
};
const PENDING = ['SUBMITTED','IN_REVIEW','NEED_INFO'];

/** แปลงข้อมูลของสมาชิกเป็นรูปแบบที่ engine.evaluate ต้องการ */
function engineInputs(mid) {
  return memberClaims(mid).map(c => ({
    id: c.id, itemCode: c.itemCode, variant: c.variant, category: c.category,
    activityDate: c.activityDate, hours: c.hours, quantity: c.quantity,
    requestedPoints: c.requested, approvedPoints: c.approved, status: c.status, courseKey: c.courseKey || null,
  }));
}
function evalMember(mid, extra) {
  const inputs = engineInputs(mid).concat(extra || []);
  return RULES.evaluate(inputs, license(mid), S.today);
}
const counted = (ev, id) => ev.counted.find(x => x.id === id);

/* ---------------- อีเมลแจ้งเตือน ---------------- */
function mail(to, subject, body) {
  const m = { at: new Date(S.today), to, subject, body, mode: HAS_SERVER() ? 'ส่งจริง' : 'จำลอง' };
  S.mails.unshift(m);
  if (HAS_SERVER()) callServer('sendNotification', [{ to, subject, body }]).catch(e => toast('ส่งอีเมลไม่สำเร็จ: ' + e.message));
}
const mailMember = (m, subj, body) => mail(m.email, `[สภาฯ] ${subj}`, body);
const mailUser = (u, subj, body) => mail(u.email, `[สภาฯ] ${subj}`, body);

/* ---------------- ขั้นตอนของสมาชิก ---------------- */
function quoteNew(code, variant, hours, qty) {
  if (!ITEM(code)) throw new Error('ไม่พบข้อ ' + code);
  if (!VARIANTS(code).some(v => v.key === variant)) throw new Error(`ข้อ ${code} ไม่มีรูปแบบ ${variant}`);
  const q = RULES.quoteClaim({ itemCode: code, variant, hours: isHour(code, variant) ? hours : 0, quantity: isHour(code, variant) ? 1 : qty });
  return q;
}
/** ตรวจว่าการเพิ่มกิจกรรมนี้จะนับได้เท่าไร ตามกฎเต็มของ engine (รวมเพดานรายข้อ/ต่อหลักสูตร) */
/** เกณฑ์ปิดการรับกิจกรรม (50/20): เผื่อกรณีคะแนนที่อนุมัติเดิมมีปัญหา ยังผ่านเกณฑ์ต่ออายุ 40/10 */
const INTAKE_CLOSE = { CAT1: 50, CAT2: 20 };
function intakeStatus(mid) {
  const ev = evalMember(mid), p = ev.projected;
  const room = { CAT1: INTAKE_CLOSE.CAT1 - p.cat1, CAT2: INTAKE_CLOSE.CAT2 - p.cat2 };
  const minTypes = RULES.REQUIREMENTS.minActivityTypes;
  // ปิดการรับทั้งระบบเมื่อครบทั้ง 2 หมวด และมีอย่างน้อย 2 ประเภท
  // ได้รับยกเว้นข้อ 2.2 หรือ 3.1 แล้ว (ครบเกณฑ์ในรายการเดียว) → ปิดการรับกิจกรรม ยื่น ศตน.2 ได้ทันที
  const waived = !!(ev.waiver && ev.waiver.met);
  return { ev, room, types: p.types, waived, closed: waived || (room.CAT1 <= 0 && room.CAT2 <= 0 && p.types.length >= minTypes) };
}
/** คืนข้อความเหตุผลที่รับกิจกรรมนี้ไม่ได้ หรือ null ถ้ารับได้ */
/** ข้อความแจ้งเมื่อยื่น ศตน.2 แล้วยังเพิ่มกิจกรรมไม่ได้ */
const ADD_LOCK_MSG = 'ท่านยื่น ศตน.2 แล้ว จึงยังไม่สามารถเพิ่มกิจกรรมได้ เพิ่มกิจกรรมได้อีกครั้งเมื่อได้ใบอนุญาตใหม่';
/** ล็อกการเพิ่มกิจกรรมตั้งแต่ยื่น ศตน.2 จนผ่านการประเมินและได้ใบอนุญาตใหม่ (ยกเว้นตอนสภาฯ ขอเอกสารเพิ่มเติม) */
/** สถานะที่ยื่น ศตน.2 แล้วและยังอยู่ในขั้นตอนต่ออายุ (ยังเพิ่มกิจกรรมไม่ได้) */
const ASSESS_LOCKED = ['SUBMITTED', 'MEETING', 'ANNOUNCED', 'RENEW_REQ', 'AWAIT_PAY'];
function addLockReason(mid) {
  const a = S.assess[mid];
  if (!a) return null;
  if (ASSESS_LOCKED.includes(a.status)) return ADD_LOCK_MSG;
  // ผ่านแล้วแต่ยังไม่ได้รับใบอนุญาตรอบใหม่ (วันที่ออกใบยังเป็นของรอบเดิม) → ยังล็อก
  if (a.status === 'PASSED' && member(mid).issued < a.passedAt) return ADD_LOCK_MSG;
  return null;
}
function intakeBlock(mid) {
  const lock = addLockReason(mid);
  if (lock) return lock;
  // ปิดการรับทั้งระบบเฉพาะเมื่อครบ 50/20 และมีอย่างน้อย 2 ประเภทแล้วเท่านั้น
  if (intakeStatus(mid).closed) return 'ครบเกณฑ์ปิดการรับกิจกรรมแล้ว (หมวด 1 ครบ 50 หน่วย และหมวด 2 ครบ 20 หน่วย ครบ 2 ประเภทขึ้นไป)';
  return null;
}

/* ---------- ซิงก์ข้อมูลลงชีต (Apps Script) ทุกครั้งที่มีการบันทึก ---------- */
let SYNC_T = null, LAST_SYNC = null;
function pushState() {
  if (!HAS_SERVER() || !U.role || U.role === 'PUBLIC') return;   // ผู้เยี่ยมชมไม่มีสิทธิ์บันทึก
  clearTimeout(SYNC_T);
  SYNC_T = setTimeout(() => {
    if (MEMBER_IMPORT_BUSY) return;   // กำลังนำเข้าสมาชิก: ไม่ส่งสถานะเก่าไปทับ
    LAST_SYNC = 'กำลังบันทึก…'; renderSyncLabel();
    callServer('saveState', [JSON.stringify(S)])
      .then(r => {
        LAST_SYNC = r.at; renderSyncLabel();
        if (r.denied) toast(`มี ${r.denied} รายการที่ไม่มีสิทธิ์แก้ไข จึงไม่ได้บันทึก`);
      })
      .catch(e => { LAST_SYNC = 'ล้มเหลว'; renderSyncLabel(); toast('บันทึกลงชีตไม่สำเร็จ: ' + e.message); });
  }, 400);
}
function renderSyncLabel() {
  const el = document.getElementById('syncLbl'); if (el) el.textContent = 'ชีต: ' + (LAST_SYNC || 'ยังไม่ได้บันทึก');
}
function previewClaim(mid, input) {
  const quote = quoteNew(input.itemCode, input.variant, input.hours, input.quantity);
  const probe = { id: '__new', itemCode: input.itemCode, variant: input.variant, category: input.category,
    activityDate: input.activityDate, hours: input.hours, quantity: input.quantity, requestedPoints: quote.max, approvedPoints: quote.max, status: 'APPROVED', courseKey: null }; // จำลองเฉพาะการคำนวณพรีวิว
  const ev = evalMember(mid, [probe]);
  const got = counted(ev, '__new');
  const inPeriod = input.activityDate >= member(mid).issued && input.activityDate <= member(mid).expires;
  return { quote, ev, got, inPeriod, counted: got ? got.counted : 0, notes: got ? got.notes : [] };
}
function addClaim(mid, input, files) {
  const isDb = input.route === 'DB';
  let pts, variant = input.variant, category = RULES.resolveCategory(input.itemCode, input.category);
  if (isDb) {
    // เส้นทางฐานข้อมูล: เพดานคะแนนมาจากฐานข้อมูลในหมวดที่เลือก สมาชิกใส่หน่วยที่ขอได้ไม่เกินเพดาน
    const sub = RULES.resolveSubmission({ route: 'DB', dbKey: input.dbKey, dbRows: approvedDbRows(), itemCode: input.itemCode, variant: null, hours: input.hours || 0, quantity: 1, category: input.category,
      requestedPoints: input.points != null && input.points !== '' ? +input.points : undefined });
    if (sub.errors.length) throw new Error(sub.errors[0]);
    pts = sub.points; variant = null; category = sub.category; input = { ...input, itemCode: sub.itemCode };
  } else {
    const quote = quoteNew(input.itemCode, input.variant, input.hours, input.quantity);
    pts = input.points != null && input.points !== '' ? Math.min(+input.points, quote.max) : quote.max;
  }
  const c = { id: nid('A-'), memberId: mid, itemCode: input.itemCode, variant, title: input.title, detail: input.detail || '',
    category, activityDate: input.activityDate, activityEnd: input.activityEnd || input.activityDate,
    hours: input.hours || 0, quantity: input.quantity || 1, requested: pts, approved: null,
    route: isDb ? 'DB' : 'RULE', dbKey: isDb ? input.dbKey : null, org: input.org || '',
    status: 'SUBMITTED', submittedAt: new Date(S.today), files, comments: [], events: [{ at: new Date(S.today), t: 'แนบไฟล์สำเร็จ' }],
    assignHistory: [], assigneeId: null, unreadMember: false, unreadReviewer: false, reason: null };
  S.claims.unshift(c);
  const m = member(mid);
  mailMember(m, 'เพิ่มกิจกรรมสำเร็จ · ' + c.id, `ระบบได้รับกิจกรรม "${c.title}" แล้ว สถานะ: แนบไฟล์สำเร็จ\nหากคณะกรรมการเริ่มพิจารณาหรือขอเอกสารเพิ่มเติม ระบบจะแจ้งให้ทราบ`);
  reviewersNotice('มีกิจกรรมใหม่รอ Assign · ' + c.id, `${m.name} · ${c.title}`, 'รอ Assign');
  return c;
}
/** สมาชิกแก้ไขกิจกรรมที่ถูกขอเอกสารเพิ่มเติม แล้วส่งใหม่ (เก็บประวัติไว้) */
function updateClaim(claimId, input, newFiles) {
  const c = S.claims.find(x => x.id === claimId);
  const before = { title: c.title, category: c.category, activityDate: c.activityDate, hours: c.hours, requested: c.requested };
  const quote = quoteNew(input.itemCode, input.variant, input.hours, input.quantity);
  c.submittedAt = new Date(S.today); /* ส่งใหม่ = เริ่มนับ SLA ใหม่ */
  Object.assign(c, { itemCode: input.itemCode, variant: input.variant, title: input.title, detail: input.detail || '', org: input.org || c.org || '',
    category: RULES.resolveCategory(input.itemCode, input.category), activityDate: input.activityDate, activityEnd: input.activityEnd || input.activityDate,
    hours: input.hours || 0, quantity: input.quantity || 1, requested: input.points != null && input.points !== '' ? Math.min(+input.points, quote.max) : quote.max });
  c.files = (c.files || []).concat(newFiles || []);
  c.status = 'SUBMITTED'; c.deadline = null; c.unreadReviewer = true;
  const changes = claimChanges(before, c, newFiles);
  c.resubmits = [...(c.resubmits || []), { at: new Date(S.today), changes }];
  c.events.push({ at: new Date(S.today), t: 'สมาชิกแก้ไขและส่งใหม่ตามความเห็นผู้ตรวจ' + (changes.length ? ' · ' + changes.join(' · ') : '') });
  const body = `${c.title}\nส่งใหม่ครั้งที่ ${c.resubmits.length}\n` + (changes.length ? `รายการที่แก้ไข: ${changes.join(' · ')}` : 'ไม่มีการเปลี่ยนค่า');
  const assignee = userById(c.assigneeId);
  if (assignee) mailUser(assignee, 'สมาชิกแก้ไขและส่งใหม่ · ' + c.id, body);
  else reviewersNotice('สมาชิกแก้ไขและส่งใหม่ · ' + c.id, body, 'ส่งใหม่');
  return c;
}
/** รายการที่สมาชิกเปลี่ยนเมื่อแก้ไขและส่งใหม่ (เทียบกับค่าก่อนแก้) */
function claimChanges(b, c, newFiles) {
  const out = [];
  if (b.title !== c.title) out.push(`ชื่อกิจกรรม "${b.title}" → "${c.title}"`);
  if (b.category !== c.category) out.push(`หมวด ${CAT_NAME[b.category].split(' · ')[0]} → ${CAT_NAME[c.category].split(' · ')[0]}`);
  if (b.activityDate.getTime() !== c.activityDate.getTime()) out.push(`วันที่กิจกรรม ${fmt(b.activityDate)} → ${fmt(c.activityDate)}`);
  if (b.hours !== c.hours) out.push(`ชั่วโมง ${b.hours} → ${c.hours}`);
  if (b.requested !== c.requested) out.push(`หน่วยที่ขอ ${b.requested} → ${c.requested}`);
  if (newFiles && newFiles.length) out.push(`แนบเอกสารเพิ่ม ${newFiles.length} ไฟล์`);
  return out;
}
/** ผู้ตรวจยกเลิกหรือปรับลดคะแนนที่อนุมัติแล้ว (บันทึกประวัติการแก้ไขทุกครั้ง) */
function revokeClaim(claimId, newPts, reason, byId, newCat) {
  const c = S.claims.find(x => x.id === claimId);
  const from = c.approved ?? c.requested, fromCat = c.category, toCat = newCat || c.category;
  c.revokes = (c.revokes || []).concat([{ at: new Date(S.today), by: byId, from, to: newPts, reason, fromCat, toCat }]);
  c.approved = newPts; c.category = toCat;
  const catNote = toCat !== fromCat ? ` · เปลี่ยนหมวด ${CAT_NAME[fromCat].split(' · ')[0]} → ${CAT_NAME[toCat].split(' · ')[0]}` : '';
  c.events.push({ at: new Date(S.today), t: `ยกเลิก/ปรับคะแนน ${from} → ${newPts} หน่วย${catNote} · ${reason}` });
  mailMember(member(c.memberId), 'มีการปรับคะแนนกิจกรรม · ' + c.id, `${c.title}: ${from} → ${newPts} หน่วย${catNote} (${reason})`);
  return c;
}
function memberReply(claimId, text) {
  const c = S.claims.find(x => x.id === claimId);
  c.comments.push({ by: 'member', userId: c.memberId, at: new Date(S.today), text });
  c.status = 'IN_REVIEW'; c.deadline = null; c.unreadMember = false; c.unreadReviewer = true;
  c.events.push({ at: new Date(S.today), t: 'สมาชิกตอบกลับ · เริ่มการพิจารณา' });
  const assignee = userById(c.assigneeId);
  if (assignee) mailUser(assignee, 'สมาชิกตอบกลับเอกสาร · ' + c.id, text);
  else reviewersNotice('สมาชิกตอบกลับ · ' + c.id, text, 'ตอบกลับใหม่');
}
function memberSubmitAssess(mid) {
  const ev = evalMember(mid);
  if (!ev.membershipActive) return { ok: false, msg: 'บัตรสมาชิกหมดอายุ กรุณาต่ออายุที่ระบบสมาชิกของสภาฯ ก่อนยื่น ศตน.2' };
  if (!ev.canApply) return { ok: false, msg: 'ยังไม่อยู่ในช่วงที่ขอประเมินได้' };
  const a = S.assess[mid];
  memberClaims(mid).filter(c => PENDING.includes(c.status)).forEach(c => {
    c.status = 'REJECTED'; c.unreadMember = true;
    c.reason = 'คะแนนของท่านผ่านเกณฑ์การศึกษาต่อเนื่องและขอประเมินหน่วยคะแนนการศึกษาต่อเนื่องแล้ว';
    c.events.push({ at: new Date(S.today), t: 'ไม่อนุมัติ (ปิดตามการขอประเมิน)' });
  });
  a.status = 'SUBMITTED'; a.at = new Date(S.today); a.comments = [];
  a.renew = renewFor(member(mid), a.at);
  mailMember(member(mid), 'ขอประเมินหน่วยคะแนนการศึกษาต่อเนื่องแล้ว', 'ระบบได้รับคำขอประเมินหน่วยคะแนนของท่านแล้ว ติดตามสถานะได้ที่หน้าขอประเมิน');
  reviewersNotice('มีคำขอประเมิน ศตน.2 ใหม่', member(mid).name + ' · ' + member(mid).licenseNo, 'ศตน.2 ใหม่');
  return { ok: true };
}

/* ---------------- ขั้นตอนของผู้ตรวจ / Admin ---------------- */
/** มอบหมายหลักสูตรขอรับรองให้ผู้ตรวจ (ผู้ดูแลระบบ) */
function assignCourses(ids, reviewerId, byId) {
  const r = userById(reviewerId);
  ids.forEach(id => {
    const k = S.courses.find(x => x.id === id);
    if (!k.assigneeId) mailUser(userById(k.createdBy), 'เริ่มการพิจารณาหลักสูตร · ' + k.id, `หลักสูตร "${k.title}" อยู่ระหว่างการพิจารณา`);
    k.assigneeId = reviewerId;
    k.assignHistory = (k.assignHistory || []).concat([{ userId: reviewerId, at: new Date(S.today), by: byId }]);
    k.events.push({ at: new Date(S.today), t: 'มอบหมายให้ผู้ตรวจพิจารณาแล้ว', by: byId });
  });
  mailUser(r, `มอบหมายหลักสูตรให้ท่าน (${ids.length} รายการ)`, ids.join(', '));
}
function assignClaims(ids, reviewerId, byId) {
  const r = userById(reviewerId);
  ids.forEach(id => {
    const c = S.claims.find(x => x.id === id);
    c.assigneeId = reviewerId;
    c.assignHistory.push({ userId: reviewerId, at: new Date(S.today), by: byId });
    if (c.status === 'SUBMITTED') { c.status = 'IN_REVIEW'; c.events.push({ at: new Date(S.today), t: 'เริ่มการพิจารณา' }); mailMember(member(c.memberId), 'เริ่มการพิจารณา · ' + c.id, `กิจกรรม "${c.title}" อยู่ระหว่างการพิจารณา`); }
  });
  mailUser(r, `มอบหมายงานให้ท่าน (${ids.length} รายการ)`, ids.join(', '));
}
/** มอบหมายงาน ศตน.2 ให้ผู้ตรวจ (คณะอนุกรรมการ) */
function assignAssess(mids, reviewerId, byId) {
  mids.forEach(mid => {
    const a = S.assess[mid];
    a.assigneeId = reviewerId; a.assignHistory = (a.assignHistory || []).concat([{ userId: reviewerId, at: new Date(S.today), by: byId }]);
  });
}
function reviewerRequestInfo(id, text, byId) {
  const c = S.claims.find(x => x.id === id);
  c.status = 'NEED_INFO'; c.unreadMember = true; c.deadline = addDays(S.today, 14);
  c.comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text });
  c.events.push({ at: new Date(S.today), t: 'ขอเอกสารเพิ่มเติม' });
  mailMember(member(c.memberId), 'ขอเอกสารเพิ่มเติม · ' + c.id, `${text}\nกรุณาตอบกลับภายใน 14 วัน (ภายใน ${fmt(c.deadline)}) มิฉะนั้นระบบจะไม่อนุมัติกิจกรรมนี้โดยอัตโนมัติ`);
}
/** ผู้ตรวจไม่รับรอง ศตน.2 → แจ้งสมาชิกพร้อมเหตุผล */
function assessReject(mid, reason, byId) {
  const a = S.assess[mid];
  a.status = 'REJECTED'; a.reason = reason;
  a.comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text: 'ไม่ผ่านการประเมิน: ' + reason });
  mailMember(member(mid), 'ศตน.2 ไม่ผ่านการประเมินหน่วยคะแนน', 'เหตุผล: ' + reason + '\nท่านสามารถแก้ไขข้อมูลและยื่น ศตน.2 ใหม่ได้');
}
/** ความเห็นผู้ตรวจบน ศตน.2 (ไม่เปลี่ยนสถานะ) → แจ้งสมาชิก */
function assessComment(mid, text, byId) {
  S.assess[mid].comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text });
  mailMember(member(mid), 'ความเห็นจากผู้ตรวจ · ศตน.2', text);
}
/** ความเห็นผู้ตรวจบนหลักสูตร (ไม่เปลี่ยนสถานะ) → แจ้งหน่วยงาน */
function courseComment(kid, text, byId) {
  const k = S.courses.find(x => x.id === kid);
  k.comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text });
  k.unreadOrg = true;
  mailUser(userById(k.createdBy), 'ความเห็นจากผู้ตรวจ · ' + k.id, text);
}
function reviewerComment(id, text, byId) {
  const c = S.claims.find(x => x.id === id);
  c.comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text });
  mailMember(member(c.memberId), 'ความเห็นจากผู้ตรวจ · ' + c.id, text);
}
const isoDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/** ปีในฐานข้อมูลเป็นปีพุทธศักราช (ตามชื่อชีต) */
const beYear = (d) => new Date(d).getFullYear() + 543;
const claimDbKey = (c) => RULES.dbKey({ year: beYear(c.activityDate), org: c.org || '', title: c.title, date: isoDay(c.activityDate) });
/** เพดานของรายการที่ยื่นผ่านเส้นทางกฎ ตามชนิด รูปแบบ และชั่วโมงที่ยื่น */
const claimMax = (c) => RULES.quoteClaim({ itemCode: c.itemCode, variant: c.variant, hours: c.hours, quantity: c.quantity }).max;
/** หลังอนุมัติรายการรายบุคคล: ถ้าโครงการเดียวกันถึงเกณฑ์ ให้เพิ่มเป็นแถวในฐานข้อมูล */
function maybePromote(c) {
  if (c.route === 'DB' || !c.org) return;
  const key = claimDbKey(c);
  const approved = S.claims.filter(x => x.status === 'APPROVED' && x.route !== 'DB' && x.org && claimDbKey(x) === key)
    .map(x => ({ key, category: x.category, points: x.approved, claimId: x.id }));
  const cand = RULES.promotionCandidate(approved);
  if (!cand) return;
  const d = new Date(c.activityDate);
  const row = { year: beYear(d), org: c.org, title: c.title, date: isoDay(d), itemCode: c.itemCode,
    cat1: cand.category === 'CAT1' ? cand.points : 0, cat2: cand.category === 'CAT2' ? cand.points : 0, source: cand.source };
  if (addApprovedDbRow({ ...row, key: RULES.dbKey(row) })) c.events.push({ at: new Date(S.today), t: `บันทึกเข้าฐานข้อมูล (${cand.count} ครั้ง)` });
}
/** แถวฐานข้อมูลที่ยังไม่มีประเภท: ถ้ามีการอนุมัติด้วยประเภทเดียวกัน 5 ครั้ง บันทึกประเภทนั้นลงฐานข้อมูล */
function maybePromoteType(c) {
  if (c.route !== 'DB') return;
  const row = approvedDbRows().find(r => r.key === c.dbKey);
  if (!row || row.itemCode) return;
  const sameType = S.claims.filter(x => x.status === 'APPROVED' && x.route === 'DB' && x.dbKey === c.dbKey && x.itemCode === c.itemCode)
    .map(x => ({ key: c.itemCode, category: x.category, points: x.approved, claimId: x.id }));
  if (!RULES.promotionCandidate(sameType)) return;
  S.dbTypes = { ...(S.dbTypes || {}), [c.dbKey]: c.itemCode };
  c.events.push({ at: new Date(S.today), t: `บันทึกประเภท ${c.itemCode} เข้าฐานข้อมูล (อนุมัติซ้ำ ${sameType.length} ครั้ง)` });
}
/** แถวในฐานข้อมูลที่ตรงกับรายการ: เส้นทาง DB คือแถวที่เลือก เส้นทางกฎคือแถวที่คีย์ (ปี หน่วยงาน ชื่อ วันที่) ตรงกัน */
const dbRowForClaim = (c) => c.route === 'DB' ? (approvedDbRows().find(r => r.key === c.dbKey) || null)
  : (c.org ? (approvedDbRows().find(r => r.key === claimDbKey(c)) || null) : null);
/** เหตุผลที่บันทึกอัตโนมัติเมื่อผู้ตรวจลดคะแนนรายการที่ตรงกับฐานข้อมูล */
const DB_REDUCE_REASON = 'ปรับคะแนนตามคู่มือการศึกษาต่อเนื่อง (ฉบับปรับปรุงครั้งที่ 2 พ.ศ. 2567)';
/** ผู้ตรวจอนุมัติ: เส้นทาง DB ใช้คะแนนจากฐานข้อมูลเสมอ เส้นทางกฎลดได้เท่านั้นและต้องมีเหตุผล */
function reviewerApprove(id, points, byId, reason) {
  const c = S.claims.find(x => x.id === id);
  let pts = c.requested;
  if (c.route !== 'DB') {
    const row = dbRowForClaim(c);
    const reasonUsed = row && (reason == null || reason.trim() === '') ? DB_REDUCE_REASON : reason;
    const adj = RULES.adjustPoints(c.requested, points == null ? c.requested : points, reasonUsed == null ? null : reasonUsed);
    if (adj.error) return { error: adj.error };
    if (adj.pts !== c.requested) c.events.push({ at: new Date(S.today), t: `ปรับคะแนน ${c.requested} → ${adj.pts} · ${reasonUsed} · ${userById(byId)?.name || ''}` });
    pts = adj.pts;
  }
  c.status = 'APPROVED'; c.approved = pts; c.unreadMember = true; c.deadline = null;
  c.events.push({ at: new Date(S.today), t: 'อนุมัติแล้ว' });
  mailMember(member(c.memberId), 'อนุมัติกิจกรรม · ' + c.id, `กิจกรรม "${c.title}" ได้รับ ${c.approved} หน่วยคะแนน`);
  maybePromote(c);
  maybePromoteType(c);
  return { ok: true, pts };
}
function reviewerReject(id, reason, byId) {
  const c = S.claims.find(x => x.id === id);
  c.status = 'REJECTED'; c.reason = reason; c.unreadMember = true; c.deadline = null;
  c.events.push({ at: new Date(S.today), t: 'ไม่อนุมัติ' });
  mailMember(member(c.memberId), 'ไม่อนุมัติกิจกรรม · ' + c.id, 'เหตุผล: ' + reason);
}
function reviewersNotice(subject, body, _tag) {
  reviewers().forEach(u => mailUser(u, subject, body));
}

/* ---------------- หลักสูตรของหน่วยงาน ---------------- */
function orgSubmitCourse(orgId, data, byId) {
  const k = { id: nid('K'), orgId, title: data.title, itemCode: data.itemCode, variant: data.variant || 'standard', delivery: data.delivery || 'ONSITE', cat: data.cat === 2 ? 2 : 1,
    startDate: data.startDate, endDate: data.endDate, hours: data.hours, scope: data.scope || 'DOM', coordEmail: data.coordEmail || '',
    status: 'SUBMITTED', speakers: data.speakers || [], organizers: data.organizers || [], docs: data.docs || [],
    comments: [], events: [{ at: new Date(S.today), t: 'ส่งขอรับรองหลักสูตร' }],
    createdAt: new Date(S.today), createdBy: byId, unreadOrg: false, unmatched: [], imported: 0, approvedBy: null, approvedAt: null };
  S.courses.unshift(k);
  reviewersNotice('มีหลักสูตรขอรับรองใหม่ · ' + k.id, `${orgById(orgId).name} · ${k.title}`, 'หลักสูตรใหม่');
  return k;
}
/** ผู้ตรวจอนุมัติหลักสูตร → นำเข้าคะแนนวิทยากรและผู้จัดตามหน่วยที่หน่วยงานกรอก (ไม่เกินเพดานข้อ 2.9 / 2.14) */
/** คะแนนสูงสุดของหลักสูตรสำหรับผู้เข้าอบรม ตามกฎของรายการกิจกรรมและชั่วโมง (ค่าเริ่มต้นของการอนุมัติ) */
function courseMaxPts(k) { return RULES.quoteClaim({ itemCode: k.itemCode, variant: k.variant, hours: k.hours, quantity: 1 }).max; }
function approveCourse(kid, byId, pts, reason) {
  const k = S.courses.find(x => x.id === kid);
  k.approvedReason = reason || null;
  k.status = 'APPROVED'; k.approvedAt = new Date(S.today); k.approvedBy = byId;
  k.approvedPts = pts == null ? courseMaxPts(k) : pts;
  k.events.push({ at: new Date(S.today), t: `อนุมัติหลักสูตรแล้ว · คะแนนที่อนุมัติ ${k.approvedPts} · นำเข้าคะแนนวิทยากรและผู้จัดอัตโนมัติ`, by: byId });
  const unmatched = [];
  let imported = 0;
  const make = (mid, itemCode, variant, hours, pts, title, cat) => {
    S.claims.unshift({ id: nid('A-'), memberId: mid, itemCode, variant, title, detail: '', category: RULES.resolveCategory(itemCode, cat),
      activityDate: k.startDate, hours: hours || 0, quantity: 1, requested: pts, approved: pts, status: 'APPROVED',
      files: k.docs.slice(0, 1), comments: [], events: [{ at: new Date(S.today), t: 'นำเข้าจากหลักสูตร ' + k.id }], assignHistory: [],
      assigneeId: byId, unreadMember: true, unreadReviewer: false, reason: null, courseKey: k.id, courseId: k.id });
    imported++;
  };
  const split = (total, c1) => { const t = Math.max(0, total); const a1 = Math.min(c1, t); return [a1, t - a1]; };
  k.speakers.forEach(s => {
    const m = memberByLicense(s.licenseNo);
    if (!m) return unmatched.push('วิทยากร ' + s.licenseNo);
    const max = RULES.quoteClaim({ itemCode: '2.9', variant: 'default', hours: k.hours }).max;
    const [c1, c2] = split(Math.min(s.cat1 + s.cat2, max), s.cat1);
    if (c1 > 0) make(m.id, '2.9', 'default', k.hours, c1, `วิทยากร · ${k.title}`, 'CAT1');
    if (c2 > 0) make(m.id, '2.9', 'default', k.hours, c2, `วิทยากร · ${k.title}`, 'CAT2');
  });
  k.organizers.forEach(o => {
    const m = memberByLicense(o.licenseNo);
    if (!m) return unmatched.push('ผู้จัด ' + o.licenseNo);
    const variant = (k.scope === 'INTL' ? 'intl_' : 'dom_') + (o.role === 'LEAD' ? 'lead' : 'committee');
    const max = quoteNew('2.14', variant, 0, 1).max;
    const [c1, c2] = split(Math.min(o.cat1 + o.cat2, max), o.cat1);
    const label = `${o.role === 'LEAD' ? 'ผู้รับผิดชอบหลัก' : 'คณะกรรมการ'} · ${k.title}`;
    if (c1 > 0) make(m.id, '2.14', variant, 0, c1, label, 'CAT1');
    if (c2 > 0) make(m.id, '2.14', variant, 0, c2, label, 'CAT2');
  });
  k.unmatched = unmatched; k.imported = imported;
  // หลักสูตรที่อนุมัติในระบบ เพิ่มเป็นแถวในฐานข้อมูล (ไม่เพิ่มซ้ำถ้าคีย์มีแล้ว)
  const kd = new Date(k.startDate), kOrg = orgById(k.orgId)?.name || '';
  const kRow = { year: beYear(kd), org: kOrg, title: k.title, date: isoDay(kd), itemCode: k.itemCode,
    cat1: k.cat === 2 ? 0 : k.approvedPts, cat2: k.cat === 2 ? k.approvedPts : 0, source: 'หลักสูตรที่อนุมัติในระบบ' };
  addApprovedDbRow({ ...kRow, key: RULES.dbKey(kRow) });
  mailUser(userById(k.createdBy), 'อนุมัติหลักสูตรและนำเข้าคะแนนแล้ว · ' + k.id, `หลักสูตร "${k.title}" ได้รับการอนุมัติแล้ว นำเข้าคะแนนให้ผู้เกี่ยวข้อง ${imported} รายการ` + (unmatched.length ? `
ไม่พบเลขใบอนุญาตในระบบ: ${unmatched.join(', ')} (กรุณาตรวจสอบและแจ้งกลับ)` : ''));
  return { imported, unmatched };
}

/* ---------------- ศตน.2 ของผู้ตรวจ ---------------- */
function assessNeedInfo(mid, text, byId) {
  const a = S.assess[mid];
  a.status = 'NEED_INFO'; a.deadline = addDays(S.today, 14); a.comments.push({ by: 'reviewer', userId: byId, at: new Date(S.today), text });
  mailMember(member(mid), 'ศตน.2 ขอเอกสารเพิ่มเติม', text + `\nกรุณาตอบกลับภายใน 14 วัน`);
}
/** กลุ่มการต่ออายุ ตามวันที่กดส่ง ศตน.2 เทียบวันหมดอายุของใบอนุญาต: ก่อนหมด = BEFORE, หลังหมด = AFTER */
function renewFor(m, sentAt) {
  return new Date(sentAt) < new Date(m.expires) ? 'BEFORE' : 'AFTER';
}
/** เลขที่ใบอนุญาตใหม่: ตัวเลข 4 หลักล้วน (ตามตัวอย่างที่สภาฯ ใช้จริง) เลขถัดจากเลขสูงสุดที่มีอยู่ */
function newLicenseNo() {
  let n = Math.max(0, ...S.members.map(m => parseInt(m.licenseNo, 10) || 0)) + 1;
  while (S.members.some(m => m.licenseNo === String(n).padStart(4, '0'))) n++;
  return String(n).padStart(4, '0');
}
/** ชนิดการต่ออายุของ ศตน.2 นี้: ก่อนหมด (BEFORE) หรือหลังหมด (AFTER) */
function renewKindOf(mid) { const a = S.assess[mid]; return a.renew || renewFor(member(mid), a.at); }
/** ผู้ตรวจรับรองผลการประเมิน → รอเข้าที่ประชุมกรรมการสภาฯ */
function assessCertify(mid) {
  const a = S.assess[mid];
  a.status = 'MEETING'; a.certifiedAt = new Date(S.today);
  mailMember(member(mid), 'ผู้ตรวจรับรองผลการประเมินแล้ว', 'ผู้ตรวจรับรองผลการประเมิน ศตน.2 ของท่านแล้ว ขณะนี้รอเข้าที่ประชุมกรรมการสภาฯ');
}
/** กรรมการสภาฯ อนุมัติ (เจ้าหน้าที่กด): ต่อหลังหมดอายุ (ครั้งแรก) → ประกาศรายชื่อ; อื่น ๆ → รอชำระเงิน */
function committeeApprove(mid) {
  const a = S.assess[mid], m = member(mid);
  if (a.status === 'MEETING' && renewKindOf(mid) === 'AFTER') {
    a.status = 'ANNOUNCED'; a.announcedAt = new Date(S.today);
    mailMember(m, 'ประกาศรายชื่อผู้ผ่านการประเมิน', 'กรรมการสภาฯ อนุมัติและประกาศรายชื่อแล้ว กรุณาเข้าสอบสัมภาษณ์ที่ระบบสมาชิกของสภาฯ เมื่อสอบผ่านแล้วให้กดขอต่ออายุใบอนุญาตในระบบ');
    return { ok: true };
  }
  if (a.status === 'MEETING' || a.status === 'RENEW_REQ') {
    a.status = 'AWAIT_PAY'; a.approvedAt = new Date(S.today);
    mailMember(m, 'กรรมการอนุมัติแล้ว รอชำระเงิน', 'กรรมการสภาฯ อนุมัติแล้ว กรุณาชำระเงินที่ระบบสมาชิกของสภาฯ ระบบจะออกใบอนุญาตรอบใหม่เมื่อยืนยันการชำระเงิน');
    return { ok: true };
  }
  return { ok: false, msg: 'ยังไม่อยู่ในขั้นที่กรรมการอนุมัติได้' };
}
/** สมาชิกกดขอต่ออายุหลังสอบสัมภาษณ์ผ่าน (ต่อหลังหมดอายุ) → เข้าที่ประชุมรอบสอง */
function memberRequestRenew(mid) {
  const a = S.assess[mid];
  if (a.status !== 'ANNOUNCED') return { ok: false, msg: 'ยังไม่อยู่ในขั้นขอต่ออายุ' };
  a.status = 'RENEW_REQ'; a.renewRequestedAt = new Date(S.today);
  reviewersNotice('สมาชิกขอต่ออายุใบอนุญาต · ' + member(mid).name, 'สมาชิกขอต่ออายุใบอนุญาตแล้ว เข้าที่ประชุมกรรมการสภาฯ รอบสอง', 'ขอต่ออายุ');
  return { ok: true };
}
/** ยืนยันการชำระเงิน (ชำระที่ระบบสมาชิก) → ออกใบอนุญาตรอบใหม่: วันที่ออกใบและวันหมดอายุใหม่ (อายุ 5 ปี)
 *  ต่อหลังหมดอายุได้เลขใบอนุญาตใหม่ ต่อก่อนหมดอายุใช้เลขเดิม */
function confirmPayment(mid) {
  const a = S.assess[mid], m = member(mid);
  if (a.status !== 'AWAIT_PAY') return { ok: false, msg: 'ยังไม่อยู่ในขั้นรอชำระเงิน' };
  const kind = renewKindOf(mid);
  const exp = new Date(S.today); exp.setFullYear(exp.getFullYear() + 5); exp.setDate(exp.getDate() - 1);
  if (kind === 'AFTER') { m.prevLicenseNo = m.licenseNo; m.licenseNo = newLicenseNo(); }
  m.issued = new Date(S.today); m.expires = exp;
  a.status = 'PASSED'; a.passedAt = new Date(S.today); a.renew = kind;
  mailMember(m, 'ได้รับใบอนุญาตรอบใหม่', 'ระบบรับการชำระเงินแล้ว ใบอนุญาตรอบใหม่มีผลตั้งแต่วันนี้ เลขที่ใบอนุญาต ' + m.licenseNo);
  return { ok: true };
}

/* ---------------- ตัวตั้งเวลา: กฎ 14 วัน ---------------- */
function tick() {
  S.claims.forEach(c => {
    if (c.status === 'NEED_INFO' && c.deadline && S.today > c.deadline) {
      c.status = 'REJECTED';
      c.reason = 'กิจกรรม/เอกสารประกอบไม่ผ่านเกณฑ์ หากท่านยืนยันว่ากิจกรรมเป็นไปตามเกณฑ์ในคู่มือการศึกษาต่อเนื่องฯ และมีเอกสารที่แสดงรายละเอียดเพิ่มเติม โปรดเพิ่มกิจกรรมใหม่อีกครั้ง';
      c.unreadMember = true;
      c.events.push({ at: new Date(S.today), t: 'ไม่อนุมัติ (ไม่ตอบกลับภายใน 14 วัน)' });
      mailMember(member(c.memberId), 'ไม่อนุมัติกิจกรรม (ไม่ตอบกลับภายใน 14 วัน) · ' + c.id, c.reason);
    }
  });
  Object.keys(S.assess).forEach(mid => {
    const a = S.assess[mid];
    if (a.status === 'NEED_INFO' && a.deadline && S.today > a.deadline) {
      a.status = 'SUBMITTED'; a.comments.push({ by: 'system', at: new Date(S.today), text: 'ยังไม่มีการตอบกลับภายใน 14 วัน ระบบคงคำขอไว้ให้ผู้ตรวจพิจารณาต่อ' });
    }
  });
}
