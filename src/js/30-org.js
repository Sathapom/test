/* =====================================================================
   หน้าจอ "หน่วยงาน" — ขอรับรองหลักสูตร (ตามแบบฟอร์ม), นำเข้าคะแนนสมาชิก,
   พิมพ์เอกสารวิทยากร/ผู้จัด, รายงาน CSV
   ===================================================================== */
const myCourses = () => S.courses.filter(k => k.orgId === currentOrg());
const courseStatusLabel = (k) => k.status === 'APPROVED' ? 'อนุมัติแล้ว' : COURSE_LABEL[k.status];
const scopeKey = (k) => (k.scope === 'INTL' ? 'intl_' : 'dom_');
/** ค่าสูงสุดของผู้จัดตามบทบาทและขอบเขต (ข้อ 2.14) */
function organizerMax(scope, role) {
  const key = (scope === 'INTL' ? 'intl_' : 'dom_') + (role === 'LEAD' ? 'lead' : 'committee');
  return ITEM('2.14').variants.find(v => v.key === key).points;
}
/** ค่าสูงสุดของวิทยากร (ข้อ 2.9: 1 ชม. ได้ 3 หน่วย ตามชั่วโมงหลักสูตร) */
const speakerMax = (hours) => RULES.quoteClaim({ itemCode: '2.9', variant: 'default', hours }).max;
/* การค้นสมาชิกของหน่วยงาน: ค้นที่เซิร์ฟเวอร์ด้วยเลขใบอนุญาตหรือเลขบัตรประชาชนเท่านั้น (ไม่มีรายชื่อสมาชิกทั้งหมดในเครื่อง) */
const ORG_FOUND = {};   // เลขที่ค้น → {id,name} | false (ไม่พบ)
const ORG_PENDING = {}; // เลขที่กำลังค้น → Promise
function lookupOrgMember(raw) {
  const key = String(raw || '').trim();
  if (!key) return Promise.resolve(null);
  if (!HAS_SERVER()) return Promise.resolve(findMemberAny(key)); // โหมดจำลอง: ค้นจากข้อมูลในเครื่อง
  if (ORG_PENDING[key]) return ORG_PENDING[key];
  const hit = ORG_FOUND[key];
  if (hit !== undefined && (!hit || member(hit.id))) return Promise.resolve(hit ? member(hit.id) : null);
  ORG_PENDING[key] = callServer('findMemberForOrg', [key]).then((res) => {
    delete ORG_PENDING[key];
    ORG_FOUND[key] = res || false;
    if (res && !S.members.some(m => m.id === res.id)) S.members.push({ id: res.id, name: res.name });
    return res ? member(res.id) : null;
  }, (e) => { delete ORG_PENDING[key]; delete ORG_FOUND[key]; return null; });
  ORG_PENDING[key].then(() => { if (U.view === 'oImportNew') render(); else if (document.getElementById('rosterPreview')) rosterPreview(); });
  return ORG_PENDING[key];
}
/** ค้นสมาชิกแบบซิงโครนัสสำหรับการแสดงผล: หน่วยงานใช้ผลที่ค้นไว้แล้ว (ถ้ายังไม่ค้นจะเริ่มค้นและแสดงใหม่เมื่อพบ) */
function findMemberAny(no) {
  if (U.role !== 'ORG' || !HAS_SERVER()) return memberByLicense(no) || S.members.find(m => m.citizenId === no) || null; // โหมดจำลองค้นในเครื่อง
  const key = String(no || '').trim();
  if (!key) return null;
  if (ORG_PENDING[key]) return null;
  const hit = ORG_FOUND[key];
  if (hit === undefined) { lookupOrgMember(key); return null; }
  return hit ? member(hit.id) : null;
}

VIEWS.oDash = () => {
  const list = myCourses();
  const cnt = (s) => list.filter(k => k.status === s).length;
  const imported = S.imports.filter(i => myCourses().some(k => k.id === i.courseId)).reduce((a, i) => a + i.count, 0);
  const unread = list.filter(k => k.unreadOrg).length;
  return `<div class="page-head"><div><h1>ภาพรวมหน่วยงาน</h1><p>${esc(orgById(currentOrg()).name)}</p></div>
    <button class="btn primary" data-go="oNew">+ ขอรับรองหลักสูตรใหม่</button></div>
  ${unread ? `<div class="notice warn" style="margin-bottom:12px"><span class="ic">!</span><div>มีหลักสูตรที่ผู้ตรวจขอเอกสารเพิ่มเติมหรือมีผลการพิจารณาใหม่ <b>${unread}</b> รายการ <a href="#" data-go="oCourses">ดูรายการ</a></div></div>` : ''}
  <div class="grid g4">
    <div class="card stat"><div class="n">${list.length}</div><div class="l">หลักสูตรทั้งหมด</div></div>
    <div class="card stat"><div class="n">${cnt('SUBMITTED')}</div><div class="l">รอพิจารณา</div></div>
    <div class="card stat"><div class="n">${cnt('NEED_INFO')}</div><div class="l">ขอเอกสารเพิ่มเติม</div></div>
    <div class="card stat"><div class="n">${imported}</div><div class="l">รายการนำเข้าคะแนนสมาชิก</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h2 style="margin-bottom:8px">ขั้นตอนการขอรับรอง</h2>
    <div class="steps" style="font-size:14.5px">
      <div class="step"><span class="dot done">1</span><div>กรอกหลักสูตร รายชื่อวิทยากรและผู้จัด พร้อมหน่วยคะแนนของแต่ละคน</div></div>
      <div class="step"><span class="dot">2</span><div>แนบเอกสารประกอบ เช่น กำหนดการ หนังสือเชิญ รายงานผลการดำเนินโครงการ</div></div>
      <div class="step"><span class="dot">3</span><div>ผู้ตรวจพิจารณา อาจขอเอกสารเพิ่มเติม (หน่วยงานต้องตอบกลับภายใน 14 วัน)</div></div>
      <div class="step"><span class="dot">4</span><div>เมื่ออนุมัติแล้ว พิมพ์เอกสารให้วิทยากรและผู้จัด แล้วนำเข้าคะแนนสมาชิกผู้เข้าร่วมในเมนู "นำเข้าคะแนนสมาชิก"</div></div>
    </div></div>`;
};

