// นิยามบล็อกคำสั่งทั้งหมด: {ชื่อพารามิเตอร์} ในป้ายจะกลายเป็นช่องปรับค่า
const n = (d, max = 14) => ({ t: 'num', d, min: 1, max });
export const BLOCKS = {
  // เคลื่อนที่
  fwd: { cat: 'move', icon: 'up', label: 'เดินหน้า {n} ช่อง', p: { n: n(1, 20) }, fly: 'บินหน้า {n} ช่อง', dev: ['bot', 'drone'] },
  back: { cat: 'move', icon: 'down', label: 'ถอยหลัง {n} ช่อง', p: { n: n(1, 20) }, fly: 'บินถอยหลัง {n} ช่อง', dev: ['bot', 'drone'] },
  left: { cat: 'move', icon: 'left', label: 'เลี้ยวซ้าย', dev: ['bot', 'drone'] },
  right: { cat: 'move', icon: 'right', label: 'เลี้ยวขวา', dev: ['bot', 'drone'] },
  seek: { cat: 'move', icon: 'search', label: 'บินไปหา {t}', p: { t: { t: 'seek', d: 'ripe' } }, dev: ['drone'] },
  home: { cat: 'move', icon: 'home', label: 'กลับแท่นชาร์จ', dev: ['bot', 'drone'] },
  haul: { cat: 'move', icon: 'truck', label: 'ขับไปที่เก็บของใกล้สุด', fly: 'บินไปที่เก็บของใกล้สุด', dev: ['bot', 'drone'], old: true },
  plug: { cat: 'move', icon: 'plug', label: 'ขับไปแท่นชาร์จใกล้สุด', fly: 'บินไปแท่นชาร์จใกล้สุด', dev: ['bot', 'drone'], old: true },
  // ขับไปที่ไหนก็ได้บล็อกเดียว: ที่เก็บของใกล้สุด แท่นชาร์จใกล้สุด หรือเครื่องที่เลือก
  goto: { cat: 'move', icon: 'truck', label: 'ขับไปที่ {m}', fly: 'บินไปที่ {m}', p: { m: { t: 'place', d: 'store' } }, dev: ['bot', 'drone'] },
  // งานฟาร์ม
  till: { cat: 'farm', icon: 'hoe', label: 'พรวนดิน', dev: ['bot'] },
  plant: { cat: 'farm', icon: 'seed', label: 'ปลูก {crop}', p: { crop: { t: 'crop', d: 'lettuce' } }, dev: ['bot', 'drone'] },
  water: { cat: 'farm', icon: 'drop', label: 'รดน้ำ', dev: ['bot', 'drone'] },
  draw: { cat: 'farm', icon: 'bucket', label: 'ไปตักน้ำ', dev: ['bot', 'drone'] },
  fert: { cat: 'farm', icon: 'sack', label: 'ใส่ปุ๋ย', dev: ['bot'] },
  harvest: { cat: 'farm', icon: 'basket', label: 'เก็บเกี่ยว', dev: ['bot', 'drone'] },
  deliver: { cat: 'farm', icon: 'crate', label: 'ส่งของลงลัง', dev: ['bot', 'drone'], old: true },
  chop: { cat: 'farm', icon: 'axe', label: 'ตัดต้นไม้ข้างหน้า', dev: ['bot'] },
  grub: { cat: 'farm', icon: 'stump', label: 'ขุดตอข้างหน้า', dev: ['bot'] },
  ptree: { cat: 'farm', icon: 'sapling', label: 'ปลูกกล้าข้างหน้า', dev: ['bot'] },
  // ขุดกับถมเป็นงานครั้งเดียว ย้ายไปเป็นเครื่องมือในมือผู้เล่น คงไว้ให้โปรแกรมในเซฟเก่ายังทำงาน
  dig: { cat: 'farm', icon: 'shovel', label: 'ขุดดินข้างหน้า', dev: ['bot'] },
  fill: { cat: 'farm', icon: 'mound', label: 'ถมดินข้างหน้า', dev: ['bot'] },
  pumpon: { cat: 'farm', icon: 'pump', label: 'เปิดปั๊มน้ำ', dev: ['sprinkler'] },
  pumpoff: { cat: 'farm', icon: 'pumpx', label: 'ปิดปั๊มน้ำ', dev: ['sprinkler'] },
  dripon: { cat: 'farm', icon: 'drops', label: 'ปล่อยน้ำหยด', dev: ['sprinkler'] },
  spray: { cat: 'farm', icon: 'spray', label: 'พ่นน้ำ {z}', p: { z: { t: 'zone', d: 1 } }, dev: ['sprinkler'] },
  cook: { cat: 'farm', icon: 'pot', label: 'ทำอาหาร {r}', p: { r: { t: 'dish', d: 'salad' } }, dev: ['kitchen'] },
  feed: { cat: 'farm', icon: 'feed', label: 'เติมรางด้วย {crop}', p: { crop: { t: 'feed', d: 'lettuce' } }, dev: ['coop'] },
  collect: { cat: 'farm', icon: 'egg', label: 'กวาดไข่ลงถาด', dev: ['coop'] },
  // สายการผลิต ฝั่งหุ่น: ที่เก็บของ > ส่งเข้าคิวเครื่อง แล้วไปทำอย่างอื่นได้เลย / รับของเสร็จ > ที่เก็บของ
  // ฝั่งเครื่อง: make อยู่บนกระดานของเครื่องเอง
  make: { cat: 'make', icon: 'gearw', label: 'ผลิต {r}', p: { r: { t: 'recipe', d: 'any' } }, dev: ['mach'] },
  fetch: { cat: 'make', icon: 'take', label: 'ไปหยิบ {item} {n} ชิ้น', p: { item: { t: 'item', d: 'wheat' }, n: n(6, 30) }, dev: ['bot', 'drone'] },
  put: { cat: 'make', icon: 'load', label: 'ไปใส่ของเข้า {m}', p: { m: { t: 'mach', d: 'mill' } }, dev: ['bot', 'drone'] },
  get: { cat: 'make', icon: 'unload', label: 'ไปรับ {item} จาก {m}', p: { item: { t: 'out', d: 'any' }, m: { t: 'mach', d: 'mill' } }, dev: ['bot', 'drone'] },
  store: { cat: 'make', icon: 'crate', label: 'เอาไปเก็บ', dev: ['bot', 'drone'] },
  // บล็อกรุ่นเก่า: ยังรันได้ในโปรแกรมเดิม แต่ไม่แสดงในแถบบล็อกแล้ว ตอนโหลดเซฟจะแปลงเป็นบล็อกใหม่ให้ (ดู upgradeProg)
  take: { cat: 'make', icon: 'take', label: 'หยิบ {item} {n} ชิ้น', p: { item: { t: 'item', d: 'wheat' }, n: n(6, 30) }, dev: ['bot'], old: true },
  load: { cat: 'make', icon: 'load', label: 'ใส่วัตถุดิบเข้าเครื่อง', dev: ['bot'], old: true },
  unload: { cat: 'make', icon: 'unload', label: 'หยิบของที่ทำเสร็จ', dev: ['bot'], old: true },
  // ควบคุม
  charge: { cat: 'flow', icon: 'bolt', label: 'ชาร์จไฟจนเต็ม', dev: ['bot', 'drone'] },
  wait: { cat: 'flow', icon: 'clock', label: 'รอ {n} วินาที', p: { n: n(5, 60) } },
  rep: { cat: 'flow', icon: 'loop', label: 'ทำซ้ำ {n} รอบ', p: { n: n(3, 50) }, body: true },
  forever: { cat: 'flow', icon: 'infinity', label: 'ทำซ้ำตลอดไป', body: true, cap: true },
  until: { cat: 'flow', icon: 'flag', label: 'ทำซ้ำจนกว่า {c}', p: { c: { t: 'cond' } }, body: true },
  // ตัดสินใจ
  if: { cat: 'sense', icon: 'question', label: 'ถ้า {c}', p: { c: { t: 'cond' } }, body: true },
  ifelse: { cat: 'sense', icon: 'branch', label: 'ถ้า {c}', p: { c: { t: 'cond' } }, body: true, else: true },
  call: { cat: 'fn', icon: 'star', label: 'ทำสูตรลัด' },
};
// ชื่อบล็อกแบบอ่านในกล่องบล็อกและหน้าต่างรางวัล
export const blockName = (o, air) => { const d = BLOCKS[o]; return (air && d.fly || d.label).replace(/\{(\w+)\}/g, (_, k) => (d.p[k].t === 'num' ? d.p[k].d : d.p[k].t === 'cond' ? '...' : '')).trim() + (d.else ? ' ไม่งั้น...' : ''); };
export const CATS = { move: 'เคลื่อนที่', farm: 'งานฟาร์ม', make: 'สายการผลิต', flow: 'ควบคุม', sense: 'ตัดสินใจ', fn: 'สูตรลัด' };

