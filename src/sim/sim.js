// สมองของเกม: สถานะฟาร์ม อุปกรณ์ เวลา เศรษฐกิจ เควส — ไม่รู้จักภาพหรือ DOM เลย จึงทดสอบเดี่ยวๆ ได้
import { clean, FARM, BOT_LEN, FARM_LEN } from '../data/names.js';
import { CROPS, DISHES, PRODS, FEEDS, ITEMS, STAGES, MAXW, MAXH, ZONES, SHOP, itemName, kindOf, BASE_CAP } from '../data/items.js';
import { DEVICES, countBlocks, cloneBlocks, walk } from '../data/blocks.js';
import { QUESTS, ORDER_NPCS } from '../data/quests.js';
import { PARTS, PART, DEFAULT_FIT, fitFx } from '../data/parts.js';
import { X0, Y0, X1, Y1, GW, GH, cellAt, START, OLD_HOME, PLOTS, PLOT, HOME, plotAt, FINDS, isDock, isWater, isRiver, riverRow, levelOf, LMIN, LMAX, onPlanet, wilds } from '../data/terrain.js';
import { BUILDS, BOT_LIMIT, NEW_BOTS, TOOLS, PAD_BOTS } from '../data/builds.js';
import { exec } from './interpreter.js';
import { power } from './power.js';
import { make } from './factory.js';
import { MACH } from '../data/factory.js';

export const DAY = 300, WET = 24;
const DX = [0, 1, 0, -1], DY = [1, 0, -1, 0];
const DUR = { fwd: .42, back: .46, left: .28, right: .28, till: .5, plant: .4, water: .45, harvest: .42, deliver: .55, home: 1, spray: 1.5, cook: 4, feed: .7, collect: .7, seek: .4, wait: 1, chop: 1.1, dig: .8, fill: .7, take: .55, load: .6, unload: .6 };
const NB = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const solidMap = (L) => { const m = new Map(); for (const [x, y, w, h, n] of L) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.set(cellAt(x + i, y + j), n); return m; };
const DEV_AT = { foi: 'tower', mo: 'kitchen', kuk: 'coop' };
// เควสนี้เพิ่มเข้ามาในเซฟรุ่นไหน
const ver = (q) => (q.v6 ? 6 : q.v5 ? 5 : q.v4 ? 4 : q.v3 ? 3 : q.v2 ? 2 : 1);
const emptyProg = () => ({ main: [], fn: [] });

