import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
import { PARTS } from '../src/data/parts.js';
test('paint used up', () => {
  const s = new Sim(); s.s.features.garage = true; s.s.coins = 1e6; s.s.quest.i = 999;
  const [a, b] = PARTS.filter((p) => p.slot === 'paint' && !p.start && s.open(p)); const bot = 'fueang';
  expect(s.equip(bot, a.id)).toBe(false); s.craft(a.id); expect(s.partsFree(a.id)).toBe(1);
  expect(s.equip(bot, a.id)).toBe(true); expect(s.partsFree(a.id)).toBe(0); expect(s.fit(bot).paint).toBe(a.key);
  s.craft(b.id); expect(s.equip(bot, b.id)).toBe(true); expect(s.partsFree(a.id)).toBe(0); expect(s.equip(bot, a.id)).toBe(false);
  const j = JSON.parse(JSON.stringify(s.s)); delete j.pt; j.pc[a.id] = 2; const t = new Sim(j); expect(t.partsFree(a.id)).toBe(2);
});
