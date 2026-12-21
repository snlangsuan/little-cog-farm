// เครื่องมือปั้นผิวโค้ง: ก้อนมนทรงเดียวที่รู้ตำแหน่งผิวตัวเอง ทำให้จอ แถบ และลายแนบไปกับตัวได้พอดี
import { THREE, Kit, C } from './kit.js';
import { net, smin, cone, ell } from './hen.js';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, pow = Math.pow, abs = Math.abs, sg = Math.sign, V = THREE.Vector3;
const geo = (p, ix, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); else g.computeVertexNormals(); return g; };
const grid = (R, K, f, flip) => { const p = [], ix = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= K; j++) { p.push(...f(i / R, j / K, i, j)); if (i < R && j < K) { const a = i * (K + 1) + j, b = a + K + 1; flip ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); } } return geo(p, ix); };
// เชื่อมเส้นตั้งฉากตรงรอยต่อของผิวที่วนครบรอบ
const weld = (g, R, K) => { const n = g.attributes.normal; for (let i = 0; i <= R; i++) { const a = i * (K + 1), b = a + K, v = new V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); for (const q of [a, b]) n.setXYZ(q, v.x, v.y, v.z); } return g; };
const loop = (pts, r, seg = 88, rs = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), seg, r, rs, true);

// ก้อนมน กว้าง a สูง b ลึก c (ครึ่งขนาด) n มากยิ่งเหลี่ยม
export class Blob {
  constructor(a, b, c, n = 2.6, y0 = 0, z0 = 0) { Object.assign(this, { a, b, c, n, y0, z0 }); }
  z(x, y, s = 1) { const { a, b, c, n } = this; return this.z0 + s * c * pow(Math.max(0, 1 - pow(abs(x / a), n) - pow(abs((y - this.y0) / b), n)), 1 / n); }
  x(y, z) { const { a, b, c, n } = this; return a * pow(Math.max(0, 1 - pow(abs((z - this.z0) / c), n) - pow(abs((y - this.y0) / b), n)), 1 / n); }
  at(t, y) { const { a, b, c, n } = this, s = sin(t), k = cos(t), r = pow(Math.max(0, 1 - pow(abs((y - this.y0) / b), n)) / (pow(abs(s / a), n) + pow(abs(k / c), n)), 1 / n); return new V(s * r, y, this.z0 + k * r); }
  nor(x, y, z) { const { a, b, c, n } = this, f = (v, r) => sg(v) * pow(abs(v / r), n - 1) / r; return new V(f(x, a), f(y - this.y0, b), f(z - this.z0, c)).normalize(); }
  on(x, y, off = 0) { const z = this.z(x, y), N = this.nor(x, y, z); return [new V(x, y, z).addScaledVector(N, off), N]; }
  geo(seg = 60) { const { a, b, c, n, y0, z0 } = this, g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)), p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = pow(pow(abs(x / a), n) + pow(abs(y / b), n) + pow(abs(z / c), n), -1 / n); p.setXYZ(i, x * r, y * r + y0, z * r + z0); const N = this.nor(x * r, y * r + y0, z * r + z0); q.setXYZ(i, N.x, N.y, N.z); } return g; }
  edge(cx, cy, w, h, m, t, k = 1) { const s = sin(t), c = cos(t); return [cx + k * w * sg(s) * pow(abs(s), 2 / m), cy + k * h * sg(c) * pow(abs(c), 2 / m)]; }
  // ลายแนบผิว: เก็บเฉพาะส่วนที่ f(x,y,z) >= 0 ตัดขอบพอดีเส้น จึงคมแม้ตาข่ายไม่ละเอียด (y นับจากกลางก้อน)
  skin(f, off = .005, seg = 72) {
    const g = this.geo(seg), P = g.attributes.position, N = g.attributes.normal, I = g.index.array, o = [], on = [], F = new Float32Array(P.count); for (let i = 0; i < P.count; i++) F[i] = f(P.getX(i), P.getY(i) - this.y0, P.getZ(i) - this.z0);
    const at = (i) => [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)]; for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (T.every((i) => F[i] < 0)) continue; const L = []; for (let k = 0; k < 3; k++) { const i = T[k], j = T[(k + 1) % 3]; if (F[i] >= 0) L.push(at(i)); if (F[i] >= 0 !== F[j] >= 0) { const q = F[i] / (F[i] - F[j]), A = at(i), B = at(j); L.push(A.map((v, m) => v + (B[m] - v) * q)); } } for (let k = 1; k < L.length - 1; k++) for (const v of [L[0], L[k], L[k + 1]]) { const l = Math.hypot(v[3], v[4], v[5]) || 1; o.push(v[0] + v[3] / l * off, v[1] + v[4] / l * off, v[2] + v[5] / l * off); on.push(v[3] / l, v[4] / l, v[5] / l); } }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(on, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.length / 3 * 2), 2)); return r;
  }
  // แผ่นโค้งตามหน้า ขอบมน หนา off กลางนูนอีก dome
  patch(cx, cy, w, h, m = 4, off = .012, dome = 0) { const R = 14, K = 72; return weld(grid(R, K, (u, t) => { const k = sin(u * PI / 2), [x, y] = this.edge(cx, cy, w, h, m, t * 2 * PI, k), o = u === 1 ? -.012 : off * Math.sqrt(1 - pow(k, 10)) + dome * (1 - k * k); return this.on(x, y, o)[0].toArray(); }), R, K); }
  rim(cx, cy, w, h, m, r, off = .002) { return loop(Array.from({ length: 64 }, (_, i) => { const [x, y] = this.edge(cx, cy, w, h, m, i / 64 * 2 * PI); return this.on(x, y, off)[0]; }), r, 112); }
  // แถบคาดรอบตัวระหว่างความสูง y1..y2 และร่องรอบตัว
  belt(y1, y2, off = .014) { const R = 12, K = 80; return weld(grid(R, K, (u, t) => { const s = u * 2 - 1, y = y1 + (y2 - y1) * (.5 + .5 * sin(s * PI / 2)), p = this.at(t * 2 * PI, y), N = this.nor(p.x, p.y, p.z); return p.addScaledVector(N, off * Math.sqrt(Math.max(0, 1 - pow(abs(s), 5))) - (abs(s) === 1 ? .01 : 0)).toArray(); }), R, K); }
  // หมวกครอบแนบหัว ขอบล่างสูง lo(มุม)
  cap(lo, off = .016) { const R = 30, K = 88, top = this.y0 + this.b; return weld(grid(R, K, (u, t) => { const a = t * 2 * PI, l = lo(a), q = Math.max(0, (u - .06) / .94), y = u < .06 ? l : l + (top * .99999 - l) * sin(q * PI / 2), p = this.at(a, y); return p.addScaledVector(this.nor(p.x, p.y, p.z), u === 0 ? -.01 : off * Math.min(1, .45 + q * 12)).toArray(); }), R, K); }
  ring(y, r, off = 0) { return loop(Array.from({ length: 48 }, (_, i) => { const p = this.at(i / 48 * 2 * PI, y); return p.addScaledVector(this.nor(p.x, p.y, p.z), off); }), r, 96, 8); }
  // ลายสี่เหลี่ยมแนบข้างตัว e = ซ้าย -1 ขวา 1, sh เอียงเป็นสี่เหลี่ยมด้านขนาน
  side(e, cy, cz, h, w, off = .0035, sh = 0) { return grid(6, 12, (u, v) => { const y = cy + (u - .5) * h, z = cz + (v - .5) * w + (u - .5) * sh, x = this.x(y, z), N = this.nor(x, y, z), p = new V(x, y, z).addScaledVector(N, off); return [p.x * e, p.y, p.z]; }, e < 0); }
}
// วางชิ้นส่วนให้แนบผิวหน้า
const Z = new V(0, 0, 1);
export function place(o, S, x, y, off = 0) { const [p, N] = S ? S.on(x, y, off) : [new V(x, y, off), Z]; o.position.copy(p); o.quaternion.setFromUnitVectors(Z, N); return o; }
// บังโคลนโค้งคร่อมล้อ
export const fender = (x, y, z, R, w, t, a0, a1) => { const N = 22, K = 20; return weld(grid(N, K, (u, v) => { const s = u * 2 - 1, q = Math.sqrt(Math.max(0, 1 - pow(abs(s), 7))), a = a0 + (a1 - a0) * u, k = v * 2 * PI, X = sg(cos(k)) * pow(abs(cos(k)), .62) * w / 2 * q, r = R + sg(sin(k)) * pow(abs(sin(k)), .62) * t / 2 * q; return [x + X, y + cos(a) * r, z + sin(a) * r]; }), N, K); };

