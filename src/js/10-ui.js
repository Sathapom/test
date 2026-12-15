/* =====================================================================
   โครงหน้าจอ: แถบผู้นำเสนอ · เลือกบทบาท · เมนูตามบทบาท · component กลาง
   ===================================================================== */
const U = { ev: {}, otherN: 3, role: null, uid: null, mid: null, view: null, arg: null, tab: 'ALL', open: null, pubQ: '', pubType: 'ALL', pubDeliv: 'ALL', pubCat: 'ALL',
  dir: 'a', dev: 'desk', qSel: {}, aTab: 'WAIT' };

const NAV = {
  /* เมนูตามต้นแบบ (Continuous Education System UI Mockups) · ฟังก์ชันที่ต้นแบบไม่มีคงไว้ท้ายเมนู */
  MEMBER: [
    ['mDash', 'ภาพรวม', ''], ['mList', 'กิจกรรมของฉัน', ''], ['mAdd', 'เพิ่มกิจกรรม', ''],
    ['mAssess', 'ขอประเมิน ศตน.2', ''], ['mReport', 'รายงานคะแนน', ''], ['pSearch', 'ค้นหากิจกรรมที่รับรอง', ''],
  ],
  ORG: [
    ['oCourses', 'กิจกรรมของหน่วยงาน', ''], ['oNew', 'ขอรับรองกิจกรรม', ''], ['oImports', 'นำเข้าคะแนน', ''], ['oReport', 'รายงาน', ''], ['pSearch', 'ค้นหากิจกรรมที่รับรอง', ''],
  ],
  ADMIN: [
    ['aAssign', 'มอบหมายงาน (Assign)', ''], ['aAssigned', 'งานที่ Assign แล้ว', ''],
    ['rQueue', 'คิวพิจารณากิจกรรม', ''], ['rAssess', 'ประเมินหน่วยคะแนน (ศตน.2)', ''], ['rCourses', 'หลักสูตรรอพิจารณา', ''], ['rMembers', 'สมาชิก', ''],
    ['aOrgs', 'หน่วยงาน', ''], ['aMembers', 'นำเข้าสมาชิก', ''], ['aAnn', 'ประชาสัมพันธ์', ''], ['aUsers', 'เจ้าหน้าที่และสิทธิ์', ''], ['rReport', 'รายงาน', ''],
    ['rRevoke', 'ยกเลิกคืนคะแนน', ''],
    ['aImports', 'ผลนำเข้าคะแนนหน่วยงาน', ''], ['aMail', 'กล่องอีเมล', ''], ['pSearch', 'ค้นหากิจกรรมที่รับรอง', ''],
  ],
};
/* ไอคอนเมนู (Material Symbols Rounded · ตามต้นแบบ) */
const ICON = { mDash: 'dashboard', mList: 'list_alt', mAdd: 'add_circle', mAssess: 'assignment_turned_in', mReport: 'summarize',
  oCourses: 'event_note', oNew: 'add_circle', oImports: 'group_add', oDash: 'event_note', oReport: 'summarize',
  rQueue: 'inbox', rAssess: 'fact_check', rMembers: 'groups', aOrgs: 'apartment', aMembers: 'upload_file', aAnn: 'campaign', aUsers: 'admin_panel_settings', rReport: 'summarize',
  aAssign: 'assignment_ind', rCourses: 'school', rRevoke: 'undo', aImports: 'download', aMail: 'mail', pSearch: 'search' };
const DEFAULT_VIEW = { MEMBER: 'mDash', ORG: 'oCourses', ADMIN: 'rQueue' };


function newCountFor() {
  if (U.role === 'MEMBER') return S.claims.filter(c => c.memberId === U.mid && c.unreadMember).length;
  if (U.role === 'ORG') return S.courses.filter(k => k.orgId === currentOrg() && k.unreadOrg).length;
  return S.claims.filter(c => c.unreadReviewer && c.status !== 'APPROVED').length;
}
function currentOrg() { return userById(U.uid)?.orgId; }

