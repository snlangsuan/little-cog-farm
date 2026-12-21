// สายการผลิตฝั่งกติกา: เครื่องกินวัตถุดิบในถังรับ ทำตามสูตร แล้ววางของเสร็จไว้ในถาดออก
import { MACH, HOPPER, takes } from '../data/factory.js';
import { BUILDS } from '../data/builds.js';
import { PRODS, FEEDS, itemName } from '../data/items.js';
import { B, MAX_MACH } from '../data/blocks.js';
const NB = [[0, 1], [1, 0], [0, -1], [-1, 0]], sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const make = {
  // สถานะของเครื่องที่ช่องนี้ {in, out, r: สูตรที่กำลังทำ, t: เวลาที่ทำไปแล้ว, off}
  mach(x, y) { const b = this.cell(x, y).b; return (b.m ||= { in: {}, out: {}, r: null, t: 0 }); },
  *machs(k) { for (const m of k ? [k] : Object.keys(MACH)) for (const [x, y] of this.spots[m] || []) yield [m, x, y, this.mach(x, y)]; },
  canMake(k, m) { return MACH[k].rec.findIndex((r) => Object.keys(r.in).every((i) => (m.in[i] || 0) >= r.in[i])); },
  // เครื่องที่ติดกับช่องนี้ ช่องที่หันหน้าใส่มาก่อน
  beside(x, y, dir = 0) { const L = []; for (let i = 0; i < 4; i++) { const [a, b] = NB[(dir + i) % 4], o = this.root(x + a, y + b); if (!o) continue; const k = this.bld(...o).k; if (MACH[k] && !L.some((q) => q[1] === o[0] && q[2] === o[1])) L.push([k, ...o, this.mach(...o)]); } return L; },
  goto(id, k, op) { const r = this.rt[id]; return this.route(id, (x, y) => NB.some(([a, b]) => { const o = this.root(x + a, y + b); if (!o || this.bld(...o).k !== k) return false; const m = op && this.mach(...o); return op === 'put' ? this.canFeed(r, k, m) : op === 'get' ? sum(m.out) > 0 : true; })); },
  tickMake(dt) {
    for (const [k, x, y, m] of this.machs()) {
      if (m.r == null) { m.off = !this.wired(x, y) ? 2 : 0; continue; }   // เริ่มรอบใหม่เมื่อไรอยู่ที่กระดานของเครื่อง
      m.off = !this.wired(x, y) ? 2 : !this.juice(x, y) ? 1 : 0; if (m.off) continue; this.pull(x, y, MACH[k].use * dt); m.t += dt; const r = MACH[k].rec[m.r]; if (m.t < r.time) continue;
      m.out[r.out] = (m.out[r.out] || 0) + 1; m.r = null; m.t = 0; this.s.seen[r.out] = 1; this.emit('fx', { ev: 'make', x, y, item: r.out }); this.count('make', { item: r.out, via: k, x, y });
    }
  },
  // คืนของในเครื่องเข้าที่เก็บตอนรื้อหรือย้าย
  emptyMach(k, x, y) { const m = this.cell(x, y).b?.m; if (!m) return; const o = { ...m.in }; for (const i in m.out) o[i] = (o[i] || 0) + m.out[i]; if (m.r != null) for (const i in MACH[k].rec[m.r].in) o[i] = (o[i] || 0) + MACH[k].rec[m.r].in[i]; for (const i in o) if (o[i]) this.addStock(i, o[i]); },
  // หยิบไม่ได้เพราะคลังไม่มี: บอกด้วยว่าตอนนี้ของอยู่ที่ไหน
  whereIs(i) {
    const no = `ในคลังไม่มี${itemName(i)}`; for (const [k, , , m] of this.machs()) if (m.out[i]) return `${no} แต่ค้างอยู่ที่${BUILDS[k].name} ${m.out[i]} ชิ้น ให้หุ่นไปรับมาเก็บก่อน`;
    for (const id in this.rt) if (this.rt[id].bag?.[i]) return `${no} อยู่ในตะกร้าของ ${this.nameOf(id)} รอเอาไปเก็บ`; const k = Object.keys(MACH).find((q) => MACH[q].rec.some((r) => r.out === i) && this.spots[q]); return k && k !== 'kitchen' ? `${no} ${BUILDS[k].name}ยังทำไม่เสร็จหรือของในคิวไม่พอ` : no;
  },
  doTake(r, b) {
    if (!this.dropOK(r.id, r.x, r.y)) return ['ต้องยืนติดกับที่เก็บของก่อนหยิบ']; const room = this.bagCap(r.id) - this.bagCount(r), have = this.s.stock[b.item] || 0; if (room <= 0) return ['ตะกร้าเต็มแล้ว เอาของไปเก็บก่อน']; if (!have) return [this.whereIs(b.item), 1];
    const n = Math.min(b.n, room, have); this.addStock(b.item, -n); r.bag[b.item] = (r.bag[b.item] || 0) + n; return [null, 0, { item: b.item, n }];
  },
  doLoad(r, b) {
    const L = this.beside(r.x, r.y, r.dir).filter((q) => !b?.m || q[0] === b.m); if (!L.length) return ['ต้องยืนติดกับเครื่องก่อน']; let full = 0;
    for (const [k, x, y, m] of L) { let n = 0; for (const i of takes(k)) { const a = Math.min(r.bag[i] || 0, HOPPER - (m.in[i] || 0)); if (r.bag[i] && a <= 0) full = 1; if (a > 0) { m.in[i] = (m.in[i] || 0) + a; if (!(r.bag[i] -= a)) delete r.bag[i]; n += a; } } if (n) return [null, 0, { via: k, n, ax: x, ay: y }]; }
    return [full ? 'คิวของเครื่องเต็มแล้ว' : 'ในตะกร้าไม่มีของที่เครื่องนี้ใช้', 1];
  },
  doUnload(r, b) {
    const L = this.beside(r.x, r.y, r.dir).filter((q) => !b?.m || q[0] === b.m); if (!L.length) return ['ต้องยืนติดกับเครื่องก่อน']; let room = this.bagCap(r.id) - this.bagCount(r); if (room <= 0) return ['ตะกร้าเต็มแล้ว'];
    for (const [k, x, y, m] of L) { let n = 0; for (const i in m.out) { const a = Math.min(m.out[i], room); if (a > 0) { r.bag[i] = (r.bag[i] || 0) + a; room -= a; n += a; if (!(m.out[i] -= a)) delete m.out[i]; } } if (n) return [null, 0, { via: k, n, ax: x, ay: y }]; } return ['ยังไม่มีของที่ทำเสร็จ', 1];
  },
  // ---------- กระดานของเครื่อง ----------
  // เครื่องที่วางใหม่ได้กระดานพร้อมคำสั่งตั้งต้น: ทำซ้ำตลอดไป > ผลิตอะไรก็ได้ที่ของในคิวพอ
  addMach(x, y) {
    const b = this.cell(x, y).b, D = this.s.devs; if (!b.id || !D[b.id]) { let i = 1; while (D['P' + i] && i < MAX_MACH) i++; b.id = 'P' + i; D[b.id] = { k: b.k, progs: [{ main: [B.forever(B.make())], fn: [] }, { main: [], fn: [] }, { main: [], fn: [] }], slot: 0, on: true }; }
    this.initRt(b.id); Object.assign(this.rt[b.id], { x, y }); return b.id;
  },
  dropMach(id) { this.stop(id, true); delete this.s.devs[id]; delete this.rt[id]; if (this.s.names) delete this.s.names[id]; this.emit('unmach', { id }); },
  machOf(id) { const r = this.rt[id]; if (!['kitchen', 'coop'].includes(r.type)) return this.mach(r.x, r.y); const p = this.spots[r.type]?.[0]; return p ? this.mach(p[0], p[1]) : { in: {}, out: {}, r: null, t: 0 }; },
  // เติมรางจากคิว คืน [อาหาร, เหตุผลที่เติมไม่ได้] อะไรก็ได้ = เลือกที่ได้ไข่มากสุดก่อน
  feedFrom(id, crop) { const m = this.machOf(id), k = crop === 'any' ? Object.keys(FEEDS).sort((a, b) => FEEDS[b].eggs - FEEDS[a].eggs).find((q) => m.in[q]) : crop; if (!k) return [k, 'ในคิวไม่มีอาหารไก่ รอหุ่นมาส่ง']; if (!m.in[k]) return [k, `ในคิวไม่มี${itemName(k)} รอหุ่นมาส่ง`]; if (!--m.in[k]) delete m.in[k]; return [k, null]; },
  // กวาดของในรังลงถาด อย่างละไม่เกิน HOPPER คืน [ไข่, มูล]
  sweepNest(id) { const m = this.machOf(id), k = this.s.coop, put = (i, n) => { const a = Math.min(n, HOPPER - (m.out[i] || 0)); if (a > 0) { m.out[i] = (m.out[i] || 0) + a; this.s.seen[i] = 1; } return Math.max(0, a); }, e = put('egg', k.eggs), d = put('manure', k.man || 0); k.eggs -= e; k.man = (k.man || 0) - d; return [e, d]; },
  // ครัวลงมือหนึ่งจาน: หักของจากคิว คืน [จาน, เหตุผลที่ยังทำไม่ได้]
  startCook(id, out) {
    const m = this.machOf(id), R = MACH.kitchen.rec, ok = (r) => Object.keys(r.in).every((q) => (m.in[q] || 0) >= r.in[q]), r = out === 'any' ? R.find((q) => this.s.dishes.includes(q.out) && ok(q)) : R.find((q) => q.out === out); if (sum(m.out) >= HOPPER) return [out, 'ถาดเต็มแล้ว รอหุ่นมารับจาน'];
    if (!r) return [out, 'ในคิวยังมีของไม่พอสักจาน รอหุ่นมาส่ง']; for (const n in r.in) if ((m.in[n] || 0) < r.in[n]) return [r.out, `ในคิวยังขาด${itemName(n)} รอหุ่นมาส่ง`]; for (const n in r.in) if (!(m.in[n] -= r.in[n])) delete m.in[n]; return [r.out, null];
  },
  // เริ่มผลิตหนึ่งรอบ คืนเหตุผลถ้าเริ่มไม่ได้
  startMake(id, out) {
    const k = this.s.devs[id].k, m = this.machOf(id), R = MACH[k].rec, ok = (r) => Object.keys(r.in).every((q) => (m.in[q] || 0) >= r.in[q]), i = out === 'any' ? this.canMake(k, m) : R.findIndex((r) => r.out === out && ok(r)) < 0 ? R.findIndex((r) => r.out === out) : R.findIndex((r) => r.out === out && ok(r)); if (sum(m.out) >= HOPPER) return 'ถาดของเสร็จเต็ม รอหุ่นมารับ';
    if (i < 0) return 'ในคิวยังไม่มีของพอผลิต'; for (const n in R[i].in) if ((m.in[n] || 0) < R[i].in[n]) return `รอ${itemName(n)}`; for (const n in R[i].in) if (!(m.in[n] -= R[i].in[n])) delete m.in[n]; m.r = i; m.t = 0; return null;
  },
  // หุ่นจะส่งหรือรับของที่เครื่องชนิดนี้ได้ไหม
  canFeed(r, k, m) { return takes(k).some((i) => r.bag[i] && (m.in[i] || 0) < HOPPER); },
  whyNot(r, b) {
    const L = [...this.machs(b.m)], N = BUILDS[b.m].name; if (!L.length) return null;
    if (b.op === 'put') return !takes(b.m).some((i) => r.bag[i]) ? `ในตะกร้าไม่มีของที่${N}ใช้` : L.some((q) => this.canFeed(r, b.m, q[3])) ? null : `คิวของ${N}เต็มแล้ว`;
    return this.bagCount(r) >= this.bagCap(r.id) ? 'ตะกร้าเต็มแล้ว' : L.some((q) => sum(q[3].out)) ? null : `${N}ยังไม่มีของเสร็จ`;
  },
  madeSeen() { return Object.keys(PRODS).filter((k) => k !== 'fert' && this.s.seen[k]); },
  machName: (k) => BUILDS[k].name,
};
