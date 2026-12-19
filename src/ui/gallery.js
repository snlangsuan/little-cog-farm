// สมุดโมเดล: ดูของทุกชิ้นในเกมแบบ 3D หมุนได้ ซูมได้ พืชเลื่อนดูได้ตั้งแต่ต้นกล้าจนสุก
import { nameNow } from '../data/names.js';
import { el } from './editor.js';
import { ic } from './icons.js';
import { THREE, M } from '../engine/kit.js';
import { cropGeo, fruitAt, sproutGeo, itemMesh, makeHen } from '../engine/models.js';
import { makeStructure } from '../engine/structures.js';
import { makePerson } from '../engine/people.js';
import { makeDevice } from '../engine/view.js';
import { CROPS, ITEMS, itemName } from '../data/items.js';
import { BUILDS } from '../data/builds.js';
import { DEVICES } from '../data/blocks.js';
import { DEFAULT_FIT } from '../data/parts.js';
import { CAST } from '../data/story.js';
const G = THREE.Group, FS = [.34, .52, .76, 1], sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NOFX = new Proxy(() => {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : NOFX), set: () => true, apply: () => 0 });
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
export const GROUPS = {
  crop: ['พืช', () => Object.keys(CROPS).map((k) => [k, CROPS[k].name, k])],
  item: ['ผลผลิต', () => Object.keys(ITEMS).map((k) => [k, itemName(k), k])],
  bot: ['หุ่น', () => Object.keys(DEVICES).map((k) => [k, nameNow(k), k])],
  build: ['สิ่งก่อสร้าง', () => Object.keys(BUILDS).filter((k) => !BUILDS[k].hide && !BUILDS[k].dev && !['tree', 'thorn'].includes(k)).map((k) => [k, BUILDS[k].name, 'b:' + k])],
  life: ['ไก่และผู้คน', () => [['hen0', 'แม่ไก่', 's:hens'], ...['jaem', 'muek', 'toey', 'som', 'ta'].map((k) => [k, CAST[k]?.name || k, k])]],
};
// คืน { g, tick, grow? }
export function makeModel(cat, k) {
  if (cat === 'crop') {
    const q = cropGeo(k, 1), g = new G(), body = mesh(q.body, M.plant), fr = FS.map((s) => mesh(fruitAt(q.fruit, s), M.plant)), sp = mesh(sproutGeo(), M.plant); g.add(body, ...fr, sp);
    return { g, box: [1.15, .42], grow(t) { const s = .3 + .7 * sm(.1, 1, t), f = sm(.7, 1, t), st = t > .7 ? Math.min(3, f * 4 | 0) : -1; sp.visible = t < .16; sp.scale.setScalar((.5 + t * 5) * 1.35); body.visible = t >= .16; body.scale.setScalar(s); fr.forEach((m, i) => { m.visible = i === st; m.scale.setScalar(s); }); } };
  }
  if (cat === 'item') return { g: itemMesh(k) };
  if (cat === 'bot') { const m = makeDevice(k, DEFAULT_FIT[k]); return { g: m.g, tick: (dt, rt) => m.tick(dt, rt, { stage: true, camYaw: 0, night: 1 }) }; }
  if (cat === 'build') { const m = makeStructure(k, 0, 3); let t = 0; return { g: m.g, tick: (dt) => m.tick?.(t += dt, NOFX, 0, 0, 0, { day: .25, wind: .7, wheel: 1, bio: true, lvl: .8 }) }; }
  if (k.startsWith('hen')) { const h = makeHen(+k[3]); let t = 0; return { g: h.g, tick: (dt) => { t += dt; const p = t % 9; h.pose(t, p < 3 ? 1 : 0, p > 4 && p < 7 ? Math.max(0, Math.sin(t * 4.5)) : 0); } }; }
  const m = makePerson(k); return { g: m.g, tick: (dt) => m.tick(dt) };
}
export class Gallery {
  constructor(app) { this.app = app; this.on = false; this.cat = 'crop'; this.at = {}; }
  open() {
    const A = this.app; if (this.on) return; A.ed.close(); A.hud.closeModal(); this.on = true; document.body.classList.add('garage'); A.snd.play('unlock'); const st = A.view.garage;
    const r = this.root = el(`<div id="garage" class="gal"><div class="gdrag"></div><div class="ghead"><small></small><h2></h2><p class="tri"></p></div><label class="grow"><span>ต้นกล้า</span><input type="range" min="0.02" max="1" step="0.01" value="1" aria-label="ช่วงการเติบโต"><span>สุก</span></label><section class="gpanel"><header><h3>สมุดโมเดล</h3><button class="rbtn" id="gal-close" aria-label="ปิดสมุดโมเดล">${ic('close')}</button></header><div class="gslots"></div><div class="gparts"></div></section></div>`); A.ui.append(r);
    const d = r.querySelector('.gdrag'); d.onpointerdown = (e) => { d.setPointerCapture(e.pointerId); this.px = e.clientX; }; d.onpointermove = (e) => { if (this.px != null) { st.drag(e.clientX - this.px); this.px = e.clientX; } }; d.onpointerup = d.onpointercancel = () => { this.px = null; }; d.onwheel = (e) => st.zoom(Math.exp(Math.sign(e.deltaY) * .1));
    r.querySelector('#gal-close').onclick = () => this.close(); r.querySelector('input').oninput = (e) => this.m?.grow?.(+e.target.value);
    const t = innerWidth < 820; st.tsh = t ? 0 : r.querySelector('.gpanel').offsetWidth / 2 - 30; st.shy = t ? innerHeight * .2 : 0; this.tab(this.cat);
  }
  tab(c) {
    this.cat = c; const r = this.root, T = r.querySelector('.gslots'), P = r.querySelector('.gparts'), L = GROUPS[c][1](); T.innerHTML = P.innerHTML = '';
    for (const k in GROUPS) { const b = el(`<button class="${k === c ? 'on' : ''}" data-c="${k}">${GROUPS[k][0]}</button>`); b.onclick = () => { this.app.snd.play('click'); this.tab(k); }; T.append(b); }
    for (const [k, n, i] of L) { const b = el(`<button class="part" data-k="${k}"><img src="${this.app.img[i] || this.app.img['m:build']}" alt=""><b>${n}</b></button>`); b.onclick = () => { this.app.snd.play('click'); this.pick(k); }; P.append(b); } this.pick(this.at[c] || L[0][0]);
  }
  pick(k) {
    const r = this.root, st = this.app.view.garage; this.at[this.cat] = k; r.querySelectorAll('.part').forEach((b) => b.classList.toggle('on', b.dataset.k === k)); const L = GROUPS[this.cat][1]().find((q) => q[0] === k);
    const m = this.m = makeModel(this.cat, k); r.querySelector('.grow').hidden = !m.grow; r.querySelector('input').value = 1; m.grow?.(1); for (let i = 0; i < 3; i++) m.tick?.(.05, st.idle); st.openModel(m);
    let n = 0; m.g.traverse((o) => { if (o.geometry) { let v = o.visible; for (let q = o.parent; q && q !== m.g; q = q.parent) v &&= q.visible; if (v) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
    r.querySelector('.ghead small').textContent = GROUPS[this.cat][0]; r.querySelector('.ghead h2').textContent = L[1]; r.querySelector('.tri').textContent = `${Math.round(n).toLocaleString()} สามเหลี่ยม`;
  }
  close() { if (!this.on) return; this.on = false; this.root.remove(); this.app.view.garage.close(); document.body.classList.remove('garage'); this.app.snd.play('click'); }
}
