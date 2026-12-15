import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = vm.createContext({});
vm.runInContext(readFileSync('src/js/00-access.js', 'utf8'), ctx);
const run = (code) => vm.runInContext(code, ctx);

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('ok -', name); };

t('REVIEWER becomes ADMIN with subRole REVIEWER', () => {
  const u = run(`normalizeUser({id:'U1', role:'REVIEWER', name:'x'})`);
  assert.equal(u.role, 'ADMIN'); assert.equal(u.subRole, 'REVIEWER');
});
t('ADMIN without subRole gets subRole ADMIN', () => {
  const u = run(`normalizeUser({id:'U0', role:'ADMIN'})`);
  assert.equal(u.subRole, 'ADMIN');
});
t('MEMBER and ORG are untouched', () => {
  const m = run(`normalizeUser({id:'M1', role:'MEMBER'})`);
  assert.equal(m.role, 'MEMBER'); assert.equal(m.subRole, undefined);
  const o = run(`normalizeUser({id:'U4', role:'ORG'})`);
  assert.equal(o.role, 'ORG'); assert.equal(o.subRole, undefined);
});
t('normalizeState fills reviewerMenus with defaults', () => {
  const s = run(`normalizeState({users:[{id:'U1', role:'REVIEWER'}]})`);
  assert.equal(JSON.stringify(s.reviewerMenus), JSON.stringify(run('DEFAULT_REVIEWER_MENUS')));
  assert.equal(s.users[0].subRole, 'REVIEWER');
});
t('normalizeState keeps existing reviewerMenus', () => {
  const s = run(`normalizeState({users:[], reviewerMenus:['rReport']})`);
  assert.equal(JSON.stringify(s.reviewerMenus), JSON.stringify(['rReport']));
});

const NAV_IDS = ['mDash','aAssign','rQueue','rCourses','rAssess','rMembers','rRevoke','rReport','pSearch','aOrgs','aUsers'];
t('admin sees every nav id', () => {
  const v = run(`visibleViews({subRole:'ADMIN'}, ['rQueue'], ${JSON.stringify(NAV_IDS)})`);
  assert.equal(JSON.stringify(v), JSON.stringify(NAV_IDS));
});
t('reviewer sees only configured non-locked ids', () => {
  const v = run(`visibleViews({subRole:'REVIEWER'}, ['rQueue','rReport','aAssign'], ${JSON.stringify(NAV_IDS)})`);
  assert.equal(JSON.stringify(v), JSON.stringify(['rQueue','rReport']));
});
t('reviewer never gets a locked admin view even if configured', () => {
  const v = run(`visibleViews({subRole:'REVIEWER'}, ['aUsers','aOrgs'], ${JSON.stringify(NAV_IDS)})`);
  assert.equal(v.length, 0);
});
t('sanitizeReviewerMenus drops locked ids', () => {
  assert.equal(JSON.stringify(run(`sanitizeReviewerMenus(['aAssign','rReport','aUsers'])`)), JSON.stringify(['rReport']));
});
t('sanitizeReviewerMenus never returns empty', () => {
  assert.equal(JSON.stringify(run(`sanitizeReviewerMenus(['aAssign'])`)), JSON.stringify(['rQueue']));
  assert.equal(JSON.stringify(run(`sanitizeReviewerMenus([])`)), JSON.stringify(['rQueue']));
});

console.log(`roles: ${pass}/${pass} passed`);
