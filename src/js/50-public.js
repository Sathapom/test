/* =====================================================================
   หน้าสาธารณะ (ค้นหากิจกรรมที่รับรอง + ประกาศ) และการเริ่มต้นระบบ
   ===================================================================== */
/* อัตราคะแนนของแต่ละประเภท (แสดงบนหน้าแรก) */
const TYPE_RATE = { 1: '1 คะแนน/ชม. · ไม่เกิน 10 ต่อหลักสูตร', 2: '2.1–2.18 เช่น ตีพิมพ์ วิจัย วิทยากร นิเทศงาน', 3: 'บัณฑิตศึกษาสังคมสงเคราะห์ 50 · อบรมระยะสั้น 3 ชม./คะแนน', 4: '1 คะแนน/ชม. · ไม่เกิน 10 ต่อหลักสูตร' };
VIEWS.pHome = () => {
  const pinned = S.announcements.filter(a => a.pinned).concat(S.announcements.filter(a => !a.pinned)).slice(0, 3);
  const latest = S.pub.slice(0, 3);
  const upcoming = S.courses.filter(k => k.status === 'APPROVED' && k.startDate && new Date(k.endDate || k.startDate) >= S.today).sort((x, y) => x.startDate - y.startDate).slice(0, 3)
    .map(k => ({ id: k.id, title: k.title, date: k.startDate, delivery: k.delivery, org: orgById(k.orgId)?.name || '' }));
  const cnt = (k) => S.pub.filter(p => p.cat === (k === 'CAT1' ? 'หมวด 1' : 'หมวด 2')).length;
  return `<section class="hero">
    <div class="hero-l"><div class="muted tiny" style="color:#C9D8EE">เกณฑ์ต่ออายุใบอนุญาต · รอบการสะสม 5 ปี</div>
      <h1>สะสมหน่วยคะแนนการศึกษาต่อเนื่อง เพื่อต่ออายุใบอนุญาตประกอบวิชาชีพ</h1>
      <form class="row" data-form="pubSearch" style="background:#fff;border-radius:12px;padding:6px"><input name="q" placeholder="ค้นหากิจกรรมที่ได้รับการรับรอง" style="flex:1;min-width:0;border:0;outline:0;padding:10px;font-size:15px;color:#16233B"><button class="btn primary" type="submit">ค้นหา</button></form><div class="row"><button class="btn" data-login="MEMBER">เข้าสู่ระบบสมาชิก</button></div></div>
    <div class="hero-r"><div class="muted small" style="color:#C9D8EE">เกณฑ์ขั้นต่ำ</div>
      <div><span class="big">50</span> หน่วยคะแนน</div>
      <div class="spread small"><span>${CAT_NAME.CAT1}</span><b>40</b></div>
      <div class="spread small"><span>${CAT_NAME.CAT2}</span><b>10</b></div>
      <div class="muted tiny" style="color:#C9D8EE">เลือกกิจกรรมอย่างน้อย 2 ประเภทจาก 4 ประเภท และต้องเกิดขึ้นในช่วงถือครองใบอนุญาต</div></div>
  </section>
  <div class="grid g3" style="margin-top:16px">
    <div class="card"><div class="muted small">กิจกรรมที่สภาฯ รับรอง${SAMPLE_TAG}</div><div class="big">${S.pub.length}</div></div>
    <div class="card"><div class="muted small">หมวด 1 · ${cnt('CAT1')} รายการ</div><div class="big">${cnt('CAT1')}</div></div>
    <div class="card"><div class="muted small">หมวด 2 · ${cnt('CAT2')} รายการ</div><div class="big">${cnt('CAT2')}</div></div>
  </div>
  <h2 style="margin:22px 0 8px">ประเภทกิจกรรมการศึกษาต่อเนื่อง</h2>
  <div class="grid g4">${[1, 2, 3, 4].map(t => `<div class="card type-card"><span class="chip">${TYPE_LABEL[t]}</span><b>${esc(TYPE_NAMES[t] || TYPE_LABEL[t])}</b><span class="muted small">${esc(TYPE_RATE[t])}</span></div>`).join('')}</div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><div class="spread"><h2>ข่าวประชาสัมพันธ์</h2><button class="btn sm ghost" data-go="pNews">ดูทั้งหมด</button></div>${pinned.map(a => `<div class="ann"><b>${esc(a.title)}</b><div class="muted small">${fmt(a.at)} · ${esc(a.body)}</div></div>`).join('') || '<div class="muted">ยังไม่มีข่าว</div>'}</div>
    <div class="card"><div class="spread"><h2>กิจกรรมที่รับรองล่าสุด</h2><button class="btn sm ghost" data-go="pSearch">ดูทั้งหมด</button></div>
      ${latest.map(p => `<div class="course" style="margin-top:8px"><span class="id">${p.id}</span><b>${esc(p.title)}</b><span class="muted small">${esc(p.org)} · ${fmt(p.date)}</span></div>`).join('')}</div>
  </div>
  <div class="card" style="margin-top:16px"><div class="spread"><h2>กิจกรรมที่กำลังจะมาถึง</h2><button class="btn sm ghost" data-go="pCal">ดูปฏิทินทั้งหมด</button></div>
    ${upcoming.map(p => `<div class="course" style="margin-top:8px"><span class="id">${p.id}</span><b>${esc(p.title)}</b><span class="muted small">${fmt(p.date)} · ${p.delivery ? DELIVERY_LABEL[p.delivery] + ' · ' : ''}${esc(p.org)}</span></div>`).join('') || '<div class="muted">ยังไม่มีกิจกรรมที่กำลังจะมาถึง</div>'}</div>
  ${demoNote()}`;
};
VIEWS.pSearch = () => {
  const q = U.pubQ.trim().toLowerCase();
  const list = S.pub.filter(p => (U.pubType === 'ALL' || String(p.type) === U.pubType) &&
    (U.pubDeliv === 'ALL' || p.delivery === U.pubDeliv) && (U.pubCat === 'ALL' || p.cat === U.pubCat) &&
    (!q || p.id.toLowerCase().includes(q) || p.title.toLowerCase().includes(q) || p.org.toLowerCase().includes(q) ||
      (p.item && itemFull(p.item).toLowerCase().includes(q))));
  const anns = S.announcements.filter(a => a.pinned).concat(S.announcements.filter(a => !a.pinned)).slice(0, 3);
  return `<div class="page-head"><div><h1>ค้นหากิจกรรมที่สภาฯ รับรอง</h1><p>ค้นหาด้วย ID กิจกรรม ชื่อกิจกรรม ชื่อหน่วยงาน หรือชนิดกิจกรรม · ไม่ต้องเข้าสู่ระบบ</p></div>
    ${U.role ? '' : '<button class="btn" data-cmd="goto" data-arg="login">เข้าสู่ระบบ</button>'}</div>
  <div class="card"><div class="search"><input type="search" id="pubQ" placeholder="เช่น CPD-2569-0145 หรือ การบำบัดครอบครัว" value="${esc(U.pubQ)}"></div>
    <div class="tabs" style="margin:12px 0 0">${['ALL', '1', '2', '3', '4'].map(t => `<button class="${U.pubType === t ? 'on' : ''}" data-ptype="${t}">${t === 'ALL' ? 'ทุกประเภท' : TYPE_LABEL[t]}</button>`).join('')}</div></div>
  <div class="filter-row"><span class="muted small">การจัด</span>${[['ALL', 'ทั้งหมด'], ['ONSITE', 'Onsite'], ['ONLINE', 'Online'], ['HYBRID', 'Hybrid']].map(([k, l]) => `<button class="chip-btn ${U.pubDeliv === k ? 'on' : ''}" data-pdeliv="${k}">${l}</button>`).join('')}</div>
  <div class="filter-row"><span class="muted small">หมวด</span>${[['ALL', 'ทั้งหมด'], ['หมวด 1', 'หมวด 1'], ['หมวด 2', 'หมวด 2']].map(([k, l]) => `<button class="chip-btn ${U.pubCat === k ? 'on' : ''}" data-pcat="${k}">${l}</button>`).join('')}</div>
  <div class="grid g3" style="margin-top:14px">
    ${list.map(p => `<div class="course"><span class="id">${p.id}</span><b style="font-family:var(--head)">${esc(p.title)}</b>
      <span class="muted small">${esc(p.org)} · ${fmt(p.date)}</span>
      <span class="small"><b>ชนิดกิจกรรม</b> ${esc(p.item ? itemFull(p.item) : (TYPE_NAMES[p.type] || ''))}</span>
      <div class="row" style="margin-top:auto"><span class="chip">${TYPE_LABEL[p.type]}</span>${p.delivery ? `<span class="chip">${DELIVERY_LABEL[p.delivery]}</span>` : ''}<span class="chip">${p.cat}</span><span class="st ${PUB_STATUS[p.status || 'IMPORTED'][1]}">${PUB_STATUS[p.status || 'IMPORTED'][0]}</span><span class="chip">${p.points} หน่วย</span></div></div>`).join('')
      || '<div class="muted">ไม่พบกิจกรรมที่ตรงกับคำค้น</div>'}
  </div>
  <h2 style="margin:22px 0 8px">ประกาศ</h2>
  ${anns.map(a => `<div class="ann"><b>${esc(a.title)}</b><div class="muted small">${fmt(a.at)} · ${esc(a.body)}</div></div>`).join('')}
  ${demoNote()}`;
};
VIEWS.login = () => (HAS_SERVER() ? viewServerLogin() : viewOffline());

