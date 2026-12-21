// แผนตัวอย่างที่คำนวณจากไร่จริงตอนนั้น ใช้ร่วมกันทั้งตัวสอนและคำใบ้ จึงไม่ขัดกับสิ่งที่ผู้เล่นเห็นในแปลง
// คืนค่า { progs: { เครื่อง: {main, fn} }, why, note, wait }
import { B } from './blocks.js';
const P = (...main) => ({ main, fn: [] });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();

// เลื่อนจากแท่นไปหน้าแถว dx แล้วหันเข้าแปลง
const go = (dx) => (dx > 0 ? [B.right(), B.fwd(dx), B.left()] : dx < 0 ? [B.left(), B.fwd(-dx), B.right()] : []);
// หาแถวที่ใกล้แท่นที่สุดซึ่งเดินได้ครบ rows ช่อง กว้าง cols แถว และทุกช่องผ่านเงื่อนไข ok
function lane(s, rows, cols = 1, ok = () => true) {
  const [hx, hy] = s.home('fueang'), step = (x, y, nx, ny) => !s.block('fueang', x, y, nx, ny);
  const walk = (dx) => { for (let i = 0, d = Math.sign(dx); i !== dx; i += d) if (!step(hx + i, hy, hx + i + d, hy)) return false; return true; };
  const col = (x) => { for (let i = 1; i <= rows; i++) { const c = s.soil(x, hy + i); if (!c || c.b || !ok(c) || !step(x, hy + i - 1, x, hy + i)) return false; } return true; };
  for (let k = 0; k < 24; k++) for (const dx of k ? [k, -k] : [0]) { let g = walk(dx); for (let c = 0; g && c < cols; c++) g = col(hx + dx + c) && (!c || walk(dx + c)); if (g) return dx; }
  return null;
}
const sweep = (cols, rows, ...work) => B.rep(cols, B.rep(rows, B.fwd(1), ...work), B.back(rows), B.right(), B.fwd(1), B.left());
const moved = (dx) => (dx ? `แถวหน้าแท่นใช้ไม่ได้ตอนนี้ เลยขยับไปแถวที่ ${Math.abs(dx)} ทาง${dx > 0 ? 'ขวา' : 'ซ้าย'}ก่อน` : '');
const WALK = { right: 'หันไปทางแถวที่ว่าง', left: 'หันกลับเข้าแปลง' };

