import { test, expect } from 'bun:test';
import { MACH, takes } from '../src/data/factory.js';
import { Sim, DAY } from '../src/sim/sim.js';
import { QUESTS } from '../src/data/quests.js';
import { STORY_CT } from '../src/data/endgame.js';
const ended = () => { const s = new Sim(); s.s.quest.i = QUESTS.length; s.s.ended = true; for (const k of ['crops','dishes']) for (const q of QUESTS) for (const c of q.unlock?.[k] || []) if (!s.s[k].includes(c)) s.s[k].push(c); return s; };
const withDepot = (s) => { const d = s.depot; if (!d) throw new Error('no depot'); return d.slice(0, 2); };
test('export rounds', () => {
  const s = ended(); s.egStart(); const d = s.depot; expect(d).toBeTruthy(); expect([-12, 22, -14, 23]).toContain(d[2] % 2 ? d[0] : d[1]); expect(s.depotCells().length).toBe(16); expect(s.raze(d[0], d[1])).toBe(false); s.tick(.1); expect(s.eg.bays[0].cur.story).toBe(0);
  for (let i = 0; i < STORY_CT.length; i++) { const c = s.eg.bays[0].cur; for (const k in c.items) s.s.stock[k] = c.items[k]; const c0 = s.s.coins; expect(s.loadDepot()).toBeGreaterThan(0); expect(s.eg.i).toBe(i + 1); expect(s.s.coins).toBeGreaterThan(c0 + c.coins); s.s.time += 61; s.tick(.1); }
  expect(s.sagaDone).toBe(true); expect(s.s.builds).toContain('trophy1'); expect(s.eg.rank).toBeGreaterThan(1);
  const c = s.eg.bays[0].cur; expect(c.story).toBeUndefined(); const k = Object.keys(c.items)[0]; s.s.stock[k] = 1; s.loadDepot(k); const c1 = s.s.coins; s.s.time += DAY * 5; s.tick(.1); expect(s.eg.bays[0].cur).toBe(null); expect(s.eg.fail).toBe(1); expect(s.s.coins).toBeGreaterThan(c1);
});
test('story round repeats when not full, robots load by bag', () => {
  const s = ended(); s.egStart(); withDepot(s); s.tick(.1); const c = s.eg.bays[0].cur, k = Object.keys(c.items)[0];
  const r = { id: 'fueang', bag: { [k]: 5, wood: 2 } }; expect(s.depotLoad(r)).toBe(5); expect(r.bag).toEqual({ wood: 2 }); expect(c.got[k]).toBe(5);
  s.s.time += DAY * 3; s.tick(.1); expect(s.eg.i).toBe(0); s.s.time += 61; s.tick(.1); expect(s.eg.bays[0].cur.story).toBe(0); expect(s.eg.bays[0].cur.got).toEqual({});
});
test('events', () => {
  const s = ended(); s.egStart(); s.eventsOn(); expect(s.eg.ev.next.k).toBe('storm');
  // plant crops then pests
  let n = 0; for (const [x, y, c] of s.field()) if (n < 10 && s.owned(x, y)) { c.t = 1; c.c = 'lettuce'; c.g = .3; c.wet = 20; n++; }
  s.forceEvent('pests'); const P = s.pestCells(); expect(P.length).toBeGreaterThan(2); const g0 = P[0][2].g; s.tick(1); expect(P[0][2].g).toBe(g0);
  for (const [, , c] of s.pestCells()) s.clearPest(c); expect(s.evNow('pests')).toBe(false);
  s.startEvent('meteor'); expect(s.eg.drops.length).toBeGreaterThan(0); const d = s.eg.drops[0], c0 = s.s.coins; s.visit(d.x, d.y); expect(s.s.coins).toBe(c0 + d.coins);
  s.endEvent(); s.startEvent('boom'); const k = s.eg.ev.cur.items[0]; const p = s.price(k); s.endEvent(); expect(p).toBeGreaterThan(s.price(k));
  s.startEvent('storm'); expect(s.stormSoon()).toBe(true); for (const [, , c] of s.field()) if (c.c) c.g = 1; s.endEvent(); expect(s.eg.evSeen.storm).toBe(1);
});
test('book', () => {
  const s = ended(); s.s.made = { lettuce: 200, salad: 1 }; s.egStart(); expect(s.eg.stamps['crop:lettuce']).toBe(2); expect(s.eg.stamps['dish:salad']).toBe(1); expect(s.eg.rep).toBeGreaterThan(0);
});
test('old saves with planets become villagers', () => {
  const s = ended(); s.egStart(); withDepot(s); s.tick(.1); const j = JSON.parse(JSON.stringify(s.s)); j.eg.cur = j.eg.bays[0].cur; delete j.eg.bays; delete j.eg.v4; j.eg.cur.pl = 'salt'; delete j.eg.cur.who; delete j.eg.v2; j.eg.offers = [{ id: 'x', pl: 'bell', items: { pie: 2 }, days: 2, coins: 10, rep: 1 }];
  const t = new Sim(j); expect(t.eg.bays[0].cur.who).toBe('toey'); expect(t.eg.bays[0].cur.title).toBe(STORY_CT[0].title); expect(t.eg.offers).toEqual([]);
});
test('robot put at depot', () => {
  const s = ended(); s.egStart(); const [x, y] = withDepot(s); s.tick(.1); const k = Object.keys(s.eg.bays[0].cur.items)[0];
  s.addDevice('fueang'); const r = s.rt.fueang; r.bag = { [k]: 3 }; r.x = x - 1; r.y = y; r.dir = 1; const [no] = s.doLoad(r, { m: 'depot' }); expect(no).toBe(null); expect(s.eg.bays[0].cur.got[k]).toBe(3);
  expect(s.whyNot(r, { op: 'put', m: 'depot' })).toContain('ไม่มีของ');
});

