// เครื่องวาดภาพ: WebGPU (ถ้าเครื่องไม่รองรับ three.js จะสลับเป็น WebGL2 เอง), กล้อง, แสง, ท้องฟ้า, post-processing
import { THREE, C, damp, lerp, clamp, smooth, snowK } from './kit.js';
import { pass, uniform, vec3, vec4, vec2, float, mix, smoothstep, positionLocal, normalize, dot, pow, max, time, mx_fractal_noise_float, mx_noise_float, screenUV, screenSize, length, saturation, floor, fract, sin, step, renderOutput } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { TwoShadow, Env, bounce, wrapCol, sunDirW } from './light.js';
import { DAY } from '../sim/sim.js';

export const QUALITY = {
  low: { near: 0, dpr: 1, grass: 7000, shadow: 1024, bloom: false, aa: false },
  mid: { near: 20, dpr: 1.5, grass: 18000, shadow: 2048, bloom: true, aa: true, ao: .5, two: true },
  high: { near: 40, dpr: 2, grass: 34000, shadow: 4096, bloom: true, aa: true, ao: 1, two: true },
};

// คีย์เฟรมแสงของวัน: p = เวลา (0 = หกโมงเช้า)
const KEYS = [
  [0.00, '#ffb878', 2.7, '#5f9fd0', '#ffe0b8', '#f0dcc8', '#a07850', 1.25],
  [0.10, '#ffedc4', 3.5, '#1f6fb4', '#8fcfe8', '#dfeaf2', '#b89a6c', 1.45],
  [0.28, '#fff0cc', 3.6, '#1c6cb4', '#84cae8', '#dceaf6', '#bca070', 1.5],
  [0.48, '#ffdca4', 3.4, '#3a7cb8', '#ffe0b4', '#f0dcc4', '#a87c4c', 1.25],
  [0.60, '#ffb48a', 2.4, '#8c96d8', '#ffcdb4', '#eccfe0', '#c09a88', 1.6],
  [0.68, '#a8a0f0', 1.2, '#4a5aa0', '#c08cb8', '#9aa2e0', '#666c88', 1.5],
  [0.78, '#b4ccff', 1.9, '#24387c', '#4a68a8', '#93aaf0', '#5c7080', 1.75],
  [0.92, '#b4ccff', 1.8, '#2c468c', '#6080b8', '#98aeee', '#60747c', 1.75],
  [1.00, '#ffb878', 2.7, '#5f9fd0', '#ffe0b8', '#f0dcc8', '#a07850', 1.25],
].map((k) => [k[0], C(k[1]), k[2], C(k[3]), C(k[4]), C(k[5]), C(k[6]), k[7]]);

