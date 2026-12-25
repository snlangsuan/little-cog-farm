// ตัวรันบล็อก: generator ที่คืน "การกระทำ" ทีละอย่าง ให้ sim เอาไปใช้เวลาและลงผล
const step = (o) => (typeof o === 'string' ? { op: o } : o);   // โดรนบินตรง ได้ { op: 'fly', to } แทนลำดับเดินทีละช่อง
export function* exec(list, ctx, depth = 0) {
  for (const b of list) {
    switch (b.op) {
      case 'rep':
        for (let i = 0; i < b.n; i++) { ctx.iter?.(b, i + 1); yield* exec(b.body, ctx, depth); yield { op: 'idle', b, zero: true }; }
        break;
      case 'forever':
        while (true) { yield* exec(b.body, ctx, depth); yield { op: 'idle', b, dur: 0.1 }; }
      case 'until':
        while (!ctx.cond(b.c)) { yield { op: 'think', b, dur: 0.06 }; yield* exec(b.body, ctx, depth); yield { op: 'idle', b, dur: 0.04 }; }
        break;
      case 'if':
        yield { op: 'think', b, dur: 0.1 };
        if (ctx.cond(b.c)) yield* exec(b.body, ctx, depth);
        break;
      case 'ifelse':
        yield { op: 'think', b, dur: 0.1 };
        yield* exec(ctx.cond(b.c) ? b.body : b.else, ctx, depth);
        break;
      case 'call':
        yield { op: 'call', b, dur: 0.08 };
        if (depth < 8) yield* exec(ctx.fn || [], ctx, depth + 1);
        break;
      case 'charge':
        if (!ctx.plugged()) { yield { op: 'charge', b, dur: .5 }; break; }
        for (let i = 0; i < 160 && !ctx.topped(); i++) yield { op: 'charge', b, dur: .5 };
        yield { op: 'charged', b, dur: .05 }; break;
      case 'haul': case 'plug': case 'goto': {
        const k = b.op === 'goto' && b.m === 'store' ? 'haul' : b.op === 'goto' && b.m === 'pad' ? 'plug' : b.op;   // ขับไปที่ ที่เก็บของ / แท่นชาร์จ ใช้ทางเดียวกับบล็อกรุ่นเก่า
        const L = ctx[k](b); if (!L) { yield { op: k, b }; break; }
        for (const op of L) yield { ...step(op), b }; break;
      }
      // ไปแหล่งน้ำใกล้สุด ตักจนเต็มถัง แล้วกลับมาช่องเดิม หันหน้าทางเดิม
      case 'draw': {
        if (ctx.full()) { yield { op: 'idle', b, dur: .05 }; break; }
        const from = ctx.pos(), L = ctx.draw(); if (!L) { yield { op: 'dry', b }; break; }
        if (L === 'fly') { yield { op: 'fly', b }; yield { op: 'draw', b }; yield { op: 'fly', b, to: from }; break; }
        for (const op of L) yield { op, b }; yield { op: 'draw', b };
        for (let i = 0; i < 6; i++) { const M = ctx.back(from); if (!M) { yield { op: 'lost', b }; break; } if (!M.length) break; for (const op of M) yield { op, b }; } break;
      }
      // ไปหยิบจากที่เก็บของใกล้สุด / เอาของในตะกร้าไปเก็บแล้วกลับมาที่เดิม
      case 'fetch': case 'store': {
        if (b.op === 'store' && ctx.empty()) { yield { op: 'nope', b, dur: .5, msg: 'ตะกร้าว่าง ไม่มีอะไรให้เก็บ' }; break; }
        const from = ctx.pos(), L = ctx.haul(); if (!L) { yield { op: 'haul', b }; break; }
        for (const op of L) yield { ...step(op), b }; yield { op: b.op === 'fetch' ? 'take' : 'deliver', b };
        // เก็บเสร็จแล้วขับกลับช่องเดิม หันหน้าทางเดิม (แบบตักน้ำ) จะได้วนรอบถัดไปจากจุดเดิมได้
        if (b.op === 'store' && L.length) for (let i = 0; i < 6; i++) { const M = ctx.back(from); if (!M) { yield { op: 'lost', b }; break; } if (!M.length) break; for (const op of M) yield { ...step(op), b }; }
        break;
      }
      // ส่งวัตถุดิบเข้าคิวของเครื่อง / ไปรับของที่เสร็จแล้ว ไม่ยืนรอ ถ้ายังไม่มีอะไรให้ทำก็ข้ามไปบล็อกถัดไป
      case 'put': case 'get': {
        const no = ctx.whyNot(b); if (no) { yield { op: 'nope', b, dur: .5, msg: no }; break; }
        const L = ctx.goto(b); if (!L) { yield { op: 'goto', b }; break; }
        for (const op of L) yield { ...step(op), b }; yield { op: b.op === 'put' ? 'load' : 'unload', b }; break;
      }
      // เครื่องผลิตหนึ่งรอบ ของไม่พอหรือถาดเต็มก็ข้ามไป
      case 'make': {
        while (ctx.busy()) yield { op: 'busy', b, dur: .1 };
        const no = ctx.start(b.r); if (no) { yield { op: 'nope', b, dur: .6, msg: no }; break; }
        while (ctx.busy()) yield { op: 'busy', b, dur: .1 }; break;
      }
      case 'fwd': case 'back':
        for (let i = 0; i < b.n; i++) yield { op: b.op, b };
        break;
      case 'home': {   // หุ่นเดินกลับแท่นตามทางทีละช่องแบบไปตักน้ำ ไม่ลอยตรงข้ามของ (โดรนบินตามเดิม) ถ้าไม่มีทางเดินค่อยลอยกลับ
        const walked = yield* ctx.walkHome(b); yield { op: 'home', b, ...(walked ? { dur: .1 } : {}) }; break;
      }
      default:
        yield { op: b.op, b };
    }
  }
}