test('second bay opens after the story, two rounds at once', () => {
  const s = ended(); s.egStart(); s.tick(.1); s.eg.i = STORY_CT.length; s.eg.bays[0].cur = null; s.eg.bays[1].nextAt = 0; s.eg.bays[0].nextAt = 0; s.tick(.1);
  expect(s.rounds.length).toBe(2); const [a, b] = s.rounds; expect(a.bay).toBe(0); expect(b.bay).toBe(1);
  const k = Object.keys(b.items)[0]; s.s.stock[k] = 999; s.loadDepot(k, 1); expect(b.got[k]).toBe(b.items[k]);
  for (const q in b.items) s.s.stock[q] = 999; s.loadDepot(null, 1); expect(s.eg.bays[1].cur).toBe(null); expect(s.eg.bays[0].cur).toBe(a);
});
test('seasons stop off-season crops, fruit trees fruit then die', () => {
  const s = ended(); s.egStart(); s.seasonsOn(); expect(s.season).toBe('rain'); s.addDevice('fueang');
  let n = 0, wheat, rice; for (const [x, y, c] of s.field()) if (s.owned(x, y) && !c.b && n < 2) { Object.assign(c, { t: 1, c: n ? 'rice' : 'wheat', g: .2, wet: 20 }); n ? (rice = c) : (wheat = c); n++; }
  s.tick(2); expect(wheat.g).toBe(.2); expect(rice.g).toBeGreaterThan(.2);
  s.eg.sea.end = s.now; s.tick(.1); expect(s.season).toBe('cool'); const w0 = wheat.g; s.tick(2); expect(wheat.g).toBeGreaterThan(w0);
  // ต้นส้ม (ฤดูหนาว) ข้างหน้าหุ่น
  s.fruitsOn(); const r = s.rt.fueang, x = r.x + 0, y = r.y + 1; const c = s.cell(x, y); c.b = null; c.c = null; c.t = 1; expect(s.canPut('fs_orange', x, y)).toBe(null); s.put('fs_orange', x, y, 0); s.grow = null;
  for (let i = 0; i < 6; i++) s.tick(60); expect(s.cell(x, y).b.k).toBe('ftree'); r.dir = 0;
  for (let h = 0; h < 5; h++) { s.cell(x, y).b.fr = 2; r.bag = {}; s.finish(r, { op: 'harvest', b: {}, tx: r.x, ty: r.y }); expect(r.bag.orange).toBe(2); }
  expect(s.cell(x, y).b.k).toBe('snag'); s.fell(x, y); expect(s.cell(x, y).b.k).toBe('stump');
});
import { AFTER, TASKS } from '../src/data/after.js';
import { SHOP } from '../src/data/items.js';
import { PART } from '../src/data/parts.js';
import { FEATS } from '../src/data/feats.js';
import { NEW_BOTS } from '../src/data/builds.js';
test('after-story chapters and tasks: progress counts from the start, rewards unlock, shop tiers gated', () => {
  const s = ended(); s.egStart(); expect(s.af).toBe(null); s.eg.i = STORY_CT.length; expect(s.sagaDone).toBe(true);
  const ev = []; s.on('after', (r) => ev.push(r)); s.tick(1.1); expect(s.af.i).toBe(0); expect(ev[0]).toEqual({ start: 0 });
  // บท 1: ส่งออกครบ 2 รอบ (นับหลังเริ่มบท)
  s.eg.done += 1; s.tick(1.1); expect(s.af.i).toBe(0); s.eg.done += 1; s.tick(1.1); expect(s.af.i).toBe(1); expect(ev.find((r) => r.done === 0)).toBeTruthy();
  // ภารกิจท้าทาย: ไข่ 300 ฟองปลดแม่ไก่ขั้นใหม่ ก่อนผ่านซื้อไม่ได้
  const hens = SHOP.find((x) => x.id === 'hens'); s.s.up.hens = 4; s.s.coins = 1e6; expect(s.shopNeed(hens, 4)).toBeTruthy(); expect(s.buy('hens')).toBe(false);
  s.s.made ||= {}; s.s.made.egg = (s.s.made.egg || 0) + 300; s.tick(1.1); expect(s.af.t.hen).toBe(1); expect(ev.some((r) => r.task === 'hen' && r.tier === 0)).toBe(true); expect(s.shopNeed(hens, 4)).toBe(null); expect(s.buy('hens')).toBe(true);
  // ขั้นสองนับต่อจากตอนผ่านขั้นแรก
  expect(s.goalVal(TASKS.find((t) => t.id === 'hen').tiers[1], s.af.tb.hen)[0]).toBe(0);
  // ส่งออกติดกันรีเซ็ตเมื่อพลาด, พายุไม่เสียหายนับ
  s.eg.streak = 3; const c = { items: { lettuce: 1 }, got: {}, coins: 1, rep: 1 }; s.eg.bays[0].cur = c; s.depart(0); expect(s.eg.streak).toBe(0);
  s.startEvent('storm'); for (const [, , q] of s.field()) q.c = null; s.endEvent(); expect(s.eg.stormOk).toBe(1);
  const b = new (s.constructor)(JSON.parse(s.save())); expect(b.af.i).toBe(1); expect(b.af.t.hen).toBe(1);
  expect(AFTER.length).toBe(8); expect(TASKS.length * 2).toBe(12);
});
test('tunnel covers a row: crops grow off-season, no rain or pests inside, robots drive and till under it', () => {
  const s = ended(); s.egStart(); s.seasonsOn(); s.addDevice('fueang'); s.s.builds.push('tunnel'); s.s.coins = 9999;
  const r = s.rt.fueang; let at = null; for (let y = r.y + 1; y < r.y + 8 && !at; y++) { let ok = true; for (let i = 0; i < 4; i++) { const c = s.soil(r.x + i, y); if (!c || c.b) ok = false; } if (ok) at = [r.x, y]; } expect(at).toBeTruthy();
  const [x, y] = at; const c0 = s.cell(x, y); Object.assign(c0, { t: 1, c: 'wheat', g: .2, wet: 20 }); expect(s.inSeason('wheat')).toBe(false);
  expect(s.build('tunnel', x, y, 0)).toBe(true); expect(c0.c).toBe('wheat'); expect(s.covered(x + 3, y)).toBe(true); expect(s.covered(x + 4, y)).toBe(false);
  s.tick(2); expect(c0.g).toBeGreaterThan(.2);
  // ฝนไม่ตกใส่ในอุโมงค์
  const c1 = s.cell(x + 1, y); Object.assign(c1, { t: 1, wet: 0 }); s.s.rain = 5; s.tick(.5); expect(c1.wet).toBe(0);
  // แมลงไม่ลงในอุโมงค์
  s.eventsOn(); c0.g = .3; s.forceEvent('pests'); expect(c0.pz || 0).toBe(0);
  // หุ่นขับเข้าไปพรวนดินใต้อุโมงค์ได้
  const c2 = s.cell(x + 2, y); c2.t = 0; c2.c = null; r.x = x + 2; r.y = y - 1; r.dir = 0; expect(s.block('fueang', r.x, r.y, x + 2, y)).toBe(null); r.y = y; s.finish(r, { op: 'till', b: {}, tx: r.x, ty: r.y }); expect(c2.t).toBe(1);
  expect(s.raze(x, y)).toBe(true); expect(c0.c).toBe('wheat'); expect(s.covered(x, y)).toBe(false);
});
test('solar dryer pauses at night and in rain, hive needs blooms nearby and makes honey, jam pot uses honey', () => {
  const s = ended(); s.egStart(); s.s.builds.push('dryer', 'hive', 'jampot'); s.s.coins = 9999; s.s.features.power = false;
  const spot = (w) => { for (const [x, y, c] of s.field()) { let ok = true; for (let i = 0; i < w; i++) { const q = s.soil(x + i, y); if (!q || q.b || q.c || s.botAt(x + i, y)) ok = false; } if (ok && s.owned(x, y)) return [x, y]; } };
  const [dx, dy] = spot(2); expect(s.build('dryer', dx, dy, 0)).toBe(true); const m = s.mach(dx, dy); m.in = { mango: 3 };
  s.s.time = 60; s.s.rain = 0; s.tick(1); expect(m.r).not.toBe(null); s.s.rain = 50; const t0 = m.t; s.tick(2); expect(m.t).toBe(t0); expect(m.off).toBe(3);
  s.s.rain = 0; for (let i = 0; i < 20; i++) s.tick(1); expect(m.out.dmango).toBe(1);
  const [hx, hy] = spot(1); expect(s.build('hive', hx, hy, 0)).toBe(true); const h = s.mach(hx, hy); s.tick(1); s.tick(1); expect(h.off).toBe(4);
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const c = s.soil(hx + i, hy + j); if (c && !c.b) Object.assign(c, { t: 1, c: 'lettuce', g: .1, wet: 99 }); }
  const C = []; for (const [, , c] of s.field()) if (c.c === 'lettuce') C.push(c); s._bl = null; for (let i = 0; i < 60; i++) { for (const c of C) c.g = .1; s.tick(1); } expect(h.out.honey || 0).toBeGreaterThan(0);
  const near = s.soil(hx + 1, hy); expect(s.aux.bee[near.i]).toBe(1);
  expect(MACH.jampot.rec.every((r) => r.in.honey === 1)).toBe(true);
});
test('stalled crops die after a while: nothing to harvest, soil needs tilling again', () => {
  const s = ended(); s.egStart(); s.seasonsOn(); s.s.features.waste = true; let c = null, at; for (const [x, y, q] of s.field()) if (!q.b && s.owned(x, y) && !c) { c = q; at = [x, y]; } Object.assign(c, { t: 1, c: 'wheat', g: .3, wet: 50 }); expect(s.inSeason('wheat')).toBe(false);
  const ev = []; s.on('wilt', (d) => ev.push(d)); for (let i = 0; i < 9; i++) s.tick(60); expect(c.c).toBe('wheat'); for (let i = 0; i < 3; i++) s.tick(60);
  expect(c.c).toBe(null); expect(c.t).toBe(0); expect(ev[0].item).toBe('wheat'); expect(s.s.stock.rot || 0).toBe(0);
});

