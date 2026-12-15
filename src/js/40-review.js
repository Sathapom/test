/* =====================================================================
   หน้าจอ "ผู้ตรวจ" และ "ผู้ดูแลระบบ (สภาฯ)"
   ผู้ตรวจเห็นเฉพาะงานที่ตนได้รับ Assign (หรือทั้งหมดถ้าเป็น Admin) — ดูรายละเอียดได้ทุกรายการ
   ===================================================================== */
const claimOwner = (c) => userById(c.assigneeId)?.name || '-';
const isAdmin = () => U.role === 'ADMIN' && currentUser()?.subRole !== SUB_ROLE.REVIEWER; // ผู้ดูแลระบบเท่านั้น (ผู้ตรวจไม่ใช่)
const canAct = (c) => isAdmin() || c.assigneeId === U.uid;
const cumTotal = (mid) => evalMember(mid).approved.total;
const itemShort = (code) => `${code} · ${ITEM(code).short}`;
const claimRow = (c, extra) => `<tr class="rowlink ${c.unreadReviewer ? '' : ''}" data-cmd="openClaim" data-arg="${c.id}">
  <td>${c.unreadReviewer ? '<span class="new">ใหม่</span>' : ''}</td>
  <td class="code">${c.id}</td>
  <td>${esc(member(c.memberId).name)}<div class="tiny muted">${esc(member(c.memberId).licenseNo)}</div></td>
  <td>${esc(c.title)}<div class="tiny muted">${esc(itemShort(c.itemCode))}</div></td>
  <td>${fmt(c.activityDate)}<div class="tiny muted">ยื่น ${fmt(c.submittedAt || c.activityDate)}</div></td>
  <td class="num">${c.status === 'APPROVED' ? c.approved : c.requested}</td>
  <td class="num">${cumTotal(c.memberId)}</td>
  <td>${esc(claimOwner(c))}</td>
  <td>${claimChip(c.status)}</td>${extra || ''}</tr>`;
const claimTable = (list, withPick) => `<div style="overflow:auto"><table><thead><tr><th></th><th>รหัส</th><th>สมาชิก</th><th>กิจกรรม</th><th>วันที่กิจกรรม · ยื่น</th><th class="num">หน่วย</th><th class="num">คะแนนสะสม</th><th>ผู้รับผิดชอบ</th><th>สถานะ</th>${withPick ? '<th></th>' : ''}</tr></thead>
  <tbody>${list.map(c => withPick ? claimRowPick(c) : claimRow(c)).join('') || '<tr><td colspan="10" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>`;
const claimRowPick = (c) => claimRow(c, `<td onclick="event.stopPropagation()"><input type="checkbox" data-pick="${c.id}" ${U.qSel[c.id] ? 'checked' : ''}></td>`).replace(' data-cmd="openClaim" data-arg="' + c.id + '"', '');

/* ---------- คิวงานกิจกรรม ---------- */
/* SLA ของผู้ตรวจ (ตามต้นแบบ): พิจารณาภายใน 30 วัน · เตือนเมื่อเหลือไม่เกิน 5 วัน · หยุดนับเมื่อรอผู้ยื่นตอบกลับ */
const SLA_DAYS = 30, SLA_WARN_DAYS = 5;
const waitedDays = (c) => {
  const t = new Date(c.submittedAt || (c.events && c.events[0] ? c.events[0].at : c.activityDate));
  return Math.max(0, Math.floor((new Date(S.today) - t) / 864e5));
};
/** คืน 'OVER' เกินกำหนด · 'NEAR' ใกล้ครบ · 'OK' ปกติ · 'PAUSE' รอผู้ยื่น · null ไม่อยู่ในการนับ */
const slaState = (c) => {
  if (c.status === 'NEED_INFO') return 'PAUSE';
  if (!['SUBMITTED', 'IN_REVIEW'].includes(c.status)) return null;
  const r = SLA_DAYS - waitedDays(c);
  return r < 0 ? 'OVER' : r <= SLA_WARN_DAYS ? 'NEAR' : 'OK';
};
VIEWS.rQueue = () => {
  const admin = isAdmin();
  const mineFilter = (c) => c.assigneeId === U.uid && c.status !== 'APPROVED' && c.status !== 'REJECTED';
  const all = S.claims;
  const groups = {
    MINE: (c) => c.assigneeId === U.uid,
    WAIT: (c) => c.status === 'SUBMITTED' && !c.assigneeId && !isAcademicItem(c.itemCode),
    NEED: (c) => c.status === 'NEED_INFO',
    PENDING: (c) => ['SUBMITTED', 'IN_REVIEW', 'NEED_INFO'].includes(c.status),
    OK: (c) => c.status === 'APPROVED',
    NO: (c) => c.status === 'REJECTED',
  };
  const tabsList = [['MINE', 'งานของฉัน', all.filter(groups.MINE).length]];
  if (admin) tabsList.push(['WAIT', 'รอ Assign', all.filter(groups.WAIT).length]);
  tabsList.push(['NEED', 'ขอเอกสารเพิ่มเติม', all.filter(groups.NEED).length], ['OK', 'อนุมัติแล้ว', all.filter(groups.OK).length], ['NO', 'ไม่อนุมัติ', all.filter(groups.NO).length]);
  if (!tabsList.find(t => t[0] === U.tab)) U.tab = tabsList[0][0];
  /* แท็บเริ่มต้นข้ามแท็บที่ว่าง จนกว่าผู้ใช้จะเลือกแท็บเอง */
  if (!U.tabTouched && !(tabsList.find(t => t[0] === U.tab)[2] > 0)) { const first = tabsList.find(t => t[2] > 0); if (first) U.tab = first[0]; }
  let list = flApply('queue', all.filter(groups[U.tab]).map(c => ({ item: c, code: c.id + ' · ' + c.itemCode, member: member(c.memberId).name, title: c.title, rev: c.assigneeId, status: c.status })));
  list = [...list].sort((a, b) => (b.unreadReviewer - a.unreadReviewer) || (b.activityDate - a.activityDate));
  const newN = all.filter(c => c.unreadReviewer && c.status !== 'APPROVED').length;
  const waitN = all.filter(groups.WAIT).length, needN = all.filter(groups.NEED).length, okN = all.filter(groups.OK).length;
  const nearN = all.filter(c => slaState(c) === 'NEAR').length, overN = all.filter(c => slaState(c) === 'OVER').length;
  return `<div class="page-head"><div><h1>คิวงานพิจารณากิจกรรม</h1><p>${admin ? 'ทั้งหมดของสภาฯ' : 'เฉพาะงานที่ได้รับ Assign ให้ท่าน'} · รายการที่สมาชิกตอบกลับ ขึ้นบนสุดและมีป้าย “ใหม่”</p></div>
    <div class="row">${newN ? `<span class="chip">ใหม่ ${newN} รายการ</span>` : ''}</div></div>
  <div class="grid" style="margin-bottom:14px;grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
    <div class="card stat"><div class="n">${waitN}</div><div class="l">รอ Assign</div></div>
    <div class="card stat"><div class="n">${nearN}</div><div class="l">ใกล้ครบ SLA (เหลือ ≤ ${SLA_WARN_DAYS} วัน)</div></div>
    <div class="card stat"><div class="n" style="color:${overN ? '#B12230' : 'inherit'}">${overN}</div><div class="l">เกินกำหนด SLA (${SLA_DAYS} วัน)</div></div>
    <div class="card stat"><div class="n">${needN}</div><div class="l">ขอเอกสารเพิ่มเติม</div></div>
    <div class="card stat"><div class="n">${okN}</div><div class="l">อนุมัติแล้ว</div></div>
    <div class="card stat"><div class="n">${newN}</div><div class="l">ข้อความใหม่</div></div>
  </div>
  ${tabsHtml(tabsList, U.tab, 'q')}
  ${flBar('queue', CLAIM_LABEL)}
  <div class="card">${claimTable(list)}</div>`;
};
CMDS.openClaim = (id) => { U.backTo = null; go('rClaim', id); };
/* เปิดรายละเอียดกิจกรรมจากหน้าอื่น (ศตน.2 / กิจกรรมที่อนุมัติแล้ว) แล้วกลับมาที่เดิมได้ */
CMDS.openClaimFrom = (id) => { U.backTo = { view: U.view, arg: U.arg }; go('rClaim', id); };
CMDS.backFrom = () => { const b = U.backTo; U.backTo = null; go(b.view, b.arg); };
/** เปิดรายละเอียดกิจกรรมในหน้าต่างใหม่ (หน้าเดียวกับหน้าพิจารณา) ผู้ตรวจไม่ต้องย้อนกลับไปมา */
CMDS.openClaimWindow = (id) => {
  const c = S.claims.find(x => x.id === id);
  if (!c) return toast('ไม่พบรายการ');
  const w = window.open('', '_blank', 'width=1100,height=860,scrollbars=yes');
  if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างใหม่ · กรุณาอนุญาต pop-up ของเว็บนี้');
  const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
  w.document.open();
  w.document.write(`<!doctype html><html lang="th" data-dir="a"><head><meta charset="utf-8"><title>${esc(c.id)} · ${esc(c.title)}</title><style>${css}</style></head>
    <body style="padding:20px;margin:0;background:var(--bg)">
    <div class="page-head"><div><h1>${esc(c.title)}</h1><p class="code">${esc(c.id)} · ${esc(itemShort(c.itemCode))} · ${esc(CAT_NAME[c.category] || '')}</p></div>
    <div class="row">${claimChip(c.status)}<button class="btn sm" onclick="window.print()">พิมพ์</button><button class="btn sm" onclick="window.close()">ปิดหน้าต่าง</button></div></div>
    <div class="grid" style="align-content:start">${claimInfo(c)}</div></body></html>`);
  w.document.close();
};
const BACK_LABEL = { rAssessDetail: 'ศตน.2', rClaim: 'กิจกรรม', rRevoke: 'ยกเลิกคืนคะแนน' };

