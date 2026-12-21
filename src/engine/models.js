// โมเดลทุกตัวปั้นด้วยโค้ด: พืช อาหาร หุ่นยนต์ สิ่งปลูกสร้าง และคน
import { face, colorsOf } from './robots.js';
import { THREE, Kit, M, C, rng, damp, angDamp, lerp, clamp, fertSack, chunk, tone } from './kit.js';
import { makeHen } from './hen.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { normalView, positionViewDirection, dot, abs, float, mix, pow } from 'three/tsl';
export { makeHen };
const RDT = '#e2684c', G = THREE.Group, PI = Math.PI, MD2 = '#b4c0c8';

// ---------------------------------------------------------------- พืช
// คืน { body, fruit } เป็น geometry: body โตตามอายุ, fruit โผล่ช่วงใกล้สุก
const LF = (o) => ({ m: 'leaf', ls: 4, ...o });
// ใบหยัก: ขอบใบเป็นคลื่น ใช้กับกะหล่ำ
function frill(w, l, bend, cup, wave, seg = 7) {
  const p = [], uv = [], idx = [], N = 6; for (let i = 0; i <= seg; i++) { const t = i / seg, hw = w * .5 * (t < .6 ? .34 + .66 * Math.sin(t / .6 * Math.PI / 2) : Math.sqrt(Math.max(.02, 1 - Math.pow((t - .6) / .41, 2.4)))), z = l * t * Math.cos(bend * t * .6), y = l * t * Math.sin(bend * t); for (let j = 0; j <= N; j++) { const u = j / N * 2 - 1, e = Math.pow(Math.abs(u), 3) + Math.pow(t, 6) * .6, f = Math.sin(t * 15 + u * 4 + w * 40) * wave * e; p.push(u * hw * (1 + f * .07), y + u * u * hw * cup + f * .02, z - u * u * l * .16 * t + f * .008); uv.push(u * .9, t); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('luv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// ใบแฉกแบนกว้าง (ฟักทอง)
function lobed(R, lobes = 5) {
  const p = [0, .02, 0], uv = [0, .2], idx = [], N = 41; for (let i = 0; i < N; i++) { const a = -2.75 + i / (N - 1) * 5.5, k = .84 + .16 * Math.cos(a * 2.28), r = R * k * (1 - Math.abs(a) * .05), y = -.16 * R + Math.cos(a * lobes / 1.1) * .06 * R; p.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push(Math.sin(a * 2.28 / 2) , .9); }
  for (let i = 1; i < N; i++) idx.push(0, i, i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('luv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// ผลมีพู: วงกลมที่ร่องลึกตามแนวตั้ง
function ribbed(R, H, n, depth, seg = 4) {
  const g = new THREE.SphereGeometry(1, n * seg, D(n > 6 ? 18 : 13)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), q = Math.hypot(x, z), k = 1 - depth * Math.pow(Math.abs(Math.sin(a * n / 2)), .55) * 0 - depth * Math.pow(1 - Math.abs(Math.sin(a * n / 2)), 2.2) * Math.min(1, q * 1.4), dip = 1 - Math.exp(-q * q * 9) * .26; p.setXYZ(i, x * R * k, y * H * dip, z * R * k); } g.computeVertexNormals(); return g;
}
const petal5 = (k, x, y, z, c, s, tilt = 0) => { k.each(5, (q, i, a) => q.ball(.026 * s, c, { p: [x + Math.sin(a) * .03 * s, y, z + Math.cos(a) * .03 * s], s: [1, .5, 1], seg: 10 })).ball(.02 * s, '#ffc83c', { p: [x, y + .01, z], seg: 10 }); };
const surf = (k, p, ix, uv, col, c2, m = 'leaf') => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (uv) g.setAttribute('luv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); k.add(g, col, { m, c2 }); };
// ใบพองมน: กว้างอวบ ขอบกลม กลางใบมีร่องบุ๋มนิดเดียว pitch = เงยขึ้น, droop = ปลายโน้ม, wave = ขอบหยักนุ่ม
let DT = 1; const D = (n) => Math.max(1, Math.round(n * DT));
function puff(k, [x, y, z], yaw, pitch, w, l, col, c2, o = {}) {
  const A = D(o.A || 9), B = D(o.B || 6), p = [], uv = [], ix = [], dr = o.droop ?? .5, wv = o.wave || 0, tip = o.tip ?? .5, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
    const t = (1 - Math.cos(Math.PI * (.06 + .94 * i / A))) / 2, v = j / B * 2 - 1, q = Math.pow(t, 1 - tip * .35) * 2 - 1, hw = w / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(q), 2.3)), .5) + .004, a = pitch - dr * t * 1.3, zz = l * t * Math.cos(pitch - dr * t * .6), yy = l * t * Math.sin(a), e = v * v, dome = w * .2 * (1 - e) * Math.sin(Math.PI * Math.min(1, t * .9 + .1)) - w * .05 * Math.exp(-v * v * 60) * (1 - t), fr = wv * Math.sin(t * 11 + v * 3 + yaw * 5) * e * .05;
    const X = v * hw, Y = yy + dome * Math.cos(a) + fr, Z = zz - dome * Math.sin(a); p.push(x + X * cy + Z * sy, o.free ? y + Y : Math.max(.008, y + Y), z - X * sy + Z * cy); uv.push(v * .8, t);
    if (i < A && j < B) { const g = i * (B + 1) + j; ix.push(g, g + B + 1, g + 1, g + 1, g + B + 1, g + B + 2); }
  } surf(k, p, ix, uv, col, c2);
}
// ท่ออวบรัศมีไม่เท่ากัน ปลายปิดมน ใช้กับก้าน พริก ขั้ว
function fat(k, pts, R, col, o = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = D(o.n || 10), S = D(o.seg || 10), p = [], ix = [], uv = []; let up = new THREE.Vector3(.3, .2, 1).normalize();
  for (let i = 0; i <= N; i++) { const t = i / N, c = cv.getPoint(t), d = cv.getTangent(t), x = new THREE.Vector3().crossVectors(up, d).normalize(), y = new THREE.Vector3().crossVectors(d, x); up = y; const f = t * (R.length - 1), a = Math.min(R.length - 2, f | 0), h = f - a, r = R[a] + (R[a + 1] - R[a]) * h * h * (3 - 2 * h); for (let j = 0; j < S; j++) { const b = j / S * 6.2832; uv.push(.35, .5); p.push(c.x + (x.x * Math.cos(b) + y.x * Math.sin(b)) * r, c.y + (x.y * Math.cos(b) + y.y * Math.sin(b)) * r, c.z + (x.z * Math.cos(b) + y.z * Math.sin(b)) * r); if (i < N) { const g = i * S + j, n = i * S + (j + 1) % S; ix.push(g, n, g + S, n, n + S, g + S); } } }
  surf(k, p, ix, o.m === 'leaf' ? uv : null, col, o.c2, o.m || 'paint'); for (const [q, r] of [[pts[0], R[0]], [pts.at(-1), R.at(-1)]]) if (r > .0105) k.ball(r, col, { p: q, seg: r > .03 ? 10 : 7, m: o.m || 'paint', c2: o.c2 });
}
// ขั้วรูปดาวอวบ
const star = (f, x, y, z, s, n = 5, c = '#4f9c3c', c2 = '#8ccc50') => { for (let i = 0; i < n; i++) puff(f, [x, y, z], i / n * 6.283, .12, .058 * s, .1 * s, c, c2, { A: 5, droop: .62, tip: .2 }); fat(f, [[x, y, z], [x + .006 * s, y + .035 * s, z], [x + .02 * s, y + .06 * s, z + .005 * s]], [.015 * s, .012 * s, .013 * s], c, { m: 'leaf', n: 4, seg: 7 }); };
// จุดที่ผลติดกับต้น: ผลโตโดยยึดจุดนี้ไว้ ผลเล็กจึงยังติดกิ่งเสมอ
const pin = (f, from, p) => { f.pins ||= []; for (let i = from; i < f.list.length; i++) f.pins[i] = p; };
const done = (f) => { const n = f.list.map((g) => g.attributes.position.count), g = f.build(), a = new Float32Array(g.attributes.position.count * 3); let v = 0; n.forEach((c, i) => { const p = f.pins?.[i] || [0, .04, 0]; for (let j = 0; j < c; j++, v++) a.set(p, v * 3); }); if (v * 3 !== a.length) throw new Error('pins'); g.userData.pin = a; return g; };
export function fruitAt(g, q) { if (q === 1) return g; const o = new THREE.BufferGeometry(); for (const k in g.attributes) if (k !== 'position') o.setAttribute(k, g.attributes[k]); const p = g.attributes.position.array.slice(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); const a = g.userData.pin; for (let i = 0; i < p.length; i++) p[i] = a[i] + (p[i] - a[i]) * q; o.computeBoundingSphere(); return o; }
// กลีบขั้วแนบผิวผล ปลายงอนขึ้นนิดเดียว
const sepals = (f, x, y, z, s, n = 5) => { for (let i = 0; i < n; i++) { const a0 = i / n * 6.283 + .3, A = D(7), B = D(4), p = [], ix = [], uv = []; for (let q = 0; q <= A; q++) for (let j = 0; j <= B; j++) { const t = q / A, v = j / B * 2 - 1, th = .12 + t * .98, hw = .235 * Math.pow(Math.sin(Math.PI * Math.min(1, .2 + t * .8)), .7) + .006, a = a0 + v * hw / Math.max(.3, Math.sin(th)), l = s * (1.075 + .05 * (1 - v * v) + .1 * Math.max(0, t - .7)); p.push(x + Math.sin(a) * Math.sin(th) * l, y + Math.cos(th) * l * .9, z + Math.cos(a) * Math.sin(th) * l); uv.push(v * .8, t); if (q < A && j < B) { const g = q * (B + 1) + j; ix.push(g, g + B + 1, g + 1, g + 1, g + B + 1, g + B + 2); } } surf(f, p, ix, uv, '#4f9c3c', '#94d058'); } };
const tomato1 = (f, x, y, z, s) => { f.add(ribbed(s, s * .88, 5, .07, D(5)), '#e0301c', { p: [x, y, z], m: 'paint', c2: '#ff6a48' }); sepals(f, x, y, z, s); };
const chili1 = (f, P, o, k = 1) => { fat(f, P, [.04 * k, .052 * k, .04 * k, .013 * k], o ? '#f49a20' : '#e02a1c', { c2: o ? '#ffcc50' : '#ff5c40', n: 12, seg: 12 }); f.ball(.038 * k, G1, { m: 'leaf', p: [P[0][0], P[0][1] + .018 * k, P[0][2]], s: [1.05, .62, 1.05], seg: 12, c2: G2 }); };
// ใบแครอท: ก้านโค้งยาว มีใบย่อยเล็กมนเรียงเป็นคู่ไล่เล็กลงถึงปลาย
const frond = (k, a, out, L, c, c2, y0 = .12, w = .085) => { const S = Math.sin(a), C1 = Math.cos(a), P = (u) => { const R = L * out * (u * .35 + u * u * .85); return [S * (.03 + R), y0 + L * (u * 1.2 - u * u * u * .42 * (1 + out * .9)), C1 * (.03 + R)]; }; fat(k, [P(0), P(.3), P(.6), P(1)], [.019, .014, .011, .007], '#7cc04c', { m: 'leaf', n: 8, seg: 6, c2: '#a4d868' }); for (let i = 0; i < 5; i++) { const u = .36 + i * .135, z = [.8, 1, .95, .78, .58][i], up = .85 - u * out * 1.1; for (const e of [-1, 1]) puff(k, P(u), a + e * (1.15 - i * .1), up * .6, w * z, w * 1.75 * z, c, c2, { A: 5, B: 4, droop: .5, tip: .2 }); } puff(k, P(.97), a, .7 - out * .9, w * .62, w * 1.1, c, c2, { A: 5, B: 4, droop: .4, tip: .1 }); };
// ดอกไม้มีก้านต่อกับลำต้น
const bloom = (k, x, y, z, col, sc) => { fat(k, [[0, Math.min(.34, y - .16), 0], [x * .45, y - .07, z * .45], [x, y, z]], [.016, .012, .013], '#7cb84c', { m: 'leaf', n: 6, seg: 7, c2: '#a4d868' }); petal5(k, x, y, z, col, sc); };
const G1 = '#4a9c42', G2 = '#9cd65c', G3 = '#62b04a', G4 = '#b4e26c';
// ใบย่อยขอบหยักฟันเลื่อย พับตามเส้นกลางใบเล็กน้อย ปลายโค้งลง (ใบสตรอว์เบอร์รี องุ่นใช้ทรงอื่น)
function leaflet(k, [x, y, z], yaw, pitch, w, l, col, c2, o = {}) {
  const A = D(12), B = D(6), p = [], ix = [], uv = [], cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), dr = o.droop ?? .35, fold = o.fold ?? .35, teeth = o.teeth ?? 11;
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const t = i / A, v = j / B * 2 - 1, saw = 1 + .1 * (1 - 2 * Math.abs(((t * teeth) % 1) - .5) * 2) * (t > .12 ? 1 : 0) * Math.abs(v) ** 3, hw = w / 2 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, .85) * .98 + .02)), .8) * saw;
    const fwd = l * t, up = fold * Math.abs(v) * hw - dr * l * t * t, X = v * hw, F = fwd * cp - up * sp, U = fwd * sp + up * cp; p.push(x + X * cy + F * sy, y + U, z - X * sy + F * cy); uv.push(v * .8, t);
    if (i < A && j < B) { const g = i * (B + 1) + j; ix.push(g, g + B + 1, g + 1, g + 1, g + B + 1, g + B + 2); } }
  surf(k, p, ix, uv, col, c2);
}
// ฝักข้าวโพดงอกจากข้อลำต้น มีกาบหุ้ม
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const cob = (f, x, z, y0, a, s) => {
      const d = new THREE.Vector3(Math.sin(a) * .5, 1, Math.cos(a) * .5).normalize(); Q.setFromUnitVectors(UP, d); const L = f.list.length, R = .08 * s, H = .2 * s; { const RW = 12, KY = 14, U = RW * Math.min(6, D(4)), T = KY * Math.min(5, D(3)), p = [], ix = [], Y0 = -H / 2 - R, YL = H + R * 2.25; for (let q = 0; q <= T; q++) for (let i = 0; i <= U; i++) { const t = q / T, a = i / U * 6.2832, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t * 2 - .86) / 1.14, 3.2)), .55), bx = Math.pow(Math.abs(Math.sin(a * RW / 2)), .45), by = Math.pow(Math.abs(Math.sin(t * KY * Math.PI + (Math.floor(a * RW / 6.2832) % 2) * .5)), .45), rr = R * e * (.9 + .2 * bx * by); p.push(Math.sin(a) * rr, Y0 + t * YL, Math.cos(a) * rr); if (q < T && i < U) { const g = q * (U + 1) + i; ix.push(g, g + 1, g + U + 1, g + 1, g + U + 2, g + U + 1); } } surf(f, p, ix, null, '#f8b81e', '#ffe06a', 'paint'); }
      const b0 = -H / 2 - R * 1.02; for (let i = 0; i < 3; i++) { const p = [], ix = [], uv = [], A = D(9), B = D(6), a0 = i * 2.094 + .5; for (let q = 0; q <= A; q++) for (let j = 0; j <= B; j++) { const t = q / A, v = j / B * 2 - 1, w = 1.15 * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), .55) + .02, rr = (R + .034 * s) * (.3 + .72 * Math.sin(Math.min(1, t * 2.6) * Math.PI / 2)) + R * .75 * Math.pow(Math.max(0, t - .45), 1.5) * (1 - v * v * .3) - i * .002, b = a0 + v * w, y = b0 + t * (H * .95 + R * 1.1); p.push(Math.sin(b) * rr, y, Math.cos(b) * rr); uv.push(v * .8, t); if (q < A && j < B) { const g = q * (B + 1) + j; ix.push(g, g + 1, g + B + 1, g + 1, g + B + 2, g + B + 1); } } surf(f, p, ix, uv, '#6cb044', '#c0e87c'); } for (let i = 0; i < 3; i++) fat(f, [[0, H / 2 + R * .85, 0], [Math.sin(i * 2.1) * .015, H / 2 + R * 1.35, Math.cos(i * 2.1) * .015], [Math.sin(i * 2.1) * .05 * s, H / 2 + R * 1.5, Math.cos(i * 2.1) * .05 * s]], [.01, .009, .008], '#d8824c', { n: 5, seg: 6 });
      const off = new THREE.Vector3(x, y0, z).addScaledVector(d, -b0 + .05 * s).add(new THREE.Vector3(Math.sin(a) * .045 * s, 0, Math.cos(a) * .045 * s)), M4 = new THREE.Matrix4().compose(off, Q, new THREE.Vector3(1, 1, 1)); for (let i = L; i < f.list.length; i++) f.list[i].applyMatrix4(M4);
      const e = new THREE.Vector3(0, b0, 0).applyMatrix4(M4); fat(f, [[x, y0 - .03, z], [(x + e.x) / 2, (y0 + e.y) / 2 - .01, (z + e.z) / 2], [e.x + d.x * .04, e.y + d.y * .04, e.z + d.z * .04]], [.026 * s, .028 * s, .036 * s], '#7cb84c', { m: 'leaf', n: 5, seg: 8 });
  pin(f, L, [x, y0 - .03, z]);
};
// พืชทรงอวบ: ผลใหญ่เป็นพระเอก ใบน้อยแต่ใหญ่พองมน ต้นเตี้ยเป็นพุ่ม
export const CROP_GEO = {
  lettuce() {
    // กะหล่ำ: หัวกลมใหญ่ ใบหนาห่อซ้อนเป็นชั้นเห็นขอบม้วน ใบนอกแบะเป็นชาม
    const wrap = (k, R, a0, wide, y0, y1, col, c2, ph) => { const U = D(14), T = D(9), p = [], ix = [], uv = []; for (let i = 0; i <= T; i++) for (let j = 0; j <= U; j++) { const t = i / T, u = j / U * 2 - 1, ed = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4))), e = y0 + (y1 - y0) * t * (.35 + .65 * ed), a = a0 + u * wide * (.6 + .4 * Math.sin(Math.min(1, t * 1.6) * PI / 2)), lip = Math.pow(Math.max(t - .72, Math.abs(u) - .8, 0) / .28, 2) * .022 * Math.min(1, t * 2.2), r = R * (1 + .012 * Math.sin(u * 9 + ph) * t) + lip + (1 - Math.abs(u)) ** 8 * .012 * (1 - t); p.push(Math.sin(a) * Math.cos(e) * r, Math.max(.008, .2 + Math.sin(e) * r * .9), Math.cos(a) * Math.cos(e) * r); uv.push(u * .85, t); if (i < T && j < U) { const g = i * (U + 1) + j; ix.push(g, g + 1, g + U + 1, g + 1, g + U + 2, g + U + 1); } } surf(k, p, ix, uv, col, c2); };
    const k = new Kit(), f = new Kit(); for (let i = 0; i < 6; i++) puff(k, [0, .05, 0], i * 1.047, .62, .34, .36, '#4e9e50', '#8ccc66', { wave: 1, droop: .55, tip: -.3 }); for (let i = 0; i < 5; i++) puff(k, [0, .07, 0], i * 1.257 + .5, .86, .36, .37, '#6ab658', '#b0e07c', { wave: .8, droop: .5, tip: -.3 });
    const head = (q, R, n) => { q.ball(R, '#a8d878', { m: 'paint', p: [0, .2, 0], s: [1, .92, 1], c2: '#d8f4a4', seg: 24 }); for (let i = 0; i < n; i++) wrap(q, R * (1.015 + i * .042), i * 2.4 + .6, 1.3 - i * .06, -1.1, 1.42 - i * .17, ['#92cc66', '#82c05a', '#9ad26c'][i % 3], ['#dcf6a8', '#c4ea8c', '#d0f09a'][i % 3], i * 2); }; head(k, .15, 2); head(f, .215, 4); return { body: k.build(), fruit: done(f) };
  },
  carrot() {
    // ใบฝอยเป็นก้านโค้งจากยอดหัว ไหล่แครอทกลมโผล่พ้นดิน
    const k = new Kit(); for (let i = 0; i < 5; i++) frond(k, i * 1.257 + .2, .62 + (i % 2) * .14, .5, G1, G2); for (let i = 0; i < 3; i++) frond(k, i * 2.094 + .8, .2, .56, G3, G4);
    // รากยาวลงดินจริง ไหล่โผล่พ้นดิน ผิวมีรอยข้อ
    const K = [[0, -.5], [.016, -.47], [.05, -.36], [.1, -.2], [.152, -.05], [.18, .045], [.172, .11], [.128, .15], [.06, .155], [0, .146]], cv = new THREE.CatmullRomCurve3(K.map(([x, y]) => new THREE.Vector3(x, y, 0))), pr = cv.getPoints(D(22)).map((p) => [Math.max(0, p.x), p.y]), R = (y) => { for (let i = 1; i < pr.length; i++) if (pr[i][1] >= y) return pr[i][0]; return .05; };
    const f = new Kit().lathe(pr, '#f0701a', { m: 'paint', c2: '#ffae4a', seg: 22 }); for (const [a, y, l] of [[.3, .08, .6], [-.9, .05, .4], [1.5, .03, .5], [2.6, .075, .6], [-2, .06, .5], [.7, -.06, .6], [-.4, -.14, .6], [2, -.12, .5], [-1.8, -.2, .6], [.2, -.27, .8]]) f.tube([-l / 2, -l / 4, 0, l / 4, l / 2].map((q) => { const e = 1.002 - Math.abs(q / l) * .03; return [Math.sin(a + q) * R(y) * e, y, Math.cos(a + q) * R(y) * e]; }), .0045, '#d65c12', { m: 'paint', n: 8, rs: 5 });
    return { body: k.build(), fruit: done(f) };
  },
  tomato() {
    // พุ่มเตี้ย มะเขือเทศลูกโตสามลูกกับลูกเล็ก ขั้วดาวอวบ
    const k = new Kit(), f = new Kit(); fat(k, [[0, 0, 0], [.012, .2, 0], [-.008, .42, 0], [.006, .62, 0]], [.036, .032, .027, .02], '#7cb84c', { m: 'leaf', seg: 9 });
    for (let i = 0; i < 5; i++) puff(k, [0, .12, 0], i * 1.257 + .6, .55, .24, .34, G1, G2, { droop: .75, tip: .2 }); for (let i = 0; i < 4; i++) puff(k, [0, .36, 0], i * 1.571 + .2, .62, .22, .28, G3, G4, { droop: .8, tip: .2 }); for (let i = 0; i < 3; i++) puff(k, [0, .52, 0], i * 2.09 + .9, .9, .17, .2, G3, G4, { droop: .7, tip: .2 }); bloom(k, .07, .63, .08, '#ffe04c', 1.5); bloom(k, -.12, .56, .02, '#ffe04c', 1.2);
    for (const [a, R, y, s] of [[.25, .25, .17, .15], [2.35, .25, .19, .14], [4.4, .25, .16, .145], [1.2, .2, .42, .105], [3.5, .2, .44, .1]]) { const x = Math.sin(a) * R, z = Math.cos(a) * R; const L0 = f.list.length; tomato1(f, x, y, z, s); const yj = y + s + .1, b = [x * .05, yj - .04, z * .05]; fat(f, [b, [x * .45, yj + .035, z * .45], [x * .86, yj + .02, z * .86], [x * .99, y + s * 1.12, z * .99], [x, y + s * .85, z]], [.021, .018, .016, .014, .015], '#6fb046', { m: 'leaf', n: 12, seg: 8, c2: '#94cc58' }); pin(f, L0, b); }
    return { body: k.build(), fruit: done(f) };
  },
  chili() {
    // พริกอวบโค้งงอปลายมน ห้อยรอบพุ่มใบกลม
    const k = new Kit(), f = new Kit(); fat(k, [[0, 0, 0], [.01, .2, 0], [0, .36, 0]], [.034, .03, .024], '#7cb84c', { m: 'leaf', seg: 9, n: 6 });
    for (let i = 0; i < 6; i++) puff(k, [0, .3, 0], i * 1.047, .42, .22, .3, G1, G2, { droop: .65, tip: .25 }); for (let i = 0; i < 5; i++) puff(k, [0, .38, 0], i * 1.257 + .5, .85, .2, .24, G3, G4, { droop: .7, tip: .25 }); bloom(k, .06, .58, .07, '#fffaf0', 1.5); bloom(k, -.12, .53, .0, '#fffaf0', 1.3); bloom(k, .04, .55, -.12, '#fffaf0', 1.2);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5, R = .22, y = .3 + (i % 2) * .05, X = (d) => Math.sin(a) * (R + d), Z = (d) => Math.cos(a) * (R + d), o = i === 4; const L0 = f.list.length; chili1(f, [[X(0), y, Z(0)], [X(.03), y - .08, Z(.03)], [X(.045), y - .16, Z(.045)], [X(.085), y - .225, Z(.085)]], o); fat(f, [[X(0), y + .02, Z(0)], [X(-.012), y + .075, Z(-.012)], [X(-.07), y + .1, Z(-.07)], [X(-.15), y + .05, Z(-.15)], [X(-R + .004), y - .04, Z(-R + .004)]], [.013, .013, .015, .017, .02], '#6fb046', { m: 'leaf', n: 12, seg: 8, c2: '#94cc58' }); pin(f, L0, [X(-R + .004), y - .04, Z(-R + .004)]); }
    return { body: k.build(), fruit: done(f) };
  },
  corn() {
    // ต้นอวบหนึ่งต้นหลักกับต้นเล็ก ฝักอ้วนงอกจากข้อข้างลำต้น กาบใบหุ้มครึ่งล่าง ช่อเกสรบนยอด
    const k = new Kit(), f = new Kit();
    [[.02, -.05, .92, 1], [-.2, .15, .66, .76]].forEach(([x, z, h, s], n) => {
      fat(k, [[x, 0, z], [x + .012, h * .5, z], [x, h, z]], [.042 * s, .036 * s, .022 * s], '#74b048', { m: 'leaf', seg: 10, n: 9, c2: '#a8d860' }); for (let i = 1; i < 4; i++) k.ball(.041 * s - i * .003, '#98cc5c', { m: 'leaf', p: [x + .008, h * i * .22, z], s: [1, .42, 1], seg: 12 });
      for (let i = 0; i < (n ? 4 : 6); i++) puff(k, [x, h * (.12 + i * .13), z], i * 2.5 + n * 1.5 + .4, 1.02, .13 * s, .44 * s, G1, G2, { droop: 1.2, tip: .35, A: 11 });
      for (let i = 0; i < 5; i++) { const a = i * 1.257, T = [x + Math.sin(a) * .07 * s, h + .13 * s, z + Math.cos(a) * .07 * s]; fat(k, [[x, h - .02, z], [x + Math.sin(a) * .025, h + .07 * s, z + Math.cos(a) * .025], T], [.012, .011, .013], '#ecd070', { n: 4, seg: 6, c2: '#f8e8a0' }); } fat(k, [[x, h - .02, z], [x, h + .17 * s, z]], [.013, .015], '#ecd070', { n: 3, seg: 6, c2: '#f8e8a0' });
    }); cob(f, .028, -.05, .36, .55, 1.08); cob(f, .026, -.05, .5, 3.5, .92); cob(f, -.192, .15, .27, -.5, .82);
    return { body: k.build(), fruit: done(f) };
  },
  wheat() {
    // รวงอ้วนเหมือนเปียขนมปัง เจ็ดรวงเอียงออกจากกลาง
    const k = new Kit(), f = new Kit(); for (const [x, z, h] of [[0, 0, .46], [.23, .1, .36], [-.22, .13, .38], [.02, .27, .31], [.0, -.26, .41], [.25, -.17, .39], [-.25, -.16, .35]]) {
      const lx = x * .22, lz = z * .22, T = [x + lx, h, z + lz], a = Math.atan2(x, z) + (x ? 0 : .3); fat(k, [[x, 0, z], [x + lx * .3, h * .5, z + lz * .3], T], [.024, .021, .02], '#a0c44c', { m: 'leaf', seg: 8, n: 5, c2: '#e4d46c' }); for (const b of [.6, 3.3]) puff(k, [x, .02, z], a + b, 1.1, .095, .27, '#68ac44', '#c4e068', { droop: .8, tip: .3, A: 6 });
      const d = new THREE.Vector3(lx * 1.2, .3, lz * 1.2).normalize(), sx = Math.cos(a), sz = -Math.sin(a), at = (t, e = 0, q = 0) => [T[0] + d.x * t + sx * e + Math.sin(a) * q, T[1] + d.y * t, T[2] + d.z * t + sz * e + Math.cos(a) * q]; const L0 = f.list.length; f.ball(.042, '#dc9a30', { p: at(.13), s: [1, 3.4, 1], seg: 7, m: 'paint' });
      for (let q = 0; q < 6; q++) { const w = [.04, .046, .046, .043, .038, .031][q], y = .0 + q * .05; for (const e of [-1, 1]) f.ball(w, q % 2 ? '#eeac3a' : '#e8a232', { p: at(y, e * w * .86), s: [.74, 1.55, .9], r: [0, a, -e * .42], seg: 8, c2: '#ffe08c', m: 'paint' }); for (const e of [-1, 1]) f.ball(w * .9, '#f2b444', { p: at(y + .025, 0, e * w * .84), s: [.9, 1.5, .74], r: [e * .36, a, 0], seg: 7, c2: '#ffe8a0', m: 'paint' }); } f.ball(.028, '#f6c254', { p: at(.305), s: [.9, 1.7, .9], seg: 8, c2: '#fff0b4', m: 'paint' }); for (let q = 0; q < 5; q++) { const e = (q - 2) * .5; fat(f, [at(.2 + (q % 2) * .04, e * .05, (q % 2 - .5) * .05), at(.33, e * .1, (q % 2 - .5) * .08), at(.45 - Math.abs(e) * .05, e * .17, (q % 2 - .5) * .12)], [.007, .0055, .004], '#f0c860', { n: 2, seg: 4, c2: '#ffeaa8' }); } pin(f, L0, T);
    } return { body: k.build(), fruit: done(f) };
  },
  rice() {
    // กอข้าวใบโค้งมน รวงหนักห้อยเป็นพวงเมล็ดอ้วนสีครีมทอง
    const k = new Kit(), f = new Kit(); for (const [cx, cz, s] of [[0, 0, 1.1], [.26, .22, .9], [-.25, .24, .92], [.25, -.25, .95], [-.25, -.23, .9]]) {
      const b0 = cx * 9 + cz * 4; for (let i = 0; i < 5; i++) puff(k, [cx, 0, cz], b0 + i * 1.257, 1.32 - (i % 2) * .22, .1 * s, .42 * s, G1, '#b4e068', { droop: .75, tip: .35, A: 7 });
      for (let i = 0; i < 2; i++) { const a = b0 + .5 + i * 2.8, dx = Math.sin(a), dz = Math.cos(a), h = (.47 + i * .05) * s, P = [[cx, .02, cz], [cx + dx * .03, h * .75, cz + dz * .03], [cx + dx * .09, h * 1.08, cz + dz * .09], [cx + dx * .17, h * 1.0, cz + dz * .17], [cx + dx * .205, h * .66, cz + dz * .205]]; fat(k, P, [.018, .017, .015, .013, .01], '#a0c850', { m: 'leaf', n: 10, seg: 7, c2: '#dcd87c' }); const cv = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))); for (let q = 0; q < 8; q++) { const p = cv.getPoint(.53 + q * .066), t = cv.getTangent(.53 + q * .066), w = [.026, .031, .034, .036, .036, .034, .031, .026][q], L0 = f.list.length, tl = Math.atan2(Math.hypot(t.x, t.z), t.y); for (const e of q === 7 ? [0] : [-1, 1]) f.ball(w, q % 2 ? '#f2cc6c' : '#e8bc54', { p: [p.x + dz * e * w * .72, p.y - .006, p.z - dx * e * w * .72], s: [.78, 1.55, .78], r: [0, a, e * .4], seg: 7, c2: '#fff0b8', m: 'paint' }); if (q % 2) f.ball(w * .9, '#f6d67c', { p: [p.x + dx * w * .5, p.y + .012, p.z + dz * w * .5], s: [.78, 1.5, .78], r: [tl * .3, a, 0], seg: 7, c2: '#fff4c4', m: 'paint' }); pin(f, L0, [p.x, p.y, p.z]); } }
    } return { body: k.build(), fruit: done(f) };
  },
  strawberry() {
    // กอเตี้ยจากตาเหง้ากลางกอ ใบประกอบสามใบย่อยขอบหยักบนก้านใบยาวอมแดง โคนกอปูฟางกันผลแตะดิน
    // ดอกขาวห้ากลีบเกสรเหลือง ผลห้อยจากก้านโค้งลงมาพักบนฟาง มีทั้งลูกสุก ลูกกำลังแดง และลูกอ่อน ไหลแตกออกไปมีต้นอ่อนที่ปลาย
    const k = new Kit(), f = new Kit(), r = rng(41);
    for (let i = 0; i < 34; i++) { const a = r() * 6.283, R = .06 + Math.sqrt(r()) * .26, L = .025 + r() * .035, ya = r() * 6.283; k.rod([Math.sin(a) * R - Math.cos(ya) * L, .012, Math.cos(a) * R + Math.sin(ya) * L], [Math.sin(a) * R + Math.cos(ya) * L, .012 + r() * .006, Math.cos(a) * R - Math.sin(ya) * L], .0045, r() < .5 ? '#d8b860' : '#e8cc80'); }
    k.cone(.05, .05, '#7a6a3a', { p: [0, .03, 0], seg: 10 }).ball(.032, '#6a8a3a', { p: [0, .05, 0], s: [1, .6, 1], seg: 10 });
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + .3, L = .2 + (i % 3) * .05, h = .2 + (i % 4) * .045, tip = [Math.sin(a) * L * .55, h, Math.cos(a) * L * .55];
      fat(k, [[0, .05, 0], [Math.sin(a) * .03, h * .6, Math.cos(a) * .03], [tip[0] * .8, h * .97, tip[2] * .8], tip], [.0075, .0068, .006, .0055], '#7a8a3a', { m: 'leaf', n: 8, seg: 6, c2: '#9ab04a' });
      const c = i % 2 ? '#3a8030' : '#46902f', c2 = i % 2 ? '#7cbc4c' : '#8cc858'; leaflet(k, tip, a, .2, .12, .16, c, c2); leaflet(k, tip, a + .95, 0, .105, .14, c, c2); leaflet(k, tip, a - .95, 0, .105, .14, c, c2); }
    // ไหล: ลำต้นเลื้อยสีแดงทอดไปบนฟาง ปลายมีต้นอ่อนสามใบ
    { const e = [.36, .02, -.18]; fat(k, [[.02, .05, 0], [.16, .07, -.06], [.28, .03, -.14], e], [.005, .0045, .004, .004], '#a8443a', { m: 'leaf', n: 10, seg: 5 }); for (let q = 0; q < 3; q++) leaflet(k, [e[0], e[1] + .02, e[2]], q * 2.1 + .3, .5, .04, .055, G3, G4); }
    const flower = (x, y, z) => { fat(k, [[0, .06, 0], [x * .5, y + .03, z * .5], [x, y, z]], [.005, .0045, .004], '#7a9a3a', { m: 'leaf', n: 6, seg: 5 }); for (let q = 0; q < 5; q++) { const a = q * 1.2566; k.ball(.024, '#fffcf2', { p: [x + Math.sin(a) * .026, y + .004, z + Math.cos(a) * .026], s: [1, .22, 1.15], r: [0, a, 0], seg: 12 }); } k.ball(.016, '#f2c830', { p: [x, y + .01, z], s: [1, .6, 1], seg: 10 }); for (let q = 0; q < 10; q++) { const a = q * .628; k.ball(.003, '#d8a020', { p: [x + Math.sin(a) * .015, y + .012, z + Math.cos(a) * .015], seg: 4 }); } };
    flower(.12, .2, .06); flower(-.07, .23, -.11);
    // ผล: ก้านจากกลางกอโค้งขึ้นแล้วลงมาหาขั้ว ลูกห้อยหัวลง ปลายชี้ออกนอกกอ พักบนฟาง
    for (const [a, R, s, ripe] of [[.7, .25, .52, 1], [2.5, .27, .5, 1], [3.9, .22, .46, .55], [5.2, .26, .5, 1], [1.6, .17, .3, 0]]) {
      const x = Math.sin(a) * R, z = Math.cos(a) * R, L0 = f.list.length, top = berry1(f, x, .075 * (s / .5) + .01, z, s, .45, { yaw: a + PI, ripe, stem: 0 });
      fat(f, [[x * .15, .07, z * .15], [x * .45, .17, z * .45], [x * .85, top[1] + .06, z * .85], top], [.0055, .005, .0048, .0045], '#6a9a3a', { m: 'leaf', n: 9, seg: 5 }); pin(f, L0, [x * .15, .07, z * .15]); }
    return { body: k.build(), fruit: done(f) };
  },
  pumpkin() {
    // ลูกใหญ่แป้น ร่องนุ่ม ขั้วงอ ใบกลมใหญ่สี่ใบกับเถาม้วน
    const k = new Kit(), f = new Kit(); fat(k, [[.05, .05, .1], [.3, .05, .2], [.38, .05, -.08], [.18, .05, -.34], [-.16, .05, -.34], [-.38, .05, -.1], [-.32, .05, .2]], [.02, .02, .02, .02, .019, .018, .016], '#7cb84c', { m: 'leaf', n: 34, seg: 8 });
    for (const [a, R, s, h] of [[.95, .33, .3, .17], [2.5, .34, .32, .2], [3.9, .34, .3, .22], [5.35, .33, .31, .16]]) { const x = Math.sin(a) * R, z = Math.cos(a) * R; fat(k, [[x * .95, .04, z * .95], [x, h * .7, z], [x * .86, h, z * .86]], [.017, .015, .014], '#8ccc58', { m: 'leaf', n: 5, seg: 7 }); puff(k, [x * .72, h, z * .72], a, .32, s, s * .95, G1, G2, { droop: .7, tip: -.45, wave: .9, A: 10 }); } { const P = [[.37, .05, .02]]; for (let i = 0; i < 15; i++) P.push([.4 + Math.cos(i * .95) * .032, .06 + i * .013, .05 + Math.sin(i * .95) * .032]); k.tube(P, .0075, '#a4d860', { m: 'leaf', n: 44, rs: 6 }); }
    fat(k, [[-.33, .04, .18], [-.33, .09, .24], [-.3, .125, .27]], [.016, .014, .02], '#8ccc58', { m: 'leaf', n: 5, seg: 7 }); for (let i = 0; i < 5; i++) puff(k, [-.3, .12, .27], i * 1.257, .75, .085, .12, '#ffb02c', '#ffe26c', { A: 5, droop: .4, tip: .1 });
    f.add(ribbed(.31, .235, 8, .15, D(8)), '#ea701c', { p: [0, .215, 0], c2: '#ffb44c', m: 'paint' }); const E = (t) => [Math.sin(t) * .385, .215 + Math.cos(t) * .275, Math.sin(t) * .06 + .02]; fat(f, [[0, .37, 0], [-.005, .45, 0], [.03, .515, .005]], [.062, .04, .046], '#7c9840', { n: 7, seg: 10, c2: '#a4bc58' }); fat(f, [[.025, .505, .005], [.09, .525, .012], E(.55), E(.9), E(1.25), E(1.65), [.36, .05, .06]], [.026, .02, .018, .018, .018, .018, .02], '#7cb84c', { m: 'leaf', n: 22, seg: 8, c2: '#a8dc60' }); pin(f, 0, [.36, .05, .06]);
    return { body: k.build(), fruit: done(f) };
  },
};
// สร้างพืชตามความละเอียด: 2 = ระยะใกล้ 1 = ระยะไกล
// แก้วใสแบบของจริง: ตรงกลางที่มองตั้งฉากแทบใส เห็นของข้างในสีสด ขอบที่ผิวแก้วเอียงหนีสายตาสะท้อนแสงขาวขึ้นมา
let JAR_GLASS = null;
const jarGlass = () => { if (JAR_GLASS) return JAR_GLASS; const m = new THREE.MeshStandardNodeMaterial({ color: '#f4fbff', transparent: true, roughness: .03, metalness: 0, depthWrite: false, side: THREE.FrontSide }); const f = pow(float(1).sub(abs(dot(normalView, positionViewDirection))), 2.5); m.opacityNode = mix(float(.03), float(.7), f); return (JAR_GLASS = m); };
const FRUIT_GEO = {};
const hiq = (fn) => { const q = Kit.q; DT = 2; Kit.q = 1.5; try { return fn(); } finally { DT = 1; Kit.q = q; } };
export const cropGeo = (k, hi) => hi ? hiq(() => CROP_GEO[k]()) : CROP_GEO[k]();
// ต้นกล้า: ใบคู่กลมๆ บนก้านอวบ
export const sproutGeo = () => { const k = new Kit(); fat(k, [[0, 0, 0], [.006, .05, 0], [0, .1, 0]], [.02, .017, .016], '#a4dc64', { m: 'leaf', n: 5, seg: 8 }); for (const e of [0, 1]) puff(k, [0, .095, 0], e * PI + .5, .62, .15, .16, '#62b048', '#c8f078', { droop: .6, tip: -.1, A: 7 }); for (const e of [0, 1]) puff(k, [0, .1, 0], e * PI + 2.07, 1.15, .07, .09, '#84c858', '#dcf890', { droop: .4, tip: .1, A: 5 }); return k.build(); };

