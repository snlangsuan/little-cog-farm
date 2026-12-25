import { MACH } from '../src/data/factory.js';
import { itemName } from '../src/data/items.js';
import { rebase } from '../src/data/rebase.js';
import { FINDS, X0, Y0, X1, Y1 } from '../src/data/terrain.js';
// ตรวจว่าบล็อกทุกตัวและเงื่อนไขทุกข้อทำตรงกับข้อความบนบล็อก และคำใบ้ทุกเควสใช้ได้จริงในไร่หลายสภาพ
import { frameTalk, standing, blockers } from '../src/engine/stage.js';
import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
import { BLOCKS, CONDS, B, makeBlock, walk, upgradeList } from '../src/data/blocks.js';
import { QUESTS } from '../src/data/quests.js';
import { PLANS, planOf, rehearse } from '../src/data/plans.js';
import { NAMES, tx, FARM } from '../src/data/names.js';
import { DIARY } from '../src/data/story.js';
import { PLOTS } from '../src/data/terrain.js';
const farm = () => { const a = new Sim(); a.s.own = PLOTS.map((p) => p.id); a.s.own.forEach((i) => a.claim(i)); a.land = null; a.addDevice('fueang'); a.s.features = { build: true, orders: false }; a.s.coins = 9999; a.s.builds = ['tower', 'kitchen', 'coop', 'chest', 'charger', 'mark', 'solar', 'pole', 'battery', 'mill', 'press', 'husker', 'oven', 'packer', 'comp', 'lamp']; a.s.quest = { i: 36, phase: 'x', prog: [], step: 0 }; return a; };
const go = (a, t) => { for (let i = 0; i < t * 20; i++) a.tick(.05); };
const run = (a, id, main, t = 20, fn = []) => { const P = []; a.on('fail', (d) => P.push(d.msg)); a.setProg(id, { main, fn }); expect(a.run(id)).toBe(true); go(a, t); return P; };
const at = (a, id = 'fueang') => [a.rt[id].x, a.rt[id].y, a.rt[id].dir];
const crop = (a, x, y, c, g = 1, wet = 20) => Object.assign(a.cell(x, y), { t: 1, c, g, wet, b: null });
const ops = new Set(), conds = new Set(), op = (...L) => L.forEach((o) => ops.add(o));

