/**
 * Rule engine — pure functions, no DB access. Used by:
 *  - member UI (live point preview, dashboard, eligibility)
 *  - reviewers (suggested points, automatic checks)
 *  - ศตน.2 submission (snapshot stored on Assessment.snapshot)
 */
import {
  CATALOG, REQUIREMENTS, SUB_CAPS, getItem, getVariant,
  type ActivityType, type Category, type CatalogItem,
} from './catalog';

export type ClaimStatus = 'DRAFT' | 'SUBMITTED' | 'IN_REVIEW' | 'NEED_INFO' | 'APPROVED' | 'REJECTED' | 'REVOKED';
export const PENDING: ClaimStatus[] = ['SUBMITTED', 'IN_REVIEW', 'NEED_INFO'];

export interface ClaimInput {
  id: string;
  itemCode: string;
  variant?: string | null;
  category: Category;
  activityDate: Date;
  hours?: number | null;
  quantity?: number | null;
  requestedPoints: number;
  approvedPoints?: number | null;
  status: ClaimStatus;
  /** Groups type-1/type-4 claims into the same course for the per-course cap. Defaults to claim id. */
  courseKey?: string | null;
}

export interface License {
  issuedAt: Date;
  expiresAt: Date;
  /** วันหมดอายุบัตรสมาชิก (แยกจากใบอนุญาต) ถ้าไม่ระบุ ไม่ตรวจ */
  membershipExpiresAt?: Date;
}

// ---------------------------------------------------------------- per-claim points

export interface PointQuote {
  /** Maximum points the handbook allows for this single claim (after per-course cap). */
  max: number;
  explanation: string;
  errors: string[];
}

/** Points for one claim before renewal-level caps. */
export function quoteClaim(input: { itemCode: string; variant?: string | null; hours?: number | null; quantity?: number | null }): PointQuote {
  const item = getItem(input.itemCode);
  const v = getVariant(input.itemCode, input.variant);
  const errors: string[] = [];
  let raw = 0;
  let explanation = '';

  if (v.per === 'hour') {
    const hours = input.hours ?? 0;
    if (hours <= 0) errors.push('กรุณาระบุจำนวนชั่วโมง');
    if (item.minHours && hours < item.minHours) errors.push(`ข้อ ${item.code} ต้องไม่น้อยกว่า ${item.minHours} ชั่วโมง`);
    const unit = v.hoursPerUnit ?? 1;
    raw = Math.floor(hours / unit) * v.points;
    explanation = unit === 1 ? `${hours} ชม. × ${v.points} หน่วย` : `${hours} ชม. ÷ ${unit} × ${v.points} หน่วย`;
  } else {
    const qty = Math.max(1, input.quantity ?? 1);
    if (item.minHours && (input.hours ?? 0) < item.minHours) errors.push(`ข้อ ${item.code} ต้องไม่น้อยกว่า ${item.minHours} ชั่วโมง`);
    raw = qty * v.points;
    explanation = qty > 1 ? `${qty} × ${v.points} หน่วย (${v.label})` : `${v.points} หน่วย (${v.label})`;
  }

  let max = raw;
  if (item.capPerCourse && max > item.capPerCourse) {
    explanation += ` → ไม่เกิน ${item.capPerCourse} ต่อหลักสูตร`;
    max = item.capPerCourse;
  }
  return { max, explanation, errors };
}

export function resolveCategory(itemCode: string, chosen: Category): Category {
  return getItem(itemCode).fixedCategory ?? chosen;
}

export function isWithinLicense(date: Date, license: License): boolean {
  return date >= startOfDay(license.issuedAt) && date <= endOfDay(license.expiresAt);
}

// ---------------------------------------------------------------- renewal aggregation

export interface CountedClaim {
  id: string;
  itemCode: string;
  type: ActivityType;
  category: Category;
  claimed: number;
  counted: number;
  trimmed: number;
  notes: string[];
}

export interface ItemUsage {
  code: string;
  short: string;
  type: ActivityType;
  used: number;
  pending: number;
  cap?: number;
}

export interface Evaluation {
  license: License;
  daysToExpiry: number;
  inApplyWindow: boolean;
  /** บัตรสมาชิกยังไม่หมดอายุ (ถ้าหมดต้องไปต่อที่ระบบสมาชิกของสภาฯ ก่อนยื่น ศตน.2) */
  membershipActive: boolean;
  approved: Totals;
  /** Approved + pending (what the member would have if every pending claim were approved as requested). */
  projected: Totals;
  items: ItemUsage[];
  counted: CountedClaim[];
  outOfPeriod: string[];
  waiver: { met: boolean; itemCode?: string };
  conditions: Condition[];
  meetsCredits: boolean;
  canApply: boolean;
}

