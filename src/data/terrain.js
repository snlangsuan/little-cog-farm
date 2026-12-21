// แผนที่ดาวทั้งดวง: ตารางเดียวคลุมทุกที่ ใช้ร่วมกันทั้งกติกา (sim) และภาพ (world)
export const X0 = -14, Y0 = -12, X1 = 24, Y1 = 23, GW = X1 - X0 + 1, GH = Y1 - Y0 + 1, CX = 5, CY = 5.5;
export const LH = .95;   // ความสูงต่อหนึ่งระดับ
export const cellAt = (x, y) => (y - Y0) * GW + (x - X0);
// ดาวเป็นก้อนลูกบาศก์ หน้าบนใช้ได้เต็มตาราง
export const onPlanet = (x, y) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1;
export const riverRow = (x) => 13 + Math.round(1.4 * Math.sin((x + 1) * .22));
export const isWater = (x, y) => { const r = riverRow(x); if (y === r || y === r + 1) return true; const d = Math.hypot(x - 12, (y + 7) * 1.1); return d < 3 && d > .6; };
const box = (x, y, a, b, c, d) => x >= a && x <= b && y >= c && y <= d;
// แม่น้ำสายหลัก (ไม่รวมบึง): ถมปิดแล้วน้ำไม่มีทางไป
export const isRiver = (x, y) => { const r = riverRow(x); return y === r || y === r + 1; };
export const LMIN = -4, LMAX = 3;
// ระดับเริ่มต้น: -1 ก้นน้ำหรือแอ่งแห้ง, 0 พื้นราบ, 1-2 เนินและผา
export function levelOf(x, y) {
  if (isWater(x, y)) return -1;
  if (box(x, y, -9, -7, -10, -8) && !(x === -9 && y === -10)) return -1;
  if (box(x, y, 18, 20, -9, -7)) return 2; if (box(x, y, 16, 22, -11, -5) && !((x === 16 || x === 22) && (y === -11 || y === -5))) return 1;
  if (box(x, y, 10, 13, 5, 8) && !(x === 10 && y === 8)) return 1; if (box(x, y, -13, -10, 8, 11) && !(x === -10 && y === 11)) return 1; if (box(x, y, -6, -3, 17, 20) && !(x === -6 && y === 20)) return 1;
  if (box(x, y, 19, 22, 1, 6)) return 2; if (box(x, y, 16, 24, -2, 9) && !(x === 16 && (y === -2 || y === 9))) return 1;
  if (box(x, y, 4, 8, 20, 23)) return 2; if (box(x, y, 1, 11, 18, 23) && !(y === 18 && (x === 1 || x === 11))) return 1; return 0;
}
// ภูมิประเทศตอนนี้ ให้ฝั่งภาพอ่าน ก่อนเปิดเซฟคือค่าเริ่มต้น หลังเปิดเซฟ view จะผูกกับ sim
export const LIVE = { owned: () => true, level: levelOf, water: isWater, flooded: () => false, deck: (x, y) => (isWater(x, y) ? 0 : levelOf(x, y)) };
export const PIT = -.82, PITH = .62;   // ก้นหลุมชั้นแรก และความลึกที่เพิ่มต่อชั้น
export const levelH = (l) => (l < 0 ? PIT + (l + 1) * PITH : l * LH);
export const liveH = (x, y) => { const d = LIVE.deck(x, y); return levelH(d); };
// ของประจำไร่ที่กินพื้นที่ช่อง [x, y, กว้าง, ลึก, ชื่อ]
export const FIXED = [[-1, 0, 1, 1, 'ลังหลัก'], [-2, 3, 1, 1, 'ฐานหอน้ำ'], [-5, -1, 2, 2, 'ลานครัว'], [-7, 2, 2, 2, 'เล้าไก่'], [-9, -5, 3, 5, 'โรงเก็บของ'], [5, -2, 2, 1, 'กระดานงาน'], [-3, -4, 1, 1, 'เสาไฟ'], [8, -4, 1, 1, 'เสาไฟ'], [-4, 5, 1, 1, 'เสาไฟ'], [-10, 2, 1, 1, 'ตู้จดหมาย'], [-13, 3, 3, 3, 'บ้าน']];
// ของที่มีตั้งแต่เริ่มเกมใหม่ ส่วน FIXED ทั้งชุดใช้กับเซฟรุ่นก่อนที่มีบ้านและโรงเก็บของอยู่แล้ว
export const START = FIXED.filter((f) => ['ลังหลัก', 'กระดานงาน'].includes(f[4]));
export const OLD_HOME = FIXED.filter((f) => !['ฐานหอน้ำ', 'ลานครัว', 'เล้าไก่'].includes(f[4]));
// ที่ดิน 25 ผืน ซื้อได้เฉพาะผืนที่ติดกับที่ของเรา
const PX = [[-14, -9, 'ตะวันตกไกล'], [-8, -3, 'ตะวันตก'], [-2, 6, ''], [7, 14, 'ตะวันออก'], [15, 24, 'ตะวันออกไกล']], PY = [[-12, -4, 'ใต้'], [-3, 6, ''], [7, 15, 'ริมแม่น้ำ'], [16, 19, 'ข้ามน้ำ'], [20, 23, 'เหนือสุด']];
const COST = [[420, 160, 120, 150, 380], [260, 90, 0, 110, 240], [320, 140, 60, 180, 360], [460, 280, 220, 300, 520], [640, 480, 420, 500, 760]];
export const PLOTS = PY.flatMap(([y0, y1, ny], j) => PX.map(([x0, x1, nx], i) => ({ id: 'ABCDE'[i] + j, i, j, x0, x1, y0, y1, cost: COST[j][i], name: !nx && !ny ? 'ผืนบ้าน' : 'ทุ่ง' + [ny, nx].filter(Boolean).join(' ฝั่ง') })));
export const PLOT = Object.fromEntries(PLOTS.map((p) => [p.id, p])), HOME = 'C1';
export const plotAt = (x, y) => PLOTS.find((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) || null;
export const isDock = (x, y) => y === 0 && x >= 0 && x <= 13;
// กล่องเสบียงที่ซ่อนไว้ตามที่ต่างๆ need = สิ่งที่ต้องข้ามผ่านให้ได้
export const FINDS = [
  { id: 'grove', x: -11, y: -2, need: 'อยู่ในดงไม้ เดินถึงได้เลย', coins: 60 },
  { id: 'isle', x: 12, y: -7, need: 'กลางบึง ต้องข้ามน้ำ', coins: 120, part: 'light.cyan' },
  { id: 'thorn', x: -2, y: -10, need: 'ในพงหนาม ต้องฝ่าหรือถางเข้าไป', coins: 80, part: 'tool.auger' },
  { id: 'ridge', x: 18, y: 0, need: 'บนที่สูง ต้องปีนขึ้นไป', coins: 150, part: 'top.solar' },
  { id: 'summit', x: 20, y: 4, need: 'ยอดที่สูงสองชั้น', coins: 300, part: 'pack.silo' },
  { id: 'north', x: -8, y: 18, need: 'อีกฝั่งของแม่น้ำ', coins: 120, part: 'paint.steel' },
  { id: 'bank', x: 16, y: 18, need: 'อีกฝั่งของแม่น้ำ', coins: 140, part: 'head.visor' },
  { id: 'terrace', x: 2, y: 20, need: 'ที่สูงฝั่งเหนือ', coins: 180, part: 'top.radar' },
  { id: 'crown', x: 6, y: 22, need: 'ยอดผาฝั่งเหนือ', coins: 400, part: 'paint.brass' },
];
const hash = (x, y, k = 0) => { let h = (x + 50) * 374761393 + (y + 50) * 668265263 + k * 982451653; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
// ต้นไม้ หิน ตอ พงหนาม ที่มีอยู่เดิมบนดาว
export function wilds(old) {
  const L = [['rock', 8, 5], ['stump', 9, 2], ['rock', 9, 8], ['stump', 10, 4], ['rock', 11, 7], ['rock', 10, 9], ['rock', 12, 3], ['stump', 13, 9], ['rock', 6, 11], ['stump', 2, 11], ['rock', 12, 11], ['rock', 15, 12], ['tree', 14, 1], ['tree', 14, 2], ['tree', 14, -1]], used = new Set(L.map((l) => l[1] + ',' + l[2]));
  const solid = new Set(); for (const [x, y, w, h] of old ? FIXED : START) for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) solid.add(x + i + ',' + (y + j)); for (const f of FINDS) used.add(f.x + ',' + f.y);
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const k = x + ',' + y; if (!onPlanet(x, y) || isWater(x, y) || used.has(k) || solid.has(k)) continue;
    if (box(x, y, -5, 1, -12, -8)) { L.push(['thorn', x, y]); continue; }
    if (box(x, y, -5, 14, -6, 12) || (y === 0 && x < 19) || (x === 12 && y < 0)) continue; const r = hash(x, y), d = x < -9 ? .3 : y > 14 ? .17 : x > 15 ? .1 : .2;
    if (r < d * (levelOf(x, y) === 2 ? .4 : 1)) L.push([hash(x, y, 3) < .14 ? 'rock' : 'tree', x, y]);
  } return L;
}
