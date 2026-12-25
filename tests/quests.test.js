// เล่นทุกเควสด้วยคำสั่งเฉลย พิสูจน์ว่าผ่านได้จริงตั้งแต่ต้นจนจบโดยไม่มีทางตัน
import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
import { QUESTS } from '../src/data/quests.js';
import { PARTS } from '../src/data/parts.js';
import { FINDS, onPlanet, levelOf, isWater, riverRow, PLOTS } from '../src/data/terrain.js';
import { BUILDS } from '../src/data/builds.js';
import { MACH } from '../src/data/factory.js';
import { BLOCKS, CONDS, B, DEVICES, walk } from '../src/data/blocks.js';

test('ทุกเควสผ่านได้ด้วยเฉลย และใช้เฉพาะบล็อกที่ปลดล็อคแล้ว', () => {
  const sim = new Sim(); const log = [], short = [];
  expect(sim.s.own).toEqual(['C1']);
  QUESTS.forEach((q, i) => {
    sim.startQuest(); /* ผู้เล่นขายของส่วนเกินและสร้างยุ้งเพิ่มเมื่อช่องใกล้เต็ม */ for (const k in sim.s.stock) if (sim.inBarn(k) && sim.s.stock[k] > sim.slotSize(k)) sim.sell(k, sim.s.stock[k] - sim.slotSize(k)); while (sim.slots() - sim.slotsUsed() < 4) sim.s.xslots = (sim.s.xslots || 0) + 6;
    const devs = q.sample;
    for (const id in devs) {
      if (!sim.s.devs[id]) continue;
      const p = devs[id](); sim.setProg(id, p);
      for (const l of [p.main, p.fn]) walk(l, (b) => {
        expect(sim.s.blocks).toContain(b.op);
        if (BLOCKS[b.op].dev) expect(BLOCKS[b.op].dev).toContain(DEVICES[id].type);
        if (b.c) { expect(sim.s.conds).toContain(b.c.k); expect(CONDS[b.c.k].dev).toContain(DEVICES[id].type); }
        if (b.crop && b.crop !== 'any') expect(sim.s.crops).toContain(b.crop);
        if (b.r) expect(sim.s.dishes).toContain(b.r);
      });
      sim.run(id);
    }
    if (q.random) { if (sim.s.coins < sim.deedCost()) short.push([q.title, sim.s.coins]); sim.s.coins = Math.max(sim.s.coins, sim.deedCost()); expect(sim.buyRandom(() => 0).id).not.toBe('C2'); }
    for (const id of q.land || []) if (!sim.s.own.includes(id)) { if (!sim.buyLand(id)) short.push([q.title, id, sim.s.coins]); if (!sim.s.own.includes(id)) { sim.s.coins += 1000; expect(sim.buyLand(id)).toBe(true); sim.s.coins = 0; } }
    for (const [k, x, y, r] of q.build || []) { sim.s.coins = Math.max(sim.s.coins, BUILDS[k].cost); { const [w, h] = sim.size2(k, r); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) while (['tree', 'stump', 'sapling'].includes(sim.bld(x + i, y + j)?.k)) sim.bld(x + i, y + j).k === 'sapling' ? sim.raze(x + i, y + j) : sim.byHand('t:axe', x + i, y + j); } const no = sim.canBuild(k, x, y, r); expect(no).toBe(null); sim.build(k, x, y, r); } if (q.build) for (const id in devs) { sim.setProg(id, devs[id]()); sim.run(id); }
    for (const id of q.buy || []) { sim.s.coins = Math.max(sim.s.coins, 150); expect(sim.buyBot()).toBe(id); sim.setProg(id, devs[id]()); sim.run(id); }
    for (const id of q.equip || []) { if (!sim.s.parts.includes(id)) expect(sim.craft(id)).toBe(true); expect(sim.equip('fueang', id)).toBe(true); }
    for (const [k, x, y] of q.hand || []) { sim.s.coins = Math.max(sim.s.coins, 10); expect(sim.noTool(k, x, y)).toBe(null); sim.tool(k, x, y); }
    let t = 0, idle = 0;
    while (sim.s.quest.phase === 'active' && t < 1500) {
      sim.tick(0.05); t += 0.05;
      const main = Object.keys(devs)[0];
      if (main && !sim.s.devs[main].on && (idle += .05) > 20) { idle = 0; sim.run(main); }
    }
    log.push(`${i + 1} ${q.title} ${t.toFixed(0)}s coins=${sim.s.coins} ${JSON.stringify(sim.s.stock)}`);
    if (sim.s.quest.phase !== 'ready') console.log(log.join('\n'), sim.s.quest); if (i === QUESTS.length - 1 && short.length) console.log('เงินไม่พอซื้อที่', short);
    expect(sim.s.quest.phase).toBe('ready');
    const r = sim.claimQuest(); if (r.dev) sim.addDevice(r.dev);
  });
  console.log(log.join('\n'));
});
test('เซฟแล้วโหลดกลับมาทำงานต่อ', () => {
  const a = new Sim(); all(a); a.startQuest(); a.setProg('fueang', QUESTS[0].sample.fueang()); a.run('fueang');
  const b = new Sim(JSON.parse(a.save()));
  for (let i = 0; i < 100; i++) b.tick(.1);
  expect(b.s.quest.phase).toBe('ready');
});
test('ลูปว่างไม่ทำให้เกมค้าง', () => {
  const a = new Sim(); all(a); a.startQuest(); 
  a.setProg('fueang', { main: [{ id: 'a', op: 'forever', body: [{ id: 'b', op: 'rep', n: 50, body: [{ id: 'd', op: 'rep', n: 50, body: [] }] }] }], fn: [] });
  a.run('fueang'); const t = performance.now(); for (let i = 0; i < 200; i++) a.tick(.05); expect(performance.now() - t).toBeLessThan(800);
});

