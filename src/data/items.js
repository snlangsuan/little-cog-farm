// ของทุกอย่างในเกม: พืช ของจากสัตว์ และอาหาร
export const CROPS = {
  lettuce: { name: 'กะหล่ำ', cost: 0, sell: 4, grow: 14 },
  carrot: { name: 'แครอท', cost: 2, sell: 8, grow: 19 },
  tomato: { name: 'มะเขือเทศ', cost: 4, sell: 15, grow: 28 },
  wheat: { name: 'ข้าวสาลี', cost: 3, sell: 12, grow: 24 },
  chili: { name: 'พริก', cost: 5, sell: 19, grow: 30 },
  rice: { name: 'ข้าว', cost: 4, sell: 18, grow: 32, paddy: 1 },
  corn: { name: 'ข้าวโพด', cost: 6, sell: 24, grow: 36 },
  pumpkin: { name: 'ฟักทอง', cost: 10, sell: 42, grow: 50 },
  // ปลดภายหลังด้วยเป้าหมาย (ดู UNLOCKS ใน after.js)
  strawberry: { name: 'สตรอว์เบอร์รี', cost: 8, sell: 30, grow: 38 },
};
export const GOODS = { egg: { name: 'ไข่ไก่', sell: 14 }, wood: { name: 'ท่อนไม้', sell: 5 }, soil: { name: 'ดิน', sell: 1 }, stone: { name: 'เศษหิน', sell: 3 }, manure: { name: 'มูลไก่', sell: 2 }, rot: { name: 'ผักเสีย', sell: 1 } };
export const DISHES = {
  salad: { name: 'สลัดผัก', need: { lettuce: 3, carrot: 1 }, sell: 34, time: 4 },
  soup: { name: 'ซุปแครอท', need: { carrot: 3 }, sell: 42, time: 4 },
  porridge: { name: 'โจ๊กข้าวสาลี', need: { wheat: 3 }, sell: 52, time: 5 },
  sauce: { name: 'ซอสมะเขือเทศ', need: { tomato: 3 }, sell: 74, time: 5 },
  somtam: { name: 'ตำข้าวโพด', need: { corn: 1, chili: 1, tomato: 1 }, sell: 96, time: 5 },
  krapao: { name: 'ข้าวผัด', need: { rice: 3, chili: 1 }, sell: 108, time: 5 },
  omelette: { name: 'ไข่เจียว', need: { egg: 2, tomato: 1 }, sell: 72, time: 4 },
  custard: { name: 'ฟักทองสังขยา', need: { pumpkin: 1, egg: 2 }, sell: 118, time: 6 },
  // เมนูผลไม้ ปลดล็อคพร้อมต้นไม้ผล
  mangorice: { name: 'ข้าวเหนียวมะม่วง', need: { mango: 2, rice: 2 }, sell: 132, time: 6 },
  loikaew: { name: 'เงาะลอยแก้ว', need: { rambutan: 4 }, sell: 98, time: 4 },
  ocake: { name: 'เค้กส้ม', need: { orange: 2, egg: 2, wheat: 1 }, sell: 116, time: 6 },
  fsalad: { name: 'สลัดผลไม้', need: { apple: 1, grape: 1, strawberry: 2 }, sell: 168, time: 5 },
};
// ผักสุกทิ้งคาแปลงได้นานเท่านี้ (วินาที) เกินแล้วเก็บได้แค่ผักเสีย เอาไปหมักปุ๋ยต่อได้
export const KEEP = 600;
// ผักที่หยุดโต (นอกฤดู มีแมลง หรือดินแห้ง) ทิ้งไว้นานเท่านี้ (วินาที) ต้นตาย เก็บอะไรไม่ได้ ดินแข็งต้องพรวนใหม่ซึ่งจะถอนต้นทิ้งไปด้วย
export const STALL = 600;
// ปุ๋ยหนึ่งถุงใส่ได้กี่ช่อง ผักโตเร็วอยู่แล้วจึงไม่เร่งโต แต่ให้ผลสองเท่าและอยู่ในแปลงได้นานขึ้นสองเท่า
export const FERT_USE = 3, FERT_KEEP = 2;
// ของแปรรูปจากเครื่องจักร (สูตรอยู่ใน factory.js)
// อาหารไก่: ได้ไข่กี่ฟองต่อราง และออกไข่ไวขึ้นกี่เท่า
export const FEEDS = { lettuce: { eggs: 3, fast: 1 }, corn: { eggs: 6, fast: 1 }, mash: { eggs: 12, fast: 1.5 } };
export const PRODS = {
  fert: { name: 'ปุ๋ยหมัก', sell: 12 },
  mash: { name: 'อาหารไก่', sell: 34 },
  ricew: { name: 'ข้าวสาร', sell: 46 }, flour: { name: 'แป้งสาลี', sell: 33 }, riceflour: { name: 'แป้งข้าว', sell: 60 }, chilip: { name: 'พริกป่น', sell: 80 },
  bread: { name: 'ขนมปังชาวไร่', sell: 88 }, juice: { name: 'น้ำแครอท', sell: 38 }, tjuice: { name: 'น้ำมะเขือเทศ', sell: 66 }, eggcake: { name: 'ทาร์ตไข่', sell: 104 }, pie: { name: 'พายฟักทอง', sell: 116 }, cornb: { name: 'ขนมปังข้าวโพด', sell: 84 },
  boxcake: { name: 'กล่องทาร์ตไข่', sell: 285 }, cratej: { name: 'ลังน้ำผัก', sell: 148 }, cratef: { name: 'ลังน้ำผลไม้', sell: 182 },
  mjuice: { name: 'น้ำมะม่วง', sell: 58 }, ojuice: { name: 'น้ำส้ม', sell: 70 },
  // ภาคต่อ: ตู้อบแห้ง รังผึ้ง หม้อกวนแยม
  dmango: { name: 'มะม่วงอบแห้ง', sell: 96 }, dchili: { name: 'พริกแห้ง', sell: 74 }, honey: { name: 'น้ำผึ้ง', sell: 40 }, ojam: { name: 'แยมส้มน้ำผึ้ง', sell: 150 }, mjam: { name: 'แยมมะม่วงน้ำผึ้ง', sell: 160 },
  ajuice: { name: 'น้ำแอปเปิ้ล', sell: 92 }, raisin: { name: 'ลูกเกด', sell: 120 }, sjam: { name: 'แยมสตรอว์เบอร์รี', sell: 170 },
};
// ผลไม้จากต้นไม้ผล (ปลูกเป็นกล้า ออกผลเฉพาะฤดูของมัน เก็บได้จำนวนครั้งหนึ่งแล้วต้นตาย)
export const FRUITS = {
  mango: { name: 'มะม่วง', sell: 22, season: 'hot', sap: 40 },
  rambutan: { name: 'เงาะ', sell: 18, season: 'rain', sap: 35 },
  orange: { name: 'ส้ม', sell: 20, season: 'cool', sap: 35 },
  apple: { name: 'แอปเปิ้ล', sell: 26, season: 'cool', sap: 50 },
  grape: { name: 'องุ่น', sell: 30, season: 'hot', sap: 60 },
};
export const FRUIT = { grow: 300, every: 60, max: 3, life: 5 };   // โตเต็มต้นใช้กี่วินาที ออกผลทุกกี่วินาที ค้างต้นได้กี่ลูก เก็บได้กี่ครั้ง
export const ITEMS = { ...CROPS, ...GOODS, ...DISHES, ...PRODS, ...FRUITS };
export const itemName = (k) => ITEMS[k]?.name ?? k;

