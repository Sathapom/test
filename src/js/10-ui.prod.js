/* ===== รุ่นใช้งานจริง: ไม่มีหน้าเลือกบทบาทจำลองและแถบเดโม (เข้าสู่ระบบผ่านเซิร์ฟเวอร์เท่านั้น) ===== */
/** หน้าที่แสดงเมื่อยังไม่ได้เชื่อมต่อเซิร์ฟเวอร์ (เปิดระบบโดยไม่ผ่านลิงก์ Web App) */
function viewOffline() {
  return `<div class="login-stage"><div class="login-card card">
    <h1>ยังไม่ได้เชื่อมต่อระบบ</h1>
    <p class="muted">กรุณาเปิดระบบผ่านลิงก์ที่ได้รับจากผู้ดูแลระบบ</p>
  </div></div>`;
}
function renderOfflineBar() {
  document.getElementById('demoBar').innerHTML = '<b>ระบบการศึกษาต่อเนื่อง</b>';
}
function login() {}
function demoAction() { return false; }
function setDev() {}
function bootUI() { render(); }
