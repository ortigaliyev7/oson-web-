/* ============================================================
   MIJOZ ILOVASI (SPA) — router + auth + dashboard
   ============================================================ */

const App = {
  root: null,
  user: null,
  draft: null,        // ariza qoralamasi
  notifCount: 0,

  async init() {
    this.root = document.getElementById('app');
    this.appSettings = {};
    // Referral havolasi (?ref=RAQAM) — do'st shu havola orqali kelsa saqlaymiz
    try {
      const params = new URLSearchParams(location.search);
      const ref = params.get('ref');
      if (ref) {
        const digits = ref.replace(/\D/g, '');
        if (digits.length >= 9) {
          const norm = digits.startsWith('998') ? '+' + digits : '+998' + digits.slice(-9);
          localStorage.setItem('oson_ref', norm);
        }
      }
      this.adVisit(params.get('fbclid'));
    } catch (e) {}
    // Saqlangan sessiya
    const u = localStorage.getItem(LS.CLIENT_USER);
    if (u) { try { this.user = JSON.parse(u); } catch {} }
    // Qoralama
    const d = localStorage.getItem(LS.DRAFT);
    if (d) { try { this.draft = JSON.parse(d); } catch {} }

    window.addEventListener('hashchange', () => this.route());
    // To'lov ilovasidan qaytgan mijoz eski holatni ko'rib turmasin
    document.addEventListener('visibilitychange', () => {
      const id = (location.hash.match(/^#\/status\/([\w-]+)$/) || [])[1];
      if (!document.hidden && id && document.querySelector('#statusBox[data-key]')) this.refreshStatus(id);
    });
    // Token yaroqsiz (401) bo'lsa — tozalab, kirish sahifasiga qaytaramiz
    window.addEventListener('oson:session-expired', () => {
      if (this._sessionEnding) return;
      if (localStorage.getItem(LS.CLIENT_TOKEN)) {
        this._sessionEnding = true;
        localStorage.removeItem(LS.CLIENT_TOKEN);
        localStorage.removeItem(LS.CLIENT_USER);
        this.user = null;
        toast('Sessiya muddati tugadi. Qaytadan kiring.', 'err');
        this.go('/login');
        setTimeout(() => { this._sessionEnding = false; }, 1500);
      }
    });
    await this.initTelegramWebApp();
    this.initTheme();
    // Botdagi tugma aniq arizani ochadi (?ariza=...)
    const one = new URLSearchParams(location.search).get('ariza');
    if (/^[A-Za-z0-9]{10,24}$/.test(one || '')) history.replaceState(null, '', `${location.pathname}#/status/${one}`);

    this.route();
    this.loadSettings();
    this.initPWA();
    if (this.isAuthed && this.isAuthed()) this.initSocket();
  },

  // === RANG — accent rang tanlovi ===
  initTheme() {
    this.applyTheme();
  },
  getAccentPref() { return localStorage.getItem('oson_accent') || 'green'; },
  applyTheme() {
    document.documentElement.setAttribute('data-accent', this.getAccentPref());
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--green-700').trim();
      if (meta && accent) meta.setAttribute('content', accent);
    } catch (e) {}
  },
  setAccent(a) {
    localStorage.setItem('oson_accent', a);
    this.applyTheme();
    this.viewProfile();
  },

  // === TELEGRAM MINI APP — botda ulangan mijozni avtomatik kirg'izish ===
  // Telegram Mini App ichida ochilganmi? (oddiy brauzerda initData bo'sh — null qaytadi)
  tg() {
    const tg = window.Telegram && window.Telegram.WebApp;
    return tg && tg.initData ? tg : null;
  },
  tgAtLeast(v) {
    try { return !!this.tg().isVersionAtLeast(v); } catch (e) { return false; }
  },

  async initTelegramWebApp() {
    try {
      const tg = this.tg();
      if (!tg) return; // oddiy brauzerda ochilgan — hech narsa qilmaymiz
      document.documentElement.classList.add('in-tg');
      tg.ready();
      tg.expand();
      this.setupTelegramChrome(tg);

      // Telegram'da bir nechta akkaunt bo'lsa, Mini App xotirasi ularga umumiy bo'lishi mumkin:
      // saqlangan sessiya boshqa Telegram akkauntga tegishli bo'lsa — tozalab, qayta kiramiz
      const tgUser = tg.initDataUnsafe && tg.initDataUnsafe.user;
      if (this.isAuthed() && tgUser && this.user && this.user.telegram_id
          && String(this.user.telegram_id) !== String(tgUser.id)) {
        localStorage.removeItem(LS.CLIENT_TOKEN);
        localStorage.removeItem(LS.CLIENT_USER);
        this.user = null;
        this.clearDraft();
      }
      if (this.isAuthed()) return; // allaqachon kirgan

      const r = await ClientAPI.telegramWebApp(tg.initData);
      if (r && r.ok && r.token) {
        this.user = r.user;
        localStorage.setItem(LS.CLIENT_TOKEN, r.token);
        localStorage.setItem(LS.CLIENT_USER, JSON.stringify(this.user));
      }
      // need_link — raqam hali ulanmagan: kirish ekranida "Raqamni ulash" tugmasi chiqadi
    } catch (e) { /* avtomatik kirish ixtiyoriy — muvaffaqiyatsiz bo'lsa oddiy login ekrani ko'rinadi */ }
  },

  // Telegram'ning o'z elementlari: sarlavha rangi, "Orqaga" tugmasi, havolalar
  setupTelegramChrome(tg) {
    const safe = (fn) => { try { fn(); } catch (e) {} };
    safe(() => tg.setHeaderColor('#F6FAF8'));
    safe(() => tg.setBackgroundColor('#F6FAF8'));
    safe(() => tg.setBottomBarColor && tg.setBottomBarColor('#FFFFFF'));
    // Sahifani pastga tortganda ilova yopilib/kichrayib ketmasin
    safe(() => tg.disableVerticalSwipes && tg.disableVerticalSwipes());
    if (tg.BackButton && this.tgAtLeast('6.1')) {
      document.documentElement.classList.add('tg-backbtn');   // sahifadagi "Orqaga" yashiriladi
      safe(() => tg.BackButton.onClick(() => this.tgBack()));
      this.syncTgBackButton();
    }
    // Tashqi havolalar (to'lov, polis PDF, t.me) Telegram orqali ochiladi
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented) return;
      let url; try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (!/^https?:$/.test(url.protocol)) return;                         // tel:, mailto: — o'z holicha
      if (url.origin === location.origin && !a.hasAttribute('download') && a.target !== '_blank') return; // ichki
      e.preventDefault();
      if (/^(t\.me|telegram\.me)$/i.test(url.hostname) && tg.openTelegramLink) safe(() => tg.openTelegramLink(url.href));
      else safe(() => tg.openLink(url.href));
    }, true);
  },
  // Har bir sahifa o'zgarganda: bosh sahifada "Orqaga" ko'rinmaydi, ichkarida ko'rinadi
  syncTgBackButton() {
    const tg = this.tg();
    if (!tg || !tg.BackButton) return;
    const path = (location.hash || '#/').slice(2).split('/')[0];
    const root = ['', 'dashboard', 'login'].includes(path);
    try { root ? tg.BackButton.hide() : tg.BackButton.show(); } catch (e) {}
  },
  // Telegram "Orqaga" tugmasi sahifadagi "Orqaga" bilan bir xil ishlaydi (tahrirdan qaytish va h.k.)
  tgBack() {
    const el = document.querySelector('.flow-back, .app-back');
    if (el) return el.click();
    if (history.length > 1) history.back(); else this.go('/dashboard');
  },

  // Mini App ichida raqamni ulash: ilovadan chiqib botga o'tmasdan, Telegram'ning o'z oynasi
  async tgShareContact() {
    const tg = this.tg();
    if (!tg || !tg.requestContact) return;
    tg.requestContact(async (ok) => {
      if (!ok) { toast(tt("Raqam ulanmadi. Telegram so'raganda ruxsat bering"), 'err'); return; }
      const box = document.getElementById('authBox');
      if (box) box.innerHTML = `<div class="load-block"><div class="spinner"></div></div><p class="sub" style="text-align:center">${tt('Raqamingiz ulanmoqda...')}</p>`;
      // Bot raqamni qabul qilgach, Mini App'ga avtomatik kiramiz (kod kiritish shart emas)
      for (let i = 0; i < 12; i++) {
        await new Promise(r => setTimeout(r, 1500));
        try {
          const r = await ClientAPI.telegramWebApp(tg.initData);
          if (r && r.ok && r.token) return this.finishLogin(r, { toast: tt('Raqam ulandi') });
        } catch (e) { /* keyingi urinishda */ }
      }
      toast(tt("Ulanish kechikdi. Yana bir marta bosing"), 'err');
      this.viewLogin();
    });
  },

  // === REAL VAQT (Socket.io) — status/to'lov/polis/xabar darhol yangilanadi ===
  async initSocket() {
    if (this._socket || !this.user || !this.user.phone) return;
    try {
      const io = await loadSocketIO();
      const socket = io(SOCKET, { transports: ['websocket', 'polling'] });
      this._socket = socket;
      socket.on('connect', () => socket.emit('join_client', this.user.phone, clientToken()));

      socket.on('status_updated', (d) => {
        if (d.by !== 'client') { playNotifSound(); toast(`Ariza holati yangilandi: ${STATUS_LABEL[d.status] || d.status}`, 'success'); }
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('payment_link', (d) => {
        playNotifSound();
        toast("To'lov havolasi keldi", 'success');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('price_offer', (d) => {
        playNotifSound();
        toast("Polis narxini tasdiqlang", '');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('owner_needed', (d) => {
        playNotifSound();
        toast('Mashina egasining pasporti kerak', '');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('license_needed', (d) => {
        playNotifSound();
        toast(tt('Haydovchilik guvohnomasi kerak'), '');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('tex_needed', (d) => {
        if (!d.again) { playNotifSound(); toast(tt('Texpasportning tiniq rasmi kerak'), ''); }
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('check_needed', (d) => {
        playNotifSound();
        toast(tt("Ma'lumotni tekshirib bering"), '');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('benefit_needed', (d) => {
        playNotifSound();
        toast("Polis arzonroq bo'lishi mumkin", 'success');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('robot_step', (d) => {
        if (location.hash !== `#/status/${d.app_id}`) return;
        if (document.querySelector('.live.run')) this.liveStep(d.step, d.drivers);
        else this.viewStatus(d.app_id);
      });
      socket.on('paid_check', (d) => {
        if (location.hash === `#/status/${d.app_id}`) this.refreshStatus(d.app_id);
        else if (d.state === 'unpaid') toast(tt("To'lov hali tushmadi"), '');
      });
      socket.on('policy_uploaded', (d) => {
        playNotifSound();
        toast(tt('Polisingiz tayyor'), 'success');
        if (location.hash === `#/status/${d.app_id}`) this.viewStatus(d.app_id);
        this.refreshNotifCount();
      });
      socket.on('new_message', (m) => {
        playNotifSound();
        if (this.chatAppId && location.hash === `#/chat/${this.chatAppId}`) this.loadChat();
        else toast("Operatordan yangi xabar keldi", '');
      });
    } catch (e) { /* real vaqt ixtiyoriy — ulanmasa ham ilova ishlayveradi */ }
  },
  async loadSettings() {
    try {
      const s = await ClientAPI.settings();
      this.appSettings = s || {};
      if (location.hash.includes('/new/drivers')) this.flowDrivers();
    } catch (e) { /* sozlama yuklanmasa default */ }
  },

  // === WEB PUSH: telefonga bildirishnoma obunasi ===
  // canPrompt=true bo'lsa ruxsat so'raladi (login kabi harakatdan keyin);
  // aks holda faqat ruxsat allaqachon berilgan bo'lsa obuna qilinadi.
  async setupWebPush(canPrompt) {
    try {
      if (this.tg()) return;   // Mini App'da xabarnomalar bot orqali keladi
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
      if (!this.user || !this.user.phone) return;
      if (Notification.permission === 'denied') return;
      if (Notification.permission === 'default' && !canPrompt) return;

      const r = await ClientAPI.vapidPublic().catch(() => null);
      const publicKey = r && r.publicKey;
      if (!publicKey) return;

      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
      await ClientAPI.webPushSubscribe(this.user.phone, sub);
    } catch (e) { /* push majburiy emas — sukut */ }
  },

  // === PWA: ilovani o'rnatishni taklif qilish ===
  initPWA() {
    if (this.tg()) return;   // Telegram ichida "ilovani o'rnatish" taklifi va brauzer bildirishnomasi kerak emas
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    // Ruxsat oldin berilgan bo'lsa — jim obuna (prompt'siz)
    if (this.isAuthed && this.isAuthed()) this.setupWebPush(false);
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'OSON_GO' && /^\/[\w/-]*$/.test(e.data.path)) this.go(e.data.path); });
    if (this.isInstalled()) return;
    const quiet = localStorage.getItem('oson_pwa_dismissed') === '1';

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this._deferredPrompt = e;
      if (!quiet) setTimeout(() => this.showPwaBanner('android'), 2500);
    });
    if (quiet) return;

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isSafari = /safari/i.test(navigator.userAgent) && !/crios|fxios|chrome/i.test(navigator.userAgent);
    if (isIOS && isSafari) {
      setTimeout(() => this.showPwaBanner('ios'), 3000);
    }
  },
  isInstalled() { return window.matchMedia('(display-mode: standalone)').matches || !!window.navigator.standalone; },
  canInstall() { return !this.tg() && !this.isInstalled(); },
  // Profildagi "Ilovani o'rnatish": brauzer o'zi taklif qila olsa o'sha oyna, bo'lmasa qisqa ko'rsatma
  installApp() {
    if (this._deferredPrompt) return this.installPwa();
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    showModal(`<h3 class="modal-title">${I.download} ${tt("Ilovani o'rnatish")}</h3><ol class="g-steps">${(ios
      ? ["Saytni Safari brauzerida oching", 'Pastdagi "Ulashish" tugmasini bosing', '"Bosh ekranga qo\'shish" ni tanlang']
      : ['Saytni Chrome brauzerida oching', 'Yuqoridagi uch nuqtani bosing', '"Ilovani o\'rnatish" yoki "Bosh ekranga qo\'shish" ni tanlang']).map(x => `<li>${tt(x)}</li>`).join('')}</ol>
      <div class="modal-actions"><button class="btn btn-primary btn-block" onclick="closeModal()">${tt('Tushunarli')}</button></div>`);
  },
  showPwaBanner(kind) {
    if (document.getElementById('pwaBanner')) return;
    const txt = kind === 'ios'
      ? `<b>${tt("Telefoningizga o'rnating")}</b><span>${tt("«Ulashish» tugmasi, keyin «Bosh ekranga qo'shish»")}</span>`
      : `<b>${tt("Telefoningizga o'rnating")}</b><span>${tt("Keyingi safar ekrandagi belgidan ochasiz")}</span>`;
    const btn = kind === 'ios' ? '' : `<button class="pwa-install" onclick="App.installPwa()">${tt("O'rnatish")}</button>`;
    const el = document.createElement('div');
    el.id = 'pwaBanner';
    el.className = 'pwa-banner';
    el.innerHTML = `
      <div class="pwa-ic">${logoMarkSVG()}</div>
      <div class="pwa-txt">${txt}</div>
      <div class="pwa-btns">${btn}<button class="pwa-close" onclick="App.dismissPwa()">&times;</button></div>`;
    document.body.appendChild(el);
  },
  async installPwa() {
    const p = this._deferredPrompt;
    if (!p) { this.dismissPwa(); return; }
    p.prompt();
    try { await p.userChoice; } catch {}
    this._deferredPrompt = null;
    this.dismissPwa();
  },
  dismissPwa() {
    const el = document.getElementById('pwaBanner');
    if (el) el.remove();
    localStorage.setItem('oson_pwa_dismissed', '1');
  },

  go(path) { location.hash = path; },

  // Reklama hisoblagichi: faqat Instagram/Facebook reklamasidan kelganlar sanaladi.
  // Metaning skripti yuklanmaydi va sahifa manzili yuborilmaydi (unda telefon yoki ariza
  // raqami bo'lishi mumkin): faqat voqea nomi va reklama bosilgan belgisi ketadi.
  adVisit(click) {
    if (!META_PIXEL || !/^[\w-]{10,500}$/.test(click || '')) return;
    localStorage.setItem('oson_ad', JSON.stringify({ c: click, t: Date.now() }));
    this.adEvent('PageView');
  },
  adEvent(name) {
    if (!META_PIXEL) return;
    try {
      const ad = JSON.parse(localStorage.getItem('oson_ad') || 'null');
      if (!ad) return;
      if (Date.now() - ad.t > 7 * 86400e3) return localStorage.removeItem('oson_ad');
      const img = new Image();
      img.referrerPolicy = 'origin';
      img.src = 'https://www.facebook.com/tr/?' + new URLSearchParams({
        id: META_PIXEL, ev: name, dl: 'https://osugurta.uz/', fbc: `fb.1.${ad.t}.${ad.c}`,
      });
    } catch (e) {}
  },

  saveDraft() {
    try {
      if (this.draft && this.user && this.user.phone) this.draft._ownerPhone = this.user.phone;
      localStorage.setItem(LS.DRAFT, JSON.stringify(this.draft || {}));
    } catch(e){
      // Brauzer xotirasi (~5 MB) to'lsa (ko'p haydovchi rasmi): rasmlarsiz saqlaymiz —
      // yozilgan ma'lumotlar yo'qolmaydi, rasmlar esa joriy sessiyada xotirada qoladi
      try {
        const strip = (v) => (typeof v === 'string' && v.startsWith('data:')) ? undefined : v;
        const light = JSON.parse(JSON.stringify(this.draft || {}, (k, v) => strip(v)));
        localStorage.setItem(LS.DRAFT, JSON.stringify(light));
      } catch (e2) {}
    }
    this.pingDraftServer();
  },
  saveDraftSoon() { clearTimeout(this._saveT); this._saveT = setTimeout(() => this.saveDraft(), 400); },
  clearDraft() {
    if (this.user && this.user.phone) ClientAPI.clearDraftServer(this.user.phone).catch(() => {});
    this.draft = null; localStorage.removeItem(LS.DRAFT);
  },
  // Tugallanmagan ariza haqida serverga signal (rasm/matn EMAS — faqat bosqich va vaqt,
  // "arizangiz saqlanib qoldi" eslatmasi uchun). 1 daqiqada bir martadan ortiq yubormaymiz.
  pingDraftServer() {
    if (!this.draft || !this.user || !this.user.phone) return;
    const now = Date.now();
    const step = (location.hash.match(/\/new\/(\w+)/) || [])[1] || '';
    // Qadam o'zgarsa darhol yuboramiz (voronka har bir qadamni ko'rishi uchun),
    // bir xil qadamda esa daqiqada bir martadan ko'p emas
    if (step === this._lastDraftStep && this._lastDraftPing && now - this._lastDraftPing < 60000) return;
    this._lastDraftPing = now;
    this._lastDraftStep = step;
    ClientAPI.saveDraftServer(this.user.phone, step).catch(() => {});
  },

  logout() {
    localStorage.removeItem(LS.CLIENT_TOKEN);
    localStorage.removeItem(LS.CLIENT_USER);
    localStorage.removeItem(CARS_KEY);
    this.user = this._cars = this._car = this._mine = null;
    // Qoralama TOZALANMAYDI — shu raqam bilan qaytadan kirsa, davom ettirish
    // uchun saqlanadi (boshqa raqam kirsa initSocket/verify'da tekshiriladi).
    this.go('/');
  },

  isAuthed() { return !!localStorage.getItem(LS.CLIENT_TOKEN) && !!this.user; },

  route() {
    const hash = (location.hash || '#/').slice(1);
    const [path, ...rest] = hash.split('/').filter(Boolean);

    // Login sahifasidan chiqilsa — Telegram session pollingni to'xtatish
    if (path !== 'login') this.stopSessionPoll();

    // Himoyalangan sahifalar
    const protectedViews = ['dashboard','new','apps','status','profile','notifications','chat','bonus','cars','other','signal','sticker','hisob-ochirish']; // 'ai' mehmonga ham ochiq
    if (protectedViews.includes(path) && !this.isAuthed()) {
      if (path === 'hisob-ochirish') try { sessionStorage.setItem('oson_intent', 'ochirish'); } catch (e) {} // kirgach shu oyna ochiladi
      return this.go('/login');
    }

    window.scrollTo(0, 0);
    this.syncTgBackButton();

    // Mini App ichida bosh (marketing) sahifa kerak emas — kirgan bo'lsa dashboard, aks holda kirish
    if (this.tg() && (path === undefined || path === '')) return this.go(this.isAuthed() ? '/dashboard' : '/login');

    switch (path) {
      case undefined: case '': return this.viewLanding();
      case 'login':    return this.viewLogin();
      case 'dashboard':return this.viewDashboard();
      case 'new':      return this.viewFlow(rest[0] || '');
      case 'apps':     return this.viewMyApps();
      case 'status':   return this.viewStatus(rest[0]);
      case 'chat':     return this.viewChat(rest[0]);
      case 'ai':       return this.viewAI();
      case 'notifications': return this.viewNotifications();
      case 'bonus':    return this.viewBonusClient();
      case 'aksiya':   return this.viewAksiya();
      case 'cars':     return this.viewCars(rest[0]);
      case 'accident': return this.viewAccident();
      case 'other':    return this.viewOther();
      case 'profile':  return this.viewProfile();
      case 'hisob-ochirish': this.viewProfile(); return this.askDelete(); // hisobni-ochirish.html dagi tugma
      case 'services': return this.viewServices();
      case 'places':   return this.viewPlaces();
      case 'moto':     return this.viewMoto(rest[0]);
      case 'signal':   return this.viewSignal();
      case 'sticker':  return this.viewSticker(rest[0]);
      case 's':        return this.viewScan(rest[0]);
      default:         return this.viewLanding();
    }
  },

  // ============================================================
  // BONUS (mijoz) — balans, kartaga olish, do'st taklif qilish
  // ============================================================
  refShareLink() {
    const digits = String(this.user && this.user.phone || '').replace(/\D/g, '').slice(-9);
    return `https://osugurta.uz/?ref=${digits}`;
  },
  // Kalkulyator: do'stning 1 yillik polisidan qancha bonus tushadi. Birinchi va keyingi polislarining stavkasi har xil bo'lishi mumkin
  refCalc() {
    const cfg = this._refCfg, out = document.getElementById('bcResult');
    if (!cfg || !out) return;
    const veh = document.getElementById('bcVeh').value, lim = document.getElementById('bcLim').value; // VEHICLES id; cheklovli | cheklovsiz
    const rv = veh === 'avtobus' ? 'yuk' : veh === 'boshqa' ? 'yengil' : veh; // avtobusda yuk, traktor va skuterda yengil mashina stavkasi
    const zone = 'bsh'; // faqat viloyatlar (Toshkentda ishlamaymiz)
    const price = getPrice(veh, 'Samarqand', `1 yil ${lim}`) || 0;
    // Traktor va skuter polisi arzonroq: qat'iy bonus ham shu nisbatda (serverda: services/referral.js)
    const part = veh === 'boshqa' ? price / getPrice('yengil', 'Samarqand', `1 yil ${lim}`) : 1;
    const sum = (table) => {
      const r = (table && table[`${zone}_${rv}_${lim}`]) || { mode:'percent', value:0 };
      return r.mode === 'fixed' ? Math.round((+r.value||0) * part) : Math.round(price * (+r.value||0) / 100);
    };
    const first = sum(cfg.first_rates || cfg.rates), next = sum(cfg.rates), limit = +(cfg.link_limits || {})[`${zone}_${rv}`] || 0;
    out.innerHTML = `<span>${tt("Do'stingizning 1 yillik polisidan")}</span><b>${fmtSom(first)}</b>`
      + (next !== first && limit !== 1 ? `<span>${tt('Keyingi yillik polislaridan')}: ${fmtSom(next)}</span>` : '');
  },
  async shareRef() {
    const link = this.refShareLink();
    const text = `${tt("Avto sug'urtani uydan chiqmasdan shu yerdan olsa bo'ladi:")} ${link}`;
    try {
      if (navigator.share) { await navigator.share({ title:"Oson Sug'urtam", text, url: link }); return; }
    } catch (e) { return; }
    try { await navigator.clipboard.writeText(link); toast('Havola nusxalandi', 'success'); }
    catch { prompt('Havolani nusxalang:', link); }
  },
  // ---------- BONUSNI KARTAGA OLISH ----------
  // Mijoz karta yuboradi → biz o'tkazamiz → cheki shu yerda → balans 0 bo'ladi
  payoutCard(cfg, ub) {
    const p = ub.payout, days = +cfg.payout_days || 7, date = (t) => fmtDay(+t), take = ub.take === undefined ? ub.balance : ub.take; // hozir so'rash mumkin bo'lgan summa
    const ask = (lab) => `<button class="btn btn-primary btn-block" onclick="App.payoutForm()">${I.card} ${tt(lab)}</button>`;
    this._payout = { amount: take, days };
    let html = '';
    if (p && p.status === 'open') return `
      <div class="po-card">
        <div class="po-top"><b>${tt("So'rov qabul qilindi")}</b><span>${fmtSom(p.amount)}</span></div>
        <div class="kv2"><span>${tt('Karta')}</span><b data-raw>${esc(p.brand)} •••• ${esc(p.last4)}</b></div>
        <div class="kv2"><span>${tt('Karta egasi')}</span><b data-raw>${esc(p.holder)}</b></div>
        <div class="kv2"><span>${tt("O'tkazamiz")}</span><b>${till(date(p.due_at))}</b></div>
        <p>${tt("Pul o'tkazilgach, cheki shu yerda va Telegramda chiqadi.")}</p>
        <div class="po-btns"><button class="btn btn-outline" onclick="App.payoutForm(true)">${tt("Kartani o'zgartirish")}</button><button class="btn btn-ghost" onclick="App.payoutCancel()">${tt('Bekor qilish')}</button></div>
      </div>`;
    if (p && p.status === 'paid') {
      html += `<div class="po-card paid">
        <div class="po-top"><b>${tt("Bonusingiz to'landi")}</b><span>${fmtSom(p.amount)}</span></div>
        <div class="kv2"><span>${tt('Karta')}</span><b data-raw>${esc(p.brand)} •••• ${esc(p.last4)}</b></div>
        <div class="kv2"><span>${tt("To'langan kun")}</span><b>${date(p.paid_at)}</b></div>
        ${p.receipt ? `<a class="btn btn-outline btn-block" href="${UPLOADS}/${esc(p.receipt)}" target="_blank" rel="noopener">${I.doc} ${tt("Chekni ko'rish")}</a>` : ''}
        ${p.confirmed ? `<p>${tt(p.confirmed === 'yes' ? 'Pul tushganini tasdiqladingiz.' : "Operatorga xabar berdik, tekshirib siz bilan bog'lanadi.")}</p>`
          : `<p>${tt('Pul kartangizga tushdimi?')}</p><div class="po-btns"><button class="btn btn-primary" onclick="App.payoutConfirm('${esc(p.id)}',true)">${tt('Ha, tushdi')}</button><button class="btn btn-ghost" onclick="App.payoutConfirm('${esc(p.id)}',false)">${tt("Yo'q, tushmadi")}</button></div>`}
      </div>`;
    }
    if (p && p.status === 'rejected') html += `<div class="hint-row bad">${I.warn}<span><b>${tt("Bonus so'rovi qaytarildi")}.</b> ${esc(p.reason)}</span></div>`;
    if (!(ub.balance > 0)) return html;
    if (ub.payout_locked && !(take > 0)) return html + `<div class="bxn-wait">${I.clock} ${tt("Bonusni kartaga olishgacha qolgan kun")}: ${ub.payout_available_in_days}</div>`;
    if (!(take > 0) || ub.take === undefined && ub.balance < (+cfg.payout_min || 0)) return html + `<div class="bxn-wait">${I.clock} ${tt('Kartaga olish uchun eng kam bonus')}: ${fmtSom(cfg.payout_min)}</div>`;
    return html + `<div class="po-go">${ask('Bonusni kartaga olish')}<p>${payPlan(days)}</p></div>`;
  },
  payoutForm(change) {
    const o = this._payout || {};
    showModal(`<h3 class="modal-title">${tt(change ? "Kartani o'zgartirish" : 'Bonusni kartaga olish')}</h3>
      ${change ? '' : `<p class="modal-p">${tt('Summa')}: <b>${fmtSom(o.amount)}</b></p>`}
      <form onsubmit="event.preventDefault();App.payoutSend()">
        <div class="field"><label for="poCard">${tt('Karta raqami')}</label>
          <input class="inp po-num" id="poCard" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="8600 0000 0000 0000" oninput="App.payoutType(this)"></div>
        <div class="field"><label for="poHolder">${tt('Karta egasining ism-familiyasi')}</label>
          <input class="inp" id="poHolder" autocomplete="off" maxlength="60"></div>
        <p class="err-text" id="poErr" role="alert"></p>
        <div class="hint-row info">${I.lock}<span>${tt("Faqat 16 ta raqam kerak. SMS kod, parol va kartaning muddatini so'ramaymiz, hech kimga aytmang.")}</span></div>
        <div class="modal-actions"><button type="button" class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-primary" id="poBtn">${tt('Yuborish')}</button></div>
      </form>`);
    this._poSure = '';
    setTimeout(() => { const i = document.getElementById('poCard'); if (i) i.focus(); }, 60);
  },
  payoutType(el) {
    const at = el.value.slice(0, el.selectionStart).replace(/\D/g, '').length, v = el.value.replace(/\D/g, '').slice(0, 16);
    el.value = v.replace(/(\d{4})(?=\d)/g, '$1 ');
    const pos = at + Math.floor(Math.max(0, at - 1) / 4); // kursor raqam o'rtasida turgan bo'lsa, joyida qoladi
    el.setSelectionRange(pos, pos);
  },
  async payoutSend() {
    const card = document.getElementById('poCard').value.replace(/\D/g, ''), holder = document.getElementById('poHolder').value.trim();
    const err = document.getElementById('poErr'), btn = document.getElementById('poBtn');
    err.textContent = '';
    if (card.length !== 16) { err.textContent = tt("Karta raqami 16 ta raqam bo'ladi"); return; }
    if (holder.replace(/[^\p{L}]/gu, '').length < 4) { err.textContent = tt('Karta egasining ism-familiyasini yozing'); return; }
    setLoading(btn, true, tt('Yuborilmoqda...'));
    try {
      await ClientAPI.payoutRequest(card, holder, this._poSure === card);
      closeModal();
      toast(tt("So'rov qabul qilindi"), 'success');
      this.payoutShow();
    } catch (e) {
      setLoading(btn, false);
      const check = e.data && e.data.code === 'check';
      if (check) this._poSure = card;
      err.textContent = tt(e.message) + (check ? '. ' + tt("Raqam to'g'ri bo'lsa, yana bir marta yuboring.") : '');
    }
  },
  // So'rov Bonus bo'limidan ham, arizadagi g'ildirak ostidan ham yuboriladi
  payoutShow() { const m = location.hash.match(/^#\/status\/([^/]+)/); return m ? this.viewStatus(m[1]) : this.viewBonusClient(); },
  payoutCancel() {
    showModal(`<h3 class="modal-title">${tt("So'rovni bekor qilasizmi?")}</h3><p class="modal-p">${tt('Bonusingiz joyida qoladi, keyin qayta yuborsangiz bo\'ladi.')}</p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt("Yo'q")}</button><button class="btn btn-primary" onclick="App.payoutCancelYes()">${tt('Ha, bekor qilaman')}</button></div>`);
  },
  async payoutCancelYes() {
    closeModal();
    try { await ClientAPI.payoutCancel(); toast(tt("So'rov bekor qilindi"), 'success'); } catch (e) { toast(tt(e.message), 'err'); }
    this.payoutShow();
  },
  async payoutConfirm(id, ok) {
    try { await ClientAPI.payoutConfirm(id, ok); toast(tt(ok ? 'Rahmat!' : 'Operatorga xabar berdik'), 'success'); this.payoutShow(); }
    catch (e) { toast(tt(e.message), 'err'); }
  },
  async viewBonusClient() {
    this.root.innerHTML = this.topbar('Bonus', '/dashboard') + `<div class="app-shell"><div class="wrap app-main app-view">${this.loadingBlock ? this.loadingBlock() : ''}</div></div>`;
    try {
      const phone = this.user.phone;
      const [cfg, ub] = await Promise.all([
        ClientAPI.refConfig(), ClientAPI.refUser(phone),
      ]);
      this._refCfg = cfg;
      const link = this.refShareLink();
      const contact = cfg.payout_contact || this.appSettings.contact_admin_tg_url || '';
      const txHtml = (ub.transactions||[]).length ? ub.transactions.map(t => `
        <div class="bx-tx">
          <div><b>${tt(t.type==='earned'?"Bonus qo'shildi":t.type==='paid'?"To'lab berildi":t.type==='discount'?'Chegirma':'Boshqa')}</b>
            <span>${fmtDate(t.createdAt)}</span>
            ${t.note ? `<span class="bx-tx-note">${esc(plainText(t.note))}</span>` : ''}
            ${t.receipt ? `<a class="bx-tx-note" href="${UPLOADS}/${esc(t.receipt)}" target="_blank" rel="noopener">${tt("Chekni ko'rish")}</a>` : ''}</div>
          <div class="bx-amt ${t.amount<0?'neg':''}">${t.amount>0?'+':''}${fmtSom(Math.abs(t.amount))}</div>
        </div>`).join('') : `<p class="muted-text" style="text-align:center;padding:16px">${tt('Hali bonus yozilmagan')}</p>`;

      const body = `
        <div class="bxn-card">
          <div>
            <div class="bxn-lab">${tt('Bonusingiz')}</div>
            <div class="bxn-bal">${fmtSom(ub.balance)}</div>
          </div>
          <div class="bxn-foot">
            <div class="bxn-n"><span>${tt("Taklif qilgan do'stlaringiz")}</span><b>${+ub.referral_count || 0}</b></div>
            <div class="bxn-earned"><span>${tt('Shu paytgacha')}</span><b>${fmtSom(ub.total_earned)}</b></div>
          </div>
        </div>

        ${cfg.payout_card ? this.payoutCard(cfg, ub) : ub.balance > 0 ? (ub.payout_locked
          ? `<div class="bxn-wait">${tt('Bonusni olishgacha qolgan kun')}: ${ub.payout_available_in_days}</div>`
          : (contact ? `<a href="${esc(contact)}" target="_blank" class="btn btn-primary" style="width:100%;margin-bottom:14px">${tt('Bonusni olish uchun yozing')}</a>` : '')
        ) : ''}

        ${cfg.enabled ? `
        <div class="bx-card bx-earn">
          <h3>${tt("Do'st taklif qilish")}</h3>
          <p>${tt("Pastdagi havolani do'stingizga yuboring. U shu havoladan kirib 1 yillik polis olsa, to'lovi o'tgach bonus sizga yoziladi. 6 oylik va 20 kunlik polisga bonus yo'q.")}</p>
          ${cfg.payout_card ? '' : ub.payout_locked ? `<div class="bx-contact-note bx-locked">
            <div class="bcn-ic">${I.clock}</div>
            <div class="bcn-txt"><b>${tt('Bonusni olish')}</b><span>${tt('Qolgan kun')}: ${ub.payout_available_in_days}</span></div>
          </div>` : (contact ? `<a href="${esc(contact)}" target="_blank" class="bx-contact-note">
            <div class="bcn-ic">${I.send}</div>
            <div class="bcn-txt"><b>${tt('Bonusni olish')}</b><span>${tt('Operatorga yozing')}</span></div>
            <div class="bcn-arrow">${I.arrowRight}</div>
          </a>` : '')}
          <div class="bx-link"><input class="inp" id="refLink" readonly value="${esc(link)}"><button class="btn btn-primary btn-sm" onclick="App.shareRef()">${tt('Yuborish')}</button></div>
          <details class="fold"><summary>${tt('Qancha bonus olaman?')}</summary><div class="bx-calc">
            <div class="bx-calc-row">
              <select class="inp" id="bcVeh" onchange="App.refCalc()">${VEHICLES.map(v => `<option value="${v.id}">${tt(v.short)}</option>`).join('')}</select>
              <select class="inp" id="bcLim" onchange="App.refCalc()"><option value="cheklovli">${tt('Aniq haydovchilar')}</option><option value="cheklovsiz">${tt('Istalgan odam')}</option></select>
            </div>
            <div class="bx-calc-result" id="bcResult"></div>
          </div></details>
        </div>` : ''}

        <div class="bx-card">
          <h3 class="bx-h">${tt('Tarix')}</h3>
          ${txHtml}
        </div>`;
      this.root.querySelector('.app-view').innerHTML = body;
      this.refCalc();
    } catch (e) {
      const v = this.root.querySelector('.app-view');
      if (v) v.innerHTML = this.errorBlock ? this.errorBlock(e.message) : `<p>${esc(e.message)}</p>`;
    }
  },

  // "1 yil · Cheklovli" — tanlangan tilda
  termText(d) { return fmtTerm(d).split(' · ').filter(Boolean).map(x => tt(x)).join(' · '); },

  // Yuqori qator: chapda orqaga yoki logo, o'ngda bildirishnomalar. Hamma sahifada bir xil
  // backTo — sahifa manzili yoki "App.…" amali; right — qo'ng'iroqcha o'rniga chiqadigan narsa
  topbar(title, backTo, right) {
    const back = backTo ? `<button class="app-back" onclick="${/^App\./.test(backTo) ? backTo : `App.go('${backTo}')`}" aria-label="${tt('Orqaga')}">${I.arrowLeft}</button>`
      : title ? '' : `<div class="logo"><div class="logo-mark">${logoMarkSVG()}</div>Oson Sug'urtam</div>`;
    const bell = this.isAuthed() ? `<button class="app-bell" onclick="App.go('/notifications')" aria-label="${tt('Bildirishnomalar')}">${I.bell}<span class="bn-badge"${this.notifCount ? '' : ' hidden'}>${this.notifCount || ''}</span></button>` : '';
    return `<div class="app-topbar"><div class="wrap app-topbar-inner">${back}<div class="app-title">${title ? esc(tt(title)) : ''}</div>${right === undefined ? bell : right}</div></div>`;
  },

  langSwitch() {
    return `<div class="nav-lang-switch">
        <button class="${getLang() === 'uz' ? 'on' : ''}" onclick="App.setLang('uz')" data-raw>O'z</button>
        <button class="${getLang() === 'uzc' ? 'on' : ''}" onclick="App.setLang('uzc')" data-raw>Ўз</button>
        <button class="${getLang() === 'ru' ? 'on' : ''}" onclick="App.setLang('ru')" data-raw>Ру</button>
      </div>`;
  },

  // Pastki navigatsiya
  bottomNav(active) {
    const items = [
      { k:'dashboard', ic:I.home, lab:tt('Asosiy'), path:'/dashboard' },
      { k:'apps', ic:I.doc, lab:tt('Arizalar'), path:'/apps' },
      { k:'services', ic:I.grid, lab:tt('Xizmatlar'), path:'/services' },
      { k:'profile', ic:I.user, lab:tt('Profil'), path:'/profile' },
    ];
    return `<nav class="bottom-nav">${items.map(it => `
      <button class="bn-item ${active===it.k?'active':''}"${active===it.k ? ' aria-current="page"' : ''} onclick="App.go('${it.path}')">${it.ic}<span class="bn-lab">${it.lab}</span></button>`).join('')}</nav>`;
  },

  // Bo'lim sarlavhasi (kerak bo'lsa, o'ngda havola) va ro'yxat qatori: hamma sahifada shu ikkitasi ishlatiladi
  sect(title, link, go) {
    return `<div class="sect"><h2>${tt(title)}</h2>${link ? `<button onclick="${go}">${link}</button>` : ''}</div>`;
  },
  row({ go, href, ic, cls, title, sub, tone }) {
    const [open, end] = href ? [`a href="${href}" target="_blank" rel="noopener"`, 'a'] : [`button onclick="${go}"`, 'button'];
    return `<${open} class="row"><span class="row-ic ${cls || ''}">${ic}</span>
      <span class="row-b"><span class="row-t">${title}</span>${sub ? `<span class="row-s ${tone || ''}">${sub}</span>` : ''}</span><span class="row-go">${I.chev}</span></${end}>`;
  },

  // ============================================================
  // LANDING (mehmon sahifasi)
  // ============================================================
  viewLanding() {
    document.body.className = '';
    const steps = ["Eski polisni suratga olasiz. Polis birinchi marta olinsa, texpasport va pasport kerak.", "Polis yozilgach, Click, Payme yoki Paynet orqali to'laysiz.", "To'lovdan keyin polis odatda 5–10 daqiqada telefoningizga keladi."];
    const price = (v, c) => fmtSom(getPrice(v, "Farg'ona", `1 yil ${c}`)).replace(/\D+$/, '');
    this.root.innerHTML = `
    <nav class="nav"><div class="wrap nav-inner">
      <div class="logo"><div class="logo-mark">${logoMarkSVG()}</div>Oson Sug'urtam</div>
      ${this.langSwitch()}
      <button class="btn btn-ghost btn-sm" onclick="App.go(App.isAuthed()?'/dashboard':'/login')">${tt('Kirish')}</button>
    </div></nav>
    <main class="land wrap">
      <h1>${tt("Avto sug'urta")} <span>${tt('uydan chiqmasdan')}</span></h1>
      <p class="land-sub">${tt("Narxini davlat belgilagan, polisni sug'urta kompaniyasi yozadi. Sizdan faqat hujjat rasmi kerak.")}</p>
      <a class="wh-note" id="wheelNote" href="#/aksiya" hidden></a>
      ${this.bigChoice()}
      ${this.motoLine()}
      ${this.aiLine()}
      ${this.sect('Davlat narxi, 1 yilga')}
      <div class="ptab" role="table">
        <div class="ptab-h" role="row"><span role="columnheader">${tt("so'mda")}</span><span role="columnheader">${tt('Aniq haydovchilar')}</span><span role="columnheader">${tt('Istalgan odam')}</span></div>
        ${[...VEHICLES.filter(v => v.id !== 'boshqa').map(v => [v.id, vehIcon(v.id), v.short]), ['boshqa', I.moto, 'Mototsikl, skuter'], ['boshqa', I.tractor, 'Traktor']].map(([v, ic, lab]) => `<div role="row" class="v-${v}"><span role="rowheader">${ic}${tt(lab)}</span><b role="cell">${price(v, 'cheklovli')}</b><b role="cell">${price(v, 'cheklovsiz')}</b></div>`).join('')}
      </div>
      ${this.sect('Qanday olinadi?')}
      <ol class="nlist">${steps.map(t => `<li>${tt(t)}</li>`).join('')}</ol>
      ${this.sect('Haydovchiga kerakli narsalar')}
      <div class="quick">${this.quickBtn("App.go('/accident')", I.warn, 'coral', 'Avariya')}${this.quickBtn("App.go('/places')", I.pin, 'blue', 'Yaqin joylar')}${this.quickBtn("App.go('/signal')", I.horn, 'gold', 'Avto signal')}${this.quickBtn("App.go('/cars')", I.clock, 'violet', 'Muddatlar')}</div>
      <ul class="land-notes">
        <li>${tt("Biz vositachimiz: to'lovingiz to'g'ridan-to'g'ri sug'urta kompaniyasiga tushadi.")}</li>
        <li>${tt("Polis tayyor bo'lgach, hujjatlaringizni 1–2 kunda o'chiramiz.")}</li>
        <li>${tt("Toshkent shahri va Toshkent viloyatida hozircha ishlamaymiz, qolgan barcha viloyatlarda polis yozamiz.")}</li>
      </ul>
      <div id="trust-banner"></div>
    </main>
    <footer class="land-foot"><div class="wrap">
      <a href="tel:${SUPPORT_TEL}">+998 90 777 24 77</a>
      <a href="${BOT_LINK}" target="_blank" rel="noopener">${tt('Telegram orqali yozish')}</a>
      <a href="privacy-policy.html">${tt('Maxfiylik siyosati')}</a>
      <span>© 2026 «EVAZ» MChJ</span>
    </div></footer>`;
    this.renderTrustBanner();
    this.wheelNote();
  },

  // ============================================================
  // LOGIN (telefon + OTP)
  // ============================================================
  viewLogin() {
    document.body.className = '';
    this.loginPhone = this.loginPhone || '';
    this.stopSessionPoll();
    this.root.innerHTML = `
    <div class="auth-page">
      <div class="auth-visual">
        <div class="logo"><div class="logo-mark">${logoMarkSVG()}</div>Oson Sug'urtam</div>
        <div class="auth-visual-mid">
          <h2>${tt("Avto sug'urta")}<br>${tt('uydan chiqmasdan')}</h2>
          <p>${tt("Arizalaringiz, polislaringiz va mashinangiz muddatlari shu yerda turadi.")}</p>
        </div>
        <div style="position:relative;z-index:2;font-size:13px;opacity:.7">© 2026 «EVAZ» MChJ</div>
      </div>
      <div class="auth-form-side">
        <div class="auth-side-in">
          <div class="auth-box" id="authBox">${this.loginPhoneStep()}</div>
          ${this.aiLine()}
        </div>
      </div>
    </div>`;
    this.prepTelegramLogin();
    this.wheelNote();
  },

  // YAGONA kirish usuli — Telegram orqali bir tugma bilan. Mijoz "Raqamni ulash"
  // tugmasini bosishi bilan avtomatik kirg'iziladi (kod kiritish shart emas).
  loginPhoneStep() {
    // Telegram Mini App ichida: Telegram'ning o'z "raqamni ulash" oynasi (ilovadan chiqmaydi)
    if (this.tg() && this.tgAtLeast('6.9')) {
      return `
      <h1>${tt('Kirish')}</h1>
      <p class="sub">${tt("Telegram raqamingizni bir marta ulaysiz, keyingi safar o'zi kiradi.")}</p>
      <a class="wh-note" id="wheelNote" href="#/aksiya" hidden></a>
      <div class="tg-login-hero">
        <div class="tg-login-logo">${telegramLogoSVG()}</div>
        <h3>${tt('Raqamni ulash')}</h3>
        <p>${tt("Raqamingiz faqat kirish va arizalaringizni sizga ko'rsatish uchun ishlatiladi.")}</p>
      </div>
      <button class="btn btn-tg btn-block btn-lg" id="tgShareBtn" onclick="App.tgShareContact()">
        <span class="ic-i">${I.phone}</span> <span>${tt('Raqamni ulash')}</span>
      </button>`;
    }
    return `
      <div class="app-back" onclick="App.go('/')" style="margin-bottom:20px">${I.arrowLeft}<span>${tt('Bosh sahifa')}</span></div>
      <h1>${tt('Kirish')}</h1>
      <p class="sub">${tt("Telegram orqali kirasiz. Parol ham, SMS kod ham kerak emas.")}</p>
      <a class="wh-note" id="wheelNote" href="#/aksiya" hidden></a>

      <ol class="nlist">
        <li>${tt('Pastdagi tugmani bosing, Telegram ochiladi')}</li>
        <li>${tt("U yerda «Boshlash», keyin «Raqamni ulash» tugmasini bosing")}</li>
        <li>${tt("Saytga qayting, kirgan bo'lasiz")}</li>
      </ol>

      <a class="btn btn-tg btn-block btn-lg tg-login-btn disabled" id="tgLoginBtn" target="_blank" rel="noopener"
         onclick="App.onTgLoginClick(event)">
        ${telegramLogoSVG()} <span>${tt('Telegram orqali kirish')}</span>
      </a>
      <button type="button" class="link-btn" onclick="App.renderPhoneStep()">${tt('Kod bilan kirish')}</button>`;
  },
  // Telegram shu telefonda bo'lmasa: raqami botga ulangan mijozga kod o'sha Telegramga boradi
  renderPhoneStep() {
    const box = document.getElementById('authBox');
    if (!box) return;
    this.stopSessionPoll();
    box.innerHTML = `
      <div class="app-back" onclick="App.viewLogin()" style="margin-bottom:20px">${I.arrowLeft}<span>${tt('Telegram orqali kirish')}</span></div>
      <h1>${tt('Kod bilan kirish')}</h1>
      <p class="sub">${tt("Raqamingiz botimizga ulangan bo'lsa, 6 xonali kod Telegram'ga keladi.")}</p>
      <form onsubmit="event.preventDefault();App.sendCode()">
        <div class="field"><label for="phoneInp">${tt('Telefon raqami')}</label>
          <div class="phone-input"><span class="phone-prefix" data-raw>+998</span><input id="phoneInp" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="19" placeholder="90 123 45 67" value="${esc(this.loginPhone || '')}" oninput="App.onPhoneInput(this)"></div></div>
        <button class="btn btn-primary btn-block btn-lg" id="sendBtn">${tt('Kod olish')}</button>
      </form>`;
    setTimeout(() => { const i = document.getElementById('phoneInp'); if (i) i.focus(); }, 100);
  },

  // === TELEGRAM SESSION (bir tugma bilan kirish) ===
  async prepTelegramLogin() {
    if (this.tg() && this.tgAtLeast('6.9')) return;   // Mini App: requestContact ishlatiladi
    try {
      const r = await ClientAPI.startSession();
      this.sessionToken = r.token;
      const btn = document.getElementById('tgLoginBtn');
      if (btn) {
        btn.href = `${BOT_LINK}?start=${r.token}`;
        btn.classList.remove('disabled');
      }
    } catch (e) { /* tugma onclick orqali zaxira yo'l bilan ishlaydi */ }
  },

  onTgLoginClick(e) {
    if (!this.sessionToken) {
      // session hali tayyor emas — yaratamiz va ochamiz
      e.preventDefault();
      this.startTelegramLoginFallback();
      return;
    }
    // <a href> Telegram'ni ochadi; biz kutish ekranini ko'rsatamiz va so'rov boshlaymiz
    setTimeout(() => this.renderTelegramWaiting(), 80);
    this.pollSession();
  },

  async startTelegramLoginFallback() {
    // Ko'p mobil brauzerlar window.open()ni faqat bosish hodisasi ICHIDA,
    // SINXRON chaqirilsa ruxsat beradi — await'dan keyin chaqirilsa ovozsiz
    // bloklab qo'yadi (hech qanday xato ko'rinmaydi). Shuning uchun oynani
    // hozir (hali sinxron) bo'sh holda ochamiz, manzilni esa javob kelgach
    // beramiz.
    const win = window.open('', '_blank');
    try {
      const r = await ClientAPI.startSession();
      this.sessionToken = r.token;
      const url = `${BOT_LINK}?start=${r.token}`;
      if (win) win.location.href = url;
      else window.open(url, '_blank'); // popap bloklangan bo'lsa — oddiy urinish
      this.renderTelegramWaiting();
      this.pollSession();
    } catch (e) {
      if (win) win.close();
      toast('Xatolik yuz berdi, qaytadan urinib ko\'ring', 'error');
    }
  },

  renderTelegramWaiting() {
    const box = document.getElementById('authBox');
    if (!box) return;
    box.innerHTML = `
      <div class="app-back" onclick="App.cancelTelegramLogin()" style="margin-bottom:20px">${I.arrowLeft}<span>${tt('Bekor qilish')}</span></div>
      <div class="tg-deliver tg">
        <div class="tg-badge">
          <div class="tg-logo">${telegramLogoSVG()}</div>
        </div>
        <h1 class="tg-title">${tt('Telegram ochildi')}</h1>
        <p class="tg-sub">${tt("U yerda ikkita tugmani bosasiz")}</p>
      </div>
      <ol class="nlist">
        <li>${tt('«Boshlash» (Start)')}</li>
        <li>«Raqamni ulash»</li>
      </ol>
      <div class="tg-waiting"><span class="spinner"></span><span>${tt('Telegram javobini kutyapmiz')}</span></div>
      <a class="btn btn-tg btn-block" href="${BOT_LINK}?start=${this.sessionToken}" target="_blank" rel="noopener">
        ${telegramLogoSVG()} <span>${tt("Telegram'ni qayta ochish")}</span>
      </a>`;
  },

  pollSession() {
    this.stopSessionPoll();
    let elapsed = 0;
    this.sessionPoll = setInterval(async () => {
      elapsed += 3;
      if (elapsed > 600) { this.stopSessionPoll(); return; }
      try {
        const s = await ClientAPI.checkSession(this.sessionToken);
        // Raqamni ulash — Telegram tomonidan tasdiqlangan, shuning uchun KOD SHART EMAS.
        // Backend token qaytarsa — mijozni to'g'ridan-to'g'ri ilovaga kirg'izamiz.
        if (s && s.ready && s.token) {
          this.stopSessionPoll();
          if (s.phone) this.loginFullPhone = s.phone;
          this.finishLogin(s, { toast: tt('Kirdingiz') });
        } else if (s && s.ready && s.phone) {
          // Zaxira yo'l: token kelmasa (eski backend) — kod kiritish ekrani
          this.stopSessionPoll();
          this.loginFullPhone = s.phone;
          this.renderOtpStep('telegram');
          toast(tt('Raqam ulandi. Kodni kiriting'), 'ok');
        } else if (s && s.expired) {
          this.stopSessionPoll();
          toast('Vaqt tugadi, qaytadan urinib ko\'ring', 'error');
          this.viewLogin();
        }
      } catch (e) { /* keyingi urinishda */ }
    }, 3000);
  },
  stopSessionPoll() { if (this.sessionPoll) { clearInterval(this.sessionPoll); this.sessionPoll = null; } },
  cancelTelegramLogin() { this.stopSessionPoll(); this.viewLogin(); },

  onPhoneInput(el) {
    el.value = el.value.replace(/\D/g, '').replace(/^998(?=\d{7})/, '').slice(0, 9); // +998 bilan yozsa ham bo'ladi
    this.loginPhone = el.value;
  },

  async sendCode() {
    let digits = (this.loginPhone || '').replace(/\D/g, '');
    // OTP zaxira ekranida (Telegram orqali) to'liq raqam allaqachon ma'lum bo'ladi —
    // "Qayta yuborish" bosilganda o'shandan foydalanamiz (raqam kiritish maydoni yo'q).
    if (digits.length !== 9 && this.loginFullPhone) {
      digits = String(this.loginFullPhone).replace(/\D/g, '').slice(-9);
    }
    if (digits.length !== 9) { toast(tt("Raqamni to'liq yozing"), 'error'); return; }
    const phone = '+998' + digits;
    const btn = document.getElementById('sendBtn');
    setLoading(btn, true, 'Yuborilmoqda...');
    try {
      const r = await ClientAPI.sendCode(phone);
      this.loginFullPhone = phone;
      this.renderOtpStep(r && r.via);
    } catch (e) {
      toast(tt(e.message || 'Kod yuborishda xatolik'), 'error');
      setLoading(btn, false);
    }
  },

  renderOtpStep(via) {
    const box = document.getElementById('authBox');
    const isSms = via === 'sms';
    const delivered = (via === 'sms' || via === 'telegram_gateway' || via === 'telegram');
    const plain = via === 'test'; // kod oldindan berilgan hisob: hech qayerga yuborilmaydi
    const logo = isSms ? smsLogoSVG() : telegramLogoSVG();
    const heroTitle = tt(isSms ? 'Kod SMS bilan yuborildi' : "Kod Telegram'ga yuborildi");
    const heroSub = isSms
      ? `<b>${esc(fmtPhone(this.loginFullPhone))}</b><br>${tt('6 xonali kodni kiriting')}`
      : `<b>${esc(fmtPhone(this.loginFullPhone))}</b><br>${tt("Telegram'dagi 6 xonali kodni kiriting")}`;

    const hero = delivered ? `
      <div class="tg-deliver ${isSms?'sms':'tg'}">
        <div class="tg-badge">
          <div class="tg-logo">${logo}</div>
          <div class="tg-check">${I.check}</div>
        </div>
        <h1 class="tg-title">${heroTitle}</h1>
        <p class="tg-sub">${heroSub}</p>
      </div>` : `
      <div class="tg-deliver wait">
        <div class="tg-badge">
          <div class="tg-logo">${telegramLogoSVG()}</div>
        </div>
        <h1 class="tg-title">${tt('Kodni kiriting')}</h1>
        <p class="tg-sub"><b>${esc(fmtPhone(this.loginFullPhone))}</b>${plain ? '' : ' ' + tt('raqamiga yuborilgan')}<br>${tt('6 xonali kodni kiriting')}</p>
      </div>`;

    // Kod yetkazilmagan bo'lsa (telegram_id yo'q, gateway/SMS sozlanmagan) — botni ochish taklifi
    const botHelp = !delivered && !plain ? `
      <div class="bot-help">
        <p>${tt('Kod kelmadimi? Uni botdan oling:')}</p>
        <a class="btn btn-tg btn-block" href="${BOT_LINK}" target="_blank" rel="noopener">
          ${telegramLogoSVG()} ${tt('Botni ochish')}
        </a>
        <span class="bot-help-note">${tt("Botda «Boshlash»ni bosib, raqamingizni ulashing. Kod shu botga keladi")}</span>
      </div>` : '';

    box.innerHTML = `
      <div class="app-back" onclick="App.viewLogin()" style="margin-bottom:20px">${I.arrowLeft}<span>${tt("Raqamni o'zgartirish")}</span></div>
      ${hero}
      <div class="otp-row" id="otpRow">
        ${[0,1,2,3,4,5].map(i => `<input class="otp-cell" type="tel" inputmode="numeric" maxlength="1" data-i="${i}" oninput="App.onOtpInput(this)" onkeydown="App.onOtpKey(event,this)">`).join('')}
      </div>
      <div class="hint resend-hint">${tt('Kod kelmadimi?')} <a id="resendLink" onclick="App.sendCode()">${tt('Qayta yuborish')}</a></div>
      <button class="btn btn-primary btn-block btn-lg" id="verifyBtn" onclick="App.verifyCode()">${tt('Kodni tasdiqlash')}</button>
      ${botHelp}`;
    setTimeout(() => { const c = box.querySelector('.otp-cell'); if (c) c.focus(); }, 100);
  },

  onOtpInput(el) {
    el.value = el.value.replace(/\D/g, '');
    el.classList.toggle('filled', !!el.value);
    if (el.value && el.nextElementSibling) el.nextElementSibling.focus();
    // To'lganda avtomatik tasdiqlash
    const cells = [...document.querySelectorAll('.otp-cell')];
    if (cells.every(c => c.value)) this.verifyCode();
  },
  onOtpKey(e, el) {
    if (e.key === 'Backspace' && !el.value && el.previousElementSibling) {
      el.previousElementSibling.focus();
      el.previousElementSibling.classList.remove('filled');
    }
  },

  async verifyCode() {
    const cells = [...document.querySelectorAll('.otp-cell')];
    const code = cells.map(c => c.value).join('');
    if (code.length !== 6) { toast('To\'liq kodni kiriting', 'error'); return; }
    const btn = document.getElementById('verifyBtn');
    setLoading(btn, true, 'Tekshirilmoqda...');
    try {
      const r = await ClientAPI.verify(this.loginFullPhone, code);
      this.finishLogin(r);
    } catch (e) {
      toast(tt(e.message || "Kod noto'g'ri"), 'error');
      setLoading(btn, false);
      cells.forEach(c => c.value = '');
      if (cells[0]) cells[0].focus();
    }
  },

  // Kirish yakunlash — kod tasdiqlangach YOKI Telegram raqam ulash orqali
  // avtomatik kirilganda ham bir xil ishlaydi. r: { token, user, phone? }
  finishLogin(r, opts = {}) {
    localStorage.setItem(LS.CLIENT_TOKEN, r.token);
    this.user = r.user || { phone: this.loginFullPhone };
    localStorage.setItem(LS.CLIENT_USER, JSON.stringify(this.user));
    // Qoralama boshqa raqamga tegishli bo'lsa — tozalaymiz (maxfiylik uchun);
    // shu raqamga tegishli bo'lsa (yoki eski, egasiz qoralama) — davom ettiramiz.
    if (this.draft && this.draft._ownerPhone && this.draft._ownerPhone !== this.user.phone) {
      this.clearDraft();
    }
    toast(opts.toast || tt('Kirdingiz'), 'success');
    this.setupWebPush(true); // bildirishnomaga obuna (ruxsat so'raladi)
    this.initSocket();
    this.afterLogin();
  },

  // ============================================================
  // DASHBOARD
  // ============================================================
  // Tepadan pastga: javob kutilayotgan ishlar, mashinalar (suriladi), tanlangan mashinaning muddatlari, sug'urta olish, AI operator.
  // Hali mashinasi yo'q mijozda sug'urta tugmalari birinchi turadi (.nocar)
  quickBtn(go, ic, cls, lab) { return `<button onclick="${go}"><span class="row-ic ${cls}">${ic}</span>${tt(lab)}</button>`; },
  viewDashboard() {
    document.body.className = '';
    this.root.innerHTML = `
      ${this.topbar('')}
      <div class="app-shell"><div class="wrap app-main app-view home" id="home">
        <div id="dashNow"></div>
        <div class="h-cars"><div id="dashCars"></div><div id="dashCar"></div></div>
        <div class="h-buy">${this.sect("Sug'urta olish")}${this.bigChoice()}${this.motoLine()}${this.aiLine()}</div>
        <div class="quick">${this.quickBtn("App.go('/signal')", I.horn, 'coral', 'Avto signal')}${this.quickBtn("App.go('/places')", I.pin, 'blue', 'Yaqin joylar')}${this.quickBtn("App.go('/accident')", I.warn, 'gold', 'Avariya')}${this.quickBtn("App.go('/services')", I.grid, 'violet', 'Hammasi')}</div>
      </div></div>
      ${this.bottomNav('dashboard')}`;
    this.refreshNotifCount();
    // Avval telefondagi ma'lumot, keyin yangisi: sahifa darhol to'la ochiladi
    this.drawHome();
    ClientAPI.myApps(this.user.phone).then((r) => { this._mine = Array.isArray(r) ? r : (r.items || []); this.drawHome(); }).catch(() => {});
    this.loadCars().then(() => this.drawHome()).catch(() => this.drawHome(true));
  },
  drawHome(failed) {
    const home = document.getElementById('home');
    if (!home || !this.user) return;
    const put = (id, html) => { const el = document.getElementById(id); if (el._html !== html) { el._html = html; el.innerHTML = html; return true; } return false; };
    const list = this._mine || [], cars = this._cars || this.carsLocal(), d = this.draft, plate = d && this.plate(), rows = [], has = (p) => (cars || []).some(c => c.plate === parsePlateInput(p));
    // 1. Mijozdan javob yoki to'lov kutilayotgan arizalar va hali raqami yo'q arizalar
    const open = list.filter(a => !DONE_STATUSES.includes(a.status)).sort((a, b) => !!b.wait - !!a.wait || (b.createdAt || 0) - (a.createdAt || 0)), top = open.filter(a => a.wait || !has(a.tex_plate));
    top.slice(0, 3).forEach(a => rows.push(this.appListItem(a)));
    this._homeTop = new Set(top.slice(0, 3).map(a => String(a.id)));
    // 2. Chala qolgan ariza
    if (d && (plate || d.texPhotoData || d.oldPolicyData)) rows.push(this.row({ go: "App.go('/new/confirm')", ic: I.edit, title: tt('Boshlangan arizani davom ettirish'), sub: plate ? esc(fmtPlate(plate)) : '' }));
    put('dashNow', rows.length ? `<div class="rows now">${rows.join('')}</div>${top.length > 3 ? `<button class="flow-alt" onclick="App.go('/apps')">${tt('Hamma arizalar')} (${open.length})</button>` : ''}` : '');
    // 3. Mashinalar
    if (!cars) { if (!failed) put('dashCars', `<div class="gs wait"></div>`); return; }
    home.classList.toggle('nocar', !cars.length);
    const show = cars.slice(0, 10), i = Math.max(0, show.findIndex(c => c.plate === this._homeCar));
    if (put('dashCars', (cars.length > 1 ? this.sect('Avtomobillarim', `${tt('Hammasi')} (${cars.length})`, "App.go('/cars')") : '')
      + `<div class="gar" id="gar" onscroll="App.garScroll(this)">${show.map((c, k) => this.carSlide(c, k < 2)).join('')}${this.addSlide()}</div>`
      + (cars.length ? `<div class="gar-dots" id="garDots">${[...show, 0].map((_, k) => `<button aria-label="${k + 1}" onclick="App.garTo(${k})"></button>`).join('')}</div>` : ''))) {
      const g = document.getElementById('gar');
      if (i) { g.style.scrollBehavior = 'auto'; g.scrollLeft = g.children[i].offsetLeft - g.children[0].offsetLeft; g.style.scrollBehavior = ''; }
    }
    this.pickHomeCar(i);
  },
  garTo(i) { const g = document.getElementById('gar'); g.scrollTo({ left: g.children[i].offsetLeft - g.children[0].offsetLeft, behavior: 'smooth' }); },
  garScroll(g) {
    cancelAnimationFrame(this._garF);
    this._garF = requestAnimationFrame(() => {
      if (!g.isConnected) return; // ro'yxat shu orada qayta chizilgan
      const at = g.scrollLeft + g.children[0].offsetLeft + 40, n = [...g.children].findIndex(x => x.offsetLeft + x.offsetWidth > at);
      this.pickHomeCar(g.scrollLeft + g.clientWidth >= g.scrollWidth - 4 ? g.children.length - 1 : n < 0 ? 0 : n);
    });
  },
  pickHomeCar(i) {
    const cars = (this._cars || this.carsLocal() || []).slice(0, 10), c = cars[i], box = document.getElementById('dashCar'), dots = document.getElementById('garDots');
    if (!box) return;
    if (dots) [...dots.children].forEach((x, k) => x.classList.toggle('on', k === i));
    if (c) this._homeCar = c.plate;
    const html = c ? this.homeCar(c) : '';
    // Oxirgi "qo'shish" sahifasida oldingi mashina muddatlari joyida qoladi: sahifa sakramaydi
    if (html && box._html !== html) { box._html = html; box.innerHTML = html; }
    else if (!cars.length) { box._html = ''; box.innerHTML = ''; }
  },

  // Ishonch bloki — real statistika (backend) + admin qo'shgan sharhlar
  async renderTrustBanner() {
    try {
      const [stats, s] = await Promise.all([
        ClientAPI.statsPublic().catch(() => null),
        Object.keys(this.appSettings || {}).length ? Promise.resolve(this.appSettings) : ClientAPI.settings().catch(() => ({})),
      ]);
      const el = document.getElementById('trust-banner');
      if (!el) return;
      let html = '';
      if (stats && (+stats.totalPolicies || 0) >= 5) {
        html += `
        <div class="trust-stats">
          <div class="ts-item"><strong>${stats.totalPolicies}</strong><span>${tt('ta polis yozildi')}</span></div>
          <div class="ts-item"><strong>${stats.totalClients}</strong><span>${tt("mijoz ro'yxatdan o'tgan")}</span></div>
        </div>`;
      }
      const testimonials = (s && Array.isArray(s.testimonials)) ? s.testimonials : [];
      if (testimonials.length) {
        html += `
        <div class="testimonials">
          ${testimonials.slice(0, 5).map(t => `
          <div class="testimonial-card">
            ${t.rating ? `<div class="tc-stars">${starRow(t.rating, 15)}</div>` : ''}
            <p>"${esc(t.text || '')}"</p>
            <div class="tc-author">${esc(t.name || 'Mijoz')}${t.city ? ', ' + esc(t.city) : ''}</div>
          </div>`).join('')}
        </div>`;
      }
      el.innerHTML = html;
    } catch (e) { /* ixtiyoriy blok */ }
  },
  async refreshNotifCount() {
    if (!this.user || !this.user.phone) return;
    try {
      const r = await ClientAPI.notifications(this.user.phone);
      const list = Array.isArray(r) ? r : (r.items || r.notifications || []);
      this.notifCount = list.filter(n => !n.is_read).length;
      document.querySelectorAll('.bn-badge').forEach(b => { b.textContent = this.notifCount; b.hidden = !this.notifCount; });
    } catch {}
  },

  // ============================================================
  // ARIZALARIM
  // ============================================================
  async viewMyApps() {
    document.body.className = '';
    this.root.innerHTML = this.topbar('Arizalarim') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div id="appsList">${this.loadingBlock()}</div>
      </div></div>${this.bottomNav('apps')}`;
    try {
      const r = await ClientAPI.myApps(this.user.phone);
      const list = Array.isArray(r) ? r : (r.items || r.apps || r.applications || []);
      const box = document.getElementById('appsList');
      if (!list.length) {
        box.innerHTML = this.emptyBlock(I.doc, 'Arizalar yo\'q', 'Birinchi arizangizni yuboring', 'Ariza boshlash', "App.go('/dashboard')");
        return;
      }
      list.sort((a,b)=> new Date(b.created_at||b.createdAt||0) - new Date(a.created_at||a.createdAt||0));
      // Ikki guruh: hali jarayondagilar va yakunlanganlar (polis tayyor / rad etilgan)
      const done = a => DONE_STATUSES.includes(a.status);
      const active = list.filter(a => !done(a)), finished = list.filter(done);
      const part = (title, arr) => (arr.length ? `${this.sect(title)}<div class="rows">${arr.map(a => this.appListItem(a)).join('')}</div>` : '');
      box.innerHTML = part('Jarayonda', active) + part('Yakunlangan', finished);
    } catch (e) {
      setHTML('appsList', this.errorBlock(e.message));
    }
  },
  // Mijozga tushunarli holat: [matn, rang]. Ichki bosqichlar (biriktirildi, tasdiqlandi...) ko'rsatilmaydi
  appState(a) {
    const w = { price: 'Narxni tasdiqlang', owner: 'Egasining pasporti kerak', benefit: 'Hujjat rasmi kerak', license: 'Guvohnoma rasmi kerak', tex: 'Texpasport rasmi kerak', check: "Ma'lumotni tekshiring", info: 'Hujjat kerak', pay: "To'lovingiz kutilmoqda" }[a.wait];
    if (w) return [w, 'late'];
    const s = a.status || 'new';
    if (a.wait === 'paid_check') return ["To'lovingiz tekshirilmoqda", 'wait'];
    if (s === 'paid' || s === 'policy_preparing') return ['Polis tayyorlanmoqda', 'wait'];
    return s === 'rejected' ? (a.cancelled_by === 'client' ? ['Bekor qilindi', ''] : ['Rad etildi', 'late']) : s === 'need_more_info' ? ['Hujjat kerak', 'late'] : s === 'payment_pending' ? ["To'lovingiz kutilmoqda", 'late']
      : s === 'policy_ready' || s === 'completed' ? ['Polis tayyor', 'ok'] : ['Polis yozilmoqda', 'wait'];
  },
  appListItem(a) {
    const [state, tone] = this.appState(a), exp = policyExpiry(a), old = tone === 'ok' && exp && exp < Date.now();
    const more = tone === 'ok' && exp ? till(fmtDay(exp)) : a.for_other && a.client_name ? esc(a.client_name) : modelName(a);
    return this.row({ go: `App.go('/status/${a.id}')`, ic: vehIcon(a.vehicle, a.sub), cls: 'v-' + vehClass(a.vehicle),
      title: a.tex_plate ? plateTag(a.tex_plate, true) : esc(String(a.app_number || ('#' + String(a.id||'').slice(-5)))),
      sub: `<b>${tt(old ? 'Muddati tugagan' : state)}</b> · ${more}`, tone: old ? '' : tone });
  },

  // ============================================================
  // ARIZA HOLATI (timeline)
  // ============================================================
  async viewStatus(id) {
    document.body.className = '';
    this.root.innerHTML = this.topbar('Ariza holati', '/apps') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div id="statusBox">${this.loadingBlock()}</div>
      </div></div>${this.bottomNav('apps')}`;
    if (!id) { setHTML('statusBox', this.errorBlock('Ariza topilmadi')); return; }
    // Javob kelguncha mijoz boshqa sahifaga (yoki boshqa arizaga) o'tgan bo'lsa — chizmaymiz:
    // aks holda element yo'qligidan xato chiqadi yoki boshqa ariza ma'lumoti ko'rinib qoladi
    const stillHere = () => location.hash === `#/status/${id}`;
    try {
      const r = await ClientAPI.appDetail(id);
      if (!stillHere()) return;
      const a = r.app || r;
      this.renderStatus(a);
    } catch (e) {
      if (stillHere()) setHTML('statusBox', this.errorBlock(e.message));
    }
  },
  renderStatus(a) {
    const st = a.status || 'new';
    // Ariza detali endpointi `_id` qaytaradi (`id` emas) — sharh/chat/raqam
    // uchun ikkalasini ham hisobga olamiz, aks holda sharh yuborilmaydi.
    const appId = a.id || a._id || '';
    const num = a.app_number || a.number || ('#' + String(appId).slice(-5));
    const isRejected = st === 'rejected';
    const isReady = st === 'policy_ready' || st === 'completed';
    const policyUrl = a.policy_file ? `${UPLOADS}/${a.policy_file}` : (a.policy_url || '');

    // "Pishib boruvchi" polis kartasi: punktir (qabul) → yashil tus (tasdiq/to'lov)
    // → zumrad tasma (to'landi, tayyorlanmoqda) → oltin muhr (tayyor). Fon doim yorug'.
    const stage = isRejected ? 'x'
      : isReady ? 4
      : (st === 'paid' || st === 'policy_preparing') ? 3
      : (st === 'approved' || st === 'payment_pending') ? 2 : 1;
    const waiting = ['new', 'in_review', 'assigned', 'approved'].includes(st) && !a.price_offer && !['owner_needed', 'benefit_needed', 'license_needed', 'tex_needed', 'check_needed'].includes(a.ersp_status) && !(a.payment_links || []).length;
    const expTs = policyExpiry(a);
    const drv = !isReady && !isRejected && this.renewDrivers(a);
    const term = [this.termText(a.duration), drv ? this.driversText(drv) : '', isReady && expTs ? till(fmtDay(expTs)) : ''].filter(Boolean).join(' · ');
    const card = `
      <div class="ch-mature" data-s="${stage}">
        <div>
          <div class="m-lab">${tt('Ariza')} ${esc(String(num))}</div>
          <div class="m-title">${a.tex_plate ? plateTag(a.tex_plate) : `<b>${esc(a.tex_model || tt(vehShort(a.vehicle, a.sub)))}</b>`}</div>
          <div class="m-term">${esc(term)}</div>
        </div>
        ${waiting ? '' : `<div class="m-state">${esc(tt(this.appState(a)[0]))}</div>`}
        <div class="ch-stamp" aria-hidden="true">${isRejected ? I.x : I.check}</div>
      </div>
      ${isRejected && a.cancelled_by !== 'client' ? `<div class="ch-ask err"><b>${tt('Rad etildi')}</b>${esc(a.reject_reason||a.reason||tt('Iltimos, qaytadan ariza yuboring'))}</div>` : ''}
      ${st === 'need_more_info' ? `<div class="ch-ask"><b>${tt('Hujjat kerak')}</b>${tt("Operator yana hujjat so'rayapti. Pastdagi tugmani bosib yozing")}</div>` : ''}`;

    // Mijozga 4 ta tushunarli bosqich yetarli. Jonli oyna, tayyor polis va rad etilgan arizada bu qator ortiqcha
    const STAGES = ['Ariza qabul qilindi', 'Polis yozilmoqda', "To'lov", 'Polis tayyor'];
    const cur = (st === 'paid' || st === 'policy_preparing') ? 3 : (st === 'payment_pending' || (a.payment_links || []).length) ? 2 : 1;
    const steps = isReady || isRejected || waiting ? '' : `<div class="stp"><div class="flow-dots">${STAGES.map((x, i) => `<i class="${i <= cur ? 'on' : ''}"></i>`).join('')}</div><span>${cur + 1}/4 · <b>${tt(STAGES[cur])}</b></span></div>`;

    const can = a.can || {}, pay = this.payLinks(a), pc = (a.pay_check || {}).state, checking = pc === 'checking', paid = pc === 'paid';
    if (paid || isReady) this.payOpened('');
    const box = document.getElementById('statusBox');
    if (!box) return;
    box.dataset.key = this.statusKey(a);
    box.dataset.pay = pc || '';
    this._payTop = false;
    this._shown = a;
    const head = this.root.querySelector('.app-title');
    if (head) head.textContent = tt(pay.length || paid ? "To'lov" : 'Ariza holati');
    box.innerHTML = `
      ${checking || (paid && !isReady) ? this.payLive(a, checking) : pay.length ? this.payPage(a, pay, num) : card + steps}

      ${policyUrl && isReady ? `
        <div class="two"><a class="btn ${daysLeft(expTs) < 30 ? 'btn-ghost' : 'btn-primary'}" href="${policyUrl}" target="_blank" download>${I.pdf} ${tt('Ochish')}</a>
          <button class="btn btn-ghost pol-share" onclick="App.sharePolicy(this,'${policyUrl}','${esc(cleanPlateText(a.tex_plate))}')">${I.upload} ${tt('Yuborish')}</button></div>` : ''}
      ${isReady ? this.wheelCard(a) : ''}
      ${isReady && daysLeft(expTs) < 30 && savedPolicies([a]).length ? `<button class="btn btn-primary btn-block" onclick="App._mine=[App._shown];App.renewSaved('${esc(appId)}')">${I.refresh} ${tt('Polisni yangilash')}</button>` : ''}

      ${(() => {
        if (!['new','in_review','assigned','approved'].includes(st)) return '';
        if (waiting) return this.liveCard(a);
        if (a.ersp_status === 'owner_needed') return this.ownerAskCard(a, appId);
        if (a.ersp_status === 'license_needed' && a.license_ask) return this.licenseAskCard(a, appId);
        if (a.ersp_status === 'tex_needed' && a.tex_ask) return this.texAskCard(a, appId);
        if (a.ersp_status === 'check_needed' && a.check_ask) return this.checkAskCard(a, appId);
        if (a.ersp_status === 'benefit_needed' && a.benefit_offer) return this.benefitCard(a, appId);
        const o = a.price_offer;
        if (a.ersp_status !== 'price_confirm' || !o || !(+o.amount > 0)) return '';
        return `<div class="ch-ask" id="priceAsk"><b>${tt('Narxni tasdiqlang')}</b>
          ${tt(o.why === 'benefit_used' ? "Bu imtiyoz oldin ishlatilgan ekan, polis oddiy narxda yoziladi" : "Sug'urta kompaniyasi hisoblagan haqiqiy narx arizadagidan farq qildi")}
          <div class="sum-row"><span>${tt('Arizada')}</span><b>${fmtSom(+o.old||0)}</b></div>
          <div class="sum-row"><span>${tt('Haqiqiy narx')}</span><b>${fmtSom(+o.amount)}</b></div>
          <button class="btn btn-primary btn-block" style="margin-top:12px" onclick="App.priceConsent('${esc(appId)}',${+o.amount},true,this)">${tt('Roziman, davom etish')}</button>
          <button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="App.priceConsent('${esc(appId)}',${+o.amount},false,this)">${tt("Rozi emasman")}</button>
        </div>`;
      })()}

      ${(() => {
        const last = (Array.isArray(a.payment_links) ? a.payment_links : []).slice(-1)[0];
        if (!last || last.provider !== 'sms' || !(st === 'payment_pending' || st === 'approved')) return '';
        return `<div class="pay-sms-note">${I.phone}<span>${tt("To'lov havolasi SMS bilan yuborildi. Telefoningizni qarang")}</span></div>`;
      })()}

      ${isReady && !a.review_submitted ? `
      <div class="review-card">
        <b>${tt('Xizmatimizni baholang')}</b>
        <div class="review-stars" id="reviewStars">
          ${[1,2,3,4,5].map(n=>`<button class="rv-star" data-n="${n}" aria-label="${n}" onclick="App.setReviewStar(${n})">${I.starFill}</button>`).join('')}
        </div>
        <div id="reviewMore" hidden>
          <textarea class="inp" id="reviewText" rows="3" placeholder="${tt('Fikringizni yozing')} (${tt('ixtiyoriy')})"></textarea>
          <button class="btn btn-primary btn-block" id="reviewSubmitBtn" onclick="App.submitReview('${appId}')">${tt('Bahoni yuborish')}</button>
        </div>
      </div>` : ''}
      ${isReady && policyUrl ? `<div class="doc-note">${I.lock}<span>${tt(a.docs_purged ? "Hujjatlaringiz o'chirildi. Bizda faqat polis va uning ma'lumoti qoldi." : "Hujjatlaringiz 1–2 kunda o'chiriladi. Bizda faqat polis va uning ma'lumoti qoladi.")}</span></div>` : ''}

      <button class="flow-alt" onclick="App.go('/chat/${appId}')">
        ${I.chat} ${tt("Operator bilan bog'lanish")}
      </button>
      ${can.cancel ? `<button class="flow-alt danger" onclick="App.cancelAsk('${esc(appId)}',${!!(a.payment_links || []).length})">${tt('Arizani bekor qilish')}</button>` : ''}
      ${can.remove ? `<button class="flow-alt danger" onclick="App.removeAsk('${esc(appId)}')">${tt("Arizani o'chirish")}</button>` : ''}`;
    this._reviewRating = 0;
    this.wheelPay(a.wheel);
    // To'lov tugmasi chiqishini mijoz sahifani yangilamasdan ko'rsin (socket uzilgan bo'lsa ham)
    clearTimeout(this._stT);
    if (!isReady && !isRejected) this.pollStatus(appId, 20);
  },
  // Oxirgi marta birga yuborilgan havolalar (sug'urta tizimidan Click, Payme va Paynet uchalasi birga keladi)
  payLinks(a) {
    const links = Array.isArray(a.payment_links) ? a.payment_links : [], last = links[links.length - 1];
    if (!last || !last.link || last.provider === 'sms' || !['payment_pending', 'approved'].includes(a.status)) return [];
    return links.filter(l => l && l.link && l.sent_at === last.sent_at);
  },
  // To'lov sahifasi: summa va nima uchun to'lanayotgani, keyin to'lov tizimlari o'z logosi bilan
  payPage(a, links, num) {
    const row = (k, v) => `<div><dt>${tt(k)}</dt><dd>${v}</dd></div>`;
    const drv = this.renewDrivers(a), sum = links[0].amount || a.price || 0, [term, cover] = String(a.duration || '').split(/ (?=cheklov)/);
    // Robot havolani My Insurance tizimidan oladi. Xodim qo'lda qo'ygan havola boshqa kompaniyaniki bo'lishi mumkin
    const payee = /^ERSP/.test(links[0].note || '') ? '<span data-raw>My Insurance</span>' : tt("Sug'urta kompaniyasi");
    const ask = this.paidAsk(a), hot = !!ask && ((a.pay_check || {}).state || this.payOpened() === String(a.id || a._id));
    this._payTop = !!hot;
    return `
      ${hot ? ask : ''}
      <section class="bill">
        <p>${tt("To'lanadigan summa")}</p>
        <strong>${fmtSom(sum)}</strong>
        <dl>
          ${row('Mashina', a.tex_plate ? plateTag(a.tex_plate, true) : esc(a.tex_model || tt(vehShort(a.vehicle, a.sub))))}
          ${term ? row('Polis muddati', tt(term)) : ''}
          ${drv ? row('Haydovchilar', this.driversText(drv)) : cover ? row('Kim haydaydi?', tt(cover === 'cheklovsiz' ? 'Istalgan odam' : 'Aniq haydovchilar')) : ''}
          ${row('Pul oluvchi', payee)}
          ${row('Ariza raqami', `<span data-raw>${esc(String(num))}</span>`)}
        </dl>
      </section>
      ${this.sect("Nima bilan to'laysiz?")}
      <div class="ways">${links.map(l => { const name = PAY_NAMES[l.provider]; return `
        <a class="way" href="${esc(l.link)}" onclick="App.payOpened('${esc(a.id || a._id || '')}')" target="_blank" rel="noopener"${name ? ` aria-label="${name} ${tt("orqali to'lash")}"` : ''}>
          <span>${name ? payLogo(l.provider) : `<b>${tt(l.provider === 'card' ? 'Bank kartasi' : "To'lov havolasi")}</b>`}${l.provider === 'paynet' ? `<small>${tt('2,2% gacha keshbek')}</small>` : ''}</span>
          <i>${tt("To'lash")}</i>${I.chev}
        </a>`; }).join('')}
      </div>
      ${hot ? '' : ask}
      <div class="pay-info">
        <p>${tt("To'lov tizimining o'z sahifasi ochiladi, karta ma'lumotingiz bizga kelmaydi.")}</p>
        <p>${tt("To'laganingizdan keyin polis odatda 5–10 daqiqada shu yerda chiqadi. Haqiqiyligini polisdagi QR-koddan tekshirsangiz bo'ladi.")}</p>
        <p>${tt("Savol bo'lsa, qo'ng'iroq qiling")}: <a href="tel:${SUPPORT_TEL}" data-raw>+998 90 777 24 77</a><br>${tt('«EVAZ» MChJ')}</p>
      </div>`;
  },
  // Mijoz qaysi arizaning to'lov tugmasini bosgani: qaytib kelganda "To'ladim" sahifa tepasida turadi. id berilsa yozadi
  payOpened(id) {
    try {
      if (id === undefined) return sessionStorage.getItem('oson_pay') || '';
      if (id) sessionStorage.setItem('oson_pay', id); else sessionStorage.removeItem('oson_pay');
    } catch (e) {}
    return '';
  },
  // "To'ladim" tugmasi va tekshiruv javobi. pay_check bo'lmasa (server eski) hech narsa chiqmaydi
  paidAsk(a) {
    const c = a.pay_check;
    if (!c || c.state === 'paid' || c.state === 'checking') return '';
    const SAY = {
      unpaid: ["To'lov hali tushmadi", "To'lamagan bo'lsangiz, pastdan to'lang. To'lagan bo'lsangiz, qayta to'lamang: pul bir necha daqiqa kechikib tushishi mumkin, o'zimiz yana tekshiramiz."],
      down: ["Sug'urta tizimi hozir javob bermayapti", "To'lagan bo'lsangiz, qayta to'lamang. Tizim ochilishi bilan to'lovni o'zimiz tekshiramiz."],
      unknown: ["To'lovni hozir tasdiqlay olmadik", "To'lagan bo'lsangiz, qayta to'lamang. Operatorga xabar berdik, u tekshiradi."],
      operator: ["Operatorga xabar berdik", "To'lovingizni tekshirib, polisni shu yerga yuklaydi."],
    }[c.state] || ["To'lab bo'ldingizmi?", "Tugmani bosing, to'lovni darhol tekshiramiz."];
    if (c.wait > 0) this.retryClock(c.wait, 'paidBtn');
    return `<section class="paid-ask${c.state === 'unpaid' ? ' no' : ''}" aria-live="polite">
        <h3>${tt(SAY[0])}</h3><p>${tt(SAY[1])}</p>
        ${c.state === 'operator' ? '' : `<button class="btn btn-primary btn-block" id="paidBtn" data-id="${esc(a.id || a._id || '')}" onclick="App.paidClaim(this)">${c.state ? I.refresh : I.check}<span>${tt(c.state ? 'Qayta tekshirish' : "To'ladim")}</span><b data-raw></b></button>`}
      </section>`;
  },
  async paidClaim(btn) {
    const id = btn.dataset.id;
    setLoading(btn, true, tt("To'lov tekshirilmoqda"));
    try {
      const r = await ClientAPI.appAction(id, 'paid');
      if (r.wait) toast(tt('Hozirgina tekshirdik, birozdan keyin yana bosing'), '');
    } catch (e) { toast(tt(e.message), 'err'); }
    this.refreshStatus(id, true);
  },
  // To'lov tekshirilayotgan va polis tayyorlanayotgan paytdagi kutish oynasi
  payLive(a, checking) {
    const row = (cls, ic, lab) => `<div class="live-row ${cls}"><span class="live-ic">${ic}</span><span class="live-l"><b>${tt(lab)}</b><i></i></span><span class="live-ok">${I.check}</span></div>`;
    return `
      <section class="live">
        <div class="live-main">
          ${a.tex_plate ? `<div class="live-plate">${plateTag(a.tex_plate, true)}</div>` : ''}
          <h3 aria-live="polite">${tt(checking ? "To'lovingiz tekshirilmoqda" : 'Polisingiz tayyorlanmoqda')}</h3>
          <p>${tt(checking ? 'Odatda 1 daqiqagacha vaqt oladi' : "To'lovingiz tushdi, rahmat! Polis fayli shu yerda chiqadi")}</p>
          <div class="live-doc">${row(checking ? 'on' : 'ok', I.card, "To'lov")}${row(checking ? '' : 'on', I.doc, 'Polis fayli')}</div>
        </div>
        <p class="live-tip">${tt("Sahifani yopsangiz ham bo'ladi, polis tayyor bo'lsa xabar beramiz")}</p>
      </section>
      ${this.tasbeh()}`;
  },
  // Sahifani qaytadan yuklamasdan yangilaydi. force — holat o'zgarmagan bo'lsa ham chizadi
  async refreshStatus(id, force) {
    const r = await ClientAPI.appDetail(id).catch(() => null), box = document.getElementById('statusBox');
    if (location.hash !== `#/status/${id}` || !box) return;
    if (!r) { if (force) this.viewStatus(id); return; }
    const a = r.app || r, asked = document.getElementById('paidBtn'), back = !force && asked && this.payOpened() === String(id) && !this._payTop;
    if (force || back || box.dataset.key !== this.statusKey(a)) {
      this.renderStatus(a);
      if (force || back) window.scrollTo(0, 0);
    } else this.pollStatus(id, 20);
  },
  pollStatus(id, left) {
    clearTimeout(this._stT);
    if (left <= 0) return;
    const here = () => location.hash === `#/status/${id}`;
    this._stT = setTimeout(async () => {
      if (!here()) return;
      const box = document.getElementById('statusBox');
      const busy = document.hidden || document.querySelector('#priceAsk button:disabled');
      const r = busy ? null : await ClientAPI.appDetail(id).catch(() => null);
      if (!here()) return;
      const a = r && (r.app || r), key = a && this.statusKey(a);
      // To'lov tekshirilayotganda yoki polis tayyorlanayotganda kutish cheklanmaydi
      const live = a && ['checking', 'paid'].includes((a.pay_check || {}).state);
      // Faqat holat o'zgarsa qayta chizamiz — sahifa bekorga sakramasin
      if (a && box && box.dataset.key !== key) return this.renderStatus(a);
      if (a && a.ersp_status === 'running') this.liveStep(a.ersp_step, a.renew_drivers);
      this.pollStatus(id, busy || live || a && a.ersp_status === 'queued' ? left : left - 1); // navbatda kutish cheklanmaydi
    }, /^(checking|paid)$/.test((document.getElementById('statusBox') || {dataset:{}}).dataset.pay || '') ? 4000 : 15000);
  },
  statusKey(a) { return [a.status, a.ersp_status, a.ersp_retry_at || 0, a.ersp_wait || '', a.queue_ahead || 0, (a.payment_links || []).length, (a.pay_check || {}).state || ''].join(); },

  // ---------- KUTISH OYNASI: polis yozilishi jonli ko'rinadi ----------
  // Qadamlar robotdan keladi (ersp_step), taxminiy foiz ko'rsatilmaydi
  liveCard(a) {
    const es = a.ersp_status, run = es === 'running', retry = es === 'error' && a.ersp_retry_at, again = a.can && a.can.retry != null ? a.can.retry : -1;
    const queued = retry || es === 'price_accepted' || es === 'owner_given' || es === 'benefit_given' || es === 'license_given' || es === 'tex_given' || es === 'check_given' || es === 'queued' || !es;
    const step = run ? Math.max(1, +a.ersp_step || 1) : 0;
    const [title, sub] = run ? [tt('Polisingiz yozilmoqda'), tt("Odatda bir necha daqiqa oladi")]
      : queued ? [tt('Navbatda turibsiz'), a.queue_ahead > 0 ? `${tt('Sizdan oldingi arizalar')}: ${+a.queue_ahead}` : retry ? this.retryText(a) : tt('Hozir polisingizni yozishni boshlaymiz')]
      : [tt("Ma'lumotlar tekshirilmoqda"), tt("Biror narsa kerak bo'lsa, o'zimiz yozamiz")];
    const ROWS = [[vehIcon(a.vehicle, a.sub), tt('Mashina')], [I.user, tt('Mashina egasi')], [I.users || I.user, tt('Haydovchilar')], [I.doc, tt('Shartnoma')]];
    if (again >= 0) this.retryClock(again);
    clearInterval(this._tipT);
    const TIPS = [tt("Sahifani yopsangiz ham bo'ladi, ish to'xtamaydi"), tt("Yozib bo'lgach, shu yerda to'lov tugmalari chiqadi"),
      tt("To'lov to'g'ridan-to'g'ri sug'urta kompaniyasiga boradi"), tt('Tayyor polis shu sahifada PDF bo\'lib turadi')];
    let t = 0;
    this._tipT = setInterval(() => {
      const el = document.getElementById('liveTip');
      if (!el) return clearInterval(this._tipT);
      t = (t + 1) % TIPS.length;
      el.classList.add('off');
      setTimeout(() => { el.textContent = TIPS[t]; el.classList.remove('off'); }, 300);
    }, 6000);
    return `
      <section class="live${run ? ' run' : ''}">
        <div class="live-main">
          <h3 aria-live="polite">${title}</h3>
          <p>${sub}</p>
          <div class="live-doc" id="liveDoc">
            ${ROWS.map(([ic, lab], i) => `<div class="live-row ${i + 1 < step ? 'ok' : i + 1 === step ? 'on' : ''}"><span class="live-ic">${ic}</span><span class="live-l"><b>${lab}</b>${i === 2 ? `<small id="liveDrv" aria-live="polite">${this.liveDrivers(a, step)}</small>` : ''}<i></i></span><span class="live-ok">${I.check}</span></div>`).join('')}
          </div>
          ${again >= 0 ? `<button class="live-again" id="retryBtn" data-id="${esc(a.id || a._id || '')}" onclick="App.retryNow(this)">${I.refresh}<span>${tt('Qayta urinish')}</span><b data-raw></b></button>` : ''}
        </div>
        <p class="live-tip" id="liveTip">${TIPS[0]}</p>
      </section>
      ${this.tasbeh()}`;
  },
  retryText(a) {
    if (a.ersp_wait === 'down') return tt("Sug'urta tizimi hozir ochilmayapti. Ochilishi bilan o'zimiz yozamiz");
    const t = new Date(a.ersp_retry_at);
    return a.ersp_retry_at - Date.now() < 60000 ? tt("Sug'urta tizimi hali javob bermadi. Hozir yana urinamiz")
      : `${tt("Sug'urta tizimi hali javob bermadi. O'zimiz yana urinamiz, soat")} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  },
  // Tugma har urinishdan 3 daqiqa o'tib ochiladi: qolgan vaqt tugmaning o'zida sanaladi
  retryClock(sec, id = 'retryBtn') {
    clearInterval(this._rtT);
    const end = Date.now() + sec * 1000;
    const tick = () => {
      const b = document.getElementById(id), left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (!b) return clearInterval(this._rtT);
      b.disabled = left > 0;
      b.querySelector('b').textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
      if (!left) clearInterval(this._rtT);
    };
    setTimeout(tick, 0);
    this._rtT = setInterval(tick, 1000);
  },
  async retryNow(btn) {
    const id = btn.dataset.id;
    setLoading(btn, true, tt('Tizim tekshirilmoqda'));
    try {
      const r = await ClientAPI.appAction(id, 'retry');
      toast(tt(r.state === 'down' ? "Sug'urta tizimi hozir ochilmayapti. Ochilishi bilan o'zimiz yozamiz" : 'Tizim ochiq, polisingiz yozilmoqda'), r.state === 'down' ? '' : 'success');
    } catch (e) { toast(tt(e.message), 'err'); }
    if (location.hash === `#/status/${id}`) this.viewStatus(id);
  },
  cancelAsk(id, paying) {
    showModal(`<h3 class="modal-title">${tt('Arizani bekor qilasizmi?')}</h3>
      <p class="modal-p">${tt(paying ? "To'lab bo'lgan bo'lsangiz, bekor qilmang: polis 5–10 daqiqada shu yerda chiqadi" : 'Polis yozilmaydi. Keyin yangi ariza yuborsangiz bo\'ladi')}</p>
      <div class="modal-actions"><button class="btn btn-danger btn-block" onclick="App.appAct(this,'${id}','cancel')">${tt('Ha, bekor qilish')}</button>
        <button class="btn btn-ghost btn-block" onclick="closeModal()">${tt("Yo'q")}</button></div>`);
  },
  removeAsk(id) {
    showModal(`<h3 class="modal-title">${tt("Arizani o'chirasizmi?")}</h3>
      <p class="modal-p">${tt("Ariza, hujjat rasmlari va yozishma butunlay o'chadi")}</p>
      <div class="modal-actions"><button class="btn btn-danger btn-block" onclick="App.appAct(this,'${id}','delete')">${tt("Ha, o'chirish")}</button>
        <button class="btn btn-ghost btn-block" onclick="closeModal()">${tt("Yo'q")}</button></div>`);
  },
  async appAct(btn, id, act) {
    setLoading(btn, true);
    try {
      await ClientAPI.appAction(id, act);
      toast(tt(act === 'delete' ? "Ariza o'chirildi" : 'Ariza bekor qilindi'), 'success');
      closeModal();
      if (act === 'delete') return this.go('/apps');
    } catch (e) { closeModal(); toast(tt(e.message), 'err'); }
    if (location.hash === `#/status/${id}`) this.viewStatus(id);
  },
  // Yangilash: polis nechta haydovchi bilan yozilayotgani. old — eski polisdan ko'chgani, own — mijoz o'zi yozgani
  renewDrivers(a) {
    if (a.app_type !== 'renew' || /cheklovsiz/.test(a.duration || '')) return null;
    const own = Array.isArray(a.drivers) ? a.drivers.length : 0;
    return own ? { n: own } : +a.renew_drivers ? { n: +a.renew_drivers, old: true } : null;
  },
  driversText(d) { return tt(d.old ? 'Eski polisdagi {n} kishi' : '{n} kishi').replace('{n}', d.n); },
  liveDrivers(a, step) {
    const d = step >= 3 && this.renewDrivers(a);
    return d ? tt(`${d.old ? 'Eski polisdagi ' : ''}{n} ta haydovchi ${step > 3 ? "qo'shildi" : "qo'shilyapti"}`).replace('{n}', d.n) : '';
  },
  liveStep(n, drivers) {
    const a = this._shown, el = document.getElementById('liveDrv');
    if (a && drivers) a.renew_drivers = drivers;
    if (a && el) el.textContent = this.liveDrivers(a, +n);
    document.querySelectorAll('#liveDoc .live-row').forEach((el, i) => {
      el.classList.toggle('ok', i + 1 < n);
      el.classList.toggle('on', i + 1 === +n);
    });
  },
  // Mashinali tasbeh: har bosishda navbatdagi mashina yo'ldan o'tadi, har 33-mashina oltin. Yozuvsiz.
  tasbeh() {
    setTimeout(() => this.tasbehInit(), 0);
    return `<div class="tsb" id="tsb">
      <button type="button" class="tsb-tap" aria-label="${tt('Tasbeh')}">
        <b class="tsb-n" data-raw></b>
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path class="tsb-hill" d="M-60 150V92Q10 40 90 84T230 66T420 96V150Z"/>
          <path class="tsb-road" d="M-90 182Q180 6 450 182"/><path class="tsb-dash" d="M-90 182Q180 6 450 182"/>
          <g id="tsbCars"></g>
        </svg>
      </button>
      <button type="button" class="tsb-rst" aria-label="${tt('Qaytadan')}">${I.refresh}</button>
    </div>`;
  },
  tasbehInit() {
    const box = document.getElementById('tsb');
    if (!box || box.dataset.on) return;
    box.dataset.on = 1;
    const COLORS = ['#22A67F', '#3E82F0', '#E8674A', '#EDEFF3', '#8C6BEB'], SLOTS = 9;
    const cars = document.getElementById('tsbCars'), num = box.querySelector('.tsb-n');
    let n = 0;
    try { n = Math.max(0, parseInt(localStorage.getItem('oson_tasbeh'), 10) || 0); } catch (e) { /* xotira yopiq bo'lsa 0 dan */ }
    const car = '<path class="b" d="M-27 5V-3q0-4 4-5l8-1 7-8q2-2 5-2H8q3 0 5 2l7 8 5 1q4 1 4 5v8q0 2-2 2h-52q-2 0-2-2Z"/><path class="w" d="M-12-9l5-6q1-1 2-1h4v7ZM2-9v-7h5q2 0 3 1l5 6Z"/><path class="l" d="M25-4h4v4h-3q-1 0-1-1Z"/>'
      + [-15, 15].map(x => `<g transform="translate(${x} 7)"><g class="r"><circle r="6.5" fill="#0D1320"/><circle r="3" fill="#C9D1DE"/><path d="M0-3V3" stroke="#5B6679" stroke-width="1.4"/></g></g>`).join('');
    cars.innerHTML = Array.from({ length: SLOTS }, () => `<g>${car}</g>`).join('');
    // Yo'l yoyi: y(x) — SVG dagi egri chiziqning o'zi (t = (x+90)/540)
    const yOf = x => { const t = (x + 90) / 540; return 182 * (1 - t) * (1 - t) + 12 * t * (1 - t) + 182 * t * t; };
    // u <= 0: navbatda; 0..1: yo'lni kesib o'tyapti; u >= 1: o'tib ketgan
    const xOf = u => (u <= 0 ? 122 + u * 64 : u >= 1 ? 262 + (u - 1) * 64 : 122 + u * 140);
    let pos = n, raf = 0, last = 0;
    const draw = () => {
      const base = Math.floor(pos);
      for (let i = base - 4; i < base - 4 + SLOTS; i++) {
        const g = cars.children[((i % SLOTS) + SLOTS) % SLOTS], x = xOf(pos - i);
        const deg = Math.atan((yOf(x + 1) - yOf(x - 1)) / 2) * 57.3;
        g.setAttribute('transform', `translate(${x.toFixed(1)} ${(yOf(x) - 21).toFixed(1)}) rotate(${deg.toFixed(1)})`);
        g.style.color = (((i % 33) + 33) % 33) === 32 ? '#F2BE3C' : COLORS[((i % 5) + 5) % 5];
        g.querySelectorAll('.r').forEach(r => r.setAttribute('transform', `rotate(${(x * 8.8).toFixed(0)})`));
      }
    };
    const tick = (now) => {
      if (!document.body.contains(box)) return;
      const dt = Math.min(50, now - last); last = now;
      pos += (n - pos) * (1 - Math.exp(-dt / 85));
      if (Math.abs(n - pos) < .002) pos = n;
      draw();
      raf = pos === n ? 0 : requestAnimationFrame(tick);
    };
    const run = () => {
      num.textContent = n;
      try { localStorage.setItem('oson_tasbeh', n); } catch (e) { /* ixtiyoriy */ }
      if (matchMedia('(prefers-reduced-motion:reduce)').matches) { pos = n; return draw(); }
      if (n - pos > 3) pos = n - 3;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    };
    const add = () => {
      n++; run();
      try { if (navigator.vibrate) navigator.vibrate(n % 33 ? 12 : [40, 50, 40]); } catch (e) { /* ixtiyoriy */ }
    };
    box.querySelector('.tsb-tap').addEventListener('click', add);
    box.querySelector('.tsb-rst').addEventListener('click', () => { n = 0; pos = 0; run(); draw(); });
    num.textContent = n;
    draw();
  },
  // ---------- ROBOT SO'RAGAN EGASI PASPORTI ----------
  ownerAskCard(a, id) {
    const p = this._own = this._own && this._own.id === id && this._own.at === (a.owner_ask || {}).at ? this._own : { id, at: (a.owner_ask || {}).at };
    const WHY = {
      missing: 'Polisni yozish uchun egasining pasporti yetishmayapti',
      notfound: "Eski polisdagi pasport bilan egasi topilmadi. Pasport almashgan bo'lsa, hozirgisini yuboring",
      other: 'Yuborilgan pasport mashina egasiniki emas. Texpasportda yozilgan odamning pasportini yuboring',
    };
    const holder = (a.owner_ask || {}).why === 'holder';
    return `<section class="own-ask" id="ownAsk">
      ${holder ? `<h3>${tt('Mashina egasi kim?')}</h3>
      <p>${tt('Eski polis boshqa odam nomiga yozilgan ekan. Mashina egasi eski polisda yozilgan odammi?')}</p>
      <div id="ownWho" ${p.notHolder ? 'hidden' : ''}><button class="btn btn-primary btn-block" onclick="App.ownerSame(this,'${esc(id)}')">${tt('Ha, egasi shu odam')}</button>
        <button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="App._own.notHolder=true;ownWho.hidden=true;ownForm.hidden=false">${tt("Yo'q, boshqa odam")}</button></div>
      <div id="ownForm" ${p.notHolder ? '' : 'hidden'}><p>${tt('Egasining pasporti yoki ID kartasini yuboring')}</p>` : `<h3>${tt('Mashina egasining pasporti kerak')}</h3>
      <p>${tt(WHY[(a.owner_ask || {}).why] || WHY.missing)}</p><div>`}
      ${this.photoBox('ownA', 'Pasport yoki ID karta (rasmli tomoni)', p.photo, "App.onOwnerAskPhoto('front',event)", 'passport')}
      <div id="ownASt" class="hint-row"></div>
      <div id="ownBack" ${p.needBack ? '' : 'hidden'}>
        ${this.photoBox('ownB', 'ID kartaning orqa tomoni', p.back, "App.onOwnerAskPhoto('back',event)", 'idback')}
        <div id="ownBSt" class="hint-row"></div>
      </div>
      ${this.inputRow('own_seria', 'Pasport seriyasi', p.seria, 'AA1234567', "App._own.seria=this.value;App.docTyped('askOwn','seria')", '', this.docCls('askOwn', 'seria'))}
      ${this.inputRow('own_jshshir', 'JSHSHIR', p.jshshir, '14 raqam', "App._own.jshshir=this.value;App.docTyped('askOwn','jshshir')", 'inputmode="numeric" maxlength="14"', this.docCls('askOwn', 'jshshir'))}
      ${this.docRow('askOwn')}
      <button class="btn btn-primary btn-block" data-ask="askOwn" onclick="App.sendOwnerPassport(this)">${this.docBtn('askOwn')}</button>
      </div>
    </section>`;
  },
  async ownerSame(btn, id) {
    setLoading(btn, true);
    try { await ClientAPI.appAction(id, 'owner-same'); toast(tt('Rahmat! Polis yozilmoqda'), 'success'); } catch (e) { toast(tt(e.message), 'err'); }
    if (location.hash === `#/status/${id}`) this.viewStatus(id);
  },
  onOwnerAskPhoto(side, e) {
    const f = e.target.files && e.target.files[0], p = this._own, back = side === 'back', box = back ? 'ownB' : 'ownA';
    if (!f || !p) return;
    const status = (cls, html) => { const el = document.getElementById(box + 'St'); if (el) { el.className = 'hint-row ' + cls; el.innerHTML = html; } };
    status('wait', `<span class="spinner"></span><span>${tt("Rasm o'qilmoqda...")}</span>`);
    compressImage(f, 1800, 0.84, async (url) => {
      if (this._own !== p) return;
      if (!url) return status('bad', `${I.warn}<span>${tt("Rasm ochilmadi. Boshqasini tanlang")}</span>`);
      p[back ? 'back' : 'photo'] = url;
      const el = document.getElementById(box);
      if (el) { el.classList.add('has'); el.querySelector('.shot-pic').innerHTML = `<img src="${url}" alt="">`; }
      const r = await ClientAPI.ocr(url, 'id_card', 'owner_passport').catch(() => null), o = (r && r.fields) || {};
      if (this._own !== p || p[back ? 'back' : 'photo'] !== url) return;
      this.docFill('askOwn', { seria: o.pasport, jshshir: o.jshshir }, this.docSoft(o), side, !back);
      const full = PASSPORT_RE.test(cleanCode(p.seria)) && JSHSHIR_RE.test(cleanCode(p.jshshir));
      if (!full && !back) { p.needBack = true; const b = document.getElementById('ownBack'); if (b) b.hidden = false; }
      if (full && back) { const x = document.getElementById('ownASt'); if (x) x.innerHTML = ''; }
      this.docStatus(status, this.docSay('askOwn', !full && !back && p.seria ? "Pasport seriyasi o'qildi. ID karta bo'lsa, orqa tomonini ham oling" : full));
    });
  },
  // ---------- BAZA BERMAGAN HAYDOVCHILIK GUVOHNOMASI ----------
  licenseAskCard(a, id) {
    const q = a.license_ask, p = this._lic = this._lic && this._lic.id === id && this._lic.at === q.at ? this._lic : { id, at: q.at, list: q.drivers.map(d => ({ ...d, old: d.license || '', license: d.license || '', date: '', chk: d.license ? ['license'] : [] })) };
    const many = p.list.length > 1;
    return `<section class="own-ask" id="licAsk">
      <h3>${tt('Haydovchilik guvohnomasi kerak')}</h3>
      <p>${tt(q.why === 'refused' ? "Sug'urta tizimi guvohnomani qabul qilmadi. Raqami va sanasini tekshirib, qayta yuboring"
        : many ? "Sug'urta bazasida bu haydovchilarning guvohnomasi chiqmadi. Old tomonini suratga oling" : "Sug'urta bazasida haydovchining guvohnomasi chiqmadi. Old tomonini suratga oling")}</p>
      ${p.list.map((x, i) => `<div class="lic-one">
        <b class="lic-who">${x.n}-${tt('haydovchi')}${x.seria ? ` · ${tt('pasporti')} ${esc(x.seria)}` : ''}</b>
        ${this.photoBox(`lic${i}`, 'Haydovchilik guvohnomasi', x.photo, `App.onLicensePhoto(${i},event)`, 'license')}
        <div id="lic${i}St" class="hint-row" role="status">${x.old && !x.photo ? `<span>${tt("Raqami eski polisdan olindi. Rasmini yuboring yoki berilgan sanasini yozing")}</span>` : ''}</div>
        ${this.inputRow(`lic${i}_no`, 'Guvohnoma raqami (5-band)', x.license, 'AF1234567', `App._lic.list[${i}].license=this.value;App.docTyped('askLic${i}','license')`, '', this.docCls('askLic' + i, 'license'))}
        ${this.inputRow(`lic${i}_date`, 'Berilgan sana (4a-band)', x.date, '15.03.2020', `this.value=App._lic.list[${i}].date=fmtBirth(this.value);App.docTyped('askLic${i}','date');App.needMark(this)`, 'inputmode="numeric" maxlength="10"', dayOk(x.date) ? this.docCls('askLic' + i, 'date') : 'need')}
        ${this.docRow('askLic' + i)}
      </div>`).join('')}
      <button class="btn btn-primary btn-block" onclick="App.sendLicenses(this)">${tt('Yuborish va davom etish')}</button>
    </section>`;
  },
  onLicensePhoto(i, e) {
    const f = e.target.files && e.target.files[0], p = this._lic, x = p && p.list[i], box = 'lic' + i;
    if (!f || !x) return;
    const status = (cls, html) => { const el = document.getElementById(box + 'St'); if (el) { el.className = 'hint-row ' + cls; el.innerHTML = html; } };
    status('wait', `<span class="spinner"></span><span>${tt("Rasm o'qilmoqda...")}</span>`);
    compressImage(f, 1800, 0.84, async (url) => {
      if (this._lic !== p) return;
      if (!url) return status('bad', `${I.warn}<span>${tt("Rasm ochilmadi. Boshqasini tanlang")}</span>`);
      x.photo = url;
      const el = document.getElementById(box);
      if (el) { el.classList.add('has'); el.querySelector('.shot-pic').innerHTML = `<img src="${url}" alt="">`; }
      const r = await ClientAPI.ocr(url, 'driver_license', 'driver_license').catch(() => null), o = (r && r.fields) || {};
      if (this._lic !== p || x.photo !== url) return;
      const s = 'askLic' + i;
      this.docFill(s, { license: o.license, date: o.license_date }, this.docSoft(o), 'photo', true);
      if (!x.license && x.old) { this.put(x, 'license', box + '_no', x.old); x.chk = [...(x.chk || []), 'license']; this.docMarks(s); } // eski polisdagi raqam: mijoz tekshiradi
      this.needMark(document.getElementById(box + '_date'));
      this.docStatus(status, this.docSay(s));
    });
  },
  // Sana to'g'ri yozilmaguncha maydon qizil va miltillab turadi
  needMark(el) {
    if (el) el.classList.toggle('need', !dayOk(el.value));
  },
  async sendLicenses(btn) {
    const p = this._lic;
    if (!p) return;
    const stop = (i, k, text) => { const n = document.getElementById(`lic${i}_${k}`); if (n) n.focus(); toast(`${p.list[i].n}-${tt('haydovchi')}: ${tt(text)}`, 'err'); };
    for (let i = 0; i < p.list.length; i++) {
      const x = p.list[i];
      x.license = cleanCode(x.license);
      if (!PASSPORT_RE.test(x.license)) return stop(i, 'no', "guvohnoma raqamini to'g'ri kiriting, masalan AF1234567");
      if (!dayOk(x.date)) return stop(i, 'date', "guvohnoma berilgan sanani to'g'ri kiriting, masalan 15.03.2020");
      if (this.docTwo('askLic' + i)) return toast(this.docStop('askLic' + i, `${x.n}-${tt('haydovchi')}`), 'err');
    }
    setLoading(btn, true);
    try {
      await ClientAPI.driverLicense(p.id, p.list);
      this._lic = null;
      toast(tt('Rahmat! Polis yozilmoqda'), 'success');
    } catch (e) { setLoading(btn, false); toast(String(e.message).replace(/^(\d)-haydovchi: (.+)$/, (m, n, t) => `${n}-${tt('haydovchi')}: ${tt(t)}`).replace(/^\D.*$/, t => tt(t)), 'err'); if (e.status !== 409) return; }
    if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
  },
  // ---------- ROBOT O'QIY OLMAGAN TEXPASPORT ----------
  // Rasm serverda o'qiladi: hammasi aniq chiqsa, robot darhol davom etadi. Chiqmagani qizil maydonda qo'lda yoziladi
  texAskCard(a, id) {
    const q = a.tex_ask, p = this._tex = this._tex && this._tex.id === id && this._tex.at === q.at ? this._tex
      : { id, at: q.at, pic: {}, note: {}, typed: {}, tried: q.tries ? { front: true, back: true } : {} };
    Object.assign(p, { all: q.all, miss: q.miss, doubt: q.doubt, got: q.got });
    return `<section class="own-ask" id="texAsk">${this.texAskBody(p)}</section>`;
  },
  texAskBody(p) {
    const sides = ['back', 'front'].filter(s => p.miss.some(k => TEX_FIELD[k].side === s)), check = !p.miss.length;
    const fields = check ? p.doubt : p.miss.filter(k => p.tried[TEX_FIELD[k].side]), bad = Object.values(p.note).some(n => n.bad);
    const TITLE = { back: 'Texpasport, orqa tomoni', front: 'Texpasport, old tomoni' };
    return `<h3>${tt(check ? "Shu ma'lumot to'g'rimi?" : 'Texpasportning tiniq rasmi kerak')}</h3>
      <p>${tt(check ? "O'qidik. Texpasportga qarang, xato bo'lsa, to'g'rilang" : "Mashina sug'urta bazasidan chiqmadi, ma'lumotini texpasportdan yozamiz. Rasmda bular o'qilmadi:")}</p>
      ${check ? '' : `<ul class="tex-need">${p.all.map(k => `<li class="${!p.got[k] ? '' : p.doubt.includes(k) ? 'dbt' : 'ok'}">${!p.got[k] ? I.x : p.doubt.includes(k) ? I.warn : I.check}<span>${tt(TEX_FIELD[k].label)}</span>${p.got[k] ? `<b data-raw>${esc(p.got[k])}</b>` : ''}</li>`).join('')}</ul>`}
      ${sides.length && (bad || !Object.keys(p.pic).length) ? texGuide() : ''}
      ${sides.map(s => `${this.photoBox('tex_' + s, TITLE[s], p.pic[s], `App.onTexAskPhoto('${s}',event)`, s === 'back' ? 'texnum' : 'texname')}
        <div id="tex_${s}St" class="hint-row ${p.note[s] ? (p.note[s].bad ? 'bad' : 'ok') : ''}" role="status">${p.note[s] ? `${p.note[s].bad ? I.warn : I.check}<span>${esc(p.note[s].text)}</span>` : ''}</div>`).join('')}
      ${fields.map(k => this.inputRow('tx_' + k, TEX_FIELD[k].label, p.typed[k] || p.got[k], TEX_FIELD[k].ph, `App.texTyped('${k}',this)`, TEX_FIELD[k].extra, p.got[k] || p.typed[k] ? '' : 'need')).join('')}
      ${fields.length && (check || fields.length === p.miss.length) ? `<button class="btn btn-primary btn-block" onclick="App.sendTexTyped(this)">${tt(check ? "To'g'ri, davom etish" : 'Yuborish va davom etish')}</button>` : ''}`;
  },
  texDraw() { const el = document.getElementById('texAsk'); if (el && this._tex) el.innerHTML = this.texAskBody(this._tex); },
  texTyped(k, el) {
    if (k === 'given') el.value = fmtBirth(el.value);
    this._tex.typed[k] = el.value;
    el.classList.toggle('need', !el.value.trim());
  },
  // Server javobi: hammasi bo'lsa sahifa yangilanadi, aks holda faqat qolgani ko'rinadi
  texGot(p, r) {
    if (r.done) {
      this._tex = null;
      toast(tt("O'qildi, rahmat! Polis yozilmoqda"), 'success');
      if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
      return;
    }
    Object.assign(p, { miss: r.miss, doubt: r.doubt, got: r.got });
    Object.keys(r.got).forEach(k => { delete p.typed[k]; });
    this.texDraw();
  },
  onTexAskPhoto(side, e) {
    const f = e.target.files && e.target.files[0], p = this._tex, st = () => document.getElementById(`tex_${side}St`);
    if (!f || !p) return;
    const busy = st();
    if (busy) { busy.className = 'hint-row wait'; busy.innerHTML = `<span class="spinner"></span><span>${tt("Rasm o'qilmoqda...")}</span>`; }
    const note = (text, bad) => { p.note[side] = { text, bad }; };
    compressImage(f, 2200, 0.88, async (url) => {
      if (this._tex !== p) return;
      if (!url) { note(tt("Rasm ochilmadi. Boshqasini tanlang"), true); return this.texDraw(); }
      p.pic[side] = url;
      try {
        const r = await ClientAPI.texPhoto(p.id, { photo: url, side });
        if (this._tex !== p) return;
        const left = (r.miss || []).filter(k => TEX_FIELD[k].side === side);
        p.tried[side] = true;
        if (left.length) note(`${tt("O'qilmadi")}: ${left.map(k => tt(TEX_FIELD[k].label).toLowerCase()).join(', ')}. ${tt("Yaqinroqdan qayta oling yoki qizil joyni o'zingiz yozing")}`, true);
        else delete p.note[side];
        this.texGot(p, r);
      } catch (err) {
        if (this._tex !== p) return;
        if (err.status === 409) { toast(tt(err.message), 'err'); if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id); return; }
        if (err.status === 429) p.tried = { front: true, back: true };
        note(tt(err.message), true);
        this.texDraw();
      }
    });
  },
  async sendTexTyped(btn) {
    const p = this._tex;
    if (!p) return;
    const keys = p.miss.length ? p.miss : p.doubt, values = {};
    for (const k of keys) {
      const el = document.getElementById('tx_' + k);
      values[k] = String((el && el.value) || '').trim();
      if (!values[k]) { if (el) el.focus(); return toast(`${tt(TEX_FIELD[k].label)}: ${tt('texpasportga qarab yozing')}`, 'err'); }
    }
    setLoading(btn, true);
    try { this.texGot(p, await ClientAPI.texPhoto(p.id, { values })); }
    catch (e) {
      setLoading(btn, false);
      const k = keys.find(x => String(e.message).startsWith(TEX_FIELD[x].label)), el = k && document.getElementById('tx_' + k);
      if (el) { el.classList.add('need'); el.focus(); }
      toast(k ? `${tt(TEX_FIELD[k].label)}: ${tt("texpasportdagidek yozing, masalan")} ${TEX_FIELD[k].ph}` : tt(e.message), 'err');
      if (e.status === 409 && location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
    }
  },
  // ---------- IMTIYOZ GUVOHNOMASI (pensiya, nogironlik) ----------
  benefitCard(a, id) {
    const o = a.benefit_offer, p = this._ben = this._ben && this._ben.id === id && this._ben.at === o.at ? this._ben : { id, at: o.at };
    return `<section class="own-ask" id="benAsk">
      <h3>${tt("Polis arzonroq bo'lishi mumkin")}</h3>
      <p>${tt('Mashina egasiga imtiyoz bor. Guvohnomasini yuborsangiz, arzon narxda yozamiz.')}</p>
      <div class="sum-row"><span>${tt('Oddiy narx')}</span><b>${fmtSom(+o.full || 0)}</b></div>
      <div class="sum-row"><span>${tt('Imtiyoz bilan')}</span><b>${fmtSom(+o.amount || 0)}</b></div>
      ${this.photoBox('benA', o.doc || 'Imtiyoz guvohnomasi', p.photo, 'App.onBenefitPhoto(event)')}
      <div id="benASt" class="hint-row" role="status">${p.photo ? '' : `<span>${tt("Guvohnomani to'liq ochib suratga oling")}</span>`}</div>
      <button class="btn btn-primary btn-block" id="benSend" ${p.photo ? '' : 'disabled'} onclick="App.sendBenefit(this,true)">${tt('Yuborish')}</button>
      <button class="btn btn-ghost btn-block" style="margin-top:8px" onclick="App.sendBenefit(this,false)">${tt('Oddiy narxda davom etish')}</button>
    </section>`;
  },
  benefitHint(cls, html) { const el = document.getElementById('benASt'); if (el) { el.className = 'hint-row ' + cls; el.innerHTML = html; } },
  onBenefitPhoto(e) {
    const f = e.target.files && e.target.files[0], p = this._ben;
    if (!f || !p) return;
    compressImage(f, 1800, 0.82, (url) => {
      if (this._ben !== p) return;
      if (!url) return this.benefitHint('bad', `${I.warn}<span>${tt("Rasm ochilmadi. Boshqasini tanlang")}</span>`);
      p.photo = url;
      const el = document.getElementById('benA');
      if (el) { el.classList.add('has'); el.querySelector('.shot-pic').innerHTML = `<img src="${url}" alt="">`; }
      this.benefitHint('', '');
      const b = document.getElementById('benSend');
      if (b) b.disabled = false;
    });
  },
  async sendBenefit(btn, use) {
    const p = this._ben;
    if (!p || (use && !p.photo)) return;
    const all = document.querySelectorAll('#benAsk button');
    all.forEach(b => { b.disabled = true; });
    setLoading(btn, true);
    if (use) this.benefitHint('wait', `<span class="spinner"></span><span>${tt('Guvohnoma tekshirilmoqda...')}</span>`);
    try {
      await ClientAPI.benefit(p.id, use ? p.photo : null);
      this._ben = null;
      toast(tt(use ? 'Guvohnoma tanildi. Polis yozilmoqda' : 'Rahmat! Polis yozilmoqda'), 'success');
    } catch (e) {
      if (e.status !== 409) {
        setLoading(btn, false);
        all.forEach(b => { b.disabled = false; });
        const s = document.getElementById('benSend');
        if (s) s.disabled = !p.photo;
        this.benefitHint('bad', `${I.warn}<span>${esc(tt(e.message))}</span>`);
        return;
      }
      toast(tt(e.message), 'err');
    }
    if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
  },
  async sendOwnerPassport(btn) {
    const p = this._own, seria = cleanCode(p.seria), jshshir = cleanCode(p.jshshir);
    if (!PASSPORT_RE.test(seria)) return toast(tt("Pasport seriyasini to'g'ri kiriting, masalan AA1234567"), 'err');
    if (!JSHSHIR_RE.test(jshshir)) return toast(tt("JSHSHIR 14 ta raqam bo'lishi kerak"), 'err');
    if (this.docTwo('askOwn')) return toast(this.docStop('askOwn'), 'err');
    setLoading(btn, true);
    try {
      await ClientAPI.ownerPassport(p.id, { seria, jshshir, photo: p.photo });
      this._own = null;
      toast(tt('Rahmat! Polis yozilmoqda'), 'success');
    } catch (e) { setLoading(btn, false); toast(e.message, 'err'); if (!(e.status === 409)) return; }
    if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
  },
  async priceConsent(id, amount, accept, btn) {
    document.querySelectorAll('#priceAsk button').forEach(b => { b.disabled = true; });
    setLoading(btn, true);
    try {
      await ClientAPI.priceConsent(id, amount, accept);
      toast(tt(accept ? 'Rahmat! Polis yozilmoqda' : 'Javobingiz qabul qilindi'), 'success');
    } catch (e) { toast(e.message, 'err'); }
    if (location.hash === `#/status/${id}`) this.viewStatus(id);
  },
  setReviewStar(n) {
    this._reviewRating = n;
    document.querySelectorAll('#reviewStars .rv-star').forEach((el, i) => {
      el.classList.toggle('on', i < n);
    });
    document.getElementById('reviewMore').hidden = false;
  },
  async submitReview(appId) {
    if (!this._reviewRating) return toast('Yulduzcha bilan baholang', 'err');
    const btn = document.getElementById('reviewSubmitBtn');
    setLoading(btn, true);
    try {
      await ClientAPI.submitReview({
        phone: this.user.phone, app_id: appId,
        rating: this._reviewRating,
        text: document.getElementById('reviewText').value.trim(),
        name: this.user.name || this.user.full_name || '',
      });
      toast(tt('Rahmat, bahoingiz yuborildi'), 'ok');
      const card = document.querySelector('.review-card');
      if (card) card.remove();
    } catch (e) {
      setLoading(btn, false);
      toast(e.message, 'err');
    }
  },

  // ============================================================
  // CHAT
  // ============================================================
  async viewChat(id) {
    document.body.className = 'no-scroll';
    this.chatAppId = id;
    this.root.innerHTML = this.topbar('Operator bilan chat', '/status/'+id) + `
      <div class="chat-shell">
        <div class="chat-messages" id="chatMsgs">${this.loadingBlock()}</div>
        <div class="chat-input-bar">
          <input class="chat-inp" id="chatInp" placeholder="Xabar yozing..." onkeydown="if(event.key==='Enter')App.sendChat()">
          <button class="chat-send" onclick="App.sendChat()">${I.send}</button>
        </div>
      </div>`;
    this.loadChat();
  },
  async loadChat() {
    try {
      const r = await ClientAPI.messages(this.chatAppId);
      const list = Array.isArray(r) ? r : (r.items || r.messages || []);
      const box = document.getElementById('chatMsgs');
      if (!box) return;
      if (!list.length) {
        box.innerHTML = `<div class="chat-empty">${I.chat}<p>${tt("Savolingizni yozing, javobi shu yerga keladi")}</p></div>`;
      } else {
        box.innerHTML = list.map(m => {
          const mine = m.sender === 'client' || m.from === 'client' || m.is_client;
          return `<div class="chat-bubble ${mine?'mine':'them'}">
            <div class="cb-text">${esc(m.message||m.text||'')}</div>
            <div class="cb-time">${fmtTime(m.created_at||m.createdAt)}</div>
          </div>`;
        }).join('');
        box.scrollTop = box.scrollHeight;
      }
    } catch (e) {
      const box = document.getElementById('chatMsgs');
      if (box) box.innerHTML = this.errorBlock(e.message);
    }
  },
  async sendChat() {
    const inp = document.getElementById('chatInp');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    try {
      await ClientAPI.sendMessage(this.chatAppId, text, this.user && this.user.phone);
      this.loadChat();
    } catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // BILDIRISHNOMALAR
  // ============================================================
  async viewNotifications() {
    document.body.className = '';
    this.root.innerHTML = this.topbar('Bildirishnomalar', '/dashboard', '') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div id="notifList">${this.loadingBlock()}</div>
      </div></div>${this.bottomNav('')}`;
    try {
      const r = await ClientAPI.notifications(this.user.phone);
      const list = Array.isArray(r) ? r : (r.items || r.notifications || []);
      const box = document.getElementById('notifList');
      if (!list.length) {
        box.innerHTML = this.emptyBlock(I.bell, 'Bildirishnoma yo\'q', "Polis va to'lov xabarlari shu yerda turadi");
      } else {
        list.sort((a,b)=> new Date(b.created_at||b.createdAt||0) - new Date(a.created_at||a.createdAt||0));
        box.innerHTML = list.map(n => {
          const d = n.data || {};
          const appId = n.app_id || d.app_id, to = appId ? `/status/${appId}` : /^bonus/.test(d.type || n.type || '') ? '/bonus' : d.type === 'garage' && d.plate ? `/cars/${d.plate}` : /^signal/.test(d.type || '') ? '/signal' : '';
          const media = d.image ? `<img class="ni-media" src="${esc(d.image)}" onclick="event.stopPropagation()">`
            : d.video ? `<video class="ni-media" src="${esc(d.video)}" controls onclick="event.stopPropagation()"></video>` : '';
          return `
          <div class="notif-item ${n.is_read?'':'unread'}" ${to?`onclick="App.go('${esc(to)}')"`:''}>
            <div class="ni-ic">${I.bell}</div>
            <div class="ni-body">
              <h4>${esc(plainText(n.title)||'Bildirishnoma')}</h4>
              <p>${esc(plainText(n.message||n.body||''))}</p>
              ${media}
              <span class="ni-time">${fmtDate(n.created_at||n.createdAt)}</span>
            </div>
            ${n.is_read?'':'<span class="ni-dot"></span>'}
          </div>`;
        }).join('');
      }
      // o'qilgan deb belgilash
      ClientAPI.markRead(this.user.phone).catch(()=>{});
      this.notifCount = 0;
    } catch (e) {
      setHTML('notifList', this.errorBlock(e.message));
    }
  },

  // ============================================================
  // PROFIL
  // ============================================================
  viewProfile() {
    document.body.className = '';
    const u = this.user || {};
    const name = u.name || u.full_name || '';
    const accent = this.getAccentPref();
    const ACCENTS = [
      ['green', '#14856A', 'Yashil'],
      ['blue',  '#1768AC', "Ko'k"],
    ];
    this.root.innerHTML = this.topbar('Profil') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div class="ch-prof">
          <div class="ch-avatar">${initials(name, u.phone)}</div>
          <div>
            <div class="ch-prof-n">${esc(name||'Mijoz')}</div>
            <div class="ch-prof-p">${fmtPhone(u.phone||'')}</div>
          </div>
        </div>

        <div class="profile-section">
          <div class="ps-item" onclick="App.go('/cars')">
            <div class="psi-ic" style="color:var(--green-700)">${I.carLine}</div>
            <div class="psi-body"><h4>${tt('Avtomobillarim')}</h4><p>${tt('Muddatlar, polis va eslatmalar')}</p></div>
            ${I.chev}
          </div>
          <div class="ps-item" onclick="App.go('/bonus')">
            <div class="psi-ic" style="color:#8A6A12">${I.earn}</div>
            <div class="psi-body"><h4>${tt('Bonus balansi')}</h4><p id="profBal">${tt("Do'stlarni taklif qiling")}</p></div>
            ${I.chev}
          </div>
          <div class="ps-item" onclick="App.editProfile()">
            <div class="psi-ic" style="color:var(--green-700)">${I.edit}</div>
            <div class="psi-body"><h4>${tt("Ma'lumotlarni tahrirlash")}</h4><p>${tt('Ism va aloqa')}</p></div>
            ${I.chev}
          </div>
          ${this.canInstall() ? `<div class="ps-item" onclick="App.installApp()">
            <div class="psi-ic" style="color:var(--blue)">${I.download}</div>
            <div class="psi-body"><h4>${tt("Ilovani o'rnatish")}</h4><p>${tt('Telefon ekranidan bir bosishda ochiladi')}</p></div>
            ${I.chev}
          </div>` : ''}
          <div class="ps-item" onclick="App.openSupport()">
            <div class="psi-ic" style="color:#6B21A8">${I.help}</div>
            <div class="psi-body"><h4>${tt('Yordam')}</h4><p>${tt('Savol va aloqa')}</p></div>
            ${I.chev}
          </div>
        </div>

        <div class="profile-section appearance-card">
          <h4 class="ps-title">${tt("Ko'rinish")}</h4>
          <div class="appear-row">
            <span class="appear-lab">${tt('Til')}</span>
            <div class="cc-toggle lang-pills">
              <button class="cc-opt ${getLang()==='uz'?'on':''}" onclick="App.setLang('uz')" data-raw>O'zbek</button>
              <button class="cc-opt ${getLang()==='uzc'?'on':''}" onclick="App.setLang('uzc')" data-raw>Ўзбек</button>
              <button class="cc-opt ${getLang()==='ru'?'on':''}" onclick="App.setLang('ru')" data-raw>Русский</button>
            </div>
          </div>
          <div class="appear-row">
            <span class="appear-lab">${tt('Rang')}</span>
            <div class="accent-swatches">
              ${ACCENTS.map(([id, hex, lab]) => `
                <button class="accent-dot ${accent===id?'sel':''}" style="background:${hex}" onclick="App.setAccent('${id}')" aria-label="${lab}" title="${lab}">${accent===id?I.check:''}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <button class="btn btn-ghost btn-block btn-danger" onclick="App.confirmLogout()">${I.logout} ${tt('Chiqish')}</button>
        <button type="button" class="link-btn" onclick="App.askDelete()">${tt("Hisobni o'chirish")}</button>
      </div></div>${this.bottomNav('profile')}`;
    this.fillProfileBonus();
  },
  // Bonus balansi — sahifa darhol chiziladi, bu keyin to'ladi
  async fillProfileBonus() {
    if (!this.user || !this.user.phone) return;
    try {
      const ub = await ClientAPI.refUser(this.user.phone);
      const bEl = document.getElementById('profBal');
      if (bEl) bEl.textContent = fmtSom(ub.balance || 0);
    } catch (e) { /* ixtiyoriy */ }
  },
  setLang(l) {
    setLangPref(l);
    this.route();
  },
  editProfile() {
    const u = this.user || {};
    const name = u.name || u.full_name || '';
    showModal(`
      <h3 class="modal-title">${tt("Ma'lumotlarni tahrirlash")}</h3>
      <div class="field"><label>${tt('Ism va familiya')}</label>
        <input class="inp" id="pf_name" value="${esc(name)}"></div>
      <div class="field"><label>${tt('Telefon')}</label>
        <input class="inp" value="${fmtPhone(u.phone||'')}" disabled></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor')}</button>
        <button class="btn btn-primary" id="pfSave" onclick="App.saveProfile()">${tt('Saqlash')}</button>
      </div>`);
  },
  async saveProfile() {
    const name = document.getElementById('pf_name').value.trim();
    if (!name) return toast(tt('Ismni kiriting'), 'err');
    const btn = document.getElementById('pfSave');
    setLoading(btn, true);
    try {
      await ClientAPI.updateMe({ name, full_name: name });
      this.user.name = name; this.user.full_name = name;
      localStorage.setItem(LS.CLIENT_USER, JSON.stringify(this.user));
      closeModal();
      toast(tt('Saqlandi'), 'ok');
      this.viewProfile();
    } catch (e) { setLoading(btn, false); toast(e.message, 'err'); }
  },
  openSupport() {
    const tg = (this.appSettings && this.appSettings.contact_admin_tg_url) || BOT_LINK;
    showModal(`
      <h3 class="modal-title">${tt('Yordam')}</h3>
      <button class="support-link support-ai" onclick="App.openAI()"><span class="op-face">${opFace()}</span><span>${tt('AI operator')}<small>${tt('Darhol javob beradi')}</small></span></button>
      <a class="support-link support-tg" href="${tg}" target="_blank" rel="noopener">${telegramLogoSVG()}<span>${tt('Telegram orqali yozish')}</span></a>
      <a class="support-link" href="tel:+998907772477">${I.phone}<span>+998 90 777 24 77</span></a>
      <div class="modal-actions"><button class="btn btn-ghost btn-block" onclick="closeModal()">${tt('Yopish')}</button></div>`);
  },
  confirmLogout() {
    showModal(`
      <h3 class="modal-title">${tt('Hisobdan chiqasizmi?')}</h3>
      <p class="modal-p">${tt('Arizalaringiz joyida qoladi, keyin yana kirsangiz bo\'ladi.')}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor')}</button>
        <button class="btn btn-danger-solid" onclick="closeModal();App.logout()">${tt('Chiqish')}</button>
      </div>`);
  },

  // ---------- HISOBNI O'CHIRISH (serverda: services/accountDelete.js) ----------
  async askDelete() {
    const shell = (body) => showModal(`<h3 class="modal-title">${tt("Hisobni o'chirasizmi?")}</h3><div id="delBox">${body}</div>`);
    const close = `<div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Yopish')}</button></div>`;
    shell(this.loadingBlock());
    let d;
    try { d = await ClientAPI.deleteInfo(); } catch (e) { return document.getElementById('delBox') && shell(`<p class="modal-p">${esc(tt(e.message))}</p>${close}`); }
    if (!document.getElementById('delBox')) return; // kutib turganda yopib qo'ygan
    if (d.block) return shell(`<div class="hint-row ask">${I.clock}<span>${esc(tt(d.block))}</span></div>${close}`);
    const n = (t, x) => tt(t).replace('{n}', x);
    shell(`<p class="modal-p">${tt("Quyidagilar butunlay o'chadi, qaytarib bo'lmaydi:")}</p>
      <ul class="del-list">
        <li>${tt('ismingiz, telefoningiz, mashinalaringiz va arizalaringiz')}</li>
        ${d.policies ? `<li>${n("polis fayllari: {n} ta. Kerak bo'lsa, avval yuklab oling", d.policies)}</li>` : ''}
        ${d.open ? `<li>${n("ochiq arizalar: {n} ta. To'lagan bo'lsangiz, avval polis chiqishini kuting", d.open)}</li>` : ''}
        ${d.bonus ? `<li>${n(d.payout ? "bonus: {n}. Kartaga so'raganingiz ham bekor bo'ladi" : 'bonus: {n}', fmtSom(d.bonus))}</li>` : ''}
      </ul>
      <p class="modal-p">${tt('Olgan polislaringiz amal qilaveradi.')} <a href="hisobni-ochirish.html">${tt('Batafsil')}</a></p>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor')}</button>
        <button class="btn btn-danger-solid" id="delBtn" onclick="App.deleteAccount()">${tt("Ha, o'chirish")}</button>
      </div>`);
  },
  async deleteAccount() {
    const btn = document.getElementById('delBtn');
    setLoading(btn, true);
    try { await ClientAPI.deleteMe(); } catch (e) { setLoading(btn, false); return toast(tt(e.message), 'err'); }
    closeModal();
    this.draft = null; this.loginPhone = this.loginFullPhone = '';
    [LS.DRAFT, 'oson_ref', 'oson_ad'].forEach((k) => localStorage.removeItem(k));
    this.logout();
    toast(tt("Hisobingiz o'chirildi"), 'ok');
  },

  // ============================================================
  // YORDAMCHI BLOKLAR
  // ============================================================
  // Rasm yuklash zonasi uchun ikkita aniq tugma:
  //  • "Kamera"  — ilova ichidagi HAQIQIY kamerani ochadi (getUserMedia orqali).
  //    Bu capture="environment" hint'iga tayanmaydi — ba'zi brauzerlar (masalan
  //    Telegram ichki brauzeri) uni e'tiborsiz qoldirib, galereyani ochadi.
  //  • "Galereya" — xotiradan rasm tanlaydi (oddiy fayl input).
  // camId endi ishlatilmaydi (moslik uchun parametr qoldirildi).
  uzCamButton(camId, onchangeExpr, galId, kind) {
    return `<div class="uz-actions">
        <button type="button" class="uz-act-btn cam" onclick="event.stopPropagation();App.openCamera(function(event){ ${onchangeExpr} }${CAM_HINT[kind] ? `,'${kind}'` : ''})">${I.camera}<span>${tt("Kamera")}</span></button>
        <button type="button" class="uz-act-btn gal" onclick="event.stopPropagation();document.getElementById('${galId}').click()">${I.upload}<span>${tt("Galereya")}</span></button>
      </div>`;
  },

  // Ilova ichidagi kamera (getUserMedia). Rasm olingach, mavjud onchange
  // handleriga sintetik hodisa ({target:{files:[file]}}) bilan uzatiladi —
  // shuning uchun siqish/OCR/preview mantiqi o'zgarishsiz ishlaydi.
  openCamera(onCapture, kind) {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return this._legacyCapture(onCapture);

    let root = document.getElementById('cam-root');
    if (!root) { root = document.createElement('div'); root.id = 'cam-root'; document.body.appendChild(root); }
    root.innerHTML = `
      <style>
        .cam-overlay{position:fixed;inset:0;z-index:99999;background:#000;display:flex;flex-direction:column}
        .cam-video{flex:1;width:100%;min-height:0;object-fit:cover;background:#000}
        .cam-hint{position:absolute;top:calc(16px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);color:#fff;font-size:15px;font-weight:600;white-space:nowrap;background:rgba(0,0,0,.55);padding:8px 16px;border-radius:99px}
        .cam-bar{display:flex;align-items:center;justify-content:space-between;padding:22px 30px calc(26px + env(safe-area-inset-bottom));background:#000;gap:20px}
        .cam-shot{width:74px;height:74px;border-radius:50%;background:#fff;border:5px solid rgba(255,255,255,.35);cursor:pointer;flex-shrink:0;transition:transform .1s}
        .cam-shot:active{transform:scale(.92)}
        .cam-btn{width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.16);border:none;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
        .cam-btn svg{width:24px;height:24px}
      </style>
      <div class="cam-overlay">
        <div class="cam-hint">${tt(CAM_HINT[kind] || "Hujjatni ramkaga to'liq joylang")}</div>
        <video class="cam-video" autoplay playsinline muted></video>
        <div class="cam-bar">
          <button class="cam-btn cam-cancel" type="button" aria-label="Bekor">${I.x}</button>
          <button class="cam-shot" type="button" aria-label="Suratga olish"></button>
          <button class="cam-btn cam-flip" type="button" aria-label="Kamerani almashtirish">${I.refresh}</button>
        </div>
      </div>`;

    const video = root.querySelector('.cam-video'), hint = root.querySelector('.cam-hint'), shot = root.querySelector('.cam-shot');
    // O'lcham so'ralmasa brauzer 640x480 beradi va hujjat xira chiqadi. Android'da rasm alohida (takePhoto) to'liq
    // o'lchamda olinadi, iPhone'da kadrning o'zi olinadi — shuning uchun u yerda 4K so'raladi.
    const still = typeof ImageCapture !== 'undefined' && !!ImageCapture.prototype.takePhoto;
    const size = still ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 3840 }, height: { ideal: 2160 } };
    let stream = null, facing = 'environment', turn = 0, busy = false;
    const track = () => stream && stream.getVideoTracks()[0];
    const caps = () => { const t = track(); try { return (t && t.getCapabilities && t.getCapabilities()) || {}; } catch (e) { return {}; } };
    const focus = async (mode, extra) => {
      if (!(caps().focusMode || []).includes(mode)) return false;
      try { await track().applyConstraints({ advanced: [{ focusMode: mode, ...extra }] }); return true; } catch (e) { return false; }
    };
    const stop = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } };
    const close = () => { turn++; stop(); root.innerHTML = ''; };
    const start = async () => {
      const my = ++turn;
      stop();
      const open = (video) => md.getUserMedia({ video, audio: false });
      let st;
      try {
        try { st = await open({ facingMode: { ideal: facing }, ...size }); }
        catch (e) {
          if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw e;
          st = await open({ facingMode: { ideal: facing } });
        }
      } catch (e) {
        if (my !== turn) return;
        close();
        toast('Kameraga ruxsat berilmadi. Galereyadan tanlang', 'error');
        return this._legacyCapture(onCapture);
      }
      if (my !== turn) return st.getTracks().forEach(t => t.stop()); // shu orada yopilgan
      stream = st;
      // Ba'zi Android'larda fokuslay olmaydigan qo'shimcha (keng/makro) linza ochiladi — asosiysiga o'tamiz
      if (facing === 'environment' && Array.isArray(caps().focusMode) && !caps().focusMode.includes('continuous')) {
        const main = (await md.enumerateDevices().catch(() => [])).find(d => d.kind === 'videoinput' && /\b0, facing back/i.test(d.label));
        if (my !== turn) return;
        if (main && main.deviceId !== track().getSettings().deviceId) {
          stop();
          try { st = await open({ deviceId: { exact: main.deviceId }, ...size }); }
          catch (e) { st = await open({ facingMode: { ideal: facing } }).catch(() => null); }
          if (my !== turn || !st) { if (st) st.getTracks().forEach(t => t.stop()); return; }
          stream = st;
        }
      }
      video.srcObject = stream;
      focus('continuous');
    };
    const done = (blob) => {
      const file = new File([blob], `photo_${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
      close();
      try { onCapture({ target: { files: [file] } }); } catch (e) {}
    };
    const grab = () => new Promise((ok) => {
      const w = video.videoWidth, h = video.videoHeight;
      if (!stream || !w || !h) return ok(null);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(video, 0, 0, w, h);
      canvas.toBlob(ok, 'image/jpeg', 0.95);
    });
    root.querySelector('.cam-cancel').onclick = close;
    root.querySelector('.cam-flip').onclick = () => { if (busy) return; facing = facing === 'environment' ? 'user' : 'environment'; start(); };
    // Ekranga bosilsa, kamera qayta fokuslanadi
    video.onclick = async () => { if (!busy && await focus('single-shot')) setTimeout(() => { if (!busy) focus('continuous'); }, 2500); };
    shot.onclick = async () => {
      if (busy || !stream || !video.videoWidth) return;
      busy = true; shot.disabled = true; shot.style.opacity = .5;
      hint.textContent = tt('Qimirlatmang...');
      const my = turn, frame = await grab(); // zaxira: to'liq rasm olinmasa shu kadr ishlatiladi
      let blob = null;
      if (still) {
        try {
          blob = await Promise.race([new ImageCapture(track()).takePhoto(), new Promise((r) => setTimeout(() => r(null), 5000))]);
          if (blob && blob.size < 20000) blob = null;
        } catch (e) { blob = null; }
      }
      if (my !== turn) return;
      if (blob || frame) return done(blob || frame);
      busy = false; shot.disabled = false; shot.style.opacity = '';
      hint.textContent = tt("Hujjatni ramkaga to'liq joylang");
      toast(tt('Rasm olinmadi, qayta urining'), 'error');
    };
    start();
  },

  // Zaxira: getUserMedia mavjud bo'lmasa — eski capture-input usuli
  _legacyCapture(onCapture) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.setAttribute('capture', 'environment');
    inp.style.display = 'none';
    inp.onchange = (e) => { try { onCapture(e); } finally { inp.remove(); } };
    document.body.appendChild(inp);
    inp.click();
  },
  loadingBlock() { return `<div class="load-block"><div class="spinner"></div></div>`; },
  emptyBlock(icon, title, sub, btnText, btnAction) {
    return `<div class="empty-block">
      <div class="eb-ic">${icon}</div>
      <h3>${tt(title)}</h3><p>${tt(sub)}</p>
      ${btnText?`<button class="btn btn-primary" onclick="${btnAction}">${tt(btnText)}</button>`:''}
    </div>`;
  },
  errorBlock(msg) {
    return `<div class="empty-block">
      <div class="eb-ic err">${I.x}</div>
      <h3>${tt('Ochilmadi')}</h3><p>${esc(tt(msg||"Qaytadan urinib ko'ring"))}</p>
      <button class="btn btn-ghost" onclick="App.route()">${I.refresh} ${tt('Qayta yuklash')}</button>
    </div>`;
  },
};
