// จัดฉากตอนคุย: หาจุดยืนและมุมกล้องที่ไม่มีอะไรบังคนพูด คิดจากผังไร่ล้วนๆ ไม่แตะ three.js
import { BUILDS } from '../data/builds.js';

// ความสูงโดยประมาณของแต่ละอย่าง (ช่อง) ที่ไม่ได้ระบุถือว่าเป็นอาคาร
const TALL = { pipe: 0, path: 0, drip: .1, road: 0, turn: 0, mark: 0, ramp: .3, bridge: .4, pad: .1, flowers: .4, sapling: .7, stump: .5, rock: .7, fence: .8, chest: .8, solar: 1.3, battery: 1.2, pump: 1, charger: 1.4, compost: 1, bench: .8, pole: 2.4, lamp: 2.4, torch: 1.4, street: 2.6, scarecrow: 1.8, barn: 4.2, tower: 4.4, wind: 4.6, mill: 4.4, tree: 3.4, thorn: 1.6 };
const HIGH = ['corn', 'wheat', 'rice', 'tomato'];
const YAWS = [0, .3, -.3, .6, -.6, .95, -.95, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, 3.1], PITCH = [0, .14, .3, .5, .72];
export const TALK = { dist: 5, near: 4, up: .6, half: .75 };

// ความสูงของสิ่งที่อยู่ในช่อง วัดจากพื้นราบ
export function tall(sim, x, y, lv, prop) {
  const e = prop?.(x, y) || 0; if (e) return e; if (x === -1 && y === 0) return 1; const c = sim.cell(x, y); if (!c) return 0; const b = c.b && (c.b.k === 'part' ? sim.cell(...c.b.o)?.b : c.b), h = Math.max(0, lv(x, y));
  return h + (b ? TALL[b.k] ?? 2.8 : c.c ? (HIGH.includes(c.c) ? 1.2 : .7) * (c.g || 0) : 0);
}
// เส้นสายตาจากกล้องถึงคนพูด คืนช่องที่บัง (own = ช่องของคนพูดเอง ไม่นับ)
export function blockers(sim, p, cam, lv, own = () => false, prop) {
  const out = new Map(), dx = cam.x - p.x, dz = cam.z - p.z, L = Math.hypot(dx, dz) || 1, nx = dz / L, nz = -dx / L;
  for (const s of [-1, -.5, 0, .5, 1]) for (let t = .06; t < 1.12; t += .035) {
    const w = TALK.half * (1 - Math.min(1, t) * .55) * s, x = Math.round(p.x + dx * t + nx * w), y = Math.round(-(p.z + dz * t + nz * w)); if (own(x, y)) continue;
    const eye = p.low + (cam.y - p.low) * t; if (tall(sim, x, y, lv, prop) > eye - .08) out.set(x + ',' + y, [x, y]);
  }
  return [...out.values()];
}
const camAt = (p, yaw, pitch, D) => ({ x: p.x + Math.sin(yaw) * Math.cos(pitch) * D, y: p.ty + Math.sin(pitch) * D + TALK.up, z: p.z + Math.cos(yaw) * Math.cos(pitch) * D });
// spots = จุดที่ยืนได้ [{x, z, cost}] คืนฉากที่โล่งและใกล้มุมเดิมที่สุด
export function frameTalk(sim, spots, { yaw, pitch, D, lv, own, prop, range = 9, lift = 9 }) {
  let best = null;
  for (const p of spots) for (const dp of PITCH) for (const dy of YAWS) {
    if (Math.abs(dy) > range || dp > lift) continue;   // อาคารมีหน้ามีหลัง อย่าอ้อมไปดูข้างหลังหรือสูงจนเห็นแต่หลังคา
    const cost = p.cost + Math.abs(dy) * .8 + dp * 3; if (best && cost >= best.cost) continue;
    const a = yaw + dy, q = Math.max(.05, pitch + dp), cut = blockers(sim, p, camAt(p, a, q, D), lv, own, prop), c = cost + cut.length * 6; if (!best || c < best.cost) best = { p, yaw: a, pitch: q, cut, cost: c };
  }
  return best;
}
// ช่องว่างที่คนมายืนคุยได้ ใกล้จุดเดิมมาก่อน ไม่ทับแท่นหุ่น ดินพรวน น้ำ หรือคนอื่น
export function standing(sim, at, seen, lv, taken = [], prop) {
  const L = [], [ax, az] = at;
  for (let y = -11; y <= 12; y++) for (let x = -12; x <= 20; x++) {
    const d = Math.hypot(x - ax, -y - az); if (d > 11 || !seen(x, y) || (y === 0 && x >= -1 && x <= 6)) continue; const c = sim.cell(x, y); if (!c || c.t || (c.b && !['road', 'mark', 'path'].includes(c.b.k)) || sim.water(x, y) || lv(x, y) !== 0) continue;
    if (taken.some((q) => Math.hypot(q[0] - x, q[1] + y) < 1.1) || Object.values(sim.rt).some((r) => r.type === 'bot' && Math.hypot(r.x - x, r.y - y) < .9)) continue;
    let near = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (tall(sim, x + i, y + j, lv, prop) > .9) near++; if (prop?.(x, y)) continue; L.push({ x, z: -y, low: .5, ty: .35, cost: d * .3 + near * .7 });
  }
  return L.sort((a, b) => a.cost - b.cost).slice(0, 120);
}