/* ---------- รายละเอียดกิจกรรมสำหรับผู้ตรวจ ---------- */
function submittedClaimHtml(c) {
  const variant = (VARIANTS(c.itemCode).find(v => v.key === c.variant) || {}).label || c.variant;
  const endSame = !c.activityEnd || c.activityEnd.getTime() === c.activityDate.getTime();
  const cap = RULES.quoteClaim({ itemCode: c.itemCode, variant: c.variant, hours: c.hours, quantity: c.quantity }).max;
  const rows = [
    ['ชื่อกิจกรรม', esc(c.title)],
    ['ประเภท', esc(TYPE_LABEL[ITEM(c.itemCode).type] || '-')],
    ['ชนิดกิจกรรม', esc(itemFull(c.itemCode))],
    ['รูปแบบ', esc(variant)],
    ['หมวด', esc(CAT_NAME[c.category] || '-')],
    ['วันที่ทำกิจกรรม', fmt(c.activityDate) + (endSame ? '' : ' – ' + fmt(c.activityEnd))],
    ['จำนวนชั่วโมง', c.hours ? c.hours + ' ชม.' : '-'],
    ['จำนวนครั้ง / ชิ้น', c.quantity || 1],
    ['คะแนนที่ขอ', '<b>' + c.requested + '</b> หน่วย <span class="muted small">(เพดานของรายการนี้ ' + cap + ' หน่วย)</span>'],
    ['รายละเอียดที่สมาชิกกรอก', c.detail ? esc(c.detail).replace(/\n/g, '<br>') : '-'],
  ];
  return `<div class="card"><h2 style="margin-bottom:8px">ข้อมูลที่สมาชิกกรอก</h2><table class="kv"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>`;
}
/** กิจกรรมที่อนุมัติแล้วของสมาชิก: ผู้ตรวจใช้ดูก่อนอนุมัติ เพื่อป้องกันการอนุมัติซ้ำ */
function approvedHistoryHtml(c) {
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const list = S.claims.filter(x => x.memberId === c.memberId && x.status === 'APPROVED' && x.id !== c.id).sort((a, b) => b.activityDate - a.activityDate);
  const dupOf = (x) => (x.itemCode === c.itemCode && x.activityDate.getTime() === c.activityDate.getTime()) || norm(x.title) === norm(c.title);
  const dups = list.filter(dupOf);
  const warn = dups.length ? `<div class="notice warn" style="margin-bottom:8px"><span class="ic">!</span><div>พบรายการที่อาจซ้ำ ${dups.length} รายการ (ชนิดและวันที่ตรงกัน หรือชื่อกิจกรรมตรงกัน) · ตรวจก่อนอนุมัติ</div></div>` : '';
  const rows = list.map(x => `<tr class="rowlink" data-cmd="openClaimWindow" data-arg="${x.id}" style="${dupOf(x) ? 'background:#FFF4E5' : ''}"><td class="code">${x.id}</td>
    <td>${esc(x.title)}<div class="tiny muted">${esc(itemFull(x.itemCode))}</div></td><td style="white-space:nowrap">${fmt(x.activityDate)}</td><td class="num"><b>${x.approved}</b></td></tr>`).join('');
  const total = list.reduce((s, x) => s + (x.approved || 0), 0);
  return `<div class="card"><h2 style="margin-bottom:6px">กิจกรรมที่อนุมัติแล้วของสมาชิกรายนี้</h2>${warn}
    ${list.length ? '<div class="tiny muted" style="margin-bottom:6px">คลิกแถวเพื่อเปิดรายละเอียดในหน้าต่างใหม่ (หน้าเดียวกับหน้าพิจารณา)</div>' : ''}
    ${rows ? `<div style="overflow:auto"><table><thead><tr><th>รหัส</th><th>กิจกรรม / ชนิด</th><th>วันที่</th><th class="num">หน่วย</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="tiny muted" style="margin-top:6px">${list.length} รายการ · รวม ${total} หน่วย (ไม่รวมรายการนี้)</div>` : '<div class="muted small">ยังไม่มีกิจกรรมที่อนุมัติ</div>'}</div>`;
}
function claimInfo(c) {
  const m = member(c.memberId), ev = evalMember(c.memberId);
  const ct = ev.counted.find(x => x.id === c.id);
  const can = canAct(c);
  const q = RULES.quoteClaim({ itemCode: c.itemCode, variant: c.variant, hours: c.hours, quantity: c.quantity }).max;
  const notes = ct && ct.notes.length ? ct.notes.map(n => `<div class="notice warn" style="margin-bottom:6px"><span class="ic">!</span><div>${esc(n)} · ตัดจาก ${ct.claimed} เหลือ ${ct.counted}</div></div>`).join('') : '';
  return `${submittedClaimHtml(c)}
      <div class="card"><h2 style="margin-bottom:8px">ไฟล์หลักฐาน</h2>${attach(c.files)}</div>
      <div class="card"><h2 style="margin-bottom:6px">ตรวจกับกฎ (คำนวณด้วยเอนจินเดียวกับระบบจริง)</h2>
        <table><tbody>
          <tr><td>สมาชิก</td><td>${esc(m.name)} · ${esc(m.licenseNo)}</td></tr>
          <tr><td>ช่วงใบอนุญาต</td><td>${fmt(m.issued)} – ${fmt(m.expires)} ${c.activityDate >= m.issued && c.activityDate <= m.expires ? '<span class="st ok">อยู่ในช่วง</span>' : '<span class="st no">นอกช่วง</span>'}</td></tr>
          <tr><td>ขอมา / นับได้</td><td><b>${c.requested}</b> / <b>${ct ? ct.counted : 0}</b> หน่วย ${ct && ct.trimmed ? `(ตัด ${ct.trimmed})` : ''}</td></tr>
          <tr><td>เพดานสูงสุดของรายการนี้</td><td>${q} หน่วย</td></tr>
          <tr><td>คะแนนสะสมปัจจุบันของสมาชิก</td><td>หมวด 1 ${ev.approved.cat1}/40 · หมวด 2 ${ev.approved.cat2}/10 · รวม ${ev.approved.total}/50</td></tr>
        </tbody></table>${notes}
        <h3 style="margin:12px 0 4px">หลักฐานที่ต้องมี</h3>
        <ul class="small" style="margin:0 0 0 18px;line-height:1.7">${(ITEM(c.itemCode).evidence || []).map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>
      ${approvedHistoryHtml(c)}
      <div class="card"><h2 style="margin-bottom:6px">ความเห็นและการตอบกลับ</h2>${chatHtml(c.comments, 'reviewer')}</div>
      <div class="card"><h2 style="margin-bottom:6px">ประวัติการพิจารณา</h2>${timeline(c.events, true)}
        <h3 style="margin:12px 0 6px">ประวัติการ Assign</h3>${c.assignHistory.length ? `<div class="tl">${c.assignHistory.map(h => `<div><b>${esc(userById(h.userId)?.name || '')}</b> <span class="muted">(มอบหมายโดย ${esc(userById(h.by)?.name || 'ระบบ')})</span><small>${fmtT(h.at)}</small></div>`).join('')}</div>` : '<span class="muted small">ยังไม่เคยมอบหมาย</span>'}</div>
`;
}
VIEWS.rClaim = () => {
  const c = S.claims.find(x => x.id === U.arg);
  if (!c) return empty('ไม่พบรายการ');
  const m = member(c.memberId), ev = evalMember(c.memberId);
  const ct = ev.counted.find(x => x.id === c.id);
  const can = canAct(c);
  const q = RULES.quoteClaim({ itemCode: c.itemCode, variant: c.variant, hours: c.hours, quantity: c.quantity }).max;
  const notes = ct && ct.notes.length ? ct.notes.map(n => `<div class="notice warn" style="margin-bottom:6px"><span class="ic">!</span><div>${esc(n)} · ตัดจาก ${ct.claimed} เหลือ ${ct.counted}</div></div>`).join('') : '';
  c.unreadReviewer = false;
  const assignBlock = isAdmin() ? `<form class="card" data-form="assignOne" data-id="${c.id}" style="background:var(--bg)">
      <div class="field" style="margin-bottom:6px"><label>Assign ให้ผู้ตรวจ (เลือกได้หลายคนในหน้า Assign งาน)</label>
        <select name="rev">${reviewers().map(u => `<option value="${u.id}" ${u.id === c.assigneeId ? 'selected' : ''}>${esc(u.name)} · งานค้าง ${openCount(u.id)}</option>`).join('')}</select></div>
      <button class="btn sm" type="submit">${c.assigneeId ? 'เปลี่ยนผู้รับผิดชอบ' : 'Assign'}</button></form>` : '';
  const dbRow = c.route !== 'DB' ? dbRowForClaim(c) : null;
  const dbRef = dbRow ? RULES.quoteFromDb(dbRow, c.category).points : 0;
  const dbRefNotice = dbRef > 0 ? `<div class="notice warn" style="margin-bottom:8px"><span class="ic">i</span><div>รายการนี้ตรงกับรายการที่สภาฯ รับรองแล้ว "${esc(dbRow.title)}" · คะแนนเต็มในฐานข้อมูล ${dbRef} หน่วย (อ้างอิงเท่านั้น) ผู้ตรวจอนุมัติได้ตามเพดานของกฎ ${q} หน่วย ถ้าลดคะแนน ระบบบันทึกเหตุผลตามคู่มือให้อัตโนมัติ</div></div>` : '';
  const actions = !can ? `<div class="notice"><span class="ic">i</span><div>รายการนี้มอบหมายให้ ${esc(claimOwner(c))} · ท่านดูได้แต่ไม่แก้ไข</div></div>`
    : ['SUBMITTED', 'IN_REVIEW', 'NEED_INFO'].includes(c.status) ? `
      <form class="card" data-form="rNeed" data-id="${c.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ขอเอกสารเพิ่มเติม (สมาชิกต้องตอบภายใน 14 วัน)</label><textarea name="text" required placeholder="ระบุเอกสารที่ต้องการ"></textarea></div><button class="btn warn sm" type="submit">ขอเอกสารเพิ่มเติม</button></form>
      <form class="card" data-form="rComment" data-id="${c.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ความเห็น (ไม่เปลี่ยนสถานะ)</label><textarea name="text" required></textarea></div><button class="btn sm" type="submit">บันทึกความเห็น</button></form>
      ${dbRefNotice}<form class="card" data-form="rApprove" data-id="${c.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>คะแนนที่อนุมัติ (สูงสุดตามกฎ ${q} หน่วย)</label><input type="number" name="points" min="0" step="0.5" value="${c.requested}" ${c.route === 'DB' ? 'readonly' : ''}></div><div class="field" style="margin-bottom:6px"><label>เหตุผล (ต้องกรอกเมื่อลดคะแนน)</label><input type="text" name="reason"></div><button class="btn ok sm" type="submit">อนุมัติ</button></form>
      <form class="card" data-form="rReject" data-id="${c.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ไม่อนุมัติ (ต้องระบุเหตุผล)</label><input type="text" name="reason" required></div><button class="btn danger sm" type="submit">ไม่อนุมัติ</button></form>`
    : `<div class="notice ${c.status === 'APPROVED' ? 'ok' : 'bad'}"><span class="ic">${c.status === 'APPROVED' ? '✓' : '✕'}</span><div>${claimChip(c.status)} ${c.reason ? esc(c.reason) : ''}</div></div>`;
  return `<div class="page-head"><div><h1>${esc(c.title)}</h1><p class="code">${c.id} · ${esc(itemShort(c.itemCode))} · ${CAT_NAME[c.category]}</p></div>
    <div class="row">${claimChip(c.status)}${U.backTo
      ? `<button class="btn sm" data-cmd="backFrom">← กลับ${BACK_LABEL[U.backTo.view] ? ' ' + BACK_LABEL[U.backTo.view] : ''}</button>`
      : '<button class="btn sm" data-cmd="goto" data-arg="rQueue">← กลับคิวงาน</button>'}</div></div>
  <div class="grid g-side">
    <div class="grid" style="align-content:start">
      ${claimInfo(c)}
    </div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3 style="margin-bottom:8px">การดำเนินการ</h3>${assignBlock}${actions}</div>
    </div>
  </div>`;
};
function openCount(uid) { return S.claims.filter(c => c.assigneeId === uid && ['SUBMITTED', 'IN_REVIEW', 'NEED_INFO'].includes(c.status)).length; }
FORMS.assignOne = (f) => { assignClaims([f.dataset.id], f.rev.value, U.uid); toast('Assign แล้ว · แจ้งผู้ตรวจและสมาชิกทางอีเมลแล้ว'); render(); };
FORMS.rNeed = (f) => { reviewerRequestInfo(f.dataset.id, f.text.value, U.uid); toast('ขอเอกสารเพิ่มเติมแล้ว · ส่งอีเมลถึงสมาชิกแล้ว'); render(); };
FORMS.rComment = (f) => { reviewerComment(f.dataset.id, f.text.value, U.uid); toast('บันทึกความเห็นแล้ว'); render(); };
FORMS.rApprove = (f) => { const r = reviewerApprove(f.dataset.id, +f.points.value, U.uid, f.reason ? f.reason.value : null); if (r.error) return toast(r.error); toast('อนุมัติแล้ว · ส่งอีเมลถึงสมาชิกแล้ว'); render(); };
FORMS.rReject = (f) => { reviewerReject(f.dataset.id, f.reason.value, U.uid); toast('บันทึกไม่อนุมัติแล้ว'); render(); };