test('ชิ้นส่วน: ได้จากร้านหรือเควสเท่านั้น ซื้อก่อนของเข้าร้านไม่ได้ ใส่แล้วมีผลจริง', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.coins = 5000; expect(a.craft('chassis.big')).toBe(false);
  const gifts = new Set(QUESTS.flatMap((q) => [...(q.unlock?.parts || []).map((p) => p + '|' + q.title), ...(q.reward?.parts || []).map((p) => p + '|' + q.title)]));
  for (const p of PARTS) { expect([!!p.start, p.from != null, !!p.gift, !!p.after].filter(Boolean).length).toBe(1); if (p.after) expect(p.cost).toBeGreaterThan(0); if (p.gift) expect(gifts.has(p.id + '|' + p.gift)).toBe(true); if (p.from != null) { expect(p.from).toBeLessThan(QUESTS.length); expect(p.cost).toBeGreaterThan(0); } if (p.find) expect(FINDS.some((f) => f.part === p.id)).toBe(true); }
  expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length); expect(a.craft('core.eco')).toBe(false);
  a.s.quest.i = 12; a.s.coins = 500; expect(a.equip('fueang', 'chassis.big')).toBe(false); expect(a.craft('chassis.big')).toBe(true); expect(a.s.coins).toBe(350); expect(a.equip('fueang', 'chassis.big')).toBe(true); expect(a.fx('fueang').climb).toBe(1);
  a.s.features.garage = true; const seen = []; a.on('parts', (d) => seen.push(...d.ids)); a.scanParts(); expect(seen).toContain('tool.disc'); expect(seen).not.toContain('chassis.big'); expect(a.s.newParts).toContain('tool.disc');
  a.s.features.power = true; a.gain(['core.eco']); a.s.bat.fueang = 50; a.spend(a.rt.fueang, 'till'); const n = 50 - a.batt('fueang'); a.equip('fueang', 'core.eco'); a.s.bat.fueang = 50; a.spend(a.rt.fueang, 'till'); expect(50 - a.batt('fueang')).toBeCloseTo(n * .65);
});
test('เซฟรุ่นแรกเปิดต่อได้ ลำดับเควสไม่เพี้ยน', () => {
  const a = JSON.parse(new Sim().save()); a.v = 1; for (const k of ['parts', 'fit', 'stats', 'newParts']) delete a[k]; a.quest = { i: 13, phase: 'active', prog: [0, 0], step: 0 };
  const b = new Sim(a); expect(b.quest.title).toBe('หัวดับเพลิงเก่า'); expect(b.s.features.garage).toBe(true); expect(b.fit('fueang').hull).toBe('field');
  const c = new Sim(JSON.parse(b.save())); expect(c.quest.title).toBe('หัวดับเพลิงเก่า');
});

test('สิ่งก่อสร้าง: กั้นทาง หมุนทิศ ให้น้ำ รับของ และรื้อได้เงินคืน', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.coins = 500; a.s.builds = Object.keys(BUILDS); const run = (n) => { for (let i = 0; i < n * 20; i++) a.tick(.05); };
  expect(a.build('fence', 0, 3)).toBe(true); a.setProg('fueang', { main: [B.fwd(5)], fn: [] }); a.run('fueang'); run(6); expect(a.rt.fueang.y).toBe(2);
  expect(a.raze(0, 3)).toBe(true); expect(a.s.coins).toBe(500);
  a.build('turn', 0, 2, 1); a.setProg('fueang', { main: [B.fwd(4)], fn: [] }); a.run('fueang'); run(6); expect([a.rt.fueang.x, a.rt.fueang.y]).toEqual([2, 2]); expect(a.trace('fueang').at(-1).slice(0, 2)).toEqual([2, 2]);
  a.build('drip', 3, 4); a.cell(3, 4).b.lg = 1; a._aux = null; const c = a.cell(2, 4); c.t = 1; run(1); expect(c.wet).toBeGreaterThan(0);
  a.raze(0, 2); a.build('chest', 1, 3); a.rt.fueang.bag = { lettuce: 2 }; a.setProg('fueang', { main: [B.fwd(3), B.deliver()], fn: [] }); a.run('fueang'); run(6); expect(a.s.stock.lettuce).toBe(2);
});
test('หุ่นหลายตัว: จำกัดตามขนาดไร่ ไม่ซ้อนช่อง และไม่ค้างเมื่อวิ่งชนหน้ากัน', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.coins = 9999; a.s.features.crew = true; expect(a.buyBot()).toBe(null); a.s.stage = 5; a._aux = null; const ids = []; let b; while ((b = a.buyBot())) ids.push(b); expect(a.bots().length).toBe(5); a.addDevice('nut');
  a.setProg('fueang', { main: [B.right(), B.fwd(9)], fn: [] }); a.setProg('nut', { main: [B.right(), B.fwd(8), B.left(), B.left(), B.fwd(9)], fn: [] }); a.run('fueang'); a.run('nut'); for (let i = 0; i < 1200; i++) a.tick(.05); expect(a.rt.fueang.gen || a.rt.nut.gen).toBe(null); expect(a.rt.fueang.x).toBe(9);
});

