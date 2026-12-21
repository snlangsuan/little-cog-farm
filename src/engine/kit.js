// ชุดต่อโมเดล: รวมรูปทรงหลายชิ้นพร้อมสีไล่เฉดลงในก้อนเดียว
import * as THREE from 'three/webgpu';
import { length, positionView, attribute, uv, positionLocal, positionGeometry, positionWorld, time, sin, vec3, uniform, vertexColor, float, mix, normalWorld, smoothstep, transformNormalToView, normalViewGeometry, mx_noise_float, exp, floor, fract, step, abs, Fn, pow, dot, normalView, positionViewDirection } from 'three/tsl';
import { bounce, wrapCol, sunDirW } from './light.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };

const KIND = { paint: 0, wood: 1, stone: 2, metal: 3, straw: 4, leaf: 5, soil: 6, cloth: 7, bark: 8 };
// สีน้ำตาลของกล่องหรือแท่งถือว่าเป็นไม้ ถ้าไม่ได้บอกไว้
const _g = {}; function guess(col) { _c0.set(col).getHSL(_g, THREE.SRGBColorSpace); return _g.h > .04 && _g.h < .12 && _g.s > .16 && _g.s < .66 && _g.l > .2 && _g.l < .82 ? 'wood' : 'paint'; }
const _c0 = new THREE.Color(), V = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// เอาโมเดลออกจากฉากแล้วต้องเรียกอันนี้ด้วย: renderer จำของที่เคยวาดไว้กับวัสดุที่ใช้ร่วมกัน ถ้าไม่บอกให้ปล่อยจะค้างในหน่วยความจำตลอด
export const release = (o) => { o?.traverse((m) => m.dispatchEvent({ type: 'dispose' })); };
export const C = (h) => new THREE.Color(h);
// เกรดสีรวมของทั้งโลก: ลดความสดลงให้เป็นสีของจริงที่โดนแดด
const _h = {}; export const tone = (c, k = .97) => { c.getHSL(_h, THREE.SRGBColorSpace); return c.setHSL(_h.h, _h.s * k, _h.l > .88 ? .88 + (_h.l - .88) * .4 : _h.l, THREE.SRGBColorSpace); };
export const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Kit {
  constructor() { this.list = []; this.kind = null; this.n = 0; }
  static q = 1.5; // ตัวคูณความละเอียดของทรงกลม ท่อ กลึง
  // กำหนดวัสดุให้ชิ้นถัดๆ ไป: paint wood stone metal straw leaf soil cloth bark (null = เดาจากสี)
  as(k) { this.kind = k; return this; }
  // o: p ตำแหน่ง, r หมุน, s ขนาด, c2 สีด้านบน (ไล่จาก col ด้านล่าง), m วัสดุ
  add(geo, col, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), luv = g.attributes.luv;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = o.s ?? 1, sv = Array.isArray(s) ? new V(...s) : new V(s, s, s), pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, d = new Float32Array(n * 4), kd = KIND[o.m || this.kind || guess(col, o.sh)] ?? 0;
    g.computeBoundingBox(); const bb = g.boundingBox, sz = [(bb.max.x - bb.min.x) * sv.x, (bb.max.y - bb.min.y) * sv.y, (bb.max.z - bb.min.z) * sv.z], ax = sz[1] >= sz[0] && sz[1] >= sz[2] ? 1 : sz[0] >= sz[2] ? 0 : 2, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, off = (this.n++ * 1.713) % 37, v3 = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      if (luv) { d[i * 4] = luv.getX(i); d[i * 4 + 1] = luv.getY(i); d[i * 4 + 2] = off; d[i * 4 + 3] = kd; continue; }
      v3[0] = pos.getX(i) * sv.x; v3[1] = pos.getY(i) * sv.y; v3[2] = pos.getZ(i) * sv.z; const e = o.sh === 'box' ? clamp((1 - Math.max(Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i)))) * 3.4) : 0;
      d[i * 4] = v3[a1] + off; d[i * 4 + 1] = v3[ax] + off * .7; d[i * 4 + 2] = v3[a2] + off * 1.3; d[i * 4 + 3] = kd + e * .9;
    }
    g.setAttribute('dt', new THREE.BufferAttribute(d, 4));
    _e.set(...(o.r || [0, 0, 0])); _q.setFromEuler(_e);
    g.applyMatrix4(_m.compose(new V(...(o.p || [0, 0, 0])), _q, sv));
    const a = new Float32Array(n * 3), c1 = tone(C(col)), c2 = o.c2 ? tone(C(o.c2)) : null, c = new THREE.Color();
    g.computeBoundingBox(); const lo = g.boundingBox.min.y, h = Math.max(1e-5, g.boundingBox.max.y - lo);
    for (let i = 0; i < n; i++) { c.copy(c1); if (c2) c.lerp(c2, (pos.getY(i) - lo) / h); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.list.push(g); return this;
  }
  // ทุกกล่องเป็นหมอนมน: มุมผังโค้งกว้าง ขอบบนล่างกลม ไม่มีสันคม
  box(w, h, d, col, o = {}) { return this.add(pillow(w, h, d, o.rad), col, { ...o, sh: 'box' }); }
  ball(r, col, o = {}) { const n = Math.round((o.seg || 20) * Kit.q); return this.add(new THREE.SphereGeometry(r, n, Math.round(n * .7)), col, o); }
  cyl(r1, r2, h, col, o = {}) { return this.add(o.open || h < .012 ? new THREE.CylinderGeometry(r1, r2, h, Math.max(10, o.seg || 18), 1, !!o.open) : softCyl(r1, r2, h, Math.max(10, o.seg || 18)), col, o); }
  cone(r, h, col, o = {}) { return this.add(softCyl(r * .16, r, h, Math.max(10, o.seg || 18)), col, o); }
  cap(r, l, col, o = {}) { return this.add(new THREE.CapsuleGeometry(r, l, 5, 12), col, o); }
  tor(r, t, col, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 8, o.seg || 24, o.arc || Math.PI * 2), col, o); }
  lathe(pts, col, o = {}) { if (pts[0][1] > pts.at(-1)[1]) pts = [...pts].reverse(); return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), Math.round((o.seg || 24) * Kit.q)), col, o); }
  leaf(w, l, bend, col, o = {}) { return this.add(o.m === 'leaf' && !o.sharp && !o.thin && w > .02 ? roundLeaf(w * (w < .045 ? 1.25 : 1), l, bend, o.cup ?? .25, (o.ls || 4) > 2 && w > .045) :o.thin ? bladeGeo(w, l, bend) : leafGeo(w, l, bend, o.cup ?? .25, o.ls || 4), col, o); }
  // หินก้อนไม่เท่ากัน: กล่องมนที่บิดผิวเล็กน้อย
  stone(w, h, d, col, o = {}) { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * .47), p = g.attributes.position, sd = (o.seed ?? this.n) * 7.31; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = (a) => noise(x * 4.2 / Math.max(w, .2) + sd + a, (y * 3.1 + z * 4.7) / Math.max(d, .2) + a * 1.7) - .5, k = (o.j ?? .16) * .7; p.setXYZ(i, x + f(3) * w * k, y + f(11) * h * k, z + f(23) * d * k); } return this.add(g, col, { m: 'stone', ...o, sh: 'box' }); }
  // ท่อโค้งผ่านจุด
  tube(pts, r, col, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), o.n || pts.length * 5, r * 1.18, o.rs || 8), col, o); }
  bolt(p, col = '#e2e6e6', r = .02, rot) { return this.add(new THREE.SphereGeometry(r * 1.12, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .75, 1), col, { p, r: rot, m: 'metal' }); }
  // แท่งเชื่อมสองจุด
  rod(a, b, r, col, r2 = r) { const A = new V(...a), d = new V(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize())); const f = r < .03 ? 1.3 : 1.16; return this.add(r < .01 ? new THREE.CylinderGeometry(r2 * f, r * f, l, 6) : softCyl(r2 * f, r * f, l + r * .5, r < .02 ? 8 : 12, .9), col, { p: A.addScaledVector(d, .5).toArray(), r: [e.x, e.y, e.z] }); }
  // ท่อนเชื่อมต่อกันเป็นเส้นเดียว ปลายไม่มน
  link(a, b, r, col, r2 = r) { const A = new V(...a), d = new V(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.clone().normalize())); return this.add(new THREE.CylinderGeometry(r2, r, l, 12), col, { p: A.addScaledVector(d, .5).toArray(), r: [e.x, e.y, e.z] }); }
  // แผ่นเหล็กตัดตามเส้นข้าง [z, y] แล้วดึงหนาตามแกน x
  prof(pts, w, col, o = {}) { const s = roundShape(pts, o.rc ?? .04), b = Math.min(w * .42, Math.max(o.bevel ?? .01, .016)), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, w - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -Math.max(.001, w - b * 2) / 2); g.rotateY(-Math.PI / 2); return this.add(g, col, o); }
  each(n, f) { for (let i = 0; i < n; i++) f(this, i, i / n * Math.PI * 2); return this; }
  build() { const g = mergeGeometries(this.list); g.computeBoundingSphere(); this.list = []; return g; }
  mesh(mat = M.solid, cast = true) { const m = new THREE.Mesh(this.build(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}

// รูปหลายเหลี่ยมที่ทุกมุมโค้ง
export function roundShape(pts, R) { const s = new THREE.Shape(), n = pts.length; pts.forEach((b, i) => { const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n], d1 = Math.hypot(a[0] - b[0], a[1] - b[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]), q = Math.min(R, d1 * .42, d2 * .42), p1 = [b[0] + (a[0] - b[0]) / d1 * q, b[1] + (a[1] - b[1]) / d1 * q], p2 = [b[0] + (c[0] - b[0]) / d2 * q, b[1] + (c[1] - b[1]) / d2 * q]; i ? s.lineTo(...p1) : s.moveTo(...p1); s.quadraticCurveTo(b[0], b[1], p2[0], p2[1]); }); s.closePath(); return s; }
// หมอนมน: แกนที่บางสุดเป็นความหนา ผังเป็นสี่เหลี่ยมมุมโค้ง ขอบหมุนเป็นส่วนโค้ง
function pillow(w, h, d, rad = .05) {
  const D = [w, h, d], ax = D.indexOf(Math.min(...D)), T = D[ax], u = (ax + 1) % 3, v = (ax + 2) % 3, U = D[u], W = D[v], mid = Math.min(U, W), big = Math.max(U, W), fine = rad < .004;
  const b = Math.min(T * .48, fine ? T * .3 : Math.max(rad, Math.min(.12, T * .34))), R = Math.min(mid * .5, Math.max(b, fine ? rad : Math.min(.15, mid * .3))), cs = big < .09 ? 1 : R > .09 ? 5 : 3, rs = big < .09 || T < .02 ? 1 : b > .06 ? 4 : 2, P = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= cs; i++) { const a = (a0 + i / cs) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); P.push([sx * (U / 2 - R) + c * (R - b), sy * (W / 2 - R) + s * (R - b), c, s]); }
  const n = P.length, pos = [], nor = [], ix = [], put = (x, y, t, nx, ny, nt) => { const p = [0, 0, 0], q = [0, 0, 0]; p[u] = x; p[v] = y; p[ax] = t; q[u] = nx; q[v] = ny; q[ax] = nt; pos.push(...p); nor.push(...q); };
  const rings = []; for (let i = 0; i <= rs; i++) rings.push([1, Math.PI / 2 * (1 - i / rs)]); for (let i = 0; i <= rs; i++) rings.push([-1, -Math.PI / 2 * i / rs]);
  for (const [sg, f] of rings) for (const [x, y, c, s] of P) { const k = Math.cos(f), m = Math.sin(f); put(x + c * b * k, y + s * b * k, sg * (T / 2 - b) + m * b, c * k, s * k, m); }
  for (let q = 0; q < rings.length - 1; q++) for (let i = 0; i < n; i++) { const a = q * n + i, c = q * n + (i + 1) % n; ix.push(a, a + n, c, c, a + n, c + n); }
  const e = (rings.length - 1) * n; for (let i = 1; i < n - 1; i++) ix.push(0, i, i + 1, e, e + i + 1, e + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
// ทรงกระบอกหรือกรวยขอบกลม
function softCyl(r1, r2, h, seg, k = .42) {
  const b1 = Math.min(h * .46, r1 * k, .09), b2 = Math.min(h * .46, r2 * k, .09), P = [[0, -h / 2]], A = (r, b, y, s) => { const L = []; for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; L.push([r - b + Math.sin(a) * b, y - s * b + s * Math.cos(a) * b]); } return s < 0 ? L : L.reverse(); };
  P.push(...A(r2, b2, -h / 2, -1), ...A(r1, b1, h / 2, 1), [0, h / 2]); return new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg);
}