test('บล็อกเคลื่อนที่', () => {
  let a = farm(); run(a, 'fueang', [B.fwd(3)]); expect(at(a)).toEqual([0, 3, 0]);
  run(a, 'fueang', [B.fwd(3), B.back(2)]); expect(at(a)).toEqual([0, 1, 0]);
  run(a, 'fueang', [B.right(), B.fwd(2)]); expect(at(a)).toEqual([2, 0, 1]);
  run(a, 'fueang', [B.fwd(1), B.right(), B.fwd(2), B.left(), B.fwd(1)]); expect(at(a)).toEqual([2, 2, 0]);
  run(a, 'fueang', [B.fwd(4), B.right(), B.home()]); expect(at(a)).toEqual([0, 0, 0]);
  a = farm(); a.build('chest', 3, 7, 0); crop(a, 0, 7, 'lettuce'); run(a, 'fueang', [B.fwd(7), B.harvest(), B.haul(), B.deliver()]); const [x, y] = at(a); expect(Math.abs(x - 3) + Math.abs(y - 7)).toBe(1); expect(a.s.stock.lettuce).toBe(1);
  a = farm(); a.s.features.power = true; a.build('pole', 2, 5, 0); a.build('charger', 4, 5, 0); a.s.bat.fueang = 30; a.s.pw = 80; const p = run(a, 'fueang', [B.right(), B.fwd(4), B.left(), B.fwd(3), B.plug(), B.charge()], 60); expect(p).toEqual([]); expect(a.batt('fueang')).toBeGreaterThan(95);
  op('fwd', 'back', 'left', 'right', 'home', 'haul', 'plug', 'charge');
});
test('บล็อกงานฟาร์มและขุดถม', () => {
  let a = farm(); const p = run(a, 'fueang', [B.draw(), B.fwd(), B.till(), B.plant('lettuce'), B.water()]); expect(p).toEqual([]); const c = a.cell(0, 1); expect([c.t, c.c, c.wet > 0]).toEqual([1, 'lettuce', true]);
  go(a, 20); expect(c.g).toBeGreaterThanOrEqual(1); run(a, 'fueang', [B.fwd(), B.harvest(), B.home(), B.deliver()]); expect([a.s.stock.lettuce, c.c]).toEqual([1, null]);
  a = farm(); a.cell(0, 2).b = { k: 'tree', r: 0, w: 1 }; run(a, 'fueang', [B.fwd(), B.chop()]); expect([a.s.stock.wood, a.bld(0, 2).k]).toEqual([3, 'stump']); run(a, 'fueang', [B.fwd(), B.grub(), B.ptree(), B.fwd()]); expect([a.s.stock.wood, a.bld(0, 2)]).toEqual([4, null]); expect(at(a)).toEqual([0, 2, 0]);
  // ป่าที่หุ่นวนตัดเองได้เรื่อยๆ
  a = farm(); a.s.coins = 500; Object.assign(a.rt.fueang, { x: 0, y: 1, dir: 0 }); a.cell(0, 2).b = { k: 'tree', r: 0, w: 1 }; const A = (a) => ({ k: 'ahead', a }); run(a, 'fueang', [B.fwd(), B.forever(B.if(A('tree'), B.chop()), B.if(A('stump'), B.grub(), B.fwd(), B.till(), B.back()), B.if(A('plot'), B.ptree()), B.wait(2))], 1000); expect(a.s.stock.wood).toBeGreaterThanOrEqual(12); expect(a.s.stats.chop).toBeGreaterThanOrEqual(3);
  // เครื่องมือในมือ: ขวานสองจังหวะ ค้อนได้เศษหินไปใช้แทนเหรียญ
  a = farm(); a.s.builds = ['t:axe', 't:hammer', 'road']; a.s.coins = 0; a.cell(0, 3).b = { k: 'tree', r: 0, w: 1 }; a.cell(1, 3).b = { k: 'rock', r: 0, w: 1 }; expect(a.tool('t:hammer', 0, 3)).toBe(false); expect(a.tool('t:axe', 0, 3)).toBe(true); expect(a.tool('t:axe', 0, 3)).toBe(true); expect(a.bld(0, 3)).toBe(null); expect(a.raze(1, 3)).toBe(false); expect(a.tool('t:hammer', 1, 3)).toBe(true); expect([a.s.stock.wood, a.s.stock.stone, a.s.coins]).toEqual([4, 3, 0]); expect(a.build('road', 1, 3, 0)).toBe(true); expect(a.s.stock.stone).toBe(2); a.raze(1, 3); expect([a.s.stock.stone, a.s.coins]).toEqual([3, 0]);
  a = farm(); run(a, 'fueang', [B.fwd(), B.dig()]); expect(a.level(0, 2)).toBe(-1); expect(a.s.stock.soil).toBe(1); run(a, 'fueang', [B.fwd(), B.fill()]); expect(a.level(0, 2)).toBe(0); expect(a.s.stock.soil).toBe(0);
  // ถังน้ำ: ว่างแล้วรดไม่ได้ ตักได้จากลานจอด ริมน้ำ และบ่อ ตักเสร็จกลับมาช่องเดิมทิศเดิม
  a = farm(); for (let y = 1; y < 8; y++) Object.assign(a.cell(0, y), { t: 1, c: null, b: null, wet: 0 }); expect(run(a, 'fueang', [B.fwd(), B.water()])).toEqual(['ถังน้ำหมดแล้ว ต้องไปตักน้ำก่อน']); expect(a.cell(0, 1).wet).toBe(0); expect(run(a, 'fueang', [B.fwd(6), B.right(), B.draw(), B.water()], 12)).toEqual([]); expect(at(a)).toEqual([0, 6, 1]); expect([a.s.tk.fueang, a.cell(0, 6).wet > 0]).toEqual([14, true]);
  a.s.tk.fueang = 0; a.s.builds.push('well'); a.build('well', 1, 7, 0); a.setProg('fueang', { main: [B.fwd(6), B.draw()], fn: [] }); let n = 0; a.on('act', ({ act }) => { if (act.op === 'fwd') n++; }); a.run('fueang'); go(a, 12); expect(n).toBeLessThan(11); expect([...at(a), a.s.tk.fueang]).toEqual([0, 6, 0, 15]); a.s.up.can = 2; expect(a.canCap()).toBe(25);
  a = farm(); a.addDevice('peek'); for (let x = 3; x < 6; x++) crop(a, x, 9, 'lettuce', .2, 0); run(a, 'peek', [B.rep(3, B.seek('dry'), ...B.wet())], 20); expect([3, 4, 5].map((x) => a.cell(x, 9).wet > 0)).toEqual([true, true, true]); expect(a.s.tk.peek).toBe(12);
  // เซฟก่อนมีถังน้ำ: โปรแกรมเดิมยังรดได้
  a = farm(); a.setProg('fueang', { main: [B.forever(B.rep(5, B.fwd(), B.water()), B.home())], fn: [B.water()] }); { const o = JSON.parse(a.save()); delete o.tk; const b = new Sim(o), P = b.prog('fueang'); expect(P.main[0].body[0].body.map((q) => q.op)).toEqual(['fwd', 'if', 'water']); expect(P.fn.map((q) => q.op)).toEqual(['if', 'water']); expect(b.s.tk.fueang).toBe(15); expect(new Sim(JSON.parse(b.save())).prog('fueang').main[0].body[0].body.length).toBe(3); }
  op('draw'); conds.add('notank'); op('till', 'plant', 'water', 'harvest', 'deliver', 'chop', 'grub', 'ptree', 'dig', 'fill');
});
test('หอพ่นน้ำ ครัว เล้าไก่ โดรน', () => {
  let a = farm(); a.addDevice('foi'); expect(a.build('tower', -3, 3, 0)).not.toBe(false); const z = a.zoneRect(1); crop(a, z[0], 3, 'lettuce', .2, 0); run(a, 'foi', [B.spray(1)], 4); expect(a.cell(z[0], 3).wet).toBeGreaterThan(0);
  a = farm(); a.addDevice('mo'); a.build('kitchen', -6, 1, 0); a.s.stock = { lettuce: 6, carrot: 2 }; expect(run(a, 'mo', [B.cook('salad')], 6)).toEqual(['ในคิวยังขาดกะหล่ำ รอหุ่นมาส่ง']); expect(a.s.stock.lettuce).toBe(6);
  // ครัวเป็นเครื่องผลิต: หุ่นหยิบ ส่งเข้าคิว ครัวทำ หุ่นรับจานไปเก็บ
  a.s.dishes = ['salad']; a.setProg('mo', { main: [B.forever(B.cook('any'), B.wait(1))], fn: [] }); a.run('mo'); expect(run(a, 'fueang', [B.fetch('lettuce', 6), B.fetch('carrot', 2), B.put('kitchen'), B.wait(14), B.get('kitchen'), B.store()], 60).filter((m) => !m.startsWith('ในคิว'))).toEqual([]); expect([a.s.stock.salad, a.s.stock.lettuce, a.s.stock.carrot]).toEqual([2, 0, 0]); a.stop('mo');
  { const k = a.spots.kitchen[0], m = a.machOf('mo'); m.in = { tomato: 2 }; m.out = { salad: 1 }; expect(a.move(k[0], k[1], 5, 16, 0)).toBe(true); expect(a.machOf('mo').in).toEqual({ tomato: 2 }); expect(Object.keys(a.s.devs).some((i) => i[0] === 'P')).toBe(false); a.setProg('mo', { main: [B.if({ k: 'stock', item: 'carrot', n: 12 }, B.cook('salad')), B.if({ k: 'stock', item: 'salad', n: 4, not: true }, B.cook('salad'))], fn: [] }); const o = JSON.parse(a.save()); delete o.kq; const c = new Sim(o).prog('mo').main.map((q) => [q.c.k, q.c.n]); expect(c).toEqual([['qin', 10], ['stock', 4]]); a.raze(5, 16); expect([a.s.stock.tomato, a.s.stock.salad]).toEqual([2, 3]); }
  a = farm(); a.addDevice('kuk'); a.build('coop', -6, 1, 0); a.s.stock = { corn: 2 }; expect(run(a, 'kuk', [B.feed('corn')], 3)).toEqual(['ในคิวไม่มีข้าวโพด รอหุ่นมาส่ง']); expect(a.s.stock.corn).toBe(2);
  // หุ่นส่งอาหาร C-01 เติมราง กวาดลงถาด หุ่นรับไข่กับมูลไปเก็บ
  a.setProg('kuk', { main: [B.forever(B.if({ k: 'troughempty' }, B.feed('any')), B.if({ k: 'haseggs' }, B.collect()), B.wait(1))], fn: [] }); a.run('kuk'); run(a, 'fueang', [B.fetch('corn', 2), B.put('coop'), B.wait(50), B.get('coop'), B.store()], 90); expect([a.s.stock.egg > 2, a.s.stock.manure > 2, a.s.stock.corn]).toEqual([true, true, 0]); { a.stop('kuk'); const m = a.machOf('kuk'); m.out = { egg: 10 }; a.s.coop.eggs = 3; a.s.coop.man = 2; expect(a.sweepNest('kuk')).toEqual([0, 2]); expect([m.out, a.s.coop.eggs]).toEqual([{ egg: 10, manure: 2 }, 3]); }
  a = farm(); a.addDevice('peek'); crop(a, 4, 5, 'tomato'); run(a, 'peek', [B.seek('ripe'), B.harvest(), B.home(), B.deliver()], 15); expect(a.s.stock.tomato).toBe(1);
  // หอน้ำ: ปั๊มติดบ่อ ท่อถึงหอ สั่งเปิดตามระดับ พ่นใช้ 2 น้ำหยดใช้ 1
  a = farm(); a.addDevice('foi'); a.s.builds.push('pump', 'pipe', 'drip', 'well'); a.build('tower', -3, 3, 0); a.s.tank = 5; expect(run(a, 'foi', [B.pumpon(), B.spray(1), B.spray(1), B.spray(1)], 8)).toEqual(['ยังไม่มีปั๊มน้ำ ตั้งริมน้ำหรือข้างบ่อแล้วต่อท่อมาที่หอ', 'น้ำในหอเหลือไม่ถึง 2 ระดับ ต้องเปิดปั๊มก่อน']); expect(a.s.tank).toBe(1);
  expect(a.canBuild('pump', -4, 6, 0)).toContain('ริมน้ำ'); expect(a.build('well', -5, 6, 0)).toBe(true); expect(a.build('pump', -4, 6, 0)).toBe(true); expect(a.noPump()).toContain('ต่อไม่ถึง'); for (const [x, y] of [[-3, 6], [-3, 5], [-3, 4]]) expect(a.build('pipe', x, y, 0)).toBe(true); expect(a.noPump()).toBe(null); expect(a.linked({ at: 'pump' })).toBe(true); expect(a.pipeMask(-3, 5)).toBe(5); go(a, 5); expect(a.s.tank).toBe(1);
  run(a, 'foi', [B.forever(B.if({ k: 'lvl', n: 4 }, B.pumpon()), B.wait(1))], 30); expect([a.s.tank, a.s.pump]).toEqual([10, false]);
  for (const x of [-2, -1]) a.build('pipe', x, 4, 0); a.build('drip', 0, 4, 0); expect(a.waterNet.drips.length).toBe(1); crop(a, 2, 5, 'lettuce', .2, 0); expect(a.cond('foi', { k: 'dripdry' })).toBe(true); run(a, 'foi', [B.dripon()], 3); expect([a.s.tank, a.cell(2, 5).wet > 0, a.cond('foi', { k: 'dripdry' })]).toEqual([9, true, false]); a.s.pump = true; a.raze(-3, 5); go(a, 1); expect(a.s.pump).toBe(false); run(a, 'foi', [B.pumpoff()], 2);
  { const o = JSON.parse(a.save()); delete o.wsys; o.tank = 3; const b = new Sim(o); expect([b.s.tank, b.oldTower]).toEqual([6, true]); go(b, 10); expect(b.s.tank).toBeGreaterThan(7); b.move(-3, 3, -3, 8, 0); expect(b.oldTower).toBe(false); }
  op('pumpon', 'pumpoff', 'dripon'); conds.add('lvl').add('dripdry'); op('spray', 'cook', 'feed', 'collect', 'seek');
});
test('สายการผลิต: หยิบ ขับไปเครื่อง ใส่ รอ หยิบของเสร็จ ส่ง', () => {
  let a = farm(); a.build('mill', -2, 4, 0); a.s.stock = { wheat: 5 }; const P = run(a, 'fueang', [B.take('wheat', 4), B.goto('mill'), B.load(), B.wait(12), B.unload(), B.haul(), B.deliver()], 40); expect(P).toEqual([]); expect([a.s.stock.flour, a.s.stock.wheat]).toEqual([2, 1]);
  a.s.stock = { tomato: 3 }; expect(run(a, 'fueang', [B.take('tomato', 3), B.goto('mill'), B.load()], 20)).toContain('ในตะกร้าไม่มีของที่เครื่องนี้ใช้'); expect(run(a, 'fueang', [B.goto('oven')], 5)).toContain('ยังไม่ได้ตั้งเตาอบ'); expect(run(a, 'fueang', [B.fwd(1), B.take('tomato', 1)], 5)).toContain('ต้องยืนติดกับที่เก็บของก่อนหยิบ');
  const m = a.mach(-2, 4); m.in = { wheat: 3 }; m.out = { flour: 1 }; a.s.stock = {}; a.raze(-1, 5); expect([a.s.stock.wheat, a.s.stock.flour]).toEqual([3, 1]); op('take', 'goto', 'load', 'unload');
});
test('สายไฟ: เครื่องที่ต่อไม่ถึงแหล่งไฟไม่ทำงาน ปักเสาแล้วทำงาน', () => {
  const a = farm(); a.s.features.power = true; a.s.pw = 40; a.build('mill', 8, 10, 0); const m = a.mach(8, 10); m.in = { wheat: 2 }; go(a, 8); expect([a.wired(8, 10), m.off, m.out.flour]).toEqual([false, 2, undefined]); expect(a.loose().length).toBe(1);
  a.build('pole', 2, 5, 0); a.build('pole', 6, 9, 0); expect(a.wired(8, 10)).toBe(true); go(a, 8); expect(m.out.flour).toBe(1);
  a.build('mill', 5, 16, 0); a.s.time = 90; expect(a.wired(5, 16)).toBe(false); a.build('solar', 9, 16, 0); expect(a.netAt(5, 16).main).toBe(false); expect(a.wired(5, 16)).toBe(true); const z = a.mach(5, 16); z.in = { wheat: 2 }; go(a, 12); expect(z.out.flour).toBe(1);
  const b = new Sim(JSON.parse(a.save())); expect(b.netAt(5, 16).e).toBeGreaterThan(0); a.addDevice('mo'); a.build('kitchen', -10, 16, 0); a.s.stock = { lettuce: 3, carrot: 1 }; const P = run(a, 'mo', [B.cook('salad')], 5); expect(P[0]).toContain('ยังไม่ได้ต่อไฟ'); expect(a.s.stock.salad).toBeUndefined();
});
test('เซฟก่อนมีสายไฟ เครื่องเดิมไม่ดับ', () => { const a = farm(); a.s.features.power = true; a.build('charger', 8, 10, 0); const s = JSON.parse(a.save()); s.v = 5; delete s.cells[0].zz; const b = new Sim(s); expect(b.wired(8, 10)).toBe(true); expect(a.wired(8, 10)).toBe(false); });
test('โรงงาน: หุ่นส่งเข้าคิวแล้วไปได้เลย เครื่องผลิตตามกระดานของมัน หุ่นมารับของเสร็จไปเก็บ', () => {
  let a = farm(); a.build('mill', -2, 4, 0); const id = a.bld(-2, 4).id; expect([a.s.devs[id].k, a.nameOf(id), !!a.rt[id].gen]).toEqual(['mill', 'P-01', true]); a.s.stock = { wheat: 30 }; a.s.up.bag = 3; const t0 = a.s.time;
  expect(run(a, 'fueang', [B.fetch('wheat', 14), B.put('mill'), B.store()], 30)).toEqual([]); const m = a.mach(-2, 4); expect((m.in.wheat || 0) + (m.r != null ? 2 : 0) + (m.out.flour || 0) * 2).toBe(10); expect(a.s.stock.wheat).toBe(20); expect(a.s.time - t0).toBeLessThan(40);
  go(a, 40); expect([m.in.wheat, m.out.flour]).toEqual([undefined, 5]); expect(run(a, 'fueang', [B.get('mill'), B.store()], 20)).toEqual([]); expect(a.s.stock.flour).toBe(5); expect(run(a, 'fueang', [B.get('mill'), B.put('mill'), B.store()], 10)).toEqual(['โรงโม่ยังไม่มีของเสร็จ', 'ในตะกร้าไม่มีของที่โรงโม่ใช้', 'ตะกร้าว่าง ไม่มีอะไรให้เก็บ']);
  // เขียนกระดานเอง: เลือกสูตร และรอให้คิวครบก่อน
  const set = (...L) => { a.setProg(id, { main: L, fn: [] }); a.run(id); }; m.in = { wheat: 4, chili: 3 }; m.out = {}; set(B.make('chilip')); go(a, 9); expect([m.out, m.in, !!a.rt[id].gen]).toEqual([{ chilip: 1 }, { wheat: 4 }, false]);
  m.out = {}; set(B.forever(B.if({ k: 'qin', item: 'wheat', n: 6 }, B.make('flour')))); go(a, 12); expect(m.out).toEqual({}); m.in.wheat = 6; go(a, 12); expect([m.out.flour, m.in.wheat]).toEqual([1, 4]); expect([a.cond(id, { k: 'qout', n: 1 }), a.cond(id, { k: 'qout', n: 2 })]).toEqual([true, false]);
  m.in = { wheat: 10 }; m.out = { mash: 10 }; set(B.forever(B.make())); go(a, 8); expect([m.r, a.rt[id].msg]).toEqual([null, 'ถาดของเสร็จเต็ม รอหุ่นมารับ']);
  // ย้ายแล้วกระดานตามไป รื้อแล้วหายไป เซฟเก่าที่เครื่องยังไม่มีกระดานก็ได้
  expect(a.move(-2, 4, -2, 7)).toBe(true); expect([a.bld(-2, 7).id, a.rt[id].y]).toEqual([id, 7]); const o = JSON.parse(a.save()); delete o.devs[id]; delete o.cells.find((c) => c.b?.k === 'mill').b.id; const b = new Sim(o); expect(b.s.devs[b.bld(-2, 7).id].on).toBe(true); a.raze(-2, 7); expect([a.s.devs[id], a.rt[id]]).toEqual([undefined, undefined]);
  // สองเครื่องต่อกัน พร้อมของเสริม
  a = farm(); for (const q of [['husker', -2, 4], ['mill', -5, 4], ['oven', -2, 7]]) expect(a.build(...q, 0)).toBe(true); a.s.stock = { rice: 12, egg: 4 }; a.setProg('fueang', { main: [B.forever(B.fetch('rice', 8), B.put('husker'), B.fetch('egg', 4), B.put('oven'), B.get('husker'), B.put('mill'), B.get('mill'), B.put('oven'), B.get('oven'), B.store())], fn: [] }); a.run('fueang'); go(a, 260); expect(a.s.stock.eggcake).toBe(4); expect(a.trace('fueang').length).toBeGreaterThan(0);
  a = farm(); a.s.blocks = ['take', 'goto', 'load', 'unload']; expect(new Sim(JSON.parse(a.save())).s.blocks).toContain('make'); op('fetch', 'put', 'get', 'store', 'make'); conds.add('qin').add('qout');
});
test('วงจรปุ๋ย: เล้าให้ไข่และมูล ผักค้างแปลงเสีย หมักรวมกัน ใส่แล้วได้ผลสองเท่าและอยู่ได้นานขึ้น', () => {
  let a = farm(); a.s.features.waste = true; a.addDevice('kuk'); a.build('coop', -6, 1, 0); a.machOf('kuk').in = { lettuce: 1 }; run(a, 'kuk', [B.feed('lettuce'), B.wait(30), B.collect()], 50); expect(a.machOf('kuk').out).toEqual({ egg: 3, manure: 3 });
  // ผักเสีย
  const c = a.cell(0, 1); Object.assign(c, { t: 1, c: 'pumpkin', g: 1, wet: 0, o: 0 }); go(a, 590); expect(a.cond('fueang', { k: 'old' })).toBe(false); expect(a.spoiled(c)).toBe(false); go(a, 15); expect(a.spoiled(c)).toBe(true); run(a, 'fueang', [B.fwd(), B.harvest()], 5); expect(a.rt.fueang.bag).toEqual({ rot: 1 }); expect(c.c).toBe(null);
  // หมัก ไม่ต้องต่อไฟ สูตรเดียวกันรับได้หลายแบบ
  a.s.features.power = true; a.s.pw = 0; expect(a.canBuild('comp', -2, 4, 0)).toBe(null); a.build('comp', -2, 4, 0); expect(a.wired(-2, 4)).toBe(true); expect(a.loose().filter((q) => q[0] !== "coop")).toEqual([]); const m = a.mach(-2, 4); m.in = { manure: 3, rot: 1 }; go(a, 20); expect([m.in, m.out]).toEqual([{}, { fert: 2 }]); const id = a.bld(-2, 4).id; a.setProg(id, { main: [B.forever(B.make('fert'))], fn: [] }); a.run(id); m.in = { rot: 2 }; go(a, 14); expect(m.out.fert).toBe(3);
  // ใส่ปุ๋ย: ถุงละ 3 ช่อง ได้ผลสองเท่าหนึ่งรอบ
  a = farm(); a.s.features.waste = true; a.s.stock = { fert: 1 }; const L = [1, 2, 3, 4].map((y) => Object.assign(a.cell(0, y), { t: 1, c: null, b: null })); const bad = run(a, 'fueang', [B.fetch('fert', 1), B.home(), B.rep(4, B.fwd(), B.fert())], 30); expect(L.map((q) => !!q.f)).toEqual([true, true, true, false]); expect(bad).toEqual(['ในตะกร้าไม่มีปุ๋ย ไปหยิบจากที่เก็บก่อน']);
  for (const q of L) Object.assign(q, { c: 'carrot', g: 1, o: 0 }); go(a, 700); expect(L.map((q) => a.spoiled(q))).toEqual([false, false, false, true]); a.rt.fueang.x = 0; a.rt.fueang.y = 0; a.rt.fueang.dir = 0; a.rt.fueang.bag = {}; run(a, 'fueang', [B.rep(4, B.fwd(), B.harvest())], 20); expect(a.rt.fueang.bag).toEqual({ carrot: 6, rot: 1 }); expect(L.map((q) => !!q.f)).toEqual([false, false, false, false]); op('fert'); conds.add('old').add('fertd');
});
test('บล็อกควบคุมและสูตรลัด', () => {
  let a = farm(); run(a, 'fueang', [B.rep(4, B.fwd())]); expect(at(a)[1]).toBe(4); run(a, 'fueang', [B.until({ k: 'ahead', a: 'tree', not: true }, B.fwd())]); expect(at(a)[1]).toBe(0);
  a.cell(0, 5).b = { k: 'tree', r: 0, w: 1 }; run(a, 'fueang', [B.until({ k: 'blocked' }, B.fwd())]); expect(at(a)[1]).toBe(4);
  a = farm(); run(a, 'fueang', [B.forever(B.fwd(), B.back())], 8); expect(!!a.rt.fueang.gen).toBe(true); a.stop('fueang');
  run(a, 'fueang', [B.fwd(), B.wait(5), B.fwd()], 3); expect(at(a)[1]).toBe(1); go(a, 6); expect(at(a)[1]).toBe(2);
  run(a, 'fueang', [B.ifelse({ k: 'blocked' }, [B.left()], [B.right()])]); expect(at(a)[2]).toBe(1); run(a, 'fueang', [B.if({ k: 'blocked' }, B.left())]); expect(at(a)[2]).toBe(0);
  run(a, 'fueang', [B.call(), B.call()], 20, [B.fwd(2)]); expect(at(a)[1]).toBe(4);
  op('rep', 'forever', 'until', 'wait', 'if', 'ifelse', 'call'); expect(Object.keys(BLOCKS).filter((o) => !ops.has(o))).toEqual([]);
});
test('เงื่อนไขทุกข้อ จริงและเท็จถูกข้าง', () => {
  const a = farm(); for (const d of ['foi', 'mo', 'kuk', 'peek']) a.addDevice(d); const r = a.rt.fueang, C = (want, c, id = 'fueang') => { conds.add(c.k); expect([c.k, a.cond(id, c)]).toEqual([c.k, want]); expect(a.cond(id, { ...c, not: true })).toBe(!want); }; r.x = 0; r.y = 2; const c = a.cell(0, 2);
  Object.assign(c, { t: 0, c: null, wet: 0 }); C(true, { k: 'untilled' }); C(false, { k: 'empty' }); C(false, { k: 'ripe' }); c.t = 1; C(false, { k: 'untilled' }); C(true, { k: 'empty' }); C(true, { k: 'dry' }); c.wet = 9; C(false, { k: 'dry' }); c.c = 'lettuce'; c.g = .5; C(false, { k: 'ripe' }); C(false, { k: 'empty' }); c.g = 1; C(true, { k: 'ripe' }); C(true, { k: 'found', t: 'ripe' }, 'peek');
  C(false, { k: 'blocked' }); C(false, { k: 'ahead', a: 'tree' }); a.cell(0, 3).b = { k: 'tree', r: 0, w: 1 }; C(true, { k: 'blocked' }); C(true, { k: 'ahead', a: 'tree' }); c.c = null; c.b = { k: 'mark', r: 1 }; C(true, { k: 'mark', m: 1 }); C(false, { k: 'mark', m: 0 });
  C(false, { k: 'bagfull' }); r.bag = { lettuce: a.bagCap('fueang') }; C(true, { k: 'bagfull' }); a.build('tower', -3, 3, 0); C(false, { k: 'zonedry', z: 1 }, 'foi'); crop(a, a.zoneRect(1)[0], 4, 'lettuce', .3, 0); C(true, { k: 'zonedry', z: 1 }, 'foi'); a.s.tank = 0; C(true, { k: 'tankempty' }, 'foi'); a.s.tank = 2; C(false, { k: 'tankempty' }, 'foi');
  a.s.features.power = true; a.s.bat.fueang = 20; C(true, { k: 'low', n: 30 }); a.s.bat.fueang = 60; C(false, { k: 'low', n: 30 }); a.s.pw = 1; C(true, { k: 'grid', n: 30 }); a.s.pw = a.store(); C(false, { k: 'grid', n: 30 });
  a.s.rain = 0; C(false, { k: 'rain' }); a.s.time = 90; C(true, { k: 'sunny' }); C(false, { k: 'night' }); a.s.rain = 20; C(true, { k: 'rain' }); a.s.rain = 0; let n = 0; while (!a.isNight && n++ < 400) a.s.time = (a.s.time + 1) % 300; C(true, { k: 'night' }); C(false, { k: 'sunny' });
  a.s.stock = { carrot: 2 }; C(false, { k: 'stock', item: 'carrot', n: 3 }, 'mo'); a.s.stock.carrot = 3; C(true, { k: 'stock', item: 'carrot', n: 3 }, 'mo'); C(false, { k: 'full', item: 'carrot' }); a.s.stock.carrot = 999; C(true, { k: 'full', item: 'carrot' }); a.s.coop.feed = 0; a.s.coop.eggs = 0; C(true, { k: 'troughempty' }, 'kuk'); C(false, { k: 'haseggs' }, 'kuk'); a.s.coop.feed = 2; a.s.coop.eggs = 2; C(false, { k: 'troughempty' }, 'kuk'); C(true, { k: 'haseggs' }, 'kuk');
  a.s.features.power = false; a.build('mill', 5, 16, 0); C(true, { k: 'mneed', mc: 'mill' }); C(false, { k: 'mdone', mc: 'mill' }); a.mach(5, 16).in = { wheat: 2 }; C(false, { k: 'mneed', mc: 'mill' }); a.mach(5, 16).out = { flour: 1 }; C(true, { k: 'mdone', mc: 'mill' });
  r.x = 3; r.y = 2; C(true, { k: 'row', ax: 'x', n: 4, cmp: 'ge' }); C(false, { k: 'row', ax: 'x', n: 5, cmp: 'ge' }); C(true, { k: 'row', ax: 'x', n: 4, cmp: 'eq' }); C(false, { k: 'row', ax: 'x', n: 3, cmp: 'le' }); C(true, { k: 'row', ax: 'y', n: 2, cmp: 'le' }); C(false, { k: 'row', ax: 'y', n: 3, cmp: 'ge' }); r.x = -1; C(false, { k: 'row', ax: 'x', n: 1, cmp: 'ge' });
  { const q = a.soil(r.x, r.y); Object.assign(q, { t: 1, c: 'lettuce', g: .3, pz: 1 }); C(true, { k: 'pest' }); q.pz = 0; C(false, { k: 'pest' }); }
  C(true, { k: 'inseason', item: 'wheat' });
  C(false, { k: 'storm' }); a.egStart(); a.eventsOn(); a.seasonsOn(); C(true, { k: 'inseason', item: 'rice' }); C(false, { k: 'inseason', item: 'wheat' }); C(false, { k: 'storm' }); a.eg.ev.next.at = a.now + 10; C(true, { k: 'storm' });
  expect(Object.keys(CONDS).filter((k) => !conds.has(k))).toEqual([]);
});
test('คำใบ้ผ่านจริงทุกเควส แม้แปลงว่าง รก หรือมีผักอื่นขวาง', () => {
  const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), sim = new Sim(), bad = [];
  const play = (s, q) => { s.startQuest(); /* ผู้เล่นขายของส่วนเกินและสร้างยุ้งเพิ่มเมื่อช่องใกล้เต็ม */ for (const k in s.s.stock) if (s.inBarn(k)) s.s.stock[k] = Math.min(s.s.stock[k], s.slotSize(k)); while (s.slots() - s.slotsUsed() < 4) s.s.xslots = (s.s.xslots || 0) + 6; if (q.random) { s.s.coins += 200; s.buyRandom(() => 0); } for (const id of q.land || []) if (!s.s.own.includes(id)) { s.s.coins += 1000; s.buyLand(id); } for (const [k, x, y, r] of q.build || []) { s.s.coins += 600; { const [w, h] = s.size2(k, r); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) while (['tree', 'stump', 'sapling'].includes(s.bld(x + i, y + j)?.k)) s.bld(x + i, y + j).k === 'sapling' ? s.raze(x + i, y + j) : s.byHand('t:axe', x + i, y + j); } s.build(k, x, y, r); } for (const [k, x, y] of q.hand || []) { s.s.coins += 10; s.tool(k, x, y); } for (const id of q.buy || []) { s.s.coins += 150; s.buyBot(); } for (const id of q.equip || []) { s.s.coins += 900; if (!s.s.parts.includes(id)) s.craft(id); s.equip('fueang', id); }
    const set = (all) => { const P = planOf(s).progs; for (const id in P) if (all || !s.rt[id].gen) { walk(P[id].main, (b) => expect(s.s.blocks).toContain(b.op)); s.setProg(id, P[id]); s.run(id); } }; set(true); let t = 0, w = 0; while (s.s.quest.phase === 'active' && t < 900) { s.tick(.05); t += .05; if ((w += .05) > 4) { w = 0; set(); } } return s.s.quest.phase; };
  QUESTS.forEach((q, i) => { const snap = sim.save(); for (const mode of ['bare', 'messy', 'other']) { const b = new Sim(JSON.parse(snap)), R = rnd(i * 77 + 5); for (let y = 1; y < 14; y++) for (let x = 0; x < 8; x++) { const c = b.cell(x, y); if (c.b) continue; Object.assign(c, { t: 0, c: null, g: 0, wet: 0 }); if (mode === 'messy' && R() < .6) { c.t = 1; if (i > 3 && R() < .6) { c.c = b.s.crops[Math.floor(R() * b.s.crops.length)]; c.g = R(); c.wet = R() * 10; } } if (mode === 'other' && i > 3) Object.assign(c, { t: 1, c: 'lettuce', g: 1 }); } if (play(b, q) !== 'ready') bad.push([i + 1, q.title, mode, JSON.stringify(b.s.stock), b.s.coins]); } if (play(sim, q) !== 'ready') bad.push([i + 1, q.title, 'normal']); const c = sim.claimQuest(); if (c?.dev) sim.addDevice(c.dev); });
  expect(bad).toEqual([]);
}, 120000);
test('การซ้อมคำใบ้ไม่แตะไร่จริง', () => { const a = new Sim(); a.startQuest(); const s0 = a.save(), r = rehearse(a, planOf(a), Sim); expect(r.ok).toBe(true); expect(a.save()).toBe(s0); for (const k in PLANS) expect(QUESTS.some((q) => q.title === k)).toBe(true); });
test('เซฟแล้วเปิดใหม่ได้ทุกเควส และตัวเลขในตัวอย่างตั้งได้จริงบนบล็อก', () => {
  const sim = new Sim(), num = (P) => { for (const id in P) for (const l of [P[id].main, P[id].fn]) walk(l, (b) => { if (b.n != null) { const d = BLOCKS[b.op].p.n; expect([b.op, b.n, b.n >= d.min && b.n <= d.max]).toEqual([b.op, b.n, true]); } }); };
  QUESTS.forEach((q) => { sim.startQuest(); for (const id of q.buy || []) { sim.s.coins += 150; sim.buyBot(); } const P = planOf(sim).progs; num(P); for (const id in P) { sim.setProg(id, P[id]); sim.run(id); } const b = new Sim(JSON.parse(sim.save())); go(b, 1); expect(Object.keys(b.rt)).toEqual(Object.keys(sim.s.devs)); sim.s.quest.phase = 'ready'; sim.goals().forEach((g) => { if (g.t === 'have') sim.s.stock[g.item] = g.n; }); const keep = sim.goalDone; sim.goalDone = () => true; const c = sim.claimQuest(); sim.goalDone = keep; if (c?.dev) sim.addDevice(c.dev); });
});