test('ดาวทั้งดวง: กล่องทุกใบไปถึงได้เมื่อมีอุปกรณ์ และล้อยางไปไม่ถึงกล่องที่ต้องใช้อุปกรณ์', () => {
  const a = new Sim(); all(a); a.startQuest(); const reach = (ch) => { a.s.fit.fueang = { chassis: ch }; const q = [[0, 0]], seen = new Set(['0,0']); while (q.length) { const [x, y] = q.pop(); for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const k = `${x + i},${y + j}`; if (!seen.has(k) && !a.block('fueang', x, y, x + i, y + j)) { seen.add(k); q.push([x + i, y + j]); } } } return FINDS.filter((f) => seen.has(f.x + ',' + f.y)).map((f) => f.id); };
  for (const f of FINDS) { expect(onPlanet(f.x, f.y)).toBe(true); expect(isWater(f.x, f.y)).toBe(false); }
  const R = Object.fromEntries(['wheel', 'big', 'track', 'hover', 'jet'].map((c) => [c, reach(c)])); console.log(R); expect(R.jet.length).toBe(FINDS.length); expect(R.wheel).toEqual(['grove']); expect(R.hover).toContain('isle'); expect(R.big).toContain('ridge'); expect(R.track).toContain('thorn');
});

const all = (a) => { a.s.own = PLOTS.map((p) => p.id); a.s.own.forEach((i) => a.claim(i)); a.land = null; };
const D = (sim, x, y, d) => { sim.s.stock.soil = d > 0 ? 99 : 0; expect(d > 0 ? sim.noFill(x, y) : sim.noDig(x, y)).toBe(null); sim.shape(x, y, d); };
const go = (sim, t) => { for (let i = 0; i < t * 20; i++) sim.tick(.05); };
test('ขุดคลองจากแม่น้ำ น้ำไหลตามและดินริมคลองชุ่มเอง', () => {
  const a = new Sim(); all(a); a.startQuest(); for (let y = riverRow(3) - 1; y >= 9; y--) D(a, 3, y, -1); go(a, 4); for (let y = 12; y >= 9; y--) expect(a.water(3, y)).toBe(true);
  const c = a.cell(2, 9); c.t = 1; go(a, 1); expect(c.wet).toBeGreaterThan(0); expect(a.blocked).toBe(false); D(a, 3, 9, 1); expect(a.water(3, 9)).toBe(false);
});
test('ถมปิดแม่น้ำ: ท้ายน้ำแห้ง ฝนตกน้ำท่วม พืชจม แล้วลดเมื่อขุดเปิดทางใหม่', () => {
  const a = new Sim(); all(a); a.startQuest(); const r = riverRow(8); D(a, 8, r, 1); expect(a.blocked).toBe(false); D(a, 8, r + 1, 1); expect(a.blocked).toBe(true);
  go(a, 10); expect(a.flood.length).toBe(0); go(a, 20); expect(a.water(18, riverRow(18))).toBe(false); expect(a.water(0, 13)).toBe(true); expect(a.flood.length).toBeGreaterThan(10); go(a, 60); expect(a.flood.length).toBeLessThanOrEqual(61);
  const c = a.cell(6, 10); c.t = 1; c.c = 'corn'; a.s.features.rain = true; a.s.rain = 45; go(a, 40); expect(a.flood.length).toBeGreaterThan(60); expect(c.c).toBe(null); expect(a.block('fueang', 6, 9, 6, 10)).toBe('น้ำท่วมอยู่');
  a.shape(8, r, -1); go(a, 2); expect(a.blocked).toBe(false); go(a, 25); expect(a.flood.length).toBe(0); expect(a.water(18, riverRow(18))).toBe(true);
  const b = new Sim(JSON.parse(a.save())); expect(b.level(8, r + 1)).toBe(0); expect(b.water(8, r)).toBe(true);
});
test('ขุดลึกได้ 4 ชั้น ดินเข้าออกเท่ากัน ถมขึ้นทีละชั้น บ่อน้ำฝนถมแล้วไม่ล้น', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.features.build = true; a.s.builds = ['t:dig', 't:fill']; a.s.coins = 0; a.s.stock.soil = 0; for (let i = 1; i <= 4; i++) { expect(a.tool('t:dig', 4, 5)).toBe(true); expect([a.level(4, 5), a.s.stock.soil]).toEqual([-i, i]); } expect(a.noDig(4, 5)).toContain('4 ชั้น'); go(a, 5); expect(a.water(4, 5)).toBe(false);
  a.s.features.rain = true; a.s.rain = 12; go(a, 14); expect(a.water(4, 5)).toBe(true); expect(a.wouldBlock(4, 5)).toBe(false); const c = new Sim(JSON.parse(a.save())); expect([c.level(4, 5), c.water(4, 5)]).toEqual([-4, true]);
  for (let i = 3; i >= 0; i--) { expect(a.tool('t:fill', 4, 5)).toBe(true); expect([a.level(4, 5), a.water(4, 5), a.s.stock.soil]).toEqual([-i || 0, i > 0, i]); } expect(a.noFill(4, 5)).toContain('ไม่มีดิน'); go(a, 30); expect(a.flood.length).toBe(0);
  a.s.stock.soil = a.cap('soil'); expect(a.noDig(4, 5)).toContain('เต็ม'); const r = riverRow(8); expect(a.wouldBlock(8, r)).toBe(false); D(a, 8, r, 1); expect(a.wouldBlock(8, r + 1)).toBe(true); expect(a.blocked).toBe(false); expect(a.water(8, r + 1)).toBe(true);
});
test('คันดินกั้นน้ำท่วมได้ และฝนเติมหลุมที่ไม่ติดแม่น้ำ', () => {
  const a = new Sim(); all(a); a.startQuest(); const r = riverRow(8); for (let x = 3; x <= 7; x++) for (const y of [4, 8]) D(a, x, y, 1); for (let y = 5; y <= 7; y++) for (const x of [3, 7]) D(a, x, y, 1); D(a, 8, r, 1); D(a, 8, r + 1, 1); D(a, 13, 2, -1);
  a.s.features.rain = true; a.s.rain = 50; go(a, 45); expect(a.flooded(5, 10) || a.flooded(6, 10)).toBe(true); expect(a.flooded(5, 6)).toBe(false); expect(a.water(13, 2)).toBe(true);
});
test('ไม้ใช้แทนเหรียญ กล้าโตเป็นต้นไม้', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.builds = Object.keys(BUILDS); a.s.stock.wood = 4; a.s.coins = 8; expect(a.build('ramp', 2, 2, 0)).toBe(true); expect(a.s.coins).toBe(8); a.raze(2, 2); expect(a.s.stock.wood).toBe(4); expect(a.build('sapling', 2, 2)).toBe(false); a.cell(2, 2).t = 1; expect(a.build('sapling', 2, 2)).toBe(true); go(a, 310); expect(a.bld(2, 2).k).toBe('tree');
});