export class Sim {
  constructor(save) {
    this.ls = {};
    this.s = save || {
      v: 1, coins: 0, stock: {}, seen: {}, stage: 0, time: DAY * 0.1, day: 1,
      cells: Array.from({ length: GW * GH }, () => ({ t: 0, wet: 0, c: null, g: 0 })),
      blocks: [], conds: [], crops: ['lettuce'], dishes: [], features: {},
      devs: {}, quest: { i: 0, phase: 'intro', prog: [], step: 0 },
      up: {}, rain: 0, nextRain: 120, orders: [], orderT: 0, earned: 0, ordersDone: 0, coop: { feed: 0, eggs: 0, t: 0 }, tank: 4,
    };
    // เซฟรุ่นก่อนไม่มีอู่: เติมค่าเริ่มต้น และเลื่อนลำดับเควสเพราะมีเควสใหม่แทรกเข้ามา
    const S = this.s; S.builds ??= [];
    if (S.cells.length === MAXW * (MAXH + 1)) { const o = S.cells; S.cells = Array.from({ length: GW * GH }, () => ({ t: 0, wet: 0, c: null, g: 0 })); o.forEach((c, i) => { const x = i % MAXW, y = (i / MAXW) | 0; if (y > 0) S.cells[cellAt(x, y)] = c; }); }
    const v0 = save ? S.v : 6; if (v0 < 4) S.legacy = 1; this.solid = solidMap(S.legacy ? OLD_HOME : START);
    if (v0 < 6) { const old = QUESTS.filter((q) => ver(q) <= v0), i = S.quest.i >= old.length ? QUESTS.length : QUESTS.indexOf(old[S.quest.i]); S.quest.i = i; for (const q of QUESTS.slice(0, i + (S.quest.phase === 'intro' ? 0 : 1))) { const u = q.unlock || {}; const fresh = ver(q) > v0; for (const f of fresh ? u.features || [] : []) S.features[f] = true; for (const b of fresh ? u.blocks || [] : []) if (!S.blocks.includes(b)) S.blocks.push(b); for (const b of u.builds || []) if (!S.builds.includes(b)) S.builds.push(b); for (const c of u.conds || []) if (!S.conds.includes(c)) S.conds.push(c); } if (S.quest.phase !== 'intro' && S.quest.prog.length !== (QUESTS[i]?.goals.length || 0)) S.quest = { i, phase: 'intro', prog: [], step: 0 }; }
    if (!S.seeded) { S.seeded = 1; S.found ??= []; for (const [k, x, y] of wilds(S.legacy)) { const c = S.cells[cellAt(x, y)]; if (!c.c && !c.b && !c.t) c.b = { k, r: (x * 7 + y * 3 + 400) % 4, w: 1 }; } }
    // ภูมิประเทศที่ผู้เล่นแก้ได้: ระดับดิน น้ำ และน้ำท่วม เซฟเป็นสตริงสั้นๆ
    const N = GW * GH; this.lv = new Int8Array(N); this.wt = new Uint8Array(N); this.fl = new Uint8Array(N); for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = cellAt(x, y); this.lv[i] = S.lv ? S.lv.charCodeAt(i) - 50 : levelOf(x, y); this.wt[i] = S.wt ? +S.wt[i] : isWater(x, y) ? 1 : 0; }
    this.flood = []; this.wq = 0; this.wAcc = 0; this.flow();
    // ที่ดิน: เกมใหม่มีผืนบ้านผืนเดียว เซฟรุ่นก่อนเดินได้ทั้งดาวอยู่แล้วเลยถือว่าเป็นเจ้าของทั้งหมด
    S.own ??= S.legacy ? PLOTS.map((p) => p.id) : [HOME]; this.ow = new Uint8Array(N); for (const id of S.own) this.claim(id);
    if (v0 < 4) for (const [id, k, x, y] of [['foi', 'tower', -2, 3], ['mo', 'kitchen', -5, -1], ['kuk', 'coop', -7, 2]]) if (S.devs[id]) { this.put(k, x, y, 0); if (!S.builds.includes(k)) S.builds.push(k); }
    S.v = 6; S.bat ??= {}; S.pw ??= 40; S.fuel ??= 0; S.parts ??= PARTS.filter((p) => p.start).map((p) => p.id); S.fit ??= {}; S.stats ??= {}; S.newParts ??= []; if (S.blocks.includes('unload')) for (const c of ['qin', 'qout']) if (!S.conds.includes(c)) S.conds.push(c); if (S.blocks.includes('unload')) for (const b of ['fetch', 'put', 'get', 'store', 'make']) if (!S.blocks.includes(b)) S.blocks.push(b);
    for (const q of QUESTS.slice(0, S.quest.i + 1)) for (const k of ['crops', 'dishes']) for (const c of q.unlock?.[k] || []) if (!S[k].includes(c)) S[k].push(c); for (const q of QUESTS.slice(0, S.quest.i)) { if (q.unlock?.conds?.includes('row') && !S.conds.includes('row')) S.conds.push('row'); for (const b of ['torch', 'street']) if (q.unlock?.builds?.includes(b) && !S.builds.includes(b)) S.builds.push(b); }   // พืชและเมนูที่เพิ่มทีหลัง เซฟเก่าที่ผ่านเควสมาแล้วได้ด้วย
    for (const q of QUESTS.slice(0, S.quest.i)) for (const p of [...(q.unlock?.parts || []), ...(q.reward?.parts || [])]) if (!S.parts.includes(p)) S.parts.push(p); S.newParts = S.newParts.filter((p) => !S.parts.includes(p) && PART[p]?.from != null);
    if (v0 < 6 && S.features.power) this.prewire();   // เซฟก่อนมีสายไฟ: ของเดิมมีสายใต้ดินให้แล้ว
    this.rt = {};
    for (const [, x, y] of [...this.machs()]) this.addMach(x, y); for (const id in this.s.devs) if (this.s.devs[id].k && !this.rt[id]) delete this.s.devs[id];   // เซฟเก่า: เครื่องที่วางไว้แล้วได้กระดานด้วย
    if (save) { for (const id in this.s.devs) if (!this.rt[id]) this.initRt(id); for (const id in this.s.devs) if (this.s.devs[id].on) this.run(id); }
  }
  claim(id) { const p = PLOT[id]; for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) this.ow[cellAt(x, y)] = 1; }
  on(t, f) { (this.ls[t] ||= []).push(f); return this; }
  emit(t, d = {}) { for (const f of this.ls[t] || []) f(d); for (const f of this.ls['*'] || []) f(t, d); }

  // ---------- ที่ดิน ----------
  owned(x, y) { return this.inside(x, y) && this.ow[cellAt(x, y)] === 1; }
  // ซื้อได้เมื่อมีด้านติดกับที่ของเรา
  onSale(id) { const p = PLOT[id]; return !!p && !this.s.own.includes(id) && this.s.own.some((o) => { const q = PLOT[o]; return Math.abs(q.i - p.i) + Math.abs(q.j - p.j) === 1; }); }
  // โฉนดสุ่มถูกแต่เลือกไม่ได้ เจาะจงผืนแพงกว่ามาก ยกเว้นผืนที่เควสต้องใช้ ผู้ใหญ่สมขายราคาปกติ
  deedCost() { return 60 + 35 * (this.s.own.length - 1); }
  questPlot() { if (this.s.quest.phase !== 'active') return null; return this.goals().find((g) => g.t === 'own' && this.onSale(g.at))?.at || null; }
  priceOf(id) { return this.questPlot() === id ? PLOT[id].cost : Math.max(500, PLOT[id].cost * 5); }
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
    if (!this.inside(nx, ny)) return 'สุดขอบดาวแล้ว'; if (!this.owned(nx, ny)) return 'สุดเขตที่ดินของเราแล้ว'; if (this.solid.has(cellAt(nx, ny))) return `ติด${this.solid.get(cellAt(nx, ny))}`; const f = this.fx(id), b = this.bld(nx, ny), a = this.bld(x, y);
    if (b && BUILDS[b.k].solid && !(b.k === 'thorn' && f.thorn)) return b.k === 'thorn' ? 'พงหนามหนาเกินไป' : `มี${this.bname(nx, ny)}ขวางอยู่`;
    if (this.water(nx, ny) && !f.water && b?.k !== 'bridge') return 'ข้างหน้าเป็นน้ำ'; if (this.flooded(nx, ny) && !f.water) return 'น้ำท่วมอยู่'; const d = this.deck(nx, ny) - this.deck(x, y), low = d > 0 ? a : b;
    if (d && Math.abs(d) > f.climb && !(Math.abs(d) === 1 && low?.k === 'ramp')) return d > 0 ? 'สูงเกินไป ปีนไม่ได้' : 'หน้าผาชันเกินไป'; return null;
  }
  // อาคารหลายช่อง: ช่องมุมล่างซ้ายเก็บตัวอาคาร ช่องที่เหลือชี้กลับมา
  root(x, y) { const b = this.bld(x, y); return b?.k === 'part' ? b.o : b ? [x, y] : null; }
  bname(x, y) { const o = this.root(x, y); return o ? BUILDS[this.bld(...o).k].name : ''; }
  // ขนาดเป็นช่อง หันข้างแล้วกว้างกับลึกสลับกัน
  size2(k, r = 0) { const d = BUILDS[k], w = d.w || 1, h = d.h || 1; return d.rot === true && r % 2 ? [h, w] : [w, h]; }
  put(k, x, y, r) { const [w, h] = this.size2(k, r); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.s.cells[cellAt(x + i, y + j)]; c.t = 0; c.wet = 0; c.c = null; c.g = 0; c.b = i || j ? { k: 'part', o: [x, y] } : { k, r }; } this._spots = null; this._aux = null; this.land = null; }
  // ตำแหน่งสิ่งก่อสร้างแต่ละชนิดที่วางอยู่ {k: [[x,y,r], ...]}
  get spots() { if (this._spots) return this._spots; const o = this._spots = {}; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const b = this.s.cells[cellAt(x, y)].b; if (b && !BUILDS[b.k].wild && b.k !== 'part') (o[b.k] ||= []).push([x, y, b.r || 0]); } return o; }
  // จุดกึ่งกลางของเครื่องที่เป็นอาคาร (null = ยังไม่ได้วาง)
  devAt(id) { const k = DEV_AT[id], p = k && this.spots[k]?.[0]; if (!p) return null; const [w, h] = this.size2(k, p[2]); return [p[0] + (w - 1) / 2, p[1] + (h - 1) / 2, p[2]]; }
  home(id) { const i = PAD_BOTS.indexOf(id), p = i >= 0 && this.spots.pad?.find((q) => q[2] === i); return p ? [p[0], p[1]] : DEVICES[id].home; }
  // ที่ส่งของ: แท่นข้างลังหลัก หรือช่องที่ติดกับที่เก็บของ
  storeAt(x, y) { for (const [a, b] of NB) { const o = this.root(x + a, y + b); if (o && BUILDS[this.bld(...o).k].store) return [x + a, y + b]; } return null; }
  dropOK(id, x, y) { const h = DEVICES[id].home; return (x === h[0] && y === h[1]) || !!this.storeAt(x, y); }
  cap(k) { const t = kindOf(k); let n = BASE_CAP[t] + (this.s.legacy ? 300 : 0); for (const b in this.spots) if (BUILDS[b].cap?.[t]) n += BUILDS[b].cap[t] * this.spots[b].length; return n; }
  room(k) { return Math.max(0, this.cap(k) - (this.s.stock[k] || 0)); }
  // ทางสั้นสุดไปช่องที่ส่งของได้ คืนเป็นลำดับเดิน/เลี้ยว (null = ไปไม่ถึง)
  haul(id) { return this.route(id, (x, y) => this.dropOK(id, x, y)); }
  plug(id) { return this.route(id, (x, y) => this.plugAt(id, x, y)); }
  route(id, ok) {
    const r = this.rt[id], K = (x, y, d) => cellAt(x, y) * 4 + d, seen = new Map([[K(r.x, r.y, r.dir), null]]), q = [[r.x, r.y, r.dir]];
    for (let h = 0; h < q.length; h++) { const [x, y, d] = q[h]; if (ok(x, y)) { const o = []; let k = K(x, y, d), p; while ((p = seen.get(k))) { o.unshift(p[1]); k = p[0]; } return o; }
      const L = [[x, y, (d + 3) % 4, 'left'], [x, y, (d + 1) % 4, 'right']], nx = x + DX[d], ny = y + DY[d]; if (!this.block(id, x, y, nx, ny)) { const b = this.bld(nx, ny); L.unshift([nx, ny, b?.k === 'turn' ? b.r || 0 : d, 'fwd']); }
      for (const [a, b, c, op] of L) { const k = K(a, b, c); if (!seen.has(k)) { seen.set(k, [K(x, y, d), op]); q.push([a, b, c]); } } } return null;
  }
  // ทุกช่องที่พรวนได้ทั้งดาว (คำนวณรายการครั้งเดียว)
  *field() { for (const [x, y] of (this.land ||= this.listField())) yield [x, y, this.cell(x, y)]; }
  listField() { const v = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (this.inField(x, y)) v.push([x, y]); return v; }
  get isNight() { const p = this.s.time / DAY; return p > 0.68 && p < 0.97; }
  bagCap(id) { return 12 + (this.s.up.bag || 0) * 10 + this.fx(id).bag; }
  get tankCap() { return 4 + (this.s.up.tank || 0) * 3; }

  // ---------- อุปกรณ์ ----------
  // ชื่อที่ผู้เล่นตั้งให้เครื่อง ว่าง = ใช้ชื่อเดิม
  nameOf(id) { return this.s.names?.[id] || DEVICES[id].name; }
  rename(id, t) { const n = clean(t, BOT_LEN); this.s.names ??= {}; if (!n || n === DEVICES[id].name) delete this.s.names[id]; else this.s.names[id] = n; this.emit('renamed', { id }); return this.nameOf(id); }
  get farmName() { return this.s.farm || FARM; }
  nameFarm(t) { this.s.farm = clean(t, FARM_LEN); this.emit('renamed', { id: 'farm' }); return this.farmName; }
  addDevice(id) {
    if (this.s.devs[id]) return; this.s.bat[id] = 100;
    this.s.devs[id] = { progs: [emptyProg(), emptyProg(), emptyProg()], slot: 0, on: false };
    this.initRt(id); this.emit('device', { id });
  }
  initRt(id) {
    const d = DEVICES[id], h = this.home(id) || [0, 0];
    this.rt[id] = { id, type: d.type, x: h[0], y: h[1], dir: 0, bag: {}, gen: null, act: null, cur: null, iters: {}, msg: null, note: 0 };
  }
  crewIds() { return Object.keys(this.s.devs).filter((id) => !this.s.devs[id].k); }   // หุ่นและเครื่องหลัก ไม่รวมเครื่องผลิตในโรงงาน
  prog(id) { const d = this.s.devs[id]; return d.progs[d.slot]; }
  setProg(id, p) { const d = this.s.devs[id]; d.progs[d.slot] = { main: cloneBlocks(p.main), fn: cloneBlocks(p.fn || []) }; }
  run(id) {
    const r = this.rt[id], p = this.prog(id);
    if (!p.main.length) { this.emit('warn', { id, msg: 'กระดานยังว่าง ลองลากบล็อกมาต่อก่อน' }); return false; }
    if (DEV_AT[id] && !this.devAt(id)) { this.emit('warn', { id, msg: `ยังไม่ได้วาง${BUILDS[DEV_AT[id]].name} เปิดโหมดก่อสร้างก่อน` }); return false; }
    this.stop(id, true);
    const copy = JSON.parse(JSON.stringify(p));   // วิ่งตามชุดที่กดเริ่ม แก้กระดานระหว่างนั้นไม่กระทบ
    r.blocks = countBlocks(copy); r.ops = new Set(); walk(copy.main, (b) => r.ops.add(b.op)); if (r.ops.has('call')) walk(copy.fn, (b) => r.ops.add(b.op)); for (const [k, L] of [['fetch', ['haul', 'take']], ['put', ['goto', 'load']], ['get', ['goto', 'unload']], ['store', ['haul', 'deliver']]]) if (r.ops.has(k)) L.forEach((o) => r.ops.add(o));   // บล็อกรวมนับว่าใช้บล็อกย่อยของมันแล้ว
    r.iters = {}; r.ok = 0; r.bad = 0;
    const ctx = { haul: () => this.haul(id), plug: () => this.plug(id), goto: (b) => this.goto(id, b.m, b.op), whyNot: (b) => this.whyNot(r, b), empty: () => !this.bagCount(r), busy: () => this.machOf(id).r != null, start: (o) => this.startMake(id, o), topped: () => !this.uses(id) || this.batt(id) >= 99, plugged: () => this.plugAt(id, this.rt[id].x, this.rt[id].y), fn: copy.fn, cond: (c) => this.cond(id, c), iter: (b, i) => { r.iters[b.id] = i; } };
    const self = this;
    r.gen = (function* () {
      const h = self.home(id);
      if (h && (r.x !== h[0] || r.y !== h[1] || r.dir !== 0)) yield { op: 'home', b: { id: null }, dur: .7 };
      yield* exec(copy.main, ctx);
    })();
    r.act = null; this.s.devs[id].on = true; r.src = JSON.stringify(p);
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
      case 'ripe': v = !!cell && !!cell.c && cell.g >= 1; break;
      case 'dry': v = !!cell && cell.t === 1 && cell.wet <= 0; break;
      case 'ahead': { const x = r.x + DX[r.dir], y = r.y + DY[r.dir]; if (!this.inside(x, y)) break; const d = this.deck(x, y) - this.deck(r.x, r.y); v = { tree: this.bld(x, y)?.k === 'tree', water: this.water(x, y) || this.flooded(x, y), pit: this.level(x, y) < 0 && !this.water(x, y), high: d > 0, low: d < 0 }[c.a || 'tree']; break; }
      case 'row': { const p = (c.ax || 'x') === 'x' ? r.x + 1 : r.y, n = c.n || 1; v = c.cmp === 'le' ? p <= n : c.cmp === 'eq' ? p === n : p >= n; break; }
      case 'mark': v = cell?.b?.k === 'mark' && (cell.b.r || 0) === (c.m || 0); break;
      case 'empty': v = !!cell && cell.t === 1 && !cell.c; break;
      case 'untilled': v = !!cell && cell.t === 0 && !cell.b; break;
      case 'blocked': v = !!this.block(id, r.x, r.y, r.x + DX[r.dir], r.y + DY[r.dir]); break;
      case 'bagfull': v = this.bagCount(r) >= this.bagCap(id); break;
      case 'found': v = !!this.find(r, c.t || 'ripe'); break;
      case 'zonedry': v = this.zoneCells(c.z || 1).some(([, , q]) => q.c && q.g < 1 && q.wet <= 0); break;
      case 'tankempty': v = this.s.tank < 1; break;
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
    }
    return c.not ? !v : v;
  }
  // โซนน้ำนับจากตัวหอออกไป หมุนหอแล้วสลับข้าง
  zoneRect(z) { const t = this.spots.tower?.[0]; if (!t) return null; const [a, b] = ZONES[z - 1], L = t[2] ? t[0] - 2 - b : t[0] + 2 + a; return [L, t[1] - 8, L + b - a, t[1] + 9]; }
  zoneCells(z) { const q = this.zoneRect(z); return q ? [...this.field()].filter(([x, y]) => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) : []; }
  find(r, t) {
    let best = null, bd = 1e9;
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
      const no = this.block(r.id, r.x, r.y, nx, ny); if (!no) { act.tx = nx; act.ty = ny; if (this.bld(r.x, r.y)?.k === 'road') act.dur *= .55; } else act.fail = no;
    } else if (a.op === 'home') {
      const h = this.home(r.id); act.tx = h[0]; act.ty = h[1];
      act.dur = a.dur ?? Math.max(.3, Math.hypot(r.x - h[0], r.y - h[1]) * (bot ? .22 : .14));
    } else if (a.op === 'seek') {
      const f = this.find(r, b.t);
      if (f) { act.tx = f[0]; act.ty = f[1]; act.dur = Math.max(.12, f[2] * .16); } else { act.fail = 'ยังไม่เจอ'; act.soft = true; act.dur = .8; }
    } else if (a.op === 'wait') act.dur = b.n;
    else if (['cook', 'spray'].includes(a.op) && !this.wired(...(this.devCell(r.id) || [0, 0]))) { act.fail = 'ยังไม่ได้ต่อไฟ ลากเสาไฟมาให้ถึงก่อน'; act.dur = 1; }
    else if (a.op === 'cook') {
      const d = DISHES[b.r]; act.dur = d.time / (1 + .35 * (this.s.up.stove || 0));
      const miss = Object.keys(d.need).find((k) => (this.s.stock[k] || 0) < d.need[k]);
      if (!this.room(b.r)) { act.fail = `${itemName(b.r)}เต็มที่เก็บแล้ว`; act.soft = true; act.dur = .8; } else if (miss) { act.fail = `${itemName(miss)}ไม่พอ`; act.dur = .8; }
      else for (const k in d.need) this.addStock(k, -d.need[k]);
    } else if (a.op === 'spray') {
      if (this.s.tank < 1) { act.fail = 'น้ำหมดถัง รอเติมก่อน'; act.dur = .8; }
            else { act.dry = this.cond(r.id, { k: 'zonedry', z: b.z }); this.s.tank -= 1; }
    }
    if (a.op !== 'wait' && a.op !== 'charge') act.dur /= sp; if (this.uses(r.id) && this.batt(r.id) <= 0 && !['wait', 'charge', 'think', 'idle'].includes(a.op)) act.dur *= 2.8; if (['cook', 'spray'].includes(a.op) && !act.fail && !this.juice(...this.devCell(r.id))) act.dur *= 2; r.act = act;
    if (!['idle', 'think', 'busy'].includes(a.op)) this.emit('act', { id: r.id, act });
  }
  finish(r, act) {
    const op = act.op, b = act.b; r.act = null;
    r.x = act.tx; r.y = act.ty;
    const cell = this.soil(r.x, r.y);
    let fail = act.fail, ev = null; if (!fail) { this.spend(r, op); if (op === 'cook') this.pull(...this.devCell(r.id), act.dur * 1.2); if (op === 'spray') this.pull(...this.devCell(r.id), 3); }
    const at = { id: r.id, x: r.x, y: r.y };
    switch (op) {
      case 'idle': case 'think': return;
      case 'left': r.dir = (r.dir + 3) % 4; break;
      case 'right': r.dir = (r.dir + 1) % 4; break;
      case 'home': r.dir = 0; if (this.uses(r.id) && this.batt(r.id) < 15 && this.s.pw > 8) r.pend = { op: 'charge', b, dur: 3.5 }; break;   // แบตใกล้หมด แวะชาร์จฉุกเฉินให้เอง
      case 'till':
        if (this.flooded(r.x, r.y)) fail = 'น้ำท่วมอยู่ พรวนไม่ได้'; else if (!cell) fail = 'ตรงนี้เป็นลานจอด พรวนไม่ได้'; else if (cell.b) fail = BUILDS[cell.b.k]?.wild ? `มี${this.bname(r.x, r.y)}ขวางอยู่ ต้องเอาออกก่อน (เมนูสร้าง > รื้อ)` : `มี${this.bname(r.x, r.y)}วางอยู่ พรวนไม่ได้`; else if (cell.c) fail = 'มีต้นไม้ปลูกอยู่';
        else { cell.t = 1; ev = 'till'; } break;
      case 'plant': {
        const c = CROPS[b.crop];
        if (!cell || !cell.t) fail = 'ต้องพรวนดินก่อนปลูก'; else if (cell.c) fail = 'มีต้นไม้ปลูกอยู่แล้ว';
        else if (this.s.coins < c.cost) fail = 'เหรียญไม่พอซื้อเมล็ด';
        else { this.coins(-c.cost); cell.c = b.crop; cell.g = this.aux.nurse[cell.i] ? .33 : 0; ev = 'plant'; at.item = b.crop; } break;
      }
      case 'water':
        if (!cell || !cell.t) fail = 'ไม่มีแปลงให้รดน้ำ'; else { cell.wet = WET; ev = 'water'; } break;
      case 'chop': { const x = r.x + DX[r.dir], y = r.y + DY[r.dir], b = this.bld(x, y); at.x = x; at.y = y; if (!['tree', 'stump', 'sapling'].includes(b?.k)) { fail = 'ข้างหน้าไม่มีต้นไม้'; act.soft = true; } else { this.cell(x, y).b = null; this._spots = null; this._aux = null; this.addStock('wood', b.k === 'tree' ? 3 : 1); this.stat('chop', 1); ev = 'chop'; this.emit('razed', { k: b.k, x, y }); } break; }
      case 'dig': case 'fill': { const x = r.x + DX[r.dir], y = r.y + DY[r.dir], d = this.level(x, y) - this.deck(r.x, r.y); at.x = x; at.y = y; fail = op === 'dig' ? (Math.abs(d) > 1 ? 'สูงหรือต่ำเกินเอื้อม' : this.noDig(x, y)) : (d > 0 ? 'สูงเกินเอื้อม' : this.noFill(x, y)); if (!fail) { this.shape(x, y, op === 'dig' ? -1 : 1); ev = op; } break; }
      case 'harvest':
        if (!cell || !cell.c) { fail = 'ไม่มีอะไรให้เก็บ'; act.soft = true; }
        else if (cell.g < 1) { fail = 'ยังไม่สุก'; act.soft = true; }
        else if (this.bagCount(r) >= this.bagCap(r.id)) fail = 'ตะกร้าเต็ม กลับไปส่งของก่อน';
        else { at.item = cell.c; const ex = this.aux.fert[cell.i] && Math.random() < .35 ? 2 : 1; r.bag[cell.c] = (r.bag[cell.c] || 0) + ex; cell.c = null; cell.g = 0; ev = 'harvest'; } break;
      case 'deliver': {
        const h = DEVICES[r.id].home, ch = this.storeAt(r.x, r.y), via = ch ? this.bld(...this.root(...ch)).k : 'home';
        if (!ch && (r.x !== h[0] || r.y !== h[1])) fail = this.s.features.build ? 'ต้องอยู่ที่แท่นข้างลัง หรือติดกับที่เก็บของ' : 'ต้องกลับแท่นชาร์จก่อนส่งของ';
        else if (!this.bagCount(r)) { fail = 'ตะกร้าว่าง'; act.soft = true; }
        else { const bag = r.bag; r.bag = {}; for (const k in bag) { this.addStock(k, bag[k]); this.count('deliver', { ...at, item: k, n: bag[k], via }, r); } this.emit('fx', { ...at, ev: 'deliver', bag, at: ch }); } break;
      }
      case 'spray': if (!fail) { for (const [, , c] of this.zoneCells(b.z)) if (c.t) c.wet = WET + 4; ev = 'spray'; at.z = b.z; if (act.dry) this.count('spraydry', at, r); } break;
      case 'cook': if (!fail) { this.addStock(b.r, 1); ev = 'cook'; at.item = b.r; } break;
      case 'feed':
        if (this.s.coop.feed > 0) { fail = 'รางยังไม่ว่าง'; act.soft = true; }
        else if ((this.s.stock[b.crop] || 0) < 1) fail = `${itemName(b.crop)}ในลังหมด`;
        else { this.addStock(b.crop, -1); this.s.coop.feed = FEEDS[b.crop].eggs; this.s.coop.fast = FEEDS[b.crop].fast; ev = 'feed'; } break;
      case 'collect':
        if (!this.room('egg')) { fail = 'ไข่เต็มที่เก็บแล้ว'; act.soft = true; } else if (!this.s.coop.eggs) { fail = 'ยังไม่มีไข่'; act.soft = true; }
        else { at.n = this.s.coop.eggs; this.addStock('egg', at.n); this.s.coop.eggs = 0; ev = 'collect'; } break;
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
    else { r.ok++; if (op === 'fwd' || op === 'back') { this.stat('steps', 1); const b = this.bld(r.x, r.y); if (b?.k === 'turn') r.dir = b.r || 0; } if (op === 'fwd' || op === 'back' || op === 'home') this.visit(r.x, r.y); }
    if (ev) { this.count(ev, at, r); this.emit('fx', { ...at, ev }); }
  }

  // ---------- เวลาเดิน ----------
  tick(dt) {
    const s = this.s;
    s.time += dt; if (s.time >= DAY) { s.time -= DAY; s.day++; this.emit('day'); }
    if (s.features.rain) {
      if (s.rain > 0) { s.rain -= dt; if (s.rain <= 0) { s.rain = 0; s.nextRain = 150 + Math.random() * 180; this.emit('rain', { on: false }); } }
      else if ((s.nextRain -= dt) <= 0) { s.rain = 35 + Math.random() * 20; this.emit('rain', { on: true }); }
    }
    const ax = this.aux; for (const [x, y, c] of this.field()) {
      if (!c.t) continue; if (c.t && ax.wet[c.i] && c.wet < 2) c.wet = 3;
      if (s.rain > 0 && c.t) c.wet = WET;
      if (c.wet > 0) {
        if (c.c && c.g < 1) { const g = c.g; c.g = Math.min(1, c.g + dt / CROPS[c.c].grow * (ax.grow[c.i] ? 1.5 : 1)); if (c.g >= 1 && g < 1) this.emit('ripe', { x, y, item: c.c }); }
        c.wet -= dt;
      }
    }
    if (s.devs.foi && this.spots.tower) s.tank = Math.min(this.tankCap, s.tank + dt / (9 - 2 * (s.up.tank || 0)) * (s.rain > 0 ? 3 : 1));
    if (s.devs.kuk && this.spots.coop) {
      const k = s.coop;
      if (k.feed > 0 && k.eggs < 8) { k.t += dt; const per = 7 / (1 + .4 * (s.up.hens || 0)) / (k.fast || 1); if (k.t >= per) { k.t = 0; k.feed--; k.eggs++; this.emit('laid'); } }
    }
    if (s.features.orders) { if (s.orders.length < 3 && (s.orderT -= dt) <= 0) { s.orders.push(this.makeOrder()); s.orderT = 14; this.emit('orders'); } }
    for (const c of this.grow || (this.grow = s.cells.filter((q) => q.b?.k === 'sapling'))) if (c.b?.k === 'sapling' && (c.b.t = (c.b.t || 0) + dt) > DAY) { c.b = { k: 'tree', r: c.b.r, w: 1 }; this.grow = null; this.emit('built', { k: 'tree', quiet: true }); break; }
    this.tickWater(dt); this.tickPower(dt); this.tickMake(dt); if ((this.qT = (this.qT || 0) + dt) > 1) { this.qT = 0; if (s.quest.phase === 'active' && this.goals().some((g) => ['src', 'link'].includes(g.t))) { this.goals().forEach((g, i) => { if (g.t === 'src' && this.kindsOn() >= g.n) s.quest.prog[i] = g.n; }); this.emit('progress', {}); this.checkQuest(); } }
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
  addStock(k, n) { if (n > 0) { const ov = Math.max(0, n - this.room(k)); if (ov) { n -= ov; const v = Math.floor(ov * ITEMS[k].sell / 2); if (v) this.coins(v); this.emit('over', { item: k, n: ov, v }); } } this.s.stock[k] = (this.s.stock[k] || 0) + n; this.s.seen[k] = 1; this.emit('stock', { item: k, n }); if (!this.hold) this.recheck(); }
  sell(k, n) {
    n = Math.min(n, this.s.stock[k] || 0); if (n <= 0) return 0;
    this.addStock(k, -n); const v = n * ITEMS[k].sell; this.coins(v); this.count('sell', { item: k, n }); return v;
  }
  buy(id) {
    const it = SHOP.find((x) => x.id === id), lv = this.s.up[id] || 0, cost = it.cost[lv];
    if (cost == null || this.s.coins < cost) return false;
    this.s.coins -= cost; this.s.up[id] = lv + 1; this.emit('coins', { n: -cost }); this.emit('upgrade', { id }); return true;
  }

  // ---------- ขุด ถม และน้ำ ----------
  noDig(x, y) { if (!this.inside(x, y)) return 'สุดขอบดาวแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; const i = cellAt(x, y), c = this.s.cells[i]; if (this.solid.has(i) || isDock(x, y)) return 'ขุดตรงนี้ไม่ได้'; if (c.b) return `มี${this.bname(x, y)}อยู่`; if (c.c) return 'มีต้นไม้ปลูกอยู่'; if (this.lv[i] <= LMIN) return this.wt[i] ? 'เป็นน้ำอยู่แล้ว' : 'ขุดลึกสุดแล้ว'; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; return this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null; }
  noFill(x, y) { if (!this.inside(x, y)) return 'สุดขอบดาวแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา'; const i = cellAt(x, y), c = this.s.cells[i]; if (this.solid.has(i) || isDock(x, y)) return 'ถมตรงนี้ไม่ได้'; if (c.b) return `มี${this.bname(x, y)}อยู่`; if (c.c) return 'มีต้นไม้ปลูกอยู่'; if (x === X0 && isRiver(x, y)) return 'ต้นน้ำไหลแรง ถมไม่อยู่'; if (this.lv[i] >= LMAX) return 'สูงสุดแล้ว'; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; if ((this.s.stock.soil || 0) < 1) return 'ไม่มีดิน ต้องขุดมาก่อน'; return this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null; }
  find4(x, y) { return FINDS.some((f) => f.x === x && f.y === y && !this.s.found.includes(f.id)); }
  botAt(x, y) { for (const id in this.rt) { const r = this.rt[id]; if (r.type === 'bot' && ((r.x === x && r.y === y) || (r.act && r.act.tx === x && r.act.ty === y))) return true; } return false; }
  // ขุดหรือถมด้วยมือ มีค่าแรง
  noTool(k, x, y) { const T = TOOLS[k]; return (T.d < 0 ? this.noDig(x, y) : this.noFill(x, y)) || (this.s.coins < T.cost ? 'เหรียญไม่พอ' : null); }
  tool(k, x, y) { const no = this.s.builds.includes(k) ? this.noTool(k, x, y) : 'ยังไม่ปลดล็อค'; if (no) { this.emit('warn', { msg: no }); return false; } this.coins(-TOOLS[k].cost); this.shape(x, y, TOOLS[k].d); this.emit('fx', { ev: TOOLS[k].d < 0 ? 'dig' : 'fill', x, y }); return true; }
  // เปลี่ยนระดับหนึ่งช่อง: ขุดได้ดิน ถมใช้ดิน
  shape(x, y, d) {
    const i = cellAt(x, y), c = this.s.cells[i]; this.lv[i] += d; c.t = 0; c.wet = 0; if (this.fl[i]) { this.fl[i] = 0; this.flood = this.flood.filter((k) => k !== i); } if (d > 0) this.wt[i] = 0;
    this.addStock('soil', d > 0 ? -1 : 1); this.land = null; this._aux = null; this.emit('land', { x, y, d }); const was = this.blocked; this.flow(); if (this.blocked !== was) this.emit('river', { blocked: this.blocked });
  }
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
      if (this.blocked && this.flood.length < 150) { if (!this.fq) this.startFlood(); for (let n = 0; n < Math.max(1, Math.round(T * 5)) && this.fq.length; n++) { const [x, y] = this.fq.shift(), i = cellAt(x, y); if (this.wt[i]) n -= .8; if (!this.wt[i] && this.lv[i] === 0 && !this.fl[i]) { this.fl[i] = 1; this.flood.push(i); ch = true; } this.spreadFlood(x, y); } }
    } else { this.rainT = 0; this.fq = null; }
    if (this.flood.length && (!raining || !this.blocked)) { for (let n = 0; n < Math.max(1, Math.round(T * (this.blocked ? 5 : 14))) && this.flood.length; n++) this.fl[this.flood.pop()] = 0; ch = true; if (!this.flood.length) this.emit('flood', { on: false }); }
    if (this.flood.length) for (const i of this.flood) { const c = s.cells[i]; if (c.c && (c.dr = (c.dr || 0) + T) > 14) { c.c = null; c.g = 0; c.dr = 0; s.lost = (s.lost || 0) + 1; this.emit('drown', { i }); } }
    if (ch) { this._aux = null; this.emit('water'); }
  }
  startFlood() { this.fseen = new Uint8Array(GW * GH); this.fq = []; const [x, y] = this.head, i = cellAt(x, y); this.fseen[i] = 1; this.spreadFlood(x, y); this.emit('flood', { on: true }); }
  spreadFlood(x, y) { for (const [a, b] of NB) { const X = x + a, Y = y + b; if (!this.inside(X, Y)) continue; const i = cellAt(X, Y); if (this.fseen[i] || this.lv[i] > 0) continue; this.fseen[i] = 1; this.fq.push([X, Y]); } }

  // ---------- สิ่งก่อสร้าง ----------
  // แผนที่ผลรอบตัวของสิ่งก่อสร้าง คำนวณใหม่เฉพาะตอนวางหรือรื้อ
  get aux() {
    if (this._aux) return this._aux; const n = this.s.cells.length, a = this._aux = { wet: new Uint8Array(n), grow: new Uint8Array(n), fert: new Uint8Array(n), nurse: new Uint8Array(n) }; this.s.cells.forEach((c, i) => { c.i = i; });
    for (const [x, y, c] of this.field()) { const key = { drip: 'wet', lamp: 'grow', compost: 'fert', nursery: 'nurse' }[c.b?.k]; if (!key || (key === 'grow' && !(this.wired(x, y) && this.juice(x, y)))) continue; const r = BUILDS[c.b.k].r, [w, h] = this.size2(c.b.k, c.b.r); for (let j = -r; j < h + r; j++) for (let i = -r; i < w + r; i++) if (this.inField(x + i, y + j)) a[key][cellAt(x + i, y + j)] = 1; }
    // ดินที่ติดน้ำชุ่มเอง: ขุดคลองเข้าแปลงแล้วไม่ต้องรด
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (this.wt[cellAt(x, y)]) for (const [i, j] of NB) if (this.inField(x + i, y + j)) a.wet[cellAt(x + i, y + j)] = 1; return a;
  }
  canBuild(k, x, y, rot = 0, free = false) {
    const D = BUILDS[k], [w, h] = this.size2(k, rot); if (D.dev && this.spots[k]) return `${D.name}วางอยู่แล้ว แตะที่ตัวมันเพื่อย้าย`; if (k === 'pad' && !this.s.devs[PAD_BOTS[rot]]) return 'ยังไม่มีหุ่นตัวนี้ กด R เลือกตัวอื่น'; if (k === 'pad' && this.spots.pad?.some((p) => p[2] === rot)) return 'หุ่นตัวนี้มีแท่นแล้ว กด R เลือกตัวอื่น';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const no = this.canPut(k, x + i, y + j); if (no) return no; if (this.level(x + i, y + j) !== this.level(x, y)) return 'พื้นต้องเรียบเสมอกันทุกช่อง'; }
    if (k === 'coop') for (let i = 0; i < 2; i++) if (!this.owned(...[[x + i, y - 1], [x - 1, y + i], [x + i, y + 2], [x + 2, y + i]][rot % 4])) return 'ต้องมีที่ด้านหน้าเล้าหนึ่งแถวให้ไก่เดิน';
    if (!free && !this.byWood(k) && this.s.coins < D.cost) return D.wood ? `ต้องมีไม้ ${D.wood} หรือ ${D.cost} เหรียญ` : 'เหรียญไม่พอ'; return null;
  }
  canPut(k, x, y) {
    if (!this.inside(x, y)) return 'เลยขอบดาวไปแล้ว'; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา';
    if (BUILDS[k].water) { if (k === 'wheel' ? !this.stream(x, y) : this.level(x, y) >= 0) return k === 'wheel' ? 'กังหันน้ำต้องวางในแม่น้ำที่น้ำไหล' : 'สะพานต้องวางบนน้ำหรือหลุม'; } else if (!this.inField(x, y)) return this.level(x, y) < 0 ? 'เป็นน้ำหรือหลุม วางได้แค่สะพาน' : this.fixedName(x, y) ? `ตรงนี้เป็น${this.fixedName(x, y)}` : 'ลานจอดหุ่นต้องเว้นว่าง';
    const c = this.cell(x, y); if (c.b) return `มี${this.bname(x, y)}อยู่แล้ว`; if (this.find4(x, y)) return 'มีกล่องเสบียงอยู่'; if (c.c) return 'มีต้นไม้ปลูกอยู่'; return BUILDS[k].solid && this.botAt(x, y) ? 'มีหุ่นอยู่ในช่องนี้' : null;
  }
  byWood(k) { const w = BUILDS[k]?.wood; return !!w && (this.s.stock.wood || 0) >= w; }
  build(k, x, y, rot = 0) { const no = this.s.builds.includes(k) ? this.canBuild(k, x, y, rot) : 'ยังไม่ปลดล็อค'; if (no) { this.emit('warn', { msg: no }); return false; } const wd = this.byWood(k); if (wd) this.addStock('wood', -BUILDS[k].wood); else this.coins(-BUILDS[k].cost); this.put(k, x, y, rot); if (wd) this.cell(x, y).b.p = 1; this.grow = null; if (MACH[k]) this.run(this.addMach(x, y)); if (BUILDS[k].dev) { if (this.s.devs[BUILDS[k].dev]) this.emit('moved', { id: BUILDS[k].dev }); else this.addDevice(BUILDS[k].dev); } this.emit('built', { k, x, y }); this.count('build', { item: k }); return true; }
  // รื้อของที่สร้างเองได้เงินคืนเต็ม ส่วนหินกับตอไม้ต้องจ่ายค่ายก
  raze(x, y) { const o = this.root(x, y); if (!o) return false; [x, y] = o; if (!this.owned(x, y)) { this.emit('warn', { msg: 'ยังไม่ใช่ที่ดินของเรา' }); return false; } const c = this.cell(x, y); if (!c?.b) return false; const d = BUILDS[c.b.k], v = d.wild ? -d.clear : c.b.p ? 0 : d.cost; if (c.b.p) this.addStock('wood', d.wood); if (this.s.coins + v < 0) { this.emit('warn', { msg: `ค่ายกออก ${d.clear} เหรียญ ยังไม่พอ` }); return false; } const k = c.b.k, [w, h] = this.size2(k, c.b.r); if (MACH[k]) { this.emptyMach(k, x, y); if (c.b.id) this.dropMach(c.b.id); } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.cell(x + i, y + j).b = null; this._spots = null; this._aux = null; if (BUILDS[k].dev) { this.stop(BUILDS[k].dev); this.emit('moved', { id: BUILDS[k].dev }); } this.s.coins += v; this.emit('coins', { n: v }); this.emit('razed', { k, x, y }); return true; }
  // ย้ายหรือหันของที่วางแล้ว ฟรี ของในเครื่องและงานที่ทำค้างอยู่ไปด้วยกัน
  // ยกของออกชั่วคราวแล้วลองวางที่ใหม่ จะได้ขยับทับรอยเดิมของตัวเองได้
  lift(x, y, fn) { const b = this.cell(x, y).b, [w, h] = this.size2(b.k, b.r), L = [], K = [this._spots, this._aux, this.land]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.cell(x + i, y + j); L.push([c, c.b]); c.b = null; } this._spots = this._aux = null; const no = fn(b); if (no !== undefined) { for (const [c, q] of L) c.b = q; [this._spots, this._aux, this.land] = K; } return no; }
  canMove(x, y, nx, ny, r) {
    const b = this.bld(x, y), D = b && BUILDS[b.k]; if (!b || D.hide) return 'ไม่มีของให้ย้าย'; if (D.wild) return `${D.name}เป็นของเดิมในที่ดิน ย้ายไม่ได้ แต่สั่งรื้อได้`; if (!this.owned(x, y)) return 'ยังไม่ใช่ที่ดินของเรา';
    if (['bridge', 'ramp'].includes(b.k) && this.botAt(x, y)) return `มีหุ่นอยู่บน${D.name} รอให้ผ่านไปก่อน`; return this.lift(x, y, () => this.canBuild(b.k, nx, ny, r, true));
  }
  move(x, y, nx, ny, r) {
    const o = this.root(x, y); if (!o) return false; [x, y] = o; const b = this.bld(x, y); r ??= b.r || 0; const no = this.canMove(x, y, nx, ny, r); if (no) { this.emit('warn', { msg: no }); return false; }
    this.lift(x, y, () => { this.put(b.k, nx, ny, r); b.r = r; if (nx !== x || ny !== y) delete b.u; this.cell(nx, ny).b = b; }); if (b.id && this.rt[b.id]) Object.assign(this.rt[b.id], { x: nx, y: ny }); this._spots = this._aux = this.grow = null; if (BUILDS[b.k].dev) this.emit('moved', { id: BUILDS[b.k].dev }); this.emit('shifted', { k: b.k, x: nx, y: ny }); return true;
  }
  // ---------- ทีมหุ่น ----------
  bots() { return Object.keys(this.s.devs).filter((id) => DEVICES[id].type === 'bot'); }
  crew() { return this.bots().filter((id) => this.rt[id].gen).length; }
  get botLimit() { return BOT_LIMIT[this.s.stage]; }
  nextBot() { return NEW_BOTS.find(([id]) => !this.s.devs[id]) || null; }
  buyBot() { const n = this.nextBot(); if (!n || !this.s.features.crew || this.bots().length >= this.botLimit || this.s.coins < n[1]) return null; this.coins(-n[1]); this.addDevice(n[0]); return n[0]; }
  // หุ่นสองตัวจะเข้าช่องเดียวกัน ตัวหลังหยุดรอ ถ้ารอนานเกิน (ติดกันเป็นงูกินหาง) จึงยอมเบียดผ่าน
  wait4(r, a) {
    if (r.type !== 'bot' || (a.op !== 'fwd' && a.op !== 'back')) return false; const k = a.op === 'fwd' ? 1 : -1, x = r.x + DX[r.dir] * k, y = r.y + DY[r.dir] * k; let busy = false;
    for (const id in this.rt) { const o = this.rt[id]; if (o === r || o.type !== 'bot' || !o.gen) continue; if ((o.act?.tx ?? o.x) === x && (o.act?.ty ?? o.y) === y) busy = true; }
    if (!busy || (r.held = (r.held || 0) + 1) > 14) { r.held = 0; return false; } return true;
  }

  // ---------- อู่แต่งเครื่อง ----------
  fit(id) { return { ...DEFAULT_FIT[id], ...this.s.fit[id] }; }
  fx(id) { const k = JSON.stringify(this.s.fit[id] || 0), c = (this._fx ||= {}); if (c[id]?.k !== k) c[id] = { k, v: fitFx(this.fit(id)) }; return c[id].v; }
  stat(k, n) { this.s.stats[k] = (this.s.stats[k] || 0) + n; }
  // มีของในร้านแล้วหรือยัง
  open(p) { return p.from != null && this.s.quest.i >= p.from; }
  // อะไหล่ใหม่เข้าร้าน แจ้งครั้งเดียวต่อชิ้น
  scanParts(quiet) {
    if (!this.s.features.garage) return; const known = (this.s.known ||= {}), L = [];
    for (const p of PARTS) if (!known[p.id] && this.open(p) && !this.s.parts.includes(p.id)) { known[p.id] = 1; L.push(p.id); if (!this.s.newParts.includes(p.id)) this.s.newParts.push(p.id); }
    if (L.length) this.emit('parts', { ids: L, quiet });
  }
  gain(ids) { for (const p of ids || []) if (!this.s.parts.includes(p)) { this.s.parts.push(p); this.s.got = (this.s.got || 0) + 1; } }
  craft(pid) {
    const p = PART[pid]; if (!p || this.s.parts.includes(pid) || !this.open(p) || this.s.coins < (p.cost || 0)) return false;
    if (p.cost) this.coins(-p.cost); this.s.parts.push(pid); this.s.newParts = this.s.newParts.filter((x) => x !== pid); this.emit('crafted', { id: pid }); return true;
  }
  equip(id, pid) {
    const p = PART[pid]; if (!p || !(this.s.parts.includes(pid) || DEFAULT_FIT[id][p.slot] === p.key) || !(p.slot in DEFAULT_FIT[id]) || this.fit(id)[p.slot] === p.key) return false;
    (this.s.fit[id] ||= {})[p.slot] = p.key; this.emit('fit', { id, slot: p.slot }); this.count('equip', { id, item: p.slot }); return true;
  }

  // ---------- เควส ----------
  get quest() { return QUESTS[this.s.quest.i] || null; }
  goals() { return this.quest?.goals || []; }
  goalDone(g, i) {
    if (g.t === 'have') return (this.s.stock[g.item] || 0) >= g.n;
    if (g.t === 'own') return this.s.own.includes(g.at);
    if (g.t === 'link') return this.linked(g);
    if (g.t === 'src') return (this.s.quest.prog[i] || 0) >= g.n;
    if (g.t === 'crew') return this.crew() >= g.n;
    if (g.t === 'visit') return (this.s.quest.prog[i] || []).length >= g.at.length;
    return (this.s.quest.prog[i] || 0) >= g.n;
  }
  goalNow(g, i) {
    if (g.t === 'have') return [Math.min(g.n, this.s.stock[g.item] || 0), g.n];
    if (g.t === 'own') return [this.s.own.includes(g.at) ? 1 : 0, 1];
    if (g.t === 'link') return [this.linked(g) ? 1 : 0, 1];
    if (g.t === 'src') return [Math.min(g.n, Math.max(this.s.quest.prog[i] || 0, this.kindsOn())), g.n];
    if (g.t === 'crew') return [Math.min(g.n, this.crew()), g.n];
    if (g.t === 'visit') return [(this.s.quest.prog[i] || []).length, g.at.length];
    return [Math.min(g.n, this.s.quest.prog[i] || 0), g.n];
  }
  linked(g) { return (this.spots[g.at] || []).some(([x, y]) => (g.at === 'solar' ? this.netAt(x, y)?.main : this.wired(x, y))); }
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
    const s = this.s, pool = [...s.crops, ...s.dishes]; if (s.devs.kuk) pool.push('egg'); pool.push(...this.madeSeen());
    const busy = new Set(s.orders.flatMap((o) => Object.keys(o.items))); for (let i = pool.length - 1; i >= 0 && pool.length > 2; i--) if (busy.has(pool[i])) pool.splice(i, 1);   // งานบนกระดานไม่ขอของซ้ำกัน
    const tier = pool.slice(-6), items = {}, kinds = Math.random() < .55 ? 1 : 2; let val = 0;
    for (let i = 0; i < kinds; i++) {
      const k = (Math.random() < .6 ? tier : pool)[Math.floor(Math.random() * (Math.random() < .6 ? tier : pool).length)] || pool[0];
      const n = DISHES[k] || PRODS[k] ? 1 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * (5 + s.stage * 2));
      if (!items[k]) { items[k] = n; val += n * ITEMS[k].sell; }
    }
    return { id: Math.random().toString(36).slice(2, 8), npc: ORDER_NPCS[Math.floor(Math.random() * ORDER_NPCS.length)], items, coins: Math.round(val * 1.7 / 5) * 5 + 5, line: Math.floor(Math.random() * 6) };
  }
  canOrder(o) { return Object.keys(o.items).every((k) => (this.s.stock[k] || 0) >= o.items[k]); }
  doOrder(id) {
    const i = this.s.orders.findIndex((o) => o.id === id), o = this.s.orders[i];
    if (!o || !this.canOrder(o)) return false;
    for (const k in o.items) this.addStock(k, -o.items[k]);
    this.s.orders.splice(i, 1); this.s.orderT = 8; this.s.ordersDone++; this.coins(o.coins);
    this.count('order', {}); this.emit('orders', { done: o }); return true;
  }
  skipOrder(id) { this.s.orders = this.s.orders.filter((o) => o.id !== id); this.s.orderT = 6; this.emit('orders'); }

  // ---------- เส้นทางล่วงหน้าที่โชว์บนพื้น ----------
  trace(id, limit = 260) {
    const d = DEVICES[id]; if (d.type !== 'bot') return [];
    const p = this.prog(id), H = this.home(id), r = { x: H[0], y: H[1], dir: 0 }, out = [[r.x, r.y, 0]];
    const ctx = { haul: () => null, plug: () => null, goto: () => null, whyNot: () => null, empty: () => false, busy: () => false, start: () => null, topped: () => true, plugged: () => true, fn: p.fn, cond: (c) => { if (c?.k !== 'blocked') return c?.k === 'bagfull' ? !c.not === false : !!c?.not; const v = !!this.block(id, r.x, r.y, r.x + DX[r.dir], r.y + DY[r.dir]); return c.not ? !v : v; } };
    let n = 0;
    for (const a of exec(p.main, ctx)) {
      if (++n > limit) break;
      if (a.op === 'left') r.dir = (r.dir + 3) % 4; else if (a.op === 'right') r.dir = (r.dir + 1) % 4;
      else if (a.op === 'home') { r.x = H[0]; r.y = H[1]; r.dir = 0; out.push([r.x, r.y, -1]); }
      else if (a.op === 'fwd' || a.op === 'back') {
        const k = a.op === 'fwd' ? 1 : -1, x = r.x + DX[r.dir] * k, y = r.y + DY[r.dir] * k;
        if (!this.block(id, r.x, r.y, x, y)) { r.x = x; r.y = y; const b = this.bld(x, y); if (b?.k === 'turn') r.dir = b.r || 0; out.push([x, y, r.dir]); }
      }
    }
    return out;
  }
  save() { this.s.isl = {}; for (const t of this.grid.nets) if (!t.main && t.e > 0) this.s.isl[t.key] = t.e; this.s.lv = String.fromCharCode(...Array.from(this.lv, (v) => v + 50)); this.s.wt = this.wt.join(''); return JSON.stringify(this.s); }
}
Object.defineProperties(Sim.prototype, Object.getOwnPropertyDescriptors(power)); Object.assign(Sim.prototype, make);