test('ตั้งชื่อเครื่องได้ และอยู่ในเซฟ', () => { const a = farm(); expect(a.rename('fueang', '  เจ้า <b>ส้ม  ')).toBe('เจ้า bส้ม'); expect(new Sim(JSON.parse(a.save())).nameOf('fueang')).toBe('เจ้า bส้ม'); expect(a.rename('fueang', '')).toBe('A-01'); });
test('ตั้งชื่อไร่ได้ อยู่ในเซฟ และไปโผล่ในบทพูด', () => { const a = farm(); expect(a.farmName).toBe(FARM); expect(a.nameFarm(' ไร่ <b>ลมโชย{x} ')).toBe('ไร่ bลมโชยx'); const b = new Sim(JSON.parse(a.save())); expect(b.farmName).toBe('ไร่ bลมโชยx'); NAMES.farm = () => b.farmName; expect(tx('ของ{farm}เอง')).toBe('ของไร่ bลมโชยx เอง'); NAMES.farm = null; expect(b.nameFarm('')).toBe(FARM); });
test('บทพูดใช้ชื่อปัจจุบันของเครื่อง และไม่มีชื่อเดิมหลงเหลือ', () => { const a = farm(); NAMES.of = (id) => a.nameOf(id); expect(tx('ให้{fueang}ไถ แล้ว{nut}ตาม')).toBe('ให้ A-01 ไถ แล้ว A-02 ตาม'.replace(/-/g, '-\u2060')); a.rename('fueang', 'ส้ม'); expect(tx('พา{fueang}ไป "{nut}"')).toBe('พาส้มไป "A-\u206002"'); expect(tx('เต็ม {item}')).toBe('เต็ม {item}'); NAMES.of = null; const all = JSON.stringify([QUESTS, DIARY]); expect(tx(all.replaceAll('{farm}', 'ไร่ทดสอบ'))).not.toMatch(/\{(fueang|nut|foi|mo|kuk|peek)\}|เฟือง|ฝอย|หม้อ|กุ๊ก/); });
test('อาหารไก่: โม่ข้าวโพดกับกะหล่ำ ได้ไข่มากและไวกว่า', () => { const eggs = (c) => { const a = farm(); a.addDevice('kuk'); a.build('coop', -6, 1, 0); a.machOf('kuk').in = { [c]: 1 }; run(a, 'kuk', [B.feed(c)], 2); go(a, 28); return [a.s.coop.eggs, a.s.coop.feed]; }; const a = farm(); a.build('mill', -2, 4, 0); a.s.stock = { corn: 2, lettuce: 2 }; run(a, 'fueang', [B.take('corn', 2), B.take('lettuce', 2), B.goto('mill'), B.load(), B.wait(10), B.unload(), B.haul(), B.deliver()], 40); expect(a.s.stock.mash).toBe(2); const m = eggs('mash'), c = eggs('corn'); expect(m[0]).toBeGreaterThan(c[0]); expect(m[0] + m[1]).toBe(12); });