/* ---------- แถบผู้นำเสนอ ---------- */
function renderDemoBar() {
  if (HAS_SERVER()) {
    const me = userById(U.uid) || {}; // ยังไม่เข้าระบบ (U.role = null) ก็ต้องมีค่าว่างให้อ่านได้
    const who = U.role === 'MEMBER' ? (member(U.mid) || {}).name : (me.name || '');
    document.getElementById('demoBar').innerHTML = `
      <b>${U.role ? esc(who || '') : 'ระบบการศึกษาต่อเนื่อง'}</b>${U.role ? `<span class="chip">${ROLE_LABEL[U.role] || ''}</span>` : ''}
      <span class="grow"></span>
      ${U.role ? '<button class="mini" data-act="changePw">เปลี่ยนรหัสผ่าน</button><button class="mini" data-act="logout">ออกจากระบบ</button>' : ''}
      <span class="label" id="syncLbl">ชีต: ${LAST_SYNC || 'ยังไม่ได้บันทึก'}</span>`;
    return;
  }
  renderOfflineBar();
}

/* ---------- เมนู ---------- */
const initialsOf = (n) => n.replace(/^(คุณ|ผศ\.ดร\.|ดร\.|ผศ\.)/, '').trim().slice(0, 2);
function renderNav() {
  const nav = document.getElementById('nav'), tab = document.getElementById('tabbar');
  document.body.classList.toggle('public', U.role === 'PUBLIC');
  if (!U.role || U.role === 'PUBLIC') { nav.innerHTML = ''; tab.innerHTML = ''; renderTopbar(0); return; }
  const items = NAV[U.role].filter(([id]) => can(id));
  const badge = newCountFor();
  nav.innerHTML = `<div class="brand"><img class="logo" src="/*@LOGO@*/" alt=""><div><b>การศึกษาต่อเนื่อง</b><small>สภาวิชาชีพสังคมสงเคราะห์</small></div></div>
    <div class="sec">${ROLE_LABEL[U.role]}${U.role === 'ADMIN' ? ' · ' + SUB_LABEL[currentUser()?.subRole || 'ADMIN'] : ''}</div>
    ${items.map(([id, t]) => `<a data-go="${id}" class="${U.view === id ? 'on' : ''}"><span class="ic mi">${ICON[id] || 'circle'}</span>${esc(t)}${id === 'mList' && badge ? `<span class="badge">${badge} ใหม่</span>` : ''}</a>`).join('')}
    <div class="who"><span class="av">${esc(initialsOf(U.role === 'MEMBER' ? member(U.mid).name : userById(U.uid)?.name || orgById(currentOrg())?.name || ''))}</span><div><b>${esc(U.role === 'MEMBER' ? member(U.mid).name : userById(U.uid)?.name || orgById(currentOrg())?.name || '')}</b>${U.role === 'MEMBER' ? 'เหลือ ' + dayCount(S.today, member(U.mid).expires) + ' วันก่อนหมดอายุ' : ROLE_LABEL[U.role]}
      <br><a data-act="logout" style="cursor:pointer">ออกจากระบบ</a></div></div>`;
  tab.innerHTML = items.map(([id, t]) => `<button data-go="${id}" class="${U.view === id ? 'on' : ''}"><b class="mi">${ICON[id] || 'circle'}</b>${t.split(' ')[0]}</button>`).join('');
  renderTopbar(badge);
}
function renderTopbar(badge) {
  const el = document.getElementById('topbar'); if (!el) return;
  if (U.role === 'PUBLIC') { el.innerHTML = `<div class="ttl"><img class="logo" src="/*@LOGO@*/" alt=""> การศึกษาต่อเนื่อง</div><nav class="pubnav"><a data-go="pHome" class="${U.view === 'pHome' ? 'on' : ''}">หน้าแรก</a><a data-go="pSearch" class="${U.view === 'pSearch' ? 'on' : ''}">ค้นหากิจกรรม</a><a data-go="pCal" class="${U.view === 'pCal' ? 'on' : ''}">ปฏิทินการอบรม</a><a data-go="pNews" class="${U.view === 'pNews' ? 'on' : ''}">ข่าวประชาสัมพันธ์</a><a data-cmd="loginTab" data-arg="org">สำหรับหน่วยงาน</a><a data-cmd="goto" data-arg="login">เข้าสู่ระบบ</a></nav>`; return; }
  if (!U.role) { el.innerHTML = ''; return; }
  const all = [...NAV.MEMBER, ...NAV.ORG, ...NAV.ADMIN, ['pSearch', 'ค้นหากิจกรรมที่รับรอง', '']];
  const title = (all.find(([id]) => id === U.view) || [null, ''])[1];
  const who = U.role === 'MEMBER' ? member(U.mid).name : (userById(U.uid)?.name || orgById(currentOrg())?.name || '');
  const initials = esc(who.replace(/^(คุณ|ผศ\.ดร\.|ดร\.|ผศ\.)/, '').trim().slice(0, 2));
  el.innerHTML = `<div class="ttl">${esc(title)}</div>
    <button class="bell" type="button" title="การแจ้งเตือน"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>${badge ? `<i>${badge}</i>` : ''}</button>
    <div class="avatar">${initials}</div>`;
}

