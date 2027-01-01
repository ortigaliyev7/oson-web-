// Ilovani sinash uchun soxta sayt (8000) va soxta server (3001). Hamma ma'lumot o'ylab topilgan, haqiqiy serverga so'rov ketmaydi.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const SAYT = path.resolve(process.env.SAYT_PAPKA || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const TUR = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', json: 'application/json' };
const KUN = 864e5, hoz = Date.now(), TEL = '+998900000000';
let ochiq = true, tasdiq = false, dokon = false, ochgan = false; const jurnal = [];
const mijoz = { phone: TEL, name: 'Sinov Mijoz', full_name: 'Sinov Mijoz' };
const ariza = (id, o) => ({ _id: id, id, app_number: 'A-' + id, app_type: 'new', vehicle: 'yengil', region: "Farg'ona", duration: '1 yil cheklovli', price: 160000, tex_plate: '40A123BC', tex_model: 'COBALT', createdAt: hoz - 6e5, client_phone: TEL, can: {}, drivers: [{ seria: 'AA0000001' }], ...o });
const tolov = ['click', 'payme', 'paynet'].map((p) => ({ provider: p, link: `https://example.com/${p}?sinov=1`, amount: 160000, sent_at: hoz, note: 'ERSP sinov' }));
const ARIZA = {
  sinovtolov1: ariza('sinovtolov1', { status: 'payment_pending', ersp_status: 'created', wait: 'pay', payment_links: tolov, pay_check: { state: '' } }),
  sinovpolis1: ariza('sinovpolis1', { status: 'policy_ready', policy_file: 'sinov-polis.pdf', policy_number: 'SINOV 0000001', policy_end_date: hoz + 364 * KUN, policy_expires_at: hoz + 364 * KUN, tex_plate: '40B456CD', tex_model: 'NEXIA' }),
};
// Do'kon rasmlari uchun: «Sinov» yozuvisiz, lekin baribir o'ylab topilgan ma'lumot
const KUNDAN = (n, x = {}) => ({ day: new Date(hoz + n * KUN).toISOString().slice(0, 10), days: n, ...x });
const DOKON = {
  polis: ariza('1042', { app_number: '1042', status: 'policy_ready', policy_file: 'sinov-polis.pdf', policy_number: '0000001', policy_end_date: hoz + 364 * KUN, policy_expires_at: hoz + 364 * KUN, tex_model: '', review_submitted: true }),
  garaj: { items: [{ plate: '40A123BC', model: '', vehicle: 'yengil', policy: { end: KUNDAN(364).day, days: 364, ours: true, id: '1042' }, docs: {}, dates: { inspect: KUNDAN(126), tint: KUNDAN(212), attorney: KUNDAN(305), oil: KUNDAN(64, { oil: { km: 118000, at: new Date(hoz).toISOString().slice(0, 10), next: 121200, per: 1500, u: 'km', left: 3200 } }), gas: KUNDAN(480), license: KUNDAN(1460) } }], cars: [] },
};
// Bir betlik haqiqiy PDF
const pdf = (() => { const b = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 420 595]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>']; const m = 'BT /F 26 Tf 50 500 Td (SINOV POLISI) Tj 0 -36 Td /F 14 Tf (Bu haqiqiy polis emas) Tj ET'; b.push(`<</Length ${m.length}>>stream\n${m}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'); let s = '%PDF-1.4\n'; const o = []; b.forEach((x, i) => { o.push(s.length); s += `${i + 1} 0 obj${x}endobj\n`; }); const x = s.length; s += `xref\n0 6\n0000000000 65535 f \n${o.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`; return Buffer.from(s, 'latin1'); })();
const YOL = [
  [/^\/user-auth\/start-session$/, () => ({ token: 'sinovkalit' + Date.now().toString(36) })],
  [/^\/user-auth\/session\//, () => (tasdiq ? { ready: true, token: 'sinovtoken', phone: TEL, user: mijoz } : { ready: false })],
  [/^\/user-auth\/me$/, (m, q) => (q.method === 'DELETE' ? ((ochgan = true), { ok: true }) : { user: mijoz })], [/^\/user-auth\/me\/delete$/, () => ({ policies: 1, open: 1, bonus: 0, payout: 0, block: '' })],
  [/^\/user-auth\/send-code$/, () => ({ ok: true, via: 'test' })], [/^\/user-auth\/verify$/, () => ({ token: 'sinovtoken', user: mijoz })],
  [/^\/apps\/client\//, () => ({ items: dokon ? [DOKON.polis] : Object.values(ARIZA) })],
  [/^\/apps\/([a-z0-9]+)\/messages$/, () => ({ items: [] })],
  [/^\/apps\/([a-z0-9]+)$/, (m) => (dokon && m[1] === '1042' ? DOKON.polis : ARIZA[m[1]])],
  [/^\/garage$/, () => dokon ? DOKON.garaj : ({ items: [{ plate: '40A123BC', model: 'COBALT', vehicle: 'yengil', dates: [], docs: {} }], cars: [] })],
  [/notifications/, () => ({ items: [] })], [/^\/ocr/, () => ({ ok: false, fields: {}, text: '' })],
  [/^\/ai-operator\/status/, () => ({ on: true })], [/^\/referral\/config/, () => ({ enabled: false })], [/^\/referral/, () => ({ balance: 0, transactions: [], history: [] })],
  [/^\/signal\/sticker/, () => ({ code: 'sinovkod' })], [/^\/signal/, () => ({ items: [] })], [/./, () => ({})],
];
http.createServer((q, s) => {
  if (!ochiq) return q.socket.destroy();
  let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
  const p = path.join(SAYT, f);
  if (!p.startsWith(SAYT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TUR[p.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
}).listen(8000, '127.0.0.1');
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const json = (x, k = 200) => { s.writeHead(k, { ...cors, 'content-type': 'application/json' }); s.end(JSON.stringify(x)); };
  if (u.pathname === '/__boshqar') { if (u.searchParams.has('ochiq')) ochiq = u.searchParams.get('ochiq') === '1'; if (u.searchParams.has('tasdiq')) tasdiq = u.searchParams.get('tasdiq') === '1'; if (u.searchParams.has('dokon')) dokon = u.searchParams.get('dokon') === '1'; return json({ ochiq, tasdiq, ochgan, jurnal }); }
  if (!ochiq) return q.socket.destroy();
  if (q.method === 'OPTIONS') { s.writeHead(204, cors); return s.end(); }
  let hajm = 0; q.on('data', (b) => { hajm += b.length; }); q.on('end', () => {
    jurnal.push(`${q.method} ${u.pathname}${hajm ? ' ' + hajm : ''}`);
    if (u.pathname === '/uploads/sinov-polis.pdf') { s.writeHead(200, { ...cors, 'content-type': 'application/pdf', 'content-length': pdf.length }); return s.end(pdf); }
    if (!u.pathname.startsWith('/api')) return json({}, 404);
    const yol = u.pathname.slice(4); for (const [r, f] of YOL) { const m = yol.match(r); if (m) { const x = f(m, q); return x ? json(x) : json({ error: 'Topilmadi' }, 404); } }
  });
}).listen(3001, '127.0.0.1');
console.log('tayyor');
