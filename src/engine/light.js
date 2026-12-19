// แสงนุ่ม: สภาพแวดล้อมที่ผิวสะท้อนได้ เงาสองระดับขอบเบลอ และแสงเด้งจากพื้นหญ้า
import * as THREE from 'three/webgpu';
const C = (h) => new THREE.Color(h);
import { Fn, vec2, vec3, vec4, float, uniform, texture, positionWorld, positionLocal, normalize, smoothstep, mix, max, cross, length, If, reference, renderGroup, uniformArray, Loop, int, normalWorld, diffuseColor, dot, uv, shadow as shadowNode } from 'three/tsl';

// ---------------------------------------------------------------- ค่าแสงที่วัสดุทุกชิ้นใช้ร่วมกัน
export const bounce = uniform(C('#000000'));   // สีแสงที่เด้งขึ้นจากพื้น
export const wrapCol = uniform(C('#000000'));  // แสงอ้อมขอบมืด ทำให้รอยต่อสว่างมืดนุ่ม
export const sunDirW = uniform(new THREE.Vector3(0, 1, 0));

// ---------------------------------------------------------------- โคมไฟ: แสงดวงเล็กรวมในสูตรเดียว วัสดุทุกชิ้นได้รับแสงเหมือนกันโดยไม่ต้องเพิ่มดวงไฟจริง
const NL = 24, V4 = () => Array.from({ length: NL }, () => new THREE.Vector4()), lp = uniformArray(V4(), 'vec4'), lc = uniformArray(V4(), 'vec4'), ld = uniformArray(V4(), 'vec4'), ln = uniform(0, 'int');
export const lampK = uniform(1);
const lampFill = Fn(() => { const s = vec3(0).toVar(), N = normalWorld; Loop(ln, ({ i }) => { const p = lp.element(i), v = p.xyz.sub(positionWorld), d2 = dot(v, v), r2 = p.w.mul(p.w); If(d2.lessThan(r2), () => { const d = d2.sqrt().max(.001), L = v.div(d), w = d2.div(r2).oneMinus(), dr = ld.element(i), cone = smoothstep(dr.w, dr.w.mul(.45).add(.55), dot(L.negate(), dr.xyz)), face = dot(N, L).add(.35).div(1.35).clamp(0, 1); s.addAssign(lc.element(i).xyz.mul(w.mul(w)).mul(face).mul(cone).div(d2.mul(.55).add(.55))); }); }); return s.mul(lampK); });
{ const P = THREE.MeshStandardNodeMaterial.prototype, base = THREE.NodeMaterial.prototype.setupLighting; P.setupLighting = function (b) { return vec3(base.call(this, b)).add(diffuseColor.rgb.mul(lampFill())); }; }
const _lc = new THREE.Color();
// L = [{ x, y, z, r รัศมี, k ความแรง, c สี, dx, dy, dz, cone }] เลือกดวงที่ใกล้จุดมองที่สุด
export function setLamps(L, x, z) { if (L.length > NL) L = L.map((l) => [(l.x - x) ** 2 + (l.z - z) ** 2, l]).sort((a, b) => a[0] - b[0]).slice(0, NL).map((q) => q[1]); L.forEach((l, i) => { _lc.set(l.c || '#ffc27a').multiplyScalar(l.k); lp.array[i].set(l.x, l.y, l.z, l.r); lc.array[i].set(_lc.r, _lc.g, _lc.b, 0); l.cone == null ? ld.array[i].set(0, -1, 0, -3) : ld.array[i].set(l.dx, l.dy, l.dz, l.cone); }); ln.value = L.length; }

// วงแสงฟุ้งรอบหลอดไฟ หันเข้าหากล้องเสมอ
const _hm = new THREE.Matrix4(), _hs = new THREE.Vector3(), _hp = new THREE.Vector3();
export class Halo {
  constructor(scene) { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), r = length(uv().sub(.5)).mul(2).clamp(0, 1), f = r.oneMinus(); m.opacityNode = f.pow(3).mul(.5).add(f.pow(9).mul(.5)); this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, 64); this.im.frustumCulled = false; this.im.count = 0; this.im.setColorAt(0, _lc.set('#fff')); this.im.renderOrder = 5; scene.add(this.im); }
  tick(L, n, cam) { let i = 0; const fw = this._f ||= new THREE.Vector3(); for (const l of L) { if (!l.h || i >= 64) continue; _hp.set(l.x, l.y, l.z); fw.copy(cam.position).sub(_hp).normalize(); _hp.addScaledVector(fw, .12); this.im.setMatrixAt(i, _hm.compose(_hp, cam.quaternion, _hs.setScalar(l.h))); this.im.setColorAt(i++, _lc.set(l.c).multiplyScalar(n * .95)); } this.im.count = i; this.im.visible = i > 0; if (i) { this.im.instanceMatrix.needsUpdate = true; this.im.instanceColor.needsUpdate = true; } }
}