/* ---------- Component กลาง ---------- */
const ring = (v, max) => {
  const p = Math.max(0, Math.min(v / max, 1)), r = 54, C = 2 * Math.PI * r;
  return `<div class="ring"><svg viewBox="0 0 128 128" width="128" height="128" style="transform:rotate(-90deg)">
    <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--soft)" stroke-width="11"/>
    <circle cx="64" cy="64" r="${r}" fill="none" stroke="var(--primary)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${C * p} ${C}"/></svg>
    <span>${v}<small>จาก ${max} หน่วย</small></span></div>`;
};
const bar = (v, max, warn) => `<div class="bar ${warn ? 'warn' : ''}"><i style="width:${Math.min(v / max, 1) * 100}%"></i></div>`;
const attach = (files) => !files || !files.length ? '<div class="muted small">ไม่มีไฟล์แนบ</div>' :
  `<div class="thumbs" style="margin-top:0">${files.map(f => f.type && f.type.startsWith('image')
    ? `<div class="thumb"><img src="${f.url}" alt=""><div>${esc(f.name)}</div></div>`
    : `<div class="thumb"><iframe src="${f.url}#view=FitH" title="${esc(f.name)}"></iframe><div>${esc(f.name)}</div></div>`).join('')}</div>`;
const chatHtml = (comments, mine) => !comments.length ? '<div class="muted small">ยังไม่มีความเห็น</div>' :
  `<div class="chat">${comments.map(m => `<div class="bub ${m.by === mine ? 'me' : ''}"><small>${m.by === 'member' ? 'สมาชิก' : m.by === 'system' ? 'ระบบ' : m.by === 'org' && mine === 'org' ? 'หน่วยงาน' : (mine === 'member' || mine === 'org') ? 'สภาวิชาชีพฯ' : (userById(m.userId)?.name || 'ผู้ตรวจ')} · ${fmtT(m.at)}</small>${esc(m.text)}</div>`).join('')}</div>`;
const timeline = (events, staff) => `<div class="tl">${(events || []).map(e => `<div><b>${esc(e.t)}</b><small>${fmtT(e.at)}${staff && e.by ? ' · โดย ' + esc(userById(e.by)?.name || '-') : ''}</small></div>`).join('') || '<span class="muted small">ยังไม่มีประวัติ</span>'}</div>`;
const tabsHtml = (list, cur, key) => `<div class="tabs">${list.map(([k, l, n]) => `<button class="${cur === k ? 'on' : ''}" data-tab="${key}:${k}">${l}${n !== undefined ? ` (${n})` : ''}</button>`).join('')}</div>`;
const empty = (t) => `<div class="card muted">${t}</div>`;

/* ---------- Modal / Toast / Drawer ---------- */
function openModal(html) { document.getElementById('modal').innerHTML = html; document.getElementById('scrim').classList.add('show'); }
function closeModal() { document.getElementById('scrim').classList.remove('show'); }
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600); }
function openMail() {
  document.getElementById('mailList').innerHTML = S.mails.length ? S.mails.map(m => `<div class="mail"><span class="muted tiny">${fmtT(m.at)} · ${m.mode}</span>
    <b>${esc(m.subject)}</b><span class="muted tiny">ถึง ${esc(m.to)}</span><pre>${esc(m.body)}</pre></div>`).join('') : '<div class="muted">ยังไม่มีอีเมล</div>';
  document.getElementById('drawer').classList.add('show');
}
document.getElementById('drawerClose').onclick = () => document.getElementById('drawer').classList.remove('show');
document.getElementById('scrim').addEventListener('click', e => { if (e.target.id === 'scrim') closeModal(); });