test('after-story rewards: B-01 gets its own slot, rare parts open only once granted, storm hull keeps speed', () => {
  const s = ended(); s.egStart(); s.eg.i = STORY_CT.length; s.tick(1.1); s.s.features.crew = true; s.s.coins = 1e6;
  const core = PART['core.legend']; expect(s.open(core)).toBe(false); expect(s.craft('core.legend')).toBe(false);
  expect(s.nextBot()?.[0]).not.toBe('bee'); const lim = s.botLimit;
  s.afGrant({ devs: ['bee'], parts: ['core.legend', 'hull.storm'], builds: ['trophy5', 'vane'] });
  expect(s.botLimit).toBe(lim + 1); expect(s.nextBot()[0]).toBe('bee'); while (s.bots().length < lim) s.addDevice(s.nextBot().filter ? NEW_BOTS.find(([id]) => !s.s.devs[id] && id !== 'bee')[0] : 0);
  expect(s.buyBot()).toBe('bee'); expect(s.fx('bee').bag).toBeGreaterThanOrEqual(12); expect(s.s.builds).toContain('vane');
  expect(s.craft('core.legend')).toBe(true); expect(s.equip('bee', 'core.legend')).toBe(true); expect(s.fx('bee').move).toBeGreaterThan(.4);
  expect(s.craft('hull.storm')).toBe(true); expect(s.equip('fueang', 'hull.storm')).toBe(true); expect(s.fx('fueang').storm).toBe(1);
});

