// Virtual Android telefonda sinov: adb va WebView'ning tekshiruv ulanishi orqali. node telefon.mjs <rasm papkasi> [ariza|tolov|qisqa|qulash|hisob|dokon]
import { execFileSync, spawn } from 'child_process'; import fs from 'fs';
const [,, OUT, TUR = 'ariza'] = process.argv, PKG = 'uz.osugurta.app.sinov', OYNA = `${PKG}/uz.osugurta.app.AsosiyOyna`;
fs.mkdirSync(OUT, { recursive: true });
const adb = (...a) => { try { return execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }); } catch (e) { return String(e.stdout || '') + String(e.stderr || ''); } };
const sh = (c) => adb('shell', c), uxla = (ms) => new Promise((r) => setTimeout(r, ms));
let yomon = 0, yaxshi = 0; const ok = (n, c, x) => { c ? yaxshi++ : yomon++; console.log(c ? 'OK   ' : 'XATO ', n, c ? '' : '→ ' + String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 3000)); if (!c) console.log('     hodisalar:', sh('date +%T').trim(), sh('logcat -b events -d').split('\n').filter((l) => /wm_(set_resumed|on_paused|on_stop|finish|create_task|restart|task_to_front|task_moved)|am_(crash|anr|kill|proc_died|focused)|input_focus/.test(l)).slice(-25).join('\n     ')); };
const rasm = async (n, ms = 700) => { await uxla(ms); fs.writeFileSync(`${OUT}/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 })); };
const boshqar = (q) => fetch('http://127.0.0.1:3001/__boshqar?' + q).then((r) => r.json());
const kut = async (f, ms = 15000, qadam = 400) => { const t = Date.now(); for (;;) { let x; try { x = await f(); } catch (e) { x = null; } if (x) return x; if (Date.now() - t > ms) return null; await uxla(qadam); } };
const tepada = () => (sh('dumpsys activity activities').match(/(?:topResumedActivity|ResumedActivity|mResumedActivity)[=:].*/) || [''])[0];
const jurnal = () => sh('logcat -d -s ActivityTaskManager:I ActivityManager:I').split('\n').filter((l) => /START u/.test(l));
const ekran = () => { sh('uiautomator dump /sdcard/o.xml'); return sh('cat /sdcard/o.xml'); };
const bos = (re) => { const x = ekran(); for (const m of x.matchAll(/<node [^>]*>/g)) { const t = (m[0].match(/ text="([^"]*)"/) || [])[1] || '', d = (m[0].match(/content-desc="([^"]*)"/) || [])[1] || '', i = (m[0].match(/resource-id="([^"]*)"/) || [])[1] || '', b = m[0].match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (b && (re.test(t) || re.test(d) || re.test(i))) { sh(`input tap ${(+b[1] + +b[3]) >> 1} ${(+b[2] + +b[4]) >> 1}`); return t || d || i; } } return ''; };

// WebView ichida kod bajarish
let ws, n = 0, javob = new Map();
const ula = async () => {
  try { ws && ws.close(); } catch (e) {}
  return kut(async () => {
    const pid = sh(`pidof ${PKG}`).trim().split(/\s+/)[0]; if (!pid) return null;
    adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${pid}`);
    const l = await (await fetch('http://127.0.0.1:9222/json')).json(), p = l.filter((x) => x.type === 'page' && /localhost:8000/.test(x.url)).pop(); if (!p) return null;
    ws = new WebSocket(p.webSocketDebuggerUrl.replace(/ws:\/\/[^/]*/, 'ws://127.0.0.1:9222')); javob = new Map();
    await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; setTimeout(x, 4000); });
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && javob.has(d.id)) { javob.get(d.id)(d); javob.delete(d.id); } };
    return true;
  }, 30000, 800);
};
const cdp = (method, params = {}) => new Promise((r) => { const id = ++n; javob.set(id, r); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => r({ vaqt: 1 }), 20000); });
const js = async (e, bosildi = false) => { const r = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: bosildi }); return r.result && r.result.result ? r.result.result.value : r; };
const bosildi = (sel) => js(`(()=>{const e=${sel.startsWith('!') ? sel.slice(1) : `document.querySelector(${JSON.stringify(sel)})`}; if(!e) return 'yoq'; e.click(); return 'ok'})()`, true);
const bor = (e, ms) => kut(() => js(`!!(${e})`).then((x) => x === true), ms);
const och = () => sh(`am start -W -n ${OYNA}`), orqaga = async () => { sh('input keyevent 4'); await uxla(900); };
const hash = () => js('location.hash');