// ระดับไร่: ใช้ตั้งมุมกล้องและจำนวนหุ่นที่ดูแลไหว (พื้นที่จริงคือทั้งดาว)
export const STAGES = [
  { w: 5, h: 5 }, { w: 8, h: 6 }, { w: 8, h: 8 }, { w: 10, h: 10 }, { w: 12, h: 10 }, { w: 14, h: 12 },
];
export const MAXW = 14, MAXH = 12;
export const ZONES = [[0, 3], [4, 7], [8, 11], [12, 13]];

// ถังน้ำประจำตัวหุ่น รดได้กี่ช่องต่อการตักหนึ่งครั้ง
export const CAN = 15;
export const SHOP = [
  { id: 'speed', name: 'น้ำมันหล่อลื่นสูตรช่าง', desc: 'หุ่นไถทำงานเร็วขึ้น 25% ต่อขั้น', cost: [80, 260, 700, 1800, 4200], from: 7, need: { 3: 'farm.0', 4: 'farm.1' } },
  { id: 'bag', name: 'ตะกร้าใบใหญ่', desc: 'ทุกเครื่องที่ขนของจุเพิ่ม 10 ชิ้นต่อขั้น', cost: [60, 200, 520, 1400, 3200, 7000, 14000], from: 9, need: { 5: 'exp.0', 6: 'exp.1' } },
  { id: 'can', name: 'ถังน้ำติดหุ่น', desc: 'หุ่นและโดรนจุน้ำรดผักเพิ่ม 5 ช่องต่อขั้น', cost: [50, 140, 320, 900, 2200, 5000], from: 9, need: { 5: 'power.0' } },
  { id: 'tank', name: 'ถังน้ำสำรอง', desc: '{foi}เก็บน้ำได้มากขึ้นและเติมไวขึ้น', cost: [180, 420, 1200, 2600], from: 16 },
  { id: 'stove', name: 'หัวเตาแรงสูง', desc: '{mo}ทำอาหารเร็วขึ้น 35% ต่อขั้น', cost: [260, 620, 1600, 3400, 7000, 15000], from: 19, need: { 4: 'chef.0', 5: 'chef.1' } },
  { id: 'hens', name: 'แม่ไก่เพิ่ม', desc: 'ออกไข่ไวขึ้น เล้าคึกคักขึ้น', cost: [240, 560, 1500, 3000, 6000], from: 24, need: { 4: 'hen.0' } },
];

