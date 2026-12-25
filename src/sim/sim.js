// สมองของเกม: สถานะฟาร์ม อุปกรณ์ เวลา เศรษฐกิจ เควส — ไม่รู้จักภาพหรือ DOM เลย จึงทดสอบเดี่ยวๆ ได้
import { clean, FARM, BOT_LEN, FARM_LEN } from '../data/names.js';
import { CROPS, DISHES, PRODS, FEEDS, ITEMS, FRUITS, FRUIT, STAGES, MAXW, MAXH, ZONES, SHOP, CAN, KEEP, STALL, FERT_USE, FERT_KEEP, itemName, kindOf, BASE_CAP, BARN_SLOTS, SHELF, PROC, MIN_PRICE, BACK, soak } from '../data/items.js';
import { DEVICES, countBlocks, cloneBlocks, makeBlock, walk, MAX_MACH, upgradeList, OLD_OPS } from '../data/blocks.js';
import { QUESTS, ORDER_NPCS } from '../data/quests.js';
import { partCost, PARTS, PART, DEFAULT_FIT, fitFx } from '../data/parts.js';
import { X0, Y0, X1, Y1, GW, GH, cellAt, START, OLD_HOME, PLOTS, PLOT, HOME, plotAt, FINDS, isDock, isWater, isRiver, riverRow, levelOf, LMIN, LMAX, onPlanet, wilds } from '../data/terrain.js';
import { BUILDS, BOT_LIMIT, NEW_BOTS, TOOLS, MATS, PAD_BOTS } from '../data/builds.js';
import { exec } from './interpreter.js';
import { power } from './power.js';
import { make } from './factory.js';
import { endgame } from './endgame.js';
import { after } from './after.js';
import { STORM_SLOW, DROUGHT_DRY, RANK_PRICE, OFF_PRICE } from '../data/endgame.js';
import { MACH, HOPPER } from '../data/factory.js';

export const DAY = 300, WET = 24;
const DX = [0, 1, 0, -1], DY = [1, 0, -1, 0];
const DUR = { fwd: .42, back: .46, left: .28, right: .28, till: .5, plant: .4, water: .45, harvest: .42, fert: .4, draw: 1.1, deliver: .55, home: 1, spray: 1.5, cook: 4, feed: .7, collect: .7, seek: .4, wait: 1, chop: 1.1, grub: .9, ptree: .5, dig: .8, fill: .7, take: .55, load: .6, unload: .6 };
const NB = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const solidMap = (L) => { const m = new Map(); for (const [x, y, w, h, n] of L) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.set(cellAt(x + i, y + j), n); return m; };
// พ่นทั้งโซนใช้น้ำ 2 ระดับ น้ำหยดใช้ระดับเดียว
export const SPRAY = 2, DRIP = 1; export const PIPED = ['pipe', 'pump', 'drip', 'tower'];
// โอ่งน้ำหน้าลังหลัก: หุ่นที่ลานจอดตักจากโอ่งนี้ จุได้จำกัด เติมเองช้าๆ ฝนตกเติมเร็วขึ้น ต่อท่อจากปั๊มเข้าโอ่งแล้วเติมเร็วมาก
export const JAR = { cap: 60, rate: .5, rain: 3, pump: 4, cells: [[-1, 0], [-1, -1]] };
const DEV_AT = { foi: 'tower', mo: 'kitchen', kuk: 'coop' };
// เควสนี้เพิ่มเข้ามาในเซฟรุ่นไหน
const ver = (q) => (q.v7 ? 7 : q.v6 ? 6 : q.v5 ? 5 : q.v4 ? 4 : q.v3 ? 3 : q.v2 ? 2 : 1);
const emptyProg = () => ({ main: [], fn: [] });

export class Sim {
  constructor(save) {
    this.ls = {};
    this.s = save || {
      v: 1, coins: 0, stock: {}, seen: {}, stage: 0, time: DAY * 0.1, day: 1,
      cells: Array.from({ length: GW * GH }, () => ({ t: 0, wet: 0, c: null, g: 0 })),
      blocks: [], conds: [], crops: ['lettuce'], dishes: [], features: {},
      devs: {}, quest: { i: 0, phase: 'intro', prog: [], step: 0 },
      up: {}, rain: 0, nextRain: 120, orders: [], orderT: 0, earned: 0, ordersDone: 0, mk: {}, coop: { feed: 0, eggs: 0, t: 0 }, tank: 6, jar: JAR.cap,
    };
    // เซฟรุ่นก่อนไม่มีอู่: เติมค่าเริ่มต้น และเลื่อนลำดับเควสเพราะมีเควสใหม่แทรกเข้ามา
    const S = this.s; S.builds ??= []; S.mk ??= {};
    if (S.cells.length === MAXW * (MAXH + 1)) { const o = S.cells; S.cells = Array.from({ length: GW * GH }, () => ({ t: 0, wet: 0, c: null, g: 0 })); o.forEach((c, i) => { const x = i % MAXW, y = (i / MAXW) | 0; if (y > 0) S.cells[cellAt(x, y)] = c; }); }
    const v0 = save ? S.v : 7; if (v0 < 4) S.legacy = 1; this.solid = solidMap(S.legacy ? OLD_HOME : START);
    if (v0 < 7) { const old = QUESTS.filter((q) => ver(q) <= v0), i = S.quest.i >= old.length ? QUESTS.length : QUESTS.indexOf(old[S.quest.i]); S.quest.i = i; for (const q of QUESTS.slice(0, i + (S.quest.phase === 'intro' ? 0 : 1))) { const u = q.unlock || {}; const fresh = ver(q) > v0; for (const f of fresh ? u.features || [] : []) S.features[f] = true; for (const b of fresh ? u.blocks || [] : []) if (!S.blocks.includes(b)) S.blocks.push(b); for (const b of u.builds || []) if (!S.builds.includes(b)) S.builds.push(b); for (const c of u.conds || []) if (!S.conds.includes(c)) S.conds.push(c); } if (S.quest.phase !== 'intro' && S.quest.prog.length !== (QUESTS[i]?.goals.length || 0)) S.quest = { i, phase: 'intro', prog: [], step: 0 }; }
    if (!S.seeded) { S.seeded = 1; S.found ??= []; for (const [k, x, y] of wilds(S.legacy)) { const c = S.cells[cellAt(x, y)]; if (!c.c && !c.b && !c.t) c.b = { k, r: (x * 7 + y * 3 + 400) % 4, w: 1 }; } }
    // ภูมิประเทศที่ผู้เล่นแก้ได้: ระดับดิน น้ำ และน้ำท่วม เซฟเป็นสตริงสั้นๆ
    const N = GW * GH; this.lv = new Int8Array(N); this.wt = new Uint8Array(N); this.fl = new Uint8Array(N); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = cellAt(x, y); this.lv[i] = S.lv ? S.lv.charCodeAt(i) - 50 : levelOf(x, y); this.wt[i] = S.wt ? +S.wt[i] : isWater(x, y) ? 1 : 0; }
    this.flood = []; this.wq = 0; this.wAcc = 0; this.flow();
    // ที่ดิน: เกมใหม่มีผืนบ้านผืนเดียว เซฟรุ่นก่อนเดินได้ทั้งดาวอยู่แล้วเลยถือว่าเป็นเจ้าของทั้งหมด
    S.own ??= S.legacy ? PLOTS.map((p) => p.id) : [HOME]; this.ow = new Uint8Array(N); for (const id of S.own) this.claim(id);
    if (v0 < 4) for (const [id, k, x, y] of [['foi', 'tower', -2, 3], ['mo', 'kitchen', -5, -1], ['kuk', 'coop', -7, 2]]) if (S.devs[id]) { this.put(k, x, y, 0); if (!S.builds.includes(k)) S.builds.push(k); }
    S.jar ??= JAR.cap;   // เซฟก่อนมีโอ่งจำกัด: เริ่มเต็มโอ่ง
    if (!S.wsys) { S.wsys = 1; if (save) { S.tank = Math.min(10 + (S.up.tank || 0) * 5, (S.tank || 0) * 2); for (const c of S.cells) if (c.b?.k === 'tower' || c.b?.k === 'drip') c.b.lg = 1; } }
    if (S.devs.foi) { for (const b of ['pump', 'pipe', 'upipe']) if (!S.builds.includes(b)) S.builds.push(b); const d = S.builds.includes('drip'); for (const b of ['pumpon', 'pumpoff', ...(d ? ['dripon'] : [])]) if (!S.blocks.includes(b)) S.blocks.push(b); for (const c of ['lvl', ...(d ? ['dripdry'] : [])]) if (!S.conds.includes(c)) S.conds.push(c); }
    // ครัวทำงานแบบเครื่องผลิต: เงื่อนไขเดิมที่นับของในที่เก็บเปลี่ยนเป็นนับของในคิวของครัว
    if (S.devs.mo && !S.kq) { for (const p of S.devs.mo.progs) for (const L of [p.main, p.fn]) walk(L, (b) => { if (b.c?.k === 'stock' && !b.c.not && MACH.kitchen.rec.some((r) => r.in[b.c.item])) { b.c.k = 'qin'; b.c.n = Math.min(b.c.n || 1, HOPPER); } }); } S.kq = 1;
    if (S.devs.kuk && !S.hq) for (const p of S.devs.kuk.progs) for (const L of [p.main, p.fn]) walk(L, (b) => { if (b.c?.k === 'stock' && !b.c.not && FEEDS[b.c.item]) { b.c.k = 'qin'; b.c.n = Math.min(b.c.n || 1, HOPPER); } }); S.hq = 1;
    if (S.devs.mo || S.devs.kuk) { for (const b of ['fetch', 'put', 'get', 'store']) if (!S.blocks.includes(b)) S.blocks.push(b); if (S.conds.includes('stock')) for (const c of ['qin', 'qout']) if (!S.conds.includes(c)) S.conds.push(c); }
    if (!S.tk) { S.tk = {}; for (const id in S.devs) if (['bot', 'drone'].includes(DEVICES[id]?.type)) { S.tk[id] = CAN; for (const p of S.devs[id].progs) { this.plumb(p.main); this.plumb(p.fn); } } }
    if (S.blocks.includes('water') && !S.blocks.includes('draw')) S.blocks.push('draw'); if (S.blocks.includes('water') && S.blocks.includes('if') && !S.conds.includes('notank')) S.conds.push('notank'); if (S.features.build && !S.builds.includes('well')) S.builds.push('well');
    S.v = 7; S.bat ??= {}; S.pw ??= 40; S.fuel ??= 0; S.parts ??= PARTS.filter((p) => p.start).map((p) => p.id); S.fit ??= {}; S.stats ??= {}; S.newParts ??= []; if (S.blocks.includes('unload')) for (const c of ['qin', 'qout']) if (!S.conds.includes(c)) S.conds.push(c); if (S.blocks.includes('unload')) for (const b of ['fetch', 'put', 'get', 'store', 'make']) if (!S.blocks.includes(b)) S.blocks.push(b);
    // งานครั้งเดียวย้ายจากหุ่นมาเป็นเครื่องมือในมือ ส่วนป่าเป็นงานวนของหุ่น
    S.blocks = S.blocks.filter((b) => b !== 'dig' && b !== 'fill'); if (S.blocks.includes('chop')) for (const b of ['grub', 'ptree']) if (!S.blocks.includes(b)) S.blocks.push(b); if (S.features.build) for (const b of ['t:axe', 't:hammer', 'path']) if (!S.builds.includes(b)) S.builds.push(b);
    if (S.quest.phase !== 'intro' && QUESTS[S.quest.i] && S.quest.prog.length !== QUESTS[S.quest.i].goals.length) S.quest = { i: S.quest.i, phase: 'intro', prog: [], step: 0 };
    for (const q of QUESTS.slice(0, S.quest.i + 1)) for (const k of ['crops', 'dishes']) for (const c of q.unlock?.[k] || []) if (!S[k].includes(c)) S[k].push(c); for (const q of QUESTS.slice(0, S.quest.i)) { if (q.unlock?.conds?.includes('row') && !S.conds.includes('row')) S.conds.push('row'); for (const b of ['torch', 'street']) if (q.unlock?.builds?.includes(b) && !S.builds.includes(b)) S.builds.push(b); }   // พืชและเมนูที่เพิ่มทีหลัง เซฟเก่าที่ผ่านเควสมาแล้วได้ด้วย
    for (const q of QUESTS.slice(0, S.quest.i)) for (const p of [...(q.unlock?.parts || []), ...(q.reward?.parts || [])]) if (!S.parts.includes(p)) S.parts.push(p); S.newParts = S.newParts.filter((p) => !S.parts.includes(p) && PART[p]?.from != null);
    // ขนมปังชาวไร่ย้ายจากครัวไปเตาอบ ครัวที่สั่งทำขนมปังไว้เปลี่ยนเป็นโจ๊ก ใช้ข้าวสาลีเท่าเดิม
    // บล็อกขนของ/แท่นชาร์จชุดเก่าที่ซ้ำซ้อน: แปลงโปรแกรมทุกหุ่นและรายการบล็อกที่ปลดล็อคเป็นชุดใหม่
    if (S.blocks.some((o) => OLD_OPS[o]) || Object.values(S.devs).some((d) => d.progs?.some((p) => JSON.stringify(p).match(/"op":"(deliver|haul|plug|take|load|unload)"/)))) { for (const d of Object.values(S.devs)) for (const p of d.progs || []) { p.main = upgradeList(p.main || []); p.fn = upgradeList(p.fn || []); } S.blocks = [...new Set(S.blocks.map((o) => OLD_OPS[o] || o))]; }
    if (S.dishes.includes('bread')) { S.dishes = S.dishes.filter((k) => k !== 'bread'); for (const p of S.devs.mo?.progs || []) for (const L of [p.main, p.fn]) walk(L, (b) => { if (b.op === 'cook' && b.r === 'bread') b.r = 'porridge'; }); if (!S.builds.includes('oven')) S.orders = (S.orders || []).filter((o) => !o.items.bread); }
    // เซฟก่อนนับเป็นชิ้น: ที่หุ่นใส่อยู่แล้วถือว่าเป็นของหุ่นตัวนั้น ที่เหลือมีอย่างละชิ้น
    if (!S.pc) { S.pc = {}; for (const p of S.parts) if (PART[p] && !PART[p].start) S.pc[p] = Math.max(1, this.wearers(p).length - this.partsOwned(p)); }
    if (!S.pt) { S.pt = 1; for (const k in S.pc) { const p = PART[k]; if (p?.slot !== 'paint' || p.start) continue; const def = Object.keys(S.devs).filter((id) => DEFAULT_FIT[id]?.paint === p.key).length; S.pc[k] = Math.max(0, S.pc[k] + def - this.wearers(k).length); } }
    if (v0 < 6 && S.features.power) this.prewire();   // เซฟก่อนมีสายไฟ: ของเดิมมีสายใต้ดินให้แล้ว
    // เซฟเก่าก่อนมีระบบช่องในยุ้ง: ให้ช่องพิเศษพอใส่ของที่มีอยู่แล้ว ไม่ให้ของล้นทันทีที่โหลด
    if (!S.slotsV) { S.slotsV = 1; const over = save ? this.slotsUsed() - this.slots() : 0; if (over > 0) S.xslots = over; }
    if (!S.cw) { S.cw = 1; if (save && S.features.power) for (const [x, y] of this.spots.coop || []) if (!this.wired(x, y)) { this.cell(x, y).b.u = 1; this._spots = null; this._aux = null; } }   // เล้าจากเซฟก่อนเล้าใช้ไฟ
    this.rt = {};
    for (const [k, x, y] of [...this.machs()]) if (!MACH[k].dev) this.addMach(x, y); for (const id in this.s.devs) if (this.s.devs[id].k && !this.rt[id]) delete this.s.devs[id];   // เซฟเก่า: เครื่องที่วางไว้แล้วได้กระดานด้วย
    if (save) { for (const id in this.s.devs) if (!this.rt[id]) this.initRt(id); for (const id in this.s.devs) if (this.s.devs[id].on) this.run(id, this.s.devs[id].rs); }
  }
  claim(id) { const p = PLOT[id]; for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) this.ow[cellAt(x, y)] = 1; }
  on(t, f) { (this.ls[t] ||= []).push(f); return this; }
  emit(t, d = {}) { for (const f of this.ls[t] || []) f(d); for (const f of this.ls['*'] || []) f(t, d); }

  // ---------- ที่ดิน ----------
  owned(x, y) { return this.inside(x, y) && this.ow[cellAt(x, y)] === 1; }
  // ซื้อได้เมื่อมีด้านติดกับที่ของเรา
  onSale(id) { const p = PLOT[id]; return !!p && !this.s.own.includes(id) && this.s.own.some((o) => { const q = PLOT[o]; return Math.abs(q.i - p.i) + Math.abs(q.j - p.j) === 1; }); }
  // โฉนดสุ่มถูกแต่เลือกไม่ได้ เจาะจงผืนแพงกว่ามาก ยกเว้นผืนที่เควสต้องใช้ ผู้ใหญ่สมขายราคาปกติ
  deedCost() { const n = this.s.own.length - 1; return 60 + 35 * n + 5 * n * n; }
  questPlot() { if (this.s.quest.phase !== 'active') return null; return this.goals().find((g) => g.t === 'own' && this.onSale(g.at))?.at || null; }
  priceOf(id) { return this.questPlot() === id ? PLOT[id].cost : Math.max(500, PLOT[id].cost * 5, this.deedCost() * 2); }
  buyRandom(rnd = Math.random) { const c = this.deedCost(), L = PLOTS.filter((p) => this.onSale(p.id)); if (!this.s.features.land || !L.length) return null; if (this.s.coins < c) { this.emit('warn', { msg: `โฉนดสุ่มราคา ${c} เหรียญ ยังไม่พอ` }); return null; } const p = L[Math.floor(rnd() * L.length)]; this.coins(-c); this.grant(p); return p; }
  grant(p) { this.s.own.push(p.id); this.claim(p.id); this.land = null; this._aux = null; this.emit('plot', { p }); this.count('land', { item: p.id }); }
  buyLand(id) {
    const p = PLOT[id]; if (!this.s.features.land || !this.onSale(id)) return false; const c = this.priceOf(id); if (this.s.coins < c) { this.emit('warn', { msg: `ผืนนี้ราคา ${c.toLocaleString()} เหรียญ ยังไม่พอ` }); return false; }
    this.coins(-c); this.grant(p); return true;
  }

  // ใบสำรวจ: ในผืนนี้มีอะไรบ้าง
  survey(id) {
    const p = PLOT[id], o = { cells: 0, plant: 0, tree: 0, rock: 0, stump: 0, thorn: 0, water: 0, pit: 0, high: 0, box: 0 }; for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) { const l = this.level(x, y), b = this.bld(x, y); o.cells++; if (this.water(x, y)) o.water++; else if (l < 0) o.pit++; if (l > 0) o.high = Math.max(o.high, l); if (b && b.k in o) o[b.k]++; if (this.find4(x, y)) o.box++; if (this.inField(x, y) && !b) o.plant++; } return o;
  }

  // ---------- แปลง ----------
  // พื้นที่ทั้งดาว
  level(x, y) { return this.inside(x, y) ? this.lv[cellAt(x, y)] : 0; }
  water(x, y) { return this.inside(x, y) && this.wt[cellAt(x, y)] === 1; }
  spoiled(c) { return !!c.c && c.g >= 1 && (c.o || 0) >= KEEP; }   // สุกแล้วทิ้งไว้นานเกินไป
  flooded(x, y) { return this.inside(x, y) && this.fl[cellAt(x, y)] === 1; }
  // ระดับที่หุ่นวิ่งจริง: ผิวน้ำและสะพานเสมอพื้นราบ
  deck(x, y) { return this.water(x, y) || this.bld(x, y)?.k === 'bridge' ? 0 : this.level(x, y); }
  get size() { return STAGES[this.s.stage]; }
  cell(x, y) { return this.s.cells[cellAt(x, y)]; }
  // ช่องที่พรวน ปลูก และวางของได้: ทุกช่องในรั้ว ยกเว้นลานจอดหุ่นกับของประจำไร่
  inField(x, y) { return this.inside(x, y) && !isDock(x, y) && !this.solid.has(cellAt(x, y)) && this.lv[cellAt(x, y)] >= 0 && this.ow[cellAt(x, y)] === 1; }
  soil(x, y) { return this.inField(x, y) ? this.cell(x, y) : null; }
  fixedName(x, y) { return this.solid.get(cellAt(x, y)); }
  inside(x, y) { return onPlanet(x, y); }
  bld(x, y) { return this.inside(x, y) ? this.cell(x, y).b || null : null; }
