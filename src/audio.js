// เสียงทั้งหมดสังเคราะห์สดด้วย WebAudio
export class Sound {
  constructor() { this.vm = .5; this.vs = .8; this.beat = 0; this.nextT = 0; this.night = 0; }
  start() {
    if (this.c) { this.c.resume(); return; } const c = this.c = new (window.AudioContext || window.webkitAudioContext)();
    this.out = c.createDynamicsCompressor(); this.gate = c.createGain(); this.out.connect(this.gate); this.gate.connect(c.destination); this.m = c.createGain(); this.s = c.createGain(); this.m.connect(this.out); this.s.connect(this.out); this.vol();
    // สายเพลง: ตัดแหลมให้นุ่มเหมือนเทป เสียงโยกนิดๆ แล้วมีสะท้อนไกลๆ
    const lp = this.lp = c.createBiquadFilter(), wow = c.createDelay(.1), lfo = c.createOscillator(), lg = c.createGain(), lf2 = c.createOscillator(), lg2 = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 2300; lp.Q.value = .4; wow.delayTime.value = .02; lfo.frequency.value = .45; lg.gain.value = .0011; lf2.frequency.value = 5.3; lg2.gain.value = .00007; lfo.connect(lg); lg.connect(wow.delayTime); lf2.connect(lg2); lg2.connect(wow.delayTime); lfo.start(); lf2.start();
    this.mb = c.createGain(); this.mb.connect(lp); lp.connect(wow); wow.connect(this.m); this.db = c.createGain(); this.db.connect(this.m);
    const dl = c.createDelay(1), fb = c.createGain(), w = c.createGain(), df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 1300; dl.delayTime.value = .41; fb.gain.value = .3; w.gain.value = .26; wow.connect(dl); dl.connect(df); df.connect(fb); fb.connect(dl); df.connect(w); w.connect(this.m);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = n;
    { const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), x = b.getChannelData(0); let h = 0; for (let i = 0; i < x.length; i++) { h = h * .97 + (Math.random() * 2 - 1) * .03; x[i] = h * .16 + (Math.random() < .00022 ? (Math.random() - .5) * 1.1 : 0); } const v = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700; v.buffer = b; v.loop = true; g.gain.value = .05; v.connect(hp); hp.connect(g); g.connect(this.m); v.start(); }   // เสียงแผ่นเสียงเก่า
    this.rainG = this.loop(1400, 'lowpass'); this.windG = this.loop(320, 'bandpass'); this.windG.gain.value = .035; this.nextT = c.currentTime + .3;
  }
  // สลับไปแท็บอื่นหรือย่อหน้าต่าง: เบาลงแล้วพักทั้งระบบเสียง กลับมาก็เล่นต่อจากเดิม
  hush(on) {
    const c = this.c; if (!c) return; clearTimeout(this.ht); if (!on) c.resume(); const g = this.gate.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 0 : 1, t + (on ? .12 : .5));
    if (on) this.ht = setTimeout(() => c.suspend(), 180);
  }
  loop(f, t) { const s = this.c.createBufferSource(), q = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.nb; s.loop = true; q.type = t; q.frequency.value = f; g.gain.value = 0; s.connect(q); q.connect(g); g.connect(this.s); s.start(); return g; }
  vol() { if (!this.c) return; this.m.gain.value = this.vm * .85; this.s.gain.value = this.vs * .7; }
  tone(f, d = .15, o = {}) { if (!this.c) return; const c = this.c, t = (o.at ?? c.currentTime) + (o.dl || 0), a = c.createOscillator(), g = c.createGain(); a.type = o.t || 'sine'; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v ?? .2, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0008, t + d); a.connect(g); g.connect(o.bus || this.s); a.start(t); a.stop(t + d + .03); }
  hiss(f, d, v, o = {}) { if (!this.c) return; const c = this.c, t = c.currentTime + (o.dl || 0), s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; q.type = o.t || 'bandpass'; q.Q.value = o.q || 1.2; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q); q.connect(g); g.connect(this.s); s.start(t, Math.random()); s.stop(t + d); }
  play(n, p = 0) {
    if (!this.c) return; const now = this.c.currentTime; this.last ||= {}; if (now - (this.last[n] || 0) < .045) return; this.last[n] = now;
    const T = (...a) => this.tone(...a), H = (...a) => this.hiss(...a);
    ({ click: () => { T(520, .07, { t: 'triangle', v: .16 }); T(880, .05, { v: .06, dl: .02 }); }, pick: () => T(420, .08, { t: 'triangle', v: .2, to: 640 }), drop: () => { T(240, .09, { t: 'triangle', v: .34, to: 150 }); H(1800, .04, .12); }, del: () => T(380, .14, { t: 'triangle', v: .2, to: 130 }),
      run: () => [392, 523, 784].forEach((f, i) => T(f, .16, { t: 'triangle', v: .18, dl: i * .07 })), stop: () => [520, 350].forEach((f, i) => T(f, .14, { t: 'triangle', v: .16, dl: i * .08 })), move: () => T(150, .09, { v: .05, t: 'triangle', to: 190 }), turn: () => T(210, .09, { v: .05, t: 'triangle', to: 270 }),
      tick: () => T(1350, .025, { v: .035 }), chop: () => { H(900, .05, .3, { to: 300 }); T(170, .09, { v: .28, to: 90 }); H(500, .3, .16, { to: 120, dl: .12 }); T(240, .2, { t: 'triangle', v: .14, to: 70, dl: .12 }); }, dig: () => { H(480, .2, .26, { to: 160 }); T(80, .14, { v: .2, to: 50 }); }, fill: () => { H(320, .24, .26, { to: 110 }); T(66, .16, { v: .24, to: 46 }); }, till: () => { H(600, .16, .22, { to: 250 }); T(95, .12, { v: .22, to: 60 }); }, plant: () => { T(660, .07, { v: .12 }); T(990, .09, { v: .1, dl: .06 }); }, water: () => H(2600, .28, .12, { to: 1100 }), harvest: () => { H(3200, .07, .14); T(587, .1, { t: 'triangle', v: .17 }); T(880, .16, { t: 'triangle', v: .15, dl: .06 }); }, deliver: () => [392, 494, 587, 784].forEach((f, i) => T(f, .13, { t: 'triangle', v: .16, dl: i * .05 })),
      coin: () => { T(1175, .08, { t: 'square', v: .045 }); T(1568, .22, { t: 'square', v: .045, dl: .07 }); }, fail: () => { T(220, .12, { t: 'square', v: .05 }); T(175, .18, { t: 'square', v: .05, dl: .1 }); }, spray: () => H(1600, 1.2, .13, { to: 2600 }), cook: () => { H(900, .5, .08); [523, 659, 784].forEach((f, i) => T(f, .2, { v: .12, dl: .08 * i })); }, egg: () => { T(700, .06, { t: 'triangle', v: .15, to: 480 }); T(760, .09, { t: 'triangle', v: .15, to: 500, dl: .1 }); },
      ready: () => [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, .35, { t: 'triangle', v: .18, dl: i * .09 })), unlock: () => [587, 740, 880, 1175].forEach((f, i) => { T(f, .4, { t: 'triangle', v: .16, dl: i * .11 }); T(f * 2, .3, { v: .05, dl: i * .11 }); }), page: () => H(2400, .2, .12, { to: 900 }), boom: () => { H(300, .7, .3, { t: 'lowpass', to: 80 }); H(4200, .6, .07, { dl: .1 }); },
      talk: () => { const b = { robot: 620, f: 400, k: 560, m: 240 }[p] || 400; T(b * (1 + Math.random() * .35), .055, { t: p === 'robot' ? 'square' : 'triangle', v: p === 'robot' ? .028 : .1 }); } })[n]?.();
  }
  // คีย์บอร์ดไฟฟ้านุ่มๆ: เสียงหลักกับกระดิ่งบางๆ ตอนกด
  keys(f, at, d, v) {
    const c = this.c, g = c.createGain(), a = c.createOscillator(), b = c.createOscillator(), bg = c.createGain(), h = c.createOscillator(), hg = c.createGain(); a.frequency.value = f; b.type = 'triangle'; b.frequency.value = f * 1.003; h.frequency.value = f * 4; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .012); g.gain.exponentialRampToValueAtTime(v * .45, at + d * .4); g.gain.exponentialRampToValueAtTime(.0006, at + d);
    bg.gain.value = .35; hg.gain.setValueAtTime(.22, at); hg.gain.exponentialRampToValueAtTime(.001, at + .18); a.connect(g); b.connect(bg); bg.connect(g); h.connect(hg); hg.connect(g); g.connect(this.mb); for (const o of [a, b, h]) { o.start(at); o.stop(at + d + .05); }
  }
  bass(f, at, d, v) { const c = this.c, o = c.createOscillator(), p = c.createOscillator(), g = c.createGain(), pg = c.createGain(); o.frequency.value = f; p.type = 'triangle'; p.frequency.value = f; pg.gain.value = .3; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .02); g.gain.setValueAtTime(v, at + d * .6); g.gain.exponentialRampToValueAtTime(.0008, at + d); o.connect(g); p.connect(pg); pg.connect(g); g.connect(this.mb); o.start(at); p.start(at); o.stop(at + d + .03); p.stop(at + d + .03); }
  drum(k, at, v) {
    const c = this.c; if (k === 'kick') { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(115, at); o.frequency.exponentialRampToValueAtTime(44, at + .11); g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0008, at + .26); o.connect(g); g.connect(this.db); o.start(at); o.stop(at + .3); return; }
    const [f, d, q] = { snare: [1500, .15, .7], rim: [2100, .045, 3], hat: [6800, .045, .8], open: [6200, .16, .8] }[k], s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0008, at + d); s.connect(b); b.connect(g); g.connect(this.db); s.start(at, Math.random()); s.stop(at + d + .02); if (k === 'snare') { const o = c.createOscillator(), h = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(190, at); o.frequency.exponentialRampToValueAtTime(130, at + .08); h.gain.setValueAtTime(v * .55, at); h.gain.exponentialRampToValueAtTime(.0008, at + .1); o.connect(h); h.connect(this.db); o.start(at); o.stop(at + .12); }
  }
  // เพลงพื้นหลังแนว lo-fi: คอร์ดเจ็ดและเก้า กลองสวิงเบาๆ เบสเดินช้า ทำนองสุ่มจากวลีเดิมจึงจำได้แต่ไม่ซ้ำ
  tick(rain, night) {
    const c = this.c; if (!c || c.state !== 'running') return; this.rainG.gain.value += (rain * .2 - this.rainG.gain.value) * .03; this.night = night;
    if (Math.random() < .006) { if (night > .5) for (let i = 0; i < 5; i++) this.tone(4100 + Math.random() * 120, .035, { v: .012, dl: i * .055 }); else if (!rain) { const f = 2100 + Math.random() * 1300; for (let i = 0; i < 2 + Math.random() * 3; i++) this.tone(f, .09, { v: .014, to: f * (Math.random() < .5 ? 1.25 : .82), dl: i * .13 }); } }
    this.lp.frequency.value += ((night > .5 ? 1500 : rain > .3 ? 1750 : 2300) - this.lp.frequency.value) * .01; if (this.nextT < c.currentTime - .5) this.nextT = c.currentTime + .1; while (this.nextT < c.currentTime + .28) this.lofi(night);
  }
  lofi(night) {
    const b = this.beat++, q = 60 / (night > .5 ? 66 : 74) / 4, s = b % 16, bar = b >> 4, sec = (bar >> 3) % 6, at = this.nextT + (b % 2 ? q * .24 : 0) + Math.random() * .006; this.nextT += q; if (this.vm <= 0) return; const R = Math.random, hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
    // ตัวเลขคือ [เบส, เสียงคอร์ด...]
    const SETS = [[[41, 60, 64, 67, 72], [40, 59, 62, 67, 71], [38, 60, 65, 69, 72], [43, 59, 65, 69, 74]], [[36, 59, 62, 64, 67], [45, 60, 64, 67, 71], [38, 60, 64, 65, 69], [43, 57, 62, 65, 71]], [[41, 57, 60, 64, 67], [43, 59, 62, 65, 69], [40, 59, 62, 67, 71], [45, 60, 64, 67, 72]]];
    const ch = SETS[[0, 1, 0, 2, 1, 2][sec]][bar % 4], soft = sec === 0 && this.beat < 130 || sec === 3 && bar % 8 < 4, N = night > .5 ? .8 : 1;
    if (s === 0 || (s === 10 && bar % 2)) ch.slice(1).forEach((n, i) => this.keys(hz(n), at + i * .022 + R() * .008, s ? q * 6 : q * 11, (.052 - i * .004) * N)); if (s === 7 && R() < .35) this.keys(hz(ch[4]), at, q * 4, .03);
    if (s === 0) this.bass(hz(ch[0]), at, q * 6, .2); if (s === 7 && R() < .6) this.bass(hz(ch[0]), at, q * 2, .12); if (s === 10) this.bass(hz(ch[0] + (R() < .5 ? 7 : 0)), at, q * 4, .16);
    if (!soft) { if (s === 0 || s === 10 || (s === 7 && bar % 4 === 3)) this.drum('kick', at, .4 * N); if (s === 4 || s === 12) this.drum(night > .5 ? 'rim' : 'snare', at + .012, .17 * N); if (s % 2 === 0) this.drum('hat', at, (s % 4 ? .05 : .03) * N); else if (R() < .13) this.drum('hat', at, .022); if (s === 14 && bar % 4 === 3) this.drum('open', at, .035); }
    // ทำนอง: แต่งวลีสองห้องไว้ แล้วเล่นวนพร้อมดัดนิดหน่อย เว้นช่วงให้หายใจ
    if (b % 128 === 0 || !this.riff) { const P = [72, 74, 76, 79, 81, 84]; let k = 2; this.riff = Array.from({ length: 32 }, (_, i) => { if (R() > (i % 4 === 0 ? .42 : i % 2 === 0 ? .3 : .08) || i > 26) return null; k = Math.max(0, Math.min(5, k + ((R() * 5) | 0) - 2)); return P[k]; }); }
    const n = this.riff[b % 32]; if (n && sec !== 0 && bar % 4 < 3 && R() < .88) this.keys(hz(n), at, q * (3 + R() * 3), .05 * N);
  }
}
