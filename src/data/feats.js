// ความสำเร็จ: ตราแยกจากเควส ปลดเองเมื่อทำได้ตามเป้า ได้เหรียญเล็กน้อยกับชื่อเสียง (ถ้าเปิดระบบชื่อเสียงแล้ว)
// v(sim) คืนค่าที่ทำได้ตอนนี้ เทียบกับ n
import { DISHES } from './items.js';
const DAY = 300;
import { TASKS } from './after.js';

const st = (k) => (s) => s.s.stats?.[k] || 0, made = (k) => (s) => s.s.made?.[k] || 0;
const bots = (s) => s.bots().length, dishes = (s) => Object.keys(DISHES).reduce((a, k) => a + (s.s.made?.[k] || 0), 0);
const menus = (s) => Object.keys(DISHES).filter((k) => s.s.made?.[k]).length;
const trophies = (s) => ['trophy1', 'trophy2', 'trophy3', 'trophy4', 'trophy5'].filter((k) => s.spots[k]).length;
const tasks = (s) => { const a = s.af; return a ? TASKS.reduce((n, T) => n + (a.t[T.id] || 0), 0) : 0; };

export const FEAT_CATS = [['farm', 'ในแปลง'], ['crew', 'ทีมหุ่น'], ['kitchen', 'ครัวและโรงงาน'], ['town', 'ไร่กับเมือง']];
export const FEATS = [
  { id: 'h1', tier: 'b', cat: 'farm', ic: 'basket', name: 'ผักต้นแรก', desc: 'เก็บผักได้ครั้งแรก', v: st('harvest'), n: 1 },
  { id: 'h500', tier: 's', cat: 'farm', ic: 'basket', name: 'มือเก็บผัก', desc: 'เก็บผักครบ 500 ต้น', v: st('harvest'), n: 500 },
  { id: 'h5k', tier: 'g', cat: 'farm', ic: 'barn', name: 'ยุ้งไม่เคยว่าง', desc: 'เก็บผักครบ 5,000 ต้น', v: st('harvest'), n: 5000 },
  { id: 'till', tier: 's', cat: 'farm', ic: 'hoe', name: 'ดินร่วนซุย', desc: 'พรวนดินครบ 1,000 ช่อง', v: st('till'), n: 1000 },
  { id: 'off', tier: 's', cat: 'farm', ic: 'sun', name: 'ผักนอกฤดู', desc: 'เก็บผักนอกฤดูครบ 100 ต้น', v: st('offseason'), n: 100 },
  { id: 'chop', tier: 'b', cat: 'farm', ic: 'axe', name: 'คนตัดไม้', desc: 'โค่นต้นไม้ครบ 50 ต้น', v: st('chop'), n: 50 },
  { id: 'snow', tier: 's', cat: 'farm', ic: 'drops', name: 'ไร่ใต้หิมะ', desc: 'เก็บผักในอุโมงค์ระหว่างหิมะตกครบ 30 ต้น', v: st('snowpick'), n: 30 },
  { id: 'steps', tier: 's', cat: 'crew', ic: 'flag', name: 'เดินทั่วไร่', desc: 'หุ่นทุกตัวเดินรวมกันครบ 20,000 ช่อง', v: st('steps'), n: 20000 },
  { id: 'b4', tier: 'b', cat: 'crew', ic: 'gearw', name: 'ทีมงานครบมือ', desc: 'มีหุ่นไถ 4 ตัว', v: bots, n: 4 },
  { id: 'b6', tier: 's', cat: 'crew', ic: 'gearw', name: 'ครอบครัวเฟือง', desc: 'มีหุ่นไถ 6 ตัว', v: bots, n: 6 },
  { id: 'bee', tier: 'g', cat: 'crew', ic: 'star', name: 'หุ่นรุ่นพี่', desc: 'ประกอบ B-01 สำเร็จ', v: (s) => (s.s.devs.bee ? 1 : 0), n: 1 },
  { id: 'parts', tier: 'g', cat: 'crew', ic: 'wrench', name: 'นักสะสมอะไหล่', desc: 'มีชิ้นส่วนหุ่นครบ 30 แบบ', v: (s) => s.s.parts.length, n: 30 },
  { id: 'dish', tier: 's', cat: 'kitchen', ic: 'pot', name: 'ครัวไม่เคยดับ', desc: 'ทำอาหารครบ 300 จาน', v: dishes, n: 300 },
  { id: 'menu', tier: 'g', cat: 'kitchen', ic: 'book', name: 'ลองทุกเมนู', desc: 'ทำอาหารได้ครบทุกเมนู', v: menus, n: Object.keys(DISHES).length },
  { id: 'egg', tier: 's', cat: 'kitchen', ic: 'egg', name: 'ไข่เต็มตะกร้า', desc: 'เก็บไข่ไก่ครบ 500 ฟอง', v: made('egg'), n: 500 },
  { id: 'honey', tier: 's', cat: 'kitchen', ic: 'drop', name: 'หวานฉ่ำ', desc: 'เก็บน้ำผึ้งครบ 50 ขวด', v: made('honey'), n: 50 },
  { id: 'belt', tier: 's', cat: 'kitchen', ic: 'loop', name: 'ของไหลเอง', desc: 'สายพานส่งของเข้าเครื่องครบ 200 ชิ้น', v: st('belt'), n: 200 },
  { id: 'rich', tier: 'g', cat: 'town', ic: 'shop', name: 'เศรษฐีไร่', desc: 'มีเงินในกระเป๋า 50,000 พร้อมกัน', v: (s) => s.s.coins, n: 50000 },
  { id: 'exp', tier: 's', cat: 'town', ic: 'truck', name: 'ส่งออกเป็นประจำ', desc: 'ส่งของให้เมืองครบ 25 รอบ', v: (s) => s.eg?.done || 0, n: 25 },
  { id: 'streak', tier: 'g', cat: 'town', ic: 'check', name: 'ไม่เคยพลาด', desc: 'ส่งออกครบติดกัน 10 รอบ', v: (s) => s.eg?.sbest || 0, n: 10 },
  { id: 'storm', tier: 's', cat: 'town', ic: 'rain', name: 'ฝ่าพายุ', desc: 'ผ่านพายุโดยผักไม่เสียหาย 3 ครั้ง', v: (s) => s.eg?.stormOk || 0, n: 3 },
  { id: 'power', tier: 'g', cat: 'town', ic: 'bolt', name: 'ไฟไม่เคยดับ', desc: 'ไฟฟ้าไม่หมดติดกัน 7 วัน', v: (s) => Math.floor((s.eg?.pwBest || 0) / DAY), n: 7 },
  { id: 'shelf', tier: 'g', cat: 'town', ic: 'star', name: 'ตู้โชว์เต็ม', desc: 'ตั้งรางวัลรูปปั้นและถ้วยครบทั้ง 5 ชิ้น', v: trophies, n: 5 },
  { id: 'tasks', tier: 'g', cat: 'town', ic: 'flag', name: 'สุดยอดผู้ท้าชิง', desc: 'ผ่านภารกิจท้าทายครบทุกขั้น', v: tasks, n: TASKS.length * 2 },
  { id: 'legend', tier: 'g', cat: 'town', ic: 'star', name: 'ไร่ในตำนาน', desc: 'จบภาคต่อ "ไร่เฟืองขยายกิจการ"', v: (s) => (s.af?.i || 0), n: 8 },
];
export const FEAT = Object.fromEntries(FEATS.map((f) => [f.id, f]));
export const FEAT_PAY = { coins: 150, rep: 5 };
// ระดับถ้วย แบบเดียวกับเกมคอนโซล: ทองแดง เงิน ทอง และถ้วยแพลทินัมเมื่อปลดครบทุกอย่าง
export const TIERS = { b: ['ทองแดง', '#c8804a', '#f0b888'], s: ['เงิน', '#a8b4c0', '#eef2f6'], g: ['ทอง', '#e8b030', '#fff0a8'], p: ['แพลทินัม', '#8ab8d8', '#e8f6ff'] };
export const PLAT = { id: 'plat', tier: 'p', name: 'ไร่สมบูรณ์แบบ', desc: 'ปลดความสำเร็จครบทุกอย่าง' };

