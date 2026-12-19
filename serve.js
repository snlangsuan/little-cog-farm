// เซิร์ฟเวอร์ไฟล์นิ่งเล็กๆ: bun serve.js
const port = Number(process.env.PORT || 5180), root = import.meta.dir;
Bun.serve({ port, async fetch(req) {
  const p = decodeURIComponent(new URL(req.url).pathname), f = Bun.file(root + (p.endsWith('/') ? p + 'index.html' : p));
  if (p.includes('..') || !(await f.exists())) return new Response('not found', { status: 404 });
  return new Response(f, { headers: { 'Cache-Control': 'no-cache' } });
} });
console.log(`Little Cog Farm พร้อมเล่นที่ http://localhost:${port}`);