// ไอเท็มเดี่ยวๆ (ใช้ทำไอคอนและโชว์ในตะกร้า)
const W9 = '#c99a5c';
// แนบผิว: ดันรูปที่วาดตั้งแต่ from ถึง to ให้ราบไปกับผิวหน้าสุด (ฝั่ง +z) ของชิ้นที่วาดก่อน tgt
// ใช้กับฉลากและลายพิมพ์บนฉลาก ไม่ให้นูนลอยจากขวดหรือถุง: off = ห่างผิว, depth = ความหนาที่เหลือของลาย
// แบ่งสามเหลี่ยมที่ยาวเกิน e ออกเป็นสองซ้ำจนสั้นพอ ลายจะได้โค้งตามผิวได้ ไม่ตัดเป็นเส้นตรงจมลงไปในผิวโค้ง
function finer(g, e) {
  const names = Object.keys(g.attributes), src = names.map((n) => [n, g.attributes[n].array, g.attributes[n].itemSize]), out = names.map(() => []), pa = g.attributes.position.array, e2 = e * e;
  const vtx = (n) => src.map(([, a, s]) => Array.from(a.slice(n * s, n * s + s)));
  const mid = (A, B) => A.map((v, i) => v.map((x, j) => (x + B[i][j]) / 2)), d2 = (A, B) => { const a = A[0], b = B[0]; return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; };
  const put = (A, B, Cc, depth) => { const ab = d2(A, B), bc = d2(B, Cc), ca = d2(Cc, A), m = Math.max(ab, bc, ca); if (m <= e2 || depth > 10) { for (const V of [A, B, Cc]) V.forEach((v, i) => out[i].push(...v)); return; }
    if (m === ab) { const M = mid(A, B); put(A, M, Cc, depth + 1); put(M, B, Cc, depth + 1); } else if (m === bc) { const M = mid(B, Cc); put(A, B, M, depth + 1); put(A, M, Cc, depth + 1); } else { const M = mid(Cc, A); put(A, B, M, depth + 1); put(M, B, Cc, depth + 1); } };
  for (let t = 0; t < pa.length / 9; t++) put(vtx(t * 3), vtx(t * 3 + 1), vtx(t * 3 + 2), 0);
  src.forEach(([n, , s], i) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[i]), s)));
}
function conform(k, tgt, from, to, off = .0012, depth = 0) {
  const L = k.list.slice(from, to); if (!L.length) return; for (const g of L) finer(g, .006); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const g of L) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 3) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); z0 = Math.min(z0, a[i + 2]); z1 = Math.max(z1, a[i + 2]); } }
  const h = .0025, m = .01; x0 -= m; y0 -= m; x1 += m; y1 += m; const W = Math.ceil((x1 - x0) / h) + 1, H = Math.ceil((y1 - y0) / h) + 1, Z = new Float32Array(W * H).fill(-Infinity);
  for (const g of k.list.slice(0, tgt)) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) {
    const ax = a[i], ay = a[i + 1], az = a[i + 2], bx = a[i + 3], by = a[i + 4], bz = a[i + 5], cx = a[i + 6], cy = a[i + 7], cz = a[i + 8];
    const tx0 = Math.min(ax, bx, cx), tx1 = Math.max(ax, bx, cx), ty0 = Math.min(ay, by, cy), ty1 = Math.max(ay, by, cy); if (tx1 < x0 || tx0 > x1 || ty1 < y0 || ty0 > y1) continue;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-12) continue;
    for (let gy = Math.max(0, Math.floor((ty0 - y0) / h)); gy <= Math.min(H - 1, Math.ceil((ty1 - y0) / h)); gy++) for (let gx = Math.max(0, Math.floor((tx0 - x0) / h)); gx <= Math.min(W - 1, Math.ceil((tx1 - x0) / h)); gx++) {
      const px = x0 + gx * h, py = y0 + gy * h, u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const z = u * az + v * bz + w * cz, q = gy * W + gx; if (z > Z[q]) Z[q] = z; } } }
  const at = (x, y) => { const fx = (x - x0) / h, fy = (y - y0) / h, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy; let s = 0, n = 0; for (const [dx, dy, w] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) { const X = Math.min(W - 1, ix + dx), Y = Math.min(H - 1, iy + dy), z = Z[Y * W + X]; if (z > -Infinity && w > 0) { s += z * w; n += w; } } return n ? s / n : null; };
  for (const g of L) { const p = g.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { const s = at(a[i], a[i + 1]); if (s == null) continue; a[i + 2] = s + off + (z1 > z0 ? (a[i + 2] - z0) / (z1 - z0) : 0) * depth; } p.needsUpdate = true; g.computeVertexNormals(); }
}
// ฉลาก: แผ่นกระดาษ (แบ่งตารางละเอียดให้โค้งตามผิวได้) กับลายบนฉลาก แนบผิวทั้งคู่
const card = (k, w, h, col, x, y, o = {}) => k.add(new THREE.PlaneGeometry(w, h, Math.ceil(w / .01), Math.ceil(h / .01)), col, { p: [x, y, 1], ...o });
// ลายแต่ละชั้นวางทับชั้นก่อนหน้า ห่างกันชั้นละนิดเดียว จึงไม่นูนและไม่กระพริบซ้อนกัน
const label = (k, cardFn, ...arts) => { const a = k.list.length; cardFn?.(); conform(k, a, a, k.list.length, .0012); for (const f of arts) { if (!f) continue; const b = k.list.length; f(); conform(k, b, b, k.list.length, .0007, .0012); } };
// ลายลูกเต๋าเนื้อมะม่วงบนซีกที่ดันบาน: ตรงกลางเต๋าใหญ่ชิดกัน ยิ่งออกขอบยิ่งเล็กและห่างเพราะเอียงหนีสายตา
function hedge(k, cx, cy, rx, ry, rot, col, c2, sh) {
  const G = .03, cr = Math.cos(rot), sr = Math.sin(rot); for (let a = -4; a <= 4; a++) for (let b = -5; b <= 5; b++) { const u = a * G, v = b * G, q = Math.hypot(u / rx, v / ry); if (q > 1.02) continue; const sc = (1 - .5 * q * q) * G * .9, px = u * (1 + .18 * q) + sh, py = v * (1 + .18 * q) - sh;
    k.add(new RoundedBoxGeometry(sc, sc, .01, 2, sc * .18), col, { p: [cx + px * cr - py * sr, cy + px * sr + py * cr, .32], r: [0, 0, rot], c2 }); }
}
// ถุงตั้งได้ (ซองซิป): ผิวหน้า-หลังป่องกลาง ปากซีลแบน ก้นจีบเป็นวงรี สีตามตำแหน่งด้วย colorAt(x, y, z)
function pouch(k, W, H, y0, T0, colorAt) {
  const NX = 30, NY = 40, P = [], I = [], T = (v) => v > .9 ? .004 : v > .8 ? .004 + (T0 - .004) * (1 - (v - .8) / .1) ** 2 : T0 * (.78 + .22 * Math.sin(Math.PI * Math.min(1, v / .8))), row = (side, j) => side * (NY + 1) * (NX + 1) + j * (NX + 1);
  for (const side of [0, 1]) for (let j = 0; j <= NY; j++) { const v = j / NY, y = y0 + v * H, t = T(v), wv = W / 2 * (v < .05 ? .97 + v * .6 : 1); for (let i = 0; i <= NX; i++) { const u = i / NX * 2 - 1, cr = .045, ex = Math.max(0, Math.abs(u) * wv - (W / 2 - cr)), yy = ex > 0 ? Math.min(y, y0 + H - cr + Math.sqrt(Math.max(0, cr * cr - ex * ex))) : y; P.push(u * wv, yy, (side ? -1 : 1) * t * Math.pow(Math.max(0, 1 - u * u), .45)); } }
  for (const side of [0, 1]) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = row(side, j) + i, b = a + 1, c = a + NX + 1, d = c + 1; if (side) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); }
  for (let i = 0; i < NX; i++) { const f = row(0, 0) + i, g = row(1, 0) + i; I.push(f, g, f + 1, f + 1, g, g + 1); const ft = row(0, NY) + i, gt = row(1, NY) + i; I.push(ft, ft + 1, gt, ft + 1, gt + 1, gt); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); k.add(g, '#fafaf6', { m: 'paint' });
  const m = k.list.at(-1), Q = m.attributes.position, A = m.attributes.color.array, c = new THREE.Color(), cache = {};
  for (let i = 0; i < Q.count; i++) { const h = colorAt(Q.getX(i), Q.getY(i), Q.getZ(i)); c.copy(cache[h] ||= tone(C(h))); A[i * 3] = c.r; A[i * 3 + 1] = c.g; A[i * 3 + 2] = c.b; } m.attributes.color.needsUpdate = true;
}
const sack = (k, c, c2) => k.lathe([[0, -.38], [.24, -.38], [.33, -.28], [.33, .0], [.27, .14], [.29, .2], [.25, .22], [.21, .16], [0, .16]], c, { m: 'cloth', c2, seg: 30 }).tor(.27, .022, RDT, { m: 'cloth', p: [0, .12, 0], r: [PI / 2, 0, 0], seg: 26 });
// ถุงแป้งกระดาษ: ทรงกล่องป่องเล็กน้อยเมื่อบรรจุเต็ม ไหล่บนสอบเข้าเป็นสันพับ ปากถุงพับลงหนึ่งทบแล้วเย็บลวดสองตัว
// ข้างถุงมีรอยพับจีบเข้าด้านใน แถบสีคาดหน้าถุงกับป้ายขาว (แนบผิวกระดาษ)
const bag = (k, c, b) => {
  const W = .4, H = .5, Dd = .26, y0 = -.33, g = new THREE.BoxGeometry(W, H, Dd, 14, 22, 10), Q = g.attributes.position;
  for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), v = (y + H / 2) / H, u = 2 * x / W, bul = 1 + .14 * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v / .86)) ** .6, pin = v > .8 ? Math.max(.05, 1 - (v - .8) / .2) : 1, xs = 1 + .04 * (1 - (2 * z / Dd) ** 2) * Math.sin(Math.PI * Math.min(1, v / .86));
    Q.setXYZ(i, x * xs, y0 + v * H, z * bul * pin); }
  g.computeVertexNormals(); k.add(g, c, { m: 'cloth', c2: '#ffffff' });
  k.add(new RoundedBoxGeometry(W + .004, .06, .016, 2, .004), c, { m: 'cloth', p: [0, y0 + H + .028, 0] }).add(new RoundedBoxGeometry(W + .004, .05, .014, 2, .004), b, { m: 'cloth', p: [0, y0 + H + .03, .016], r: [-.35, 0, 0] });
  for (const x of [-.11, .11]) k.box(.03, .006, .004, '#b8c0c6', { m: 'metal', p: [x, y0 + H + .03, .027], r: [-.35, 0, 0] });
  label(k, () => card(k, W - .02, .24, b, 0, -.1), () => card(k, .28, .19, '#fffaf0', 0, -.1));
};
const bottle = (k, c, c2, s = 1, p = [0, 0, 0]) => { const P = (y, z = 0) => [p[0], p[1] + y * s, p[2] + z * s]; k.lathe([[0, -.38], [.16, -.38], [.19, -.34], [.19, -.02], [.16, .08], [.085, .17], [.08, .27], [0, .27]], c, { p, s, c2, seg: 44 }).cyl(.1, .1, .09, '#fff3d6', { p: P(.3), s, seg: 28 }); for (let i = 0; i < 20; i++) k.box(.008, .07, .012, '#efe2c2', { p: P(.3, 0).map((v, j) => j === 0 ? v + Math.sin(i / 20 * 6.283) * .1 * s : j === 2 ? v + Math.cos(i / 20 * 6.283) * .1 * s : v), r: [0, i / 20 * 6.283, 0], s: [s, s, s] }); k.add(new THREE.CylinderGeometry(.1913, .1913, .2, 44, 1, true, -1.35, 2.7), '#fff6e4', { p: P(-.16), s: [s, s, s] }); for (const y of [-.065, -.255]) k.add(new THREE.CylinderGeometry(.1922, .1922, .014, 44, 1, true, -1.35, 2.7), RDT, { p: P(y), s: [s, s, s] }); k.tor(.086, .014, RDT, { m: 'cloth', p: P(.2), s, r: [PI / 2, 0, 0], seg: 18 }); };
// มะม่วงหนึ่งลูก: ทรงไตป่องท้องมีจะงอยปลาย สีไล่จากเขียวที่ขั้วเป็นเหลือง แก้มแดงอมส้มกลืนไปในผิว ขั้วสั้นกับใบเรียวยาว
export function mango1(k, X, Y, Z, s) {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const t = y; x = x * .66 + .2 * (1 - t * t) - .13 * Math.max(0, -t - .35) * (x < 0 ? 1.6 : .6); z *= .58; y = y * 1.0 + .06 * x; p.setXYZ(i, x * .3 * s, y * .3 * s, z * .3 * s); }
  g.computeVertexNormals(); const R = [0, 0, -.38]; k.add(g, '#f2bc3c', { p: [X, Y, Z], r: R });
  const m = k.list.at(-1), P = m.attributes.position, A = m.attributes.color.array, G = tone(C('#9cbc48')), Yl = tone(C('#f4c23c')), O = tone(C('#f39a34')), Rd = tone(C('#e65a3a')), c = new THREE.Color(), cs = Math.cos(.38), sn = Math.sin(.38);
  for (let i = 0; i < P.count; i++) { const wx = P.getX(i) - X, wy = P.getY(i) - Y, wz = P.getZ(i) - Z, lx = (wx * cs - wy * sn) / (.3 * s), ly = (wx * sn + wy * cs) / (.3 * s), lz = wz / (.3 * s); const top = Math.max(0, Math.min(1, (ly - .45) / .5)) * (lx < .1 ? 1 : .6), blush = Math.max(0, Math.min(1, (lx * .9 + ly * .35 + lz * .25 - .05) / .5)); c.copy(Yl).lerp(O, blush * .8).lerp(Rd, Math.max(0, blush - .55) * 1.4).lerp(G, top * .75); A[i * 3] = c.r; A[i * 3 + 1] = c.g; A[i * 3 + 2] = c.b; }
  m.attributes.color.needsUpdate = true;
  const tip = [X + Math.sin(.38) * .3 * s * .95 - .02 * s, Y + Math.cos(.38) * .3 * s * .93, Z]; k.cyl(.016 * s, .022 * s, .07 * s, '#6a4a30', { p: [tip[0], tip[1] + .025 * s, tip[2]], r: [0, 0, -.38], seg: 8 }); k.leaf(.07 * s, .34 * s, .45, '#3f7f34', { m: 'leaf', c2: '#7cbc4c', p: [tip[0] - .01 * s, tip[1] + .05 * s, tip[2]], r: [.2, .3, 1.25] });
}
// ส้มเขียวหวาน: ทรงแป้นเล็กน้อย ผิวเป็นรูขุมขนเล็กๆ ทั่วลูก (ยุบผิวลง ไม่ใช่เม็ดนูน) สีเขียวอมเหลืองที่ขั้วไล่เป็นส้ม
// ขั้วมีกลีบเลี้ยงห้าแฉก ก้านสั้นกับใบมันสองใบ ก้นมีจุดสะดือ
export function orange1(k, X, Y, Z, s) {
  const g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 1 - .022 * (h(Math.round(x * 22), Math.round(y * 22), Math.round(z * 22)) > .55 ? 1 : 0) - .03 * Math.max(0, y - .85) * 6; p.setXYZ(i, x * d * .3 * s, y * d * .27 * s, z * d * .3 * s); }
  g.computeVertexNormals(); k.add(g, '#f39a2c', { p: [X, Y, Z] });
  const m = k.list.at(-1), P = m.attributes.position, A = m.attributes.color.array, Gn = tone(C('#9ab43a')), Or = tone(C('#f4952a')), Dp = tone(C('#e07a1c')), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const y = (P.getY(i) - Y) / (.27 * s), x = (P.getX(i) - X) / (.3 * s), n = h(Math.round(x * 9), Math.round(y * 9), Math.round((P.getZ(i) - Z) * 30 / s)); c.copy(Or).lerp(Dp, Math.max(0, -y) * .5 + n * .12).lerp(Gn, Math.max(0, Math.min(1, (y - .35) / .55)) * (.55 + .3 * Math.sin(x * 3))); A[i * 3] = c.r; A[i * 3 + 1] = c.g; A[i * 3 + 2] = c.b; }
  m.attributes.color.needsUpdate = true;
  const T = Y + .27 * s; for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.leaf(.03 * s, .05 * s, .2, '#5a8a2e', { m: 'leaf', p: [X + Math.sin(a) * .012 * s, T - .004 * s, Z + Math.cos(a) * .012 * s], r: [-1.35, a, 0] }); }
  k.cyl(.012 * s, .016 * s, .05 * s, '#6a7a34', { p: [X, T + .02 * s, Z], seg: 8 }).rod([X, T + .04 * s, Z], [X - .05 * s, T + .07 * s, Z + .01 * s], .009 * s, '#6a5a34');
  k.leaf(.1 * s, .24 * s, .35, '#2f6f2c', { m: 'leaf', c2: '#5fa04a', p: [X - .05 * s, T + .07 * s, Z + .01 * s], r: [.15, .5, 1.05] }).leaf(.08 * s, .19 * s, .3, '#34772e', { m: 'leaf', c2: '#6cae52', p: [X - .045 * s, T + .07 * s, Z + .01 * s], r: [-.3, 2.4, .9] });
  k.cyl(.02 * s, .02 * s, .004 * s, '#c8781c', { p: [X, Y - .272 * s, Z], seg: 10 });
}
// แอปเปิ้ลหนึ่งลูก: ไหล่กว้างกว่าก้น บุ๋มที่ขั้วและก้น ผิวแดงมีริ้วเหลืองอมเขียวไล่ขึ้นจากก้น ก้านสั้นกับใบหนึ่งใบ
export function apple1(k, X, Y, Z, s, o = {}) {
  // o.cut = ผ่าครึ่งตามแนวขั้ว หน้าตัดหัน +z (ก่อนหมุน) / o.rot = [x, y, z] หมุนทั้งลูก / o.leaf = false ไม่มีใบที่ก้าน
  const b = new Kit(), R = .3 * s, g = new THREE.SphereGeometry(1, 44, 34), p = g.attributes.position, cut = !!o.cut;
  // ทรงแอปเปิ้ลจริง: ไหล่กว้าง ข้างเกือบตรง ก้นแบนกว้างไม่แหลม (ดันรัศมีแนวนอนให้อิ่มเต็ม) หลุมขั้วลึกพอดี ก้นบุ๋มตื้นๆ
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), f = r > 1e-6 ? Math.pow(r, .62) / r : 0, rr = r * f, w = 1 + .07 * y, yy = y < 0 ? y * .78 : y * .88, dip = .24 * Math.pow(Math.max(0, y - .6) / .4, 2) * Math.max(0, 1 - rr / .55) - .1 * Math.pow(Math.max(0, -y - .75) / .25, 2) * Math.max(0, 1 - rr / .5); p.setXYZ(i, x * f * w * R, (yy - dip) * R, cut && z > 0 ? 0 : z * f * w * R); }
  g.computeVertexNormals(); b.add(g, '#d8302a', {});
  // ผิว: แดงเข้มมีริ้วแดงสดตามแนวพู ก้นไล่เป็นเหลืองอมเขียว จุดกระเล็กสีครีม หลุมขั้วสีน้ำตาลสนิม
  // หน้าตัด: เนื้อครีม ขอบใต้เปลือกอมชมพูนิดๆ แกนกลางเป็นรูปไข่สีอ่อนมีเส้นขอบแกน เมล็ดสีน้ำตาลอยู่กลางแกน
  const m = b.list.at(-1), Pp = m.attributes.position, A = m.attributes.color.array, T = (h) => tone(C(h)), R1 = T('#a8101a'), R2 = T('#d8303a'), Yg = T('#d8b850'), DT = T('#f4e0a0'), RU = T('#9a7a3a'), FL = T('#f6ecc8'), FP = T('#f0cfaa'), CO = T('#fdf6de'), CL = T('#e2cc90'), c = new THREE.Color(), hh = (a, q, e) => { const v = Math.sin(a * 127.1 + q * 311.7 + e * 74.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < Pp.count; i++) { const x = Pp.getX(i) / R, y = Pp.getY(i) / R, z = Pp.getZ(i) / R, a = Math.atan2(z, x), r = Math.hypot(x, z), st = .5 + .5 * Math.sin(a * 11 + Math.sin(a * 3) * 2 + y * 2);
    if (cut && Math.abs(z) < 1e-6) { const e = (x / .3) ** 2 + ((y + .03) / .44) ** 2, edge = Math.hypot(x / 1.02, y / .9); c.copy(FL).lerp(FP, Math.max(0, edge - .9) * 6); }
    else { c.copy(R1).lerp(R2, st * .55).lerp(Yg, Math.max(0, Math.min(1, (-y - .25) / .7)) * (.25 + st * .35) + Math.max(0, x * .5 - .3) * .2);
      if (hh(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) > .988) c.lerp(DT, .25); if (y > .35 && r < .3) c.lerp(RU, (1 - r / .3) * .8); if (y < -.6 && r < .22) c.lerp(RU, (1 - r / .22) * .6); }
    A[i * 3] = c.r; A[i * 3 + 1] = c.g; A[i * 3 + 2] = c.b; }
  m.attributes.color.needsUpdate = true;
  // ก้านโผล่จากก้นหลุมขั้ว เอียงเล็กน้อย ใบเดียวติดก้าน กลีบเลี้ยงแห้งห้ากลีบในหลุมก้น
  const T0 = R * .66, B0 = -R * .7; fat(b, [[0, T0 - .03 * s, 0], [.006 * s, T0 + .05 * s, 0], [.025 * s, T0 + .12 * s, .004 * s]], [.011 * s, .01 * s, .012 * s], '#5a3a22', { n: 6, seg: 7 });
  if (o.leaf !== false && !cut) b.leaf(.075 * s, .22 * s, .35, '#3f7f34', { m: 'leaf', c2: '#7cbc4c', p: [.02 * s, T0 + .1 * s, 0], r: [0, .6, -1.0] });
  for (let q = 0; q < 5; q++) { const a = q * 1.2566; b.leaf(.012 * s, .035 * s, .2, cut ? '#4a6a2a' : '#5a4a2a', { m: 'leaf', p: [Math.sin(a) * .006 * s, B0 + .006 * s, Math.cos(a) * .006 * s * (cut ? 0 : 1)], r: [0, a + PI / 2, 1.9] }); }
  if (cut) { b.add(new THREE.CircleGeometry(1, 40), '#fdf6de', { p: [0, -.02 * R, .0012 * s], s: [.26 * R, .46 * R, 1] }); b.add(new THREE.RingGeometry(.9, 1, 48), '#dcc488', { p: [0, -.02 * R, .0018 * s], s: [.26 * R, .46 * R, 1] }); }   /* แกนกลางกับเส้นขอบแกน */
  if (cut) for (const e of [-1, 1]) b.ball(.022 * s, '#5a3418', { p: [e * .03 * s, -.01 * s, .004 * s], s: [.75, 1.3, .45], r: [0, 0, e * .3], c2: '#8a5a30', seg: 10 });
  const M4 = new THREE.Matrix4().compose(new THREE.Vector3(X, Y, Z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), new THREE.Vector3(1, 1, 1));
  for (const q of b.list) { q.applyMatrix4(M4); k.list.push(q); }
}
// พวงองุ่น: ก้านพวงแตกเป็นแขนงย่อยสลับกัน ผลรีติดปลายขั้วสั้นๆ ไหล่พวงกว้างแล้วเรียวลงเป็นกรวย มีปีกพวงเล็กข้างบน
// ผลม่วงเข้มถึงม่วงแดง ผิวมีนวลขาวอมฟ้าจางๆ (o.green = องุ่นเขียว)
export function grapes1(k, X, Y, Z, s, seed = 1, o = {}) {
  // โครงพวงจริง: แกนพวงกลางจากขั้วลงไปปลาย แตกก้านแขนงเวียนรอบแกนเป็นข้อๆ (ข้อบนยาว ข้อล่างสั้นตามทรงกรวย)
  // แต่ละแขนงแตกเป็นก้านขั้วสั้นๆ ไปหาผลทุกลูก ผลทุกลูกจึงต่อกับก้านเสมอ ไม่มีลูกไหนลอย ข้อแรกยาวเป็นปีกพวง
  const r = rng(seed * 7 + 5), L = .54 * s, Rb = .052 * s, cols = o.green ? [['#5e9020', '#a8cc58'], ['#6a9c26', '#b4d662'], ['#76a82c', '#c0e06c']] : [['#2e0e38', '#7a5a9a'], ['#3a1244', '#8868a8'], ['#44163e', '#906a98']], lo = o.n ? o.n / 58 : 1, ST = '#7e7040', seg = o.seg ?? 16;
  const prof = (t) => (t < .15 ? .6 + 2.6 * t : 1 - .8 * Math.pow((t - .15) / .85, 1.2)) * .115 * s;
  const ax = (t) => [X + Math.sin(t * 3 + seed) * .012 * s, Y - .03 * s - t * L, Z + Math.cos(t * 2.3 + seed) * .01 * s];
  fat(k, [[X - .01 * s, Y + .1 * s, Z], [X, Y + .03 * s, Z], ax(0), ax(.4), ax(.8), ax(.97)], [.012 * s, .011 * s, .01 * s, .007 * s, .0045 * s, .0035 * s], '#6e5a32', { n: 14, seg: 7 });
  k.ball(.016 * s, '#5a4a2a', { p: [X - .006 * s, Y + .055 * s, Z], s: [1, .7, 1], seg: 8 });
  const B = [], add = (Q, dir, len) => { const b = Rb * (.88 + r() * .2), d = Math.hypot(...dir) || 1, u = dir.map((v) => v / d), c = Q.map((v, i) => v + u[i] * (len + b * .95)); if (B.some((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < (q[3] + b) * .82)) return false;
    const e = Q.map((v, i) => v + u[i] * len); k.rod(Q, e, .0028 * s, ST); k.ball(.0045 * s, '#8a8a4a', { p: e, seg: 6 }); const [c1, c2] = cols[Math.floor(r() * cols.length)];
    k.ball(b, c1, { p: c, s: [1, 1.14, 1], r: [Math.atan2(u[2], u[1]) * .6, 0, -Math.atan2(u[0], -u[1]) * .6], c2, seg }); B.push([...c, b]); return true; };
  const N = Math.max(7, Math.round(19 * lo));
  for (let i = 0; i < N; i++) { const t = (i + .35) / N, P0 = ax(t), a = i * 2.4 + seed, bl = prof(t) * (i === 1 && !o.noWing ? 1.7 : 1), dx = Math.cos(a), dz = Math.sin(a), E = [P0[0] + dx * bl, P0[1] - bl * .45, P0[2] + dz * bl], M0 = [P0[0] + dx * bl * .5, P0[1] - bl * .12, P0[2] + dz * bl * .5];
    fat(k, [P0, M0, E], [.0045 * s, .0038 * s, .003 * s], ST, { n: 6, seg: 5 });
    add(E, [dx, -.5, dz], .012 * s);   /* ผลปลายแขนง */
    const m = Math.max(1, Math.round(bl / (Rb * 1.1))); for (let q = 0; q < m; q++) { const f = .3 + .65 * q / m, Q = [P0[0] + (E[0] - P0[0]) * f, P0[1] + (E[1] - P0[1]) * f - Math.sin(f * PI) * bl * .05, P0[2] + (E[2] - P0[2]) * f];
      for (const side of [-1, 1, 0]) for (let tr = 0; tr < 5; tr++) { const w = side * (1.0 + r() * .7) + (side ? 0 : PI * (r() - .5) * .6), up = side ? -.35 - r() * .5 : .15, dir = [Math.cos(a + w) * .8 + dx * .2, up, Math.sin(a + w) * .8 + dz * .2]; if (add(Q, dir, (.01 + r() * .008) * s)) break; } } }
  { const T = ax(.97); add(T, [0, -1, 0], .01 * s); }
}
// ใบองุ่น: ใบเดี่ยวห้าแฉก โคนเว้าลึกตรงที่ก้านใบติด เส้นใบหลักห้าเส้นแผ่จากจุดนั้นไปปลายแฉก ขอบหยักฟันเลื่อย
// สร้างเป็นตารางรอบจุดก้านใบ (มุม x ระยะ) ระบายเส้นใบด้วยสีอ่อน ขอบใบงุ้มลงเล็กน้อย ใบตรงกลางนูนตามเส้นใบ
export function grapeLeaf(k, X, Y, Z, s, r = [0, 0, 0], col = '#3f8a34', c2 = '#86c056', o = {}) {
  const NA = o.n ?? 40, NR = o.rings ?? 5, LOBE = [[0, .16, .36], [1.2, .13, .34], [-1.2, .13, .34], [2.3, .07, .32], [-2.3, .07, .32]];   /* แฉกกลมมน แบบการ์ตูนเข้ากับเกม */   /* ใบกว้างทรงหัวใจ แฉกตื้น */
  const R = (a) => { let m = .3 - .04 * (Math.abs(a) / PI) ** 2; for (const [c, h, w] of LOBE) { let d = Math.abs(a - c); d = Math.min(d, 2 * PI - d); m += h * Math.exp(-((d / w) ** 2)); } const back = Math.abs(Math.abs(a) - PI); return m * (back < .3 ? .3 + .7 * back / .3 : 1) * s; };   /* ขอบเรียบไม่มีฟัน */
  const P = [], I = [], vein = [];
  for (let i = 0; i <= NA; i++) { const a = -PI + i / NA * 2 * PI, Ra = R(a); let vd = 9; for (const [c] of LOBE) { let d = Math.abs(a - c); d = Math.min(d, 2 * PI - d); vd = Math.min(vd, d); }
    for (let j = 0; j <= NR; j++) { const u = .03 + .97 * j / NR, rr = Ra * u, x = Math.sin(a) * rr, y = Math.cos(a) * rr; P.push(x, y, s * (.035 * u - .055 * u * u * u + .008 * Math.sin(a * 7) * u * u));   /* ใบเกือบแบน ขอบพลิ้วเล็กน้อย ไม่ห่อเป็นร่ม */ vein.push(Math.max(0, 1 - vd * rr / (.012 * s)) * (u > .08 && u < .8 ? .55 : 0)); } }   /* เส้นใบอ่อนๆ หนา ไม่ถึงขอบ */
  for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const M4 = new THREE.Matrix4().compose(new THREE.Vector3(X, Y, Z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(1, 1, 1)); const b = new Kit(); b.add(g, col, { m: 'paint' });
  { const m = b.list.at(-1), Q = m.attributes.position, A = m.attributes.color.array, c = new THREE.Color(), base = tone(C(col)), lite = tone(C(c2)), V = tone(C('#d4f0a0')), map = new Map(); for (let q = 0; q < P.length / 3; q++) map.set(P[q * 3].toFixed(5) + ',' + P[q * 3 + 1].toFixed(5), vein[q]);
    for (let q = 0; q < Q.count; q++) { const x = Q.getX(q), y = Q.getY(q), d = Math.hypot(x, y) / (.5 * s), v = map.get(x.toFixed(5) + ',' + y.toFixed(5)) || 0; c.copy(lite).lerp(base, Math.min(1, .35 + d * .9)).lerp(V, v * .75); A[q * 3] = c.r; A[q * 3 + 1] = c.g; A[q * 3 + 2] = c.b; } m.attributes.color.needsUpdate = true; }
  for (const q of b.list) { q.applyMatrix4(M4); k.list.push(q); }
}
// ลูกเกดหนึ่งเม็ด: ทรงรีแบนเล็กน้อย ผิวย่นเป็นร่องคดเคี้ยว สีน้ำตาลอมม่วงเงาเล็กน้อย
export function raisin1(k, X, Y, Z, s, seed = 1) {
  const g = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position, r = rng(seed * 13 + 1), f1 = 5 + r() * 3, f2 = 4 + r() * 3, ph = r() * 6;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = 1 - .16 * Math.abs(Math.sin(x * f1 + ph) * Math.cos(y * f2 + z * 4 + ph)) - .08 * Math.sin(z * 9 + y * 7); P.setXYZ(i, x * w * .03 * s, y * w * .021 * s, z * w * .026 * s); }
  g.computeVertexNormals(); k.add(g, r() < .5 ? '#4a2030' : '#5a2a22', { p: [X, Y, Z], r: [r() * .6, r() * 6, r() * .6], c2: '#7a3a3a' });
}
// สตรอว์เบอร์รีหนึ่งลูก: ทรงกรวยไหล่มนปลายแหลม หัวบุ๋มรับกลีบเลี้ยง ผิวเป็นหลุมเล็กๆ ที่เมล็ดฝังอยู่ (เมล็ดสีเหลืองจมในหลุม)
// สีแดงเข้มในหลุม แดงสดบนผิว ไหล่ใกล้ขั้วซีดลงเล็กน้อย กลีบเลี้ยงเรียวแหลมเก้ากลีบแผ่ออกรอบขั้ว ก้านสั้น
// o.ripe 0..1 (0 = ลูกอ่อนขาวอมเขียว), o.cut = ผ่าครึ่งเห็นเนื้อใน (หน้าตัดหันไป -z ก่อนหมุน), o.yaw หมุนรอบแกนตั้งหลังเอียง
export function berry1(k, X, Y, Z, s, tilt = 0, o = {}) {
  const b = new Kit(), n = o.n ?? 36, ripe = o.ripe ?? 1, cut = !!o.cut, H = .14 * s, R = .112 * s, A = [];
  for (let i = 0; i < n; i++) { const y = .66 - (i + .5) / n * 1.56, a = i * 2.39996, q = Math.sqrt(1 - y * y); A.push([q * Math.cos(a), y, q * Math.sin(a)]); }
  const dr = 1.75 / Math.sqrt(n), wOf = (y) => (.4 + .6 * Math.pow((y + 1) / 2, .72)) * (1 - .2 * Math.max(0, y - .55) / .45);
  const shape = (x, y, z) => { const r = Math.hypot(x, z), dent = y > 0 && r < .42 ? .2 * (1 - r / .42) ** 2 : 0, w = wOf(y); return [x * w * R, (y - dent) * H - (y < -.85 ? (y + .85) * .25 * H : 0), z * w * R]; };
  const g = new THREE.SphereGeometry(1, D(34), D(26)), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); let f = 1; for (const q of A) { const d = Math.hypot(x - q[0], y - q[1], z - q[2]); if (d < dr * .55) f = Math.min(f, 1 - .07 * (1 - d / (dr * .55)) ** 2); } if (cut && z < 0) z = 0; const v = shape(x * f, y * f, z * (cut && z === 0 ? 1 : f)); P.setXYZ(i, ...v); }
  g.computeVertexNormals(); b.add(g, '#d8161e', { m: 'paint' });
  { const m = b.list.at(-1), Q = m.attributes.position, C3 = m.attributes.color.array, c = new THREE.Color(), T = (h) => tone(C(h)), RD = T('#c8101a'), RB = T('#f2362c'), DP = T('#8a0612'), SH = T('#f4c8a0'), WG = T('#e8eec8'), PK = T('#f4a8a0'), CO = T('#fff0ea'), MI = T('#ff8a86');
    for (let i = 0; i < Q.count; i++) { const lx = Q.getX(i), ly = Q.getY(i), lz = Q.getZ(i), uy = ly / H, w = wOf(Math.max(-1, Math.min(1, uy))) * R, ux = lx / w, uz = lz / w;
      if (cut && Math.abs(lz) < .0005 * s) { const r = Math.min(1, Math.hypot(ux, uy * .9)), st = .5 + .5 * Math.sin(Math.atan2(uy, ux) * 16); c.copy(CO).lerp(MI, Math.max(0, r - .3) / .5 * (.6 + .4 * st)).lerp(RB, Math.max(0, r - .78) / .22); }
      else { let d = 9; const L = Math.hypot(ux, uy, uz) || 1; for (const q of A) d = Math.min(d, Math.hypot(ux / L - q[0], uy / L - q[1], uz / L - q[2])); const dip = Math.max(0, 1 - d / (dr * .5)); c.copy(RD).lerp(RB, .35 + .3 * Math.sin(ux * 7 + uy * 5)).lerp(DP, dip * .55).lerp(SH, Math.max(0, uy - .6) * .7);
        if (ripe < 1) { const u = 1 - ripe; c.lerp(WG, u * Math.min(1, .6 + (uy + 1) * .3)).lerp(PK, ripe * .3 * Math.max(0, -uy)); } }
      C3[i * 3] = c.r; C3[i * 3 + 1] = c.g; C3[i * 3 + 2] = c.b; } m.attributes.color.needsUpdate = true; }
  for (const q of A) { if (cut && q[2] < .05) continue; const [x, y, z] = shape(q[0] * .975, q[1] * .975, q[2] * .975); const a = Math.atan2(q[0], q[2]); b.ball(.0075 * s, ripe > .5 ? '#f0c838' : '#c8d070', { p: [x, y, z], s: [.7, 1.25, .7], r: [0, a, 0], seg: 6 }); }
  const top = shape(0, 1, 0), ty = top[1] + .006 * s;
  if (!o.bare) { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, L = (.075 + (i % 3) * .012) * s; b.leaf(.022 * s, L, .5, i % 2 ? '#2f7a2c' : '#3a8a34', { m: 'leaf', c2: '#5a9a3a', p: [Math.sin(a) * .008 * s, ty, Math.cos(a) * .008 * s], r: [0, a + PI / 2, -1.25 + (i % 2) * .15] }); }
    b.ball(.016 * s, '#4a8a34', { p: [0, ty, 0], s: [1, .5, 1], seg: 10 }); if (o.stem !== 0) fat(b, [[0, ty, 0], [.004 * s, ty + .04 * s, 0], [.014 * s, ty + (o.stem ?? .08) * s, 0]], [.008 * s, .007 * s, .006 * s], '#5a9a3a', { m: 'leaf', n: 5, seg: 6 }); }
  const M4 = new THREE.Matrix4().compose(new THREE.Vector3(X, Y, Z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, o.yaw || 0, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  for (const q of b.list) { q.applyMatrix4(M4); k.list.push(q); }
  return new THREE.Vector3(0, ty, 0).applyMatrix4(M4).toArray();
}
// ค้างองุ่น: เสาไม้สี่ต้น คานยาวสองข้าง ระแนงขวางรับเถา (ใช้คู่กับต้นองุ่น สเกลเดียวกับต้น)
export function trellisGeo() {
  if (FRUIT_GEO.trellis) return FRUIT_GEO.trellis; const k = new Kit(), W = '#9a6a40', W2 = '#7a5232';
  for (const x of [-1.05, 1.05]) for (const z of [-.6, .6]) k.box(.09, 1.92, .09, W2, { m: 'wood', p: [x, .96, z], rad: .015 });
  for (const z of [-.6, .6]) k.box(2.3, .08, .1, W, { m: 'wood', p: [0, 1.88, z], rad: .015 });
  k.box(.07, 1.9, .07, W2, { m: 'wood', p: [.13, .95, .06], rad: .012 });   /* เสาค้ำกลางให้เถาเกาะขึ้น */
  for (let i = 0; i < 7; i++) k.box(.06, .05, 1.42, W, { m: 'wood', p: [-.96 + i * .32, 1.945, 0], rad: .012 });
  // ค้ำยันมุม: ไม้เฉียงจากเสาขึ้นไปยันใต้คานในแนวเดียวกับคาน กันค้างโยก
  for (const x of [-1.05, 1.05]) for (const z of [-.6, .6]) { const sx = -Math.sign(x); k.rod([x, 1.6, z], [x + sx * .26, 1.845, z], .022, W2); }
  // เถาองุ่น: ลำเถาเปลือกลอกเป็นริ้ว บิดพันเสาค้ำกลางขึ้นไปถึงค้าง แล้วแยกเป็นเถาหลักสองแขนทอดไปตามคาน
  // เถาหลักแตกกิ่งปีนี้สีเขียวอมน้ำตาลทอดข้ามระแนงไปสองข้าง ใบห้าแฉกขึ้นตามข้อ แผ่หงายรับแดดคลุมค้าง ขอบค้างมีใบห้อยลง
  const r = rng(77), B0 = '#6a4a30', P = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * PI * 2.6; P.push([.13 + Math.cos(a) * .065 * (1 - t * .3), t * 1.93, .06 + Math.sin(a) * .065 * (1 - t * .3)]); }
  fat(k, P, P.map((_, i) => .05 - i / 24 * .022), B0, { n: 60, seg: 9, c2: '#8a6a4a' }); k.cone(.09, .08, B0, { p: [.13, .02, .06], seg: 10 });
  const top = P.at(-1), arm = (sx) => { const Q = [top]; for (let i = 1; i <= 8; i++) { const x = .13 + sx * i * .125; Q.push([x, 1.97 + Math.sin(i * 1.3) * .015, .02 + Math.sin(i * .9 + sx) * .04]); } fat(k, Q, Q.map((_, i) => .028 - i * .0022), B0, { n: 30, seg: 7 }); return Q; };
  const canes = []; for (const sx of [-1, 1]) { const Q = arm(sx); for (let i = 1; i < Q.length; i++) for (const sz of [-1, 1]) { if (r() < .2) continue; const b = Q[i], C2 = [b, [b[0] + (r() - .5) * .1, 2.0, b[2] + sz * .22], [b[0] + (r() - .5) * .14, 2.01, b[2] + sz * .45], [b[0] + (r() - .5) * .16, 1.96 - r() * .06, b[2] + sz * (.62 + r() * .1)]]; fat(k, C2, [.012, .01, .008, .006], '#7a7038', { n: 14, seg: 5 }); canes.push([C2, sz]); } }
  // ใบ: ติดตามข้อของกิ่ง มีก้านใบ แผ่หงายเอียงต่างกันเล็กน้อย สีเข้มอ่อนสลับ ใบปลายกิ่งที่เลยค้างเอียงห้อยลง
  const leaf = (p, sz, edge) => { const L = [p[0] + (r() - .5) * .1, p[1] + .05, p[2] + sz * .04], dark = r() < .5; k.rod(p, L, .005, '#7a8a3a');
    const rot = edge ? [-PI / 2 - .8 - r() * .3, (sz > 0 ? PI : 0) + (r() - .5) * .5, (r() - .5) * .3, 'YXZ'] : [-PI / 2 + (r() - .5) * .7, r() * 6.283, (r() - .5) * .45, 'YXZ'];
    grapeLeaf(k, L[0], L[1] + (edge ? 0 : .01 + r() * .1), L[2], .4 + r() * .1, rot, dark ? '#46a038' : '#58b444', dark ? '#8cd060' : '#a4e070', { n: 30, rings: 4 }); };
  for (const [C2, sz] of canes) for (let j = 1; j < 4; j++) { const a = C2[j - 1], b = C2[j]; for (let q = 0; q < 2; q++) { const f = .3 + q * .45, p = a.map((v, i) => v + (b[i] - v) * f); leaf(p, sz, j === 3 && q === 1); if (j === 3 && q === 1 && r() < .6) leaf(p, sz, true); } }
  for (const sx of [-1, 1]) for (let i = 0; i < 10; i++) leaf([.13 + sx * (.1 + i * .1), 1.97, (r() - .5) * .3], r() < .5 ? 1 : -1, false);
  for (let i = 0; i < 5; i++) { const c = canes[Math.floor(r() * canes.length)][0][2], Q = []; for (let q = 0; q <= 20; q++) { const t = q / 20, a = t * 12; Q.push([c[0] + Math.cos(a) * .025 * (1 - t * .5), c[1] - t * .12, c[2] + Math.sin(a) * .025 * (1 - t * .5)]); } k.tube(Q, .003, '#9ab04a', { n: 40 }); }
  return (FRUIT_GEO.trellis = k.build());
}
// เงาะหนึ่งลูก: ทรงไข่ ผิวแดงเข้มมีกลีบเปลือกนูนเป็นเกล็ด ขนอ่อนนุ่มโค้งงอหนาแน่น โคนแดงปลายเขียวอมเหลือง
export function rambutan1(k, X, Y, Z, s, seed) {
  const R = .16 * s, r = rng(seed * 17 + 3); k.ball(R, '#c4222a', { p: [X, Y, Z], s: [.94, 1.06, .94], c2: '#e84a3a', seg: 26 });
  const n = 120; for (let i = 0; i < n; i++) {
    const a = i * 2.39996, b = Math.asin(1 - 2 * (i + .5) / n), d = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)], o = [X + d[0] * R * .94, Y + d[1] * R * 1.06, Z + d[2] * R * .94];
    if (d[1] > .92) continue; const L = (.06 + r() * .025) * s, tw = (r() - .5) * 1.6, side = [Math.cos(a + tw), 0, -Math.sin(a + tw)], m = [o[0] + d[0] * L * .55 + side[0] * L * .18, o[1] + d[1] * L * .55 + .012 * s, o[2] + d[2] * L * .55 + side[2] * L * .18], e = [o[0] + d[0] * L * .85 + side[0] * L * .5, o[1] + d[1] * L * .85 - .01 * s, o[2] + d[2] * L * .85 + side[2] * L * .5];
    k.tube([o, m], .0075 * s, i % 5 ? '#d8342c' : '#c22a24', { n: 2, rs: 4 }).tube([m, e], .0055 * s, i % 3 ? '#e8743a' : '#a8c450', { n: 2, rs: 4 });
  }
  k.cyl(.012 * s, .016 * s, .04 * s, '#7a6a3c', { p: [X, Y + R * 1.06 + .01 * s, Z], seg: 8 });
}
// ผลที่ห้อยบนต้นไม้ผล (พิกัดของต้นก่อนย่อขนาด) คืน geometry เก็บไว้ใช้ซ้ำ
export function fruitCluster(f, fr) {
  const key = f + fr; if (FRUIT_GEO[key]) return FRUIT_GEO[key]; const k = new Kit(), at = (n, R, y, a0, j) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 2.4; return [Math.cos(a) * R, y + (i % 2 ? j : 0), Math.sin(a) * R]; });
  if (f === 'mango') at(fr * 2, 1.62, 1.32, .4, .32).forEach(([x, y, z]) => mango1(k, x, y, z, .52));   // ติดชายพุ่ม
  else if (f === 'orange') at(fr * 2, 1, 1.18, .9, .42).forEach(([x, y, z]) => { const l = Math.hypot(x, y - 1.5, z), s = 1.04 / l; orange1(k, x * s * .97, 1.5 + (y - 1.5) * s, z * s * .97, .5); });   // ติดผิวพุ่มกลม
  else if (f === 'apple') Array.from({ length: fr * 3 }, (_, i) => { const a = i * 2.4 + .5, y = 1.5 + ((i * 7) % 9) / 9 * .8, R = Math.sqrt(Math.max(.1, 1.3 - (y - 1.85) * (y - 1.85) * 2.2)) * .98; return [Math.cos(a) * R, y, Math.sin(a) * R]; }).forEach(([x, y, z]) => apple1(k, x, y, z, .5));   // ติดผิวพุ่มรอบต้น ทั้งบนและล่าง
  else if (f === 'grape') [[-.7, .3], [.55, -.25], [-.2, -.35], [.2, .38], [.85, .2], [-.45, -.1]].slice(0, fr * 2).forEach(([x, z], i) => grapes1(k, x, 1.86, z, .78, i + 1, { n: 44, seg: 8 }));   // ห้อยจากระแนงใต้ร่มใบ
  else at(fr * 2, 1.58, 1.46, .2, .1).forEach(([x, y, z], i) => { const a = Math.atan2(z, x) + 1.57, dx = Math.cos(a) * .12, dz = Math.sin(a) * .12; for (const [ox, oy, oz, q] of [[dx, 0, dz, 1], [-dx, -.06, -dz, 2], [0, -.17, 0, 3]].slice(0, 2 + (i % 2))) rambutan1(k, x + ox, y + oy, z + oz, .7, i * 3 + q); });   // เป็นพวงติดชายพุ่ม
  return (FRUIT_GEO[key] = k.build());
}
// ทาร์ตไข่หนึ่งชิ้น: เปลือกขอบจีบ ไส้คัสตาร์ดนูนเงามีจุดไหม้ (ใช้ทั้งในจานและในกล่อง)
function eggTart(k, x, y0, z, sc, tl = 0) { const R = [tl, 0, 0], y = y0 + Math.sin(tl) * .13 * sc * .9; const S = .13 * sc, g = new THREE.LatheGeometry([[0, 0], [.72, 0], [.8, .05], [.9, .38], [1, .5], [.98, .56], [.88, .5], [.8, .2], [0, .2]].map(([u, v]) => new THREE.Vector2(u, v)), 64), P = g.attributes.position; for (let v = 0; v < P.count; v++) { const X = P.getX(v), Y = P.getY(v), Z = P.getZ(v), rr = Math.hypot(X, Z); if (rr < .7) continue; const a = Math.atan2(Z, X), w = 1 + Math.pow(Math.abs(Math.cos(a * 9)), .7) * .07 * clamp((Y - .03) * 3); P.setXYZ(v, X * w, Y, Z * w); } g.computeVertexNormals(); g.scale(S, S, S); k.add(g, '#c9822e', { p: [x, y, z], r: R, c2: '#f0c070' });
        const t = new THREE.SphereGeometry(1, 48, 14, 0, PI * 2, 0, PI / 2), TP = t.attributes.position, K = [], A = tone(C('#ffc61e')), B = tone(C('#ffe88a')), D = tone(C('#9a4a12')), o = new THREE.Color(); for (let v = 0; v < TP.count; v++) { const X = TP.getX(v), Y = TP.getY(v), Z = TP.getZ(v), rr = Math.hypot(X, Z), sp = Math.sin(X * 23 + sc * 7) * Math.sin(Z * 19 - sc * 3); TP.setXYZ(v, X * .9 * S, Math.pow(Y, .35) * .13 * S, Z * .9 * S); o.copy(A).lerp(B, clamp(1 - rr * 1.2)).lerp(D, clamp((sp - .6) * 3.5) * .8 + clamp(rr - .85) * 1.5); K.push(o.r, o.g, o.b); } t.computeVertexNormals(); k.add(t, '#ffb800', { p: [x, y + Math.cos(tl) * .5 * S, z + Math.sin(tl) * .5 * S], r: R }); const z0 = k.list.at(-1); z0.attributes.color.array.set(K.slice(0, z0.attributes.color.array.length)); }
