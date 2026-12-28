/* ============================================================
   UI yordamchilari — ikonlar, toast, helperlar
   ============================================================ */

// Socket.io client kutubxonasini backenddan dinamik yuklash (CDN shart emas —
// server o'zi /socket.io/socket.io.js orqali taqdim etadi)
let _socketIOLoading = null;
function loadSocketIO() {
  if (window.io) return Promise.resolve(window.io);
  if (_socketIOLoading) return _socketIOLoading;
  _socketIOLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${SOCKET}/socket.io/socket.io.js`;
    s.onload = () => resolve(window.io);
    s.onerror = () => reject(new Error('socket.io yuklanmadi'));
    document.head.appendChild(s);
  });
  return _socketIOLoading;
}

// Eski polis: "EMIL № 1872254" -> { seria, number }; davlat raqami: "60 H 725 EB" -> "60H725EB". Noto'g'ri bo'lsa null.
// Kirill klaviaturada yozilgan o'xshash harflar lotinga o'giriladi.
const POLICY_CYR = { 'А':'A','В':'B','Е':'E','К':'K','М':'M','Н':'H','О':'O','Р':'P','С':'C','Т':'T','Х':'X','І':'I','У':'Y','Л':'L','И':'I','Г':'G' };
const policyLat = (v) => String(v || '').toUpperCase().replace(/[А-ЯІ]/g, c => POLICY_CYR[c] || c);
// Seriya doim E bilan boshlanadi va 4 harf. Tanish seriyaning xato yozilgani to'g'rilanadi: EMAIL -> EMIL, EUII -> EUIL, AKFL -> EKFL
// (serverda: services/policyCode.js)
const SERIES_FIX = [[/^[EF]MA?[I1L]{1,2}$|^MIL$/, 'EMIL'], [/^[EF]U[I1L]{1,2}$|^UIL$/, 'EUIL'], [/^[EF]G[I1L]{1,2}$|^GIL$/, 'EGIL'], [/^[A-Z]?K[FE][L1I]$/, 'EKFL']];
const fixSeries = (s) => (SERIES_FIX.find(([re]) => re.test(s)) || [])[1] || (/^E[A-Z]{3}$/.test(s) ? s : '');
function parsePolicyInput(v) {
  const m = policyLat(v).trim().match(/^([A-Z][A-Z1]{2,4}?)[\s.\-]*(?:№|NO?|#)?[\s.\-]*(\d{6,8})$/), seria = m && fixSeries(m[1]);
  return seria ? { seria, number: m[2] } : null;
}
// Davlat raqamida I harfi yo'q: u L (40I234AB, 401234AB -> 40L234AB)
function parsePlateInput(v) {
  const p = policyLat(v).replace(/[^A-Z0-9]/g, '').replace(/^(\d{2})1(?=\d{3}[A-Z]{2}$)/, '$1L').replace(/I/g, 'L');
  return /^(\d{2}[A-Z]\d{3}[A-Z]{2}|\d{5}[A-Z]{2,3})$/.test(p) ? p : null;
}
// Raqam shakli (serverda: services/regions.js): 40 A 123 BC — odamning mashinasi, 40 123 ABC — tashkilot mashinasi
// yoki skuter, 40 123 AB — traktor yoki mototsikl
const isCarPlate = (p) => /^\d{2}[A-Z]/.test(p || ''), isMotoPlate = (p) => /^\d{5}[A-Z]{2}$/.test(p || '');
const vehicleFits = (v, p) => (v === 'boshqa' ? !isCarPlate(p) : !isMotoPlate(p));

// Diqqat tortuvchi qisqa ovozli signal (Web Audio API — fayl kerak emas)
let _audioCtx = null;
function playNotifSound() {
  try {
    _audioCtx = _audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (_audioCtx.state === 'suspended') _audioCtx.resume();
    const t = _audioCtx.currentTime;
    [0, 0.14].forEach((delay, i) => {
      const o = _audioCtx.createOscillator();
      const g = _audioCtx.createGain();
      o.connect(g); g.connect(_audioCtx.destination);
      o.type = 'sine';
      o.frequency.value = i === 0 ? 880 : 1175;
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.18, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.28);
      o.start(t + delay); o.stop(t + delay + 0.3);
    });
  } catch (e) { /* audio ruxsati yo'q — sukut */ }
}

// SVG ikonlar kutubxonasi (stroke-based, currentColor)
const I = {
  copy:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/></svg>`,
  search:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`,
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 l8 3 v6 c0 6 -4 9 -8 11 c-4 -2 -8 -5 -8 -11 V5z"/></svg>',
  shieldCheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 l8 3 v6 c0 6 -4 9 -8 11 c-4 -2 -8 -5 -8 -11 V5z"/><path d="M9 12 l2 2 l4 -4"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4 h4 l2 5 l-2.5 1.5 a11 11 0 0 0 5 5 L15 13 l5 2 v4 a2 2 0 0 1 -2 2 A16 16 0 0 1 3 6 a2 2 0 0 1 2 -2z"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 h9 l5 5 v15 H6z"/><path d="M14 2 v6 h6"/><path d="M9 13 h6 M9 17 h6"/></svg>',
  car: '<svg viewBox="0 4 24 16" fill="currentColor"><path d="M1 16v-3.4q0-1.6 1.7-2l3.1-.6 2.7-3.3q1-1.2 2.4-1.2h3.5q1.4 0 2.4 1l3.2 3.3 1.6.5q1.4.4 1.4 1.9V16q0 .9-.9.9H1.9Q1 16.900 1 16Z"/><path fill="#fff" fill-opacity=".92" d="M7.700 10l1.900-2.300q.4-.5 1-.5h1V10Zm5.200-2.800h1.300q.7 0 1.200.5L17.600 10h-4.700Z"/><path fill="#FFD466" d="M20.700 11.600h2v1.500h-1.300q-.7 0-.7-.7Z"/><circle cx="6.4" cy="16.6" r="2.7" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="6.4" cy="16.6" r=".95" fill="#C9D1DE"/><circle cx="17.6" cy="16.6" r="2.7" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="17.6" cy="16.6" r=".95" fill="#C9D1DE"/></svg>',
  bus: '<svg viewBox="0 4 24 16" fill="currentColor"><path d="M1 7q0-1.900 1.900-1.900h16.400q1.500 0 1.900 1.400l1.500 5.300q.3.800.3 1.700v2.100q0 .9-.9.9H1.900Q1 16.500 1 15.600Z"/><path fill="#fff" fill-opacity=".92" d="M2.700 7.200h3.900v3.500H2.700Zm4.900 0h3.900v3.500H7.600Zm4.900 0h3.900v3.500h-3.900Zm4.900 0h2q.5 0 .7.500l.9 3h-3.600Z"/><path fill="#FFD466" d="M21.300 13.200H23v1.400h-1.700Z"/><circle cx="6.200" cy="16.600" r="2.600" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="6.200" cy="16.600" r=".95" fill="#C9D1DE"/><circle cx="17.800" cy="16.600" r="2.600" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="17.800" cy="16.600" r=".95" fill="#C9D1DE"/></svg>',
  moto: '<svg viewBox="0 4 24 16" fill="currentColor"><path d="M5 15.700 8.900 11h6.300M19.100 15.700 15.700 7.200M14 6.300l2.700.300" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.300 9.600q.4-2.300 2.500-2.300h2.300q1.300 0 1.700 1.200l.8 2.400q-3 1.500-6 .6Z"/><path fill="#17212F" d="M3.300 8.300h5q1.400 0 1.700 1.400l.4 1.700H7.700q-1.900 0-2.800-1.400Z"/><path fill-opacity=".7" d="M9.600 12h4.700l-.7 3.200q-.1.600-.8.600h-2.500q-.6 0-.7-.600Z"/><circle cx="17.600" cy="8.700" r="1.200" fill="#FFD466"/><circle cx="5" cy="15.900" r="3.500" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="5" cy="15.900" r="1.200" fill="#C9D1DE"/><circle cx="19.100" cy="15.900" r="3.500" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="19.100" cy="15.900" r="1.200" fill="#C9D1DE"/></svg>',
  scooter: '<svg viewBox="0 4 24 16" fill="currentColor"><path d="M15.200 5.900h3.200" fill="none" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/><path d="M2.700 15.600v-1.300q0-3.900 3.600-4.300l4.700-.300q1.200 0 1.300 1.200l.1 1.500q.1.900 1 .9h1.200q.8 0 1-.8l1-6.200q.1-.6.7-.5l.6.100q.6.100.7.700l1.500 7.200q.3 1.800-1.500 1.800Z"/><path fill="#17212F" d="M4 8.100h6.700q1.300 0 1.300 1.300v.700H5.900Q4 10.100 4 8.100Z"/><circle cx="18.500" cy="8.600" r="1.100" fill="#FFD466"/><circle cx="6.300" cy="16.600" r="2.700" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="6.300" cy="16.600" r=".95" fill="#C9D1DE"/><circle cx="18.900" cy="16.600" r="2.700" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="18.900" cy="16.600" r=".95" fill="#C9D1DE"/></svg>',
  tractor: '<svg viewBox="0 4 24 16" fill="currentColor"><path d="M4.500 13V6q0-1.200 1.200-1.200h5.100q1 0 1.300.9L13.400 10H20q1.600 0 1.600 1.600v4H4.500Z"/><path fill="#fff" fill-opacity=".92" d="M6.200 6.400h4.300l1.200 3.900H6.200Z"/><path d="M16.800 10V6.200" stroke="currentColor" stroke-width="1.300" stroke-linecap="round"/><path fill="#FFD466" d="M20 11.400h1.600v1.400H20Z"/><circle cx="7.200" cy="15" r="4.200" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="7.200" cy="15" r="1.700" fill="#C9D1DE"/><circle cx="18.600" cy="16.700" r="2.500" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="18.600" cy="16.700" r=".9" fill="#C9D1DE"/></svg>',
  truck: '<svg viewBox="0 4 24 16" fill="currentColor"><rect x="1" y="5" width="13" height="11.500" rx="1.200"/><path d="M4.300 7.300v6M7.500 7.300v6M10.700 7.300v6" stroke="#fff" stroke-opacity=".45" stroke-width=".9" stroke-linecap="round"/><path fill-opacity=".78" d="M14.700 8h3.900q.9 0 1.400.7l2.500 3.500q.5.700.5 1.500v1.900q0 .9-.9.9h-7.400Z"/><path fill="#fff" fill-opacity=".92" d="M16.300 9.500h2.100l1.900 2.800h-4Z"/><path fill="#FFD466" d="M21.500 13.500H23V15h-1.500Z"/><circle cx="6" cy="16.6" r="2.7" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="6" cy="16.6" r=".95" fill="#C9D1DE"/><circle cx="18.2" cy="16.6" r="2.7" fill="#17212F" stroke="#fff" stroke-width=".9"/><circle cx="18.2" cy="16.6" r=".95" fill="#C9D1DE"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800"/></svg>',
  horn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4h3.500l7.500 4.500v-13L7.500 10z"/><path d="M18.500 9.500a3.600 3.600 0 0 1 0 5M8 14.500 9.500 20h2.300l-1-4"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.500v2.500M20 14v2M14 20h2M19.500 20v-1.500"/></svg>',
  fuel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v14M3.500 20h12M8 8h3"/><path d="M14 11h1.500a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9l-3-3"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3 5.500 13.500H11L10 21l7.500-10.500H12z"/></svg>',
  wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.500 6.500a4 4 0 0 1 5-1.200L17 7.800l1.200 1.200 2.500-2.500a4 4 0 0 1-5.500 5L8 19a2.100 2.100 0 0 1-3-3l7.300-7.200a4 4 0 0 1 2.200-2.300z"/></svg>',
  tire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.200"/><path d="M12 3.500v5.300M12 15.200v5.300M3.500 12h5.300M15.200 12h5.300"/></svg>',
  // Hujjat muddatlari: har birining o'z belgisi
  inspect: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4.500H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.500a2 2 0 0 0-2-2h-2"/><rect x="9" y="2.800" width="6" height="3.600" rx="1.200"/><path d="m8.500 13.500 2.500 2.500 4.500-5"/></svg>',
  sign: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 9V7.500L14.500 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.500"/><path d="M8.500 9H11M8.500 13h4"/><path d="m20.600 12.600-6.100 6.100-.7 2.500 2.500-.7 6.100-6.100a1.270 1.270 0 0 0-1.800-1.800z"/></svg>',
  idCard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.500" y="5" width="19" height="14" rx="2.500"/><circle cx="8" cy="10.500" r="1.900"/><path d="M5 15.800a3.200 3.200 0 0 1 6 0M14.500 10h3.500M14.500 14h3.500"/></svg>',
  texCard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.500" y="4" width="19" height="16" rx="2.500"/><path d="M7 14.500v-2.200l1.400-3.100q.3-.7 1-.7h5.200q.7 0 1 .7l1.400 3.100v2.200zM7 12.300h10M8.600 14.500v1.200M15.400 14.500v1.200"/></svg>',
  tint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path fill="currentColor" stroke="none" fill-opacity=".38" d="M12 6.500h6.500q2 0 2 2v9H12z"/><path d="M3.500 17.500 6.600 8.300q.6-1.800 2.500-1.800h9.400q2 0 2 2v9zM12 6.500v11"/></svg>',
  cylinder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.500 3h5M12 3v2.500"/><rect x="6" y="5.500" width="12" height="15.500" rx="4.500"/><path d="M12 9.800s2.500 2.300 2.500 4.200a2.500 2.500 0 0 1-5 0c0-1.900 2.500-4.200 2.500-4.200z"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.500s6.500 6.800 6.500 11a6.500 6.500 0 0 1-13 0c0-4.200 6.500-11 6.500-11z"/><path d="M9 15a3 3 0 0 0 2.500 2.800"/></svg>',
  wash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18v-3l2-4.500h12l2 4.500v3zM4 15h16"/><path d="M8 4v2.500M12 3v3M16 4v2.500"/></svg>',
  box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8l8-4.500L20 8v8l-8 4.500L4 16zM4 8l8 4.500L20 8M12 12.500v8"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9 a6 6 0 0 1 12 0 c0 7 3 8 3 8 H3 s3 -1 3 -8z"/><path d="M10 21 a2 2 0 0 0 4 0"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21 a8 8 0 0 1 16 0"/></svg>',
  carLine: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17H3.500A1.500 1.500 0 0 1 2 15.500v-2.700a2 2 0 0 1 1.500-1.900L5 10.500l1.700-3.900A2 2 0 0 1 8.500 5.500h7a2 2 0 0 1 1.800 1.100L19 10.500l1.500.4A2 2 0 0 1 22 12.800v2.700a1.500 1.500 0 0 1-1.500 1.500H19M9.300 17h5.400M5 10.500h14"/><circle cx="7" cy="17.200" r="2.100"/><circle cx="17" cy="17.200" r="2.100"/></svg>',
  chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 l9 -8 l9 8"/><path d="M5 10 v10 h14 V10"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5 v14 M5 12 h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12 l5 5 l11 -12"/></svg>',
  checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12 l3 3 l5 -6"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12 h14 M13 6 l6 6 l-6 6"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12 H5 M11 6 l-6 6 l6 6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 v13 M7 11 l5 5 l5 -5 M4 20 h16"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16 V4 M7 9 l5 -5 l5 5 M4 20 h16"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8 a2 2 0 0 1 2 -2 h2 l2 -2 h6 l2 2 h2 a2 2 0 0 1 2 2 v10 a2 2 0 0 1 -2 2 H5 a2 2 0 0 1 -2 -2z"/><circle cx="12" cy="13" r="4"/></svg>',
  card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10 h20"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7 v5 l4 2"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 h9 l5 5 v15 H6z"/><path d="M14 2 v6 h6"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9 a3 3 0 0 1 5.8 1 c0 2 -3 3 -3 3"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21 H5 a2 2 0 0 1 -2 -2 V5 a2 2 0 0 1 2 -2 h4 M16 17 l5 -5 l-5 -5 M21 12 H9"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4 H4 a2 2 0 0 0 -2 2 v14 a2 2 0 0 0 2 2 h14 a2 2 0 0 0 2 -2 v-7"/><path d="M18.5 2.5 a2.1 2.1 0 0 1 3 3 L12 15 l-4 1 l1 -4z"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 L11 13 M22 2 l-7 20 l-4 -9 l-9 -4z"/></svg>',
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5 a8.5 8 0 0 1 -12 7 L3 20 l1.5 -5 A8 8 0 1 1 21 11.5z"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12 a9 9 0 1 1 -3 -6.7 L21 8 M21 3 v5 h-5"/></svg>',
  inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12 h-6 l-2 3 h-4 l-2 -3 H2 M5 5 h14 l3 7 v6 a1 1 0 0 1 -1 1 H3 a1 1 0 0 1 -1 -1 v-6z"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3 v18 h18 M7 14 v4 M12 9 v9 M17 5 v13"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7 a2 2 0 0 1 2 -2 h14 a1 1 0 0 1 1 1 v2 M3 7 v12 a1 1 0 0 0 1 1 h16 a1 1 0 0 0 1 -1 v-4 M3 7 h17 v6 h-4 a2 2 0 0 1 0 -4 h4"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M3 20 a6 6 0 0 1 12 0"/><path d="M16 5 a3.5 3.5 0 0 1 0 6.5 M21 20 a6 6 0 0 0 -5 -5.9"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6 l12 12 M18 6 l-12 12"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15 a1.6 1.6 0 0 0 .3 1.8 l.1 .1 a2 2 0 1 1 -2.8 2.8 l-.1 -.1 a1.6 1.6 0 0 0 -2.7 1.1 v.2 a2 2 0 0 1 -4 0 v-.1 a1.6 1.6 0 0 0 -1 -1.5 1.6 1.6 0 0 0 -1.8 .3 l-.1 .1 a2 2 0 1 1 -2.8 -2.8 l.1 -.1 a1.6 1.6 0 0 0 -1.1 -2.7 H3 a2 2 0 0 1 0 -4 h.1 a1.6 1.6 0 0 0 1.5 -1 1.6 1.6 0 0 0 -.3 -1.8 l-.1 -.1 a2 2 0 1 1 2.8 -2.8 l.1 .1 a1.6 1.6 0 0 0 1.8 .3 H9 a1.6 1.6 0 0 0 1 -1.5 V3 a2 2 0 0 1 4 0 v.1 a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8 -.3 l.1 -.1 a2 2 0 1 1 2.8 2.8 l-.1 .1 a1.6 1.6 0 0 0 -.3 1.8 V9 a1.6 1.6 0 0 0 1.5 1 H21 a2 2 0 0 1 0 4 h-.1 a1.6 1.6 0 0 0 -1.5 1z"/></svg>',
  filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 3 H2 l8 9.5 V19 l4 2 v-8.5z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12 s4 -7 10 -7 10 7 10 7 -4 7 -10 7 -10 -7 -10 -7z"/><circle cx="12" cy="12" r="3"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11h17v8.5a1.5 1.5 0 0 1 -1.5 1.5H5a1.5 1.5 0 0 1 -1.5 -1.5z"/><rect x="2.5" y="7.5" width="19" height="3.5" rx="1"/><path d="M12 7.5V21"/><path d="M12 7.5S10 4 8.2 4.5 7.4 7.5 9.6 7.5z"/><path d="M12 7.5S14 4 15.8 4.5s.8 3 -1.4 3z"/></svg>',
  earn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.6 14.8 6 12 9.4 9.2 6z"/><rect x="3" y="11" width="18" height="10" rx="2.6"/><circle cx="17" cy="16" r="1.15"/></svg>',
  levels: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4.5 13.8 7.5 16.9 4.5 20 1.5 16.9z"/><path d="M12 10.7 15 15.35 12 20 9 15.35z"/><path d="M19.5 7.6 22.5 13.8 19.5 20 16.5 13.8z" fill="currentColor" stroke="none"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M13 2.5 15 8.2 20.7 10.2 15 12.2 13 17.9 11 12.2 5.3 10.2 11 8.2z"/><path d="M5.6 15.4 6.4 17.8 8.8 18.6 6.4 19.4 5.6 21.8 4.8 19.4 2.4 18.6 4.8 17.8z"/></svg>',
  tap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.8"/><path d="M6.9 6.9a7.2 7.2 0 0 0 0 10.2"/><path d="M17.1 17.1a7.2 7.2 0 0 0 0 -10.2"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.8 14.7 8.3 20.8 9.2 16.4 13.4 17.4 19.4 12 16.6 6.6 19.4 7.6 13.4 3.2 9.2 9.3 8.3z"/></svg>',
  starFill: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.8 14.7 8.3 20.8 9.2 16.4 13.4 17.4 19.4 12 16.6 6.6 19.4 7.6 13.4 3.2 9.2 9.3 8.3z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.7" r="1.1"/></svg>',
  archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="4.5" rx="1.2"/><path d="M4 8.5V19a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V8.5"/><path d="M10 12.5h4"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.8 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7 -3L13.7 3.8a2 2 0 0 0 -3.4 0z"/><path d="M12 9v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4 h10 v5 a5 5 0 0 1 -10 0z"/><path d="M7 5 H4 v2 a3 3 0 0 0 3 3 M17 5 h3 v2 a3 3 0 0 1 -3 3 M9 19 h6 M12 14 v5"/></svg>',
};

// Logo: "O" harfi yo'l, ustida "tayyor" belgisi. SVG ichki yozilgan: alohida
// fayl yuklanmaydi va to'q fonda ranglari CSS orqali almashadi (lm-road, lm-check).
let logoMarkN = 0;
function logoMarkSVG() {
  const id = 'lm' + (++logoMarkN);   // bitta sahifada bir nechta logo bo'lishi mumkin
  return `<svg class="logo-svg" viewBox="0 0 100 100" role="img" aria-label="Oson Sug'urtam"><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path fill="#fff" d="M0 0h100v100H0z"/><path d="M35.5 48.5 48.5 61.5 100.500 1.300" fill="none" stroke="#000" stroke-width="20.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M54.11 16.25A34 34 0 0 1 62.38 18.33M35.77 19.12A34 34 0 0 1 43.89 16.55M21.66 31.21A34 34 0 0 1 27.23 24.75M16.02 48.90A34 34 0 0 1 17.36 40.49M20.51 66.92A34 34 0 0 1 17.23 59.06M33.80 79.89A34 34 0 0 1 26.88 74.93M51.93 83.95A34 34 0 0 1 43.43 83.36M69.48 77.87A34 34 0 0 1 61.93 81.84M81.22 63.48A34 34 0 0 1 76.88 70.82M83.64 45.06A34 34 0 0 1 83.81 53.58" fill="none" stroke="#000" stroke-width="3"/></mask><circle cx="50" cy="50" r="34" fill="none" class="lm-road" stroke-width="17" mask="url(#${id})"/><path d="M35.5 48.5 L48.5 61.5 L86.5 17.5" fill="none" class="lm-check" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// === DARAJA TOSHI ===
// Bitta siluet, har darajada yangi qirra qo'shiladi — o'sish ko'zga ko'rinadi.
// Backend daraja emojisini (🥈 va h.k.) Telegram/push matnlari uchun saqlaydi;
// sayt esa shu SVG'ni chizadi. Gradient ataylab ishlatilmagan: bir sahifada
// bir nechta bir xil id paydo bo'lishi va yashirin konteynerdagi <defs> ba'zi
// brauzerlarda gradientni yo'qotishi mumkin — tekis rang bunday xatoga uchramaydi.
const TIER_GEM = {
  yangi:  { fill:'#E7EFEB', line:'#7F988E', facets:0 },
  bronza: { fill:'#C08447', line:'#5C3616', facets:1 },
  kumush: { fill:'#CDD5DA', line:'#56616A', facets:3 },
  oltin:  { fill:'#E6C255', line:'#6B4F0A', facets:5 },
  olmos:  { fill:'#CFEFE7', line:'#456B62', facets:8 },
};
const GEM_FACETS = [
  'M8 20 40 20',        // kamar (girdle)
  'M16 10 20 20',       // toj chap
  'M32 10 28 20',       // toj o'ng
  'M20 20 24 40',       // pastki chap
  'M28 20 24 40',       // pastki o'ng
  'M24 10 24 20',       // markaz
  'M12 20 16 10',       // tashqi chap
  'M36 20 32 10',       // tashqi o'ng
];
// onCard=true — material kartaning ustida: oq yarim shaffof to'ldirish va
// kartaning matn rangidagi chiziq, shunda bronza kartada bronza tosh yo'qolmaydi.
function tierGem(id, size, onCard) {
  const g = TIER_GEM[id] || TIER_GEM.yangi;
  const sz = size || 20;
  const fill = onCard ? 'rgba(255,255,255,.62)' : g.fill;
  const line = onCard ? 'currentColor' : g.line;
  const facets = GEM_FACETS.slice(0, g.facets).map(d => `<path d="${d}"/>`).join('');
  return `<svg class="tier-gem" width="${sz}" height="${sz}" viewBox="0 0 48 48" aria-hidden="true">`
    + `<path d="M16 10 32 10 40 20 24 40 8 20Z" fill="${fill}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/>`
    + (facets ? `<g stroke="${line}" stroke-width="2" opacity=".62" fill="none">${facets}</g>` : '')
    + `</svg>`;
}

// Baho yulduzlari (0-5) — emoji ★☆ har qurilmada boshqacha chiziladi
function starRow(n, size) {
  const k = Math.max(0, Math.min(5, Math.round(+n || 0)));
  const sz = size || 15;
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += `<span class="star-ic${i < k ? ' on' : ''}" style="width:${sz}px;height:${sz}px">${i < k ? I.starFill : I.star}</span>`;
  }
  return `<span class="star-row" aria-label="${k} / 5">${out}</span>`;
}

