// ข้อความในเกมเรียกเครื่องด้วย {fueang} {nut} ... แล้วแทนด้วยชื่อปัจจุบันตอนแสดงผล
// ชื่อตั้งต้นเป็นรหัส เปลี่ยนชื่อเมื่อไร บทพูด เควส และคำใบ้เปลี่ยนตาม
import { DEVICES } from './blocks.js';
export const NAMES = { of: null, farm: null };
export const FARM = 'ไร่เฟืองน้อย', BOT_LEN = 14, FARM_LEN = 22;   // ชื่อไร่ตั้งต้น และความยาวชื่อสูงสุด
export const clean = (t, n) => String(t || '').replace(/[<>&"'`{}]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const RX = new RegExp(`(.?)\\{(${Object.keys(DEVICES).join('|')}|farm)\\}(?=(.?))`, 'gsu'), thai = (c) => /[\u0e00-\u0e7f]/.test(c);
export const nameNow = (id) => (id === 'farm' ? NAMES.farm?.() || FARM : NAMES.of?.(id) || DEVICES[id].name);
// \u2060 กันไม่ให้รหัสขาดบรรทัดตรงขีด
// ไทยติดไทยไม่ต้องเว้น แต่รหัสหรือชื่ออังกฤษที่ติดคำไทยต้องเว้นวรรคให้อ่านออก
export const tx = (s) => (typeof s === 'string' && s.includes('{') ? s.replace(RX, (_, a, id, b) => { const n = nameNow(id).replace(/-/g, '-\u2060'); return a + (thai(a) && !thai(n[0]) ? ' ' : '') + n + (thai(b) && !thai(n.at(-1)) ? ' ' : ''); }) : s);
