export const equipment = {
  machine: 'เครื่อง',
  dumbbell: 'ดัมเบล',
  cable: 'เคเบิล',
  body: 'น้ำหนักตัว',
  plate: 'เครื่องใส่แผ่น',
};
export type Equipment = keyof typeof equipment;
export const conventions = {
  total: 'กก. รวม',
  perHand: 'กก. / ลูก',
  perSide: 'กก. / ข้าง',
  body: 'น้ำหนักตัว',
};
export const splits = ['Push', 'Pull', 'Upper Body', 'Lower Body', 'Full Body', 'Custom'] as const;
export type Split = (typeof splits)[number];
export type Exercise = {
  id: string;
  name: string;
  alias: string;
  gear: Equipment;
  primary: string;
  secondary: string;
  pattern: string;
  convention: keyof typeof conventions;
  unilateral: boolean;
  instruction: string;
};
function movement(
  id: string,
  name: string,
  alias: string,
  gear: Equipment,
  primary: string,
  secondary: string,
  pattern: string,
  instruction: string,
  unilateral = false,
): Exercise {
  return {
    id,
    name,
    alias,
    gear,
    primary,
    secondary,
    pattern,
    instruction,
    unilateral,
    convention:
      gear === 'body'
        ? 'body'
        : gear === 'plate'
          ? 'perSide'
          : gear === 'dumbbell'
            ? 'perHand'
            : 'total',
  };
}
export const exercises = [
  movement(
    'chest',
    'Machine Chest Press',
    'ดันอก',
    'machine',
    'อก',
    'ไหล่หน้า · หลังแขน',
    'ดันแนวนอน',
    'ตั้งมือจับระดับอก ดันไปด้านหน้าแล้วค่อย ๆ ผ่อนกลับ',
  ),
  movement(
    'db-chest',
    'Dumbbell Bench Press',
    'ดัมเบลเบนช์เพรส',
    'dumbbell',
    'อก',
    'ไหล่หน้า · หลังแขน',
    'ดันแนวนอน',
    'นอนบนม้านั่ง ดันดัมเบลคู่ขึ้นจากระดับอกแล้วลดลงพร้อมกัน',
  ),
  movement(
    'cable-chest',
    'Cable Chest Press',
    'เคเบิลดันอก',
    'cable',
    'อก',
    'หลังแขน',
    'ดันแนวนอน',
    'ยืนแยกเท้าหน้าหลัง ดันสายตรงไปที่ระดับอกแล้วค่อย ๆ คืนสาย',
  ),
  movement(
    'push-up',
    'Push-up',
    'วิดพื้น',
    'body',
    'อก',
    'หลังแขน · แกนกลาง',
    'ดันแนวนอน',
    'รักษาลำตัวเป็นแนวเดียว ลดอกเข้าหาพื้นแล้วดันกลับ',
  ),
  movement(
    'shoulder',
    'Machine Shoulder Press',
    'ดันไหล่',
    'machine',
    'ไหล่',
    'หลังแขน',
    'ดันเหนือศีรษะ',
    'นั่งพิงพนัก เริ่มมือระดับไหล่ ดันขึ้นและผ่อนลง',
  ),
  movement(
    'db-shoulder',
    'Dumbbell Shoulder Press',
    'ดัมเบลดันไหล่',
    'dumbbell',
    'ไหล่',
    'หลังแขน',
    'ดันเหนือศีรษะ',
    'นั่งถือดัมเบลคู่ที่ไหล่ ดันขึ้นเหนือศีรษะแล้วลดลงพร้อมกัน',
  ),
  movement(
    'row',
    'Seated Row',
    'ดึงหลัง',
    'machine',
    'หลัง',
    'หน้าแขน',
    'ดึงแนวนอน',
    'ดึงมือจับเข้าหาลำตัว เก็บศอกใกล้ลำตัวแล้วค่อย ๆ เหยียดกลับ',
  ),
  movement(
    'db-row',
    'One-arm Dumbbell Row',
    'ดึงหลังทีละข้าง',
    'dumbbell',
    'หลัง',
    'หน้าแขน',
    'ดึงแนวนอน',
    'ใช้มืออีกข้างพยุงบนม้า ดึงดัมเบลเข้าหาสะโพกทีละข้าง',
    true,
  ),
  movement(
    'cable-row',
    'Seated Cable Row',
    'เคเบิลดึงหลัง',
    'cable',
    'หลัง',
    'หน้าแขน',
    'ดึงแนวนอน',
    'นั่งตัวตรง ดึงสายเข้าหาชายโครงแล้วคืนสายอย่างควบคุม',
  ),
  movement(
    'pulldown',
    'Lat Pulldown',
    'ดึงลง',
    'machine',
    'ปีกหลัง',
    'หน้าแขน',
    'ดึงแนวดิ่ง',
    'นั่งล็อกต้นขา ดึงบาร์ลงทางหน้าเข้าหาอกส่วนบน',
  ),
  movement(
    'cable-lat',
    'Single-arm Pulldown',
    'ดึงลงทีละข้าง',
    'cable',
    'ปีกหลัง',
    'หน้าแขน',
    'ดึงแนวดิ่ง',
    'จับสายด้านบน ดึงศอกลงข้างลำตัวแล้วผ่อนกลับ',
    true,
  ),
  movement(
    'curl',
    'Dumbbell Curl',
    'เล่นหน้าแขน',
    'dumbbell',
    'หน้าแขน',
    'ปลายแขน',
    'งอศอก',
    'ถือดัมเบลคู่ ตรึงต้นแขนแล้วงอศอกพร้อมกัน',
  ),
  movement(
    'cable-curl',
    'Cable Curl',
    'เคเบิลหน้าแขน',
    'cable',
    'หน้าแขน',
    'ปลายแขน',
    'งอศอก',
    'จับบาร์จากรอกล่าง งอศอกยกบาร์เข้าหาตัวแล้วลดลง',
  ),
  movement(
    'pushdown',
    'Triceps Pushdown',
    'กดหลังแขน',
    'cable',
    'หลังแขน',
    'ปลายแขน',
    'เหยียดศอก',
    'เก็บศอกชิดลำตัว กดสายลงแล้วค่อย ๆ งอศอกกลับ',
  ),
  movement(
    'press',
    'Leg Press',
    'ดันขา',
    'machine',
    'ต้นขาหน้า',
    'ก้น',
    'ย่อเข่า',
    'วางเท้าบนแป้น หลังแนบพนัก ดันแป้นออกและค่อย ๆ งอเข่ากลับ',
  ),
  movement(
    'plate-press',
    'Plate-loaded Leg Press',
    'ดันขาใส่แผ่น',
    'plate',
    'ต้นขาหน้า',
    'ก้น',
    'ย่อเข่า',
    'ใส่แผ่นเท่ากันสองข้าง ดันแป้นออกแล้วคืนช้า ๆ บันทึกเฉพาะแผ่นแต่ละข้าง',
  ),
  movement(
    'squat',
    'Squat',
    'สควอต',
    'body',
    'ต้นขาหน้า',
    'ก้น',
    'ย่อเข่า',
    'ยืนแยกเท้า ย่อสะโพกและเข่าแล้วลุกยืน',
  ),
  movement(
    'lunge',
    'Reverse Lunge',
    'ลันจ์ถอยหลัง',
    'body',
    'ต้นขาหน้า',
    'ก้น',
    'ย่อเข่า',
    'ก้าวถอยหลัง ย่อเข่าแล้วกลับมายืน นับซ้ายขวาแยกกัน',
    true,
  ),
  movement(
    'rdl',
    'Dumbbell Romanian Deadlift',
    'RDL ยกดัมเบลคู่',
    'dumbbell',
    'ต้นขาหลัง',
    'ก้น',
    'พับสะโพก',
    'ถือดัมเบลคู่ใกล้ขา พับสะโพกไปด้านหลังแล้วกลับมายืน',
  ),
  movement(
    'bridge',
    'Glute Bridge',
    'ยกสะโพก',
    'body',
    'ก้น',
    'ต้นขาหลัง',
    'เหยียดสะโพก',
    'นอนหงายชันเข่า ยกสะโพกขึ้นแล้วค่อย ๆ วางลง',
  ),
  movement(
    'leg-curl',
    'Seated Leg Curl',
    'งอขา',
    'machine',
    'ต้นขาหลัง',
    'น่อง',
    'งอเข่า',
    'นั่งพิงพนัก งอเข่าดึงลูกกลิ้งลงแล้วค่อย ๆ ผ่อนกลับ',
  ),

  movement(
    'wide-lat',
    'Wide Grip Lat Pulldown',
    'ดึงลงจับกว้าง',
    'machine',
    'ปีกหลัง',
    'หน้าแขน',
    'ดึงแนวดิ่ง',
    'จับบาร์กว้าง ดึงลงด้านหน้าลำตัวแล้วผ่อนกลับอย่างควบคุม',
  ),
  movement(
    'v-row',
    'V-Bar Pulley Row',
    'ดึงหลังมือจับวี',
    'cable',
    'หลัง',
    'หน้าแขน',
    'ดึงแนวนอน',
    'ดึงมือจับรูปตัววีเข้าหาลำตัวและคืนสายช้า ๆ',
  ),
  movement(
    'leg-extension',
    'Leg Extension',
    'เหยียดขา',
    'machine',
    'ต้นขาหน้า',
    'ต้นขา',
    'เหยียดเข่า',
    'ปรับแกนเครื่องให้ตรงระดับเข่า เหยียดขาแล้วผ่อนลง',
  ),
  movement(
    'face-pull',
    'Cable Rope Face Pull',
    'ดึงเชือกเข้าหาใบหน้า',
    'cable',
    'ไหล่หลัง',
    'หลังส่วนบน',
    'ดึงเชือกเข้าหาใบหน้า',
    'จับปลายเชือกทั้งสองด้าน ดึงเข้าหาใบหน้าอย่างควบคุม',
  ),
  movement(
    'rope-hammer',
    'Cable Rope Hammer Curl',
    'งอศอกด้วยเชือก',
    'cable',
    'หน้าแขน',
    'ปลายแขน',
    'งอศอก',
    'จับเชือกที่รอกล่างโดยหันฝ่ามือเข้าหากัน งอศอกแล้วค่อย ๆ ลดลง',
  ),
  movement(
    'pec-deck',
    'Pec Deck Fly',
    'เครื่องบีบอก',
    'machine',
    'อก',
    'ไหล่หน้า',
    'หุบแขนแนวนอน',
    'นั่งพิงพนัก หุบแขนเข้าหากันแล้วค่อย ๆ ผ่อนกลับ',
  ),
  {
    ...movement(
      'reverse-fly',
      'Cable Reverse Fly',
      'กางแขนเคเบิล',
      'cable',
      'ไหล่หลัง',
      'หลังส่วนบน',
      'กางแขนแนวนอน',
      'แยกมือออกด้านข้างแล้วค่อย ๆ คืนสาย',
    ),
    convention: 'perSide' as const,
  },
  movement(
    'negative-pullup',
    'Negative Pull-up',
    'โหนบาร์ช่วงลง',
    'body',
    'ปีกหลัง',
    'หน้าแขน',
    'ลดตัวจากบาร์',
    'เริ่มจากตำแหน่งบนของบาร์แล้วค่อย ๆ ลดตัวลง',
  ),
];
export function exercise(id: string) {
  const item = exercises.find((x) => x.id === id);
  if (!item) throw Error('ไม่พบท่าในคลัง');
  return item;
}
export type Limits = {
  gear: Equipment[];
  blocked: string[];
  patterns: string[];
  historyBlocks?: string[];
};
export const allowed = (item: Exercise, p: Limits) =>
  p.gear.includes(item.gear) &&
  !p.blocked.includes(item.id) &&
  !p.historyBlocks?.includes(item.id) &&
  !p.patterns.includes(item.pattern);
export function alternatives(item: Exercise, p: Limits) {
  return exercises
    .filter((x) => x.id !== item.id && x.pattern === item.pattern && allowed(x, p))
    .sort((a, b) => Object.keys(equipment).indexOf(a.gear) - Object.keys(equipment).indexOf(b.gear))
    .slice(0, 2);
}