sh('settings put global window_animation_scale 0; settings put global transition_animation_scale 0; settings put global animator_duration_scale 0; settings put secure show_ime_with_hard_keyboard 1');
adb('reverse', 'tcp:8000', 'tcp:8000'); adb('reverse', 'tcp:3001', 'tcp:3001');
console.log('Android', sh('getprop ro.build.version.release').trim(), 'API', sh('getprop ro.build.version.sdk').trim(), (sh('dumpsys webviewupdate').match(/Current WebView package.*/) || [''])[0]);
sh('logcat -c');
// Sinov yarim yo'lda to'xtasa, sababi jurnalda qolsin
process.on('uncaughtException', (e) => { console.log('XATO  sinov to\'xtadi →', e && e.message, '\n', sh('logcat -d -b crash').slice(-3000), '\n', sh('logcat -d').split('\n').filter((l) => /osugurta|ActivityTaskManager|am_kill|lowmemory|FATAL/.test(l)).slice(-60).join('\n')); process.exit(0); });

const tamom = () => { const q = sh('logcat -d -b crash').split('\n').filter((l) => l.includes(PKG)); ok('ilova biror marta ham qulamadi', !q.length, q.slice(0, 8).join('\n')); console.log(`NATIJA ${yaxshi} OK, ${yomon} XATO`); process.exit(0); };
// Xotira yetmay brauzer qismi o'chirilsa (SIGKILL) yoki o'zi qulasa: sahifa o'sha joyidan qayta ochilishi kerak
if (TUR === 'qulash') {
  adb('root'); await uxla(4000); adb('wait-for-device'); adb('reverse', 'tcp:8000', 'tcp:8000'); adb('reverse', 'tcp:3001', 'tcp:3001');
  och(); await ula(); await bor("document.querySelector('.land')");
  for (let i = 0; i < 6; i++) {
    const yol = ['/accident', '/places', '/moto'][i % 3]; await js(`App.go('${yol}')`); await uxla(1500); await js('window.__eski=1'); sh('logcat -c');
    const pid = sh('ps -A -o PID,NAME').split('\n').filter((l) => /sandboxed_process/.test(l)).map((l) => l.trim().split(/\s+/)[0]), t = Date.now();
    if (i % 2) cdp('Page.crash'); else sh(`kill -9 ${pid.join(' ')}`);
    await uxla(1200); const x = await kut(async () => await ula() && await js('!window.__eski&&!!document.querySelector(".app-view")&&location.hash') === '#' + yol, 60000, 500);
    ok(`${i + 1}. ${i % 2 ? 'qulash' : "xotira uchun o'chirish"}: ${Math.round((Date.now() - t) / 1000)} s da tiklandi`, x, [pid.join(','), tepada(), sh('logcat -d -t 400').split('\n').filter((l) => /chromium|AwBrowser|osugurta|DEBUG|crash_dump|Zygote/i.test(l)).slice(-25).join('\n')].join(' | ')); await rasm(`q${i + 1}`, 900);
  }
  tamom();
}
const kirgan = () => js("localStorage.setItem('oson_client_token','sinovtoken');localStorage.setItem('oson_client_user',JSON.stringify({phone:'+998900000000',name:'Sinov Mijoz',full_name:'Sinov Mijoz'}))");
// Kod bilan kirish va hisobni o'chirish: alohida sahifadan (ustki oyna) boshlanadi, Profil tugmasi ham bosiladi
if (TUR === 'hisob') {
  och(); await ula(); await bor("document.querySelector('.land')"); await uxla(2500);
  await js("void window.open('hisobni-ochirish.html','_blank')", true); await uxla(3000); await rasm('50-ochirish-sahifasi'); ok("o'chirish sahifasi ilova ichida ochildi", await kut(() => /Qanday o.{1,6}chiriladi/.test(ekran())), ekran().slice(0, 300));
  let t = ''; for (let i = 0; i < 4 && !t; i++) { t = bos(/^Kirish va hisobni o.chirish$/); if (!t) { sh('input swipe 540 1700 540 900 300'); await uxla(900); } } ok('sahifadagi tugma bosildi', !!t, ekran().slice(0, 2000)); await uxla(1500);
  ok("tugma ilovaning kirish oynasini ochdi", await bor("document.querySelector('.link-btn') && /login/.test(location.hash)", 8000), await js('location.hash+"|"+document.body.innerText.slice(0,200)')); await rasm('51-kirish');
  await bosildi('.link-btn'); await bor("document.getElementById('phoneInp')"); await uxla(1200); await js("document.getElementById('phoneInp').focus()"); sh('input text 900000000'); await uxla(900); await rasm('52-raqam'); ok('raqam yozildi', await js("document.getElementById('phoneInp').value.replace(/\\D/g,'')") === '900000000', await js("document.getElementById('phoneInp').value"));
  await bosildi('#sendBtn'); await bor("document.querySelector('.otp-cell')"); await uxla(1200); await js("document.querySelector('.otp-cell').focus()"); sh('input text 000000'); ok('kod bilan kirdi', await bor('App.isAuthed()', 12000), await js('document.body.innerText.slice(0,300)'));
  ok("kirgach o'chirish oynasi o'zi ochildi", await bor("document.getElementById('delBtn')", 10000), await js('location.hash+"|"+document.body.innerText.slice(0,300)')); await rasm('53-ochirish-oynasi', 1200);
  await orqaga(); ok("orqaga: oyna yopildi, hisob joyida", await js("!document.querySelector('#modal-root.show') && App.isAuthed()") === true && !(await boshqar('')).ochgan, await js('location.hash'));
  await js("App.go('/profile')"); await bor("document.querySelector('.ps-item')"); await js("document.querySelector('.app-view .link-btn').scrollIntoView({block:'center'})"); await rasm('54-profil', 900); await bosildi('.app-view .link-btn'); ok("Profil tugmasi oynani ochdi", await bor("document.getElementById('delBtn')", 8000));
  await bosildi('#delBtn'); ok("hisob o'chdi: server so'rovni oldi, ilova chiqdi", await bor("!App.isAuthed() && !localStorage.getItem('oson_client_token') && document.querySelector('.land')", 10000) && (await boshqar('')).ochgan, await js('location.hash')); await rasm('55-ochdi', 600);
  sh(`am force-stop ${PKG}`); await uxla(800); och(); await ula(); ok('qayta ochilganda ham chiqqan holda', await bor("document.querySelector('.land') && !App.isAuthed()"), await hash()); tamom();
}
// Do'kon uchun rasmlar: aksiya, to'lov belgilari va narxsiz bo'limlar, toza holat qatori bilan
if (TUR === 'dokon') {
  await boshqar('dokon=1'); sh('settings put global sysui_demo_allowed 1'); const demo = (x) => sh(`am broadcast -a com.android.systemui.demo -e command ${x}`);
  demo('enter'); demo('clock -e hhmm 0930'); demo('battery -e level 100 -e plugged false'); demo('network -e wifi show -e level 4 -e fully true'); demo('network -e mobile hide'); demo('notifications -e visible false');
  och(); await ula(); await bor("document.querySelector('.land')"); await uxla(2500);
  for (const til of ['uz', 'ru']) { await js(`App.setLang('${til}')`); await js("App.viewLanding()"); await rasm(`${til}-1-bosh`, 2500); }
  await kirgan(); await uxla(8000); sh(`am force-stop ${PKG}`); await uxla(600); och(); await ula(); await bor("App.isAuthed()&&document.querySelector('.gzs')"); await uxla(2500);
  for (const til of ['uz', 'ru']) {
    await js(`App.setLang('${til}')`);
    for (const [nom, yol, sel] of [['3-asosiy', '/dashboard', '.gzs'], ['4-polis', '/status/1042', 'a[download]'], ['5-xizmatlar', '/services', '#svcBox .rows'], ['7-mashina', '/cars/40A123BC', '.rows'], ['8-arizalar', '/apps', '.app-view']]) { await js(`App.go('${yol}')`); ok(`${til} ${nom}`, await bor(`document.querySelector('${sel}')`)); await js('scrollTo(0,0)'); await rasm(`${til}-${nom}`, 1800); const h1 = fs.statSync(`${OUT}/${til}-${nom}.png`).size; await rasm(`${til}-${nom}`, 2500); console.log('     hajmi', h1, fs.statSync(`${OUT}/${til}-${nom}.png`).size); }
    await js("App.go('/dashboard')"); await uxla(600); await js("App.begin('new')"); ok(`${til} hujjat`, await bor("document.querySelector('.uz-act-btn.cam')")); await js('scrollTo(0,0)'); await rasm(`${til}-2-hujjat`, 1800);
  }
  demo('exit'); tamom();
}
if (TUR !== 'tolov') {
// 0. Internetsiz birinchi ochilish
await boshqar('ochiq=0'); och(); await uxla(5000); const x0 = ekran(); await rasm('01-internet-yoq');
if (/eskirgan|Устарел/.test(x0)) { ok('eski WebView: yangilash oynasi chiqdi', true); tamom(); }
ok("internetsiz: «Internet yo'q» oynasi", /Internet yo.{1,6}q|Нет интернета/.test(x0), x0.slice(0, 500));
await boshqar('ochiq=1'); ok('«Qayta urinish» bosildi', !!bos(/Qayta urinish|Повторить/)); ok('sayt ochildi', await ula() && await bor("typeof App!=='undefined' && document.querySelector('.land')", 20000), tepada());

// 1. Mehmon
await rasm('02-mehmon', 1500); await rasm('02a-mehmon', 3000); ok("qayta ulangach sahifa ekranda ko'rindi (bo'sh yoki xato sahifa emas)", fs.statSync(`${OUT}/02a-mehmon.png`).size > 110000, fs.statSync(`${OUT}/02a-mehmon.png`).size);
ok("sahifa to'g'ri tayyorlandi", await js("navigator.standalone===true && !window.Telegram && /OsonSugurtamIlova/.test(navigator.userAgent) && typeof __osonOrqaga==='function' && !App.canInstall()"), await js("[navigator.standalone,!!window.Telegram,navigator.userAgent,typeof __osonOrqaga].join('|')"));
ok("eni sig'adi", await js('document.documentElement.scrollWidth<=innerWidth'), await js('document.documentElement.scrollWidth+"/"+innerWidth'));
if (TUR === 'qisqa') { await js("App.go('/login')"); await rasm('03-kirish', 1500); await orqaga(); ok('orqaga: kirishdan bosh sahifaga', await hash() === '#/', await hash()); await orqaga(); await uxla(800); ok('orqaga: ilova yopildi', !tepada().includes(PKG), tepada()); tamom(); }
await js("App.setLang('ru')"); await rasm('02b-mehmon-rus', 900); await js("App.setLang('uz')");

// 2. Telegram orqali kirish: kutish paytida Android ilovani xotiradan chiqarib yuborsa ham davom etadi
await js("App.begin('new')"); await bor("document.querySelector('#tgLoginBtn:not(.disabled)')"); await rasm('03-kirish', 900);
sh('logcat -c'); await bosildi('#tgLoginBtn'); await uxla(2500);
ok('Telegram havolasi tashqarida ochildi', jurnal().some((l) => /t\.me|tg:/.test(l)), jurnal().join('\n')); await rasm('04-telegramga-otdi');
const k1 = await boshqar('');
sh('input keyevent 3'); await uxla(1500); sh(`am kill ${PKG}`); await uxla(1500); ok('ilova xotiradan chiqdi', !sh(`pidof ${PKG}`).trim(), sh(`pidof ${PKG}`));
await boshqar('tasdiq=1'); och(); await ula(); ok('qaytganda o\'zi kirdi', await bor("App.isAuthed()", 20000), await js('location.hash+document.body.innerText.slice(0,200)'));
ok("bosgan «Yangi polis» arizasi ochildi", await kut(async () => (await hash()) === '#/new/tex', 8000), await hash()); await rasm('05-yangi-polis', 1500);

// 3. Kamera
await bosildi("!document.querySelector('.uz-act-btn.cam')"); await uxla(2500); await rasm('06-kamera-ruxsat');
const r1 = bos(/While using the app|permission_allow_foreground_only_button|^Allow$|permission_allow_button/); ok("kamera ruxsati so'raldi", !!r1, ekran().slice(0, 300));
ok('kamera ochildi', await bor("document.querySelector('.cam-video') && document.querySelector('.cam-video').videoWidth>0", 20000), await js("(document.querySelector('.cam-video')||{}).videoWidth+'|'+document.body.innerText.slice(0,200)")); console.log('     kamera kadri:', await js("(v=>v?v.videoWidth+'x'+v.videoHeight:'')(document.querySelector('.cam-video'))")); await rasm('07-kamera', 1500);
await orqaga(); ok('orqaga: kamera yopildi, ariza joyida', await js("!document.querySelector('.cam-overlay')") === true && await hash() === '#/new/tex', await hash());
await bosildi('.uz-act-btn.cam'); await bor("document.querySelector('.cam-video') && document.querySelector('.cam-video').videoWidth>0"); await uxla(1500); await bosildi('.cam-shot');
ok('surat olindi va arizaga qo\'yildi', await bor("document.querySelector('#texA .shot-pic img') && document.querySelector('#texA .shot-pic img').naturalWidth>300", 20000), await js("document.getElementById('texA').innerText")); console.log('     surat:', await js("(i=>i?i.naturalWidth+'x'+i.naturalHeight:'')(document.querySelector('#texA .shot-pic img'))")); await rasm('08-surat-olindi');

// 4. Galereya
fs.writeFileSync('/tmp/hujjat.png', fs.readFileSync(`${OUT}/08-surat-olindi.png`)); adb('push', '/tmp/hujjat.png', '/sdcard/Pictures/hujjat.png'); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/hujjat.png; content call --uri content://media --method scan_volume --arg external_primary'); await uxla(2000);
await js("document.getElementById('texB').scrollIntoView({block:'center'})"); await bosildi('#texB .uz-act-btn.gal'); await uxla(3500); await rasm('09-galereya'); ok('galereya ochildi', !tepada().includes(PKG), tepada());
let tanlandi = bos(/^Photo taken|icon_thumbnail|hujjat/); if (!tanlandi) { await uxla(2500); tanlandi = bos(/^Photo taken|^Screenshot|icon_thumbnail|hujjat|media_item|thumbnail/i); } await uxla(1500); if (!tepada().includes(PKG)) bos(/^(Add|Done|Select|Open)\b/); 
ok('galereyadan rasm qo\'yildi', await bor("document.querySelector('#texB .shot-pic img') && document.querySelector('#texB .shot-pic img').naturalWidth>200", 12000), tanlandi + ' ' + tepada() + ekran().slice(0, 1500)); await rasm('10-galereyadan');
if (!tepada().includes(PKG)) { await orqaga(); await orqaga(); }

// 5. Maxfiylik sahifasi ariza ustida ochiladi, ariza yo'qolmaydi
await bosildi('.doc-note a'); await uxla(2500); await rasm('11-maxfiylik'); ok('maxfiylik sahifasi ochildi', /Maxfiylik/.test(ekran()), tepada()); await orqaga(); ok("orqaga: ariza va rasm joyida", await js("location.hash==='#/new/tex' && !!document.querySelector('#texA .shot-pic img')"), await hash());

// 6. Klaviatura
await kut(() => js('!App._reading'), 8000); await uxla(1200);
await js("document.getElementById('t_plate').scrollIntoView({block:'center'})"); const q = await js("(r=>[r.left+r.width/2,r.top+r.height/2,devicePixelRatio])(document.getElementById('t_plate').getBoundingClientRect())"); const tepaPx = +((sh('dumpsys window displays').match(/statusBars.*?frame=\[0,0\]\[\d+,(\d+)\]/) || [])[1] || 66);
const balandlik0 = await js('innerHeight'); sh(`input tap ${Math.round(q[0] * q[2])} ${Math.round(q[1] * q[2]) + tepaPx}`); await uxla(2500); await rasm('12-klaviatura');
ok('klaviatura maydonni yopmaydi', await js("document.activeElement.id==='t_plate' && document.activeElement.getBoundingClientRect().bottom<=innerHeight+1") === true && await js('innerHeight') < balandlik0, [await js('document.activeElement.id'), balandlik0, await js('innerHeight')]);
sh('input text 40A123BC'); await uxla(800); ok('raqam yozildi, viloyat aniqlandi', await js("/Farg/.test(document.getElementById('plateInfo').innerText)"), await js("document.getElementById('t_plate').value")); await orqaga(); await uxla(500);
ok('orqaga: avval klaviatura yopildi', await hash() === '#/new/tex', await hash());

tamom();
}

