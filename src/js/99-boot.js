/* ---------- เริ่มต้นระบบ ---------- */
S = seed();   // ข้อมูลเริ่มต้นตามรุ่นที่ build (เดโมหรือว่าง)
/** แปลงวันที่ที่เก็บเป็นข้อความ ISO กลับเป็น Date */
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const reviveDates = (k, v) => (typeof v === 'string' && ISO_RE.test(v) ? new Date(v) : v);


/* ---------- เข้าสู่ระบบจริง (เมื่อเชื่อมเซิร์ฟเวอร์) ---------- */
let LOGIN_STATE = null;   // ขั้นของการเข้าสู่ระบบ: null | {stage:'otp', challengeId, emailHint}

function viewServerLogin() {
  if (LOGIN_STATE && LOGIN_STATE.stage === 'otp') {
    return `<div class="card" style="max-width:420px;margin:40px auto">
      <h2>ยืนยันตัวตน</h2>
      <p class="muted small" style="margin:6px 0 14px">ส่งรหัส 6 หลักไปที่อีเมล ${esc(LOGIN_STATE.emailHint)} แล้ว รหัสมีอายุ 10 นาที</p>
      <form data-form="svOtp">
        <div class="field"><label>รหัสยืนยัน 6 หลัก</label><input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
        <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">ยืนยัน</button><button class="btn ghost" type="button" data-cmd="svBack">กลับ</button></div>
      </form></div>`;
  }
  return `<div class="card" style="max-width:420px;margin:40px auto">
    <h2>เข้าสู่ระบบ</h2>
    <p class="muted small" style="margin:6px 0 14px">ระบบการศึกษาต่อเนื่อง · สภาวิชาชีพสังคมสงเคราะห์</p>
    <form data-form="svLogin">
      <div class="field"><label>ชื่อผู้ใช้</label><input type="text" name="username" autocomplete="username" required></div>
      <div class="field"><label>รหัสผ่าน</label><input type="password" name="password" autocomplete="current-password" required></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">ถัดไป</button></div>
    </form>
    <div class="row" style="margin-top:14px;border-top:1px solid var(--line,#e5e7eb);padding-top:12px"><button class="btn ghost" type="button" data-cmd="publicBrowse">เข้าชมกิจกรรมที่รับรองและข่าวประชาสัมพันธ์</button></div></div>`;
}
/** ผู้เยี่ยมชมดูข้อมูลสาธารณะโดยไม่ต้องเข้าสู่ระบบ */
CMDS.publicBrowse = () => callServer('loadPublicState', []).then((json) => {
  const pub = json ? JSON.parse(json, reviveDates) : {};
  S = normalizeState(Object.assign(seed(), pub));
  S.today = new Date();
  U.role = 'PUBLIC'; U.uid = null; U.view = 'pHome'; U.open = null;
  render();
}).catch((e) => toast('โหลดข้อมูลไม่สำเร็จ: ' + e.message));
FORMS.svLogin = (f) => {
  callServer('login', [f.username.value.trim(), f.password.value])
    .then((r) => { LOGIN_STATE = { stage: 'otp', challengeId: r.challengeId, emailHint: r.emailHint }; render(); })
    .catch((e) => toast(e.message));
};
FORMS.svOtp = (f) => {
  callServer('verifyLogin', [LOGIN_STATE.challengeId, f.code.value.trim()])
    .then((r) => { setToken(r.token); LOGIN_STATE = null; return startServerSession(r.user); })
    .catch((e) => toast(e.message));
};
CMDS.svBack = () => { LOGIN_STATE = null; render(); };

/** โหลดข้อมูลจากชีตแล้วเข้าสู่หน้าของบัญชีนั้น */
function startServerSession(user) {
  return callServer('loadState', []).then((json) => {
    if (json) {
      S = normalizeState(JSON.parse(json, reviveDates));
      if (!DEMO_MODE) S.today = new Date();   // รุ่นใช้งานจริงใช้วันที่ปัจจุบันเสมอ
      LAST_SYNC = 'โหลดจากชีตแล้ว';
    } else if (user.role === 'ADMIN') {
      S = normalizeState(seed());   // ยังไม่มีข้อมูลในชีต: เจ้าหน้าที่เท่านั้นที่เตรียมข้อมูล demo ตั้งต้น
      LAST_SYNC = EMPTY_SHEET_LABEL;
      pushState();
    } else {
      toast('ยังไม่มีข้อมูลในระบบ กรุณาติดต่อเจ้าหน้าที่');
      return serverLogout();
    }
    applySessionUser(user);
    render();
  });
}
/** ตั้งบทบาทและหน้าเริ่มต้นตามบัญชีที่เซิร์ฟเวอร์ยืนยันแล้ว (ไม่ใช้บทบาทจากข้อมูลที่บันทึกไว้) */
function applySessionUser(user) {
  U.open = null; U.tab = 'ALL';
  if (user.role === 'MEMBER') { U.role = 'MEMBER'; U.mid = user.memberId || null; U.uid = null; U.view = 'mDash'; return; }
  if (user.role === 'ORG') { U.role = 'ORG'; U.uid = user.id; U.view = 'oDash'; return; }
  U.role = 'ADMIN'; U.uid = user.id;
  U.view = user.subRole === SUB_ROLE.REVIEWER ? 'rQueue' : 'aAssign';
}
function serverLogout() {
  callServer('logout', []).catch(() => {}).finally(() => {
    setToken(''); LOGIN_STATE = null; U.role = null; U.view = null; render();
  });
}

/* ---------- เปลี่ยนรหัสผ่านของตัวเอง ---------- */
function openChangePw() {
  openModal(`<h2>เปลี่ยนรหัสผ่าน</h2>
    <form data-form="changePw" style="margin-top:10px">
      <div class="field"><label>รหัสผ่านเดิม</label><input type="password" name="oldPwd" autocomplete="current-password" required></div>
      <div class="field"><label>รหัสผ่านใหม่ (อย่างน้อย 10 ตัว มีทั้งตัวอักษรและตัวเลข)</label><input type="password" name="newPwd" autocomplete="new-password" required></div>
      <div class="field"><label>ยืนยันรหัสผ่านใหม่</label><input type="password" name="confirmPwd" autocomplete="new-password" required></div>
      <p class="muted small">เมื่อเปลี่ยนแล้ว ระบบจะออกจากระบบทุกเครื่อง และต้องเข้าสู่ระบบใหม่</p>
      <div class="acts"><button class="btn ghost" type="button" data-cmd="close">ยกเลิก</button><button class="btn primary" type="submit">บันทึก</button></div>
    </form>`);
}
FORMS.changePw = (f) => {
  if (f.newPwd.value !== f.confirmPwd.value) return toast('รหัสผ่านใหม่สองช่องไม่ตรงกัน');
  callServer('changePassword', [f.oldPwd.value, f.newPwd.value])
    .then(() => { closeModal(); toast('เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบใหม่'); serverLogout(); })
    .catch((e) => toast(e.message));
};

/* ---------- ตอนเปิดระบบ ---------- */
(function boot() {
  if (!HAS_SERVER()) return bootUI();
  const tok = getToken();
  if (!tok) { LAST_SYNC = 'ยังไม่ได้เข้าสู่ระบบ'; return bootUI(); }
  LAST_SYNC = 'กำลังตรวจสอบการเข้าสู่ระบบ…'; renderSyncLabel();
  callServer('whoAmI', [])
    .then((user) => startServerSession(user))
    .catch(() => { setToken(''); LAST_SYNC = 'ยังไม่ได้เข้าสู่ระบบ'; bootUI(); });
})();