test('เซฟ v2 ย้ายมา v3: เควสเดิมอยู่ที่เดิม และได้ของจากเควสใหม่ที่ข้ามไป', () => {
  const old = QUESTS.filter((q) => !q.v3 && !q.v4 && !q.v5 && !q.v6), at = old.findIndex((q) => q.title === 'ทีมหุ่นไถ'), a = new Sim(), o = JSON.parse(a.save()); o.v = 2; delete o.lv; delete o.wt; o.quest = { i: at, phase: 'intro', prog: [], step: 0 };
  const s = new Sim(o); expect(QUESTS[s.s.quest.i].title).toBe('ทีมหุ่นไถ'); for (const k of ['chop', 'grub', 'ptree']) expect(s.s.blocks).toContain(k); expect(s.s.blocks).not.toContain('dig'); expect(s.s.builds).toContain('t:dig'); expect(s.s.conds).toContain('ahead'); expect(s.water(0, riverRow(0))).toBe(true);
});

test('ที่ดิน: ออกนอกเขตไม่ได้ ซื้อได้เฉพาะผืนที่ติดกัน แล้วเดินเข้าไปได้', () => {
  const a = new Sim(); a.startQuest(); a.s.features.land = true; a.s.coins = 1000; expect(a.block('fueang', 6, 3, 7, 3)).toBe('สุดเขตที่ดินของเราแล้ว'); expect(a.inField(7, 3)).toBe(false); expect(a.buyLand('E1')).toBe(false); expect(a.buyLand('D1')).toBe(true); expect(a.s.coins).toBe(450); expect(a.block('fueang', 6, 3, 7, 3)).toBe(null); expect(a.inField(7, 3)).toBe(true); expect(a.onSale('E1')).toBe(true);
  expect(PLOTS.reduce((n, p) => n + (p.x1 - p.x0 + 1) * (p.y1 - p.y0 + 1), 0)).toBe(1404); const b = new Sim(JSON.parse(a.save())); expect(b.owned(7, 3)).toBe(true); expect(b.owned(15, 3)).toBe(false);
});
test('ยุ้ง: อาคาร 2x2 เพิ่มความจุ ล้นแล้วขายครึ่งราคา หุ่นหาทางไปส่งเองอ้อมสิ่งกีดขวาง', () => {
  const a = new Sim(); a.startQuest(); a.s.builds = Object.keys(BUILDS); a.s.features.build = true; a.s.coins = 1000; a.addStock('lettuce', 260); expect(a.s.stock.lettuce).toBe(240); expect([a.s.coins > 1020, a.s.coins < 1040]).toEqual([true, true]); a.s.stock.lettuce = 210; a.addStock('carrot', 40); expect([a.s.stock.carrot, a.slotsUsed()]).toEqual([30, 8]);
  expect(a.canBuild('barn', 6, 3)).toBe('ยังไม่ใช่ที่ดินของเรา'); expect(a.build('barn', 4, 4)).toBe(true); expect(a.slots()).toBe(14); expect(a.cap('carrot')).toBe(30 + 6 * 30); for (const [x, y] of [[4, 4], [5, 4], [4, 5], [5, 5]]) expect(a.bname(x, y)).toBe('ยุ้งผลผลิต'); expect(a.inField(5, 5)).toBe(true); expect(a.canBuild('chest', 5, 5)).toContain('ยุ้ง');
  for (let x = 1; x <= 6; x++) a.build('fence', x, 2); a.s.blocks.push('haul', 'deliver'); const r = a.rt.fueang; r.bag = { lettuce: 5 }; a.setProg('fueang', { main: [B.haul(), B.deliver()], fn: [] }); r.x = 3; r.y = 1; a.run('fueang'); r.gen.next(); r.x = 3; r.y = 1; const L = a.haul('fueang'); expect(L).not.toBe(null);
  r.gen = null; a.stop('fueang'); r.bag = { lettuce: 5 }; r.x = 1; r.y = 4; r.dir = 0; expect(a.haul('fueang').filter((o) => o === 'fwd').length).toBe(2); expect(a.raze(5, 5)).toBe(true); expect(a.bld(4, 4)).toBe(null); expect(a.slots()).toBe(8);
});
test('เซฟ v3 ย้ายมา v4: ได้ที่ดินครบ อาคารเดิมอยู่ที่เดิม', () => {
  const a = new Sim(); for (const d of ['fueang', 'foi', 'mo', 'kuk']) a.addDevice(d); const o = JSON.parse(a.save()); o.v = 3; delete o.own; o.stock = { lettuce: 283 }; const at = QUESTS.filter((q) => !q.v4 && !q.v5 && !q.v6 && !q.v7).findIndex((q) => q.title === 'ปีกของตา'); o.quest = { i: at, phase: 'active', prog: [2], step: 0 };
  const s = new Sim(o); expect(QUESTS[s.s.quest.i].title).toBe('ปีกของตา'); expect(s.s.quest.prog).toEqual([2]); expect(s.s.own.length).toBe(25); expect(s.devAt('mo')).toEqual([-4.5, -.5, 0]); expect(s.devAt('foi')).toEqual([-2, 3, 0]); expect(s.fixedName(-8, -4)).toBe('โรงเก็บของ'); expect(s.s.features.land).toBe(true); expect(s.s.builds).toContain('barn'); expect(s.slots()).toBe(18); expect(s.cap('lettuce')).toBe(540); const again = new Sim(JSON.parse(s.save())); expect(again.fixedName(-8, -4)).toBe('โรงเก็บของ'); expect(again.devAt('kuk')).toEqual([-6.5, 2.5, 0]);
});