// 7. To'lov (kirgan mijoz bilan boshlanadi)
och(); ok('ilova ochildi', await ula()); await js("localStorage.setItem('oson_client_token','sinovtoken');localStorage.setItem('oson_client_user',JSON.stringify({phone:'+998900000000',name:'Sinov Mijoz',full_name:'Sinov Mijoz'}))"); await uxla(8000); sh(`am force-stop ${PKG}`); await uxla(600); och(); await ula(); ok('kirgan mijozga asosiy sahifa ochildi', await bor("App.isAuthed()&&location.hash==='#/dashboard'"), await js('location.hash'));
await js("App.go('/status/sinovtolov1')"); ok("to'lov sahifasi", await bor("document.querySelectorAll('.way').length===3")); await rasm('13-tolov', 1500);
for (const [i, nom] of ['click', 'payme', 'paynet'].entries()) { sh('logcat -c'); const s0 = (await boshqar('')).jurnal.filter((x) => /apps\/sinovtolov1/.test(x)).length; await bosildi(`!document.querySelectorAll('.way')[${i}]`); await uxla(3500); if (!i) await rasm('14-tolov-ochildi', 2500); ok(`${nom}: tashqarida ochildi`, jurnal().some((l) => /example\.com/.test(l)), jurnal().join('\n') || tepada());
  for (let m = 0; m < 3 && !tepada().includes(PKG); m++) await orqaga(); ok(`${nom}: orqaga bosilganda ariza sahifasi`, tepada().includes(PKG) && await hash() === '#/status/sinovtolov1', tepada()); const s1 = await kut(async () => (await boshqar('')).jurnal.filter((x) => /apps\/sinovtolov1/.test(x)).length > s0, 6000); ok(`${nom}: qaytganda holat qayta so'raldi`, !!s1); }

