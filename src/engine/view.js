// เชื่อม sim กับโลก 3D: สร้างตัวละคร เล่นท่าทาง และเปลี่ยนเหตุการณ์เป็นเอฟเฟกต์
import { THREE, release, initMaterials, wind, damp, lerp, M, easeOutBack } from './kit.js';
import { Gfx } from './gfx.js';
import { World } from './world.js';
import { Field } from './field.js';
import { Fx } from './fx.js';
import { makeKitchen, makeCoop } from './models.js';
import { setLamps, Halo } from './light.js';
import { makeBot, makeDrone, makeTower } from './robots.js';
import { makePerson } from './people.js';
import { makeStructure } from './structures.js';
import { GarageStage } from './garage.js';
import { DEVICES } from '../data/blocks.js';
import { BUILDS, FACES } from '../data/builds.js';
import { cellAt, LIVE, levelH, liveH as LV } from '../data/terrain.js';
import { groundAt } from './world.js';
import { frameTalk, standing, tall, TALK } from './stage.js';
const LINKS = new Set(['pipe', 'upipe', 'drip', 'pole']);   // ของที่เป็นเส้นเชื่อม หน้า title ซ่อนทั้งเส้น

export const makeDevice = (id, fit) => { const t = DEVICES[id].type; return (t === 'bot' ? makeBot : t === 'drone' ? makeDrone : t === 'sprinkler' ? makeTower : t === 'kitchen' ? makeKitchen : makeCoop)(id, fit); };
const FIXT = new Set(['foi', 'mo', 'kuk']);   // เครื่องที่เป็นอาคาร ตั้งตรงที่ผู้เล่นวาง
const D2 = (k) => BUILDS[k]?.water;
const NPC_AT = { jaem: [2.4, 1.9], muek: [2.7, 1.9], toey: [1.4, 2.1], som: [2.9, 1.9], ta: [3.5, 2] };
const NPC_HOME = { ...NPC_AT };

