// สายการผลิต: เครื่องแต่ละแบบรับวัตถุดิบอะไร ได้อะไร ใช้เวลากี่วินาที ใช้ไฟวินาทีละเท่าไร
import { DISHES, FEEDS } from './items.js';
export const MACH = {
  husker: { use: .7, rec: [{ in: { rice: 2 }, out: 'ricew', time: 5 }] },
  // ไม่ใช้ไฟ อาศัยเวลา ผสมมูลกับผักเสียได้ปุ๋ยไวที่สุด
  comp: { use: 0, rec: [{ in: { manure: 1, rot: 1 }, out: 'fert', time: 6 }, { in: { manure: 2 }, out: 'fert', time: 9 }, { in: { rot: 2 }, out: 'fert', time: 10 }] },
  mill: { use: .8, rec: [{ in: { wheat: 2 }, out: 'flour', time: 5 }, { in: { ricew: 1 }, out: 'riceflour', time: 5 }, { in: { chili: 3 }, out: 'chilip', time: 7 }, { in: { corn: 1, lettuce: 1 }, out: 'mash', time: 4 }] },
  press: { use: .5, rec: [{ in: { carrot: 3 }, out: 'juice', time: 4 }, { in: { tomato: 3 }, out: 'tjuice', time: 5 }] },
  oven: { use: 1.2, rec: [{ in: { riceflour: 1, egg: 1 }, out: 'eggcake', time: 8 }, { in: { flour: 1, pumpkin: 1 }, out: 'pie', time: 9 }, { in: { flour: 1, corn: 1 }, out: 'cornb', time: 7 }, { in: { flour: 2 }, out: 'bread', time: 6 }] },
  packer: { use: .4, rec: [{ in: { eggcake: 2, wood: 1 }, out: 'boxcake', time: 5 }, { in: { juice: 1, tjuice: 1 }, out: 'cratej', time: 5 }] },
  // ครัวรับของเข้าคิวและวางจานเสร็จในถาดเหมือนเครื่องอื่น แต่ K-01 เป็นคนลงมือตามกระดานของมันเอง
  // เล้าไก่: คิวรับอาหาร C-01 ตักใส่รางแล้วกวาดไข่กับมูลลงถาด รอหุ่นมารับ
  coop: { use: 0, dev: 'kuk', rec: Object.keys(FEEDS).map((k) => ({ in: { [k]: 1 }, out: 'egg', time: 0 })) },
  kitchen: { use: 0, dev: 'mo', rec: Object.entries(DISHES).map(([out, d]) => ({ in: d.need, out, time: d.time })) },
};
export const HOPPER = 10;   // คิวรอผลิตเก็บวัตถุดิบได้ชนิดละกี่ชิ้น และถาดออกวางของเสร็จรอหุ่นมารับได้กี่ชิ้น
export const takes = (m) => [...new Set(MACH[m].rec.flatMap((r) => Object.keys(r.in)))];
// ของชิ้นนี้เอาไปทำอะไรต่อได้บ้าง
export const usesOf = (item) => Object.entries(MACH).flatMap(([m, d]) => d.rec.filter((r) => r.in[item]).map((r) => [m, r]));