export interface Totals {
  cat1: number;
  cat2: number;
  total: number;
  types: ActivityType[];
}

export interface Condition {
  key: 'window' | 'cat1' | 'cat2' | 'types' | 'waiver';
  ok: boolean;
  label: string;
  detail: string;
}

/**
 * Apply renewal-level rules to a set of claims:
 *  1. only activities inside the license period count (คู่มือ หน้า 3)
 *  2. per-claim maximum and per-course caps (type 1 and 4)
 *  3. per-item renewal caps, variant sub-caps, maximum number of claims
 *  4. category totals, activity type count, waiver (2.2 ทั้งเล่ม / 3.1)
 * Claims are applied in chronological order so that caps trim the latest claims first.
 */
export function evaluate(claims: ClaimInput[], license: License, today: Date = new Date()): Evaluation {
  const inPeriod = claims.filter((c) => isWithinLicense(c.activityDate, license));
  const outOfPeriod = claims.filter((c) => !isWithinLicense(c.activityDate, license) && c.status !== 'REJECTED').map((c) => c.id);

  const approvedClaims = inPeriod.filter((c) => c.status === 'APPROVED');
  const pendingClaims = inPeriod.filter((c) => PENDING.includes(c.status));

  const approvedRun = aggregate(approvedClaims, (c) => c.approvedPoints ?? c.requestedPoints);
  const projectedRun = aggregate([...approvedClaims, ...pendingClaims], (c) =>
    c.status === 'APPROVED' ? c.approvedPoints ?? c.requestedPoints : c.requestedPoints,
  );

  const items: ItemUsage[] = CATALOG.map((item) => {
    const used = approvedRun.byItem.get(item.code) ?? 0;
    const proj = projectedRun.byItem.get(item.code) ?? 0;
    return { code: item.code, short: item.short, type: item.type, used, pending: round(proj - used), cap: item.capPerRenewal ?? subCapTotal(item) };
  }).filter((u) => u.used > 0 || u.pending > 0);

  const waiverClaim = approvedClaims.find((c) => getVariant(c.itemCode, c.variant).waiver);
  const daysToExpiry = diffDays(today, license.expiresAt);
  const inApplyWindow = daysToExpiry >= 0 && daysToExpiry <= REQUIREMENTS.applyWindowDays;

  const a = approvedRun.totals;
  const conditions: Condition[] = [
    {
      key: 'window', ok: inApplyWindow,
      label: `ใบอนุญาตหมดอายุภายใน ${REQUIREMENTS.applyWindowDays} วัน`,
      detail: daysToExpiry < 0 ? 'ใบอนุญาตหมดอายุแล้ว' : `เหลือ ${daysToExpiry} วัน`,
    },
  ];
  if (waiverClaim) {
    conditions.push({ key: 'waiver', ok: true, label: `ได้รับยกเว้นตามข้อ ${waiverClaim.itemCode}`, detail: 'ครบ 50 หน่วยโดยไม่ต้องมีกิจกรรมอื่น' });
  } else {
    conditions.push(
      { key: 'cat1', ok: a.cat1 >= REQUIREMENTS.cat1, label: `หมวด 1 ครบ ${REQUIREMENTS.cat1} หน่วย`, detail: shortfall(a.cat1, REQUIREMENTS.cat1) },
      { key: 'cat2', ok: a.cat2 >= REQUIREMENTS.cat2, label: `หมวด 2 ครบ ${REQUIREMENTS.cat2} หน่วย`, detail: shortfall(a.cat2, REQUIREMENTS.cat2) },
      { key: 'types', ok: a.types.length >= REQUIREMENTS.minActivityTypes, label: `กิจกรรมอย่างน้อย ${REQUIREMENTS.minActivityTypes} ประเภท`, detail: a.types.length ? `ประเภท ${a.types.join(', ')}` : 'ยังไม่มี' },
    );
  }
  const membershipActive = !license.membershipExpiresAt || today <= endOfDay(license.membershipExpiresAt);
  const meetsCredits = conditions.filter((c) => c.key !== 'window').every((c) => c.ok);

  return {
    license, daysToExpiry, inApplyWindow, membershipActive,
    approved: a, projected: projectedRun.totals,
    items, counted: approvedRun.counted, outOfPeriod,
    waiver: { met: !!waiverClaim, itemCode: waiverClaim?.itemCode },
    conditions, meetsCredits, canApply: inApplyWindow && meetsCredits && membershipActive,
  };
}

