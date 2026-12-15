/* ---------- ช่องทางเรียกเซิร์ฟเวอร์ (Apps Script) ----------
 * 1) อยู่ใน Apps Script (google.script.run) → ใช้ช่องทางนั้น
 * 2) อยู่บน GitHub Pages และตั้ง CPD_API_URL → ส่ง POST แบบ text/plain (ไม่มี preflight) ไปยัง Web App
 * 3) ไม่มีทั้งสองอย่าง → โหมดจำลอง
 * โทเคนเซสชันเก็บใน sessionStorage (ปิดแท็บแล้วหมดไป) และแนบให้อัตโนมัติกับคำสั่งที่ต้องล็อกอิน
 */
const HAS_GAS = () => !!(window.google && google.script && google.script.run);
const HAS_API = () => !!CPD_API_URL;
const HAS_SERVER = () => HAS_GAS() || HAS_API();

const TOKEN_KEY = 'cpd-token';
const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } };
const setToken = (t) => { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch (e) {} };
/** คำสั่งที่รับโทเคนเป็นอาร์กิวเมนต์ท้ายสุด / เป็นอาร์กิวเมนต์แรก (ตรงกับลายเซ็นใน Code.gs และ Auth.gs) */
const TOKEN_LAST = ['loadState', 'saveState', 'uploadEvidence', 'sendNotification'];
const TOKEN_FIRST = ['whoAmI', 'logout', 'changePassword', 'adminCreateAccount', 'adminResetPassword', 'previewMemberImport', 'importMembers'];
const withToken = (action, args) => {
  if (TOKEN_LAST.includes(action)) return [...args, getToken()];
  if (TOKEN_FIRST.includes(action)) return [getToken(), ...args];
  return args;
};
const SESSION_ERR_RE = /เซสชันหมดอายุ|กรุณาเข้าสู่ระบบ/;

/** เรียกฟังก์ชันฝั่งเซิร์ฟเวอร์ คืน Promise ของผลลัพธ์ */
function callServer(action, args) {
  const a = withToken(action, args || []);
  const p = HAS_GAS()
    ? new Promise((resolve, reject) => {
        google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[action](...a);
      })
    : fetch(CPD_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, args: a }),
      })
        .then((r) => { if (!r.ok) throw new Error('เซิร์ฟเวอร์ตอบ ' + r.status); return r.json(); })
        .then((j) => { if (!j.ok) throw new Error(j.error || 'เกิดข้อผิดพลาดที่เซิร์ฟเวอร์'); return j.data; });
  return p.catch((e) => {
    const protectedCall = TOKEN_LAST.includes(action) || TOKEN_FIRST.includes(action);
    if (protectedCall && action !== 'logout' && SESSION_ERR_RE.test(String((e && e.message) || e))) onSessionExpired();
    throw e;
  });
}

/** เซสชันหมดอายุหรือถูกเพิกถอน: ล้างโทเคนแล้วกลับไปหน้าเข้าสู่ระบบ */
function onSessionExpired() {
  setToken('');
  if (typeof U !== 'undefined' && U.role) {
    U.role = null;
    if (typeof toast === 'function') toast('หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
    if (typeof render === 'function') render();
  }
}