function plantThree(s, note) {
  const dx = lane(s, 3, 1, (c) => !c.c) ?? 0;
  return { progs: { fueang: P(B.draw(), ...go(dx), ...many(3, () => [B.fwd(), B.till(), B.plant('lettuce'), B.water()])) }, why: { ...WALK, draw: 'ถังยังว่าง ต้องมีน้ำก่อนถึงจะรดได้', fwd: 'ขยับไปช่องถัดไป', till: 'พรวนก่อนถึงจะปลูกได้', plant: 'ต้องอยู่หลังพรวนดิน', water: 'ต้องอยู่หลังปลูก' }, note: note || moved(dx) };
}
// แถวที่มีกะหล่ำมากที่สุดในระยะ 6 ช่อง
function lettuceRow(s) {
  const [, hy] = s.home('fueang'), hx = s.home('fueang')[0]; let best = null;
  for (let k = 0; k < 12; k++) for (const dx of k ? [k, -k] : [0]) { const L = []; for (let i = 1; i <= 6; i++) { if (s.block('fueang', hx + dx, hy + i - 1, hx + dx, hy + i)) break; const c = s.soil(hx + dx, hy + i); if (c?.c === 'lettuce') L.push([i, c]); } if (L.length > (best?.L.length || 0)) best = { dx, L }; }
  return best;
}
export const PLANS = {
  'ปลุก{fueang}': () => ({ progs: { fueang: P(B.fwd(3)) }, why: { fwd: 'จุดเรืองแสงอยู่ห่าง 3 ช่อง' } }),
  'น็อตที่หายไป': () => ({ progs: { fueang: P(B.fwd(3), B.right(), B.fwd(2), B.right(), B.fwd(2)) }, why: { right: 'หันขวาอยู่กับที่', fwd: 'ไปหาน็อตตัวถัดไป' } }),
  'ดินแข็งเป็นหิน': (s) => { const dx = lane(s, 3, 1, (c) => !c.c) ?? 0; return { progs: { fueang: P(...go(dx), ...many(3, () => [B.fwd(), B.till()])) }, why: { ...WALK, fwd: 'ขยับไปยืนช่องถัดไปก่อน', till: 'พรวนช่องที่ยืนอยู่' }, note: moved(dx) }; },
  'เมล็ดแรก': (s) => plantThree(s),
  'ผลผลิตแรกของไร่': (s) => {
    const r = s.rt.fueang, need = 3 - (s.s.quest.prog[0] || 0) - (r.bag.lettuce || 0);
    if (need <= 0) return { progs: { fueang: P(B.home(), B.deliver()) }, why: { home: 'ผักครบแล้ว ขนกลับมาที่ลัง', deliver: 'เทผักลงลัง' } };
    const b = lettuceRow(s); if (!b || b.L.length < need) return { ...plantThree(s, 'กะหล่ำในแปลงไม่พอ ปลูกเพิ่มก่อน'), prep: true };
    const L = b.L.slice(0, need), tall = (op) => { let y = 0; return L.flatMap(([i]) => { const d = i - y; y = i; return [B.fwd(d), op()]; }); };
    if (L.some(([, c]) => c.g < 1 && c.wet <= 0)) return { progs: { fueang: P(B.draw(), ...go(b.dx), ...tall(B.water)) }, why: { ...WALK, draw: 'เติมน้ำใส่ถังก่อน', fwd: 'ไปยืนที่ต้นกะหล่ำ', water: 'ดินแห้ง ผักเลยหยุดโต' }, note: 'ดินแห้งแล้ว รดน้ำก่อนผักถึงจะโตต่อ', prep: true };
    return { progs: { fueang: P(...go(b.dx), ...tall(B.harvest), B.home(), B.deliver()) }, why: { ...WALK, fwd: 'ไปยืนที่ต้นถัดไป', harvest: 'เก็บต้นที่ยืนอยู่', home: 'ขนผักกลับมาที่ลัง', deliver: 'เทผักลงลัง' }, ripe: L.map(([, c]) => c) };
  },
  'พูดครั้งเดียวพอ': (s) => {
    const dx = lane(s, 5, 1, (c) => !c.c); if (dx == null) return { progs: { fueang: P(B.draw(), ...go(lane(s, 5) ?? 0), B.rep(5, B.fwd(), B.water(), B.harvest()), B.home(), B.deliver()) }, why: {}, prep: true, note: 'ทุกแถวมีผักอยู่ พรวนทับไม่ได้ เก็บผักออกให้ว่างหนึ่งแถวก่อน' };
    return { progs: { fueang: P(...go(dx), B.rep(5, B.fwd(), B.till())) }, why: { ...WALK, rep: 'จะได้ไม่ต้องต่อซ้ำทีละช่อง', fwd: 'ใส่ไว้ข้างใน', till: 'ใส่ไว้ข้างใน ต่อจากเดินหน้า' }, note: moved(dx) };
  },
  'ข้าวแกงขาดผัก': (s) => { const dx = lane(s, 5) ?? 0; return { progs: { fueang: P(B.rep(2, B.draw(), ...go(dx), B.rep(5, B.fwd(), B.till(), B.plant('lettuce'), B.water()), B.home(), B.wait(14), ...go(dx), B.rep(5, B.fwd(), B.harvest()), B.home(), B.deliver())) }, note: moved(dx) }; },
  'วนซ้อนวน': (s) => {
    const dx = lane(s, 5, 3, (c) => !c.c); if (dx == null) return { progs: { fueang: P(B.rep(2, B.draw(), ...go(lane(s, 5, 3) ?? 0), sweep(3, 5, B.water(), B.harvest()), B.home(), B.deliver(), B.wait(14))) }, note: 'แปลงยังมีผักอยู่ ปลูกทับไม่ได้ เก็บออกให้ว่างก่อน แล้วค่อยเปิดคำใบ้อีกครั้ง', prep: true };
    return { progs: { fueang: P(B.draw(), ...go(dx), sweep(3, 5, B.till(), B.plant('carrot'), B.water())) }, note: [moved(dx), s.s.coins < 30 && 'เมล็ดแครอทต้นละ 2 เหรียญ ต้องมี 30 เหรียญ ขายผักในยุ้งก่อนได้'].filter(Boolean).join(' / ') };
  },
  'กระต่ายของใบเตย': (s) => { const dx = lane(s, 4, 3) ?? 0; return { progs: { fueang: P(B.rep(3, B.draw(), ...go(dx), sweep(3, 4, B.harvest(), B.till(), B.plant('carrot'), B.water()), B.home(), B.deliver(), B.wait(8))) }, note: moved(dx) }; },
  // ที่เก็บของอยู่ตรงไหน ตัวอย่างก็เดินไปหยุดข้างๆ ตรงนั้น
  'จุดรับของกลางไร่': (s) => {
    const p = s.spots.chest?.[0], [hx, hy] = s.home('fueang'); let dx = 0, n = 6; if (p) { const o = [1, -1].map((d) => [p[0] + d - hx, p[1] - hy]).find(([x, y]) => y > 0 && Array.from({ length: y }, (_, i) => i + 1).every((i) => s.soil(hx + x, hy + i) && !s.block('fueang', hx + x, hy + i - 1, hx + x, hy + i))); if (o) [dx, n] = o; }
    return { progs: { fueang: P(...go(dx), B.forever(B.rep(n, B.fwd(), B.if({ k: 'ripe' }, B.harvest()), B.if({ k: 'untilled' }, B.till()), B.if({ k: 'empty' }, B.plant('lettuce')), ...B.wet()), B.deliver(), B.back(n))) }, note: p ? '' : 'วางจุดรับของก่อน แล้วเปิดคำใบ้อีกครั้ง ตัวอย่างจะเดินไปหาจุดที่วางไว้' };
  },
};
// แผนของเควสปัจจุบัน ถ้าไม่มีแผนเฉพาะก็ใช้ตัวอย่างประจำเควส
export function planOf(s, q = s.quest) {
  const f = PLANS[q.title]; if (f) return { why: {}, note: '', ...f(s) };
  const progs = {}; for (const id in q.sample) if (s.s.devs[id]) progs[id] = q.sample[id](); return { progs, why: {}, note: '' };
}
// ซ้อมแผนในไร่จำลองที่ก๊อปจากไร่จริง: ผ่านไหม ใช้เวลาเท่าไร ติดตรงไหน
const SELF = { own: 1, src: 1, crew: 1 }, HANDS = ['build', 'equip', 'land'];
export function rehearse(s, plan, Sim, limit = 300) {
  const ids = Object.keys(plan.progs); if (!ids.length) return null; const z = new Sim(JSON.parse(s.save())), q = z.quest, byHand = q.goals.map((g) => !!SELF[g.t] || HANDS.includes(g.ev)); let msg = '', first = {};
  z.on('fail', (d) => { if (d.msg && !d.soft) first[d.msg] = (first[d.msg] || 0) + 1; }).on('warn', (d) => { msg ||= d.msg; });
  if (plan.ripe) for (let t = 0; t < 40; t += .1) z.tick(.1);   // ผักยังไม่สุก รอในไร่จำลองก่อน
  for (const id of ids) { z.setProg(id, plan.progs[id]); if (!z.run(id)) return { ok: false, msg }; }
  const done = () => q.goals.every((g, i) => byHand[i] || z.goalDone(g, i)); let t = 0; while (t < limit) { if (done()) return { ok: true, t, hand: byHand.some((h, i) => h && !s.goalDone(q.goals[i], i)) }; z.tick(.1); t += .1; if (!ids.some((id) => z.rt[id].gen)) { if (done()) continue; break; } }
  const top = Object.entries(first).sort((a, b) => b[1] - a[1])[0]; return { ok: false, t, long: t >= limit, msg: top?.[0] || msg };
}
