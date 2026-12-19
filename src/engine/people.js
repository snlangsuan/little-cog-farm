// ลูกแก้วสื่อสาร: คนจากดาวดวงอื่นคุยผ่านลูกแก้วลอยได้ แต่ละลูกแต่งตามนิสัยเจ้าของ
import { THREE, Kit, M, damp } from './kit.js';
import { screen } from './robots.js';
import { Blob, strawHat, tache, beard } from './shape.js';
const G = THREE.Group, PI = Math.PI;
const L = { jaem: ['#f2a0ac', '#fff4e2', '#ffd9a0'], muek: ['#7fa8d0', '#f3ead4', '#ffcf7a'], toey: ['#b6dc8c', '#fffbe8', '#fff0a8'], som: ['#dcc08a', '#f8f0dc', '#c8f0d0'], ta: ['#9cc4b8', '#fdf6e4', '#ffe2a0'] };
export function makePerson(id) {
  const [a, b, eye] = L[id], g = new G(), o = new G(); g.add(o); const LO = (a) => .075 + .115 * Math.max(0, Math.min(1, (Math.cos(a) + .1) * 1.6)), S = new Blob(.345, .325, .33, 2.3), q0 = Kit.q; Kit.q = 1.6; const k = new Kit().add(S.geo(60), a).add(S.belt(-.22, -.15, .015), b);
  for (const s of [-1, 1]) k.cyl(.07, .076, .045, b, { p: [s * .35, .02, 0], r: [0, 0, PI / 2], seg: 34 }).cyl(.04, .044, .03, a, { p: [s * .372, .02, 0], r: [0, 0, PI / 2], seg: 28 });
  if (id === 'jaem') { k.add(S.cap(LO), '#e0705e').ball(.085, '#e0705e', { p: [0, .37, -.06], seg: 18 }); for (let i = 0; i < 7; i++) { const t = i * .9; const a = t + .45, p = S.at(a, .255 - (i % 2) * .05), N = S.nor(p.x, p.y, p.z); k.ball(.021, '#fff4e2', { p: p.addScaledVector(N, .014).toArray(), seg: 14 }); } }
  if (id === 'muek') k.add(S.cap(LO), '#f0a050').ball(.24, '#f0a050', { p: [0, .212, .26], s: [1, .1, .85], r: [.12, 0, 0], seg: 24 }).add(tache(), '#6b4836', { c2: '#80594a', p: [0, -.09, .35], s: 1 });
  if (id === 'toey') { for (const s of [-1, 1]) k.ball(.1, '#ff9eb4', { p: [s * .09, .35, 0], s: [1, .72, .55], r: [0, 0, s * .45], seg: 18 }); k.ball(.045, '#ffe08a', { p: [0, .345, .03], seg: 14 }); }
  if (id === 'som') { for (const s of [-1, 1]) k.tor(.092, .014, '#8a6f52', { p: [s * .108, .038, .338], seg: 36 }); k.rod([-.018, .045, .352], [.018, .045, .352], .01, '#8a6f52').tor(.26, .055, '#e0705e', { p: [0, -.25, 0], r: [PI / 2, 0, 0], seg: 34 }).cap(.04, .12, '#e0705e', { p: [.12, -.32, .2], r: [-.2, 0, .2] }); }
  if (id === 'ta') { const h = new G(); h.position.set(0, .25, -.01); h.rotation.x = -.07; h.add(strawHat(new Kit(), .238, .19, .17, ['#3f7f98', '#78b4c8']).mesh(M.solid2)); o.add(h); k.add(beard(), '#f0eade', { c2: '#fffdf6', p: [0, -.145, .3] }).add(tache(), '#f4efe6', { c2: '#fffdf6', p: [0, -.098, .352], s: .9 }); }
  const E = screen(o, k, S, { b, light: eye }, .235, .135, { y: .02, sp: .108, r: .05, eye: { mouth: id !== 'muek' && id !== 'ta' } }); Kit.q = q0; o.add(k.mesh(M.bot2));
  const r = new THREE.Mesh(new THREE.TorusGeometry(.14, .022, 10, 34).rotateX(PI / 2), M.glow('#8ff0ff', 1.2)); r.position.y = -.4; o.add(r); const f = new THREE.Mesh(new THREE.CylinderGeometry(.12, .03, .26, 24, 1, true), M.jet('#8ff0ff')); f.position.y = -.54; o.add(f); let w = Math.random() * 9;
  return { g, height: 1.7, head: 1.1, tick(dt, talk, wave) { w += dt; o.position.y = 1.1 + Math.sin(w * 2) * .05 + (talk ? Math.abs(Math.sin(w * 8)) * .045 : 0); o.rotation.z = Math.sin(w * 1.3) * .06 + (wave ? Math.sin(w * 9) * .16 : 0); o.rotation.x = talk ? Math.sin(w * 5) * .05 : 0; const s = talk ? 1 + Math.sin(w * 16) * .012 : 1; o.scale.set(1 / s, s, 1 / s); r.scale.setScalar(1 + Math.sin(w * 6) * .06); if (wave) E.joy(.3); E.tick(dt, ''); } };
}
