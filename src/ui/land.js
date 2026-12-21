// แผนที่ที่ดิน: ยกกล้องขึ้น ปักป้ายราคาบนผืนที่ซื้อได้ แตะป้ายเพื่อซื้อ
import { el } from './editor.js';
import { ic, coin } from './icons.js';
import { PLOTS } from '../data/terrain.js';
const v0 = (A) => A.view.gfx;
export class LandMode {
  constructor(app) { this.app = app; this.on = false; }
  // โฉนดสุ่ม: ไฟวิ่งวนผืนที่ติดกัน ช้าลงเรื่อยๆ แล้วหยุดที่ผืนที่ได้
  async spin() {
    const A = this.app, s = A.sim, L = PLOTS.filter((p) => s.onSale(p.id)); if (A.busy || s.s.coins < s.deedCost()) { s.buyRandom(); return; } this.open(true); this.wait = true; const win = s.buyRandom(); document.body.classList.add('rising'); this.look(L); const n = Math.max(12, L.length * 3), off = L.indexOf(win), st = ((off - n) % L.length + L.length) % L.length;
    for (let i = 0; i <= n; i++) { A.view.world.lots(L, L[(st + i) % L.length]); A.snd.play('click'); await new Promise((r) => setTimeout(r, 60 + Math.pow(i / n, 3) * 340)); } A.snd.play('unlock'); await new Promise((r) => setTimeout(r, 450)); this.reveal(win, true);
  }
  open(quiet) {
    const A = this.app; if (this.on || A.busy) return; A.ed.close(); A.hud.closeModal(); this.on = true; document.body.classList.add('land'); A.snd.play('page'); this.root = el('<div id="land"><div class="tags"></div><div class="lfoot"><p class="bhint"></p><button class="lever go"></button></div></div>'); const b = this.root.querySelector('.lfoot button'); b.innerHTML = `${ic('check')}<span>เสร็จแล้ว</span>`; b.onclick = () => this.close(); A.ui.append(this.root); if (!quiet) { this.render(); this.look(); }
  }
  look(more = []) { const o = [...PLOTS.filter((p) => this.app.sim.s.own.includes(p.id)), ...more], a = (f, k) => f(...o.map((p) => p[k])), x0 = a(Math.min, 'x0'), x1 = a(Math.max, 'x1'), y0 = a(Math.min, 'y0'), y1 = a(Math.max, 'y1'); this.app.view.gfx.focus((x0 + x1) / 2, -(y0 + y1) / 2 + 2.4, Math.min(58, 21 + Math.max(x1 - x0, (y1 - y0) * 1.3) * 1.05), 1.02, .18); }
  // แผ่นดินผุดขึ้นมา แล้วสรุปว่าเจออะไรบ้าง
  reveal(p, once) {
    const A = this.app, v = A.view; this.wait = true; document.body.classList.add('rising'); this.root.querySelector('.survey')?.remove(); v.world.lots([]); v.gfx.focus((p.x0 + p.x1) / 2, -(p.y0 + p.y1) / 2 + 1, 12 + Math.max(p.x1 - p.x0, p.y1 - p.y0), .78, .3); let n = 0; v.world.onLand = () => { if (n++ % 2 === 0) A.snd.play('fill'); };
    v.world.reveal(p, () => { v.world.onLand = null; A.snd.play('ready'); this.wait = false; if (this.on) this.report(p, once); });
  }
  report(p, once) {
    const A = this.app, o = A.sim.survey(p.id), L = [[o.plant, 'ช่องโล่งพร้อมใช้', 'พรวน ปลูก หรือสร้างได้เลย'], [o.tree, 'ต้นไม้', 'ตัดได้ไม้ไปสร้างของ'], [o.rock + o.stump, 'หินและตอไม้', 'เดินอ้อม หรือใช้ค้อนกับขวานเอาออก'], [o.thorn, 'พงหนาม', 'ต้องใช้ตีนตะขาบ ไอพ่นสูง หรือใช้ขวานถาง'], [o.water, 'ช่องน้ำ', 'ดินริมน้ำชุ่มเอง ข้ามด้วยสะพานหรือไอพ่น'], [o.pit, 'หลุมแห้ง', 'ถมให้เรียบ หรือขุดน้ำเข้ามาทำบ่อ'], [o.high, 'ชั้นที่สูง', 'ใช้ทางลาดหรือช่วงล่างที่ปีนได้'], [o.box, 'กล่องเสบียง', 'พาหุ่นไปเก็บ']].filter((x) => x[0]);
    v0(A).setShift(innerWidth < 900 ? 0 : 170, innerWidth < 900 ? innerHeight * .2 : 0);
    const e = el(`<div class="survey"><h3>${p.name}</h3><ul>${L.map(([n, t, h]) => `<li><b>${n}</b><span>${t}<small>${h}</small></span></li>`).join('')}</ul><button class="lever go">${ic('check')}<span>รับทราบ</span></button></div>`); e.querySelector('button').onclick = () => { e.remove(); v0(A).setShift(0, 0); document.body.classList.remove('rising'); A.snd.play('click'); if (once) this.close(); else { this.render(); this.look(); } }; this.root.append(e);
  }
  close() { if (!this.on || this.wait) return; this.app.view.world.lots([]); document.body.classList.remove('rising'); this.on = false; this.root.remove(); document.body.classList.remove('land'); this.app.snd.play('click'); this.app.view.home(); this.app.save(); }
  render() {
    const s = this.app.sim, T = this.root.querySelector('.tags'); T.innerHTML = ''; this.app.view.world.lots(PLOTS.filter((p) => s.onSale(p.id))); for (const p of PLOTS) { if (!s.onSale(p.id)) continue; const b = el(`<button class="plot ${s.questPlot() === p.id ? 'qp' : ''} ${s.s.coins < s.priceOf(p.id) ? 'poor' : ''}" data-plot="${p.id}"><b>${p.name}</b><span>${coin}${s.priceOf(p.id).toLocaleString()}</span><small>${p.x1 - p.x0 + 1} x ${p.y1 - p.y0 + 1} ช่อง</small></button>`); b._p = p; b.onclick = () => { if (!this.wait && s.buyLand(p.id)) this.reveal(p); }; T.append(b); }
    this.root.querySelector('.bhint').textContent = `เป็นเจ้าของ ${s.s.own.length} จาก ${PLOTS.length} ผืน ${T.children.length ? 'ซื้อได้เฉพาะผืนที่ติดกับที่ของเรา เลือกเองแพงกว่าโฉนดสุ่มหลายเท่า' : 'ครบทั้งดาวแล้ว'}`; this.tick();
  }
  tick() { if (!this.on) return; const v = this.app.view.gfx; for (const b of this.root.querySelectorAll('.plot')) { const p = b._p, [x, y] = v.project((p.x0 + p.x1) / 2, 1.2, -(p.y0 + p.y1) / 2); b.style.transform = `translate(${Math.max(64, Math.min(innerWidth - 64, x))}px,${Math.max(x < 380 ? 165 : 120, Math.min(innerHeight - 178, y))}px) translate(-50%,-50%)`; } }
}