/* ---------- Assign งาน (Admin) ---------- */
VIEWS.aAssign = () => {
  const T = ['ASSESS', 'COURSE', 'ACAD'].includes(U.aTab) ? U.aTab : 'CLAIM';
  const waitAll = S.claims.filter(c => c.status === 'SUBMITTED' && !c.assigneeId);
  const wait = waitAll.filter(c => !isAcademicItem(c.itemCode));
  const waitAc = waitAll.filter(c => isAcademicItem(c.itemCode));
  const waitA = Object.keys(S.assess).filter(mid => S.assess[mid].status === 'SUBMITTED' && !S.assess[mid].assigneeId);
  const waitK = S.courses.filter(k => k.status === 'SUBMITTED' && !k.assigneeId);
  const picked = Object.keys(U.qSel).filter(k => U.qSel[k] && (wait.some(c => c.id === k) || waitAc.some(c => c.id === k) || waitA.includes(k.replace(/^S-/, '')) || waitK.some(x => 'K-' + x.id === k)));
  const courseTable = `<table><thead><tr><th></th><th>รหัส</th><th>หลักสูตร</th><th>หน่วยงาน</th><th>วันที่</th><th class="num">ชม.</th></tr></thead>
        <tbody>${waitK.map(k => { const key = 'K-' + k.id; return `<tr><td><input type="checkbox" data-pick="${key}" ${U.qSel[key] ? 'checked' : ''}></td><td class="code">${k.id}</td>
          <td>${esc(k.title)}<div class="tiny muted">${esc(itemFull(k.itemCode))}</div></td><td>${esc(orgById(k.orgId).name)}</td><td>${fmt(k.startDate)}</td><td class="num">${k.hours}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">ไม่มีหลักสูตรรอ Assign</td></tr>'}</tbody></table>`;
  const loads = reviewers().map(u => `<tr><td>${esc(u.name)}</td><td class="num">${openCount(u.id)}</td><td class="num">${S.claims.filter(c => c.assigneeId === u.id && c.status === 'APPROVED').length}</td></tr>`).join('');
  const prevHint = (c) => {
    const prev = S.claims.filter(x => x.memberId === c.memberId && x.assigneeId && x.id !== c.id).sort((a, b) => b.activityDate - a.activityDate)[0];
    return prev ? `<div class="tiny muted">ผู้ตรวจเดิมของสมาชิกรายนี้: ${esc(userById(prev.assigneeId)?.name || '')}</div>` : '';
  };
  const histBtn = (mid) => `<button type="button" class="hist-btn" data-cmd="memberHist" data-arg="${mid}">ดูกิจกรรมที่อนุมัติแล้ว</button>`;
  const claimTable = (list) => `<table><thead><tr><th></th><th>รหัส</th><th>สมาชิก</th><th>กิจกรรม</th><th class="num">หน่วย</th><th class="num">คะแนนสะสม</th></tr></thead>
        <tbody>${list.map(c => `<tr><td><input type="checkbox" data-pick="${c.id}" ${U.qSel[c.id] ? 'checked' : ''}></td><td class="code">${c.id}</td>
          <td>${esc(member(c.memberId).name)} ${histBtn(c.memberId)}${prevHint(c)}</td><td>${esc(c.title)}<div class="tiny muted">${esc(itemShort(c.itemCode))}</div></td>
          <td class="num">${c.requested}</td><td class="num">${cumTotal(c.memberId)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ไม่มีรายการรอ Assign</td></tr>'}</tbody></table>`;
  const assessTable = `<table><thead><tr><th></th><th>สมาชิก</th><th>เลขใบอนุญาต</th><th class="num">หมวด 1</th><th class="num">หมวด 2</th><th>ยื่นเมื่อ</th></tr></thead>
        <tbody>${waitA.map(mid => { const ev = evalMember(mid), m = member(mid), key = 'S-' + mid; return `<tr><td><input type="checkbox" data-pick="${key}" ${U.qSel[key] ? 'checked' : ''}></td>
          <td>${esc(m.name)} ${histBtn(mid)}</td><td class="code">${esc(m.licenseNo)}</td><td class="num">${ev.approved.cat1}</td><td class="num">${ev.approved.cat2}</td><td>${fmt(S.assess[mid].at)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">ไม่มีคำขอ ศตน.2 รอ Assign</td></tr>'}</tbody></table>`;
  const cnt = T === 'CLAIM' ? wait.length : T === 'ACAD' ? waitAc.length : T === 'ASSESS' ? waitA.length : waitK.length;
  const pool = T === 'ACAD' ? acadReviewers() : reviewers();
  return `<div class="page-head"><div><h1>Assign งานให้ผู้ตรวจ</h1><p>แยกเป็นรายกิจกรรม และ ศตน.2 · เลือกได้หลายรายการแล้วกด Assign ทีเดียว · ระบบบันทึกประวัติการ Assign ทุกครั้ง</p></div></div>
  <div class="tabs"><button class="${T === 'CLAIM' ? 'on' : ''}" data-tab="a:CLAIM">รายกิจกรรม (${wait.length})</button><button class="${T === 'ASSESS' ? 'on' : ''}" data-tab="a:ASSESS">ศตน.2 (${waitA.length})</button><button class="${T === 'COURSE' ? 'on' : ''}" data-tab="a:COURSE">หลักสูตรจากหน่วยงาน (${waitK.length})</button><button class="${T === 'ACAD' ? 'on' : ''}" data-tab="a:ACAD">รอ Assign นักวิชาการฯ (${waitAc.length})</button></div>
  <div class="grid g-side">
    <div class="card">
      <div class="spread" style="margin-bottom:8px"><h2>${T === 'ACAD' ? 'รอ Assign นักวิชาการฯ' : 'รอ Assign'} (${cnt})</h2><label class="small"><input type="checkbox" id="selAll"> เลือกทั้งหมด</label></div>
      <form data-form="bulkAssign" data-kind="${T}">
        <div style="overflow:auto">${T === 'CLAIM' ? claimTable(wait) : T === 'ACAD' ? claimTable(waitAc) : T === 'ASSESS' ? assessTable : courseTable}</div>
        <div class="row" style="margin-top:12px"><span class="muted small">เลือกแล้ว ${picked.length} รายการ</span><span class="grow"></span>
          <select name="rev" style="max-width:280px">${pool.map(u => `<option value="${u.id}">${esc(u.name)} · งานค้าง ${openCount(u.id)}</option>`).join('')}</select>
          <button class="btn primary" type="submit" ${picked.length && pool.length ? '' : 'disabled'}>Assign ${picked.length} รายการ</button></div>
      </form>
    </div>
    <div class="card"><h3>ภาระงานผู้ตรวจ</h3><table style="margin-top:6px"><thead><tr><th>ผู้ตรวจ</th><th class="num">ค้าง</th><th class="num">อนุมัติแล้ว</th></tr></thead><tbody>${loads}</tbody></table>
      <div class="tiny muted" style="margin-top:8px">ผู้ตรวจเห็นเฉพาะงานของตน ผู้ดูแลระบบเห็นทั้งหมด</div></div>
  </div>`;
};
/** ผู้ตรวจดูรายการกิจกรรมที่สมาชิกได้รับการอนุมัติแล้ว (เพื่อไม่อนุมัติซ้ำ) */
CMDS.memberHist = (mid) => {
  const m = member(mid);
  const rows = S.claims.filter(c => c.memberId === mid && c.status === 'APPROVED').sort((a, b) => b.activityDate - a.activityDate)
    .map(c => `<tr><td class="code">${c.id}</td><td>${esc(c.title)}<div class="tiny muted">${esc(itemShort(c.itemCode))}</div></td><td>${fmt(c.activityDate)}</td><td>${CAT_NAME[c.category].split(' · ')[0]}</td><td class="num">${c.approved}</td></tr>`).join('');
  openModal(`<h2>กิจกรรมที่อนุมัติแล้ว · ${esc(m.name)}</h2><p class="muted small" style="margin:4px 0 10px">${esc(m.licenseNo)} · รวม ${cumTotal(mid)} หน่วย</p>
    <div style="max-height:55vh;overflow:auto"><table><thead><tr><th>รหัส</th><th>กิจกรรม</th><th>วันที่</th><th>หมวด</th><th class="num">หน่วย</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="muted">ยังไม่มีกิจกรรมที่อนุมัติ</td></tr>'}</tbody></table></div>
    <div class="acts"><button class="btn ghost" data-cmd="close">ปิด</button></div>`);
};
FORMS.bulkAssign = (f) => {
  const all = [...document.querySelectorAll('[data-pick]:checked')].map(x => x.dataset.pick);
  if (!all.length) return toast('กรุณาเลือกรายการก่อน');
  const ids = all.filter(k => !k.startsWith('S-') && !k.startsWith('K-')), mids = all.filter(k => k.startsWith('S-')).map(k => k.slice(2));
  const kids = all.filter(k => k.startsWith('K-')).map(k => k.slice(2));
  if (kids.length) assignCourses(kids, f.rev.value, U.uid);
  if (ids.length) {
    if (f.dataset.kind === 'ACAD' && !acadReviewers().some(u => u.id === f.rev.value)) return toast('ผู้รับงานต้องเป็นนักวิชาการฯ');
    assignClaims(ids, f.rev.value, U.uid);
  }
  if (mids.length) assignAssess(mids, f.rev.value, U.uid);
  U.qSel = {};
  toast(`Assign ${all.length} รายการแล้ว`); render();
};

/* ---------- หลักสูตรรอพิจารณา ---------- */
VIEWS.rCourses = () => {
  const F = U.tab;
  const g = { WAIT: k => k.status === 'SUBMITTED' || k.status === 'NEED_INFO', OK: k => k.status === 'APPROVED', NO: k => k.status === 'REJECTED' };
  const list = flApply('courses', S.courses.filter(g[F] || (() => true)).sort((a, b) => (b.createdAt - a.createdAt)).map(k => ({ item: k, code: k.id, member: orgById(k.orgId).name, title: k.title, rev: k.assigneeId, status: k.status })));
  const tabsList = [['WAIT', 'รอพิจารณา', S.courses.filter(g.WAIT).length], ['OK', 'อนุมัติแล้ว', S.courses.filter(g.OK).length], ['NO', 'ไม่อนุมัติ', S.courses.filter(g.NO).length]];
  if (!tabsList.find(t => t[0] === F)) U.tab = 'WAIT';
  return `<div class="page-head"><div><h1>หลักสูตรขอรับรองจากหน่วยงาน</h1><p>อนุมัติแล้วระบบนำเข้าคะแนนให้วิทยากร ผู้จัด และผู้เข้าร่วมที่มีเลขใบอนุญาตตรงกับระบบอัตโนมัติ</p></div><button class="btn" data-cmd="xlsxCourses">Excel กิจกรรมหน่วยการศึกษาต่อเนื่อง</button></div>
  ${tabsHtml(tabsList, U.tab, 'q')}
  ${flBar('courses', COURSE_LABEL, 'ชื่อหน่วยงาน')}
  <div class="card" style="overflow:auto"><table><thead><tr><th>รหัส</th><th>หลักสูตร</th><th>หน่วยงาน</th><th>วันที่</th><th class="num">ชม.</th><th class="num">วิทยากร/ผู้จัด</th><th>ผู้รับผิดชอบ</th><th>สถานะ</th></tr></thead>
  <tbody>${list.map(k => `<tr class="rowlink" data-cmd="openCourse" data-arg="${k.id}"><td class="code">${k.id}</td><td>${esc(k.title)}</td><td>${esc(orgById(k.orgId).name)}</td><td>${fmt(k.startDate)}</td><td class="num">${k.hours}</td><td class="num">${k.speakers.length + k.organizers.length}</td><td>${esc(k.assigneeId ? (userById(k.assigneeId)?.name || '-') : 'ยังไม่ได้ Assign')}</td><td>${courseChip(k.status)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>`;
};
CMDS.openCourse = (id) => go('rCourse', id);
function submittedCourseHtml(k) {
  const scope = k.scope === 'INTL' ? 'ระหว่างประเทศ' : 'ในประเทศ';
  const rows = [
    ['ชื่อหลักสูตร', esc(k.title)],
    ['ประเภท', esc(TYPE_LABEL[ITEM(k.itemCode).type] || '-')],
    ['ชนิดกิจกรรม', esc(itemFull(k.itemCode))],
    ['รูปแบบ', esc((VARIANTS(k.itemCode).find(v => v.key === k.variant) || {}).label || k.variant || '-')],
    ['วันที่จัดอบรม', fmt(k.startDate) + (k.startDate.getTime() !== k.endDate.getTime() ? ' – ' + fmt(k.endDate) : '')],
    ['จำนวนชั่วโมง', k.hours + ' ชม.'],
    ['ขอบเขต', scope],
    ['ผู้ประสานงาน (อีเมล)', esc(k.coordEmail || '-')],
    ['จำนวนวิทยากร / ผู้จัด', k.speakers.length + ' / ' + k.organizers.length],
  ];
  return `<div class="card"><h2 style="margin-bottom:8px">ข้อมูลที่หน่วยงานกรอก</h2><table class="kv"><tbody>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><div style="margin-top:10px"><b class="small">เอกสารแนบ</b>${attach(k.docs || [])}</div></div>`;
}
VIEWS.rCourse = () => {
  const k = S.courses.find(x => x.id === U.arg);
  if (!k) return empty('ไม่พบหลักสูตร');
  const spMax = RULES.quoteClaim({ itemCode: '2.9', variant: 'default', hours: k.hours }).max;
  const sp = k.speakers.map(s => { const m = memberByLicense(s.licenseNo), t = s.cat1 + s.cat2;
    return `<tr><td>${esc(s.name)}</td><td class="code">${esc(s.licenseNo)}</td><td>${m ? `<span class="st ok">พบ · ${esc(m.name)}</span>` : '<span class="st no">ไม่พบ</span>'}</td><td class="num">${s.cat1}</td><td class="num">${s.cat2}</td><td class="num ${t > spMax ? 'bad' : ''}">${t}/${spMax}</td></tr>`; }).join('');
  const og = k.organizers.map(o => { const m = memberByLicense(o.licenseNo), max = organizerMax(k.scope, o.role), t = o.cat1 + o.cat2;
    return `<tr><td>${esc(o.name)}</td><td class="code">${esc(o.licenseNo)}</td><td>${m ? `<span class="st ok">พบ · ${esc(m.name)}</span>` : '<span class="st no">ไม่พบ</span>'}</td><td>${o.role === 'LEAD' ? 'ผู้รับผิดชอบหลัก' : 'คณะกรรมการ'}</td><td class="num">${o.cat1}</td><td class="num">${o.cat2}</td><td class="num ${t > max ? 'bad' : ''}">${t}/${max}</td></tr>`; }).join('');
  const open = k.status !== 'APPROVED' && k.status !== 'REJECTED';
  const canActK = isAdmin() || k.assigneeId === U.uid;
  const assignK = !isAdmin() || !open ? '' : `<form class="card" data-form="assignCourse" data-id="${k.id}" style="background:var(--bg)">
      <div class="field" style="margin-bottom:6px"><label>Assign ให้ผู้ตรวจ</label>
        <select name="rev">${reviewers().map(u => `<option value="${u.id}" ${u.id === k.assigneeId ? 'selected' : ''}>${esc(u.name)} · งานค้าง ${openCount(u.id)}</option>`).join('')}</select></div>
      <button class="btn sm" type="submit">${k.assigneeId ? 'เปลี่ยนผู้รับผิดชอบ' : 'Assign'}</button></form>`;
  const decide = k.status === 'APPROVED' ?`<div class="notice ok"><span class="ic">✓</span><div>อนุมัติโดย ${esc(userById(k.approvedBy)?.name || '-')} เมื่อ ${fmt(k.approvedAt)} · คะแนนที่อนุมัติ ${k.approvedPts ?? '-'} · นำเข้าคะแนน ${k.imported || 0} รายการ${(k.unmatched || []).length ? ` · ไม่พบ: ${esc(k.unmatched.join(', '))}` : ''}</div></div>`
    : k.status === 'REJECTED' ? `<div class="notice bad"><span class="ic">✕</span><div>ไม่อนุมัติ: ${esc(k.reason || '')}</div></div>`
    : `<form class="card" data-form="cApprove" data-id="${k.id}" style="background:var(--bg)"><div class="meta" style="margin-bottom:8px">ระบบจะนำเข้าคะแนนตามหน่วยที่หน่วยงานกรอก และตัดให้ไม่เกินเพดานข้อ 2.9 / 2.14 โดยอัตโนมัติ</div>
        <div class="field" style="margin-bottom:6px"><label>คะแนนที่อนุมัติให้ผู้เข้าอบรม (สูงสุด ${courseMaxPts(k)})</label><input type="number" name="pts" min="0" max="${courseMaxPts(k)}" step="0.25" value="${courseMaxPts(k)}" required></div><div class="field" style="margin-bottom:6px"><label>เหตุผล (ต้องกรอกเมื่อลดคะแนน)</label><input type="text" name="reason"></div><div class="row"><button class="btn ok" type="submit">อนุมัติและนำเข้าคะแนน</button></div></form>
        <form class="card" data-form="cNeed" data-id="${k.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ขอเอกสารเพิ่มเติมจากหน่วยงาน</label><textarea name="text" required></textarea></div><button class="btn warn sm" type="submit">ขอเอกสารเพิ่มเติม</button></form>
        <form class="card" data-form="cReject" data-id="${k.id}" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ไม่อนุมัติ (เหตุผล)</label><input type="text" name="reason" required></div><button class="btn danger sm" type="submit">ไม่อนุมัติ</button></form>`;
  return `<div class="page-head"><div><h1>${esc(k.title)}</h1><p class="code">${k.id} · ${esc(orgById(k.orgId).name)} · ${fmt(k.startDate)}${k.startDate.getTime() !== k.endDate.getTime() ? ' – ' + fmt(k.endDate) : ''} · ${k.hours} ชม. · ${k.scope === 'INTL' ? 'ระหว่างประเทศ' : 'ในประเทศ'}</p></div>
    <div class="row">${courseChip(k.status)}<button class="btn sm" data-cmd="editCourse" data-arg="${k.id}">แก้ไขข้อมูล</button><button class="btn sm" data-cmd="goto" data-arg="rCourses">← กลับ</button></div></div>
  <div class="grid g-side">
    <div class="grid" style="align-content:start">
      ${submittedCourseHtml(k)}
      <div class="card"><h2 style="margin-bottom:6px">วิทยากร (${k.speakers.length})</h2><div style="overflow:auto"><table><thead><tr><th>ชื่อ</th><th>เลขใบอนุญาต</th><th>ตรวจในระบบ</th><th class="num">สังคมสงเคราะห์</th><th class="num">ความรู้ทั่วไป</th><th class="num">รวม/เพดาน</th></tr></thead><tbody>${sp || '<tr><td colspan="6" class="muted">ไม่มี</td></tr>'}</tbody></table></div></div>
      <div class="card"><h2 style="margin-bottom:6px">ผู้จัด (${k.organizers.length})</h2><div style="overflow:auto"><table><thead><tr><th>ชื่อ</th><th>เลขใบอนุญาต</th><th>ตรวจในระบบ</th><th>บทบาท</th><th class="num">สังคมสงเคราะห์</th><th class="num">ความรู้ทั่วไป</th><th class="num">รวม/เพดาน</th></tr></thead><tbody>${og || '<tr><td colspan="7" class="muted">ไม่มี</td></tr>'}</tbody></table></div></div>
      <div class="card"><h2 style="margin-bottom:6px">ความเห็นและประวัติ</h2>${chatHtml(k.comments, 'reviewer')}${canActK ? `<form data-form="cComment" data-id="${k.id}" style="margin-top:10px"><div class="field" style="margin-bottom:6px"><label>ความเห็นถึงหน่วยงาน (แจ้งทางอีเมล)</label><textarea name="text" required></textarea></div><button class="btn sm" type="submit">ส่งความเห็น</button></form>` : ''}<div style="margin-top:10px">${timeline(k.events, true)}</div></div>
    </div>
    <div class="grid" style="align-content:start"><div class="card"><h3 style="margin-bottom:8px">การพิจารณา</h3><div class="meta" style="margin-bottom:8px">ผู้ประสานงาน: ${esc(k.coordEmail || '-')}</div>
      ${assignK}${open && !canActK ? `<div class="notice"><span class="ic">i</span><div>${k.assigneeId ? `หลักสูตรนี้มอบหมายให้ ${esc(userById(k.assigneeId)?.name || '-')} · ท่านดูได้แต่ไม่แก้ไข` : 'ยังไม่ได้มอบหมายผู้ตรวจ · รอผู้ดูแลระบบ Assign'}</div></div>` : decide}</div>
      <div class="card"><h3>เอกสารแนบ</h3>${attach(k.docs)}</div></div>
  </div>`;
};
FORMS.cComment = (f) => { courseComment(f.dataset.id, f.text.value, U.uid); toast('ส่งความเห็นถึงหน่วยงานแล้ว'); render(); };
FORMS.assignCourse = (f) => { assignCourses([f.dataset.id], f.rev.value, U.uid); toast('Assign หลักสูตรแล้ว · แจ้งผู้ตรวจทางอีเมลแล้ว'); render(); };
FORMS.cApprove = (f) => {
  const k0 = S.courses.find(x => x.id === f.dataset.id);
  const reason = f.reason ? f.reason.value : null;
  const adj = RULES.adjustPoints(courseMaxPts(k0), +f.pts.value, reason);
  if (adj.error) return toast(adj.error);
  const pts = adj.pts;
  const r = approveCourse(f.dataset.id, U.uid, pts, reason);
  openModal(`<h2>อนุมัติหลักสูตรแล้ว</h2><p style="margin-top:8px">คะแนนที่อนุมัติ <b>${pts}</b> · นำเข้าคะแนนอัตโนมัติ <b>${r.imported}</b> รายการ</p>
    ${r.unmatched.length ? `<div class="notice warn" style="margin-top:10px"><span class="ic">!</span><div>ไม่พบเลขใบอนุญาตในระบบ: ${esc(r.unmatched.join(', '))} · แจ้งหน่วยงานให้ตรวจสอบ</div></div>` : ''}
    <div class="acts"><button class="btn primary" data-cmd="close">ปิด</button></div>`);
  render();
};
FORMS.cNeed = (f) => { const k = S.courses.find(x => x.id === f.dataset.id); k.status = 'NEED_INFO'; k.comments.push({ by: 'reviewer', userId: U.uid, at: new Date(S.today), text: f.text.value }); k.events.push({ at: new Date(S.today), t: 'ขอเอกสารเพิ่มเติม' }); k.unreadOrg = true; mailUser(userById(k.createdBy), 'ขอเอกสารเพิ่มเติม · ' + k.id, f.text.value); toast('ส่งคำขอแล้ว'); render(); };
FORMS.cReject = (f) => { const k = S.courses.find(x => x.id === f.dataset.id); k.status = 'REJECTED'; k.reason = f.reason.value; k.unreadOrg = true; k.events.push({ at: new Date(S.today), t: 'ไม่อนุมัติ' }); mailUser(userById(k.createdBy), 'ไม่อนุมัติหลักสูตร · ' + k.id, f.reason.value); toast('บันทึกแล้ว'); render(); };

/* ---------- ศตน.2 รอพิจารณา ---------- */
VIEWS.rAssess = () => {
  const F = U.tab;
  const members = S.members.filter(m => S.assess[m.id]);
  const grp = { WAIT: m => ['SUBMITTED', 'NEED_INFO', 'MEETING', 'ANNOUNCED', 'RENEW_REQ', 'AWAIT_PAY'].includes(S.assess[m.id].status), PASSED: m => S.assess[m.id].status === 'PASSED', REJECTED: m => S.assess[m.id].status === 'REJECTED' };
  const key = grp[F] ? F : 'WAIT';
  const list = flApply('assess', members.filter(grp[key]).filter(m => renewMatch(m.id)).map(m => ({ item: m, code: m.licenseNo || '', member: m.name, title: 'ศตน.2', rev: S.assess[m.id].assigneeId, status: S.assess[m.id].status })));
  return `<div class="page-head"><div><h1>ขอประเมินหน่วยคะแนน (ศตน.2)</h1><p>คณะอนุกรรมการ ศตน.2 พิจารณาและรับรองผล</p></div><button class="btn" data-cmd="xlsxApplicants">Excel รายชื่อผู้ยื่น ศตน.2</button></div>
  <div class="card" style="margin-bottom:12px;max-width:320px">${renewFilterHtml()}</div>
  ${tabsHtml([['WAIT', 'กลุ่มรอการอนุมัติ', members.filter(grp.WAIT).length], ['PASSED', 'ประเมินหน่วยคะแนนแล้ว', members.filter(grp.PASSED).length], ['REJECTED', 'ไม่ผ่านการประเมิน', members.filter(grp.REJECTED).length]], key, 'q')}
  ${flBar('assess', ASSESS_LABEL)}
  <div class="card" style="overflow:auto"><table><thead><tr><th>สมาชิก</th><th>เลขใบอนุญาต</th><th class="num">หมวด 1</th><th class="num">หมวด 2</th><th class="num">รวม</th><th>ยื่นเมื่อ</th><th>สถานะ</th></tr></thead>
  <tbody>${list.map(m => { const ev = evalMember(m.id), a = S.assess[m.id];
    return `<tr class="rowlink" data-cmd="openAssess" data-arg="${m.id}"><td>${esc(m.name)}</td><td class="code">${esc(m.licenseNo)}</td><td class="num">${ev.approved.cat1}</td><td class="num">${ev.approved.cat2}</td><td class="num"><b>${ev.approved.total}</b></td><td>${a.at ? fmt(a.at) : '-'}</td><td>${assessChip(a.status)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>`;
};
CMDS.openAssess = (mid) => go('rAssessDetail', mid);
VIEWS.rAssessDetail = () => {
  const m = member(U.arg), a = S.assess[m.id], ev = evalMember(m.id);
  const rows = ev.counted.filter(x => x.counted > 0).map(x => {
    const c = S.claims.find(y => y.id === x.id) || {};
    return `<tr class="rowlink" data-cmd="openClaimWindow" data-arg="${x.id}"><td class="code">${x.id}</td>
      <td>${esc(c.title || '')}<div class="tiny muted">${esc(itemFull(x.itemCode))}</div></td>
      <td style="white-space:nowrap">${esc(TYPE_LABEL[x.type] || '-')}<div class="tiny muted">${CAT_NAME[x.category].split(' · ')[0]}</div></td>
      <td style="white-space:nowrap">${c.activityDate ? fmt(c.activityDate) : '-'}</td><td class="num">${x.claimed}</td><td class="num"><b>${x.counted}</b></td></tr>`;
  }).join('');
  const info = [['ชื่อสมาชิก', esc(m.name)], ['เลขที่สมาชิกสามัญ', esc(m.memberNo || '-')], ['วันที่ออกบัตรสมาชิก', m.cardIssued ? fmt(m.cardIssued) : '-'], ['วันหมดอายุบัตรสมาชิก', m.memberExpires ? fmt(m.memberExpires) : '-'], ['หน่วยงาน', esc(m.orgName || '-')], ['โทรศัพท์', esc(m.phone || '-')], ['อีเมล', esc(m.email || '-')],
    ['เลขที่รับใบอนุญาต', esc(m.licenseNo)], ['วันที่ได้รับใบอนุญาต', fmt(m.issued)], ['วันหมดอายุใบอนุญาต', fmt(m.expires)], ...(m.prevLicenseNo ? [['เลขที่ใบอนุญาตเดิม', esc(m.prevLicenseNo)]] : []),
    ['กลุ่มการต่ออายุ', RENEW_LABEL[renewType(m.id)] || '-'], ['ยื่น ศตน.2 เมื่อ (ครั้งแรก)', a.at ? fmtT(a.at) : '-'], ['ส่งกลับแก้ไข', (a.resubmits || []).length + ' ครั้ง'], ['จำนวนรายการที่นับได้', ev.counted.filter(x => x.counted > 0).length + ' รายการ']];
  const edits = (a.edits || []).map(e => `<tr><td>${esc((ASSESS_EDITABLE.find(([k]) => k === e.field) || [, e.field])[1])}</td><td>${esc(e.from || '-')}</td><td>${esc(e.to || '-')}</td><td>${fmtT(e.at)}</td></tr>`).join('');
  const fileCard = `<div class="card"><h2 style="margin-bottom:6px">ประวัติการแก้ไขข้อมูลส่วนที่ 1</h2>${edits ? `<div style="overflow:auto"><table><thead><tr><th>รายการ</th><th>ก่อนแก้ไข</th><th>หลังแก้ไข</th><th>เมื่อ</th></tr></thead><tbody>${edits}</tbody></table></div>` : '<div class="muted small">สมาชิกยังไม่ได้แก้ไขข้อมูลส่วนที่ 1</div>'}</div>
      <div class="card"><h2 style="margin-bottom:6px">ไฟล์ ศตน.2</h2><div class="ศตน2-preview">${ศตน2Html(m.id)}</div></div>`;
  const act = a.status === 'SUBMITTED' || a.status === 'NEED_INFO'
    ? `<form class="card" data-form="aNeed" style="background:var(--bg)"><div class="field" style="margin-bottom:6px"><label>ขอเอกสารเพิ่มเติม ศตน.2</label><textarea name="text" required></textarea></div><button class="btn warn sm" type="submit">ขอเอกสารเพิ่มเติม</button></form>
       <div class="row" style="margin-top:10px"><button class="btn ok" data-cmd="passAssess" data-arg="${m.id}">รับรองผลการประเมิน</button></div>` : '';
  const stepAct = committeeStepHtml(m.id, a);
  return `<div class="page-head"><div><h1>ศตน.2 · ${esc(m.name)}</h1><p class="code">${esc(m.licenseNo)} · ${fmt(m.issued)} – ${fmt(m.expires)}</p></div><button class="btn" data-cmd="printAssess" data-arg="${m.id}">🖨 พิมพ์ / PDF ศตน.2</button> <button class="btn" data-cmd="assessXlsx" data-arg="${m.id}">Excel ศตน.2</button>
    <div class="row">${assessChip(a.status)}<button class="btn sm" data-cmd="goto" data-arg="rAssess">← กลับ</button></div></div>
  <div class="grid g-side">
    <div class="grid" style="align-content:start">
      <div class="card"><h2 style="margin-bottom:8px">ข้อมูลที่สมาชิกยื่นใน ศตน.2</h2><table class="kv"><tbody>${info.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h2 style="margin-bottom:2px">รายการที่นับได้</h2><div class="tiny muted" style="margin-bottom:6px">คลิกแถวเพื่อเปิดรายละเอียดกิจกรรมในหน้าต่างใหม่ (หน้าเดียวกับหน้าพิจารณา) ไม่ต้องย้อนกลับมาที่ ศตน.2</div><div style="overflow:auto"><table><thead><tr><th>รหัส</th><th>กิจกรรม / ชนิด</th><th>ประเภท</th><th>วันที่</th><th class="num">ขอ</th><th class="num">นับได้</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>
        <div class="spread" style="margin-top:8px"><b>หมวด 1 ${ev.approved.cat1}/40 · หมวด 2 ${ev.approved.cat2}/10</b><b>รวม ${ev.approved.total}</b></div></div>
      ${fileCard}
      <div class="card"><h2 style="margin-bottom:6px">ความเห็น</h2>${chatHtml(a.comments, 'reviewer')}<form data-form="aComment" style="margin-top:10px"><div class="field" style="margin-bottom:6px"><label>ความเห็นถึงสมาชิก (แจ้งทางอีเมล)</label><textarea name="text" required></textarea></div><button class="btn sm" type="submit">ส่งความเห็น</button></form></div>
    </div>
    <div class="grid" style="align-content:start"><div class="card"><h3 style="margin-bottom:8px">การพิจารณา</h3>${act || stepAct || `<div class="notice ${a.status === 'PASSED' ? 'ok' : ''}"><span class="ic">${a.status === 'PASSED' ? '✓' : 'i'}</span><div>${assessChip(a.status)}</div></div>`}${act ? `<form class="card" data-form="aReject" style="background:var(--bg);margin-top:10px"><div class="field" style="margin-bottom:6px"><label>ไม่ผ่านการประเมิน (เหตุผล แจ้งสมาชิกทางอีเมล)</label><input type="text" name="reason" required></div><button class="btn danger sm" type="submit">ไม่ผ่านการประเมิน</button></form>` : ''}</div></div>
  </div>`;
};
FORMS.aNeed = (f) => { assessNeedInfo(U.arg, f.text.value, U.uid); toast('ขอเอกสารเพิ่มเติมแล้ว'); render(); };
FORMS.aComment = (f) => { assessComment(U.arg, f.text.value, U.uid); toast('ส่งความเห็นถึงสมาชิกแล้ว'); render(); };
FORMS.aReject = (f) => { assessReject(U.arg, f.reason.value, U.uid); toast('บันทึกผลไม่ผ่านและแจ้งสมาชิกแล้ว'); render(); };
CMDS.passAssess = (mid) => { assessCertify(mid); toast('รับรองผลแล้ว · รอเข้าที่ประชุมกรรมการสภาฯ'); render(); };
/** ขั้นกรรมการสภาฯ ที่ต้องทำต่อ: เจ้าหน้าที่กดได้ ผู้ตรวจเห็นสถานะอย่างเดียว */
const committeeStepHtml = (mid, a) => {
  const staff = isAdmin();
  const note = (cls, text) => `<div class="notice ${cls}"><span class="ic">${cls === 'warn' ? '!' : 'i'}</span><div>${assessChip(a.status)}<div class="small" style="margin-top:6px">${text}</div></div></div>`;
  const btn = (cmd, label) => staff ? `<div class="row" style="margin-top:10px"><button class="btn ok" data-cmd="${cmd}" data-arg="${mid}">${label}</button></div>` : '';
  if (a.status === 'MEETING') return note('', 'รอเข้าที่ประชุมกรรมการสภาฯ') + btn('committeeApprove', 'กรรมการอนุมัติ');
  if (a.status === 'RENEW_REQ') return note('', 'สมาชิกขอต่ออายุแล้ว รอเข้าที่ประชุมกรรมการสภาฯ รอบสอง') + btn('committeeApprove', 'กรรมการอนุมัติ (รอบสอง)');
  if (a.status === 'ANNOUNCED') return note('warn', 'ประกาศรายชื่อแล้ว รอสมาชิกสอบสัมภาษณ์ที่ระบบสมาชิกและกดขอต่ออายุ');
  if (a.status === 'AWAIT_PAY') return note('warn', 'รอสมาชิกชำระเงินที่ระบบสมาชิกของสภาฯ') + btn('confirmPayment', 'ยืนยันการชำระเงินแล้ว');
  return '';
};
CMDS.committeeApprove = (mid) => {
  if (!isAdmin()) return toast('เฉพาะเจ้าหน้าที่สภาฯ');
  const r = committeeApprove(mid);
  toast(r.ok ? 'กรรมการอนุมัติแล้ว · แจ้งสมาชิกทางอีเมลแล้ว' : r.msg); render();
};
CMDS.confirmPayment = (mid) => {
  if (!isAdmin()) return toast('เฉพาะเจ้าหน้าที่สภาฯ');
  const r = confirmPayment(mid);
  toast(r.ok ? 'ออกใบอนุญาตรอบใหม่แล้ว · แจ้งสมาชิกทางอีเมลแล้ว' : r.msg); render();
};

/* ---------- รายชื่อสมาชิก ---------- */
VIEWS.rMembers = () => {
  const rows = S.members.filter(m => renewMatch(m.id)).map(m => { const ev = evalMember(m.id); return `<tr class="rowlink" data-cmd="openMember" data-arg="${m.id}"><td class="code">${esc(m.memberNo || '-')}</td><td>${esc(m.name)}</td><td class="code">${esc(m.licenseNo)}</td><td>${fmt(m.expires)}</td>
    <td class="num">${ev.approved.cat1}</td><td class="num">${ev.approved.cat2}</td><td class="num"><b>${ev.approved.total}</b></td><td>${assessChip(S.assess[m.id].status)}</td></tr>`; }).join('');
  return `<div class="page-head"><div><h1>รายชื่อสมาชิก</h1><p>คะแนนสะสมคำนวณจากรายการที่อนุมัติแล้ว ตามกฎของคู่มือฉบับที่ 2</p></div><button class="btn" data-cmd="xlsxAllScores">Excel คะแนนสมาชิกทั้งหมด</button></div>
  <div class="card" style="margin-bottom:12px;max-width:320px">${renewFilterHtml()}</div>
  <div class="card" style="overflow:auto"><table><thead><tr><th>เลขที่สมาชิก</th><th>สมาชิก</th><th>เลขใบอนุญาต</th><th>หมดอายุ</th><th class="num">หมวด 1</th><th class="num">หมวด 2</th><th class="num">รวม</th><th>ศตน.2</th></tr></thead><tbody>${rows}</tbody></table></div>`;
};
CMDS.openMember = (mid) => go('rMember', mid);
VIEWS.rMember = () => {
  const m = member(U.arg), ev = evalMember(m.id);
  const list = memberClaims(m.id).sort((a, b) => b.activityDate - a.activityDate);
  return `<div class="page-head"><div><h1>${esc(m.name)}</h1><p class="code">${esc(m.licenseNo)} · รวม ${ev.approved.total}/50</p></div><button class="btn sm" data-cmd="xlsxClaimApproval" data-arg="${m.id}">Excel การอนุมัติกิจกรรม</button><button class="btn sm" data-cmd="goto" data-arg="rMembers">← กลับ</button></div>
  <div class="card" style="overflow:auto"><h2 style="margin-bottom:6px">กิจกรรมทั้งหมดและผู้รับผิดชอบ</h2>${claimTable(list)}</div>`;
};

/* ---------- ผู้ผ่านการประเมิน (ส่งออก) ---------- */
/** รายชื่อผู้ผ่าน ศตน.2 ตามช่วงวันที่รับรอง และประเภทการต่ออายุ (เทียบวันที่กดส่ง ศตน.2 กับวันหมดอายุใบอนุญาต) */
/** รายชื่อผู้ผ่านการประเมิน: กรองตามช่วงวันที่ยื่นขอประเมิน (ศตน.2 ข้อ 2.2.3.14) และประเภทการต่ออายุ */
function reportList() {
  const from = U.rFrom || '2026-01-01', to = U.rTo || '2026-12-31', kind = U.rRenew || 'ALL';
  return S.members.filter(m => {
    const a = S.assess[m.id];
    if (a.status !== 'PASSED' || !a.at || a.at < new Date(from + 'T00:00') || a.at > new Date(to + 'T23:59')) return false;
    const type = renewType(m.id);
    return kind === 'ALL' || kind === type;
  });
}
/** แบ่งกลุ่มตามข้อ 2.2.4.1: ยื่นก่อนวันหมดอายุ → ต่ออายุก่อนหมด · ยื่นตั้งแต่วันหมดอายุเป็นต้นไป → ขอขึ้นทะเบียนใหม่ (เลขใบอนุญาตเดิม) */
function renewType(mid) {
  const m = member(mid), a = S.assess[mid];
  if (!a || !a.at) return '-';
  return a.renew || renewFor(m, a.at);
}
const RENEW_LABEL = { BEFORE: 'ต่อก่อนหมดอายุ', AFTER: 'ต่อหลังหมดอายุ', '-': '-' };
/** ตัวกรองกลุ่มการต่ออายุ ใช้ร่วมกันทุกจอที่แสดงรายชื่อสมาชิก/ศตน.2 (ค่าเก็บใน U.rRenew) */
function setRenewFilter(v) { U.rRenew = v; render(); }
const renewMatch = (mid) => { const k = U.rRenew || 'ALL'; return k === 'ALL' || renewType(mid) === k; };
const renewFilterHtml = () => `<div class="field" style="margin:0"><label>กรองตามกลุ่มการต่ออายุ</label><select onchange="setRenewFilter(this.value)">${[['ALL', 'ทั้งหมด'], ['BEFORE', RENEW_LABEL.BEFORE], ['AFTER', RENEW_LABEL.AFTER]].map(([v, l]) => `<option value="${v}" ${(U.rRenew || 'ALL') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
VIEWS.rReport = () => {
  const from = U.rFrom || '2026-01-01', to = U.rTo || '2026-12-31', kind = U.rRenew || 'ALL';
  const list = reportList();
  const rows = list.map(m => { const a = S.assess[m.id];
    return `<tr><td class="code">${esc(m.memberNo || '-')}</td><td>${esc(m.name)}</td><td class="code">${esc(m.licenseNo)}</td><td>${fmt(a.at)}</td><td>${fmt(m.expires)}</td>
      <td>${RENEW_LABEL[renewType(m.id)]}</td><td>${fmt(a.passedAt)}</td><td class="num">${evalMember(m.id).approved.total}</td></tr>`; }).join('');
  return `<div class="page-head"><div><h1>ผู้ผ่านการประเมินหน่วยคะแนน</h1><p>กรองตามวันที่ยื่นขอประเมิน แล้วส่งออกเป็น CSV หรือ Excel (.xlsx) · แยกประเภทการต่ออายุให้อัตโนมัติ</p></div></div>
  <div class="card"><div class="row" style="align-items:flex-end">
    <div class="field" style="margin:0"><label>ตั้งแต่ (วันที่ยื่นขอประเมิน)</label><input type="date" id="rFrom" value="${from}"></div>
    <div class="field" style="margin:0"><label>ถึง</label><input type="date" id="rTo" value="${to}"></div>
    <div class="field" style="margin:0"><label>กลุ่มการต่ออายุ</label><select id="rRenew">
      ${[['ALL', 'ทั้งหมด'], ['BEFORE', RENEW_LABEL.BEFORE], ['AFTER', RENEW_LABEL.AFTER]].map(([v, l]) => `<option value="${v}" ${kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <button class="btn" data-cmd="applyRange">กรอง</button>
    <button class="btn primary" data-cmd="exportCsv">CSV (${list.length} ราย)</button>
    <button class="btn primary" data-cmd="exportXlsx">Excel .xlsx (${list.length} ราย)</button></div>
  <div style="overflow:auto"><table style="margin-top:12px"><thead><tr><th>เลขที่สมาชิก</th><th>สมาชิก</th><th>เลขใบอนุญาต</th><th>วันที่ยื่น ศตน.2</th><th>วันหมดอายุเดิม</th><th>ประเภทการต่อ</th><th>วันที่รับรอง</th><th class="num">คะแนนรวม</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="8" class="muted">ไม่มีรายการในเงื่อนไขนี้</td></tr>'}</tbody></table></div></div>`;
};
/* ---------- รายงานชุดที่สัญญาข้อ 2.2.x ต้องมี (ส่งออก Excel) ---------- */
const XL_SCORE_HEAD = ['เลขที่สมาชิก', 'สมาชิก', 'เลขใบอนุญาต', 'หมดอายุ', 'หมวด1', 'หมวด2', 'รวม', 'สถานะ ศตน.2'];
CMDS.xlsxAllScores = () => {
  const body = S.members.filter(m => renewMatch(m.id)).map(m => { const ev = evalMember(m.id); return [m.memberNo || '', m.name, m.licenseNo, fmt(m.expires), ev.approved.cat1, ev.approved.cat2, ev.approved.total, ASSESS_LABEL[S.assess[m.id].status]]; });
  downloadXlsx('คะแนนสมาชิกทั้งหมด.xlsx', 'คะแนนสมาชิก', [XL_SCORE_HEAD, ...body]);
};
CMDS.xlsxApplicants = () => {
  const head = ['เลขใบอนุญาต', 'สมาชิก', 'วันที่ยื่น ศตน.2', 'สถานะ', 'เหตุผล/หมายเหตุ'];
  const body = S.members.filter(m => S.assess[m.id].at).map(m => { const a = S.assess[m.id]; return [m.licenseNo, m.name, fmt(a.at), ASSESS_LABEL[a.status], a.reason || ''].map(x => x ?? ''); });
  downloadXlsx('รายชื่อผู้ยื่น ศตน.2.xlsx', 'ผู้ยื่น ศตน.2', [head, ...body]);
};
CMDS.xlsxCourses = () => {
  const head = ['รหัสหลักสูตร', 'หน่วยงาน', 'ชื่อหลักสูตร', 'วันที่เริ่ม', 'ชั่วโมง', 'สถานะ', 'นำเข้าคะแนน (รายการ)'];
  const body = S.courses.map(k => [k.id, orgById(k.orgId)?.name || '-', k.title, fmt(k.startDate), k.hours, k.status, k.imported || 0]);
  downloadXlsx('กิจกรรมหน่วยการศึกษาต่อเนื่อง.xlsx', 'หลักสูตร', [head, ...body]);
};
CMDS.xlsxImports = () => {
  const head = ['รหัสการนำเข้า', 'หน่วยงาน', 'หลักสูตร', 'จำนวนราย', 'วันที่', 'สถานะ'];
  const body = S.imports.map(i => [i.id, orgById(i.orgId)?.name || '-', (S.courses.find(k => k.id === i.courseId) || {}).title || '-', i.count, fmt(i.createdAt), i.status]);
  downloadXlsx('ประวัตินำเข้าคะแนน.xlsx', 'นำเข้าคะแนน', [head, ...body]);
};
CMDS.xlsxOrgImports = () => {
  const mine = S.imports.filter(i => i.orgId === currentOrg());
  const head = ['รหัสการนำเข้า', 'หลักสูตร', 'จำนวนราย', 'วันที่', 'สถานะ'];
  const body = mine.map(i => [i.id, (S.courses.find(k => k.id === i.courseId) || {}).title || '-', i.count, fmt(i.createdAt), i.status]);
  downloadXlsx('ประวัตินำเข้าคะแนนของหน่วยงาน.xlsx', 'นำเข้าคะแนน', [head, ...body]);
};
CMDS.xlsxClaimApproval = (mid) => {
  const m = member(mid);
  const head = ['รหัสกิจกรรม', 'ชนิดกิจกรรม', 'ประเภท', 'ชื่อกิจกรรม', 'วันที่กิจกรรม', 'ขอ', 'ได้รับอนุมัติ', 'สถานะ'];
  const body = memberClaims(mid).map(c => [c.id, c.itemCode, TYPE_LABEL[(ITEM(c.itemCode) || {}).type] || '', c.title, fmt(c.activityDate), c.requested, c.approved, c.status]);
  downloadXlsx(`รายงานการอนุมัติ_${m.licenseNo}.xlsx`, 'การอนุมัติ', [head, ...body]);
};
CMDS.assessXlsx = (mid) => {
  const m = member(mid), a = S.assess[mid], ev = evalMember(mid);
  const rows = [['แบบประเมินหน่วยคะแนน (ศตน.2)'], ['ชื่อ', m.name], ['เลขใบอนุญาต', m.licenseNo], ['สถานะ', ASSESS_LABEL[a.status]], [],
    ['ชนิดของกิจกรรม', 'ผลงาน', 'วันที่', 'ขอ', 'นับได้', 'หมวด1', 'หมวด2']];
  ev.counted.filter(x => x.counted > 0).forEach(x => { const c = S.claims.find(y => y.id === x.id) || {};
    rows.push([itemFull(x.itemCode), c.title || '', c.activityDate ? fmt(c.activityDate) : '', x.claimed, x.counted, x.category === 'CAT1' ? x.counted : 0, x.category === 'CAT2' ? x.counted : 0]); });
  rows.push(['รวม', '', '', '', ev.approved.total, ev.approved.cat1, ev.approved.cat2]);
  downloadXlsx(`ศตน2_${m.licenseNo}.xlsx`, 'ศตน.2', rows);
};
CMDS.applyRange = () => { U.rFrom = document.getElementById('rFrom').value; U.rTo = document.getElementById('rTo').value; U.rRenew = document.getElementById('rRenew').value; render(); };
CMDS.exportCsv = () => {
  const from = U.rFrom || '2026-01-01', to = U.rTo || '2026-12-31';
  const rows = [['เลขที่สมาชิก', 'เลขใบอนุญาต', 'ชื่อ', 'วันที่ยื่น ศตน.2', 'วันหมดอายุเดิม', 'ประเภทการต่อ', 'วันที่รับรอง', 'หมวด1', 'หมวด2', 'รวม']];
  reportList().forEach(m => { const ev = evalMember(m.id); rows.push([m.memberNo || '', m.licenseNo, m.name, fmt(S.assess[m.id].at), fmt(m.expires), RENEW_LABEL[renewType(m.id)], fmt(S.assess[m.id].passedAt), ev.approved.cat1, ev.approved.cat2, ev.approved.total]); });
  const csv = '\uFEFF' + rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv); a.download = `passed_${from}_${to}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
};
/** ส่งออก .xlsx จริง: สร้างไฟล์ SpreadsheetML 2003 (เปิดได้ด้วย Excel) ไม่ต้องพึ่งไลบรารีภายนอก */
CMDS.exportXlsx = () => {
  const from = U.rFrom || '2026-01-01', to = U.rTo || '2026-12-31';
  const head = ['เลขที่สมาชิก', 'เลขใบอนุญาต', 'ชื่อ', 'วันที่ยื่น ศตน.2', 'วันหมดอายุเดิม', 'ประเภทการต่อ', 'วันที่รับรอง', 'หมวด1', 'หมวด2', 'รวม'];
  const body = reportList().map(m => { const ev = evalMember(m.id); return [m.memberNo || '', m.licenseNo, m.name, fmt(S.assess[m.id].at), fmt(m.expires), RENEW_LABEL[renewType(m.id)], fmt(S.assess[m.id].passedAt), ev.approved.cat1, ev.approved.cat2, ev.approved.total]; });
  downloadXlsx(`passed_${from}_${to}.xlsx`, 'ผู้ผ่านการประเมิน', [head, ...body]);
};


/* ---------- หน่วยงาน (Admin) ---------- */
VIEWS.aOrgs = () => `<div class="page-head"><div><h1>หน่วยงาน</h1><p>เพิ่มหน่วยงานตามคู่มือผู้ดูแลระบบ V1.7 (ข้อ 3.1): Add New → ตั้งชื่อผู้ใช้และรหัสผ่าน → ใส่รายละเอียดหน่วยงาน → Add</p></div></div>
  <div class="grid g2">
    <div class="card"><h2 style="margin-bottom:6px">รายชื่อหน่วยงาน</h2><table><thead><tr><th>หน่วยงาน</th><th>ประเภท</th><th>ผู้ใช้ (username)</th><th class="num">หลักสูตร</th><th></th></tr></thead>
      <tbody>${S.orgs.map(o => `<tr><td>${esc(o.name)}</td><td>${o.kind === 'COUNCIL' ? 'สภาฯ' : 'หน่วยงานภายนอก'}</td><td class="code">${esc(S.users.find(u => u.orgId === o.id)?.username || '-')}</td><td class="num">${S.courses.filter(k => k.orgId === o.id).length}</td><td><button class="btn sm" data-cmd="editOrg" data-arg="${o.id}">แก้ไข</button></td></tr>`).join('')}</tbody></table></div>
    <form class="card" data-form="addOrg"><h2 style="margin-bottom:8px">Add New · หน่วยงาน</h2>
      <div class="two"><div class="field"><label>ชื่อผู้ใช้ (Username)</label><input type="text" name="username" required></div>
      <div class="field"><label>รหัสผ่าน (Password)</label><input type="password" name="password" required minlength="6"></div></div>
      <h3 style="margin:10px 0 6px">รายละเอียดหน่วยงาน</h3>
      <div class="field"><label>ชื่อหน่วยงาน</label><input type="text" name="name" required></div>
      <div class="field"><label>ประเภท</label><select name="kind"><option value="ORG">หน่วยงานภายนอก</option><option value="COUNCIL">สภาฯ</option></select></div>
      <div class="field"><label>ที่อยู่</label><textarea name="address"></textarea></div>
      <div class="two"><div class="field"><label>โทรศัพท์หน่วยงาน</label><input type="tel" name="phone"></div>
      <div class="field"><label>อีเมลหน่วยงาน</label><input type="email" name="email" required></div></div>
      <div class="field"><label>ผู้ประสานงาน (ชื่อ-นามสกุล)</label><input type="text" name="contact" required></div>
      <div class="row"><button class="btn primary" type="submit">Add</button></div></form>
  </div>`;
/** ผู้ดูแลระบบแก้ไขข้อมูลหน่วยงานที่เพิ่มแล้ว (ชื่อ ประเภท ที่อยู่ ติดต่อ และชื่อผู้ใช้ที่ผูกไว้) */
CMDS.editOrg = (id) => {
  const o = S.orgs.find(x => x.id === id); if (!o) return;
  const u = S.users.find(x => x.orgId === id) || {};
  openModal(`<h2>แก้ไขหน่วยงาน · ${esc(o.name)}</h2>
    <form data-form="editOrg" data-id="${esc(id)}" style="margin-top:10px">
      <div class="field"><label>ชื่อหน่วยงาน</label><input type="text" name="name" required value="${esc(o.name)}"></div>
      <div class="two"><div class="field"><label>ประเภท</label><select name="kind"><option value="ORG" ${o.kind !== 'COUNCIL' ? 'selected' : ''}>หน่วยงานภายนอก</option><option value="COUNCIL" ${o.kind === 'COUNCIL' ? 'selected' : ''}>สภาฯ</option></select></div>
      <div class="field"><label>ชื่อผู้ใช้ (ไม่ซ้ำ)</label><input type="text" name="username" required value="${esc(u.username || '')}"></div></div>
      <div class="field"><label>ที่อยู่</label><textarea name="address">${esc(o.address || '')}</textarea></div>
      <div class="two"><div class="field"><label>โทรศัพท์หน่วยงาน</label><input type="tel" name="phone" value="${esc(o.phone || '')}"></div>
      <div class="field"><label>อีเมลหน่วยงาน</label><input type="email" name="email" required value="${esc(o.email || '')}"></div></div>
      <div class="field"><label>ผู้ประสานงาน (ชื่อ-นามสกุล)</label><input type="text" name="contact" required value="${esc(o.contact || '')}"></div>
      <div class="acts"><button class="btn ghost" type="button" data-cmd="close">ยกเลิก</button><button class="btn primary" type="submit">บันทึกการแก้ไข</button></div>
    </form>`);
};
FORMS.editOrg = (f) => {
  const id = f.dataset.id, o = S.orgs.find(x => x.id === id); if (!o) return;
  const uname = f.username.value.trim();
  if (S.users.some(u => u.username === uname && u.orgId !== id)) return toast('ชื่อผู้ใช้นี้มีอยู่แล้ว');
  Object.assign(o, { name: f.name.value.trim(), kind: f.kind.value, address: f.address.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), contact: f.contact.value.trim() });
  const u = S.users.find(x => x.orgId === id);
  if (u) Object.assign(u, { username: uname, name: o.contact, email: o.email });
  closeModal(); toast('บันทึกการแก้ไขหน่วยงานแล้ว'); render();
};
FORMS.addOrg = (f) => {
  const uname = f.username.value.trim();
  if (S.users.some(u => u.username === uname)) return toast('ชื่อผู้ใช้นี้มีอยู่แล้ว');
  const id = nid('O');
  S.orgs.push({ id, name: f.name.value.trim(), kind: f.kind.value, address: f.address.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim(), contact: f.contact.value.trim() });
  S.users.push({ id: nid('U'), role: 'ORG', name: f.contact.value.trim(), username: uname, orgId: id, email: f.email.value.trim(), active: true });
  toast('เพิ่มหน่วยงานแล้ว'); render();
};

/* ---------- ผู้ใช้งาน / ผู้ตรวจ / ผู้ดูแล (กำหนดสิทธิ์รายเมนู) ---------- */
VIEWS.aUsers = () => `<div class="page-head"><div><h1>ผู้ตรวจและผู้ใช้งาน</h1><p>เพิ่มผู้ใช้ (Add Staff) และกำหนดสิทธิ์รายเมนูให้แต่ละคน (ตามคู่มือ V1.7 ข้อ 8)</p></div></div>
  <div class="grid">
    <div class="card"><table><thead><tr><th>ชื่อ</th><th>บทบาท</th><th>อีเมล</th><th class="num">ค้าง</th><th>สถานะ</th><th></th></tr></thead>
      <tbody>${S.users.filter(u => u.role === 'REVIEWER' || u.role === 'ADMIN').map(u => `<tr><td>${esc(u.name)}</td><td>${u.role === 'ADMIN' ? SUB_LABEL[u.subRole || 'ADMIN'] : ROLE_LABEL[u.role]}</td><td class="tiny">${esc(u.email)}</td><td class="num">${openCount(u.id)}</td>
        <td>${u.active ? '<span class="st ok">ใช้งาน</span>' : '<span class="st gray">ระงับ</span>'}</td>
        <td><button class="btn sm" data-cmd="perm" data-arg="${u.id}">สิทธิ์เมนู</button> <button class="btn sm" data-cmd="toggleUser" data-arg="${u.id}">${u.active ? 'ระงับ' : 'เปิดใช้'}</button>${HAS_SERVER() ? ` <button class="btn sm" data-cmd="resetPw" data-arg="${u.id}">รีเซ็ตรหัสผ่าน</button>` : ''}${u.role === 'ADMIN' && u.subRole === 'REVIEWER' ? ` <button class="btn sm" data-cmd="toggleAcademic" data-arg="${u.id}">${u.academic ? 'เป็นนักวิชาการฯ ✓' : 'ตั้งเป็นนักวิชาการฯ'}</button>` : ''}</td></tr>`).join('')}</tbody></table>
      <h3 style="margin:16px 0 4px">เมนูของผู้ตรวจ (ใช้ร่วมกันทุกคน)</h3>
      <p class="muted tiny" style="margin:0 0 8px">เมนูที่ไม่ได้ติ๊กจะไม่แสดงให้ผู้ตรวจทุกคน ส่วนเมนูผู้ดูแลระบบล็อกไว้ ตั้งให้ผู้ตรวจเห็นไม่ได้ · สิทธิ์รายคนด้านบนยังใช้ซ้อนได้</p>
      <div class="permgrid">${NAV.ADMIN.filter(([id]) => !LOCKED_ADMIN_VIEWS.includes(id)).map(([id, t]) => `<label class="small"><input type="checkbox" data-rmenu="${id}" ${S.reviewerMenus.includes(id) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
      <div class="muted tiny" style="margin-top:6px">ล็อก (ผู้ดูแลระบบเท่านั้น): ${LOCKED_ADMIN_VIEWS.map(id => esc(NAV.ADMIN.find(([x]) => x === id)?.[1] || id)).join(' · ')}</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-cmd="resetReviewerMenus">คืนค่าเริ่มต้น</button></div></div>
    <form class="card" data-form="addStaff"><h2 style="margin-bottom:8px">Add Staff · เพิ่มผู้ใช้</h2>
      <div class="two"><div class="field"><label>ชื่อผู้ใช้ (Username)</label><input type="text" name="username" required></div>
      <div class="field"><label>รหัสผ่าน (Password)</label><input type="password" name="password" required minlength="${HAS_SERVER() ? 10 : 6}"></div></div>
      <div class="field"><label>ชื่อ-นามสกุล</label><input type="text" name="name" required></div>
      ${HAS_SERVER() ? `<div class="two"><div class="field"><label>ประเภทบัญชี</label><select name="acctRole" id="acctRole" onchange="document.getElementById('linkWrap').style.display = this.value === 'STAFF' ? 'none' : ''">
        <option value="STAFF">เจ้าหน้าที่ / ผู้ตรวจ</option><option value="MEMBER">สมาชิก</option><option value="ORG">หน่วยงาน</option></select></div>
        <div class="field" id="linkWrap" style="display:none"><label>ผูกกับ</label><select name="linkId"><option value="">— เลือก —</option>
        ${S.members.map(m => `<option value="${esc(m.id)}">สมาชิก · ${esc(m.name)}</option>`).join('')}
        ${S.orgs.map(o => `<option value="${esc(o.id)}">หน่วยงาน · ${esc(o.name)}</option>`).join('')}</select></div></div>` : ''}
      <div class="two"><div class="field"><label>อีเมล</label><input type="email" name="email" required></div>
      <div class="field"><label>สถานะ</label><select name="subRole"><option value="REVIEWER">ผู้ตรวจ</option><option value="ADMIN">ผู้ดูแลระบบ</option></select></div></div>
      <h3 style="margin:10px 0 6px">Permission · เลือกเมนูที่ให้จัดการ</h3>
      <div class="permgrid">${PERM_KEYS.map(([k, l]) => `<label class="small"><input type="checkbox" name="perm_${k}" checked> ${esc(l)}</label>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">Submit</button></div></form>
  </div>`;
CMDS.toggleReviewerMenu = (id) => {
  const on = S.reviewerMenus.includes(id);
  S.reviewerMenus = sanitizeReviewerMenus(on ? S.reviewerMenus.filter(x => x !== id) : S.reviewerMenus.concat(id));
  toast('บันทึกเมนูของผู้ตรวจแล้ว'); render();
};
CMDS.resetReviewerMenus = () => { S.reviewerMenus = DEFAULT_REVIEWER_MENUS.slice(); toast('คืนค่าเมนูผู้ตรวจเป็นค่าเริ่มต้นแล้ว'); render(); };
CMDS.loginTab = (t) => { U.role = null; U.loginTab = t; render(); };
/** สร้างบัญชีในเซิร์ฟเวอร์ (ชีต "ผู้ใช้" + รหัสผ่าน) แล้วค่อยเพิ่มเข้าข้อมูลหน้าจอ */
function addAccountOnServer(f, uname, perms) {
  const kind = f.acctRole ? f.acctRole.value : 'STAFF';
  const link = f.linkId ? f.linkId.value : '';
  if (kind !== 'STAFF' && !link) return toast('เลือกสมาชิกหรือหน่วยงานที่จะผูกบัญชี');
  const role = kind === 'STAFF' ? 'ADMIN' : kind;
  const subRole = kind === 'STAFF' ? f.subRole.value : '';
  const memberId = kind === 'MEMBER' ? link : '';
  const orgId = kind === 'ORG' ? link : '';
  const name = f.name.value.trim(), email = f.email.value.trim();
  callServer('adminCreateAccount', [{ username: uname, name, email, password: f.password.value, role, subRole, memberId, orgId }])
    .then((res) => {
      S.users.push({ id: res.id, role, subRole, name, username: res.username, email, active: true, perms, memberId, orgId });
      pushState(); toast('สร้างบัญชีแล้ว'); render();
    })
    .catch((e) => toast(e.message));
}
CMDS.resetPw = (id) => {
  const u = userById(id);
  openModal(`<h2>รีเซ็ตรหัสผ่าน · ${esc(u ? u.name : '')}</h2>
    <form data-form="resetPw" data-id="${esc(id)}" style="margin-top:10px">
      <div class="field"><label>รหัสผ่านใหม่ (อย่างน้อย 10 ตัว มีทั้งตัวอักษรและตัวเลข)</label><input type="password" name="newPwd" autocomplete="new-password" required></div>
      <div class="field"><label>ยืนยันรหัสผ่านใหม่</label><input type="password" name="confirmPwd" autocomplete="new-password" required></div>
      <p class="muted small">ผู้ใช้จะถูกออกจากระบบทุกเครื่องทันที</p>
      <div class="acts"><button class="btn ghost" type="button" data-cmd="close">ยกเลิก</button><button class="btn primary" type="submit">บันทึก</button></div>
    </form>`);
};
FORMS.resetPw = (f) => {
  if (f.newPwd.value !== f.confirmPwd.value) return toast('รหัสผ่านใหม่สองช่องไม่ตรงกัน');
  callServer('adminResetPassword', [f.dataset.id, f.newPwd.value])
    .then(() => { closeModal(); toast('รีเซ็ตรหัสผ่านแล้ว'); })
    .catch((e) => toast(e.message));
};
CMDS.toggleAcademic = (id) => {
  const u = userById(id);
  const on = !u.academic;
  openModal(`<h2>${on ? 'ตั้งเป็นนักวิชาการฯ' : 'ยกเลิกสถานะนักวิชาการฯ'}</h2>
    <p style="margin-top:8px">${on
      ? `ต้องการตั้ง <b>${esc(u.name)}</b> เป็นนักวิชาการฯ หรือไม่ ผู้ตรวจท่านนี้จะรับงานกิจกรรมข้อ 2.1 และ 2.2 ได้`
      : `ต้องการยกเลิกสถานะนักวิชาการฯ ของ <b>${esc(u.name)}</b> หรือไม่ ผู้ตรวจท่านนี้จะไม่รับงานกิจกรรมข้อ 2.1 และ 2.2 ที่ Assign ใหม่`}</p>
    <div class="acts"><button class="btn ghost" data-cmd="close">ยกเลิก</button><button class="btn primary" data-cmd="doAcademic" data-arg="${u.id}">บันทึก</button></div>`);
};
CMDS.doAcademic = (id) => {
  const u = userById(id);
  u.academic = !u.academic;
  closeModal();
  toast(u.academic ? 'ตั้งเป็นนักวิชาการฯ แล้ว' : 'ยกเลิกสถานะนักวิชาการฯ แล้ว');
  render();
};
CMDS.toggleUser = (id) => { const u = userById(id); u.active = !u.active; toast(u.active ? 'เปิดใช้งานแล้ว' : 'ระงับการใช้งานแล้ว'); render(); };
CMDS.perm = (id) => {
  const u = userById(id);
  openModal(`<h2>สิทธิ์เมนู · ${esc(u.name)}</h2><p class="muted small" style="margin:4px 0 10px">${ROLE_LABEL[u.role]} · เลือกเมนูที่ผู้ใช้รายนี้เข้าถึงได้</p>
    <form data-form="perms" data-id="${u.id}"><div class="permgrid">${PERM_KEYS.map(([k, l]) => `<label class="small"><input type="checkbox" name="perm_${k}" ${!u.perms || u.perms[k] ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div>
    <div class="acts"><button class="btn ghost" type="button" data-cmd="close">ยกเลิก</button><button class="btn primary" type="submit">บันทึกสิทธิ์</button></div></form>`);
};
FORMS.perms = (f) => {
  const u = userById(f.dataset.id);
  u.perms = Object.fromEntries(PERM_KEYS.map(([k]) => [k, !!f.elements['perm_' + k].checked]));
  closeModal(); toast('บันทึกสิทธิ์แล้ว'); render();
};
FORMS.pubSearch = (f) => { U.pubQ = f.q.value.trim(); go('pSearch'); };
FORMS.addStaff = (f) => {
  const uname = f.username.value.trim();
  if (S.users.some(u => u.username === uname)) return toast('ชื่อผู้ใช้นี้มีอยู่แล้ว');
  const perms = Object.fromEntries(PERM_KEYS.map(([k]) => [k, !!f.elements['perm_' + k].checked]));
  if (HAS_SERVER()) return addAccountOnServer(f, uname, perms);
  S.users.push({ id: nid('U'), role: 'ADMIN', subRole: f.subRole.value, name: f.name.value.trim(), username: uname, email: f.email.value.trim(), active: true, perms });
  toast('เพิ่มผู้ใช้แล้ว'); render();
};

/* ---------- ผลนำเข้าคะแนนของหน่วยงาน (ผู้ดูแลเห็นทั้งหมด ใช้ตอบสมาชิกได้) ---------- */
function importDetail(i) {
  return `<h3 style="margin:14px 0 6px">รายชื่อใน ${esc(i.id)}</h3><table><thead><tr><th>ชื่อ-นามสกุล</th><th>เลขใบอนุญาต</th><th>ผลการนำเข้า</th></tr></thead><tbody>
    ${(i.rows || []).map(r => { const mm = r.mid ? member(r.mid) : null; return `<tr><td>${esc(mm ? mm.name : 'ไม่พบในระบบ')}</td><td class="code">${esc(mm ? mm.licenseNo : '-')}</td><td>${esc(r.result)}</td></tr>`; }).join('') || '<tr><td colspan="3" class="muted">ไม่มีรายชื่อ</td></tr>'}</tbody></table>`;
}
/** แถวรายชื่อในการนำเข้า: [ชื่อ-นามสกุล, เลขใบอนุญาต, ผลการนำเข้า] */
function importRows(i) {
  return (i.rows || []).map(r => { const mm = r.mid ? member(r.mid) : null; return [mm ? mm.name : 'ไม่พบในระบบ', mm ? mm.licenseNo : '-', r.result]; });
}
function impCourseTitle(i) { return (S.courses.find(k => k.id === i.courseId) || {}).title || '-'; }
function impFiltered() {
  const F = flState('imports');
  return S.imports.filter(i => (!F.from || isoDay(i.createdAt) >= F.from) && (!F.to || isoDay(i.createdAt) <= F.to)
    && (!F.org || (orgById(i.orgId)?.name || '').toLowerCase().includes(F.org.trim().toLowerCase()))
    && (!F.course || impCourseTitle(i).toLowerCase().includes(F.course.trim().toLowerCase())));
}
VIEWS.aImports = () => {
  const F = flState('imports');
  const rows = impFiltered().map(i => `<tr class="rowlink" data-cmd="openImport" data-arg="${i.id}"><td class="code">${esc(i.id)}</td><td>${esc(orgById(i.orgId)?.name || '-')}</td><td>${esc(impCourseTitle(i))}</td><td class="num">${i.count}</td><td>${i.status === 'FINISHED' ? '<span class="st ok">Finish</span>' : '<span class="st gray">ร่าง</span>'}</td><td>${fmt(i.createdAt)}</td></tr>`).join('');
  return `<div class="page-head"><div><h1>ผลนำเข้าคะแนนของหน่วยงาน</h1><p>ดูรายชื่อที่หน่วยงานนำเข้าแล้ว เพื่อตอบข้อสอบถามจากสมาชิก · กดแถวเพื่อดูรายชื่อและส่งออกไฟล์</p></div></div>
  <div class="card" style="margin-bottom:12px"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
    <div class="field"><label>วันที่ตั้งแต่</label><input type="date" data-fl="imports:from" value="${esc(F.from || '')}"></div>
    <div class="field"><label>ถึงวันที่</label><input type="date" data-fl="imports:to" value="${esc(F.to || '')}"></div>
    <div class="field"><label>หน่วยงาน</label><input type="text" data-fl="imports:org" value="${esc(F.org || '')}" placeholder="พิมพ์ชื่อหน่วยงาน"></div>
    <div class="field"><label>หลักสูตร</label><input type="text" data-fl="imports:course" value="${esc(F.course || '')}" placeholder="พิมพ์ชื่อหลักสูตร"></div>
  </div></div>
  <div class="card"><table><thead><tr><th>รหัสการนำเข้า</th><th>หน่วยงาน</th><th>หลักสูตร</th><th class="num">จำนวนราย</th><th>สถานะ</th><th>วันที่</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="6" class="muted">ไม่พบการนำเข้าที่ตรงกับตัวกรอง</td></tr>'}</tbody></table></div>`;
};
CMDS.openImport = (id) => {
  const i = S.imports.find(x => x.id === id);
  if (!i) return;
  const body = importRows(i).map(r => `<tr><td>${esc(r[0])}</td><td class="code">${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');
  openModal(`<h2>รายชื่อใน ${esc(i.id)}</h2>
    <p class="muted small" style="margin-top:4px">${esc(orgById(i.orgId)?.name || '-')} · ${esc(impCourseTitle(i))}</p>
    <div style="overflow:auto;max-height:50vh;margin-top:10px"><table><thead><tr><th>ชื่อ-นามสกุล</th><th>เลขใบอนุญาต</th><th>ผลการนำเข้า</th></tr></thead>
    <tbody>${body || '<tr><td colspan="3" class="muted">ไม่มีรายชื่อ</td></tr>'}</tbody></table></div>
    <div class="acts"><button class="btn ghost" data-cmd="close">ปิด</button><button class="btn" data-cmd="exportImportCsv" data-arg="${i.id}">ส่งออก CSV</button><button class="btn primary" data-cmd="exportImportXlsx" data-arg="${i.id}">ส่งออก Excel (.xlsx)</button></div>`);
};
CMDS.exportImportCsv = (id) => {
  const i = S.imports.find(x => x.id === id); if (!i) return;
  downloadCsv(`รายชื่อใน ${i.id}.csv`, [['ชื่อ-นามสกุล', 'เลขใบอนุญาต', 'ผลการนำเข้า'], ...importRows(i)]);
};
CMDS.exportImportXlsx = (id) => {
  const i = S.imports.find(x => x.id === id); if (!i) return;
  downloadXlsx(`รายชื่อใน ${i.id}.xlsx`, 'รายชื่อนำเข้า', [['ชื่อ-นามสกุล', 'เลขใบอนุญาต', 'ผลการนำเข้า'], ...importRows(i)]);
};

/* ---------- ประกาศ (Admin) ---------- */
VIEWS.aAnn = () => `<div class="page-head"><div><h1>ประกาศ</h1><p>ประกาศที่แสดงบนหน้าสาธารณะและหน้าสมาชิก</p></div></div>
  <div class="grid g2">
    <div class="card">${S.announcements.map(a => `<div class="ann"><div class="spread"><b>${esc(a.title)}</b><span class="row">${a.pinned ? '<span class="chip">ปักหมุด</span>' : ''}<button class="btn sm" data-cmd="delAnn" data-arg="${a.id}">ลบ</button></span></div><div class="muted small">${fmt(a.at)} · ${esc(a.body)}</div></div>`).join('') || '<span class="muted">ยังไม่มีประกาศ</span>'}</div>
    <form class="card" data-form="addAnn"><h2 style="margin-bottom:8px">เพิ่มประกาศ</h2>
      <div class="field"><label>หัวข้อ</label><input type="text" name="title" required></div>
      <div class="field"><label>รายละเอียด</label><textarea name="body" required></textarea></div>
      <label class="small"><input type="checkbox" name="pinned"> ปักหมุด</label><div style="margin-top:10px"><button class="btn primary" type="submit">เผยแพร่</button></div></form>
  </div>`;
FORMS.addAnn = (f) => { S.announcements.unshift({ id: nid('N'), title: f.title.value, body: f.body.value, at: new Date(S.today), pinned: f.pinned.checked }); toast('เผยแพร่ประกาศแล้ว'); render(); };
CMDS.delAnn = (id) => { S.announcements = S.announcements.filter(a => a.id !== id); toast('ลบประกาศแล้ว'); render(); };

/* ---------- กล่องอีเมล (Admin) ---------- */
VIEWS.aMail = () => `<div class="page-head"><div><h1>กล่องอีเมล</h1><p>บันทึกการส่งทุกฉบับจากระบบ ${HAS_SERVER() ? '(ส่งจริงผ่าน Apps Script)' : '(โหมดจำลอง)'}</p></div></div>
  <div class="card" style="overflow:auto"><table><thead><tr><th>วันที่</th><th>ถึง</th><th>หัวข้อ</th><th>โหมด</th></tr></thead>
  <tbody>${S.mails.map(m => `<tr><td>${fmtT(m.at)}</td><td class="tiny">${esc(m.to)}</td><td>${esc(m.subject)}<div class="tiny muted">${esc(m.body).slice(0, 120)}</div></td><td>${m.mode}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ยังไม่มีอีเมล</td></tr>'}</tbody></table></div>`;

CMDS.editCourse = (id) => go('rCourseEdit', id);

/* ---------- ยกเลิกคืนคะแนน (ผู้ตรวจปรับได้เฉพาะงานของตน ผู้ดูแลระบบปรับได้ทั้งหมด) ---------- */
VIEWS.rRevoke = () => {
  const mine = S.claims.filter(c => c.status === 'APPROVED' && (isAdmin() || c.assigneeId === U.uid));
  const q = (U.qText || '').trim();
  const list = flApply('revoke', mine.filter(c => !q || [c.id, c.title, member(c.memberId).name, member(c.memberId).licenseNo].some(x => String(x).includes(q)))
    .sort((a, b) => b.activityDate - a.activityDate).map(c => ({ item: c, code: c.id, member: member(c.memberId).name, title: c.title, rev: c.assigneeId, status: c.status })));
  return `<div class="page-head"><div><h1>ยกเลิกคืนคะแนน</h1><p>ปรับหรือยกเลิกคะแนนที่อนุมัติแล้ว ระบบบันทึกประวัติทุกครั้ง (ค่าเดิม → ค่าใหม่ เหตุผล ผู้แก้ไข)</p></div></div>
  ${flBar('revoke', null)}
  <div class="card"><div class="field"><label>ค้นหาด้วยรหัส ชื่อกิจกรรม ชื่อสมาชิก หรือเลขใบอนุญาต</label><input type="search" value="${esc(q)}" data-search="qText" placeholder="เช่น A-001 หรือ 1287"></div>
    <table style="margin-top:8px"><thead><tr><th>รหัส</th><th>สมาชิก</th><th>กิจกรรม</th><th class="num">หน่วยที่อนุมัติ</th><th>ประวัติการแก้ไข</th></tr></thead>
    <tbody>${list.map(c => `<tr class="rowlink" data-cmd="openRevoke" data-arg="${c.id}"><td class="code">${c.id}</td><td>${esc(member(c.memberId).name)}</td><td>${esc(c.title)}</td><td class="num"><b>${c.approved}</b></td><td class="small">${(c.revokes || []).length ? c.revokes.length + ' ครั้ง' : '-'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table></div>
  ${U.open && list.some(c => c.id === U.open) ? `<div class="grid g-side" style="margin-top:12px"><div class="grid" style="align-content:start">${claimInfo(S.claims.find(c => c.id === U.open))}</div>${revokeForm(S.claims.find(c => c.id === U.open))}</div>` : ''}`;
};
function revokeForm(c) {
  const hist = (c.revokes || []).map(h => `<tr><td>${fmtT(h.at)}</td><td>${esc(userById(h.by)?.name || '-')}</td><td class="num">${h.from} → ${h.to}</td><td>${h.fromCat && h.toCat && h.fromCat !== h.toCat ? `${CAT_NAME[h.fromCat].split(' · ')[0]} → ${CAT_NAME[h.toCat].split(' · ')[0]}` : '<span class="muted">ไม่เปลี่ยน</span>'}</td><td>${esc(h.reason)}</td></tr>`).join('');
  return `<div class="card" style="margin-top:12px"><h2>${esc(c.id)} · ${esc(c.title)}</h2>
    <p class="muted small" style="margin:4px 0 10px">สมาชิก ${esc(member(c.memberId).name)} · อนุมัติ ${c.approved} หน่วย</p>
    <form data-form="revoke" data-id="${c.id}" class="grid g-side" style="gap:10px">
      <div class="field"><label>หมวดคะแนน</label><div class="seg-group">${['CAT1', 'CAT2'].map(k => `<label class="seg-opt"><input type="radio" name="cat" value="${k}" ${c.category === k ? 'checked' : ''}> ${CAT_NAME[k].split(' · ')[0]}</label>`).join('')}</div></div>
      <div class="field"><label>หน่วยคะแนนใหม่ (0 = ยกเลิกทั้งหมด)</label><input type="number" name="pts" min="0" max="${c.approved}" step="0.5" required value="${c.approved}"></div>
      <div class="field"><label>เหตุผล</label><input type="text" name="reason" required placeholder="เช่น ตรวจพบเอกสารไม่ตรงกับหลักฐาน"></div>
      <div class="row" style="grid-column:1/-1"><button class="btn danger" type="submit">บันทึกการปรับคะแนน</button></div>
    </form>
    ${hist ? `<h3 style="margin:14px 0 6px">ประวัติการแก้ไข</h3><table><thead><tr><th>วันที่</th><th>ผู้แก้ไข</th><th class="num">หน่วย เดิม → ใหม่</th><th>หมวด</th><th>เหตุผล</th></tr></thead><tbody>${hist}</tbody></table>` : ''}</div>`;
}
FORMS.revoke = (f) => {
  const c = S.claims.find(x => x.id === f.dataset.id);
  const pts = +f.pts.value;
  if (pts < 0 || pts > c.approved) return toast('หน่วยใหม่ต้องอยู่ระหว่าง 0 ถึงค่าเดิม');
  revokeClaim(c.id, pts, f.reason.value.trim(), U.uid, f.cat.value);
  toast('บันทึกการปรับคะแนนแล้ว'); render();
};
CMDS.openRevoke = (id) => { U.open = U.open === id ? null : id; render(); };

/* ---------- ตัวกรองมาตรฐาน: รหัส · ชื่อสมาชิก · ชื่อกิจกรรม · ผู้รับผิดชอบ · สถานะ (ใช้ร่วมกันทุกหน้ารายการ) ---------- */
function flState(scope) { U.fl = U.fl || {}; U.fl[scope] = U.fl[scope] || { code: '', member: '', title: '', rev: '', status: '' }; return U.fl[scope]; }
/** แถบตัวกรอง: statusLabels = ป้ายสถานะของหน้านั้น (ไม่ส่งมาก็ไม่มีตัวกรองสถานะ) */
function flBar(scope, statusLabels, memberLabel = 'ชื่อสมาชิก') {
  const F = flState(scope);
  if (F.status && (!statusLabels || !(F.status in statusLabels))) F.status = '';
  const revOpts = reviewers().map(u => `<option value="${u.id}" ${F.rev === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('');
  const stOpts = statusLabels ? `<option value="">ทั้งหมด</option>${Object.keys(statusLabels).map(k => `<option value="${k}" ${F.status === k ? 'selected' : ''}>${esc(statusLabels[k])}</option>`).join('')}` : '';
  const txt = (k, label, ph) => `<div class="field"><label>${label}</label><input type="text" data-fl="${scope}:${k}" value="${esc(F[k])}" placeholder="${ph || ''}"></div>`;
  return `<div class="card" style="margin-bottom:12px"><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
    ${txt('code', 'รหัส', 'เช่น A-001, 1.1.3')}${txt('member', memberLabel)}${txt('title', 'ชื่อกิจกรรม')}
    <div class="field"><label>ผู้รับผิดชอบ</label><select data-fl="${scope}:rev"><option value="">ทั้งหมด</option>${revOpts}</select></div>
    ${statusLabels ? `<div class="field"><label>สถานะ</label><select data-fl="${scope}:status">${stOpts}</select></div>` : ''}
  </div></div>`;
}
/** rows: [{ item, code, member, title, rev, status }] คืนค่าเฉพาะ item ที่ผ่านตัวกรอง */
function flApply(scope, rows) {
  const F = flState(scope), low = (v) => (v || '').trim().toLowerCase();
  const fc = low(F.code), fm = low(F.member), ft = low(F.title);
  return rows.filter(r => (!fc || String(r.code).toLowerCase().includes(fc)) && (!fm || String(r.member).toLowerCase().includes(fm))
    && (!ft || String(r.title).toLowerCase().includes(ft)) && (!F.rev || r.rev === F.rev) && (!F.status || r.status === F.status)).map(r => r.item);
}
function flOnChange(e) {
  const el = e.target;
  if (!el.dataset || !el.dataset.fl) return;
  if (e.type === 'change' && el.tagName !== 'SELECT' && el.type !== 'date') return;   // ช่องข้อความอัปเดตตอนพิมพ์แล้ว
  const [scope, key] = el.dataset.fl.split(':');
  flState(scope)[key] = el.value;
  const pos = el.selectionStart, id = el.dataset.fl;
  render();
  if (el.tagName === 'INPUT') { const again = document.querySelector(`[data-fl="${id}"]`); if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (_) {} } }
}
document.addEventListener('input', flOnChange);
document.addEventListener('change', flOnChange);

/* ---------- งานที่ Assign แล้ว: ผู้ดูแลระบบดูรายละเอียดได้เหมือนผู้ตรวจที่รับงาน ---------- */
const ASSIGNED_TABS = [['CLAIM', 'รายกิจกรรม'], ['ACAD', 'นักวิชาการฯ'], ['ASSESS', 'ศตน.2'], ['COURSE', 'หลักสูตร']];
/** ป้ายสถานะตามแท็บ: กิจกรรมใช้สถานะของกิจกรรม ศตน.2 ใช้สถานะของ ศตน.2 หลักสูตรใช้สถานะของหลักสูตร */
const assignedStatusLabels = (tab) => tab === 'ASSESS' ? ASSESS_LABEL : tab === 'COURSE' ? COURSE_LABEL : CLAIM_LABEL;
function assignedRows(tab) {
  if (tab === 'ASSESS') return Object.keys(S.assess).filter(mid => S.assess[mid].assigneeId && member(mid)).map(mid => {
    const m = member(mid), a = S.assess[mid];
    return { code: m.licenseNo || m.memberNo, member: m.name, title: 'ขอประเมินหน่วยคะแนน (ศตน.2)', reviewerId: a.assigneeId,
      status: assessChip(a.status), statusKey: a.status, open: `data-cmd="openAssess" data-arg="${mid}"` };
  });
  if (tab === 'COURSE') return S.courses.filter(k => k.assigneeId).map(k => ({ code: k.id, member: orgById(k.orgId).name, title: k.title,
    reviewerId: k.assigneeId, status: courseChip(k.status), statusKey: k.status, open: `data-cmd="openCourse" data-arg="${k.id}"` }));
  const acad = tab === 'ACAD';
  return S.claims.filter(c => c.assigneeId && isAcademicItem(c.itemCode) === acad).map(c => ({ code: c.id + ' · ' + c.itemCode,
    member: member(c.memberId).name, title: c.title, reviewerId: c.assigneeId, status: claimChip(c.status), statusKey: c.status, open: `data-cmd="openClaimFrom" data-arg="${c.id}"` }));
}
function assignedFiltered(tab) {
  return flApply('aAssigned', assignedRows(tab).map(r => ({ item: r, code: r.code, member: r.member, title: r.title, rev: r.reviewerId, status: r.statusKey })));
}
function assignedBody() {
  const rows = assignedFiltered(U.vTab || 'CLAIM').map(r => `<tr class="rowlink" ${r.open}><td class="code">${esc(r.code)}</td><td>${esc(r.member)}</td>
    <td>${esc(r.title)}</td><td>${esc(userById(r.reviewerId)?.name || '-')}</td><td>${r.status}</td></tr>`).join('');
  return `<table><thead><tr><th>รหัส</th><th>สมาชิก / หน่วยงาน</th><th>กิจกรรม</th><th>ผู้รับผิดชอบ</th><th>สถานะ</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="5" class="muted">ไม่พบรายการที่ตรงกับตัวกรอง</td></tr>'}</tbody></table>`;
}
VIEWS.aAssigned = () => {
  const tab = ASSIGNED_TABS.some(t => t[0] === U.vTab) ? U.vTab : 'CLAIM';
  U.vTab = tab;
  return `<div class="page-head"><div><h1>งานที่ Assign แล้ว</h1><p>ดูรายละเอียดงานที่มอบหมายให้ผู้ตรวจแล้ว เหมือนผู้ตรวจผู้รับผิดชอบ · กรองได้ตามรหัส ชื่อสมาชิก ชื่อกิจกรรม ผู้รับผิดชอบ และสถานะ</p></div></div>
  <div class="tabs">${ASSIGNED_TABS.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-tab="v:${k}">${l} (${assignedRows(k).length})</button>`).join('')}</div>
  ${flBar('aAssigned', assignedStatusLabels(tab))}
  <div class="card"><div id="assignedBody" style="overflow:auto">${assignedBody()}</div></div>`;
};
