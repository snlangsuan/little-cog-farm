// หลังจบเรื่องหลัก: งานใหญ่ เหตุการณ์บนดาว ชื่อเสียง และสมุดสะสม (ผูกเข้ากับ Sim แบบเดียวกับ power)
import { ITEMS, DISHES, PRODS, FRUITS, FRUIT, itemName } from '../data/items.js';
import { DEPOT } from '../data/factory.js';
import { PARTS } from '../data/parts.js';
import { FINDS, X0, Y0, X1, Y1, isDock, cellAt } from '../data/terrain.js';
import { BUILDS } from '../data/builds.js';
import { CLIENTS, OLD_PL, STORY_CT, EXPORT, SEASONS, SEASON_LEN, CROP_SEASON, RANKS, rankAt, EVENTS, EV_GAP, EV_WARN, STORM_LOSS, SNOW_LOSS, PEST_SPREAD, BOOK, STAMP_REP, BOOK_DONE } from '../data/endgame.js';

const DAY = 300;   // เท่ากับ DAY ใน sim.js
const pick = (L) => L[Math.floor(Math.random() * L.length)];
const sumOf = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export const endgame = {
  get eg() {
    const e = this.s.eg || null; if (!e) return null;
    if (!e.v2) { e.v2 = 1; for (const c of [e.cur, ...(e.offers || [])]) if (c?.pl) { c.who = OLD_PL[c.pl] || 'jaem'; c.title = c.story != null ? STORY_CT[c.story]?.title : CLIENTS[c.who].jobs[0]; delete c.pl; } e.offers = []; }
    // รุ่นที่จุดขนส่งมีลานเดียว (2x2): ย้ายใบสั่งเข้าลานแรก แล้ววางจุดขนส่งแบบสองลานที่ขอบดาวใหม่
    if (!e.v4) { e.v4 = 1; e.bays = [{ cur: e.cur || null, nextAt: e.nextAt || 0 }, { cur: null, nextAt: 0 }]; delete e.cur; delete e.nextAt; this.s.builds = this.s.builds.filter((k) => k !== 'depot'); for (const [x, y, r] of this.spots.depot || []) { const [w, h] = r % 2 ? [2, 2] : [2, 2]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.cell(x + i, y + j)?.b) this.cell(x + i, y + j).b = null; } this._spots = null; this._aux = null; this.placeDepot(); e.dsz = `${BUILDS.depot.w}x${BUILDS.depot.h}`; }
    // ขนาดจุดขนส่งเปลี่ยน (4x2 > 4x4): รื้อของเก่าแล้ววางใหม่ที่ขอบดาว
    const sz = `${BUILDS.depot.w}x${BUILDS.depot.h}`; if (e.dsz !== sz) { const [ow, oh] = (e.dsz || '4x2').split('x').map(Number); for (const [x, y, r] of this.spots.depot || []) { const [w, h] = r % 2 ? [oh, ow] : [ow, oh]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.inside(x + i, y + j) && this.cell(x + i, y + j); if (c?.b && ['depot', 'part'].includes(c.b.k)) c.b = null; } } this._spots = null; this._aux = null; e.dsz = sz; this.placeDepot(); }
    return e;
  },
  get now() { return this.s.day * DAY + this.s.time; },
  // เปิดบทพิเศษ: เรียกครั้งเดียวหลังจบเรื่องหลัก
  egStart() {
    if (this.s.eg) return;
    this.s.eg = { v2: 1, v4: 1, dsz: `${BUILDS.depot.w}x${BUILDS.depot.h}`, i: 0, bays: [{ cur: null, nextAt: 0 }, { cur: null, nextAt: 0 }], offers: [], rep: 0, rank: 0, done: 0, fail: 0, ev: {}, evOn: false, evSeen: {}, stamps: {}, drops: [], dn: 0, nextAt: 0 };
    this.placeDepot(); this.scanStamps(true); this.emit('eg', {});
  },
  // ---------- จุดขนส่ง: รถจากเมืองมารับของตามใบสั่งเป็นรอบ ----------
  // จุดขนส่งตั้งไว้ให้ที่ขอบดาว (รถขับขึ้นลงทางขอบ) มีสองลานจอด รับใบสั่งได้พร้อมกันสองใบ เลือกที่ว่างใกล้บ้านที่สุด ที่ดินที่เป็นของเราก่อน
  placeDepot() {
    if (this.spots.depot) return; const L = [], ok = (x, y) => this.inside(x, y) && !isDock(x, y) && !this.solid.has(cellAt(x, y)) && !this.water(x, y) && this.level(x, y) === 0 && !this.cell(x, y).c && !this.find4(x, y) && (!this.cell(x, y).b || BUILDS[this.cell(x, y).b.k].wild);
    const add = (x, y, r) => { const [w, h] = this.size2('depot', r), C = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) C.push([x + i, y + j]); if (C.every(([a, b]) => ok(a, b))) L.push([x, y, r, Math.hypot(x + w / 2, y + h / 2) + (C.every(([a, b]) => this.owned(a, b)) ? 0 : 100), C]); };
    for (let x = X0; x <= X1; x++) { add(x, Y0, 0); add(x, Y1 - 1, 2); } for (let y = Y0; y <= Y1; y++) { add(X0, y, 1); add(X1 - 1, y, 3); }
    L.sort((a, b) => a[3] - b[3]); const p = L[0]; if (!p) return; const [x, y, r, , C] = p; for (const [a, b] of C) this.cell(a, b).b = null; this.put('depot', x, y, r); this._spots = null; this._aux = null; this.grow = null; this.emit('built', { k: 'depot', x, y });
  },
  depotCells() { const d = this.depot; if (!d) return []; const [w, h] = this.size2('depot', d[2]), C = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) C.push([d[0] + i, d[1] + j]); return C; },
  depotSeat() { const C = this.depotCells(); return C.length > 0 && C.every(([a, b]) => this.owned(a, b)); },
  get depot() { return this.spots.depot?.[0] || null; },
  get sagaDone() { return !!this.eg && this.eg.i >= STORY_CT.length; },
  // ลานที่สองเปิดหลังจบใบสั่งตามเรื่อง
  bayOpen(i) { return i === 0 || this.sagaDone; },
  get rounds() { return (this.eg?.bays || []).map((b) => b.cur).filter(Boolean); },
  mkRound(who, title, items, days, coins, rep, o = {}) { return { id: Math.random().toString(36).slice(2, 8), who, title, items, got: {}, days, end: this.now + days * DAY, coins, rep, ...o }; },
  // ของที่ไร่ผลิตได้ตอนนี้
  canMakeList() { const s = this.s, L = [...s.crops, ...s.dishes]; if (s.devs.kuk) L.push('egg'); for (const k of [...Object.keys(PRODS), ...Object.keys(FRUITS)]) if (k !== 'fert' && s.seen[k] && !L.includes(k)) L.push(k); return L; },
  randRound() {
    const r = this.eg.rank, pool = this.canMakeList(), busy = new Set(this.rounds.flatMap((c) => Object.keys(c.items))), who = pick(Object.keys(CLIENTS)), likes = CLIENTS[who].like.filter((k) => pool.includes(k) && !busy.has(k)), kinds = Math.min(4, 2 + (r >= 3) + (r >= 6)), items = {};
    const val = 550 * (1 + .45 * r) * (.85 + Math.random() * .3); let tries = 0; const free = pool.filter((k) => !busy.has(k)), P = free.length >= kinds ? free : pool;
    while (Object.keys(items).length < kinds && tries++ < 40) { const k = Math.random() < .7 && likes.length ? pick(likes) : pick(P); if (!items[k] && ITEMS[k]) items[k] = 0; }
    const ks = Object.keys(items); for (const k of ks) items[k] = Math.max(1, Math.round(val / ks.length / ITEMS[k].sell));
    const v = ks.reduce((a, k) => a + items[k] * ITEMS[k].sell, 0), days = 2 + (ks.length > 2 ? 1 : 0) + (r >= 5 ? 1 : 0);
    return this.mkRound(who, pick(CLIENTS[who].jobs), items, days, Math.round(v * EXPORT.bonus / 10) * 10, 12 + 3 * r);
  },
  // เริ่มรอบใหม่ที่ลาน i: ใบสั่งตามเนื้อเรื่องมาที่ลานแรกก่อน หมดแล้วสุ่ม
  startRound(i = 0) {
    const e = this.eg, d = STORY_CT[e.i]; if (d && i > 0) return; const c = d ? this.mkRound(d.who, d.title, { ...d.items }, d.days, d.coins, d.rep, { story: e.i, gift: d.gift }) : this.randRound(); c.bay = i; e.bays[i].cur = c;
    if (d?.events) this.eventsOn(); if (d?.seasons) this.seasonsOn(); if (d?.fruits) this.fruitsOn(); if (d?.pests && !e.pestT) { e.pestT = 1; this.forceEvent('pests'); } this.syncWant(); this.emit('ct', { start: c, bay: i });
  },
  need(c, k) { return Math.max(0, (c.items[k] || 0) - (c.got[k] || 0)); },
  ctLeft(c) { return c ? Object.keys(c.items).reduce((a, k) => a + this.need(c, k), 0) : 0; },
  syncWant() { const S = new Set(); for (const c of this.rounds) for (const k in c.items) if (this.need(c, k) > 0) S.add(k); DEPOT.want = [...S]; },
  // ใส่ของจากยุ้งเองที่ลาน i (k ว่าง = ทุกอย่างที่ใบสั่งยังขาด)
  loadDepot(k, i = 0) {
    const c = this.eg?.bays[i]?.cur; if (!c || !this.depot) return 0; let n = 0;
    for (const q of k ? [k] : Object.keys(c.items)) { const a = Math.min(this.need(c, q), this.s.stock[q] || 0); if (a > 0) { this.addStock(q, -a); c.got[q] = (c.got[q] || 0) + a; n += a; } }
    if (n) this.afterLoad(c, n); return n;
  },
  // หุ่นยืนข้างจุดขนส่งแล้วเทของในตะกร้าที่ใบสั่งยังขาด รถที่จะออกก่อนได้ก่อน
  depotLoad(r) {
    let n = 0; for (const c of [...this.rounds].sort((a, b) => a.end - b.end)) { let m = 0; for (const i in r.bag) { const a = Math.min(this.need(c, i), r.bag[i]); if (a > 0) { c.got[i] = (c.got[i] || 0) + a; if (!(r.bag[i] -= a)) delete r.bag[i]; m += a; } } if (m) { n += m; this.afterLoad(c, m); } } return n;
  },
  afterLoad(c, n) { this.syncWant(); this.emit('ctfeed', { n, bay: c.bay }); if (!this.ctLeft(c)) this.depart(c.bay); },
  // รถออก: จ่ายตามของที่ขึ้นรถ ครบใบสั่งได้โบนัสกับชื่อเสียง
  depart(i = 0) {
    const e = this.eg, B = e.bays[i], c = B?.cur; if (!c) return; B.cur = null; this.syncWant(); const full = !this.ctLeft(c); let pay = 0;
    for (const k in c.got) pay += c.got[k] * Math.round(ITEMS[k].sell * EXPORT.price * (1 + e.rank * .03));
    const r = { done: c, pay, full, bay: i }; if (full) { pay += c.coins; e.done++; e.streak = (e.streak || 0) + 1; e.sbest = Math.max(e.sbest || 0, e.streak); this.addRep(c.rep); if (c.gift) { if (!this.s.builds.includes(c.gift)) this.s.builds.push(c.gift); r.builds = [c.gift]; } if (c.story != null) { e.i = c.story + 1; r.story = c.story; } } else { e.fail++; e.streak = 0; if (c.story != null) r.again = c.story; }
    if (pay) this.coins(pay); r.pay = pay; B.nextAt = this.now + EXPORT.rest; if (r.story === STORY_CT.length - 1) e.bays[1].nextAt = this.now + EXPORT.rest * 2; this.emit('ct', r);
  },
  // ---------- ชื่อเสียง ----------
  addRep(n) {
    const e = this.eg; if (!e) return; e.rep = Math.max(0, e.rep + n); const r = rankAt(e.rep);
    while (r > e.rank) { e.rank++; const d = RANKS[e.rank] || { coins: 2000 }, got = { rank: e.rank, coins: d.coins || 0, parts: d.parts || [], builds: [] }; if (got.coins) this.coins(got.coins); if (got.parts.length) this.gain(got.parts); for (const b of d.builds || []) if (!this.s.builds.includes(b)) { this.s.builds.push(b); got.builds.push(b); } this.emit('rank', got); }
  },
  // ---------- สมุดสะสม ----------
  bookKeys(cat) { if (cat.id === 'part') return PARTS.filter((p) => !p.start).map((p) => p.id); if (cat.id === 'find') return FINDS.map((f) => f.id); return cat.keys; },
  stampOf(cat, k) {
    const s = this.s;
    if (cat.id === 'part') return s.parts.includes(k) ? 2 : 0;
    if (cat.id === 'find') return s.found.includes(k) ? 2 : 0;
    if (cat.id === 'event') return this.eg?.evSeen[k] ? 2 : 0;
    const n = (s.made || {})[k] || 0, gold = k === 'egg' ? 60 : cat.gold; return n >= gold ? 2 : n > 0 || s.seen[k] ? 1 : 0;
  },
  bookStat(cat) { const K = this.bookKeys(cat); let a = 0, g = 0; for (const k of K) { const v = this.stampOf(cat, k); if (v) a++; if (v === 2) g++; } return { n: K.length, any: a, gold: g }; },
  // ให้ชื่อเสียงตามตราที่เพิ่งได้ (quiet: ตอนเปิดบทพิเศษ รวมทีเดียว)
  scanStamps(quiet) {
    const e = this.eg; if (!e) return; const fresh = []; let rep = 0;
    for (const cat of BOOK) { for (const k of this.bookKeys(cat)) { const id = cat.id + ':' + k, v = this.stampOf(cat, k), was = e.stamps[id] || 0; if (v > was) { for (let t = was + 1; t <= v; t++) rep += cat.id === 'part' || cat.id === 'find' || cat.id === 'event' ? (t === 2 ? 5 : 0) : STAMP_REP[t]; e.stamps[id] = v; fresh.push({ cat: cat.id, k, v }); } }
      const st = this.bookStat(cat), done = 'done:' + cat.id; if (st.gold === st.n && !e.stamps[done]) { e.stamps[done] = 1; rep += BOOK_DONE.rep; this.coins(BOOK_DONE.coins); fresh.push({ cat: cat.id, done: true }); } }
    if (rep) this.addRep(rep); if (fresh.length) this.emit('stamp', { fresh, quiet, rep });
  },
  // ---------- ฤดูกาล ----------
  get season() { return this.eg?.sea?.k || null; },
  // ก่อนเปิดฤดูกาล ทุกอย่างขึ้นได้ตลอด ผลไม้ออกผลตามฤดูของมัน ผักตามตาราง ของอื่นไม่เกี่ยว
  inSeason(k) { const z = this.season; if (!z) return true; if (FRUITS[k]) return FRUITS[k].season === z; return !CROP_SEASON[k] || CROP_SEASON[k].includes(z); },
  seasonsOn() { const e = this.eg; if (e.sea) return; e.sea = { i: 1, k: SEASONS[1].k, end: this.now + SEASON_LEN * DAY }; if (!this.s.conds.includes('inseason')) this.s.conds.push('inseason'); this.emit('season', { k: e.sea.k, first: true }); },
  nextSeason() { const z = this.eg.sea; return SEASONS[(z.i + 1) % SEASONS.length]; },
  fruitsOn() { for (const k of ['fs_mango', 'fs_rambutan', 'fs_orange']) if (!this.s.builds.includes(k)) this.s.builds.push(k); for (const k of ['mangorice', 'loikaew', 'ocake']) if (!this.s.dishes.includes(k)) this.s.dishes.push(k); if (!this.s.conds.includes('ahead')) this.s.conds.push('ahead'); },
  // ต้นไม้ผลข้างหน้าหุ่น [x, y, ข้อมูลต้น]
  treeAhead(r) { const D = [[0, 1], [1, 0], [0, -1], [-1, 0]][r.dir], x = r.x + D[0], y = r.y + D[1], b = this.bld(x, y); return b?.k === 'ftree' ? [x, y, b] : null; },
  tickFruit(dt) {
    if ((this.ftT = (this.ftT || 0) + dt) < 1) return; const t = this.ftT; this.ftT = 0;
    for (const c of this._ft || (this._ft = this.s.cells.filter((q) => q.b?.k === 'ftree'))) { const b = c.b; if (b?.k !== 'ftree' || b.fr >= FRUIT.max || !this.inSeason(b.f) || this.evNow('snow')) continue; if ((b.t = (b.t || 0) + t * (this.aux.bee[c.i] ? 1.3 : 1)) >= FRUIT.every) { b.t = 0; b.fr++; this.emit('built', { k: 'ftree', quiet: true }); } }
  },
  // ---------- เหตุการณ์ ----------
  eventsOn() { const e = this.eg; if (e.evOn) return; e.evOn = true; for (const c of ['storm']) if (!this.s.conds.includes(c)) this.s.conds.push(c); e.ev.next = { k: 'storm', at: this.now + 1.1 * DAY }; this.emit('evwarn', e.ev.next); },
  evNow(k) { const c = this.eg?.ev?.cur; return !!c && (!k || c.k === k); },
  stormSoon() { const v = this.eg?.ev; return !!v && (v.cur?.k === 'storm' || (v.next?.k === 'storm' && v.next.at - this.now < EV_WARN * DAY)); },
  pestCells() { const L = []; for (const [x, y, c] of this.field()) if (c.pz && c.c) L.push([x, y, c]); return L; },
  forceEvent(k) { const v = this.eg.ev; if (v.cur) this.endEvent(); v.next = null; this.startEvent(k); for (const c of ['pest']) if (!this.s.conds.includes(c)) this.s.conds.push(c); },
  startEvent(k) {
    const v = this.eg.ev, D = EVENTS[k]; v.cur = { k, end: this.now + D.len * DAY }; v.next = null; this.eg.evSeen[k] = 1; v.last = k;
    if (k === 'storm') { this.s.rain = D.len * DAY; this.emit('rain', { on: true }); }
    if (k === 'snow') { this.s.rain = 0; this.emit('rain', { on: false }); }
    if (k === 'drought') { this.s.rain = 0; this.emit('rain', { on: false }); }
    if (k === 'pests') { if (!this.s.conds.includes('pest')) this.s.conds.push('pest'); const L = []; for (const [x, y, c] of this.field()) if (c.c && c.g < 1 && !(c.b && this.covered(x, y))) L.push(c); L.sort(() => Math.random() - .5); for (const c of L.slice(0, Math.max(3, Math.ceil(L.length * .3)))) c.pz = 1; v.cur.n = L.length ? Math.max(3, Math.ceil(L.length * .3)) : 0; v.pT = 0; }
    if (k === 'boom') { const P = this.canMakeList().filter((i) => ITEMS[i].sell >= 8); v.cur.items = P.sort(() => Math.random() - .5).slice(0, 2); }
    if (k === 'meteor') { const F = []; for (const [x, y, c] of this.field()) if (!c.b && !c.c && this.owned(x, y)) F.push([x, y]); F.sort(() => Math.random() - .5); this.eg.drops = F.slice(0, 4).map(([x, y]) => ({ id: 'm' + (this.eg.dn++), x, y, coins: 40 + Math.floor(Math.random() * 9) * 10 })); this.emit('drops', {}); }
    this.emit('ev', { k, on: true }); this.scanStamps();
  },
  endEvent() {
    const v = this.eg.ev, c = v.cur; if (!c) return; v.cur = null; const r = { k: c.k, on: false };
    if (c.k === 'storm') { let n = 0; for (const [x, y, q] of this.field()) if (q.c && q.g >= 1 && !(q.b && this.covered(x, y)) && Math.random() < STORM_LOSS) { q.c = null; q.g = 0; q.o = 0; n++; } r.lost = n; if (!n) this.eg.stormOk = (this.eg.stormOk || 0) + 1; this.s.rain = Math.min(this.s.rain, 1); }
    if (c.k === 'snow') { let n = 0; for (const [x, y, q] of this.field()) if (q.c && q.g >= 1 && !(q.b && this.covered(x, y)) && Math.random() < SNOW_LOSS) { q.c = null; q.g = 0; q.o = 0; n++; } r.lost = n; if (!n) this.eg.snowOk = (this.eg.snowOk || 0) + 1; }
    if (c.k === 'pests') { let n = 0; for (const [, , q] of this.field()) if (q.pz) { q.pz = 0; n++; } r.left = n; }
    if (c.k === 'meteor') { r.missed = this.eg.drops.length; this.eg.drops = []; this.emit('drops', {}); }
    if (c.k === 'drought') this.s.nextRain = Math.min(this.s.nextRain, 60);
    this.emit('ev', r); this.planEvent();
  },
  planEvent() { const v = this.eg.ev, z = this.season, W = { storm: z === 'rain' ? 3 : z === 'hot' ? 1 : .5, drought: z === 'hot' ? 3 : z ? 0 : 1, pests: z === 'rain' ? 2.5 : z === 'cool' ? .6 : 1, boom: 1, meteor: z === 'cool' ? 1.2 : 1, snow: z === 'cool' ? 2.2 : 0 }, K = Object.keys(EVENTS).filter((k) => k !== v.last && (k !== 'pests' || this.s.crops.length) && W[k] > 0), sum = K.reduce((a, k) => a + W[k], 0); let q = Math.random() * sum, k0 = K[0]; for (const k of K) { q -= W[k]; if (q <= 0) { k0 = k; break; } } v.next = { k: k0, at: this.now + (EV_GAP[0] + Math.random() * (EV_GAP[1] - EV_GAP[0])) * DAY }; this.emit('evwarn', v.next); },
  clearPest(c) { if (c?.pz) { c.pz = 0; this.emit('pest', {}); if (this.evNow('pests') && !this.pestCells().length) this.endEvent(); return true; } return false; },
  pickDrop(x, y) { const e = this.eg; if (!e) return; const i = e.drops.findIndex((d) => d.x === x && d.y === y); if (i < 0) return; const d = e.drops.splice(i, 1)[0]; this.coins(d.coins); this.emit('drop', d); this.emit('drops', {}); },
  tickEg(dt) {
    const e = this.eg; if (!e) return; const now = this.now, v = e.ev; if (!this._sw) { this._sw = 1; this.syncWant(); }
    e.bays.forEach((B, i) => { if (B.cur) { if (now > B.cur.end) this.depart(i); } else if (this.depot && this.bayOpen(i) && now >= (B.nextAt || 0)) this.startRound(i); });
    if (e.evOn) {
      if (v.cur) {
        if (v.cur.k === 'storm') this.s.rain = Math.max(this.s.rain, 2);
        if (v.cur.k === 'drought') { this.s.rain = 0; this.s.nextRain = Math.max(this.s.nextRain, (v.cur.end - now) + 30); }
        if (v.cur.k === 'pests' && (v.pT = (v.pT || 0) + dt) > PEST_SPREAD) { v.pT = 0; const L = this.pestCells(); for (const [x, y] of L) if (Math.random() < .35) { const [a, b] = pick([[0, 1], [1, 0], [0, -1], [-1, 0]]), q = this.soil(x + a, y + b); if (q?.c && q.g < 1 && !(q.b && this.covered(x + a, y + b)) && !q.pz) q.pz = 1; } this.emit('pest', {}); }
        if (now >= v.cur.end) this.endEvent();
      } else if (!v.next) this.planEvent();
      else if (now >= v.next.at) this.startEvent(v.next.k);
    }
    if (e.sea && now >= e.sea.end) { const n = this.nextSeason(); e.sea = { i: (e.sea.i + 1) % SEASONS.length, k: n.k, end: e.sea.end + SEASON_LEN * DAY }; this.emit('season', { k: n.k }); }
    if (!e.sea && e.i > 1) this.seasonsOn(); if ((e.i > 3 || this.s.builds.includes('fs_mango')) && !this.s.dishes.includes('mangorice')) this.fruitsOn();
    if ((this.stT = (this.stT || 0) + dt) > 3) { this.stT = 0; this.scanStamps(); }
    this.tickAfter(dt);
  },
};
