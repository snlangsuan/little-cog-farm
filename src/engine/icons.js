// ถ่ายรูปโมเดล 3D เป็นไอคอน: เครื่อง คน ไอเท็ม สิ่งก่อสร้าง และชิ้นส่วน
import { THREE, Kit, release } from './kit.js';
import { lampK, bounce, wrapCol } from './light.js';
import { itemMesh, makeHen } from './models.js';
import { makePerson } from './people.js';
import { makeStructure } from './structures.js';
import { makeDevice } from './view.js';
import { engine } from './robots.js';
import { PROP_IDS, propMesh, toolMesh } from './props.js';
import { ITEMS } from '../data/items.js';
import { BUILDS } from '../data/builds.js';
import { PARTS, DEFAULT_FIT } from '../data/parts.js';
import { DEVICES } from '../data/blocks.js';
const VIEW = { bot: [0, .67, 0, .68, [.5, .28, 1]], drone: [0, .95, 0, .5, [.4, .2, 1]], sprinkler: [0, 1.75, 0, .72, [.4, .14, 1]], kitchen: [0, 1.25, .1, 1.25, [.4, .25, 1]], coop: [.05, 1.85, .2, .72, [.35, .2, 1]] };
const PV = { hull: [0, .52, 0, .5, [.8, .45, 1]], head: [0, .96, .06, .44, [.5, .16, 1]], chassis: [0, .32, 0, .52, [.8, .3, 1]], tool: [0, .35, .4, .34, [.8, .35, 1]], pack: [0, .53, -.4, .36, [.7, .6, -1]], top: [0, 1.22, 0, .46, [.6, .4, 1]], decal: [0, .74, 0, .56, [.85, .5, .75]] };
export class Studio {
  constructor(gfx) {
    this.gfx = gfx; this.S = 192; const s = this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, .05, 60); const key = new THREE.DirectionalLight('#fff0d8', 3.6), rim = new THREE.DirectionalLight('#a8c8dc', 2.2), fl = new THREE.DirectionalLight('#ffd8a8', .7); key.position.set(2.5, 4, 4); rim.position.set(-4, 2, -3); fl.position.set(-3, 0, 3); s.add(key, rim, fl, new THREE.HemisphereLight('#e8f0f0', '#8a7a60', 1.1));
    this.rt = new THREE.RenderTarget(this.S, this.S, { type: THREE.HalfFloatType, samples: 4 }); this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.S; this.cx = this.cv.getContext('2d'); this.idle = { x: 0, y: 0, dir: 2, bag: {}, gen: null, act: null, msgT: 0 };
  }
  async shoot(obj, box, dir) {
    const { S, sc, cam, cx } = this, r = this.gfx.r, flip = !r.backend.isWebGPUBackend; sc.add(obj); obj.updateMatrixWorld(true); let [x, y, z, rad] = box || []; if (!box) { const s = new THREE.Box3().setFromObject(obj).getBoundingSphere(new THREE.Sphere()); [x, y, z, rad] = [s.center.x, s.center.y, s.center.z, s.radius * .92]; }
    const d = new THREE.Vector3(...(dir || [.35, .42, 1])).normalize().multiplyScalar(rad / Math.sin(12 * Math.PI / 180)); cam.position.set(x + d.x, y + d.y, z + d.z); cam.lookAt(x, y, z); cam.updateMatrixWorld(); const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(), tn = r.toneMapping;
    r.setClearColor(0x000000, 0); r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); const bc = bounce.value.clone(), wc = wrapCol.value.clone(); lampK.value = 0; bounce.value.set(0); wrapCol.value.set(0); r.render(sc, cam); lampK.value = 1; bounce.value.copy(bc); wrapCol.value.copy(wc); r.setRenderTarget(null); r.toneMapping = tn; r.setClearColor(old, oa); sc.remove(obj);
    const px = await r.readRenderTargetPixelsAsync(this.rt, 0, 0, S, S), im = cx.createImageData(S, S), half = !(px instanceof Float32Array), f = THREE.DataUtils.fromHalfFloat, row = px.length / S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = (flip ? S - 1 - j : j) * row + i * 4, b = (j * S + i) * 4, v = (n) => half ? f(px[a + n]) : px[a + n], al = Math.min(1, v(3)); for (let n = 0; n < 3; n++) { const l = Math.max(0, v(n)) / Math.max(al, .001), q = l > .8 ? .8 + (1 - Math.exp(-(l - .8) * 2.2)) * .2 : l; im.data[b + n] = 255 * (q <= .0031308 ? q * 12.92 : 1.055 * Math.pow(q, 1 / 2.4) - .055); } im.data[b + 3] = al * 255; } cx.putImageData(im, 0, 0); (this.kept ||= []).push(obj); if (this.kept.length > 3) this.free(this.kept.shift()); return this.cv.toDataURL('image/png');
  }
  // ถ่ายเสร็จคืนหน่วยความจำทันที: ตัว renderer ผูกของที่วาดไว้กับวัสดุที่ใช้ร่วมกัน ถ้าไม่บอกให้ปล่อย โมเดลทุกชิ้นจะค้าง (เคยกินถึง 1.3GB จนมือถือแครช) (ของที่ฉากในเกมใช้ร่วมอยู่ไม่แตะ)
  /* ปล่อยช้าไปสามรูป ให้ shader ที่รูปถัดไปใช้ซ้ำยังไม่ถูกทิ้ง (ไม่งั้นต้องคอมไพล์ใหม่ทุกรูป โหลดช้าลงเท่าตัว) */
  free(obj) { const live = new Set(); this.gfx.scene.traverse((m) => m.geometry && live.add(m.geometry)); release(obj); obj.traverse((m) => { if (m.geometry && !live.has(m.geometry)) m.geometry.dispose(); }); }
  async device(id, fit) { const m = makeDevice(id, fit), v = VIEW[DEVICES[id].type]; for (let i = 0; i < 5; i++) m.tick(.1, this.idle, { stage: true, camYaw: 0 }); m.g.position.set(0, DEVICES[id].type === 'drone' ? .95 : 0, 0); const b = v.slice(0, 4); b[1] += m.lift || 0; return this.shoot(m.g, b, v[4]); }
  async part(p) { if (p.slot === 'core') return this.shoot(engine(p.key), null, [.35, .25, 1]); const m = makeDevice('fueang', { ...DEFAULT_FIT.fueang, top: 'none', paint: 'steel', light: 'amber', [p.slot]: p.key }), v = PV[p.slot]; for (let i = 0; i < 5; i++) m.tick(.1, this.idle, { stage: true, camYaw: 0, night: 1 }); const b = v.slice(0, 4); if (p.key === 'jet') { b[1] += .55; b[3] = .7; } else if (p.key === 'hover') b[1] += .1; return this.shoot(m.g, b, v[4]); }
  // ไอคอนทั้งหมดที่ใช้ในเกม: [ชื่อ, ฟังก์ชันถ่าย] หรือ [ชื่อ, null, ชื่อที่ใช้รูปเดียวกัน]
  jobs(sim) {
    const L = [], fit = (id) => sim ? sim.fit(id) : DEFAULT_FIT[id];
    for (const k in ITEMS) L.push([k, () => this.shoot(itemMesh(k), null, k === 'egg' || k === 'sauce' ? [.2, .2, 1] : [.3, .6, 1])]); for (const k in DEVICES) L.push([k, () => this.device(k, fit(k))]);
    for (const k of PROP_IDS) L.push([k, () => this.shoot(k === 's:hens' ? makeHen(0).g : propMesh(k), null, k === 's:hens' ? [1, .3, .62] : [.35, .3, 1])]);
    for (const p of ['jaem', 'muek', 'toey', 'som', 'ta']) L.push([p, () => { const m = makePerson(p); m.tick(.5); return this.shoot(m.g, [0, 1.12, 0, .56], [.3, .06, 1]); }]);
    for (const k in BUILDS) if (BUILDS[k].dev && ['kitchen', 'coop'].includes(k)) L.push(['b:' + k, () => { const m = makeDevice(BUILDS[k].dev, fit(BUILDS[k].dev)); m.tick(.1, this.idle, { stage: true, camYaw: 0 }); return this.shoot(m.g, k === 'coop' ? [0, 1.12, .35, 1.6] : [0, 1.2, 0, 1.55], [.55, .45, 1]); }]); else if (BUILDS[k].dev) L.push(['b:' + k, null, BUILDS[k].dev]); else if (!BUILDS[k].wild && !BUILDS[k].hide) L.push(['b:' + k, () => this.shoot(makeStructure(k, k === 'turn' ? 1 : 0, 3).g, k === 'lamp' ? [0, .9, 0, 1] : null, [.6, .7, 1])]);
    for (const [k, d] of [['t:dig', 0], ['t:fill', 1], ['t:axe', 2], ['t:hammer', 3]]) L.push(['b:' + k, () => this.shoot(toolMesh(d), null, [.5, .6, 1])]); for (const p of PARTS) if ((PV[p.slot] || p.slot === 'core') && !p.id.endsWith('.none')) L.push(['p:' + p.id, () => this.part(p)]);
    return L;
  }
  /* baked = ไอคอนที่ถ่ายเก็บเป็นไฟล์ไว้แล้ว (img/icons, สร้างด้วย bun run icons) ใช้ไฟล์นั้นเลย ถ่ายสดเฉพาะตัวที่ไม่มีไฟล์
     ถ่ายสดทุกรูปตอนเปิดเกมกินหน่วยความจำถึง 1GB จน Chrome บน iPhone ปิดแท็บทิ้ง */
  async all(step, sim, baked = {}) {
    const o = {}; for (const [k, f, same] of this.jobs(sim)) { o[k] = same ? o[same] : baked[k] || await f(); step?.(); }
    for (const k of (this.kept || []).splice(0)) this.free(k); return o;
  }
}