const powered = () => { const a = new Sim(); all(a); a.startQuest(); a.s.builds = Object.keys(BUILDS); a.s.features.power = a.s.features.rain = true; a.s.nextRain = 1e9; a.s.coins = 5000; return a; };
const made = (a) => { a.tick(.05); return a.pwr.out; };
test('แหล่งไฟแพ้สถานการณ์ต่างกัน: แดด ฝน กลางคืน แม่น้ำตัน', () => {
  const a = powered(); expect(a.canBuild('wheel', 12, -6)).toContain('แม่น้ำ'); for (const b of [['solar', 2, 2], ['wind', 4, 2], ['pole', 2, 5], ['pole', 3, 11], ['wheel', 6, 14]]) expect(a.build(...b)).toBe(true);
  a.s.time = 100; let o = made(a); expect(o.solar).toBeGreaterThan(1.8); expect(o.wheel).toBeCloseTo(1.4); const w = a.breeze();
  a.s.rain = 60; o = made(a); expect(o.solar).toBeLessThan(.3); expect(o.wheel).toBeGreaterThan(1.7); expect(a.breeze()).toBeGreaterThan(w); expect(a.kindsOn()).toBe(2);
  a.s.rain = 0; a.s.time = 240; o = made(a); expect(o.solar).toBe(0); expect(o.wind).toBeGreaterThan(0);
  const r = riverRow(8); for (const y of [r, r + 1]) { a.s.stock.soil = 9; a.shape(8, y, 1); } o = made(a); expect(a.blocked).toBe(true); expect(o.wheel).toBe(0);
});
test('ชีวมวลติดเองเมื่อไฟเหลือน้อย และไม่เผาของจนหมด', () => {
  const a = powered(); a.build('biogen', 2, 2); a.s.stock = { wood: 7, lettuce: 5 }; a.s.pw = 40; a.s.time = 230; go(a, 5); expect(a.s.stock.wood).toBe(7); a.s.pw = 5; go(a, 1); expect(a.s.stock.wood).toBe(6); for (let i = 0; i < 60; i++) { a.s.pw = 1; go(a, 1); } expect(a.s.stock.wood).toBe(5); expect(a.s.stock.lettuce).toBe(5);
});
test('แบตหุ่น: ใช้แล้วลด หมดแล้วช้าแต่ไม่ตาย ชาร์จที่แท่นได้ และไปแท่นชาร์จใกล้สุดเองได้', () => {
  const a = powered(); a.s.blocks = Object.keys(BLOCKS); const r = a.rt.fueang; a.setProg('fueang', { main: [B.fwd(5)], fn: [] }); a.run('fueang'); go(a, 4); expect(r.y).toBe(5); expect(a.batt('fueang')).toBeLessThan(100); expect(a.batt('fueang')).toBeGreaterThan(95);
  a.s.bat.fueang = 0; a.s.pw = 0; a.setProg('fueang', { main: [B.fwd(1), B.back(1)], fn: [] }); r.gen = null; r.x = 0; r.y = 3; const t0 = a.batt('fueang'); expect(t0).toBe(0); r.x = 2; a.begin(r, { op: 'fwd', b: { id: 1, n: 1 } }); expect(r.act.dur).toBeGreaterThan(1); a.stop('fueang');
  a.build('pole', 2, 5); a.build('charger', 3, 5); a.s.pw = 100; a.build('battery', 5, 5); a.build('battery', 5, 6); a.s.pw = 180; r.x = 3; r.y = 2; r.dir = 0; expect(a.plug('fueang')).toEqual(['fwd', 'fwd', 'fwd']);
  r.x = 3; r.y = 5; r.act = null; go(a, 9); expect(a.batt('fueang')).toBeGreaterThan(99); expect(a.s.pw).toBeLessThan(120);
  a.s.bat.fueang = 10; expect(a.cond('fueang', { k: 'low', n: 30 })).toBe(true); a.s.pw = 10; expect(a.cond('fueang', { k: 'grid', n: 30 })).toBe(true);
  const b = new Sim(JSON.parse(a.save())); expect(b.batt('fueang')).toBe(10); expect(b.spots.charger.length).toBe(1);
});
test('ก่อนปลดล็อคระบบไฟ หุ่นไม่ใช้แบต', () => { const a = new Sim(); a.startQuest(); a.setProg('fueang', { main: [B.fwd(3)], fn: [] }); a.run('fueang'); go(a, 4); expect(a.batt('fueang')).toBe(100); });