// Backend yozgan matnlardan emojini olib tashlaydi. Ular Telegram va push
// xabarlari uchun yoziladi (u yerda SVG chizib bo'lmaydi), saytda esa o'z
// ikonkalarimiz bor — eski va yangi yozuvlar bir xil toza ko'rinadi.
// Davlat raqami: "01A777AB" → "01 A 777 AB" (jismoniy), "01777ABC" → "01 777 ABC" (yuridik), "01777AB" → "01 777 AB" (traktor).
// Tanilmagan shakl o'zgarishsiz (katta harfda) qaytadi.
function fmtPlate(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  let m = s.match(/^(\d{2})([A-Z])(\d{3})([A-Z]{2})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
  m = s.match(/^(\d{2})(\d{3})([A-Z]{2,3})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  return String(raw || '').toUpperCase().trim();
}

// O'zbekiston davlat raqami: chapda viloyat kodi, o'ngda bayroq va UZ. Harflar haqiqiy taxtachadagidek chiziladi
const O_ = 'M3.500 1h3Q9 1 9 3.500v9Q9 15 6.500 15h-3Q1 15 1 12.500v-9Q1 1 3.500 1Z', P_ = 'M1 16V1H6.500Q9 1 9 3.500v3Q9 9 6.500 9H1';
const PLATE_GLYPH = {
  0: O_, 1: 'M2 4.800 6.200 1.400V16', 2: 'M1 4.500v-1Q1 1 3.500 1h3Q9 1 9 3.500v1.600Q9 6.500 8 7.700L1.700 15H9.900',
  3: 'M1 4v-.5Q1 1 3.500 1h3Q9 1 9 3.500v1.700Q9 7.600 6.500 7.600H4M6.500 7.600Q9 7.600 9 10v2.500Q9 15 6.500 15h-3Q1 15 1 12.500V12',
  4: 'M5.600.3 1.500 11H10M7.200 7.200V16', 5: 'M9.300 1H1.700V7h4.800Q9 7 9 9.500v3Q9 15 6.500 15h-3Q1 15 1 12.500V12',
  6: 'M8.800 4v-.5Q8.800 1 6.300 1H3.500Q1 1 1 3.500v9Q1 15 3.500 15h3Q9 15 9 12.500v-3Q9 7 6.500 7H1', 7: 'M.2 1h8.400L4 16',
  8: 'M3.600 1h2.800Q8.600 1 8.600 3.200v2.200Q8.600 7.600 6.400 7.600H3.600Q1.400 7.600 1.400 5.400V3.200Q1.400 1 3.600 1ZM3.500 7.600h3Q9 7.600 9 10v2.600Q9 15 6.500 15h-3Q1 15 1 12.600V10Q1 7.600 3.500 7.600Z',
  9: 'M1.200 12v.5Q1.200 15 3.700 15h2.800Q9 15 9 12.500v-9Q9 1 6.500 1h-3Q1 1 1 3.500v3Q1 9 3.500 9H9',
  A: 'M.7 16 4.700.8h.6L9.300 16M2.200 11.200h5.600', B: 'M1 7.600H6Q8.500 7.600 8.500 5.400V3.200Q8.500 1 6 1H1V15H6.500Q9 15 9 12.600V10Q9 7.600 6.500 7.600',
  C: 'M9 4.500v-1Q9 1 6.500 1h-3Q1 1 1 3.500v9Q1 15 3.500 15h3Q9 15 9 12.500v-1', D: 'M1 1H6Q9 1 9 4v8Q9 15 6 15H1Z',
  E: 'M9.600 1H1V15H9.600M1 7.800H8', F: 'M9.600 1H1V16M1 7.800H8', G: 'M9 4.500v-1Q9 1 6.500 1h-3Q1 1 1 3.500v9Q1 15 3.500 15h3Q9 15 9 12.500V8.300H5',
  H: 'M1 0V16M9 0V16M1 7.800H9', I: 'M5 0V16', J: 'M8.500 0V12.500Q8.500 15 6 15H3.500Q1 15 1 12.500v-1', K: 'M1 0V16M9 .2 1.600 9M4 6.600 9.200 15.800',
  L: 'M1 0V15H9.600', M: 'M1 16V1L5 9 9 1V16', N: 'M1 16V1L9 15V0', O: O_, P: P_, Q: O_ + 'M5.500 11 9.600 16', R: P_ + 'M5 9 9 16',
  S: 'M9 4v-.5Q9 1 6.500 1h-3Q1 1 1 3.500v1.700Q1 7.600 3.500 7.600h3Q9 7.600 9 10v2.500Q9 15 6.500 15h-3Q1 15 1 12.500V12',
  T: 'M0 1H10M5 1V16', U: 'M1 0V12.500Q1 15 3.500 15h3Q9 15 9 12.500V0', V: 'M.8 0 5 15 9.200 0', W: 'M.6 0 2.800 15 5 5 7.200 15 9.400 0',
  X: 'M.8 0 9.200 16M9.200 0 .8 16', Y: 'M.8 0 5 8.500 9.200 0M5 8V16', Z: 'M.4 1H8.600L1.400 15H9.800',
};
const cleanPlateText = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// Mashina rusumi kirillchada ham o'zgarmaydi (COBALT)
function modelName(a) { return a.tex_model ? `<span data-raw>${esc(a.tex_model)}</span>` : tt(vehShort(a.vehicle, a.sub)); }
function plateTag(raw, small) {
  const parts = fmtPlate(raw).split(' '), cls = `ch-plate${small ? ' sm' : ''}`;
  if (!parsePlateInput(raw) || parts.length < 3) return `<span data-raw class="${cls} txt">${esc(fmtPlate(raw))}</span>`;
  const glyphs = (t, x, y, k, step) => [...t].map((c, i) => `<path transform="translate(${x + i * step} ${y}) scale(${k})" d="${PLATE_GLYPH[c]}"/>`).join('');
  let x = 47, main = '';
  parts.slice(1).forEach(t => { main += glyphs(t, x, 9.500, 1.560, 19.500); x += t.length * 19.500 + 7; });
  const w = x + 24;
  return `<span data-raw class="${cls}" role="img" aria-label="${esc(parts.join(' '))}"><svg viewBox="0 0 ${w} 44" aria-hidden="true">
    <rect x=".9" y=".9" width="${w - 1.8}" height="42.200" rx="5" fill="#fff" stroke="#14181F" stroke-width="1.800"/><path d="M41 1V43" stroke="#14181F" stroke-width="1.500"/>
    <g fill="none" stroke="#14181F" stroke-width="2.500" stroke-linejoin="round">${glyphs(parts[0], 10.500, 14.500, 1.120, 14)}${main}</g>
    <circle cx="5.500" cy="23" r="1.200" fill="#B9A08C"/><circle cx="${w - 5}" cy="23" r="1.200" fill="#B9A08C"/>
    <path fill="#1EA0D8" d="M${x - 3} 8h19v4h-19z"/><path fill="#E5484D" d="M${x - 3} 12h19v.6h-19zM${x - 3} 15.400h19v.6h-19z"/><path fill="#3FAE3A" d="M${x - 3} 16h19v4h-19z"/>
    <g fill="none" stroke="#2F86D6" stroke-width="2.400">${glyphs('UZ', x - 2.500, 27, .56, 8.200)}</g></svg></span>`;
}

// Mashina turi: qisqa nomi, belgisi va rang sinfi
const vehShort = (v, sub) => ((v === 'boshqa' && SUBS.find(x => x.id === sub)) || VEHICLES.find(x => x.id === v) || VEHICLES[0]).short;
// Tanlash ro'yxatidagi qiymat ('boshqa:moto') va uning teskarisi
const vehKey = (o) => (o.vehicle === 'boshqa' && o.sub ? 'boshqa:' + o.sub : o.vehicle || '');
const vehSplit = (k) => { const [vehicle, sub] = String(k || '').split(':'); return { vehicle, sub: sub || '' }; };
// Mashina rasmi (img/cars, ochiq litsenziyali 3D modellardan chizilgan): avval rusumi, bo'lmasa turi va raqami bo'yicha
const CAR_PICS = [
  ['labo', /LABO|ЛАБО/], ['damas', /DAMAS|ДАМАС|CARRY|EVERY/], ['spark', /SPARK|СПАРК|MATIZ|МАТИЗ|TICO|PICANTO|MORNING/], ['nexia', /NEXIA|НЕКСИЯ|ESPERO|CIELO/],
  ['malibu', /MALIBU|МАЛИБУ|CAMRY|SONATA|\bK5\b|OPTIMA|INSIGNIA|PASSAT|ACCORD/], ['kobalt', /COBALT|КОБАЛЬТ|LACETTI|ЛАСЕТТИ|GENTRA|ЖЕНТРА|CRUZE|ONIX|EPICA|MONZA|ELANTRA|CERATO|COROLLA|\bRIO\b|SOLARIS|ACCENT/],
  ['suv', /CAPTIVA|КАПТИВА|TRACKER|ТРЕКЕР|TRAILBLAZER|EQUINOX|TRAVERSE|TAHOE|PRADO|CRUISER|SPORTAGE|TUCSON|SANTA ?FE|SORENTO|NIVA|НИВА|RAV ?4|\bX[1-7]\b|SONG|TIGGO|HAVAL|JOLION|DUSTER|PATRIOT/],
  ['van', /STAREX|STARIA|SPRINTER|GAZEL|ГАЗЕЛ|TRANSIT|CARNIVAL|HIACE|VIANO|\bVITO\b|MULTIVAN|ORLANDO|MINIVAN/], ['hatch', /AVEO|KALOS|GOLF|POLO|FABIA|BOLT|YARIS|SWIFT|DOLPHIN|HATCH/],
  ['sedan', /VAZ|ВАЗ|LADA|ЛАДА|VOLGA|ВОЛГА|MOSKVICH|МОСКВИЧ|\bGAZ\b|PRIORA|MERCEDES|\bBMW\b|AUDI/],
];
function carPic(c) {
  const m = String(c.model || c.tex_model || '').toUpperCase(), v = c.vehicle, by = (CAR_PICS.find(([, re]) => re.test(m)) || [])[0];
  if (v === 'boshqa') {
    if (SUBS.some(x => x.id === c.sub)) return c.sub;
    if (/MTZ|МТЗ|BELARUS|БЕЛАРУС|TRAKTOR|ТРАКТОР|KOMBAYN|КОМБАЙН|\bTTZ\b|ТТЗ|CLAAS|KEYS|CASE/.test(m)) return 'tractor';
    if (/SKUTER|СКУТЕР|SCOOTER|MOPED|МОПЕД|ROLLER|РОЛЛЕР|\bDIO\b|\bLEAD\b|\bVINO\b|\bJOG\b|VESPA/.test(m)) return 'scooter';
    if (/MOTOT?SIKL|МОТОЦИКЛ|YAMAHA|SUZUKI|HONDA|KAWASAKI|BAJAJ|LIFAN|\bYBR\b|\bCBR?\b|URAL|УРАЛ|ИЖ|JAWA/.test(m)) return 'moto';
    return /[A-Z]{3}$/.test(cleanPlateText(c.plate || c.tex_plate)) ? 'scooter' : 'tractor';
  }
  if (v === 'yuk') return by === 'labo' || by === 'van' ? by : 'truck';
  if (v === 'avtobus') return by === 'damas' || by === 'van' ? by : 'bus';
  return by || 'sedan';
}
const carImg = (c, eager) => `<img class="car-img" src="img/cars/${typeof c === 'string' ? c : carPic(c)}.webp" width="640" height="384" alt=""${eager ? '' : ' loading="lazy"'} decoding="async">`;
const vehClass = (v) => (PRICES[v] ? v : 'yengil');
const vehIcon = (v, sub) => ({ yuk: I.truck, avtobus: I.bus, boshqa: I[sub] || I.moto }[v] || I.car);

// "1 yil cheklovsiz" → "1 yil · Cheklovsiz"
function fmtTerm(duration) {
  const d = String(duration || '').trim();
  const m = d.match(/^(.*?)\s+(cheklovli|cheklovsiz)$/i);
  return m ? `${m[1]} · ${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : d;
}

function fmtDay(ts) {
  return ts ? new Date(+ts).toLocaleDateString('ru-RU') : '';
}

// Muddat tugashiga necha kun qoldi (tugagan bo'lsa 0)
function daysLeft(ts) {
  if (!ts) return 0;
  return Math.max(0, Math.ceil((+ts - Date.now()) / 86400000));
}

// Polis amal qilish muddati — backenddagi qoida bilan bir xil: admin kiritgan
// sana, bo'lmasa yakunlangan vaqt + muddat (1 yil / 6 oy / 20 kun).
function policyDays(duration) {
  const d = String(duration || '');
  return d.startsWith('6 oy') ? 182 : d.startsWith('20 kun') ? 20 : 365;
}
// Shu mashinaga keyinroq yuborilgan (rad etilmagan) ariza bor-yo'qligi
function newerApp(a, list) {
  const plate = parsePlateInput(a.tex_plate);
  return !!plate && list.some(x => x !== a && x.status !== 'rejected' && parsePlateInput(x.tex_plate) === plate && (+x.createdAt || 0) > (+a.createdAt || 0));
}
// Hujjatsiz yangilash mumkin bo'lgan polislar: raqami yozilgan, har bir mashinaning oxirgisi, tugashi yaqini birinchi
function savedPolicies(list) {
  return list.filter(a => ['policy_ready', 'completed'].includes(a.status) && parsePlateInput(a.tex_plate) && parsePolicyInput(a.policy_number)
      && !(REGIONS.find(x => x.name === regionFromPlate(a.tex_plate)) || {}).closed
      && !newerApp(a, list))
    .sort((a, b) => policyExpiry(a) - policyExpiry(b));
}
function policyExpiry(a) {
  if (!a) return 0;
  if (a.policy_expires_at) return +a.policy_expires_at;
  if (a.policy_end_date) return +a.policy_end_date;
  if (a.status !== 'policy_ready' && a.status !== 'completed') return 0;
  const start = a.completed_at || a.completedAt || a.policy_uploaded_at;
  return start ? +start + policyDays(a.duration) * 86400000 : 0;
}

function plainText(s) {
  return String(s == null ? '' : s)
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// Toast
function toast(msg, type = '') {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const ic = type === 'success' ? I.checkCircle : type === 'error' ? I.x : I.bell;
  el.innerHTML = `${ic}<span>${msg}</span>`;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(-10px)'; setTimeout(() => el.remove(), 300); }, 3400);
}

// HTML escape
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Status badge HTML
function statusBadge(status) {
  const c = STATUS_COLOR[status] || STATUS_COLOR.pending;
  const label = STATUS_LABEL[status] || status;
  return `<span class="badge" style="background:${c.bg};color:${c.fg}"><span class="badge-dot" style="background:${c.fg}"></span>${esc(label)}</span>`;
}

// Bosh harf (avatar)
function initials(name, phone) {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }
  return phone ? phone.slice(-2) : '?';
}

// Telefon formatlash +998 XX XXX XX XX
function fmtPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  if (d.length >= 12) return `+${d.slice(0,3)} ${d.slice(3,5)} ${d.slice(5,8)} ${d.slice(8,10)} ${d.slice(10,12)}`;
  return p;
}

// Loading button holati
function setLoading(btn, loading, text) {
  if (!btn) return;
  if (loading) {
    btn._txt = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span>${text ? ' ' + text : ''}`;
  } else {
    btn.disabled = false;
    if (btn._txt) btn.innerHTML = btn._txt;
  }
}

// Faylni rasm preview qilish
function readImagePreview(file, cb) {
  const r = new FileReader();
  r.onload = e => cb(e.target.result);
  r.readAsDataURL(file);
}

// VAPID ochiq kalitini (base64url) Uint8Array ga aylantirish (Web Push obuna uchun)
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// dataURL -> Blob (rasm yuborish uchun)
function dataURLtoBlob(dataURL) {
  const parts = dataURL.split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
  const bstr = atob(parts[1]);
  let n = bstr.length;
  const u8 = new Uint8Array(n);
  while (n--) u8[n] = bstr.charCodeAt(n);
  return new Blob([u8], { type: mime });
}

// Element hali sahifada bo'lsa uning ichini almashtiradi. Server javobi kelguncha
// foydalanuvchi boshqa sahifaga o'tib ketgan bo'lsa element yo'q — xato bermaydi.
function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
  return !!el;
}

