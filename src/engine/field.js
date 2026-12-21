// แปลงเพาะปลูก: แผ่นดิน พืช รั้ว เส้นทางที่วาดล่วงหน้า และจุดหมายของเควส
import { THREE, release, Kit, M, C, rng, easeOutBack, clamp, smooth, damp } from './kit.js';
import { cropGeo, fruitAt, sproutGeo, fruitCluster, itemMesh, trellisGeo } from './models.js';
const CVD = [[0, 1], [1, 0], [0, -1], [-1, 0]];
import { makeStructure, truck, truckFace } from './structures.js';
import { BUILDS, FACES } from '../data/builds.js';
import { MACH } from '../data/factory.js';
import { CROPS, KEEP, MAXW, MAXH, ZONES } from '../data/items.js';
import { X0, Y0, GW, GH, cellAt, liveH as LV, FINDS } from '../data/terrain.js';
const PI = Math.PI, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const RAW = [C('#a9d175'), C('#9cc767')], PATH = [C('#e3cb9d'), C('#dac092')], TILL = C('#8a5a3a'), WETC = C('#54331f'), BED = C('#b87a4a'), BEDW = C('#8e5834');

export class Field {
  constructor(gfx, world) {
    this.gfx = gfx; this.world = world; this.root = new THREE.Group(); gfx.scene.add(this.root); const N = GW * GH;
    const inst = (geo, mat, n, cast = false) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); return m; };
    const W = () => new THREE.Color(1, 1, 1);
    const r = rng(2);
    // ผืนดิน: หนึ่งช่องแบ่งสี่เสี้ยว เสี้ยวที่อยู่ริมแปลงมีขอบ เสี้ยวมุมนอกโค้งมน แปลงที่ติดกันจึงเป็นผืนเดียว
    const quad = (ex, ez) => { const R = .2, I = .035, P = [], S = 8, e = .5 - I, fx = ex ? e : .5, fz = ez ? e : .5; const out = ex && ez ? [[0, fz], ...Array.from({ length: S + 1 }, (_, i) => { const a = PI / 2 - i / S * PI / 2; return [fx - R + Math.cos(a) * R, fz - R + Math.sin(a) * R]; }), [fx, 0]] : [[0, fz], [fx, fz], [fx, 0]]; const k = new Kit(), n2 = new THREE.Shape([[0, 0], [fx, 0], ...out.slice(0, -1).reverse(), [0, fz]].map(([x, z]) => new THREE.Vector2(x, -z))); k.add(new THREE.ShapeGeometry(n2, 1).rotateX(-PI / 2), '#f4f4f4', { m: 'soil', p: [0, .045, 0] });
      const E = []; for (let i = 0; i < out.length - 1; i++) { const A = out[i], B = out[i + 1]; const edge = ex && ez ? true : ez ? i === 0 : ex ? i === 1 : false; if (edge) E.push([A, B]); } const rr = rng(ex * 2 + ez + 5); for (const [A, B] of E) { const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / .1)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; k.ball(.036 + rr() * .02, rr() < .5 ? '#ffffff' : '#f0f0f0', { m: 'soil', p: [A[0] + dx * t, .03, A[1] + dz * t], s: [L / n / .036, .7 + rr() * .4, .9], r: [0, -Math.atan2(dz, dx), 0], seg: 8 }); } } for (let i = 0; i < 4; i++) k.ball(.012 + rr() * .014, rr() < .5 ? '#ffffff' : '#c4c4c4', { m: 'soil', p: [.06 + rr() * .34, .05, .06 + rr() * .34], s: [1, .6, 1], seg: 6 }); return k.build(); };
    this.soil = [quad(0, 0), quad(1, 0), quad(0, 1), quad(1, 1)].map((g) => { const m = inst(g, M.solid, N * 4); for (let i = 0; i < N * 4; i++) m.setColorAt(i, W()); return m; });
    // เนินดินกลางช่อง มีก้อนดินร่วนรอบๆ
    const b = new Kit(), mg = new THREE.SphereGeometry(1, 26, 12, 0, PI * 2, 0, PI / 2), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i), a = Math.atan2(x, z), q = Math.hypot(x, z), w = 1 + (Math.sin(a * 5 + 1) * .05 + Math.sin(a * 9) * .035 + Math.sin(a * 3 + 2) * .04) * q, dip = Math.exp(-q * q * 16) * .22; mp.setXYZ(i, x * .365 * w, Math.max(0, y * (1 - dip) + Math.sin(x * 9) * Math.cos(z * 8) * .05) * .185, z * .345 * w); } mg.computeVertexNormals(); b.add(mg, '#b4b4b4', { m: 'soil', p: [0, .04, 0], c2: '#ffffff' });
    for (let i = 0; i < 26; i++) { const a = i * 2.4, R = i < 12 ? .12 + r() * .17 : .34 + r() * .08, y = i < 12 ? .04 + .185 * Math.sqrt(Math.max(0, 1 - Math.pow(R / .36, 2))) : .05; b.ball(.018 + r() * .026, ['#d8d8d8', '#ffffff', '#a4a4a4'][i % 3], { m: 'soil', p: [Math.sin(a) * R, y, Math.cos(a) * R], s: [1, .7, 1], seg: 7 }); }
    this.till = inst(b.build(), M.solid, N, true); for (let i = 0; i < N; i++) this.till.setColorAt(i, W());
    // พืช
    // พืชสองความละเอียด: ต้นที่อยู่ใกล้กล้องใช้ตัวละเอียด ที่เหลือใช้ตัวเบา
    const NH = this.NH = gfx.q?.near ?? 30; this.crops = {}; this.cropsHi = {};
    // สร้างพืชแต่ละชนิดตอนปลูกครั้งแรก (สร้างครบทุกชนิดตั้งแต่เปิดเกมกินหน่วยความจำราว 130MB ทั้งที่ยังไม่ได้ปลูก)
    this.crop = (k, hi) => { const B = hi ? this.cropsHi : this.crops; if (B[k]) return B[k]; const g = cropGeo(k, hi), n = hi ? NH : N, c = B[k] = { body: inst(g.body, M.plant, n, true), fruit: FS.map((q) => inst(fruitAt(g.fruit, q), M.plant, n, true)) }; for (const m of [c.body, ...c.fruit]) for (let i = 0; i < n; i++) m.setColorAt(i, W()); return c; };
    { const m = new THREE.MeshStandardNodeMaterial({ color: '#7cc8d4', roughness: .08, transparent: true, opacity: .62, depthWrite: false }); const wq = (ex, ez) => { const e = .455, fx = ex ? e : .5, fz = ez ? e : .5, sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(fx, 0); if (ex && ez) { sh.lineTo(fx, -(fz - .2)); sh.absarc(fx - .2, -(fz - .2), .2, 0, -PI / 2, true); } else sh.lineTo(fx, -fz); sh.lineTo(0, -fz); return new THREE.ShapeGeometry(sh, 8).rotateX(-PI / 2); }; m.side = THREE.DoubleSide; this.paddy = [wq(0, 0), wq(1, 0), wq(0, 1), wq(1, 1)].map((g) => { const o = inst(g, m, N * 4); o.renderOrder = 1; return o; }); }
    this.sprout = inst(sproutGeo(), M.plant, N, true);
    // เม็ดปุ๋ยโรยรอบโคน ช่องที่ใส่ปุ๋ยแล้วเห็นได้เลย
    { const f = new Kit(); for (let i = 0; i < 34; i++) { const a = i * 2.4 + r() * .4, R = .27 + r() * .16; f.ball(.02 + r() * .013, ['#f4d58a', '#8a5f38', '#fff0c0', '#6f4a2c'][i % 4], { m: 'paint', p: [Math.sin(a) * R, .045 + Math.max(0, .4 - R) * .34, Math.cos(a) * R], s: [1, .75, 1], seg: 8 }); } this.pellet = inst(f.build(), M.solid, N); }
    // ทางเดินหิน
    const st = new Kit(); for (let i = 0; i < 4; i++) st.box(.42 + r() * .06, .09, .42 + r() * .05, ['#e6dfce', '#dcd4c2', '#eee8d8', '#e1d9c7'][i], { m: 'stone', p: [(i % 2 - .5) * .48, .01, ((i >> 1) - .5) * .48], r: [0, (r() - .5) * .2, 0], rad: .04 }); this.stone = inst(st.build(), M.solid, MAXW + N);
    this.dock = new THREE.Group(); this.root.add(this.dock); this.docks = {};
    this.cursor = new THREE.Group(); { const m = this.curM = new THREE.MeshBasicNodeMaterial({ color: '#fff0c0', transparent: true, opacity: .9, depthWrite: false }); for (const [x, z, w, d] of [[0, -.48, 1, .05], [0, .48, 1, .05], [-.48, 0, .05, 1], [.48, 0, .05, 1]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), m); q.position.set(x, 0, z); q.renderOrder = 4; this.cursor.add(q); } this.cursor.position.y = .215; this.cursor.visible = false; this.root.add(this.cursor); }
    this.bl = {}; this.blG = new THREE.Group(); this.root.add(this.blG);
    // เส้นทางล่วงหน้า
    const dot = new Kit().box(.1, .03, .26, '#ffffff', { rad: .014 }).build(); this.pathM = new THREE.MeshBasicNodeMaterial({ color: C('#fff6c8').multiplyScalar(1.15), transparent: true, opacity: .92, depthWrite: false }); this.path = inst(dot, this.pathM, 800); this.path.receiveShadow = false; this.path.renderOrder = 3; this.pathO = inst(new Kit().box(.17, .02, .33, '#15313b', { rad: .01 }).build(), new THREE.MeshBasicNodeMaterial({ color: '#15313b', transparent: true, opacity: .75, depthWrite: false }), 800); this.pathO.receiveShadow = false; this.pathO.renderOrder = 2;
    const end = new Kit().tor(.3, .035, '#ffffff', { r: [PI / 2, 0, 0] }).cone(.14, .24, '#ffffff', { p: [0, 0, .5], r: [PI / 2, 0, 0], s: [1, 1, .25] }).build(); this.pathEnd = new THREE.Mesh(end, this.pathM); this.pathEnd.visible = false; this.root.add(this.pathEnd);
    // กรอบโซนน้ำ
    this.zones = ZONES.map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicNodeMaterial({ color: '#5fd0ff', transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .2; m.renderOrder = 2; this.root.add(m); return m; });
    this.anim = new Float32Array(N).fill(1); this.beacons = []; this.t = 0; this.w = 0; this.h = 0; this.grow = [];
  }
  addDock(id, x, col) { const g = new Kit().cyl(.46, .48, .05, '#7d8a94', { p: [0, .05, 0], seg: 32 }).tor(.36, .014, col, { p: [0, .09, 0], r: [PI / 2, 0, 0] }).box(.12, .02, .3, col, { p: [0, .09, -.05], rad: .01 }).cone(.14, .18, col, { p: [0, .09, -.26], r: [-PI / 2, 0, 0], s: [1, 1, .12] }).mesh(); g.position.set(x, 0, 0); this.dock.add(g); this.docks[id] = g; }
  // ลานจอดมาก่อน ต่อด้วยทางเดินที่ผู้เล่นวาง หมุนสลับทิศให้ลายไม่ซ้ำ
  resize() { for (let x = 0; x < MAXW; x++) this.stone.setMatrixAt(x, this.world.seen(x, 0) ? _m.makeTranslation(x, 0, 0) : _m.makeScale(0, 0, 0)); let n = MAXW; for (const [x, h, y] of this.pave || []) this.stone.setMatrixAt(n++, _m.makeRotationY(((x * 7 + y * 13 + 400) % 4) * PI / 2).setPosition(x, h, -y)); this.stone.count = n; this.stone.instanceMatrix.needsUpdate = true; }
  // ให้ตรงกับสิ่งก่อสร้างใน sim