/* ---------- Routing / render ---------- */
const VIEWS = {};
function go(view, arg) {
  if (!can(view)) return toast('ไม่มีสิทธิ์เข้าเมนูนี้');
  if (view === 'mAdd' && U.role === 'MEMBER') {
    const lock = addLockReason(U.mid);
    if (lock) {
      const passed = S.assess[U.mid]?.status === 'PASSED';
      return openModal(`<div class="lockpop">
        <div class="lockpop-head">
          <div class="lockpop-ic"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>
          <h2>ยังเพิ่มกิจกรรมการศึกษาต่อเนื่องไม่ได้</h2>
        </div>
        <div class="lockpop-body">
          <p class="lockpop-main">${passed ? 'ผ่านการประเมินแล้ว กรุณารอใบอนุญาตรอบใหม่' : 'ส่ง ศตน.2 แล้ว กรุณารอผลพิจารณาจากกรรมการสภาฯ'}</p>
          <div class="lockpop-hl">เพิ่มกิจกรรมได้อีกครั้งเมื่อได้ใบอนุญาตใหม่แล้ว</div>
          <p class="lockpop-note">ข้อยกเว้น: หากผู้ตรวจขอเอกสารเพิ่มเติมหรือให้แก้ไขรายการใด ระบบจะเปิดให้เพิ่มกิจกรรมได้ชั่วคราว</p>
          <button class="lockpop-btn" data-cmd="close" type="button">เข้าใจแล้ว</button>
        </div>
      </div>`);
    }
  }
  U.view = view; U.arg = arg ?? null; U.open = null; U.tab = 'ALL';
  render(); window.scrollTo(0, 0);
}
VIEWS.noAccess = () => `<div class="card"><h2>ยังไม่ได้รับสิทธิ์เมนูใด</h2><p class="muted">บัญชีนี้ยังไม่มีเมนูที่เข้าถึงได้ กรุณาติดต่อผู้ดูแลระบบเพื่อกำหนดสิทธิ์</p></div>`;
function logout() { U.role = null; U.view = null; U.arg = null; render(); }

/* ---------- สิทธิ์เมนูของผู้ตรวจ/ผู้ดูแล (ผู้ดูแลหลักที่ยังไม่กำหนดสิทธิ์ ใช้ได้ทุกเมนู) ---------- */
const PERM_KEYS = [['CLAIM', 'คิวงานพิจารณากิจกรรม'], ['COURSE', 'หลักสูตรรอพิจารณา'], ['ASSESS', 'ศตน.2 รอพิจารณา'], ['ASSIGN', 'Assign งานให้ผู้ตรวจ'],
  ['REVOKE', 'ยกเลิกคืนคะแนน'], ['MEMBERS', 'รายชื่อสมาชิก'], ['REPORT', 'ผู้ผ่านการประเมิน / รายงาน'], ['IMPORTS', 'ผลนำเข้าคะแนนของหน่วยงาน'],
  ['ORGS', 'หน่วยงาน'], ['USERS', 'ผู้ตรวจและผู้ใช้งาน'], ['ANN', 'ประกาศ'], ['MAIL', 'กล่องอีเมล']];
const PERM_OF_VIEW = { rQueue: 'CLAIM', rClaim: 'CLAIM', rCourses: 'COURSE', rCourse: 'COURSE', rCourseEdit: 'COURSE', rAssess: 'ASSESS', rAssessDetail: 'ASSESS',
  aAssign: 'ASSIGN', rRevoke: 'REVOKE', rMembers: 'MEMBERS', rReport: 'REPORT', aImports: 'IMPORTS', aOrgs: 'ORGS', aUsers: 'USERS', aAnn: 'ANN', aMail: 'MAIL' };