// ---------------------------------------------------------------- ชิ้นที่ปั้นด้วยสนามระยะ ปั้นครั้งเดียวแล้วใช้ซ้ำ
const CACHE = {}, once = (k, f) => CACHE[k] ||= f();
// ถุงมือป้อม: ฝ่ามืออวบ นิ้วสาม โป้งหนึ่ง (e ข้างซ้ายขวา)
export const mitt = (e) => once('mitt' + e, () => net((X, y, z) => { const x = X * e; let d = ell(x, y, z, 0, 0, .012, .04, .035, .042); for (const i of [-1, 0, 1]) d = smin(d, cone(x, y, z, [i * .022, 0, .03], [i * .027, -.004, .057 - abs(i) * .005], .019, .019), .008); return smin(d, cone(x, y, z, [-.026, .012, .012], [-.05, .02, .034], .0165, .0145), .014); }, [-.085, -.055, -.05], [.085, .06, .1], .0048));
// ครีบปีกโดรน: สามกลีบมนซ้อนไล่ขนาด โคนที่จุดกำเนิด
export const flap = (e) => once('flap' + e, () => net((X, y, z) => { const x = X * e, Y = y * 1.5; let d = ell(x, Y, z, .045, .0, 0, .06, .04, .06); for (const [a, b, c, r] of [[.17, .055, .035, .036], [.155, .02, -.02, .034], [.12, -.012, -.062, .03]]) d = smin(d, cone(x, Y, z, [.02, 0, c * .4], [a, b, c], r * .85, r), .011); return d * .62; }, e > 0 ? [-.05, -.06, -.12] : [-.23, -.06, -.12], e > 0 ? [.23, .09, .1] : [.05, .09, .1], .0068));