test('belt carries finished goods from a machine to the next one, turns corners, returns items when cut', () => {
  const s = ended(); s.s.features.power = false; const put = (k, x, y, r = 0) => { s.cell(x, y).b = null; s.put(k, x, y, r); };
  put('press', 2, 3); put('belt', 2, 4, 0); put('belt', 2, 5, 1); put('belt', 3, 5, 0); put('packer', 3, 6);
  const C = s.belts(); expect(C.length).toBe(1); expect(C[0].path.length).toBe(3); expect(C[0].dst[0]).toBe('packer');
  const pm = s.mach(2, 3); pm.out.juice = 3; pm.out.tjuice = 1;
  for (let i = 0; i < 100; i++) s.tickBelt(.1);
  const km = s.mach(3, 6); expect(km.in.juice).toBe(3); expect(km.in.tjuice).toBe(1); expect(pm.out.juice || 0).toBe(0); expect(s.s.convey.length).toBe(0);
  // ไม่ส่งของที่ปลายทางไม่ใช้ และตัดสายกลางทางแล้วของคืนเครื่องต้นทาง
  pm.out.cjar = 2; pm.out.juice = 2; s.tickBelt(.1); s.tickBelt(.5); expect(s.s.convey.length).toBe(1); expect(pm.out.cjar).toBe(2);
  s.cell(3, 5).b = null; s._spots = null; s.tickBelt(.1); expect(s.s.convey.length).toBe(0); expect(pm.out.juice).toBe(2);
});

