import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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
    // มนตามชิ้นจริง: พื้นกระเบื้องและแผ่นผนังขอบคมลบมุมนิดเดียว ไม้โต๊ะลบมุมพอจับได้ กล่องกระดาษเหลี่ยม กล่องเครื่องมือมนกว่า
    const k = new Kit(), r = rng(12), bev = (w, h, d, col, rad, o = {}) => k.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(rad, Math.min(w, h, d) * .45)), col, o);
    bev(14, .04, 14, '#a89a84', .002, { p: [0, -.04, 0] }); for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) bev(1.39, .06, 1.39, ['#dccfb8', '#d4c6ae', '#e2d6c0'][(r() * 3) | 0], .006, { p: [x * 1.4 + .7, -.03, z * 1.4 + .7] });
    bev(14, 4.4, .04, '#c8bea8', .002, { p: [0, 2.2, -4.64] }); for (let i = 0; i < 24; i++) bev(.565, 4.4, .06, i % 2 ? '#eae2d0' : '#e2d9c5', .006, { p: [-6.6 + i * .575, 2.2, -4.6] }); bev(14, .16, .12, '#b99a76', .015, { p: [0, 2.9, -4.5] }); bev(14, .3, .14, '#77848e', .01, { p: [0, .15, -4.5] });
    // ชั้นวางของ โต๊ะช่าง แผงเครื่องมือ
    bev(3.4, .09, .8, '#cfae86', .02, { p: [-3.6, .92, -4] }); for (const x of [-5.1, -2.1]) bev(.1, .9, .7, '#77848e', .012, { p: [x, .45, -4] }); bev(3, 1.3, .05, '#9fbab4', .012, { p: [-3.6, 1.95, -4.52] }); // แผงรูแขวนเครื่องมือ: รูเรียงตาราง ตะขอยื่นจากแผง เครื่องมือแขวนแนบแผง
    { const Z = -4.49, ST = '#b4bcc0', DK = '#5d6872'; for (let x = -4.98; x < -2.2; x += .12) for (let y = 1.4; y < 2.56; y += .12) k.cyl(.012, .012, .004, '#6f8a84', { p: [x, y, Z + .001], r: [PI / 2, 0, 0], seg: 6 });
      const hook = (x, y) => k.rod([x, y, Z], [x, y, Z + .07], .008, DK).rod([x, y, Z + .07], [x, y + .03, Z + .08], .008, DK);
      // ค้อน
      hook(-4.72, 2.42); k.cyl(.035, .03, .68, '#c08a50', { p: [-4.72, 2.07, Z + .06], seg: 10, c2: '#d8a868' }); k.box(.3, .085, .08, ST, { p: [-4.72, 2.42, Z + .06], rad: .01 }); k.box(.08, .06, .065, ST, { p: [-4.87, 2.43, Z + .06], r: [0, 0, .5], rad: .008 });
      // ประแจปากตาย 3 ขนาด
      [[-4.38, .62, .05], [-4.18, .54, .045], [-4.0, .46, .04]].forEach(([x, l, w]) => { hook(x, 2.45); const y1 = 2.42 - .05, y0 = y1 - l; k.box(w, l, .016, ST, { p: [x, (y0 + y1) / 2, Z + .045], rad: .005 }); k.tor(w * 1.1, w * .42, ST, { p: [x, y1, Z + .045], seg: 16 }); k.tor(w * 1.2, w * .42, ST, { p: [x, y0, Z + .045], seg: 16, arc: 4.4, r: [0, 0, -2.2] }); });
      // ไขควง 4 ด้าม
      k.box(.6, .02, .07, DK, { p: [-3.53, 2.4, Z + .035] }); ['#d4503a', '#e8b030', '#4f86b8', '#5aa84a'].forEach((c, i) => { const x = -3.75 + i * .145; k.cyl(.034, .03, .2, c, { p: [x, 2.5, Z + .05], seg: 12 }); k.rod([x, 2.4, Z + .05], [x, 1.98 + (i % 2) * .08, Z + .05], .011, ST); });
      // คีมปากจิ้งจก (คีมรวม): ปากเหล็กเรียวสองซีกประกบกันมีรอยหยัก แกนหมุนกลม ด้ามหุ้มยางแดงกางลงล่าง แขวนบนตะขอใต้แกนหมุน
      { const X = -3.0, Y = 2.3, z = Z + .05; hook(X, 2.27); for (const e of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(0, 0); g.lineTo(e * .03, .01); g.lineTo(e * .022, .1); g.lineTo(e * .004, .17); g.lineTo(0, .17); g.lineTo(0, 0); const jg = new THREE.ExtrudeGeometry(g, { depth: .018, bevelEnabled: false }); k.add(jg, ST, { p: [X, Y, z - .009 + (e > 0 ? .0 : -.002)] }); for (let i = 0; i < 4; i++) k.box(.008, .003, .02, '#7f888c', { p: [X + e * .004, Y + .06 + i * .02, z] }); }
        k.cyl(.034, .034, .03, ST, { p: [X, Y, z], r: [PI / 2, 0, 0], seg: 18 }).cyl(.012, .012, .034, DK, { p: [X, Y, z], r: [PI / 2, 0, 0], seg: 10 });
        for (const e of [-1, 1]) { const a = [X + e * .02, Y - .04, z], b = [X + e * .045, Y - .1, z], c = [X + e * .085, Y - .42, z]; k.rod([X, Y, z], a, .014, ST).rod(a, b, .013, ST); k.tube([b, [X + e * .06, Y - .26, z], c], .021, '#d4503a', { n: 12, rs: 10 }); k.ball(.026, '#c03a28', { p: c, s: [1, .8, 1], seg: 12 }); } }
      // เลื่อยลันดา
      hook(-2.68, 2.41); { const g = new THREE.Shape(); g.moveTo(0, 0); g.lineTo(.7, -.03); g.lineTo(.7, -.13); g.lineTo(0, -.22); g.lineTo(0, 0); const sg = new THREE.ExtrudeGeometry(g, { depth: .005, bevelEnabled: false }); sg.rotateZ(-PI / 2); k.add(sg, '#c4ccd0', { p: [-2.58, 2.3, Z + .035] }); for (let i = 0; i < 28; i++) { const t = (i + .5) / 28 * .68, y = 2.3 - .09 - t * .9; if (y < 1.61) break; const ex = -2.58 - (2.3 - y) / .7 * .03; k.cone(.009, .014, '#b4bcc0', { p: [ex + .004, y, Z + .0375], r: [0, 0, -PI / 2], seg: 4 }); } k.box(.24, .19, .045, '#a8743e', { p: [-2.69, 2.36, Z + .045], rad: .03, c2: '#c4945a' }); k.box(.13, .055, .047, '#3a2618', { p: [-2.68, 2.4, Z + .045], rad: .02 }); for (const x of [-2.77, -2.62]) k.cyl(.01, .01, .055, '#d0b060', { p: [x, 2.3, Z + .045], r: [PI / 2, 0, 0], seg: 8 }); }
      // ม้วนเทปกับตลับเมตร
      hook(-2.35, 1.95); k.tor(.08, .04, '#9aa3a6', { p: [-2.35, 1.82, Z + .05], seg: 20 }); hook(-2.35, 1.6); k.box(.035, .06, .006, DK, { p: [-2.35, 1.575, Z + .072] }); k.box(.14, .14, .06, '#e8b030', { p: [-2.35, 1.49, Z + .045], rad: .025 }).box(.05, .05, .062, DK, { p: [-2.35, 1.49, Z + .045], rad: .012 }).box(.03, .018, .012, '#d8d8d0', { p: [-2.27, 1.43, Z + .045] });
      // ระดับน้ำวางพาดตะขอสองตัวตามแนวนอน มีหลอดฟองอากาศสามจุด
      hook(-4.6, 1.46); hook(-3.95, 1.46); k.box(.9, .07, .035, '#e8b030', { p: [-4.27, 1.42, Z + .055], rad: .01 }); for (const [x, a] of [[-4.6, 0], [-4.27, 0], [-3.97, 1]]) { k.box(.1, .04, .038, DK, { p: [x, 1.42, Z + .056] }); k.cyl(.012, .012, .07, '#c8f0a0', { p: [x, 1.42, Z + .075], r: a ? [0, 0, 0] : [0, 0, PI / 2], seg: 10 }); }
      // ปากกาจับชิ้นงานตัว C สองอัน
      [[-3.55, .9], [-3.25, .8]].forEach(([x, sc]) => { hook(x, 1.72); k.tor(.09 * sc, .018 * sc, '#d4503a', { p: [x, 1.6, Z + .05], arc: 3.6, r: [0, 0, 2.1], seg: 18 }); const ex = x + Math.cos(2.1 + 3.6) * .09 * sc, ey = 1.6 + Math.sin(2.1 + 3.6) * .09 * sc; k.rod([ex - .015, ey, Z + .05], [ex - .015, ey + .12 * sc, Z + .05], .008, ST).box(.05 * sc, .012, .015, ST, { p: [ex - .015, ey + .125 * sc, Z + .05] }).cyl(.018, .018, .006, ST, { p: [ex - .015, ey - .004, Z + .05], seg: 10 }); });
    } bev(.5, .26, .3, '#d98a72', .04, { p: [-4.6, 1.1, -3.95] }); bev(.3, .18, .24, '#93a0aa', .03, { p: [-2.8, 1.06, -3.9] }); k.cyl(.09, .09, .22, '#eeb04e', { p: [-3.4, 1.08, -3.95] }).cyl(.07, .07, .18, '#5f84b0', { p: [-3.15, 1.06, -4.05] });
    for (let y = 0; y < 3; y++) { bev(2.4, .04, .6, '#93a0aa', .006, { p: [3.8, .5 + y * .85, -4.1] }); for (let i = 0; i < 4; i++) { const h = .22 + r() * .28; bev(.32 + r() * .14, h, .36, ['#cfae86', '#95a866', '#9fbab4', '#d98a72', '#c4a27a'][(r() * 5) | 0], .008, { p: [2.95 + i * .56, .52 + y * .85 + h / 2, -4.1] }); } } for (const x of [2.6, 5]) for (const z of [-4.35, -3.85]) bev(.05, 2.5, .05, '#77848e', .006, { p: [x, 1.25, z] });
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
    if (b.isEmpty()) b.set(new THREE.Vector3(-.5, 0, -.5), new THREE.Vector3(.5, 1, .5));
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