// หนวดแฮนด์บาร์ผิวเรียบ: อวบใต้จมูก เรียวต่อเนื่องออกไปงอนขึ้นที่ปลาย
export const tache = () => once('tache', () => {
  const N = 56, L = new THREE.CatmullRomCurve3([[.004, .006, .004], [.03, .003, .01], [.066, -.014, .009], [.102, -.012, -.004], [.13, .012, -.018], [.142, .042, -.026]].map((q) => new V(...q))).getSpacedPoints(N).map((q) => q.toArray()), r = L.map((_, i) => { const t = i / N; return .0035 + .0225 * pow(sin(PI * Math.min(1, .26 + t * .74)), .9) * (1 - .25 * t); });
  return net((X, y, z) => { const f = (x) => { let d = 9; for (let i = 0; i < N; i++) d = Math.min(d, cone(x, y, z * 1.18, L[i], L[i + 1], r[i], r[i + 1])); return d; }; return smin(f(X), f(-X), .012) * .9; }, [-.175, -.065, -.055], [.175, .07, .05], .0034);
});
// เคราผิวเรียบทรงหยดน้ำ แก้มกว้างรวบลงคาง ปลายมนงอนออกหน้านิดๆ
export const beard = () => once('beard', () => net((x, y, z) => { let d = ell(x, y, z + x * x * 2.2, 0, -.01, -.01, .165, .042, .045); d = smin(d, ell(x, y, z, 0, -.055, .012, .098, .065, .05), .05); return smin(d, cone(x, y, z, [0, -.06, .02], [0, -.122, .034], .06, .034), .05); }, [-.21, -.2, -.13], [.21, .07, .1], .0062));
// ตะกร้าสาน: ตอกขัดสลับรอบซี่ตั้ง ขอบถักเกลียว
export function basket(k, rx, rz, h, y = 0) {
  const n = 22, R = (v) => .74 + .26 * v, P = (a, v, o = 0) => new V(sin(a) * (rx * R(v) + o), y + (v - .5) * h, cos(a) * (rz * R(v) + o)), rows = 8; k.as('straw');
  for (let i = 0; i < rows; i++) k.add(loop(Array.from({ length: n * 2 }, (_, j) => P(j / n * PI, (i + .5) / rows, j % 2 ? 0 : (j / 2 + i) % 2 ? .0065 : -.0065)), h / rows * .56, n * 4, 5), i % 2 ? '#d9ae74' : '#e2bb84');
  for (let j = 0; j < n; j++) { const a = j / n * 2 * PI; k.tube([P(a, 0).toArray(), P(a, .5).toArray(), P(a, 1.02).toArray()], .0052, '#b98d56', { n: 6, rs: 6 }); }
  for (const s of [0, PI]) k.add(loop(Array.from({ length: 60 }, (_, j) => { const a = j / 60 * 2 * PI, q = a * 11 + s, p = P(a, 1.04, cos(q) * .0085); p.y += sin(q) * .0085; return p; }), .0115, 160, 5), s ? '#eccf9e' : '#d8ae76');
  k.add(new THREE.SphereGeometry(1, 28, 10, 0, PI * 2, PI * .5, PI * .5), '#a87c48', { p: [0, y - h * .46, 0], s: [rx * .75, .012, rz * .75] }).add(new THREE.CylinderGeometry(1, .78, 1, 36, 1, true).scale(-1, 1, 1), '#8f6a3e', { p: [0, y, 0], s: [rx * .97, h, rz * .97] }); k.as(null); return k;
}
// หมวกฟางถักวน ปีกหยักนุ่ม คาดผ้าแดง
export function strawHat(k, r = .2, brim = .19, h = .155, band = ['#d63a30', '#f0604c']) {
  const rad = (u) => (u < .46 ? r * pow(sin(u / .46 * PI / 2), .6) : r + brim * pow(clampS(.46, 1, u), .95)), ht = (u) => (u < .46 ? h * pow(Math.max(0, cos(u / .46 * PI / 2)), .48) : 0);
  const hat = (u, a, o = 0) => { const R = rad(u), q = clampS(.5, 1, u), q2 = q * q * (3 - 2 * q), fr = Math.max(0, cos(a)), rip = pow(abs(sin(u * 20 * PI)), .6) * .005; return new V(sin(a) * R * 1.06, ht(u) + rip - o + q2 * (.055 * fr * fr - .05 * pow(abs(sin(a)), 1.5) - .012 + .009 * sin(a * 5 + 1) + .006 * sin(a * 9)), cos(a) * R); };
  for (const [o, n] of [[0, 64], [.011, 16]]) k.add(weld(grid(n, 56, (u, t) => hat(u, t * 2 * PI, o).toArray(), !o), n, 56), o ? '#c9963c' : '#dcae50', { m: 'straw', c2: o ? '#d8a850' : '#f8dc8c' });
  k.add(loop(Array.from({ length: 60 }, (_, i) => hat(1, i / 60 * 2 * PI, .004)), .009, 140, 7), '#e8c064', { m: 'straw' });
  for (let i = 0; i < 30; i++) { const a = i * 2.4, q = hat(.9 + (i % 4) * .03, a), e = hat(1, a + .1 * ((i % 3) - 1)).multiplyScalar(1.045 + (i % 5) * .01); k.tube([q.toArray(), q.clone().lerp(e, .5).add(new V(0, .006, 0)).toArray(), e.toArray()], .0022, i % 2 ? '#f8e09a' : '#d8a848', { m: 'straw', n: 5, rs: 5 }); }
  k.add(weld(grid(6, 72, (u, t) => { const a = t * 2 * PI, y = .006 + u * .05, v = pow(Math.max(0, 1 - pow(y / h, 2.2)), .28), R = r * Math.max(.93, v) + .004 + .007 * sin(u * PI); return [sin(a) * R * 1.06, y + .003, cos(a) * R]; }), 6, 72), band[0], { m: 'cloth', c2: band[1] });
  return k;
}
const clampS = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
// เงาร่องและเงาใต้ชิ้นที่ซ้อนกัน: คูณสีต่อจุดด้วย f(x,y,z,nx,ny,nz)
export function shade(k, f, from = 0) { for (const g of k.list.slice(from)) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color.array; for (let i = 0; i < p.count; i++) { const s = f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 3] *= s; c[i * 3 + 1] *= s; c[i * 3 + 2] *= s; } } return k; }
