// หน้าอู่: เลือกเครื่อง เลือกหมวด ประกอบและใส่ชิ้นส่วน หมุนดูรอบตัว และประกอบหุ่นตัวใหม่
import { el } from './editor.js';
import { ic, coin } from './icons.js';
import { PARTS, SLOTS, DEFAULT_FIT, partFrom, partCost, fxText, canText, fitFx } from '../data/parts.js';
import { DEVICES } from '../data/blocks.js';
export class Garage {
  constructor(app) { this.app = app; this.on = false; this.slot = 'hull'; this.dirty = new Set(); }
  get sim() { return this.app.sim; }
  open(id) {
    const A = this.app; if (this.on || A.busy) return; A.ed.close(); A.hud.closeModal(); A.build.close(); this.on = true; this.id = id && this.sim.s.devs[id] ? id : 'fueang'; document.body.classList.add('garage'); A.snd.play('unlock'); this.sim.s.got = 0; A.hud.menuState();
    const r = this.root = el(`<div id="garage"><div class="gdrag"></div><div class="ghead"><small></small><h2></h2><div class="gstat"></div></div><div class="gbots"></div><section class="gpanel"><header><h3>ชิ้นส่วน</h3><button class="rbtn" id="g-close" aria-label="ออกจากอู่">${ic('close')}</button></header><div class="gslots"></div><div class="gparts"></div></section></div>`); A.ui.append(r);
    const d = r.querySelector('.gdrag'), st = A.view.garage; d.onpointerdown = (e) => { d.setPointerCapture(e.pointerId); this.px = e.clientX; }; d.onpointermove = (e) => { if (this.px != null) { st.drag(e.clientX - this.px); this.px = e.clientX; } }; d.onpointerup = d.onpointercancel = () => { this.px = null; }; d.onwheel = (e) => st.zoom(Math.exp(Math.sign(e.deltaY) * .1)); r.querySelector('#g-close').onclick = () => this.close();
    st.open(this.id, this.sim.fit(this.id)); this.layout(); this.select(this.id, true);
  }
  layout() { const w = this.root?.querySelector('.gpanel').offsetWidth || 0; const t = innerWidth < 820; this.app.view.garage.tsh = t ? 0 : w / 2 - 30; this.app.view.garage.shy = t ? innerHeight * .2 : 0; }
  close() {
    if (!this.on) return; this.on = false; this.root.remove(); this.root = null; this.app.view.garage.close(); document.body.classList.remove('garage'); this.app.snd.play('click'); this.sim.s.newParts = []; this.app.hud.menuState(); this.app.save();
    (async () => { for (const id of [...this.dirty]) { this.dirty.delete(id); this.app.img[id] = await this.app.studio.device(id, this.sim.fit(id)); } this.app.hud.renderDevs(); })();
  }
  slots() { return Object.keys(SLOTS).filter((s) => s in DEFAULT_FIT[this.id]); }
  select(id, first) { if (id !== this.id || first) { if (!first) { this.app.snd.play('click'); this.app.view.garage.open(id, this.sim.fit(id)); } this.id = id; } if (!this.slots().includes(this.slot)) this.slot = this.slots()[0]; this.render(); }
  render(keep) {
    const s = this.sim, r = this.root, id = this.id, D = DEVICES[id], I = this.app.img, fit = s.fit(id), bot = D.type === 'bot', sc = r.querySelector('.gparts').scrollTop;
    r.querySelector('.ghead small').textContent = D.role; r.querySelector('.ghead h2').textContent = s.nameOf(id); const fx = fitFx(fit), G = r.querySelector('.gstat'); G.innerHTML = '';
    if (bot) for (const [n, v, max, t] of [['เดิน', 1 + fx.move + .25 * (s.s.up.speed || 0), 2.4, 'x'], ['งานแปลง', 1 + fx.work + .25 * (s.s.up.speed || 0), 2.2, 'x'], ['พรวน', 1 + fx.work + fx.till + .25 * (s.s.up.speed || 0), 2.9, 'x'], ['ความจุ', s.bagCap(id), 60, ''], ['ประหยัดไฟ', 1 + fx.save, 1.6, 'x']]) G.append(el(`<div><span>${n}</span><u style="--p:${Math.min(1, v / max)}"></u><b>${t ? v.toFixed(2) + t : v}</b></div>`));
    if (bot) G.append(el(`<p class="can">${ic('flag')}${canText(fx)}</p>`));
    const B = r.querySelector('.gbots'); B.innerHTML = ''; for (const d of s.crewIds()) { const b = el(`<button class="dev ${['kitchen', 'coop'].includes(DEVICES[d].type) ? 'hut' : ''} ${d === id ? 'sel' : ''}" data-g="${d}"><div class="pic"><img src="${I[d]}" alt=""></div><span>${s.nameOf(d)}</span></button>`); b.onclick = () => this.select(d); B.append(b); }
    if (s.s.features.crew && s.nextBot()) { const [n, c] = s.nextBot(), full = s.bots().length >= s.botLimit, b = el(`<button class="dev new" id="g-new" ${full || s.s.coins < c ? 'disabled' : ''}>${full ? `<b>เต็มแล้ว ${s.bots().length}/${s.botLimit}</b>เพิ่มระดับไร่เพื่อรับหุ่นอีก` : `<b>ประกอบ ${s.nameOf(n)}</b><span>${coin} ${c}</span>หุ่นไถ ${s.bots().length}/${s.botLimit}`}</button>`); b.onclick = () => { const x = s.buyBot(); if (x) { this.app.snd.play('ready'); this.select(x); } }; B.append(b); }
    const T = r.querySelector('.gslots'); T.innerHTML = ''; for (const k of this.slots()) { const b = el(`<button data-slot="${k}" class="${k === this.slot ? 'on' : ''}">${SLOTS[k].name}</button>`); b.onclick = () => { this.slot = k; this.app.snd.play('click'); this.app.view.garage.look(k); this.render(); }; T.append(b); }
    const P = r.querySelector('.gparts'); P.innerHTML = ''; for (const p of PARTS.filter((x) => x.slot === this.slot)) {
      const left = s.partsFree(p.id), own = left > 0, on = fit[p.slot] === p.key, sale = !own && !on && s.open(p), can = s.paint(p.id), W = own || on || can ? [] : s.wearers(p.id);
      const pic = p.slot === 'paint' ? `<div class="sw" style="--a:${p.a};--b:${p.b}"><i></i></div>` : p.slot === 'light' ? `<div class="sw lt" style="--a:${p.a}"><i></i></div>` : I['p:' + p.id] ? `<img src="${I['p:' + p.id]}" alt="">` : '<div class="sw"></div>';
      const b = el(`<button class="part ${on ? 'on' : ''} ${own || on ? '' : 'lock'} ${sale ? 'sale' : ''}" data-part="${p.id}">${pic}<b>${p.name}</b><small>${p.desc}</small>${p.fx ? `<span class="fxt">${fxText(p.fx)}</span>` : ''}${W.length ? `<span class="fxt by">${W.map((d) => s.nameOf(d)).join(', ')} ใส่อยู่</span>` : ''}<span class="act">${on ? `${ic('check')}${p.slot === 'paint' ? 'ทาอยู่' : 'ใส่อยู่'}` : own ? (can ? `ทาสีนี้ (เหลือ ${left} กระป๋อง)` : `${p.slot === 'paint' ? 'ทาสีนี้' : 'ใส่ชิ้นนี้'}${left < 1e9 ? ` (ว่าง ${left})` : ''}`) : sale ? `${coin}${partCost(p).toLocaleString()} ซื้อที่ร้าน` : W.length ? 'ถอดจากตัวนั้นก่อน' : `${ic('lock')}${p.from != null && !p.gift ? 'ของยังไม่เข้าร้าน' : partFrom(p)}`}</span></button>`);
      b.onclick = () => { if (on) return; if (sale) { this.close(); this.app.hud.tab = 'parts'; this.app.hud.open('shop'); document.querySelector(`[data-buy="${p.id}"]`)?.scrollIntoView({ block: 'center' }); return; } if (!own) { this.app.snd.play('fail'); return; } if (s.equip(id, p.id)) { this.dirty.add(id); this.app.snd.play('drop'); this.app.view.garage.show(id, s.fit(id), true); this.app.view.garage.look(p.slot); this.render(true); } }; P.append(b);
    } P.scrollTop = keep ? sc : 0;
  }
  tick() { if (this.on && this.lw !== innerWidth) { this.lw = innerWidth; this.layout(); } }
}
