// ตรวจว่าบล็อกทุกตัวและเงื่อนไขทุกข้อทำตรงกับข้อความบนบล็อก และคำใบ้ทุกเควสใช้ได้จริงในไร่หลายสภาพ
import { test, expect } from 'bun:test';
import { Sim } from '../src/sim/sim.js';
import { BLOCKS, CONDS, B, makeBlock, walk } from '../src/data/blocks.js';
import { QUESTS } from '../src/data/quests.js';
import { PLANS, planOf, rehearse } from '../src/data/plans.js';
import { NAMES, tx, FARM } from '../src/data/names.js';
import { DIARY } from '../src/data/story.js';
import { PLOTS } from '../src/data/terrain.js';
const farm = () => { const a = new Sim(); a.s.own = PLOTS.map((p) => p.id); a.s.own.forEach((i) => a.claim(i)); a.land = null; a.addDevice('fueang'); a.s.features = { build: true, orders: false }; a.s.coins = 9999; a.s.builds = ['tower', 'kitchen', 'coop', 'chest', 'charger', 'mark', 'solar', 'pole', 'battery', 'mill', 'press', 'husker', 'oven', 'packer', 'lamp']; a.s.quest = { i: 36, phase: 'x', prog: [], step: 0 }; return a; };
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
  let a = farm(); const p = run(a, 'fueang', [B.fwd(), B.till(), B.plant('lettuce'), B.water()]); expect(p).toEqual([]); const c = a.cell(0, 1); expect([c.t, c.c, c.wet > 0]).toEqual([1, 'lettuce', true]);
  go(a, 20); expect(c.g).toBeGreaterThanOrEqual(1); run(a, 'fueang', [B.fwd(), B.harvest(), B.home(), B.deliver()]); expect([a.s.stock.lettuce, c.c]).toEqual([1, null]);
  a = farm(); a.cell(0, 2).b = { k: 'tree', r: 0, w: 1 }; run(a, 'fueang', [B.fwd(), B.chop(), B.fwd()]); expect(a.s.stock.wood).toBe(3); expect(at(a)).toEqual([0, 2, 0]);
  a = farm(); run(a, 'fueang', [B.fwd(), B.dig()]); expect(a.level(0, 2)).toBe(-1); expect(a.s.stock.soil).toBe(1); run(a, 'fueang', [B.fwd(), B.fill()]); expect(a.level(0, 2)).toBe(0); expect(a.s.stock.soil).toBe(0);
  op('till', 'plant', 'water', 'harvest', 'deliver', 'chop', 'dig', 'fill');
});
test('หอพ่นน้ำ ครัว เล้าไก่ โดรน', () => {
  let a = farm(); a.addDevice('foi'); expect(a.build('tower', -3, 3, 0)).not.toBe(false); const z = a.zoneRect(1); crop(a, z[0], 3, 'lettuce', .2, 0); run(a, 'foi', [B.spray(1)], 4); expect(a.cell(z[0], 3).wet).toBeGreaterThan(0);
  a = farm(); a.addDevice('mo'); a.build('kitchen', -6, 1, 0); a.s.stock = { lettuce: 3, carrot: 1 }; run(a, 'mo', [B.cook('salad')], 12); expect([a.s.stock.salad, a.s.stock.lettuce, a.s.stock.carrot]).toEqual([1, 0, 0]);
  a = farm(); a.addDevice('kuk'); a.build('coop', -6, 1, 0); a.s.stock = { corn: 1 }; run(a, 'kuk', [B.feed('corn'), B.wait(50), B.collect()], 70); expect(a.s.stock.egg).toBeGreaterThan(0);
  a = farm(); a.addDevice('peek'); crop(a, 4, 5, 'tomato'); run(a, 'peek', [B.seek('ripe'), B.harvest(), B.home(), B.deliver()], 15); expect(a.s.stock.tomato).toBe(1);
  op('spray', 'cook', 'feed', 'collect', 'seek');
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
  expect(Object.keys(CONDS).filter((k) => !conds.has(k))).toEqual([]);
});
test('คำใบ้ผ่านจริงทุกเควส แม้แปลงว่าง รก หรือมีผักอื่นขวาง', () => {
  const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647), sim = new Sim(), bad = [];
  const play = (s, q) => { s.startQuest(); if (q.random) { s.s.coins += 200; s.buyRandom(() => 0); } for (const id of q.land || []) if (!s.s.own.includes(id)) { s.s.coins += 1000; s.buyLand(id); } for (const [k, x, y, r] of q.build || []) { s.s.coins += 600; s.build(k, x, y, r); } for (const id of q.buy || []) { s.s.coins += 150; s.buyBot(); } for (const id of q.equip || []) { s.s.coins += 900; if (!s.s.parts.includes(id)) s.craft(id); s.equip('fueang', id); }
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
test('อาหารไก่: โม่ข้าวโพดกับกะหล่ำ ได้ไข่มากและไวกว่า', () => { const eggs = (c) => { const a = farm(); a.addDevice('kuk'); a.build('coop', -6, 1, 0); a.s.stock = { [c]: 1 }; run(a, 'kuk', [B.feed(c)], 2); go(a, 28); return [a.s.coop.eggs, a.s.coop.feed]; }; const a = farm(); a.build('mill', -2, 4, 0); a.s.stock = { corn: 2, lettuce: 2 }; run(a, 'fueang', [B.take('corn', 2), B.take('lettuce', 2), B.goto('mill'), B.load(), B.wait(10), B.unload(), B.haul(), B.deliver()], 40); expect(a.s.stock.mash).toBe(2); const m = eggs('mash'), c = eggs('corn'); expect(m[0]).toBeGreaterThan(c[0]); expect(m[0] + m[1]).toBe(12); });

test('เสาโคมไฟกินไฟเฉพาะตอนกลางคืนและต้องต่อไฟ ส่วนตะเกียงไม่ใช้ไฟ', () => { const a = farm(); a.s.features.power = true; a.s.builds = ['street', 'torch']; a.s.coins = 999; expect(a.build('street', 1, 2)).toBeTruthy(); expect(a.build('torch', 3, 3)).toBeTruthy(); expect(a.wired(1, 2)).toBe(true); const use = (t) => { a.s.time = t; a.s.pw = 30; a.s.legacy = false; a.tickPower(1); return 30 - a.s.pw; }; expect(use(60)).toBeCloseTo(0, 5); expect(use(240)).toBeCloseTo(.04, 5); });
