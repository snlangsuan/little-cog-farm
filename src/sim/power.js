// ระบบไฟ: แหล่งผลิตแต่ละแบบแพ้สถานการณ์ต่างกัน ไฟรวมเข้ากองกลาง แล้วจ่ายให้แท่นชาร์จกับเครื่องจักร
import { BUILDS, ELEC, NEEDS } from '../data/builds.js';
import { cellAt } from '../data/terrain.js';
const DAY = 300;   // เท่ากับ DAY ใน sim.js

export const BOT_CAP = 100, BASE_STORE = 40, CHARGE = 14, CRANK = 1.1, OLD_GEN = 3.2;   // เซฟรุ่นก่อนมีเครื่องปั่นไฟเก่าในโรงเก็บของ หุ่นที่มีอยู่จะได้ไม่ไฟหมดทันที
export const SOURCES = ['solar', 'wind', 'wheel', 'biogen'];
// ไฟที่หุ่นใช้ต่อหนึ่งคำสั่ง
const COST = { fwd: .35, back: .35, left: .1, right: .1, till: .6, plant: .3, water: .3, harvest: .3, fert: .3, draw: .3, chop: 1.5, grub: 1, ptree: .3, dig: 1, fill: 1, seek: .8, fly: .8, home: 1.2, deliver: .1, take: .1, load: .1, unload: .1 };
export const NEAR = 3.5, FAR = 6.3;   // ต่อสายถึงกันเองในระยะใกล้ ผ่านเสาไฟได้ไกลกว่า
const gap = (a, b) => Math.hypot(Math.max(a.x - b.x - b.w + 1, b.x - a.x - a.w + 1, 0), Math.max(a.y - b.y - b.h + 1, b.y - a.y - a.h + 1, 0));
const reach = (a, b) => (a.k === 'pole' || b.k === 'pole' ? FAR : NEAR);

