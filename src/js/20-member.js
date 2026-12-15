/* =====================================================================
   หน้าจอ "สมาชิก" (ผู้ประกอบวิชาชีพ) — ทุกตัวเลขคำนวณจาก RULES.evaluate
   ===================================================================== */
const itemLabel = (code) => `ข้อ ${code} · ${ITEM(code).short}`;
const CAT_OPTS = (sel) => ['CAT1', 'CAT2'].map(k => `<option value="${k}" ${sel === k ? 'selected' : ''}>${CAT_NAME[k]}</option>`).join('');

/* ---------- 1. แดชบอร์ดหน่วยคะแนน ---------- */
function cycleSteps(ev, assess) {
  const st = assess.status;
  const cur = st === 'PASSED' ? 4 : st !== 'IDLE' ? 3 : ev.meetsCredits ? 2 : 0;
  const steps = [
    ['สะสมหน่วยคะแนน', `หมวด 1: ${ev.approved.cat1}/40 · หมวด 2: ${ev.approved.cat2}/10`],
    ['ครบตามเกณฑ์', ev.meetsCredits ? 'ครบแล้ว' : 'ยังไม่ครบ'],
    ['ยื่นขอประเมิน ศตน.2', st !== 'IDLE' ? `สถานะ: ${ASSESS_LABEL[st]}` : ev.canApply ? 'ยื่นได้ตอนนี้' : 'ยื่นได้เมื่อเหลือ ≤180 วัน'],
    ['สภาฯ ประเมิน', st === 'PASSED' ? 'ผ่านการประเมิน' : st !== 'IDLE' ? ASSESS_LABEL[st] : 'รอการยื่น'],
    ['ต่ออายุใบอนุญาต', 'ผ่าน One Platform'],
  ];
  return steps.map(([label, hint], i) => ({ label, hint, state: i < cur ? 'done' : i === cur ? 'now' : 'todo' }));
}
VIEWS.mDash = () => {
  const ev = evalMember(U.mid), m = member(U.mid);
  const a = ev.approved, dl = ev.daysToExpiry, assess = S.assess[U.mid];
  const MIN = { CAT1: 40, CAT2: 10 }, CLOSE = INTAKE_CLOSE;
  const pendPts = (cat) => S.claims.filter(c => c.memberId === U.mid && PENDING.includes(c.status) && c.category === cat).reduce((s, c) => s + (c.requested || 0), 0);
  const need = S.claims.filter(c => c.memberId === U.mid && c.status === 'NEED_INFO');
  const steps = cycleSteps(ev, assess);
  const lack1 = Math.max(0, MIN.CAT1 - a.cat1), lack2 = Math.max(0, MIN.CAT2 - a.cat2);
  const meter = (cat, label, got, pend, min) => {
    const close = CLOSE[cat], w = (v) => Math.min(v / close, 1) * 100;
    const lack = Math.max(0, min - got);
    return `<div class="card"><div class="spread"><div><div class="muted small">${esc(label.split(' · ')[0])}</div><b>${esc(label.split(' · ')[1] || label)}</b></div>
        ${lack ? `<span class="miss">ขาดอีก ${lack}</span>` : '<span class="chip ok">ครบแล้ว</span>'}</div>
      <div class="cat-n" style="margin-top:12px">${got} <span class="u">/ ${min} หน่วยคะแนน</span></div>
      <div class="mt"><div class="mf" style="width:${w(got)}%"></div><div class="mp" style="left:${w(got)}%;width:${w(Math.min(pend, close - got))}%"></div><div class="mk" style="left:${w(min)}%"></div></div>
      <div class="spread small muted"><span>อนุมัติ ${got} · รอพิจารณา ${pend}</span><span>ขั้นต่ำ ${min} · ปิดรับที่ ${close}</span></div></div>`;
  };
  const types = [1, 2, 3, 4];
  const usedTypes = types.filter(t => ev.counted.some(x => x.type === t && x.counted > 0));
  const condRows = ev.conditions.map(c => `<div class="step"><span class="dot ${c.ok ? 'done' : ''}">${c.ok ? '✓' : '–'}</span><div>${esc(c.label)} <span class="muted">· ${esc(c.detail)}</span></div></div>`).join('');
  const banner = assess.status !== 'IDLE' ? '' : lack1 || lack2
    ? `<div class="gap-banner"><div><b>ยังขาด ${lack1 ? `หมวด 1 อีก ${lack1}` : ''}${lack1 && lack2 ? ' · ' : ''}${lack2 ? `หมวด 2 อีก ${lack2}` : ''}</b>
        <div class="small muted" style="margin-top:4px">คะแนนรอพิจารณา ${pendPts('CAT1') + pendPts('CAT2')} คะแนน จะนับเมื่อได้รับอนุมัติ · ใบอนุญาตหมดอายุ ${fmt(m.expires)} (อีก ${dl} วัน)</div></div>
        <button class="btn primary" data-go="mAdd">เพิ่มกิจกรรม</button></div>`
    : `<div class="gap-banner" style="background:#E3F3EA"><div><b style="color:#1A7348">ผ่านเกณฑ์การศึกษาต่อเนื่องแล้ว</b>
        <div class="small muted" style="margin-top:4px">ขอประเมินหน่วยคะแนนได้เมื่อใบอนุญาตเหลือไม่เกิน 180 วัน · ใบอนุญาตหมดอายุ ${fmt(m.expires)} (อีก ${dl} วัน)</div></div>
        <button class="btn primary" data-go="mAssess" ${ev.canApply ? '' : 'disabled'}>ขอประเมินหน่วยคะแนน (ศตน.2)</button></div>`;
  const todo = need.length ? `<div class="card todo-card" style="margin-top:14px"><h2 style="color:#94570A">ต้องดำเนินการ</h2>
      ${need.map(c => `<div class="todo-item"><div><b>สภาฯ ขอข้อมูลเพิ่มเติม: ${esc(c.title)}</b><div class="small" style="color:#94570A;margin-top:3px">ตอบกลับภายใน ${c.deadline ? fmt(c.deadline) : '-'}</div></div><a data-go="mList">ตอบกลับ →</a></div>`).join('')}</div>` : '';
  const ceil = ev.items.filter(i => i.cap !== undefined);
  return `
  <div class="dash-head"><div><span class="muted small">สวัสดี</span><h1>คุณ${esc(m.name.split(' ')[0])}</h1></div>
    <div class="cert"><span>สมาชิกเลขที่ <b class="code">${esc(m.memberNo || '-')}</b> · ออกบัตร ${m.cardIssued ? fmt(m.cardIssued) : '-'} · หมดอายุบัตร ${m.memberExpires ? fmt(m.memberExpires) : '-'}</span><span>ใบอนุญาตเลขที่ <b class="code">${esc(m.licenseNo)}</b></span><span>${fmt(m.issued)} – ${fmt(m.expires)}</span><span class="due">หมดอายุในอีก ${dl} วัน</span>${ev.inApplyWindow ? '<span class="st ok">เปิดขอประเมินแล้ว</span>' : '<span class="st gray">ยังไม่เปิดขอประเมิน</span>'}</div></div>
  <div class="card"><div class="muted small" style="margin-bottom:14px">ขั้นตอนการต่ออายุใบอนุญาต</div>
    <div class="stepper">${steps.map((st, i) => `<div class="sp ${st.state}"><span class="sline"></span><span class="sn">${st.state === 'done' ? '✓' : i + 1}</span><b>${esc(st.label)}</b><small>${esc(st.hint)}</small></div>`).join('')}</div></div>
  ${banner ? `<div style="margin-top:14px">${banner}</div>` : ''}
  ${todo}
  <div class="grid g2" style="margin-top:14px">
    ${meter('CAT1', CAT_NAME.CAT1, a.cat1, pendPts('CAT1'), MIN.CAT1)}
    ${meter('CAT2', CAT_NAME.CAT2, a.cat2, pendPts('CAT2'), MIN.CAT2)}
  </div>
  <div class="card" style="margin-top:14px"><div class="spread"><h2>ประเภทกิจกรรม</h2><span class="muted small">ใช้แล้ว ${usedTypes.length} จาก 4 ประเภท (ขั้นต่ำ 2)</span></div>
    <div class="typegrid" style="margin-top:12px">${types.map(t => { const on = usedTypes.includes(t), n = ev.counted.filter(x => x.type === t && x.counted > 0).length;
      return `<div class="tt ${on ? 'on' : ''}"><div class="small muted">ประเภทที่ ${t}</div><div style="font-weight:600;margin:4px 0 8px">${esc(TYPE_NAMES[t].split(" · ").slice(-1)[0])}</div>
        <div class="spread"><span class="n">${n}</span><span class="small" style="color:${on ? '#1A7348' : '#7A8494'};font-weight:600">${on ? '✓ นับแล้ว' : 'ยังไม่มี'}</span></div></div>`; }).join('')}</div></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><div class="spread"><h2>เพดานคะแนนรายข้อ</h2><span class="muted small">ตามคู่มือฉบับปรับปรุงครั้งที่ 2</span></div>
      ${ceil.length ? ceil.map(i => `<div class="ceil"><div><b>ข้อ ${i.code}</b> <span class="muted">${esc(i.short)}</span></div>${bar(i.used, i.cap, i.used >= i.cap)}<div class="num">${i.used}/${i.cap}</div></div>`).join('') : '<div class="muted small">ยังไม่มีรายการที่มีเพดาน</div>'}
      <div class="muted tiny" style="margin-top:6px">ข้อ 1 และ 4 มีเพดานต่อหลักสูตร 10 หน่วย · ข้อ 2.2 บางบทรวมไม่เกิน 30 หน่วย</div></div>
    <div class="card"><h3>เกณฑ์ที่ระบบตรวจ</h3><div class="steps" style="margin-top:8px">${condRows}</div></div>
  </div>`;
};

/* ---------- 2. เพิ่มกิจกรรม + แนบหลักฐาน ---------- */
const EV_OTHER_MIN = 3, EV_OTHER_MAX = 10, EV_MAX_MB = 5;
const slotHtml = (key, label) => `<div class="evslot" data-slotbox="${key}" style="margin-bottom:10px">
  <div class="tiny" style="margin-bottom:4px"><b>${esc(label)}</b></div>
  <input type="file" data-slot="${key}" multiple accept=".pdf,.jpg,.jpeg,.png">
  <div class="thumbs" id="thumb-${key}"></div></div>`;
