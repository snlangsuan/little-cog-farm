// ตัวสอนเล่น: บอกทีละขั้นจากกระดานจริง แถบคำสอนอยู่ที่เดิมเสมอในกระดาน มือถือบล็อกให้ดูว่าลากไปวางตรงไหน
import { el } from './editor.js';
import { tx } from '../data/names.js';
import { walk, BLOCKS, CONDS, SEEKS, AHEAD, DEVICES, countBlocks } from '../data/blocks.js';
import { BUILDS, MARKS } from '../data/builds.js';
import { itemName } from '../data/items.js';
import { planOf } from '../data/plans.js';
const HAND = '<svg class="hand" viewBox="0 0 40 46"><path d="M13 4.500c2.600 0 4.300 1.900 4.300 4.300v10.200c.6-1.100 1.800-1.800 3.100-1.800 1.700 0 3 1 3.500 2.500.6-.8 1.600-1.300 2.700-1.300 1.700 0 3.100 1.100 3.500 2.600.6-.5 1.400-.8 2.200-.8 2 0 3.500 1.600 3.500 3.600v8.400C35.800 38.800 30.500 43 23.500 43c-5.400 0-8.900-1.900-11.700-6.100L4.600 26.200c-1.200-1.800-.8-4 .8-5.200 1.500-1.100 3.500-.8 4.700.6L8.700 8.800c0-2.400 1.700-4.300 4.300-4.300z" fill="#fff" stroke="#15313b" stroke-width="3" stroke-linejoin="round"/></svg>';
const opName = (o) => `"${BLOCKS[o].label.replace(/\s*\{\w+\}.*/, '').trim()}"`;
const condName = (c) => `"${c.not ? 'ไม่ ' : ''}${(CONDS[c.k].name || CONDS[c.k].label).replace(/\{(\w+)\}/g, '').replace(/\s+/g, ' ').trim()}"`;
export class Guide {
  constructor(app) {
    this.app = app; this.e = el(`<div id="guide"><div class="slot"><span></span></div><div class="ring"></div><div class="fly"></div>${HAND}<div class="gt"><img alt=""><p></p></div></div>`); app.ui.append(this.e); const q = (k) => this.e.querySelector(k);
    this.ring = q('.ring'); this.hand = q('.hand'); this.txt = q('p'); this.box = q('.gt'); this.slot = q('.slot'); this.fly = q('.fly'); this.t = 0; this.lead = null;
    for (const k of ['run', 'done', 'stop', 'quest']) app.sim.on(k, () => { this.plan = null; }); app.sim.on('renamed', () => { this.sk = this.last = null; });
  }
  // กด "พาทำทีละขั้น" จากคำใบ้ ใช้ได้กับทุกเควสที่มีตัวอย่าง
  follow(id) { this.lead = { i: this.app.sim.s.quest.i, id }; this.plan = null; }
  state() { const A = this.app, id = A.ed.id, s = A.sim, p = s.prog(id || 'fueang'); let count = 0, sum = {}, set = new Set(); for (const k of ['main', 'fn']) walk(p[k], (b) => { count++; set.add(b.op); sum[b.op] = (sum[b.op] || 0) + (b.n || 0); }); let unset = false, inIf = false; for (const k of ['main', 'fn']) walk(p[k], (b) => { if (b.op === 'if') { if (!b.c?.k) unset = true; if (b.body?.some((x) => x.op === 'harvest')) inIf = true; } }); return { unset, inIf, garage: A.garage.on, building: A.build.on, land: A.land.on, plots: s.s.own.length, owns: (i) => s.s.own.includes(i), q0: s.s.quest.prog[0] || 0, open: id, count, has: (o) => set.has(o), sum: (o) => sum[o] || 0, running: id ? !!s.rt[id].gen : Object.values(s.rt).some((r) => r.gen) }; }
  // เทียบกระดานจริงกับแผน แล้วบอกสิ่งที่ต้องทำถัดไปอย่างเดียว ทำผิดก็พากลับมาได้
  teach(q, id) {
    const A = this.app, s = A.sim, r = s.rt[id], me = `{${id}}`; if (!r) return null;
    if (r.gen && !A.ed.stale) return A.ed.id === id ? { text: `${me}กำลังทำตามคำสั่ง ดูในไร่ได้เลย`, idle: true } : null;
    if (!A.ed.id) return { text: `แตะรูป${me}ตรงนี้ เพื่อเปิดกระดานคำสั่ง`, sel: `[data-dev=${id}]` };
    if (A.ed.id !== id) return { text: `เปิดกระดานของ${me}ก่อน`, sel: `[data-dev=${id}]` };
    const fresh = !this.plan; this.plan ||= planOf(s, q); const T = this.plan, P = T.progs[id]; if (!P) return null; const cur = s.prog(id), tot = countBlocks(P), num = [countBlocks(cur), tot];
    const why = (o) => (T.why[o] ? T.why[o] : ''), at = (b) => `.board .blk[data-id="${b.id}"]`, sub = (a, b) => { let i = 0; for (const x of b) if (i < a.length && a[i].op === x.op) i++; return i === a.length; };
    const nth = (L, i) => { const o = L[i].op, n = L.filter((x) => x.op === o).length; return n > 1 ? `${opName(o)} ${i === L.length - 1 ? 'ตัวล่างสุด' : `ตัวที่ ${L.slice(0, i + 1).filter((x) => x.op === o).length}`}` : opName(o); };
    const pick = (text, sel, k, sub2) => ({ text, why: sub2, sel: A.ed.popE ? `.pop [data-k="${k}"]` : sel, pop: true });
    const num2 = (b, get, want, sel, name, w) => (Math.abs(want - get) > 4 ? pick(`แตะตัวเลข แล้วเลือก ${want}`, `${sel} b`, want, w) : { text: `กด ${get < want ? '+' : '-'} ให้ ${name} เป็น ${want}`, why: w, sel: `${sel} ${get < want ? '.plus' : '.minus'}` });
    const diff = (cur, tgt, own, els, key) => {
      for (let i = 0; i < tgt.length; i++) {
        const c = cur[i], t = tgt[i], inside = own ? `ข้างใน ${opName(own.op)}${els ? ' ช่อง "ไม่งั้น"' : ''}` : '', under = i ? `ใต้ ${nth(cur, i - 1)}` : own ? inside : key === 'fn' ? 'ใต้ "สูตรลัด"' : 'ใต้ "เมื่อกดเริ่ม"';
        const put = (drag, gap) => ({ text: `ลาก ${opName(t.op)} ไปวาง${under}`, why: why(t.op) || (i && own ? `ให้อยู่${inside}ด้วย` : ''), sel: `[data-pal=${t.op}]`, drag, gap, at: { op: t.op, list: cur, i } });
        if (!c) return put(own ? `${at(own)} > .stack${els ? ':nth-of-type(4)' : ''} > .tail` : `#drop-${key}`);
        if (c.op !== t.op) { if (sub(cur.slice(i), tgt.slice(i))) return put(at(c), true); return { text: `ลาก ${nth(cur, i)} กลับไปทิ้งที่กล่องบล็อก`, why: 'เควสนี้ไม่ใช้บล็อกนี้ตรงนี้', sel: `${at(c)} > .row`, drag: '#editor .tray', bin: true }; }
        const row = `${at(c)} > .row`;
        if (t.n != null && c.n !== t.n) return num2(c, c.n, t.n, `${row} .num`, opName(t.op), why(t.op));
        for (const [k, f] of [['crop', itemName], ['item', itemName], ['m', (x) => BUILDS[x].name], ['r', itemName], ['z', (z) => 'โซน ' + 'กขคง'[z - 1]], ['t', (x) => SEEKS[x]]]) if (t[k] != null && c[k] !== t[k]) return pick(`แตะช่องนี้ แล้วเลือก "${f(t[k])}"`, `${row} .opt`, t[k]);
        if (t.c) { const a = c.c, b = t.c, w = `${row} > .cond`; if (a.k !== b.k) return pick(`แตะช่องเงื่อนไข แล้วเลือก ${condName({ k: b.k })}`, w, b.k, '{fueang}จะเช็กเงื่อนไขนี้ก่อนทำสิ่งที่อยู่ข้างใน'); if (!a.not !== !b.not) return pick('แตะช่องเงื่อนไข แล้วกด "กลับความหมาย"', w, 'not'); for (const [k, f] of [['item', itemName], ['mc', (x) => BUILDS[x].name], ['z', (z) => 'โซน ' + 'กขคง'[z - 1]], ['t', (x) => SEEKS[x]], ['a', (x) => AHEAD[x]], ['m', (x) => MARKS[x][0]]]) if (b[k] != null && a[k] !== b[k]) return pick(`แตะช่องนี้ แล้วเลือก "${f(b[k])}"`, `${w} .opt`, b[k]); if (b.n != null && a.n !== b.n) return CONDS[b.k].p === 'pct' ? pick(`แตะช่องนี้ แล้วเลือก "${b.n}%"`, `${w} .opt`, b.n) : num2(c, a.n, b.n, `${w} .num`, 'จำนวน'); }
        if (t.body) { const d = diff(c.body, t.body, c, false, key); if (d) return d; } if (t.else) { const d = diff(c.else, t.else, c, true, key); if (d) return d; }
      }
      const x = cur[tgt.length]; return x ? { text: `ลาก ${nth(cur, tgt.length)} กลับไปทิ้งที่กล่องบล็อก`, why: 'ตัวนี้เกินมา', sel: `${at(x)} > .row`, drag: '#editor .tray', bin: true } : null;
    };
    const d = diff(cur.main, P.main, null, false, 'main') || (P.fn.length ? diff(cur.fn, P.fn, null, false, 'fn') : null); if (fresh) { const flat = (l) => l.flatMap((b) => [b, ...(b.body ? [{ op: '(' }, ...flat(b.body), { op: ')' }] : []), ...(b.else ? flat(b.else) : [])]); this.wipe = num[0] > 1 && !(sub(flat(cur.main), flat(P.main)) && sub(flat(cur.fn), flat(P.fn))); } if (this.wipe && num[0]) return { text: 'ล้างกระดานเดิมก่อน กดรูปถังขยะตรงนี้', why: 'ขั้นนี้ใช้คำสั่งชุดใหม่', sel: '#btn-clear', note: T.note }; this.wipe = false; if (d) return { ...d, num, note: T.note };
    if (T.ripe?.some((c) => c.g < 1)) { if (T.ripe.some((c) => !c.c || (c.g < 1 && c.wet <= 0))) { this.plan = null; return this.teach(q, id); } return { text: A.speed > 1 ? 'ผักยังไม่สุก รอให้มีประกายก่อน' : 'ผักยังไม่สุก กดตรงนี้เพื่อเร่งเวลา', why: 'พอสุกแล้วค่อยกดเริ่ม', num, sel: A.speed > 1 ? null : '[data-s="2"]', idle: A.speed > 1 }; }
    const h = s.home(id); return { text: r.gen ? 'กด "ใช้ชุดใหม่" เพื่อเปลี่ยนไปทำชุดนี้' : 'ครบแล้ว กดเริ่มได้เลย', why: h && (r.x !== h[0] || r.y !== h[1]) ? `${me}จะกลับไปตั้งต้นที่แท่นก่อน แล้วทำจากบนลงล่าง` : `${me}จะทำจากบนลงล่าง ตามเส้นประในไร่`, num, sel: '#btn-run' };
  }
  tick(dt) {
    const A = this.app, s = A.sim, st = s.s.quest, q = s.quest; this.t += dt; let step = null; if (this.lead && this.lead.i !== st.i) this.lead = null; const id = this.lead?.id || (q?.teach ? 'fueang' : null);
    if (q && !A.busy && !A.hud.win) {
      if (st.phase === 'ready' && (q.ch === 0 || id)) step = innerWidth <= 900 && A.ed.id ? { text: 'สำเร็จแล้ว! ปิดกระดาน แล้วกดส่งเควส', sel: '#btn-close' } : { text: 'สำเร็จแล้ว! กดส่งเควสเพื่อไปต่อ', sel: '#btn-claim' };
      else if (st.phase === 'active' && id) step = this.teach(q, id);
      else if (st.phase === 'active' && q.guide && !A.ed.popE) { const g = this.state(); while (st.step < q.guide.length) { const x = q.guide[st.step]; if (x.skip?.(g) || x.done(g)) { st.step++; A.snd.play('plant'); } else break; } step = q.guide[st.step]; const own = /data-(m|b|plot)=|gparts/.test(step?.sel || ''); if (step && !own && !A.ed.id && st.step > 0 && !/data-dev/.test(step.sel)) step = { text: 'เปิดกระดานคำสั่งกันก่อน', sel: '[data-dev=fueang]' }; else if (step && !own && !A.ed.id && !/data-dev/.test(step.sel)) step = { ...step, sel: '[data-dev=fueang]', drag: null }; }
    }
    this.cur = step; this.strip(step, q); const off = !step || document.body.classList.contains('dragging') || document.body.classList.contains('noui') || (A.ed.popE && !step.pop);
    const t = !off && step.sel ? document.querySelector(step.sel) : null; if (t && this.seen !== step.sel + (step.num?.[0] ?? '')) { this.seen = step.sel + (step.num?.[0] ?? ''); if (t.matches('.pal') || t.closest('.board') || t.closest('.pop')) t.scrollIntoView({ block: 'nearest' }); if (step.drag) { const z = document.querySelector(step.bin ? step.sel : step.drag), Bd = A.ed.board, a = z?.getBoundingClientRect(), q = Bd.getBoundingClientRect(); if (a && (a.top < q.top + 50 || a.top > q.bottom - 110)) Bd.scrollTop += a.top - q.top - q.height * .45; Bd.scrollLeft = 0; } } const r = t?.getBoundingClientRect();
    if (!r || !r.width || (A.build.on && !/data-b=/.test(step.sel)) || (A.land.on && !/data-plot/.test(step.sel)) || (A.build.k && step.sel === `[data-b=${A.build.k}]`)) { this.e.style.display = 'none'; return; }
    this.e.style.display = 'block'; const inEd = !!A.ed.id && (A.ed.tip.offsetWidth > 0); this.box.style.display = inEd && step.sel !== '#btn-claim' ? 'none' : ''; if (this.last !== step.text) { this.last = step.text; this.txt.textContent = tx(step.text); this.e.querySelector('img').src = A.img.fueang; this.box.style.animation = 'none'; this.box.offsetWidth; this.box.style.animation = ''; }
    Object.assign(this.ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: Math.min(r.width + 12, (t.closest('.board')?.getBoundingClientRect().right ?? 1e5) - r.left + 2) + 'px', height: r.height + 12 + 'px' });
    // มือหยิบบล็อกไปวางให้ดู พร้อมช่องประบอกจุดวาง
    let x = step.bin ? r.left + 24 : r.left + r.width * (t.matches('.pal') ? .62 : .5), y = r.top + r.height * .55, hy = Math.abs(Math.sin(this.t * 4)) * 8, op = 1; const de = step.drag && document.querySelector(step.drag), d = de?.getBoundingClientRect(), bd = de?.closest('.board')?.getBoundingClientRect();
    if (d) {
      const sx = step.bin ? d.left + 24 : d.left, sy = step.bin ? d.top + 60 : Math.max((bd?.top || 0) + 6, Math.min((bd?.bottom || 1e4) - 50, step.gap ? d.top - 9 : d.top)), w = step.bin ? 0 : Math.max(130, Math.min(190, r.width)); if (w) Object.assign(this.slot.style, { display: '', left: sx - 4 + 'px', top: sy + 'px', width: w + 'px', height: (step.gap ? 16 : 42) + 'px' }); else this.slot.style.display = 'none'; this.slot.classList.toggle('gap', !!step.gap); this.slot.firstChild.textContent = step.gap ? 'แทรกตรงนี้' : de.textContent ? '' : 'วางตรงนี้';
      if (this.flyK !== step.sel + step.drag) { this.flyK = step.sel + step.drag; const c = t.cloneNode(true); c.removeAttribute('data-pal'); c.querySelector('em')?.remove(); c.style.width = r.width + 'px'; this.fly.className = 'fly ' + ([...(t.closest('.blk,.pal')?.classList || [])].find((x) => x.startsWith('c-')) || ''); this.fly.replaceChildren(c); }
      const c = this.t % 3, k = Math.min(1, Math.max(0, (c - .55) / 1.25)), e = k * k * (3 - 2 * k), fx = r.left + (sx - r.left) * e, fy = r.top + ((step.gap ? sy - 12 : sy) - r.top) * e; hy = c < .35 ? (1 - c / .35) * 10 : 0; op = c > 2.6 ? 0 : 1; this.fly.style.display = c > .35 ? '' : 'none'; this.fly.style.opacity = c > 2.6 ? 0 : .88; this.fly.style.transform = `translate(${fx}px,${fy}px) rotate(1.5deg)`; x += fx - r.left; y += fy - r.top;
    } else { this.slot.style.display = this.fly.style.display = 'none'; this.flyK = null; }
    this.hand.style.transform = `translate(${x - 13}px,${y + hy - 3}px)`; this.hand.style.opacity = op; if (this.box.style.display === 'none') return;
    const bw = this.box.offsetWidth, bh = this.box.offsetHeight, gp = document.querySelector('.gpanel')?.getBoundingClientRect(); let bx, by; if (gp && r.left > gp.left - 4 && gp.left > bw + 30) { bx = gp.left - bw - 22; by = r.top - 10; } else if (r.left > innerWidth * .5 && r.top < 90) { bx = r.left - bw + 60; by = r.bottom + 46; } else if (r.left > innerWidth * .75) { bx = r.left - bw - 22; by = r.top; } else if (r.top > innerHeight * .6) { bx = r.left + r.width / 2 - bw / 2; by = r.top - bh - (A.build.on ? 66 : 26); } else { bx = r.left; by = r.bottom + 46; } if (gp && gp.left <= bw + 30 && r.left > gp.left - 4) { bx = 12; by = gp.top - bh - 10; } this.box.style.transform = `translate(${Math.max(10, Math.min(innerWidth - bw - 10, bx))}px,${Math.max(10, Math.min(innerHeight - bh - 10, by))}px)`;
  }
  // แถบคำสอนในกระดาน อยู่ที่เดิมเสมอ ไม่บังไร่ ไม่บังบล็อก
  strip(step, q) {
    const A = this.app, T = A.ed.tip, show = !!step && !!A.ed.id && !A.ed.dr?.on; if (!step && !A.ed.dr?.on || !A.ed.id) { if (!T.hidden) T.hidden = true; this.sk = null; return; } if (!show) return; const st = A.sim.s.quest, gi = q.goals.findIndex((g, i) => !A.sim.goalDone(g, i)), g = q.goals[gi], k = [step.text, step.why, step.num, step.note, gi, st.phase].join(); if (k === this.sk) return; this.sk = k; T.hidden = false; T.classList.toggle('ok', st.phase === 'ready');
    T.querySelector('small').textContent = st.phase === 'ready' ? 'ครบเป้าหมายแล้ว' : `เป้าหมาย: ${g ? A.hud.goalText(g) : tx(q.title)}`; T.querySelector('b').textContent = tx(step.text); T.querySelector('i').textContent = [step.why, step.note].filter(Boolean).map(tx).join(' '); T.querySelector('u').textContent = step.num ? `${Math.min(...step.num)}/${step.num[1]} บล็อก` : '';
  }
}
