/* ---------- ตั้งค่าการเชื่อมต่อ ----------
 * URL ของ Apps Script Web App ตั้งในไฟล์ config.js ข้างๆ index.html (ไม่ต้อง build ใหม่)
 * ค่าว่าง = โหมดจำลอง (ข้อมูลอยู่ในเบราว์เซอร์ ไม่ลงชีต)
 */
const CPD_API_URL = (typeof window !== 'undefined' && window.CPD_API_URL) || '';