// ส้มฝานแบนหันหน้าออก (ใช้บนฉลาก/ป้าย): ขอบเปลือกส้มเข้ม ชั้นใยขาวบางๆ กลีบเนื้อส้มฉ่ำแยกด้วยเยื่อขาว จุดกลางขาว
function orangeSlice(k, x, y, z, R, r = [0, 0, 0]) { const o = { p: [x, y, z], r: [PI / 2 + r[0], r[1], r[2]] };
  k.cyl(R, R, .01, '#e2761a', { ...o, seg: 32 }).cyl(R * .9, R * .9, .012, '#fff4dc', { ...o, seg: 32 }); const n = 9;
  for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2 + .05, a1 = (i + 1) / n * PI * 2 - .05, sh = new THREE.Shape(); sh.moveTo(Math.cos(a0) * R * .1, Math.sin(a0) * R * .1); sh.absarc(0, 0, R * .84, a0, a1, false); sh.lineTo(Math.cos(a1) * R * .1, Math.sin(a1) * R * .1); const g = new THREE.ExtrudeGeometry(sh, { depth: .004, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-PI / 2); g.translate(0, .006, 0); k.add(g, '#ffa630', { ...o, c2: '#ffcc66' }); }
  k.cyl(R * .08, R * .08, .016, '#fff4dc', { ...o, seg: 12 }); }