export class Gfx {
  async init(canvas, quality, forceGL) {
    this.q = QUALITY[quality] || QUALITY.mid;
    const r = this.r = new THREE.WebGPURenderer({ canvas, antialias: this.q.aa, forceWebGL: forceGL, powerPreference: 'high-performance' });
    await r.init();
    this.backend = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .96;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, .5, 260);
    this.rig = { x: 2.4, z: -2.4, yaw: .42, pitch: .78, dist: 15, tx: 2.4, tz: -2.4, tyaw: .42, tpitch: .78, tdist: 15, shift: 0, tshift: 0, shiftY: 0, tshiftY: 0, shake: 0, y: 0, ty: 0 };
    this.lights(); this.sky(); this.post();
    addEventListener('resize', () => this.resize()); this.resize();
    return this;
  }
  lights() {
    const s = this.sun = new THREE.DirectionalLight('#fff', 3), d = 30;
    s.castShadow = true; s.shadow.mapSize.set(this.q.shadow, this.q.shadow);
    Object.assign(s.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 1, far: 110 });
    s.shadow.bias = -.0012; s.shadow.normalBias = .07; s.shadow.radius = 2.4;
    this.hemi = new THREE.HemisphereLight('#fff', '#886', 1.2);
    this.scene.add(s, s.target, this.hemi); if (this.q.two) s.shadow.shadowNode = this.two = new TwoShadow(s, this.q.shadow / 2 | 0 || 1024);
    this.env = new Env(this.r); this.env.set(C('#6fb4e4'), C('#dcecf2'), C('#8a8458'), C('#ffe6b8').multiplyScalar(.8), new THREE.Vector3(.4, .7, .6).normalize()); this.envDay = this.env.bake().texture;   // ชุดกลางวันคงที่ ใช้ในอู่กับไอคอน
    this.scene.fog = new THREE.Fog('#cfe', 46, 120);
  }
  sky() {
    const u = this.u = { top: uniform(C('#48e')), hor: uniform(C('#cef')), sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(C('#fff')), night: uniform(0), cloud: uniform(.5) };
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    const d = normalize(positionLocal), y = max(d.y, 0);
    let c = mix(u.hor, u.top, pow(y, .55).mul(1.15).clamp(0, 1));
    const sd = max(dot(d, u.sunDir), 0);
    c = c.add(u.sunCol.mul(pow(sd, 900).mul(6).add(pow(sd, 24).mul(.28)).mul(u.night.oneMinus().mul(.8).add(.2))));
    const p = d.xz.div(y.add(.18)).mul(1.5);
    const n = mx_fractal_noise_float(vec3(p.add(vec2(time.mul(.008), 0)), time.mul(.004)), 4, 2.1, .5, 1).mul(.5).add(.5);
    const cl = smoothstep(u.cloud.oneMinus(), u.cloud.oneMinus().add(.28), n).mul(smoothstep(.02, .22, y)).mul(.85);
    const cc = mix(u.hor, vec3(1.05, 1.05, 1.08), u.night.oneMinus().mul(.8)).mul(mix(float(1), float(.9), smoothstep(.5, 1, n)));
    c = mix(c, cc, cl);
    const g = d.mul(300), cell = floor(g), h = fract(sin(dot(cell, vec3(12.98, 78.23, 37.71))).mul(43758.5453));
    const star = step(.9965, h).mul(smoothstep(.5, .1, length(fract(g).sub(.5)))).mul(u.night).mul(cl.oneMinus()).mul(smoothstep(.03, .2, y));
    m.colorNode = c.add(star.mul(1.6));
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(200, 40, 24), m); this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.scene.add(this.dome);
  }
  post() {
    this.pipe = new THREE.RenderPipeline(this.r);
    const sp = pass(this.scene, this.cam), col = sp.getTextureNode('output');
    let o = col;
    // เงาตามซอกและรอยต่อ
    if (this.q.ao && !/[?&]noao/.test(location.search)) { const dp = sp.getTextureNode('depth'), a = this.aoN = ao(dp, null, this.cam); a.resolutionScale = this.q.ao; a.radius.value = .38; a.scale.value = 1.25; a.samples.value = 8; const at = a.getTextureNode(), px = vec2(1 / this.q.ao).div(screenSize), tap = (x, y) => at.sample(screenUV.add(px.mul(vec2(x, y)))).r; let k = float(0); for (const x of [-1.5, -.5, .5, 1.5]) for (const y of [-1.5, -.5, .5, 1.5]) k = k.add(tap(x, y)); k = k.div(16); o = vec4(o.rgb.mul(mix(vec3(.42, .3, .3), vec3(1), k)), o.a); }
    if (this.q.bloom) o = o.add(bloom(col, .24, .75, .98));
    const v = smoothstep(.35, .95, length(screenUV.sub(.5).mul(vec2(1, .9))));
    this.vig = uniform(.12);
    const img = saturation(o, 1.14).mul(v.mul(this.vig).oneMinus()); if (this.q.aa) { this.pipe.outputColorTransform = false; this.pipe.outputNode = fxaa(renderOutput(img)); } else this.pipe.outputNode = img;
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.q.dpr)); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  // เลื่อนฉากออกไปพื้นที่ว่างเมื่อกระดานคำสั่งเปิดอยู่
  setShift(x, y = 0) { this.rig.tshift = x; this.rig.tshiftY = y; }
  focus(x, z, dist, pitch, yaw) { const r = this.rig; r.tx = x; r.tz = z; if (dist) r.tdist = dist; if (pitch) r.tpitch = pitch; if (yaw != null) r.tyaw = this.near(yaw); }
  near(yaw) { const T = Math.PI * 2; return yaw + T * Math.round((this.rig.tyaw - yaw) / T); }   // มุมเดียวกันที่อยู่ใกล้กล้องที่สุด กล้องจะได้ไม่หมุนอ้อมหลายรอบ
  updateCam(dt) {
    const r = this.rig, k = 5.5;
    r.x = damp(r.x, r.tx, k, dt); r.z = damp(r.z, r.tz, k, dt); r.y = damp(r.y, r.ty, k, dt); r.yaw = damp(r.yaw, r.tyaw, k + 2, dt); r.pitch = damp(r.pitch, r.tpitch, k + 2, dt); r.dist = damp(r.dist, r.tdist, k, dt);
    r.shift = damp(r.shift, r.tshift, 7, dt); r.shiftY = damp(r.shiftY, r.tshiftY, 7, dt);
    const c = this.cam, cp = Math.cos(r.pitch), asp = clamp(1.25 / c.aspect, 1, 1.9), D = r.dist * asp;
    c.position.set(r.x + Math.sin(r.yaw) * cp * D, r.y + Math.sin(r.pitch) * D + .6, r.z + Math.cos(r.yaw) * cp * D);
    c.lookAt(r.x, r.y + .4, r.z);
    c.setViewOffset(this.w, this.h, r.shift, r.shiftY, this.w, this.h);
    c.updateMatrixWorld();
  }
  updateSky(sim, dt) {
    const p = sim.s.time / DAY; let i = 0; while (KEYS[i + 1][0] < p) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = (p - a[0]) / (b[0] - a[0]), mixc = (o, n) => o.copy(a[n]).lerp(b[n], t);
    this.rainK = damp(this.rainK ?? 0, sim.s.rain > 0 ? 1 : 0, .9, dt);
    this.snowK = damp(this.snowK ?? 0, sim.evNow?.('snow') ? 1 : 0, .35, dt); snowK.value = smooth(.15, 1, this.snowK);
    const R = Math.max(this.rainK, this.snowK * .55), night = smooth(.62, .74, p) * (1 - smooth(.93, 1, p)); this.night = night;
    const grey = this._g ||= new THREE.Color(); grey.set('#8fa3b4').multiplyScalar(lerp(1, .22, night));
    mixc(this.sun.color, 1); this.sun.intensity = lerp(a[2], b[2], t) * (1 - R * .62);
    mixc(this.u.top.value, 3).lerp(grey, R * .75); mixc(this.u.hor.value, 4).lerp(grey, R * .7); if (this.snowK > .01) { const w = (this._w ||= new THREE.Color()).set('#d6dee6').multiplyScalar(lerp(1, .25, night)); this.u.top.value.lerp(w, this.snowK * .6); this.u.hor.value.lerp(w, this.snowK * .7); }
    mixc(this.hemi.color, 5); mixc(this.hemi.groundColor, 6); const H = lerp(a[7], b[7], t); this.hemi.intensity = H * .42;
    this.scene.fog.color.copy(this.u.hor.value); this.u.sunCol.value.copy(this.sun.color); this.u.night.value = night; this.u.cloud.value = lerp(.5, .82, R);
    // ดวงอาทิตย์เดินจากตะวันออกไปตะวันตก กลางคืนใช้แสงจันทร์จากทิศคงที่
    const ang = lerp(.35, Math.PI - .35, clamp(p / .66)), d = this._d ||= new THREE.Vector3();
    const sunV = [Math.cos(ang), Math.sin(ang) * .95 + .12, .62], moon = [-.5, .9, .45], n = smooth(.655, .70, p) * (1 - smooth(.95, .995, p));
    d.set(lerp(sunV[0], moon[0], n), lerp(sunV[1], moon[1], n), lerp(sunV[2], moon[2], n)).normalize();
    this.u.sunDir.value.copy(d);
    const g = this.rig, st = 48 / this.q.shadow * 8, cx = Math.round(g.x / st) * st, cz = Math.round((g.z - 1) / st) * st;
    this.sun.target.position.set(cx, 0, cz); this.sun.position.set(cx + d.x * 50, d.y * 50, cz + d.z * 50);
    // แสงสะท้อนรอบข้าง แสงเด้งจากหญ้า และแสงอ้อมขอบมืด
    const E = this._e ||= { a: new THREE.Color(), b: new THREE.Color(), c: new THREE.Color(), s: new THREE.Color() }, up = Math.max(.15, d.y), lit = this.sun.intensity * up; E.s.copy(this.sun.color).multiplyScalar(this.sun.intensity * .3);
    E.a.copy(this.hemi.color).lerp(this.u.top.value, .45).multiplyScalar(H * .62); E.b.copy(this.hemi.color).lerp(this.u.hor.value, .5).multiplyScalar(H * .78); E.c.set('#86a94a').multiply(this.sun.color).multiplyScalar(lit * .17).add(this._gg ||= new THREE.Color()); E.c.lerp(this.hemi.groundColor, .25);
    this.env.set(E.a, E.b, E.c, E.s, d); this.scene.environment = this.env.tick(dt).texture; this.scene.environmentIntensity = .48;
    bounce.value.set('#8fb348').multiply(this.sun.color).multiplyScalar(lit * .07); wrapCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * .06); sunDirW.value.copy(d);
    this.two?.place(g.x, g.y + .3, g.z, clamp(g.dist * .72, 5, 15), d);
    this.dome.position.copy(this.cam.position);
  }
  render() { this.pipe.render(); }
  ray(px, py) {
    this._rc ||= new THREE.Raycaster(); this._rc.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, -(py / this.h) * 2 + 1), this.cam); return this._rc;
  }
  project(x, y, z) { const v = (this._pv ||= new THREE.Vector3()).set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z < 1]; }
}
