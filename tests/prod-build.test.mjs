// ตรวจรุ่นใช้งานจริง: build ใหม่ แล้วยืนยันว่าไม่มีข้อมูลหรือข้อความเดโม และตั้งค่าชีตจาก Script Properties
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('รุ่นใช้งานจริงไม่มีข้อมูลเดโม และอ่านรหัสชีตจาก Script Properties', () => {
  execSync('node build.mjs --prod', { stdio: 'pipe' });
  const html = readFileSync('dist-prod/apps-script/index.html', 'utf8');
  const code = readFileSync('dist-prod/apps-script/Code.gs', 'utf8');
  const auth = readFileSync('dist-prod/apps-script/Auth.gs', 'utf8');
  const store = readFileSync('dist-prod/apps-script/Store.gs', 'utf8');

  for (const text of [html, code, auth, store]) {
    for (const w of ['วรรณา', 'นิรันดร์', 'ปัณพร', 'พิมพ์ชนก', 'ธนพล', 'ข้อมูลตัวอย่างเพื่อการนำเสนอ', 'ต้นแบบนำเสนอ', 'วันที่จำลอง', '1cmEH4L69T8MHNX16Q0pSXGxlyPPxnayZ1mRMG2LH0HQ']) {
      assert.ok(!text.includes(w), 'พบข้อความเดโมในรุ่นจริง: ' + w);
    }
  }
  assert.match(html, /const DEMO_MODE = false;/);
  assert.ok(!html.includes('const DEMO_MODE = true;'));
  assert.match(code, /PropertiesService\.getScriptProperties\(\)\.getProperty\('DB_SHEET_ID'\)/);
  assert.ok(!code.includes('function seedDemo'));
  assert.ok(!code.includes('DEMO_RECIPIENT'));
  assert.match(code, /const SUBJECT_PREFIX = '';/);
  assert.match(store, /function saveState\(json, token\)/);
});