// เครื่อง id ไปจากช่อง (x,y) ถึง (nx,ny) ได้ไหม คืนเหตุผลถ้าไม่ได้ ความสามารถมาจากช่วงล่างที่ใส่อยู่
  block(id, x, y, nx, ny) {
    if (!this.inside(nx, ny)) return 'สุดขอบดาวแล้ว'; if (!this.owned(nx, ny)) return 'สุดเขตที่ดินของเราแล้ว'; if (this.rt[id]?.type === 'drone') return null; if (this.solid.has(cellAt(nx, ny))) return `ติด${this.solid.get(cellAt(nx, ny))}`; const f = this.fx(id), b = this.bld(nx, ny), a = this.bld(x, y);
    if (b && BUILDS[b.k].solid && !(b.k === 'thorn' && f.thorn) && !(b.k === 'part' && BUILDS[this.bld(...b.o)?.k]?.farm)) return b.k === 'thorn' ? 'พงหนามหนาเกินไป' : `มี${this.bname(nx, ny)}ขวางอยู่`;
    if (this.water(nx, ny) && !f.water && b?.k !== 'bridge') return 'ข้างหน้าเป็นน้ำ'; if (this.flooded(nx, ny) && !f.water) return 'น้ำท่วมอยู่'; const d = this.deck(nx, ny) - this.deck(x, y), low = d > 0 ? a : b;
    if (d && Math.abs(d) > f.climb && !(Math.abs(d) === 1 && low?.k === 'ramp')) return d > 0 ? 'สูงเกินไป ปีนไม่ได้' : 'หน้าผาชันเกินไป'; return null;
  }
  // อาคารหลายช่อง: ช่องมุมล่างซ้ายเก็บตัวอาคาร ช่องที่เหลือชี้กลับมา
  // ช่องนี้อยู่ใต้อุโมงค์ปลูกผัก (สิ่งก่อสร้างที่ farm: true ปลูกผักข้างใต้ได้)
  // ผักโตได้ไหม: ในอุโมงค์โตเสมอ นอกอุโมงค์ต้องอยู่ในฤดูและไม่มีหิมะ
  growsAt(c, x, y) { return (c.b && this.covered(x, y)) || (this.inSeason(c.c) && !this.evNow?.('snow')); }
  covered(x, y) { const o = this.root(x, y); return !!o && !!BUILDS[this.bld(...o)?.k]?.farm; }
  root(x, y) { const b = this.bld(x, y); return b?.k === 'part' ? b.o : b ? [x, y] : null; }
  bname(x, y) { const o = this.root(x, y); return o ? BUILDS[this.bld(...o).k].name : ''; }
  // ขนาดเป็นช่อง หันข้างแล้วกว้างกับลึกสลับกัน
  size2(k, r = 0) { const d = BUILDS[k], w = d.w || 1, h = d.h || 1; return d.rot === true && r % 2 ? [h, w] : [w, h]; }
  put(k, x, y, r) { const [w, h] = this.size2(k, r), keep = BUILDS[k]?.farm; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.s.cells[cellAt(x + i, y + j)]; if (!keep) { c.t = 0; c.wet = 0; c.c = null; c.g = 0; c.o = 0; c.f = 0; } c.b = i || j ? { k: 'part', o: [x, y] } : { k, r }; } this._spots = null; this._aux = null; this.land = null; }
  // ตำแหน่งสิ่งก่อสร้างแต่ละชนิดที่วางอยู่ {k: [[x,y,r], ...]}
  get spots() { if (this._spots) return this._spots; const o = this._spots = {}; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const b = this.s.cells[cellAt(x, y)].b; if (b && !BUILDS[b.k].wild && b.k !== 'part') (o[b.k] ||= []).push([x, y, b.r || 0]); } return o; }
  // จุดกึ่งกลางของเครื่องที่เป็นอาคาร (null = ยังไม่ได้วาง)
  devAt(id) { const k = DEV_AT[id], p = k && this.spots[k]?.[0]; if (!p) return null; const [w, h] = this.size2(k, p[2]); return [p[0] + (w - 1) / 2, p[1] + (h - 1) / 2, p[2]]; }
  home(id) { const i = PAD_BOTS.indexOf(id), p = i >= 0 && this.spots.pad?.find((q) => q[2] === i); return p ? [p[0], p[1]] : DEVICES[id].home; }
  // ที่ส่งของ: แท่นข้างลังหลัก หรือช่องที่ติดกับที่เก็บของ
  storeAt(x, y) { for (const [a, b] of NB) { const o = this.root(x + a, y + b); if (o && BUILDS[this.bld(...o).k].store) return [x + a, y + b]; } return null; }
  dropOK(id, x, y) { const h = DEVICES[id].home; return (x === h[0] && y === h[1]) || !!this.storeAt(x, y); }
  // ---------- ยุ้ง: ช่องใช้ร่วมกัน + ของสดมีอายุ ----------
  inBarn(k) { const t = kindOf(k); return t === 'crop' || t === 'prod'; }
  slotSize(k) { return BASE_CAP[kindOf(k)]; }
  slots() { return BARN_SLOTS + (this.spots.barn?.length || 0) * BUILDS.barn.slots + (this.s.legacy ? 10 : 0) + (this.s.xslots || 0); }
  slotsOf(k) { const n = this.s.stock[k] || 0; return n > 0 ? Math.ceil(n / this.slotSize(k)) : 0; }
  slotsUsed(skip) { let n = 0; for (const k in this.s.stock) if (k !== skip && this.inBarn(k)) n += this.slotsOf(k); return n; }
  get rotOn() { return PROC.some((k) => this.s.builds.includes(k)); }
  clock() { return (this.s.day - 1) * DAY + this.s.time; }
  // ล็อตของสดเรียงเก่าไปใหม่ [จำนวน, เวลาเข้ายุ้ง] ถ้าของถูกใช้หรือขายไปที่ไหนก็ตาม ตัดจากล็อตเก่าสุดก่อน ของที่เพิ่มเข้ามานับเป็นล็อตใหม่
  lots(k) { const L = ((this.s.lots ||= {})[k] ||= []), n = this.s.stock[k] || 0; let sum = 0; for (const l of L) sum += l[0]; while (sum > n && L.length) { const d = Math.min(L[0][0], sum - n); L[0][0] -= d; sum -= d; if (!L[0][0]) L.shift(); } if (sum < n) { const t = this.clock(), z = L[L.length - 1]; if (z && t - z[1] < 20) z[0] += n - sum; else L.push([n - sum, t]); } return L; }
  life(k) { return SHELF[k] * DAY * (this.spots.cold?.length ? 2 : 1); }
  // เหลือเวลาก่อนล็อตเก่าสุดเน่า (วินาทีเกม) หรือ null ถ้าไม่เน่า
  freshLeft(k) { if (!SHELF[k] || !this.rotOn || !(this.s.stock[k] > 0)) return null; const L = this.lots(k); return L.length ? this.life(k) - (this.clock() - L[0][1]) : null; }
  rotTick() { if (!this.rotOn) return; const now = this.clock(); for (const k in SHELF) { if (!(this.s.stock[k] > 0) && !this.s.lots?.[k]?.length) continue; const L = this.lots(k), life = this.life(k); let n = 0; while (L.length && now - L[0][1] >= life) n += L.shift()[0]; if (n) { this.s.stock[k] -= n; this.addStock('rot', n); this.s.seen.rot = 1; this.emit('spoil', { item: k, n }); } } }
  cap(k) { if (this.inBarn(k)) return (this.s.stock[k] || 0) + this.room(k); const t = kindOf(k); let n = BASE_CAP[t] + (this.s.legacy ? 300 : 0); for (const b in this.spots) if (BUILDS[b].cap?.[t]) n += BUILDS[b].cap[t] * this.spots[b].length; return n; }
  room(k) { if (this.inBarn(k)) return Math.max(0, (this.slots() - this.slotsUsed(k)) * this.slotSize(k) - (this.s.stock[k] || 0)); return Math.max(0, this.cap(k) - (this.s.stock[k] || 0)); }
  // ทางสั้นสุดไปช่องที่ส่งของได้ คืนเป็นลำดับเดิน/เลี้ยว (null = ไปไม่ถึง)
  haul(id) { return this.route(id, (x, y) => this.dropOK(id, x, y)); }
  plug(id) { return this.route(id, (x, y) => this.plugAt(id, x, y)); }
  route(id, ok) {
    if (this.rt[id].type === 'drone') return this.flyTo(id, ok);
    const r = this.rt[id], K = (x, y, d) => cellAt(x, y) * 4 + d, seen = new Map([[K(r.x, r.y, r.dir), null]]), q = [[r.x, r.y, r.dir]];
    for (let h = 0; h < q.length; h++) { const [x, y, d] = q[h]; if (ok(x, y, d)) { const o = []; let k = K(x, y, d), p; while ((p = seen.get(k))) { o.unshift(p[1]); k = p[0]; } return o; }
      const L = [[x, y, (d + 3) % 4, 'left'], [x, y, (d + 1) % 4, 'right']], nx = x + DX[d], ny = y + DY[d]; if (!this.block(id, x, y, nx, ny)) { const b = this.bld(nx, ny); L.unshift([nx, ny, b?.k === 'turn' ? b.r || 0 : d, 'fwd']); }
      for (const [a, b, c, op] of L) { const k = K(a, b, c); if (!seen.has(k)) { seen.set(k, [K(x, y, d), op]); q.push([a, b, c]); } } } return null;
  }
  // โดรนบินตรงไปช่องใกล้สุดที่ใช้ได้ ไม่ลงจอดบนหลังคา
  flyTo(id, ok) {
    const r = this.rt[id]; if (ok(r.x, r.y, r.dir)) return []; let best = null, bd = 1e9;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const d = Math.hypot(x - r.x, y - r.y), b = this.bld(x, y); if (d < bd && this.owned(x, y) && !(b && b.k !== 'charger' && (b.k === 'part' || BUILDS[b.k].solid)) && ok(x, y, r.dir)) { bd = d; best = [x, y]; } }
    return best && [{ op: 'fly', to: best }];
  }
  // ทุกช่องที่พรวนได้ทั้งดาว (คำนวณรายการครั้งเดียว)
  *field() { for (const [x, y] of (this.land ||= this.listField())) yield [x, y, this.cell(x, y)]; }
  listField() { const v = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (this.inField(x, y)) v.push([x, y]); return v; }
  get isNight() { const p = this.s.time / DAY; return p > 0.68 && p < 0.97; }
  // ---------- ถังน้ำของหุ่น ----------
  canCap() { return CAN + (this.s.up.can || 0) * 5; }
  // ตักน้ำจากช่องนี้ได้ไหม: ลานจอดข้างลัง (โอ่งน้ำ) ริมน้ำ หรือติดบ่อ
  wetAt(x, y) { return this.isHome(x, y) || this.natural(x, y); }   // โอ่งหมดก็ยังไปที่โอ่ง ไม่เปลี่ยนไปแหล่งอื่นเอง ผู้เล่นต้องเขียนคำสั่งพาไปตักที่ริมน้ำหรือบ่อเอง
  isHome(x, y) { return Object.values(DEVICES).some((d) => d.home && d.home[0] === x && d.home[1] === y); }   // ลานจอด ตักจากโอ่ง
  natural(x, y) { if (this.deck(x, y) !== 0) return this.nearWell(x, y); return this.water(x, y) || NB.some(([a, b]) => this.water(x + a, y + b)) || this.nearWell(x, y); }   // ริมน้ำหรือติดบ่อ ตักได้ไม่จำกัด
  nearWell(x, y) { return NB.some(([a, b]) => this.bld(x + a, y + b)?.k === 'well' && this.level(x + a, y + b) === this.level(x, y)); }
  nearWater(r) { let best = null, bd = 1e9; const put = (x, y) => { const d = Math.hypot(x - r.x, y - r.y); if (d < bd) { bd = d; best = [x, y]; } }; put(0, 0); for (const [x, y] of this.spots.well || []) put(x, y); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (this.wt[cellAt(x, y)] && this.owned(x, y)) put(x, y); return best; }
  // โปรแกรมในเซฟที่เขียนก่อนมีถังน้ำ: เติม "ถ้า ถังน้ำหมด > ไปตักน้ำ" ไว้หน้าบล็อกรดน้ำทุกตัว
  plumb(L) { for (let i = 0; i < L.length; i++) { const b = L[i]; if (b.body) this.plumb(b.body); if (b.else) this.plumb(b.else); if (b.op === 'water') { const q = makeBlock('if'); q.c = { k: 'notank' }; q.body = [makeBlock('draw')]; L.splice(i++, 0, q); } } }
  bagCap(id) { return 12 + (this.s.up.bag || 0) * 10 + this.fx(id).bag; }
  // ---------- หอน้ำ ปั๊ม และท่อ ----------
  get tankCap() { return 10 + (this.s.up.tank || 0) * 5; }
  // ไล่ท่อจากหอ: ปั๊มกับหัวน้ำหยดที่ต่อถึงกันผ่านท่อหรืออยู่ติดกัน
  get waterNet() {
    const A = this.aux; if (A.net) return A.net; const o = A.net = { pumps: [], drips: [], n: 0, seen: null }, t = this.spots.tower?.[0]; if (!t) return o; const q = [[t[0], t[1]]], seen = o.seen = new Set([t[0] + ',' + t[1]]);
    for (let h = 0; h < q.length; h++) for (const [a, b] of NB) { const x = q[h][0] + a, y = q[h][1] + b, id = x + ',' + y, k = this.bld(x, y)?.k; if (seen.has(id) || !this.piped(x, y)) continue; seen.add(id); q.push([x, y]); if (k === 'pump') o.pumps.push([x, y]); else if (k === 'drip') o.drips.push([x, y]); else o.n++; } return o;
  }
  // ช่องนี้มีท่อไหม ทั้งบนดินและใต้ดิน (c.up = ท่อฝังดิน อยู่ใต้อะไรก็ได้ ไม่กินช่อง)
  piped(x, y) { return PIPED.includes(this.bld(x, y)?.k) || (this.inside(x, y) && !!this.cell(x, y).up); }
  noBury(x, y) { if (!this.inside(x, y)) return 'เลยขอบดาวไปแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; if (this.cell(x, y).up) return 'มีท่อฝังอยู่แล้ว'; if (['pipe', 'pump', 'drip'].includes(this.bld(x, y)?.k)) return `มี${this.bname(x, y)}อยู่แล้ว`; return this.s.coins < BUILDS.upipe.cost ? 'เหรียญไม่พอ' : null; }
  bury(x, y) { this.coins(-BUILDS.upipe.cost); this.cell(x, y).up = 1; this._aux = null; this.emit('built', { k: 'upipe', x, y }); this.count('build', { item: 'upipe' }); return true; }
  unbury(x, y) { const c = this.inside(x, y) && this.cell(x, y); if (!c?.up || !this.owned(x, y)) return false; delete c.up; this._aux = null; this.coins(BUILDS.upipe.cost); this.emit('razed', { k: 'upipe', x, y }); return true; }
  pipeMask(x, y) { return NB.reduce((m, [a, b], i) => m | (this.piped(x + a, y + b) || JAR.cells.some(([p, q]) => p === x + a && q === y + b) ? 1 << i : 0), 0); }   // ปลายท่อที่ชิดโอ่งหันเข้าโอ่ง   // บิต 0 เหนือ 1 ขวา 2 ใต้ 3 ซ้าย
  pumpSrc(x, y) { return NB.some(([a, b]) => this.water(x + a, y + b) || this.bld(x + a, y + b)?.k === 'well'); }
  dripCells() { const L = new Set(), R = BUILDS.drip.r; for (const [x, y] of this.waterNet.drips) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (this.inField(x + i, y + j)) L.add(this.cell(x + i, y + j)); return [...L]; }
  noPump() { const P = this.waterNet.pumps; if (this.oldTower) return null; if (!P.length) return this.spots.pump ? 'ท่อจากปั๊มยังต่อไม่ถึงหอ' : 'ยังไม่มีปั๊มน้ำ ตั้งริมน้ำหรือข้างบ่อแล้วต่อท่อมาที่หอ'; if (!P.some((p) => this.pumpSrc(...p))) return 'ปั๊มไม่มีน้ำให้ดูด'; return P.some((p) => this.pumpSrc(...p) && this.wired(...p) && this.juice(...p)) ? null : 'ปั๊มยังไม่มีไฟ'; }
  // หอที่วางไว้ก่อนมีระบบท่อมีบาดาลใต้หอให้แล้ว เติมเองเหมือนเดิมจนกว่าจะย้าย
  get oldTower() { const t = this.spots.tower?.[0]; return !!t && !!this.cell(t[0], t[1]).b.lg && !this.waterNet.pumps.length; }   // ต่อปั๊มเข้าไปแล้วใช้ปั๊ม
  tickPump(dt) {
    const s = this.s; if (!s.devs.foi || !this.spots.tower) return; let up = s.rain > 0 ? dt / 6 : 0; if (this.oldTower) up += dt * 2 / (9 - 2 * (s.up.tank || 0)); else if (s.pump) { if (this.noPump() || s.tank >= this.tankCap) this.setPump(false); else for (const p of this.waterNet.pumps) if (this.pumpSrc(...p) && this.wired(...p) && this.juice(...p)) { up += dt * .5; this.pull(p[0], p[1], .5 * dt); } } if (up) s.tank = Math.min(this.tankCap, s.tank + up);
  }
  // ระบบน้ำของหอพร้อมแค่ไหน ใช้ในมาตรวัดบนกระดานของหอ need = ของชิ้นถัดไปที่ต้องวาง
  get waterSys() {
    const P = this.waterNet.pumps, all = this.spots.pump || [], src = all.some((p) => this.pumpSrc(...p)), pipe = P.length > 0, pw = (pipe ? P : all).some((p) => this.wired(...p) && this.juice(...p)), wire = (pipe ? P : all).some((p) => this.wired(...p));
    return { old: this.oldTower, src, pipe, pw, need: this.oldTower ? null : !src ? 'pump' : !pipe ? 'pipe' : !wire ? 'pole' : null };
  }
  // ท่อที่ต่อถึงโอ่ง: ปั๊มที่อยู่ในเครือข่ายเดียวกัน
  get jarNet() {
    const A = this.aux; if (A.jar) return A.jar; const o = A.jar = { pumps: [] }, seen = new Set(JAR.cells.map((c) => c.join())), q = JAR.cells.map((c) => [...c]);
    for (let h = 0; h < q.length; h++) for (const [a, b] of NB) { const x = q[h][0] + a, y = q[h][1] + b, id = x + ',' + y; if (seen.has(id) || !this.piped(x, y)) continue; seen.add(id); q.push([x, y]); if (this.bld(x, y)?.k === 'pump') o.pumps.push([x, y]); } return o;
  }
  fromJar(r) { return r.type !== 'drone' && this.isHome(r.x, r.y) && !this.natural(r.x, r.y); }   // ตักจากโอ่ง (ไม่ใช่ริมน้ำหรือบ่อ)
  jarRate() { return JAR.rate * (this.s.rain > 0 ? JAR.rain : 1) + (this.jarPump() ? JAR.pump : 0); }
  jarPump() { return this.jarNet.pumps.find((p) => this.pumpSrc(...p) && this.wired(...p) && this.juice(...p)); }
  tickJar(dt) { const s = this.s; if (s.jar >= JAR.cap) return; const was = s.jar; const p = this.jarPump(), up = dt * this.jarRate(); if (p) this.pull(p[0], p[1], .5 * dt); s.jar = Math.min(JAR.cap, s.jar + up); if (was < 1 && s.jar >= 1) this.emit('jar', { empty: false }); }
  setPump(on) { if (!!this.s.pump === on) return; this.s.pump = on; this.emit('pump', { on }); }

  // ---------- อุปกรณ์ ----------
  // ชื่อที่ผู้เล่นตั้งให้เครื่อง ว่าง = ใช้ชื่อเดิม
  nameOf(id) { return this.s.names?.[id] || DEVICES[id].name; }
  rename(id, t) { const n = clean(t, BOT_LEN); this.s.names ??= {}; if (!n || n === DEVICES[id].name) delete this.s.names[id]; else this.s.names[id] = n; this.emit('renamed', { id }); return this.nameOf(id); }
  get farmName() { return this.s.farm || FARM; }
  nameFarm(t) { this.s.farm = clean(t, FARM_LEN); this.emit('renamed', { id: 'farm' }); return this.farmName; }
  addDevice(id) {
    if (this.s.devs[id]) return; this.s.bat[id] = 100;
    this.s.tk[id] = 0; this.s.devs[id] = { progs: [emptyProg(), emptyProg(), emptyProg()], slot: 0, on: false };
    this.initRt(id); this.emit('device', { id });
  }
  initRt(id) {
    const d = DEVICES[id], h = this.home(id) || [0, 0];
    this.rt[id] = { id, type: d.type, x: h[0], y: h[1], dir: 0, bag: {}, gen: null, act: null, cur: null, iters: {}, msg: null, note: 0 };
  }
  crewIds() { return Object.keys(this.s.devs).filter((id) => !this.s.devs[id].k); }   // หุ่นและเครื่องหลัก ไม่รวมเครื่องผลิตในโรงงาน
  prog(id) { const d = this.s.devs[id]; return d.progs[d.slot]; }
  setProg(id, p) { const d = this.s.devs[id]; d.progs[d.slot] = { main: cloneBlocks(p.main), fn: cloneBlocks(p.fn || []) }; }
  // i = แท็บที่จะใช้ ไม่ใส่ = แท็บที่เปิดอยู่ rs จำไว้ว่าหุ่นกำลังทำแท็บไหน (เปิดดูแท็บอื่นได้โดยหุ่นไม่หยุด)
  run(id, i = this.s.devs[id].slot) {
    const r = this.rt[id], p = this.s.devs[id].progs[i];
    if (!p.main.length) { this.emit('warn', { id, msg: 'กระดานยังว่าง ลองลากบล็อกมาต่อก่อน' }); return false; }
    if (DEV_AT[id] && !this.devAt(id)) { this.emit('warn', { id, msg: `ยังไม่ได้วาง${BUILDS[DEV_AT[id]].name} เปิดโหมดก่อสร้างก่อน` }); return false; }
    this.stop(id, true);
    const copy = JSON.parse(JSON.stringify(p));   // วิ่งตามชุดที่กดเริ่ม แก้กระดานระหว่างนั้นไม่กระทบ
    r.blocks = countBlocks(copy); r.ops = new Set(); walk(copy.main, (b) => r.ops.add(b.op)); if (r.ops.has('call')) walk(copy.fn, (b) => r.ops.add(b.op)); for (const [k, L] of [['fetch', ['haul', 'take']], ['put', ['goto', 'load']], ['get', ['goto', 'unload']], ['store', ['haul', 'deliver']]]) if (r.ops.has(k)) L.forEach((o) => r.ops.add(o));   // บล็อกรวมนับว่าใช้บล็อกย่อยของมันแล้ว
    r.iters = {}; r.ok = 0; r.bad = 0;
    const self0 = this, walkHome = function* (b) { const h = self0.home(id); if (!h || r.type === 'drone') return false; let n = 0; for (let i = 0; i < 6; i++) { if (r.x === h[0] && r.y === h[1] && r.dir === 0) return true; const M = self0.route(id, (x, y, d) => x === h[0] && y === h[1] && d === 0); if (!M || !M.length) return n > 0 && r.x === h[0] && r.y === h[1]; for (const op of M) { yield { op, b }; n++; } } return r.x === h[0] && r.y === h[1]; };
    const ctx = { walkHome, full: () => (this.s.tk[id] || 0) >= this.canCap(), pos: () => [r.x, r.y, r.dir], draw: () => (r.type === 'drone' ? 'fly' : this.route(id, (x, y) => this.wetAt(x, y))), back: (p) => this.route(id, (x, y, d) => x === p[0] && y === p[1] && d === p[2]), haul: () => this.haul(id), plug: () => this.plug(id), goto: (b) => this.goto(id, b.m, b.op, b.item), whyNot: (b) => this.whyNot(r, b), empty: () => !this.bagCount(r), busy: () => this.machOf(id).r != null, start: (o) => this.startMake(id, o), topped: () => !this.uses(id) || this.batt(id) >= 99, plugged: () => this.plugAt(id, this.rt[id].x, this.rt[id].y), fn: copy.fn, cond: (c) => this.cond(id, c), iter: (b, i) => { r.iters[b.id] = i; } };
    const self = this;
    r.gen = (function* () {
      const h = self.home(id);
      if (h && (r.x !== h[0] || r.y !== h[1] || r.dir !== 0)) yield { op: 'home', b: { id: null }, dur: .7 };
      yield* exec(copy.main, ctx);
    })();
    r.act = null; this.s.devs[id].on = true; this.s.devs[id].rs = i; r.src = JSON.stringify(p);
    if (r.type === 'mach') { this.emit('run', { id, mach: 1 }); return true; } const q = this.quest; if (q) this.goals().forEach((g, i) => { if (g.run && this.s.quest.prog[i] < g.n) this.s.quest.prog[i] = 0; });
    this.emit('run', { id }); this.emit('progress', {}); this.checkQuest(); return true;
  }
  stop(id, quiet) {
    const r = this.rt[id]; if (!r) return;
    const was = !!r.gen; r.gen = null; r.act = null; r.cur = null; r.pend = null; r.held = 0; this.s.devs[id].on = false;
    if (was && !quiet) this.emit('stop', { id });
  }
  bagCount(r) { let n = 0; for (const k in r.bag) n += r.bag[k]; return n; }

  cond(id, c) {
    if (!c || !c.k) return false;
    const r = this.rt[id]; let v = false;
    const cell = this.soil(r.x, r.y);
    switch (c.k) {
      case 'old': v = !!cell && this.spoiled(cell); break;
      case 'fertd': v = !!cell?.f; break;
      case 'ripe': v = !!cell && !!cell.c && cell.g >= 1; break;
      case 'dry': v = !!cell && cell.t === 1 && cell.wet <= 0; break;
      case 'ahead': { const x = r.x + DX[r.dir], y = r.y + DY[r.dir]; if (!this.inside(x, y)) break; const d = this.deck(x, y) - this.deck(r.x, r.y); const k = this.bld(x, y)?.k, q = this.soil(x, y); v = { tree: k === 'tree' || k === 'ftree' || k === 'snag', fruit: k === 'ftree' && this.bld(x, y).fr > 0, snag: k === 'snag', stump: k === 'stump', sapling: k === 'sapling', rock: k === 'rock', plot: !!q && q.t === 1 && !q.c && !q.b, water: this.water(x, y) || this.flooded(x, y), pit: this.level(x, y) < 0 && !this.water(x, y), high: d > 0, low: d < 0 }[c.a || 'tree']; break; }
      case 'row': { const p = (c.ax || 'x') === 'x' ? r.x + 1 : r.y, n = c.n || 1; v = c.cmp === 'le' ? p <= n : c.cmp === 'eq' ? p === n : p >= n; break; }
      case 'mark': v = cell?.b?.k === 'mark' && (cell.b.r || 0) === (c.m || 0); break;
      case 'empty': v = !!cell && cell.t === 1 && !cell.c; break;
      case 'untilled': v = !!cell && cell.t === 0 && (!cell.b || this.covered(r.x, r.y)); break;
      case 'blocked': v = !!this.block(id, r.x, r.y, r.x + DX[r.dir], r.y + DY[r.dir]); break;
      case 'notank': v = (this.s.tk[id] || 0) < 1; break;
      case 'bagfull': v = this.bagCount(r) >= this.bagCap(id); break;
      case 'found': v = !!this.find(r, c.t || 'ripe'); break;
      case 'zonedry': v = this.zoneCells(c.z || 1).some(([, , q]) => q.c && q.g < 1 && q.wet <= 0); break;
      case 'tankempty': v = this.s.tank < SPRAY; break;
      case 'lvl': v = this.s.tank < (c.n || 4); break;
      case 'dripdry': v = this.dripCells().some((q) => q.c && q.g < 1 && q.wet <= 0); break;
      case 'qin': v = (this.machOf(id).in[c.item] || 0) >= (c.n || 1); break;
      case 'qout': v = Object.values(this.machOf(id).out).reduce((a, b) => a + b, 0) >= (c.n || 1); break;
      case 'low': v = this.batt(id) < (c.n || 30); break;
      case 'grid': v = this.s.pw < this.store() * (c.n || 30) / 100; break;
      case 'sunny': v = this.sun() > .25; break;
      case 'full': v = this.room(c.item || 'lettuce') <= 0; break;
      case 'stock': v = (this.s.stock[c.item || 'lettuce'] || 0) >= (c.n || 1); break;
      case 'mdone': v = [...this.machs(c.mc || 'mill')].some(([, , , m]) => Object.keys(m.out).length > 0); break;
      case 'mneed': v = [...this.machs(c.mc || 'mill')].some(([k, , , m]) => m.r == null && this.canMake(k, m) < 0); break;
      case 'troughempty': v = this.s.coop.feed <= 0; break;
      case 'haseggs': v = this.s.coop.eggs > 0; break;
      case 'rain': v = this.s.rain > 0; break;
      case 'night': v = this.isNight; break;
      case 'pest': v = !!cell?.pz; break;
      case 'inseason': v = this.inSeason(c.item || 'lettuce'); break;
      case 'storm': v = this.stormSoon(); break;
    }
    return c.not ? !v : v;
  }
  // โซนน้ำนับจากตัวหอออกไป หมุนหอแล้วสลับข้าง
  zoneRect(z) { const t = this.spots.tower?.[0]; if (!t) return null; const [a, b] = ZONES[z - 1], L = t[2] ? t[0] - 2 - b : t[0] + 2 + a; return [L, t[1] - 8, L + b - a, t[1] + 9]; }
  zoneCells(z) { const q = this.zoneRect(z); return q ? [...this.field()].filter(([x, y]) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) : []; }
  find(r, t) {
    let best = null, bd = 1e9;
    if (t === 'pest') { for (const [x, y, c] of this.pestCells()) { const d = Math.hypot(x - r.x, y - r.y); if (d < bd) { bd = d; best = [x, y, d]; } } return best; }
    if (t === 'box') { for (const f of this.eg?.drops || []) { const d = Math.hypot(f.x - r.x, f.y - r.y); if (d < bd) { bd = d; best = [f.x, f.y, d]; } } for (const f of FINDS) { const d = Math.hypot(f.x - r.x, f.y - r.y); if (d < bd && this.owned(f.x, f.y) && !this.s.found.includes(f.id)) { bd = d; best = [f.x, f.y, d]; } } return best; }
    for (const [x, y, c] of this.field()) {
      if (c.b) continue;
      const ok = t === 'ripe' ? c.c && c.g >= 1 : t === 'dry' ? c.c && c.g < 1 && c.wet <= 0 : c.t === 1 && !c.c;
      if (!ok) continue;
      let taken = false;
      for (const k in this.rt) { const o = this.rt[k]; if (o !== r && o.act?.op === 'seek' && o.act.tx === x && o.act.ty === y) taken = true; }
      const d = Math.hypot(x - r.x, y - r.y);
      if (!taken && d < bd) { bd = d; best = [x, y, d]; }
    }
    return best;
  }

  begin(r, a) {
    const b = a.b; r.cur = b.id ?? null;
    let dur = a.dur ?? DUR[a.op] ?? .3;
    const act = { op: a.op, b, t: 0, dur, fx: r.x, fy: r.y, fd: r.dir, tx: r.x, ty: r.y, fail: null, msg: a.msg };
    const bot = r.type === 'bot', fx = this.fx(r.id), up = bot ? .25 * (this.s.up.speed || 0) : 0;
    const sp = 1 + up + (['fwd', 'back', 'left', 'right', 'home'].includes(a.op) ? fx.move : a.op === 'till' ? fx.work + fx.till : ['plant', 'water', 'harvest'].includes(a.op) ? fx.work : 0);
    if (a.op === 'fwd' || a.op === 'back') {
      const k = a.op === 'fwd' ? 1 : -1, nx = r.x + DX[r.dir] * k, ny = r.y + DY[r.dir] * k;
      const no = this.block(r.id, r.x, r.y, nx, ny); if (!no) { act.tx = nx; act.ty = ny; if (r.type === 'drone') act.dur *= .6; else if (this.bld(r.x, r.y)?.k === 'road') act.dur *= .55; } else act.fail = no;
    } else if (a.op === 'home') {
      const h = this.home(r.id); act.tx = h[0]; act.ty = h[1];
      act.dur = a.dur ?? Math.max(.3, Math.hypot(r.x - h[0], r.y - h[1]) * (bot ? .22 : .14));
    } else if (a.op === 'seek') {
      const f = this.find(r, b.t);
      if (f) { act.tx = f[0]; act.ty = f[1]; act.dur = Math.max(.12, f[2] * .16); } else { act.fail = 'ยังไม่เจอ'; act.soft = true; act.dur = .8; }
    } else if (a.op === 'fly') { const p = a.to || this.nearWater(r); act.tx = p[0]; act.ty = p[1]; act.dur = Math.max(.12, Math.hypot(p[0] - r.x, p[1] - r.y) * .16); }
    else if (a.op === 'wait') act.dur = b.n;
    else if (a.op === 'draw' && this.fromJar(r)) { const need = Math.min(JAR.cap, this.canCap() - (this.s.tk[r.id] || 0)); if (this.s.jar < need) act.dur += Math.min(8, (need - this.s.jar) / this.jarRate());   // โอ่งเหลือไม่พอ ยืนรอเติมสักพักแล้วตักเท่าที่มี
    }
    else if (['cook', 'spray', 'dripon', 'feed', 'collect'].includes(a.op) && !this.wired(...(this.devCell(r.id) || [0, 0]))) { act.fail = 'ยังไม่ได้ต่อไฟ ลากเสาไฟมาให้ถึงก่อน'; act.dur = 1; }
    else if (a.op === 'cook') {
      const [dish, no] = this.startCook(r.id, b.r); act.dish = dish; if (no) { act.fail = no; act.soft = true; act.dur = .8; } else act.dur = DISHES[dish].time / (1 + .35 * (this.s.up.stove || 0));
    } else if (a.op === 'spray') {
      if (this.s.tank < SPRAY) { act.fail = this.oldTower ? 'น้ำหมดถัง รอเติมก่อน' : `น้ำในหอเหลือไม่ถึง ${SPRAY} ระดับ ต้องเปิดปั๊มก่อน`; act.dur = .8; }
            else { act.dry = this.cond(r.id, { k: 'zonedry', z: b.z }); this.s.tank -= SPRAY; }
    } else if (a.op === 'pumpon') { act.dur = .4; act.fail = this.noPump(); }
    else if (a.op === 'dripon') { act.dur = 1; act.fail = !this.waterNet.drips.length ? 'ยังไม่มีหัวน้ำหยดต่อท่อถึงหอ' : this.s.tank < DRIP ? 'น้ำในหอหมด ต้องเปิดปั๊มก่อน' : null; if (!act.fail) this.s.tank -= DRIP; }
    if (a.op !== 'wait' && a.op !== 'charge') act.dur /= sp; if (r.type === 'bot' && (this.evNow?.('storm') || this.evNow?.('snow')) && !this.fx(r.id).storm && !['wait', 'charge', 'think', 'idle'].includes(a.op)) act.dur *= STORM_SLOW; /* ลมพายุทำให้หุ่นช้าลง เว้นตัวถังกันพายุ */ if (this.uses(r.id) && this.batt(r.id) <= 0 && !['wait', 'charge', 'think', 'idle'].includes(a.op)) act.dur *= 2.8; if (['cook', 'spray', 'feed', 'collect'].includes(a.op) && !act.fail && !this.juice(...this.devCell(r.id))) act.dur *= 2; if ((bot || r.type === 'drone') && this.evNow('storm') && !['wait', 'charge', 'think', 'idle'].includes(a.op)) act.dur *= STORM_SLOW; r.act = act;
    if (!['idle', 'think', 'busy'].includes(a.op)) this.emit('act', { id: r.id, act });
  }
  finish(r, act) {
    const op = act.op, b = act.b; r.act = null;
    r.x = act.tx; r.y = act.ty;
    const cell = this.soil(r.x, r.y);
    let fail = act.fail, ev = null; if (!fail) { this.spend(r, op); if (op === 'cook') this.pull(...this.devCell(r.id), act.dur * 1.2); if (op === 'spray') this.pull(...this.devCell(r.id), 3); if (op === 'feed' || op === 'collect') this.pull(...(this.devCell(r.id) || [0, 0]), 1); }
    const at = { id: r.id, x: r.x, y: r.y };
    switch (op) {
      case 'idle': case 'think': return;
      case 'left': r.dir = (r.dir + 3) % 4; break;
      case 'right': r.dir = (r.dir + 1) % 4; break;
      case 'home': r.dir = 0; if (this.uses(r.id) && !this.s.blocks.includes('charge') && this.batt(r.id) < 15 && this.s.pw > 8) r.pend = { op: 'charge', b, dur: 3.5 }; break;   // แบตใกล้หมด แวะชาร์จฉุกเฉินให้เอง
      case 'till':
        if (this.flooded(r.x, r.y)) fail = 'น้ำท่วมอยู่ พรวนไม่ได้'; else if (!cell) fail = 'ตรงนี้เป็นลานจอด พรวนไม่ได้'; else if (cell.b && !this.covered(r.x, r.y)) fail = BUILDS[cell.b.k]?.wild ? `มี${this.bname(r.x, r.y)}ขวางอยู่ ต้องเอาออกก่อน (เมนูสร้าง > รื้อ)` : `มี${this.bname(r.x, r.y)}วางอยู่ พรวนไม่ได้`; else if (cell.c) fail = 'มีต้นไม้ปลูกอยู่';
        else { cell.t = 1; cell.dead = null; ev = 'till'; } break;
      case 'plant': {
        const c = CROPS[b.crop];
        if (!cell || !cell.t) fail = 'ต้องพรวนดินก่อนปลูก'; else if (cell.c) fail = 'มีต้นไม้ปลูกอยู่แล้ว';
        else if (this.s.coins < c.cost) fail = 'เหรียญไม่พอซื้อเมล็ด';
        else { this.coins(-c.cost); cell.c = b.crop; cell.o = 0; cell.g = this.aux.nurse[cell.i] ? .33 : 0; ev = 'plant'; at.item = b.crop; const pl = (this.s.planted ||= {}); pl[b.crop] = (pl[b.crop] || 0) + 1; if (!this.inSeason(b.crop)) at.off = 1; } break;
      }
      case 'water':
        if (!cell || !cell.t) fail = 'ไม่มีแปลงให้รดน้ำ'; else if (cell.wet < WET * .6 && (this.s.tk[r.id] || 0) < 1) fail = 'ถังน้ำหมดแล้ว ต้องไปตักน้ำก่อน'; else if (cell.pz && (this.s.tk[r.id] || 0) < 1) fail = 'ถังน้ำหมด ไล่แมลงไม่ได้ ไปตักน้ำก่อน'; else { if (cell.wet < WET * .6 || cell.pz) this.s.tk[r.id]--; cell.wet = WET; if (this.clearPest(cell)) at.pest = 1; ev = 'water'; } break;
      case 'draw': { const S = this.s, need = this.canCap() - (S.tk[r.id] || 0); if (!this.fromJar(r)) { S.tk[r.id] = this.canCap(); ev = 'draw'; break; } const got = Math.min(need, Math.floor(S.jar)); if (got < 1) { fail = 'โอ่งน้ำหมด รอให้เติม หรือเขียนคำสั่งพาไปตักที่ริมน้ำหรือบ่อ'; break; } S.jar -= got; S.tk[r.id] = (S.tk[r.id] || 0) + got; ev = 'draw'; if (S.jar < 1) this.emit('jar', { empty: true }); break; }
      case 'fly': break;
      case 'dry': fail = 'หาทางไปแหล่งน้ำไม่เจอ ตั้งบ่อน้ำไว้ใกล้ๆ ได้'; break;
      case 'lost': fail = 'กลับมาที่เดิมไม่ได้ มีของขวางทาง'; break;
      // วงจรป่า: ตัด (เหลือตอ) > ขุดตอ (พื้นโล่ง) > พรวน > ปลูกกล้า > รอโต
      case 'chop': case 'grub': { const x = at.x = r.x + DX[r.dir], y = at.y = r.y + DY[r.dir], k = this.bld(x, y)?.k, want = op === 'chop' ? 'tree' : 'stump'; if (k !== want && !(op === 'chop' && k === 'snag')) { act.soft = true; fail = op === 'grub' ? (k === 'tree' ? 'ต้องตัดต้นไม้ก่อนถึงจะขุดตอได้' : 'ข้างหน้าไม่มีตอไม้') : k === 'stump' ? 'เหลือแต่ตอ ใช้ขุดตอแทน' : k === 'sapling' ? 'กล้าไม้ยังไม่โต' : 'ข้างหน้าไม่มีต้นไม้'; } else { this.fell(x, y); if (op === 'chop') this.stat('chop', 1); ev = op; } break; }
      case 'ptree': { const x = at.x = r.x + DX[r.dir], y = at.y = r.y + DY[r.dir], no = this.canPut('sapling', x, y), D = BUILDS.sapling; if (no) { fail = no; act.soft = true; } else if (this.s.coins < D.cost) fail = 'เหรียญไม่พอซื้อกล้าไม้'; else { this.coins(-D.cost); this.put('sapling', x, y, 0); this.grow = null; this.emit('built', { k: 'sapling', x, y, quiet: true }); ev = 'ptree'; } break; }
      case 'dig': case 'fill': { const x = r.x + DX[r.dir], y = r.y + DY[r.dir], d = this.level(x, y) - this.deck(r.x, r.y); at.x = x; at.y = y; fail = op === 'dig' ? (Math.abs(d) > 1 ? 'สูงหรือต่ำเกินเอื้อม' : this.noDig(x, y)) : (d > 0 ? 'สูงเกินเอื้อม' : this.noFill(x, y)); if (!fail) { this.shape(x, y, op === 'dig' ? -1 : 1); ev = op; } break; }
      case 'harvest':
        if ((!cell || !cell.c) && this.treeAhead(r)) { const [x, y, t] = this.treeAhead(r); at.x = x; at.y = y; if (!t.fr) { fail = this.inSeason(t.f) ? 'ต้นนี้ยังไม่มีผล รอสักพัก' : `ยังไม่ใช่ฤดูของ${itemName(t.f)}`; act.soft = true; } else if (this.bagCount(r) >= this.bagCap(r.id)) fail = 'ตะกร้าเต็ม กลับไปส่งของก่อน'; else { r.bag[t.f] = (r.bag[t.f] || 0) + t.fr; at.item = t.f; at.n = t.fr; this.madeN(t.f, t.fr); this.s.seen[t.f] = 1; t.fr = 0; t.t = 0; if (--t.n <= 0) { this.cell(x, y).b = { k: 'snag', r: 0, w: 1 }; this._ft = null; this._spots = this._aux = null; at.dead = 1; } this.emit('built', { k: 'ftree', x, y, quiet: true }); ev = 'harvest'; } }
        else if (!cell || !cell.c) { fail = 'ไม่มีอะไรให้เก็บ'; act.soft = true; }
        else if (cell.g < 1) { fail = 'ยังไม่สุก'; act.soft = true; }
        else if (this.bagCount(r) >= this.bagCap(r.id)) fail = 'ตะกร้าเต็ม กลับไปส่งของก่อน';
        else {
          const bad = this.spoiled(cell), it = at.item = bad ? 'rot' : cell.c, ex = bad ? 1 : 1 + (cell.f ? 1 : 0) + (this.aux.fert[cell.i] && Math.random() < .35 ? 1 : 0);
          r.bag[it] = (r.bag[it] || 0) + ex; at.n = ex; if (!bad) { this.madeN(it, ex); if (this.eg && !this.inSeason(it)) this.stat('offseason', ex); if (this.evNow?.('snow')) this.stat('snowpick', ex); } cell.c = null; cell.t = 0; cell.g = 0; cell.o = 0; if (!bad) cell.f = 0; ev = 'harvest';
        } break;
      // ปุ๋ยหนึ่งถุงใส่ได้หลายช่อง r.fz คือส่วนที่เหลือในถุงที่เปิดแล้ว
      case 'fert':
        if (!cell || !cell.t) fail = 'ต้องพรวนดินก่อนใส่ปุ๋ย'; else if (cell.f) { fail = 'ช่องนี้ใส่ปุ๋ยแล้ว'; act.soft = true; } else if (!r.fz && !r.bag.fert) { fail = 'ในตะกร้าไม่มีปุ๋ย ไปหยิบจากที่เก็บก่อน'; act.soft = true; }
        else { if (r.fz) r.fz--; else { if (!--r.bag.fert) delete r.bag.fert; r.fz = FERT_USE - 1; } cell.f = 1; ev = 'fert'; } break;
      case 'deliver': {
        const h = DEVICES[r.id].home, ch = this.storeAt(r.x, r.y), via = ch ? this.bld(...this.root(...ch)).k : 'home';
        if (!ch && (r.x !== h[0] || r.y !== h[1])) fail = this.s.features.build ? 'ต้องอยู่ที่แท่นข้างลัง หรือติดกับที่เก็บของ' : 'ต้องกลับแท่นชาร์จก่อนส่งของ';
        else if (!this.bagCount(r)) { fail = 'ตะกร้าว่าง'; act.soft = true; }
        else { const bag = r.bag; r.bag = {}; for (const k in bag) { this.addStock(k, bag[k]); this.count('deliver', { ...at, item: k, n: bag[k], via }, r); } this.emit('fx', { ...at, ev: 'deliver', bag, at: ch }); } break;
      }
      case 'spray': if (!fail) { for (const [, , c] of this.zoneCells(b.z)) if (c.t) { c.wet = WET + 4; this.clearPest(c); } ev = 'spray'; at.z = b.z; if (act.dry) this.count('spraydry', at, r); } break;
      case 'pumpon': if (!fail) { this.setPump(true); ev = 'pump'; } break;
      case 'pumpoff': this.setPump(false); break;
      case 'dripon': if (!fail) { for (const c of this.dripCells()) if (c.t) { c.wet = WET + 4; this.clearPest(c); } ev = 'dripon'; } break;
      case 'cook': if (!fail) { const m = this.machOf(r.id); m.out[act.dish] = (m.out[act.dish] || 0) + 1; this.s.seen[act.dish] = 1; this.madeN(act.dish); ev = 'cook'; at.item = act.dish; } break;
      case 'feed':
        if (fail) break; if (this.s.coop.feed > 0) { fail = 'รางยังไม่ว่าง'; act.soft = true; }
        else { const [c, no] = this.feedFrom(r.id, b.crop); if (no) { fail = no; act.soft = true; } else { this.s.coop.feed = FEEDS[c].eggs; this.s.coop.fast = FEEDS[c].fast; ev = 'feed'; } } break;
      case 'collect': { if (fail) break; const k = this.s.coop; if (!k.eggs && !k.man) { fail = 'ยังไม่มีไข่'; act.soft = true; break; } const [e, d] = this.sweepNest(r.id); if (e) { at.n = e; ev = 'collect'; } else if (!d) { fail = 'ถาดเต็มแล้ว รอหุ่นมารับไปเก็บ'; act.soft = true; } break; }
      case 'take': case 'load': case 'unload': { const [no, soft, d] = op === 'take' ? this.doTake(r, b) : op === 'load' ? this.doLoad(r, b) : this.doUnload(r, b); if (no) { fail = no; act.soft = !!soft; } else { ev = op; Object.assign(at, d); } break; }
      case 'nope': fail = act.msg; act.soft = true; break;
      case 'goto': fail = this.spots[b.m] ? `หาทางไป${BUILDS[b.m].name}ไม่เจอ` : `ยังไม่ได้ตั้ง${BUILDS[b.m].name}`; break;
      case 'charge': if (!this.plugAt(r.id, r.x, r.y)) fail = this.bld(r.x, r.y)?.k === 'charger' ? 'แท่นชาร์จนี้ยังไม่ได้ต่อไฟ' : 'ต้องอยู่บนแท่นจอดหรือแท่นชาร์จ'; break;
      case 'charged': ev = 'charge'; break;
      case 'plug': fail = 'หาทางไปแท่นชาร์จไม่เจอ'; break;
      case 'haul': fail = 'หาทางไปที่เก็บของไม่เจอ'; break;
      case 'seek': if (!fail) ev = 'seek'; break;
      case 'call': ev = 'call'; break;
    }
    if (fail && r.type === 'mach') r.msg = fail;   // เครื่องรอของเป็นเรื่องปกติ บอกไว้บนกระดานพอ
    else if (fail) { r.bad++; r.msg = fail; this.emit('fail', { ...at, op, msg: fail, soft: !!act.soft }); }
    else { r.ok++; if (op === 'fwd' || op === 'back') { this.stat('steps', 1); const b = this.bld(r.x, r.y); if (b?.k === 'turn' && r.type !== 'drone') r.dir = b.r || 0; } if (['fwd', 'back', 'home', 'fly', 'seek'].includes(op)) this.visit(r.x, r.y); }
    if (ev) { this.count(ev, at, r); this.emit('fx', { ...at, ev }); }
  }

  // ---------- เวลาเดิน ----------
  tick(dt) {
    const s = this.s;
    s.time += dt; if (s.time >= DAY) { s.time -= DAY; s.day++; this.emit('day'); }
    if ((this._rt = (this._rt || 0) + dt) >= 3) { this._rt = 0; this.rotTick(); }
    if (s.features.rain) {
      if (s.rain > 0) { s.rain -= dt; if (s.rain <= 0) { s.rain = 0; s.nextRain = 150 + Math.random() * 180; this.emit('rain', { on: false }); } }
      else if ((s.nextRain -= dt) <= 0 && !this.evNow?.('snow')) { s.rain = 35 + Math.random() * 20; this.emit('rain', { on: true }); }
    }
    const ax = this.aux, dry = this.evNow?.('drought'); for (const [x, y, c] of this.field()) {
      if (!c.t) continue; if (c.t && ax.wet[c.i] && c.wet < 2) c.wet = 3;
      if (s.rain > 0 && c.t && !(c.b && this.covered(x, y))) c.wet = WET;
      if (c.c && c.g >= 1 && s.features.waste) { const o = c.o || 0; c.o = o + dt / (c.f ? FERT_KEEP : 1); if (o < KEEP && c.o >= KEEP) this.emit('spoil', { x, y, item: c.c }); }
      // ผักหยุดโต: นับเวลาไว้ ทิ้งนานเกินไปต้นตาย (เริ่มนับเมื่อไร่มีเรื่องผักเสียแล้ว ช่วงสอนเล่นแรกๆ ไม่ตาย)
      if (c.c && c.g < 1 && s.features.waste) { const grows = c.wet > 0 && !c.pz && this.growsAt(c, x, y); c.st = grows ? Math.max(0, (c.st || 0) - dt) : (c.st || 0) + dt; if (c.st >= STALL) { const k = c.c; c.c = null; c.g = 0; c.st = 0; c.pz = 0; c.dead = k; c.t = 0; this.emit('wilt', { x, y, item: k }); continue; } }
      if (c.wet > 0) {
        if (c.c && c.g < 1 && !c.pz && this.growsAt(c, x, y)) { const g = c.g; c.g = Math.min(1, c.g + dt / CROPS[c.c].grow * (ax.grow[c.i] ? 1.5 : 1) * (ax.bee[c.i] ? 1.25 : 1)); if (c.g >= 1 && g < 1) this.emit('ripe', { x, y, item: c.c }); }
        c.wet -= dt * (dry ? DROUGHT_DRY : 1);
      }
    }
    this.tickPump(dt); this.tickJar(dt);
    if (s.devs.kuk && this.spots.coop) {
      const k = s.coop;
      if (k.feed > 0 && k.eggs < 8) { k.t += dt; const per = 7 / (1 + .4 * (s.up.hens || 0)) / (k.fast || 1); if (k.t >= per) { k.t = 0; k.feed--; k.eggs++; k.man = Math.min(12, (k.man || 0) + 1); this.emit('laid'); } }
    }
    for (const k in s.mk) if ((s.mk[k] *= Math.exp(-dt / BACK)) < .1) delete s.mk[k];
    if (s.features.orders) { if (s.orders.length < 3 && (s.orderT -= dt) <= 0) { s.orders.push(this.makeOrder()); s.orderT = 14; this.emit('orders'); } }
    for (const c of this.grow || (this.grow = s.cells.filter((q) => q.b?.k === 'sapling' || BUILDS[q.b?.k]?.fruit))) { const f = BUILDS[c.b?.k]?.fruit; if ((c.b?.k === 'sapling' || f) && (c.b.t = (c.b.t || 0) + dt) > (f ? FRUIT.grow : DAY)) { c.b = f ? { k: 'ftree', f, n: FRUIT.life, fr: 0, t: 0 } : { k: 'tree', r: c.b.r, w: 1 }; this.grow = null; this._ft = null; this.emit('built', { k: c.b.k, quiet: true }); break; } }
    this.tickFruit(dt);
    this.tickWater(dt); this.tickPower(dt); this.tickMake(dt); this.tickBelt(dt); this.tickFeats(dt); if ((this.qT = (this.qT || 0) + dt) > 1) { this.qT = 0; if (s.quest.phase === 'active' && this.goals().some((g) => ['src', 'link'].includes(g.t))) { this.goals().forEach((g, i) => { if (g.t === 'src' && this.kindsOn() >= g.n) s.quest.prog[i] = g.n; }); this.emit('progress', {}); this.checkQuest(); } }
    this.tickEg(dt);
    for (const id in this.rt) this.tickDev(this.rt[id], dt);
  }
  tickDev(r, dt) {
    let guard = 0;
    while (r.gen && dt > 1e-9) {
      if (r.act) {
        const need = r.act.dur - r.act.t;
        if (dt < need) { r.act.t += dt; return; }
        dt -= need; const a = r.act; this.finish(r, a);
        continue;
      }
      const n = r.pend ? { value: r.pend } : r.gen.next(); r.pend = null;
      if (n.done) { r.gen = null; r.cur = null; this.s.devs[r.id].on = false; if (r.type !== 'mach') this.count('run', { id: r.id }, r); this.emit('done', { id: r.id, ok: r.ok, bad: r.bad }); return; }
      if (n.value.zero) { if (++guard > 60) { this.begin(r, { op: 'idle', b: n.value.b, dur: .05 }); guard = 0; } continue; }
      if (this.wait4(r, n.value)) { r.pend = n.value; this.begin(r, { op: 'idle', b: n.value.b, dur: .15 }); continue; }
      this.begin(r, n.value);
    }
  }

  // ---------- ของและเงิน ----------
  coins(n) { this.s.coins += n; if (n > 0) this.s.earned += n; this.emit('coins', { n }); }
  // ล้นที่เก็บเมื่อไร ส่วนเกินขายส่งให้ป้าแจ่มครึ่งราคา งานที่ทำซ้ำอยู่จะได้ไม่ค้าง
  addStock(k, n) { const fr = n > 0 && SHELF[k] && this.rotOn; if (fr) this.lots(k); if (n > 0) { const ov = Math.max(0, n - this.room(k)); if (ov) { n -= ov; const v = Math.floor(this.trade(k, ov) / 2); if (v) this.coins(v); this.emit('over', { item: k, n: ov, v }); } } this.s.stock[k] = (this.s.stock[k] || 0) + n; if (fr) this.lots(k); this.s.seen[k] = 1; this.emit('stock', { item: k, n }); if (!this.hold) this.recheck(); }
  // ราคาตลาด: ขายชนิดเดียวกันมากๆ ราคาตก พักไว้ก็ฟื้น ใบสั่งบนกระดานไม่กระทบ
  priceAt(k, g) { const e = this.s.eg, v = e?.ev?.cur, up = (1 + (e ? e.rank * RANK_PRICE : 0)) * (v?.k === 'boom' && v.items?.includes(k) ? 2 : 1) * (e?.sea && (CROPS[k] || FRUITS[k]) && !this.inSeason(k) ? OFF_PRICE : 1); return Math.max(1, Math.round(ITEMS[k].sell * up * Math.max(MIN_PRICE, 1 / (1 + g / soak(k))))); }
  price(k) { return this.priceAt(k, this.s.mk[k] || 0); }
  quote(k, n) { let v = 0; const g = this.s.mk[k] || 0; for (let i = 0; i < n; i++) v += this.priceAt(k, g + i); return v; }
  trade(k, n) { const v = this.quote(k, n); this.s.mk[k] = Math.min((this.s.mk[k] || 0) + n, soak(k) * (1 / MIN_PRICE - 1) * 1.3); return v; }
  sell(k, n) {
    n = Math.min(n, this.s.stock[k] || 0); if (n <= 0) return 0;
    this.addStock(k, -n); const v = this.trade(k, n); this.coins(v); const so = (this.s.sold ||= {}); so[k] = (so[k] || 0) + n; this.count('sell', { item: k, n }); return v;
  }
  buy(id) {
    const it = SHOP.find((x) => x.id === id), lv = this.s.up[id] || 0, cost = it.cost[lv];
    if (cost == null || this.s.coins < cost || this.shopNeed(it, lv)) return false;
    this.s.coins -= cost; this.s.up[id] = lv + 1; this.emit('coins', { n: -cost }); this.emit('upgrade', { id }); return true;
  }

  // ---------- ขุด ถม และน้ำ ----------
  noDig(x, y) { if (!this.inside(x, y)) return 'สุดขอบดาวแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; const i = cellAt(x, y), c = this.s.cells[i]; if (this.solid.has(i) || isDock(x, y)) return 'ขุดตรงนี้ไม่ได้'; if (c.b) return `มี${this.bname(x, y)}อยู่`; if (c.up) return 'มีท่อฝังอยู่ข้างใต้'; if (c.c) return 'มีต้นไม้ปลูกอยู่'; if (this.lv[i] <= LMIN) return `ขุดลึกสุด ${-LMIN} ชั้นแล้ว`; if (this.room('soil') < 1) return 'ที่เก็บดินเต็มแล้ว เอาไปถม ขาย หรือสร้างโรงเก็บวัสดุ'; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; return this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null; }
  noFill(x, y) { if (!this.inside(x, y)) return 'สุดขอบดาวแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; const i = cellAt(x, y), c = this.s.cells[i]; if (this.solid.has(i) || isDock(x, y)) return 'ถมตรงนี้ไม่ได้'; if (c.b) return `มี${this.bname(x, y)}อยู่`; if (c.c) return 'มีต้นไม้ปลูกอยู่'; if (x === X0 && isRiver(x, y)) return 'ต้นน้ำไหลแรง ถมไม่อยู่'; if (this.lv[i] >= LMAX) return 'สูงสุดแล้ว'; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; if ((this.s.stock.soil || 0) < 1) return 'ไม่มีดิน ต้องขุดมาก่อน'; return this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null; }
  find4(x, y) { return FINDS.some((f) => f.x === x && f.y === y && !this.s.found.includes(f.id)); }
  botAt(x, y) { for (const id in this.rt) { const r = this.rt[id]; if (r.type === 'bot' && ((r.x === x && r.y === y) || (r.act && r.act.tx === x && r.act.ty === y))) return true; } return false; }
  // ขุดหรือถมด้วยมือ ดินเป็นตัวคุม: ขุดได้หนึ่ง ถมใช้หนึ่ง
  noTool(k, x, y) { const T = TOOLS[k]; if (T.on) { if (!this.inside(x, y)) return 'สุดขอบดาวแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; const b = this.bld(x, y)?.k; return T.on.includes(b) ? null : b === 'sapling' ? 'กล้าไม้ยังไม่โต' : b === 'rock' ? 'หินต้องใช้ค้อน' : T.on.includes('rock') && BUILDS[b]?.wild ? `${BUILDS[b].name}ต้องใช้ขวาน` : `ตรงนี้ไม่มีอะไรให้${k === 't:axe' ? 'ตัด' : 'ทุบ'}`; } return (T.d < 0 ? this.noDig(x, y) : this.noFill(x, y)) || (this.s.coins < T.cost ? 'เหรียญไม่พอ' : null); }
  tool(k, x, y) { const no = this.s.builds.includes(k) ? this.noTool(k, x, y) : 'ยังไม่ปลดล็อค'; if (no) { this.emit('warn', { msg: no }); return false; } return this.byHand(k, x, y); }
  byHand(k, x, y) { if (TOOLS[k].on) { this.emit('fx', { ev: this.fell(x, y), x, y }); return true; } this.coins(-TOOLS[k].cost); this.shape(x, y, TOOLS[k].d); const ev = TOOLS[k].d < 0 ? 'dig' : 'fill'; this.count(ev, { x, y }); this.emit('fx', { ev, x, y }); return true; }
  // เอาของเดิมในที่ดินออกหนึ่งขั้น คืนชื่อเอฟเฟกต์ ต้นไม้เหลือตอ อย่างอื่นกลับเป็นพื้นโล่ง
  fell(x, y) { const c = this.cell(x, y), k = c.b.k; c.b = k === 'tree' || k === 'snag' ? { k: 'stump', r: c.b.r || 0, w: 1 } : null; c.t = 0; this._spots = this._aux = null; this._ft = null; const [m, n] = { tree: ['wood', 3], snag: ['wood', 2], stump: ['wood', 1], rock: ['stone', 3] }[k] || []; if (m) this.addStock(m, n); if (c.b) this.emit('built', { k: 'stump', x, y, quiet: true }); else this.emit('razed', { k, x, y }); return { tree: 'chop', snag: 'chop', stump: 'grub', rock: 'smash' }[k] || 'chop'; }
  // เปลี่ยนระดับหนึ่งช่อง: ขุดได้ดิน ถมใช้ดิน
  shape(x, y, d) {
    const i = cellAt(x, y), c = this.s.cells[i]; this.lv[i] += d; c.f = 0; c.t = 0; c.wet = 0; if (this.fl[i]) { this.fl[i] = 0; this.flood = this.flood.filter((k) => k !== i); } if (this.lv[i] >= 0) this.wt[i] = 0;   // ถมทีละชั้น น้ำยังอยู่จนกว่าจะเต็มเสมอพื้น
   
    this.addStock('soil', d > 0 ? -1 : 1); this.land = null; this._aux = null; this.emit('land', { x, y, d }); const was = this.blocked; this.flow(); if (this.blocked !== was) this.emit('river', { blocked: this.blocked });
  }
  // ถมช่องนี้แล้วแม่น้ำจะไม่มีทางไปไหม (ลองดูก่อน ไม่แก้ของจริง) บ่อที่ไม่ติดต้นน้ำถมได้เสมอ
  wouldBlock(x, y) { const i = cellAt(x, y); if (this.blocked || this.lv[i] !== -1 || !this.wt[i] || !(this.src[i] >= 0)) return false; const { src, head, wq } = this; this.wt[i] = 0; this.flow(); const no = this.blocked; this.wt[i] = 1; Object.assign(this, { src, head, wq, blocked: false }); return no; }
  // แม่น้ำจากต้นน้ำ (ขอบซ้าย) ยังไหลออกขอบดาวด้านไหนได้บ้างไหม
  flow() {
    const N = GW * GH, d = this.src = new Int16Array(N).fill(-1), q = []; for (const y of [riverRow(X0), riverRow(X0) + 1]) { const i = cellAt(X0, y); if (this.wt[i]) { d[i] = 0; q.push([X0, y]); } } let open = false, far = null;
    for (let h = 0; h < q.length; h++) { const [x, y] = q[h], D = d[cellAt(x, y)]; far = q[h]; if (!(x === X0 && isRiver(x, y)) && (x === X0 || x === X1 || y === Y0 || y === Y1)) open = true; for (const [a, b] of NB) { const X = x + a, Y = y + b; if (!this.inside(X, Y)) continue; const i = cellAt(X, Y); if (this.wt[i] && d[i] < 0) { d[i] = D + 1; q.push([X, Y]); } } }
    this.blocked = !open; this.head = far || [X0, riverRow(X0)]; this.wq = 1;   // wq: ยังมีน้ำที่ต้องไหลหรือแห้ง
  }
  // บึงเดิมมีตาน้ำของตัวเอง
  spring(x, y) { return isWater(x, y) && !isRiver(x, y); }
  tickWater(dt) {
    const s = this.s, raining = s.rain > 0; this.wAcc += dt; if (this.wAcc < .22) return; const T = this.wAcc; this.wAcc = 0; let ch = false;
    if (this.wq) {   // น้ำไหลลงหลุมที่ติดกัน และท้ายน้ำที่ขาดจากต้นน้ำค่อยๆ แห้ง
      const add = [], live = new Uint8Array(GW * GH), q = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = cellAt(x, y); if (this.wt[i] && (this.src[i] >= 0 || this.spring(x, y))) { live[i] = 1; q.push([x, y]); } }
      for (let h = 0; h < q.length; h++) for (const [a, b] of NB) { const X = q[h][0] + a, Y = q[h][1] + b; if (!this.inside(X, Y)) continue; const i = cellAt(X, Y); if (live[i]) continue; if (this.wt[i]) { live[i] = 1; q.push([X, Y]); } else if (this.lv[i] < 0) { live[i] = 1; add.push(i); } }
      for (const i of add) { this.wt[i] = 1; ch = true; }
      let dry = 0; if (!raining) for (let y = Y0; y <= Y1 && dry < 2; y++) for (let x = X0; x <= X1 && dry < 2; x++) { const i = cellAt(x, y); if (this.wt[i] && !live[i] && isRiver(x, y)) { this.wt[i] = 0; dry++; ch = true; } }
      if (ch) { const was = this.blocked; this.flow(); if (this.blocked !== was) this.emit('river', { blocked: this.blocked }); } else this.wq = 0;
    }
    if (raining) {
      if ((this.rainT = (this.rainT || 0) + T) > 7) for (let i = 0; i < this.lv.length; i++) if (this.lv[i] < 0 && !this.wt[i]) { this.wt[i] = 1; ch = true; this.wq = 1; }
    } else this.rainT = 0;
    // ต้นน้ำไหลมาไม่หยุด ทางออกตันแล้วน้ำจึงล้นเสมอ ไม่มีฝนล้นช้าและวงแคบ ฝนตกล้นเร็วและไกล
    const cap = raining ? 150 : 60; this.blkT = this.blocked ? (this.blkT || 0) + T : 0;
    if (this.blocked && (raining || this.blkT > 12)) { if (this.flood.length < cap) { if (!this.fq?.length) this.startFlood(); for (let n = 0; n < Math.max(1, Math.round(T * (raining ? 5 : 2))) && this.fq.length; n++) { const [x, y] = this.fq.shift(), i = cellAt(x, y); if (this.wt[i] || this.fl[i]) n -= .8; if (!this.wt[i] && this.lv[i] === 0 && !this.fl[i]) { this.fl[i] = 1; this.flood.push(i); ch = true; } this.spreadFlood(x, y); } } } else this.fq = null;
    if (this.flood.length && (!this.blocked || this.flood.length > cap)) { this.fq = null; for (let n = 0; n < Math.max(1, Math.round(T * (this.blocked ? 5 : 14))) && this.flood.length; n++) this.fl[this.flood.pop()] = 0; ch = true; if (!this.flood.length) this.emit('flood', { on: false }); }
    if (this.flood.length) for (const i of this.flood) { const c = s.cells[i]; if (c.c && (c.dr = (c.dr || 0) + T) > 14) { c.c = null; c.g = 0; c.dr = 0; s.lost = (s.lost || 0) + 1; this.emit('drown', { i }); } }
    if (ch) { this._aux = null; this.emit('water'); }
  }
  startFlood() { this.fseen = new Uint8Array(GW * GH); this.fq = []; const [x, y] = this.head, i = cellAt(x, y); this.fseen[i] = 1; this.spreadFlood(x, y); if (!this.flood.length) this.emit('flood', { on: true }); }
  spreadFlood(x, y) { for (const [a, b] of NB) { const X = x + a, Y = y + b; if (!this.inside(X, Y)) continue; const i = cellAt(X, Y); if (this.fseen[i] || this.lv[i] > 0) continue; this.fseen[i] = 1; this.fq.push([X, Y]); } }

  // ---------- สิ่งก่อสร้าง ----------
  // แผนที่ผลรอบตัวของสิ่งก่อสร้าง คำนวณใหม่เฉพาะตอนวางหรือรื้อ
  get aux() {
    if (this._aux) return this._aux; const n = this.s.cells.length, a = this._aux = { wet: new Uint8Array(n), grow: new Uint8Array(n), fert: new Uint8Array(n), nurse: new Uint8Array(n), bee: new Uint8Array(n) }; this.s.cells.forEach((c, i) => { c.i = i; });
    for (const [x, y, c] of this.field()) { const key = { drip: c.b?.lg && 'wet', lamp: 'grow', compost: 'fert', nursery: 'nurse', hive: 'bee' }[c.b?.k]; if (!key || (key === 'grow' && !(this.wired(x, y) && this.juice(x, y)))) continue; const r = BUILDS[c.b.k].r, [w, h] = this.size2(c.b.k, c.b.r); for (let j = -r; j < h + r; j++) for (let i = -r; i < w + r; i++) if (this.inField(x + i, y + j)) a[key][cellAt(x + i, y + j)] = 1; }
    // ดินที่ติดน้ำชุ่มเอง: ขุดคลองเข้าแปลงแล้วไม่ต้องรด
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (this.wt[cellAt(x, y)]) for (const [i, j] of NB) if (this.inField(x + i, y + j)) a.wet[cellAt(x + i, y + j)] = 1; return a;
  }
  canBuild(k, x, y, rot = 0, free = false) {
    const D = BUILDS[k], [w, h] = this.size2(k, rot); if (D.under) return this.noBury(x, y); if ((D.dev || D.one) && this.spots[k]) return `${D.name}วางอยู่แล้ว แตะที่ตัวมันเพื่อย้าย`; if (MACH[k] && !MACH[k].dev && Object.keys(this.s.devs).filter((id) => this.s.devs[id].k).length >= MAX_MACH) return `เครื่องผลิตในไร่ครบ ${MAX_MACH} เครื่องแล้ว`; if (k === 'pad' && !this.s.devs[PAD_BOTS[rot]]) return 'ยังไม่มีหุ่นตัวนี้ กด R เลือกตัวอื่น'; if (k === 'pad' && this.spots.pad?.some((p) => p[2] === rot)) return 'หุ่นตัวนี้มีแท่นแล้ว กด R เลือกตัวอื่น';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const no = this.canPut(k, x + i, y + j); if (no) return no; if (this.level(x + i, y + j) !== this.level(x, y)) return 'พื้นต้องเรียบเสมอกันทุกช่อง'; }
    if (k === 'coop') for (let i = 0; i < 2; i++) if (!this.owned(...[[x + i, y - 1], [x - 1, y + i], [x + i, y + 2], [x + 2, y + i]][rot % 4])) return 'ต้องมีที่ด้านหน้าเล้าหนึ่งแถวให้ไก่เดิน';
    if (!free && !this.byMat(k) && this.s.coins < D.cost) { const m = MATS.find((q) => D[q]); return m ? `ต้องมี${itemName(m)} ${D[m]} หรือ ${D.cost} เหรียญ` : 'เหรียญไม่พอ'; } return null;
  }
  canPut(k, x, y) {
    if (!this.inside(x, y)) return 'เลยขอบดาวไปแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา';
    if (BUILDS[k].water) { if (k === 'wheel' ? !this.stream(x, y) : this.level(x, y) >= 0) return k === 'wheel' ? 'กังหันน้ำต้องวางในแม่น้ำที่น้ำไหล' : 'สะพานต้องวางบนน้ำหรือหลุม'; } else if (!this.inField(x, y)) return this.level(x, y) < 0 ? 'เป็นน้ำหรือหลุม วางได้แค่สะพาน' : this.fixedName(x, y) ? `ตรงนี้เป็น${this.fixedName(x, y)}` : 'ลานจอดหุ่นต้องเว้นว่าง';
    const c = this.cell(x, y); if (c.b) return `มี${this.bname(x, y)}อยู่แล้ว`; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; if (c.c && !BUILDS[k].farm) return 'มีต้นไม้ปลูกอยู่'; if (k === 'pump' && !this.pumpSrc(x, y)) return 'ปั๊มต้องวางติดริมน้ำหรือบ่อน้ำ'; if ((k === 'sapling' || BUILDS[k].fruit) && !c.t) return 'ต้องพรวนดินช่องนี้ก่อนปลูกกล้าไม้'; return BUILDS[k].solid && this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null;
  }
  // วัสดุที่จะจ่ายแทนเหรียญ (null = ไม่มีหรือไม่พอ)
  byMat(k) { const D = BUILDS[k]; return MATS.find((m) => D?.[m] && (this.s.stock[m] || 0) >= D[m]) || null; }
  build(k, x, y, rot = 0) { const no = this.s.builds.includes(k) ? this.canBuild(k, x, y, rot) : 'ยังไม่ปลดล็อค'; if (no) { this.emit('warn', { msg: no }); return false; } if (BUILDS[k].under) return this.bury(x, y); const wd = this.byMat(k); if (wd) this.addStock(wd, -BUILDS[k][wd]); else this.coins(-BUILDS[k].cost); this.put(k, x, y, rot); if (wd) this.cell(x, y).b.p = wd; this.grow = null; if (MACH[k] && !MACH[k].dev) this.run(this.addMach(x, y)); if (BUILDS[k].dev) { if (this.s.devs[BUILDS[k].dev]) this.emit('moved', { id: BUILDS[k].dev }); else this.addDevice(BUILDS[k].dev); } this.emit('built', { k, x, y }); this.count('build', { item: k }); return true; }
  // รื้อของที่สร้างเองได้คืนเต็ม ส่วนของเดิมในที่ดินก็คือใช้ขวานหรือค้อน
  // รื้อแปลงผักกลับเป็นพื้นหญ้า ผักที่สุกแล้วเก็บเข้ายุ้งให้ ผักที่ยังไม่สุกหรือต้นตายทิ้งไป
  plotAt(x, y) { const c = this.inside(x, y) && !this.bld(x, y) && this.cell(x, y); return c && (c.t || c.c || c.dead) ? c : null; }
  razePlot(x, y) {
    const c = this.plotAt(x, y); if (!c || !this.owned(x, y)) return false; let got = null;
    if (c.c && c.g >= 1) { got = this.spoiled(c) ? 'rot' : c.c; if (this.room(got) > 0) { this.addStock(got, 1); this.s.seen[got] = 1; } else got = null; }
    Object.assign(c, { t: 0, wet: 0, c: null, g: 0, o: 0, f: 0, dead: null, st: 0, pz: 0 }); this._aux = null; this.land = null;
    this.emit('razed', { k: 'plot', x, y, got }); return true;
  }
  raze(x, y) { const o = this.root(x, y); if (!o) return this.unbury(x, y) || this.razePlot(x, y); [x, y] = o; if (!this.owned(x, y)) { this.emit('warn', { msg: 'ยังไม่ใช่ที่ดินของเรา' }); return false; } const c = this.cell(x, y); if (!c?.b) return false; const d = BUILDS[c.b.k]; if (d.fixed) { this.emit('warn', { msg: `${d.name}เป็นของประจำไร่ รื้อไม่ได้` }); return false; } if (d.wild) { this.emit('warn', { msg: c.b.k === 'rock' ? 'หินใหญ่ใช้ค้อนทุบนะ ได้เศษหินด้วย' : `${d.name}ใช้ขวานนะ ได้ไม้ด้วย` }); return false; } /* ปุ่มรื้อใช้กับของที่สร้างเองและแปลงผักเท่านั้น ของในธรรมชาติใช้ค้อนหรือขวาน */ const pm = c.b.p === 1 ? 'wood' : c.b.p, v = pm && d[pm] ? 0 : d.cost; if (pm && d[pm]) this.addStock(pm, d[pm]); const k = c.b.k, [w, h] = this.size2(k, c.b.r); if (MACH[k]) { this.emptyMach(k, x, y); if (c.b.id) this.dropMach(c.b.id); } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.cell(x + i, y + j).b = null; this._spots = null; this._aux = null; if (BUILDS[k].dev) { this.stop(BUILDS[k].dev); this.emit('moved', { id: BUILDS[k].dev }); } this.s.coins += v; this.emit('coins', { n: v }); this.emit('razed', { k, x, y }); return true; }
  // ย้ายหรือหันของที่วางแล้ว ฟรี ของในเครื่องและงานที่ทำค้างอยู่ไปด้วยกัน
  // ยกของออกชั่วคราวแล้วลองวางที่ใหม่ จะได้ขยับทับรอยเดิมของตัวเองได้
  lift(x, y, fn) { const b = this.cell(x, y).b, [w, h] = this.size2(b.k, b.r), L = [], K = [this._spots, this._aux, this.land]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.cell(x + i, y + j); L.push([c, c.b]); c.b = null; } this._spots = this._aux = null; const no = fn(b); if (no !== undefined) { for (const [c, q] of L) c.b = q; [this._spots, this._aux, this.land] = K; } return no; }
  canMove(x, y, nx, ny, r) {
    const b = this.bld(x, y), D = b && BUILDS[b.k]; if (!b || D.hide) return 'ไม่มีของให้ย้าย'; if (D.fixed) return `${D.name}อยู่ที่ขอบดาวให้รถขับเข้าออก ย้ายไม่ได้`; if (D.wild) return `${D.name}เป็นของเดิมในที่ดิน ย้ายไม่ได้ ใช้${b.k === 'rock' ? 'ค้อน' : 'ขวาน'}ในหมวดเครื่องมือเอาออกได้`; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา';
    if (['bridge', 'ramp'].includes(b.k) && this.botAt(x, y)) return `มีหุ่นอยู่บน${D.name} รอให้ผ่านไปก่อน`; return this.lift(x, y, () => this.canBuild(b.k, nx, ny, r, true));
  }
  move(x, y, nx, ny, r) {
    const o = this.root(x, y); if (!o) return false; [x, y] = o; const b = this.bld(x, y); r ??= b.r || 0; const no = this.canMove(x, y, nx, ny, r); if (no) { this.emit('warn', { msg: no }); return false; }
    this.lift(x, y, () => { this.put(b.k, nx, ny, r); b.r = r; if (nx !== x || ny !== y) { delete b.u; delete b.lg; } this.cell(nx, ny).b = b; }); if (b.id && this.rt[b.id]) Object.assign(this.rt[b.id], { x: nx, y: ny }); this._spots = this._aux = this.grow = null; if (BUILDS[b.k].dev) this.emit('moved', { id: BUILDS[b.k].dev }); this.emit('shifted', { k: b.k, x: nx, y: ny }); return true;
  }
  // ---------- ทีมหุ่น ----------
  bots() { return Object.keys(this.s.devs).filter((id) => DEVICES[id].type === 'bot'); }
  crew() { return this.bots().filter((id) => this.rt[id].gen).length; }
  // B-01 ได้ช่องเพิ่มของตัวเอง และขึ้นก่อนเมื่อปลดแล้ว
  get botLimit() { return BOT_LIMIT[this.s.stage] + (DEVICES.bee && this.devOpen('bee') ? 1 : 0); }
  nextBot() { const L = NEW_BOTS.filter(([id]) => !this.s.devs[id] && this.devOpen(id)); return L.find(([id]) => DEVICES[id]?.after) || L[0] || null; }
  buyBot() { const n = this.nextBot(); if (!n || !this.s.features.crew || this.bots().length >= this.botLimit || this.s.coins < n[1]) return null; this.coins(-n[1]); this.addDevice(n[0]); return n[0]; }
  // หุ่นสองตัวจะเข้าช่องเดียวกัน ตัวหลังหยุดรอ ถ้ารอนานเกิน (ติดกันเป็นงูกินหาง) จึงยอมเบียดผ่าน
  wait4(r, a) {
    if (r.type !== 'bot' || (a.op !== 'fwd' && a.op !== 'back')) return false; const k = a.op === 'fwd' ? 1 : -1, x = r.x + DX[r.dir] * k, y = r.y + DY[r.dir] * k; let busy = false;
    for (const id in this.rt) { const o = this.rt[id]; if (o === r || o.type !== 'bot' || !o.gen) continue; if ((o.act?.tx ?? o.x) === x && (o.act?.ty ?? o.y) === y) busy = true; }
    if (!busy || (r.held = (r.held || 0) + 1) > 14) { r.held = 0; return false; } return true;
  }

  // ---------- อู่แต่งเครื่อง ----------
  fit(id) { return { ...DEFAULT_FIT[id], ...this.s.fit[id] }; }
  fx(id) { const k = JSON.stringify(this.s.fit[id] || 0), c = (this._fx ||= {}); if (c[id]?.k !== k) { const v = fitFx(this.fit(id)), d = DEVICES[id]?.fx; if (d) for (const q in d) v[q] = (v[q] || 0) + d[q]; c[id] = { k, v }; } return c[id].v; }
  // นับของที่ผลิตได้จริง (เก็บเกี่ยว ทำอาหาร เครื่องจักร ไข่) ใช้กับสมุดสะสม
  madeN(k, n = 1) { const m = (this.s.made ||= {}); m[k] = (m[k] || 0) + n; }
  stat(k, n) { this.s.stats[k] = (this.s.stats[k] || 0) + n; }
  // มีของในร้านแล้วหรือยัง
  open(p) { if (p.after) return this.partOpen(p); return p.from != null ? this.s.quest.i >= p.from : !!p.again && this.s.parts.includes(p.id); }
  // อะไหล่นับเป็นชิ้น: ที่ซื้อหรือได้มา + ที่ติดมากับหุ่นแต่ละตัว ลบด้วยที่มีเครื่องใส่อยู่
  // สีเป็นของใช้แล้วหมด: กระป๋องหนึ่งทาได้ครั้งเดียว ทาแล้วติดถาวร ทาสีอื่นทับสีเก่าก็หายไป
  paint(pid) { return PART[pid]?.slot === 'paint' && !PART[pid].start; }
  wearers(pid) { const p = PART[pid]; return Object.keys(this.s.devs).filter((id) => DEFAULT_FIT[id] && this.fit(id)[p.slot] === p.key); }
  partsOwned(pid) { const p = PART[pid]; if (this.paint(pid)) return this.s.pc[pid] || 0; return p.start ? Infinity : (this.s.pc[pid] || 0) + Object.keys(this.s.devs).filter((id) => DEFAULT_FIT[id]?.[p.slot] === p.key).length; }
  partsFree(pid) { if (this.paint(pid)) return this.s.pc[pid] || 0; return PART[pid].start ? Infinity : Math.max(0, this.partsOwned(pid) - this.wearers(pid).length); }
  // อะไหล่ใหม่เข้าร้าน แจ้งครั้งเดียวต่อชิ้น
  scanParts(quiet) {
    if (!this.s.features.garage) return; const known = (this.s.known ||= {}), L = [];
    for (const p of PARTS) if (!known[p.id] && this.open(p) && !this.s.parts.includes(p.id)) { known[p.id] = 1; L.push(p.id); if (!this.s.newParts.includes(p.id)) this.s.newParts.push(p.id); }
    if (L.length) this.emit('parts', { ids: L, quiet });
  }
  gain(ids) { for (const p of ids || []) { this.s.pc[p] = (this.s.pc[p] || 0) + 1; if (!this.s.parts.includes(p)) this.s.parts.push(p); this.s.got = (this.s.got || 0) + 1; } }
  craft(pid) {
    const p = PART[pid]; if (!p || p.start || !this.open(p) || this.s.coins < partCost(p)) return false;
    this.coins(-partCost(p)); this.s.pc[pid] = (this.s.pc[pid] || 0) + 1; if (!this.s.parts.includes(pid)) this.s.parts.push(pid); this.s.newParts = this.s.newParts.filter((x) => x !== pid); this.emit('crafted', { id: pid }); return true;
  }
  equip(id, pid) {
    const p = PART[pid]; if (!p || !this.partsFree(pid) || !(p.slot in DEFAULT_FIT[id]) || this.fit(id)[p.slot] === p.key) return false;
    if (this.paint(pid)) this.s.pc[pid]--; (this.s.fit[id] ||= {})[p.slot] = p.key; this.emit('fit', { id, slot: p.slot }); this.count('equip', { id, item: p.slot }); return true;
  }

  // ---------- เควส ----------
  get quest() { return QUESTS[this.s.quest.i] || null; }
  goals() { return this.quest?.goals || []; }
  goalDone(g, i) {
    if (g.t === 'have') return (this.s.stock[g.item] || 0) >= g.n;
    if (g.t === 'own') return this.s.own.includes(g.at);
    if (g.ev === 'find' && this.s.found.includes(g.item)) return true;   // เก็บไปก่อนเควสจะขอก็นับ
    if (g.t === 'link') return this.linked(g);
    if (g.t === 'src') return (this.s.quest.prog[i] || 0) >= g.n;
    if (g.t === 'crew') return this.crew() >= g.n;
    if (g.t === 'visit') return (this.s.quest.prog[i] || []).length >= g.at.length;
    return (this.s.quest.prog[i] || 0) >= g.n;
  }
  goalNow(g, i) {
    if (g.t === 'have') return [Math.min(g.n, this.s.stock[g.item] || 0), g.n];
    if (g.t === 'own') return [this.s.own.includes(g.at) ? 1 : 0, 1];
    if (g.ev === 'find' && this.s.found.includes(g.item)) return [g.n, g.n];
    if (g.t === 'link') return [this.linked(g) ? 1 : 0, 1];
    if (g.t === 'src') return [Math.min(g.n, Math.max(this.s.quest.prog[i] || 0, this.kindsOn())), g.n];
    if (g.t === 'crew') return [Math.min(g.n, this.crew()), g.n];
    if (g.t === 'visit') return [(this.s.quest.prog[i] || []).length, g.at.length];
    return [Math.min(g.n, this.s.quest.prog[i] || 0), g.n];
  }
  linked(g) { if (g.at === 'pump') return this.waterNet.pumps.some((p) => this.pumpSrc(...p)); return (this.spots[g.at] || []).some(([x, y]) => (g.at === 'solar' ? this.netAt(x, y)?.main : this.wired(x, y))); }
  startQuest() {   // เรียกหลังบทสนทนาเปิดเควสจบ
    const q = this.quest; if (!q) return;
    const s = this.s, u = q.unlock || {};
    const add = (key, arr) => { for (const k of arr || []) if (!s[key].includes(k)) s[key].push(k); };
    s.fresh = [...(u.blocks || [])];
    add('blocks', u.blocks); add('conds', u.conds); add('crops', u.crops); add('dishes', u.dishes); add('builds', u.builds); this.gain(u.parts);
    for (const d of u.devs || []) if (DEV_AT[d]) add('builds', [DEV_AT[d]]); else this.addDevice(d);
    for (const f of u.features || []) { if (f === 'power' && !s.features.power) this.prewire(); s.features[f] = true; } if (q.rain) { s.rain = q.rain; this.emit('rain', { on: true }); }
    s.quest.phase = 'active'; s.quest.step = 0;
    s.quest.prog = q.goals.map((g) => (g.t === 'visit' ? [] : 0));
    this.emit('quest', { phase: 'active' }); this.emit('unlock', u); this.scanParts(true); this.checkQuest();
  }
  checkQuest() {
    const q = this.s.quest; if (q.phase !== 'active') return;
    if (this.goals().every((g, i) => this.goalDone(g, i))) { q.phase = 'ready'; this.emit('quest', { phase: 'ready' }); }
  }
  // ของในลังลดลงหลังเควสพร้อมส่ง (เช่นเผลอขาย) ต้องย้อนกลับเป็นยังไม่ครบ
  recheck() {
    const q = this.s.quest;
    if (q.phase === 'ready' && !this.goals().every((g, i) => this.goalDone(g, i))) { q.phase = 'active'; this.emit('quest', { phase: 'active' }); }
    else this.checkQuest();
  }
  claimQuest() {
    const q = this.quest; this.recheck(); if (!q || this.s.quest.phase !== 'ready') return null;
    this.hold = true;
    for (const g of q.goals) if (g.t === 'have' && g.take !== false) this.addStock(g.item, -g.n);
    this.hold = false;
    const r = q.reward || {};
    if (r.coins) this.coins(r.coins); this.gain(r.parts);
    if (r.stage != null && r.stage > this.s.stage) { this.s.stage = r.stage; this.emit('expand', { stage: r.stage }); }
    this.s.quest = { i: this.s.quest.i + 1, phase: 'intro', prog: [], step: 0 };
    this.emit('quest', { phase: 'claimed' }); this.scanParts();
    return r;
  }
  count(ev, d, r) {
    const q = this.s.quest; this.emit('count', { ev, ...d }); const sk = { till: 'till', harvest: 'harvest', deliver: 'deliver', order: 'orders' }[ev]; if (sk) this.stat(sk, d.n || 1);
    if (q.phase !== 'active') return;
    this.goals().forEach((g, i) => {
      if (g.t !== 'ev' || g.ev !== ev || (g.item && g.item !== d.item) || (g.via && ![].concat(g.via).includes(d.via)) || (g.dev && g.dev !== d.id)) return;
      if (g.need && !(r && g.need.every((o) => r.ops.has(o)))) return;
      if (g.max && !(r && r.blocks <= g.max)) { this.emit('overmax', { max: g.max, n: r?.blocks }); return; }
      if (q.prog[i] < g.n) { q.prog[i] = Math.min(g.n, q.prog[i] + (d.n || 1)); this.emit('progress', { i }); }
    });
    this.checkQuest();
  }
  visit(x, y) {
    if (this.eg?.drops.length) this.pickDrop(x, y);
    const f = FINDS.find((q) => q.x === x && q.y === y && !this.s.found.includes(q.id));
    if (f) { this.s.found.push(f.id); this.coins(f.coins); if (f.part) this.gain([f.part]); this.emit('found', { f }); this.count('find', { item: f.id }); }
    const q = this.s.quest; if (q.phase !== 'active') return;
    this.goals().forEach((g, i) => {
      if (g.t !== 'visit') return;
      const k = g.at.findIndex((p) => p[0] === x && p[1] === y);
      if (k >= 0 && !q.prog[i].includes(k)) { q.prog[i].push(k); this.emit('progress', { i }); this.emit('fx', { ev: 'pickup', x, y }); }
    });
    this.checkQuest();
  }

  // ---------- งานรับจ้าง ----------
  makeOrder() {
    const s = this.s, pool = [...s.crops, ...s.dishes]; if (s.devs.kuk) pool.push('egg'); pool.push(...this.madeSeen().filter((k) => Object.keys(MACH).some((m) => s.builds.includes(m) && MACH[m].rec.some((r) => r.out === k))));
    const busy = new Set(s.orders.flatMap((o) => Object.keys(o.items))); for (let i = pool.length - 1; i >= 0 && pool.length > 2; i--) if (busy.has(pool[i])) pool.splice(i, 1);   // งานบนกระดานไม่ขอของซ้ำกัน
    const tier = pool.slice(-6), items = {}, kinds = Math.random() < .55 ? 1 : 2; let val = 0;
    for (let i = 0; i < kinds; i++) {
      const k = (Math.random() < .6 ? tier : pool)[Math.floor(Math.random() * (Math.random() < .6 ? tier : pool).length)] || pool[0];
      const n = DISHES[k] || PRODS[k] ? 1 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * (5 + s.stage * 2));
      if (!items[k]) { items[k] = n; val += n * ITEMS[k].sell; }
    }
    return { id: Math.random().toString(36).slice(2, 8), npc: ORDER_NPCS[Math.floor(Math.random() * ORDER_NPCS.length)], items, coins: Math.round(val * 1.5 / 5) * 5 + 5, line: Math.floor(Math.random() * 6) };
  }
  canOrder(o) { return Object.keys(o.items).every((k) => (this.s.stock[k] || 0) >= o.items[k]); }
  doOrder(id) {
    const i = this.s.orders.findIndex((o) => o.id === id), o = this.s.orders[i];
    if (!o || !this.canOrder(o)) return false;
    for (const k in o.items) this.addStock(k, -o.items[k]);
    this.s.orders.splice(i, 1); this.s.orderT = 8; this.s.ordersDone++; this.coins(o.coins); if (this.eg) this.addRep(2);
    this.count('order', {}); this.emit('orders', { done: o }); return true;
  }
  skipOrder(id) { this.s.orders = this.s.orders.filter((o) => o.id !== id); this.s.orderT = 6; this.emit('orders'); }

  // ---------- เส้นทางล่วงหน้าที่โชว์บนพื้น ----------
  trace(id, limit = 260) {
    const d = DEVICES[id]; const air = d.type === 'drone'; if (d.type !== 'bot' && !air) return [];
    const p = this.prog(id), H = this.home(id), r = { x: H[0], y: H[1], dir: 0 }, out = [[r.x, r.y, 0]];
    const ctx = { walkHome: function* () { return false; }, full: () => true, pos: () => [0, 0, 0], draw: () => null, back: () => [], haul: () => null, plug: () => null, goto: () => null, whyNot: () => null, empty: () => false, busy: () => false, start: () => null, topped: () => true, plugged: () => true, fn: p.fn, cond: (c) => { if (c?.k !== 'blocked') return c?.k === 'bagfull' ? !c.not === false : !!c?.not; const v = !!this.block(id, r.x, r.y, r.x + DX[r.dir], r.y + DY[r.dir]); return c.not ? !v : v; } };
    let n = 0;
    for (const a of exec(p.main, ctx)) {
      if (++n > limit || (air && ['seek', 'haul', 'plug', 'goto'].includes(a.op))) break;   // หลังบินไปหาเอง เดาทางต่อไม่ได้
      if (a.op === 'left') r.dir = (r.dir + 3) % 4; else if (a.op === 'right') r.dir = (r.dir + 1) % 4;
      else if (a.op === 'home') { r.x = H[0]; r.y = H[1]; r.dir = 0; out.push([r.x, r.y, -1]); }
      else if (a.op === 'fwd' || a.op === 'back') {
        const k = a.op === 'fwd' ? 1 : -1, x = r.x + DX[r.dir] * k, y = r.y + DY[r.dir] * k;
        if (!this.block(id, r.x, r.y, x, y)) { r.x = x; r.y = y; const b = this.bld(x, y); if (b?.k === 'turn' && !air) r.dir = b.r || 0; out.push([x, y, r.dir]); }
      }
    }
    return out;
  }
  save() { this.s.isl = {}; for (const t of this.grid.nets) if (!t.main && t.e > 0) this.s.isl[t.key] = t.e; this.s.lv = String.fromCharCode(...Array.from(this.lv, (v) => v + 50)); this.s.wt = this.wt.join(''); return JSON.stringify(this.s); }
}
Object.defineProperties(Sim.prototype, Object.getOwnPropertyDescriptors(power)); Object.assign(Sim.prototype, make); Object.defineProperties(Sim.prototype, Object.getOwnPropertyDescriptors(endgame));
Object.defineProperties(Sim.prototype, Object.getOwnPropertyDescriptors(after));
