/* =====================================================================
   บทบาท สถานะย่อยของเจ้าหน้าที่สภาฯ และเมนูที่ผู้ตรวจเห็น (ฟังก์ชันบริสุทธิ์ ไม่แตะ DOM)
   ตั้งชื่อไฟล์ 00-access.js เพื่อให้โหลดก่อน 00-core.js (seed() ถูกเรียกระดับบนสุดตอนโหลด)
   ===================================================================== */
const SUB_ROLE = { ADMIN: 'ADMIN', REVIEWER: 'REVIEWER' };
const LOCKED_ADMIN_VIEWS = ['aAssign', 'aAssigned', 'aOrgs', 'aMembers', 'aImports', 'aUsers', 'aAnn', 'aMail'];
const DEFAULT_REVIEWER_MENUS = ['rQueue', 'rCourses', 'rAssess', 'rMembers', 'rRevoke', 'rReport', 'pSearch'];

function normalizeUser(u) {
  if (u.role === 'REVIEWER') return { ...u, role: 'ADMIN', subRole: SUB_ROLE.REVIEWER };
  if (u.role === 'ADMIN' && !u.subRole) return { ...u, subRole: SUB_ROLE.ADMIN };
  return u;
}

function normalizeState(s) {
  const users = (s.users || []).map(normalizeUser);
  const reviewerMenus = Array.isArray(s.reviewerMenus) && s.reviewerMenus.length
    ? s.reviewerMenus.slice() : DEFAULT_REVIEWER_MENUS.slice();
  const approvedDbAdded = Array.isArray(s.approvedDbAdded) ? s.approvedDbAdded : [];
  const dbTypes = s.dbTypes && typeof s.dbTypes === 'object' ? s.dbTypes : {};
  return { ...s, users, reviewerMenus, approvedDbAdded, dbTypes };
}

function visibleViews(user, reviewerMenus, navIds) {
  if (!user) return navIds.slice();
  if (user.subRole === SUB_ROLE.ADMIN) return navIds.slice();
  if (user.subRole === SUB_ROLE.REVIEWER) {
    return navIds.filter((id) => reviewerMenus.includes(id) && !LOCKED_ADMIN_VIEWS.includes(id));
  }
  return navIds.slice();
}

function sanitizeReviewerMenus(ids) {
  const kept = (ids || []).filter((id) => !LOCKED_ADMIN_VIEWS.includes(id));
  return kept.length ? kept : ['rQueue'];
}
