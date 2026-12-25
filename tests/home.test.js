import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
import { B } from '../src/data/blocks.js';
test('บล็อกกลับแท่นชาร์จ: หุ่นเดินกลับทีละช่องอ้อมของ ไม่ลอยข้าม', () => {
  const a = new Sim(); a.startQuest(); a.s.blocks.push('home'); const r = a.rt.fueang, ops = []; a.on('act', () => {});
  a.setProg('fueang', { main: [B.fwd(3), B.right(), B.fwd(2), B.home()], fn: [] }); a.run('fueang');
  const seen = []; for (let i = 0; i < 1200 && r.gen; i++) { a.tick(.05); if (r.act && seen[seen.length - 1] !== r.act) { seen.push(r.act); ops.push(r.act.op); } }
  expect([r.x, r.y, r.dir]).toEqual([...a.home('fueang'), 0]);
  expect(ops.filter((o) => o === 'fwd').length).toBeGreaterThan(5);   // เดินกลับเป็นช่องๆ
  expect(ops[ops.length - 1]).toBe('home');
});