test('เสาโคมไฟกินไฟเฉพาะตอนกลางคืนและต้องต่อไฟ ส่วนตะเกียงไม่ใช้ไฟ', () => { const a = farm(); a.s.features.power = true; a.s.builds = ['street', 'torch']; a.s.coins = 999; expect(a.build('street', 1, 2)).toBeTruthy(); expect(a.build('torch', 3, 3)).toBeTruthy(); expect(a.wired(1, 2)).toBe(true); const use = (t) => { a.s.time = t; a.s.pw = 30; a.s.legacy = false; a.tickPower(1); return 30 - a.s.pw; }; expect(use(60)).toBeCloseTo(0, 5); expect(use(240)).toBeCloseTo(.04, 5); });

test('มาตรวัดระบบน้ำบอกของที่ขาดถูกลำดับ หอเก่าเติมเองจนกว่าจะต่อปั๊ม', () => {
  const a = farm(); a.s.builds.push('tower', 'well', 'pump', 'pipe'); if (!a.s.devs.foi) a.addDevice('foi'); if (!a.spots.tower) a.build('tower', -2, 3); const [x, y] = a.spots.tower[0]; a.cell(x, y).b.lg = 1; a._aux = null;
  expect([a.waterSys.old, a.waterSys.need]).toEqual([true, null]); delete a.cell(x, y).b.lg; a._aux = null; expect(a.waterSys.need).toBe('pump');
  a.build('well', x, y - 3); a.build('pump', x, y - 2); expect([a.waterSys.src, a.waterSys.need]).toEqual([true, 'pipe']); a.cell(x, y).b.lg = 1; a.build('pipe', x, y - 1); expect([a.waterSys.pipe, a.oldTower]).toEqual([true, false]);
});

