// อนุภาค ฝน หิ่งห้อย ผีเสื้อ
import { THREE, C, M, clamp, Kit } from './kit.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export class Fx {
  constructor(gfx) {
    this.gfx = gfx; this.N = 700; this.ps = []; const S = gfx.scene;
    const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicNodeMaterial(), n); m.frustumCulled = false; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1)); S.add(m); return m; };
    this.ball = mk(new THREE.SphereGeometry(1, 8, 6), this.N);
    const st = new THREE.OctahedronGeometry(1, 0); this.star = mk(st, 300);
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(.016, .7, .016), new THREE.MeshBasicNodeMaterial({ color: '#d8ecff', transparent: true, opacity: .42, depthWrite: false }), 900); this.rain.frustumCulled = false; this.rain.count = 0; S.add(this.rain); this.rd = Array.from({ length: 900 }, () => [Math.random() * 44 - 22, Math.random() * 12, Math.random() * 44 - 22, 15 + Math.random() * 6]);
    // เกล็ดหิมะ: ตกช้า ลอยส่ายตามลม
    this.snow = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicNodeMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthWrite: false }), 1100); this.snow.frustumCulled = false; this.snow.count = 0; S.add(this.snow); this.sd = Array.from({ length: 1100 }, () => [Math.random() * 28 - 14, Math.random() * 8, Math.random() * 28 - 14, .9 + Math.random() * .9, Math.random() * 7]);
    this.flies = new THREE.InstancedMesh(new THREE.SphereGeometry(.035, 8, 6), M.glow('#d8ff7a', 2.4), 46); this.flies.frustumCulled = false; S.add(this.flies); this.fd = Array.from({ length: 46 }, () => [Math.random() * 30 - 8, .5 + Math.random() * 1.6, Math.random() * 24 - 19, Math.random() * 9]);
    this.bugs = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(), col = ['#ffb02e', '#ffffff', '#7ac0ff'][i % 3], mat = new THREE.MeshStandardNodeMaterial({ color: col, side: THREE.DoubleSide, emissive: col, emissiveIntensity: .25 }); const w = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.09, 10), mat); m.geometry = m.geometry.clone().translate(.085 * s, .02, 0); m.rotation.x = -Math.PI / 2; const h = new THREE.Group(); h.add(m); g.add(h); return h; }); S.add(g); this.bugs.push({ g, w, a: Math.random() * 9, cx: Math.random() * 12 - 2, cz: Math.random() * -10 + 2 }); }
    this.t = 0;
  }
  p(o) { if (!document.hidden && this.ps.length < 950) this.ps.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: -6, s: .05, l: .6, t: 0, c: '#fff', k: 0, d: 0, ...o }); }
  burst(x, y, z, n, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (o.v || 1) * (.4 + Math.random() * .8); this.p({ x: x + Math.cos(a) * (o.r || .1), y, z: z + Math.sin(a) * (o.r || .1), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up ?? 1.6) * (.5 + Math.random() * .8), s: (o.s || .05) * (.6 + Math.random() * .8), l: (o.l || .6) * (.7 + Math.random() * .6), g: o.g ?? -6, k: o.k || 0, c: Array.isArray(o.c) ? o.c[(Math.random() * o.c.length) | 0] : o.c || '#fff', d: o.d || 0 }); } }
  dust(x, z) { this.burst(x, .15, z, 9, { c: ['#a5713f', '#c08a55', '#8a5a34'], s: .055, v: 1.1, up: 1.9 }); }
  splash(x, z) { this.burst(x, .7, z, 14, { c: ['#8fdcff', '#4fb4ea', '#d8f4ff'], s: .035, v: .8, up: .6, g: -8 }); }
  seeds(x, z) { this.burst(x, .6, z, 6, { c: ['#f3e2a8', '#d9b45a'], s: .03, v: .4, up: .2 }); }
  sparkle(x, y, z, n = 10, c = ['#fff3a0', '#ffd23e', '#ffffff']) { this.burst(x, y, z, n, { c, s: .055, v: .9, up: 1.5, g: -1.5, l: .8, k: 1 }); }
  fireworks(x, y, z) { const c = [['#ff6a7a', '#ffd0d4'], ['#ffd23e', '#fff0b0'], ['#5fd0ff', '#d8f4ff'], ['#9aff8a', '#e8ffd8'], ['#d09aff', '#f0e0ff']][(Math.random() * 5) | 0]; for (let i = 0; i < 70; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = 3.6 + Math.random() * .7; this.p({ x, y, z, vx: Math.cos(a) * r * v, vy: u * v, vz: Math.sin(a) * r * v, g: -1.8, l: 1.5 + Math.random() * .6, s: .11, c: c[i % 2], k: 1, d: 1.2 }); } }
  // สายน้ำจากหอพ่นไปยังช่องสุ่มในโซน
  jet(from, to) { const T = .75 + Math.random() * .2, g = -9; this.p({ x: from[0], y: from[1], z: from[2], vx: (to[0] - from[0]) / T, vz: (to[2] - from[2]) / T, vy: (to[1] - from[1] - .5 * g * T * T) / T, g, l: T, s: .05 + Math.random() * .03, c: Math.random() < .5 ? '#7fd4ff' : '#d0f1ff' }); }
  tick(dt, sim, night, cam) {
    this.t += dt; let nb = 0, ns = 0; const c = new THREE.Color();
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i]; p.t += dt; if (p.t >= p.l) { this.ps[i] = this.ps.at(-1); this.ps.pop(); continue; }
      p.vy += p.g * dt; const dr = Math.exp(-p.d * dt); p.vx *= dr; p.vz *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g < -4 && p.y < .06) { p.y = .06; p.vy *= -.25; p.vx *= .6; p.vz *= .6; }
      const f = p.t / p.l, s = p.s * (p.k === 2 ? (1 + f * 1.8) * (1 - f * f * f) : 1 - f * f), im = p.k === 1 ? this.star : this.ball, j = p.k === 1 ? ns++ : nb++; if (p.k === 1 && j >= 300) { ns--; continue; } if (p.k !== 1 && j >= this.N) { nb--; continue; }
      im.setMatrixAt(j, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.t * 5, 0)), p.k === 1 ? _s.set(s * .55, s * 1.4, s * .55) : _s.set(s, s, s))); c.set(p.c); if (p.k === 1) c.multiplyScalar(1.5); else c.multiplyScalar(.95 - night * .5); im.setColorAt(j, c);
    }
    this.ball.count = nb; this.star.count = ns; for (const m of [this.ball, this.star]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    const rk = this.gfx.rainK || 0, n = Math.floor(900 * rk); this.rain.count = n; if (n) { _q.setFromEuler(_e.set(0, 0, .1)); for (let i = 0; i < n; i++) { const d = this.rd[i]; d[1] -= d[3] * dt; if (d[1] < 0) { d[1] += 12; if (Math.random() < .3) this.burst(cam.x + d[0], .12, cam.z + d[2], 2, { c: '#d8ecff', s: .02, v: .5, up: 1 }); } this.rain.setMatrixAt(i, _m.compose(_p.set(cam.x + d[0] + d[1] * .1, d[1], cam.z + d[2]), _q, _p.distanceToSquared(this.gfx.cam.position) < 30 ? _s.set(0, 0, 0) : _s.set(1, 1, 1))); } this.rain.instanceMatrix.needsUpdate = true; }
    { const sk = this.gfx.snowK || 0, n = Math.floor(1100 * sk); this.snow.count = n; if (n) { for (let i = 0; i < n; i++) { const d = this.sd[i]; d[1] -= d[3] * dt; if (d[1] < 0) d[1] += 8; const sx = Math.sin(this.t * .7 + d[4]) * .6, sc = .7 + (d[4] % 1) * .7; this.snow.setMatrixAt(i, _m.compose(_p.set(cam.x + d[0] + sx, d[1], cam.z + d[2] + Math.cos(this.t * .5 + d[4]) * .4), _q.identity(), _p.distanceToSquared(this.gfx.cam.position) < 30 ? _s.set(0, 0, 0) : _s.set(sc, sc, sc))); } this.snow.instanceMatrix.needsUpdate = true; } }
    const fk = night * (1 - rk) * (1 - (this.gfx.snowK || 0)); this.flies.visible = fk > .05; if (this.flies.visible) { this.fd.forEach((d, i) => { const b = Math.max(0, Math.sin(this.t * 1.4 + d[3] * 3)) * fk; this.flies.setMatrixAt(i, _m.compose(_p.set(d[0] + Math.sin(this.t * .4 + d[3]) * 1.2, d[1] + Math.sin(this.t * .9 + d[3]) * .3, d[2] + Math.cos(this.t * .33 + d[3]) * 1.2), _q.identity(), _s.set(b, b, b))); }); this.flies.instanceMatrix.needsUpdate = true; }
    for (const b of this.bugs) { b.a += dt; b.g.visible = night < .4 && rk < .3 && (this.gfx.snowK || 0) < .3; const x = b.cx + Math.sin(b.a * .31) * 4 + Math.sin(b.a * 1.3) * .5, z = b.cz + Math.cos(b.a * .27) * 4, y = 1.1 + Math.sin(b.a * 1.9) * .35; b.g.rotation.y = Math.atan2(x - b.g.position.x, z - b.g.position.z); b.g.position.set(x, y, z); b.w[0].rotation.z = -Math.abs(Math.sin(b.a * 13)) * 1.1; b.w[1].rotation.z = Math.abs(Math.sin(b.a * 13)) * 1.1; }
  }
}