const flatEvFiles = () => Object.values(U.ev || {}).flat();
const ISO = (d) => new Date(d).toISOString().slice(0, 10);
const anyEvPending = () => flatEvFiles().some(x => x.pending);
function refreshThumb(key) {
  const el = document.getElementById('thumb-' + key); if (!el) return;
  el.innerHTML = (U.ev[key] || []).map((x, i) => `<span class="chip">${esc(x.name)}${x.pending ? ' · กำลังอัปโหลด…' : ''} <button type="button" class="mini" data-cmd="rmFile" data-arg="${key}|${i}">×</button></span>`).join('');
}
const uploadEvidence_ = (f) => new Promise((resolve, reject) => {
  if (!HAS_SERVER()) return resolve({ url: URL.createObjectURL(f), id: '' });
  const r = new FileReader();
  r.onload = () => callServer('uploadEvidence', [String(r.result).split(',')[1], f.name, f.type || 'application/octet-stream']).then(resolve, reject);
  r.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
  r.readAsDataURL(f);
});
async function onSlotChange(input) {
  const key = input.dataset.slot, files = [...input.files];
  U.ev[key] = U.ev[key] || [];
  for (const f of files) {
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) { toast(`${f.name} ต้องเป็นไฟล์ PDF / JPG / PNG`); continue; }
    if (f.size > EV_MAX_MB * 1024 * 1024) { toast(`${f.name} มีขนาดเกิน ${EV_MAX_MB} MB`); continue; }
    const rec = { name: f.name, type: f.type, url: '', id: '', pending: true };
    U.ev[key].push(rec); refreshThumb(key);
    try { Object.assign(rec, await uploadEvidence_(f), { pending: false }); }
    catch (e) { U.ev[key] = U.ev[key].filter(x => x !== rec); toast('อัปโหลดไม่สำเร็จ: ' + e.message); }
    refreshThumb(key);
  }
  input.value = '';
}
CMDS.rmFile = (arg) => { const [k, i] = arg.split('|'); (U.ev[k] || []).splice(+i, 1); refreshThumb(k); };
CMDS.addOther = () => {
  const box = document.getElementById('evOther'); if (!box) return;
  const n = box.querySelectorAll('[data-slot]').length;
  if (n >= EV_OTHER_MAX) return toast(`แนบเอกสารอื่นๆ ได้ไม่เกิน ${EV_OTHER_MAX} ช่อง`);
  box.insertAdjacentHTML('beforeend', slotHtml('o' + (n + 1), 'เอกสารอื่นๆ ' + (n + 1)));
};
/** โหมดแก้ไข: กิจกรรมที่ผู้ตรวจขอเอกสารเพิ่มเติม (ดูจาก U.editId) */
const editingClaim = () => (U.view === 'mEdit' && U.editId ? S.claims.find(c => c.id === U.editId) : null);
/** หน้าแก้ไขกิจกรรมและส่งใหม่: แสดงสถานะ ความเห็นผู้ตรวจ ช่องตอบกลับ และประวัติสถานะ ควบคู่กับฟอร์มแก้ไข */
VIEWS.mEdit = () => {
  const c = editingClaim();
  if (!c) return VIEWS.mAdd();
  c.unreadMember = false;
  const latest = [...c.comments].reverse().find(x => x.by === 'reviewer');
  const top = `<div class="card" style="margin-bottom:14px">
      <div class="spread"><div><b>${esc(c.title)}</b><div class="meta">${esc(c.id)} · ${fmt(c.activityDate)} · ${esc(itemLabel(c.itemCode))}</div></div>${claimChip(c.status)}</div>
      ${c.status === 'NEED_INFO' ? `<div class="notice warn" style="margin-top:12px"><span class="ic">!</span><div><b>สภาฯ ขอเอกสารเพิ่มเติม</b> · ตอบกลับภายใน ${fmt(c.deadline)}${latest ? `<div class="small" style="margin-top:4px">${esc(latest.text)}</div>` : ''}</div></div>` : ''}
      ${c.status === 'REJECTED' ? `<div class="notice bad" style="margin-top:12px"><span class="ic">✕</span><div>เหตุผล: ${esc(c.reason)}</div></div>` : ''}
      <div class="meta" style="margin-top:10px">${c.status === 'NEED_INFO' ? 'แก้ไขข้อมูลหรือแนบเอกสารเพิ่ม แล้วกด "บันทึกและส่งกลับให้สภาฯ" ด้านล่าง' : 'แก้ไขได้จนกว่าสภาฯ จะเริ่มพิจารณา'}</div></div>`;
  const base = VIEWS.mAdd();
  const at = base.indexOf('<div class="grid g-side">');
  const bottom = `<div class="grid g-side" style="margin-top:14px"><div class="card"><h3>ความเห็นผู้ตรวจและการตอบกลับ</h3>${chatHtml(c.comments, 'member')}${c.status === 'NEED_INFO' ? replyFormHtml(c) : ''}</div>
    <div class="card"><h3>ประวัติสถานะ</h3>${timeline(c.events)}</div></div>`;
  return base.slice(0, at) + top + base.slice(at) + bottom;
};
VIEWS.mAdd = () => {
  const ev = evalMember(U.mid);
  const edit = editingClaim();
  if (!edit && intakeStatus(U.mid).closed && intakeStatus(U.mid).waived) return `<div class="page-head"><div><h1>เพิ่มกิจกรรม</h1></div></div>
    <div class="card"><div class="notice ok"><span class="ic">✓</span><div>ได้รับยกเว้นตามข้อ ${esc(ev.waiver.itemCode)} ผ่านเกณฑ์การศึกษาต่อเนื่องแล้ว จึงปิดการเพิ่มกิจกรรมอื่น ท่านสามารถยื่น ศตน.2 ได้เลย</div></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-go="mAssess">ไปหน้าขอประเมิน (ศตน.2)</button></div></div>`;
  if (!edit && intakeStatus(U.mid).closed) return `<div class="page-head"><div><h1>เพิ่มกิจกรรม</h1></div></div>
    <div class="card"><div class="notice ok"><span class="ic">✓</span><div>ครบเกณฑ์ปิดการรับกิจกรรมแล้ว (หมวด 1 ${INTAKE_CLOSE.CAT1} หน่วย · หมวด 2 ${INTAKE_CLOSE.CAT2} หน่วย และครบ 2 ประเภท) ระบบปิดการเพิ่มกิจกรรม<br>โปรดกดขอประเมินหน่วยคะแนนเมื่ออายุใบอนุญาตเหลือไม่เกิน 180 วัน</div></div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-go="mAssess">ไปหน้าขอประเมิน</button></div></div>`;
  const typeOpts = [1, 2, 3, 4].map(t => `<option value="${t}">${esc(TYPE_NAMES[t])}</option>`).join('');
  return `
  <div class="page-head"><div><h1>${edit ? 'แก้ไขกิจกรรมและส่งใหม่' : 'เพิ่มกิจกรรม + แนบหลักฐาน'}</h1><p>เลือกประเภทและชนิดกิจกรรมตามคู่มือ กรอกรายละเอียด แนบเอกสารตามหมวด แล้วตรวจพรีวิวคะแนนก่อนส่ง</p></div></div>
  <div class="grid g-side">
    <form class="card" id="addForm" data-form="addClaim">
    <p class="meta" style="margin-bottom:10px">เกณฑ์ปิดการรับ: หมวด 1 สูงสุด 50 หน่วย · หมวด 2 สูงสุด 20 หน่วย · ปิดทั้งระบบเมื่อครบทั้งสองหมวดและมีอย่างน้อย 2 ประเภท (ขั้นต่ำเพื่อต่ออายุ 40/10)</p>
      <div class="field"><label>เส้นทางการยื่น</label><div class="seg-group"><label class="seg-opt"><input type="radio" name="route" value="DB" checked> จากรายการที่สภาฯ รับรองแล้ว</label><label class="seg-opt"><input type="radio" name="route" value="RULE"> กิจกรรมอื่น</label></div></div>
      <div class="field"><label>ค้นหารายการที่สภาฯ รับรองแล้ว</label>
        <input type="text" id="dbSearch" autocomplete="off" placeholder="พิมพ์ชื่อโครงการ หน่วยงาน หรือวันที่ (ปี-เดือน-วัน)">
        <input type="hidden" name="dbPick" value="">
        <div class="dbpick-note">เลือกได้เฉพาะรายการที่อยู่ในช่วงใบอนุญาตที่ท่านถืออยู่</div>
        <div class="dbpick-list" id="dbResults">${dbResultsHtml('')}</div>
        <div id="dbSel"></div>
        <span class="hint" id="dbHint"></span></div>
      <div class="field"><label>ประเภทกิจกรรม</label><select name="ctype" id="fType">${typeOpts}</select></div>
      <div class="field"><label>ชนิดของกิจกรรม</label><select name="code" id="fCode"></select><span class="hint" id="fHint"></span></div>
      <div class="field"><label>รูปแบบ / ระดับ</label><select name="variant" id="fVariant"></select></div>
      <div class="field"><label>ชื่อกิจกรรม / หลักสูตร</label><input type="text" name="title" required placeholder="เช่น การประชุมวิชาการ..."></div>
      <div class="field"><label>หน่วยงานที่จัดกิจกรรม</label><input type="text" name="org" required></div>
      <div class="field"><label>รายละเอียดกิจกรรม <span class="muted">(ไม่บังคับ)</span></label><textarea name="detail" placeholder="หัวข้อ สถานที่ ผู้จัด หรือข้อมูลเพิ่มเติมที่เกี่ยวข้อง"></textarea></div>
      <div class="two">
        <div class="field"><label>ช่วงเวลาที่จัดกิจกรรม · จากวันที่</label><input type="date" name="date" id="fDate" required><span class="hint">ต้องอยู่ในช่วง ${fmt(member(U.mid).issued)} – ${fmt(member(U.mid).expires)}</span></div>
        <div class="field"><label>ถึงวันที่</label><input type="date" name="dateTo" id="fDateTo" required></div>
      </div>
      <div class="two">
        <div class="field"><label id="fUnit">จำนวน</label><input type="number" min="0" step="0.5" name="amount" id="fAmount" value="1" required><span class="hint" id="fHrHint"></span></div>
        <div class="field"><label>หน่วยคะแนนที่ขอ <span class="muted">(ว่าง = ระบบคำนวณให้ · แก้ได้ไม่เกินที่คำนวณ)</span></label><input type="number" min="0" step="0.5" name="points" id="fPoints" placeholder="อัตโนมัติ"></div>
      </div>
      <div class="field"><label>หมวดคะแนน</label><select name="category" id="fCat">${CAT_OPTS('CAT1')}</select><span class="hint" id="fCatHint"></span></div>
      <div class="two" id="dbPtsWrap" style="display:none">
        <div class="field"><label>หน่วยที่ขอ · ${CAT_NAME.CAT1} <span class="muted" id="dbCap1"></span></label><input type="number" min="0" step="0.5" name="pts1" placeholder="อัตโนมัติ"></div>
        <div class="field"><label>หน่วยที่ขอ · ${CAT_NAME.CAT2} <span class="muted" id="dbCap2"></span></label><input type="number" min="0" step="0.5" name="pts2" placeholder="อัตโนมัติ"></div>
      </div>
      <div class="dbpick-note" id="dbPtsNote" style="display:none">ใส่หน่วยในหมวดที่ต้องการได้ทั้งสองหมวดในกิจกรรมเดียว ระบบแยกเป็นรายการตามหมวดให้อัตโนมัติ</div>
      <div class="field"><label>เอกสารหลักฐานตามชนิดกิจกรรม</label><div id="evNotice"></div><div class="meta" style="margin-bottom:6px">แนบได้หลายไฟล์ในแต่ละหมวด (PDF / JPG / PNG ไม่เกิน ${EV_MAX_MB} MB ต่อไฟล์)</div><div id="evBox"></div></div>
      <div class="field"><label>เอกสารอื่นๆ <span class="muted">(แนบได้อย่างน้อย ${EV_OTHER_MIN} ช่อง)</span></label><div id="evOther"></div>
        <button type="button" class="btn ghost sm" data-cmd="addOther">+ เพิ่มช่องเอกสารอื่น</button></div>
      <div class="notice warn" style="margin-bottom:12px"><span class="ic">!</span><div>โปรดตรวจสอบความถูกต้องของเอกสารที่เกี่ยวข้องเพื่อป้องกันความล่าช้าในการดำเนินการ</div></div>
      <div class="row"><button class="btn primary" type="submit" id="fSubmit">${edit ? 'บันทึกและส่งใหม่' : 'บันทึกและส่งพิจารณา'}</button><button class="btn ghost" type="button" data-go="mList">ยกเลิก</button></div>
    </form>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>พรีวิวคะแนน</h3>
        <div class="stat" style="margin:6px 0"><div class="n" id="pvPts">0</div><div class="l" id="pvExp"></div></div>
        <div id="pvMsg"></div>
        <div class="muted tiny" id="pvNotes" style="margin-top:8px"></div></div>
      <div class="card"><h3>ขั้นตอนหลังส่ง</h3><div class="steps" style="margin-top:8px;font-size:14px">
        <div class="step"><span class="dot done">1</span><div>แนบไฟล์สำเร็จ</div></div>
        <div class="step"><span class="dot">2</span><div>เริ่มการพิจารณา (เมื่อได้รับมอบหมาย)</div></div>
        <div class="step"><span class="dot">3</span><div>ขอเอกสารเพิ่มเติม (ตอบกลับภายใน 14 วัน)</div></div>
        <div class="step"><span class="dot">4</span><div>อนุมัติแล้ว หรือไม่อนุมัติพร้อมเหตุผล</div></div></div></div>
    </div>
  </div>`;
};
function bindAdd() {
  const f = document.getElementById('addForm'); if (!f) return;
  const fillItems = () => {
    const t = +f.ctype.value;
    const items = RULES.CATALOG.filter(i => i.type === t);
    const cur = f.code.value;
    f.code.innerHTML = items.map(i => `<option value="${i.code}">${esc(i.code + ' · ' + i.name)}</option>`).join('');
    if (items.some(i => i.code === cur)) f.code.value = cur;
    fillVariants();
  };
  // คำอธิบายการนับชั่วโมง: แสดงเฉพาะเมื่อช่องนี้เป็นชั่วโมง
  const hrHint = (on) => { document.getElementById('fHrHint').textContent = on ? 'นับเฉพาะชั่วโมงการเรียนรู้ ไม่นับพิธีเปิดที่ไม่มีการบรรยายหรือเสวนา ช่วงเบรค พักเที่ยง กิจกรรมนันทนาการ' : ''; };
  const fillVariants = () => {
    const code = f.code.value, it = ITEM(code);
    f.variant.innerHTML = it.variants.map(v => `<option value="${v.key}">${esc(v.label)} · ${v.points} หน่วย/${v.per === 'hour' ? 'ชม.' : 'รายการ'}</option>`).join('');
    f.amount.previousElementSibling.textContent = isHour(code, f.variant.value) ? 'จำนวนชั่วโมง' : 'จำนวนรายการ';
    hrHint(isHour(code, f.variant.value));
    const hint = [it.capPerRenewal ? `เพดานต่อการต่ออายุ ${it.capPerRenewal}` : '', it.capPerCourse ? `เพดานต่อหลักสูตร ${it.capPerCourse}` : '', it.waiver ? 'ข้อยกเว้น (ครบ 50 ในรายการเดียว)' : ''].filter(Boolean).join(' · ');
    document.getElementById('fHint').textContent = hint;
    if (it.fixedCategory) { f.category.value = it.fixedCategory; f.category.disabled = true; document.getElementById('fCatHint').textContent = 'ระบบกำหนดหมวดให้ตามคู่มือ'; }
    else { f.category.disabled = false; document.getElementById('fCatHint').textContent = 'เลือกหมวดที่กิจกรรมนี้นับ'; }
    // เอกสารตามชนิดกิจกรรม: เปลี่ยนชนิดแล้วล้างช่องเอกสารเดิมของชนิดก่อนหน้า
    Object.keys(U.ev).filter(k => k[0] === 'e').forEach(k => delete U.ev[k]);
    document.getElementById('evBox').innerHTML = (it.evidence || []).map((l, i) => slotHtml('e' + i, l)).join('') || '<div class="meta">ไม่มีรายการเอกสารเฉพาะ · ใช้เอกสารอื่นๆ ด้านล่าง</div>';
    document.getElementById('evOther').innerHTML = [1, 2, 3].map(n => slotHtml('o' + n, 'เอกสารอื่นๆ ' + n)).join('');
    Object.keys(U.ev).forEach(refreshThumb);
    updatePreview(f);
  };
  f.ctype.addEventListener('change', fillItems);
  // เส้นทาง: ฐานข้อมูลซ่อนชนิด/รูปแบบ/คะแนน และกรอกชื่อ-หน่วยงานจากรายการที่เลือก
  const syncRoute = () => {
    const db = !editingClaim() && f.route.value === 'DB';
    const row = db ? dbRowFromPick() : null;
    const typeless = db && row && !row.itemCode;   // แถวยังไม่มีประเภท: สมาชิกเลือกประเภทเอง
    f.querySelector('[name=route]').closest('.field').style.display = editingClaim() ? 'none' : '';
    f.dbPick.closest('.field').style.display = db ? '' : 'none';
    [f.ctype, f.code, f.variant].forEach(el => { el.closest('.field').style.display = (db && !typeless) ? 'none' : ''; });
    const newRule = !editingClaim() && f.route.value === 'RULE';
    [f.points, f.category].forEach(el => { el.closest('.field').style.display = (db || newRule) ? 'none' : ''; });
    document.getElementById('dbPtsWrap').style.display = (db || newRule) ? '' : 'none';
    document.getElementById('dbPtsNote').style.display = (db || newRule) ? '' : 'none';
    // ชื่อและหน่วยงานเติมจากฐานข้อมูลแล้ว แต่สมาชิกแก้ไขได้
    f.org.readOnly = false; f.title.readOnly = false;
    document.getElementById('dbHint').textContent = db ? (row ? (typeless ? 'รายการนี้ยังไม่ระบุประเภท กรุณาเลือกประเภทและชนิด' : `ชนิด ${row.itemCode} · หมวด 1 ${row.cat1} · หมวด 2 ${row.cat2} หน่วยคะแนน (แสดงตามเต็ม)`) : 'พิมพ์เพื่อค้นหาและเลือกรายการ') : '';
    if (db) { f.amount.previousElementSibling.textContent = 'จำนวนชั่วโมงที่เข้าร่วม'; }
    hrHint(db || (!!f.code.value && isHour(f.code.value, f.variant.value)));
    if (row) { f.org.value = row.org; f.title.value = row.title; }
    updatePreview(f);
  };
  f.querySelectorAll('[name=route]').forEach(r => r.addEventListener('change', syncRoute));
  f.dbPick.addEventListener('input', syncRoute);
  f.dbPick.addEventListener('change', syncRoute);
  f.code.addEventListener('change', fillVariants);
  f.variant.addEventListener('change', fillVariants);
  ['amount', 'date', 'dateTo', 'points', 'category', 'pts1', 'pts2'].forEach(n => f[n].addEventListener('input', () => updatePreview(f)));
  f.category.addEventListener('change', () => updatePreview(f));
  // ค่าเริ่มต้น: ประเภทที่ 1 (หรือประเภทของชนิดที่เลือกไว้ก่อนหน้า)
  const cur = U.addCode && ITEM(U.addCode) ? U.addCode : '1.1.1';
  f.ctype.value = String(ITEM(cur).type);
  fillItems();
  f.code.value = cur; fillVariants();
  syncRoute();
  const edit = editingClaim();
  if (edit) {
    f.ctype.value = String(ITEM(edit.itemCode).type); fillItems();
    f.code.value = edit.itemCode; fillVariants();
    f.variant.value = edit.variant; fillVariants();
    f.title.value = edit.title; f.detail.value = edit.detail || ''; f.org.value = edit.org || '';
    f.querySelector('[name=route][value=RULE]').checked = true; syncRoute();
    f.date.value = ISO(edit.activityDate); f.dateTo.value = ISO(edit.activityEnd || edit.activityDate);
    f.amount.value = isHour(edit.itemCode, edit.variant) ? edit.hours : edit.quantity;
    f.points.value = edit.requested;
    if (!f.category.disabled) f.category.value = edit.category;
    document.getElementById('evNotice').innerHTML = (edit.files || []).length
      ? `<div class="notice ok" style="margin-bottom:10px"><span class="ic">✓</span><div>ไฟล์เดิมที่แนบไว้ ${edit.files.length} ไฟล์ (ระบบเก็บไว้) · แนบเพิ่มได้ด้านล่าง</div></div>` : '';
    updatePreview(f);
  }
  f.addEventListener('input', (e) => { if (e.target.name === 'title' || e.target.name === 'detail') return; });
}
document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.slot) onSlotChange(e.target); });
function dbLabel(r) { return `${r.title} · ${r.org} · ${r.date}`; }
function dbRowFromPick() {
  const el = document.querySelector('#addForm [name=dbPick]');
  const v = el ? el.value : '';
  return v ? (approvedDbRows().find(r => dbLabel(r) === v) || null) : null;
}
/** รายการผลการค้นหาฐานข้อมูลที่สภาฯ รับรองแล้ว (เฉพาะช่วงใบอนุญาต) สูงสุด 30 รายการ */
function dbPtsOf(r) { return r.cat2 > 0 && !(r.cat1 > 0) ? r.cat2 : r.cat1; }
function dbDateTh(iso) { return new Date(iso + 'T00:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }); }
function dbItemHtml(r, selected) {
  return `<button type="button" class="dbpick-item${selected ? ' on' : ''}" data-dbpick="${esc(r.key)}">
    <b>${esc(r.title)}</b>
    <small>${esc(r.org)} · ${esc(dbDateTh(r.date))} · คะแนน ${dbPtsOf(r)}</small></button>`;
}
function dbResultsHtml(q) {
  const term = (q || '').trim().toLowerCase();
  const all = dbRowsForMember(U.mid).filter(r => !term || [r.title, r.org, r.date].some(x => String(x).toLowerCase().includes(term)));
  if (!all.length) return `<div class="dbpick-empty">${term ? 'ไม่พบรายการที่ตรงกับคำค้น' : 'ไม่มีรายการที่อยู่ในช่วงใบอนุญาต'}</div>`;
  const cur = document.querySelector('#addForm [name=dbPick]')?.value || '';
  const shown = all.slice(0, 30).map(r => dbItemHtml(r, dbLabel(r) === cur)).join('');
  return `<div class="dbpick-count">พบ ${all.length} รายการ${all.length > 30 ? ' · แสดง 30 รายการแรก พิมพ์เพิ่มเพื่อกรองให้แคบลง' : ''}</div>${shown}`;
}
function dbSelHtml(row) {
  if (!row) return '';
  return `<div class="dbpick-sel"><div class="dbpick-sel-h">เลือกแล้ว</div><b>${esc(row.title)}</b>
    <small>${esc(row.org)} · ${esc(dbDateTh(row.date))} · คะแนนเต็ม ${dbPtsOf(row)}</small></div>`;
}
document.addEventListener('input', (e) => {
  if (e.target.id !== 'dbSearch') return;
  document.getElementById('dbResults').innerHTML = dbResultsHtml(e.target.value);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-dbpick]');
  if (!b) return;
  const row = approvedDbRows().find(r => r.key === b.dataset.dbpick);
  if (!row) return;
  const f = document.getElementById('addForm');
  f.dbPick.value = dbLabel(row);
  // เติมรายละเอียดจากฐานข้อมูลลงช่องที่สมาชิกต้องกรอก (ยังแก้ไขได้)
  f.title.value = row.title;
  f.org.value = row.org;
  f.date.value = row.date;
  f.dateTo.value = row.date;
  document.getElementById('dbResults').innerHTML = dbResultsHtml(document.getElementById('dbSearch').value);
  document.getElementById('dbSel').innerHTML = dbSelHtml(row);
  updatePreview(f);
});
/** พรีวิวสำหรับเส้นทางฐานข้อมูล: แสดงคะแนนเต็มของแถวในฐานข้อมูล (ไม่คิดตามชั่วโมงที่เข้าร่วม) */
/** แผนการยื่นเส้นทางฐานข้อมูล: หนึ่งรายการต่อหนึ่งหมวดที่ขอ (ช่องว่าง = เต็มตามเพดานของหมวดนั้น) */
function dbParts(f, row) {
  const out = [];
  const fixed = row.itemCode && ITEM(row.itemCode) && ITEM(row.itemCode).fixedCategory;
  for (const [cat, name, num] of [['CAT1', 'pts1', 1], ['CAT2', 'pts2', 2]]) {
    if (fixed && fixed !== cat) continue;
    const cap = cat === 'CAT1' ? row.cat1 : row.cat2;
    const raw = f[name].value;
    if (cap <= 0) { if (raw !== '' && +raw > 0) out.push({ cat, err: `รายการนี้ไม่มีคะแนนในหมวด ${num}` }); continue; }
    const want = raw === '' ? cap : +raw;
    if (!(want > 0)) continue;
    if (want > cap) out.push({ cat, err: `หน่วยหมวด ${num} ที่ขอเกินที่ฐานข้อมูลกำหนด (สูงสุด ${cap})` });
    else out.push({ cat, pts: want });
  }
  return out;
}
function dbCapLabels(row) {
  document.getElementById('dbCap1').textContent = row ? `(สูงสุด ${row.cat1 || 0})` : '';
  document.getElementById('dbCap2').textContent = row ? `(สูงสุด ${row.cat2 || 0})` : '';
}
function previewDb(f) {
  const row = dbRowFromPick();
  dbCapLabels(row);
  const fixed = row && row.itemCode && ITEM(row.itemCode) && ITEM(row.itemCode).fixedCategory;
  f.pts1.closest('.field').style.display = (!fixed || fixed === 'CAT1') ? '' : 'none';
  f.pts2.closest('.field').style.display = (!fixed || fixed === 'CAT2') ? '' : 'none';
  const msgs = [];
  if (row && !dbRowInPeriod(U.mid, row)) msgs.push('รายการนี้อยู่นอกช่วงถือใบอนุญาต ไม่สามารถเลือกได้');
  const blk = intakeBlock(U.mid);
  if (blk) msgs.push(blk);
  let total = 0, breakdown = [];
  if (row) {
    const parts = dbParts(f, row);
    if (!parts.length) msgs.push('กรุณาระบุหน่วยที่ขอในอย่างน้อยหนึ่งหมวด');
    parts.forEach(p => { if (p.err) msgs.push(p.err); else { total += p.pts; breakdown.push(`${CAT_NAME[p.cat]}: ${p.pts} หน่วย`); } });
  }
  const ok = !!row && !msgs.length;
  document.getElementById('pvPts').textContent = ok ? total : 0;
  document.getElementById('pvExp').textContent = breakdown.length ? breakdown.join(' · ') + ' · ตามเพดานฐานข้อมูล ไม่คิดตามชั่วโมง' : 'เพดานตามฐานข้อมูลในแต่ละหมวด · ไม่คิดตามชั่วโมงที่เข้าร่วม';
  document.getElementById('pvMsg').innerHTML = msgs.map(m => `<div class="notice bad" style="margin-bottom:6px"><span class="ic">✕</span><div>${esc(m)}</div></div>`).join('');
  document.getElementById('pvNotes').textContent = '';
}
/** กิจกรรมที่ยื่นเอง: หนึ่งรายการต่อหนึ่งหมวดที่ใช้ได้ (รายการที่กำหนดหมวดตายตัวเหลือหมวดเดียว) */
function rulePlan(f) {
  const code = f.code.value, it = ITEM(code), amount = +f.amount.value || 0, hr = isHour(code, f.variant.value);
  const date = f.date.value ? new Date(f.date.value + 'T00:00') : null;
  const bad = [], warn = [], plans = [];
  const cats = it && it.fixedCategory ? [it.fixedCategory] : ['CAT1', 'CAT2'];
  let total = 0, anyWant = false, explanation = '';
  if (!date) bad.push('กรุณาเลือกวันที่เริ่มกิจกรรม');
  if (!amount) bad.push('กรุณาระบุจำนวน');
  for (const cat of cats) {
    const num = cat === 'CAT1' ? 1 : 2, raw = f[cat === 'CAT1' ? 'pts1' : 'pts2'].value;
    const p = previewClaim(U.mid, { itemCode: code, variant: f.variant.value, title: f.title.value, activityDate: date || S.today,
      category: cat, hours: hr ? amount : 0, quantity: hr ? 1 : amount });
    if (!explanation && p.quote.explanation) explanation = p.quote.explanation;
    if (date && !p.inPeriod) bad.push('วันที่อยู่นอกช่วงถือใบอนุญาต ระบบจะไม่นับกิจกรรมนี้');
    p.quote.errors.forEach(e => bad.push(e));
    p.notes.forEach(n => warn.push('ตัดคะแนน: ' + n));
    const cap = date && p.inPeriod && !p.quote.errors.length ? Math.min(p.counted, p.quote.max) : 0;
    document.getElementById(num === 1 ? 'dbCap1' : 'dbCap2').textContent = `(สูงสุด ${cap})`;
    const want = raw === '' ? cap : +raw;
    if (!(want > 0)) continue;
    anyWant = true;
    if (want > cap) bad.push(`หน่วยหมวด ${num} ที่ขอเกินที่คำนวณได้ (สูงสุด ${cap})`);
    else { total += want; plans.push({ category: cat, points: String(want) }); }
  }
  if (!anyWant) bad.push('กรุณาระบุหน่วยที่ขอในอย่างน้อยหนึ่งหมวด');
  const blk = intakeBlock(U.mid);
  if (blk) bad.push(blk);
  return { bad: [...new Set(bad)], warn: [...new Set(warn)], total: bad.length ? 0 : total, plans, explanation,
    breakdown: plans.map(pl => `${CAT_NAME[pl.category]}: ${pl.points} หน่วย`) };
}
/** แสดงช่องหมวดตามรายการ: รายการที่กำหนดหมวดตายตัวเห็นเฉพาะหมวดนั้น */
function syncPtsFields(f) {
  const it = ITEM(f.code.value);
  const fixed = it && it.fixedCategory;
  f.pts1.closest('.field').style.display = (!fixed || fixed === 'CAT1') ? '' : 'none';
  f.pts2.closest('.field').style.display = (!fixed || fixed === 'CAT2') ? '' : 'none';
  if (fixed) f.pts1.value = fixed === 'CAT1' ? f.pts1.value : '';
  if (fixed) f.pts2.value = fixed === 'CAT2' ? f.pts2.value : '';
}
function previewRule(f) {
  syncPtsFields(f);
  const code = f.code.value, amount = +f.amount.value || 0, hr = isHour(code, f.variant.value);
  const r = rulePlan(f);
  const it = ITEM(code);
  document.getElementById('pvPts').textContent = r.total;
  const head = hr ? `${amount} ชม.` : `${amount} รายการ`;
  document.getElementById('pvExp').textContent = r.breakdown.length
    ? `${head} · ${r.breakdown.join(' · ')}${r.explanation ? ' · ' + r.explanation : ''}`
    : `${head} · ${r.explanation || ''}`;
  const msgs = [...r.bad.map(m => ({ t: 'bad', m })), ...r.warn.map(m => ({ t: 'warn', m }))];
  document.getElementById('pvMsg').innerHTML = msgs.length
    ? msgs.map(x => `<div class="notice ${x.t}" style="margin-bottom:6px"><span class="ic">${x.t === 'warn' ? '!' : '✕'}</span><div>${esc(x.m)}</div></div>`).join('')
    : `<div class="notice ok"><span class="ic">✓</span><div>ผ่านเงื่อนไขเพดานและช่วงเวลา</div></div>`;
  document.getElementById('pvNotes').textContent = it && it.evidence && it.evidence.length ? 'เอกสารที่ต้องแนบ: ' + it.evidence.join(' · ') : '';
}
function updatePreview(f) {
  if (f.route && f.route.value === 'DB') return previewDb(f);
  if (!editingClaim() && f.route && f.route.value === 'RULE') return previewRule(f);
  const code = f.code.value, it = ITEM(code), amount = +f.amount.value || 0;
  const hr = isHour(code, f.variant.value);
  const date = f.date.value ? new Date(f.date.value + 'T00:00') : null;
  const dateTo = f.dateTo.value ? new Date(f.dateTo.value + 'T00:00') : date;
  const p = previewClaim(U.mid, { itemCode: code, variant: f.variant.value, title: f.title.value, activityDate: date || S.today,
    category: f.category.value, hours: hr ? amount : 0, quantity: hr ? 1 : amount });
  const msgs = [];
  if (!date) msgs.push('กรุณาเลือกวันที่เริ่มกิจกรรม');
  else if (dateTo && dateTo < date) msgs.push('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม');
  else if (!p.inPeriod) msgs.push('วันที่อยู่นอกช่วงถือใบอนุญาต ระบบจะไม่นับกิจกรรมนี้');
  const want = f.points.value === '' ? p.quote.max : +f.points.value;
  if (want > p.quote.max) msgs.push(`หน่วยที่ขอเกินที่คำนวณได้ (สูงสุด ${p.quote.max})`);
  if (p.quote.errors.length) msgs.push(...p.quote.errors);
  if (p.notes.length) msgs.push(...p.notes.map(n => 'ตัดคะแนน: ' + n));
  if (!amount) msgs.push('กรุณาระบุจำนวน');
  const blk = intakeBlock(U.mid);
  if (blk) msgs.push(blk);
  let got = p.inPeriod && !p.quote.errors.length ? Math.min(p.counted, want) : 0;
  if (blk) got = 0;
  document.getElementById('pvPts').textContent = got;
  document.getElementById('pvExp').textContent = hr ? `${amount} ชม. · ${p.quote.explanation || ''}` : `${amount} รายการ · ${p.quote.explanation || ''}`;
  document.getElementById('pvMsg').innerHTML = msgs.length
    ? msgs.map(m => `<div class="notice ${m.startsWith('ตัดคะแนน') ? 'warn' : 'bad'}" style="margin-bottom:6px"><span class="ic">${m.startsWith('ตัดคะแนน') ? '!' : '✕'}</span><div>${esc(m)}</div></div>`).join('')
    : `<div class="notice ok"><span class="ic">✓</span><div>ผ่านเงื่อนไขเพดานและช่วงเวลา</div></div>`;
  document.getElementById('pvNotes').textContent = it.evidence && it.evidence.length ? 'เอกสารที่ต้องแนบ: ' + it.evidence.join(' · ') : '';
}
/** ยื่นกิจกรรมไม่ได้ตามเงื่อนไข: แสดง pop-up และแจ้งสมาชิกทางอีเมล */
function notAllowed(msg) {
  mailMember(member(U.mid), 'กิจกรรมไม่เป็นไปตามเงื่อนไข', msg);
  openModal(`<h2>ยังไม่สามารถยื่นกิจกรรมนี้</h2><p style="margin-top:8px">${esc(msg)}</p>
    <p class="muted small" style="margin-top:8px">ระบบได้ส่งอีเมลแจ้งรายละเอียดให้ท่านแล้ว</p>
    <div class="acts"><button class="btn primary" data-cmd="close">ปิด</button></div>`);
}
FORMS.addClaim = (f) => {
  if (anyEvPending()) return toast('รอให้การอัปโหลดเอกสารเสร็จก่อน');
  // เส้นทางฐานข้อมูล: ตั้งค่าชนิด/หมวดจากรายการที่เลือก แล้วให้ส่วนที่เหลือทำงานเหมือนเดิม
  const route = editingClaim() ? 'RULE' : f.route.value;
  let dbKey = null, dbPlans = null, rulePlans = null;
  if (route === 'RULE' && !editingClaim()) {
    const r = rulePlan(f);
    if (r.bad.length) return toast(r.bad[0]);
    rulePlans = r.plans;
  }
  if (route === 'DB') {
    const row = dbRowFromPick();
    if (!row) return toast('กรุณาเลือกรายการจากฐานข้อมูลที่สภาฯ รับรองแล้ว');
    if (!dbRowInPeriod(U.mid, row)) return toast('รายการนี้อยู่นอกช่วงถือใบอนุญาต ไม่สามารถเลือกได้');
    const parts = dbParts(f, row);
    if (!parts.length) return toast('กรุณาระบุหน่วยที่ขอในอย่างน้อยหนึ่งหมวด');
    const bad = parts.find(p => p.err);
    if (bad) return toast(bad.err);
    for (const p of parts) {
      const sub = RULES.resolveSubmission({ route: 'DB', dbKey: row.key, dbRows: approvedDbRows(), itemCode: f.code.value || '', variant: null, hours: +f.amount.value || 0, quantity: 1, category: p.cat, requestedPoints: p.pts });
      if (sub.errors.length) return toast(sub.errors[0]);
    }
    dbPlans = parts.map(p => ({ category: p.cat, points: String(p.pts) }));
    dbKey = row.key;
    if (row.itemCode) {
      f.ctype.value = String(ITEM(row.itemCode).type); f.ctype.dispatchEvent(new Event('change'));
      f.code.value = row.itemCode; f.code.dispatchEvent(new Event('change'));
    }
    f.title.value = row.title; f.org.value = row.org;
  }
  const code = f.code.value, amount = +f.amount.value || 0, hr = isHour(code, f.variant.value);
  const edit = editingClaim();
  const files = flatEvFiles();
  if (!files.length && !(edit && (edit.files || []).length)) return toast('กรุณาแนบเอกสารอย่างน้อย 1 ไฟล์');
  if (f.dateTo.value && f.dateTo.value < f.date.value) return toast('วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม');
  if (editingClaim() && f.points.value !== '' && +f.points.value > previewClaim(U.mid, { itemCode: code, variant: f.variant.value, title: f.title.value, activityDate: new Date(f.date.value + 'T00:00'), category: f.category.value, hours: hr ? amount : 0, quantity: hr ? 1 : amount }).quote.max)
    return toast('หน่วยที่ขอเกินที่คำนวณได้');
  if (!edit) {
    const blk = intakeBlock(U.mid);
    if (blk) return notAllowed(blk);
  }
  U.addCode = code;
  const input = { itemCode: code, variant: f.variant.value, title: f.title.value, detail: f.detail.value.trim(),
    activityDate: new Date(f.date.value + 'T00:00'), activityEnd: new Date((f.dateTo.value || f.date.value) + 'T00:00'), category: f.category.value,
    hours: route === 'DB' ? amount : (hr ? amount : 0), quantity: (route === 'DB' || hr) ? 1 : amount, points: f.points.value,
    route, dbKey, org: f.org.value.trim() };
  if (edit) {
    updateClaim(edit.id, input, files);
    U.ev = {}; U.editId = null;
    openModal(`<h2>ส่งกิจกรรมที่แก้ไขแล้ว · ${edit.id}</h2><p style="margin-top:8px">ระบบแจ้งผู้ตรวจแล้ว ผลการพิจารณาจะแสดงในกิจกรรมของฉัน</p>
      <div class="acts"><button class="btn primary" onclick="closeModal();go('mList')">ไปดูรายการกิจกรรม</button></div>`);
    return render();
  }
  const plans = dbPlans || rulePlans || [{ category: f.category.value, points: f.points.value }];
  const saved = plans.map(pl => addClaim(U.mid, { ...input, category: pl.category, points: pl.points }, files.map(x => ({ ...x }))));
  const c = saved[0];
  U.ev = {};
  openModal(`<h2>เพิ่มกิจกรรมแล้ว · ${saved.map(x => x.id).join(' · ')}</h2>
    <p style="margin-top:8px">กรุณาเข้าสู่ระบบเป็นระยะเพื่อตรวจสอบผลการพิจารณาภายใน <b>1 เดือน</b> (นับจากวันที่กดเพิ่มกิจกรรม)</p>
    <div class="notice warn" style="margin-top:10px"><span class="ic">!</span><div>หากคณะกรรมการขอเอกสารเพิ่มเติม ต้องตอบกลับภายใน <b>14 วัน</b> มิฉะนั้นระบบจะไม่อนุมัติกิจกรรมนั้นโดยอัตโนมัติ</div></div>
    <div class="acts"><button class="btn ghost" data-cmd="close">ปิด</button><button class="btn primary" data-cmd="close" data-arg="" onclick="closeModal();go('mList')">ไปดูรายการกิจกรรม</button></div>`);
  render();
};

VIEWS.mList = () => {
  const F = U.tab;
  const groups = { ALL: () => true, WAIT: c => ['SUBMITTED', 'IN_REVIEW'].includes(c.status), NEED: c => c.status === 'NEED_INFO', OK: c => c.status === 'APPROVED', NO: c => c.status === 'REJECTED' };
  const mine = S.claims.filter(c => c.memberId === U.mid);
  let list = mine.filter(groups[F]);
  list = [...list].sort((a, b) => (b.unreadMember - a.unreadMember) || ((b.status === 'NEED_INFO') - (a.status === 'NEED_INFO')) || (b.activityDate - a.activityDate));
  const tabs = tabsHtml([['ALL', 'ทั้งหมด', mine.length], ['WAIT', 'รอพิจารณา', mine.filter(groups.WAIT).length], ['NEED', 'ขอเอกสารเพิ่มเติม', mine.filter(groups.NEED).length], ['OK', 'อนุมัติแล้ว', mine.filter(groups.OK).length], ['NO', 'ไม่อนุมัติ', mine.filter(groups.NO).length]], F, 'q');
  return `<div class="page-head"><div><h1>กิจกรรมของฉัน</h1><p>สถานะทุกขั้นตอน และเอกสารที่ผู้ตรวจขอเพิ่มเติม · รายการ “ใหม่” อยู่บนสุด</p></div>
    <button class="btn primary" data-go="mAdd">+ เพิ่มกิจกรรม</button></div>
  ${tabs}
  ${list.length ? list.map(c => {
    const open = U.open === c.id;
    const left = c.deadline ? dayCount(S.today, c.deadline) : null;
    return `<div class="item ${open ? 'open' : ''}" ${c.status === 'NEED_INFO' ? `data-cmd="editClaim" data-arg="${c.id}" style="cursor:pointer"` : `data-open="${c.id}"`}>
      <div class="top"><div><b>${c.unreadMember ? '<span class="new">ใหม่</span> ' : ''}${esc(c.title)}</b>
        <div class="meta">${c.id} · ${esc(itemLabel(c.itemCode))} · ${fmt(c.activityDate)} · ${CAT_NAME[c.category].split(' · ')[0]}</div></div>
        <div class="row">${claimChip(c.status)}<b class="num">${c.status === 'APPROVED' ? c.approved : c.requested} หน่วย</b></div></div>
      ${c.status === 'NEED_INFO' ? `<div class="meta" style="color:var(--st-need-fg);font-weight:600">ตอบกลับภายใน ${fmt(c.deadline)}${left !== null && left >= 0 ? ` (เหลือ ${left} วัน)` : ''}</div>` : ''}
      ${c.status === 'REJECTED' ? `<div class="meta" style="color:var(--st-no-fg)">เหตุผล: ${esc(c.reason)}</div>` : ''}
      ${open ? memberDetail(c) : ''}</div>`;
  }).join('') : empty('ไม่มีรายการในหมวดนี้')}`;
};
/** รายละเอียดทั้งหมดของกิจกรรม (แสดงแบบเดียวกับหน้าเพิ่มกิจกรรม) */
function claimFull(c) {
  const it = ITEM(c.itemCode), v = it.variants.find(x => x.key === c.variant);
  const range = c.activityEnd && c.activityEnd.getTime() !== c.activityDate.getTime() ? `${fmt(c.activityDate)} – ${fmt(c.activityEnd)}` : fmt(c.activityDate);
  const row = (k, val) => `<tr><th style="width:34%">${k}</th><td>${val}</td></tr>`;
  return `<table style="margin-bottom:12px"><tbody>
    ${row('ประเภทกิจกรรม', esc(TYPE_NAMES[it.type]))}
    ${row('ชนิดของกิจกรรม', esc(itemLabel(c.itemCode)))}
    ${row('รูปแบบ / ระดับ', esc(v ? v.label : c.variant))}
    ${row('ชื่อกิจกรรม / หลักสูตร', esc(c.title))}
    ${row('รายละเอียดกิจกรรม', c.detail ? esc(c.detail) : '<span class="muted">-</span>')}
    ${row('ช่วงวันที่จัดกิจกรรม', range)}
    ${row(isHour(c.itemCode, c.variant) ? 'จำนวนชั่วโมง' : 'จำนวนรายการ', isHour(c.itemCode, c.variant) ? c.hours : c.quantity)}
    ${row('หมวดคะแนน', esc(CAT_NAME[c.category]))}
    ${row('หน่วยคะแนนที่ขอ', c.requested ?? '-')}
    ${row('หน่วยคะแนนที่อนุมัติ', c.status === 'APPROVED' ? `<b>${c.approved}</b>` : '<span class="muted">ยังไม่อนุมัติ</span>')}
    ${row('วันที่ยื่นล่าสุด', fmtT(c.submittedAt || c.activityDate))}
    ${row('สถานะ', claimChip(c.status))}
  </tbody></table>`;
}
/** ฟอร์มตอบกลับผู้ตรวจ (แสดงเฉพาะตอนสภาฯ ขอเอกสารเพิ่ม) */
function replyFormHtml(c) {
  return `<form class="card" data-form="reply" data-id="${c.id}" style="background:var(--bg);margin-top:12px">
      <div class="field" style="margin-bottom:8px"><label>ตอบกลับผู้ตรวจ</label><textarea name="msg" required placeholder="อธิบายและระบุเอกสารที่แนบเพิ่มเติม"></textarea></div>
      <div class="row"><button class="btn primary" type="submit">ส่งการตอบกลับ</button>${U.view === 'mEdit' ? '' : `<button class="btn" type="button" data-cmd="editClaim" data-arg="${c.id}">แก้ไขข้อมูลและส่งใหม่</button>`}</div></form>`;
}
function memberDetail(c) {
  if (c.unreadMember) { c.unreadMember = false; }
  const detailTxt = claimFull(c);
  const reply = c.status === 'NEED_INFO' ? replyFormHtml(c) : '';
  return `<div class="detail">${detailTxt}
    <div class="two"><div><h3 style="margin-bottom:6px">ไฟล์แนบ</h3>${attach(c.files)}</div>
      <div><h3 style="margin-bottom:6px">ความเห็นของผู้ตรวจ</h3>${chatHtml(c.comments, 'member')}</div></div>
    ${reply}
    <div><h3 style="margin-bottom:6px">ประวัติสถานะ</h3>${timeline(c.events)}</div></div>`;
}
CMDS.editClaim = (id) => { U.editId = id; U.ev = {}; go('mEdit'); };
FORMS.reply = (f) => {
  const msg = f.msg.value.trim(); if (!msg) return;
  memberReply(f.dataset.id, msg);
  toast('ส่งการตอบกลับแล้ว · แจ้งผู้ตรวจทางอีเมลแล้ว');
  render();
};

/* ---------- 4. ขอประเมินหน่วยคะแนน (ศตน.2) ---------- */
/* ===== ศตน.2 (สมาชิก) · v12 =====
   ส่วนที่ 1: แก้ไขได้เฉพาะ หน่วยงาน · เบอร์มือถือ · อีเมล (ชื่อ/เลขสมาชิก/เลขใบอนุญาต แสดงอย่างเดียว)
   ส่วนที่ 2: ดึงจากกิจกรรมที่อนุมัติแล้ว จัดกลุ่มตามประเภท
   ไฟล์ ศตน.2: แสดงแบบฟอร์มตามข้อมูลปัจจุบัน ช่องที่แก้ไขจะมีพื้นสีเหลือง */
const ASSESS_EDITABLE = [['orgName', 'หน่วยงาน'], ['phone', 'เบอร์โทรศัพท์มือถือ'], ['email', 'อีเมล (รับการแจ้งเตือน)']];
const assessLocked = (mid) => [...ASSESS_LOCKED, 'PASSED'].includes((S.assess[mid] || {}).status);
/** ข้อความตามขั้นตอนต่ออายุ (ภายหลังรับรองผลแล้ว) */
const renewStepNote = (a) => {
  const box = (cls, icon, html) => `<div class="notice ${cls}" style="margin-top:12px"><span class="ic">${icon}</span><div>${html}</div></div>`;
  if (a.status === 'MEETING') return box('', 'i', 'ผู้ตรวจรับรองผลการประเมินแล้ว รอเข้าที่ประชุมกรรมการสภาฯ');
  if (a.status === 'ANNOUNCED') return box('warn', '!', 'สภาฯ ประกาศรายชื่อแล้ว กรุณาเข้าสอบสัมภาษณ์ที่ระบบสมาชิกของสภาฯ เมื่อสอบผ่านแล้วให้กดขอต่ออายุใบอนุญาต<div style="margin-top:10px"><button class="btn primary sm" data-cmd="requestRenew">ขอต่ออายุใบอนุญาต</button></div>');
  if (a.status === 'RENEW_REQ') return box('', 'i', 'ขอต่ออายุใบอนุญาตแล้ว รอเข้าที่ประชุมกรรมการสภาฯ รอบสอง');
  if (a.status === 'AWAIT_PAY') return box('warn', '!', 'กรรมการสภาฯ อนุมัติแล้ว กรุณาชำระเงินที่ระบบสมาชิกของสภาฯ ระบบจะออกใบอนุญาตรอบใหม่เมื่อยืนยันการชำระเงิน');
  return '';
};
CMDS.requestRenew = () => { const r = memberRequestRenew(U.mid); toast(r.ok ? 'ส่งคำขอต่ออายุใบอนุญาตแล้ว' : r.msg); render(); };
const roField = (label, v) => `<div class="ro"><small>${label}</small><b>${esc(v || '-')}</b></div>`;
const edField = (k, label, v, locked, edited, type) => `<div class="field${edited ? ' edited' : ''}"><label>${label}${edited ? ' · แก้ไขแล้ว' : ''}</label><input name="${k}" type="${type}" value="${esc(v || '')}"${k === 'email' ? ' required' : ''}${locked ? ' disabled' : ''}></div>`;

VIEWS.mAssess = () => {
  const mid = U.mid, m = member(mid), ev = evalMember(mid), a = S.assess[mid];
  const locked = assessLocked(mid), ed = a.edited || {};
  const pending = S.claims.filter(c => c.memberId === mid && PENDING.includes(c.status));
  const typeOf = { orgName: 'text', phone: 'tel', email: 'email' };

  const part1 = `<form class="card" data-form="assessInfo">
    <div class="spread"><h2>ส่วนที่ 1 · ข้อมูลผู้ขอรับการประเมิน</h2><span class="muted small">ช่องหน่วยงาน เบอร์ และอีเมล แก้ไขได้ตลอด</span></div>
    <div class="ro-grid">${roField('ชื่อ-สกุล', m.name)}${roField('เลขที่สมาชิกสามัญ', m.memberNo)}${roField('วันที่ออกบัตรสมาชิก', m.cardIssued ? fmt(m.cardIssued) : '-')}${roField('วันหมดอายุบัตรสมาชิก', m.memberExpires ? fmt(m.memberExpires) : '-')}${roField('เลขที่รับใบอนุญาต', m.licenseNo)}${roField('วันที่ได้รับใบอนุญาต', fmt(m.issued))}${roField('วันหมดอายุใบอนุญาต', fmt(m.expires))}${m.prevLicenseNo ? roField('เลขที่ใบอนุญาตเดิม', m.prevLicenseNo) : ''}</div>
    <div class="ed-grid">${ASSESS_EDITABLE.map(([k, label]) => edField(k, label, m[k], false, ed[k], typeOf[k])).join('')}</div>
    <p class="muted small" style="margin-top:10px">ข้อมูลที่แก้ไขจะแสดงในแบบ ศตน.2 ด้านล่างทันที · กรณีเปลี่ยนชื่อ-สกุล หรือโอน/ย้ายหน่วยงาน ให้แนบหลักฐานประกอบ</p>
    <div class="row" style="margin-top:12px"><button class="btn primary" type="submit">บันทึกข้อมูลส่วนที่ 1</button></div>
  </form>`;

  const items = ev.counted.filter(x => x.counted > 0);
  const actRow = (x) => {
    const c = S.claims.find(k => k.id === x.id) || {};
    const dates = c.activityEnd && c.activityEnd.getTime() !== c.activityDate.getTime() ? `${fmt(c.activityDate)} – ${fmt(c.activityEnd)}` : fmt(c.activityDate);
    const files = (c.files || []).map(f => f.name).join(', ') || '-';
    return `<div class="act-row"><span class="code">${esc(itemLabel(x.itemCode).split(' · ')[0])}</span>
      <div><b>${esc(c.title || '')}</b><small>${dates} · หลักฐาน: ${esc(files)}</small></div>
      <span class="pts"><span class="cat-tag">หมวด ${x.category === 'CAT1' ? 1 : 2}</span><b>${x.counted}</b><small>หน่วย</small></span></div>`;
  };
  const part2 = `<div class="card"><div class="spread"><h2>ส่วนที่ 2 · กิจกรรมที่ใช้ประเมิน</h2><span class="muted small">ดึงจากกิจกรรมที่อนุมัติแล้ว</span></div>
    ${[1, 2, 3, 4].map(t => {
      const rows = items.filter(x => ITEM(x.itemCode).type === t);
      return `<div class="type-grp"><b>${esc(TYPE_NAMES[t])}</b>${rows.map(actRow).join('') || '<div class="muted small">— ยังไม่มีรายการ —</div>'}</div>`;
    }).join('')}
    <div class="spread sum"><b>รวม ${ev.approved.total} หน่วย</b><span class="small">หมวด 1 ${ev.approved.cat1}/40 · หมวด 2 ${ev.approved.cat2}/10</span></div></div>`;

  const file = `<div class="card file-card">
    <div class="spread"><div><h2>ไฟล์ ศตน.2</h2><p class="muted small" style="margin-top:4px">แสดงตามข้อมูลปัจจุบัน · ช่องที่แก้ไขจะมีพื้นสีเหลือง</p></div>
      <div class="row"><button class="btn" data-cmd="assessXlsx" data-arg="${mid}">Excel</button><button class="btn primary" data-cmd="printAssess" data-arg="${mid}">พิมพ์ / PDF</button></div></div>
    <div class="ศตน2-preview">${ศตน2Html(mid)}</div></div>`;

  let gate;
  if (a.status !== 'IDLE' && a.status !== 'REJECTED') gate = a.renew ? `<div class="notice ${a.renew === 'AFTER' ? 'warn' : 'ok'}"><span class="ic">i</span><div><b>${RENEW_LABEL[a.renew]}</b> · ${a.renew === 'AFTER' ? 'ยื่นหลังวันที่ใบอนุญาตหมดอายุ เมื่อผ่านการประเมินจะได้รับเลขที่ใบอนุญาตใหม่' : 'ยื่นก่อนวันหมดอายุ ใช้เลขที่ใบอนุญาตเดิมและต่ออายุ'}</div></div>` : '';
  else if (!ev.membershipActive) gate = `<div class="notice warn"><span class="ic">!</span><div>บัตรสมาชิกหมดอายุ ${m.memberExpires ? fmt(m.memberExpires) : ''} กรุณาต่ออายุที่ระบบสมาชิกของสภาฯ ก่อนยื่น ศตน.2</div></div>`;
  else if (ev.canApply) gate = `<div class="notice ok"><span class="ic">✓</span><div>ผ่านเกณฑ์และอยู่ในช่วงขอประเมิน (เหลือ ${ev.daysToExpiry} วัน)</div></div>`;
  else if (ev.meetsCredits) gate = `<div class="notice"><span class="ic">i</span><div>ผ่านเกณฑ์แล้ว ปุ่มจะเปิดเมื่อใบอนุญาตเหลือไม่เกิน 180 วัน (อีก ${ev.daysToExpiry - 180} วัน)</div></div>`;
  else gate = `<div class="notice"><span class="ic">i</span><div>ยังไม่ผ่านเกณฑ์ · หมวด 1 ${ev.approved.cat1}/40 · หมวด 2 ${ev.approved.cat2}/10 · ${ev.approved.types.length} ประเภท</div></div>`;

  const steps = [
    ['ยื่นขอประเมิน', a.status !== 'IDLE' ? 'ยื่นแล้ว' : 'ยังไม่ยื่น', a.status !== 'IDLE' ? 'done' : 'now'],
    ['สำนักงานสภาฯ ตรวจสอบ', a.status === 'NEED_INFO' ? 'ขอเอกสารเพิ่มเติม' : a.status === 'SUBMITTED' ? 'รอตรวจสอบ' : '—', a.status === 'PASSED' ? 'done' : (a.status === 'NEED_INFO' || a.status === 'SUBMITTED') ? 'now' : 'todo'],
    ['คณะอนุกรรมการ พิจารณา', a.status === 'PASSED' ? 'พิจารณาแล้ว' : '—', a.status === 'PASSED' ? 'done' : 'todo'],
    ['ผลการประเมิน', a.status === 'PASSED' ? 'ผ่านการประเมิน' : '—', a.status === 'PASSED' ? 'done' : 'todo'],
  ].map(([l, h, st], i) => `<div class="sp ${st}"><span class="sline"></span><span class="sn">${st === 'done' ? '✓' : i + 1}</span><b>${l}</b><small>${h}</small></div>`).join('');

  const statusCard = `<div class="card">
    <div class="spread"><h2>สถานะการขอประเมิน</h2>${assessChip(a.status)}</div>
    ${a.at ? `<div class="muted small" style="margin-top:4px">ยื่นเมื่อ ${fmtT(a.at)}</div>` : ''}
    <div class="stepper v" style="margin-top:16px">${steps}</div>
    ${a.status === 'NEED_INFO' ? `<div class="notice warn" style="margin-top:12px"><span class="ic">!</span><div>${esc(a.comments.filter(c => c.by === 'reviewer').at(-1)?.text || '')}</div></div>
      <form class="card" data-form="assessFix" style="background:var(--bg,#F4F6F9);margin-top:12px"><div class="field"><label>แก้ไขข้อมูลขอประเมินและส่งกลับ</label><textarea name="msg" required placeholder="ระบุสิ่งที่แก้ไข"></textarea></div><button class="btn warn" type="submit">ส่งข้อมูลที่แก้ไขแล้ว</button></form>` : ''}
    ${renewStepNote(a)}
    ${a.status === 'PASSED' ? `<div class="notice ok" style="margin-top:12px"><span class="ic">✓</span><div>ผ่านการประเมินหน่วยคะแนนการศึกษาต่อเนื่องแล้ว เมื่อ ${fmt(a.passedAt)}</div></div>` : ''}
    ${a.status === 'REJECTED' ? `<div class="notice bad" style="margin-top:12px"><span class="ic">✕</span><div>ไม่ผ่านการประเมินหน่วยคะแนน · เหตุผล: ${esc(a.reason || '-')} · ท่านยื่น ศตน.2 ใหม่ได้</div></div>` : ''}
  </div>`;

  const submit = a.status === 'IDLE' || a.status === 'REJECTED' ? `<form class="card" data-form="assessSubmit">
    <h2>ยื่นขอประเมิน</h2>
    <div style="margin-top:10px">${gate}</div>
    ${pending.length && a.status === 'IDLE' ? `<div class="notice warn" style="margin-top:10px"><span class="ic">!</span><div>มี ${pending.length} รายการยังรอพิจารณา เมื่อยื่นขอประเมิน รายการเหล่านั้นจะถูกปรับเป็น “ไม่อนุมัติ” โดยอัตโนมัติ พร้อมเหตุผลว่าคะแนนผ่านเกณฑ์แล้ว</div></div>` : ''}
    <label class="check"><input type="checkbox" name="ok" required> <span>ข้าพเจ้าขอรับรองว่าข้อมูลและหลักฐานทั้งหมดเป็นความจริง</span></label>
    <button class="btn primary block" type="submit" ${ev.canApply ? '' : 'disabled'}>ยื่นขอประเมินหน่วยคะแนน</button>
  </form>` : '';

  return `<div class="page-head"><div><h1>ขอประเมินหน่วยคะแนน (ศตน.2)</h1><p>ปุ่มขอประเมินเปิดเมื่ออายุใบอนุญาตเหลือไม่เกิน 180 วัน</p></div></div>
  <div class="grid g-side">
    <div class="grid" style="align-content:start">${part1}${part2}${file}</div>
    <div class="grid" style="align-content:start">${statusCard}${submit}</div>
  </div>`;
};
FORMS.assessInfo = (f) => {
  const mid = U.mid, m = member(mid), a = S.assess[mid];
  const email = f.email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('รูปแบบอีเมลไม่ถูกต้อง');
  a.edited = a.edited || {}; a.edits = a.edits || [];
  let changed = 0;
  ASSESS_EDITABLE.forEach(([k, label]) => {
    const v = f[k].value.trim();
    if (v === (m[k] || '')) return;
    a.edits.push({ field: label, from: m[k] || '', to: v, at: new Date(S.today) });
    m[k] = v; a.edited[k] = true; changed++;
  });
  toast(changed ? `บันทึกข้อมูลส่วนที่ 1 แล้ว (${changed} รายการ)` : 'ไม่มีข้อมูลที่เปลี่ยนแปลง');
  render();
};
FORMS.assessSubmit = () => {
  const r = memberSubmitAssess(U.mid);
  if (!r.ok) return toast(r.msg);
  openModal(`<h2>ยื่นขอประเมินหน่วยคะแนนแล้ว</h2><p style="margin-top:8px">ระบบได้ส่งอีเมลแจ้งท่านและผู้ตรวจแล้ว</p>
    <div class="acts"><button class="btn primary" data-cmd="close">ปิด</button></div>`);
  render();
};
CMDS.assess = () => FORMS.assessSubmit();
CMDS.form = () => openModal(assessFormHtml(U.mid));
/** แบบ ศตน.2 (ประเภทบุคคล) ตามแบบฟอร์มที่สภาฯ กำหนด · ช่องที่สมาชิกแก้ไขจะมีพื้นสีเหลือง */
function ศตน2Html(mid) {
  const m = member(mid), ev = evalMember(mid), a = S.assess[mid] || {}, ed = a.edited || {};
  const hl = (k, v) => `<td colspan="3" class="${ed[k] ? 'ed' : ''}">${esc(v || '-')}</td>`;
  const rowsFor = (type) => ev.counted.filter(x => x.counted > 0 && ITEM(x.itemCode).type === type).map(x => {
    const c = S.claims.find(k => k.id === x.id) || {};
    const files = (c.files || []).map(f => esc(f.name)).join('<br>') || '-';
    const dates = c.activityEnd && c.activityEnd.getTime() !== c.activityDate.getTime() ? `${fmt(c.activityDate)} – ${fmt(c.activityEnd)}` : fmt(c.activityDate);
    return `<tr><td>${esc(itemLabel(x.itemCode))}</td><td>${esc(c.title || '')}<br><span class="small">${dates}</span></td>
      <td class="num">${x.category === 'CAT1' ? x.counted : ''}</td><td class="num">${x.category === 'CAT2' ? x.counted : ''}</td><td class="small">${files}</td></tr>`;
  }).join('');
  const part2 = [1, 2, 3, 4].map(t => {
    const body = rowsFor(t);
    return `<tr class="grp"><td colspan="5">${esc(TYPE_NAMES[t])}</td></tr>${body || '<tr><td colspan="5" class="muted small">— ไม่มีรายการ —</td></tr>'}`;
  }).join('');
  return `<div class="ศตน2">
    <div class="ศตน2-head"><b>ศตน. 2</b><span>มีผลบังคับใช้ 1 ตุลาคม 2567</span></div>
    <h2 style="text-align:center;margin-top:8px">แบบฟอร์มรายงานการขอรับการประเมินหน่วยคะแนน<br>การศึกษาต่อเนื่องสำหรับผู้ประกอบวิชาชีพสังคมสงเคราะห์รับอนุญาต (ประเภทบุคคล)</h2>
    <h3 style="margin-top:14px">ส่วนที่ 1 การตรวจสอบโดยสำนักงานสภาวิชาชีพสังคมสงเคราะห์</h3>
    <table class="ศตน2-t ศตน2-nogrid"><tbody>
      <tr><td style="width:28%">1. ชื่อ-สกุล</td><td colspan="3">${esc(m.name)}</td></tr>
      <tr><td>2. เลขที่สมาชิกสามัญ</td><td>${esc(m.memberNo || '-')}</td><td>ออกบัตร ${m.cardIssued ? fmt(m.cardIssued) : '-'}</td><td>หมดอายุ ${m.memberExpires ? fmt(m.memberExpires) : '-'}</td></tr>
      <tr><td>3. เลขที่รับใบอนุญาต</td><td>${esc(m.licenseNo)}</td><td>ออก ${m.issued ? fmt(m.issued) : '-'}</td><td>หมดอายุ ${m.expires ? fmt(m.expires) : '-'}</td></tr>
      <tr><td>4. หน่วยงาน</td>${hl('orgName', m.orgName)}</tr>
      <tr><td>เบอร์โทรศัพท์มือถือ</td>${hl('phone', m.phone)}</tr>
      <tr><td>อีเมล</td>${hl('email', m.email)}</tr>
    </tbody></table>
    <h3 style="margin-top:14px">ส่วนที่ 2 การตรวจสอบโดยคณะบุคคลเพื่อประเมินการศึกษาต่อเนื่อง</h3>
    <p class="small">*** ประเภทกิจกรรมการขอรับประเมินการศึกษาต่อเนื่อง ต้องกรอกรายละเอียดผลงานและหน่วยคะแนนที่ได้รับ รวมทั้งระบุหลักฐานที่แนบมาในแบบ ศตน. 2 ให้ครบถ้วน ***</p>
    <table class="ศตน2-t"><thead><tr><th>ชนิดของกิจกรรม</th><th>ผลงานที่ขอประเมิน (ชื่อหลักสูตร/โครงการ/กิจกรรม)</th><th class="num">หมวด 1<br>(40 หน่วย)</th><th class="num">หมวด 2<br>(10 หน่วย)</th><th>หลักฐานที่ส่งประเมิน</th></tr></thead>
    <tbody>${part2}</tbody>
    <tfoot><tr><th colspan="2" class="num">รวม</th><th class="num">${ev.approved.cat1}</th><th class="num">${ev.approved.cat2}</th><th>รวม ${ev.approved.total} หน่วย</th></tr></tfoot></table>
    <div class="small" style="margin-top:14px">*** หากเอกสารไม่ถูกต้องครบถ้วน สำนักงานสภาฯ จะส่งคืนกลับ *** · วันที่ยื่นคำขอ: ${a.at ? fmt(a.at) : '-'} · สถานะ: ${esc(ASSESS_LABEL[a.status || 'IDLE'])}</div>
    <div class="sign"><div>ลงชื่อ ....................................... ผู้ขอประเมิน<br>(${esc(m.name)})</div></div>
  </div>`;
}
/** พิมพ์ ศตน.2 (สมาชิกและผู้ตรวจใช้ร่วมกัน) */
CMDS.printAssess = (mid) => {
  let box = document.getElementById('printArea');
  if (!box) { box = document.createElement('div'); box.id = 'printArea'; document.body.appendChild(box); }
  box.innerHTML = ศตน2Html(mid);
  window.print();
};
function assessFormHtml(mid) {
  return `<h2>แบบประเมินหน่วยคะแนน (ศตน.2) · ตัวอย่างก่อนพิมพ์</h2>
  <div class="ศตน2-preview">${ศตน2Html(mid)}</div>
  <div class="acts"><button class="btn ghost" data-cmd="close">ปิด</button><button class="btn primary" data-cmd="printAssess" data-arg="${mid}">พิมพ์ / บันทึก PDF</button></div>`;
}
FORMS.assessFix = (f) => {
  const a = S.assess[U.mid];
  /* ส่งกลับหลังสภาฯ ขอเอกสาร: คงวันที่ยื่นครั้งแรก (a.at) ไว้ และเก็บประวัติการส่งซ้ำแยก */
  a.status = 'SUBMITTED'; a.resubmits = [...(a.resubmits || []), { at: new Date(S.today), note: f.msg.value }];
  a.comments.push({ by: 'member', userId: null, at: new Date(S.today), text: f.msg.value });
  const asg = userById(a.assigneeId);
  if (asg) mailUser(asg, 'สมาชิกตอบกลับ ศตน.2 · ' + member(U.mid).name, f.msg.value);
  else reviewersNotice('สมาชิกแก้ไขข้อมูลขอประเมิน ศตน.2', member(U.mid).name, 'แก้ไข');
  toast('ส่งข้อมูลที่แก้ไขแล้ว'); render();
};

/* ===== รายงานคะแนน (สมาชิก) · v12 · ตามต้นแบบ "รายงานคะแนน" ===== */
const memberReportRows = (mid) => evalMember(mid).counted.filter(x => x.counted > 0).map(x => {
  const c = S.claims.find(k => k.id === x.id) || {};
  return { code: itemLabel(x.itemCode).split(' · ')[0], title: c.title || '', type: TYPE_LABEL[(ITEM(x.itemCode) || {}).type] || '',
    date: c.activityDate ? fmt(c.activityDate) : '-', cat: CAT_NAME[x.category].split(' · ')[0], counted: x.counted };
});
VIEWS.mReport = () => {
  const mid = U.mid, m = member(mid), ev = evalMember(mid), rows = memberReportRows(mid);
  return `<div class="page-head"><div><h1>รายงานคะแนน</h1><p>คะแนนที่อนุมัติแล้วของ ${esc(m.name)} · ใบอนุญาต ${esc(m.licenseNo)}</p></div>
    <div class="row"><button class="btn" data-cmd="memberReportXlsx">Excel</button><button class="btn primary" data-cmd="printMemberReport">พิมพ์ / PDF</button></div></div>
  <div class="grid g4">
    <div class="card stat"><div class="n">${ev.approved.cat1}</div><div class="l">หมวด 1 · จาก 40 หน่วย</div></div>
    <div class="card stat"><div class="n">${ev.approved.cat2}</div><div class="l">หมวด 2 · จาก 10 หน่วย</div></div>
    <div class="card stat"><div class="n">${ev.approved.total}</div><div class="l">รวมที่นับได้</div></div>
    <div class="card stat"><div class="n">${ev.approved.types.length}</div><div class="l">ประเภทที่มีคะแนน (จาก 4)</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h2 style="margin-bottom:6px">รายการที่นับคะแนน</h2>
    <table><thead><tr><th>ข้อ</th><th>ชื่อกิจกรรม</th><th>ประเภท</th><th>วันที่</th><th>หมวด</th><th class="num">หน่วย</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td class="code">${esc(r.code)}</td><td>${esc(r.title)}</td><td class="small">${esc(r.type)}</td><td class="small">${esc(r.date)}</td><td class="small">${esc(r.cat)}</td><td class="num">${r.counted}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">ยังไม่มีกิจกรรมที่อนุมัติ</td></tr>'}</tbody></table></div>`;
};
CMDS.memberReportXlsx = () => {
  const m = member(U.mid), rows = memberReportRows(U.mid);
  downloadXlsx(`รายงานคะแนน-${m.memberNo}.xls`, 'คะแนน', [['ข้อ', 'ชื่อกิจกรรม', 'ประเภท', 'วันที่', 'หมวด', 'หน่วย'],
    ...rows.map(r => [r.code, r.title, r.type, r.date, r.cat, r.counted])]);
};
CMDS.printMemberReport = () => window.print();
