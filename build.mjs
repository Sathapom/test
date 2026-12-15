// Build: compile the real rules (catalog.ts + engine.ts) to CommonJS, bundle with the app
// into a single HTML file, and write it for GitHub Pages (docs/) and Apps Script (apps-script/).
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { existsSync } from 'node:fs';
// ต้องติดตั้ง TypeScript ในโฟลเดอร์โปรเจกต์ก่อน (npm install) เพื่อให้ได้เวอร์ชันที่ตรงกับ package.json
if (!existsSync('node_modules/typescript')) {
  console.error('ยังไม่ได้ติดตั้ง TypeScript — รันคำสั่ง "npm install" ในโฟลเดอร์นี้ก่อน แล้วค่อยรัน "node build.mjs" อีกครั้ง');
  process.exit(1);
}
const TSC = process.env.TSC || 'npx --no-install tsc';
execSync(`${TSC} --module commonjs --target ES2019 --skipLibCheck --outDir build/rules src/rules/catalog.ts src/rules/engine.ts src/rules/approvedDb.ts`, { stdio: 'inherit' });

// รุ่นที่ build: ปกติ = รุ่นเดโม (docs/ + apps-script/ ของตัวอย่าง) · --prod = รุ่นใช้งานจริง (dist-prod/ ไม่มีข้อมูลตัวอย่าง)
const PROD = process.argv.includes('--prod');
const FORBIDDEN_PROD = ['(ต้นแบบ)', 'ชีตว่าง · บันทึกข้อมูล demo', '(ตัวอย่าง)', 'ข้อมูลตัวอย่างเพื่อการนำเสนอ', 'ต้นแบบ · Demo', 'ต้นแบบนำเสนอ', 'วันที่จำลอง', 'ตัวอย่างสมาชิก', 'seedDemo', 'DEMO_RECIPIENT', '.demo@', 'วรรณา', 'นิรันดร์', 'ปัณพร', 'พิมพ์ชนก', 'ธนพล', 'กาญจนา', 'สุดา', 'ชัยวัฒน์', 'มาลี', 'วีระ', 'สมศรี', 'มูลนิธิฯ', '1cmEH4L69T8MHNX16Q0pSXGxlyPPxnayZ1mRMG2LH0HQ'];

