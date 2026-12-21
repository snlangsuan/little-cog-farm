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