export const CONDS = {
  ripe: { label: 'ผลสุกแล้ว', dev: ['bot', 'drone'] },
  dry: { label: 'ดินแห้ง', dev: ['bot', 'drone'] },
  empty: { label: 'แปลงว่าง', dev: ['bot', 'drone'] },
  untilled: { label: 'ดินยังไม่พรวน', dev: ['bot'] },
  old: { label: 'ผักเสียแล้ว', dev: ['bot', 'drone'] },
  fertd: { label: 'ใส่ปุ๋ยแล้ว', dev: ['bot'] },
  blocked: { label: 'ข้างหน้าตัน', dev: ['bot', 'drone'] },
  ahead: { label: 'ข้างหน้าเป็น {a}', dev: ['bot'], p: 'a' },
  row: { label: '{ax} {rn} {cmp}', name: 'แถวที่ / ช่องที่ ...', dev: ['bot', 'drone'], p: 'row' },
  mark: { label: 'อยู่บนป้าย {m}', dev: ['bot', 'drone'], p: 'm' },
  notank: { label: 'ถังน้ำหมด', dev: ['bot', 'drone'] },
  bagfull: { label: 'ตะกร้าเต็ม', dev: ['bot', 'drone'] },
  found: { label: 'เจอ {t} ในฟาร์ม', dev: ['drone'], p: 't' },
  zonedry: { label: '{z} มีดินแห้ง', dev: ['sprinkler'], p: 'z' },
  lvl: { label: 'น้ำในหอต่ำกว่า {n}', dev: ['sprinkler'], p: 'n' },
  dripdry: { label: 'แปลงน้ำหยดแห้ง', dev: ['sprinkler'] },
  tankempty: { label: 'น้ำหมดถัง', dev: ['sprinkler'] },
  low: { label: 'แบตต่ำกว่า {pct}', dev: ['bot', 'drone'], p: 'pct' },
  qin: { label: 'ในคิวมี {item} ครบ {n}', dev: ['mach', 'kitchen', 'coop'], p: 'stock' },
  qout: { label: 'ของเสร็จรอรับครบ {n}', dev: ['mach', 'kitchen', 'coop'], p: 'n' },
  grid: { label: 'ไฟสำรองต่ำกว่า {pct}', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'], p: 'pct' },
  sunny: { label: 'แดดออก', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'] },
  full: { label: '{item} เต็มยุ้ง', dev: ['mach', 'bot', 'drone', 'kitchen', 'coop'], p: 'stock' },
  stock: { label: 'ในที่เก็บมี {item} ครบ {n}', dev: ['mach', 'kitchen', 'coop', 'bot', 'drone'], p: 'stock' },
  mdone: { label: '{mc} มีของเสร็จ', dev: ['bot', 'drone'], p: 'mc' },
  mneed: { label: '{mc} ว่างงาน', dev: ['bot', 'drone'], p: 'mc' },
  troughempty: { label: 'รางอาหารว่าง', dev: ['coop'] },
  haseggs: { label: 'มีไข่ในรัง', dev: ['coop'] },
  rain: { label: 'ฝนตก', dev: ['bot', 'drone', 'sprinkler'] },
  night: { label: 'กลางคืน', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'] },
  pest: { label: 'ช่องนี้มีแมลง', dev: ['bot', 'drone'] },
  inseason: { label: '{item} ขึ้นในฤดูนี้', dev: ['bot', 'drone', 'mach', 'kitchen', 'coop'], p: 'stock' },
  storm: { label: 'พายุใกล้มา', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'] },
};
// แถวนับจากแท่น A-01 ไปทางขวา ช่องนับจากแท่นลึกเข้าไปในแปลง
export const AXES = { x: 'แถวที่', y: 'ช่องที่' }, CMPS = { ge: 'ขึ้นไป', le: 'ลงมา', eq: 'เท่านั้น' };
export const AHEAD = { tree: 'ต้นไม้', fruit: 'ต้นไม้มีผล', snag: 'ต้นไม้ตาย', stump: 'ตอไม้', sapling: 'กล้าไม้', plot: 'ดินพรวนแล้ว', rock: 'หิน', water: 'น้ำ', pit: 'หลุม', high: 'ที่สูงกว่า', low: 'ที่ต่ำกว่า' };
export const SEEKS = { ripe: 'ผลสุก', dry: 'ต้นที่ดินแห้ง', empty: 'แปลงว่าง', box: 'กล่องเสบียง', pest: 'แมลง' };

export const DEVICES = {
  fueang: { type: 'bot', name: 'A-01', role: 'หุ่นไถรุ่นแรก', home: [0, 0] },
  nut: { type: 'bot', name: 'A-02', role: 'หุ่นไถรุ่นน้อง', home: [1, 0] },
  slak: { type: 'bot', name: 'A-03', role: 'หุ่นไถ ประกอบเอง', home: [3, 0] },
  plao: { type: 'bot', name: 'A-04', role: 'หุ่นไถ ประกอบเอง', home: [4, 0] },
  waen: { type: 'bot', name: 'A-05', role: 'หุ่นไถ ประกอบเอง', home: [5, 0] },
  kliao: { type: 'bot', name: 'A-06', role: 'หุ่นไถ ประกอบเอง', home: [6, 0] },
  // ภาคต่อ: หุ่นรุ่น B ปลดจากบท "หุ่นรุ่นพี่" ซื้อที่อู่ นับเกินจำนวนหุ่นไถที่ระดับไร่ให้ได้หนึ่งตัว ตะกร้าใหญ่ แรงกว่ารุ่น A
  bee: { type: 'bot', name: 'B-01', role: 'หุ่นไถรุ่นพี่', home: [7, 0], after: true, fx: { bag: 12, move: .1, work: .1, till: .15 } },
  foi: { type: 'sprinkler', name: 'W-01', role: 'หอพ่นน้ำ' },
  mo: { type: 'kitchen', name: 'K-01', role: 'ครัวอัตโนมัติ' },
  kuk: { type: 'coop', name: 'C-01', role: 'เล้าไก่อัตโนมัติ' },
  peek: { type: 'drone', name: 'AH-01', role: 'โดรนนักสำรวจ', home: [2, 0] },
};

// เครื่องผลิตในโรงงานมีกระดานของตัวเองทุกหลัง รหัส P-01, P-02, ... (ไม่โผล่ตอนวนรายชื่อ เพราะจำนวนขึ้นกับที่ผู้เล่นวาง)
export const MAX_MACH = 60;
for (let i = 1; i <= MAX_MACH; i++) Object.defineProperty(DEVICES, 'P' + i, { value: { type: 'mach', name: `P-${String(i).padStart(2, '0')}`, role: 'เครื่องผลิต' } });

let uid = 1;
export const newId = () => 'b' + (uid++).toString(36) + Math.random().toString(36).slice(2, 5);
export function makeBlock(op, over = {}) {
  const d = BLOCKS[op], b = { id: newId(), op };
  for (const k in d.p || {}) b[k] = d.p[k].t === 'cond' ? { k: null } : d.p[k].d;
  if (d.body) b.body = [];
  if (d.else) b.else = [];
  return Object.assign(b, over);
}
export const cloneBlocks = (list) => list.map((b) => {
  const c = { ...b, id: newId() };
  if (b.c) c.c = { ...b.c };
  if (b.body) c.body = cloneBlocks(b.body);
  if (b.else) c.else = cloneBlocks(b.else);
  return c;
});
export function walk(list, fn) { for (const b of list) { fn(b); if (b.body) walk(b.body, fn); if (b.else) walk(b.else, fn); } }
export function countBlocks(prog) {
  let c = 0, call = false;
  walk(prog.main, (b) => { c++; if (b.op === 'call') call = true; });
  if (call) walk(prog.fn, () => c++);
  return c;
}
// ตัวช่วยเขียนโปรแกรมตัวอย่างแบบย่อ
export const B = {
  fwd: (n = 1) => makeBlock('fwd', { n }), back: (n = 1) => makeBlock('back', { n }),
  left: () => makeBlock('left'), right: () => makeBlock('right'), home: () => makeBlock('home'),
  till: () => makeBlock('till'), plant: (crop) => makeBlock('plant', { crop }), water: () => makeBlock('water'), draw: () => makeBlock('draw'), pumpon: () => makeBlock('pumpon'), pumpoff: () => makeBlock('pumpoff'), dripon: () => makeBlock('dripon'),
  // เช็กถังก่อนรด ใช้กลางแถวได้เพราะตักเสร็จแล้วกลับมาช่องเดิม
  wet: () => [B.if({ k: 'notank' }, B.draw()), B.water()],
  harvest: () => makeBlock('harvest'), deliver: () => makeBlock('deliver'), wait: (n) => makeBlock('wait', { n }),
  rep: (n, ...body) => makeBlock('rep', { n, body }), forever: (...body) => makeBlock('forever', { body }),
  until: (c, ...body) => makeBlock('until', { c, body }), if: (c, ...body) => makeBlock('if', { c, body }),
  ifelse: (c, body, els) => makeBlock('ifelse', { c, body, else: els }),
  chop: () => makeBlock('chop'), grub: () => makeBlock('grub'), ptree: () => makeBlock('ptree'), dig: () => makeBlock('dig'), fill: () => makeBlock('fill'),
  fetch: (item, n) => makeBlock('fetch', { item, n }), put: (m) => makeBlock('put', { m }), get: (m, item = 'any') => makeBlock('get', { m, item }), make: (r = 'any') => makeBlock('make', { r }), store: () => makeBlock('store'),
  take: (item, n) => makeBlock('take', { item, n }), goto: (m = 'store') => makeBlock('goto', { m }), load: () => makeBlock('load'), unload: () => makeBlock('unload'),
  haul: () => makeBlock('haul'), plug: () => makeBlock('plug'), charge: () => makeBlock('charge'), call: () => makeBlock('call'), spray: (z) => makeBlock('spray', { z }), cook: (r) => makeBlock('cook', { r }),
  feed: (crop) => makeBlock('feed', { crop }), fert: () => makeBlock('fert'), collect: () => makeBlock('collect'), seek: (t) => makeBlock('seek', { t }),
};

// แปลงโปรแกรมจากบล็อกรุ่นเก่าเป็นบล็อกชุดใหม่ (ไม่ซ้ำซ้อน): คู่ที่ใช้ด้วยกันรวมเป็นบล็อกเดียว
// ขับไปที่เครื่อง + ใส่วัตถุดิบ = ไปใส่ของเข้า, ขับไปที่เครื่อง + หยิบของเสร็จ = ไปรับ, ขับไปที่เก็บ + ส่งลงลัง = เอาไปเก็บ
// กลับแท่นชาร์จ + ส่งลงลัง = เอาไปเก็บ แล้วกลับแท่นชาร์จ (ยังจบที่เดิม), หยิบ = ไปหยิบ, ขับไปแท่นชาร์จ = ขับไปที่ แท่นชาร์จ
export const OLD_OPS = { deliver: 'store', haul: 'goto', plug: 'goto', take: 'fetch', load: 'put', unload: 'get' };
export function upgradeList(L, lastM = 'mill') {
  const out = [];
  for (let i = 0; i < L.length; i++) {
    const b = L[i], nx = L[i + 1], mk = (op, o) => ({ ...makeBlock(op, o), id: b.id });
    if (b.body) b.body = upgradeList(b.body, lastM); if (b.else) b.else = upgradeList(b.else, lastM);
    if (b.op === 'goto' && BLOCKS.goto.p.m && b.m && !['store', 'pad'].includes(b.m)) lastM = b.m;
    if (b.op === 'goto' && nx?.op === 'load') { out.push(mk('put', { m: b.m })); i++; continue; }
    if (b.op === 'goto' && nx?.op === 'unload') { out.push(mk('get', { m: b.m, item: 'any' })); i++; continue; }
    if (b.op === 'haul' && nx?.op === 'deliver') { out.push(mk('store')); i++; continue; }
    if (b.op === 'haul' && nx?.op === 'take') { out.push(mk('fetch', { item: nx.item, n: nx.n })); i++; continue; }
    if (b.op === 'home' && nx?.op === 'deliver') { out.push(mk('store'), b); i++; continue; }
    if (b.op === 'deliver') { out.push(mk('store')); continue; }
    if (b.op === 'haul') { out.push(mk('goto', { m: 'store' })); continue; }
    if (b.op === 'plug') { out.push(mk('goto', { m: 'pad' })); continue; }
    if (b.op === 'take') { out.push(mk('fetch', { item: b.item, n: b.n })); continue; }
    if (b.op === 'load') { out.push(mk('put', { m: lastM })); continue; }
    if (b.op === 'unload') { out.push(mk('get', { m: lastM, item: 'any' })); continue; }
    if (b.op === 'get' && !b.item) b.item = 'any';
    out.push(b);
  }
  return out;
}
