// สร้างข้อมูลตั้งต้น src/js/00-approved-db-seed.js จากไฟล์ส่งออกชีต (รูปแบบ "## Sheet name: ...")
// ใช้: node tools/import-sheet.mjs <ไฟล์ส่งออก.txt>
// ต้อง build ก่อน (npm run build) เพราะใช้ตรรกะจาก build/rules/approvedDb.js
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../build/rules/approvedDb.js');

const input = process.argv[2];
if (!input) { console.error('ใช้: node tools/import-sheet.mjs <ไฟล์ส่งออก.txt>'); process.exit(1); }

const { rows, skipped } = A.parseSheetText(readFileSync(input, 'utf8'));

// คีย์ซ้ำในชีตเดียวกันหรือข้ามชีต: เก็บแถวแรกไว้ และรายงานจำนวนที่ตัดทิ้ง
const seen = new Set();
const unique = [];
const duplicates = [];
for (const r of rows) {
  if (seen.has(r.key)) { duplicates.push(r); continue; }
  seen.add(r.key);
  unique.push(r);
}

const bySheet = {};
for (const r of unique) bySheet[r.source] = (bySheet[r.source] || 0) + 1;
console.log('นำเข้า', unique.length, 'แถว · ข้าม', skipped.length, '· คีย์ซ้ำที่ตัดทิ้ง', duplicates.length);
for (const [s, c] of Object.entries(bySheet)) console.log('  ', s, c);
for (const s of skipped) console.log('  ข้าม', s.sheet, s.id, '—', s.reason);
for (const d of duplicates) console.log('  ซ้ำ', d.source, d.key.slice(0, 80));

const body = `/* สร้างโดย tools/import-sheet.mjs · ห้ามแก้ด้วยมือ */\nconst APPROVED_DB_SEED = ${JSON.stringify(unique, null, 0)};\n`;
writeFileSync('src/js/00-approved-db-seed.js', body, 'utf8');
console.log('เขียน src/js/00-approved-db-seed.js', (body.length / 1024).toFixed(0), 'KB');