export const itemMesh = (id) => hiq(() => item1(id));
function item1(id) {
  const g = new G(), k = new Kit();
  const plate = () => k.lathe([[0, 0], [.2, 0], [.3, .04], [.36, .09], [.35, .1], [.28, .06], [0, .045]], '#f6f1e4', { c2: '#ffffff' }).tor(.33, .008, '#2c8a86', { p: [0, .088, 0], r: [PI / 2, 0, 0] });
  const bowl = (c = '#1f7f7c') => k.lathe([[0, 0], [.14, 0], [.16, .03], [.3, .14], [.35, .28], [.325, .28], [.27, .16], [0, .06]], c, { c2: '#43aba3' });
  const r = rng(id.length * 7 + 1), rnd = (R) => { const a = r() * 6.28, q = Math.sqrt(r()) * R; return [Math.cos(a) * q, Math.sin(a) * q]; };
  switch (id) {
    case 'carrot': k.lathe([[0, -.42], [.035, -.4], [.07, -.3], [.14, -.04], [.185, .1], [.175, .19], [.11, .235], [0, .22]], '#f0741a', { c2: '#ffa840', seg: 28 }); for (const [a, y, l] of [[.2, .08, .7], [-.5, -.03, .6], [.5, -.14, .6], [-.1, -.24, .6]]) { const R = .187 - Math.max(0, .1 - y) * .33; k.tube([-l / 2, 0, l / 2].map((b) => [Math.sin(a + b) * R, y, Math.cos(a + b) * R]), .008, '#d85f14', { n: 6, rs: 5 }); } for (let i = 0; i < 5; i++) frond(k, i * 1.257 + .3, .5, .36, G1, G2, .2, .095); frond(k, 0, .05, .42, G3, G4, .2, .095); break;
    case 'tomato': tomato1(k, 0, 0, 0, .31); fat(k, [[0, .25, 0], [0, .33, 0], [.05, .4, .01]], [.026, .022, .026], '#6fb046', { m: 'leaf', n: 6, c2: '#94cc58' }); break;
    case 'chili': for (const e of [-1, 0, 1]) { const x = e * .2, z = e ? 0 : .08; chili1(k, [[x, .16, z], [x * 1.1, .0, z], [x * 1.25, -.18, z], [x * 1.9 + .02, -.36, z]], e === 1, 1.9); fat(k, [[x, .19, z], [x * .9, .27, z], [x * .35, .38, z * .4]], [.022, .02, .022], '#6fb046', { m: 'leaf', n: 6, c2: '#94cc58' }); } break;
    case 'corn': cob(k, 0, 0, -.36, 0, 2.15); break;
    case 'wheat': for (const [a, y] of [[-.42, -.03], [.42, -.03], [0, .06]]) { const X = (t) => Math.sin(a) * t, Y = (t) => -.34 + Math.cos(a) * t + y; k.rod([0, -.42, 0], [X(.4), Y(.4), 0], .02, '#b8c458'); for (let q = 0; q < 4; q++) for (const e of [-1, 1]) { const w = [.066, .074, .066, .052][q], t = .38 + q * .078; k.ball(w, q % 2 ? '#f0b23c' : '#e8a430', { p: [X(t) + Math.cos(a) * e * w * .72, Y(t) - Math.sin(a) * e * w * .72, a ? 0 : .05], s: [.9, 1.35, .9], r: [0, 0, -a - e * .42], seg: 14, c2: '#ffe38c' }); } k.ball(.048, '#f4ba44', { p: [X(.71), Y(.71), a ? 0 : .05], s: [.9, 1.5, .9], r: [0, 0, -a], seg: 12, c2: '#ffeaa0' }); } k.tor(.05, .022, RDT, { m: 'cloth', p: [0, -.27, 0], r: [PI / 2, 0, 0], seg: 16 }); break;
    case 'rice': for (const e of [-1, 1]) { const P = [[0, -.42, 0], [e * .03, 0, 0], [e * .12, .3, 0], [e * .27, .3, 0], [e * .36, .02, 0]], cv = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))); k.tube(P, .016, '#9cc050', { m: 'leaf', n: 14 }); for (let q = 0; q < 7; q++) { const p = cv.getPoint(.52 + q * .078), w = [.04, .052, .06, .062, .058, .05, .04][q]; for (const u of [-1, 1]) k.ball(w, q % 2 ? '#f0c45c' : '#e6b448', { p: [p.x + u * w * .6, p.y, u * .02], s: [.88, 1.3, .88], r: [0, 0, -e * .3], seg: 14, c2: '#fff0b4' }); } k.leaf(.15, .5, 1.3, '#4c9c3c', { m: 'leaf', c2: '#acdc5c', p: [0, -.4, 0], r: [-.1, e * 1.2, 0] }); } break;
    case 'bread': {
      // ก้อนขนมปังชาวไร่: ตัวยาวก้นแบน เปลือกน้ำตาล รอยกรีดเฉียงปริเห็นเนื้อใน โรยแป้ง
      const A = .44, H = .27, W = .28, top = (x, z) => Math.sqrt(Math.max(0, 1 - (x / A) ** 2 - (z / W) ** 2)) * H; k.lathe([[0, -.1], [.86, -.1], [.96, -.07], [1, -.01], [.985, .046], [.93, .1], [.82, .155], [.66, .203], [.46, .24], [.24, .262], [0, .27]], '#a4561e', { c2: '#e09a48', s: [A, 1, W], seg: 44 });
      for (const c of [-.25, -.085, .085, .25]) { const L = W * Math.sqrt(1 - (c / A) ** 2) * .66, P = (o, up) => [-1, -.66, -.33, 0, .33, .66, 1].map((t) => { const z = t * L, x = c + t * .055 + o * (1 - t * t); return [x, top(x, z) + up - t * t * .012, z]; }), R = (q) => [.004, .62, .9, 1, .9, .62, .004].map((v) => v * q); fat(k, P(0, -.014), R(.034), '#f6dca6', { n: 22 }); for (const e of [-1, 1]) fat(k, P(e * .034, -.006), R(.017), '#c8803a', { n: 22, c2: '#e8a85c' }); }
      for (let q = 0; q < 40; q++) { const [x, z] = rnd(.2), X = x * 1.7; k.ball(.006 + r() * .005, '#fff6e0', { p: [X, top(X, z) + .002, z], s: [1.3, .4, 1.3], seg: 6 }); }
    } break;
    // ข้าวผัด: ข้าวผัดไข่สีเหลืองนวลกองบนจาน มีไข่คนเป็นชิ้น ต้นหอมซอย มะเขือเทศชิ้น ข้างจานมีแตงกวา มะนาวซีก ต้นหอม และถ้วยน้ำปลาพริก
    case 'krapao': { plate(); const CX = -.05, H = (x, z) => { const d = ((x - CX) ** 2 + z * z) / .034; return d < 1 ? .055 + .1 * Math.pow(1 - d, .6) : null; }; k.ball(.17, '#ecd29a', { p: [CX, .05, 0], s: [1, .54, 1], seg: 24 });
      // เม็ดข้าวผัด: วางสุ่มซ้อนหลายชั้นตามผิวกองที่ขรุขระ เม็ดเรียวยาว หันทิศสุ่ม สีอ่อนเข้มต่างกัน บางเม็ดเกรียม
      const N = (x, z) => Math.sin(x * 31 + 1.3) * Math.sin(z * 27 - .7) * .012 + Math.sin(x * 13 - z * 17) * .01; for (let i = 0; i < 1500; i++) { const a = r() * 6.283, R = Math.sqrt(r()) * .19, x = CX + Math.cos(a) * R, z = Math.sin(a) * R, h = H(x, z); if (h == null) continue; const y = h + N(x, z) + (r() - .7) * .02, q = r(); k.ball(.0072 + r() * .0016, q < .5 ? '#f2dca8' : q < .75 ? '#e6c488' : q < .93 ? '#fbeccc' : '#c8944c', { p: [x, Math.max(.058, y), z], s: [1, .78, 2.4], r: [(r() - .5) * 1.6, r() * 6.283, (r() - .5) * 1.2], seg: 6 }); }
      for (let i = 0; i < 16; i++) { const [x, z] = rnd(.16), y = (H(x + CX, z) ?? .06) + .006; k.ball(.011, i % 3 ? '#ffd23a' : '#fff0a8', { p: [x + CX, y, z], s: [1.4, .5, .9], r: [r(), r() * 6, r() * .4], seg: 7 }); }
      for (let i = 0; i < 14; i++) { const [x, z] = rnd(.16), y = (H(x + CX, z) ?? .06) + .006; k.tor(.008, .0035, i % 3 ? '#4f9e3c' : '#cfe8a8', { p: [x + CX, y, z], r: [PI / 2 + r() * .6, 0, r()], seg: 10 }); }
      for (const [x, z, a] of [[CX + .1, .1, .4], [CX - .08, .12, 2]]) { const y = (H(x, z) ?? .06) + .01; k.add(new THREE.SphereGeometry(.028, 12, 6, 0, PI / 2, 0, PI / 2), '#e0402a', { p: [x, y - .005, z], r: [0, a, 0] }); }
      for (let i = 0; i < 3; i++) k.cyl(.042, .042, .01, '#2f8a3a', { p: [.2 + i * .022, .062 + i * .008, .14 - i * .04], r: [.25 + i * .1, 0, -.15], seg: 20 }).cyl(.036, .036, .012, '#e4f2c4', { p: [.2 + i * .022, .062 + i * .008, .14 - i * .04], r: [.25 + i * .1, 0, -.15], seg: 20 });
      k.add(new THREE.SphereGeometry(.045, 18, 10, 0, PI).rotateY(PI / 2), '#6ab83a', { p: [.25, .062, .0], s: [1, .8, 1.3], r: [0, .2, 0] }); k.cyl(.043, .043, .004, '#dff0a0', { p: [.25, .063, 0], r: [PI / 2, .2, 0], seg: 18 }); k.leaf(.02, .2, .1, '#4f9e3c', { c2: '#9ad060', p: [.16, .065, -.08], r: [-1.45, .9, 0] });
      // ถ้วยน้ำปลาพริก วางนอกจานด้านหลังขวา: ถ้วยกระเบื้องเล็ก น้ำปลาสีน้ำตาลอำพัน พริกขี้หนูซอยแดงเขียว กระเทียมซอย
      { const X = .19, Z = -.15, y0 = .05; k.lathe([[0, 0], [.045, 0], [.05, .012], [.085, .06], [.08, .062], [.044, .018], [0, .014]], '#f6f1e4', { p: [X, y0, Z], c2: '#ffffff', seg: 30 }).tor(.083, .004, '#2c8a86', { p: [X, y0 + .061, Z], r: [PI / 2, 0, 0] }).cyl(.07, .06, .004, '#9a5a18', { p: [X, y0 + .048, Z], c2: '#c08030', seg: 26 }); for (let i = 0; i < 12; i++) { const [x, z] = rnd(.05); k.tor(.008, .0035, i % 3 ? '#d4241a' : '#4f9e3c', { p: [X + x, y0 + .052, Z + z], r: [PI / 2 + r() * .4, 0, r()], seg: 8 }); } for (let i = 0; i < 4; i++) { const [x, z] = rnd(.04); k.cyl(.008, .008, .002, '#f6eed8', { p: [X + x, y0 + .052, Z + z], seg: 8 }); } k.box(.016, .006, .2, '#f4f1ea', { p: [X - .04, y0 + .075, Z + .03], r: [-.35, .9, 0], rad: .003 }); }
    } break;
    case 'wood': for (const [x, y, a] of [[-.14, -.12, 0], [.14, -.12, .05], [0, .12, -.04]]) { k.cyl(.13, .13, .62, '#9a6c44', { p: [x, y, 0], r: [PI / 2, 0, a], c2: '#b98a5c', seg: 18 }); for (const z of [-.312, .312]) k.cyl(.115, .115, .012, '#f0d6a6', { p: [x, y, z], r: [PI / 2, 0, 0], seg: 18 }).tor(.06, .008, '#c99a62', { p: [x, y, z * 1.02] }); } break;
    case 'soil': k.lathe([[0, .2], [.1, .17], [.24, .02], [.36, -.14], [.4, -.2], [0, -.2]], '#7a5136', { c2: '#b98a5c' }); for (let i = 0; i < 16; i++) { const [x, z] = rnd(.32); k.ball(.035 + r() * .035, i % 3 ? '#9a6c48' : '#6b452c', { p: [x, .15 - Math.hypot(x, z) * .9, z], seg: 8 }); } for (let i = 0; i < 4; i++) k.leaf(.05, .16, .8, '#6bb545', { c2: '#b4e070', p: [0, .18, 0], r: [-.2, i * 1.6, 0] }); break;
    case 'stone': for (const [x, y, z, w, h, sd, c] of [[-.19, -.2, .04, .42, .36, 3, '#8f9699'], [.2, -.22, .1, .38, .32, 8, '#a6a59c'], [.03, -.2, -.24, .4, .36, 5, '#7f868a'], [-.01, .07, -.02, .4, .34, 12, '#9a9f9e'], [-.24, -.3, .34, .17, .15, 2, '#a6a59c'], [.12, -.3, .37, .14, .13, 7, '#8f9699'], [.4, -.31, .28, .1, .1, 4, '#7f868a']]) chunk(k, { p: [x, y, z], w, h, seed: sd, col: c }); break;
    case 'manure': { k.lathe([[0, -.36], [.26, -.36], [.285, -.34], [.345, .06], [.36, .09], [.33, .09], [.31, .05], [0, .05]], '#c08a50', { m: 'wood', c2: '#dcae74', seg: 36 }); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.rod([Math.sin(a) * .276, -.35, Math.cos(a) * .276], [Math.sin(a) * .352, .075, Math.cos(a) * .352], .012, '#a06f3c'); } for (const [R, y] of [[.298, -.24], [.336, -.02]]) k.tor(R, .02, '#7d8a92', { m: 'metal', p: [0, y, 0], r: [Math.PI / 2, 0, 0], seg: 40 });
      k.ball(.3, '#6f5238', { m: 'soil', p: [0, .06, 0], s: [1, .62, 1], seg: 28 }); for (let i = 0; i < 64; i++) { const R = Math.sqrt((i + .5) / 64) * .27, a = i * 2.4, y = .06 + Math.sqrt(1 - R * R / .09) * .18; k.ball(.036 + r() * .03, ['#7d5c3e', '#5f4530', '#94704c', '#ece2cc'][i % 9 === 4 ? 3 : i % 3], { m: 'soil', p: [Math.sin(a) * R, y, Math.cos(a) * R], s: [1.15, .75, 1], r: [0, a, 0], seg: 10 }); if (i % 5 === 2) k.rod([Math.sin(a) * R - .07, y + .03, Math.cos(a) * R], [Math.sin(a) * R + .06, y + .06, Math.cos(a) * R + .05], .008, '#f2d47c'); } break; }
    case 'rot': { const q = CROP_GEO.lettuce(), m = new THREE.Mesh(q.body, M.rot); m.scale.set(1.2, .74, 1.2); m.position.y = -.16; m.rotation.z = .1; g.add(m); return g; }
    case 'fert': fertSack(k, { p: [0, -.4, 0], r: [-.05, 0, 0] }); break;
    case 'egg': k.ball(.27, '#f3d3ac', { s: [.84, 1.08, .84], c2: '#fff0dc', seg: 32 }); break;
    case 'pumpkin': { const q = CROP_GEO.pumpkin(); g.add(new THREE.Mesh(q.fruit, M.paint0)); g.children[0].scale.setScalar(1.45); g.children[0].position.y = -.3; return g; }
    case 'lettuce': { const q = CROP_GEO.lettuce(); g.add(new THREE.Mesh(q.body, M.plant)); g.children[0].scale.setScalar(1.15); g.children[0].position.y = -.15; return g; }
    // สลัดผัก: ใบกะหล่ำฉีกม้วนกองพูนในชาม แครอทซอยเส้นกับแครอทแว่นโรยหน้า ราดน้ำสลัดครีม
    case 'salad': { bowl('#2c8a86'); const rad = (y) => .09 + (y - .06) / .22 * .235; k.ball(.24, '#3f8a34', { p: [0, .17, 0], s: [1, .34, 1], seg: 24 });
      for (let i = 0; i < 34; i++) { const a = i * 2.39996, t = Math.sqrt((i + .5) / 34), R = t * .25, y = .29 - t * t * .06 + (i % 3) * .01; k.leaf(.16 + (i % 4) * .02, .22, 1.2, ['#7cc24a', '#9ad25c', '#6bb545', '#b8e276'][i % 4], { c2: '#eefabc', p: [Math.sin(a) * R * .75, y - .06, Math.cos(a) * R * .75], r: [-.15 - t * .5, a, (i % 2 - .5) * .8] }); }
      for (let i = 0; i < 34; i++) { const [x, z] = rnd(.17), y = .335 - Math.hypot(x, z) * .25; k.box(.009, .009, .07 + r() * .03, i % 4 ? '#f7882a' : '#ff9e40', { p: [x, y, z], r: [r() * .5, r() * 6.28, r() * .4] }); }
      for (let i = 0; i < 6; i++) { const [x, z] = rnd(.15); k.cyl(.034, .034, .012, '#f47c1c', { p: [x, .33 - Math.hypot(x, z) * .2, z], r: [r() * .6, 0, r() * .6], c2: '#ffb050', seg: 16 }).cyl(.016, .016, .014, '#ffc068', { p: [x, .33 - Math.hypot(x, z) * .2, z], r: [0, 0, 0], seg: 10 }); }
      for (let i = 0; i < 4; i++) { const a = i * 1.6; k.tube([[Math.sin(a) * .02, .345, Math.cos(a) * .02], [Math.sin(a + .5) * .09, .33, Math.cos(a + .5) * .09], [Math.sin(a + .9) * .15, .3, Math.cos(a + .9) * .15]], .008, '#fff4dc', { n: 8, rs: 5 }); }
    } break;
    // โจ๊กข้าวสาลี: เนื้อโจ๊กข้นเม็ดข้าวสาลีบานนวล กลางถ้วยตอกไข่ลวก โรยต้นหอมซอย ขิงเส้น พริกไทย ช้อนกระเบื้องพาดขอบ
    case 'porridge': bowl('#2c8a86'); k.cyl(.318, .3, .02, '#efe0b8', { p: [0, .255, 0], c2: '#fff6dc', seg: 40 }); for (let i = 0; i < 120; i++) { const a = i * 2.39996, R = Math.sqrt((i + .5) / 120) * .3; k.ball(.013, ['#f4e6c0', '#e8d4a0', '#fff4d8'][i % 3], { p: [Math.sin(a) * R, .265, Math.cos(a) * R], s: [1, .55, 1.5], r: [0, a * 1.7, 0], seg: 6 }); }
      k.ball(.075, '#fff8ee', { p: [-.04, .265, .02], s: [1.2, .3, 1], c2: '#ffffff', seg: 20 }).ball(.04, '#ffb22e', { p: [-.04, .28, .02], s: [1, .55, 1], c2: '#ffd45a', seg: 18 });
      for (let i = 0; i < 22; i++) { const [x, z] = rnd(.22); k.tor(.011, .004, i % 3 ? '#5fae48' : '#d8ecb0', { p: [x + .06, .275, z], r: [PI / 2 + r() * .4, 0, r()], seg: 10 }); } for (let i = 0; i < 12; i++) { const [x, z] = rnd(.08); k.box(.006, .004, .05, '#f2d890', { p: [x + .12, .276, z - .1], r: [0, r() * 6, 0] }); } for (let i = 0; i < 26; i++) { const [x, z] = rnd(.26); k.ball(.004, '#3a3028', { p: [x, .27, z], seg: 5 }); }
      k.lathe([[0, 0], [.05, 0], [.065, .02], [.07, .035], [0, .025]], '#f4f1ea', { p: [.13, .27, -.08], r: [.2, .6, 0], s: [1, 1, 1.4], seg: 18 }); k.box(.05, .02, .26, '#f4f1ea', { p: [.21, .33, -.2], r: [-.45, .6, 0], rad: .01 }); break;
    // ซุปแครอท: น้ำซุปข้นสีส้มเกือบเต็มชาม วนครีมเป็นเกลียว แครอทหั่นเต๋าโผล่ผิว โรยพาร์สลีย์ วางขนมปังกรอบข้างชาม
    case 'soup': bowl('#2c8a86'); k.cyl(.318, .3, .02, '#ee7a1c', { p: [0, .255, 0], c2: '#ffa040', seg: 40 }); { const P = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 9.4, R = .02 + t * .19; P.push([Math.sin(a) * R, .266, Math.cos(a) * R]); } k.tube(P, .009, '#fff3dc', { n: 80, rs: 5 }); }
      for (const [x, z, a] of [[.18, .06, .4], [-.12, .17, 1.1], [-.17, -.1, .2], [.06, -.2, .8], [.2, -.12, 1.4]]) k.box(.045, .03, .045, '#f26e10', { p: [x, .262, z], r: [.2, a, .1], rad: .008, c2: '#ff9a3a' });
      for (let i = 0; i < 18; i++) { const [x, z] = rnd(.24); k.box(.014, .003, .01, i % 2 ? '#3f8f3c' : '#5aa84a', { p: [x, .268, z], r: [0, r() * 6, 0] }); } for (let i = 0; i < 10; i++) { const [x, z] = rnd(.27); k.cyl(.01 + r() * .008, .01, .003, '#ffb85a', { p: [x, .266, z], seg: 8 }); }
      for (const [x, z, a] of [[.3, .2, .5], [.36, .08, -.2]]) k.box(.09, .05, .07, '#e0a050', { p: [x, .305, z], r: [.6, a, .2], rad: .015, c2: '#f6d28a' }); break;
    // ซอสมะเขือเทศ: ขวดแก้วทรงคอยาวบรรจุซอสแดงเข้ม ฝาเกลียวโลหะ ฉลากครีมพันรอบหน้าขวดมีรูปมะเขือเทศ ข้างขวดมีถ้วยจิ้มซอสกับมะเขือเทศสด
    case 'sauce': { k.lathe([[0, -.32], [.16, -.32], [.18, -.3], [.19, -.24], [.19, .02], [.16, .1], [.09, .17], [.075, .24], [.075, .29], [0, .29]], '#b81c12', { c2: '#e0402a', seg: 40 }).cyl(.085, .085, .06, '#d9dde0', { p: [0, .315, 0], seg: 28 }); for (let i = 0; i < 24; i++) k.box(.006, .055, .01, '#b8bec4', { p: [Math.sin(i / 24 * 6.283) * .086, .315, Math.cos(i / 24 * 6.283) * .086], r: [0, i / 24 * 6.283, 0] });
      k.add(new THREE.CylinderGeometry(.1913, .1913, .2, 40, 1, true, -1.3, 2.6), '#fff4dc', { p: [0, -.12, 0] }); for (const y of [-.03, -.21]) k.add(new THREE.CylinderGeometry(.1922, .1922, .012, 40, 1, true, -1.3, 2.6), '#2f8a3a', { p: [0, y, 0] }); label(k, null, () => tomato1(k, 0, -.12, .2, .05));
      k.lathe([[0, 0], [.08, 0], [.11, .05], [.1, .055], [0, .03]], '#f6f1e4', { p: [.3, -.32, .14], seg: 24 }).cyl(.092, .092, .01, '#c4241a', { p: [.3, -.282, .14], seg: 24 }); tomato1(k, -.3, -.25, .16, .085); } break;
    // ตำข้าวโพด: เม็ดข้าวโพดหวานคลุกน้ำยำเป็นกองบนจาน มะเขือเทศสีดาผ่าครึ่งเห็นเนื้อใน พริกแดงหั่นแว่น ใบผักชีโรยหน้า
    case 'somtam': { plate(); const H = (x, z) => .055 + .09 * Math.max(0, 1 - (x * x + z * z) / .05); k.ball(.22, '#f0c43a', { p: [0, .055, 0], s: [1, .4, 1], seg: 22 });
      for (let i = 0; i < 230; i++) { const a = i * 2.39996, R = Math.sqrt((i + .5) / 230) * .215, x = Math.sin(a) * R, z = Math.cos(a) * R; k.ball(.017, ['#ffd23e', '#f6c22c', '#ffe27a', '#f0b828'][i % 4], { p: [x, H(x, z) + .008, z], s: [1, .75, .85], r: [r(), a, r()], seg: 7 }); }
      for (let i = 0; i < 7; i++) { const a = i * 2.39996 + .5, R = .05 + (i % 3) * .05, x = Math.sin(a) * R, z = Math.cos(a) * R, y = H(x, z) + .02, g = new THREE.SphereGeometry(.045, 18, 10, 0, PI * 2, 0, PI / 2); g.rotateX(r() - .5 + PI); k.add(g, '#d8281c', { p: [x, y + .02, z], r: [0, a, .3] }); k.cyl(.042, .042, .004, '#f0604a', { p: [x, y + .02, z], r: [.2, a, .3], seg: 18 }); for (let q = 0; q < 4; q++) k.ball(.006, '#fff0b0', { p: [x + Math.sin(q * 1.6) * .02, y + .024, z + Math.cos(q * 1.6) * .02], seg: 5 }); }
      for (let i = 0; i < 9; i++) { const [x, z] = rnd(.17), y = H(x, z) + .02; k.tor(.011, .005, '#d4241a', { p: [x, y, z], r: [PI / 2 + r() * .6, 0, r()], seg: 10 }).ball(.004, '#fff0b0', { p: [x, y, z], seg: 4 }); }
      for (let i = 0; i < 6; i++) { const [x, z] = rnd(.15); k.leaf(.03, .04, .3, '#3f9a3c', { c2: '#8ed05a', p: [x, H(x, z) + .022, z], r: [-1.3, r() * 6, 0] }); } } break;
    // ไข่เจียวฟู: ไข่พองเป็นแผ่นหนาขอบหยักฟู ผิวเหลืองทองมีจุดไหม้น้ำตาล ขอบกรอบเป็นลูกไม้ มะเขือเทศฝานแว่นกับถ้วยซอสพริก
    case 'omelette': { plate(); const g = new THREE.SphereGeometry(1, 48, 20, 0, PI * 2, 0, PI / 2), P = g.attributes.position, K = [], A = tone(C('#f2b62c')), B = tone(C('#ffd968')), D = tone(C('#b8701e')), o = new THREE.Color(); for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v), z = P.getZ(v), a = Math.atan2(z, x), w = 1 + Math.sin(a * 6 + 1) * .07 + Math.sin(a * 13) * .04, n = Math.sin(x * 23 + z * 17) * Math.sin(z * 19 - x * 11); P.setXYZ(v, x * .25 * w, y * (.1 + n * .012) + .05, z * .2 * w); o.copy(A).lerp(B, clamp(.4 + n * .5 + y * .4)).lerp(D, clamp((n - .55) * 2.5) * .8 + clamp(.25 - y) * .5); K.push(o.r, o.g, o.b); } g.computeVertexNormals(); k.add(g, '#f2b62c', { p: [-.04, 0, 0] }); const z0 = k.list.at(-1); z0.attributes.color.array.set(K.slice(0, z0.attributes.color.array.length));
      for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, w = 1 + Math.sin(a * 6 + 1) * .07 + Math.sin(a * 13) * .04; k.ball(.018 + (i % 3) * .005, ['#c27a22', '#e09a34', '#a85e1a'][i % 3], { p: [-.04 + Math.cos(a) * .25 * w * 1.02, .056, Math.sin(a) * .2 * w * 1.02], s: [1.3, .4, 1], r: [0, -a, 0], seg: 6 }); }
      for (const [x, z, a] of [[.24, .13, 0], [.27, .04, .3], [.22, -.06, .6]]) { k.cyl(.045, .045, .014, '#d8281c', { p: [x, .066, z], r: [.15, a, 0], seg: 22 }).cyl(.039, .039, .016, '#f05a3e', { p: [x, .066, z], r: [.15, a, 0], seg: 22 }); for (let q = 0; q < 3; q++) k.ball(.012, '#ffd2a0', { p: [x + Math.cos(q * 2.1) * .02, .075, z + Math.sin(q * 2.1) * .02], s: [1, .3, .7], seg: 6 }); }
      k.lathe([[0, 0], [.05, 0], [.065, .04], [.06, .042], [0, .02]], '#f6f1e4', { p: [-.2, .05, -.16], seg: 20 }).cyl(.056, .056, .006, '#d6301e', { p: [-.2, .085, -.16], seg: 20 }); for (let i = 0; i < 6; i++) k.ball(.004, '#fff0a0', { p: [-.2 + Math.cos(i) * .03, .089, -.16 + Math.sin(i) * .03], seg: 4 }); } break;
    // ข้าวเหนียวมะม่วง: บนใบตอง ข้าวเหนียวเม็ดยาวกองเป็นเนิน ราดกะทิไหลเยิ้ม โรยถั่วทอง มะม่วงแก้มฝานเป็นชิ้นเรียงพัด
    case 'mangorice': { plate(); const BL = .058; { const g = new THREE.CircleGeometry(1, 40), P = g.attributes.position; for (let v = 0; v < P.count; v++) { const x = P.getX(v), y = P.getY(v); P.setXYZ(v, x * .27, y * .2 * (1 - Math.abs(x) ** 3 * .3), 0); } g.rotateX(-PI / 2); g.computeVertexNormals(); k.add(g, '#2f7a34', { p: [-.01, BL, 0], r: [0, .35, 0], c2: '#5fa448', m: 'leaf' }); } k.box(.5, .004, .008, '#8cc46a', { p: [-.01, BL + .002, 0], r: [0, .35, 0] }); for (let i = -4; i <= 4; i++) if (i) k.box(.004, .002, .17, '#5f9e48', { p: [-.01 + Math.cos(.35) * i * .05, BL + .002, -Math.sin(.35) * i * .05], r: [0, .35 + .5 * Math.sign(i), 0] });
      const RX = -.1, RZ = .02, H = (x, z) => { const d = Math.hypot((x - RX) / .15, (z - RZ) / .17); return d < 1 ? BL + .1 * Math.sqrt(1 - d * d) : null; };
      k.ball(.15, '#f6f2e6', { p: [RX, BL, RZ], s: [1, .64, 1.13], seg: 24 }); for (let i = 0; i < 320; i++) { const a = i * 2.39996, R = Math.sqrt((i + .5) / 320) * .148, x = RX + Math.sin(a) * R, z = RZ + Math.cos(a) * R * 1.13, y = H(x, z) ?? BL; k.ball(.0095, ['#fffdf6', '#f6f0e2', '#fffaf0', '#ece4d0'][i % 4], { p: [x, y, z], s: [1, .85, 1.9], r: [r() * .6, a * 1.3, r() * .4], seg: 6 }); }
      // กะทิ: แผ่นมนบนยอดกับสายไหลลงข้างเนิน
      k.ball(.1, '#fffdf8', { p: [RX, BL + .092, RZ], s: [1.05, .2, 1.1], c2: '#ffffff', seg: 22 }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3, L = .06 + (i % 3) * .025; const sp = (f) => { const x = RX + Math.sin(a) * .15 * f, z = RZ + Math.cos(a) * .17 * f; return [x, H(x, z) + .006, z]; }, e = .55 + L * 3; k.tube([sp(.5), sp((.5 + e) / 2), sp(e)], .011, '#fffcf4', { n: 8, rs: 6 }); k.ball(.014, '#fffcf4', { p: sp(e), seg: 8 }); }
      for (let i = 0; i < 26; i++) { const [x, z] = rnd(.07); k.ball(.011, i % 3 ? '#f2c043' : '#d99a2a', { p: [RX + x, BL + .113, RZ + z], s: [1, .65, 1.3], r: [0, i, 0], seg: 6 }); }
      // มะม่วง: ชิ้นยาวโค้งตามแก้ม สีเหลืองทองตรงกลางเข้ม ขอบอ่อน
      for (let i = 0; i < 7; i++) { const t = (i - 3) / 3, z = -.03 + t * .19, w = Math.sqrt(1 - t * t * .55), g = new THREE.SphereGeometry(1, 26, 14), P = g.attributes.position; for (let v = 0; v < P.count; v++) { let x = P.getX(v), y = P.getY(v), zz = P.getZ(v); y = Math.max(y, -.15); x *= .17 * w; y *= .07 * w; zz *= .03; y += .04 * (1 - (x / .17) ** 2) * w - .01; P.setXYZ(v, x, y, zz); } g.computeVertexNormals(); k.add(g, '#f9ad22', { p: [.16 + Math.abs(t) * .02, BL + .022 * w, z], r: [0, .12 * t, -.08 * t], c2: '#ffd85a', m: 'paint' }); }
    } break;
    // เงาะลอยแก้ว: ถ้วยแก้วใส น้ำเชื่อม เนื้อเงาะขาวขุ่นลอยกับน้ำแข็งก้อน
    case 'loikaew': k.lathe([[0, 0], [.14, 0], [.15, .02], [.06, .05], [.05, .12], [.08, .15], [.3, .2], [.36, .32], [.335, .32], [.27, .22], [0, .18]], '#cfeef2', { c2: '#f6ffff', seg: 40 }).tor(.348, .008, '#ffffff', { p: [0, .32, 0], r: [PI / 2, 0, 0] }).cyl(.322, .27, .02, '#f6e2a6', { p: [0, .28, 0], c2: '#fff4cc', seg: 40 });
      // เนื้อเงาะแกะเปลือก: รีขาวใส มีร่องเนื้อจางๆ
      for (const [x, z, s0] of [[-.13, .07, 1], [.11, .1, .95], [0, -.12, 1], [.15, -.08, .9], [-.12, -.11, .9], [0, .03, 1.05]]) { k.ball(.078 * s0, '#f3f1e6', { p: [x, .305, z], s: [.88, .78, 1.08], r: [0, x * 9, 0], c2: '#fffefa', seg: 22 }); }
      for (const [x, z, a] of [[.05, .18, .3], [-.21, -.01, .9], [.22, .03, .2], [-.05, -.2, .5]]) k.box(.075, .06, .075, '#f4fbff', { p: [x, .305, z], r: [.25, a + x * 5, .18], rad: .008 }).box(.05, .04, .05, '#ffffff', { p: [x, .312, z], r: [.25, a + x * 5, .18], rad: .006 });
      k.leaf(.05, .13, .4, '#4f9a3a', { c2: '#9ad060', p: [-.02, .35, .03], r: [-1.1, .6, 0] }).leaf(.04, .11, .4, '#4f9a3a', { c2: '#9ad060', p: [-.02, .35, .03], r: [-1.1, 2.2, 0] });
      // เงาะทั้งลูกกับลูกที่แกะครึ่งวางข้างถ้วย
      k.leaf(.14, .3, .12, '#3f8a3a', { c2: '#7cbc4c', p: [.34, .012, .2], r: [-1.55, -.6, 0] }); rambutan1(k, .38, .045, .22, .3, 7); break;
    // เค้กส้มหนึ่งชิ้น: ชิ้นสามเหลี่ยมตัดจากเค้กกลม หน้าตัดเห็นสปันจ์สองชั้นคั่นครีมกับเลมอนเคิร์ดส้ม
    // หน้าราดเจลส้มเงา ไหลย้อยเฉพาะขอบโค้งด้านหลัง บีบครีมที่สันหลัง ปักฝานส้มครึ่งซีกกับใบมินต์ ส้อมวางข้างจาน
    case 'ocake': { plate(); const R = .34, A = .44, Z0 = .17, slab = (y0, h, col, c2, rr = R) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.absarc(0, 0, rr, PI / 2 - A, PI / 2 + A, false); sh.lineTo(0, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 24 }); g.rotateX(-PI / 2); g.translate(0, y0, Z0); k.add(g, col, { c2 }); };
      slab(.05, .08, '#f2cf86', '#fbe2a8'); slab(.13, .018, '#fff1d2'); slab(.148, .01, '#ff9f2e'); slab(.158, .08, '#f2cf86', '#fbe2a8'); { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.absarc(0, 0, R - .003, PI / 2 - A, PI / 2 + A, false); sh.lineTo(0, 0); const g = new THREE.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelThickness: .005, bevelSize: .004, bevelSegments: 3, curveSegments: 24 }); g.rotateX(-PI / 2); g.translate(0, .243, Z0); k.add(g, '#f7861a', { c2: '#ffae3e' }); }
      // หน้าตัดสองฝั่ง: แผ่นตารางละเอียดแปะทับหน้าตัด ลงสีทีละจุด เนื้อสปันจ์มีฟองอากาศเล็กใหญ่ สีอ่อนเข้มไม่เท่ากัน ขอบล่างและหลังเป็นผิวอบสีทอง
      // ชั้นครีมกับชั้นส้มเป็นแนวคลื่นไม่ตรงเป๊ะ ผิวหน้าตัดนูนต่ำตามรูพรุน
      const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy); return lerp(lerp(hsh(i, j), hsh(i + 1, j), u), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), u), w); };
      const SP = [tone(C('#f6d896')), tone(C('#ecc074')), tone(C('#fbe6b4'))], CRUST = tone(C('#c98a3c')), CR = tone(C('#fff3dc')), CU = tone(C('#ff9a2a')), GL = tone(C('#f7861a')), HOLE = tone(C('#d8a858')), col = new THREE.Color();
      for (const sg of [-1, 1]) { const t = PI / 2 + sg * A, d = [Math.cos(t), -Math.sin(t)], nrm = [Math.sin(t) * -sg, Math.cos(t) * -sg], NU = 96, NV = 72, V = [], K = [], I = [];
        for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU, v = j / NV, y = .05 + v * .202, L = u * R, x = d[0] * L, z = Z0 + d[1] * L, uu = L * 60, w = (f, a, ph) => Math.sin(uu * f + ph + sg) * a;
          const b1 = .13 + w(.21, .003, 1), b2 = .148 + w(.17, .0025, 2), b3 = .158 + w(.23, .002, 3); let c, bump = 0;
          if (y > .238) c = GL; else if (y > b3) { const n = vn(uu * .55, y * 260) * .7 + vn(uu * 1.6, y * 620) * .3; c = col.copy(SP[0]).lerp(n > .5 ? SP[2] : SP[1], Math.abs(n - .5) * .9).clone(); const h = vn(uu * 1.1 + 9, y * 480); if (h > .8) { c.lerp(HOLE, Math.min(.55, (h - .8) * 6)); bump = -1; } c.lerp(CRUST, clamp((y - .226) / .012) * .5 + clamp(1 - (R - L) / .008) * .6); } else if (y > b2) c = CU; else if (y > b1) c = CR; else { const n = vn(uu * .55 + 5, y * 260) * .7 + vn(uu * 1.6, y * 620) * .3; c = col.copy(SP[0]).lerp(n > .5 ? SP[2] : SP[1], Math.abs(n - .5) * .9).clone(); const h = vn(uu * 1.1 + 3, y * 480); if (h > .8) { c.lerp(HOLE, Math.min(.55, (h - .8) * 6)); bump = -1; } c.lerp(CRUST, clamp((.062 - y) / .012) * .7 + clamp(1 - (R - L) / .008) * .6); }
          const o = .0012 + bump * .0007 + (y > b1 && y < b3 ? .0006 : 0); V.push(x + nrm[0] * o, y, z + nrm[1] * o); K.push(c.r, c.g, c.b); }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const q = j * (NU + 1) + i; if (sg < 0) I.push(q, q + 1, q + NU + 1, q + 1, q + NU + 2, q + NU + 1); else I.push(q, q + NU + 1, q + 1, q + 1, q + NU + 1, q + NU + 2); }
        const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); fg.setIndex(I); fg.computeVertexNormals(); const ng = fg.toNonIndexed(); ng.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2)); k.add(ng, '#f6d896'); const z0 = k.list.at(-1), ca = z0.attributes.color.array; I.forEach((vi, n) => { ca[n * 3] = K[vi * 3]; ca[n * 3 + 1] = K[vi * 3 + 1]; ca[n * 3 + 2] = K[vi * 3 + 2]; }); }

      // เจลส้มไหลย้อยที่ขอบโค้งด้านหลัง
      for (let i = 0; i < 9; i++) { const ang = PI / 2 - A + .08 + i / 8 * (2 * A - .16), L = .012 + ((i * 5) % 4) * .009, x = Math.cos(ang) * (R + .004), z = Z0 - Math.sin(ang) * (R + .004); k.tube([[x, .25, z], [x, .24 - L * .5, z], [x, .24 - L, z]], .007, '#f7861a', { n: 6, rs: 6 }); k.ball(.01, '#f7861a', { p: [x, .24 - L, z], s: [1, 1.2, 1], seg: 8 }); }
      // ครีมบีบเรียงตามสันหลัง
      for (let i = 0; i < 5; i++) { const ang = PI / 2 - A + .12 + i / 4 * (2 * A - .24), x = Math.cos(ang) * (R - .035), z = Z0 - Math.sin(ang) * (R - .035); k.tor(.019, .01, '#fff6e2', { p: [x, .262, z], r: [PI / 2, 0, i], seg: 14 }).tor(.013, .009, '#fffaf0', { p: [x, .275, z], r: [PI / 2, 0, i + 1], seg: 12 }).tor(.007, .007, '#fffaf0', { p: [x, .286, z], r: [PI / 2, 0, i + 2], seg: 10 }).ball(.008, '#ffffff', { p: [x, .294, z], s: [1, 1.3, 1], seg: 8 }); }
      // ฝานส้มครึ่งซีกตั้งบนครีม เห็นเปลือกและกลีบ
      { const cx = 0, cz = Z0 - R * .62, y = .262, ry = .15; k.add(new THREE.CylinderGeometry(.075, .075, .014, 28, 1, false, 0, PI).rotateX(PI / 2).rotateZ(PI / 2).rotateY(ry), '#f08a1e', { p: [cx, y, cz] }); k.add(new THREE.CylinderGeometry(.065, .065, .017, 28, 1, false, 0, PI).rotateX(PI / 2).rotateZ(PI / 2).rotateY(ry), '#ffb348', { p: [cx, y, cz], c2: '#ffd27a' }); for (let q = 1; q < 5; q++) { const a = q / 5 * PI; k.box(.003, .062, .019, '#fff2cc', { p: [cx + Math.cos(a) * .031 * Math.cos(ry), y + Math.sin(a) * .031, cz - Math.cos(a) * .031 * Math.sin(ry)], r: [0, ry, a - PI / 2] }); } }
      k.leaf(.04, .1, .4, '#3f8f3c', { c2: '#8ed05a', p: [.06, .27, Z0 - R * .66], r: [-1.1, .9, 0] }).leaf(.04, .1, .4, '#3f8f3c', { c2: '#8ed05a', p: [.06, .27, Z0 - R * .66], r: [-1.1, 2.6, 0] });
      // ส้อมวางบนจานข้างชิ้นเค้ก
      { const fx = .24, fz = .03, ra = -.25; k.box(.022, .008, .26, '#c9d2d8', { m: 'metal', p: [fx, .057, fz + .05], r: [0, ra, 0], rad: .004 }); for (let q = -1.5; q <= 1.5; q++) k.box(.006, .006, .07, '#c9d2d8', { m: 'metal', p: [fx + Math.sin(ra) * -.12 + q * .011 * Math.cos(ra), .058, fz - .1 + q * .011 * Math.sin(ra)], r: [0, ra, 0] }); }
    } break;
    // ของแปรรูป: กระสอบข้าวสาร ถุงแป้ง ขวดน้ำ ขนมอบ และของแพ็กลัง
    case 'ricew': sack(k, '#dcc08c', '#f4e2b8'); k.ball(.2, '#fffaf0', { p: [0, .2, 0], s: [1, .5, 1], seg: 22 }); for (let i = 0; i < 60; i++) { const [x, z] = rnd(.2); k.ball(.02, i % 4 ? '#fffdf6' : '#f2ead8', { p: [x, .2 + Math.sqrt(Math.max(0, .042 - x * x - z * z)) * .5, z], s: [.8, .8, 1.9], r: [0, i * 2.4, 0], seg: 7 }); } for (let i = 0; i < 12; i++) { const a = i * .9; k.ball(.02, '#fffdf6', { p: [Math.sin(a) * (.3 + r() * .08), -.35, Math.cos(a) * (.3 + r() * .08)], s: [.8, .8, 1.9], r: [0, a * 2, 0], seg: 7 }); } break;
    case 'mash': sack(k, '#c98a4c', '#ecc088'); k.ball(.2, '#d89c3c', { p: [0, .19, 0], s: [1, .5, 1], seg: 22 }); for (let i = 0; i < 90; i++) { const [x, z] = rnd(.21); k.ball(.02 + r() * .008, ['#ffcf3a', '#f2a83a', '#c98a3c', '#8fbe54', '#fff0c0'][i % 5], { p: [x, .19 + Math.sqrt(Math.max(0, .045 - x * x - z * z)) * .5, z], s: [1, .7, 1.2], r: [0, i, 0], seg: 7 }); } label(k, null, () => { k.ball(.085, '#fffaf0', { p: [0, -.1, .315], s: [1, 1, .2], seg: 22 }).ball(.03, '#e0382c', { p: [0, -.03, .325], s: [1.3, .8, .3], seg: 10 }).cone(.02, .035, '#ffb02e', { p: [0, -.105, .345], r: [PI / 2, 0, 0], seg: 10 }); for (const e of [-1, 1]) k.ball(.01, '#1c1512', { p: [e * .03, -.08, .334], seg: 8 }); }); break;
    case 'flour': bag(k, '#fff6e4', '#e0a43c'); label(k, null, () => { k.rod([0, -.2, .205], [0, .02, .205], .012, '#c98a2c'); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) k.ball(.026, '#e0a43c', { p: [e * .032, -.07 + i * .04, .207], s: [.8, 1.4, .4], r: [0, 0, -e * .5], seg: 10 }); }); break;
    case 'riceflour': bag(k, '#f4f7ee', '#6fae64'); label(k, null, () => { for (let i = 0; i < 5; i++) k.ball(.026, '#8cc46c', { p: [-.06 + i * .03, -.12 + Math.sin(i * .8) * .05, .207], s: [.7, 1.5, .4], r: [0, 0, .5 - i * .25], seg: 10 }); }); break;
    case 'chilip': k.lathe([[0, -.34], [.2, -.34], [.235, -.3], [.235, .08], [.2, .16], [.185, .18], [0, .18]], '#c8321e', { m: 'soil', c2: '#f0603a', seg: 30 }).lathe([[.19, .17], [.215, .17], [.22, .2], [.19, .2]], '#f2ead8', { seg: 28 }).cyl(.2, .2, .1, W9, { m: 'wood', p: [0, .25, 0], seg: 26 }).cyl(.07, .05, .06, W9, { m: 'wood', p: [0, .32, 0], seg: 18 }).add(new THREE.CylinderGeometry(.2365, .2365, .2, 40, 1, true, -1.3, 2.6), '#fff3d6', { p: [0, -.1, 0] }); label(k, null, () => chili1(k, [[-.05, -.03, .24], [-.01, -.08, .25], [.03, -.13, .25], [.08, -.16, .24]], 0, .7)); break;
    case 'juice': bottle(k, '#ff9a32', '#ffc46a'); label(k, null, () => { k.lathe([[0, -.12], [.02, -.1], [.045, -.02], [.035, .03], [0, .04]], '#f0741a', { p: [0, -.12, .2], s: [1, 1, .4], seg: 14 }); for (const e of [-1, 0, 1]) puff(k, [0, -.09, .2], 0, 1.4, .03, .07, G1, G2, { A: 4, B: 3, free: 1, droop: e * .2 }); }); break;
    case 'tjuice': bottle(k, '#e8402a', '#ff8060'); label(k, null, () => tomato1(k, 0, -.13, .19, .055)); break;
    case 'mjuice': bottle(k, '#f6b43a', '#ffe08a'); label(k, null, () => mango1(k, 0, -.12, .2, .32)); break;
    case 'ojuice': bottle(k, '#f39a2c', '#ffc870'); label(k, null, () => orangeSlice(k, 0, -.12, .2, .085)); break;
    // ภาคต่อ: ของจากตู้อบแห้ง รังผึ้ง หม้อกวนแยม
    // มะม่วงอบแห้ง: ถุงพลาสติกใสปิดปากด้วยลวดทองรัด ข้างในเห็นแผ่นมะม่วงสีส้มซ้อนกัน ติดป้ายกระดาษ
    case 'dmango': { const y0 = -.38, H = .7, W = .52; pouch(k, W, H, y0, .085, (x, y, z) => { const v = (y - y0) / H, w = .3 + .035 * Math.sin(x * 9 + 1) - x * .12; return v > .9 ? '#f2f2ee' : v > .855 && v < .865 ? '#d8d8d2' : v < w ? (v < w - .2 ? '#eeb420' : '#f4c430') : v < w + .028 ? '#2a9ad8' : '#fafaf6'; });
      label(k, null,
        // ชื่อสินค้า (แถบแทนตัวอักษร) มุมบนซ้าย กับรอยซีลด้านบน
        () => { k.box(.2, .018, .01, '#9a7a3a', { p: [-.1, .14, .3] }).box(.26, .05, .01, '#8a6a2a', { p: [-.07, .09, .3] }).box(.18, .016, .01, '#9a7a3a', { p: [-.11, .045, .3] }).box(.12, .028, .01, '#f0d89a', { p: [-.14, .0, .3] }); for (let i = 0; i < 26; i++) k.box(.004, .05, .01, '#e2e2dc', { p: [-.24 + i * .0192, .295, .3] }); },
        // ใบ มะม่วงทั้งลูก ซีกที่บั้งเป็นลูกเต๋า แล้วตราวงกลม
        () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.07, .05, .08, .2, 0, .3); sh.bezierCurveTo(-.08, .2, -.07, .05, 0, 0); k.add(new THREE.ShapeGeometry(sh, 16), '#2f8a34', { p: [.03, -.03, .3], r: [0, 0, -1.05], c2: '#7cc456' }); },
        () => k.rod([.03, -.03, .3], [.28, .12, .3], .003, '#a8d878'), () => mango1(k, .04, -.14, .3, .58),
        // มะม่วงซีกที่บั้งตาราง แล้วดันเปลือกให้เนื้อแยกบานออกเป็นลูกเต๋า เนื้อยังติดเปลือกอยู่ ขอบล่างเห็นเปลือกเหลืองอมส้ม
        () => k.ball(.12, '#e0a028', { p: [.155, -.225, .31], s: [.82, 1.08, .2], r: [0, 0, -.35], seg: 32 }),
        () => k.ball(.12, '#c87410', { p: [.15, -.21, .31], s: [.76, 1.0, .2], r: [0, 0, -.35], seg: 32 }),
        () => hedge(k, .15, -.21, .084, .11, -.35, '#e89418', '#e8961c', .0035),
        () => hedge(k, .15, -.21, .084, .11, -.35, '#ffcc3c', '#ffe27a', 0),
        () => k.cyl(.065, .065, .01, '#2a9ad8', { p: [-.15, -.15, .3], r: [PI / 2, 0, 0], seg: 28 }),
        () => k.tor(.056, .004, '#ffffff', { p: [-.15, -.15, .31], seg: 28 }).box(.07, .012, .01, '#ffffff', { p: [-.15, -.14, .31] }).box(.08, .016, .01, '#ffffff', { p: [-.15, -.163, .31] }));
      } break;
    // พริกแห้ง: พวงพริกแดงคล้ำผูกเชือกห้อยรวมกัน ผิวย่น
    case 'dchili': { k.rod([0, .34, 0], [0, .2, 0], .01, '#c8a872'); k.tor(.03, .01, '#c8a872', { p: [0, .37, 0], seg: 10 }); for (let i = 0; i < 14; i++) { const a = i * 2.4, R = .03 + (i % 3) * .035, x = Math.sin(a) * R, z = Math.cos(a) * R; fat(k, [[x * .3, .2, z * .3], [x, .05, z], [x * 1.4, -.12, z * 1.4], [x * 1.7 + .01, -.26 - (i % 4) * .02, z * 1.7]], [.024, .03, .022, .008], i % 3 ? '#8a1a10' : '#6e140c', { c2: '#b02818', n: 12, seg: 9 }); k.ball(.018, '#7a6a3a', { p: [x * .3, .21, z * .3], s: [1, .6, 1], seg: 8 }); } k.box(.05, .03, .05, '#c8a872', { p: [0, .2, 0], rad: .01 }); } break;
    // น้ำผึ้ง: ขวดแก้วทรงเหลี่ยมมนบรรจุน้ำผึ้งสีอำพัน ฝาไม้ ผูกผ้าลายสก็อต ไม้กวนน้ำผึ้งวางพิง
    case 'honey': { k.add(new RoundedBoxGeometry(.34, .44, .3, 4, .07), '#e8a020', { p: [0, -.12, 0], c2: '#ffcc50' }).cyl(.1, .1, .08, '#c8963a', { m: 'wood', p: [0, .14, 0], seg: 20 }).cyl(.14, .16, .05, '#f0dcae', { m: 'cloth', p: [0, .12, 0], seg: 20 }).tor(.15, .01, '#b0402a', { m: 'cloth', p: [0, .1, 0], r: [PI / 2, 0, 0] }); label(k, () => card(k, .2, .16, '#fff6e2', 0, -.12), () => { k.add(new THREE.CylinderGeometry(.04, .04, .02, 6), '#e8a020', { p: [-.04, -.12, .16], r: [PI / 2, 0, 0] }); k.box(.06, .012, .01, '#8a5a2a', { p: [.04, -.105, .16] }).box(.05, .012, .01, '#8a5a2a', { p: [.035, -.135, .16] }); });
      // ไม้ตักน้ำผึ้ง: กลึงจากไม้ชิ้นเดียว หัวเป็นแกนกลมมีร่องเวียนรอบหกร่อง ปลายมน คอคอดแล้วต่อด้ามเรียว ปลายด้ามเป็นปุ่ม
      // วางนอนบนพื้นหน้าโหล หัวจุ่มน้ำผึ้งมาแล้ว มีน้ำผึ้งเคลือบหัวและไหลลงเป็นแอ่งใต้หัว ด้ามแตะพื้นที่ปุ่มปลาย
      { const d = new Kit(), pr = [[0, 0], [.016, .002], [.028, .01]]; for (let i = 0; i < 6; i++) { const y = .014 + i * .018; pr.push([.034, y], [.034, y + .007], [.023, y + .011], [.023, y + .016]); } pr.push([.03, .124], [.02, .132], [.012, .15], [.011, .2], [.0125, .36], [.014, .39], [0, .392]);
        d.lathe(pr, '#d8b47c', { m: 'wood', c2: '#ecd0a0', seg: 22 }); d.ball(.018, '#cfa86e', { m: 'wood', p: [0, .4, 0], seg: 14 });
        d.lathe([[0, -.004], [.021, -.002], [.036, .008], [.038, .022], [.037, .036], [.03, .044], [0, .044]], '#e89a18', { c2: '#ffc84a', seg: 22 });   /* น้ำผึ้งเคลือบแค่ปลายหัวไม้ ร่องด้านบนยังเห็น */
        const g0 = -.34, A = new THREE.Vector3(.16, g0 + .036, .27), Bk = new THREE.Vector3(.46, g0 + .018, .06), dir = Bk.clone().sub(A).normalize(), M4 = new THREE.Matrix4().compose(A.clone().sub(dir.clone().multiplyScalar(.004)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), new THREE.Vector3(1, 1, 1));
        for (const q of d.list) { q.applyMatrix4(M4); k.list.push(q); }
        const H = A.clone().add(dir.clone().multiplyScalar(.04)); k.ball(.07, '#e08e10', { p: [H.x - .01, g0 + .004, H.z + .02], s: [1.1, .07, .9], c2: '#ffbe3a', seg: 24 }); k.cone(.012, .03, '#e89a18', { p: [H.x - .005, g0 + .015, H.z + .012], r: [PI, 0, 0], seg: 10 });   /* แอ่งน้ำผึ้งใต้หัวไม้ กับสายที่หยดลง */ } } break;
    // แยม: ขวดโหลแก้วใส่แยมเนื้อข้นเห็นชิ้นผลไม้ ฝาเกลียวปิดผ้าลายตารางผูกเชือก ฉลากรูปผลไม้
    case 'ojam': case 'mjam': { const O = id === 'ojam', c = O ? '#f07a1c' : '#f0a828'; k.lathe([[0, -.32], [.2, -.32], [.22, -.28], [.22, .1], [.18, .16], [.18, .2], [0, .2]], c, { c2: O ? '#ff9a3a' : '#ffc850', seg: 28 }); for (let i = 0; i < 8; i++) { const a = i * 2.4, y = -.26 + (i % 4) * .09; k.ball(.035, O ? '#ffb050' : '#ffd060', { p: [Math.sin(a) * .2, y, Math.cos(a) * .2], s: [1, .7, .5], r: [0, a, 0], seg: 8 }); } k.cyl(.2, .19, .06, O ? '#e8e0cc' : '#e8e0cc', { m: 'metal', p: [0, .23, 0], seg: 24 }).cyl(.24, .23, .03, O ? '#e07020' : '#3f8a3a', { m: 'cloth', p: [0, .26, 0], seg: 10 }).tor(.19, .01, '#c8a872', { p: [0, .21, 0], r: [PI / 2, 0, 0] }); label(k, () => card(k, .26, .15, '#fff6e2', 0, -.08), () => { if (O) orangeSlice(k, -.06, -.08, .226, .04); else mango1(k, -.06, -.08, .23, .2); k.box(.08, .012, .01, '#8a5a2a', { p: [.05, -.06, .23] }).box(.06, .012, .01, '#8a5a2a', { p: [.04, -.095, .23] }); }); } break;
    // ผลไม้จากต้นไม้ผล
    case 'mango': mango1(k, 0, 0, 0, 1); break;
    case 'rambutan': k.tube([[-.02, .42, 0], [0, .3, .02], [.02, .18, 0]], .016, '#6a5a34', { n: 8 }).tube([[0, .3, .02], [-.16, .2, .04], [-.2, .1, .03]], .012, '#6a5a34', { n: 8 }).tube([[0, .3, .02], [.17, .2, -.02], [.2, .1, -.04]], .012, '#6a5a34', { n: 8 }); rambutan1(k, -.2, -.06, .03, 1, 1); rambutan1(k, .2, -.06, -.03, .95, 2); rambutan1(k, .01, -.2, .12, 1, 3); k.leaf(.1, .3, .35, '#3f7f34', { m: 'leaf', c2: '#7cbc4c', p: [-.02, .4, 0], r: [.3, .4, .9] }); break;
    case 'orange': orange1(k, 0, 0, 0, 1); break;
    // แอปเปิ้ล: ลูกเต็มอยู่หลัง ซีกที่ผ่าตามแนวขั้วตั้งเอนอยู่หน้า หันหน้าตัดให้เห็นเนื้อกับแกนเมล็ด ใบหนึ่งใบวางบนพื้น
    case 'apple': { apple1(k, -.1, 0, -.06, 1, { leaf: false }); apple1(k, .3, -.075, .24, .72, { cut: 1, rot: [-1.0, .35, 0] });   /* ซีกผ่าวางหงายบนเปลือก หน้าตัดเชิดขึ้นหาคนดู ไม่บังลูกเต็ม */ const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.06, .04, .08, .14, .005, .22); sh.bezierCurveTo(-.07, .14, -.06, .04, 0, 0); k.add(new THREE.ShapeGeometry(sh, 12), '#3f7f34', { p: [-.2, -.258, .22], r: [-PI / 2, 0, -1.2], c2: '#7cbc4c' }); k.rod([-.2, -.258, .22], [-.24, -.258, .24], .004, '#5a6a2a'); } break;
    // องุ่น: พวงห้อยจากเถาสั้นๆ ใบห้าแฉกหนึ่งใบที่ขั้วพวง มือเกาะม้วนเป็นขดลวด
    case 'grape': { grapes1(k, 0, .3, 0, 1.05, 3); grapeLeaf(k, -.02, .36, -.06, .34, [-.5, .3, .5], '#58b444', '#a4e070'); const P = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * 14; P.push([.06 + t * .1 + Math.cos(a) * .02 * (1 - t * .5), .42 + t * .02 + Math.sin(a) * .02 * (1 - t * .5), .02 + t * .06]); } k.tube(P, .004, '#8aa84a', { n: 60 }); } break;
    // สตรอว์เบอร์รี: สองลูกเต็มลูกวางเอน กับอีกลูกผ่าครึ่งหันหน้าตัดออกมาให้เห็นแกนขาวกับเนื้อชมพูเป็นริ้ว
    case 'strawberry': {
      // สามลูกวางบนพื้นเดียวกัน ชิดกันแต่ไม่ซ้อนกัน (เว้นช่องราว 2-6 มม. ตามสเกลเกม): สองลูกเต็มนอนตะแคงด้านหลัง อีกลูกผ่าครึ่งวางหงายหน้าตัดอยู่ด้านหน้า
      // ทุกลูกยกให้จุดต่ำสุดแตะพื้นพอดี (ไม่จมพื้น ไม่ลอย)
      const y0 = -.3, set = (fn) => { const a = k.list.length; fn(); let m = Infinity; for (const g of k.list.slice(a)) { const P = g.attributes.position.array; for (let q = 1; q < P.length; q += 3) m = Math.min(m, P[q]); } for (const g of k.list.slice(a)) g.translate(0, y0 - m, 0); };
      set(() => berry1(k, -.15, 0, -.12, 1.45, PI / 2 - .15, { yaw: -.9, stem: .05 }));
      set(() => berry1(k, .18, 0, -.11, 1.4, PI / 2 - .1, { yaw: 2.3, stem: .05 }));
      set(() => berry1(k, -.01, 0, .19, 1.35, 1.2, { yaw: PI + .2, cut: 1, bare: 1 })); } break;
    case 'ajuice': bottle(k, '#f2d27a', '#fff0b8');
      // ลายบนฉลาก: แอปเปิ้ลทั้งลูกซ้อนหลังซีกที่ผ่าครึ่ง จัดกลางฉลาก ใบเขียวหนึ่งใบเหนือขั้ว ชื่อสินค้าเป็นแถบแดงกับแถบเล็กใต้ภาพ
      { const Y = -.15;
        const F = .19, ox = -.01, oy = Y + .004;   /* ภาพเดียวกับไอคอนแอปเปิ้ล ย่อลงมาวางกลางฉลาก */
        label(k, null, () => apple1(k, ox - .1 * F, oy, .2, F, { leaf: false }), () => { k.ball(.06 * F, '#f08a80', { p: [ox - .19 * F, oy + .1 * F, .2], s: [.8, 1.3, .2], r: [0, 0, .5], seg: 16 }); k.ball(.02 * F, '#ffd8d0', { p: [ox - .2 * F, oy + .13 * F, .21], s: [.8, 1.3, .2], seg: 10 }); },   /* แสงเงาวาวบนลูกเต็ม ให้ภาพพิมพ์ดูมีมิติเหมือนลูกจริง */
          () => apple1(k, ox + .3 * F, oy - .075 * F, .2 + .3 * F, .72 * F, { cut: 1, rot: [-1.0, .35, 0] }),
          () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(.012, .008, .016, .024, .002, .036); sh.bezierCurveTo(-.014, .024, -.011, .008, 0, 0); k.add(new THREE.ShapeGeometry(sh, 10), '#3f8a34', { p: [-.06, -.205, .22], r: [0, 0, 1.2], c2: '#8cd060' }); },
          () => { k.add(new RoundedBoxGeometry(.13, .018, .01, 2, .005), '#b8221e', { p: [0, -.228, .2] }); k.add(new RoundedBoxGeometry(.07, .008, .01, 2, .003), '#8a5a2a', { p: [0, -.247, .2] }); }); } break;
    // ลูกเกด: ถุงกระดาษปากพับมีหน้าต่างใส เห็นลูกเกดสีน้ำตาลม่วงย่นๆ ข้างใน
    case 'raisin': { const r = rng(9); k.add(new RoundedBoxGeometry(.4, .5, .22, 2, .025), '#c89a5c', { m: 'cloth', p: [0, -.08, 0], c2: '#dcb478' }); k.add(new RoundedBoxGeometry(.4, .05, .24, 2, .012), '#b88a4c', { m: 'cloth', p: [0, .19, 0] }); for (let i = 0; i < 9; i++) k.box(.012, .035, .244, '#a87a40', { m: 'cloth', p: [-.18 + i * .045, .19, 0], rad: .004 });
      // หน้าต่างพลาสติกใสเห็นลูกเกดกองอยู่ข้างใน ป้ายชื่อแถบม่วง
      label(k, () => card(k, .26, .2, '#3a2228', 0, -.1), () => { for (let i = 0; i < 46; i++) raisin1(k, (r() - .5) * .23, -.19 + Math.pow(r(), 1.3) * .17, .12, 1, i); }, () => card(k, .3, .055, '#7a2a4a', 0, .09), () => { k.box(.16, .012, .01, '#f4e6c8', { p: [-.03, .095, .13] }).box(.06, .01, .01, '#f4e6c8', { p: [.09, .082, .13] }); });
      // ลูกเกดหกออกมากองหน้าถุง
      for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .09; raisin1(k, .12 + Math.cos(a) * d, -.315 + (d < .04 ? .02 : 0) + r() * .006, .2 + Math.sin(a) * d * .6, 1.1, 50 + i); } } break;
    // แยมสตรอว์เบอร์รี: ขวดโหลแก้วใสเห็นเนื้อแยมแดงเข้มข้างใน มีชิ้นผลกับเมล็ดเล็กๆ ชิดผนังแก้ว ช่องว่างใต้ฝา
    // ฝาเกลียวโลหะ คลุมผ้าลายตารางแดงขาวที่ห้อยชายลงรอบฝา ผูกเชือกป่าน ฉลากกระดาษแนบแก้วพร้อมรูปสตรอว์เบอร์รี
    case 'sjam': { const J = new Kit(), r = rng(5);
      k.lathe([[0, -.305], [.195, -.305], [.205, -.28], [.206, .06], [.19, .1], [.1, .085], [0, .08]], '#a0000e', { c2: '#e0141e', seg: 40 });   /* เนื้อแยมแดงเข้ม ผิวบนเว้าลงนิดๆ */
      for (let i = 0; i < 20; i++) { const a = r() * 6.283, y = -.26 + r() * .3, w = .035 + r() * .03; k.ball(w * .8, '#a80814', { p: [Math.sin(a) * .2, y, Math.cos(a) * .2], s: [1, .78, .12], r: [0, a, r() * 3], c2: '#e8404c', seg: 14 }); }   /* ชิ้นผลแบนแนบผนังแก้ว เห็นเนื้อในสีชมพูอ่อน */
      for (let i = 0; i < 18; i++) { const a = r() * 6.283, y = -.28 + r() * .34; k.ball(.02 + r() * .015, r() < .5 ? '#d8101c' : '#78000a', { p: [Math.sin(a) * .196, y, Math.cos(a) * .196], s: [1, .75, .45], r: [0, a, r()], seg: 8 }); } for (let i = 0; i < 40; i++) { const a = r() * 6.283; k.ball(.004, '#e8c050', { p: [Math.sin(a) * .204, -.28 + r() * .35, Math.cos(a) * .204], seg: 4 }); }
      J.lathe([[0, -.32], [.205, -.32], [.222, -.3], [.222, .1], [.19, .15], [.184, .17], [.184, .2], [0, .2]], '#ffffff', { seg: 40 }); const gl = J.list[0].clone(); g.add(J.mesh(jarGlass()));   /* แก้วใสกว่าแก้วทั่วไป เห็นสีแยมชัด */
      k.cyl(.192, .192, .05, '#c8ccd0', { m: 'metal', p: [0, .225, 0], seg: 36 }); for (let i = 0; i < 36; i++) k.box(.006, .04, .006, '#aab0b6', { m: 'metal', p: [Math.sin(i / 36 * 6.283) * .193, .225, Math.cos(i / 36 * 6.283) * .193], r: [0, i / 36 * 6.283, 0] });
      { const PR = [[.236, .135], [.214, .162], [.194, .188], [.2, .205], [.201, .248], [.19, .259], [.1, .263], [0, .264]], PF = []; for (let q = 0; q < PR.length - 1; q++) for (let t = 0; t < 4; t++) { const f = t / 4; PF.push([PR[q][0] + (PR[q + 1][0] - PR[q][0]) * f, PR[q][1] + (PR[q + 1][1] - PR[q][1]) * f]); } PF.push(PR.at(-1)); const cl = new THREE.LatheGeometry(PF.map(([u, v]) => new THREE.Vector2(u, v)), 96)   /* ผ้าคลุมมิดทั้งฝา รวบแนบคอขวดใต้ฝา แล้วบานเป็นชายระบายลงมา */, Q = cl.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), z = Q.getZ(i), y = Q.getY(i), a = Math.atan2(x, z), wv = y < .186 ? Math.sin(a * 9) * .014 * (.186 - y) / .05 : 0; Q.setXYZ(i, x * (1 + wv * 2), y - Math.abs(wv) * .4, z * (1 + wv * 2)); } cl.computeVertexNormals(); k.add(cl, '#f4f0ea', { m: 'cloth' });
        const m = k.list.at(-1), P2 = m.attributes.position, A2 = m.attributes.color.array, R2 = tone(C('#d02a30')), W2 = tone(C('#f6f2ec')), c = new THREE.Color(); for (let i = 0; i < P2.count; i += 3) { let X = 0, Y = 0, Z = 0; for (let q = 0; q < 3; q++) { X += P2.getX(i + q) / 3; Y += P2.getY(i + q) / 3; Z += P2.getZ(i + q) / 3; } const top = Y > .25, u = Math.floor((top ? X : Math.atan2(X, Z) * .2) / .032 + 100), v = Math.floor((top ? Z : Y) / .032 + 100), on = (u + v) % 2; c.copy(on ? R2 : W2); for (let q = 0; q < 3; q++) { A2[(i + q) * 3] = c.r; A2[(i + q) * 3 + 1] = c.g; A2[(i + q) * 3 + 2] = c.b; } }   /* ลายตารางคมชัด สีทีละสามเหลี่ยม */ m.attributes.color.needsUpdate = true; }
      k.tor(.198, .0055, '#c8a872', { m: 'cloth', p: [0, .189, 0], r: [PI / 2, 0, 0], seg: 48 }); for (const e of [-1, 1]) { k.tor(.016, .0045, '#c8a872', { m: 'cloth', p: [e * .018, .192, .205], r: [0, e * .45, 0], seg: 12 }); k.rod([e * .004, .186, .206], [e * .014, .158, .214], .004, '#c8a872'); }   /* เชือกป่านมัดรอบผ้าตรงคอขวด ผูกโบว์ด้านหน้า ปลายเชือกห้อยลงบนชายผ้า */
      { const at = k.list.length; k.list.push(gl); label(k, () => card(k, .26, .15, '#fff6e2', 0, -.1), () => berry1(k, -.06, -.1, .26, .48, 0, { stem: 0 }), () => k.box(.08, .012, .01, '#8a5a2a', { p: [.05, -.08, .26] }).box(.06, .012, .01, '#8a5a2a', { p: [.04, -.115, .26] })); k.list.splice(at, 1); } } break;
    // สลัดผลไม้: ชามแก้วใส่แอปเปิ้ลหั่นเสี้ยว องุ่น สตรอว์เบอร์รีผ่าครึ่ง ราดโยเกิร์ต ใบมิ้นต์ด้านบน
    case 'fsalad': { const r = rng(17); k.lathe([[0, 0], [.16, 0], [.18, .03], [.33, .16], [.36, .26], [.345, .262], [.3, .17], [0, .07]], '#eef2f4', { c2: '#ffffff', seg: 40 }); k.tor(.352, .008, '#4a8ab8', { p: [0, .258, 0], r: [PI / 2, 0, 0], seg: 40 }); k.lathe([[0, .1], [.29, .17], [.3, .2], [0, .215]], '#f6efe4', { seg: 30 });
      // แอปเปิ้ลหั่นเต๋ามีเปลือกแดงด้านหนึ่ง
      for (let i = 0; i < 9; i++) { const a = r() * 6.283, R = .06 + r() * .2, x = Math.cos(a) * R, z = Math.sin(a) * R, ry = r() * 3, rx = r() * .5; k.add(new RoundedBoxGeometry(.06, .05, .05, 2, .008), '#fff0cc', { p: [x, .225 + r() * .02, z], r: [rx, ry, 0] }); k.add(new RoundedBoxGeometry(.062, .052, .008, 2, .003), '#c8221e', { p: [x + Math.sin(ry) * .026, .225 + r() * .0, z + Math.cos(ry) * .026], r: [rx, ry, 0] }); }
      // องุ่นม่วงทั้งลูก องุ่นเขียวผ่าครึ่ง
      for (let i = 0; i < 9; i++) { const a = r() * 6.283, R = .05 + r() * .21; k.ball(.032, '#4a1e58', { p: [Math.cos(a) * R, .24 + r() * .02, Math.sin(a) * R], s: [1, 1.15, 1], c2: '#9a78b0', seg: 14 }); }
      for (let i = 0; i < 6; i++) { const a = r() * 6.283, R = .06 + r() * .2, x = Math.cos(a) * R, z = Math.sin(a) * R; k.add(new THREE.SphereGeometry(.033, 16, 10, 0, PI * 2, 0, PI / 2), '#a8c444', { p: [x, .235, z], s: [1, .7, 1.15], r: [0, r() * 3, 0], c2: '#d8e88a' }).cyl(.031, .031, .003, '#e8f0b0', { p: [x, .236, z], s: [1, 1, 1.15], seg: 16 }); }
      // สตรอว์เบอร์รีผ่าครึ่งหงายหน้าตัดขึ้น
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + .4, R = .13 + (i % 2) * .07; berry1(k, Math.cos(a) * R, .245, Math.sin(a) * R, .5, 1.45, { yaw: -a + PI / 2, cut: 1, bare: 1, n: 22 }); }
      // โยเกิร์ตราดกลางชาม ใบสะระแหน่สองใบ
      k.lathe([[0, .3], [.03, .298], [.07, .28], [.09, .255], [.085, .245], [0, .245]], '#fffcf4', { c2: '#ffffff', seg: 28 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; fat(k, [[Math.cos(a) * .08, .25, Math.sin(a) * .08], [Math.cos(a + .2) * .12, .238, Math.sin(a + .2) * .12], [Math.cos(a + .35) * .15, .232, Math.sin(a + .35) * .15]], [.012, .008, .004], '#fffcf4', { n: 6, seg: 6 }); }
      leaflet(k, [0, .3, 0], .5, .5, .05, .075, '#2f8a3a', '#6cc05a', { fold: .5, teeth: 8 }); leaflet(k, [0, .3, 0], 2.6, .45, .045, .065, '#2f8a3a', '#6cc05a', { fold: .5, teeth: 8 }); } break;
    // ทาร์ตไข่: เปลือกแป้งอบสีทองขอบจีบเป็นริ้ว ไส้คัสตาร์ดไข่เหลืองนวลเงาเต็มถ้วย มีจุดไหม้คาราเมลบนหน้า วางสามชิ้นบนกระดาษรองในจาน
    case 'eggcake': { plate(); k.add(new THREE.CircleGeometry(.27, 10).rotateX(-PI / 2), '#fffaf0', { p: [0, .058, 0], r: [0, .3, 0] });
      const tart = (x, z, sc, tl) => eggTart(k, x, .06, z, sc, tl);
      tart(-.14, -.1, 1.05); tart(.15, -.06, 1.05); tart(-.01, .14, 1.1); } break;
    case 'pie': k.lathe([[0, -.12], [.28, -.12], [.38, .04], [.36, .05], [.27, -.06], [0, -.06]], '#93a1ad', { m: 'metal', seg: 36 }).cyl(.33, .3, .1, '#e8861e', { p: [0, 0, 0], c2: '#ffac4a', seg: 34 }).each(26, (q, i, a) => q.ball(.055, i % 2 ? '#e0a04c' : '#eab060', { p: [Math.sin(a) * .345, .05, Math.cos(a) * .345], s: [.8, .75, 1.2], r: [0, a, 0], seg: 12, c2: '#ffdc98' })); for (let i = -2; i <= 2; i++) { const L = Math.sqrt(.1 - i * i * .0125) * 2; k.box(L, .03, .055, '#eab060', { p: [0, .062, i * .118], rad: .012, c2: '#ffdc98' }).box(.055, .03, L, '#e6a856', { p: [i * .118, .072, 0], rad: .012, c2: '#ffd68c' }); } break;
    case 'cornb': k.box(.62, .24, .36, '#d9943a', { p: [0, -.04, 0], rad: .1, c2: '#ffd266' }); for (let i = 0; i < 5; i++) k.ball(.13, '#f0b040', { p: [-.23 + i * .115, .07, 0], s: [.62, .8, 1.35], c2: '#ffe08a', seg: 20 }); for (let i = 0; i < 26; i++) { const [x, z] = rnd(.2); k.ball(.02, i % 3 ? '#ffd83e' : '#fff0a0', { p: [x * 1.3, .165 - z * z * 1.4, z * .7], s: [1, .6, 1], seg: 8 }); } break;
    // กล่องทาร์ตไข่: กล่องพลาสติกใสทรงสี่เหลี่ยมมุมมนเล็กน้อย ถาดหลุมสีขาวขุ่นใส่ทาร์ตไข่สี่ชิ้นเรียงสองแถว ฝาใสครอบ
    // ปลอกกระดาษสีครีมคาดกลางกล่องรอบตัว บนปลอกมีรูปทาร์ตไข่ ตัวหนังสือสีน้ำตาล และตราวงกลม
    case 'boxcake': { const W = .64, H = .2, y0 = -.22, G = new Kit(), sq = (kk, w, h, d, col, o = {}) => kk.add(new THREE.BoxGeometry(w, h, d), col, o);
      k.add(new RoundedBoxGeometry(W - .02, .05, W - .02, 3, .03), '#eef0ee', { p: [0, y0 + .025, 0], c2: '#ffffff' }); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.cyl(.14, .13, .012, '#f6f8f6', { p: [x * .155, y0 + .05, z * .155], seg: 28 }); eggTart(k, x * .155, y0 + .056, z * .155, .98 + (x + z + 2) * .005); }
      G.add(new RoundedBoxGeometry(W, H, W, 4, .05), '#ffffff', { p: [0, y0 + H / 2, 0] }); g.add(G.mesh(M.glass));
      // ปลอกกระดาษ: แผ่นแบนคาดรอบกล่องตามแนวลึก ด้านบน ด้านหน้า ด้านล่าง ด้านหลัง
      const BW = .2, t = .004, P = '#fbf3e2'; sq(k, BW, t, W + .012, P, { p: [0, y0 + H + t / 2, 0] }); sq(k, BW, t, W + .012, P, { p: [0, y0 - t / 2, 0] }); for (const e of [-1, 1]) sq(k, BW, H + .008, t, P, { p: [0, y0 + H / 2, e * (W / 2 + t / 2 + .002)] });
      { const ty = y0 + H + t + .001; for (const [x, z, w, d] of [[-.045, -.2, .012, .1], [-.02, -.2, .012, .1], [.01, -.22, .01, .07], [.04, -.21, .012, .09], [-.04, -.07, .008, .05], [-.04, -.01, .008, .05], [.05, .19, .01, .06]]) sq(k, w, .002, d, '#8a5a2a', { p: [x, ty, z] }); k.cyl(.035, .035, .003, '#f3c04a', { p: [-.04, ty, .17], seg: 22 }).cyl(.026, .026, .004, '#8a5a2a', { p: [-.04, ty, .17], seg: 22 });
        k.cyl(.045, .04, .003, '#d89a44', { p: [.035, ty, -.06], seg: 20 }).cyl(.036, .036, .004, '#ffc61e', { p: [.035, ty + .001, -.06], seg: 20 }); for (let i = 0; i < 3; i++) k.cyl(.006, .006, .005, '#a8561a', { p: [.025 + i * .01, ty + .002, -.065 + (i % 2) * .012], seg: 8 }); k.add(new THREE.CylinderGeometry(.04, .04, .002, 22), '#f3c04a', { p: [.04, ty, .07], s: [1.6, 1, 1] }); for (let i = 0; i < 3; i++) sq(k, .045, .002, .006, '#8a5a2a', { p: [-.035, ty, .09 + i * .02] }); }
      for (let i = 0; i < 3; i++) sq(k, .1, .05 - i * .012, t, '#8a5a2a', { p: [0, y0 + H * .65 - i * .03, W / 2 + t + .004], s: [1 - i * .25, .25, 1] }); } break;
    case 'cratej': case 'cratef': { const F = id === 'cratef', rb = (w, h, d, col, p) => k.add(new RoundedBoxGeometry(w, h, d, 2, .007), col, { p }); { for (let i = 0; i < 2; i++) for (const z of [-1, 1]) rb(.72, .1, .035, i ? W9 : '#b98753', [0, -.3 + i * .13, z * .2]); for (const x of [-1, 1]) for (let i = 0; i < 2; i++) rb(.035, .1, .42, W9, [x * .35, -.3 + i * .13, 0]); rb(.7, .03, .4, '#a87444', [0, -.34, 0]); for (let i = 0; i < 3; i++) for (const z of [0, 1]) bottle(k, (i + z) % 2 ? (F ? '#f39a2c' : '#e8402a') : (F ? '#f6b43a' : '#ff9a32'), (i + z) % 2 ? (F ? '#ffc870' : '#ff8060') : (F ? '#ffe08a' : '#ffc46a'), .5, [-.22 + i * .22, -.1, -.09 + z * .18]); } k.box(.16, .08, .006, '#fff6e4', { p: [0, -.17, .2205], rad: .002 }); label(k, null, () => { if (F) orangeSlice(k, -.035, -.17, .226, .028); else tomato1(k, -.035, -.17, .226, .025); k.box(.05, .008, .006, '#8a5a2a', { p: [.035, -.155, .226] }).box(.04, .008, .006, '#8a5a2a', { p: [.03, -.18, .226] }); }); } break;
    // ฟักทองสังขยา: ฟักทองนึ่งผ่าเป็นชิ้นสามเหลี่ยมวางบนใบตอง เปลือกเขียว เนื้อฟักทองส้ม แกนกลางเป็นสังขยาเหลืองนวลมีรูพรุน
    // ฟักทองสังขยา: ฟักทองนึ่งหั่นเป็นชิ้นตั้งบนใบตอง หน้าตัดเห็นเปลือกเขียวโค้งด้านบน เนื้อฟักทองส้ม และสังขยาเหลืองนวลเต็มโพรงกลางชิดฐาน
    case 'custard': { plate(); k.add(new THREE.CircleGeometry(.29, 36).rotateX(-PI / 2), '#2f7a34', { p: [0, .057, 0], s: [1, 1, .72], c2: '#5fa448' }); const T = .075;
      const slice = (cx, cz, ry, W, Hh) => { const lay = (sx, sy, col, c2, e, clipX) => { const sh = new THREE.Shape(), n = 28; for (let i = 0; i <= n; i++) { const t = -PI / 2 + i / n * PI; let x = Math.cos(t) * Hh * sy, y = Math.sin(t) * W * sx; sh[i ? 'lineTo' : 'moveTo'](x, y); } sh.lineTo(0, -W * sx); const g = new THREE.ExtrudeGeometry(sh, { depth: T + e * 2, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -T / 2 - e); g.rotateZ(PI / 2); g.rotateY(ry); k.add(g, col, { p: [cx, .06, cz], c2 }); };
        lay(1, 1, '#2f6a2a', '#5a9a42', 0); lay(.95, .93, '#e8781a', '#ffa448', .002); lay(.58, .5, '#f6d67c', '#fff2b8', .004); // หน้าตัดสังขยา: เนื้อเนียนเหลืองนวล มีฟองอากาศเล็กๆ เป็นรูตื้นสีเข้มกว่านิดเดียวกระจายไม่เป็นระเบียบ (ไม่ใช่ของโรย)
        const rr = rng(Math.round(cx * 100 + 50)); for (let i = 0; i < 26; i++) { const a = rr() * PI, q = Math.sqrt(rr()) * .9, u = Math.cos(a) * W * .58 * q, v = Math.sin(a) * Hh * .5 * q, d = T / 2 + .0045; k.add(new THREE.CircleGeometry(.0025 + rr() * .004, 10), rr() < .7 ? '#ecc868' : '#f9e6a4', { p: [cx + u * Math.cos(ry) + Math.sin(ry) * d, .06 + v + .004, cz - u * Math.sin(ry) + Math.cos(ry) * d], r: [0, ry, 0], s: [1, .75, 1] }); } };
      slice(-.05, -.07, .25, .2, .15); slice(.08, .07, -.35, .18, .14); } break;
  }
  g.add(k.mesh(M.paint0)); return g;
}

