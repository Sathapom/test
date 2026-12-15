// ฐานข้อมูลกิจกรรมที่สภาฯ รับรองแล้ว: คีย์ภายใน การแยกชีต การคำนวณคะแนนจากฐานข้อมูล
// การปรับคะแนนโดยผู้ตรวจ และเกณฑ์เลื่อนระดับรายการรายบุคคลเป็นแถวฐานข้อมูล
//
// กติกาที่ยืนยันแล้ว:
// - ฐานข้อมูลชนะกฎเมื่อค่าขัดกัน กฎใช้เฉพาะส่วนที่ฐานข้อมูลไม่ได้ระบุ (อัตราต่อชั่วโมง)
// - คะแนนเต็มในฐานข้อมูลคือคะแนนที่ได้สำหรับทุกผู้เข้าร่วม ไม่คิดตามชั่วโมงที่เข้าร่วมจริง
// - ผู้ตรวจลดคะแนนได้เฉพาะเมื่อมีเหตุผล และพิมพ์เกินเพดานไม่ได้

import { CATALOG } from './catalog';
import { quoteClaim, resolveCategory } from './engine';

export const APPROVED_DB_VERSION = 'db-1';

export type Cat = 'CAT1' | 'CAT2';

export interface DbRow {
  key: string;
  year: number;
  org: string;
  title: string;
  date: string;            // YYYY-MM-DD ถ้าแปลงได้ ไม่เช่นนั้นเป็นข้อความเดิมที่ normalize แล้ว
  itemCode: string | null; // null = ยังไม่ระบุประเภทกิจกรรมในชีต
  cat1: number;
  cat2: number;
  source: string;
}

/* ---------- งาน 2: normalize และคีย์ภายใน ---------- */

/** ตัดช่องว่างหัวท้าย และยุบช่องว่างทุกชนิด (รวมการขึ้นบรรทัดใหม่และ NBSP) ให้เหลือช่องว่างเดียว */
export function normText(s: string): string {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

/** คีย์ภายใน = ปี|หน่วยงาน|ชื่อโครงการ|วันที่ (YYYY-MM-DD) */
export function dbKey(p: { year: number; org: string; title: string; date: string }): string {
  return `${p.year}|${normText(p.org)}|${normText(p.title)}|${p.date}`;
}

/* ---------- งาน 3: อ่านไฟล์ส่งออกชีต ---------- */

/** แยก CSV ตามมาตรฐาน RFC 4180 รองรับเครื่องหมายคำพูดซ้อนและเซลล์ที่มีการขึ้นบรรทัดใหม่ */
export function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let field = '', row: string[] = [], inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); records.push(row); row = []; field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) { row.push(field); records.push(row); }
  return records;
}

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
/** ปีพุทธศักราชถูกแปลงเป็นคริสต์ศักราช ถ้าค่าน้อยกว่า 2400 ถือว่าเป็นคริสต์ศักราชอยู่แล้ว */
function toCE(y: number): number { return y > 2400 ? y - 543 : y; }

/** แปลงวันที่ภาษาไทยหรือ d/m/พ.ศ. เป็น YYYY-MM-DD ไม่ได้ให้คืน null */
export function parseThaiDate(text: string): string | null {
  const t = normText(text);
  const m1 = t.match(/(\d{1,2})\s+(มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s+(\d{4})/);
  if (m1) return iso(toCE(+m1[3]), MONTHS.indexOf(m1[2]) + 1, +m1[1]);
  const m2 = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m2) return iso(toCE(+m2[3]), +m2[2], +m2[1]);
  return null;
}

/** คะแนนในชีต: ว่างหรือ "-" = ไม่มีคะแนน, ตัวเลข = คะแนน, อื่นๆ = ข้อความที่ระบบอ่านไม่ได้ */
function parsePts(raw: string | undefined): { value: number | null; invalid: boolean } {
  const t = normText(raw ?? '');
  if (t === '' || t === '-') return { value: null, invalid: false };
  if (/^\d+(\.\d+)?$/.test(t)) return { value: +t, invalid: false };
  return { value: null, invalid: true };
}

/** รหัสข้อจากคอลัมน์ประเภทกิจกรรม รองรับรูปแบบ "1.1.2 การทบทวน..." และ "กิจกรรม 3.3" และแมปรหัสย่อย 2.14.2 เป็น 2.14 */
function parseItemCode(raw: string | undefined): string | null {
  const t = normText(raw ?? '');
  const m = t.match(/(\d+(?:\.\d+)*)/);
  if (!m) return null;
  let code = m[1];
  while (code.length > 0) {
    if (CATALOG.some(c => c.code === code)) return code;
    const cut = code.lastIndexOf('.');
    if (cut < 0) break;
    code = code.slice(0, cut);
  }
  return null;
}