// ---------------------------------------------------------------- เงา: จานสุ่มคงที่ ไม่มีเม็ดรบกวนเวลากล้องขยับ
const DISK = Array.from({ length: 16 }, (_, i) => { const r = Math.sqrt((i + .5) / 16), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r]; });
const softFilter = (n) => Fn(({ depthTexture, shadowCoord, shadow }) => {
  const px = reference('radius', 'float', shadow).setGroup(renderGroup).div(reference('mapSize', 'vec2', shadow).setGroup(renderGroup)), step = DISK.length / n; let s = float(0);
  for (let i = 0; i < DISK.length; i += step) s = s.add(texture(depthTexture, shadowCoord.xy.add(vec2(...DISK[i | 0]).mul(px))).compare(shadowCoord.z));
  return s.div(n);
});
class Sub extends THREE.Object3D { constructor() { super(); this.target = new THREE.Object3D(); } }
// แผ่นเงาสองใบ: ใบใกล้ตามจุดที่กล้องมอง ละเอียดตามระยะซูม ใบไกลคลุมทั้งดาว แล้วไล่ผสมกันตรงขอบ
export class TwoShadow extends THREE.ShadowBaseNode {
  constructor(light, size, far = 34, every = 3) { super(light); this.size = size; this.far = far; this.every = every; this.R = 12; this.cx = this.cz = 0; this.n = 0; this.subs = null; this.uc = uniform(new THREE.Vector3()); this.ud = uniform(new THREE.Vector3(0, 1, 0)); this.ur = uniform(12); }
  updateBefore() {}
  init() {
    const mk = (R, size, radius, taps) => { const l = new Sub(), s = this.light.shadow.clone(); l.castShadow = true; s.mapSize.set(size, size); s.radius = radius; s.filterNode = softFilter(taps); Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 110 }); s.camera.updateProjectionMatrix(); l.shadow = s; this.light.parent.add(l.target, l); return { l, s, R, node: shadowNode(l, s) }; };
    this.subs = [mk(this.R, this.size, 3, 16), mk(this.far, this.size, 1.5, 8)]; this.subs[0].s.bias = -.0006; this.subs[0].s.normalBias = .035; this.subs[1].s.autoUpdate = false; this.subs[1].s.needsUpdate = true;
  }
  setup(builder) {
    if (!this.subs) this.init(); const [a, b] = this.subs;
    return Fn((bd) => { this.setupShadowPosition(bd); const p = positionWorld.sub(this.uc), off = length(cross(p, this.ud)), k = smoothstep(this.ur.mul(.82), this.ur.mul(.97), off), out = vec4(1).toVar(); If(k.lessThan(1), () => { out.assign(vec4(vec3(a.node), 1)); }); If(k.greaterThan(0), () => { out.assign(mix(out, vec4(vec3(b.node), 1), k)); }); return out; })();
  }
  // เรียกทุกเฟรม: d ทิศดวงอาทิตย์, R ครึ่งความกว้างแผ่นใกล้
  place(x, y, z, R, d) {
    this.ud.value.copy(d); if (!this.subs) { this.R = R; return; } const [a, b] = this.subs, q = Math.max(5, Math.round(R * 2) / 2);
    if (a.R !== q) { a.R = q; Object.assign(a.s.camera, { left: -q, right: q, top: q, bottom: -q }); a.s.camera.updateProjectionMatrix(); } a.s.radius = Math.min(5, .035 * this.size / (q * 2) + 1.1); this.ur.value = q;
    // ขยับทีละจุดของแผ่นเงาในระนาบที่แสงมอง ขอบเงาจึงไม่สั่นตอนเลื่อนกล้อง
    const U = this._u ||= new THREE.Vector3(), V = this._v ||= new THREE.Vector3(), P = this._p ||= new THREE.Vector3(), up = this._up ||= new THREE.Vector3(0, 1, 0); U.crossVectors(up, d).normalize(); V.crossVectors(d, U);
    const snap = (o, X, Y, Z, t) => { P.set(X, Y, Z); const u = Math.round(P.dot(U) / t) * t, v = Math.round(P.dot(V) / t) * t, w = P.dot(d); P.copy(U).multiplyScalar(u).addScaledVector(V, v).addScaledVector(d, w); o.l.target.position.copy(P); o.l.position.copy(P).addScaledVector(d, 50); o.l.updateMatrixWorld(); o.l.target.updateMatrixWorld(); };
    snap(a, x, y, z, q * 2 / this.size * 4); this.uc.value.copy(P); if (this.n++ % this.every === 0) { snap(b, 2, 0, -3, b.R * 2 / this.size * 4); b.s.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- ท้องฟ้ากับพื้นย่อส่วน ใช้เป็นแสงสะท้อนบนผิววัสดุ
export class Env {
  constructor(r) {
    this.gen = new THREE.PMREMGenerator(r); this.u = { top: uniform(C('#48e')), hor: uniform(C('#cef')), gnd: uniform(C('#8b5')), sun: uniform(C('#fff')), dir: uniform(new THREE.Vector3(0, 1, 0)) }; const u = this.u, d = normalize(positionLocal), up = smoothstep(-.06, .5, d.y);
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false }); let c = mix(mix(u.hor, u.top, up.pow(.7)), u.gnd, smoothstep(.02, -.16, d.y)); const s = max(d.dot(u.dir), 0); c = c.add(u.sun.mul(s.pow(10).mul(.55))); m.colorNode = c;
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m)); this.t = 0; this.rt = null;
  }
  set(top, hor, gnd, sun, dir) { const u = this.u; u.top.value.copy(top); u.hor.value.copy(hor); u.gnd.value.copy(gnd); u.sun.value.copy(sun); u.dir.value.copy(dir); }
  bake(rt) { return this.gen.fromScene(this.scene, 0, .1, 30, { size: 64, renderTarget: rt || null }); }
  // อบใหม่เป็นระยะ แสงของวันเปลี่ยนช้า ไม่ต้องทำทุกเฟรม
  tick(dt, every = .5) { this.t -= dt; if (this.t > 0 && this.rt) return this.rt; this.t = every; return this.rt = this.bake(this.rt); }
}
