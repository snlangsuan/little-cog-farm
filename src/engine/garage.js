// ฉากอู่: ห้องช่างแยกจากโลกหลัก มีแท่นหมุนโชว์เครื่องที่กำลังแต่ง
import { THREE, release, Kit, M, C, damp, rng } from './kit.js';
import { pass, uniform, smoothstep, length, screenUV, vec2, saturation, positionLocal } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { makeDevice } from './view.js';
import { DEVICES } from '../data/blocks.js';
const PI = Math.PI;
const CAM = { bot: [0, .72, 4.7], drone: [0, .95, 3.6], sprinkler: [0, 1.35, 6.6], kitchen: [0, 1.15, 6.6], coop: [0, 1.15, 6.6] };
const FOCUS = { hull: [.6, 3.7, .85], core: [.58, 2.6, .2], head: [.92, 3.1, .4], chassis: [.42, 3.7, .75], tool: [.45, 3, .7], pack: [.6, 3.2, 2.6], top: [1.08, 3.1, .5], decal: [.74, 3.9, .95], paint: [.64, 4.2, .6], light: [.92, 3.3, .3] };
import { lampK } from './light.js';
export class GarageStage {
  constructor(gfx) { this.gfx = gfx; this.on = false; this.yaw = this.tyaw = .6; this.y = this.ty = .9; this.d = this.td = 4; this.sh = this.tsh = 0; }
  build() {
    const s = this.scene = new THREE.Scene(); s.background = C('#d8e2de'); s.fog = new THREE.Fog('#d8e2de', 9, 22); s.environment = this.gfx.envDay; s.environmentIntensity = .45; this.cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    const key = new THREE.DirectionalLight('#ffe6c4', 2.8); key.position.set(2.6, 5.2, 3.2); key.target.position.set(0, .7, 0); key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .5, far: 16 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02;
    const rim = new THREE.SpotLight('#b8ccd4', 46, 16, .7, .7, 1.8); rim.position.set(-3.6, 3.6, -3.4); rim.target.position.set(0, .8, 0); const fill = new THREE.PointLight('#ffc27a', 9, 11, 1.6); fill.position.set(-3, 2.2, 3); s.add(key, key.target, rim, rim.target, fill, new THREE.HemisphereLight('#f0f6ff', '#d8c0a0', 1.15));
    const k = new Kit(), r = rng(12); for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) k.box(1.385, .06, 1.385, ['#dccfb8', '#d4c6ae', '#e2d6c0'][(r() * 3) | 0], { p: [x * 1.4 + .7, -.03, z * 1.4 + .7], rad: .008 });
    for (let i = 0; i < 24; i++) k.box(.56, 4.4, .06, i % 2 ? '#eae2d0' : '#e2d9c5', { p: [-6.6 + i * .575, 2.2, -4.6], rad: .01 }); k.box(14, .16, .12, '#b99a76', { p: [0, 2.9, -4.5] }).box(14, .3, .14, '#77848e', { p: [0, .15, -4.5] });
    // ชั้นวางของ โต๊ะช่าง แผงเครื่องมือ
    k.box(3.4, .09, .8, '#cfae86', { p: [-3.6, .92, -4], rad: .012 }); for (const x of [-5.1, -2.1]) k.box(.1, .9, .7, '#77848e', { p: [x, .45, -4] }); k.box(3, 1.3, .05, '#9fbab4', { p: [-3.6, 1.95, -4.52], rad: .01 }); for (let i = 0; i < 9; i++) { const x = -4.85 + i * .31, l = .35 + (i % 4) * .12; k.rod([x, 2.4, -4.46], [x, 2.4 - l, -4.46], .022, '#9aa3a6').ball(.05, i % 2 ? '#d98a72' : '#9aa3a6', { p: [x, 2.4 - l, -4.46], s: [1, 1, .5], seg: 10 }); } k.box(.5, .26, .3, '#d98a72', { p: [-4.6, 1.1, -3.95], rad: .02 }).box(.3, .18, .24, '#93a0aa', { p: [-2.8, 1.06, -3.9], rad: .02 }).cyl(.09, .09, .22, '#eeb04e', { p: [-3.4, 1.08, -3.95] }).cyl(.07, .07, .18, '#5f84b0', { p: [-3.15, 1.06, -4.05] });
    for (let y = 0; y < 3; y++) { k.box(2.4, .05, .6, '#93a0aa', { p: [3.8, .5 + y * .85, -4.1], rad: .006 }); for (let i = 0; i < 4; i++) { const h = .22 + r() * .28; k.box(.32 + r() * .14, h, .36, ['#cfae86', '#95a866', '#9fbab4', '#d98a72', '#c4a27a'][(r() * 5) | 0], { p: [2.95 + i * .56, .53 + y * .85 + h / 2, -4.1], rad: .012 }); } } for (const x of [2.6, 5]) for (const z of [-4.35, -3.85]) k.box(.05, 2.5, .05, '#77848e', { p: [x, 1.25, z] });
    for (const [x, z, a] of [[-4.8, -2, .3], [-4.9, -1.2, 1]]) { for (let i = 0; i < 3 - (a > .9); i++) k.tor(.34, .13, '#5d6872', { p: [x, .13 + i * .25, z], r: [PI / 2, 0, 0], seg: 28 }); } k.cyl(.3, .3, .85, '#84aebc', { p: [4.7, .43, -1.8], seg: 24 }); for (const y of [.15, .43, .72]) k.tor(.305, .014, '#77848e', { p: [4.7, y, -1.8], r: [PI / 2, 0, 0], seg: 26 });
    k.rod([-2.4, 4.3, -1], [2.4, 4.3, -1], .05, '#77848e'); s.add(k.mesh(M.solid));
    for (const x of [-1.4, 1.4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, .12), M.glow('#fff0d4', 1.6)); l.position.set(x, 4.15, -1); s.add(l); }
    const ao = new THREE.Mesh(new THREE.CircleGeometry(1.9, 48).rotateX(-PI / 2), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#5a4a3a' })); ao.material.opacityNode = smoothstep(1.9, .7, length(positionLocal.xz)).mul(.4); ao.position.y = .004; s.add(ao);
    this.disc = new THREE.Group(); this.disc.add(new Kit().cyl(1.02, 1.08, .1, '#93a0aa', { p: [0, .05, 0], seg: 48 }).cyl(.95, .95, .02, '#b4c0c6', { p: [0, .105, 0], seg: 48 }).tor(1, .012, '#f0bc50', { p: [0, .104, 0], r: [PI / 2, 0, 0], seg: 64 }).each(12, (q, i, a) => q.box(.03, .006, .16, '#93a0aa', { p: [Math.sin(a) * .8, .117, Math.cos(a) * .8], r: [0, a, 0], rad: .002 })).mesh(M.metal)); s.add(this.disc);
    this.pipe = new THREE.RenderPipeline(this.gfx.r); const c = pass(s, this.cam).getTextureNode('output'); let o = c; if (this.gfx.q.bloom) o = o.add(bloom(c, .3, .5, .95)); this.pipe.outputNode = saturation(o, 1).mul(smoothstep(.4, 1, length(screenUV.sub(.5).mul(vec2(1, .9)))).mul(.35).oneMinus());
  }
  idle = { x: 0, y: 0, dir: 2, bag: {}, gen: null, act: null, msgT: 0 };
  // วางโมเดลอะไรก็ได้บนแท่น ปรับขนาดให้พอดีแท่นเอง
  openModel(m) {
    if (!this.scene) this.build(); const fresh = !this.on; this.on = true; if (this.m) { this.disc.remove(this.m.g); release(this.m.g); } const w = new THREE.Group(); w.add(m.g); m.g.updateMatrixWorld(true); const b = new THREE.Box3(), t = new THREE.Box3(); m.g.traverseVisible((o) => { if (!o.geometry) return; if (o.isInstancedMesh) { o.computeBoundingBox(); t.copy(o.boundingBox); } else { o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox); } if (!t.isEmpty()) b.union(t.applyMatrix4(o.matrixWorld)); });
    const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), k = Math.min(1.9 / Math.max(z.x, z.z, .01), 1.75 / Math.max(z.y, .01)); w.scale.setScalar(k); m.g.position.x -= c.x; m.g.position.z -= c.z; m.g.position.y -= b.min.y;
    this.id = null; this.m = { g: w, tick: (dt, rt) => m.tick?.(dt, rt) }; w.position.y = .115; this.disc.add(w); this.pop = 0; this.y = this.ty = .12 + z.y * k * .5; this.td = 4.3; if (fresh) { this.d = 6; this.yaw = .1; this.tyaw = .6; }
  }
  open(id, fit) { if (!this.scene) this.build(); this.on = true; this.show(id, fit); const c = CAM[DEVICES[id].type]; this.y = this.ty = c[1]; this.d = c[2] * 1.5; this.td = c[2]; this.yaw = .1; this.tyaw = .6; }
  close() { this.on = false; }
  show(id, fit, pop) { if (this.m) { this.disc.remove(this.m.g); release(this.m.g); } this.id = id; this.m = makeDevice(id, fit); this.m.g.position.set(0, .115, 0); this.disc.add(this.m.g); this.pop = pop ? 0 : 1; }
  look(slot) { const c = CAM[DEVICES[this.id].type], up = this.m.lift || 0, f = slot && DEVICES[this.id].type === 'bot' ? FOCUS[slot] : null; this.ty = (f ? f[0] + .1 : c[1]) + up * (slot === 'chassis' ? .5 : 1); this.td = f ? f[1] : c[2]; if (f) { const n = Math.round((this.tyaw - f[2]) / (PI * 2)); this.tyaw = f[2] + n * PI * 2; } }
  drag(dx) { this.tyaw -= dx * .009; }
  zoom(k) { const c = this.id ? CAM[DEVICES[this.id].type] : [0, 0, 4.6]; this.td = Math.max(1.5, Math.min(c[2] * 1.5, this.td * k)); }
  tick(dt) {
    this.yaw = damp(this.yaw, this.tyaw, 6, dt); this.y = damp(this.y, this.ty, 5, dt); this.d = damp(this.d, this.td, 5, dt); this.sh = damp(this.sh, this.tsh, 7, dt); if (this.pop < 1) this.pop = Math.min(1, this.pop + dt * 4);
    const g = this.gfx, c = this.cam, A = g.w / g.h, d = this.d * Math.max(1, 1.2 / A); this.m.g.position.y = this.id && this.m.pad !== undefined && DEVICES[this.id].type === 'drone' ? this.m.g.position.y : .115 + Math.sin(this.pop * PI) * .03; c.aspect = A; c.updateProjectionMatrix(); c.position.set(Math.sin(this.yaw) * d, this.y + d * .2, Math.cos(this.yaw) * d); c.lookAt(0, this.y, 0); c.setViewOffset(g.w, g.h, this.sh, this.shy || 0, g.w, g.h);
    this.m.tick(dt, this.rt ||= { x: 0, y: 0, dir: 2, bag: {}, gen: null, act: null, msgT: 0 }, { stage: true, camYaw: 0, night: 1 }); lampK.value = 0; this.pipe.render(); lampK.value = 1;
  }
}
