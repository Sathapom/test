/* ===== รุ่นเดโม (build ปกติ): หน้าเลือกบทบาทจำลอง แถบเดโม และลิงก์ ?role= ===== */
/* ---------- เลือกบทบาท (แทนการเข้าสู่ระบบ) ---------- */
function viewOffline() {
  const tab = U.loginTab || 'member';
  const sel = (id, opts) => `<select id="${id}">${opts}</select>`;
  const mem = S.members.map(m => `<option value="${m.id}" ${m.id === 'M1' ? 'selected' : ''}>${esc(m.name)} · ${esc(m.licenseNo)}</option>`).join('');
  const org = S.users.filter(u => u.role === 'ORG').map(u => `<option value="${u.id}" ${u.id === 'U4' ? 'selected' : ''}>${esc(orgById(u.orgId)?.name || u.name)}</option>`).join('');
  const staff = S.users.filter(u => u.role === 'ADMIN').map(u => `<option value="${u.id}" ${u.id === 'U0' ? 'selected' : ''}>${esc(u.name)} (${SUB_LABEL[u.subRole || 'ADMIN']})</option>`).join('');
  const body = tab === 'member'
    ? `<div class="field"><label>เบอร์โทรศัพท์ที่ลงทะเบียน One Platform (สาธิต)</label><input value="081-234-5678" readonly></div>
       <div class="field"><label>เลือกตัวอย่างสมาชิก</label>${sel('loginMember', mem)}</div>
       <button class="btn primary" data-login="MEMBER">ขอรหัส OTP และเข้าสู่ระบบ</button>`
    : tab === 'org'
    ? `<div class="field"><label>เลือกหน่วยงาน</label>${sel('loginOrg', org)}</div>
       <button class="btn primary" data-login="ORG">เข้าสู่ระบบหน่วยงาน</button>`
    : `<div class="field"><label>เลือกผู้ใช้ (สถานะย่อยแสดงในวงเล็บ)</label>${sel('loginStaff', staff)}</div>
       <button class="btn primary" data-login="ADMIN">เข้าสู่ระบบเจ้าหน้าที่สภาฯ</button>`;
  return `<div class="login-stage"><div class="login-card card">
    <div class="login-head"><img class="logo" src="/*@LOGO@*/" alt=""><h1>เข้าสู่ระบบการศึกษาต่อเนื่อง</h1></div>
    ${tabsHtml([['member', 'สมาชิก'], ['org', 'หน่วยงาน'], ['staff', 'เจ้าหน้าที่สภาฯ']], tab, 'lg')}
    <div class="grid" style="gap:12px;margin-top:14px">${body}</div>
    <p class="muted tiny" style="margin-top:14px">ต้นแบบนำเสนอ · การยืนยันตัวตนเป็นการสาธิต ไม่มีการส่ง SMS หรือตรวจรหัสผ่านจริง</p>
    <button class="btn ghost" style="margin-top:10px;width:100%" data-login="PUBLIC">ดูหน้าสาธารณะ (ไม่ต้องเข้าสู่ระบบ)</button>
  </div></div>`;
}


function login(role) {
  const val = (id, def) => { const el = document.getElementById(id); return el ? el.value : def; };
  if (role === 'PUBLIC') { U.role = 'PUBLIC'; U.uid = null; U.view = 'pHome'; }
  else if (role === 'MEMBER') { U.role = 'MEMBER'; U.mid = val('loginMember', 'M1'); U.uid = null; U.view = 'mDash'; }
  else if (role === 'ORG') { U.role = 'ORG'; U.uid = val('loginOrg', 'U4'); U.view = 'oDash'; }
  else if (role === 'REVIEWER') { U.role = 'ADMIN'; U.uid = val('loginStaff', 'U1'); U.view = 'rQueue'; } // ลิงก์เดิม ?role=REVIEWER ยังใช้ได้
  else { U.role = 'ADMIN'; U.uid = val('loginStaff', 'U0'); const su = userById(U.uid); U.view = su && su.subRole === SUB_ROLE.REVIEWER ? 'rQueue' : 'aAssign'; }
  U.open = null; U.tab = 'ALL';
  render();
}

function renderOfflineBar() {
  const role = U.role ? `<span class="chip">${ROLE_LABEL[U.role]}${U.role === 'MEMBER' ? ' · ' + member(U.mid).name : U.role === 'ORG' ? ' · ' + orgById(currentOrg()).name : U.role === 'PUBLIC' ? '' : ' · ' + (userById(U.uid)?.name || '')}</span>` : '';
  document.getElementById('demoBar').innerHTML = `
    <b>ต้นแบบ · Demo</b>${role}
    <button class="mini" data-act="switchRole">⇄ เปลี่ยนบทบาท</button>
    <span class="label">วันที่จำลอง</span><b>${fmt(S.today)}</b>
    <button class="mini" data-act="day1">+1 วัน</button><button class="mini" data-act="day14">+14 วัน</button>
    <span class="label">อุปกรณ์</span>
    <div class="dseg" title="เลือกขนาดหน้าจอที่จะจำลอง"><button data-dev="desk" class="${U.dev === 'desk' ? 'on' : ''}">จอคอม</button><button data-dev="mob" class="${U.dev === 'mob' ? 'on' : ''}">มือถือ</button></div>
    <span class="grow"></span>
    <button class="mini" data-act="mail">✉️ อีเมล <span class="cnt">${S.mails.length}</span></button>
    <button class="mini" data-act="reset">↺ รีเซ็ต</button>
    <span class="label" id="syncLbl">ชีต: ${LAST_SYNC || 'ยังไม่ได้บันทึก'}</span>`;
}

/** การกระทำของแถบเดโม (ข้ามวัน, รีเซ็ตข้อมูลตัวอย่าง) คืน true เมื่อจัดการแล้ว */
function demoAction(a) {
  if (a === 'day1') { S.today = addDays(S.today, 1); pushState(); toast('เลื่อนวันที่จำลองไป 1 วัน'); render(); return true; }
  if (a === 'day14') { S.today = addDays(S.today, 14); pushState(); toast('เลื่อนวันที่จำลองไป 14 วัน (ตรวจกฎ 14 วันแล้ว)'); render(); return true; }
  if (a === 'reset') { S = seed(); U.role = null; pushState(); render(); toast('รีเซ็ตข้อมูลตัวอย่างแล้ว · กำลังเขียนลงชีต'); return true; }
  return false;
}

function setDev(v) { U.dev = v; document.body.classList.toggle('mobile', v === 'mob'); try { localStorage.setItem('cpd-dev', v); } catch (e) {} renderDemoBar(); }

/* เริ่มระบบแบบจำลอง: ใช้ลิงก์ ?role=... ได้เฉพาะรุ่นเดโม */
function bootUI() {
  let v = 'desk';
  try { v = localStorage.getItem('cpd-dev') || 'desk'; } catch (e) {}
  const q = new URLSearchParams(location.search);
  if (q.get('dev')) v = q.get('dev') === 'mob' ? 'mob' : 'desk';
  setDir();
  setDev(v === 'mob' ? 'mob' : 'desk');
  // ลิงก์ ?role=... ใช้ได้เฉพาะโหมดจำลอง (เมื่อเชื่อมเซิร์ฟเวอร์แล้วต้องเข้าสู่ระบบจริง)
  if (!HAS_SERVER() && q.get('role')) { U.view = q.get('view'); login(q.get('role')); if (q.get('view')) go(q.get('view')); }
  else render();
}