// ใบไม้โค้ง: โคนที่จุดกำเนิด ยื่นไปทาง +Z แล้วโค้งขึ้น/ลงตาม bend
export function leafGeo(w, l, bend = .5, cup = .25, seg = 4) {
  const p = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = bend * t, hw = w * .5 * Math.sin(Math.PI * Math.pow(t, .75) * .97 + .03) + .004;
    const z = l * t * Math.cos(a * .6), y = l * t * Math.sin(a) ;
    p.push(-hw, y + hw * cup, z, 0, y, z, hw, y + hw * cup, z);
  }
  for (let i = 0; i < seg; i++) { const b = i * 3; for (const k of [0, 1]) { const a = b + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('luv', new THREE.Float32BufferAttribute(Array.from({ length: (seg + 1) * 6 }, (_, i) => i % 2 ? Math.floor(i / 6) / seg : (i % 6) / 2 - 1), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ใบมนอวบ: ปลายกลม กลางใบนูน ปลายโน้มลงนิดๆ
export function roundLeaf(w, l, bend = .5, cup = .25, fine = true, tipD = .16) {
  const R = fine ? 7 : 4, K = fine ? 4 : 2, p = [], uv = [], idx = []; for (let i = 0; i <= R; i++) { const q = i / R, t = fine ? (1 - Math.cos(q * Math.PI)) / 2 * .55 + q * .45 : q, c = .56, e = t < c ? (c - t) / c : (t - c) / (1 - c), hw = w * .5 * Math.max(fine ? .12 : t > .5 ? .46 : .1, Math.pow(Math.max(0, 1 - Math.pow(e, t < c ? 1.9 : 2.3)), t < c ? .75 : .55)), z = l * t * Math.cos(bend * t * .6), y = l * (t * Math.sin(bend * t) - Math.pow(t, 3) * tipD); for (let j = 0; j <= K; j++) { const u = j / K * 2 - 1; p.push(u * hw, y + (1 - Math.cos(u * 1.5)) * hw * cup * 1.1, z - u * u * hw * .12 * t); uv.push(u, t); } }
  for (let i = 0; i < R; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j; idx.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('luv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// ใบแบบประหยัด 4 สามเหลี่ยม ใช้กับพุ่มไม้และหญ้าที่มีเป็นหมื่นใบ
export function bladeGeo(w, l, bend) {
  const g = new THREE.BufferGeometry(), h = w / 2, P = [], U = []; for (const [t, k] of [[0, .5], [.45, 1], [.82, .78], [.97, .34]]) { const a = bend * t, y = l * t * Math.sin(a * .55 + bend * .45), z = l * t * Math.cos(a * .6) * .9; for (const e of [-1, 1]) { P.push(e * h * k, y, z); U.push(e * k, t); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('luv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]); g.computeVertexNormals(); return g;
}

export const rimK = uniform(.3);
export const wind = uniform(1);   // แรงลม ใช้ร่วมกันทั้งโลก
export const snowK = uniform(0);   // หิมะปกคลุม 0..1 ใช้ร่วมกันทั้งพื้นและหญ้า
export const M = {};
export function initMaterials() {
  const dt = attribute('dt', 'vec4'), L3 = dt.xyz, kd = floor(dt.w.add(.04)), edge = fract(dt.w.add(.04)).sub(.04).div(.9).clamp(0, 1);
  const is = (k) => step(abs(kd.sub(KIND[k])), .5), N = mx_noise_float;
  const art = Fn(() => {
    const slow = N(L3.mul(2.3)), mid = N(L3.mul(8)), fine = N(L3.mul(34));
    // ไม้: เสี้ยนยาวตามแผ่น ร่องเข้ม ปมไม้
    const bend = N(vec3(L3.x.mul(3), L3.y.mul(1.2), L3.z.mul(3))).mul(.07), gr = vec3(L3.x.add(bend), L3.y.mul(.055), L3.z.add(bend)), g1 = N(gr.mul(30)), g2 = N(gr.mul(74));
    const wood = float(1).sub(smoothstep(.08, .34, g1).mul(.2)).sub(smoothstep(.16, .4, g2).mul(.13)).add(smoothstep(.1, .4, g1.negate()).mul(.07)).add(slow.mul(.09));
    const stone = float(1).add(slow.mul(.16)).add(mid.mul(.09)).sub(smoothstep(.3, .5, fine).mul(.14)).sub(smoothstep(.035, 0, abs(N(L3.mul(3.4).add(5)))).mul(.1));
    const metal = float(1).add(N(vec3(L3.x.mul(50), L3.y.mul(1.2), L3.z.mul(50))).mul(.05)).add(slow.mul(.08)).sub(smoothstep(.28, .5, mid.add(fine.mul(.3))).mul(.12));
    const straw = float(1).add(N(vec3(L3.x.mul(60), L3.y.mul(3), L3.z.mul(60))).mul(.42)).add(slow.mul(.1));
    const v = L3.y, ax = abs(L3.x), vein = abs(fract(v.mul(5).sub(ax.mul(.9))).sub(.5)), leaf = float(.93).add(smoothstep(.15, .03, ax).mul(.16)).add(smoothstep(.12, .02, vein).mul(smoothstep(.95, .3, ax)).mul(.055)).sub(smoothstep(.3, 0, v).mul(.16)).add(smoothstep(.75, 1, ax).mul(.07));
    const soil = float(1).add(slow.mul(.2)).add(mid.mul(.16)).add(fine.mul(.12));
    const cloth = float(1).add(sin(L3.x.mul(150)).mul(sin(L3.y.mul(150))).mul(smoothstep(9, 4, length(positionView)).mul(.045))).add(slow.mul(.13));
    const bark = float(1).sub(smoothstep(.02, .3, N(vec3(L3.x.mul(16), L3.y.mul(2.6), L3.z.mul(16)))).mul(.34)).add(slow.mul(.14));
    const paint = float(1).add(slow.mul(.07)).add(mid.mul(.035)).sub(smoothstep(.36, .55, mid.add(fine.mul(.45))).mul(.07));
    const base = paint.mul(is('paint')).add(wood.mul(is('wood'))).add(stone.mul(is('stone'))).add(metal.mul(is('metal'))).add(straw.mul(is('straw'))).add(leaf.mul(is('leaf'))).add(soil.mul(is('soil'))).add(cloth.mul(is('cloth'))).add(bark.mul(is('bark')));
    // ขอบสึกเห็นเนื้อสว่าง ไม่สม่ำเสมอเหมือนปาดพู่กัน
    const wornE = edge.mul(smoothstep(-.25, .3, mid)).mul(.26);
    const t = mix(vec3(.93, .85, .83), vec3(1.07, 1.05, .98), smoothstep(-.35, .85, normalWorld.y));
    return t.mul(base.add(wornE));
  });
  const S = (o) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: .78, metalness: 0, ...o });
  // ผิวใช้งานจริง: คราบฝุ่น รอยถลอกเห็นเนื้อเหล็ก ความด้านไม่เท่ากัน
  const n1 = mx_noise_float(positionGeometry.mul(7)), n2 = mx_noise_float(positionGeometry.mul(31)), vc = vertexColor().rgb;
  M.solid = S({}); M.solid2 = S({ side: THREE.DoubleSide }); M.solid.colorNode = art(); M.solid2.colorNode = art();   // three คูณสี vertex ให้เองอยู่แล้ว
  const wear = smoothstep(.34, .5, n2.mul(.62).add(n1.mul(.55)));
  M.paint = S({ roughness: .5, metalness: .12 }); M.paint.colorNode = art(); M.paint.roughnessNode = float(.62).add(wear.mul(.1));
  M.paint2 = S({ roughness: .42, metalness: .1, side: THREE.DoubleSide });
  M.glass = new THREE.MeshStandardNodeMaterial({ color: '#d6f2fa', transparent: true, opacity: .34, roughness: .05, depthWrite: false });
  // เปลวไอพ่น: จางลงตามความสูงของรูปทรง
  M.jet = (hex) => { const m = new THREE.MeshBasicNodeMaterial({ color: C(hex).multiplyScalar(1.3), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.opacityNode = uv().y.pow(1.4).mul(.6); return m; };
  // สีหุ่น: เคลือบเนียนสะอาด ไล่แสงบนล่างนุ่มๆ ไม่มีคราบ
  M.bot = S({ roughness: .4, metalness: .02 }); M.bot.colorNode = mix(vec3(.8, .77, .82), vec3(1.05, 1.04, 1), smoothstep(-.75, .6, normalWorld.y)).mul(float(1).add(N(positionGeometry.mul(60)).mul(.012)));
  M.bot2 = S({ roughness: .4, metalness: .02, side: THREE.DoubleSide }); M.bot2.colorNode = M.bot.colorNode;
  M.paint0 = S({ roughness: .42 });                    // ผิวสะอาด ใช้กับอาหารและดวงตา
  M.lens = new THREE.MeshStandardNodeMaterial({ color: '#0b1417', roughness: .04, metalness: .3 }); M.screen2 = new THREE.MeshStandardNodeMaterial({ color: '#10171a', roughness: .12, side: THREE.DoubleSide });
  M.metal = S({ roughness: .5, metalness: .45 }); M.metal.colorNode = art();
  // ต้นไม้และพืช: โยกตามลม ยิ่งสูงยิ่งแกว่ง
  const sway = (amt, h) => { const ph = positionWorld.x.mul(.7).add(positionWorld.z.mul(.5)); const k = positionGeometry.y.max(0).mul(h).pow(1.4).mul(amt).mul(wind); return positionLocal.add(vec3(sin(time.mul(1.7).add(ph)).mul(k), 0, sin(time.mul(1.3).add(ph.mul(1.4))).mul(k).mul(.6))); };
  // แม่ไก่: ผิวปั้นเรียบ ขนด้านนุ่ม หงอน ปาก ตาเป็นมัน
  M.hen = S({ roughness: .7 }); M.hen.colorNode = mix(vec3(.86, .85, .88), vec3(1.02, 1.01, .99), smoothstep(-.7, .5, normalWorld.y)).mul(float(1).add(N(positionGeometry.mul(26)).mul(.022))); M.hen.roughnessNode = mix(float(.4), float(.74), is('cloth'));
  M.plant = S({ side: THREE.DoubleSide, roughness: .7 }); M.plant.positionNode = sway(.05, 1.2); M.plant.emissiveNode = vertexColor().rgb.mul(.08); {
    // ผิวพืชระยะใกล้: เส้นกลางใบ เส้นแขนงโค้งสลับร่อง ลายด่างบางๆ ผิวผลมีจุดละเอียดและมันกว่าใบ
    const v = L3.y, sx = L3.x, ax = abs(sx), lf = is('leaf'), q = v.mul(7).sub(ax.pow(.8).mul(1.5)), vn = abs(fract(q).sub(.5)), fade = smoothstep(.02, .16, ax).mul(smoothstep(1, .6, ax)).mul(smoothstep(1, .86, v)).mul(smoothstep(0, .1, v));
    const rib = smoothstep(.07, .015, ax).mul(.2).mul(smoothstep(1, .7, v)), side = smoothstep(.1, .02, vn).mul(.15).sub(smoothstep(.12, .42, vn).mul(.07)).mul(fade), mot = N(vec3(sx.mul(5), v.mul(8), L3.z)).mul(.07).add(N(vec3(sx.mul(22), v.mul(30), L3.z)).mul(.035));
    const leafy = rib.add(side).add(mot).mul(lf), skin = N(L3.mul(46)).mul(.05).add(N(L3.mul(11)).mul(.06)).add(smoothstep(.42, .62, N(L3.mul(70))).mul(.1)).mul(is('paint'));
    M.plant.colorNode = mix(vec3(.78, .84, .66), vec3(1.08, 1.05, .92), smoothstep(0, .5, positionGeometry.y)).mul(art()).mul(float(1).add(leafy).add(skin)); M.plant.roughnessNode = mix(float(.62), float(.36), is('paint'));
  }
  M.rot = S({ side: THREE.DoubleSide, roughness: .8 }); M.rot.colorNode = vec3(1.4, .62, .4).mul(art());
  M.tree = S({ side: THREE.DoubleSide, roughness: .85 }); M.tree.positionNode = sway(.05, .35); M.tree.emissiveNode = vertexColor().rgb.mul(.06); M.tree.colorNode = art();
  M.grass = S({ side: THREE.DoubleSide, roughness: .95 }); M.grass.positionNode = sway(.16, 2.2); M.grass.emissiveNode = vertexColor().rgb.mul(.06).add(vec3(.62, .66, .72).mul(snowK.mul(smoothstep(.02, .2, positionGeometry.y))));
  // ขอบเรืองแสงฟ้านุ่มๆ แยกวัตถุออกจากฉากหลัง
  const rim = pow(dot(normalView, positionViewDirection).clamp(0, 1).oneMinus(), 3.2).mul(rimK);
  for (const k of ['solid', 'solid2', 'bot', 'bot2', 'paint', 'paint2', 'paint0', 'metal']) M[k].emissiveNode = vec3(1, .84, .56).mul(rim).mul(vc.mul(.6).add(.4));
  // แสงเด้งจากพื้น (หน้าที่คว่ำและอยู่ใกล้พื้นได้มากสุด) กับแสงอ้อมขอบมืด ทำให้ก้อนดูนุ่มไม่แข็ง
  const ny = normalWorld.y.mul(-.5).add(.5), nl = dot(normalWorld, sunDirW), wrap = nl.add(.55).div(1.55).clamp(0, 1).pow(1.6).sub(nl.clamp(0, 1)).max(0), fill = bounce.mul(ny.mul(ny)).mul(exp(positionWorld.y.max(0).mul(-.8))).add(wrapCol.mul(wrap));
  for (const k of ['solid', 'solid2', 'bot', 'bot2', 'paint', 'paint2', 'paint0', 'metal', 'hen', 'screen', 'tree']) { const m = M[k]; if (!m) continue; m.emissiveNode = (m.emissiveNode || vec3(0)).add(fill.mul(vc)); }
  const up = transformNormalToView(vec3(0, 1, 0)); M.grass.normalNode = up; M.tree.normalNode = normalViewGeometry;   // ไม่กลับด้าน normal ของใบที่หันหลัง พุ่มจึงสว่างนุ่มเท่ากันทั้งก้อน
  M.glow = (hex, k = 1.6) => { const m = new THREE.MeshBasicNodeMaterial({ color: C(hex).multiplyScalar(k) }); m.fog = false; return m; };
  M.screen = S({ roughness: .18 });
}
export const easeOutBack = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDamp = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };
// noise เรียบ ใช้ปั้นพื้นดินและระบายสี
const hash = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); }
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 3) * .15;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// กระสอบปุ๋ย: ถุงสานทรงหมอนอัดแน่น ปากแบนเย็บด้าย ลายพิมพ์แนบไปกับผิวถุง (สูงราว .84 ฐานอยู่ที่ y = 0)
const SK = { H: .84, a: (v) => .275 + .03 * Math.pow(Math.abs(v * 2 - 1), 3) - .035 * Math.pow(Math.max(0, 1 - v / .07), 2), d: (v) => v > .9 ? .011 : (.011 + .215 * Math.pow(Math.sin(Math.PI * Math.min(1, .5 + Math.max(0, v - .3) / 1.2)), .8)) * (v < .3 ? 1 - .16 * Math.pow(1 - v / .3, 2) : 1) - (v < .05 ? .05 * Math.pow(1 - v / .05, 2) : 0), n: 2.7 };
const skin = (x, v, off = 0) => { const a = SK.a(v), u = Math.min(1, Math.abs(x) / a); return SK.d(v) * Math.pow(Math.max(0, 1 - Math.pow(u, SK.n)), 1 / SK.n) + off + Math.max(0, Math.min(1, (v - .6) / .25)) * (v < .9 ? .009 : .002) * Math.sin(x * 46 + v * 5) * (1 - u); };
const skSheet = (v0, v1, off, M = 30, N = 56) => { const P = [], I = []; for (let j = 0; j <= M; j++) { const v = v0 + (v1 - v0) * j / M, a = SK.a(v); for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, c = Math.cos(t), x = Math.sign(c) * Math.pow(Math.abs(c), 2 / SK.n) * a, z = skin(x, v) * (Math.sin(t) < -1e-6 ? -1 : Math.sin(t) < 1e-6 ? 0 : 1); const q = Math.hypot(x, z) || 1; P.push(x + x / q * off, v * SK.H, z + Math.sign(z) * off); } } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((_, i) => i % 3 ? [] : [P[i], P[i + 1]]), 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
const skPrint = (pts, off, sd = 1) => { const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), c = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]), P = [], U = [], I = [], K = 6, n = pts.length; for (let k = 0; k <= K; k++) for (const p of pts) { const x = c[0] + (p[0] - c[0]) * k / K, y = c[1] + (p[1] - c[1]) * k / K; P.push(x * sd, y, sd * skin(x * sd, y / SK.H, off)); U.push(x, y); } for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; I.push(a, a + n, b, a + n, b + n, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(THREE.ShapeUtils.isClockWise(sh.getPoints()) ? I.map((_, i) => I[i - i % 3 + [0, 2, 1][i % 3]]) : I); g.computeVertexNormals(); return g; };
export const fertSack = (k, o = {}) => {
  const s = o.s || 1, T = { p: o.p || [0, 0, 0], r: o.r || [0, 0, 0], s: [s, s, s] }, M = new THREE.Matrix4().compose(new THREE.Vector3(...T.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...T.r)), new THREE.Vector3(s, s, s)), put = (g, c, m = 'cloth', c2) => k.add(g.applyMatrix4(M), c, { m, c2 }), lo = s < .7;
  put(skSheet(0, 1, 0, lo ? 18 : 34, lo ? 28 : 60), '#f3ead2', 'cloth', '#fffaf0'); put(skSheet(.09, .2, .004, lo ? 3 : 6, lo ? 28 : 60), '#4f9d45'); put(skSheet(.225, .25, .004, 2, lo ? 28 : 60), '#f0b23c'); put(skSheet(.7, .76, .004, lo ? 2 : 4, lo ? 28 : 60), '#4f9d45');
  const N = lo ? 18 : 40, arc = (cx, cy, R) => Array.from({ length: N }, (_, i) => [cx + Math.cos(i / N * 6.2832) * R, cy + Math.sin(i / N * 6.2832) * R]), leaf = (e) => { const L = [], l = .125, A = .72; for (let i = 0; i < N; i++) { const t = i < N / 2 ? i / (N / 2) : 2 - i / (N / 2), w = (i < N / 2 ? -1 : 1) * .042 * Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .9), x = t * l; L.push([e * (Math.cos(A) * x - Math.sin(A) * w), .385 + Math.sin(A) * x + Math.cos(A) * w]); } return L; };
  for (const sd of lo ? [1] : [1, -1]) { put(skPrint(arc(0, .41, .132), .004, sd), '#4f9d45'); put(skPrint(arc(0, .41, .118), .006, sd), '#fff6da'); for (const e of [-1, 1]) put(skPrint(leaf(e), .009 + (e > 0) * .003, sd), e > 0 ? '#6cbb4a' : '#4f9d45'); put(skPrint([[-.007, .32], [.007, .32], [.006, .392], [-.006, .392]], .009, sd), '#8a5f38'); }
  // ตะเข็บปากถุง ด้ายแดงกับหางด้าย
  for (let i = 0; i < (lo ? 9 : 17); i++) { const n = lo ? 9 : 17, x = -.275 + .55 * (i + .5) / n; for (const e of [-1, 1]) put(new THREE.CapsuleGeometry(.0065, .55 / n * .5, 2, 6).rotateZ(Math.PI / 2).translate(x, .785, e * .014), '#d9543c'); } put(new THREE.CapsuleGeometry(.0065, .1, 2, 6).rotateZ(.5).translate(.31, .745, .004), '#d9543c');
  return k;
};

// หินแตก: ตัดก้อนด้วยระนาบสุ่มจนเหลือหน้าตัดเรียบ แล้วลบสันบางๆ ให้รับแสงเป็นเส้น
export const chunk = (k, { p = [0, 0, 0], w = .3, h = w * .8, d = w * .9, seed = 1, col = '#9a9f9e', fleck = 5 } = {}) => {
  const r = rng(seed * 977 + 13), V = THREE.Vector3, P = [], poly = (L, i) => { const n = L[i][0], u = new V(Math.abs(n.y) > .9 ? 1 : 0, Math.abs(n.y) > .9 ? 0 : 1, 0).cross(n).normalize(), v = n.clone().cross(u), o = n.clone().multiplyScalar(L[i][1]); let f = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([a, b]) => o.clone().addScaledVector(u, a).addScaledVector(v, b)); for (let j = 0; j < L.length && f.length; j++) { if (j === i) continue; const [m, D] = L[j], g = []; for (let a = 0; a < f.length; a++) { const A = f[a], B = f[(a + 1) % f.length], x = A.dot(m) - D, y = B.dot(m) - D; if (x <= 1e-7) g.push(A); if ((x < -1e-7 && y > 1e-7) || (x > 1e-7 && y < -1e-7)) g.push(A.clone().lerp(B, x / (x - y))); } f = g; } return f; };
  P.push([new V(0, -1, 0), .4]); for (let i = 0; i < 13; i++) { const y = 1 - (i + .5) / 13 * 1.75, a = i * 2.4 + r() * 1.1, q = Math.sqrt(Math.max(0, 1 - y * y)); P.push([new V(Math.sin(a) * q + (r() - .5) * .3, y + (r() - .5) * .3, Math.cos(a) * q + (r() - .5) * .3).normalize(), .4 + r() * .11]); }
  const F = P.map((_, i) => poly(P, i)), E = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const c = F[i].filter((a) => F[j].some((b) => a.distanceToSquared(b) < 1e-8)); if (c.length < 2) continue; const n = P[i][0].clone().add(P[j][0]).normalize(); if (P[i][0].dot(P[j][0]) < .93) E.push([n, c[0].dot(n) - .016, 1]); }
  const L = [...P, ...E], c0 = new THREE.Color(col), S = new V(w, h, d); L.forEach((q, i) => { const f = poly(L, i); if (f.length < 3) return; const pos = [], uv = []; for (const t of f) t.multiply(S); for (let a = 1; a < f.length - 1; a++) for (const t of [f[0], f[a], f[a + 1]]) { pos.push(t.x, t.y, t.z); uv.push(t.x, t.y); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const tone = q[2] ? 1.16 : .9 + r() * .2; k.add(g, '#' + c0.clone().multiplyScalar(tone).getHexString(), { m: 'soil', p });
    if (!q[2] && i && q[0].y > -.3) { const c = f.reduce((a, b) => a.add(b), new V()).divideScalar(f.length), n = q[0].clone().divide(S).normalize(); for (let z = 0; z < fleck; z++) { const t = c.clone().lerp(f[Math.floor(r() * f.length)], r() * .75), R = w * (.012 + r() * .02), b = new THREE.CircleGeometry(R, 5); b.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), n)); t.addScaledVector(n, .0015); k.add(b, ['#5d6364', '#d9dbd2', '#6f7576', '#c2ab8c'][z % 4], { m: 'soil', p: [p[0] + t.x, p[1] + t.y, p[2] + t.z] }); } } }); return k;
};
