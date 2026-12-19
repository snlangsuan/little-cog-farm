// สิ่งก่อสร้างบนตาราง: solid = หุ่นไถผ่านไม่ได้ (โดรนบินข้ามได้), rot = หันทิศได้, plate = แผ่นพื้นที่หุ่นวิ่งทับได้
export const BUILDS = {
  barn: { name: 'ยุ้งผลผลิต', desc: 'ผักเก็บเพิ่มได้อีกชนิดละ 40 ของแปรรูปอีกชนิดละ 20 ยืนติดกันแล้วส่งของได้', cost: 180, wood: 14, w: 2, h: 2, solid: true, store: true, cap: { crop: 40, prod: 20 }, kind: 'store' },
  shed: { name: 'โรงเก็บวัสดุ', desc: 'ไม้และดินเก็บเพิ่มได้อีกอย่างละ 60 ยืนติดกันแล้วส่งของได้', cost: 110, wood: 9, w: 2, h: 2, solid: true, store: true, cap: { mat: 60 }, kind: 'store' },
  cold: { name: 'ห้องเย็น', desc: 'ไข่และอาหารแต่ละจานเก็บเพิ่มได้อีก 15 ยืนติดกันแล้วส่งของได้', cost: 220, w: 2, h: 2, solid: true, store: true, cap: { food: 15 }, kind: 'store' },
  tower: { name: 'หอพ่นน้ำ', desc: 'พ่นไปทางขวาของหอ 4 โซน กว้างรวม 14 ช่อง กด R สลับไปทางซ้าย ย้ายที่ได้ฟรี', cost: 0, solid: true, rot: 2, dev: 'foi', kind: 'work', elec: true },
  kitchen: { name: 'ครัวอัตโนมัติ', desc: 'ครัวอัตโนมัติ หยิบของจากยุ้งมาทำอาหาร ย้ายที่ได้ฟรี', cost: 0, w: 2, h: 2, solid: true, dev: 'mo', kind: 'work', elec: true },
  coop: { name: 'เล้าไก่', desc: 'เล้าไก่อัตโนมัติ ย้ายที่ได้ฟรี', cost: 0, w: 2, h: 2, solid: true, dev: 'kuk', kind: 'work' },
  solar: { name: 'แผงโซลาร์', desc: 'ไฟแรงตอนเที่ยง ไม่มีไฟตอนกลางคืน ฝนตกแทบใช้ไม่ได้', cost: 90, solid: true, gen: 2.2, kind: 'power' },
  wind: { name: 'กังหันลม', desc: 'ได้ไฟทั้งวันทั้งคืนแต่ไม่สม่ำเสมอ ฝนตกยิ่งแรง ตั้งบนที่สูงได้ไฟเพิ่ม', cost: 140, wood: 12, solid: true, gen: 1.5, kind: 'power' },
  wheel: { name: 'กังหันน้ำ', desc: 'วางในแม่น้ำ ไฟนิ่งทั้งวัน ถ้าแม่น้ำตันหรือแห้งจะหยุด', cost: 160, wood: 14, solid: true, water: true, gen: 1.4, kind: 'power' },
  biogen: { name: 'เครื่องปั่นไฟชีวมวล', desc: 'ติดเองเมื่อไฟสำรองเหลือน้อย เผาไม้ก่อน หมดแล้วเผากะหล่ำ เหลือไว้ให้อย่างละ 5', cost: 170, solid: true, gen: 2.6, kind: 'power' },
  battery: { name: 'แบตเตอรี่สำรอง', desc: 'เก็บไฟเพิ่มได้อีก 80 หน่วย ไว้ใช้ตอนกลางคืนและวันฝนตก', cost: 100, solid: true, store2: 80, kind: 'power' },
  charger: { name: 'แท่นชาร์จ', desc: 'หุ่นวิ่งขึ้นมาจอดชาร์จได้ ใช้ไฟจากกองกลาง วางใกล้แปลงจะได้ไม่ต้องกลับบ้าน', cost: 50, plate: true, kind: 'power' },
  pole: { name: 'เสาไฟ', desc: 'ลากสายไปหาเครื่องที่อยู่ไกล ต่อได้ไกล 6 ช่อง ของที่ใช้ไฟต้องต่อถึงแหล่งไฟจึงจะทำงาน', cost: 12, wood: 1, solid: true, kind: 'power' },
  husker: { name: 'โรงสีข้าว', desc: 'ข้าว 2 ได้ข้าวสาร 1 ต้องต่อไฟ หุ่นใส่ของและหยิบของจากช่องที่ติดกัน', cost: 220, wood: 12, w: 2, h: 2, solid: true, kind: 'make' },
  mill: { name: 'โรงโม่', desc: 'ข้าวสาลี 2 ได้แป้งสาลี, ข้าวสาร 1 ได้แป้งข้าว, พริก 3 ได้พริกป่น, ข้าวโพด 1 กะหล่ำ 1 ได้อาหารไก่ ต้องต่อไฟ', cost: 160, wood: 12, w: 2, h: 2, solid: true, kind: 'make' },
  press: { name: 'เครื่องคั้น', desc: 'แครอท 3 ได้น้ำแครอท, มะเขือเทศ 3 ได้น้ำมะเขือเทศ ต้องต่อไฟ', cost: 120, solid: true, kind: 'make' },
  oven: { name: 'เตาอบ', desc: 'แป้งข้าว 1 ไข่ 1 ได้ขนมไข่, แป้งสาลี 1 ฟักทอง 1 ได้พาย, แป้งสาลี 1 ข้าวโพด 1 ได้ขนมปังข้าวโพด ต้องต่อไฟ', cost: 260, w: 2, h: 2, solid: true, kind: 'make' },
  packer: { name: 'โต๊ะบรรจุ', desc: 'ขนมไข่ 2 ไม้ 1 ได้กล่องของฝาก, น้ำแครอท 1 น้ำมะเขือเทศ 1 ได้ลังน้ำผลไม้ ต้องต่อไฟ', cost: 240, wood: 10, w: 2, h: 1, solid: true, kind: 'make' },
  nursery: { name: 'โรงเพาะชำ', desc: 'ต้นที่ปลูกห่างไม่เกิน 4 ช่องได้กล้าแข็งแรง เริ่มโตมาแล้วหนึ่งในสาม', cost: 260, wood: 18, w: 2, h: 2, solid: true, r: 4, kind: 'help' },
  pad: { name: 'แท่นจอดหุ่น', desc: 'ย้ายบ้านของหุ่นมาไว้ใกล้แปลง กด R เลือกว่าของตัวไหน', cost: 40, plate: true, rot: 6, kind: 'path' },
  chest: { store: true, name: 'จุดรับของ', desc: 'ยืนช่องติดกันแล้วสั่งส่งของได้เลย ไม่ต้องกลับแท่น', cost: 60, wood: 6, solid: true, kind: 'help' },
  drip: { name: 'หัวน้ำหยด', desc: 'ดิน 8 ช่องรอบตัวไม่มีวันแห้ง', cost: 90, solid: true, kind: 'help', r: 1 },
  lamp: { name: 'เสาไฟเร่งโต', desc: 'พืชในระยะ 2 ช่องโตไวขึ้น 50%', cost: 120, solid: true, kind: 'help', r: 2, elec: true },
  torch: { name: 'ตะเกียงตั้งพื้น', desc: 'ติดเองตอนกลางคืน ส่องรอบตัวราว 3 ช่อง ไม่ต้องต่อไฟ', cost: 15, wood: 1, solid: true, kind: 'light' },
  street: { name: 'เสาโคมไฟ', desc: 'ติดเองตอนกลางคืน ส่องกว้างราว 6 ช่อง ใช้ไฟนิดเดียว ต้องต่อไฟ', cost: 45, solid: true, rot: true, kind: 'light', elec: true },
  compost: { name: 'ถังปุ๋ยหมัก', desc: 'พืชรอบตัว 8 ช่อง มีโอกาสได้ผลเพิ่มอีกชิ้น', cost: 140, solid: true, kind: 'help', r: 1 },
  road: { name: 'แผ่นทางด่วน', desc: 'หุ่นวิ่งออกจากช่องนี้เร็วเกือบสองเท่า', cost: 8, plate: true, kind: 'path' },
  turn: { name: 'แท่นหมุน', desc: 'หุ่นที่วิ่งมาทับจะถูกหันไปตามลูกศร', cost: 25, plate: true, rot: true, kind: 'path' },
  mark: { name: 'ป้ายสี', desc: 'ใช้คู่กับเงื่อนไข "อยู่บนป้าย" กด R เปลี่ยนสี', cost: 10, plate: true, rot: 3, kind: 'path' },
  ramp: { name: 'ทางลาด', desc: 'วางชิดหน้าผา ทุกเครื่องปีนขึ้นลงได้หนึ่งชั้น', cost: 35, wood: 4, plate: true, rot: true, kind: 'path' },
  bridge: { name: 'สะพานไม้', desc: 'วางบนน้ำหรือหลุม เครื่องที่ลอยน้ำไม่ได้ก็ข้ามได้', cost: 30, wood: 3, plate: true, rot: 2, water: true, kind: 'path' },
  fence: { name: 'แผงกั้น', desc: 'ขวางทางหุ่น ใช้คู่กับ "ข้างหน้าตัน" เพื่อแบ่งเขต', cost: 5, wood: 1, solid: true, rot: 2, kind: 'block' },
  sapling: { name: 'กล้าไม้', desc: 'โตเป็นต้นไม้ใหญ่ในหนึ่งวัน ปลูกทดแทนต้นที่ตัดไป', cost: 8, solid: true, kind: 'help' },
  flowers: { name: 'แปลงดอกไม้', desc: 'ของแต่งไร่', cost: 15, solid: true, deco: true },
  scarecrow: { name: 'หุ่นไล่กา', desc: 'ของแต่งไร่', cost: 35, solid: true, rot: true, deco: true },
  lanterns: { name: 'โคมไฟราว', desc: 'ของแต่งไร่ ตอนกลางคืนเรืองแสงสีอุ่น ไม่ต้องต่อไฟ', cost: 40, solid: true, rot: true, deco: true },
  bench: { name: 'ม้านั่ง', desc: 'ของแต่งไร่', cost: 30, solid: true, rot: true, deco: true },
  pinwheels: { name: 'กังหันลม', desc: 'ของแต่งไร่', cost: 25, solid: true, rot: true, deco: true },
  rock: { name: 'หินใหญ่', desc: 'ของเดิมในที่ดิน ขวางทางหุ่น จ้างยกออกได้', clear: 40, solid: true, wild: true },
  stump: { name: 'ตอไม้', desc: 'ของเดิมในที่ดิน ขวางทางหุ่น จ้างขุดออกได้', clear: 30, solid: true, wild: true },
  tree: { name: 'ต้นไม้', desc: 'สั่งหุ่นตัดเอาไม้ได้ หรือจ้างย้ายออก', clear: 20, solid: true, wild: true },
  thorn: { name: 'พงหนาม', desc: 'ตีนตะขาบหรือไอพ่นสูงผ่านได้ หรือจ้างถาง', clear: 25, solid: true, wild: true },
};
// เครื่องมือปรับพื้นที่ด้วยมือในโหมดก่อสร้าง
export const TOOLS = { 't:dig': { name: 'ขุดดิน', desc: 'ขุดลงหนึ่งชั้น ได้ดินหนึ่งกอง ขุดติดน้ำแล้วน้ำจะไหลเข้ามา', cost: 4, d: -1 }, 't:fill': { name: 'ถมดิน', desc: 'ใช้ดินหนึ่งกองถมขึ้นหนึ่งชั้น ถมแม่น้ำสายหลักจนปิด ฝนตกแล้วน้ำจะท่วม', cost: 2, d: 1 } };
// ของที่มีด้านหน้า: หันได้ 4 ทิศ (ไม่มีผลกับการทำงาน) วางใหม่จะหันหน้าเข้าหากล้องให้เอง
export const FACES = ['barn', 'shed', 'cold', 'chest', 'kitchen', 'coop', 'solar', 'wind', 'wheel', 'biogen', 'battery', 'husker', 'mill', 'press', 'oven', 'packer', 'nursery', 'compost', 'drip', 'lamp', 'flowers', 'scarecrow', 'lanterns', 'bench', 'pinwheels', 'street'];
for (const k of FACES) BUILDS[k].rot = true;
// ช่องอื่นๆ ของอาคารที่กินหลายช่อง
BUILDS.part = { name: 'อาคาร', solid: true, hide: true };
export const PAD_BOTS = ['fueang', 'nut', 'slak', 'plao', 'waen', 'kliao'];
export const MARKS = [['แดง', '#e2705a'], ['ฟ้า', '#62a6d4'], ['เหลือง', '#f0bc50']];
// จำนวนหุ่นไถที่ไร่แต่ละขั้นเลี้ยงไหว และค่าประกอบตัวใหม่
export const BOT_LIMIT = [1, 1, 2, 3, 4, 6];
export const NEW_BOTS = [['slak', 150], ['plao', 260], ['waen', 420], ['kliao', 640]];

// ของที่ต้องอยู่ในวงสายไฟ: แหล่งไฟ แบตเตอรี่ และทุกอย่างที่ใช้ไฟ
export const ELEC = Object.keys(BUILDS).filter((k) => BUILDS[k].elec || ['power', 'make'].includes(BUILDS[k].kind));
export const NEEDS = Object.keys(BUILDS).filter((k) => BUILDS[k].elec || BUILDS[k].kind === 'make' || k === 'charger');