// Modal oynasi
function showModal(html) {
  let m = document.getElementById('modal-root');
  if (!m) {
    m = document.createElement('div');
    m.id = 'modal-root';
    document.body.appendChild(m);
  }
  m.innerHTML = `<div class="modal-overlay" onclick="if(event.target===this)closeModal()">
    <div class="modal-box">${html}</div>
  </div>`;
  m.classList.add('show');
}
function closeModal() {
  const m = document.getElementById('modal-root');
  if (m) { m.classList.remove('show'); m.innerHTML = ''; }
}

// Telegram rasmiy logosi (oq qog'oz samolyot, ko'k doirada ishlatish uchun)
function telegramLogoSVG() {
  return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M43.95 6.27L3.78 21.77c-1.65.64-1.64 3 .02 3.62l9.9 3.7 3.83 12.3c.43 1.4 2.18 1.85 3.23.82l5.5-5.4 9.86 7.26c1.13.83 2.74.22 3.02-1.15l6.55-32.4c.33-1.62-1.27-2.97-2.78-2.27z" fill="white"/>
    <path d="M19.53 33.4l-.6 7.6c.86 0 1.24-.37 1.69-.81l4.06-3.92-5.15-2.87z" fill="#B5D9F0"/>
    <path d="M20.1 35.6l13.5-11.85c.45-.4-.1-.6-.7-.24L16.2 33.05l-.07.04 1.55 4.97c.18.5.06 1.96.06 1.96l.7-7.4c.05-.5 1.66 3.0 1.66 3.0z" fill="#DCEBF7"/>
  </svg>`;
}

// SMS / xabar logosi (oq, rangli doirada ishlatish uchun)
function smsLogoSVG() {
  return `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 12h28a3 3 0 013 3v15a3 3 0 01-3 3H20l-8 7v-7h-2a3 3 0 01-3-3V15a3 3 0 013-3z" fill="white"/>
    <circle cx="18" cy="22.5" r="2" fill="#229ED9"/>
    <circle cx="24" cy="22.5" r="2" fill="#229ED9"/>
    <circle cx="30" cy="22.5" r="2" fill="#229ED9"/>
  </svg>`;
}

// Rasmni siqish (telefon qotmasligi va OCR tez bo'lishi uchun)
// maxDim px gacha kichraytiradi, JPEG sifatda qaytaradi (~100-300KB)
function compressImage(file, maxDim, quality, cb) {
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      try {
        // Katta rasm bosqichma-bosqich (har safar ko'pi bilan 2 barobar) kichraytiriladi — mayda harflar buzilmaydi
        const draw = (src, cw, ch) => {
          const c = document.createElement('canvas');
          c.width = cw; c.height = ch;
          const g = c.getContext('2d');
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(src, 0, 0, cw, ch);
          return c;
        };
        let src = img, cw = img.width, ch = img.height;
        while (cw > w * 2) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); src = draw(src, cw, ch); }
        const canvas = draw(src, w, h);
        cb(canvas.toDataURL('image/jpeg', quality || 0.7));
      } catch (err) { cb(e.target.result); }
    };
    img.onerror = () => cb(e.target.result);
    img.src = e.target.result;
  };
  reader.onerror = () => cb('');
  reader.readAsDataURL(file);
}

// To'lov tizimining o'z logosi
function payLogo(k) {
  return `<img src="img/pay/${k}.webp" alt="${PAY_NAMES[k]}" width="${PAY_SIZE[k][0]}" height="${PAY_SIZE[k][1]}">`;
}
// "Nima bilan to'lanadi": ariza yuborishdan oldin ko'rinadigan qator
function payBrands() {
  return `<div class="pay-brands"><div>${Object.keys(PAY_NAMES).map(payLogo).join('')}</div>
    <small>${tt('Paynet ilovasida 2,2% gacha keshbek')}</small></div>`;
}