function currentUser() { return U.role === 'ADMIN' ? userById(U.uid) : null; }
function can(view) {
  const u0 = currentUser();
  if (u0 && u0.subRole === SUB_ROLE.REVIEWER) {
    const navIds = NAV.ADMIN.map(([id]) => id);
    if (navIds.includes(view) && !visibleViews(u0, S.reviewerMenus, [view]).length) return false;
    if (LOCKED_ADMIN_VIEWS.includes(view)) return false;
  }
  const k = PERM_OF_VIEW[view];
  if (!k || !U.role || U.role === 'MEMBER' || U.role === 'ORG' || U.role === 'PUBLIC') return true;
  const u = userById(U.uid);
  return !u || !u.perms ? true : !!u.perms[k];
}
function render() {
  tick();
  if (U.role && NAV[U.role] && (U.view === 'noAccess' || !can(U.view))) {
    const first = NAV[U.role].find(([id]) => can(id));
    U.view = first ? first[0] : 'noAccess';
  }
  renderDemoBar();
  renderNav();
  const main = document.getElementById('view');
  if (!U.role) { main.innerHTML = HAS_SERVER() ? viewServerLogin() : viewOffline(); renderDemoBar(); return; }
  const fn = VIEWS[U.view] || (U.view = 'noAccess', VIEWS.noAccess);
  const y = window.scrollY;
  main.innerHTML = fn();
  if (U.view === 'mAdd' || U.view === 'mEdit') bindAdd();
  if (U.view === 'pSearch') { const q = document.getElementById('pubQ'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  window.scrollTo(0, y);
}

/* ---------- ตัวจัดการเหตุการณ์ (event delegation) ---------- */
document.addEventListener('click', (e) => {
  const t = e.target;
  const login_ = t.closest('[data-login]'); if (login_) return login(login_.dataset.login);
  const go_ = t.closest('[data-go]'); if (go_) { if (!U.role) return; return go(go_.dataset.go); }
  const dev = t.closest('button[data-dev]'); if (dev) return setDev(dev.dataset.dev);
  const tab = t.closest('[data-tab]'); if (tab) { const [k, v] = tab.dataset.tab.split(':'); if (k === 'q') { U.tab = v; U.tabTouched = true; } if (k === 'a') U.aTab = v; if (k === 'v') U.vTab = v; if (k === 'lg') U.loginTab = v; render(); return; }
  const pt = t.closest('[data-ptype]'); if (pt) { U.pubType = pt.dataset.ptype; render(); return; }
  const pd = t.closest('[data-pdeliv]'); if (pd) { U.pubDeliv = pd.dataset.pdeliv; render(); return; }
  const pc = t.closest('[data-pcat]'); if (pc) { U.pubCat = pc.dataset.pcat; render(); return; }
  const act = t.closest('[data-act]');
  if (act && !act.closest('.detail')) {
    const a = act.dataset.act;
    if (a === 'logout' || a === 'switchRole') return HAS_SERVER() ? serverLogout() : logout();
    if (a === 'changePw') return openChangePw();
    if (a === 'reset' && HAS_SERVER()) return toast('ข้อมูลจริงรีเซ็ตจากหน้านี้ไม่ได้');
    if (demoAction(a)) return;
    if (a === 'mail') return openMail();
  }
  const b = t.closest('[data-cmd]');
  if (b) { command(b.dataset.cmd, b); return pushState(); }
  const row = t.closest('[data-open]');
  if (row && !t.closest('.detail') && !t.closest('form') && !t.closest('button') && !t.closest('select') && !t.closest('input')) {
    const id = row.dataset.open; U.open = U.open === id ? null : id; return render();
  }
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.form) { e.preventDefault(); FORMS[f.dataset.form](f); return pushState(); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'pubQ') { U.pubQ = e.target.value; const c = e.target.selectionStart; render(); const q = document.getElementById('pubQ'); q.focus(); q.setSelectionRange(c, c); }
  if (e.target.dataset.sel) { /* checkbox handled on change */ }
  if (e.target.dataset.search) { U[e.target.dataset.search] = e.target.value; const c = e.target.selectionStart; const k = e.target.dataset.search; render(); const q = document.querySelector(`[data-search="${k}"]`); if (q) { q.focus(); q.setSelectionRange(c, c); } }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.calsel) { const c = calState(); if (e.target.dataset.calsel === 'm') c.m = Number(e.target.value); else c.y = Number(e.target.value); c.day = null; return render(); }
  if (e.target.dataset.pick) { const id = e.target.dataset.pick; U.qSel[id] = e.target.checked; if (U.view === 'aAssign' || U.view === 'rReport') return render(); }
  if (e.target.dataset.rmenu) { e.target.dataset.arg = e.target.dataset.rmenu; command('toggleReviewerMenu', e.target); return pushState(); }
  if (e.target.dataset.fallback) { const id = e.target.dataset.fallback; U.qSel[id] = e.target.checked; }
  if (e.target.id === 'selAll') { document.querySelectorAll('[data-pick]').forEach(cb => { cb.checked = e.target.checked; U.qSel[cb.dataset.pick] = e.target.checked; }); return render(); }
});

/* ธีมเดียว (A) — ไม่มีตัวเลือกธีมแล้ว */
function setDir() { U.dir = 'a'; document.body.dataset.dir = 'a'; renderDemoBar(); }

/* คำสั่งจากปุ่มในหน้า: data-cmd="ชื่อ" data-arg="..." */
function command(name, el) {
  const arg = el.dataset.arg;
  if (name === 'goto' && arg === 'login') { U.role = null; return render(); }
  if (name === 'goto') return go(arg);
  if (name === 'close') return closeModal();
  if (CMDS[name]) return CMDS[name](arg, el);
}
const FORMS = {};
const CMDS = {};