test('เล้าไก่ต้องต่อไฟ ไม่มีสายสั่งไม่ได้ ปักเสาถึงแล้วทำงาน เซฟเก่าได้สายใต้ดินจนกว่าจะย้าย', () => {
  const a = farm(); a.s.features.power = true; a.s.pw = 40; a.addDevice('kuk'); a.s.builds.push('pole'); a.build('coop', -6, 1, 0); expect(a.wired(-6, 1)).toBe(false); a.machOf('kuk').in = { corn: 2 };
  expect(run(a, 'kuk', [B.feed('corn')], 3)).toEqual(['ยังไม่ได้ต่อไฟ ลากเสาไฟมาให้ถึงก่อน']); expect(a.machOf('kuk').in.corn).toBe(2);
  const o = JSON.parse(a.save()); delete o.cw; const b = new Sim(o); expect(b.wired(-6, 1)).toBe(true); expect(new Sim(JSON.parse(a.save())).wired(-6, 1)).toBe(false);
  a.build('pole', -3, 1); expect(a.wired(-6, 1)).toBe(true); const p = a.s.pw; expect(run(a, 'kuk', [B.feed('corn')], 3)).toEqual([]); expect([a.s.coop.feed > 0, a.s.pw < p]).toEqual([true, true]);
});

test('เปิดดูแท็บอื่นแล้วหุ่นยังทำแท็บเดิมต่อ โหลดเซฟกลับมาก็ยังเป็นแท็บเดิม สั่งแท็บใหม่จึงเปลี่ยน', () => {
  const a = farm(), d = a.s.devs.fueang; a.setProg('fueang', { main: [B.forever(B.fwd(), B.back())], fn: [] }); d.progs[1].main = [B.forever(B.right())]; a.run('fueang');
  d.slot = 1; go(a, 5); expect([!!a.rt.fueang.gen, d.rs, a.rt.fueang.dir]).toEqual([true, 0, 0]);
  const b = new Sim(JSON.parse(a.save())); go(b, 5); expect([!!b.rt.fueang.gen, b.s.devs.fueang.slot, b.s.devs.fueang.rs, b.rt.fueang.dir]).toEqual([true, 1, 0, 0]);
  a.run('fueang'); expect(d.rs).toBe(1); d.slot = 2; expect(a.run('fueang')).toBe(false); expect(!!a.rt.fueang.gen).toBe(true);
});