const strip = (s) => s.replace(/Object\.defineProperty\(exports, "__esModule".*?\n/, '');
const catalog = strip(readFileSync('build/rules/catalog.js', 'utf8'));
const engine = strip(readFileSync('build/rules/engine.js', 'utf8'));
const approvedDb = strip(readFileSync('build/rules/approvedDb.js', 'utf8'));

const rulesBundle = `
var RULES = (function () {
  var mods = {};
  function req(name) { return mods[name.replace(/^\\.\\//, '')]; }
  var m1 = { exports: {} };
  (function (exports, require, module) {
${catalog}
  })(m1.exports, req, m1);
  mods.catalog = m1.exports;
  var m2 = { exports: {} };
  (function (exports, require, module) {
${engine}
  })(m2.exports, req, m2);
  mods.engine = m2.exports;
  var m3 = { exports: {} };
  (function (exports, require, module) {
${approvedDb}
  })(m3.exports, req, m3);
  mods.approvedDb = m3.exports;
  return Object.assign({}, mods.catalog, mods.engine, mods.approvedDb);
})();
`;

// ไฟล์ .demo.js เฉพาะรุ่นเดโม และ .prod.js เฉพาะรุ่นใช้งานจริง (ที่เหลือใช้ร่วมกัน)
const jsFiles = readdirSync('src/js').filter((f) => f.endsWith('.js') && (PROD ? !f.includes('.demo.') : !f.includes('.prod.'))).sort();
const app = jsFiles.map((f) => `\n/* ---- ${f} ---- */\n` + readFileSync(join('src/js', f), 'utf8')).join('\n');
const css = readFileSync('src/css/app.css', 'utf8');
const tpl = readFileSync('src/index.template.html', 'utf8');
let html = tpl.replace('/*@CSS@*/', () => css).replace('/*@JS@*/', () => rulesBundle + '\n' + app);

mkdirSync('docs', { recursive: true });
mkdirSync('apps-script', { recursive: true });
// โลโก้ไม่อยู่ในไฟล์ที่ส่งมา (src/assets ว่าง) จึงใช้ภาพโปร่งใส 1×1 แทนเมื่อไม่พบไฟล์ เพื่อให้ build ผ่าน
const LOGO_PATH = 'src/assets/logo-swpc.png';
const LOGO = 'data:image/png;base64,' + (existsSync(LOGO_PATH) ? readFileSync(LOGO_PATH).toString('base64') : 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=');
if (!existsSync(LOGO_PATH)) console.warn('คำเตือน: ไม่พบ ' + LOGO_PATH + ' ใช้โลโก้ว่างแทน');
html = html.split('/*@LOGO@*/').join(LOGO);
if (PROD) { buildProd(html); process.exit(0); }
writeFileSync('docs/index.html', html);
writeFileSync('apps-script/index.html', html);
// config.js คือไฟล์ที่ผู้ใช้แก้ URL เอง จึงสร้างเฉพาะตอนยังไม่มี ไม่ทับค่าเดิม
if (!existsSync('docs/config.js')) {
  writeFileSync('docs/config.js', "// ใส่ URL ของ Apps Script Web App (ลงท้ายด้วย /exec) ระหว่างเครื่องหมายคำพูด\n// ค่าว่าง = โหมดจำลอง (ข้อมูลอยู่ในเบราว์เซอร์ ไม่ลงชีต)\nwindow.CPD_API_URL = '';\n");
}
console.log('built', (html.length / 1024).toFixed(0) + ' KB', 'from', jsFiles.join(', '));

/* ---------- รุ่นใช้งานจริง ---------- */
function buildProd(htmlText) {
  const OUT = 'dist-prod';
  mkdirSync(join(OUT, 'apps-script'), { recursive: true });
  const code = prodCode(readFileSync('apps-script/Code.gs', 'utf8'));
  const files = {
    [join(OUT, 'apps-script', 'index.html')]: htmlText.replace(' (ต้นแบบ)</title>', '</title>'),          // ไฟล์หน้าเว็บใน Apps Script (ชื่อ index.html)
    [join(OUT, 'apps-script', 'Code.gs')]: code,
    [join(OUT, 'apps-script', 'Auth.gs')]: readFileSync('apps-script/Auth.gs', 'utf8').replace(/ \(ต้นแบบ\)/g, ''),
    [join(OUT, 'apps-script', 'Store.gs')]: readFileSync('apps-script/Store.gs', 'utf8'),
  };
  const bad = [];
  for (const [path, text] of Object.entries(files)) {
    writeFileSync(path, text);
    text.split('\n').forEach((line, i) => {
      FORBIDDEN_PROD.forEach((w) => { if (line.includes(w)) bad.push(`${path}:${i + 1} มี "${w}"`); });
    });
  }
  if (bad.length) {
    console.error('รุ่นใช้งานจริงยังมีข้อมูลหรือข้อความเดโม:\n' + bad.slice(0, 40).join('\n'));
    process.exit(1);
  }
  console.log('built production →', OUT + '/apps-script', '(' + (htmlText.length / 1024).toFixed(0) + ' KB index.html)');
}

/** Code.gs ของรุ่นใช้งานจริง: ใช้รหัสชีตจาก Script Properties, ไม่มี seedDemo และไม่มีอีเมลต้นแบบ */
function prodCode(src) {
  const head = `/**
 * Apps Script backend ระบบการศึกษาต่อเนื่อง สภาวิชาชีพสังคมสงเคราะห์ (รุ่นใช้งานจริง)
 * ก่อนใช้งาน: ตั้งค่า Script Property ชื่อ DB_SHEET_ID เป็นรหัสชีตฐานข้อมูล (ดู PROD_DEPLOY.md)
 */
`;
  let out = head + src.slice(src.indexOf('const DB_SHEET_ID'));
  const one = (re, to) => { const before = out; out = out.replace(re, to); if (out === before) throw new Error('ไม่พบข้อความที่ต้องแก้: ' + re); };
  one(/const DB_SHEET_ID = '[^']*';/, "const DB_SHEET_ID = PropertiesService.getScriptProperties().getProperty('DB_SHEET_ID') || '';");
  one(/^const DEMO_RECIPIENT = .*\n/m, '');
  one(/const SUBJECT_PREFIX = '[^']*';/, "const SUBJECT_PREFIX = '';");
  one(/const to = DEMO_RECIPIENT \|\| payload\.to;/, 'const to = payload.to;');
  one(/ \(ต้นแบบ\)/g, '');
  // ตัดฟังก์ชันล้างข้อมูลเดโม (seedDemo) และคำอธิบายของมัน
  const a = out.indexOf('/**\n * seedDemo()');
  if (a < 0) throw new Error('ไม่พบ seedDemo');
  const b = out.indexOf('\n}\n', out.indexOf('function seedDemo()')) + 3;
  out = out.slice(0, a) + out.slice(b);
  one(/^ \*.*seedDemo.*\n/mg, '');
  one("    const req = JSON.parse(", "    if (!DB_SHEET_ID) throw new Error('ยังไม่ได้ตั้งค่า DB_SHEET_ID ใน Script Properties');\n    const req = JSON.parse(");
  return out;
}