// ที่เก็บของ: จำนวนสูงสุดต่อชนิดที่ลังหลักเก็บได้ อาคารเก็บของเพิ่มให้ ล้นแล้วป้าแจ่มรับซื้อครึ่งราคา
export const kindOf = (k) => (['wood', 'soil', 'stone', 'manure', 'rot', 'fert'].includes(k) ? 'mat' : k === 'egg' || DISHES[k] ? 'food' : PRODS[k] ? 'prod' : 'crop');
// ตลาด: ขายของเดิมซ้ำๆ ราคาตกตามมูลค่าที่ปล่อยลงตลาด (MKT เหรียญ = ราคาเหลือครึ่ง) ต่ำสุด MIN_PRICE ของราคาเต็ม แล้วค่อยๆ ฟื้นตามเวลา BACK วินาที
export const MIN_PRICE = .3, BACK = 300, MKT = { crop: 200, mat: 80, food: 420, prod: 520 };
export const soak = (k) => Math.max(5, MKT[kindOf(k)] / ITEMS[k].sell);
export const BASE_CAP = { crop: 30, mat: 30, food: 12, prod: 20 };
// ยุ้ง: ผักผลไม้ (crop) และของแปรรูป (prod) ใช้ช่องร่วมกัน ช่องละ 1 ชนิด ช่องหนึ่งจุตาม BASE_CAP ของชนิดนั้น ชนิดเดียววางได้หลายช่อง
export const BARN_SLOTS = 8;
// ของสดเก็บในยุ้งได้กี่วัน เกินแล้วเน่ากลายเป็นของเน่า (ห้องเย็นยืดเป็นสองเท่า) ของที่ไม่อยู่ในนี้ไม่เน่า เช่น ข้าว ข้าวสาลี และของแปรรูป
export const SHELF = { lettuce: 2, strawberry: 2, rambutan: 2, tomato: 3, mango: 3, grape: 3, chili: 4, corn: 4, carrot: 5, orange: 5, apple: 6, pumpkin: 8 };
// ของสดเริ่มเน่าเมื่อปลดเครื่องแปรรูปเครื่องแรก (มีทางทำให้เก็บได้นานขึ้นแล้ว)
export const PROC = ['mill', 'press', 'husker', 'oven', 'packer', 'dryer', 'jampot'];