test('ไปหยิบของที่คลังไม่มี บอกได้ว่าค้างอยู่ที่เครื่องไหน', () => {
  const a = farm(); a.s.builds.push('comp'); a.s.coins = 999; a.s.stock = { wood: 50 }; expect(run(a, 'fueang', [B.fetch('fert', 2)], 4)).toEqual(['ในคลังไม่มีปุ๋ยหมัก']);
  a.put('comp', -5, 3, 0); a.addMach(-5, 3); expect(a.whereIs('fert')).toContain('ยังทำไม่เสร็จ'); a.mach(-5, 3).out = { fert: 4 }; expect(run(a, 'fueang', [B.fetch('fert', 2)], 4)).toEqual(['ในคลังไม่มีปุ๋ยหมัก แต่ค้างอยู่ที่เครื่องหมักปุ๋ย 4 ชิ้น ให้หุ่นไปรับมาเก็บก่อน']);
  a.mach(-5, 3).out = {}; a.s.stock.fert = 3; expect(run(a, 'fueang', [B.fetch('fert', 2)], 4)).toEqual([]); expect(a.rt.fueang.bag.fert).toBe(2);
});

test('ตอนคุย: วางอาคารล้อมจุดเดิม คนพูดย้ายไปที่โล่งและไม่มีอะไรบัง', () => {
  const a = farm(), lv = () => 0, seen = (x, y) => a.inside(x, y) && y > -11, at = [2.4, 1.9]; for (const [k, x, y] of [['kitchen', 2, -2], ['mill', 2, -5], ['coop', -2, -2], ['pole', 4, -3]]) a.put(k, x, y, 0);
  const old = { x: 2.4, z: 1.9, low: .5, ty: .35, cost: 0 }, cam = { x: 2.4 + Math.sin(.12) * 5, y: 1.6, z: 1.9 + Math.cos(.12) * 5 }; expect(blockers(a, old, cam, lv).length).toBeGreaterThan(0);
  const L = standing(a, at, seen, lv); expect(L.length).toBeGreaterThan(5); for (const p of L) expect(a.bld(p.x, -p.z)?.k).toBeUndefined();
  for (const D of [4, 7.6]) expect(frameTalk(a, L, { yaw: .12, pitch: .14, D, lv }).cut).toEqual([]);
});

