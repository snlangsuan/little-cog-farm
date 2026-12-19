// นิยามบล็อกคำสั่งทั้งหมด: {ชื่อพารามิเตอร์} ในป้ายจะกลายเป็นช่องปรับค่า
const n = (d, max = 14) => ({ t: 'num', d, min: 1, max });
export const BLOCKS = {
  // เคลื่อนที่
  fwd: { cat: 'move', icon: 'up', label: 'เดินหน้า {n} ช่อง', p: { n: n(1, 20) }, dev: ['bot'] },
  back: { cat: 'move', icon: 'down', label: 'ถอยหลัง {n} ช่อง', p: { n: n(1, 20) }, dev: ['bot'] },
  left: { cat: 'move', icon: 'left', label: 'เลี้ยวซ้าย', dev: ['bot'] },
  right: { cat: 'move', icon: 'right', label: 'เลี้ยวขวา', dev: ['bot'] },
  seek: { cat: 'move', icon: 'search', label: 'บินไปหา {t}', p: { t: { t: 'seek', d: 'ripe' } }, dev: ['drone'] },
  home: { cat: 'move', icon: 'home', label: 'กลับแท่นชาร์จ', dev: ['bot', 'drone'] },
  haul: { cat: 'move', icon: 'truck', label: 'ขับไปที่เก็บของใกล้สุด', dev: ['bot'] },
  plug: { cat: 'move', icon: 'plug', label: 'ขับไปแท่นชาร์จใกล้สุด', dev: ['bot'] },
  // งานฟาร์ม
  till: { cat: 'farm', icon: 'hoe', label: 'พรวนดิน', dev: ['bot'] },
  plant: { cat: 'farm', icon: 'seed', label: 'ปลูก {crop}', p: { crop: { t: 'crop', d: 'lettuce' } }, dev: ['bot', 'drone'] },
  water: { cat: 'farm', icon: 'drop', label: 'รดน้ำ', dev: ['bot', 'drone'] },
  harvest: { cat: 'farm', icon: 'basket', label: 'เก็บเกี่ยว', dev: ['bot', 'drone'] },
  deliver: { cat: 'farm', icon: 'crate', label: 'ส่งของลงลัง', dev: ['bot', 'drone'] },
  chop: { cat: 'farm', icon: 'axe', label: 'ตัดต้นไม้ข้างหน้า', dev: ['bot'] },
  dig: { cat: 'farm', icon: 'shovel', label: 'ขุดดินข้างหน้า', dev: ['bot'] },
  fill: { cat: 'farm', icon: 'mound', label: 'ถมดินข้างหน้า', dev: ['bot'] },
  spray: { cat: 'farm', icon: 'spray', label: 'พ่นน้ำ {z}', p: { z: { t: 'zone', d: 1 } }, dev: ['sprinkler'] },
  cook: { cat: 'farm', icon: 'pot', label: 'ทำอาหาร {r}', p: { r: { t: 'dish', d: 'salad' } }, dev: ['kitchen'] },
  feed: { cat: 'farm', icon: 'feed', label: 'เติมรางด้วย {crop}', p: { crop: { t: 'feed', d: 'lettuce' } }, dev: ['coop'] },
  collect: { cat: 'farm', icon: 'egg', label: 'เก็บไข่', dev: ['coop'] },
  // สายการผลิต ฝั่งหุ่น: ที่เก็บของ > ส่งเข้าคิวเครื่อง แล้วไปทำอย่างอื่นได้เลย / รับของเสร็จ > ที่เก็บของ
  // ฝั่งเครื่อง: make อยู่บนกระดานของเครื่องเอง
  make: { cat: 'make', icon: 'gearw', label: 'ผลิต {r}', p: { r: { t: 'recipe', d: 'any' } }, dev: ['mach'] },
  fetch: { cat: 'make', icon: 'take', label: 'ไปหยิบ {item} {n} ชิ้น', p: { item: { t: 'item', d: 'wheat' }, n: n(6, 30) }, dev: ['bot'] },
  put: { cat: 'make', icon: 'load', label: 'เอาไปส่งที่ {m}', p: { m: { t: 'mach', d: 'mill' } }, dev: ['bot'] },
  get: { cat: 'make', icon: 'unload', label: 'ไปรับของเสร็จที่ {m}', p: { m: { t: 'mach', d: 'mill' } }, dev: ['bot'] },
  store: { cat: 'make', icon: 'crate', label: 'เอาไปเก็บ', dev: ['bot'] },
  take: { cat: 'make', icon: 'take', label: 'หยิบ {item} {n} ชิ้น', p: { item: { t: 'item', d: 'wheat' }, n: n(6, 30) }, dev: ['bot'] },
  goto: { cat: 'make', icon: 'truck', label: 'ขับไปที่ {m}', p: { m: { t: 'mach', d: 'mill' } }, dev: ['bot'] },
  load: { cat: 'make', icon: 'load', label: 'ใส่วัตถุดิบเข้าเครื่อง', dev: ['bot'] },
  unload: { cat: 'make', icon: 'unload', label: 'หยิบของที่ทำเสร็จ', dev: ['bot'] },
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
export const blockName = (o) => { const d = BLOCKS[o]; return d.label.replace(/\{(\w+)\}/g, (_, k) => (d.p[k].t === 'num' ? d.p[k].d : d.p[k].t === 'cond' ? '...' : '')).trim() + (d.else ? ' ไม่งั้น...' : ''); };
export const CATS = { move: 'เคลื่อนที่', farm: 'งานฟาร์ม', make: 'สายการผลิต', flow: 'ควบคุม', sense: 'ตัดสินใจ', fn: 'สูตรลัด' };

export const CONDS = {
  ripe: { label: 'ผลสุกแล้ว', dev: ['bot', 'drone'] },
  dry: { label: 'ดินแห้ง', dev: ['bot', 'drone'] },
  empty: { label: 'แปลงว่าง', dev: ['bot', 'drone'] },
  untilled: { label: 'ดินยังไม่พรวน', dev: ['bot'] },
  blocked: { label: 'ข้างหน้าตัน', dev: ['bot'] },
  ahead: { label: 'ข้างหน้าเป็น {a}', dev: ['bot'], p: 'a' },
  row: { label: '{ax} {rn} {cmp}', name: 'แถวที่ / ช่องที่ ...', dev: ['bot', 'drone'], p: 'row' },
  mark: { label: 'อยู่บนป้าย {m}', dev: ['bot'], p: 'm' },
  bagfull: { label: 'ตะกร้าเต็ม', dev: ['bot', 'drone'] },
  found: { label: 'เจอ {t} ในฟาร์ม', dev: ['drone'], p: 't' },
  zonedry: { label: '{z} มีดินแห้ง', dev: ['sprinkler'], p: 'z' },
  tankempty: { label: 'น้ำหมดถัง', dev: ['sprinkler'] },
  low: { label: 'แบตต่ำกว่า {pct}', dev: ['bot', 'drone'], p: 'pct' },
  qin: { label: 'ในคิวมี {item} ครบ {n}', dev: ['mach'], p: 'stock' },
  qout: { label: 'ของเสร็จรอรับครบ {n}', dev: ['mach'], p: 'n' },
  grid: { label: 'ไฟสำรองต่ำกว่า {pct}', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'], p: 'pct' },
  sunny: { label: 'แดดออก', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'] },
  full: { label: '{item} เต็มยุ้ง', dev: ['mach', 'bot', 'drone', 'kitchen', 'coop'], p: 'stock' },
  stock: { label: 'ในที่เก็บมี {item} ครบ {n}', dev: ['mach', 'kitchen', 'coop', 'bot'], p: 'stock' },
  mdone: { label: '{mc} มีของเสร็จ', dev: ['bot'], p: 'mc' },
  mneed: { label: '{mc} ว่างงาน', dev: ['bot'], p: 'mc' },
  troughempty: { label: 'รางอาหารว่าง', dev: ['coop'] },
  haseggs: { label: 'มีไข่ในรัง', dev: ['coop'] },
  rain: { label: 'ฝนตก', dev: ['bot', 'drone', 'sprinkler'] },
  night: { label: 'กลางคืน', dev: ['mach', 'bot', 'drone', 'sprinkler', 'kitchen', 'coop'] },
};
// แถวนับจากแท่น A-01 ไปทางขวา ช่องนับจากแท่นลึกเข้าไปในแปลง
export const AXES = { x: 'แถวที่', y: 'ช่องที่' }, CMPS = { ge: 'ขึ้นไป', le: 'ลงมา', eq: 'เท่านั้น' };
export const AHEAD = { tree: 'ต้นไม้', water: 'น้ำ', pit: 'หลุม', high: 'ที่สูงกว่า', low: 'ที่ต่ำกว่า' };
export const SEEKS = { ripe: 'ผลสุก', dry: 'ต้นที่ดินแห้ง', empty: 'แปลงว่าง' };

export const DEVICES = {
  fueang: { type: 'bot', name: 'A-01', role: 'หุ่นไถรุ่นแรก', home: [0, 0] },
  nut: { type: 'bot', name: 'A-02', role: 'หุ่นไถรุ่นน้อง', home: [1, 0] },
  slak: { type: 'bot', name: 'A-03', role: 'หุ่นไถ ประกอบเอง', home: [3, 0] },
  plao: { type: 'bot', name: 'A-04', role: 'หุ่นไถ ประกอบเอง', home: [4, 0] },
  waen: { type: 'bot', name: 'A-05', role: 'หุ่นไถ ประกอบเอง', home: [5, 0] },
  kliao: { type: 'bot', name: 'A-06', role: 'หุ่นไถ ประกอบเอง', home: [6, 0] },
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
  till: () => makeBlock('till'), plant: (crop) => makeBlock('plant', { crop }), water: () => makeBlock('water'),
  harvest: () => makeBlock('harvest'), deliver: () => makeBlock('deliver'), wait: (n) => makeBlock('wait', { n }),
  rep: (n, ...body) => makeBlock('rep', { n, body }), forever: (...body) => makeBlock('forever', { body }),
  until: (c, ...body) => makeBlock('until', { c, body }), if: (c, ...body) => makeBlock('if', { c, body }),
  ifelse: (c, body, els) => makeBlock('ifelse', { c, body, else: els }),
  chop: () => makeBlock('chop'), dig: () => makeBlock('dig'), fill: () => makeBlock('fill'),
  fetch: (item, n) => makeBlock('fetch', { item, n }), put: (m) => makeBlock('put', { m }), get: (m) => makeBlock('get', { m }), make: (r = 'any') => makeBlock('make', { r }), store: () => makeBlock('store'),
  take: (item, n) => makeBlock('take', { item, n }), goto: (m) => makeBlock('goto', { m }), load: () => makeBlock('load'), unload: () => makeBlock('unload'),
  haul: () => makeBlock('haul'), plug: () => makeBlock('plug'), charge: () => makeBlock('charge'), call: () => makeBlock('call'), spray: (z) => makeBlock('spray', { z }), cook: (r) => makeBlock('cook', { r }),
  feed: (crop) => makeBlock('feed', { crop }), collect: () => makeBlock('collect'), seek: (t) => makeBlock('seek', { t }),
};
