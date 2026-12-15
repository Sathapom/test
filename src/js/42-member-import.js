/* ---------- นำเข้ารายชื่อสมาชิกจากไฟล์ CSV (เจ้าหน้าที่ผู้ดูแลระบบ) ----------
 * ขั้นที่ 1 ตรวจไฟล์ (previewMemberImport) ยังไม่เขียนอะไร · ขั้นที่ 2 กดนำเข้า (importMembers)
 * ก่อนนำเข้า บันทึกสถานะปัจจุบันก่อน แล้วโหลดสถานะใหม่จากชีต เพื่อไม่ให้ข้อมูลเก่าทับสมาชิกที่เพิ่งนำเข้า
 */
let MEMBER_IMPORT = null;        // {text, name, preview} ของไฟล์ที่เลือกล่าสุด
let MEMBER_IMPORT_BUSY = false;  // ระหว่างนำเข้า ห้ามส่งสถานะเก่าไปบันทึกทับ

const MEMBER_IMPORT_HELP = [
  ['รหัสสมาชิก', 'จำเป็น · ใช้เป็นกุญแจอ้างอิง ห้ามซ้ำ'],
  ['คำนำหน้า', 'ไม่บังคับ'],
  ['ชื่อ-นามสกุล', 'จำเป็น'],
  ['เลขใบอนุญาต', 'จำเป็น · ตัวเลขเท่านั้น (ตั้งรูปแบบเซลล์เป็น Text ใน Excel เพื่อไม่ให้เลข 0 นำหน้าหาย)'],
  ['เลขบัตรประชาชน', 'จำเป็น · 13 หลัก'],
  ['อีเมล', 'จำเป็น · ใช้รับรหัส OTP'],
  ['เบอร์โทร', 'ไม่บังคับ'],
  ['ประเภทสมาชิก', 'ไม่บังคับ'],
  ['วันที่ออกใบอนุญาต', 'ไม่บังคับ · วว/ดด/ปปปป'],
  ['วันหมดอายุ', 'จำเป็น · วว/ดด/ปปปป'],
  ['สถานะ', 'ไม่บังคับ · ใช้งาน หรือ ระงับ (ว่าง = ใช้งาน)'],
];

VIEWS.aMembers = () => {
  const head = `<div class="page-head"><div><h1>นำเข้าสมาชิก</h1><p>อัปโหลดไฟล์ CSV จากระบบสมาชิก (ไฟล์ Excel ให้บันทึกเป็น CSV UTF-8 ก่อน) ระบบจะตรวจทุกแถวก่อน ถ้ามีแถวผิดแม้แถวเดียวจะไม่นำเข้าเลย รหัสสมาชิกที่มีอยู่แล้วจะถูกอัปเดต</p></div></div>`;
  if (!HAS_SERVER()) return head + `<div class="card"><p>ต้องเชื่อมต่อระบบจริงก่อนจึงนำเข้าสมาชิกได้</p></div>`;
  const p = MEMBER_IMPORT && MEMBER_IMPORT.preview;
  const result = !MEMBER_IMPORT ? '' : (p ? `
    <div class="card" style="margin-top:12px">
      <h2 style="margin-bottom:6px">ผลการตรวจไฟล์ · ${esc(MEMBER_IMPORT.name)}</h2>
      <p>ทั้งหมด ${p.total} แถว · สมาชิกใหม่ ${p.created} · อัปเดตของเดิม ${p.updated} · แถวที่ผิด ${p.errorCount}</p>
      ${p.errorCount ? `<p style="color:#B91C1C;margin:8px 0">ต้องแก้ไฟล์ให้ถูกต้องทั้งหมดก่อนจึงจะนำเข้าได้ (แสดงสูงสุด 200 แถวแรก)</p>
        <table><thead><tr><th>แถวที่</th><th>ปัญหา</th></tr></thead><tbody>${p.errors.map(e => `<tr><td>${e.row}</td><td>${esc(e.message)}</td></tr>`).join('')}</tbody></table>` : ''}
      <div class="row" style="margin-top:10px">
        <button class="btn ghost" type="button" data-cmd="memberCancel">ยกเลิก</button>
        ${p.errorCount ? '' : `<button class="btn primary" type="button" data-cmd="memberCommit" ${MEMBER_IMPORT_BUSY ? 'disabled' : ''}>นำเข้า ${p.total} แถว</button>`}
      </div>
    </div>` : `<div class="card" style="margin-top:12px"><p>กำลังตรวจไฟล์ ${esc(MEMBER_IMPORT.name)}…</p></div>`);
  return head + `
  <div class="grid g2">
    <form class="card" data-form="memberPreview"><h2 style="margin-bottom:8px">1 · เลือกไฟล์ CSV</h2>
      <div class="field"><label>ไฟล์รายชื่อสมาชิก (.csv)</label><input type="file" name="file" accept=".csv,text/csv" required></div>
      <div class="row"><button class="btn primary" type="submit" ${MEMBER_IMPORT_BUSY ? 'disabled' : ''}>ตรวจไฟล์</button></div>
    </form>
    <div class="card"><h2 style="margin-bottom:8px">คอลัมน์ที่ต้องมีในไฟล์ (หัวตารางต้องตรงทุกคำ)</h2>
      <table><thead><tr><th>หัวคอลัมน์</th><th>หมายเหตุ</th></tr></thead>
      <tbody>${MEMBER_IMPORT_HELP.map(([h, n]) => `<tr><td>${esc(h)}</td><td>${esc(n)}</td></tr>`).join('')}</tbody></table>
    </div>
  </div>${result}`;
};

FORMS.memberPreview = (f) => {
  const file = f.file && f.file.files && f.file.files[0];
  if (!file) return toast('เลือกไฟล์ก่อน');
  const reader = new FileReader();
  reader.onload = () => {
    MEMBER_IMPORT = { text: String(reader.result), name: file.name, preview: null };
    render();
    callServer('previewMemberImport', [MEMBER_IMPORT.text])
      .then((r) => { if (MEMBER_IMPORT) MEMBER_IMPORT.preview = r; render(); })
      .catch((e) => { MEMBER_IMPORT = null; render(); toast('ตรวจไฟล์ไม่สำเร็จ: ' + e.message); });
  };
  reader.onerror = () => toast('อ่านไฟล์ไม่สำเร็จ');
  reader.readAsText(file, 'UTF-8');
};

CMDS.memberCancel = () => { MEMBER_IMPORT = null; render(); };

CMDS.memberCommit = () => {
  if (MEMBER_IMPORT_BUSY || !MEMBER_IMPORT || !MEMBER_IMPORT.preview || MEMBER_IMPORT.preview.errorCount) return;
  MEMBER_IMPORT_BUSY = true;
  clearTimeout(SYNC_T);
  render();
  const text = MEMBER_IMPORT.text;
  callServer('saveState', [JSON.stringify(S)])
    .then(() => callServer('importMembers', [text]))
    .then((r) => callServer('loadState', []).then((json) => {
      if (json) S = normalizeState(JSON.parse(json, reviveDates));
      if (!DEMO_MODE) S.today = new Date();
      MEMBER_IMPORT = null;
      toast(`นำเข้าแล้ว: สมาชิกใหม่ ${r.created} · อัปเดต ${r.updated}`);
    }))
    .catch((e) => toast('นำเข้าไม่สำเร็จ: ' + e.message))
    .finally(() => { MEMBER_IMPORT_BUSY = false; render(); });
};