test('achievements unlock once from stats, pay coins, and every check runs on a fresh farm', () => {
  const s = new Sim(); for (const f of FEATS) expect(Number.isFinite(s.featVal(f))).toBe(true);
  const ev = []; s.on('feat', (r) => ev.push(r.id)); const c0 = s.s.coins; s.s.stats.harvest = 600; s.tickFeats(2.1);
  expect(ev).toEqual(['h1', 'h500']); expect(s.s.coins).toBe(c0 + 300); s.tickFeats(2.1); expect(ev.length).toBe(2);
  const e = ended(); e.egStart(); for (const f of FEATS) expect(Number.isFinite(e.featVal(f))).toBe(true);
  expect(new Set(FEATS.map((f) => f.id)).size).toBe(FEATS.length);
});

test('snow comes only in the cool season, stops growth outside tunnels, spoils some ripe crops when it ends', () => {
  const s = ended(); s.egStart(); s.eg.sea = { k: 'hot' }; for (let i = 0; i < 40; i++) { s.planEvent(); expect(s.eg.ev.next.k).not.toBe('snow'); s.eg.ev.last = null; }
  s.eg.sea = { k: 'cool' }; let seen = 0; for (let i = 0; i < 60; i++) { s.eg.ev.last = null; s.planEvent(); if (s.eg.ev.next.k === 'snow') seen++; } expect(seen).toBeGreaterThan(0);
  s.s.cells.forEach((c) => { if (c.b?.k !== 'tunnel' && c.b?.k !== 'part') c.b = null; }); s.put('tunnel', 1, 3, 0);
  const out = s.cell(1, 6), inn = s.cell(1, 3); for (const c of [out, inn]) Object.assign(c, { t: 1, c: 'lettuce', g: .5, wet: 99, pz: 0 });
  s.forceEvent('snow'); expect(s.evNow('snow')).toBe(true); expect(s.growsAt(out, 1, 6)).toBeFalsy(); expect(s.growsAt(inn, 1, 3)).toBeTruthy();
  const g0 = out.g, g1 = inn.g; s.tick(5); expect(out.g).toBe(g0); expect(inn.g).toBeGreaterThan(g1);
  for (const [, , q] of s.field()) if (q.t && q.c) q.g = 1; const ev = []; s.on('ev', (r) => !r.on && ev.push(r)); s.endEvent(); expect(ev[0].k).toBe('snow'); expect(inn.c).toBe('lettuce');
});

test('new crops unlock by planting, selling or story chapters; new fruit recipes exist', () => {
  const s = ended(); s.egStart(); expect(s.s.crops).not.toContain('strawberry'); expect(s.s.builds).not.toContain('fs_apple');
  const ev = []; s.on('grow', (r) => ev.push(r.id));
  s.s.planted = { tomato: 200 }; s.tickFeats(2.1); expect(s.s.crops).toContain('strawberry'); expect(ev).toEqual(['strawberry']);
  s.s.stock.orange = 80; s.sell('orange', 80); s.tickFeats(2.1); expect(s.s.builds).toContain('fs_apple');
  s.eg.i = STORY_CT.length; s.tick(1.1); s.af.i = 3; s.tickFeats(2.1); expect(s.s.builds).toContain('fs_grape'); expect(s.s.dishes).toContain('fsalad');
  s.tickFeats(2.1); expect(ev.length).toBe(3);
  expect(MACH.press.rec.some((r) => r.out === 'ajuice')).toBe(true); expect(MACH.dryer.rec.some((r) => r.out === 'raisin')).toBe(true); expect(MACH.jampot.rec.some((r) => r.out === 'sjam')).toBe(true);
  expect(takes('kitchen')).toEqual(expect.arrayContaining(['apple', 'grape', 'strawberry']));
});