export function makeKitchen(id, fit) {
  const c = colorsOf(fit), g = new G(), k = new Kit();
  const r = rng(12), V = (h, a = .05) => C(h).offsetHSL((r() - .5) * .012, 0, (r() - .5) * a * 2);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) k.stone(.29, .1, .27, V(['#cbbfa8', '#b9ad98', '#d8ccb4'][(i * 3 + j) % 3]), { p: [-.9 + i * .3, .03, -.7 + j * .28], seed: i * 7 + j, j: .06 });
  // เตาอิฐก่อสลับแนว ปากเตาโค้ง
  for (let y = 0; y < 4; y++) for (let i = 0; i < 7; i++) { const x = -.69 + i * .23 + (y % 2 ? .05 : -.04); if (y < 3 && Math.abs(x) < .26) { k.box(.21, .125, .3, V('#c8785c'), { m: 'stone', p: [x, .16 + y * .14, -.42], rad: .02 }); continue; } k.box(.215, .128, .92, V(['#d98c6c', '#cc7c5c', '#e49c7c'][(i + y) % 3]), { m: 'stone', p: [x, .16 + y * .14, -.1], rad: .022 }); }
  for (let i = 0; i < 7; i++) { const a = -1.35 + i * .45; k.box(.1, .13, .1, V('#e8b090'), { m: 'stone', p: [Math.sin(a) * .29, .28 + Math.cos(a) * .24, .39], r: [0, 0, -a], rad: .02 }); } k.box(.52, .4, .04, '#2c201c', { p: [0, .28, .2], rad: .02 }); for (const [x, a] of [[-.1, .4], [.06, -.5], [.0, .1]]) k.cyl(.035, .035, .3, '#6e4a30', { m: 'bark', p: [x, .14, .3], r: [PI / 2, 0, a], seg: 8 });
  k.stone(1.76, .1, 1.08, '#eadfca', { p: [0, .76, -.1], j: .02 }); for (let i = 0; i < 9; i++) k.box(.185, .1, .025, i % 2 ? '#5fa8a4' : '#f4ead4', { p: [-.76 + i * .19, .77, .445], rad: .01 });
  k.cyl(.12, .15, 1.45, '#8d979e', { m: 'metal', p: [.66, 1.5, -.42] }).cone(.22, .14, '#5f6a72', { m: 'metal', p: [.66, 2.37, -.42] }); for (const y of [1.0, 1.5, 2.0]) k.tor(.14, .014, '#5f6a72', { m: 'metal', p: [.66, y, -.42], r: [PI / 2, 0, 0] }); for (const a of [0, 2.1, 4.2]) k.rod([.66 + Math.sin(a) * .1, 2.2, -.42 + Math.cos(a) * .1], [.66 + Math.sin(a) * .12, 2.32, -.42 + Math.cos(a) * .12], .01, '#5f6a72');
  for (const x of [-.98, .98]) k.cyl(.045, .055, 2.1, '#96663c', { m: 'bark', p: [x, 1.1, .68] }).cyl(.045, .055, 2.4, '#96663c', { m: 'bark', p: [x, 1.2, -.72] }).rod([x, 1.7, .68], [x * .72, 2.06, .68], .028, '#a87444').tor(.054, .012, '#d8bc84', { m: 'straw', p: [x, 2.0, .68], r: [PI / 2, 0, 0], seg: 12 }); k.rod([-1.02, 2.1, .68], [1.02, 2.1, .68], .035, '#96663c').rod([-1.02, 2.42, -.72], [1.02, 2.42, -.72], .035, '#96663c');
  // ผ้าใบลายทางมีชายระบาย
  for (let i = 0; i < 8; i++) { const cc = i % 2 ? '#fffaf0' : c.a, x = -.97 + i * .277; for (let j = 0; j < 4; j++) k.box(.28, .035, .5, cc, { m: 'cloth', p: [x, 2.49 - j * .085 - (j === 1 || j === 2 ? .025 : 0), -.72 + j * .48], r: [.17 + (j - 1.5) * .03, 0, 0], rad: .015 }); k.ball(.137, cc, { m: 'cloth', p: [x, 2.14, .96], s: [1, .85, .2], seg: 16 }).tor(.13, .008, c.b, { p: [x, 2.14, .975], s: [1, .85, 1], r: [0, 0, PI], arc: PI, seg: 14 }); }
  // โต๊ะเตรียมของ เครื่องครัวแขวน พวงพริกกระเทียม
  k.cyl(.09, .08, .16, '#4f9a94', { p: [-.66, .9, .16], c2: '#7cc4b8' }).rod([-.67, .9, .16], [-.73, 1.2, .18], .011, '#b98753').ball(.034, '#b98753', { p: [-.735, 1.22, .18], s: [1, 1.4, .5], seg: 10 }).rod([-.64, .9, .17], [-.58, 1.17, .2], .011, '#b98753').box(.05, .09, .01, MD2, { m: 'metal', p: [-.575, 1.2, .2], rad: .01 }); k.box(.34, .03, .24, '#c99a62', { p: [.62, .83, .22], rad: .015 }).ball(.055, '#e2442c', { p: [.56, .88, .22], s: [1, .85, 1], c2: '#ff8058' }).ball(.05, '#e2442c', { p: [.66, .88, .26], s: [1, .85, 1], c2: '#ff8058' }).box(.13, .004, .035, '#dfe6e8', { m: 'metal', p: [.66, .85, .15], r: [0, .3, 0], rad: .001 }).box(.07, .015, .022, '#8a4a34', { p: [.76, .855, .12], r: [0, .3, 0], rad: .005 });
  for (let i = 0; i < 4; i++) { const x = -.74 + i * .12; k.rod([x, 2.06, .68], [x, 1.94, .68], .004, '#4a555f'); if (i % 2) k.rod([x, 1.94, .68], [x, 1.78, .68], .009, '#dfe6e8').ball(.04, '#dfe6e8', { m: 'metal', p: [x, 1.75, .68], s: [1, 1, .4], seg: 12 }); else k.rod([x, 1.94, .68], [x, 1.84, .68], .009, '#dfe6e8').cyl(.06, .06, .02, '#55616b', { m: 'metal', p: [x, 1.78, .68], r: [PI / 2, 0, 0] }); } for (let i = 0; i < 8; i++) k.cone(.02, .1, '#dc2418', { p: [.62 + (i % 2 ? .025 : -.025), 2.02 - i * .042, .7], r: [PI + .3, i * 1.3, 0], seg: 7 }); for (let i = 0; i < 5; i++) k.ball(.035, '#fff4e2', { p: [.8 + (i % 2 ? .02 : -.02), 1.99 - i * .06, .7], seg: 10 });
  k.lathe([[0, 0], [.13, 0], [.16, .1], [.15, .26], [.12, .3], [0, .3]], '#e0c08c', { m: 'cloth', p: [-.8, .08, .5] }).tor(.12, .02, '#b4743c', { m: 'straw', p: [-.8, .36, .5], r: [PI / 2, 0, 0] });
  g.add(k.mesh());
  const pot = new G(); pot.position.set(-.02, .84, -.06); g.add(pot);
  pot.add(new Kit().lathe([[0, 0], [.3, .01], [.45, .12], [.5, .32], [.46, .5], [.4, .58], [.43, .61], [.38, .62], [.35, .56], [0, .5]], '#6b7882', { c2: '#8794a0', seg: 32 }).each(2, (q, i) => q.tor(.1, .028, '#55616b', { p: [(i ? 1 : -1) * .5, .4, 0], r: [0, PI / 2, 0] })).mesh(M.paint));
  const lid = new Kit().lathe([[0, .2], [.12, .18], [.34, .07], [.42, 0], [0, 0]], c.a, { seg: 32 }).ball(.06, c.b, { p: [0, .24, 0] }).mesh(M.paint); lid.position.y = .61; pot.add(lid);
  const f = face(.4, .22, c.light); f.position.set(-.02, 1.75, .76); g.add(f); g.add(new Kit().box(.52, .33, .12, c.a, { p: [-.02, 1.75, .69], rad: .055 }).rod([-.02, 1.84, .7], [-.02, 2.2, .7], .015, '#55616b').mesh(M.paint));
  const fire = new THREE.PointLight('#ff8a3a', 0, 4); fire.position.set(0, .4, .8); g.add(fire);
  const emb = new THREE.Mesh(new THREE.BoxGeometry(.32, .2, .03), M.glow('#ff7a2a', 1.2)); emb.position.set(0, .34, .435); g.add(emb);
  let w = 0;
  return { g, height: 2.75, head: 1.25, smoke: [.66, 2.45, -.42], tick(dt, rt) { w += dt; const c = rt.act?.op === 'cook' && !rt.act.fail; pot.scale.y = 1 + (c ? Math.sin(w * 16) * .008 : 0); pot.rotation.z = c ? Math.sin(w * 13) * .008 : 0; lid.position.y = .61 + (c ? Math.abs(Math.sin(w * 11)) * .03 : 0); lid.rotation.z = c ? Math.sin(w * 11) * .035 : 0; fire.intensity = damp(fire.intensity, c ? 6 + Math.sin(w * 20) : 0, 6, dt); emb.visible = c; f.tick(dt, c ? 'work' : rt.msgT > 0 ? 'sad' : ''); }, hop() {} };
}

