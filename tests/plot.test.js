import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
test('รื้อแปลงผักกลับเป็นพื้นหญ้า ผักสุกเข้ายุ้ง ผักไม่สุกหายไป', () => {
  const s = new Sim(); s.startQuest(); let at = null;
  for (const [x, y, c] of s.field()) if (s.owned(x, y) && !s.bld(x, y)) { at = [x, y]; break; }
  const c = s.cell(...at); c.t = 1; c.c = 'carrot'; c.g = 1; c.wet = 3; const n0 = s.s.stock.carrot || 0;
  expect(s.raze(...at)).toBe(true); expect(c.t).toBe(0); expect(c.c).toBe(null); expect(s.s.stock.carrot).toBe(n0 + 1);
  c.t = 1; c.c = 'carrot'; c.g = .3; expect(s.raze(...at)).toBe(true); expect(s.s.stock.carrot).toBe(n0 + 1); expect(c.t).toBe(0);
  expect(s.raze(...at)).toBe(false);
});
test('เก็บเกี่ยวแล้วดินกลับเป็นยังไม่พรวน ต้องพรวนก่อนปลูกรอบใหม่', () => {
  const s = new Sim(); s.startQuest(); const r = s.rt.fueang; let at = null;
  for (const [x, y, c] of s.field()) if (s.owned(x, y) && !c.b) { at = [x, y]; break; }
  const c = s.cell(...at), act = (op, b = {}) => s.finish(r, { op, b, tx: at[0], ty: at[1] });
  Object.assign(c, { t: 1, c: 'lettuce', g: 1, wet: 5 }); act('harvest'); expect([c.c, c.t]).toEqual([null, 0]);
  act('plant', { crop: 'lettuce' }); expect(c.c).toBe(null);
  act('till'); act('plant', { crop: 'lettuce' }); expect([c.t, c.c]).toEqual([1, 'lettuce']);
});
test('ผักผลไม้ในยุ้งเน่าตามอายุหลังปลดเครื่องแปรรูป ของที่ใช้ไปตัดจากล็อตเก่าก่อน ห้องเย็นยืดอายุ ข้าวไม่เน่า', () => {
  const s = new Sim(); s.startQuest(); s.addStock('lettuce', 10); s.addStock('wheat', 5);
  for (let i = 0; i < 2000; i++) s.tick(.5); expect(s.s.stock.lettuce).toBe(10);   // ยังไม่ปลดเครื่องแปรรูป ไม่เน่า
  s.s.builds.push('mill'); s.tick(3.1); expect(s.freshLeft('lettuce')).toBeGreaterThan(590);
  for (let i = 0; i < 200; i++) s.tick(1); s.addStock('lettuce', 4); s.s.stock.lettuce -= 3;   // ใช้ไป 3 ชิ้น ตัดจากล็อตเก่า
  for (let i = 0; i < 405; i++) s.tick(1); expect([s.s.stock.lettuce, s.s.stock.rot]).toEqual([4, 7]); expect(s.s.stock.wheat).toBe(5);
  for (let i = 0; i < 200; i++) s.tick(1); expect(s.s.stock.lettuce).toBe(0);
});