// 8. Polis
await js("App.go('/status/sinovpolis1')"); await bor("document.querySelector('a[download]')"); await rasm('15-polis-tayyor', 1500); sh('logcat -c'); await bosildi('a[download]'); await uxla(6000); await rasm('16-polis-ochildi'); ok('polis PDF ochildi', jurnal().some((l) => /application\/pdf/.test(l) || /example|sinov-polis/.test(l)), jurnal().join('\n')); ok('PDF serverdan olindi', (await boshqar('')).jurnal.some((x) => /sinov-polis/.test(x)));
for (let m = 0; m < 3 && !tepada().includes(PKG); m++) await orqaga(); ok('orqaga: polis sahifasi', tepada().includes(PKG) && await hash() === '#/status/sinovpolis1', tepada());
sh('logcat -c'); await bosildi('.pol-share'); await uxla(4000); await rasm('17-polis-yuborish'); ok('polisni yuborish oynasi', jurnal().some((l) => /CHOOSER/.test(l)), jurnal().join('\n')); for (let m = 0; m < 3 && !tepada().includes(PKG); m++) await orqaga(); if (await hash() !== '#/status/sinovpolis1') await js("App.go('/status/sinovpolis1')");
ok('nusxa olish', await js("navigator.clipboard.writeText('sinov').then(()=>1)", true) === 1);