const EYE = { yaw: .28, pitch: .72 };   // มุมกล้องตั้งต้น
export class View {
  async init(canvas, q, gl) { initMaterials(); this.light = new THREE.PointLight('#ffd9a0', 0, 16, 1.4); this.light.position.set(1.4, 3.2, 7); this.gfx = await new Gfx().init(canvas, q, gl); this.world = new World(this.gfx); this.field = new Field(this.gfx, this.world); this.fx = new Fx(this.gfx); this.gfx.scene.add(this.light); this.dev = {}; this.npc = {}; this.talk = null; this.tNight = 0; this.field.fx = this.fx; this.garage = new GarageStage(this.gfx); return this; }
  bind(sim) {
    this.sim = sim; for (const k of ['level', 'water', 'flooded', 'deck', 'owned']) LIVE[k] = (x, y) => sim[k](x, y); this.world.adopt(); this.gfx.night ??= 0; this.field.resize(); this.field.syncFinds(sim.s.found, sim.s.eg?.drops); for (const id of sim.crewIds()) this.spawn(id, true);
    if (sim.s.features.orders) this.world.board.visible = true; this.world.decor(sim.s.up);
    sim.on('device', ({ id }) => this.spawn(id)).on('expand', () => { this.home(); this.beacons(); })
      .on('fx', (d) => this.effect(d)).on('ripe', ({ x, y }) => this.fx.sparkle(x, .5, -y, 6)).on('quest', () => this.beacons()).on('progress', () => this.beacons())
      .on('upgrade', () => { this.world.decor(sim.s.up); }).on('unlock', (u) => { if (u.features?.includes('orders')) { this.world.board.visible = true; this.fx.sparkle(5.5, 1.3, 2.1, 24); } })
      .on('fail', ({ id }) => { const r = sim.rt[id]; r.msgT = 1; }).on('done', ({ id }) => this.dev[id]?.m.hop()).on('fit', ({ id }) => this.refit(id)).on('built', ({ x, y }) => { this.field.syncBuilds(sim, true); this.fx.dust(x, -y); }).on('shifted', ({ x, y }) => { this.field.syncBuilds(sim, true); this.fx.dust(x, -y); }).on('razed', ({ x, y }) => { this.field.syncBuilds(sim); this.fx.dust(x, -y); });
        this.field.syncBuilds(sim);
    sim.on('drops', () => this.field.syncFinds(sim.s.found, sim.s.eg?.drops)).on('drop', (f) => this.fx.sparkle(f.x, LV(f.x, f.y) + .6, -f.y, 30)).on('pest', () => this.field.syncPests(sim)).on('ev', () => this.field.syncPests(sim));
    sim.on('found', ({ f }) => { this.field.syncFinds(sim.s.found, sim.s.eg?.drops); this.fx.sparkle(f.x, LV(f.x, f.y) + .6, -f.y, 40); });
    sim.on('moved', ({ id }) => this.place(id));
    this.world.onVis = () => { this.field.gr = 0; this.field.resize(); this.field.syncBuilds(sim, !!this.world.rise); this.field.syncFinds(sim.s.found, sim.s.eg?.drops); this.field.syncPests(sim); };
    sim.on('land', ({ x, y }) => { this.world.reland(x, y); this.field.gr = 0; this.field.syncBuilds(sim); }).on('water', () => this.world.syncWater()).on('land', () => this.world.syncWater());
    this.beacons(); this.home(true);
  }
  // มุมที่ผู้เล่นหมุนไว้จำใน this.eye กล้องกลับไร่เมื่อไรก็กลับมามุมนี้ ส่วน home(true) ล้างกลับมุมตั้งต้น
  keepEye() { const r = this.gfx.rig, up = /\b(building|land)\b/.test(document.body.className); this.eye = { yaw: r.tyaw, pitch: up ? (this.eye || EYE).pitch : r.tpitch }; }   // ตอนก่อสร้างหรือดูโฉนด กล้องก้มเอง ไม่นับเป็นมุมที่ผู้เล่นเลือก
  // หมุนรอบจุดที่มองอยู่ทีละหนึ่งด้าน ถ้าค้างมุมเฉียงอยู่จะเข้าหาด้านถัดไปพอดี
  turn(d) { const r = this.gfx.rig, q = Math.PI / 2, n = (r.tyaw - EYE.yaw) / q; r.tyaw = EYE.yaw + q * (d > 0 ? Math.floor(n + .2) + 1 : Math.ceil(n - .2) - 1); this.keepEye(); }
  home(snap) { if (snap) this.eye = null; const { w, h } = this.sim.size, r = this.gfx.rig, big = Math.max(w, h), e = this.eye || EYE, a = e.yaw - EYE.yaw, s = Math.sin(a), c = Math.cos(a); this.gfx.focus((w - 1) / 2 - 1.4 * c + 1.2 * s, -h / 2 + 1.4 * s + 1.2 * c, 12 + big * 1.1, e.pitch, e.yaw); if (snap) { r.x = r.tx; r.z = r.tz; r.dist = r.tdist; r.yaw = r.tyaw; r.pitch = r.tpitch; } }
  spawn(id, quiet) {
    if (this.dev[id]) return; const t = DEVICES[id].type, m = makeDevice(id, this.sim.fit(id)); this.gfx.scene.add(m.g); m.g.userData.dev = id;
    if (t === 'bot') this.field.addDock(id, DEVICES[id].home[0], '#c9a24a'); if (m.pad) { m.pad.position.set(2, 0, 0); this.gfx.scene.add(m.pad); }
    this.dev[id] = { m, pop: quiet ? 1 : 0 }; this.place(id); if (!quiet) { const p = this.pos(id); this.fx.sparkle(p[0], 1, p[2], 30); }
  }
  place(id) { if (!FIXT.has(id) || !this.dev[id]) return; const g = this.dev[id].m.g, p = this.sim.devAt(id); g.visible = !!p; if (p) { g.position.set(p[0], LV(Math.floor(p[0]), Math.floor(p[1])), -p[1]); g.rotation.y = id === 'foi' ? 0 : -p[2] * Math.PI / 2; } }
  at(id) { const p = this.sim.devAt(id); return p ? [p[0], -p[1]] : [0, 0]; }
  // เปลี่ยนชิ้นส่วน: สร้างโมเดลใหม่แทนตัวเดิมตรงตำแหน่งเดิม
  refit(id) { const o = this.dev[id]; if (!o) return; const m = makeDevice(id, this.sim.fit(id)), g = o.m.g; m.g.position.copy(g.position); m.g.rotation.copy(g.rotation); m.g.userData.dev = id; this.gfx.scene.remove(g); release(g); g.traverse((q) => q.geometry?.dispose()); this.gfx.scene.add(m.g); o.m = m; if (m.pad) m.pad = null; }
  ghost(k, r, p, ok) { const id = k ? k + r : null; if (this.gh?.id !== id) { if (this.gh) { this.gfx.scene.remove(this.gh.g); this.gh.mats.forEach((q) => q.dispose()); release(this.gh.g); } this.gh = null; if (k) { const D = BUILDS[k], m = D.dev ? makeDevice(D.dev, this.sim.fit(D.dev)) : makeStructure(k, r, 5); if (D.dev && FACES.includes(k)) m.g.rotation.y = -r * Math.PI / 2; const [gw, gh] = this.sim.size2(k, r), mats = [];
          // เงาร่างโปร่งแสง จะได้ไม่ดูเหมือนมีของซ้ำสองชิ้นตอนย้ายหรือวาง (ของจริงยังอยู่ที่เดิมจนกว่าจะแตะวาง)
          m.g.traverse((o) => { if (!o.material) return; o.material = [o.material].flat().map((q) => { const c = q.clone(); c.transparent = true; c.opacity = .5; c.depthWrite = false; mats.push(c); return c; }); if (o.material.length === 1) o.material = o.material[0]; o.castShadow = false; o.renderOrder = 5; });
          this.gh = { k, g: m.g, id, mats, o: [(gw - 1) / 2, (gh - 1) / 2] }; this.gfx.scene.add(m.g); } } if (this.gh) { this.gh.g.visible = !!p; if (p) this.gh.g.position.set(p[0] + this.gh.o[0], (D2(this.gh.k) ? 0 : LV(...p)) + .05, -(p[1] + this.gh.o[1])); } this.field.setCursor(p, ok ? '#b8e08a' : '#e0684a'); }
  pos(id) { if (!this.dev[id]?.m.g.visible) return [0, 1, 0]; const g = this.dev[id].m.g.position; return [g.x, this.dev[id].m.head, g.z]; }
  beacons() { const s = this.sim, q = s.s.quest; let L = [], D = []; if (q.phase === 'active') s.goals().forEach((g, i) => { if (g.t === 'visit') { L = g.at; D = q.prog[i]; } }); this.field.setBeacons(L, D); }
  effect(d) {
    const x = d.x, z = -d.y, f = this.fx, Y = LV(d.x, d.y); if (Y > 0) { const n = f.ps.length; queueMicrotask(() => { for (let i = n; i < f.ps.length; i++) f.ps[i].y += Y; }); }
    if (d.ev === 'chop') { f.burst(x, .9, z, 22, { c: ['#8cc86c', '#b8dc80', '#c99a62'], s: .07, v: 1.6, up: 2, g: -5 }); } else if (d.ev === 'smash') { f.dust(x, z); f.burst(x, .35, z, 20, { c: ['#b9bcb4', '#8f948e', '#d9dad0'], s: .08, v: 1.7, up: 2.2, g: -8 }); } else if (d.ev === 'dripon') { for (const [a, b] of this.sim.waterNet.drips) for (let i = 0; i < 26; i++) { const q = i / 26 * 6.283, R = .5 + Math.random() * 1.9; f.p({ x: a + Math.sin(q) * .12, y: LV(a, b) + .6, z: -b + Math.cos(q) * .12, vx: Math.sin(q) * R, vy: 1.6, vz: Math.cos(q) * R, g: -5, s: .035, l: .9, c: i % 2 ? '#8fdcff' : '#d4f2ff' }); } } else if (d.ev === 'draw') { f.burst(x, .45, z, 24, { c: ['#8fdcff', '#d4f2ff', '#5cc4ee'], s: .05, v: 1.1, up: 1.9, g: -7 }); } else if (d.ev === 'ptree') { f.seeds(x, z); f.dust(x, z); } else if (d.ev === 'dig' || d.ev === 'fill' || d.ev === 'grub') { f.dust(x, z); f.burst(x, .1, z, 12, { c: ['#a5754c', '#c89a6a', '#8a5f3c'], s: .06, v: 1.2, up: 2.4, g: -8 }); } else if (d.ev === 'till') { f.dust(x, z); this.field.grow[cellAt(x, d.y)] = 0; } else if (d.ev === 'plant') f.seeds(x, z); else if (d.ev === 'fert') f.burst(x, .6, z, 26, { c: ['#f4d58a', '#8a5f38', '#fff0c0', '#6f4a2c'], s: .04, v: .9, up: 1.5, g: -6 }); else if (d.ev === 'water') f.splash(x, z);
    else if (d.ev === 'harvest') f.burst(x, .5, z, 9, { c: ['#7f9a52', '#a8b878', '#c9b060'], s: .05, v: 1, up: 2.4, g: -5 }); else if (d.ev === 'deliver') f.sparkle(d.at ? d.at[0] : -1, d.at ? .8 : 1.1, d.at ? -d.at[1] : 0, 12); else if (d.ev === 'take') f.sparkle(x, .9, z, 8); else if (d.ev === 'load' || d.ev === 'unload') f.burst((x + d.ax) / 2, .8, (z - d.ay) / 2, 8, { c: ['#f0d08a', '#fff0c8', '#e8b45c'], s: .045, v: .8, up: 1.8, g: -5 }); else if (d.ev === 'make') f.sparkle(x + .4, 1.5, z - .4, 14, ['#fff0c0', '#ffd870', '#ffffff']); else if (d.ev === 'pickup') f.sparkle(x, .8, z, 26);
    else if (d.ev === 'cook') f.sparkle(this.at('mo')[0], 1.9, this.at('mo')[1], 18); else if (d.ev === 'collect') { const p = this.at('kuk'), a = this.dev.kuk.m.g.rotation.y; f.sparkle(p[0] + Math.sin(a) * .7, .9, p[1] + Math.cos(a) * .7, 14, ['#fff0dc', '#ffe0a0', '#ffffff']); }
  }
  showNpc(id) { if (!id || DEVICES[id] || id === 'diary') { this.talk = id; return; } if (!this.npc[id]) { const m = makePerson(id); this.gfx.scene.add(m.g); this.npc[id] = { m, k: 0, on: false }; } for (const n in this.npc) if (n === id) { const o = this.npc[n]; if (!o.on) { o.on = true; const p = NPC_AT[id]; o.m.g.position.set(p[0], 0, p[1] + 3); o.wave = 1.6; } } this.talk = id; }
  // จัดฉากให้คนพูด: ย้ายจุดยืน หมุนกล้อง แล้วซ่อนของที่ยังบังอยู่จริงๆ จนคุยจบ
  stageTalk(id) {
    this.unhide(); const s = this.sim, g = this.gfx, asp = Math.min(1.9, Math.max(1, 1.25 / g.cam.aspect)), dev = !!DEVICES[id], R = dev ? TALK.dist : TALK.near, D = R * asp, prop = this.props(id), fix = FIXT.has(id) && !!this.dev[id], n = this.npc[id]; let spots, own, pitch = .14;
    if (dev) { const p = this.dev[id] ? this.pos(id) : [0, 1, 0], k = FIXT.has(id) && BUILDS[this.sim.bld(...(this.sim.devCell(id) || [0, 0]))?.k] ? this.sim.devCell(id) : null; pitch = .24; spots = [{ x: p[0], z: p[2], low: Math.max(.5, p[1] - .45), ty: Math.max(0, p[1] - .95), cost: 0 }]; own = k ? (x, y) => { const o = s.root(x, y); return !!o && o[0] === k[0] && o[1] === k[1]; } : (x, y) => x === Math.round(p[0]) && -y === Math.round(p[2]); }
    else if (n?.set) spots = [{ x: n.set[0], z: n.set[1], low: .55, ty: .35, cost: 0 }];
    else { const taken = Object.keys(this.npc).filter((k) => k !== id && this.npc[k].on).map((k) => NPC_AT[k]); spots = standing(s, NPC_HOME[id], (x, y) => this.world.seen(x, y), LV, taken, prop); if (!spots.length) spots = [{ x: NPC_AT[id][0], z: NPC_AT[id][1], low: .55, ty: .35, cost: 0 }]; }
    const F = frameTalk(s, spots, { yaw: .12 + (fix ? this.dev[id].m.g.rotation.y : 0), range: fix ? 1 : 9, lift: fix ? .14 : 9, pitch, D, lv: LV, own, prop }), p = F.p; if (!dev && n && !n.set) { n.set = [p.x, p.z]; NPC_AT[id] = n.set; n.m.g.position.set(p.x + Math.sin(F.yaw + 1.2) * 1.6, 0, p.z + Math.cos(F.yaw + 1.2) * 1.6); }
    g.focus(p.x, p.z, R, F.pitch, F.yaw); g.rig.ty = p.ty; g.setShift(0, g.h * .07); this.hideCut(F, p, D); return F;
  }
  // ของตกแต่งที่ไม่อยู่ในผัง (กระดานงาน ป้ายไร่) กินช่องไหน สูงเท่าไร
  props(id) {
    const H = {}, W = this.world, b = new THREE.Box3(); for (const o of [W.board, W.signG, W.mail]) if (o?.visible && o.parent) { b.setFromObject(o); if (b.isEmpty()) continue; for (let x = Math.round(b.min.x); x <= Math.round(b.max.x); x++) for (let z = Math.round(b.min.z); z <= Math.round(b.max.z); z++) H[x + ',' + -z] = Math.max(H[x + ',' + -z] || 0, b.max.y); }
    const put = (x, y) => { const k = Math.round(x) + ',' + Math.round(y); H[k] = Math.max(H[k] || 0, 1.5); }; for (const k in this.dev) if (k !== id && this.sim.rt[k]?.type === 'bot') put(this.sim.rt[k].x, this.sim.rt[k].y); for (const n in this.npc) if (n !== id && this.npc[n].on) put(NPC_AT[n][0], -NPC_AT[n][1]);
    return (x, y) => H[x + ',' + y] || 0;
  }
  hideCut(F, p, D) {
    const H = this.hid = [], off = (o) => { if (o && o.visible) { o.visible = false; H.push(o); } };
    for (const [x, y] of F.cut) { const o = this.sim.root(x, y); if (!o) continue; off(this.field.bl[o.join()]?.g); const k = this.sim.bld(...o)?.k, d = k && BUILDS[k].dev; if (d && this.dev[d]) off(this.dev[d].m.g); }
    const W = this.field.wireM; if (!W) return; const a = new THREE.Vector3(p.x + Math.sin(F.yaw) * Math.cos(F.pitch) * D, p.ty + Math.sin(F.pitch) * D + TALK.up, p.z + Math.cos(F.yaw) * Math.cos(F.pitch) * D), R = new THREE.Raycaster(), sx = Math.cos(F.yaw), sz = -Math.sin(F.yaw); W.updateMatrixWorld();
    for (let j = 0; j < 12; j++) for (const i of [-1, -.5, 0, .5, 1]) { const b = new THREE.Vector3(p.x + sx * i * .6, p.ty + j * .11, p.z + sz * i * .6).sub(a), L = b.length(); R.set(a, b.normalize()); R.far = L - .5; if (R.intersectObject(W, false).length) { off(W); for (const o of this.field.leds || []) off(o); return; } }
  }
  // หน้า title: ซ่อนสิ่งก่อสร้าง เครื่องจักร และสายไฟรอบที่ชาร์จกับระหว่างกล้องถึงที่ชาร์จ ให้เห็นหุ่นโล่งๆ (กดเล่นแล้ว unhide คืนทั้งหมด) เรียกทุกเฟรมเพราะสายไฟกับอาคารสร้างใหม่ได้ระหว่างอยู่หน้า title
  clearTitle() {
    this.unhide(); const H = this.hid = [], off = (o) => { if (o && o.visible) { o.visible = false; H.push(o); } }, seen = new Set();
    for (let y = -9; y <= 3; y++) for (let x = -8; x <= 8; x++) { const o = this.sim.root(x, y); if (!o || seen.has(o.join())) continue; seen.add(o.join()); off(this.field.bl[o.join()]?.g); const k = this.sim.bld(...o)?.k, d = k && BUILDS[k].dev; if (d && this.dev[d]) off(this.dev[d].m.g); }
    /* ท่อกับเสาไฟซ่อนทั้งแผนที่ ไม่งั้นช่วงที่อยู่นอกโซนจะลอยค้างโดยไม่มีอะไรให้ต่อ */ for (const key in this.field.bl) if (LINKS.has(this.field.bl[key].k)) off(this.field.bl[key].g);
    off(this.field.wireM); for (const o of this.field.leds || []) off(o);
  }
  unhide() { for (const o of this.hid || []) o.visible = true; this.hid = null; }
  hideNpcs() { this.unhide(); this.gfx.setShift(0, 0); for (const n in this.npc) if (this.npc[n].set) { this.npc[n].set = null; } this.talk = null; for (const n in this.npc) this.npc[n].on = false; }
  crowd() { const P = [['jaem', -1, 2.9], ['muek', .1, 3.3], ['ta', 1.4, 2.8], ['toey', 2.6, 3.3], ['som', 3.8, 2.9]]; for (const [n, x, z] of P) { this.showNpc(n); NPC_AT[n] = [x, z]; this.npc[n].wave = 99; } this.party = 16; this.talk = null; }
  npcAt(n) { const p = NPC_AT[n]; return [p[0], 1, p[1]]; }
  actorPos(id) { const k = this.sim.s.devs[id]?.k; if (k) { const r = this.sim.rt[id], [w, h] = this.sim.size2(k, this.sim.bld(r.x, r.y)?.r); return [r.x + (w - 1) / 2, 1, -r.y - (h - 1) / 2]; } if (this.dev[id]) return this.pos(id); const n = this.npc[id]; return n ? [n.m.g.position.x, n.m.head, n.m.g.position.z] : null; }
  // แสงกลางคืนทั้งหมด: สิ่งก่อสร้าง ตะเกียงที่ลังหลัก ไฟหน้าหุ่น วงแหวนโดรน
  lamplight(s, g) {
    const n = g.night || 0, L = [...(this.field.lamps || [])]; if (n > .03) {
      L.push({ x: -.47, y: .95, z: .55, r: 4.4, k: 1.7 * n, c: '#ffa658', h: .7 });
      for (const id in this.dev) { const o = this.dev[id], T = DEVICES[id].type, G = o.m.g; if (!G.visible || (s.uses(id) && s.batt(id) <= 0)) continue; const p = G.position, a = G.rotation.y, up = o.m.lift || 0;
        if (T === 'bot') { const dx = Math.sin(a), dz = Math.cos(a); L.push({ x: p.x + dx * .42, y: p.y + up + .34, z: p.z + dz * .42, r: 5, k: 3 * n, c: '#fff0cc', dx: dx * .955, dy: -.295, dz: dz * .955, cone: .62, h: .45 }, { x: p.x + dx * .7, y: p.y + up + 1, z: p.z + dz * .7, r: 1.7, k: .45 * n, c: '#ffd9a0' }); }
        else if (T === 'drone') L.push({ x: p.x, y: p.y - .45, z: p.z, r: 2.8, k: 1.1 * n, c: '#8ff0ff' }); }
    } setLamps(L, g.rig.x, g.rig.z); this.halo ||= new Halo(g.scene); this.halo.tick(L, n, g.cam);
  }
  // ช่องที่ชี้อยู่ ไล่จากที่สูงลงมา เพราะผาบังช่องข้างหลังได้
  // หลุมนับจากปากหลุม แตะตรงไหนในปากหลุมก็ได้ช่องนั้น ไม่ว่าจะลึกแค่ไหน
  cellRay(o) { for (let l = 3; l >= 0; l--) { const h = levelH(l), t = -(o.origin.y - h - .04) / o.direction.y; if (t <= 0) continue; const x = Math.round(o.origin.x + o.direction.x * t), y = Math.round(-(o.origin.z + o.direction.z * t)), e = LIVE.water(x, y) ? 0 : LIVE.level(x, y); if (!LIVE.owned(x, y)) continue; if (e === l || l === 0 && e < 0) return [x, y]; } return null; }
  // สิ่งปลูกสร้างที่นิ้วแตะโดนตัวจริงๆ (ไม่ใช่ช่องพื้นที่อยู่ข้างหลังมัน) คืนช่องหลักของมัน
  pickBuild(px, py, mesh) {
    const rc = this.gfx.ray(px, py), B = Object.values(this.field.bl).filter((b) => b.g.visible), D = [...FIXT].filter((id) => this.dev[id] && this.sim.devAt(id)), h = rc.intersectObjects([...B.map((b) => b.g), ...D.map((id) => this.dev[id].m.g)], true)[0];
    if (h) { let o = h.object; while (o) { const b = B.find((q) => q.g === o), d = D.find((id) => this.dev[id].m.g === o); if (b) return [b.x, b.y]; if (d) return this.sim.devCell(d).slice(0, 2); o = o.parent; } }
    // ต้นไม้กับพงหนามวาดเป็นชุดเดียว เทียบแสงกับทรงกลมพุ่มไม้แทน แตะที่ยอดไม้ก็ได้ต้นนั้น
    if (!mesh) { let best = null, bt = 1e9; const v = this._pv ||= rc.ray.origin.clone(); (this.field.woods || []).forEach((L, i) => { for (const [x, h, y] of L) { const r = i < 4 ? .46 : .4; v.set(x, h + (i < 4 ? .95 : .25), -y); if (rc.ray.distanceSqToPoint(v) > r * r) continue; const t = v.distanceTo(rc.ray.origin); if (t < bt) { bt = t; best = [x, y]; } } }); if (best) return best; }
    if (mesh) return null; const p = this.cellRay(rc.ray); return p && this.sim.root(...p);
  }
  pick(px, py) {
    const rc = this.gfx.ray(px, py), L = Object.entries(this.dev).map(([id, d]) => d.m.g); const h = rc.intersectObjects(L, true)[0]; if (h) { let o = h.object; while (o && !o.userData.dev) o = o.parent; if (o) return { dev: o.userData.dev }; }
    if (this.world.board.visible && rc.intersectObject(this.world.board)[0]) return { board: true }; if (rc.intersectObject(this.world.crate)[0]) return { crate: true };
    const p = this.cellRay(rc.ray); return p && this.sim.inside(...p) ? { cell: p } : null;
  }
  tick(dt, sdt) {
    const s = this.sim, g = this.gfx; g.updateCam(dt); g.updateSky(s, dt); wind.value = damp(wind.value, 1 + (g.rainK || 0) * 1.4, 2, dt);
    const ctx = { ground: groundAt, over: (x, y) => { x = Math.round(x); y = Math.round(y); return this.sim.cell(x, y)?.b ? tall(this.sim, x, y, () => 0) : 0; }, camYaw: g.rig.yaw, wave: this.talk, night: g.night };
    if (this.garage.on) { this.garage.tick(dt); return; } let pulse = 0;
    for (const id in this.dev) {
      const d = this.dev[id], r = s.rt[id]; if (r.msgT > 0) r.msgT -= dt; if (d.pop < 1) { d.pop = Math.min(1, d.pop + dt * 1.5); d.m.g.scale.setScalar(Math.max(.01, easeOutBack(d.pop))); } ctx.cap = s.bagCap(id); d.m.tick(dt, r, ctx, s); const a = r.act;
      if (s.s.features.power && s.uses(id) && s.batt(id) < 99 && !a?.op?.match(/fwd|back|home|seek/) && s.plugAt(id, r.x, r.y) && Math.random() < dt * 9) this.fx.p({ x: r.x + (Math.random() - .5) * .6, y: d.m.g.position.y + .2, z: -r.y + (Math.random() - .5) * .6, vy: 1.2, s: .035, l: .6, c: s.s.pw > 0 ? '#b8ffe8' : '#ffd27a', k: 1 });
      if (a?.op === 'water' && Math.random() < dt * 40) this.fx.p({ x: r.x + (Math.random() - .5) * .3, y: d.m.g.position.y + (r.type === 'drone' ? -.3 : .35), z: -r.y + (Math.random() - .5) * .3, vy: -1, s: .03, l: .4, c: '#8fdcff' });
      if (a?.op === 'spray' && !a.fail) { pulse = a.b.z; const [z0, w0, z1, w1] = s.zoneRect(a.b.z) || [0, 0, 1, 1], n = Math.min(12, Math.ceil(dt * 320)); for (let i = 0; i < n; i++) { const ya = d.m.nozzle.rotation.y, p = d.m.g.position; this.fx.jet([p.x + Math.sin(ya) * .2, d.m.spout, p.z + Math.cos(ya) * .2], [z0 + Math.random() * (z1 - z0 + 1) - .5, .1, -(w0 - .5 + Math.random() * (w1 - w0 + 1))]); } }
      if (d.m.jets && Math.random() < dt * (r.gen ? 16 : 4)) { const j = d.m.jets[(Math.random() * d.m.jets.length) | 0], v = new THREE.Vector3(j[0], j[1] + (d.m.lift || 0), j[2]).applyMatrix4(d.m.g.matrixWorld); this.fx.p({ x: v.x + (Math.random() - .5) * .2, y: v.y, z: v.z + (Math.random() - .5) * .2, vy: -.5, g: .3, s: .03, l: .5, c: '#d8f8ff', k: 1 }); }
      if (d.m.smoke && (r.type === 'bot' ? !!r.gen : a?.op === 'cook' && !a.fail) && Math.random() < dt * (r.type === 'bot' ? 3 : 5)) { const v = new THREE.Vector3(...d.m.smoke).applyMatrix4((d.m.body || d.m.g).matrixWorld); this.fx.p({ x: v.x, y: v.y, z: v.z, vx: .2, vy: r.type === 'bot' ? .5 : .9, g: .1, s: r.type === 'bot' ? .035 : .075, l: 1.3, c: r.type === 'bot' ? '#6f6c66' : '#cfc9bd', k: 2 }); }
    }
    for (const n in this.npc) { const o = this.npc[n]; o.k = damp(o.k, o.on ? 1 : 0, 4, dt); o.m.g.visible = o.k > .02; const p = NPC_AT[n], G = o.m.g; if (!o.m.g.visible) continue; const tz = p[1], dx = p[0] - G.position.x, dz = tz - G.position.z, di = Math.hypot(dx, dz); if (di > .03) { const v = Math.min(di, dt * 2.6); G.position.x += dx / di * v; G.position.z += dz / di * v; } const s0 = G.userData.s ||= G.scale.x; G.scale.setScalar(s0 * Math.max(.01, o.k)); o.wave = Math.max(0, (o.wave || 0) - dt); G.rotation.y = di > .1 ? Math.atan2(dx, dz) : g.rig.yaw; G.position.y = 0; o.m.tick(dt, this.talk === n && this.speaking, o.wave > 0); }
    this.light.intensity = damp(this.light.intensity, this.party > 0 ? 24 : this.talk && this.npc[this.talk] ? 2 + g.night * 16 : 0, 4, dt);
    if (this.party > 0) { this.party -= dt; if (Math.random() < dt * 2.4) this.fx.fireworks(Math.random() * 22 - 8, 5 + Math.random() * 3, -14 - Math.random() * 8); }
    this.field.tick(dt, s, pulse); this.world.tick(dt, g.night); this.world.writeSign(s.s.farm == null && s.s.quest.i === 0 && s.s.quest.phase === 'intro' ? '' : s.farmName);   /* ป้ายว่างจนกว่าเนื้อเรื่องจะให้ตั้งชื่อ */ this.world.tickRise(dt, this.fx); this.lamplight(s, g); this.fx.tick(dt, s, g.night, { x: g.rig.x, z: g.rig.z }); g.render();
  }
}
