// กระดานต่อบล็อก: ลากจากกล่องบล็อกมาต่อ ลากสลับ ลากทิ้ง และปรับค่าในบล็อก
import { tx } from '../data/names.js';
import { rebase } from '../data/rebase.js';
import { BLOCKS, CATS, CONDS, SEEKS, AHEAD, AXES, CMPS, DEVICES, blockName, makeBlock, cloneBlocks, countBlocks, walk } from '../data/blocks.js';
import { MARKS } from '../data/builds.js';
import { MACH, HOPPER, takes, outsOf } from '../data/factory.js';
import { BUILDS } from '../data/builds.js';
import { PRODS, FEEDS } from '../data/items.js';
import { CROPS, DISHES, ITEMS, ZONES, itemName } from '../data/items.js';
import { ic } from './icons.js';

export const el = (h) => { const t = document.createElement('template'); t.innerHTML = tx(h).trim(); return t.content.firstElementChild; };
const ZN = ['', 'โซน ก', 'โซน ข', 'โซน ค', 'โซน ง'];

export class Editor {
  constructor(app) {
    this.app = app; this.id = null; this.undoS = {};
    this.root = el(`<section id="editor" aria-label="กระดานคำสั่ง">
      <i class="scr a"></i><i class="scr b"></i><i class="scr c"></i><i class="scr d"></i>
      <header><img class="pt" alt=""><div class="nm"><button class="ren" title="แตะเพื่อตั้งชื่อ"><b></b>${ic('pen')}</button><small></small></div><div class="slots" title="แต่ละแท็บเก็บคำสั่งคนละชุด ลากบล็อกมาวางบนเลขเพื่อคัดลอกไปแท็บนั้น"></div><button class="rbtn" id="btn-fit" title="แต่งเครื่องนี้ในอู่" aria-label="แต่งเครื่องนี้ในอู่">${ic('wrench')}</button><button class="rbtn" id="btn-close" aria-label="ปิดกระดาน">${ic('close')}</button></header>
      <div class="teach" hidden>${ic('bulb')}<div><small></small><b></b><i></i></div><u></u></div>
      <div class="queue" hidden><div class="qi"></div><div class="qm"><u><i></i></u><b></b></div><div class="qo"></div></div>
      <div class="wtr" hidden></div>
      <div class="bench"><aside class="tray"><div class="trayin"></div><div class="bin">${ic('trash')}<span>วางตรงนี้เพื่อทิ้ง</span></div></aside><div class="board"><div class="mat"></div><div class="mark"></div></div><p class="oldrun" hidden>หุ่นยังทำคำสั่งชุดเดิมอยู่ กด "ใช้ชุดใหม่" เมื่อพร้อมเปลี่ยน</p></div>
      <footer><button class="lever go" id="btn-run">${ic('play')}<span>เริ่ม</span></button><button class="rbtn" id="btn-halt" title="หยุด" hidden>${ic('stop')}</button><button class="rbtn" id="btn-undo" title="ย้อนกลับ">${ic('undo')}</button><button class="rbtn" id="btn-copy" title="คัดลอกคำสั่ง" aria-label="คัดลอกคำสั่ง">${ic('copy')}</button><button class="rbtn" id="btn-clear" title="ล้างกระดาน">${ic('trash')}</button><span class="cnt"></span></footer></section>`);
    app.ui.append(this.root); const q = (s) => this.root.querySelector(s); this.q = q; this.board = q('.board'); this.mat = q('.mat'); this.mark = q('.mark'); this.note = q('.oldrun'); this.tray = q('.trayin'); this.tip = q('.teach');
    q('#btn-close').onclick = () => this.close(); q('#btn-run').onclick = () => this.toggleRun(); q('#btn-halt').onclick = () => this.halt(); q('#btn-undo').onclick = () => this.undo();
    q('.ren').onclick = () => this.rename();
    q('#btn-fit').onclick = () => app.garage.open(this.id);
    q('#btn-copy').onclick = (e) => this.pop(e.currentTarget, this.copyMenu());
    q('#btn-clear').onclick = () => { const p = this.prog; if (!p.main.length && !p.fn.length) return; this.snap(); p.main = []; p.fn = []; app.snd.play('del'); this.changed(); };
    this.root.addEventListener('pointerdown', (e) => this.down(e)); this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => this.move(e)); addEventListener('pointerup', (e) => this.up(e)); addEventListener('pointercancel', () => this.cancel());
  }
  get sim() { return this.app.sim; }
  get hop() { return this.kind || (MACH[DEVICES[this.id]?.type] ? DEVICES[this.id].type : null); }   // ตัวที่มีคิวกับถาด รวมครัวกับเล้าด้วย
  get kind() { return this.sim.s.devs[this.id]?.k || null; }   // เครื่องผลิตในโรงงาน: โรงโม่ เตาอบ ...
  get prog() { return this.sim.prog(this.id); }
  open(id) {
    if (this.id === id && this.root.classList.contains('open')) return; this.id = id; this.target = null; const d = DEVICES[id], k = this.kind;
    this.q('.pt').src = this.app.img[k ? 'b:' + k : id]; this.q('.pt').classList.toggle('mc', !!k); this.q('.nm b').textContent = this.sim.nameOf(id); this.q('.nm small').textContent = k ? BUILDS[k].name : d.role; this.q('.queue').hidden = !this.hop; this._q = null; if (this.hop) this.drawQueue(); this.drawWater(); this.root.classList.add('open'); document.body.classList.add('editing'); this.renderTray(); this.render(); this.app.onEditor(id); this.app.snd.play('click');
  }
  close() { if (!this.id) return; this.pop(); this.id = null; this.app.view.field.rowLines(this.sim, []); this.root.classList.remove('open'); document.body.classList.remove('editing'); this.app.onEditor(null); this.app.snd.play('click'); }
  get stale() { const r = this.sim.rt[this.id], d = this.sim.s.devs[this.id]; return !!r.gen && ((d.rs ?? d.slot) !== d.slot || r.src !== JSON.stringify(this.prog)); }
  halt() { this.sim.stop(this.id); this.app.snd.play('stop'); this.syncRun(); }
  toggleRun() { if (this.sim.rt[this.id].gen && !this.stale) return this.halt(); if (this.sim.run(this.id)) this.app.snd.play('run'); this.syncRun(); }
  snap() { const u = this.undoS[this.id + this.sim.s.devs[this.id].slot] ||= []; u.push(JSON.stringify(this.prog)); if (u.length > 60) u.shift(); }
  undo() { const u = this.undoS[this.id + this.sim.s.devs[this.id].slot]; if (!u?.length) return; const d = this.sim.s.devs[this.id]; d.progs[d.slot] = JSON.parse(u.pop()); this.app.snd.play('page'); this.changed(); }
  changed() { this.pop(); this.render(); this.app.onProgram(this.id); }
  peers() { const t = DEVICES[this.id].type; return Object.keys(this.sim.s.devs).filter((x) => x !== this.id && DEVICES[x].type === t && this.sim.s.devs[x].k === this.sim.s.devs[this.id].k); }
  givers() { return this.peers().filter((x) => this.sim.prog(x).main.length); }
  allowed() { const t = DEVICES[this.id].type; return Object.keys(BLOCKS).filter((o) => this.sim.s.blocks.includes(o) && !BLOCKS[o].old && (!BLOCKS[o].dev || BLOCKS[o].dev.includes(t))); }

  // คัดลอกไปแท็บอื่นของเครื่องนี้ หุ่นที่ทำงานอยู่ไม่สะดุด และย้อนกลับได้ในแท็บปลายทาง
  // all = แทนที่ทั้งแท็บ, ไม่งั้นต่อท้ายของเดิม
  toSlot(i, main, fn, all, id = this.id) {
    const P = this.sim.s.devs[id].progs, o = P[i], u = this.undoS[id + i] ||= []; u.push(JSON.stringify(o)); if (u.length > 60) u.shift(); const n = { main: cloneBlocks(main), fn: cloneBlocks(fn || []) };
    P[i] = all ? n : { main: [...o.main, ...n.main], fn: o.fn.length ? o.fn : n.fn }; this.app.save(); this.app.snd.play('drop'); this.app.hud.toast(`คัดลอกไป${id === this.id ? '' : `ที่ ${this.sim.nameOf(id)} `}แท็บ ${i + 1} แล้ว`, 'good');
  }
  // เครื่องปลายทางรับไว้แท็บไหน: แท็บที่เปิดอยู่ถ้าว่าง ไม่งั้นแท็บว่างแท็บแรก เต็มทุกแท็บจึงแทนที่แท็บที่เปิดอยู่
  landing(id) { const d = this.sim.s.devs[id], e = (i) => !countBlocks(d.progs[i]); return e(d.slot) ? d.slot : [0, 1, 2].find(e) ?? d.slot; }
  // คำสั่งของ a เอาไปใช้กับ b โดยชดเชยระยะระหว่างแท่นจอด
  moved(p, a, b) { const s = this.sim, H = ['bot', 'drone'].includes(DEVICES[a].type) && !s.s.devs[a].k; return H ? rebase(p, s.home(a), s.home(b)) : p; }
  // สลับงานกับอีกเครื่อง: แท็บที่เปิดอยู่ แลกกับแท็บที่เครื่องนั้นกำลังทำ ตัวที่ทำงานอยู่เริ่มงานใหม่ทันที
  swapWith(id) {
    const s = this.sim, me = this.id, A = s.s.devs[me], C = s.s.devs[id], i = A.slot, j = s.rt[id].gen ? C.rs ?? C.slot : C.slot, a = A.progs[i], c = C.progs[j], on = [[me, i, A], [id, j, C]].map(([k, n, d]) => !!s.rt[k].gen && (d.rs ?? d.slot) === n);
    for (const [k, n, o] of [[me, i, a], [id, j, c]]) { const u = this.undoS[k + n] ||= []; u.push(JSON.stringify(o)); if (u.length > 60) u.shift(); }
    A.progs[i] = this.moved(c, id, me); C.progs[j] = this.moved(a, me, id); C.slot = j; const go = on[0] || on[1]; for (const [k, n] of [[me, i], [id, j]]) if (go) { if (s.s.devs[k].progs[n].main.length) s.run(k, n); else s.stop(k); }
    this.app.save(); this.app.snd.play('drop'); this.app.hud.toast(`สลับงานกับ ${s.nameOf(id)} แล้ว${go ? ' ทั้งคู่เริ่มงานใหม่เลย' : ''}`, 'good');
  }
  toBot(id) { const p = this.moved(this.prog, this.id, id), d = this.sim.s.devs[id], i = this.landing(id); this.toSlot(i, p.main, p.fn, true, id); if (!this.sim.rt[id].gen) d.slot = i; }
  // มีบล็อกอยู่: ส่งออกอย่างเดียว ของในแท็บนี้ไม่ถูกแตะ / แท็บว่าง: เอาของเครื่องอื่นเข้ามา
  copyMenu() {
    const g = el('<div class="plist copy"></div>'), d = this.sim.s.devs[this.id], p = this.prog, full = countBlocks(p), pic = (id) => `<img src="${this.app.img[this.kind ? 'b:' + this.kind : id]}" alt="">`, add = (html, f) => { const b = el(`<button>${html}</button>`); b.onclick = () => { f(); this.changed(); }; g.append(b); return b; };
    if (!full) { g.append(el(`<h5>เอาจากเครื่องอื่นมาใส่แท็บ ${d.slot + 1}</h5>`)); for (const id of this.givers()) add(`${pic(id)}<span>${this.sim.nameOf(id)}<small>${countBlocks(this.sim.prog(id))} บล็อก</small></span>`, () => { this.snap(); this.sim.setProg(this.id, this.moved(this.sim.prog(id), id, this.id)); this.app.snd.play('drop'); }); this.swaps(g, add, pic); return g; }
    g.append(el(`<h5>คัดลอกแท็บ ${d.slot + 1} ไปไว้ที่</h5>`)); d.progs.forEach((o, i) => { if (i === d.slot) return; const n = countBlocks(o); add(`<i class="sl">${i + 1}</i><span>แท็บ ${i + 1}<small>${n ? `มีอยู่ ${n} บล็อก จะถูกแทนที่` : 'ว่าง'}</small></span>`, () => this.toSlot(i, p.main, p.fn, true)); });
    for (const id of this.peers()) { const i = this.landing(id), n = countBlocks(this.sim.s.devs[id].progs[i]); add(`${pic(id)}<span>${this.sim.nameOf(id)}<small>${n ? `แท็บ ${i + 1} มีอยู่ ${n} บล็อก จะถูกแทนที่` : `ลงแท็บ ${i + 1} ที่ว่างอยู่`}</small></span>`, () => this.toBot(id)).dataset.bot = id; }
    this.swaps(g, add, pic); g.append(el('<p>อยากได้แค่บางบล็อก ลากไปวางบนเลขแท็บได้เลย</p>')); return g;
  }
  swaps(g, add, pic) {
    const s = this.sim, L = this.peers(), at = (id) => { const d = s.s.devs[id]; return s.rt[id].gen ? d.rs ?? d.slot : d.slot; }, full = countBlocks(this.prog), Q = L.filter((id) => full || countBlocks(s.s.devs[id].progs[at(id)])); if (!Q.length) return; g.append(el('<h5>สลับงานกัน</h5>'));
    for (const id of Q) add(`${pic(id)}<span>${s.nameOf(id)}<small>แลกกับแท็บ ${at(id) + 1}${s.rt[id].gen ? ' ที่กำลังทำอยู่' : ''}</small></span>`, () => this.swapWith(id)).dataset.swap = id;
  }
  // เลขแท็บที่นิ้วลากอยู่เหนือ
  tabAt(x, y) { for (const b of this.q('.slots').children) { const r = b.getBoundingClientRect(); if (!b.classList.contains('on') && x > r.left - 5 && x < r.right + 5 && y > r.top - 8 && y < r.bottom + 8) return b; } return null; }

  // ---------- วาด ----------
  renderTray() {
    if (!this.id) return; const ok = this.allowed(), fresh = this.sim.s.fresh || []; this.tray.innerHTML = '';
    for (const c in CATS) { const L = ok.filter((o) => BLOCKS[o].cat === c); if (!L.length) continue; this.tray.append(el(`<h4>${CATS[c]}</h4>`)); for (const o of L) { const e = el(`<div class="pal c-${c} ${BLOCKS[o].body ? 'cbody' : ''}" data-pal="${o}">${ic(BLOCKS[o].icon)}<span>${blockName(o, DEVICES[this.id]?.type === 'drone')}</span>${fresh.includes(o) ? '<em>ใหม่</em>' : ''}</div>`); this.tray.append(e); } }
  }
  render() {
    if (!this.id) return; const p = this.prog, d = this.sim.s.devs[this.id], sc = this.board.scrollTop; this.mat.innerHTML = '';
    const st = (key, title, icon, list) => { const w = el(`<div class="script ${key}"><div class="hat">${ic(icon)}<span>${title}</span></div></div>`); w.append(this.stack(list, key === 'main' ? 'drop-main' : 'drop-fn')); this.mat.append(w); };
    st('main', 'เมื่อกดเริ่ม', 'play', p.main); if (this.sim.s.features.fn && this.allowed().includes('call')) st('fn', 'สูตรลัด', 'star', p.fn);
    this.board.scrollTop = sc; this._cur = null; const s = this.q('.slots'); s.innerHTML = ''; [0, 1, 2].forEach((i) => { const b = el(`<button class="${i === d.slot ? 'on' : ''} ${d.progs[i].main.length ? 'has' : ''}" data-slot="${i}" aria-label="แท็บ ${i + 1}">${i + 1}</button>`); b.onclick = () => { if (d.slot === i) return; d.slot = i; this.app.snd.play('click'); this.changed(); }; s.append(b); });
    this.q('.cnt').textContent = `${countBlocks(p)} บล็อก`; this.q('#btn-copy').hidden = !this.givers().length && !countBlocks(p); this.q('#btn-fit').hidden = !this.sim.s.features.garage || !!this.kind; this.syncRun();
  }
  stack(list, id) {
    const s = el(`<div class="stack"></div>`); s._list = list; let dead = false;
    for (const b of list) { const e = this.blk(b); if (dead) e.classList.add('dead'); s.append(e); if (b.op === 'forever') dead = true; }
    const t = el(`<div class="tail ${this.target === list ? 'tgt' : ''}" ${id ? `id="${id}"` : ''}>${list.length ? '' : 'วางบล็อกตรงนี้'}</div>`); t.onclick = (e) => { e.stopPropagation(); this.target = this.target === list ? null : list; this.render(); }; s.append(t); return s;
  }
  blk(b) {
    const d = BLOCKS[b.op], e = el(`<div class="blk c-${d.cat} ${d.body ? 'cblk' : ''}" data-id="${b.id}" data-op="${b.op}"><div class="row">${ic(d.icon)}</div></div>`); e._b = b; const row = e.firstElementChild;
    for (const part of (DEVICES[this.id]?.type === 'drone' && d.fly || d.label).split(/(\{\w+\})/)) { const m = part.match(/\{(\w+)\}/); if (!m) { if (part.trim()) row.append(el(`<span>${part.trim()}</span>`)); } else row.append(this.param(b, m[1], d.p[m[1]])); }
    if (b.op === 'rep') row.append(el('<u class="it"></u>'));
    if (d.body) { const s = this.stack(b.body); s.classList.add('in'); e.append(s); if (d.else) { e.append(el('<div class="row mid"><span>ไม่งั้น</span></div>')); const z = this.stack(b.else); z.classList.add('in'); e.append(z); } e.append(el('<div class="foot"></div>')); }
    return e;
  }
  num(get, set, min, max) {
    const n = el(`<span class="num ctl"><button class="minus" aria-label="ลด">${ic('minus')}</button><b>${get()}</b><button class="plus" aria-label="เพิ่ม">${ic('plus')}</button></span>`), v = n.querySelector('b'); n.onclick = (e) => e.stopPropagation();
    const ch = (k) => { const x = Math.max(min, Math.min(max, get() + k)); if (x === get()) return; set(x); v.textContent = x; this.app.snd.play('click'); this.app.onProgram(this.id); this.q('.cnt').textContent = `${countBlocks(this.prog)} บล็อก`; };
    for (const [c, k] of [['.minus', -1], ['.plus', 1]]) { const b = n.querySelector(c); let t; b.onpointerdown = (e) => { e.stopPropagation(); this.snap(); ch(k); let w = 380; const f = () => { ch(k); w = 80; t = setTimeout(f, w); }; t = setTimeout(f, w); const end = () => { clearTimeout(t); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); }; addEventListener('pointerup', end); addEventListener('pointercancel', end); }; }
    v.onclick = (e) => { e.stopPropagation(); const L = (max <= 14 ? Array.from({ length: max }, (_, i) => i + 1) : [...Array.from({ length: 20 }, (_, i) => i + 1), 25, 30, 40, 50, 60]).filter((x) => x >= min && x <= max); const g = el('<div class="nums"></div>'); for (const x of L) { const o = el(`<button data-k="${x}" class="${x === get() ? 'on' : ''}">${x}</button>`); o.onclick = () => { this.snap(); set(x); this.app.snd.play('click'); this.changed(); }; g.append(o); } this.pop(v, g); };
    return n;
  }
  opt(text, img, build, cls = '') { const o = el(`<span class="opt ctl ${cls}">${img ? `<img src="${img}" alt="">` : ''}<i>${text}</i></span>`); o.onclick = (e) => { e.stopPropagation(); this.app.snd.play('click'); this.pop(o, build()); }; return o; }
  list(items, cur, pick) { const g = el('<div class="plist"></div>'); for (const [k, t, img, note] of items) { const b = el(`<button data-k="${k}" class="${k === cur ? 'on' : ''}">${img ? `<img src="${img}" alt="">` : ''}<span>${t}${note ? `<small>${note}</small>` : ''}</span></button>`); b.onclick = () => { this.snap(); pick(k); this.app.snd.play('drop'); this.changed(); }; g.append(b); } return g; }
  param(b, k, d) {
    const S = this.sim.s, I = this.app.img, set = (v) => { b[k] = v; };
    switch (d.t) {
      case 'num': return this.num(() => b[k], set, d.min, d.max);
      case 'crop': return this.opt(itemName(b[k]), I[b[k]], () => this.list(S.crops.map((c) => [c, CROPS[c].name, I[c], CROPS[c].cost ? `เมล็ดละ ${CROPS[c].cost} เหรียญ` : 'เมล็ดฟรี']), b[k], set));
      case 'feed': return this.opt(b[k] === 'any' ? 'อะไรก็ได้' : itemName(b[k]), I[b[k]], () => this.list([['any', 'อะไรก็ได้', null, 'เลือกที่ได้ไข่มากสุดในคิวก่อน'], ...Object.keys(FEEDS).filter((c) => S.crops.includes(c) || (c === 'mash' && S.builds.includes('mill'))).map((c) => [c, itemName(c), I[c], `ได้ไข่ ${FEEDS[c].eggs} ฟอง${FEEDS[c].fast > 1 ? ' ออกไข่ไวขึ้นครึ่งเท่า ทำจากโรงโม่' : ''}`])], b[k], set));
      case 'dish': return this.opt(b[k] === 'any' ? 'อะไรก็ได้' : itemName(b[k]), I[b[k]], () => this.list([['any', 'อะไรก็ได้', null, 'จานแรกที่ของในคิวพอ'], ...S.dishes.map((c) => [c, DISHES[c].name, I[c], Object.entries(DISHES[c].need).map(([i, n]) => `${itemName(i)} ${n}`).join(' + ')])], b[k], set));
      case 'item': return this.opt(itemName(b[k]), I[b[k]], () => this.list(this.goods().map((c) => [c, itemName(c), I[c], `มี ${S.stock[c] || 0} ชิ้น`]), b[k], set));
      case 'mach': return this.opt(BUILDS[b[k]].name, I['b:' + b[k]], () => this.list(this.machs().map((m) => [m, BUILDS[m].name, I['b:' + m], b.op === 'get' ? 'ทำ ' + outsOf(m).filter((i) => this.knows(i)).map(itemName).join(' ') : 'รับ ' + takes(m).filter((i) => this.knows(i)).map(itemName).join(' ')]), b[k], (v) => { set(v); if (b.item && b.item !== 'any' && b.op === 'get' && !outsOf(v).includes(b.item)) b.item = 'any'; }));
      // ขับไปที่: ที่เก็บของ / แท่นชาร์จ ใกล้สุด หรือเครื่องที่ตั้งไว้
      case 'place': { const nm = (v) => (v === 'store' ? 'ที่เก็บของ' : v === 'pad' ? 'แท่นชาร์จ' : BUILDS[v].name), im = (v) => (v === 'store' ? I['b:barn'] : v === 'pad' ? I['b:charger'] : I['b:' + v]); return this.opt(nm(b[k]), im(b[k]), () => this.list([['store', 'ที่เก็บของ', im('store'), 'ลังหรือยุ้งที่ใกล้ที่สุด'], ['pad', 'แท่นชาร์จ', im('pad'), 'แท่นชาร์จที่ใกล้ที่สุด'], ...(S.builds.some((m) => MACH[m]) ? this.machs() : []).map((m) => [m, BUILDS[m].name, im(m), 'ไปยืนข้างเครื่องนี้'])], b[k], set)); }
      // ไปรับ: ของอย่างเดียวที่เครื่องนั้นทำ หรือทุกอย่าง
      case 'out': { const os = outsOf(b.m || 'mill').filter((i) => this.knows(i)); return this.opt(b[k] === 'any' ? 'ทุกอย่าง' : itemName(b[k]), I[b[k]], () => this.list([['any', 'ทุกอย่าง', null, 'รับทุกอย่างที่ทำเสร็จจนตะกร้าเต็ม'], ...os.map((i) => [i, itemName(i), I[i], 'รับเฉพาะอย่างนี้'])], b[k], set)); }
      case 'recipe': { const A = MACH[this.kind].rec.filter((r) => Object.keys(r.in).every((i) => this.knows(i))), R = A.filter((r, i) => A.findIndex((q) => q.out === r.out) === i), say = (r) => { const L = A.filter((q) => q.out === r.out), f = (q) => Object.entries(q.in).map(([i, n]) => `${itemName(i)} ${n}`).join(' + '); return L.length > 1 ? L.map(f).join(' หรือ ') : `${f(r)} ใช้ ${r.time} วินาที`; }; return this.opt(b[k] === 'any' ? 'อะไรก็ได้ที่ของพอ' : itemName(b[k]), I[b[k]], () => this.list([['any', 'อะไรก็ได้ที่ของพอ', null, 'ดูจากของที่มีในคิว'], ...R.map((r) => [r.out, itemName(r.out), I[r.out], say(r)])], b[k], set)); }
      case 'zone': return this.opt(ZN[b[k]], null, () => this.list(ZONES.map((z, i) => [i + 1, ZN[i + 1], null, `ห่างหอ ${z[0] + 2}-${z[1] + 2} ช่อง`]), b[k], set));
      case 'seek': return this.opt(SEEKS[b[k]], null, () => this.list(Object.entries(SEEKS).filter(([t]) => t !== 'pest' || this.app.sim.s.conds.includes('pest')), b[k], set));
      case 'cond': return this.cond(b);
    }
  }
  // ของทุกอย่างที่หยิบได้ และเครื่องที่ปลดล็อคแล้ว
  goods() { const S = this.sim.s; return [...new Set([...S.crops, ...(S.devs.kuk ? ['egg', 'manure'] : []), ...(S.features.waste ? ['rot'] : []), ...['wood', 'stone', 'soil'].filter((k) => S.seen[k]), ...S.dishes, ...Object.keys(PRODS).filter((k) => S.seen[k] || this.machs().some((m) => MACH[m].rec.some((r) => r.out === k)))])]; }
  knows(i) { const S = this.sim.s; return S.crops.includes(i) || (i === 'rot' && !!S.features.waste) || (i === 'manure' && !!S.devs.kuk) || !!S.seen[i] || (i === 'egg' ? !!S.devs.kuk : this.machs().some((m) => MACH[m].rec.some((r) => r.out === i))); }
  // แถบคิวของเครื่อง: รอผลิต > กำลังทำ > เสร็จรอรับ
  // มาตรวัดน้ำและสถานะท่อของหอพ่นน้ำ
  drawWater() {
    const w = this.q('.wtr'), s = this.sim, on = DEVICES[this.id]?.type === 'sprinkler' && !!s.spots.tower; w.hidden = !on; if (!on) { this._wk = null; return; }
    const W = s.waterSys, cap = s.tankCap, v = s.s.tank, st = W.old ? 'น้ำบาดาลใต้หอเติมให้เอง' : s.noPump() ? (s.s.rain > 0 ? 'ฝนกำลังเติมน้ำให้' : 'ยังสูบน้ำไม่ได้') : s.s.pump ? 'ปั๊มกำลังสูบน้ำขึ้นหอ' : v >= cap - .05 ? 'น้ำเต็มหอ' : 'พร้อมสูบ ใช้บล็อก "เปิดปั๊มน้ำ"';
    const key = JSON.stringify([W, cap, st]); if (key !== this._wk) {
      this._wk = key; const chip = (ok, t) => `<span class="${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'close')}${t}</span>`;
      w.innerHTML = `<div class="wg"><small>น้ำในหอ</small><u style="--n:${cap}"><i></i></u><b></b></div><div class="ws"><em>${st}</em>${W.old ? '' : `<p>${chip(W.src, 'ปั๊มติดน้ำ')}${chip(W.pipe, 'ท่อถึงหอ')}${s.s.features.power ? chip(W.pw, 'ปั๊มมีไฟ') : ''}</p>`}</div>${W.need ? `<button class="rbtn" data-need="${W.need}">${{ pump: 'วางปั๊ม', pipe: 'ต่อท่อ', pole: 'ต่อไฟ' }[W.need]}</button>` : ''}`;
      const b = w.querySelector('button'); if (b) b.onclick = () => this.app.build.open(b.dataset.need);
    }
    w.querySelector('i').style.width = v / cap * 100 + '%'; const t = `${v.toFixed(1)}/${cap}`, B = w.querySelector('.wg b'); if (B.textContent !== t) B.textContent = t;
  }
  drawQueue() {
    const k = this.hop; if (!k) return; const s = this.sim, r = s.rt[this.id], m = s.machOf(this.id), D = MACH[k].dev, P = D ? s.spots[k]?.[0] : [r.x, r.y], CP = k === 'coop' ? HOPPER * 2 : HOPPER, A = k === 'kitchen' && r.act?.op === 'cook' && !r.act.fail && r.act, I = this.app.img, L = takes(k).filter((i) => this.knows(i) || m.in[i]), O = Object.entries(m.out), n = O.reduce((a, [, v]) => a + v, 0), R = A ? { out: A.dish, time: A.dur } : m.r != null && MACH[k].rec[m.r], T = A ? A.t : m.t;
    const st = !P ? `ยังไม่ได้วาง${BUILDS[k].name}` : k === 'coop' && s.wired(P[0], P[1]) && s.juice(P[0], P[1]) ? (s.s.coop.feed > 0 ? `กำลังกิน เหลือไข่อีก ${s.s.coop.feed}` : r.gen ? 'รางว่าง รออาหาร' : 'หยุดอยู่ กดเริ่ม') : m.off === 2 || !s.wired(P[0], P[1]) ? 'ยังไม่ได้ต่อไฟ' : !s.juice(P[0], P[1]) ? 'ไฟหมด' : R ? `กำลังทำ${itemName(R.out)}` : !r.gen ? 'หยุดอยู่ กดเริ่ม' : (A === false && k === 'kitchen' ? 'รอของ' : r.msg) || 'รอของ', key = JSON.stringify([L, m.in, m.out, st]); this.q('.qm i').style.width = (R ? Math.min(100, Math.round(T / R.time * 100)) : 0) + '%'; if (this._q === key) return; this._q = key;
    this.q('.qi').innerHTML = `<small>คิวรอผลิต</small><p>${L.map((i) => `<span class="${(m.in[i] || 0) >= HOPPER ? 'full' : m.in[i] ? 'has' : ''}" title="${itemName(i)}"><img src="${I[i]}" alt="${itemName(i)}"><b>${m.in[i] || 0}/${HOPPER}</b></span>`).join('')}</p>`; this.q('.qm b').textContent = st; this.q('.qm').classList.toggle('bad', /ไฟ/.test(st));
    this.q('.qo').innerHTML = `<small>เสร็จรอรับ ${n}/${CP}</small><p>${O.map(([i, v]) => `<span class="has" title="${itemName(i)}"><img src="${I[i]}" alt="${itemName(i)}"><b>${v}</b></span>`).join('') || '<em>ว่าง</em>'}</p>`;
  }
  // บล็อกใหม่ชี้ไปที่เครื่องที่ปลดล็อกแล้ว ไม่ใช่ค่าตั้งต้นที่ยังไม่มี
  fresh(op) { const b = makeBlock(op), L = this.machs(); if (b.m && BLOCKS[op].p?.m?.t === 'mach' && !L.includes(b.m)) b.m = L[0]; return b; }
  machs() { const L = Object.keys(MACH).filter((m) => this.sim.s.builds.includes(m)); return L.length ? L : ['mill']; }
  // ตั้งชื่อเครื่อง: Enter หรือแตะที่อื่น = บันทึก, Esc = ยกเลิก, เว้นว่าง = กลับไปใช้ชื่อเดิม
  rename() {
    const id = this.id, w = this.q('.ren'), s = this.sim; if (w.hidden) return; const i = el('<input class="rin" maxlength="14" autocomplete="off" aria-label="ชื่อเครื่อง">'); i.value = s.nameOf(id); w.hidden = true; w.after(i); i.focus(); i.select(); let end = false;
    const done = (ok) => { if (end) return; end = true; i.remove(); w.hidden = false; if (ok) { s.rename(id, i.value); this.app.snd.play('drop'); this.app.save(); } this.q('.ren b').textContent = s.nameOf(this.id || id); }; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); }; i.onblur = () => done(true);
  }
  cond(b) {
    const c = b.c, S = this.sim.s, I = this.app.img, ty = DEVICES[this.id].type, w = el(`<span class="cond ctl ${c.k ? '' : 'unset'}"></span>`);
    const pickC = () => { const g = el('<div class="cpick"></div>'); const nt = el(`<button data-k="not" class="not ${c.not ? 'on' : ''}">${ic('check')}<span>กลับความหมาย: "ไม่..."</span></button>`); nt.onclick = () => { this.snap(); c.not = !c.not; this.app.snd.play('click'); this.changed(); }; if (c.k) g.append(nt);
      g.append(this.list(Object.keys(CONDS).filter((k) => S.conds.includes(k) && CONDS[k].dev.includes(ty)).map((k) => [k, CONDS[k].name || CONDS[k].label.replace(/\{\w+\}/g, '...')]), c.k, (k) => { b.c = { k, not: c.not }; if (CONDS[k].p === 'stock') Object.assign(b.c, { item: k === 'qin' ? takes(this.hop).find((i) => this.knows(i)) || takes(this.hop)[0] : 'lettuce', n: k === 'qin' ? 2 : 1 }); if (CONDS[k].p === 'n') b.c.n = k === 'lvl' ? 4 : 1; if (CONDS[k].p === 'row') Object.assign(b.c, { ax: 'x', n: 4, cmp: 'ge' }); if (CONDS[k].p === 'mc') b.c.mc = this.machs()[0]; if (CONDS[k].p === 'z') b.c.z = 1; if (CONDS[k].p === 't') b.c.t = 'ripe'; if (CONDS[k].p === 'm') b.c.m = 0; if (CONDS[k].p === 'a') b.c.a = 'tree'; if (CONDS[k].p === 'pct') b.c.n = 30; })); return g; };
    w.onclick = (e) => { e.stopPropagation(); this.app.snd.play('click'); this.pop(w, pickC()); }; if (!c.k) { w.append('แตะเลือกเงื่อนไข'); return w; } if (c.not) w.append(el('<em>ไม่</em>'));
    for (const part of CONDS[c.k].label.split(/(\{\w+\})/)) { const m = part.match(/\{(\w+)\}/)?.[1]; if (!m) { if (part.trim()) w.append(el(`<span>${part.trim()}</span>`)); } else if (m === 'z') w.append(this.opt(ZN[c.z], null, () => this.list(ZONES.map((z, i) => [i + 1, ZN[i + 1]]), c.z, (v) => { c.z = v; }))); else if (m === 'ax') w.append(this.opt(AXES[c.ax], null, () => this.list([['x', AXES.x, null, 'นับจากแท่น A-01 ไปทางขวา'], ['y', AXES.y, null, 'นับจากแท่นลึกเข้าไปในแปลง']], c.ax, (v) => { c.ax = v; }))); else if (m === 'rn') w.append(this.num(() => c.n, (v) => { c.n = v; }, 1, 23)); else if (m === 'cmp') w.append(this.opt(CMPS[c.cmp], null, () => this.list(Object.entries(CMPS), c.cmp, (v) => { c.cmp = v; }))); else if (m === 'mc') w.append(this.opt(BUILDS[c.mc].name, I['b:' + c.mc], () => this.list(this.machs().map((x) => [x, BUILDS[x].name, I['b:' + x]]), c.mc, (v) => { c.mc = v; }))); else if (m === 'm') w.append(this.opt(MARKS[c.m || 0][0], null, () => this.list(MARKS.map((x, i) => [i, 'สี' + x[0]]), c.m || 0, (v) => { c.m = v; }))); else if (m === 'pct') w.append(this.opt(`${c.n || 30}%`, null, () => this.list([10, 20, 30, 50, 70, 90].map((v) => [v, v + '%']), c.n || 30, (v) => { c.n = v; }))); else if (m === 'a') w.append(this.opt(AHEAD[c.a || 'tree'], null, () => this.list(Object.entries(AHEAD), c.a || 'tree', (v) => { c.a = v; }))); else if (m === 't') w.append(this.opt(SEEKS[c.t], null, () => this.list(Object.entries(SEEKS), c.t, (v) => { c.t = v; }))); else if (m === 'item') w.append(this.opt(itemName(c.item), I[c.item], () => this.list((c.k === 'qin' ? takes(this.hop) : this.goods()).map((k) => [k, itemName(k), I[k]]), c.item, (v) => { c.item = v; }))); else if (m === 'n') w.append(this.num(() => c.n, (v) => { c.n = v; }, 1, c.k === 'qin' || c.k === 'qout' ? HOPPER : 30)); } return w;
  }
  pop(at, body) {
    this.popE?.remove(); this.popE = null; if (!at) return; const p = this.popE = el('<div class="pop"></div>'); p.append(body); p.addEventListener('pointerdown', (e) => e.stopPropagation()); this.app.ui.append(p); const r = at.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; p.style.top = (r.bottom + h + 12 < innerHeight ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + 'px';
  }

  // ---------- ลากวาง ----------
  down(e) { if (e.button) return; this.pop(); if (e.target.closest('.ctl,button')) return; const pal = e.target.closest('.pal'), bl = e.target.closest('.blk'); if (!pal && !bl) return; if (e.pointerType !== 'mouse' && pal) { /* บนจอสัมผัส ลากแนวตั้งในกล่อง = เลื่อน */ } this.dr = { x: e.clientX, y: e.clientY, pal, bl, on: false, pid: e.pointerId, touch: e.pointerType !== 'mouse' }; if (bl) e.preventDefault(); }
  move(e) {
    const d = this.dr; if (!d || e.pointerId !== d.pid) return;
    if (!d.on) {
      const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) < 6) return; if (d.touch && d.pal && Math.abs(dy) > Math.abs(dx) * 1.4) { this.dr = null; return; }
      d.on = true; document.body.classList.add('dragging'); this.snap(); let src = d.pal || d.bl; const r = src.getBoundingClientRect(); d.ox = d.pal ? 24 : d.x - r.left; d.oy = d.pal ? 20 : Math.min(d.y - r.top, 40);
      if (d.pal) d.b = this.fresh(d.pal.dataset.pal); else { d.b = d.bl._b; const L = d.bl.parentElement._list; L.splice(L.indexOf(d.b), 1); if (this.target && !this.has(this.target)) this.target = null; this.render(); }
      d.g = el('<div class="ghost"></div>'); d.g.append(this.blk(d.b)); this.app.ui.append(d.g); this.app.snd.play('pick'); this.gaps();
    }
    const gx = e.clientX - d.ox, gy = e.clientY - d.oy; d.g.style.transform = `translate(${gx}px,${gy}px) rotate(1.5deg)`;
    const br = this.board.getBoundingClientRect(), ob = e.clientX > br.left - 10 && e.clientX < br.right + 10 && e.clientY > br.top - 20 && e.clientY < br.bottom + 20; const tab = this.tabAt(e.clientX, e.clientY); if (tab) d.g.style.transform = `translate(${gx}px,${tab.getBoundingClientRect().bottom + 10}px) scale(.9)`; for (const b of this.q('.slots').children) b.classList.toggle('over', b === tab); this.q('.tray').classList.toggle('kill', !ob && !tab);
    if (ob) { if (e.clientY > br.bottom - 46) this.board.scrollTop += 9; else if (e.clientY < br.top + 46) this.board.scrollTop -= 9; }
    let best = null, bd = 1e9; if (ob) for (const g of d.gaps) { const y = g.y - this.board.scrollTop + br.top, x = g.x - this.board.scrollLeft + br.left, D = (g.e && e.clientY >= y - 4 && e.clientY <= y + 46 ? 0 : Math.abs(y - e.clientY + 4)) + Math.abs(x - Math.max(x, Math.min(x + 40, gx))) * .3; if (D < bd) { bd = D; best = g; } }
    if (best !== d.best || !d.pv) { d.pv = 1; this.app.onDrag(this.id, best && { list: best.list, i: best.i, b: d.b }); }
    d.best = best; const m = this.mark; if (best) { m.style.display = 'block'; m.style.left = best.x + 'px'; m.style.top = best.y - 4 + 'px'; m.style.width = best.w + 'px'; } else m.style.display = 'none';
  }
  has(l) { let ok = l === this.prog.main || l === this.prog.fn; for (const k of ['main', 'fn']) walk(this.prog[k], (b) => { if (b.body === l || b.else === l) ok = true; }); return ok; }
  gaps() { const br = this.board.getBoundingClientRect(), G = this.dr.gaps = [], sx = this.board.scrollLeft - br.left, sy = this.board.scrollTop - br.top; this.mat.querySelectorAll('.stack').forEach((s) => { [...s.children].forEach((c, i) => { const r = c.getBoundingClientRect(); G.push({ e: !s._list.length, list: s._list, i, x: r.left + sx, y: r.top + sy, w: Math.max(130, Math.min(230, s.offsetWidth)) }); }); }); }
  up(e) {
    const d = this.dr; if (!d || e.pointerId !== d.pid) return; this.dr = null;
    if (!d.on) { if (d.pal) { this.snap(); const g = this.app.guide.cur?.at, nb = this.fresh(d.pal.dataset.pal); if (g?.op === nb.op && this.has(g.list)) g.list.splice(g.i, 0, nb); else (this.target && this.has(this.target) ? this.target : this.prog.main).push(nb); this.app.snd.play('drop'); this.changed(); const n = this.mat.querySelector(`[data-id="${nb.id}"]`); n?.classList.add('land'); n?.scrollIntoView({ block: 'nearest' }); } return; }
    const tab = this.tabAt(e.clientX, e.clientY); if (tab) { const i = +tab.dataset.slot; this.endDrag(d); this.undo(); this.toSlot(i, [d.b], JSON.stringify(d.b).includes('"op":"call"') ? this.prog.fn : []); this.render(); return; }
    this.endDrag(d); if (d.best) { d.best.list.splice(d.best.i, 0, d.b); this.app.snd.play('drop'); } else { this.app.snd.play('del'); if (d.pal) this.undoS[this.id + this.sim.s.devs[this.id].slot].pop(); } this.changed(); if (d.best) this.mat.querySelector(`[data-id="${d.b.id}"]`)?.classList.add('land');
  }
  endDrag(d) { d.g?.remove(); this.mark.style.display = 'none'; document.body.classList.remove('dragging'); this.q('.tray').classList.remove('kill'); }
  cancel() { const d = this.dr; this.dr = null; if (d?.on) { this.endDrag(d); this.undo(); } }

  // ---------- สถานะตอนทำงาน ----------
  syncRun() {   // แก้กระดานระหว่างหุ่นทำงาน ปุ่มจะกลายเป็น "ใช้ชุดใหม่" ส่วนปุ่มหยุดแยกออกมาต่างหาก
    if (!this.id) return; this.old = this.stale; this.note.hidden = !this.old; const on = !!this.sim.rt[this.id].gen, dv = this.sim.s.devs[this.id], rs = dv.rs ?? dv.slot; for (const e of this.q('.slots').children) e.classList.toggle('live', on && +e.dataset.slot === rs); const nt = rs !== dv.slot ? `แท็บ ${rs + 1} กำลังทำงานอยู่ กด "ใช้ชุดใหม่" ถ้าจะเปลี่ยนมาใช้แท็บ ${dv.slot + 1}` : 'หุ่นยังทำคำสั่งชุดเดิมอยู่ กด "ใช้ชุดใหม่" เมื่อพร้อมเปลี่ยน'; if (this.old && this.note.textContent !== nt) this.note.textContent = nt; const m = on ? (this.stale ? 'new' : 'on') : 'off', b = this.q('#btn-run'); if (b._m === m) return; b._m = m;
    b.classList.toggle('stop', m === 'on'); b.innerHTML = m === 'on' ? `${ic('stop')}<span>หยุด</span>` : `${ic('play')}<span>${m === 'new' ? 'ใช้ชุดใหม่' : 'เริ่ม'}</span>`; this.q('#btn-halt').hidden = m !== 'new';
  }
  // เงื่อนไข "แถวที่" ที่ใช้อยู่บนกระดาน ให้สนามขีดเส้นแบ่งให้ดู
  rows() { const L = []; if (this.id) for (const k of ['main', 'fn']) walk(this.prog[k], (b) => { if (b.c?.k === 'row') L.push({ ax: b.c.ax, n: b.c.n, cmp: b.c.cmp }); }); return L; }
  tick() { if (!this.id) return; if ((this._r = (this._r || 0) + 1) % 8 === 0) { this.app.view.field.rowLines(this.sim, this.rows()); this.drawQueue(); this.drawWater(); } const r = this.sim.rt[this.id], old = this.old = this.dr?.on ? !!r.gen : this.old, cur = old ? null : r.cur; if (cur !== this._cur) { this._cur = cur; this.mat.querySelectorAll('.blk.on').forEach((e) => e.classList.remove('on')); if (cur) { let e = this.mat.querySelector(`[data-id="${cur}"]`); e?.classList.add('on'); } } if ((this._k = (this._k || 0) + 1) % 8 === 0) { this.syncRun(); this.mat.querySelectorAll('.blk[data-op=rep]').forEach((e) => { const n = r.gen && !old ? r.iters[e._b.id] : 0, u = e.querySelector('.it'); const t = n ? `${n}/${e._b.n}` : ''; if (u.textContent !== t) u.textContent = t; }); } }
  // ภาพนิ่งของโปรแกรม ใช้ในคำใบ้
  preview(p) { const w = el('<div class="peek"></div>'); const old = this.id; for (const [t, i, l] of [['เมื่อกดเริ่ม', 'play', p.main], ['สูตรลัด', 'star', p.fn]]) { if (!l.length) continue; const s = el(`<div class="script"><div class="hat">${ic(i)}<span>${t}</span></div></div>`); s.append(this.stack(l)); w.append(s); } this.id = old; return w; }
}
