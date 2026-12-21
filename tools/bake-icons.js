// ถ่ายไอคอนทุกรูปเก็บเป็นไฟล์ใน img/icons: bun run icons
// เกมจะใช้ไฟล์เหล่านี้แทนการถ่ายสดตอนเปิดเกม แก้โมเดลแล้วต้องรันใหม่ (ไอคอนที่ไม่มีไฟล์ เกมยังถ่ายสดให้เอง)
// ต้องมี Google Chrome (ตั้งที่อยู่เองได้ด้วย CHROME=...)
import { mkdtempSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
const ROOT = import.meta.dir + '/..', OUT = ROOT + '/img/icons', CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const web = Bun.serve({ port: 0, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname), f = Bun.file(ROOT + (p.endsWith('/') ? p + 'index.html' : p)); return !p.includes('..') && (await f.exists()) ? new Response(f) : new Response('not found', { status: 404 }); } });
const prof = mkdtempSync(tmpdir() + '/bake-icons-'), dbg = 9300 + (process.pid % 600);
const chrome = Bun.spawn([CHROME, '--headless=new', `--user-data-dir=${prof}`, `--remote-debugging-port=${dbg}`, '--enable-unsafe-webgpu', '--window-size=1280,720', '--mute-audio', 'about:blank'], { stdout: 'ignore', stderr: 'ignore' });
const done = (code) => { chrome.kill(); web.stop(true); rmSync(prof, { recursive: true, force: true }); process.exit(code); };
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await Bun.sleep(300); try { t = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
  if (!t) throw new Error('เปิด Chrome ไม่ได้');
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) wait[m.id](m); else if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description?.slice(0, 300)); };
  const send = (method, params = {}) => new Promise((r, j) => { wait[++id] = (m) => (m.error ? j(new Error(m.error.message)) : r(m.result)); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval'); return r.result.value; };
  await send('Runtime.enable'); await send('Page.navigate', { url: `http://localhost:${web.port}/?bake` });
  for (let i = 0; i < 400 && !(await ev('!!window.app').catch(() => false)); i++) await Bun.sleep(300);
  if (!(await ev('!!window.app'))) throw new Error('เกมโหลดไม่เสร็จ');
  console.log('backend:', await ev('app.view.gfx.backend'));
  // แปลง png ที่ถ่ายได้เป็น webp (ไฟล์เล็กกว่าหลายเท่า)
  const icons = await ev(`(async () => { const o = {}; for (const [k, f] of app.studio.jobs()) { if (!f) continue; const im = new Image(); im.src = app.img[k]; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); o[k] = c.toDataURL('image/webp', .9); } return o; })()`);
  mkdirSync(OUT, { recursive: true }); for (const f of readdirSync(OUT)) rmSync(OUT + '/' + f);
  const index = {}, used = new Set(); let bytes = 0;
  for (const [k, url] of Object.entries(icons)) {
    const f = k.replace(/[^a-z0-9.-]/gi, '-') + '.webp'; if (used.has(f)) throw new Error('ชื่อไฟล์ซ้ำ: ' + f); used.add(f);
    if (!url.startsWith('data:image/webp')) throw new Error('แปลงเป็น webp ไม่ได้: ' + k);
    const b = Buffer.from(url.split(',')[1], 'base64'); bytes += b.length; await Bun.write(`${OUT}/${f}`, b); index[k] = f;
  }
  await Bun.write(OUT + '/index.json', JSON.stringify(index, null, 0) + '\n');
  console.log(`ไอคอน ${Object.keys(index).length} รูป รวม ${(bytes / 1024).toFixed(0)} KB -> img/icons`);
  done(0);
} catch (e) { console.error(e.message); done(1); }
