/* ===== รุ่นเดโม (build ปกติ): ข้อมูลตัวอย่างทั้งหมด ไม่รวมอยู่ในรุ่นใช้งานจริง ===== */
const DEMO_MODE = true;
/* ---------------- ข้อมูลตัวอย่าง ---------------- */
function seed() {
  const members = [
    { id: 'M1', memberNo: '1001', name: 'พิมพ์ชนก ศรีวงศ์ใหญ่', citizenId: '3101700000001', licenseNo: '1287', issued: D(2022,3,15), cardIssued: D(2021,3,15), expires: D(2027,3,14), memberExpires: D(2029,3,14), email: 'pimchanok.demo@example.com', orgName: 'กลุ่มงานสังคมสงเคราะห์ โรงพยาบาลศูนย์ขอนแก่น', phone: '081-234-5678' },
    { id: 'M2', memberNo: '1002', name: 'ผศ.ดร.ธนพล วงศ์สวัสดิ์', citizenId: '3101700000002', licenseNo: '1848', issued: D(2023,1,10), cardIssued: D(2022,1,10), expires: D(2026,10,31), memberExpires: D(2028,10,31), email: 'thanapol.demo@example.com', orgName: '', phone: '' },
    { id: 'M3', memberNo: '1003', name: 'กาญจนา มีสุข', citizenId: '3101700000003', licenseNo: '0877', issued: D(2024,6,1), cardIssued: D(2023,6,1), expires: D(2029,5,31), memberExpires: D(2031,5,31), email: 'kanjana.demo@example.com', orgName: '', phone: '' },
    { id: 'M4', memberNo: '1004', name: 'วีระ ทองดี', citizenId: '3101700000004', licenseNo: '0120', issued: D(2019,5,1), cardIssued: D(2018,5,1), expires: D(2024,4,30), memberExpires: D(2027,4,30), email: 'veera.demo@example.com', orgName: '', phone: '' },
    { id: 'M5', memberNo: '1005', name: 'สมศรี ใจดี', citizenId: '3101700000005', licenseNo: '2210', issued: D(2023,8,1), cardIssued: D(2022,8,1), expires: D(2028,7,31), memberExpires: D(2030,7,31), email: 'somsri.demo@example.com', orgName: '', phone: '' },
    { id: 'M6', memberNo: '1006', name: 'สุดา ใจงาม', citizenId: '3101700000006', licenseNo: '3010', issued: D(2021,12,1), cardIssued: D(2020,12,1), expires: D(2026,12,20), memberExpires: D(2026,11,30), email: 'suda.demo@example.com', orgName: 'ศูนย์พัฒนาครอบครัว', phone: '081-000-0006' },
    { id: 'M7', memberNo: '1007', name: 'ชัยวัฒน์ ทองแท้', citizenId: '3101700000007', licenseNo: '3011', issued: D(2021,10,1), cardIssued: D(2020,10,1), expires: D(2026,11,15), memberExpires: D(2028,11,15), email: 'chaiwat.demo@example.com', orgName: 'สถานสงเคราะห์เด็ก', phone: '081-000-0007' },
    { id: 'M8', memberNo: '1008', name: 'มาลี สุขสันต์', citizenId: '3101700000008', licenseNo: '3012', issued: D(2023,6,1), cardIssued: D(2022,6,1), expires: D(2028,5,31), memberExpires: D(2030,5,31), email: 'malee.demo@example.com', orgName: 'กรมกิจการเด็กและเยาวชน', phone: '081-000-0008' },
  ];
  const orgs = [
    { id: 'O0', name: 'สภาวิชาชีพสังคมสงเคราะห์', kind: 'COUNCIL' },
    { id: 'O1', name: 'มูลนิธิเพื่อการพัฒนาเด็ก', kind: 'ORG' },
    { id: 'O2', name: 'คณะสังคมสงเคราะห์ศาสตร์ มหาวิทยาลัยตัวอย่าง', kind: 'ORG' },
  ];
  const users = [
    { id: 'U0', role: 'ADMIN', subRole: 'ADMIN', name: 'ผู้ดูแลระบบ', username: 'admin', email: 'admin.demo@example.com', active: true },
    { id: 'U1', role: 'ADMIN', subRole: 'REVIEWER', name: 'วรรณา ท.', username: 'wanna', email: 'wanna.demo@example.com', active: true, workload: 0 },
    { id: 'U2', role: 'ADMIN', subRole: 'REVIEWER', name: 'นิรันดร์ ก.', username: 'niran', email: 'niran.demo@example.com', active: true, workload: 0 },
    { id: 'U3', role: 'ADMIN', subRole: 'REVIEWER', academic: true, name: 'ปัณพร น.', username: 'panporn', email: 'panporn.demo@example.com', active: true, workload: 0 },
    { id: 'U4', role: 'ORG', name: 'เจ้าหน้าที่มูลนิธิฯ', username: 'org.cfd', orgId: 'O1', email: 'org.cfd.demo@example.com', active: true },
    { id: 'U5', role: 'ORG', name: 'เจ้าหน้าที่คณะฯ', username: 'org.tu', orgId: 'O2', email: 'org.tu.demo@example.com', active: true },
  ];
  const C = (o) => { const x = Object.assign({ hours: 0, quantity: 1, approved: null, files: [], comments: [], events: [], assignHistory: [], category: 'CAT1', variant: 'default', unreadMember: false, unreadReviewer: false, route: 'RULE', org: 'หน่วยงานตัวอย่าง' }, o);
    /* วันที่ยื่น (submittedAt) ใช้เริ่มนับ SLA ของผู้ตรวจ · ค่าเริ่มต้นคือเหตุการณ์แรกของกิจกรรม */
    x.submittedAt = x.submittedAt || (x.events && x.events[0] ? x.events[0].at : x.activityDate); return x; };
  const claims = [
    C({ id: 'A-001', memberId: 'M1', itemCode: '1.1.3', variant: 'standard', title: 'อบรมฟื้นฟูความรู้การคุ้มครองเด็ก', activityDate: D(2026,3,12), hours: 6, requested: 6, approved: 6, status: 'APPROVED', assigneeId: 'U1', events: [{at: D(2026,3,20), t: 'อนุมัติแล้ว'}], courseKey: 'K-OLD1' }),
    C({ id: 'A-002', memberId: 'M1', itemCode: '1.1.1', variant: 'standard', title: 'ประชุมวิชาการสังคมสงเคราะห์ประจำปี', activityDate: D(2025,5,20), hours: 6, requested: 6, approved: 6, status: 'APPROVED', assigneeId: 'U2', events: [{at: D(2025,6,2), t: 'อนุมัติแล้ว'}], courseKey: 'K-OLD2' }),
    C({ id: 'A-003', memberId: 'M1', itemCode: '2.1.1', variant: 'nat_first', title: 'บทความวารสาร TCI เรื่องผู้สูงอายุ', activityDate: D(2025,11,5), requested: 5, approved: 5, status: 'APPROVED', assigneeId: 'U1', events: [{at: D(2025,12,1), t: 'อนุมัติแล้ว'}] }),
    C({ id: 'A-004', memberId: 'M1', itemCode: '2.3', variant: 'nat_first', title: 'นำเสนอผลงานในที่ประชุมวิชาการระดับชาติ', activityDate: D(2026,6,14), requested: 8, approved: 8, status: 'APPROVED', assigneeId: 'U3', events: [{at: D(2026,7,2), t: 'อนุมัติแล้ว'}] }),
    C({ id: 'A-005', memberId: 'M1', itemCode: '2.9', variant: 'default', category: 'CAT2', title: 'วิทยากรอบรมผู้ดูแลเด็กปฐมวัย', activityDate: D(2026,2,10), hours: 3, requested: 9, approved: 9, status: 'APPROVED', assigneeId: 'U2', events: [{at: D(2026,3,1), t: 'อนุมัติแล้ว'}], courseKey: 'K-SP1' }),
    C({ id: 'A-006', memberId: 'M1', itemCode: '4', variant: 'default', category: 'CAT2', title: 'E-learning จรรยาบรรณนักสังคมสงเคราะห์', activityDate: D(2026,8,20), hours: 3, requested: 3, approved: 3, status: 'APPROVED', assigneeId: 'U1', events: [{at: D(2026,8,28), t: 'อนุมัติแล้ว'}] }),
    C({ id: 'A-007', memberId: 'M1', itemCode: '3.3', variant: 'default', title: 'หลักสูตรอบรมระยะสั้นด้านการบำบัดครอบครัว (30 ชม.)', activityDate: D(2026,10,3), hours: 30, requested: 10, status: 'IN_REVIEW', assigneeId: 'U1', assignHistory: [{userId: 'U1', at: D(2026,11,4), by: 'U0'}], events: [{at: D(2026,10,10), t: 'แนบไฟล์สำเร็จ'}, {at: D(2026,11,4), t: 'เริ่มการพิจารณา'}] }),
    C({ id: 'A-008', memberId: 'M1', itemCode: '2.16', variant: 'default', title: 'Case Review ผู้สูงอายุในชุมชน', activityDate: D(2026,9,30), requested: 5, status: 'NEED_INFO', assigneeId: 'U1', deadline: D(2026,12,9), unreadMember: true, assignHistory: [{userId: 'U1', at: D(2026,10,20), by: 'U0'}], comments: [{by: 'reviewer', userId: 'U1', at: D(2026,11,25), text: 'โปรดแนบเอกสาร Case Review ฉบับลงนามเพิ่มเติม'}], events: [{at: D(2026,10,12), t: 'แนบไฟล์สำเร็จ'}, {at: D(2026,10,20), t: 'เริ่มการพิจารณา'}, {at: D(2026,11,25), t: 'ขอเอกสารเพิ่มเติม'}] }),
    C({ id: 'A-009', memberId: 'M1', itemCode: '2.17', variant: 'default', category: 'CAT2', title: 'จิตอาสางานประชุมวิชาการสภาฯ (2 ครั้ง)', activityDate: D(2026,9,10), quantity: 2, requested: 6, status: 'SUBMITTED', events: [{at: D(2026,11,28), t: 'แนบไฟล์สำเร็จ'}] }),
    C({ id: 'A-010', memberId: 'M1', itemCode: '1.1.4', variant: 'standard', title: 'สัมมนาก่อนเริ่มถือใบอนุญาต', activityDate: D(2021,6,1), hours: 6, requested: 6, status: 'REJECTED', reason: 'วันที่จัดกิจกรรมอยู่นอกช่วงถือใบอนุญาต', events: [{at: D(2026,9,2), t: 'ไม่อนุมัติ'}] }),
    C({ id: 'A-011', memberId: 'M2', itemCode: '2.2', variant: 'full_book', title: 'ตำรา “การพัฒนาชุมชนเชิงสังคมสงเคราะห์”', activityDate: D(2025,4,1), requested: 50, approved: 50, status: 'APPROVED', assigneeId: 'U2', events: [{at: D(2026,11,25), t: 'อนุมัติแล้ว'}] }),
    C({ id: 'A-012', memberId: 'M4', itemCode: '1.1.2', variant: 'standard', title: 'การทบทวนความรู้ทางวิชาการ ด้านการคุ้มครองเด็ก', activityDate: D(2023,5,10), hours: 6, requested: 6, approved: 6, status: 'APPROVED', assigneeId: 'U1', events: [{at: D(2023,5,20), t: 'อนุมัติแล้ว'}] }),
  ];
  // เดโม: เส้นทางฐานข้อมูลที่สภาฯ รับรองแล้ว (อนุมัติแล้ว 1 รายการ และรอพิจารณา 1 รายการจากแถวที่ยังไม่มีประเภท)
  const dbTyped = APPROVED_DB_SEED.find(r => r.itemCode === '1.1.3' && r.cat1 > 0);
  const dbUntyped = APPROVED_DB_SEED.find(r => !r.itemCode && r.cat1 > 0);
  if (dbTyped) claims.push(C({ id: 'A-DB-01', memberId: 'M1', route: 'DB', dbKey: dbTyped.key, org: dbTyped.org, itemCode: dbTyped.itemCode, variant: null,
    title: dbTyped.title, activityDate: D(2026,3,12), hours: 3, quantity: 1, requested: dbTyped.cat1, approved: dbTyped.cat1, status: 'APPROVED', category: 'CAT1',
    events: [{ at: D(2026,3,20), t: 'อนุมัติแล้ว' }], assigneeId: 'U1' }));
  if (dbUntyped) claims.push(C({ id: 'A-DB-02', memberId: 'M3', route: 'DB', dbKey: dbUntyped.key, org: dbUntyped.org, itemCode: '1.1.2', variant: null,
    title: dbUntyped.title, activityDate: D(2026,10,28), hours: 2, quantity: 1, requested: dbUntyped.cat1, status: 'SUBMITTED', category: 'CAT1',
    events: [{ at: D(2026,11,28), t: 'แนบไฟล์สำเร็จ' }] }));
  // เดโม: กิจกรรมข้อ 2.1 และ 2.2 ที่รอ Assign นักวิชาการฯ (ยังไม่มีผู้ตรวจ)
  claims.push(C({ id: 'A-AC-01', memberId: 'M1', itemCode: '2.1.2', variant: 'nat_first', title: 'บทความวิชาการ “แนวทางการดูแลผู้สูงอายุในชุมชน”', activityDate: D(2026,9,18), requested: 5, status: 'SUBMITTED', category: 'CAT2', events: [{ at: D(2026,11,30), t: 'แนบไฟล์สำเร็จ' }] }));
  claims.push(C({ id: 'A-AC-02', memberId: 'M1', itemCode: '2.2', variant: 'full_book', title: 'ตำรา “การทำงานสังคมสงเคราะห์กับครอบครัว” (120 หน้า A4)', activityDate: D(2026,6,1), requested: 50, status: 'SUBMITTED', events: [{ at: D(2026,12,1), t: 'แนบไฟล์สำเร็จ' }] }));
  // เดโม: กิจกรรมจากรายการที่สภาฯ รับรองแล้ว ที่มีคะแนนสองหมวด (แยกเป็นสองรายการ ใช้เอกสารและแหล่งเดียวกัน) และรายการที่ขอเอกสารเพิ่ม
  const inM1 = r => r.date >= '2022-03-15' && r.date <= '2027-03-14';
  const twoRow = APPROVED_DB_SEED.find(r => r.itemCode && r.cat1 > 0 && r.cat2 > 0 && inM1(r));
  const needRow = APPROVED_DB_SEED.find(r => r.itemCode && r.cat1 > 0 && inM1(r) && r !== twoRow);
  if (twoRow) {
    const base = { memberId: 'M1', route: 'DB', dbKey: twoRow.key, org: twoRow.org, itemCode: twoRow.itemCode, variant: null, title: twoRow.title,
      activityDate: D(2026,5,8), hours: 3, quantity: 1, status: 'IN_REVIEW', assigneeId: 'U2', unreadReviewer: true,
      events: [{ at: D(2026,11,20), t: 'แนบไฟล์สำเร็จ' }, { at: D(2026,11,22), t: 'ถูกจ่ายงานให้ผู้ตรวจ' }] };
    claims.push(C({ ...base, id: 'A-DB-03', category: 'CAT1', requested: twoRow.cat1 }));
    claims.push(C({ ...base, id: 'A-DB-04', category: 'CAT2', requested: twoRow.cat2 }));
  }
  if (needRow) claims.push(C({ id: 'A-DB-05', memberId: 'M1', route: 'DB', dbKey: needRow.key, org: needRow.org, itemCode: needRow.itemCode, variant: null,
    title: needRow.title, activityDate: D(2025,8,15), hours: 2, quantity: 1, category: 'CAT1', requested: needRow.cat1, status: 'NEED_INFO',
    assigneeId: 'U1', deadline: D(2026,12,20), unreadMember: true,
    events: [{ at: D(2026,11,5), t: 'แนบไฟล์สำเร็จ' }, { at: D(2026,11,18), t: 'ขอเอกสารเพิ่มเติม' }] }));
  // ข้อ 2.2 และ 3.1 ใช้ key ตามคู่มือ: full_book / default
    const courses = [
        { id: 'K1', orgId: 'O1', title: 'อบรมการคุ้มครองเด็กและเยาวชนในภาวะวิกฤต รุ่นที่ 12', itemCode: '1.1.3', variant: 'standard', startDate: D(2026,11,20), endDate: D(2026,11,21), hours: 12, scope: 'DOM', coordEmail: 'coord@example.org', status: 'SUBMITTED', speakers: [{ name: 'ผศ.ดร.ธนพล วงศ์สวัสดิ์', licenseNo: '1848', cat1: 3, cat2: 0 }], organizers: [{ name: 'พิมพ์ชนก ศรีวงศ์ใหญ่', licenseNo: '1287', role: 'LEAD', cat1: 5, cat2: 0 }], docs: [{ name: 'กำหนดการ.pdf', type: 'application/pdf' }], comments: [], events: [{ at: D(2026,11,14), t: 'ส่งขอรับรองหลักสูตร' }], createdAt: D(2026,11,14), createdBy: 'U4', unreadOrg: false, unmatched: [], imported: 0, approvedBy: null, approvedAt: null },
        { id: 'K2', orgId: 'O2', title: 'จิตวิทยาครอบครัวเบื้องต้น (E-learning)', itemCode: '1.1.1', variant: 'standard', startDate: D(2026,10,1), endDate: D(2026,10,1), hours: 6, scope: 'DOM', coordEmail: 'elearn@example.org', status: 'APPROVED', speakers: [], organizers: [], docs: [], comments: [], events: [{ at: D(2026,9,25), t: 'ส่งขอรับรองหลักสูตร' }, { at: D(2026,10,10), t: 'อนุมัติแล้ว' }], createdAt: D(2026,9,25), createdBy: 'U5', unreadOrg: false, approvedAt: D(2026,10,10), approvedBy: 'U1', unmatched: [], imported: 0 },
  ];
  const assess = Object.fromEntries(members.map(m => [m.id, { status: 'IDLE', at: null, comments: [] }]));
  assess.M3 = { status: 'SUBMITTED', at: D(2026,11,15), comments: [] };
  assess.M5 = { status: 'PASSED', at: D(2026,10,20), passedAt: D(2026,10,28), comments: [] };
  // ศตน.2 ครบทุกสถานะ และทั้งสองกลุ่มการต่ออายุ (ต่อก่อนหมด / ขอขึ้นทะเบียนใหม่)
  assess.M2 = { status: 'PASSED', at: D(2026,11,5), passedAt: D(2026,11,12), comments: [] };        // ยื่นหลังหมดอายุ → ขอขึ้นทะเบียนใหม่
  assess.M4 = { status: 'NEED_INFO', at: D(2026,11,1), deadline: D(2026,12,15), comments: [{ by: 'reviewer', userId: 'U1', at: D(2026,11,20), text: 'ขอเอกสารเพิ่มเติม: แนบหนังสือรับรองการอบรมและรายชื่อผู้เข้าร่วม' }] };
  assess.M3 = { status: 'SUBMITTED', at: D(2026,11,15), comments: [] };                              // ยื่นก่อนหมดอายุ → ต่ออายุก่อนหมด
  assess.M7 = { status: 'REJECTED', at: D(2026,11,20), reason: 'หมวด 1 ไม่ครบตามเกณฑ์ที่ยื่น', renew: 'AFTER', comments: [{ by: 'reviewer', userId: 'U2', at: D(2026,11,28), text: 'ไม่ผ่านเกณฑ์: หมวด 1 ไม่ครบ' }] };
  assess.M8 = { status: 'SUBMITTED', at: D(2026,11,25), renew: 'BEFORE', comments: [] };
  const announcements = [
    { id: 'N3', title: 'เพิ่มเส้นทางการยื่นจากรายการที่สภาฯ รับรองแล้ว', body: 'เลือกรายการจากฐานข้อมูลได้ทันที คะแนนแสดงตามที่สภาฯ กำหนด หากยังไม่มีประเภทให้เลือกเองแล้วผู้ตรวจจะพิจารณาหลักฐาน', date: D(2026,12,1) },
    { id: 'N1', title: 'เปิดรับเอกสารขอประเมินหน่วยคะแนนรอบปลายปี 2569', body: 'ปุ่มขอประเมินเปิดเมื่อใบอนุญาตเหลือไม่เกิน 180 วัน', at: D(2026,11,1), pinned: true },
    { id: 'N4', title: 'บัตรสมาชิกและการนับชั่วโมง', body: 'บัตรสมาชิกหมดอายุจะยื่น ศตน.2 ไม่ได้ ให้ต่ออายุที่ระบบสมาชิกของสภาฯ ก่อน · นับเฉพาะชั่วโมงการเรียนรู้ ไม่นับพิธีเปิดที่ไม่มีการบรรยายหรือเสวนา ช่วงเบรค พักเที่ยง และกิจกรรมนันทนาการ', at: D(2026,12,1), pinned: false },
    { id: 'N2', title: 'ปรับปรุงการแจ้งเตือนทางอีเมลและสถานะการพิจารณา', body: 'สมาชิกจะได้รับอีเมลทุกขั้นตอนสำคัญ และสถานะจะแสดงชัดเจนในหน้ารายการกิจกรรม', at: D(2026,11,10), pinned: false },
  ];
  const pub = [
    { id: 'CPD-2569-0145', delivery: 'ONSITE', status: 'IMPORTED', title: 'อบรมการบำบัดครอบครัวระยะสั้น รุ่นที่ 3', org: 'สถาบันพัฒนาครอบครัว', date: D(2026,9,18), type: 1, item: '1.1.3', points: 6, cat: 'หมวด 1' },
    { id: 'CPD-2569-0162', delivery: 'ONLINE', status: 'REQUESTING', title: 'สัมมนาสวัสดิการผู้สูงอายุเชิงนโยบาย', org: 'มหาวิทยาลัยราชภัฏตัวอย่าง', date: D(2026,10,2), type: 1, item: '1.1.4', points: 5, cat: 'หมวด 1' },
    { id: 'CPD-2569-0188', delivery: 'ONLINE', status: 'ANNOUNCED', title: 'การเขียนบทความวิชาการด้านสังคมสงเคราะห์', org: 'สมาคมนักสังคมสงเคราะห์', date: D(2026,8,8), type: 2, item: '2.1.1', points: 5, cat: 'หมวด 1' },
    { id: 'CPD-2569-0203', delivery: 'ONLINE', status: 'IMPORTED', title: 'E-learning จรรยาบรรณวิชาชีพ', org: 'หน่วยงานตัวอย่าง', date: D(2026,7,15), type: 4, item: '4', points: 3, cat: 'หมวด 2' },
    { id: 'CPD-2569-0219', delivery: 'HYBRID', status: 'CONTACT', title: 'การประชุมวิชาการสังคมสงเคราะห์ประจำปี', org: 'สภาวิชาชีพสังคมสงเคราะห์', date: D(2026,11,20), type: 1, item: '1.1.1', points: 8, cat: 'หมวด 1' },
    { id: 'CPD-2569-0230', delivery: 'ONSITE', status: 'REQUESTING', title: 'การจัดการข้อมูลกรณีศึกษาในงานชุมชน', org: 'ศูนย์ฝึกอบรมชุมชน', date: D(2026,11,27), type: 2, item: '2.14', points: 10, cat: 'หมวด 1' },
  ];
  // ข้อมูลเดโมเพิ่มเติม: ครอบคลุมทุกสถานะของกิจกรรม หลักสูตร ศตน.2 การต่ออายุ การปรับคะแนน การส่งใหม่ และการนำเข้า
  const k3 = { id: 'K3', orgId: 'O1', title: 'การให้คำปรึกษาครอบครัวเบื้องต้น รุ่นที่ 4', itemCode: '1.1.1', variant: 'standard', startDate: D(2026,10,5), endDate: D(2026,10,5), hours: 6, scope: 'DOM', coordEmail: 'coord@example.org', cat: 1, delivery: 'ONSITE', status: 'APPROVED',
    speakers: [{ name: 'พิมพ์ชนก ศรีวงศ์ใหญ่', licenseNo: '1287', cat1: 2, cat2: 0 }], organizers: [{ name: 'ผศ.ดร.ธนพล วงศ์สวัสดิ์', licenseNo: '1848', role: 'LEAD', cat1: 2, cat2: 0 }],
    docs: [{ name: 'กำหนดการ.pdf', type: 'application/pdf', group: 'dtl' }, { name: 'ประวัติวิทยากร.pdf', type: 'application/pdf', group: 'cv', owner: 'พิมพ์ชนก ศรีวงศ์ใหญ่' }],
    comments: [], events: [{ at: D(2026,9,20), t: 'ส่งขอรับรองหลักสูตร' }, { at: D(2026,9,28), t: 'อนุมัติหลักสูตรแล้ว' }], createdAt: D(2026,9,20), createdBy: 'U4', unreadOrg: false, unmatched: [], imported: 1, approvedBy: 'U1', approvedAt: D(2026,9,28) };
  const k4 = { id: 'K4', orgId: 'O2', title: 'การนำเสนอวิจัยด้านผู้สูงอายุ', itemCode: '2.9', variant: 'default', startDate: D(2026,12,20), endDate: D(2026,12,20), hours: 3, scope: 'DOM', coordEmail: 'research@example.org', cat: 2, delivery: 'ONLINE', status: 'NEED_INFO',
    speakers: [], organizers: [], docs: [], comments: [{ by: 'reviewer', userId: 'U2', at: D(2026,11,30), text: 'ขอแผนการสอนและประวัติวิทยากร' }], events: [{ at: D(2026,11,25), t: 'ส่งขอรับรองหลักสูตร' }, { at: D(2026,11,30), t: 'ขอเอกสารเพิ่มเติม' }], createdAt: D(2026,11,25), createdBy: 'U5', unreadOrg: true, unmatched: [], imported: 0 };
  const k5 = { id: 'K5', orgId: 'O2', title: 'กิจกรรมทดลองหัวข้อไม่ตรงหมวด', itemCode: '1.1.1', variant: 'standard', startDate: D(2026,9,1), endDate: D(2026,9,1), hours: 6, scope: 'DOM', coordEmail: 'test@example.org', cat: 1, delivery: 'ONLINE', status: 'REJECTED', reason: 'หัวข้อไม่ตรงกับหมวด 1',
    speakers: [], organizers: [], docs: [], comments: [], events: [{ at: D(2026,8,25), t: 'ส่งขอรับรองหลักสูตร' }, { at: D(2026,9,5), t: 'ไม่อนุมัติหลักสูตร' }], createdAt: D(2026,8,25), createdBy: 'U5', unreadOrg: false, unmatched: [], imported: 0 };
  const k6 = { id: 'K6', orgId: 'O1', title: 'การให้คำปรึกษาเชิงระบบแก่ครอบครัว (ออนไลน์)', itemCode: '1.1.1', variant: 'standard', startDate: D(2026,12,15), endDate: D(2026,12,15), hours: 6, scope: 'DOM', coordEmail: 'coord@example.org', cat: 1, delivery: 'ONLINE', status: 'APPROVED',
    speakers: [], organizers: [], docs: [], comments: [], events: [{ at: D(2026,11,28), t: 'อนุมัติหลักสูตรแล้ว' }], createdAt: D(2026,11,28), createdBy: 'U4', unreadOrg: false, unmatched: [], imported: 0, approvedAt: D(2026,11,28), approvedBy: 'U1' };
  const k7 = { id: 'K7', orgId: 'O2', title: 'โครงการอบรมจริยธรรมและการคุ้มครองผู้รับบริการ (2 วัน)', itemCode: '1.1.2', variant: 'standard', startDate: D(2027,1,12), endDate: D(2027,1,13), hours: 12, scope: 'DOM', coordEmail: 'ethics@example.org', cat: 1, delivery: 'ONSITE', status: 'APPROVED',
    speakers: [], organizers: [], docs: [], comments: [], events: [{ at: D(2026,11,29), t: 'อนุมัติหลักสูตรแล้ว' }], createdAt: D(2026,11,29), createdBy: 'U4', unreadOrg: false, unmatched: [], imported: 0, approvedAt: D(2026,11,29), approvedBy: 'U1' };
  const k8 = { id: 'K8', orgId: 'O2', title: 'การนำเสนอผลงานวิชาการด้านผู้สูงอายุ', itemCode: '2.3', variant: 'default', startDate: D(2026,12,15), endDate: D(2026,12,15), hours: 3, scope: 'DOM', coordEmail: 'research@example.org', cat: 2, delivery: 'HYBRID', status: 'APPROVED',
    speakers: [], organizers: [], docs: [], comments: [], events: [{ at: D(2026,11,30), t: 'อนุมัติหลักสูตรแล้ว' }], createdAt: D(2026,11,30), createdBy: 'U4', unreadOrg: false, unmatched: [], imported: 0, approvedAt: D(2026,11,30), approvedBy: 'U1' };
  courses.push(k3, k4, k5, k6, k7, k8);
  courses.forEach(k => { if (k.status === 'APPROVED' && k.approvedPts == null) k.approvedPts = courseMaxPts(k); });
  claims.push(
    C({ id: 'A-101', memberId: 'M6', itemCode: '1.1.1', variant: 'standard', title: 'ประชุมวิชาการด้านครอบครัว', activityDate: D(2026,6,1), hours: 6, requested: 6, approved: 6, status: 'APPROVED', assigneeId: 'U2', events: [{ at: D(2026,6,2), t: 'ยื่นกิจกรรม' }, { at: D(2026,6,10), t: 'อนุมัติ' }] }),
    C({ id: 'A-102', memberId: 'M6', itemCode: '2.3', variant: 'nat_first', title: 'นำเสนอผลงานวิชาการระดับชาติ (ปรับคะแนนหลังตรวจหลักฐาน)', activityDate: D(2026,3,14), requested: 8, approved: 4, status: 'APPROVED', assigneeId: 'U3',
      revokes: [{ at: D(2026,10,5), by: 'U1', from: 8, to: 4, reason: 'ปรับตามหลักฐานที่แนบ', fromCat: 'CAT1', toCat: 'CAT1' }], events: [{ at: D(2026,3,15), t: 'ยื่นกิจกรรม' }, { at: D(2026,10,5), t: 'ยกเลิก/ปรับคะแนน 8 → 4 หน่วย · ปรับตามหลักฐานที่แนบ' }] }),
    C({ id: 'A-103', memberId: 'M7', itemCode: '2.9', category: 'CAT2', title: 'วิทยากรอบรมผู้ดูแลเด็กปฐมวัย', activityDate: D(2026,9,15), hours: 3, requested: 9, status: 'NEED_INFO', assigneeId: 'U1', deadline: D(2026,12,9), unreadMember: true, assignHistory: [{ userId: 'U1', at: D(2026,11,28) }],
      comments: [{ by: 'reviewer', userId: 'U1', at: D(2026,11,30), text: 'ขอหนังสือรับรองการเป็นวิทยากร' }], events: [{ at: D(2026,11,20), t: 'ยื่นกิจกรรม' }, { at: D(2026,11,30), t: 'ขอเอกสารเพิ่มเติม' }] }),
    C({ id: 'A-104', memberId: 'M7', itemCode: '1.1.3', variant: 'standard', title: 'อบรมการคุ้มครองเด็ก (ส่งใหม่หลังแก้ไข)', activityDate: D(2026,8,8), hours: 6, requested: 5, status: 'SUBMITTED', assigneeId: 'U2', submittedAt: D(2026,11,29),
      resubmits: [{ at: D(2026,11,29), changes: ['หน่วยที่ขอ 6 → 5'] }], events: [{ at: D(2026,11,20), t: 'ยื่นกิจกรรม' }, { at: D(2026,11,29), t: 'สมาชิกแก้ไขและส่งใหม่ตามความเห็นผู้ตรวจ · หน่วยที่ขอ 6 → 5' }] }),
    C({ id: 'A-105', memberId: 'M8', itemCode: '1.1.4', variant: 'standard', title: 'สัมมนาเตรียมความพร้อมวิชาชีพ', activityDate: D(2026,5,5), hours: 6, requested: 6, status: 'REJECTED', reason: 'ไม่มีหลักฐานการเข้าร่วม', events: [{ at: D(2026,5,6), t: 'ยื่นกิจกรรม' }, { at: D(2026,5,12), t: 'ไม่อนุมัติ · ไม่มีหลักฐานการเข้าร่วม' }] }),
    C({ id: 'A-106', memberId: 'M8', itemCode: '4', variant: 'default', category: 'CAT2', title: 'E-book จรรยาบรรณวิชาชีพ', activityDate: D(2026,11,20), hours: 2, requested: 2, status: 'SUBMITTED', events: [{ at: D(2026,11,21), t: 'ยื่นกิจกรรม' }] }),
    C({ id: 'A-107', memberId: 'M6', itemCode: '3.1', variant: 'default', title: 'หลักสูตรการบำบัดครอบครัวระดับ 1', activityDate: D(2026,10,20), hours: 30, requested: 10, status: 'IN_REVIEW', assigneeId: 'U3', events: [{ at: D(2026,10,21), t: 'ยื่นกิจกรรม' }, { at: D(2026,11,2), t: 'รับเรื่องพิจารณา' }] })
  );
  claims.push(
    C({ id: 'A-108', memberId: 'M5', itemCode: '2.3', variant: 'default', title: 'ผลงานวิชาการที่ได้รับการตีพิมพ์ (ปรับเป็นหมวด 2)', category: 'CAT2', activityDate: D(2026,4,10), hours: 0, requested: 2, approved: 2, status: 'APPROVED', assigneeId: 'U3', files: [{ name: 'หลักฐานการตีพิมพ์.pdf', type: 'application/pdf' }],
      revokes: [{ at: D(2026,11,1), by: 'U1', from: 4, to: 2, reason: 'ปรับเป็นหมวด 2 ตามเกณฑ์', fromCat: 'CAT1', toCat: 'CAT2' }], events: [{ at: D(2026,4,12), t: 'ยื่นกิจกรรม' }, { at: D(2026,11,1), t: 'ยกเลิก/ปรับคะแนน 4 → 2 หน่วย · ปรับเป็นหมวด 2 ตามเกณฑ์' }] }),
    C({ id: 'A-109', memberId: 'M3', itemCode: '1.1.4', variant: 'standard', title: 'สัมมนาการทำงานกับครอบครัว', activityDate: D(2026,7,20), hours: 6, requested: 3, approved: 0, status: 'APPROVED', assigneeId: 'U2', files: [{ name: 'ใบลงทะเบียน.pdf', type: 'application/pdf' }],
      revokes: [{ at: D(2026,11,15), by: 'U1', from: 3, to: 0, reason: 'ไม่พบหลักฐานการเข้าร่วม', fromCat: 'CAT1', toCat: 'CAT1' }], events: [{ at: D(2026,7,21), t: 'ยื่นกิจกรรม' }, { at: D(2026,11,15), t: 'ยกเลิก/ปรับคะแนน 3 → 0 หน่วย · ไม่พบหลักฐานการเข้าร่วม' }] }),
    C({ id: 'A-110', memberId: 'M3', itemCode: '1.1.1', variant: 'standard', title: 'อบรมการทำงานสังคมสงเคราะห์เชิงรุก', activityDate: D(2026,10,28), hours: 6, requested: 3, status: 'SUBMITTED', assigneeId: 'U2', submittedAt: D(2026,11,6), files: [{ name: 'กำหนดการอบรม.pdf', type: 'application/pdf' }], events: [{ at: D(2026,11,6), t: 'ยื่นกิจกรรม' }] })
  );
  const demoImp2 = { id: 'IMP-2026-002', orgId: 'O1', courseId: 'K3', createdAt: D(2026,10,12), status: 'FINISHED', count: 1, rows: [{ mid: 'M6', result: 'นำเข้าแล้ว' }, { mid: 'M7', result: 'ซ้ำ · ไม่นำเข้า' }, { mid: null, result: 'ไม่พบในระบบ' }] };
  const demoMails = [
    { at: D(2026,11,28), to: 'chaiwat.demo@example.com', subject: 'ขอเอกสารเพิ่มเติม · A-103', body: 'กรุณาแนบหนังสือรับรองการเป็นวิทยากร', mode: 'จำลอง' },
    { at: D(2026,11,29), to: 'suda.demo@example.com', subject: 'ผลการปรับคะแนน · A-102', body: 'คะแนนปรับจาก 8 เป็น 4 หน่วย', mode: 'จำลอง' },
    { at: D(2026,11,30), to: 'research@example.org', subject: 'ขอเอกสารเพิ่มเติมหลักสูตร K4', body: 'ขอแผนการสอนและประวัติวิทยากร', mode: 'จำลอง' },
  ];
  const k2 = courses.find(k => k.id === 'K2'); if (k2) k2.imported = 2;
  const demoImp = { id: 'IMP-2026-001', orgId: 'O2', courseId: 'K2', createdAt: D(2026,10,12), status: 'FINISHED', count: 2, rows: [{ mid: 'M1', result: 'นำเข้าแล้ว' }, { mid: 'M3', result: 'นำเข้าแล้ว' }] };
  claims.push(...['M1', 'M3'].map((mid, i) => ({ id: 'A-DEMO-' + (i + 1), memberId: mid, itemCode: '1.1.1', variant: 'standard', title: k2 ? k2.title : '', category: 'CAT1', activityDate: D(2026,10,1), activityEnd: D(2026,10,1), hours: 6, quantity: 1, requested: 3, approved: 3, status: 'APPROVED', detail: '', files: [], comments: [], events: [{ at: D(2026,10,12), t: 'นำเข้าคะแนนจากหลักสูตร K2 (IMP-2026-001)' }], assignHistory: [], assigneeId: 'U1', unreadMember: false, unreadReviewer: false, reason: null, courseKey: 'K2', courseId: 'K2' })));
  return { today: D(2026,12,2), members, orgs, users, claims, courses, imports: [demoImp, demoImp2], assess, announcements, pub, mails: demoMails, ui: {}, reviewerMenus: DEFAULT_REVIEWER_MENUS.slice(), approvedDbAdded: [], dbTypes: {} };
}

/** หมายเหตุใต้หน้าสาธารณะว่าเป็นข้อมูลตัวอย่าง (เฉพาะรุ่นเดโม) */
const demoNote = () => '<p class="muted tiny" style="margin-top:14px">ข้อมูลตัวอย่างเพื่อการนำเสนอ</p>';

/* ป้ายของรุ่นเดโมเท่านั้น (รุ่นใช้งานจริงมีค่าอื่นใน 00-seed.prod.js) */
const EMPTY_SHEET_LABEL = 'ชีตว่าง · บันทึกข้อมูล demo';
const SAMPLE_TAG = ' (ตัวอย่าง)';
