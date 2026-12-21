// ย้ายคำสั่งไปใช้กับหุ่นที่จอดคนละแท่น: คำสั่งนับช่องจากแท่น จึงเติมระยะที่ต่างกันให้ก่อนออกจากแท่นทุกครั้ง
import { cloneBlocks, makeBlock } from './blocks.js';

const REL = ['fwd', 'back', 'left', 'right'], AWAY = ['put', 'get', 'goto', 'seek'];   // AWAY หาทางไปเอง ไม่ต้องชดเชย แต่หลังจากนั้นไม่ได้อยู่ที่แท่นแล้ว
// บล็อกแรกที่ขยับหุ่นเป็นการนับช่องไหม (null = ไม่มีอะไรขยับเลย)
function leads(L, fn, d = 0) {
  for (const b of L) { if (REL.includes(b.op)) return true; if (AWAY.includes(b.op) || b.op === 'home') return false; const q = b.op === 'call' && d < 4 ? leads(fn, fn, d + 1) : b.body ? leads([...b.body, ...(b.else || [])], fn, d) : null; if (q !== null) return q; } return null;
}
// จบรายการนี้แล้วหุ่นอยู่ที่แท่นไหม
function ends(L, fn, at, d = 0) {
  for (const b of L) if (b.op === 'home') at = true; else if (REL.includes(b.op) || AWAY.includes(b.op)) at = false; else if (b.op === 'call' && d < 4) at = ends(fn, fn, at, d + 1); else if (b.body) at = ends(b.body, fn, at, d) && (!b.else || ends(b.else, fn, at, d)); return at;
}
export function rebase(prog, from, to) {
  const P = { main: cloneBlocks(prog.main), fn: cloneBlocks(prog.fn || []) }, dx = from[0] - to[0], dy = from[1] - to[1]; if (!dx && !dy) return P; const fn0 = prog.fn || [];
  const hop = () => [...(dx ? [makeBlock(dx > 0 ? 'right' : 'left'), makeBlock('fwd', { n: Math.abs(dx) }), makeBlock(dx > 0 ? 'left' : 'right')] : []), ...(dy ? [makeBlock(dy > 0 ? 'fwd' : 'back', { n: Math.abs(dy) })] : [])];
  const go = (L, at) => {
    for (let i = 0; i < L.length; i++) {
      const b = L[i]; if (b.op === 'home') { at = true; continue; } if (AWAY.includes(b.op)) { at = false; continue; }
      if (b.body) { const back = ends(b.body, fn0, true), lead = leads([b], fn0); if (at && lead && !back && b.op !== 'if' && b.op !== 'ifelse') { L.splice(i, 0, ...hop()); i += hop().length; at = false; } const a = go(b.body, at), c = b.else ? go(b.else, at) : at; at = a && c; continue; }
      if (!REL.includes(b.op) && !(b.op === 'call' && leads(fn0, fn0))) { if (b.op === 'call') at = ends(fn0, fn0, at); continue; }
      if (at) { const n = L[i + 1], k = b.op === 'right' ? dx : b.op === 'left' ? -dx : null; if (k !== null && !dy && n?.op === 'fwd' && n.n + k >= 1 && n.n + k <= 20) n.n += k; else { const H = hop(); L.splice(i, 0, ...H); i += H.length; } }
      at = b.op === 'call' ? ends(fn0, fn0, false) : false;
    } return at;
  };
  go(P.main, true); go(P.fn, false); return P;
}