/* ข่าวประชาสัมพันธ์ (ทั้งหมด) · ตามต้นแบบ "pubNews" · ปักหมุดขึ้นก่อน */
VIEWS.pNews = () => {
  const list = S.announcements.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.at - a.at));
  return `<div class="page-head"><div><h1>ข่าวประชาสัมพันธ์</h1><p>ประกาศและข่าวสารจากสภาวิชาชีพสังคมสงเคราะห์</p></div></div>
  <div class="grid" style="gap:10px">${list.map(a => `<div class="card">
      <div class="spread"><b>${esc(a.title)}</b><span class="row">${a.pinned ? '<span class="chip">ปักหมุด</span>' : ''}${a.isNew ? '<span class="chip">ใหม่</span>' : ''}</span></div>
      <div class="muted small" style="margin-top:4px">${fmt(a.at)}</div>
      <p style="margin-top:8px">${esc(a.body)}</p></div>`).join('') || '<div class="card muted">ยังไม่มีข่าว</div>'}</div>
  ${demoNote()}`;
};

/* ปฏิทินการอบรม (หน้าสาธารณะ) · หลักสูตรที่อนุมัติแล้วเข้าปฏิทินอัตโนมัติ (แตกเป็นรายวันตามช่วงวันที่จัด) */
const CAL_DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const CAL_M_FULL = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const dkey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
/** หลักสูตรที่สถานะอนุมัติแล้ว แตกเป็นรายวัน: คีย์ "ปี-เดือน-วัน" (เดือนนับจาก 1) */
function calendarIndex() {
  const idx = {};
  S.courses.filter(k => k.status === 'APPROVED' && k.startDate).forEach(k => {
    const from = new Date(k.startDate), to = new Date(k.endDate || k.startDate);
    const days = Math.min(31, Math.round((to - from) / 864e5) + 1);
    for (let i = 0; i < days; i++) {
      const key = dkey(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
      (idx[key] = idx[key] || []).push(k);
    }
  });
  return idx;
}
const calState = () => { if (!U.cal) { const t = new Date(S.today); U.cal = { y: t.getFullYear(), m: t.getMonth(), day: null }; } return U.cal; };
CMDS.calNav = (arg) => { const c = calState(), d = new Date(c.y, c.m + Number(arg), 1); c.y = d.getFullYear(); c.m = d.getMonth(); c.day = null; render(); };
CMDS.calToday = () => { U.cal = null; render(); };
CMDS.calDay = (key) => { const c = calState(); c.day = c.day === key ? null : key; render(); };
const fmtRange = (k) => (dkey(k.startDate) === dkey(k.endDate || k.startDate) ? fmt(k.startDate) : `${fmt(k.startDate)} – ${fmt(k.endDate)}`);
const calCard = (k) => `<div class="course cal-card"><span class="id">${esc(k.id)}</span><b style="font-family:var(--head)">${esc(k.title)}</b>
  <span class="muted small">${esc(orgById(k.orgId)?.name || '')} · ${fmtRange(k)}</span>
  <span class="small"><b>ชนิดกิจกรรม</b> ${esc(itemFull(k.itemCode))}</span>
  <div class="row" style="margin-top:auto"><span class="chip">${DELIVERY_LABEL[k.delivery] || '-'}</span><span class="chip">${k.hours} ชม.</span><span class="chip">${k.approvedPts ?? '-'} คะแนน</span></div></div>`;
/** ช่วงปีที่เลือกได้: ครอบคลุมปีของหลักสูตรที่อนุมัติแล้วและปีปัจจุบัน เผื่อหนึ่งปีทั้งสองด้าน (และรวมปีที่กำลังดูอยู่เสมอ) */
function calYears(current) {
  const ys = S.courses.filter(k => k.status === 'APPROVED' && k.startDate).flatMap(k => [new Date(k.startDate).getFullYear(), new Date(k.endDate || k.startDate).getFullYear()]);
  ys.push(new Date(S.today).getFullYear(), current);
  const lo = Math.min(...ys) - 1, hi = Math.max(...ys) + 1;
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}
const calOverlap = (k, y, m) => new Date(k.startDate) <= new Date(y, m + 1, 0) && new Date(k.endDate || k.startDate) >= new Date(y, m, 1);
CMDS.calMode = (arg) => { U.calMode = arg; render(); };
CMDS.calYear = (arg) => { const c = calState(); c.y = Number(arg); c.day = null; render(); };
CMDS.calMonth = (arg) => { const c = calState(); c.m = Number(arg); c.day = null; render(); };
function calHead(mode) {
  return `<div class="page-head"><div><h1>ปฏิทินการอบรม</h1><p>กิจกรรมที่สภาฯ อนุมัติหลักสูตรแล้วจะปรากฏในปฏิทินนี้โดยอัตโนมัติ · ${mode === 'cal' ? 'คลิกวันที่เพื่อดูรายละเอียด' : 'เลือกปีและเดือนเพื่อดูรายการ'}</p></div></div>
  <div class="cal-seg" role="group" aria-label="รูปแบบการแสดงผล"><button type="button" class="${mode === 'cal' ? 'on' : ''}" data-cmd="calMode" data-arg="cal">ปฏิทิน</button><button type="button" class="${mode === 'tbl' ? 'on' : ''}" data-cmd="calMode" data-arg="tbl">ตาราง</button></div>`;
}
/** มุมมองตาราง: แท็บปี ปุ่มเดือนพร้อมจำนวน และตารางรายการในเดือนที่เลือก */
function calTableView() {
  const c = calState();
  const list = S.courses.filter(k => k.status === 'APPROVED' && k.startDate && calOverlap(k, c.y, c.m)).sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  const tabs = calYears(c.y).map(y => `<button type="button" class="cal-tab${y === c.y ? ' on' : ''}" data-cmd="calYear" data-arg="${y}">${y + 543}</button>`).join('');
  const months = CAL_M_FULL.map((n, i) => {
    const cnt = S.courses.filter(k => k.status === 'APPROVED' && k.startDate && calOverlap(k, c.y, i)).length;
    return `<button type="button" class="cal-mon${i === c.m ? ' on' : ''}" data-cmd="calMonth" data-arg="${i}">${n}<span class="cal-badge">${cnt}</span></button>`;
  }).join('');
  const rows = list.map((k, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(k.id)}</td>
    <td>${esc(k.title)}<div class="muted small">${esc(itemFull(k.itemCode))}</div></td>
    <td>${fmtRange(k)}</td><td class="c"><b>${k.approvedPts ?? '-'}</b><div style="color:#1E8E3E;font-weight:600;font-size:12px">อนุมัติแล้ว</div></td>
    <td>${esc(orgById(k.orgId)?.name || '')}<div class="muted small">${DELIVERY_LABEL[k.delivery] || '-'}</div></td></tr>`).join('')
    || '<tr><td colspan="6" class="c muted">ไม่มีกิจกรรมในเดือนนี้</td></tr>';
  return `${calHead('tbl')}
  <div class="card">
    <div class="cal-tabs">${tabs}</div>
    <div class="cal-months">${months}</div>
  </div>
  <h2 style="margin:20px 0 8px">ปฏิทินกิจกรรมประจำเดือน${CAL_M_FULL[c.m]} ${c.y + 543}</h2>
  <div class="cal-tbl-wrap"><table class="cal-tbl"><thead><tr><th class="c">ลำดับ</th><th class="c">รหัส</th><th>ชื่อโครงการ</th><th>วันที่จัด</th><th class="c">คะแนน</th><th>ผู้จัด</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${demoNote()}`;
}
VIEWS.pCal = () => {
  if (U.calMode === 'tbl') return calTableView();
  const c = calState(), idx = calendarIndex();
  const first = new Date(c.y, c.m, 1), lastDay = new Date(c.y, c.m + 1, 0).getDate();
  const todayKey = dkey(S.today);
  let cells = CAL_DOW.map(w => `<div class="cal-dow">${w}</div>`).join('');
  for (let i = 0; i < first.getDay(); i++) cells += '<div class="cal-cell blank"></div>';
  for (let day = 1; day <= lastDay; day++) {
    const key = `${c.y}-${c.m + 1}-${day}`, evs = idx[key] || [];
    cells += `<button type="button" class="cal-cell${key === todayKey ? ' today' : ''}${c.day === key ? ' on' : ''}" data-cmd="calDay" data-arg="${key}">
      <span class="cal-num">${day}</span>${evs.slice(0, 2).map(k => `<span class="cal-ev d-${k.delivery || 'ONLINE'}">${esc(k.title)}</span>`).join('')}${evs.length > 2 ? `<span class="cal-more">+${evs.length - 2} รายการ</span>` : ''}</button>`;
  }
  const monthEnd = new Date(c.y, c.m + 1, 0);
  const monthCourses = S.courses.filter(k => k.status === 'APPROVED' && k.startDate && new Date(k.startDate) <= monthEnd && new Date(k.endDate || k.startDate) >= first)
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  let list, heading;
  if (c.day) {
    const [y, m, d] = c.day.split('-').map(Number);
    heading = `กิจกรรมวันที่ ${fmt(new Date(y, m - 1, d))}`;
    list = (idx[c.day] || []).map(calCard).join('') || '<div class="muted">ไม่มีกิจกรรมในวันนี้</div>';
  } else {
    heading = `กิจกรรมในเดือน${CAL_M_FULL[c.m]} ${c.y + 543}`;
    list = monthCourses.map(calCard).join('') || '<div class="muted">ไม่มีกิจกรรมในเดือนนี้</div>';
  }
  return `${calHead('cal')}
  <div class="card">
    <div class="spread"><div class="row"><button class="btn sm ghost" data-cmd="calNav" data-arg="-1">‹ เดือนก่อน</button>
      <button class="btn sm ghost" data-cmd="calToday">วันนี้</button></div>
      <div class="row cal-pick"><select data-calsel="m" aria-label="เลือกเดือน">${CAL_M_FULL.map((n, i) => `<option value="${i}" ${i === c.m ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select data-calsel="y" aria-label="เลือกปี พ.ศ.">${calYears(c.y).map(y => `<option value="${y}" ${y === c.y ? 'selected' : ''}>พ.ศ. ${y + 543}</option>`).join('')}</select></div>
      <button class="btn sm ghost" data-cmd="calNav" data-arg="1">เดือนถัดไป ›</button></div>
    <div class="cal-grid">${cells}</div>
    <div class="cal-legend"><span class="muted small">ประเภทการจัด:</span><span class="cal-ev d-ONSITE">Onsite</span><span class="cal-ev d-ONLINE">Online</span><span class="cal-ev d-HYBRID">Hybrid</span></div>
  </div>
  <h2 style="margin:22px 0 8px">${heading}</h2>
  <div class="grid g3">${list}</div>
  ${demoNote()}`;
};