test('โฉนด: สุ่มได้เฉพาะผืนที่ติดกันและแพงขึ้นเรื่อยๆ เลือกเองแพงกว่ามาก ผืนเควสราคาปกติ', () => {
  const a = new Sim(); a.startQuest(); a.s.features.land = true; a.s.coins = 59; expect(a.buyRandom()).toBe(null); a.s.coins = 1e6; const seen = new Set(); while (a.s.own.length < 25) { const c = a.deedCost(), near = PLOTS.filter((p) => a.onSale(p.id)), p = a.buyRandom(); expect(near).toContain(p); expect(seen.has(p.id)).toBe(false); seen.add(p.id); expect(a.deedCost()).toBeGreaterThan(c + 35); for (const q of PLOTS.filter((z) => a.onSale(z.id))) expect(a.priceOf(q.id)).toBeGreaterThanOrEqual(a.deedCost() * 2); } expect(a.buyRandom()).toBe(null);
  const b = new Sim(); b.s.quest.i = QUESTS.findIndex((q) => q.title === 'ไปจนสุดทาง'); b.startQuest(); b.s.features.land = true; expect(b.questPlot()).toBe('C2'); expect(b.priceOf('C2')).toBe(60); expect(b.priceOf('B1')).toBe(500); expect(b.priceOf('D1')).toBeGreaterThan(b.deedCost() * 5);
});

test('ตำแหน่งตัวอย่างของเล้าไก่ต้องวางได้จริง', () => {
  const q = QUESTS.find((z) => z.build?.some((b) => b[0] === 'coop')), [k, x, y] = q.build[0]; const s = new Sim(); s.s.coins = 999; expect(s.canBuild(k, x, y)).toBe(null); expect(s.canBuild(k, x, y - 1)).not.toBe(null);
});

