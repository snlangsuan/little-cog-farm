// ชิ้นส่วนหุ่น ได้มาสองทาง: ซื้อที่แผงป้าแจ่ม (from = เควสลำดับที่ของเริ่มเข้าร้าน, cost = ราคา) หรือเป็นรางวัลเควส (gift = ชื่อเควส)
// บางชิ้นเจอในกล่องเสบียงบนดาวก่อนได้ (find) แต่ในร้านก็มีขาย
// อะไหล่เป็นชิ้นจริง หนึ่งชิ้นใส่ได้เครื่องเดียว ของเริ่มต้น (start) มีให้ทุกเครื่องไม่จำกัด
// fx: move ความเร็วเดิน, work งานในแปลง, till พรวนดิน (สัดส่วนที่เพิ่ม), bag ความจุตะกร้า, save กินไฟน้อยลง
export const SLOTS = {
  hull: { name: 'ตัวถัง', bot: true }, head: { name: 'หัวเซนเซอร์', bot: true }, chassis: { name: 'ช่วงล่าง', bot: true }, core: { name: 'เครื่องยนต์', bot: true },
  tool: { name: 'หัวพรวน', bot: true }, pack: { name: 'ที่เก็บของ', bot: true }, top: { name: 'อุปกรณ์เสริม', bot: true },
  decal: { name: 'ลายตัวถัง', bot: true }, paint: { name: 'สี' }, light: { name: 'ไฟ' },
};
const P = (slot, id, name, desc, get, fx) => ({ slot, id: `${slot}.${id}`, key: id, name, desc, ...get, fx: fx || null });
const free = { start: true }, shop = (from, cost) => ({ from, cost }), fd = (from, cost) => ({ find: true, from, cost }), gift = (t, again) => ({ gift: t, again }), BOX = (again) => gift('ลังอะไหล่ของตา', again);   // again = ราคาชิ้นถัดไปในร้าน หลังได้ชิ้นแรกจากเควส
// ภาคต่อ: ปลดจากบทหรือภารกิจท้าทาย (after) แล้วจึงซื้อที่ร้านได้
const aft = (cost) => ({ after: true, cost });
export const PARTS = [
  P('hull', 'field', 'ตัวถังกลมรุ่นแรก', 'ตัวถังเดิมที่ตาปั้นเองกับมือ', free),
  P('hull', 'classic', 'ฝากระโปรงรถไถ', 'กระจังหน้าเหล็กปั๊ม ทรงรถไถรุ่นพ่อ', BOX(120)),
  P('hull', 'frame', 'ห้องเครื่องใส', 'ฝาครอบแก้ว เห็นแกนพลังงานข้างใน เบากว่าเดิม', shop(11, 160), { move: .1 }),
  P('hull', 'armor', 'ตัวถังบึกบึน', 'ไหล่กว้าง มีช่องเก็บของข้าง', shop(18, 320), { bag: 4 }),
  P('hull', 'storm', 'ตัวถังกันพายุ', 'เกราะหนามีรางน้ำฝนกับแถบสะท้อนแสง ฝ่าลมฝนได้ไม่ช้าลง', aft(1800), { bag: 6, move: .1, storm: 1 }),
  P('head', 'panel', 'จอสถานะ', 'จอแถบคู่แบบดั้งเดิม', free),
  P('head', 'mono', 'กล้องเลนส์เดี่ยว', 'เลนส์ใหญ่ เล็งช่องแม่นขึ้น', BOX(90), { work: .05 }),
  P('head', 'twin', 'กล้องคู่วัดระยะ', 'เห็นความลึก ปลูกและเก็บไวขึ้น', gift('สูตรลัดของตา', 220), { work: .1 }),
  P('head', 'visor', 'แถบสแกนรอบทิศ', 'กวาดภาพทั้งแถวในครั้งเดียว', fd(27, 460), { work: .18 }),
  P('chassis', 'wheel', 'ล้อยางสี่ล้อ', 'วิ่งบนพื้นราบได้ทุกที่', free),
  P('chassis', 'big', 'ล้อดอกบั้งใหญ่', 'ปีนที่สูงได้หนึ่งชั้น', shop(12, 150), { move: .2, climb: 1 }),
  P('chassis', 'track', 'ตีนตะขาบ', 'ฝ่าพงหนามและปีนได้หนึ่งชั้น', shop(17, 240), { till: .25, climb: 1, thorn: 1 }),
  P('chassis', 'hover', 'ไอพ่นลอยต่ำ', 'ลอยเหนือพื้นนิดเดียว ข้ามน้ำได้', gift('กล่องกลางบึง', 420), { move: .25, water: 1 }),
  P('chassis', 'jet', 'ไอพ่นลอยสูง', 'ข้ามน้ำ หน้าผา และพงหนามได้', shop(26, 900), { move: .35, climb: 2, water: 1, thorn: 1 }),
  P('core', 'basic', 'มอเตอร์รุ่นแรก', 'หมุนช้าแต่ไม่เคยงอแง', free),
  P('core', 'eco', 'มอเตอร์ใบไม้', 'ประหยัดไฟ วิ่งได้นานขึ้นต่อการชาร์จ', gift('วันที่แดดไม่ออก', 260), { save: .35 }),
  P('core', 'torque', 'มอเตอร์แรงบิด', 'ออกแรงหนักได้ดี พรวนและงานแปลงไว', shop(15, 180), { till: .3, work: .08 }),
  P('core', 'turbo', 'มอเตอร์เทอร์โบ', 'เร็วทุกอย่างแต่กินไฟ', shop(22, 380), { move: .3, work: .15, save: -.3 }),
  P('core', 'star', 'แกนดาวจิ๋ว', 'ดาวดวงเล็กในลูกแก้ว เร็วและแทบไม่กินไฟ', shop(34, 1600), { move: .3, work: .2, till: .2, save: .5 }),
  P('core', 'sun', 'แกนพลังแดด', 'เก็บแดดไว้ในแกน ทำงานไวและแทบไม่กินไฟ', aft(2400), { work: .15, till: .15, save: .6 }),
  P('core', 'legend', 'แกนเฟืองของตา', 'แกนเฟืองชิ้นแรกที่ตาทองสร้าง เร็ว แรง และประหยัดไฟที่สุด', aft(6000), { move: .4, work: .28, till: .3, save: .5 }),
  P('tool', 'rake', 'คราดซี่เหล็ก', 'ของเดิมใต้ท้องเครื่อง', free),
  P('tool', 'disc', 'จานไถคู่', 'พลิกดินทีเดียวทั้งช่อง', shop(7, 70), { till: .3 }),
  P('tool', 'auger', 'สว่านเจาะดิน', 'แรงบิดสูง ดินแข็งแค่ไหนก็ผ่าน', fd(21, 280), { till: .6 }),
  P('pack', 'crate', 'ตะกร้าท้ายเครื่อง', 'จุได้ตามมาตรฐาน', free),
  P('pack', 'hopper', 'กระบะเหล็ก', 'ขอบสูง ใส่ของเพิ่มได้', gift('ตลาดนัดวันเสาร์', 200), { bag: 6 }),
  P('pack', 'silo', 'ถังคู่อัดลม', 'ดูดเก็บลงถังปิด จุเยอะที่สุด', fd(28, 560), { bag: 14 }),
  P('top', 'none', 'ไม่ติดอะไร', 'หลังคาโล่ง', free),
  P('top', 'hat', 'หมวกสานของตา', 'เก่าแล้ว แต่ตาใส่มาทั้งชีวิต', free),
  P('top', 'lamps', 'แถบไฟส่องสว่าง', 'สว่างเองตอนกลางคืน', shop(8, 60)),
  P('top', 'exhaust', 'ท่อไอเสียคู่', 'มีควันเวลาเร่งเครื่อง', shop(12, 90)),
  P('top', 'beacon', 'ไฟหมุนเตือน', 'หมุนเมื่อเครื่องทำงาน', shop(16, 80)),
  P('top', 'radar', 'จานรับสัญญาณ', 'หมุนกวาดตลอดเวลา', fd(23, 180)),
  P('top', 'solar', 'แผงโซลาร์', 'ชาร์จตัวเองช้าๆ ตอนแดดออก', fd(22, 260)),
  P('top', 'flag', 'ธงงานเกี่ยวข้าว', 'ได้จากงานเทศกาลเท่านั้น', gift('สำรับเกี่ยวข้าวใหม่')),
  P('decal', 'none', 'สีพื้น', 'เรียบๆ', free),
  P('decal', 'stripe', 'แถบคาดข้าง', 'แถบคู่พาดจากหน้าไปหลัง', BOX(40)),
  P('decal', 'number', 'หมายเลขเครื่อง', 'วงกลมขาวกับเลขเครื่อง ข้างตัวและบนหัว', shop(10, 40)),
  P('decal', 'hazard', 'ลายเตือนภัย', 'แถบเฉียงดำเหลืองรอบตัว', shop(16, 60)),
  P('decal', 'cow', 'ลายวัว', 'แต้มน้ำตาลทั้งตัว เหมือนวัวนม', shop(13, 70)),
  P('decal', 'flower', 'ลายดอกไม้', 'ดอกขาวเกสรเหลืองกระจายทั้งตัว', shop(19, 90)),
  ...[['ochre', 'เหลืองดินเผา', '#eeb04e', '#fbf3df', free], ['teal', 'เขียวหัวเป็ด', '#66aaa4', '#f6ecd2', free], ['olive', 'เขียวขี้ม้า', '#95a866', '#f1e8cc', BOX(40)], ['rust', 'แดงสนิม', '#cf7a62', '#fbeedb', shop(8, 40)],
    ['navy', 'กรมท่า', '#5f84b0', '#f0f2f0', shop(11, 50)], ['ivory', 'งาช้าง', '#f0e8d6', '#b98f6c', shop(13, 60)], ['safety', 'ส้มงานทาง', '#ee8a52', '#56626c', shop(14, 50)], ['graphite', 'ดำกราไฟต์', '#5d6872', '#e6bd6c', shop(18, 120)],
    ['steel', 'เหล็กเปลือย', '#b4c0c6', '#6b7882', fd(24, 140)], ['brass', 'ทองเหลืองเก่า', '#c9a662', '#6b5344', fd(33, 300)], ['gold', 'ทองคำ', '#e8b830', '#6b4a20', aft(2000)], ['pearl', 'ขาวมุก', '#f4f0ea', '#8aa0b8', aft(1500)]].map(([k, n, a, b, g]) => ({ ...P('paint', k, n, 'พ่นใหม่ทั้งคัน', g), a, b })),
  ...[['amber', 'อำพัน', '#ffb648', free], ['white', 'ขาวนวล', '#f3efe0', BOX(30)], ['cyan', 'ฟ้าน้ำแข็ง', '#7fe0ee', fd(20, 60)], ['green', 'เขียวเรดาร์', '#9be86a', shop(14, 30)], ['red', 'แดงท้ายรถ', '#ff5a3c', shop(19, 40)]].map(([k, n, a, g]) => ({ ...P('light', k, n, 'สีของไฟและหน้าจอ', g), a })),
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
// มาจากไหน: ใช้บอกในอู่
export const partCost = (p) => p.cost ?? p.again ?? 0;
export const partFrom = (p) => p.after ? 'ปลดจากภาคต่อ "ไร่เฟืองขยายกิจการ" แล้วซื้อที่แผงป้าแจ่ม' : p.gift ? `รางวัลเควส "${p.gift}"` : p.find ? 'กล่องเสบียง หรือซื้อที่ร้าน' : 'ซื้อที่แผงป้าแจ่ม';
const base = { hull: 'field', head: 'panel', chassis: 'wheel', core: 'basic', tool: 'rake', pack: 'crate', top: 'none', decal: 'none', light: 'amber' };
export const DEFAULT_FIT = {
  fueang: { ...base, paint: 'ochre', top: 'hat' }, nut: { ...base, paint: 'teal' }, bee: { ...base, hull: 'armor', head: 'twin', chassis: 'track', core: 'torque', paint: 'graphite', decal: 'hazard', top: 'beacon', light: 'cyan' },
  slak: { ...base, paint: 'navy', head: 'mono' }, plao: { ...base, paint: 'olive' }, waen: { ...base, paint: 'safety', head: 'twin' }, kliao: { ...base, paint: 'ivory', light: 'cyan' },
  foi: { paint: 'rust', light: 'cyan' }, mo: { paint: 'rust', light: 'amber' }, kuk: { paint: 'ivory', light: 'amber' }, peek: { paint: 'navy', light: 'amber' },
};
export const fxText = (f) => !f ? '' : Object.entries(f).map(([k, v]) => k === 'storm' ? 'ฝ่าพายุไม่ช้าลง' : k === 'bag' ? `จุเพิ่ม ${v} ชิ้น` : k === 'climb' ? `ปีนได้ ${v} ชั้น` : k === 'water' ? 'ข้ามน้ำได้' : k === 'thorn' ? 'ฝ่าหนามได้' : k === 'save' ? (v > 0 ? `กินไฟน้อยลง ${Math.round(v * 100)}%` : `กินไฟเพิ่ม ${Math.round(-v * 100)}%`) : `${{ move: 'เดินไว', work: 'งานแปลงไว', till: 'พรวนไว' }[k]}ขึ้น ${Math.round(v * 100)}%`).join(' / ');
export function fitFx(fit) { const r = { move: 0, work: 0, till: 0, bag: 0, climb: 0, water: 0, thorn: 0, save: 0, storm: 0 }; for (const s in fit) { const f = PART[`${s}.${fit[s]}`]?.fx; if (f) for (const k in f) r[k] += f[k]; } return r; }
export const canText = (f) => [f.water && 'ข้ามน้ำ', f.climb && `ปีน ${f.climb} ชั้น`, f.thorn && 'ฝ่าหนาม'].filter(Boolean).join(' / ') || 'พื้นราบเท่านั้น';
