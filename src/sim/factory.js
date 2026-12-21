// สายการผลิตฝั่งกติกา: เครื่องกินวัตถุดิบในถังรับ ทำตามสูตร แล้ววางของเสร็จไว้ในถาดออก
import { MACH, HOPPER, takes } from '../data/factory.js';
import { BUILDS } from '../data/builds.js';
import { PRODS, FEEDS, itemName } from '../data/items.js';
import { B, MAX_MACH } from '../data/blocks.js';
const BSPEED = 1.2, BGAP = .45, NB = [[0, 1], [1, 0], [0, -1], [-1, 0]], sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export const make = {
  // สถานะของเครื่องที่ช่องนี้ {in, out, r: สูตรที่กำลังทำ, t: เวลาที่ทำไปแล้ว, off}
  mach(x, y) { const b = this.cell(x, y).b; return (b.m ||= { in: {}, out: {}, r: null, t: 0 }); },
  *machs(k) { for (const m of k ? [k] : Object.keys(MACH)) for (const [x, y] of this.spots[m] || []) yield [m, x, y, this.mach(x, y)]; },
  canMake(k, m) { return MACH[k].rec.findIndex((r) => Object.keys(r.in).every((i) => (m.in[i] || 0) >= r.in[i])); },
  // เครื่องที่ติดกับช่องนี้ ช่องที่หันหน้าใส่มาก่อน
  beside(x, y, dir = 0) { const L = []; for (let i = 0; i < 4; i++) { const [a, b] = NB[(dir + i) % 4], o = this.root(x + a, y + b); if (!o) continue; const k = this.bld(...o).k; if (MACH[k] && !L.some((q) => q[1] === o[0] && q[2] === o[1])) L.push([k, ...o, this.mach(...o)]); } return L; },
  goto(id, k, op, item) { const r = this.rt[id], has = (m) => (item && item !== 'any' ? (m.out[item] || 0) > 0 : sum(m.out) > 0); return this.route(id, (x, y) => NB.some(([a, b]) => { const o = this.root(x + a, y + b); if (!o || this.bld(...o).k !== k) return false; const m = op && this.mach(...o); return op === 'put' ? this.canFeed(r, k, m) : op === 'get' ? has(m) : true; })); },
  tickMake(dt) {
    for (const [k, x, y, m] of this.machs()) {
      if (m.r == null) { m.off = !this.wired(x, y) ? 2 : 0; continue; }   // เริ่มรอบใหม่เมื่อไรอยู่ที่กระดานของเครื่อง
      m.off = !this.wired(x, y) ? 2 : !this.juice(x, y) ? 1 : MACH[k].sun && (this.isNight || this.s.rain > 0) ? 3 : MACH[k].bees && !this.blooms(x, y) ? 4 : 0; if (m.off) continue; this.pull(x, y, MACH[k].use * dt); m.t += dt * (MACH[k].bees ? .5 + Math.min(20, this.blooms(x, y)) * .05 : 1); const r = MACH[k].rec[m.r]; if (m.t < r.time) continue;
      m.out[r.out] = (m.out[r.out] || 0) + 1; m.r = null; m.t = 0; this.s.seen[r.out] = 1; this.madeN(r.out); this.emit('fx', { ev: 'make', x, y, item: r.out }); this.count('make', { item: r.out, via: k, x, y });
    }
  },
  // สายพาน: ช่องที่ด้านหลังชิดเครื่องคือหัวสาย เดินตามลูกศรของแต่ละช่องจนสุด ช่องถัดไปถ้าเป็นเครื่องคือปลายทาง
  belts() {
    if (this._belts?.sp === this.spots) return this._belts.L; const L = [];
    for (const [x, y] of this.spots.belt || []) {
      const d = this.cell(x, y).b.r || 0, o = this.root(x - NB[d][0], y - NB[d][1]), sk = o && this.bld(...o).k; if (!MACH[sk] || sk === 'depot') continue;
      const path = [[x, y]], seen = new Set([x + ',' + y]); let cx = x, cy = y, dd = d, end = null;
      for (;;) { const nx = cx + NB[dd][0], ny = cy + NB[dd][1], b = this.bld(nx, ny); if (b?.k === 'belt' && !seen.has(nx + ',' + ny)) { seen.add(nx + ',' + ny); path.push([nx, ny]); cx = nx; cy = ny; dd = b.r || 0; continue; } end = this.root(nx, ny); break; }
      const dk = end && this.bld(...end).k, ok = MACH[dk] && dk !== 'depot' && (end[0] !== o[0] || end[1] !== o[1]);
      L.push({ h: x + ',' + y, path, src: [sk, ...o], dst: ok ? [dk, ...end] : null, dir: dd });
    }
    this._belts = { sp: this.spots, L }; return L;
  },
  tickBelt(dt) {
    const s = this.s; if (!this.spots.belt && !s.convey?.length) return; const C = this.belts(), by = {}, Q = (s.convey ||= []), cd = (this._bcd ||= {});
    for (const c of C) {
      by[c.h] = c; c.on = false; if (!c.dst) continue; const [, sx, sy] = c.src, [dk, dx, dy] = c.dst; if (!this.wired(sx, sy) || !this.juice(sx, sy)) continue; c.on = true; this.pull(sx, sy, .03 * dt);
      if ((cd[c.h] = (cd[c.h] || 0) - dt) > 0) continue; const sm = this.mach(sx, sy), dm = this.mach(dx, dy), fly = (i) => Q.filter((q) => q.h === c.h && q.i === i).length;
      const i = Object.keys(sm.out).find((i) => sm.out[i] > 0 && takes(dk).includes(i) && (dm.in[i] || 0) + fly(i) < HOPPER); if (!i || Q.some((q) => q.h === c.h && q.p < BGAP)) continue;
      if (!--sm.out[i]) delete sm.out[i]; Q.push({ i, h: c.h, p: 0 }); cd[c.h] = .6;
    }
    for (const q of Q) {
      const c = by[q.h]; if (!c?.dst) { const sm = c && this.cell(c.src[1], c.src[2]).b?.m; if (sm) sm.out[q.i] = (sm.out[q.i] || 0) + 1; else this.addStock(q.i, 1); q.done = 1; continue; }
      if (!c.on) continue; const L = c.path.length, ahead = Q.filter((o) => o !== q && !o.done && o.h === q.h && o.p > q.p).reduce((m, o) => Math.min(m, o.p), Infinity);
      q.p = Math.min(q.p + dt * BSPEED, L, ahead - BGAP); if (q.p < L) continue;
      const dm = this.mach(c.dst[1], c.dst[2]); if ((dm.in[q.i] || 0) >= HOPPER) continue; dm.in[q.i] = (dm.in[q.i] || 0) + 1; q.done = 1; this.stat('belt', 1); this.count('belt', { item: q.i });
    }
    if (Q.some((q) => q.done)) s.convey = Q.filter((q) => !q.done);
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
    for (const [k, x, y, m] of L) { if (k === 'depot') { const n = this.depotLoad(r); if (n) return [null, 0, { via: k, n, ax: x, ay: y }]; continue; } let n = 0; for (const i of takes(k)) { const a = Math.min(r.bag[i] || 0, HOPPER - (m.in[i] || 0)); if (r.bag[i] && a <= 0) full = 1; if (a > 0) { m.in[i] = (m.in[i] || 0) + a; if (!(r.bag[i] -= a)) delete r.bag[i]; n += a; } } if (n) return [null, 0, { via: k, n, ax: x, ay: y }]; }
    return [full ? 'คิวของเครื่องเต็มแล้ว' : 'ในตะกร้าไม่มีของที่เครื่องนี้ใช้', 1];
  },
  doUnload(r, b) {
    const L = this.beside(r.x, r.y, r.dir).filter((q) => !b?.m || q[0] === b.m); if (!L.length) return ['ต้องยืนติดกับเครื่องก่อน']; let room = this.bagCap(r.id) - this.bagCount(r); if (room <= 0) return ['ตะกร้าเต็มแล้ว'];
    for (const [k, x, y, m] of L) { let n = 0; for (const i in m.out) { if (b?.item && b.item !== 'any' && i !== b.item) continue; const a = Math.min(m.out[i], room); if (a > 0) { r.bag[i] = (r.bag[i] || 0) + a; room -= a; n += a; if (!(m.out[i] -= a)) delete m.out[i]; } } if (n) return [null, 0, { via: k, n, ax: x, ay: y }]; } return ['ยังไม่มีของที่ทำเสร็จ', 1];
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
  sweepNest(id) { const m = this.machOf(id), k = this.s.coop, put = (i, n) => { const a = Math.min(n, HOPPER - (m.out[i] || 0)); if (a > 0) { m.out[i] = (m.out[i] || 0) + a; this.s.seen[i] = 1; this.madeN(i, a); } return Math.max(0, a); }, e = put('egg', k.eggs), d = put('manure', k.man || 0); k.eggs -= e; k.man = (k.man || 0) - d; return [e, d]; },
  // ครัวลงมือหนึ่งจาน: หักของจากคิว คืน [จาน, เหตุผลที่ยังทำไม่ได้]
  startCook(id, out) {
    const m = this.machOf(id), R = MACH.kitchen.rec, ok = (r) => Object.keys(r.in).every((q) => (m.in[q] || 0) >= r.in[q]), r = out === 'any' ? R.find((q) => this.s.dishes.includes(q.out) && ok(q)) : R.find((q) => q.out === out); if (sum(m.out) >= HOPPER) return [out, 'ถาดเต็มแล้ว รอหุ่นมารับจาน'];
    if (!r) return [out, 'ในคิวยังมีของไม่พอสักจาน รอหุ่นมาส่ง']; for (const n in r.in) if ((m.in[n] || 0) < r.in[n]) return [r.out, `ในคิวยังขาด${itemName(n)} รอหุ่นมาส่ง`]; for (const n in r.in) if (!(m.in[n] -= r.in[n])) delete m.in[n]; return [r.out, null];
  },
  // เริ่มผลิตหนึ่งรอบ คืนเหตุผลถ้าเริ่มไม่ได้
  // พืชที่มีดอกให้ผึ้งรอบรัง: ผักที่ยังไม่สุกและไม้ผลในระยะของรัง (จำไว้ 5 วินาที)
  blooms(x, y) { const C = (this._bl ||= {}), key = x + ',' + y, now = this.s.time; if (C[key] && now - C[key].t < 5 && now >= C[key].t) return C[key].n; const R = BUILDS.hive.r; let n = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const c = this.soil(x + i, y + j); if (!c) continue; if (c.c && c.g < 1) n++; else if (c.b?.k === 'ftree') n += 3; } C[key] = { t: now, n }; return n; },
  startMake(id, out) {
    const k = this.s.devs[id].k, m = this.machOf(id), R = MACH[k].rec, ok = (r) => Object.keys(r.in).every((q) => (m.in[q] || 0) >= r.in[q]), i = out === 'any' ? this.canMake(k, m) : R.findIndex((r) => r.out === out && ok(r)) < 0 ? R.findIndex((r) => r.out === out) : R.findIndex((r) => r.out === out && ok(r)); if (sum(m.out) >= HOPPER) return 'ถาดของเสร็จเต็ม รอหุ่นมารับ';
    if (i < 0) return 'ในคิวยังไม่มีของพอผลิต'; for (const n in R[i].in) if ((m.in[n] || 0) < R[i].in[n]) return `รอ${itemName(n)}`; for (const n in R[i].in) if (!(m.in[n] -= R[i].in[n])) delete m.in[n]; m.r = i; m.t = 0; return null;
  },
  // หุ่นจะส่งหรือรับของที่เครื่องชนิดนี้ได้ไหม
  canFeed(r, k, m) { return takes(k).some((i) => r.bag[i] && (k === 'depot' || (m.in[i] || 0) < HOPPER)); },
  whyNot(r, b) {
    const L = [...this.machs(b.m)], N = BUILDS[b.m].name; if (!L.length) return null;
    if (b.m === 'depot' && b.op === 'put' && !this.rounds?.length) return 'ยังไม่มีรถมารับของ รอรอบส่งออกถัดไป';
    if (b.op === 'put') return !takes(b.m).some((i) => r.bag[i]) ? `ในตะกร้าไม่มีของที่${N}ใช้` : L.some((q) => this.canFeed(r, b.m, q[3])) ? null : `คิวของ${N}เต็มแล้ว`;
    const one = b.item && b.item !== 'any'; return this.bagCount(r) >= this.bagCap(r.id) ? 'ตะกร้าเต็มแล้ว' : L.some((q) => (one ? q[3].out[b.item] : sum(q[3].out))) ? null : (one ? `${N}ยังไม่มี${itemName(b.item)}ที่ทำเสร็จ` : `${N}ยังไม่มีของเสร็จ`);
  },
  madeSeen() { return Object.keys(PRODS).filter((k) => k !== 'fert' && this.s.seen[k]); },
  machName: (k) => BUILDS[k].name,
};