test('โดรนสั่งบินทีละช่องได้ ข้ามอาคารได้ แต่ไม่ออกนอกที่ดิน ขนของเข้าเครื่องได้', () => {
  const a = farm(); a.addDevice('peek'); a.s.features.power = false; const r = a.rt.peek, [hx, hy] = [r.x, r.y]; a.put('barn', hx, 2, 0);
  expect(run(a, 'peek', [B.fwd(5), B.right(), B.fwd(2), B.back(1)], 8)).toEqual([]); expect([r.x, r.y, r.dir]).toEqual([hx + 1, hy + 5, 1]);
  expect(run(a, 'peek', [B.rep(40, B.fwd(1))], 40).every((m) => m === 'สุดขอบดาวแล้ว')).toBe(true); { const f = new Sim(); f.addDevice('peek'); const P = []; for (let x = -13; x < 24; x++) P.push(f.block('peek', x, 3, x, 4)); expect([P.includes(null), P.includes('สุดเขตที่ดินของเราแล้ว')]).toEqual([true, true]); }
  a.put('comp', -5, 3, 0); a.run(a.addMach(-5, 3)); a.s.stock.manure = 6; expect(run(a, 'peek', [B.home(), B.fetch('manure', 4), B.put('comp'), B.wait(25), B.get('comp'), B.store()], 60)).toEqual([]); expect([a.s.stock.manure, a.s.stock.fert]).toEqual([2, 2]);
  const b = a.bld(r.x, r.y); expect(!b || !b.solid).toBe(true); a.setProg('peek', { main: [B.fwd(3), B.left(), B.fwd(1), B.seek('ripe'), B.fwd(2)], fn: [] }); expect(a.trace('peek').length).toBe(5);
  for (const op of ['fwd', 'back', 'left', 'right', 'haul', 'plug', 'fetch', 'put', 'get', 'store']) expect(BLOCKS[op].dev).toContain('drone');
});

test('โดรนเก็บกล่องเสบียงได้ทั้งบินไปหาและบินผ่าน เฉพาะในที่ดินของเรา เก็บแล้วไม่ไปซ้ำ', () => {
  const a = farm(); a.addDevice('peek'); a.s.features.power = false; const n = FINDS.length - a.s.found.length; expect(n).toBeGreaterThan(5);
  expect(run(a, 'peek', [B.rep(n, B.seek('box'))], 60)).toEqual([]); expect(a.s.found.length).toBe(FINDS.length); expect(run(a, 'peek', [B.seek('box')], 3)).toEqual(['ยังไม่เจอ']);
  const f = new Sim(); f.addDevice('peek'); expect(f.find(f.rt.peek, 'box')).toBe(null); const g = farm(); g.addDevice('peek'); const r = g.rt.peek, q = FINDS.find((z) => z.id === 'ridge'); g.s.found = []; run(g, 'peek', [B.right(), B.fwd(q.x - r.x)], 8); expect(g.s.found).toEqual(['ridge']);
});

test('ท่อฝังดิน: ลอดใต้อาคาร แปลง และน้ำได้ ต่อกับท่อบนดิน ขุดออกได้เงินคืน ไม่กินช่อง', () => {
  const a = farm(); a.addDevice('foi'); a.s.builds.push('tower', 'well', 'pump', 'pipe', 'upipe', 'fence', 'chest', 'road'); a.s.coins = 500; a.build('tower', -3, 8, 0); a.build('well', -3, 2, 0); expect(a.build('pump', -3, 3, 0)).toBe(true); a.build('pipe', -3, 4, 0); a.build('chest', -3, 5, 0); crop(a, -3, 6, 'corn', .5);
  expect(a.waterNet.pumps.length).toBe(0); const c = a.s.coins; for (const y of [5, 6, 7]) expect(a.build('upipe', -3, y, 0)).toBe(true); expect([a.s.coins, a.waterNet.pumps.length, a.bld(-3, 5).k, a.cell(-3, 6).c]).toEqual([c - 24, 1, 'chest', 'corn']);
  expect(a.canBuild('upipe', -3, 5)).toBe('มีท่อฝังอยู่แล้ว'); expect(a.canBuild('upipe', -3, 4)).toContain('ท่อน้ำ'); expect(a.canBuild('road', -3, 7, 0)).toBe(null); a.build('road', -3, 7, 0); expect(a.noDig(-3, 6)).toBeTruthy();
  const b = new Sim(JSON.parse(a.save())); expect(b.waterNet.pumps.length).toBe(1); expect(a.raze(-3, 5)).toBe(true); expect(a.waterNet.pumps.length).toBe(1); expect(a.raze(-3, 5)).toBe(true); expect([a.waterNet.pumps.length, a.piped(-3, 5), a.raze(-3, 5)]).toEqual([0, false, false]);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (a.water(x, y) && a.owned(x, y)) { expect(a.canBuild('upipe', x, y)).toBe(null); return; }
});