export const power = {
  // แดด: ขึ้น 6 โมง แรงสุดเที่ยง หมดตอนค่ำ ฝนตกเหลือแค่เศษ
  sun() { const p = this.s.time / DAY, d = p < .68 ? Math.sin((p + .04) / .72 * Math.PI) : 0; return Math.max(0, d) * (this.s.rain > 0 ? .08 : 1); },
  // ลม: ขึ้นๆ ลงๆ ตลอดวัน แรงขึ้นตอนฝน
  breeze() { const t = this.s.day * DAY + this.s.time, w = .5 + .28 * Math.sin(t / 23) + .2 * Math.sin(t / 9.1 + 2); return Math.min(1.5, Math.max(.08, w * (this.s.rain > 0 ? 1.7 : 1))); },
  // กังหันน้ำต้องอยู่ในน้ำที่ไหลจากต้นน้ำ
  stream(x, y) { return this.water(x, y) && this.src[cellAt(x, y)] >= 0 && !this.blocked; },
  // กำลังผลิตของอาคารหนึ่งหลัง 0..1.5 พร้อมเหตุผล
  yieldOf(k, x, y) {
    if (k === 'solar') { const v = this.sun(); return [v, this.s.rain > 0 ? 'ฝนตก แดดไม่ออก' : v <= 0 ? 'กลางคืนไม่มีแดด' : v < .4 ? 'แดดอ่อน' : 'แดดดี']; }
    if (k === 'wind') { const h = Math.max(0, this.level(x, y)), v = this.breeze() * (1 + h * .3); return [v, (v < .35 ? 'ลมอ่อน' : v > 1 ? 'ลมแรง' : 'ลมพอดี') + (h ? ` อยู่สูง ${h} ชั้น` : '')]; }
    if (k === 'wheel') return this.stream(x, y) ? [this.s.rain > 0 ? 1.3 : 1, this.s.rain > 0 ? 'น้ำหลาก หมุนเร็ว' : 'น้ำไหลดี'] : [0, this.blocked ? 'แม่น้ำตัน น้ำไม่ไหล' : 'น้ำไม่ไหล'];
    if (k === 'biogen') return this.s.fuel > 0 ? [1, 'กำลังเผาเชื้อเพลิง'] : [0, this.bioFood() ? 'พักอยู่ ไฟสำรองยังพอ' : 'ไม่มีเชื้อเพลิง'];
    return [0, ''];
  },
  // เชื้อเพลิง: ใช้ไม้ก่อน หมดแล้วใช้กะหล่ำ เหลือกันไว้อย่างละ 5
  bioFood() { return (this.s.stock.wood || 0) > 5 ? 'wood' : (this.s.stock.lettuce || 0) > 5 ? 'lettuce' : null; },
  // ---------- วงสายไฟ ----------
  // ตู้ไฟอยู่ข้างลังหลัก ของที่ใช้ไฟต้องต่อถึงวงที่มีแหล่งไฟ แต่ละวงมีไฟสำรองของตัวเอง วงหลักคือวงที่ต่อถึงตู้ไฟ
  get grid() {
    const sp = this.spots, old = this._grid; if (old?.sp === sp) return old; const N = [{ k: 'home', x: -1, y: 0, w: 1, h: 1, id: 'home' }]; for (const k of ELEC) for (const [x, y, r] of sp[k] || []) { const [w, h] = this.size2(k, r); N.push({ k, x, y, w, h, r, id: x + ',' + y, u: this.cell(x, y).b.u }); }
    const E = [], up = N.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i]; return i; }, wires = []; for (let i = 1; i < N.length; i++) { for (let j = 0; j < i; j++) { const d = gap(N[i], N[j]); if (d <= reach(N[i], N[j])) E.push([d + (N[i].k === 'pole' || N[j].k === 'pole' ? 0 : .4), i, j]); } }
    E.sort((a, b) => a[0] - b[0]); for (const [, i, j] of E) { const a = root(i), b = root(j); if (a !== b) { up[a] = b; wires.push([N[i], N[j]]); } }
    /* สายใต้ดินที่เดินให้ของตั้งก่อนมีระบบสายไฟ ใช้เป็นทางสุดท้าย: ถ้ามีเสาหรือของในระยะ ให้โยงสายจริงให้เห็นก่อน */ for (let i = 1; i < N.length; i++) if (N[i].u && root(i) !== root(0)) up[root(i)] = root(0);
    const M = new Map(), at = new Map(); N.forEach((n, i) => { const r = root(i); if (!M.has(r)) M.set(r, { key: n.id, main: false, nodes: [], src: 0, bat: 0, e: 0 }); const t = M.get(r); t.nodes.push(n); if (!i) t.main = true; if (SOURCES.includes(n.k)) t.src++; if (n.k === 'battery') t.bat++; at.set(n.id, t); });
    const G = this._grid = { sp, nets: [...M.values()], at, wires, main: at.get('home') }, E0 = old ? old.nets.filter((t) => !t.main).map((t) => [t.key, t.e]) : Object.entries(this.s.isl || {}); for (const [k, e] of E0) { const t = at.get(k); if (t?.main) this.s.pw += e; else if (t) t.e += e; } return G;
  },
  netAt(x, y) { const o = this.root(x, y); return o && this.grid.at.get(o + '') || null; },
  // ต่อถึงแหล่งไฟแล้วหรือยัง (ก่อนมีระบบไฟ ทุกอย่างทำงานได้เลย)
  noElec(x, y) { const k = this.cell(x, y)?.b?.k; return !!BUILDS[k]?.free; },
  wired(x, y) { if (!this.s.features.power || this.noElec(x, y)) return true; const t = this.netAt(x, y); return !!t && (t.main || t.src > 0); },
  juice(x, y) { if (!this.s.features.power || this.noElec(x, y)) return true; const t = this.netAt(x, y); return !!t && (t.main ? this.s.pw : t.e) > 0; },
  pull(x, y, n) { if (!this.s.features.power) return; const t = this.netAt(x, y); if (!t || t.main) { this.drain(n); const o = this.root(x, y), k = o ? this.bld(...o).k : '?'; (this.by ||= {})[k] = (this.by[k] || 0) + n; } else t.e = Math.max(0, t.e - n); },
  devCell(id) { const k = { foi: 'tower', mo: 'kitchen', kuk: 'coop' }[id]; return this.spots[k]?.[0]?.slice(0, 2) || null; },
  // เครื่องที่ยังไม่ได้ต่อไฟ
  loose() { const L = []; if (this.s.features.power) for (const k of NEEDS) for (const [x, y] of this.spots[k] || []) if (!this.wired(x, y)) L.push([k, x, y]); return L; },
  // ลองวางตรงนี้แล้วสายจะไปถึงอะไร ใช้ตอนพรีวิว
  probe(k, x, y, r = 0, skip = '') { if (!ELEC.includes(k)) return null; const [w, h] = this.size2(k, r), n = { k, x, y, w, h }; let best = null; for (const t of this.grid.nets) for (const m of t.nodes) { const d = gap(n, m); if (d > reach(n, m) || m.id === skip) continue; const s = (t.main ? 0 : t.src ? 50 : 100) + d; if (!best || s < best.s) best = { s, m, ok: t.main || t.src > 0 || SOURCES.includes(k) }; } return best || { m: null, ok: false }; },
  // เดินสายใต้ดินให้ของที่ตั้งไว้ก่อนมีระบบสายไฟ จะได้ไม่ดับไปเฉยๆ
  prewire() { for (const n of this.grid.nets.filter((t) => !t.main).flatMap((t) => t.nodes)) this.cell(n.x, n.y).b.u = 1; this._spots = null; this._aux = null; },
  store() { return BASE_STORE + this.grid.main.bat * BUILDS.battery.store2 + (this.s.legacy ? 60 : 0); },
  // แหล่งที่จ่ายไฟได้จริงตอนนี้มีกี่แบบ
  kindsOn() { return SOURCES.filter((k) => this.spots[k]?.some(([x, y]) => this.netAt(x, y)?.main && this.yieldOf(k, x, y)[0] > .2)).length; },
  lit() { return !this.s.features.power || this.s.pw > 0; },
  batt(id) { return this.s.bat[id] ?? BOT_CAP; },
  uses(id) { return !!this.s.features.power && ['bot', 'drone'].includes(this.rt[id]?.type); },
  plugAt(id, x, y) { const h = this.home(id); return (x === h[0] && y === h[1]) || (this.bld(x, y)?.k === 'charger' && this.wired(x, y)); },
  drain(n) { if (this.s.features.power) { this.s.pw = Math.max(0, this.s.pw - n); this.used = (this.used || 0) + n; } },
  // เรียกตอนทำคำสั่งเสร็จ หุ่นที่ลอยได้กินไฟมากกว่า
  spend(r, op) {
    if (!this.uses(r.id) || !COST[op]) return; const e = this.batt(r.id), f = this.fx(r.id), n = COST[op] * (f.water ? 1.35 : 1) * (1 - f.save); this.s.bat[r.id] = Math.max(0, e - n);
    if (e > 0 && e - n <= 0) this.emit('flat', { id: r.id }); else if (e >= 20 && e - n < 20) this.emit('lowbat', { id: r.id });
  },
  tickPower(dt) {
    const s = this.s; if (!s.features.power) return; let gen = s.legacy ? OLD_GEN : 0; const out = {};
    const units = []; for (const k of SOURCES) { out[k] = 0; for (const [x, y] of this.spots[k] || []) { const [f, why] = this.yieldOf(k, x, y), v = f * BUILDS[k].gen, t = this.netAt(x, y), cap = 6 + t.bat * BUILDS.battery.store2; if (t.main) out[k] += v; else t.e = Math.min(cap, t.e + v * dt); units.push({ k, x, y, v, max: BUILDS[k].gen * (k === 'wind' ? 1.5 : k === 'wheel' ? 1.3 : 1), why, main: t.main, e: t.e, cap }); } gen += out[k]; }
    const cap = this.store(); if (s.fuel > 0) s.fuel -= dt * (this.spots.biogen?.length || 0); else if (this.spots.biogen && s.pw < cap * .35) { const f = this.bioFood(); if (f) { this.addStock(f, -1); s.fuel = f === 'wood' ? 14 : 6; this.emit('burn', { item: f }); } }
    let on = ''; for (const [x, y] of this.spots.lamp || []) { this.pull(x, y, .12 * dt); on += this.wired(x, y) && this.juice(x, y) ? 1 : 0; } if (this.isNight) for (const [x, y] of this.spots.street || []) this.pull(x, y, .04 * dt); if (on !== this._lamps) { this._lamps = on; this._aux = null; }
    s.pw = Math.min(cap, s.pw + gen * dt); let load = 0;
    for (const id in this.rt) {
      if (!this.uses(id)) continue; const r = this.rt[id], e = this.batt(id); let a = 0; if (e >= BOT_CAP) continue;
      if (!(r.act && ['fwd', 'back', 'home', 'seek'].includes(r.act.op)) && this.plugAt(id, r.x, r.y)) { const t = this.bld(r.x, r.y)?.k === 'charger' ? this.netAt(r.x, r.y) : null; if (t && !t.main) { a = Math.min(CHARGE * dt, t.e); t.e -= a; } else { a = Math.min(CHARGE * dt, s.pw); s.pw -= a; load += a; (this.by ||= {}).charge = (this.by.charge || 0) + a; } if (a < CRANK * dt) { a = CRANK * dt; } }
      if (s.fit[id]?.top === 'solar') a += this.sun() * .5 * dt; if (a) s.bat[id] = Math.min(BOT_CAP, e + a);
    }
    const u = (load + (this.used || 0)) / Math.max(dt, .001); this.used = 0; const by = { ...(this.pwr?.by || {}) }, w = Math.max(dt, .001); for (const k of new Set([...Object.keys(by), ...Object.keys(this.by || {})])) { by[k] = (by[k] || 0) * .96 + ((this.by?.[k] || 0) / w) * .04; if (by[k] < .005) delete by[k]; } this.by = {}; this.pwr = { gen, out, cap, use: (this.pwr?.use || 0) * .96 + u * .04, e: s.pw, units, by };
  },
};