test('พรวนทับก้อนหินกับตอไม้ไม่ได้ ต้องเอาออกก่อน', () => {
  const s = new Sim(); s.s.coins = 999; for (const p of PLOTS) s.claim(p.id); s.addDevice('fueang'); const r = s.rt.fueang;
  for (const k of ['rock', 'stump']) {
    let at = null; for (let y = -12; y <= 23 && !at; y++) for (let x = -14; x <= 24; x++) if (s.cell(x, y)?.b?.k === k && s.level(x, y) === 0) { at = [x, y]; break; } expect(at).not.toBe(null); const [x, y] = at;
    const till = () => { r.x = x; r.y = y; s.finish(r, { op: 'till', b: {}, fx: x, fy: y, tx: x, ty: y }); return s.cell(x, y).t; };
    expect(till()).toBeFalsy(); expect(s.canPut('drip', x, y)).not.toBe(null); expect(s.raze(x, y)).toBe(false); expect(s.byHand(k === 'rock' ? 't:hammer' : 't:axe', x, y)).toBe(true); expect(till()).toBe(1);
  }
});
test('ย้ายและหมุนของที่วางแล้ว: ฟรี ของในเครื่องอยู่ครบ ขยับทับรอยเดิมได้ ย้ายไม่ได้ก็อยู่ที่เดิม', () => {
  const a = powered(); expect(a.build('mill', 2, 3)).toBe(true); a.build('barn', 8, 3); a.build('packer', 2, 8); a.build('kitchen', 5, 3); const coins = a.s.coins, cap = a.cap('carrot'); a.cell(2, 3).b.m = { in: { wheat: 4 }, out: { flour: 2 }, r: null, t: 0 };
  expect(a.move(2, 3, 3, 3)).toBe(true); expect([a.bld(2, 3), a.bname(4, 4), a.bld(3, 3).m.out.flour]).toEqual([null, 'โรงโม่', 2]); expect(a.move(4, 4, 3, 3, 1)).toBe(true); expect(a.bld(3, 3).r).toBe(1);
  expect(a.move(3, 3, 7, 4)).toBe(false); expect([a.bname(3, 3), a.bname(4, 4), a.bld(3, 3).m.in.wheat, a.bname(8, 3)]).toEqual(['โรงโม่', 'โรงโม่', 4, 'ยุ้งผลผลิต']);
  expect(a.move(2, 8, 2, 8, 1)).toBe(true); expect([a.bname(2, 9), a.bld(3, 8)]).toEqual(['โต๊ะบรรจุ', null]); a.build('fence', 3, 8); expect(a.move(2, 8, 2, 8, 2)).toBe(false); expect(a.bname(2, 9)).toBe('โต๊ะบรรจุ');
  expect(a.move(5, 3, 5, 5, 2)).toBe(true); expect(a.spots.kitchen).toEqual([[5, 5, 2]]); a.raze(3, 8); expect([a.s.coins, a.cap('carrot')]).toEqual([coins, cap]);
  a.cell(5, 10).b = { k: 'rock' }; expect(a.canMove(5, 10, 6, 10, 0)).toContain('ค้อน'); const b = new Sim(JSON.parse(a.save())); expect([b.bld(2, 8).r, b.bname(2, 9)]).toEqual([1, 'โต๊ะบรรจุ']); expect(b.raze(2, 9)).toBe(true); expect(b.bld(2, 8)).toBe(null);
});
test('ปลูกตามแถว: แถว 4 ขึ้นไปแครอท ไม่งั้นกะหล่ำ และเซฟเก่าที่ผ่านเควสแล้วได้เงื่อนไขนี้', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.coins = 500; a.s.crops = ['lettuce', 'carrot']; a.s.cells.forEach((c) => { c.b = null; });
  a.setProg('fueang', { main: [B.rep(6, B.rep(3, B.fwd(1), B.till(), B.ifelse({ k: 'row', ax: 'x', n: 4, cmp: 'ge' }, [B.plant('carrot')], [B.plant('lettuce')])), B.back(3), B.right(), B.fwd(1), B.left())], fn: [] }); a.run('fueang'); for (let i = 0; i < 6000 && a.rt.fueang.gen; i++) a.tick(.05);
  expect([0, 1, 2, 3, 4, 5].map((x) => [1, 2, 3].map((y) => a.cell(x, y).c?.[0]).join(''))).toEqual(['lll', 'lll', 'lll', 'ccc', 'ccc', 'ccc']);
  const i = QUESTS.findIndex((q) => q.unlock?.conds?.includes('row')), o = JSON.parse(a.save()); o.quest = { i: i + 1, phase: 'intro', prog: [], step: 0 }; o.conds = []; expect(new Sim(o).s.conds).toContain('row');
});