export interface ParseResult {
  rows: DbRow[];
  skipped: { sheet: string; id: string; reason: string }[];
}

/**
 * แยกแถวจากชีตหนึ่งชีต ใช้ตำแหน่งคอลัมน์ ไม่ผูกกับชื่อหัวคอลัมน์
 * 0 รหัส · 1 หน่วยงาน · 2 ชื่อโครงการ · 3 วันที่ · 4 หมวด 1 · 5 หมวด 2 · 10 ประเภทกิจกรรม
 */
export function parseSheetRows(sheet: string, records: string[][]): ParseResult {
  const rows: DbRow[] = [];
  const skipped: ParseResult['skipped'] = [];
  const yearMatch = sheet.trim().match(/^(\d{4})/);
  const year = yearMatch ? +yearMatch[1] : NaN;
  for (const r of records) {
    if (r.every(c => normText(c) === '')) continue;
    const id = normText(r[0]);
    if (Number.isNaN(year)) { skipped.push({ sheet, id, reason: 'ไม่ทราบปีจากชื่อชีต' }); continue; }
    const p1 = parsePts(r[4]);
    const p2 = parsePts(r[5]);
    if (p1.invalid || p2.invalid) { skipped.push({ sheet, id, reason: 'คะแนนไม่ใช่ตัวเลข' }); continue; }
    if (p1.value === null && p2.value === null) { skipped.push({ sheet, id, reason: 'ไม่มีคะแนนในหมวดใด' }); continue; }
    const org = normText(r[1]);
    const title = normText(r[2]);
    if (org === '' && title === '') { skipped.push({ sheet, id, reason: 'ไม่มีหน่วยงานและชื่อโครงการ' }); continue; }
    const date = parseThaiDate(r[3] ?? '') ?? normText(r[3] ?? '');
    rows.push({
      key: dbKey({ year, org, title, date }),
      year, org, title, date,
      itemCode: parseItemCode(r[10]),
      cat1: p1.value ?? 0,
      cat2: p2.value ?? 0,
      source: `ชีต ${sheet.trim()}`,
    });
  }
  return { rows, skipped };
}

const NON_POINT_SHEETS = ['name list'];

/** อ่านไฟล์ส่งออกทั้งไฟล์ (หลายชีต แบ่งด้วยบรรทัด "## Sheet name: ...") */
export function parseSheetText(text: string): ParseResult {
  const rows: DbRow[] = [];
  const skipped: ParseResult['skipped'] = [];
  const parts = text.split(/^## Sheet name:/m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const sheet = (nl < 0 ? part : part.slice(0, nl)).trim();
    // ชีตที่เป็นรายชื่อผู้เข้าร่วม ไม่ใช่ตารางกิจกรรมที่มีคะแนน
    if (NON_POINT_SHEETS.includes(sheet)) continue;
    const body = nl < 0 ? '' : part.slice(nl + 1);
    const records = parseCsv(body);
    // บรรทัดหัวตาราง (แถวแรก) ไม่นำเข้า
    const res = parseSheetRows(sheet, records.slice(1));
    rows.push(...res.rows);
    skipped.push(...res.skipped);
  }
  return { rows, skipped };
}

/* ---------- งาน 4: คำนวณคะแนนจากฐานข้อมูลและตัดสินเส้นทาง ---------- */

export interface DbPoints {
  max: number;     // เพดานของแถวในหมวดที่เลือก
  points: number;  // คะแนนที่แสดง = คะแนนเต็มในฐานข้อมูล (ไม่คิดตามชั่วโมง)
  errors: string[];
  explanation: string;
}

/** คะแนนของรายการในฐานข้อมูล แสดงตามเต็มโดยไม่คิดตามชั่วโมงที่เข้าร่วม */
export function quoteFromDb(row: DbRow, category: Cat): DbPoints {
  const pts = category === 'CAT1' ? row.cat1 : row.cat2;
  if (pts <= 0) return { max: 0, points: 0, errors: ['รายการนี้ไม่มีคะแนนในหมวดที่เลือก'], explanation: '' };
  return { max: pts, points: pts, errors: [], explanation: `${pts} หน่วย (ตามฐานข้อมูล)` };
}