export function makeCoop(id, fit) {
  const c0 = colorsOf(fit), g = new G(), k = new Kit();
  const r = rng(21), V = (h, a = .05) => C(h).offsetHSL((r() - .5) * .012, 0, (r() - .5) * a * 2), CR = '#fff3d8';
  for (const x of [-.78, .78]) for (const z of [-.5, .5]) k.cyl(.055, .065, .5, '#8a5f3a', { m: 'bark', p: [x, .25, z] }).stone(.2, .12, .2, '#b9b0a0', { p: [x, .04, z], j: .18 }); k.box(1.82, .09, 1.2, '#a87444', { p: [0, .49, 0], rad: .02 });
  k.box(1.7, .9, 1.06, '#b08854', { p: [0, .97, 0], rad: .02 }); for (let i = 0; i < 12; i++) { const x = -.79 + i * .1436; for (const z of [-1, 1]) if (z < 0 || x < -.64 || x > -.06) k.box(.137, .9, .045, V('#f0d8a8'), { m: 'wood', p: [x, .97, z * .55], rad: .012 }); else k.box(.137, .28, .045, V('#f0d8a8'), { m: 'wood', p: [x, 1.28, z * .55], rad: .012 }); } for (let i = 0; i < 8; i++) for (const x of [-1, 1]) k.box(.045, .9, .137, V('#ead0a0'), { m: 'wood', p: [x * .87, .97, -.5 + i * .143], rad: .012 });
  for (const x of [-1, 1]) { k.prof([[-.6, 1.4], [.6, 1.4], [0, 1.86]], .05, '#ead0a0', { m: 'wood', p: [x * .86, 0, 0], bevel: .008 }).cyl(.11, .11, .03, '#4a2f1c', { p: [x * .89, 1.56, 0], r: [0, 0, PI / 2], seg: 18 }).tor(.11, .018, CR, { p: [x * .905, 1.56, 0], r: [0, PI / 2, 0], seg: 20 }); for (const z of [-1, 1]) k.box(.09, .94, .09, CR, { m: 'wood', p: [x * .87, .96, z * .55], rad: .018 }); }
  // ช่องประตู ทางลาด และคอนเกาะ
  k.box(.5, .62, .05, '#3c2418', { p: [-.35, .83, .54], rad: .01 }).tor(.25, .035, CR, { p: [-.35, 1.09, .575], arc: PI }).box(.06, .58, .05, CR, { m: 'wood', p: [-.6, .82, .575], rad: .012 }).box(.06, .58, .05, CR, { m: 'wood', p: [-.1, .82, .575], rad: .012 }); for (const s2 of [-1, 1]) k.box(.05, .05, .92, '#8d5f35', { p: [-.35 + s2 * .17, .266, .972], r: [.5, 0, 0], rad: .012 }); for (let i = 0; i < 9; i++) k.box(.4, .03, .085, V('#c99a62'), { p: [-.35, .488 - i * .051, .62 + i * .092], r: [.5, 0, 0], rad: .008 }); for (let i = 0; i < 5; i++) k.box(.36, .025, .025, '#8d5f35', { p: [-.35, .475 - i * .09, .68 + i * .165], r: [.5, 0, 0], rad: .005 });
  k.box(.46, .34, .04, CR, { m: 'wood', p: [.4, 1.12, .58], rad: .012 }).box(.36, .25, .045, '#4a3424', { p: [.4, 1.12, .584], rad: .008 }); for (let i = 0; i < 4; i++) k.rod([.26 + i * .093, 1.0, .61], [.26 + i * .093, 1.24, .61], .007, '#b4c0c8'); for (let i = 0; i < 2; i++) k.rod([.22, 1.07 + i * .1, .612], [.58, 1.07 + i * .1, .612], .007, '#b4c0c8');
  // หลังคากระเบื้องไม้
  for (const s2 of [-1, 1]) { for (let i = 0; i < 5; i++) for (let j = 0; j < 12; j++) { const x = -1.01 + j * .184 + (i % 2 ? .06 : -.03); if (Math.abs(x) > 1.04) continue; k.box(.176, .04, .25, V('#c9694c', .045), { m: 'wood', p: [x, 1.4 + i * .125, s2 * (.76 - i * .168)], r: [s2 * .58, 0, (r() - .5) * .04], rad: .016 }); } k.box(.07, .06, 1.0, CR, { m: 'wood', p: [-1.06, 1.63, s2 * .42], r: [s2 * .64, 0, 0], rad: .015 }).box(.07, .06, 1.0, CR, { m: 'wood', p: [1.06, 1.63, s2 * .42], r: [s2 * .64, 0, 0], rad: .015 }); } for (let i = 0; i < 8; i++) k.box(.28, .07, .17, V('#a8523a', .04), { p: [-.95 + i * .271, 1.96 + (i % 2) * .014, 0], r: [0, 0, .04], rad: .035 });
  // รางอาหาร ฟางในรังไข่ ถังน้ำ
  for (const z of [-.1, .1]) k.box(1.14, .12, .035, V('#b98753'), { p: [.35, .12, 1.35 + z], r: [z * 2, 0, 0], rad: .01 }); k.box(1.1, .03, .2, '#8d5f35', { p: [.35, .07, 1.35], rad: .01 }); for (const x of [-.2, .9]) k.box(.05, .16, .28, '#8d5f35', { p: [x, .1, 1.35], rad: .012 });
  k.box(.78, .04, .26, '#a87444', { p: [.4, .48, .7], rad: .01 }).box(.78, .1, .03, '#c99a62', { p: [.4, .53, .82], rad: .01 }); for (let i = 0; i < 34; i++) { const x = .06 + r() * .68, z = .6 + r() * .2; k.rod([x, .52, z], [x + (r() - .5) * .16, .54 + r() * .07, z + (r() - .5) * .12], .005, r() < .5 ? '#f2d47c' : '#d0a440'); }
  k.lathe([[0, 0], [.1, 0], [.13, .18], [.115, .18], [.09, .03], [0, .03]], '#8fb0bc', { m: 'metal', p: [.86, .02, .9], seg: 16 }).cyl(.11, .11, .01, '#8cd4e8', { p: [.86, .16, .9] });
  g.add(k.mesh());
  const feed = new Kit().box(1.04, .06, .18, '#e8c860', { p: [.35, .16, 1.35], c2: '#ffe68a' }).mesh(); g.add(feed);
  const eggs = []; for (let i = 0; i < 8; i++) { const e = new Kit().ball(.07, '#f3d3ac', { s: [1, 1.25, 1], c2: '#fff0dc', seg: 12 }).mesh(); e.position.set(.18 + (i % 4) * .15, .62 + (i > 3 ? .1 : 0), .66); g.add(e); eggs.push(e); }
  g.add(new Kit().box(.72, .1, .2, '#e8cf8c', { p: [.4, .53, .68], rad: .04 }).mesh());
  // หัวหุ่นไก่บนหลังคา
  const head = new G(); head.position.set(.1, 2.02, .25); g.add(head);
  head.add(new Kit().cyl(.07, .1, .12, '#93a1ad', { p: [0, -.2, 0] }).ball(.3, c0.a, { s: [1, .88, 1], seg: 36 }).tor(.28, .028, c0.b, { p: [0, -.1, 0], r: [PI / 2, 0, 0], seg: 40 }).each(3, (q, i) => q.ball(.085 - Math.abs(i - 1) * .012, '#e8745e', { p: [0, .27 + (i === 1 ? .04 : 0), .1 - i * .1], s: [.55, 1, 1], seg: 16 })).cone(.05, .1, '#ffbe54', { p: [0, -.1, .32], r: [PI / 2, 0, 0], seg: 18 }).mesh(M.paint));
  const f = face(.36, .2, c0.light); f.position.set(0, .05, .262); f.rotation.x = -.06; head.add(f);
  // แม่ไก่เดินเล่น
  const hens = []; for (let i = 0; i < 8; i++) { const q = makeHen(i), h = q.g; h.scale.setScalar(.88); h.position.set(-.85 + (i % 4) * .55, 0, 1.62 + (i % 2) * .5); h.rotation.y = Math.random() * 6; g.add(h); hens.push({ h, q, tx: h.position.x, tz: h.position.z, w: Math.random() * 4, t: Math.random() * 2, walk: 0 }); }
  let w = 0; const ROOF = [null, null];   // ที่เกาะบนสันหลังคา ซ้าย/ขวา
  // ที่ไก่เดินได้: ใต้ถุน ข้างเล้า และหน้าเล้า เว้นเสา ทางลาด รางอาหาร ถังน้ำ
  const BLOCK = (x, z) => [[-.78, -.5], [.78, -.5], [-.78, .5], [.78, .5]].some(([a, b]) => Math.hypot(x - a, z - b) < .2) || (x > -.62 && x < -.08 && z > .5 && z < 1.5) || (x > -.3 && x < 1 && z > 1.18 && z < 1.55) || Math.hypot(x - .86, z - .9) < .2;
  return { g, height: 2.75, head: 2.05, tick(dt, rt, ctx, sim) {
    w += dt; f.tick(dt, rt.gen ? 'work' : rt.msgT > 0 ? 'sad' : ''); head.rotation.y = Math.sin(w * .9) * .4; head.position.y = 2.02 + (rt.act && rt.act.op !== 'wait' ? Math.abs(Math.sin(w * 9)) * .015 : 0);
    const c = sim?.s.coop || { feed: 3, eggs: 2 }, n = 4 + (sim?.s.up.hens || 0); feed.scale.y = c.feed ? 1 : .01; eggs.forEach((e, i) => { e.visible = i < c.eggs; });
    // ลานหน้าเล้า: สุ่มหลายจุดแล้วเลือกจุดที่ห่างไก่ตัวอื่นที่สุด ตัวที่กินเรียงหน้าราง บางตัวบินขึ้นไปเกาะสันหลังคา (ไม่เกินสองตัว เว้นกลางที่หัวหุ่นอยู่)
    const live = hens.slice(0, n), far = (x, z, me) => Math.min(9, ...live.filter((o) => o !== me && o.mode !== 'roof').flatMap((o) => [Math.hypot(o.h.position.x - x, o.h.position.z - z), Math.hypot(o.tx - x, o.tz - z)]));
    const spot = (me) => { let best = null, bd = -1; for (let k2 = 0; k2 < 14; k2++) { const x = -.95 + Math.random() * 1.9, z = -.9 + Math.random() * 2.75; if (BLOCK(x, z)) continue; const d = far(x, z, me); if (d > bd) { bd = d; best = [x, z]; } } return best || [0, 1.7]; };
    const flyTo = (q, to, mode, dur) => { const P = q.h.position; q.mode = mode; q.from = [P.x, P.y, P.z]; q.to = to; q.ft = 0; q.fd = dur; };
    hens.forEach((q, i) => {
      q.h.visible = i < n; if (i >= n) { if (q.mode === 'roof' || q.mode === 'up') { q.mode = null; q.h.position.y = 0; ROOF[q.slot] = null; } return; } q.t -= dt; const P = q.h.position;
      if (q.mode === 'up' || q.mode === 'down') {   // บินเป็นโค้ง กระพือปีก
        q.ft += dt; const k3 = Math.min(1, q.ft / q.fd), e = k3 * k3 * (3 - 2 * k3), [a, b] = [q.from, q.to]; P.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + Math.sin(k3 * PI) * .55, a[2] + (b[2] - a[2]) * e); q.h.rotation.y = angDamp(q.h.rotation.y, Math.atan2(b[0] - a[0], b[2] - a[2]), 10, dt); q.q.pose(w + i * 1.7, 0, 0, 1);
        if (k3 >= 1) { if (q.mode === 'up') { q.mode = 'roof'; q.t = 6 + Math.random() * 8; } else { q.mode = null; P.y = 0; q.t = 1 + Math.random() * 2; } } return;
      }
      if (q.mode === 'roof') { q.h.rotation.y = angDamp(q.h.rotation.y, .15 * (q.slot ? -1 : 1), 4, dt); q.q.pose(w + i * 1.7, 0, Math.max(0, Math.sin(w * 1.2 + i * 2) - .7) * .8); if (q.t <= 0) { ROOF[q.slot] = null; const [x, z] = spot(q); q.tx = x; q.tz = z; flyTo(q, [x, 0, z], 'down', 1.1); } return; }
      if (q.t <= 0) { q.t = 2.5 + Math.random() * 4; const slot = ROOF.indexOf(null); if (!q.eat && slot >= 0 && Math.random() < .07) { ROOF[slot] = q; q.slot = slot; flyTo(q, [slot ? .78 : -.72, 1.98, 0], 'up', 1.2); return; }
        q.eat = c.feed > 0 && i < 4 && Math.random() < .6; if (q.eat) { q.tx = -.1 + i * .33; q.tz = 1.66; } else [q.tx, q.tz] = spot(q); }
      const dx = q.tx - P.x, dz = q.tz - P.z, d = Math.hypot(dx, dz), go = d > .05; let px = 0, pz = 0; for (const o of live) if (o !== q && o.mode !== 'roof' && o.mode !== 'up' && o.mode !== 'down') { const ex = P.x - o.h.position.x, ez = P.z - o.h.position.z, m = Math.hypot(ex, ez) || 1; if (m < .42) { px += ex / m * (.42 - m); pz += ez / m * (.42 - m); } }
      P.x = clamp(P.x + px * dt * 9, -1, 1); P.z = clamp(P.z + pz * dt * 9, -.95, 1.9); if (Math.hypot(px, pz) > .12 && !q.eat) { q.tx = P.x; q.tz = P.z; }   // ถูกเบียดแรงก็หยุดตรงนั้น ไม่ดันกลับเข้าไป
      if (go) { const v = Math.min(d, dt * .42); P.x += dx / d * v; P.z += dz / d * v; q.h.rotation.y = angDamp(q.h.rotation.y, Math.atan2(dx, dz), 8, dt); } else if (q.eat) q.h.rotation.y = angDamp(q.h.rotation.y, PI, 6, dt);
      q.walk = damp(q.walk, go ? 1 : 0, 9, dt); q.q.pose(w + i * 1.7, q.walk, go ? 0 : Math.max(0, Math.sin(w * (q.eat ? 4.5 : 1.6) + i * 2) - (q.eat ? 0 : .55)) * (q.eat ? 1 : 1.6));
    });
  }, hop() {} };
}