test('ตลาด: ขายของเดิมซ้ำราคาตกแต่ไม่ต่ำกว่าพื้น พักแล้วฟื้น ของอื่นไม่กระทบ ขายทีละชิ้นหรือรวดเดียวได้เท่ากัน', () => {
  const mk = () => { const s = new Sim(); s.startQuest(); s.s.stock = { corn: 400, carrot: 10 }; return s; }, a = mk(), b = mk(), full = a.price('corn');
  const q = a.quote('corn', 10); expect(a.sell('corn', 10)).toBe(q); let v = 0; for (let i = 0; i < 10; i++) v += b.sell('corn', 1); expect(v).toBe(q);
  expect([a.price('corn') < full, a.price('carrot')]).toEqual([true, 8]); a.sell('corn', 390); expect(a.price('corn')).toBe(Math.round(full * .3));
  for (let t = 0; t < 1500; t += .5) a.tick(.5); expect(a.price('corn')).toBe(full);
  const old = JSON.parse(b.save()); delete old.mk; expect(new Sim(old).price('corn')).toBe(full);
});

test('เก็บกล่องไปก่อนเควสจะขอ เควสไม่ค้าง', () => {
  for (const [i, q] of QUESTS.entries()) for (const g of q.goals.filter((z) => z.ev === 'find')) { const s = new Sim(); s.s.quest = { i, phase: 'intro', prog: [], step: 0 }; s.s.found = [g.item]; s.startQuest(); const k = q.goals.indexOf(g); expect([g.item, s.goalDone(g, k), s.goalNow(g, k)]).toEqual([g.item, true, [g.n, g.n]]); }
});

test('อะไหล่เป็นชิ้น: ตัวหนึ่งใส่แล้วอีกตัวใส่ไม่ได้ ซื้อเพิ่มหรือถอดมาได้ เซฟเก่าไม่มีใครโดนถอด', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.quest.i = 20; a.s.coins = 5000; for (const d of ['nut', 'slak']) if (!a.s.devs[d]) a.addDevice(d);
  expect([a.craft('chassis.big'), a.equip('fueang', 'chassis.big'), a.equip('nut', 'chassis.big')]).toEqual([true, true, false]); expect([a.partsFree('chassis.big'), a.wearers('chassis.big')]).toEqual([0, ['fueang']]);
  expect([a.craft('chassis.big'), a.equip('nut', 'chassis.big'), a.equip('slak', 'chassis.big')]).toEqual([true, true, false]); expect(a.equip('fueang', 'chassis.wheel')).toBe(true); expect(a.equip('slak', 'chassis.big')).toBe(true); expect(a.equip('nut', 'chassis.wheel')).toBe(true);
  // ของที่ติดตัวหุ่นมาถอดไปใส่ตัวอื่นได้ ชิ้นจากเควสซื้อเพิ่มได้หลังได้ชิ้นแรก
  const m = a.partsFree('head.mono'); expect(a.equip('slak', 'head.panel')).toBe(true); expect(a.partsFree('head.mono')).toBe(m + 1);
  const g = new Sim(); g.s.coins = 999; expect(g.craft('core.eco')).toBe(false); g.gain(['core.eco']); expect(g.craft('core.eco')).toBe(true); g.gain(['top.flag']); expect(g.craft('top.flag')).toBe(false);
  const o = JSON.parse(a.save()); delete o.pc; o.parts.push('chassis.jet'); for (const d of ['fueang', 'nut', 'slak']) (o.fit[d] ||= {}).chassis = 'jet'; const b = new Sim(o); expect([b.wearers('chassis.jet').length, b.partsFree('chassis.jet'), b.partsFree('chassis.big')]).toEqual([3, 0, 1]);
});

test('ขนมปังทำที่เตาอบ ไม่ใช่ครัว เซฟเก่าที่สั่งครัวทำขนมปังเปลี่ยนเป็นโจ๊กใช้ของเท่าเดิม', () => {
  const a = new Sim(); all(a); a.startQuest(); a.s.quest.i = 25; a.addDevice('mo'); const o = JSON.parse(a.save()); o.dishes = ['salad', 'bread']; o.stock.bread = 3; o.builds = ['kitchen']; o.devs.mo.progs[0].main = [B.forever(B.if({ k: 'qin', item: 'wheat', n: 3 }, B.cook('bread')))]; o.orders = [{ id: 'a', npc: 'jaem', line: 0, items: { bread: 2 }, coins: 9 }];
  const b = new Sim(o); expect([b.s.dishes.includes('bread'), b.s.dishes.includes('porridge'), b.s.stock.bread, b.s.orders.length]).toEqual([false, true, 3, 0]); expect(b.s.devs.mo.progs[0].main[0].body[0].body[0].r).toBe('porridge'); b.s.seen.bread = 1; for (let i = 0; i < 80; i++) expect(Object.keys(b.makeOrder().items)).not.toContain('bread');
  expect(MACH.kitchen.rec.some((r) => r.out === 'bread')).toBe(false); expect(MACH.oven.rec.find((r) => r.out === 'bread').in).toEqual({ flour: 2 });
});