export interface SubmissionInput {
  route: 'DB' | 'RULE';
  dbKey?: string;
  dbRows: DbRow[];
  itemCode: string;        // เส้นทาง DB: ใช้เฉพาะเมื่อแถวในฐานข้อมูลยังไม่ระบุประเภท (สมาชิกเลือก)
  variant: string | null;
  hours: number;
  quantity: number;
  category: Cat;
  requestedPoints?: number;
}
export interface SubmissionResult {
  points: number;
  errors: string[];
  source: 'DB' | 'RULE';
  category: Cat;
  itemCode: string | null;
}

/** ตัดสินคะแนนของการยื่นหนึ่งครั้งตามเส้นทาง: DB = เพดานจากฐานข้อมูลในหมวดที่เลือก, RULE = จากกฎ */
export function resolveSubmission(input: SubmissionInput): SubmissionResult {
  if (input.route === 'DB') {
    const row = input.dbRows.find(r => r.key === input.dbKey);
    if (!row) return { points: 0, errors: ['ไม่พบรายการในฐานข้อมูล'], source: 'DB', category: input.category, itemCode: null };
    const itemCode = row.itemCode ?? (input.itemCode || null);
    if (!itemCode) return { points: 0, errors: ['กรุณาเลือกประเภทและชนิดกิจกรรม'], source: 'DB', category: input.category, itemCode: null };
    const q = quoteFromDb(row, input.category);
    if (q.errors.length) return { points: 0, errors: q.errors, source: 'DB', category: input.category, itemCode };
    // สมาชิกใส่หน่วยที่ขอได้ ไม่เกินคะแนนของแถวในหมวดที่เลือก (ว่าง = เต็มตามฐานข้อมูล)
    const requested = input.requestedPoints ?? q.max;
    if (requested <= 0) return { points: 0, errors: ['กรุณาระบุหน่วยที่ขอ'], source: 'DB', category: input.category, itemCode };
    if (requested > q.max) return { points: 0, errors: [`หน่วยที่ขอเกินที่ฐานข้อมูลกำหนด (สูงสุด ${q.max})`], source: 'DB', category: input.category, itemCode };
    return { points: requested, errors: [], source: 'DB', category: input.category, itemCode };
  }
  const category = resolveCategory(input.itemCode, input.category);
  const q = quoteClaim({ itemCode: input.itemCode, variant: input.variant, hours: input.hours, quantity: input.quantity });
  if (q.errors.length) return { points: 0, errors: q.errors, source: 'RULE', category, itemCode: input.itemCode };
  const requested = input.requestedPoints ?? q.max;
  if (requested > q.max) return { points: 0, errors: ['หน่วยที่ขอเกินที่คำนวณได้'], source: 'RULE', category, itemCode: input.itemCode };
  return { points: requested, errors: [], source: 'RULE', category, itemCode: input.itemCode };
}

/* ---------- งาน 5: ปรับคะแนนโดยผู้ตรวจ ---------- */

/** ผู้ตรวจลดได้อย่างเดียวและต้องมีเหตุผล พิมพ์เกินเพดานไม่ได้ */
export function adjustPoints(max: number, requested: number, reason: string | null): { pts: number; error?: string } {
  const req = Number.isFinite(requested) ? Math.max(0, requested) : 0;
  if (req > max) return { pts: max, error: 'คะแนนเกินเพดาน' };
  if (req < max && (!reason || reason.trim() === '')) return { pts: req, error: 'ต้องกรอกเหตุผลเมื่อลดคะแนน' };
  return { pts: req };
}

/* ---------- งาน 6: เกณฑ์เลื่อนระดับรายการรายบุคคลเป็นแถวฐานข้อมูล ---------- */

export interface ApprovedClaimRef { key: string; category: Cat; points: number; claimId: string }
export interface PromotionCandidate { key: string; category: Cat; points: number; count: number; source: string }

/** หาโครงการที่ถูกอนุมัติจากการยื่นรายบุคคลซ้ำกันถึงเกณฑ์ (คีย์ หมวด และคะแนนเหมือนกัน) */
export function promotionCandidate(approved: ApprovedClaimRef[], threshold = 5): PromotionCandidate | null {
  const groups = new Map<string, PromotionCandidate>();
  for (const a of approved) {
    const g = `${a.key}\u0000${a.category}\u0000${a.points}`;
    const e = groups.get(g) ?? { key: a.key, category: a.category, points: a.points, count: 0, source: '' };
    e.count++;
    groups.set(g, e);
  }
  for (const e of groups.values()) {
    if (e.count >= threshold) {
      return { ...e, source: `บันทึกจากระบบ (ยื่นรายบุคคล อนุมัติ ${e.count} ครั้ง)` };
    }
  }
  return null;
}