function aggregate(claims: ClaimInput[], pointsOf: (c: ClaimInput) => number) {
  const sorted = [...claims].sort((x, y) => x.activityDate.getTime() - y.activityDate.getTime());
  const byItem = new Map<string, number>();
  const bySubCap = new Map<string, number>();
  const byCourse = new Map<string, number>();
  const claimCount = new Map<string, number>();
  const counted: CountedClaim[] = [];
  const typeSet = new Set<ActivityType>();
  let cat1 = 0;
  let cat2 = 0;

  for (const c of sorted) {
    const item = getItem(c.itemCode);
    const v = getVariant(c.itemCode, c.variant);
    const notes: string[] = [];
    const claimed = pointsOf(c);
    const quote = quoteClaim(c);
    let pts = Math.min(claimed, quote.max);
    if (pts < claimed) notes.push(`เกินสิทธิ์ต่อรายการ (สูงสุด ${quote.max})`);

    if (item.capPerCourse) {
      const key = `${item.code}:${c.courseKey ?? c.id}`;
      const used = byCourse.get(key) ?? 0;
      const room = Math.max(0, item.capPerCourse - used);
      if (pts > room) { notes.push(`ไม่เกิน ${item.capPerCourse} ต่อหลักสูตร`); pts = room; }
      byCourse.set(key, used + pts);
    }
    if (item.maxClaims) {
      const n = claimCount.get(item.code) ?? 0;
      if (n >= item.maxClaims) { notes.push(`นับได้ ${item.maxClaims} รายการต่อการต่ออายุ`); pts = 0; }
      claimCount.set(item.code, n + 1);
    }
    if (v.subCapGroup) {
      const cap = SUB_CAPS[v.subCapGroup];
      const used = bySubCap.get(v.subCapGroup) ?? 0;
      const room = Math.max(0, cap - used);
      if (pts > room) { notes.push(`${v.label} รวมไม่เกิน ${cap}`); pts = room; }
      bySubCap.set(v.subCapGroup, used + pts);
    }
    if (item.capPerRenewal) {
      const used = byItem.get(item.code) ?? 0;
      const room = Math.max(0, item.capPerRenewal - used);
      if (pts > room) { notes.push(`ข้อ ${item.code} รวมไม่เกิน ${item.capPerRenewal}`); pts = room; }
    }

    pts = round(pts);
    byItem.set(item.code, round((byItem.get(item.code) ?? 0) + pts));
    const category = item.fixedCategory ?? c.category;
    if (pts > 0) {
      typeSet.add(item.type);
      if (category === 'CAT1') cat1 += pts; else cat2 += pts;
    }
    counted.push({ id: c.id, itemCode: item.code, type: item.type, category, claimed, counted: pts, trimmed: round(claimed - pts), notes });
  }

  const types = [...typeSet].sort();
  return { byItem, counted, totals: { cat1: round(cat1), cat2: round(cat2), total: round(cat1 + cat2), types } as Totals };
}

// ---------------------------------------------------------------- helpers

/** How much more room an item has this renewal — used by the "add activity" preview. */
export function remainingForItem(evaluation: Evaluation, itemCode: string): number | undefined {
  const item = getItem(itemCode);
  const cap = item.capPerRenewal ?? subCapTotal(item);
  if (cap === undefined) return undefined;
  const usage = evaluation.items.find((i) => i.code === itemCode);
  return Math.max(0, cap - (usage ? usage.used + usage.pending : 0));
}

function subCapTotal(item: CatalogItem): number | undefined {
  const groups = [...new Set(item.variants.map((v) => v.subCapGroup).filter(Boolean))] as string[];
  return groups.length ? groups.reduce((s, g) => s + SUB_CAPS[g], 0) : undefined;
}

function shortfall(have: number, need: number) {
  return have >= need ? `${have} หน่วย` : `ขาด ${round(need - have)}`;
}
function round(n: number) { return Math.round(n * 100) / 100; }
function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function endOfDay(d: Date) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; }
export function diffDays(from: Date, to: Date) {
  return Math.floor((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}