// เลเวลนักสะสมถ้วย: ถ้วยแต่ละระดับให้แต้ม (ทองแดง 15 เงิน 30 ทอง 90 แพลทินัม 180) ทุก 15 แต้มขึ้นหนึ่งเลเวล สูงสุด 99 เมื่อสะสมครบทุกถ้วย
export const TPTS = { b: 15, s: 30, g: 90, p: 180 };
export const trophyPts = (feat = {}) => FEATS.reduce((n, f) => n + (feat[f.id] ? TPTS[f.tier] : 0), 0) + (FEATS.every((f) => feat[f.id]) ? TPTS.p : 0);
export const MAX_PTS = FEATS.reduce((n, f) => n + TPTS[f.tier], 0) + TPTS.p;
export function trophyLevel(feat) { const p = trophyPts(feat), all = p >= MAX_PTS, lv = all ? 99 : Math.min(98, 1 + Math.floor(p / 15)); return { pts: p, lv, into: all ? 1 : (p % 15) / 15, next: all ? 0 : 15 - (p % 15) }; }
// รูปตราตามช่วงเลเวล: 1-29 วงกลมทองแดง 30-59 หกเหลี่ยมเงิน 60-98 ดาวทอง 99 แพลทินัม แต่ละช่วงมีสามขั้น (เรียบ มีขอบ มีปีก)
export function levelBand(lv) { if (lv >= 99) return { shape: 'plat', v: 3, name: 'แพลทินัม', c1: '#3a8ad8', c2: '#c8ecff' }; const b = lv < 30 ? ['circle', 'ทองแดง', '#b8583a', '#f0a888'] : lv < 60 ? ['hex', 'เงิน', '#5a7aa8', '#d8e4f4'] : ['star', 'ทอง', '#d8a020', '#fff0a0']; const base = lv < 30 ? 0 : lv < 60 ? 30 : 60; return { shape: b[0], v: Math.min(3, 1 + Math.floor((lv - base) / 10)), name: b[1], c1: b[2], c2: b[3] }; }
