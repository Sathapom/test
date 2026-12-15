/* ===== รุ่นใช้งานจริง: ไม่มีข้อมูลตัวอย่าง เริ่มจากฐานข้อมูลว่าง ===== */
const DEMO_MODE = false;
/** ข้อมูลเริ่มต้นของระบบจริง: ไม่มีสมาชิก หน่วยงาน หรือบัญชี (บัญชีแรกสร้างจาก Apps Script ด้วย bootstrapAdmin) */
function seed() {
  return {
    today: new Date(), members: [], orgs: [], users: [], claims: [], courses: [], imports: [],
    assess: {}, announcements: [], pub: [], mails: [], ui: {},
    reviewerMenus: DEFAULT_REVIEWER_MENUS.slice(), approvedDbAdded: [], dbTypes: {},
  };
}

/** รุ่นใช้งานจริงไม่มีหมายเหตุข้อมูลตัวอย่าง */
const demoNote = () => '';

/* ป้ายของรุ่นใช้งานจริง */
const EMPTY_SHEET_LABEL = 'ชีตว่าง · เริ่มต้นฐานข้อมูลใหม่';
const SAMPLE_TAG = '';