test('ทางเดินหินวางได้ หุ่นวิ่งทับความเร็วปกติ รื้อได้เงินคืน', () => {
  const a = farm(); a.s.builds.push('path'); a.s.stock = {}; a.s.coins = 10; expect(a.build('path', 0, 2)).toBe(true); expect(a.s.coins).toBe(8); expect(run(a, 'fueang', [B.fwd(4)], 4)).toEqual([]); expect(a.rt.fueang.y).toBe(4); a.raze(0, 2); expect(a.s.coins).toBe(10);
});

test('แผ่นทางด่วนหันได้สองแนว หันแล้วยังวิ่งเร็วเท่าเดิม', () => {
  const a = farm(); a.s.builds.push('road'); const t = (r) => { a.build('road', 0, 1, r); const x = a.rt.fueang; x.x = 0; x.y = 1; x.dir = 0; a.begin(x, { op: 'fwd', b: {} }); const d = x.act.dur; x.act = null; a.raze(0, 1); return d; }; const p = t(0); expect(t(1)).toBeCloseTo(p); expect(p).toBeLessThan(.3);
  a.build('road', 2, 2, 0); expect(a.move(2, 2, 2, 2, 1)).toBe(true); expect(a.bld(2, 2).r).toBe(1);
});

test('ย้ายคำสั่งข้ามหุ่น: ชดเชยระยะแท่น ไปทำแปลงเดิมทุกแบบโปรแกรม', () => {
  const a = farm(); for (const d of ['nut', 'slak', 'plao']) a.addDevice(d); const F = [B.rep(4, B.fwd(1))], spots = (id, p) => { a.setProg(id, p); return [...new Set(a.trace(id, 900).filter((q) => q[1] > 0).map((q) => q[0] + ',' + q[1]))].sort().join(' '); };
  const P = [
    { main: [B.deliver(), B.charge(), B.forever(B.right(), B.fwd(5), B.left(), B.rep(3, B.call(), B.back(4), B.right(), B.fwd(1), B.left()), B.home(), B.deliver(), B.charge())], fn: F },
    { main: [B.fwd(3), B.right(), B.fwd(2)], fn: [] }, { main: [B.rep(3, B.fwd(2), B.home(), B.deliver())], fn: [] }, { main: [B.rep(3, B.fwd(2), B.right(), B.fwd(1), B.left())], fn: [] }, { main: [B.forever(B.call(), B.home())], fn: F },
    { main: [B.right(), B.fwd(1), B.left(), B.fwd(2), B.home(), B.right(), B.fwd(6), B.left(), B.fwd(3)], fn: [] }, { main: [B.call(), B.fwd(1)], fn: [B.fwd(2), B.home(), B.fwd(3), B.right(), B.fwd(1)] },
  ];
  for (const [i, p] of P.entries()) for (const [x, y] of [['slak', 'nut'], ['nut', 'slak'], ['fueang', 'plao'], ['plao', 'fueang']]) { const s = spots(x, p); expect(s.length).toBeGreaterThan(2); expect([i, x, y, spots(y, rebase(p, a.home(x), a.home(y)))]).toEqual([i, x, y, s]); }
  const q = rebase(P[0], a.home('slak'), a.home('nut')); expect(q.main[2].body[1].n).toBe(7); const f = { main: [B.forever(B.fetch('carrot', 6), B.put('press'), B.store())], fn: [] }; expect(rebase(f, [3, 0], [1, 0]).main[0].body.length).toBe(3);
});
test('fruit dishes cook in the kitchen', () => {
  const a = farm(); a.addDevice('mo'); a.build('kitchen', -6, 1, 0); a.fruitsOn(); expect(a.s.dishes).toEqual(expect.arrayContaining(['mangorice', 'loikaew', 'ocake']));
  a.s.stock = { mango: 2, rice: 2 }; a.setProg('mo', { main: [B.forever(B.cook('mangorice'), B.wait(1))], fn: [] }); a.run('mo');
  expect(run(a, 'fueang', [B.fetch('mango', 2), B.fetch('rice', 2), B.put('kitchen'), B.wait(14), B.get('kitchen'), B.store()], 60).filter((m) => !m.startsWith('ในคิว'))).toEqual([]); expect(a.s.stock.mangorice).toBe(1);
});
test('packer packs veggie and fruit crates', () => {
  const R = MACH.packer.rec; expect(R.find((r) => r.out === 'cratej').in).toEqual({ juice: 1, tjuice: 1 }); expect(R.find((r) => r.out === 'cratef').in).toEqual({ mjuice: 1, ojuice: 1 });
  expect(itemName('cratej')).toBe('ลังน้ำผัก'); expect(itemName('cratef')).toBe('ลังน้ำผลไม้');
});
test('old logistics blocks upgrade to the merged set, palette hides them', () => {
  const ops = (L) => L.map((b) => b.op + (b.m ? ':' + b.m : '') + (b.item ? ':' + b.item : ''));
  const L = upgradeList([B.take('wheat', 4), B.goto('mill'), B.load(), B.wait(2), B.goto('mill'), B.unload(), B.haul(), B.deliver(), B.home(), B.deliver(), B.plug(), B.haul(), B.load(), B.rep(2, B.deliver())]);
  expect(ops(L)).toEqual(['fetch:wheat', 'put:mill', 'wait', 'get:mill:any', 'store', 'store', 'home', 'goto:pad', 'goto:store', 'put:mill', 'rep']); expect(ops(L.at(-1).body)).toEqual(['store']);
  for (const o of ['take', 'load', 'unload', 'deliver', 'haul', 'plug']) expect(BLOCKS[o].old).toBe(true);
  const a = farm(); a.s.blocks = ['deliver', 'haul', 'take', 'fwd']; a.s.devs.fueang.progs[0].main = [B.haul(), B.deliver()]; const b = new Sim(JSON.parse(a.save())); expect(b.s.blocks.sort()).toEqual(['fetch', 'fwd', 'goto', 'store']); expect(b.s.devs.fueang.progs[0].main.map((x) => x.op)).toEqual(['store']);
});
test('get picks one item from a machine, goto drives to store or pad', () => {
  const a = farm(); a.build('mill', -2, 4, 0); const m = a.mach(-2, 4); m.out = { flour: 3, chilip: 2 };
  expect(run(a, 'fueang', [B.get('mill', 'chilip'), B.store()], 20)).toEqual([]); expect(a.s.stock.chilip).toBe(2); expect(m.out).toEqual({ flour: 3 });
  expect(run(a, 'fueang', [B.get('mill', 'chilip')], 5)).toEqual(['โรงโม่ยังไม่มีพริกป่นที่ทำเสร็จ']);
  expect(run(a, 'fueang', [B.fwd(3), B.goto('store'), B.goto('pad')], 30)).toEqual([]);
});