// 9. "Orqaga" va bo'limlar
await js("App.go('/profile')"); await bor("document.querySelector('.ps-item')"); await rasm('18-profil', 900); ok("profilda «Ilovani o'rnatish» yo'q", await js("!/Ilovani o'rnatish/.test(document.body.innerText)"));
await js('App.openSupport()'); ok('yordam oynasi ochildi', await bor("document.querySelector('#modal-root.show .support-tg')")); await rasm('19-yordam', 3000); await orqaga(); ok('orqaga: oyna yopildi', await js("!document.querySelector('#modal-root.show')") && await hash() === '#/profile', await hash());
await js('App.openSupport()'); sh('logcat -c'); await bosildi('a[href^="tel:"]'); await uxla(2500); ok("qo'ng'iroq oynasi", jurnal().some((l) => /DIAL/.test(l)), jurnal().join('\n')); for (let m = 0; m < 3 && !tepada().includes(PKG); m++) await orqaga(); await js('closeModal()');
await orqaga(); ok('orqaga: profildan asosiyga', await hash() === '#/dashboard', await hash()); await rasm('20-asosiy', 1500);
await js("App.go('/services')"); await rasm('21-xizmatlar', 900); await js("App.go('/accident')"); await bor("document.getElementById('accShare')"); await rasm('22-avariya', 900);
await bosildi('#accShare'); await uxla(2500); const r2 = bos(/While using the app|permission_allow_foreground_only_button|permission_allow_button/); ok("joylashuv ruxsati so'raldi", !!r2, ekran().slice(0, 300)); ok("avariya xabari: yuborish oynasi", await kut(async () => jurnal().some((l) => /CHOOSER/.test(l)), 15000), jurnal().join('\n')); await rasm('23-avariya-yuborish'); for (let m = 0; m < 3 && !tepada().includes(PKG); m++) await orqaga();
await js("App.go('/dashboard')"); await uxla(600); await orqaga(); await uxla(800); ok('orqaga: bosh sahifada ilova yopildi', !tepada().includes(PKG), tepada()); och(); await uxla(1500); await ula(); ok('qayta ochilganda kirgan holda turibdi', await js('App.isAuthed()') === true);