VIEWS.oCourses = () => {
  const F = U.tab, list0 = myCourses();
  const g = { ALL: () => true, WAIT: k => k.status === 'SUBMITTED', NEED: k => k.status === 'NEED_INFO', OK: k => k.status === 'APPROVED', NO: k => k.status === 'REJECTED' };
  const list = list0.filter(g[F]).sort((a, b) => (b.unreadOrg - a.unreadOrg) || (b.createdAt - a.createdAt));
  const imported = S.imports.filter(i => list0.some(k => k.id === i.courseId)).length;
  return `<div class="page-head"><div><h1>กิจกรรมของหน่วยงาน</h1><p>สถานะและประวัติความเห็นจากผู้ตรวจ</p></div>
    <button class="btn primary" data-go="oNew">+ ขอรับรองกิจกรรม</button></div>
  <div class="grid g4" style="margin-bottom:14px">
    <div class="card stat"><div class="n">${list0.filter(g.WAIT).length}</div><div class="l">รอสภาฯ พิจารณา</div></div>
    <div class="card stat"><div class="n">${list0.filter(g.NEED).length}</div><div class="l">ขอเอกสารเพิ่มเติม</div></div>
    <div class="card stat"><div class="n">${list0.filter(g.OK).length}</div><div class="l">อนุมัติแล้ว</div></div>
    <div class="card stat"><div class="n">${imported}</div><div class="l">นำเข้าคะแนนแล้ว</div></div>
  </div>
  ${tabsHtml([['ALL', 'ทั้งหมด', list0.length], ['WAIT', 'รอพิจารณา', list0.filter(g.WAIT).length], ['NEED', 'ขอเอกสารเพิ่มเติม', list0.filter(g.NEED).length], ['OK', 'อนุมัติแล้ว', list0.filter(g.OK).length], ['NO', 'ไม่อนุมัติ', list0.filter(g.NO).length]], F, 'q')}
  ${list.length ? list.map(k => `<div class="item ${U.open === k.id ? 'open' : ''}" data-open="${k.id}">
    <div class="top"><div><b>${k.unreadOrg ? '<span class="new">ใหม่</span> ' : ''}${esc(k.title)}</b>
      <div class="meta">${k.id} · ${fmt(k.startDate)}${k.startDate.getTime() !== k.endDate.getTime() ? ' – ' + fmt(k.endDate) : ''} · ${DELIVERY_LABEL[k.delivery || 'ONSITE']} · หมวด ${k.cat || 1} · ${k.hours} ชม. · วิทยากร ${k.speakers.length} ราย · ผู้จัด ${k.organizers.length} ราย</div></div>
      <div>${courseChip(k.status)}</div></div>
    ${courseSegs(k)}
    ${k.status === 'NEED_INFO' ? `<div class="meta" style="color:var(--st-need-fg);font-weight:600">${esc(k.comments.filter(c => c.by === 'reviewer').at(-1)?.text || '')}</div>` : ''}
    ${U.open === k.id ? courseDetailOrg(k) : ''}</div>`).join('') : empty('ไม่มีหลักสูตรในหมวดนี้')}`;
};
/** แถบความคืบหน้า 4 ช่วง: ยื่นขอรับรอง · สภาฯ อนุมัติ · นำเข้ารายชื่อ · เสร็จสิ้น (คำนวณจากสถานะที่มีอยู่) */
function courseSegs(k) {
  const imported = S.imports.some(i => i.courseId === k.id);
  const st = [
    ['ยื่นขอรับรอง', k.status === 'REJECTED' ? 'no' : 'ok'],
    ['สภาฯ อนุมัติ', k.status === 'APPROVED' ? 'ok' : k.status === 'NEED_INFO' ? 'warn' : k.status === 'SUBMITTED' ? 'now' : k.status === 'REJECTED' ? 'no' : ''],
    ['นำเข้ารายชื่อ', imported ? 'ok' : k.status === 'APPROVED' ? 'now' : ''],
    ['เสร็จสิ้น', imported ? 'ok' : ''],
  ];
  return `<div class="segs">${st.map(([, c]) => `<i class="seg ${c}"></i>`).join('')}</div>
    <div class="seg-l">${st.map(([l]) => `<span>${l}</span>`).join('')}</div>`;
}
function courseDetailOrg(k) {
  k.unreadOrg = false;
  const sp = k.speakers.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td class="code">${esc(s.licenseNo)}</td><td class="num">${s.cat1 || 0}</td><td class="num">${s.cat2 || 0}</td><td>${memberByLicense(s.licenseNo) ? '<span class="st ok">พบ</span>' : '<span class="st no">ไม่พบ</span>'}</td></tr>`).join('');
  const og = k.organizers.map((o, i) => `<tr><td>${i + 1}</td><td>${esc(o.name)}</td><td class="code">${esc(o.licenseNo)}</td><td>${o.role === 'LEAD' ? 'ผู้รับผิดชอบหลัก' : 'คณะกรรมการ'}</td><td class="num">${o.cat1 || 0}</td><td class="num">${o.cat2 || 0}</td></tr>`).join('');
  const reply = k.status === 'NEED_INFO' ? `<form class="card" data-form="courseReply" data-id="${k.id}" style="background:var(--bg)">
    <div class="field" style="margin-bottom:8px"><label>ตอบกลับผู้ตรวจ</label><textarea name="msg" required placeholder="ระบุเอกสารที่แนบเพิ่มเติม"></textarea></div>
    <button class="btn primary" type="submit">ส่งการตอบกลับ</button></form>` : '';
  const approved = k.status === 'APPROVED'
    ? `<div class="notice ok"><span class="ic">✓</span><div>อนุมัติเมื่อ ${fmt(k.approvedAt)}</div></div>
       <div class="row" style="margin:8px 0"><button class="btn" data-cmd="printCourse" data-arg="${k.id}">🖨 พิมพ์เอกสารวิทยากรและผู้จัด</button>
       <button class="btn primary" data-go="oImports">นำเข้าคะแนนสมาชิก</button></div>` : '';
  const impList = S.imports.filter(i => i.courseId === k.id);
  return `<div class="detail">${approved}
    <h3 style="margin-bottom:6px">วิทยากร (${k.speakers.length} ราย)</h3>
    <table><thead><tr><th>ลำดับ</th><th>ชื่อ-นามสกุล</th><th>เลขที่ใบอนุญาต</th><th class="num">หน่วยคะแนนสังคมสงเคราะห์</th><th class="num">หน่วยคะแนนความรู้ทั่วไป</th><th>ตรวจในระบบ</th></tr></thead>
      <tbody>${sp || '<tr><td colspan="6" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table>
    <h3 style="margin:10px 0 6px">ผู้จัด (${k.organizers.length} ราย)</h3>
    <table><thead><tr><th>ลำดับ</th><th>ชื่อ-นามสกุล</th><th>เลขที่ใบอนุญาต</th><th>บทบาท</th><th class="num">สังคมสงเคราะห์</th><th class="num">ความรู้ทั่วไป</th></tr></thead>
      <tbody>${og || '<tr><td colspan="6" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table>
    <div class="two" style="margin-top:10px"><div><h3 style="margin-bottom:6px">เอกสารแนบ</h3>${attach(k.docs)}</div>
      <div><h3 style="margin-bottom:6px">การนำเข้าคะแนนสมาชิก</h3>${impList.length ? impList.map(i => `<div class="meta">${esc(i.id)} · ${i.count} ราย · ${i.status === 'FINISHED' ? 'เสร็จสิ้น' : 'ร่าง'}</div>`).join('') : '<div class="muted small">ยังไม่มีการนำเข้า</div>'}</div></div>
    <div style="margin-top:10px"><h3 style="margin-bottom:6px">ความเห็นจากผู้ตรวจ</h3>${chatHtml(k.comments, 'org')}</div>
    ${reply}
    <div><h3 style="margin-bottom:6px">ประวัติ</h3>${timeline(k.events)}</div></div>`;
}
FORMS.courseReply = (f) => {
  const k = S.courses.find(x => x.id === f.dataset.id);
  k.comments.push({ by: 'org', userId: U.uid, at: new Date(S.today), text: f.msg.value });
  k.status = 'SUBMITTED'; k.events.push({ at: new Date(S.today), t: 'หน่วยงานตอบกลับ' });
  const asg = userById(k.assigneeId);
  if (asg) mailUser(asg, 'หน่วยงานตอบกลับเอกสาร · ' + k.id, f.msg.value);
  else reviewersNotice('หน่วยงานตอบกลับเอกสาร · ' + k.id, f.msg.value, 'ตอบกลับ');
  toast('ส่งการตอบกลับแล้ว'); render();
};

/* ---------- ฟอร์มขอรับรองหลักสูตร (ตามแบบฟอร์มของสภาฯ) ---------- */
/** กลุ่มเอกสารประกอบ 3 กลุ่มตาม mockup: [คีย์ slot, ชื่อกลุ่ม, คำแนะนำ] */
const COURSE_DOC_GROUPS = [
  ['dtl', 'รายละเอียดกิจกรรม', 'โครงการ วัตถุประสงค์ กลุ่มเป้าหมาย'],
  ['sch', 'กำหนดการ', 'ระบุช่วงเวลาและวิทยากรแต่ละช่วง'],
  ['oth', 'เอกสารอื่น ๆ', 'เช่น หนังสือเชิญ ประชาสัมพันธ์'],
];
/** รวมไฟล์ที่แนบในทุกกลุ่ม คืนรายการ { name, url, id, group } */
function collectCourseDocs() {
  return COURSE_DOC_GROUPS.flatMap(([gk]) => (U.ev[gk] || []).map(x => ({ ...x, group: gk })));
}
const COURSE_DOCS_EMPTY = () => !collectCourseDocs().length;
/** ไฟล์ CV ของวิทยากร/ผู้จัด เก็บใน docs กลุ่ม 'cv' พร้อมชื่อเจ้าของ (เหมือนเอกสารอื่น) */
const cvDocsOf = (f) => Object.keys(U.ev).flatMap(k => {
  const m = k.match(/^cv(sp|og)_(\d+)$/); if (!m) return [];
  const owner = ((f[`${m[1]}_name_${m[2]}`] || {}).value || '').trim();
  return (U.ev[k] || []).map(x => ({ name: x.name, url: x.url, id: x.id, group: 'cv', owner }));
});
/** เอกสาร CV ที่แนบไว้แล้วของคนนั้น (ใช้แสดงในแถววิทยากร/ผู้จัด) */
const cvDocsFor = (v, name) => (v.docs || []).filter(d => d.group === 'cv' && d.owner === name);
const COURSE_ITEM_OPTS = (sel = '') => RULES.CATALOG.flatMap(i => i.variants.map(v =>
  `<option value="${i.code}|${v.key}" ${sel === i.code + '|' + v.key ? 'selected' : ''}>${esc(i.code + ' · ' + i.name.slice(0, 60))} — ${esc(v.label)}</option>`)).join('');
/** ช่องแนบประวัติ (CV) ของวิทยากรหรือผู้จัด: ไม่บังคับ */
const cvCell = (kind, i, v = {}) => `<input type="file" data-slot="cv${kind}_${i}" accept=".pdf,.jpg,.jpeg,.png" title="ประวัติ (ไม่บังคับ)">
  <div class="thumbs" id="thumb-cv${kind}_${i}">${(v.cvDocs || []).map(x => `<span class="chip">${esc(x.name)} (แนบไว้แล้ว)</span>`).join('')}</div>`;
const spRowHtml = (i, v = {}) => `<tr id="sp-row-${i}"><td>${i + 1}</td>
  <td><input name="sp_name_${i}" value="${esc(v.name || '')}" placeholder="ชื่อ-นามสกุล"></td><td><input name="sp_lic_${i}" value="${esc(v.licenseNo || '')}" placeholder="ส.xx-xxxxx"></td>
  <td><input type="number" min="0" step="0.5" name="sp_c1_${i}" value="${v.cat1 ?? 0}"></td><td><input type="number" min="0" step="0.5" name="sp_c2_${i}" value="${v.cat2 ?? 0}"></td>
  <td>${cvCell('sp', i, v)}</td>
  <td><button type="button" class="btn sm" data-cmd="delRow" data-arg="sp|${i}">ลบ</button></td></tr>`;
const ogRowHtml = (i, v = {}) => `<tr id="og-row-${i}"><td>${i + 1}</td>
  <td><input name="og_name_${i}" value="${esc(v.name || '')}" placeholder="ชื่อ-นามสกุล"></td><td><input name="og_lic_${i}" value="${esc(v.licenseNo || '')}" placeholder="ส.xx-xxxxx"></td>
  <td><select name="og_role_${i}"><option value="LEAD" ${v.role === 'LEAD' ? 'selected' : ''}>ผู้รับผิดชอบหลัก</option><option value="COMMITTEE" ${v.role !== 'LEAD' ? 'selected' : ''}>คณะกรรมการ</option></select></td>
  <td><input type="number" min="0" step="0.5" name="og_c1_${i}" value="${v.cat1 ?? 0}"></td><td><input type="number" min="0" step="0.5" name="og_c2_${i}" value="${v.cat2 ?? 0}"></td>
  <td>${cvCell('og', i, v)}</td>
  <td><button type="button" class="btn sm" data-cmd="delRow" data-arg="og|${i}">ลบ</button></td></tr>`;
/** แถวถัดไปของตาราง (ดัชนีไม่ซ้ำแม้ลบแล้ว) */
const nextRowIdx = (tb) => { const i = +tb.dataset.next || 0; tb.dataset.next = i + 1; return i; };
CMDS.addRow = (kind) => {
  const tb = document.getElementById(kind === 'sp' ? 'spBody' : 'ogBody');
  if (!tb) return;
  const i = nextRowIdx(tb);
  tb.insertAdjacentHTML('beforeend', kind === 'sp' ? spRowHtml(i) : ogRowHtml(i));
  rosterPreview();
};
CMDS.delRow = (arg) => {
  const [kind, i] = arg.split('|');
  delete U.ev[`cv${kind}_${i}`];
  document.getElementById(kind + '-row-' + i)?.remove();
  rosterPreview();
};
const COURSE_FORM_TITLE = (k) => k ? 'แก้ไขข้อมูลหลักสูตร (ผู้ตรวจ)' : 'ขอรับรองหลักสูตรใหม่';
/** ฟอร์มหลักสูตร ใช้ทั้งหน่วยงานยื่นใหม่ และผู้ตรวจแก้ไข (ส่ง k เพื่อเติมค่าเดิม) */
function courseFormHtml(k) {
  const v = k || {};
  const dStr = (d) => d ? new Date(d).toISOString().slice(0, 10) : '';
  const sp = (v.speakers || []).map((x, i) => spRowHtml(i, { ...x, cvDocs: cvDocsFor(v, x.name) })).join('');
  const og = (v.organizers || []).map((x, i) => ogRowHtml(i, { ...x, cvDocs: cvDocsFor(v, x.name) })).join('');
  const docs = (gk) => (v.docs || []).filter(d => (d.group || 'oth') === gk).map(d => `<div class="meta">📎 ${esc(d.name)} (แนบไว้แล้ว)</div>`).join('');
  return `<form class="card" data-form="${k ? 'editCourse' : 'newCourse'}" ${k ? `data-id="${k.id}"` : ''} id="courseForm">
      <h3 class="sec-h">1 · ข้อมูลกิจกรรม</h3>
      <div class="field"><label>การจัด</label><div class="seg-group">${['ONSITE', 'ONLINE', 'HYBRID'].map(d => `<label class="seg-opt"><input type="radio" name="delivery" value="${d}" ${(v.delivery || 'ONSITE') === d ? 'checked' : ''}> ${DELIVERY_LABEL[d]}</label>`).join('')}</div></div>
      <div class="field"><label>หมวดของกิจกรรม</label><div class="seg-group">${[[1, 'หมวด 1 · สังคมสงเคราะห์'], [2, 'หมวด 2 · ความรู้ทั่วไป']].map(([c, l]) => `<label class="seg-opt"><input type="radio" name="cat" value="${c}" ${(v.cat || 1) === c ? 'checked' : ''}> ${l}</label>`).join('')}</div></div>
      <div class="field"><label>ชื่อหลักสูตร / กิจกรรม</label><input type="text" name="title" required value="${esc(v.title || '')}" placeholder="เช่น อบรมการคุ้มครองเด็ก รุ่นที่ 13"></div>
      <div class="two">
        <div class="field"><label>วันที่เริ่มจัดกิจกรรม</label><input type="date" name="startDate" required value="${dStr(v.startDate)}"></div>
        <div class="field"><label>ถึงวันที่</label><input type="date" name="endDate" required value="${dStr(v.endDate || v.startDate)}"></div>
      </div>
      <div class="two">
        <div class="field"><label>จำนวนชั่วโมงรวม</label><input type="number" name="hours" min="1" step="0.5" value="${v.hours ?? 6}" required><span class="hint">นับเฉพาะชั่วโมงการเรียนรู้ ไม่นับพิธีเปิดที่ไม่มีการบรรยายหรือเสวนา ช่วงเบรค พักเที่ยง และกิจกรรมนันทนาการ</span></div>
        <div class="field"><label>ขอบเขตโครงการ (ข้อ 2.14)</label><select name="scope"><option value="DOM" ${v.scope !== 'INTL' ? 'selected' : ''}>ในประเทศ</option><option value="INTL" ${v.scope === 'INTL' ? 'selected' : ''}>ระหว่างประเทศ</option></select></div>
      </div>
      <div class="field"><label>ชนิดกิจกรรมของหลักสูตร (ใช้นำเข้าคะแนนผู้เข้าร่วม)</label><select name="itemVariant">${COURSE_ITEM_OPTS(v.itemCode ? v.itemCode + '|' + (v.variant || 'standard') : '')}</select></div>
      <div class="field"><label>อีเมลผู้ประสานงาน</label><input type="email" name="coordEmail" required value="${esc(v.coordEmail || '')}" placeholder="name@example.com"></div>

      <h3 class="sec-h">2 · รายชื่อวิทยากร <span class="muted small">(ข้อ 2.9 · 3 หน่วยต่อชั่วโมง เพดานตามชั่วโมงหลักสูตร)</span></h3>
      <div class="tablewrap"><table class="rowtbl"><thead><tr><th>ลำดับ</th><th>ชื่อ-นามสกุล</th><th>เลขที่ใบอนุญาต</th><th class="num">สังคมสงเคราะห์</th><th class="num">ความรู้ทั่วไป</th><th>ประวัติ (ไม่บังคับ)</th><th></th></tr></thead>
        <tbody id="spBody" data-next="${(v.speakers || []).length}">${sp}</tbody></table></div>
      <button type="button" class="btn sm" style="margin-top:6px" data-cmd="addRow" data-arg="sp">+ เพิ่มวิทยากร</button>

      <h3 class="sec-h">3 · รายชื่อผู้จัด <span class="muted small">(ข้อ 2.14 · ผู้รับผิดชอบหลัก 5 หรือ 8 · คณะกรรมการ 3 หรือ 5 หน่วยต่อโครงการ ตามขอบเขต)</span></h3>
      <div class="tablewrap"><table class="rowtbl"><thead><tr><th>ลำดับ</th><th>ชื่อ-นามสกุล</th><th>เลขที่ใบอนุญาต</th><th>บทบาท</th><th class="num">สังคมสงเคราะห์</th><th class="num">ความรู้ทั่วไป</th><th>ประวัติ (ไม่บังคับ)</th><th></th></tr></thead>
        <tbody id="ogBody" data-next="${(v.organizers || []).length}">${og}</tbody></table></div>
      <button type="button" class="btn sm" style="margin-top:6px" data-cmd="addRow" data-arg="og">+ เพิ่มผู้จัด</button>

      <h3 class="sec-h">4 · เอกสารประกอบ</h3>
      <div class="meta" style="margin-bottom:8px">แนบได้หลายไฟล์ต่อกลุ่ม · PDF / JPG / PNG ไม่เกิน 5 MB ต่อไฟล์</div>
      ${COURSE_DOC_GROUPS.map(([gk, gl, gh]) => `<div class="field"><div class="meta" style="margin-bottom:4px">${esc(gh)}</div>
        ${docs(gk)}<div id="evCourse-${gk}">${slotHtml(gk, gl)}</div></div>`).join('')}
      <div class="notice warn" style="margin-bottom:12px"><span class="ic">!</span><div>รายการที่ไม่พบเลขใบอนุญาตจะไม่ถูกนำเข้า และระบบจะแจ้งกลับให้ทราบ</div></div>
      <div class="row"><button class="btn primary" type="submit">${k ? 'บันทึกการแก้ไข' : 'ส่งขอรับรองหลักสูตร'}</button><button class="btn ghost" type="button" data-go="${k ? 'rCourses' : 'oCourses'}">ยกเลิก</button></div>
    </form>`;
}
VIEWS.oNew = () => `
  <div class="page-head"><div><h1>ขอรับรองกิจกรรม</h1><p>กรอกตามแบบฟอร์ม กดเพิ่มวิทยากรหรือผู้จัดได้ตามจำนวนที่ต้องการ ระบบตรวจเลขใบอนุญาตและเพดานคะแนนทันทีที่กรอก</p></div></div>
  <div class="grid g-side">${courseFormHtml(null)}
    <div class="grid" style="align-content:start"><div id="scoreSum"><div class="card muted small" style="margin-bottom:14px">กรอกชั่วโมงและข้อเพื่อดูหน่วยคะแนนของผู้เข้าร่วม</div></div><div class="card"><h3>ตรวจรายชื่อและเพดาน</h3><div id="rosterPreview" class="muted small" style="margin-top:6px">กรอกรายชื่อเพื่อดูผลการตรวจ</div></div></div>
  </div>`;
/** เคลียร์ไฟล์แนบของฟอร์มหลักสูตรหลังส่งสำเร็จ */
const resetCourseEv = () => { Object.keys(U.ev).filter(k => COURSE_DOC_GROUPS.some(([g]) => g === k) || k.startsWith('cv')).forEach(k => { U.ev[k] = []; }); };
/** อ่านแถววิทยากรและผู้จัดจากฟอร์ม (เฉพาะแถวที่ยังอยู่ในตาราง) */
function readCourseRows(f) {
  const num = (v) => Math.max(0, +v || 0);
  const speakers = [], organizers = [];
  const idx = (prefix) => [...f.querySelectorAll(`[name^="${prefix}_name_"]`)].map(e => e.name.slice(prefix.length + 6));
  idx('sp').forEach(i => {
    const n = f[`sp_name_${i}`].value.trim(), l = f[`sp_lic_${i}`].value.trim();
    if (n || l) speakers.push({ name: n, licenseNo: l, cat1: num(f[`sp_c1_${i}`].value), cat2: num(f[`sp_c2_${i}`].value) });
  });
  idx('og').forEach(i => {
    const on = f[`og_name_${i}`].value.trim(), ol = f[`og_lic_${i}`].value.trim();
    if (on || ol) organizers.push({ name: on, licenseNo: ol, role: f[`og_role_${i}`].value, cat1: num(f[`og_c1_${i}`].value), cat2: num(f[`og_c2_${i}`].value) });
  });
  return { speakers, organizers };
}
/** ตรวจกฎเพดานของแต่ละแถว คืนรายการข้อผิดพลาด */
function checkCourseRows(f, rows) {
  const hours = +f.hours.value || 0, scope = f.scope.value;
  const errs = [];
  const spMax = speakerMax(hours);
  rows.speakers.forEach(s => { if (s.cat1 + s.cat2 > spMax) errs.push(`วิทยากร ${s.name || s.licenseNo}: รวมเกิน ${spMax} หน่วย (ตามชั่วโมงหลักสูตร)`); });
  rows.organizers.forEach(o => {
    const max = organizerMax(scope, o.role);
    if (o.cat1 + o.cat2 > max) errs.push(`ผู้จัด ${o.name || o.licenseNo}: รวมเกิน ${max} หน่วย (${o.role === 'LEAD' ? 'ผู้รับผิดชอบหลัก' : 'คณะกรรมการ'})`);
  });
  return errs;
}
function rosterPreview() {
  const f = document.getElementById('courseForm'); if (!f || !document.getElementById('rosterPreview')) return; const sumEl = document.getElementById('scoreSum'); if (sumEl) sumEl.innerHTML = scoreSummary(f);
  const rows = readCourseRows(f), errs = checkCourseRows(f, rows);
  const line = (no, label, pts) => {
    const m = findMemberAny(no);
    const searching = U.role === 'ORG' && !m && ORG_PENDING[String(no || '').trim()];
    return `<tr><td>${esc(label)}</td><td class="code">${esc(no)}</td><td>${m ? '<span class="st ok">พบ · ' + esc(m.name) + '</span>' : searching ? '<span class="muted">กำลังค้นหา…</span>' : '<span class="st no">ไม่พบ</span>'}</td><td class="num">${esc(pts)}</td></tr>`;
  };
  const miss = [...rows.speakers, ...rows.organizers].filter(r => !findMemberAny(r.licenseNo)).length;
  document.getElementById('rosterPreview').innerHTML = `
    ${errs.length ? errs.map(e => `<div class="notice bad" style="margin-bottom:6px"><span class="ic">✕</span><div>${esc(e)}</div></div>`).join('') : ''}
    <div class="notice ${miss ? 'warn' : 'ok'}" style="margin-bottom:8px"><span class="ic">${miss ? '!' : '✓'}</span><div>${miss ? `มี ${miss} รายการที่ไม่พบเลขใบอนุญาต` : 'รายชื่อทั้งหมดตรงกับระบบ'}</div></div>
    <table><thead><tr><th>บทบาท</th><th>เลขใบอนุญาต</th><th>สถานะ</th><th class="num">หน่วย</th></tr></thead>
    <tbody>${rows.speakers.map(s => line(s.licenseNo, 'วิทยากร', `${s.cat1 + s.cat2}`)).join('')}${rows.organizers.map(o => line(o.licenseNo, o.role === 'LEAD' ? 'ผู้จัดหลัก' : 'ผู้จัด', `${o.cat1 + o.cat2}`)).join('') || ''}
    </tbody></table>`;
}
document.addEventListener('input', (e) => { if (e.target.closest && e.target.closest('#courseForm')) rosterPreview(); });
document.addEventListener('change', (e) => { if (e.target.closest && e.target.closest('#courseForm')) rosterPreview(); });
FORMS.newCourse = (f) => {
  const rows = readCourseRows(f);
  if (!rows.speakers.length && !rows.organizers.length) return toast('กรุณาระบุวิทยากรหรือผู้จัดอย่างน้อย 1 ราย');
  const errs = checkCourseRows(f, rows);
  if (errs.length) return toast(errs[0]);
  const [itemCode, variant] = f.itemVariant.value.split('|');
  if (COURSE_DOCS_EMPTY()) return toast('กรุณาแนบเอกสารประกอบอย่างน้อย 1 ไฟล์');
  if (anyEvPending()) return toast('รอให้การอัปโหลดเอกสารเสร็จก่อน');
  const k = orgSubmitCourse(currentOrg(), { title: f.title.value.trim(), startDate: new Date(f.startDate.value + 'T00:00'), endDate: new Date(f.endDate.value + 'T00:00'),
    hours: +f.hours.value, scope: f.scope.value, cat: +f.cat.value, itemCode, variant, delivery: f.delivery.value, coordEmail: f.coordEmail.value.trim(),
    speakers: rows.speakers, organizers: rows.organizers, docs: [...collectCourseDocs(), ...cvDocsOf(f)] }, U.uid);
  resetCourseEv();
  openModal(`<h2>ส่งขอรับรองหลักสูตรแล้ว · ${k.id}</h2><p style="margin-top:8px">ระบบแจ้งผู้ตรวจทางอีเมลแล้ว เมื่อมีการขอเอกสารเพิ่มเติม ระบบจะส่งอีเมลแจ้งผู้ประสานงาน ${esc(k.coordEmail)} ทันที</p>
    <div class="acts"><button class="btn ghost" data-cmd="close">ปิด</button><button class="btn primary" onclick="closeModal();go('oCourses')">ไปดูรายการหลักสูตร</button></div>`);
  render();
};

/** ผู้ตรวจแก้ไขข้อมูลหลักสูตร (บันทึกประวัติการแก้ไขไว้) */
VIEWS.rCourseEdit = () => {
  const k = S.courses.find(x => x.id === U.arg);
  if (!k) return empty('ไม่พบหลักสูตร');
  return `<div class="page-head"><div><h1>แก้ไขหลักสูตร · ${esc(k.id)}</h1><p>ผู้ตรวจปรับข้อมูลที่หน่วยงานยื่นมาได้ ระบบบันทึกประวัติการแก้ไข</p></div></div>
  <div class="grid g-side">${courseFormHtml(k)}<div class="card" style="align-self:start"><h3>ตรวจรายชื่อและเพดาน</h3><div id="rosterPreview" class="muted small" style="margin-top:6px">กำลังตรวจ…</div></div></div>`;
};
FORMS.editCourse = (f) => {
  const k = S.courses.find(x => x.id === f.dataset.id);
  const rows = readCourseRows(f);
  const errs = checkCourseRows(f, rows);
  if (errs.length) return toast(errs[0]);
  const [itemCode, variant] = f.itemVariant.value.split('|');
  const before = k.title;
  Object.assign(k, { title: f.title.value.trim(), startDate: new Date(f.startDate.value + 'T00:00'), endDate: new Date(f.endDate.value + 'T00:00'),
    hours: +f.hours.value, scope: f.scope.value, cat: +f.cat.value, itemCode, variant, coordEmail: f.coordEmail.value.trim(), speakers: rows.speakers, organizers: rows.organizers });
  const addDocs = [...collectCourseDocs(), ...cvDocsOf(f)];
  if (addDocs.length) k.docs = k.docs.concat(addDocs);
  resetCourseEv();
  k.events.push({ at: new Date(S.today), t: 'ผู้ตรวจแก้ไขข้อมูลหลักสูตร', by: U.uid });
  k.editLog = (k.editLog || []).concat([{ at: new Date(S.today), by: U.uid, note: before === k.title ? 'แก้ไขรายชื่อหรือข้อมูลอื่น' : 'แก้ไขชื่อหลักสูตร' }]);
  toast('บันทึกการแก้ไขแล้ว'); go('rCourse', k.id);
};

/* ---------- นำเข้าคะแนนสมาชิก (ตามคู่มือหน่วยงาน V1.7) ---------- */
/* นำเข้าคะแนน · v13 · ตามต้นแบบ: การ์ดกิจกรรมที่อนุมัติ + แถบความคืบหน้า + ปุ่มนำเข้า/พิมพ์ผลพิจารณา */
VIEWS.oImports = () => {
  const mine = S.imports.filter(i => i.orgId === currentOrg());
  const approved = myCourses().filter(k => k.status === 'APPROVED');
  const importedIds = new Set(mine.map(i => i.courseId));
  const waitN = approved.filter(k => !importedIds.has(k.id)).length;
  const people = mine.reduce((a, i) => a + i.count, 0);
  const cards = approved.length ? approved.map(k => {
    const done = importedIds.has(k.id);
    const cls = ['ok', 'ok', done ? 'ok' : 'now', done ? 'ok' : ''];
    return `<div class="item"><div class="top"><div><b>${esc(k.title)}</b>
        <div class="meta">${k.id} · ${fmt(k.startDate)} · ${DELIVERY_LABEL[k.delivery || 'ONSITE']} · ${k.hours} ชม.</div></div>
        <div>${done ? '<span class="chip">นำเข้าแล้ว</span>' : '<span class="chip">รอนำเข้ารายชื่อ</span>'}</div></div>
      <div class="segs">${cls.map(c => `<i class="seg ${c}"></i>`).join('')}</div>
      <div class="seg-l"><span>ยื่นขอรับรอง</span><span>สภาฯ อนุมัติ</span><span>นำเข้ารายชื่อ</span><span>เสร็จสิ้น</span></div>
      <div class="row" style="margin-top:10px">${done ? '' : `<button class="btn primary" data-cmd="impFor" data-arg="${k.id}">นำเข้ารายชื่อผู้เข้าร่วม</button>`}
        <button class="btn" data-cmd="printCourse" data-arg="${k.id}">พิมพ์/บันทึกผลพิจารณาคะแนนวิทยากรและผู้จัด</button></div></div>`;
  }).join('') : empty('ยังไม่มีหลักสูตรที่อนุมัติแล้ว');
  const hist = mine.length ? `<table><thead><tr><th>รหัสการนำเข้า</th><th>กิจกรรม</th><th class="num">จำนวนราย</th><th>สถานะ</th><th>วันที่</th></tr></thead><tbody>
    ${mine.map(i => `<tr class="rowlink" data-cmd="openImport" data-arg="${i.id}"><td class="code">${esc(i.id)}</td><td>${esc((S.courses.find(k => k.id === i.courseId) || {}).title || '-')}</td><td class="num">${i.count}</td><td><span class="st ok">เสร็จสิ้น</span></td><td>${fmt(i.createdAt)}</td></tr>`).join('')}
    </tbody></table>${U.open && mine.some(i => i.id === U.open) ? importDetail(mine.find(i => i.id === U.open)) : ''}` : '<div class="muted">ยังไม่มีการนำเข้าคะแนน</div>';
  return `<div class="page-head"><div><h1>นำเข้าคะแนน</h1><p>นำเข้ารายชื่อผู้เข้าร่วมของกิจกรรมที่สภาฯ อนุมัติแล้ว</p></div>
    <button class="btn primary" data-cmd="impNew">+ นำเข้าใหม่</button></div>
  <div class="grid g4" style="margin-bottom:14px">
    <div class="card stat"><div class="n">${waitN}</div><div class="l">รอนำเข้ารายชื่อ</div></div>
    <div class="card stat"><div class="n">${mine.length}</div><div class="l">การนำเข้าทั้งหมด</div></div>
    <div class="card stat"><div class="n">${people}</div><div class="l">ผู้เข้าร่วมที่นำเข้าแล้ว</div></div>
    <div class="card stat"><div class="n">${approved.length}</div><div class="l">กิจกรรมที่อนุมัติ</div></div>
  </div>
  <h3 class="sec-h">กิจกรรมที่อนุมัติแล้ว</h3>
  ${cards}
  <div class="spread" style="margin-top:18px"><h3 class="sec-h" style="margin:0">ประวัติการนำเข้า</h3><button class="btn sm" data-cmd="xlsxOrgImports">Excel ประวัตินำเข้า</button></div>
  <div class="card">${hist}</div>`;
};
CMDS.impFor = (kid) => { U.impCourse = kid; U.imp = null; go('oImportNew'); };
function importDraft() {
  if (!U.imp || U.imp.org !== currentOrg()) {
    const first = myCourses().find(k => k.id === U.impCourse && k.status === 'APPROVED') || myCourses().find(k => k.status === 'APPROVED');
    const n = S.imports.length + 1;
    U.imp = { org: currentOrg(), courseId: first ? first.id : null, code: 'IMP-' + S.today.getFullYear() + '-' + String(n).padStart(3, '0'), rows: [] };
  }
  return U.imp;
}
VIEWS.oImportNew = () => {
  const d = importDraft();
  const approved = myCourses().filter(k => k.status === 'APPROVED');
  if (!approved.length) return `<div class="page-head"><div><h1>นำเข้าคะแนนสมาชิก</h1></div></div><div class="card empty">ยังไม่มีหลักสูตรที่อนุมัติแล้ว</div>`;
  const found = d.rows.filter(r => r.mid).length, miss = d.rows.length - found;
  return `<div class="page-head"><div><h1>นำเข้าคะแนนสมาชิก</h1><p>รหัสการนำเข้า <b class="code">${esc(d.code)}</b> (สร้างอัตโนมัติ)</p></div>
    <button class="btn ghost" data-go="oImports">← กลับ</button></div>
  <div class="grid g-side">
    <div class="grid">
      <form class="card" data-form="impAdd">
        <h3 style="margin-bottom:8px">1. เลือกหลักสูตรและเพิ่มรายชื่อ</h3>
        <div class="field"><label>หลักสูตร</label><select name="course">${approved.map(k => `<option value="${k.id}" ${k.id === d.courseId ? 'selected' : ''}>${esc(k.title)}</option>`).join('')}</select></div>
        <div class="field"><label>เลขที่บัตรประชาชนหรือเลขที่ใบอนุญาต (1 รายการต่อ 1 บรรทัด)</label><textarea name="lines" placeholder="3101700000001&#10;0877"></textarea></div>
        <div class="row"><button class="btn" type="submit">+ Add User</button></div>
      </form>
      <div class="card"><h3 style="margin-bottom:8px">2. ตรวจสอบรายชื่อ (${d.rows.length} ราย · พบ ${found} · ไม่พบ ${miss})</h3>
        ${d.rows.length ? `<table><thead><tr><th>เลขที่ใส่</th><th>ชื่อ-นามสกุล</th><th>สถานะ</th><th></th></tr></thead><tbody>
          ${d.rows.map((r, i) => `<tr><td class="code">${esc(r.raw)}</td><td>${r.mid ? esc(member(r.mid).name) : '-'}</td><td>${r.mid ? '<span class="st ok">พบในระบบ</span>' : '<span class="st no">ไม่พบ · จะไม่นำเข้า</span>'}</td><td><button class="mini" data-cmd="impDel" data-arg="${i}">ลบ</button></td></tr>`).join('')}
          </tbody></table>` : '<div class="muted">ยังไม่มีรายชื่อ</div>'}
      </div>
      <form class="card" data-form="impConfirm" style="background:var(--bg)">
        <h3 style="margin-bottom:6px">3. ยืนยันการนำเข้า (Confirm)</h3>
        <div class="notice warn" style="margin-bottom:8px"><span class="ic">!</span><div>เมื่อกด Confirm ระบบจะบันทึกคะแนนของ ${found} ราย และสถานะจะเป็น Finish ซึ่ง<b>ไม่สามารถแก้ไขได้ภายหลัง</b> โปรดตรวจรายชื่อให้ครบก่อน</div></div>
        <label class="row" style="gap:6px;margin-bottom:8px"><input type="checkbox" name="ok" required> ตรวจสอบรายชื่อแล้ว และเข้าใจว่าไม่สามารถแก้ไขได้</label>
        <button class="btn ok" type="submit" ${found ? '' : 'disabled'}>Confirm · นำเข้าคะแนน ${found} ราย</button>
      </form>
    </div>
    <div class="card" style="align-self:start"><h3>หลักสูตรที่เลือก</h3>${(() => { const k = approved.find(x => x.id === d.courseId); return k ? `<div><b>${esc(k.title)}</b></div><div class="meta">${fmt(k.startDate)} · ${k.hours} ชม.</div><div class="meta">ชนิด ${esc(k.itemCode)} · ${esc(ITEM(k.itemCode).name.slice(0, 60))}</div><div class="muted tiny" style="margin-top:6px">ผู้เข้าร่วมจะได้คะแนนตามชนิดและชั่วโมงของหลักสูตร (เพดานต่อหลักสูตรตามคู่มือ)</div>` : '-'; })()}</div>
  </div>`;
};
FORMS.impAdd = (f) => {
  const d = importDraft();
  d.courseId = f.course.value;
  const lines = String(f.lines.value || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  if (!lines.length) return toast('กรุณาใส่เลขที่บัตรประชาชนหรือเลขใบอนุญาตอย่างน้อย 1 รายการ');
  Promise.all(lines.map(raw => lookupOrgMember(raw).then(m => ({ raw, m })))).then((results) => {
    let dup = 0;
    results.forEach(({ raw, m }) => {
      if (m && d.rows.some(r => r.mid === m.id)) { dup++; return; }
      if (d.rows.some(r => !r.mid && r.raw === raw)) { dup++; return; }
      d.rows.push({ raw, mid: m ? m.id : null });
    });
    if (dup) toast(`ข้ามรายการซ้ำ ${dup} รายการ`);
    render();
  });
};
CMDS.impNew = () => { U.imp = null; go('oImportNew'); };
CMDS.impDel = (arg) => { importDraft().rows.splice(+arg, 1); render(); };
FORMS.impConfirm = (f) => {
  const d = importDraft();
  if (!f.ok.checked) return toast('กรุณาติ๊กยืนยันก่อนกด Confirm');
  const k = S.courses.find(x => x.id === d.courseId);
  if (!k || k.status !== 'APPROVED') return toast('กรุณาเลือกหลักสูตรที่อนุมัติแล้ว');
  const found = d.rows.filter(r => r.mid);
  if (!found.length) return toast('ไม่มีรายชื่อที่พบในระบบ');
  const imp = { id: d.code, orgId: currentOrg(), courseId: k.id, createdAt: new Date(S.today), status: 'FINISHED', count: 0, rows: [] };
  const q = quoteNew(k.itemCode, k.variant || 'standard', k.hours, 1);
  found.forEach(r => {
    const dupClaim = S.claims.some(c => c.memberId === r.mid && c.courseId === k.id && c.itemCode === k.itemCode);
    if (dupClaim) { imp.rows.push({ mid: r.mid, result: 'ซ้ำ · ไม่นำเข้า' }); return; }
    S.claims.unshift({ id: nid('A-'), memberId: r.mid, itemCode: k.itemCode, variant: k.variant || 'standard', title: k.title,
      category: RULES.resolveCategory(k.itemCode, 'CAT1'), activityDate: k.startDate, hours: k.hours, quantity: 1,
      requested: q.max, approved: q.max, status: 'APPROVED', detail: '', files: [], comments: [],
      events: [{ at: new Date(S.today), t: `นำเข้าคะแนนจากหลักสูตร ${k.id} (${imp.id})` }], assignHistory: [],
      assigneeId: U.uid, orgId: currentOrg(), unreadMember: true, unreadReviewer: false, reason: null, courseKey: k.id, courseId: k.id });
    imp.count++; imp.rows.push({ mid: r.mid, result: 'นำเข้าแล้ว' });
  });
  k.imported = (k.imported || 0) + imp.count;
  k.events.push({ at: new Date(S.today), t: `นำเข้าคะแนนสมาชิก ${imp.count} ราย (${imp.id}) · Finish` });
  S.imports.unshift(imp);
  U.imp = null;
  toast(`นำเข้าคะแนน ${imp.count} ราย · สถานะ Finish แล้ว`);
  go('oImports');
};

/* ---------- พิมพ์เอกสารวิทยากรและผู้จัด ---------- */
CMDS.printCourse = (kid) => {
  const k = S.courses.find(x => x.id === kid); if (!k || k.status !== 'APPROVED') return toast('พิมพ์ได้เฉพาะหลักสูตรที่อนุมัติแล้ว');
  let box = document.getElementById('printArea');
  if (!box) { box = document.createElement('div'); box.id = 'printArea'; document.body.appendChild(box); }
  const row = (p, role) => `<tr><td>${esc(p.name)}</td><td>${esc(p.licenseNo)}</td><td>${esc(role)}</td><td class="num">${(p.cat1 || 0) + (p.cat2 || 0)}</td></tr>`;
  box.innerHTML = `<h2 style="text-align:center">หนังสือรับรองการเข้าร่วมบทบาทวิทยากรและผู้จัด</h2>
    <p style="text-align:center">${esc(k.title)} · ${fmt(k.startDate)}${k.startDate.getTime() !== k.endDate.getTime() ? ' – ' + fmt(k.endDate) : ''} · ${k.hours} ชั่วโมง</p>
    <p style="text-align:center">อนุมัติเมื่อ ${fmt(k.approvedAt)} · ${esc(orgById(k.orgId).name)}</p>
    <table border="1" cellspacing="0" cellpadding="6" style="width:100%;border-collapse:collapse;margin-top:12px"><thead><tr><th>ชื่อ-นามสกุล</th><th>เลขที่ใบอนุญาต</th><th>บทบาท</th><th>หน่วยคะแนน</th></tr></thead>
      <tbody>${k.speakers.map(s => row(s, 'วิทยากร')).join('')}${k.organizers.map(o => row(o, o.role === 'LEAD' ? 'ผู้จัด (ผู้รับผิดชอบหลัก)' : 'ผู้จัด (คณะกรรมการ)')).join('')}</tbody></table>
    <div style="margin-top:56px;margin-left:auto;width:320px;text-align:center"><p>ลงชื่อ ..........................................</p><p>(..........................................)</p><p>นายกสภาวิชาชีพสังคมสงเคราะห์</p></div>`;
  window.print();
};

/* ---------- รายงาน CSV (เปิดได้ด้วย Excel) ---------- */
function downloadCsv(name, rows) {
  const esc2 = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '﻿' + rows.map(r => r.map(esc2).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
/* ---------- สร้างไฟล์ .xlsx จริงในเบราว์เซอร์ (ZIP แบบไม่บีบอัด + SpreadsheetML) ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  });
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const total = all.reduce((a, b) => a + b.length, 0), out = new Uint8Array(total);
  let p = 0; all.forEach(b => { out.set(b, p); p += b.length; });
  return out;
}
const xmlEsc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function colLetter(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function downloadXlsx(name, sheetName, rows) {
  const sheetRows = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((v, ci) => {
    const ref = colLetter(ci) + (ri + 1);
    return typeof v === 'number' ? `<c r="${ref}"><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v ?? '')}</t></is></c>`;
  }).join('') + '</row>').join('');
  const files = [
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xmlEsc(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sheetRows}</sheetData></worksheet>` },
  ];
  const blob = new Blob([zipStore(files)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
CMDS.orgXlsx = (kind) => {
  const list = myCourses();
  if (kind === 'requested') {
    downloadXlsx('รายงานกิจกรรมที่ขอรับรอง.xlsx', 'ขอรับรอง', [['เลขที่', 'ชื่อหลักสูตร', 'วันเริ่ม', 'วันสิ้นสุด', 'ชั่วโมง', 'วิทยากร', 'ผู้จัด', 'สถานะ'],
      ...list.map(k => [k.id, k.title, fmt(k.startDate), fmt(k.endDate), k.hours, k.speakers.length, k.organizers.length, courseStatusLabel(k)])]);
  } else {
    const ok = list.filter(k => k.status === 'APPROVED');
    downloadXlsx('รายงานกิจกรรมที่ผ่านการรับรอง.xlsx', 'ผ่านการรับรอง', [['เลขที่', 'ชื่อหลักสูตร', 'วันอนุมัติ', 'ชั่วโมง', 'วิทยากร', 'ผู้จัด', 'นำเข้าคะแนนแล้ว (ราย)'],
      ...ok.map(k => [k.id, k.title, fmt(k.approvedAt), k.hours, k.speakers.length, k.organizers.length, k.imported || 0])]);
  }
};
CMDS.orgCsv = (kind) => {
  const list = myCourses();
  if (kind === 'requested') {
    downloadCsv('รายงานกิจกรรมที่ขอรับรอง.csv', [['เลขที่', 'ชื่อหลักสูตร', 'วันเริ่ม', 'วันสิ้นสุด', 'ชั่วโมง', 'วิทยากร', 'ผู้จัด', 'สถานะ'],
      ...list.map(k => [k.id, k.title, fmt(k.startDate), fmt(k.endDate), k.hours, k.speakers.length, k.organizers.length, courseStatusLabel(k)])]);
  } else {
    const ok = list.filter(k => k.status === 'APPROVED');
    downloadCsv('รายงานกิจกรรมที่ผ่านการรับรอง.csv', [['เลขที่', 'ชื่อหลักสูตร', 'วันอนุมัติ', 'ชั่วโมง', 'วิทยากร', 'ผู้จัด', 'นำเข้าคะแนนแล้ว (ราย)'],
      ...ok.map(k => [k.id, k.title, fmt(k.approvedAt), k.hours, k.speakers.length, k.organizers.length, k.imported || 0])]);
  }
};
VIEWS.oReport = () => `<div class="page-head"><div><h1>รายงานกิจกรรม</h1><p>ดาวน์โหลดเป็นไฟล์ CSV เปิดด้วย Excel ได้ทันที</p></div></div>
  <div class="grid g-side">
    <div class="card"><h3>รายงานกิจกรรมที่ขอรับรอง</h3><p class="muted small">หลักสูตรทุกสถานะของหน่วยงาน</p><button class="btn primary" data-cmd="orgCsv" data-arg="requested">CSV</button> <button class="btn primary" data-cmd="orgXlsx" data-arg="requested">Excel .xlsx</button></div>
    <div class="card"><h3>รายงานกิจกรรมที่ผ่านการรับรอง</h3><p class="muted small">หลักสูตรที่ได้รับอนุมัติแล้ว พร้อมวันที่และผู้อนุมัติ</p><button class="btn primary" data-cmd="orgCsv" data-arg="approved">CSV</button> <button class="btn primary" data-cmd="orgXlsx" data-arg="approved">Excel .xlsx</button></div>
    <div class="card"><h3>รายงานการนำเข้าหน่วยคะแนน</h3><p class="muted small">ประวัติการนำเข้าคะแนนสมาชิกของหน่วยงาน (รหัสการนำเข้า หลักสูตร จำนวนราย วันที่ สถานะ)</p><button class="btn primary" data-cmd="xlsxOrgImports">Excel .xlsx</button></div>
  </div>`;

/* ===== v13 · การจัดกิจกรรมและสรุปหน่วยคะแนน ===== */
const DELIVERY_LABEL = { ONSITE: 'Onsite', ONLINE: 'Online', HYBRID: 'Hybrid' };
/** สรุปหน่วยคะแนนของผู้เข้าร่วมจากข้อและชั่วโมงที่กรอก (ใช้กฎเดียวกับการนำเข้าคะแนน) */
function scoreSummary(f) {
  const hours = +f.hours.value || 0, [itemCode, variant] = (f.itemVariant.value || '').split('|');
  let units = 0;
  try { units = quoteNew(itemCode, variant || 'standard', hours, 1).max || 0; } catch (e) { units = 0; }
  const delivery = f.delivery && f.delivery.value;
  return `<div class="card" style="margin-bottom:14px"><div class="muted small">หน่วยคะแนนสำหรับผู้เข้าร่วม</div>
    <div class="sumbig">${units} <span class="small">หน่วย</span></div>
    <div class="small">${esc(DELIVERY_LABEL[delivery] || '-')} · ${hours} ชั่วโมง · ข้อ ${esc(itemCode || '-')}</div>
    <div class="muted small" style="margin-top:6px">คำนวณตามกฎของข้อที่เลือกและชั่วโมงรวม ผู้ตรวจจะตรวจซ้ำตอนอนุมัติ</div></div>`;
}
