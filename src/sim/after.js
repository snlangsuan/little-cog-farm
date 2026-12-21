// ภาคต่อหลังจบงานส่งออกชุดแรก (ผูกเข้ากับ Sim แบบเดียวกับ endgame): บทเนื้อเรื่องต่อและภารกิจท้าทาย
// ความคืบหน้านับจากตัวนับของไร่ เทียบกับค่าที่จดไว้ตอนเริ่มบท/เริ่มขั้น (base) ของที่ทำไว้ก่อนเริ่มจึงไม่นับ
import { AFTER, TASKS, taskTier, UNLOCKS } from '../data/after.js';
import { PRODS, DISHES, SHOP, itemName } from '../data/items.js';
import { BUILDS } from '../data/builds.js';
import { PARTS } from '../data/parts.js';
import { DEVICES } from '../data/blocks.js';
import { FEATS, FEAT_PAY } from '../data/feats.js';

const DAY = 300;
const sum = (L, f) => L.reduce((a, k) => a + f(k), 0);

export const after = {
  // สถานะภาคต่อ: เริ่มเมื่อเล่นงานส่งออกชุดแรกจบ (sagaDone)
  get af() { const e = this.eg; if (!e || !this.sagaDone) return null; if (!e.af) { e.af = { i: 0, base: this.snap(), told: {}, t: {}, tb: {}, parts: [], devs: [] }; for (const T of TASKS) { e.af.t[T.id] = 0; e.af.tb[T.id] = this.snap(); } } return e.af; },
  snap() { const e = this.eg; return { full: e?.done || 0, made: { ...(this.s.made || {}) }, stats: { ...(this.s.stats || {}) }, storm: e?.stormOk || 0 }; },
  // ความคืบหน้าของเป้าหมายหนึ่งข้อ: [ทำได้, ต้องการ]
  goalVal(g, b) {
    const e = this.eg, s = this.s, M = s.made || {}, dm = (k) => (M[k] || 0) - (b.made[k] || 0);
    switch (g.k) {
      case 'full': return [e.done - b.full, g.n];
      case 'streak': return [e.streak || 0, g.n];
      case 'rank': return [e.rank, g.n];
      case 'made': return [sum(g.items || [g.item], dm), g.n];
      case 'prods': return [sum(Object.keys(PRODS), dm), g.n];
      case 'dishes': return [sum(Object.keys(DISHES), dm), g.n];
      case 'menus': { const L = s.dishes; return [L.filter((k) => dm(k) >= g.n).length, L.length]; }
      case 'stat': return [(s.stats[g.s] || 0) - (b.stats[g.s] || 0), g.n];
      case 'mach': return [Object.keys(s.devs).filter((id) => /^P\d/.test(id)).length, g.n];
      case 'build': return [(this.spots[g.item] || []).length, g.n];
      case 'storm': return [(e.stormOk || 0) - b.storm, g.n];
      case 'pw': return [Math.floor((e.pwBest || 0) / DAY * 10) / 10, g.n];
      case 'tasks': return [TASKS.filter((T) => (this.af.t[T.id] || 0) >= 1).length, g.n];
    }
    return [0, g.n || 1];
  },
  goalMet(g, b) { const [a, n] = this.goalVal(g, b); return a >= n; },
  get afCur() { const a = this.af; return a && AFTER[a.i] || null; },
  // ภารกิจท้าทายขั้นที่ผ่านแล้ว เช่น 'exp.0'
  tierDone(tid) { const a = this.af; if (!a) return false; const [id, t] = tid.split('.'); return (a.t[id] || 0) > Number(t); },
  // อัปเกรดร้านขั้นนี้ยังล็อคอยู่ไหม คืนภารกิจที่ต้องผ่านก่อน
  shopNeed(it, lv) { const tid = it.need?.[lv]; if (!tid || this.tierDone(tid)) return null; const [id, t] = tid.split('.'); const T = TASKS.find((x) => x.id === id); return { task: T, tier: Number(t) }; },
  partOpen(p) { return !p.after || !!this.af?.parts.includes(p.id); },
  devOpen(id) { return !DEVICES[id]?.after || !!this.af?.devs.includes(id); },
  afGrant(r) {
    const a = this.af, got = { builds: [], parts: [], devs: [], shop: r.shop ? [r.shop] : [], coins: r.coins || 0 };
    for (const k of r.builds || []) if (BUILDS[k] && !this.s.builds.includes(k)) { this.s.builds.push(k); got.builds.push(k); }
    for (const p of r.parts || []) if (PARTS.find((q) => q.id === p) && !a.parts.includes(p)) { a.parts.push(p); got.parts.push(p); }
    for (const d of r.devs || []) if (DEVICES[d] && !a.devs.includes(d)) { a.devs.push(d); got.devs.push(d); }
    if (got.coins) this.coins(got.coins); return got;
  },
  // ความสำเร็จ: ตรวจทุก 2 วินาที ปลดแล้วได้เหรียญ (และชื่อเสียงถ้ามีระบบแล้ว)
  // พืชที่ปลดตามเป้า: [ทำได้, ต้องการ]
  growVal(u) { const s = this.s, g = u.g, v = g.k === 'plant' ? s.planted?.[g.item] : g.k === 'sell' ? s.sold?.[g.item] : g.k === 'chap' ? this.af?.i : 0; return [Math.min(g.n, v || 0), g.n]; },
  growOpen(u) { const G = u.give, s = this.s; return (G.crops || []).every((k) => s.crops.includes(k)) && (G.builds || []).every((k) => s.builds.includes(k)); },
  tickGrows() {
    const s = this.s; for (const u of UNLOCKS) { if (this.growOpen(u)) continue; const [v, n] = this.growVal(u); if (v < n) continue;
      for (const k of u.give.crops || []) if (!s.crops.includes(k)) s.crops.push(k); for (const k of u.give.builds || []) if (!s.builds.includes(k)) s.builds.push(k); for (const k of u.give.dishes || []) if (!s.dishes.includes(k)) s.dishes.push(k);
      this.emit('grow', { id: u.id }); }
  },
  featVal(f) { return Math.min(f.n, f.v(this) || 0); },
  tickFeats(dt) {
    if ((this.fT = (this.fT || 0) + dt) < 2) return; this.fT = 0; this.tickGrows(); const F = (this.s.feat ||= {});
    for (const f of FEATS) if (!F[f.id] && this.featVal(f) >= f.n) { F[f.id] = Math.round(this.s.day ?? 0) + 1; this.coins(FEAT_PAY.coins); if (this.eg) this.addRep(FEAT_PAY.rep); this.emit('feat', { id: f.id }); }
  },
  tickAfter(dt) {
    const e = this.eg; if (!e) return; const s = this.s;
    // ไฟไม่ขาด: นับเวลาที่ไฟสำรองไม่หมดติดกัน
    if (s.features.power) { if (s.pw > .5) e.pwRun = (e.pwRun || 0) + dt; else e.pwRun = 0; e.pwBest = Math.max(e.pwBest || 0, e.pwRun); }
    const a = this.af; if (!a || (this.afT = (this.afT || 0) + dt) < 1) return; this.afT = 0;
    // ของรางวัลที่เพิ่มเข้าเกมทีหลัง: บทและขั้นที่ผ่านไปแล้วได้ของครบเสมอ (ไม่จ่ายเงินซ้ำ)
    if (!this.afSync) { this.afSync = 1; for (const q0 of AFTER.slice(0, a.i)) this.afGrant({ ...q0.reward, coins: 0 }); for (const T of TASKS) T.tiers.slice(0, a.t[T.id] || 0).forEach((d) => this.afGrant({ ...d.reward, coins: 0 })); }
    const q = AFTER[a.i]; if (q) { if (!a.told[q.id]) { a.told[q.id] = 1; a.base = this.snap(); this.emit('after', { start: a.i }); } else if (q.goals.every((g) => this.goalMet(g, a.base))) { const got = this.afGrant(q.reward || {}); a.i++; this.emit('after', { done: a.i - 1, got }); } }
    for (const T of TASKS) { const t = a.t[T.id] || 0, d = T.tiers[t]; if (!d) continue; if (this.goalMet(d, a.tb[T.id])) { a.t[T.id] = t + 1; a.tb[T.id] = this.snap(); const got = this.afGrant(d.reward || {}); this.emit('after', { task: T.id, tier: t, got }); } }
  },
};