// 10. Ilova butunlay yopilib ochilganda
sh(`am force-stop ${PKG}`); await uxla(800); och(); await ula(); ok('yopib ochilganda ham kirgan, asosiy sahifa', await bor("App.isAuthed() && location.hash==='#/dashboard'"), await hash());

// 11. Brauzer qismi to'xtasa
await js("App.go('/services')"); await uxla(500); cdp('Page.crash'); await uxla(6000); ok('xotira yetmay sahifa to\'xtasa, ilova ishlayveradi', tepada().includes(PKG) && await ula() && await bor("location.hash==='#/services'"), tepada()); await rasm('24-tiklandi', 900);

// 12. Ishlab turganda internet yo'qolsa: kesh ochiladi yoki o'z oynamiz
sh(`am force-stop ${PKG}`); await boshqar('ochiq=0'); och(); await uxla(6000); await rasm('25-internetsiz-ikkinchi'); const x2 = await ula() ? await js('document.body.innerText.slice(0,300)') : ''; ok("internetsiz qayta ochilganda ham sahifa ko'rinadi (keshdan)", /Asosiy|Sug.urta/.test(x2) && !/ERR_/.test(x2), x2); await boshqar('ochiq=1');

// 13. Katta yozuv va kichik ekran
sh(`am force-stop ${PKG}; settings put system font_scale 1.3; wm size 720x1280; wm density 320`); await uxla(2500); och(); await ula(); await bor("location.hash==='#/dashboard'"); await rasm('26-kichik-katta-yozuv', 2500); await js("App.viewLanding()"); await rasm('26b-kichik-mehmon', 900); ok("katta yozuvda «Kirish» tugmasi sig'adi", await js("document.querySelector('.nav .btn').getBoundingClientRect().right<=innerWidth"), await js("document.querySelector('.nav .btn').getBoundingClientRect().right+'/'+innerWidth")); await js('App.viewDashboard()'); ok("kichik ekranda eni sig'adi", await js('document.documentElement.scrollWidth<=innerWidth'), await js('document.documentElement.scrollWidth+"/"+innerWidth')); await js("App.go('/status/sinovtolov1')"); await rasm('27-kichik-tolov', 1800); ok("to'lov kichik ekranda eni sig'adi", await js('document.documentElement.scrollWidth<=innerWidth'), await js('document.documentElement.scrollWidth+"/"+innerWidth')); sh('wm size reset; wm density reset; settings put system font_scale 1.0');

tamom();