syncBuilds(sim, fx) {
    this.young = 0; const had = this.treeSeen ||= new Set(), isNew = (k) => fx && !had.has(k);
    const pv = [], live = {}, T = [[], [], [], [], []], A = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), c1 = new THREE.Color();
    for (let y = Y0; y < Y0 + GH; y++) for (let x = X0; x < X0 + GW; x++) { const c = sim.cell(x, y); if (!c.b || !this.world.seen(x, y) || c.b.k === 'part' || BUILDS[c.b.k].dev) { if (c.b) this.world.mow(x, y); continue; } const key = `${x},${y}`, h = LV(x, y); if (c.b.k === 'path') { this.world.mow(x, y); pv.push([x, h, y]); continue; } if (c.b.k === 'tree' || c.b.k === 'thorn') { T[c.b.k === 'thorn' ? 4 : (x * 31 + y * 17 + 900) % 11 < 2 ? 3 : (x * 7 + y * 5 + 400) % 3].push([x, h, y]); continue; } const rr = c.b.k === 'pipe' ? sim.pipeMask(x, y) : c.b.k === 'ftree' ? `${c.b.f}:${c.b.fr || 0}` : c.b.r, id = c.b.k + rr; live[key] = 1; this.world.mow(x, y); if (this.bl[key]?.id === id) continue; if (this.bl[key]) { this.blG.remove(this.bl[key].g); release(this.bl[key].g); } const m = c.b.k === 'ftree' ? this.fruitTree(c.b, x, y) : makeStructure(c.b.k, rr, x * 13 + y); const [bw, bh] = sim.size2(c.b.k, c.b.r); m.g.position.set(x + (bw - 1) / 2, BUILDS[c.b.k].water ? 0 : h, -(y + (bh - 1) / 2)); this.blG.add(m.g); this.bl[key] = { ...m, id, x, y, k: c.b.k, mk: MACH[c.b.k] ? c.b.k : null, pop: fx ? 0 : 1 }; }
    this.pave = pv; this.resize(); for (const key in this.bl) if (!live[key]) { this.blG.remove(this.bl[key].g); release(this.bl[key].g); delete this.bl[key]; }
    this.woods = T; T.forEach((L, i) => { let im = this.wild?.[i]; if (!im) { (this.wild ||= [])[i] = im = new THREE.InstancedMesh(i < 4 ? this.world.treeGeos[i] : this.world.thornGeo, M.tree, 900); im.setColorAt(0, c1.setScalar(1)); im.castShadow = true; im.receiveShadow = i > 3; im.frustumCulled = false; this.root.add(im); } L.forEach(([x, h, y], n) => { const bk = cellAt(x, y), B = this.born ||= {}; if (isNew(bk)) B[bk] = this.t; had.add(bk); let a0 = 1; if (B[bk] != null) { a0 = Math.min(1, (this.t - B[bk]) / .55); if (a0 >= 1) delete B[bk]; else this.young = 1; } const v = ((x * 13 + y * 29 + 999) % 17) / 17, S = (i < 4 ? .62 + v * .2 : 1) * Math.max(.01, easeOutBack(a0)); im.setMatrixAt(n, _m.compose(_p.set(x + (i < 4 ? (v - .5) * .2 : 0), h, -y), q.setFromAxisAngle(A, v * 6.28), _s.set(S, S * (i < 4 ? .95 + v * .12 : 1), S))); im.setColorAt(n, c1.setScalar(.94 + v * .12)); }); im.count = L.length; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
  }
  // ของที่วิ่งบนสายพาน: ใช้โมเดลของชิ้นเดียวกับในสมุด ย่อลงวางบนผ้ายาง
  tickConvey(sim) {
    const Q = sim.s.convey || [], pool = (this.cvM ||= []); if (!Q.length && !pool.length) return;
    const G = this.cvG ||= this.root.add(new THREE.Group()).children.at(-1), P = (this.cvP ||= {}), by = {}; for (const c of sim.belts()) by[c.h] = c; let n = 0;
    for (const q of Q) {
      const c = by[q.h]; if (!c) continue; const L = c.path.length, i = Math.min(L - 1, Math.floor(q.p)), f = q.p - i, [x, y] = c.path[i], D = CVD[sim.cell(x, y).b?.r || 0];
      let m = pool[n]; if (!m || m.k !== q.i) { if (m) G.remove(m); m = (P[q.i] ||= itemMesh(q.i)).clone(); m.k = q.i; m.scale.setScalar(.38); G.add(m); pool[n] = m; }
      m.visible = true; m.position.set(x + D[0] * (f - .5), LV(x, y) + .18, -(y + D[1] * (f - .5))); n++;
    }
    for (let j = n; j < pool.length; j++) pool[j].visible = false;
  }
  // สายไฟ: หย่อนเป็นโค้งระหว่างของที่ต่อถึงกัน และหลอดไฟบอกสถานะ
  // ทุกเครื่องมีเสารับไฟที่มุม ปลายเสาเป็นหลอดไฟ เขียว = มีไฟ แดง = ไม่มีไฟ
  wirePt(sim, n) { if (n.k === 'home') return new THREE.Vector3(-1.48, 1.2, 0); const y = BUILDS[n.k].water ? 0 : LV(n.x, n.y); if (n.k === 'pole') return new THREE.Vector3(n.x, y + 2.04, -n.y); const f = FACES.includes(n.k) ? (n.r || 0) % 4 : 0, sx = f === 0 || f === 3 ? -1 : 1, sy = f < 2 ? 1 : -1; return new THREE.Vector3(n.x + (n.w - 1) / 2 + sx * ((n.w - 1) / 2 + .42), y + (MAST[n.k] ?? 1.2), -(n.y + (n.h - 1) / 2 + sy * ((n.h - 1) / 2 + .42))); }   // เสาหมุนไปพร้อมมุมหลังของอาคาร
  hang(k, A, B, col = '#3b444c', R = .013) { const d = A.distanceTo(B), M2 = A.clone().lerp(B, .5); M2.y = Math.max(Math.min(A.y, B.y) * .55 + .06, M2.y - .06 - d * .075); const q1 = A.clone().lerp(M2, .5), q2 = M2.clone().lerp(B, .5); q1.y -= d * .03; q2.y -= d * .03; k.tube([A, q1, M2, q2, B].map((p) => p.toArray()), R, col, { m: 'paint', n: 18, rs: 6 }); }
  syncWires(sim) {
    if (this.wireM) { this.root.remove(this.wireM); release(this.wireM); this.wireM.geometry.dispose(); this.wireM = null; } for (const o of this.leds || []) { this.root.remove(o); release(o); } this.leds = []; if (!this.gr) return;
    const k = new Kit(), seen = (n) => n.k === 'home' || this.world.seen(n.x, n.y); k.box(.2, .5, .3, '#4f9aa6', { m: 'metal', p: [-1.48, .62, 0], rad: .04, c2: '#7cc4cc' }).box(.24, .05, .34, '#34444e', { m: 'metal', p: [-1.48, .88, 0], rad: .018 }).rod([-1.48, 0, 0], [-1.48, .4, 0], .035, '#5d6872').box(.02, .2, .14, '#ffbe3c', { p: [-1.585, .64, 0], rad: .02 });
    /* หลอดสถานะทรงกระบอก กว้างเท่าเสาที่ตั้งอยู่: เสาไฟกว้างกว่าเสารับไฟที่มุมอาคาร */ const led = this.ledGeo ||= { pole: new THREE.CylinderGeometry(.05, .05, .14, 20), mast: new THREE.CylinderGeometry(.026, .026, .14, 14) }, lamp = (p, n) => { const m = new THREE.Mesh(n?.k === 'pole' ? led.pole : led.mast, this.ledG); m.position.copy(p); m.position.y += .1; m.n = n; this.root.add(m); this.leds.push(m); k.cyl(.05, .035, .035, '#34444e', { m: 'metal', p: [p.x, p.y + .015, p.z], seg: 12 }); };
    this.ledG ||= M.glow('#2ee35c', 1.25); this.ledR ||= M.glow('#ff3322', 1.3); k.rod([-1.48, .88, 0], [-1.48, 1.2, 0], .018, '#5d6872'); lamp(this.wirePt(sim, { k: 'home' }), null);
    for (const t of this.gr.nets) for (const n of t.nodes) { if (n.k === 'home' || !seen(n)) continue; const p = this.wirePt(sim, n); if (n.k !== 'pole') { const y = p.y - (MAST[n.k] ?? 1.2); k.cyl(.02, .026, p.y - y, '#5d6872', { m: 'metal', p: [p.x, (p.y + y) / 2, p.z], seg: 10 }).cyl(.05, .06, .05, '#34444e', { m: 'metal', p: [p.x, y + .03, p.z], seg: 12 }); } lamp(p, n); }
    for (const [a, b] of this.gr.wires) if (seen(a) && seen(b)) this.hang(k, this.wirePt(sim, a), this.wirePt(sim, b));
    this.wireM = k.mesh(M.solid); this.root.add(this.wireM);
  }
  glows(sim, n) { const L = this.lamps = []; if (n < .03) return; for (const k in this.bl) { const b = this.bl[k], G = GLOW[b.mk || b.k]; if (!G || !b.g.visible || (BUILDS[b.mk || b.k].elec && !(sim.wired(b.x, b.y) && sim.juice(b.x, b.y)))) continue; b.g.updateMatrixWorld(); for (const [x, y, z, r, p, c, h] of G) { _p.set(x, y, z).applyMatrix4(b.g.matrixWorld); L.push({ x: _p.x, y: _p.y, z: _p.z, r, k: p * n, c, h }); } } }
  // เส้นพรีวิวตอนวาง: จะต่อกับอะไร
  preWire(sim, n, m, ok) { if (this.preM) { this.root.remove(this.preM); release(this.preM); this.preM.geometry.dispose(); this.preM = null; } if (!n || !m) return; const k = new Kit(); this.hang(k, this.wirePt(sim, n), this.wirePt(sim, m), '#ffffff', .022); this.preM = new THREE.Mesh(k.build(), ok ? (this.preOK ||= new THREE.MeshBasicNodeMaterial({ color: '#ffd24a' })) : (this.preNo ||= new THREE.MeshBasicNodeMaterial({ color: '#ff8a6a' }))); this.root.add(this.preM); }
  // ต้นไม้ผล: ใช้พุ่มแบบเดียวกับต้นไม้ในป่า ย่อขนาดเท่ากัน
  fruitTree(b, x, y) { const g = new THREE.Group(), v = ((x * 13 + y * 29 + 999) % 17) / 17, S = .6 + v * .12, m = new THREE.Mesh(this.world.fruitGeo(b.f), M.tree); m.scale.set(S, S, S); m.rotation.y = v * 6.28; m.castShadow = true; m.receiveShadow = true; if (b.f !== 'grape') g.add(m);   /* องุ่น: ลำเถา กิ่ง ใบ วาดรวมกับค้างไม้แทนพุ่มต้นไม้ */
    if (b.f === 'grape') { const t = new THREE.Mesh(trellisGeo(), M.paint); t.scale.set(S, S, S); t.rotation.y = m.rotation.y; t.castShadow = t.receiveShadow = true; g.add(t); }
    const fr = b.fr || 0; if (fr) { const fm = new THREE.Mesh(fruitCluster(b.f, fr), M.paint); fm.scale.set(S, S, S); fm.rotation.y = m.rotation.y; fm.castShadow = true; g.add(fm); }
    return { g }; }
  // รถกระบะของจุดขนส่ง: จอดที่ลานตอนมีใบสั่ง ขับข้ามขอบดาวลงไปตอนรถออก ถอยขึ้นมาตอนรอบใหม่
  tickTruck(sim, dt) {
    const d = sim.depot, e = sim.eg; if (!d || !e?.bays) { for (const T of this.trk || []) T.g.visible = false; return; }
    if (!this.trk) this.trk = e.bays.map((B, i) => { const g = new THREE.Group(), k = new Kit(); truck(k); g.add(k.mesh(M.paint)); const f = new THREE.Group(), eye = truckFace().mesh(this.eyeM ||= M.glow('#9ff3ff', 1.4), false); f.add(eye); f.position.set(0, .54, .306); f.rotation.x = -.28; g.add(f); g.rotation.order = 'YXZ'; this.root.add(g); return { g, eye, u: B.cur ? 0 : 1, bl: 1.5 + i * 1.3 }; });
    const [w, h] = sim.size2('depot', d[2]), a = -(d[2] || 0) * Math.PI / 2, cx = d[0] + (w - 1) / 2, cz = -(d[1] + (h - 1) / 2), y0 = Math.max(0, LV(d[0], d[1]));
    this.trk.forEach((T, i) => {
      const want = e.bays[i]?.cur ? 0 : 1; if (T.u !== want) T.u = clamp(T.u + Math.sign(want - T.u) * dt / 3.4, 0, 1);
      const u = T.u; const E = h / 2, Z0 = E - 1.05; let z, y, p; if (u < .4) { const s = smooth(0, 1, u / .4); z = Z0 + (E - Z0) * s; y = 0; p = 0; } else if (u < .55) { const s = (u - .4) / .15; z = E + .08 * s; y = -.32 * s * s; p = s * Math.PI / 2; } else { const s = (u - .55) / .45; z = E + .08; y = -.32 - 3.6 * s * s; p = Math.PI / 2; }
      if ((T.bl -= dt) < 0) T.bl = 2.4 + Math.random() * 2.5; T.eye.scale.y = T.bl < .13 ? .15 : 1;
      const x0 = i ? 1 : -1; T.g.visible = u < .995; T.g.position.set(cx + x0 * Math.cos(a) + z * Math.sin(a), y0 + y, cz - x0 * Math.sin(a) + z * Math.cos(a)); T.g.rotation.set(p, a, 0);
    });
  }
  // แมลงบนผัก: ช่องละสามตัว ไต่ไปมาเบาๆ
  syncPests(sim) {
    const L = sim.pestCells ? sim.pestCells() : []; if (!this.pestM) { const k = new Kit().ball(.07, '#2e2218', { s: [1, .6, 1.25], seg: 12 }).ball(.05, '#d8462c', { p: [-.022, .03, .02], s: [.6, .45, 1.1], seg: 10 }).ball(.05, '#d8462c', { p: [.022, .03, .02], s: [.6, .45, 1.1], seg: 10 }).ball(.035, '#1c1410', { p: [0, .01, -.085], seg: 10 }); this.pestM = new THREE.InstancedMesh(k.build(), M.solid, 240); this.pestM.frustumCulled = false; this.pestM.count = 0; this.root.add(this.pestM); }
    this.pests = L.slice(0, 80).map(([x, y]) => [x, y, Math.random() * 9]); this.pestM.count = this.pests.length * 3;
  }
  tickPests(t) { const m = this.pestM; if (!m?.count) return; const o = new THREE.Object3D(); let i = 0; for (const [x, y, s] of this.pests) for (let j = 0; j < 3; j++) { const a = s + j * 2.1 + t * (.5 + j * .2), r = .12 + .05 * Math.sin(t * 1.3 + j); o.position.set(x + Math.cos(a) * r, Math.max(0, LV(x, y)) + .34 + .06 * j + .02 * Math.sin(t * 3 + j), -y + Math.sin(a) * r); o.rotation.set(0, -a, 0); o.updateMatrix(); m.setMatrixAt(i++, o.matrix); } m.instanceMatrix.needsUpdate = true; }
  // กล่องเสบียงที่ยังไม่ถูกเก็บ
  syncFinds(found, drops = []) { const fd = (this.fd ||= {}), live = new Set(drops.map((d) => d.id)); for (const id in fd) if (id[0] === 'm' && !live.has(id)) { this.root.remove(fd[id]); release(fd[id]); delete fd[id]; } for (const f of [...FINDS, ...drops]) { const o = fd[f.id]; if (found.includes(f.id) || !this.world.seen(f.x, f.y)) { if (o) { this.root.remove(o); release(o); delete this.fd[f.id]; } continue; } if (o) continue; const g = new THREE.Group(); g.position.set(f.x, LV(f.x, f.y), -f.y); const b = new Kit().box(.52, .34, .42, '#f3e2c0', { p: [0, .2, 0], rad: .1 }).box(.55, .17, .45, '#7fb8d8', { p: [0, .4, 0], rad: .08 }).box(.09, .42, .47, '#f0bc50', { p: [0, .27, 0], rad: .03 }).ball(.06, '#f0bc50', { p: [0, .36, .23], s: [1, 1, .6], seg: 16 }).mesh(M.paint); g.add(b); this.findM ||= new THREE.MeshBasicNodeMaterial({ color: C('#bfeaff').multiplyScalar(1.2), transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }); const bm = new THREE.Mesh(new THREE.CylinderGeometry(.16, .36, 3.2, 26, 1, true), this.findM); bm.position.y = 1.6; g.add(bm); this.root.add(g); this.fd[f.id] = g; } }
  setCursor(p, col) { this.cursor.visible = !!p; if (p) { this.cursor.position.set(p[0], Math.max(0, LV(p[0], p[1])) + .16, -p[1]); this.curM.color.set(col || '#fff0c0'); } }
  // เส้นแบ่งแถวของเงื่อนไข "แถวที่ ... ขึ้นไป" ขึ้นเฉพาะตอนเปิดกระดานคำสั่ง พร้อมป้ายบอกที่หัวแถว
  rowLines(sim, L) {
    const key = L.map((q) => q.ax + q.n + q.cmp).sort().join() + (L.length ? sim.s.own.length : ''); if (key === (this.rlK || '')) return; this.rlK = key; if (this.rl) { this.root.remove(this.rl); release(this.rl); this.rl.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); }); this.rl = null; } if (!L.length) return;
    const g = this.rl = new THREE.Group(), k = new Kit(), seen = new Set(); this.root.add(g);
    for (const { ax, n, cmp } of L) {
      const X = ax === 'x', c = X ? n - 1 : n, ok = (a, b) => !!sim.soil(a, b) && sim.owned(a, b), cut = cmp === 'ge' ? [c - .5] : cmp === 'le' ? [c + .5] : [c - .5, c + .5]; let head = null;
      for (let i = 1; i <= GH; i++) { const [x, y] = X ? [c, i] : [i - 1, c]; if (!ok(x, y)) continue; head ??= [x, y]; for (const u of cut) { const id = ax + u + ',' + i; if (seen.has(id)) continue; seen.add(id); const p = X ? [u, LV(x, y) + .17, -y] : [x, LV(x, y) + .17, -u]; k.box(X ? .11 : .66, .04, X ? .66 : .11, '#ffffff', { p, rad: .014 }); } }
      if (!head || seen.has('t' + ax + n + cmp)) continue; seen.add('t' + ax + n + cmp); const cv = document.createElement('canvas'); cv.width = 320; cv.height = 96; const q = cv.getContext('2d'); q.fillStyle = '#15313b'; q.beginPath(); q.roundRect(4, 4, 312, 88, 30); q.fill(); q.fillStyle = '#ffffff'; q.font = '600 54px Mitr, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(`${X ? 'แถว' : 'ช่อง'} ${n}${{ ge: ' ขึ้นไป', le: ' ลงมา', eq: '' }[cmp]}`, 160, 52, 290);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); s.scale.set(2.3, .69, 1); s.renderOrder = 9; s.position.set(head[0] - (X ? 0 : .9), LV(...head) + .75, -head[1] + (X ? .7 : 0)); g.add(s);
    }
    if (k.list.length) g.add(new THREE.Mesh(k.build(), this.rlM ||= new THREE.MeshBasicNodeMaterial({ color: '#ffc24a' })));
  }
  // กรอบรอบของที่เลือกไว้ย้าย
  frame(q) { if (this.frM) { this.root.remove(this.frM); release(this.frM); this.frM.geometry.dispose(); this.frM = null; } if (!q) return; const { x, y, w, h } = q, k = new Kit(), W = w / 2 + .04, H = h / 2 + .04; for (const s of [-1, 1]) k.box(W * 2 + .07, .05, .07, '#fff', { p: [0, 0, s * H], rad: .02 }).box(.07, .05, H * 2 + .07, '#fff', { p: [s * W, 0, 0], rad: .02 }); this.frM = new THREE.Mesh(k.build(), this.frMat ||= new THREE.MeshBasicNodeMaterial({ color: '#ffc83c' })); this.frM.position.set(x + (w - 1) / 2, (BUILDS[q.k].water ? 0 : LV(x, y)) + .1, -(y + (h - 1) / 2)); this.root.add(this.frM); }
  focusGrid(on) { this.gridOn = on; }
  // แนวท่อใต้ดิน เห็นเฉพาะตอนถือของในระบบน้ำ ฟ้า = ต่อถึงหอ แดง = ยังไม่ถึง
  under(sim, on) {
    if (this.unM) { for (const m of this.unM) { this.root.remove(m); release(m); m.geometry.dispose(); } this.unM = null; } if (!on) return; const K = [new Kit(), new Kit(), new Kit()], Q = K[2], seen = sim.waterNet.seen;
    for (let y = Y0; y < Y0 + GH; y++) for (let x = X0; x < X0 + GW; x++) { if (!sim.cell(x, y).up) continue; const k = K[seen?.has(x + ',' + y) ? 0 : 1], h = Math.max(0, LV(x, y)) + .08, m = sim.pipeMask(x, y); k.cyl(.17, .17, .04, '#fff', { p: [x, h, -y], seg: 20 }); Q.cyl(.24, .24, .03, '#fff', { p: [x, h - .02, -y], seg: 20 }); [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b], i) => { if (m & (1 << i)) k.box(a ? .5 : .16, .04, a ? .16 : .5, '#fff', { p: [x + a * .25, h, -y - b * .25], rad: .01 }); if (m & (1 << i)) Q.box(a ? .5 : .3, .03, a ? .3 : .5, '#fff', { p: [x + a * .25, h - .02, -y - b * .25], rad: .01 }); }); }
    this.unM = K.map((k, i) => { if (!k.list.length) return null; const m = new THREE.Mesh(k.build(), (this.unMat ||= ['#5fd4ff', '#ff6a4a', '#10262f'].map((c) => new THREE.MeshBasicNodeMaterial({ color: c, transparent: true, opacity: .96, depthTest: false, depthWrite: false })))[i]); m.renderOrder = i === 2 ? 5 : 6; this.root.add(m); return m; }).filter(Boolean);
  }
  setBeacons(list, done) {
    for (const b of this.beacons) { this.root.remove(b.g); release(b.g); } this.beacons = [];
    list.forEach(([x, y], i) => { if (done.includes(i)) return; const g = new THREE.Group(); g.position.set(x, LV(x, y), -y);
      const nut = new Kit().add(new THREE.CylinderGeometry(.24, .24, .13, 6), '#b98a3a', { r: [PI / 2, 0, 0], c2: '#dcb870' }).cyl(.11, .11, .14, '#7a5a1e', { r: [PI / 2, 0, 0] }).mesh(M.paint); nut.position.y = .75; g.add(nut);
      this.beamM ||= new THREE.MeshBasicNodeMaterial({ color: C('#ffe07a').multiplyScalar(1.2), transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }); const beam = new THREE.Mesh(new THREE.CylinderGeometry(.34, .4, 1.5, 28, 1, true), this.beamM); beam.position.y = .8; g.add(beam); const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .44, 32), this.beamM); ring.rotation.x = -PI / 2; ring.position.y = .13; g.add(ring); this.root.add(g); this.beacons.push({ g, nut, ring, i }); });
  }
  setPath(tr, col) {
    const im = this.path; let n = 0; const seen = new Map();
    for (let i = 1; i < tr.length && n < 790; i++) { const [ax, ay] = tr[i - 1], [bx, by, d] = tr[i]; if (d < 0) continue; const key = ax < bx || ay < by ? `${ax},${ay},${bx},${by}` : `${bx},${by},${ax},${ay}`; if (seen.has(key)) continue; seen.set(key, 1); const a = Math.atan2(bx - ax, -(by - ay)); for (const t of [.2, .6]) im.setMatrixAt(n++, _m.compose(_p.set(ax + (bx - ax) * (t + .1), .14 + Math.max(LV(ax, ay), LV(bx, by)), -(ay + (by - ay) * (t + .1))), _q.setFromAxisAngle(UP, a), _s.set(1, 1, 1))); }
    im.count = n; im.instanceMatrix.needsUpdate = true; this.pathO.instanceMatrix.array.set(im.instanceMatrix.array); this.pathO.count = n; this.pathO.instanceMatrix.needsUpdate = true; const e = tr.at(-1); this.pathEnd.visible = n > 0; if (e) { this.pathEnd.position.set(e[0], .15 + LV(e[0], e[1]), -e[1]); this.pathEnd.rotation.y = PI - Math.max(0, e[2]) * PI / 2; } if (col) this.pathM.color.set(col).multiplyScalar(1.15);
  }
  showZones(sim, on) { on = on && !!sim.zoneRect(1); this.zoneOn = on; this.zones.forEach((m, i) => { const q = sim.zoneRect(i + 1); m.visible = on; if (!on) return; const [a, b, c, d] = q; m.scale.set(c - a + .88, d - b + .88, 1); m.position.set((a + c) / 2, .16, -(b + d) / 2); }); }
  tick(dt, sim, pulse) {
    this.tickPests((this.pt = (this.pt || 0) + dt)); this.tickTruck(sim, dt);
    this.t += dt; if (this.young) this.syncBuilds(sim);
    const go = this.gridOn ? 1 : 0; this.world.gridK.value = damp(this.world.gridK.value, .24 + go * .42, 6, dt);
    const P = sim.s, pw = { pump: !!P.pump, day: P.time / 300, wind: sim.breeze(), wheel: sim.blocked ? 0 : P.rain > 0 ? 1.3 : 1, bio: P.fuel > 0, lvl: P.features.power ? P.pw / sim.store() : 1 };
    const gr = P.features.power ? sim.grid : null; if (gr !== this.gr) { this.gr = gr; this.syncWires(sim); } for (const o of this.leds || []) o.material = !P.features.power || (o.n ? sim.wired(o.n.x, o.n.y) && sim.juice(o.n.x, o.n.y) : P.pw > 0) ? this.ledG : this.ledR;
    for (const k in this.bl) { const b = this.bl[k]; if (b.pop < 1) { b.pop = Math.min(1, b.pop + dt * 3); b.g.scale.setScalar(easeOutBack(b.pop)); } if (b.mk) { const m = sim.cell(b.x, b.y).b?.m || { r: null }; b.tick?.(this.t, this.fx, b.g.position.x, b.g.position.z, this.gfx.night || 0, { ...pw, m, p: m.r == null ? 0 : m.t / MACH[b.mk].rec[m.r].time }); } else b.tick?.(this.t, this.fx, b.x, -b.y, this.gfx.night || 0, b.k in LIT && !sim.wired(b.x, b.y) ? { ...pw, lvl: 0 } : pw); }
    this.glows(sim, this.gfx.night || 0);
    this.tickConvey(sim);
    let nt = 0, ns = 0, nf = 0, np = [0, 0, 0, 0], wl = (a, b, h) => { const q = sim.cell(a, b); return !!q?.t && !!CROPS[q.c]?.paddy && LV(a, b) === h; }; const nq = [0, 0, 0, 0], tl = (a, b, h) => { const q = sim.cell(a, b); return !!q?.t && LV(a, b) === h; }; const cn = {}; for (const k in this.crops) cn[k] = [0, 0, 0, 0, 0]; const ch = {}; for (const k in this.cropsHi) ch[k] = [0, 0, 0, 0, 0]; const near = new Set(); if (this.NH) { const e = this.gfx.cam.position, L = []; for (const [x, y, c] of sim.field()) if (c.t && c.c && c.g >= .16) { const d = (x - e.x) ** 2 + (y + e.z) ** 2 + e.y ** 2; if (d < 200) L.push([d, cellAt(x, y)]); } L.sort((a, b) => a[0] - b[0]); for (let i = 0; i < L.length && i < this.NH; i++) near.add(L[i][1]); }
    const bots = []; for (const id in sim.rt) { const r = sim.rt[id]; if (r.type === 'bot') { let x = r.x, y = r.y; if (r.act) { const t = clamp(r.act.t / r.act.dur); x = r.act.fx + (r.act.tx - r.act.fx) * t; y = r.act.fy + (r.act.ty - r.act.fy) * t; } bots.push([x, y]); } }
    for (const [x, y, c] of sim.field()) {
      if (!c.t) continue; const ly = LV(x, y);
      const i = cellAt(x, y), k = 1, wet = this.wet ||= new Float32Array(GW * GH); wet[i] = damp(wet[i], c.wet > 0 ? clamp(.35 + c.wet / 10) : 0, 3, dt);
      _p.set(x, ly, -y); _q.identity(); if (!this.mown?.[i]) { (this.mown ||= {})[i] = 1; this.world.mow(x, y); }
      const p = this.grow[i] = Math.min(1, (this.grow[i] ?? (this.init ? 0 : 1)) + dt * 3), pe = easeOutBack(p), mk = this.mound ||= new Float32Array(GW * GH).fill(1); mk[i] = damp(mk[i], c.c && (CROPS[c.c].paddy || (c.c === 'wheat' && c.g > .25)) ? .3 : c.c && c.g > .3 ? Math.max(.42, 1 - (c.g - .3) * 1.6) : 1, 4, dt); const mh = mk[i] * pe;
      // สี่เสี้ยวของผืนดิน หมุนทีละ 90 องศาให้ด้านนอกชี้ออกเสมอ
      _c.copy(BED).lerp(BEDW, wet[i] * .7); for (let qd = 0; qd < 4; qd++) { const sx = qd === 0 || qd === 1 ? 1 : -1, sz = qd === 0 || qd === 3 ? 1 : -1, ox = !tl(x + sx, y, ly), oz = !tl(x, y - sz, ly), sw = qd & 1, id = (sw ? oz : ox) * 1 + (sw ? ox : oz) * 2, im = this.soil[id]; _m.compose(_p.set(x, ly, -y), _q.setFromAxisAngle(UP, qd * PI / 2), _s.set(pe, .4 + .6 * p, pe)); im.setMatrixAt(nq[id], _m); im.setColorAt(nq[id]++, _c); }
      _m.compose(_p.set(x, ly, -y), _q.setFromAxisAngle(UP, ((x * 3 + y * 5) & 7) * .785), _s.set(pe * (.72 + .28 * mk[i]), Math.max(.01, mh), pe * (.72 + .28 * mk[i]))); this.till.setMatrixAt(nt, _m); this.till.setColorAt(nt++, _c.copy(TILL).lerp(WETC, wet[i] * .85).multiplyScalar(c.f ? .78 : 1)); if (c.f) this.pellet.setMatrixAt(nf++, _m.compose(_p.set(x, ly, -y), _q, _s.set(pe, pe, pe))); const top = .03 + .16 * mh;
      if (c.c) {
        // น้ำในนา: ช่องที่ติดกันต่อเป็นผืนเดียว ดินแห้งแล้วน้ำลดหาย
        if (CROPS[c.c].paddy && wet[i] > .04) for (let qd = 0; qd < 4; qd++) { const sx = qd < 2 ? 1 : -1, sz = qd === 0 || qd === 3 ? 1 : -1, ox = !wl(x + sx, y, ly), oz = !wl(x, y - sz, ly), sw = qd & 1, id = (sw ? oz : ox) * 1 + (sw ? ox : oz) * 2; this.paddy[id].setMatrixAt(np[id]++, _m.compose(_p.set(x, ly + .03 + .055 * Math.min(1, wet[i] * 2.4), -y), _q.setFromAxisAngle(UP, qd * PI / 2), _s.set(1, 1, 1))); }
        const g = c.g, rot = ((x * 7 + y * 13) % 12) * .52, close = bots.some((b) => Math.abs(b[0] - x) < .55 && Math.abs(b[1] - y) < .55), sq = this.sq ||= new Float32Array(GW * GH).fill(1); sq[i] = damp(sq[i], close ? .3 : 1, 12, dt); _q.setFromAxisAngle(UP, rot);
        const v = 1.06 + ((x * 5 + y * 3) % 7) * .025; if (g < .16) { const s = (.5 + g * 5) * v; this.sprout.setMatrixAt(ns++, _m.compose(_p.set(x, ly + top, -y), _q, _s.set(s * 1.35, s * 1.35, s * 1.35))); }
        else { const s = (.3 + .7 * smooth(.1, 1, g)) * v, hi = near.has(i), C0 = this.crop(c.c, hi), cc = (hi ? ch : cn)[c.c] ||= [0, 0, 0, 0, 0], dryK = c.wet <= 0 && g < 1 ? .82 : 1; _c.setRGB(1, 1 * (.5 + .5 * dryK), .9 * dryK); if (c.c === 'wheat' || c.c === 'rice') { const y2 = smooth(.72, 1, g) * (c.c === 'wheat' ? 1 : .5); _c.setRGB(1 + y2 * .75, _c.g * (1 + y2 * .12), _c.b * (1 - y2 * .35)); } const od = c.o ? clamp((c.o / KEEP - .6) / .4) : 0, sag = 1 - od * .42; if (od) _c.lerp(_c3.setRGB(1.85, .6, .34), od * .95).multiplyScalar(1 - od * .22); _m.compose(_p.set(x, ly + top - .03, -y), _q, _s.set(s * (1 + od * .08), s * sq[i] * dryK * sag, s * (1 + od * .08))); C0.body.setMatrixAt(cc[0], _m); C0.body.setColorAt(cc[0]++, _c);
          if (g > .7) { const f = smooth(.7, 1, g); _c.set('#b9d46a').lerp(_c2, smooth(.8, 1, g)); if (c.c === 'lettuce') _c.setRGB(1, 1, 1); if (od) _c.lerp(_c3.setRGB(.62, .46, .24), od * .85); _m.compose(_p.set(x, ly + top - .03, -y), _q, _s.set(s, s * sq[i] * dryK * sag, s)); const st = Math.min(FS.length - 1, f * FS.length | 0), F = C0.fruit[st]; F.setMatrixAt(cc[1 + st], _m); F.setColorAt(cc[1 + st]++, _c); } }
      }
    }
    this.init = true; const up = (m, n, c) => { if (n || m.count) { m.count = n; m.instanceMatrix.needsUpdate = true; if (c && m.instanceColor) m.instanceColor.needsUpdate = true; } }; up(this.till, nt, 1); this.soil.forEach((m, i) => up(m, nq[i], 1)); up(this.sprout, ns); up(this.pellet, nf); this.paddy.forEach((m, i) => up(m, np[i])); for (const [C, q] of [[this.crops, cn], [this.cropsHi, ch]]) for (const k in C) { up(C[k].body, q[k][0], 1); C[k].fruit.forEach((m, i) => up(m, q[k][1 + i], 1)); }
    if (this.fd) for (const k in this.fd) { const o = this.fd[k]; o.children[0].position.y = Math.abs(Math.sin(this.t * 1.6 + o.position.x)) * .05; o.children[0].rotation.y = Math.sin(this.t * .7 + o.position.x) * .25; }
    for (const b of this.beacons) { b.nut.rotation.y = this.t * 2 + b.i; b.nut.position.y = .75 + Math.sin(this.t * 2.4 + b.i) * .1; const s = 1 + (this.t * .7 + b.i * .3) % 1 * .5; b.ring.scale.set(s, s, 1); }
    if (this.findM) this.findM.visible = !this.calm; if (this.beamM) this.beamM.opacity = .2 + Math.sin(this.t * 3) * .08; this.pathM.opacity = .65 + Math.sin(this.t * 4) * .2;
    if (this.zoneOn) this.zones.forEach((m, i) => { m.material.opacity = .13 + (pulse === i + 1 ? .22 : 0) + (i % 2) * .05; });
  }
}
const LIT = { charger: 1, lamp: 1, battery: 1, street: 1 };
// จุดให้แสงตอนกลางคืนของสิ่งก่อสร้าง: [x, y, z ในตัวโมเดล, รัศมี, ความแรง, สี]
export const GLOW = { street: [[.385, 1.7, 0, 7, 4.8, '#ffb068', 1.5]], torch: [[0, .8, 0, 3.8, 1.7, '#ffa658', .85]], lanterns: [[-.28, .7, 0, 2.6, .7, '#ff8a58'], [0, .62, 0, 2.8, .8, '#ffb060', .9], [.28, .7, 0, 2.6, .5, '#8fe8c4']], lamp: [[0, 1.6, 0, 3.2, 1.1, '#f0a0d0']], barn: [[.56, .86, .8, 3, 1.1, '#ffa658', .6]], husker: [[-.72, 1, .45, 2.6, .9, '#ffb45c']], mill: [[-.72, 1, .45, 2.6, .9, '#ffb45c']], kitchen: [[0, 1.5, .5, 3.2, 1.1, '#ffb870']], coop: [[.4, 1.12, .9, 2.4, .9, '#ffb45c']], oven: [[.1, .5, .75, 2.6, 1.2, '#ff9040']], charger: [[0, .3, 0, 1.9, .7, '#6fe0d0']] };
// ความสูงของเสารับไฟแต่ละเครื่อง
const MAST = { pump: .85, solar: 1, wind: 1.1, wheel: 1.2, biogen: 1.2, battery: 1.35, charger: .8, lamp: 1.1, street: 1.15, tower: 1.5, kitchen: 2.3, husker: 1.75, mill: 1.95, press: 1.45, oven: 1.7, packer: 1.25 };
const FS = [.34, .52, .76, 1]; // ขนาดผลสี่ช่วง ยึดกับกิ่งตลอด
const _pc = [];
const _c2 = new THREE.Color(1, 1, 1), _c3 = new THREE.Color();
