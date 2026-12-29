/* ============================================================
   ADMIN PANEL (SPA)
   ============================================================ */

const Admin = {
  root: null,
  admin: null,
  apps: [],
  filter: 'act',
  pollTimer: null,

  async init() {
    this.root = document.getElementById('admin');
    const inTg = await this.loadTg();
    const a = localStorage.getItem(LS.ADMIN_USER);
    if (a) { try { this.admin = JSON.parse(a); } catch {} }
    if (inTg) await this.tgAuto();
    window.addEventListener('hashchange', () => this.route());
    // Token yaroqsiz (401) bo'lsa — tozalab, login'ga qaytaramiz (osilib qolmasligi uchun)
    window.addEventListener('oson:session-expired', () => {
      if (this._sessionEnding) return;
      if (localStorage.getItem(LS.ADMIN_TOKEN)) {
        this._sessionEnding = true;
        this.stopPolling();
        toast('Sessiya muddati tugadi. Iltimos, qaytadan kiring.', 'err');
        localStorage.removeItem(LS.ADMIN_TOKEN);
        localStorage.removeItem(LS.ADMIN_USER);
        this.admin = null;
        this.go('/login');
        setTimeout(() => { this._sessionEnding = false; }, 1500);
      }
    });
    this.route();
    this.startIdleWatch();
    if (this.isAuthed()) this.initSocket();
  },

  // === TELEGRAM ICHIDA (botdagi /admin tugmasi) ===
  tg() { const t = window.Telegram && window.Telegram.WebApp; return t && t.initData ? t : null; },
  // Telegram kutubxonasi faqat panel Telegram ichida ochilganda yuklanadi
  async loadTg() {
    let saved = false;
    try { saved = !!sessionStorage.getItem('__telegram__initParams'); } catch {}
    if (!/tgWebAppData=/.test(location.hash) && !saved) return false;
    await new Promise((res) => {
      const s = document.createElement('script');
      s.src = 'https://telegram.org/js/telegram-web-app.js';
      s.onload = s.onerror = res; setTimeout(res, 8000);
      document.head.appendChild(s);
    });
    const tg = this.tg();
    if (/tgWebAppData=/.test(location.hash)) history.replaceState(null, '', location.pathname + '#/apps');
    if (!tg) return false;
    const safe = (fn) => { try { fn(); } catch (e) {} };
    safe(() => tg.ready()); safe(() => tg.expand()); safe(() => tg.disableVerticalSwipes && tg.disableVerticalSwipes());
    // Rasm, chek, to'lov havolalari Telegram orqali ochiladi
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a || a.hasAttribute('download') || !/^https?:$/.test(a.protocol) || (a.origin === location.origin && a.target !== '_blank')) return;
      e.preventDefault();
      safe(() => /^(t\.me|telegram\.me)$/i.test(a.hostname) ? tg.openTelegramLink(a.href) : tg.openLink(a.href));
    }, true);
    return true;
  },
  // Saqlangan sessiya bo'lmasa yoki eskirgan bo'lsa ham Telegram imzosi bilan kiradi
  async tgAuto() {
    try { this.saveAdmin(await AdminAPI.tgWebApp(this.tg().initData)); return true; } catch (e) { this._tgErr = e.message; return false; }
  },

  // === REAL VAQT (Socket.io) — yangi ariza, status, mijoz xabari darhol keladi ===
  async initSocket() {
    if (this._socket) return;
    try {
      const io = await loadSocketIO();
      const socket = io(SOCKET, { transports: ['websocket', 'polling'] });
      this._socket = socket;
      socket.on('connect', () => socket.emit('join_admin', adminToken()));

      socket.on('new_application', (app) => {
        playNotifSound();
        toast(`Yangi ariza: ${app.client_name || app.client_phone || ''}`, 'success');
        if (location.hash.includes('/apps')) this.loadApps(false);
      });
      socket.on('app_updated', (d) => {
        if (location.hash.includes('/apps')) this.loadApps(false);
        if (location.hash === `#/app/${d.app_id}` && this.curAppId === d.app_id) this.viewAppDetail(d.app_id);
      });
      socket.on('client_message', (m) => {
        playNotifSound();
        toast(`Mijozdan yangi xabar`, '');
        if (this.curAppId && location.hash === `#/app/${this.curAppId}`) this.loadAdminChat();
      });
    } catch (e) { /* real vaqt ixtiyoriy */ }
  },

  go(path) { location.hash = path; },
  isAuthed() { return !!localStorage.getItem(LS.ADMIN_TOKEN) && !!this.admin; },

  logout() {
    this.stopPolling();
    localStorage.removeItem(LS.ADMIN_TOKEN);
    localStorage.removeItem(LS.ADMIN_USER);
    this.admin = null;
    // Boshqa xodim shu brauzerda kirsa, oldingisining ma'lumoti qolmasin
    this.apps = []; this.curApp = null; this._actCount = 0; this.filter = 'act'; this._appsSearch = '';
    if (this._socket) { try { this._socket.close(); } catch (e) {} this._socket = null; }
    this.go('/login');
  },

  route() {
    const hash = (location.hash || '#/').slice(1);
    const [path, ...rest] = hash.split('/').filter(Boolean);

    if (path !== 'login' && !this.isAuthed()) { this.stopPolling(); return this.viewLogin(); }
    window.scrollTo(0, 0);

    switch (path) {
      case undefined: case '': return this.go('/apps');
      case 'login':   this.stopPolling(); return this.viewLogin();
      case 'dashboard': return this.viewDashboard();
      case 'apps':    return this.viewApps();
      case 'app':     return this.viewAppDetail(rest[0]);
      case 'payroll': return this.viewPayroll();
      case 'staff':   return this.viewStaff();
      case 'bonus':   return this.viewBonus();
      case 'broadcast': return this.viewBroadcast();
      case 'errors':  return this.viewErrors();
      case 'settings': return this.viewSettings();
      case 'manage':  return this.viewManage();
      case 'profile': return this.viewProfile();
      default:        return this.go('/apps');
    }
  },

  // ============================================================
  // LOGIN
  // ============================================================
  viewLogin() {
    this._tgReq = null;
    document.body.className = 'admin-body admin-login-bg';
    this.root.innerHTML = `
      <div class="admin-login">
        <div class="al-card">
          <div class="al-logo">${logoMarkSVG()}</div>
          <h1>Admin panel</h1>
          <p>Oson Sug'urtam boshqaruv tizimi</p>
          <div class="field" style="margin-top:24px">
            <label>Login</label>
            <input class="inp" id="al_user" placeholder="username" autocomplete="username"
              onkeydown="if(event.key==='Enter')document.getElementById('al_pass').focus()">
          </div>
          <div class="field">
            <label>Parol</label>
            <input class="inp" id="al_pass" type="password" placeholder="••••••••" autocomplete="current-password"
              onkeydown="if(event.key==='Enter')Admin.doLogin()">
          </div>
          <button class="btn btn-primary btn-block btn-lg" id="al_btn" style="margin-top:20px" onclick="Admin.doLogin()">
            Kirish
          </button>
          <div class="al-or"><span>yoki</span></div>
          <button class="btn btn-tg btn-block btn-lg" id="al_tg" onclick="Admin.tgLogin()">${telegramLogoSVG()} <span>Telegram orqali kirish</span></button>
        </div>
        <p class="al-foot">© 2026 «EVAZ» MChJ</p>
      </div>`;
  },

  // Bosh admin: sahifadagi raqamni botda tanlaydi va parolsiz kiradi
  async tgLogin() {
    const btn = document.getElementById('al_tg');
    setLoading(btn, true, 'Kutib turing...');
    if (this.tg() && await this.tgAuto()) return this.afterLogin();
    try {
      this._tgReq = await AdminAPI.tgStart();
    } catch (e) {
      setLoading(btn, false);
      return toast(e.message || 'Xatolik yuz berdi', 'err');
    }
    this.renderTgWait();
    this.pollTg();
  },
  renderTgWait() {
    const r = this._tgReq;
    this.root.innerHTML = `
      <div class="admin-login">
        <div class="al-card">
          <div class="al-logo">${logoMarkSVG()}</div>
          <h1>Telegram orqali kirish</h1>
          <p>Botda shu raqamni tanlang</p>
          <div class="al-num" id="al_num">${esc(String(r.num))}</div>
          <a class="btn btn-tg btn-block btn-lg" href="${BOT_LINK}?start=${esc(r.start)}" target="_blank" rel="noopener">${telegramLogoSVG()} <span>Botni ochish</span></a>
          <p class="al-hint">Botda «Boshlash» (Start) chiqsa, uni bosing. Raqamni tanlagach shu sahifaga qayting, panel o'zi ochiladi.</p>
          <button class="btn btn-ghost btn-block" style="margin-top:14px" onclick="Admin.viewLogin()">Orqaga</button>
        </div>
        <p class="al-foot">© 2026 «EVAZ» MChJ</p>
      </div>`;
  },
  pollTg() {
    clearTimeout(this._tgT);
    const id = this._tgReq && this._tgReq.id;
    const again = () => { this._tgT = setTimeout(tick, 2000); };
    const tick = async () => {
      if (!this._tgReq || this._tgReq.id !== id) return;
      if (!document.getElementById('al_num')) { this._tgReq = null; return; }
      let r;
      try { r = await AdminAPI.tgCheck(id); } catch (e) { return again(); }
      if (!this._tgReq || this._tgReq.id !== id) return;
      if (r.state === 'new') return again();
      this._tgReq = null;
      if (r.state === 'ok') return this.finishAdminLogin(r);
      toast(r.state === 'no' ? 'Kirish rad etildi' : 'Vaqt tugadi, qaytadan bosing', 'err');
      this.viewLogin();
    };
    again();
  },

  async doLogin() {
    const username = document.getElementById('al_user').value.trim();
    const password = document.getElementById('al_pass').value;
    if (!username || !password) return toast('Login va parolni kiriting', 'err');
    const btn = document.getElementById('al_btn');
    setLoading(btn, true, 'Kirish...');
    try {
      const r = await AdminAPI.login(username, password);
      if (r && r.needs_2fa) {
        this._2faChallenge = r.challenge;
        this.render2fa();
        return;
      }
      this.finishAdminLogin(r);
    } catch (e) {
      setLoading(btn, false);
      toast(e.message || 'Login yoki parol xato', 'err');
    }
  },

  saveAdmin(r) {
    localStorage.setItem(LS.ADMIN_TOKEN, r.token);
    this.admin = r.admin;
    localStorage.setItem(LS.ADMIN_USER, JSON.stringify(r.admin));
  },
  finishAdminLogin(r) { this.saveAdmin(r); this.afterLogin(); },
  afterLogin() {
    if (this._resetIdle) this._resetIdle();
    this.initSocket();
    if (location.hash === '#/apps') this.route(); else this.go('/apps');
  },

  // 2FA — Telegram'ga yuborilgan kodni so'rash
  render2fa() {
    document.body.className = 'admin-body admin-login-bg';
    this.root.innerHTML = `
      <div class="admin-login">
        <div class="al-card">
          <div class="al-logo">${logoMarkSVG()}</div>
          <h1>Tasdiqlash</h1>
          <p>Telegram'ingizga yuborilgan 6 xonali kodni kiriting</p>
          <div class="field" style="margin-top:24px">
            <label>Tasdiqlash kodi</label>
            <input class="inp" id="al_2fa" inputmode="numeric" maxlength="6" placeholder="______" autocomplete="one-time-code"
              onkeydown="if(event.key==='Enter')Admin.verify2fa()">
          </div>
          <button class="btn btn-primary btn-block btn-lg" id="al_2fa_btn" style="margin-top:20px" onclick="Admin.verify2fa()">
            Tasdiqlash
          </button>
          <button class="btn btn-ghost btn-block" style="margin-top:10px" onclick="Admin.viewLogin()">Orqaga</button>
        </div>
        <p class="al-foot">© 2026 «EVAZ» MChJ</p>
      </div>`;
    setTimeout(() => { const el = document.getElementById('al_2fa'); if (el) el.focus(); }, 60);
  },

  async verify2fa() {
    const code = (document.getElementById('al_2fa').value || '').trim();
    if (code.length !== 6) return toast('6 xonali kodni kiriting', 'err');
    const btn = document.getElementById('al_2fa_btn');
    setLoading(btn, true, 'Tekshirilmoqda...');
    try {
      const r = await AdminAPI.login2fa(this._2faChallenge, code);
      this._2faChallenge = null;
      this.finishAdminLogin(r);
    } catch (e) {
      setLoading(btn, false);
      toast(e.message || 'Kod xato', 'err');
    }
  },

  // === AVTO-LOGOUT — xavfsizlik uchun uzoq harakatsizlikda chiqish ===
  _idleMs: 20 * 60 * 1000,
  startIdleWatch() {
    if (this._idleBound) return;
    this._idleBound = true;
    this._resetIdle = () => {
      clearTimeout(this._idleT);
      if (this.isAuthed()) this._idleT = setTimeout(() => this.idleLogout(), this._idleMs);
    };
    ['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach(ev =>
      window.addEventListener(ev, this._resetIdle, { passive: true }));
    this._resetIdle();
  },
  idleLogout() {
    if (!this.isAuthed()) return;
    toast('Xavfsizlik uchun avtomatik chiqildi (uzoq harakatsizlik).', 'err');
    this.logout();
  },

  // ============================================================
  // QOBIG' (sidebar + topbar)
  // ============================================================
  perms() { return (this.admin && this.admin.permissions) || []; },
  can(p) { return this.admin && (this.admin.role === 'head' || this.perms().includes(p)); },

  // Boshqaruv sahifasidagi bo'limlar (kundalik ishda kerak emaslari shu yerda)
  manageItems() {
    const head = this.admin.role === 'head', it = [], old = [];
    if (head || this.can('manage_employees')) old.push({ k: 'staff', old: 1, ic: I.users, lab: 'Xodimlar', sub: "Qo'shish, bo'shatish, natijalar" });
    if (head || this.can('view_payroll') || this.can('manage_payroll')) old.push({ k: 'payroll', old: 1, ic: I.wallet, lab: 'Ish haqi', sub: "Hisoblangan va to'lanmagan" });
    if (!this.robotMode()) it.push(...old);
    if (head) it.push(
      { k: 'bonus', ic: I.gift, lab: 'Mijoz bonuslari', sub: "To'lash, stavkalar, darajalar" },
      { k: 'broadcast', ic: I.bell, lab: 'Ommaviy xabar', sub: 'Barcha mijozlarga yuborish' },
      { k: 'settings', ic: I.settings, lab: 'Sozlamalar', sub: 'Ish tartibi, xavfsizlik, sharhlar' },
      { k: 'errors', ic: I.warn, lab: 'Texnik xatolar', sub: 'Mijoz ilovasidagi xatolar' });
    if (this.robotMode()) it.push(...old); // robot ishlaydi: xodim bo'limlari pastda, yig'ilgan holda
    return it;
  },
  // ERSP_AUTO=1: arizalarni robot yuritadi, xodimga biriktirilmaydi. Oxirgi holat eslab qolinadi (birinchi chizishda kerak)
  robotMode() {
    if (this._erspSt) return !!this._erspSt.auto;
    try { return localStorage.getItem('oson_robot') !== '0'; } catch { return true; }
  },
  setErsp(srv) {
    this._erspSt = srv;
    if (srv) try { localStorage.setItem('oson_robot', srv.auto ? '1' : '0'); } catch {}
  },
  robotBadge() {
    const s = this._erspSt;
    const [c, t] = !s ? ['', 'Robot'] : !s.configured ? ['busy', 'Robot sozlanmagan'] : s.dryRun ? ['busy', 'Robot sinovda'] : ['online', 'Robot ishlayapti'];
    return `<div class="adm-work adm-robot"><span class="adm-work-dot ${c}"></span><b>${t}</b></div>`;
  },
  shell(active, content) {
    const items = this.manageItems(), sub = items.find(x => x.k === active);
    const nav = [
      { k: 'apps', ic: I.inbox, lab: 'Arizalar', path: '/apps' },
      { k: 'dashboard', ic: I.chart, lab: 'Statistika', path: '/dashboard' },
    ];
    if (items.length) nav.push({ k: 'manage', ic: I.settings, lab: 'Boshqaruv', path: '/manage' });
    else if (this.admin.role === 'worker') nav.push({ k: 'payroll', ic: I.wallet, lab: 'Ish haqi', path: '/payroll' });
    nav.push({ k: 'profile', ic: I.user, lab: 'Profil', path: '/profile' });
    const on = sub ? 'manage' : active, name = this.admin.full_name || this.admin.username;
    const work = this.admin.work_status || 'offline';
    const workSel = this.robotMode() ? this.robotBadge() : `<label class="adm-work"><span class="adm-work-dot ${work}"></span>
      <select class="adm-work-sel" aria-label="Ish holati" onchange="Admin.setWork(this.value)">
        ${[['online', 'Ishdaman'], ['busy', 'Bandman'], ['offline', 'Dam olmoqdaman']].map(([v, l]) => `<option value="${v}" ${work === v ? 'selected' : ''}>${l}</option>`).join('')}
      </select></label>`;
    return `
      <div class="adm-layout">
        <aside class="adm-side">
          <div class="adm-brand"><div class="adm-brand-logo">${logoMarkSVG()}</div><b>Oson Sug'urtam</b></div>
          ${workSel}
          <nav class="adm-nav" aria-label="Asosiy bo'limlar">
            ${nav.map(n => `<a href="#${n.path}" class="${on === n.k ? 'on' : ''}"${on === n.k ? ' aria-current="page"' : ''}>${n.ic}<span>${n.lab}</span>${n.k === 'apps' ? `<i class="nav-count">${this._actCount || ''}</i>` : ''}</a>`).join('')}
          </nav>
          <div class="adm-user"><div class="adm-user-av">${esc(initials(name))}</div><div><b>${esc(name)}</b><span>${this.roleLabel(this.admin.role)}</span></div></div>
        </aside>
        <main class="adm-content ${sub || active === 'profile' ? 'narrow' : ''}">
          ${sub ? `<button class="adm-back" onclick="Admin.go('/manage')">${I.arrowLeft}<span>Boshqaruv</span></button>` : ''}
          ${content}
        </main>
      </div>`;
  },
  viewManage() {
    document.body.className = 'admin-body';
    this.root.innerHTML = this.shell('manage', `
      <h1 class="adm-h1">Boshqaruv</h1>
      ${(() => {
        const all = this.manageItems(), off = this.robotMode() ? all.filter(x => x.old) : [], main = all.filter(x => !off.includes(x));
        const list = (l) => `<div class="mg-list">${l.map(x => `
        <a class="mg-row" href="#/${x.k}"><span class="mg-ic">${x.ic}</span><span class="mg-t"><b>${x.lab}</b><span>${x.sub}</span></span>${I.arrowRight}</a>`).join('')}</div>`;
        return (main.length ? list(main) : '') + (off.length ? (main.length ? `<details class="adm-card ad-more mg-old"><summary>Xodimlar bilan ishlash</summary>${list(off)}</details>` : list(off)) : '');
      })()}`);
  },
  // Uzun sahifani bo'limlarga ajratish: kartada data-g, tanlangani ko'rinadi
  _tab: {},
  tabs(page, items, content) {
    if (!items.some(([k]) => k === this._tab[page])) this._tab[page] = items[0][0];
    return `<div class="q-tabs" id="pgTabs">${items.map(([k, l]) => `<button data-k="${k}" class="${this._tab[page] === k ? 'on' : ''}" onclick="Admin.setTab('${page}','${k}')">${l}</button>`).join('')}</div>
      <div id="pgBox" data-tab="${this._tab[page]}">${content}</div>`;
  },
  setTab(page, k) {
    this._tab[page] = k;
    document.querySelectorAll('#pgTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
    document.getElementById('pgBox').dataset.tab = k;
  },

  roleLabel(r) {
    return { head:'Bosh admin', worker:'Xodim', operator:'Operator', accountant:'Buxgalter', recruiter:'HR menejer', executive:'Menejer' }[r] || r;
  },
  ROLES: [
    { id:'worker', label:'Xodim' },
    { id:'recruiter', label:"HR menejer (yollash/bo'shatish huquqi bilan)" },
    { id:'accountant', label:'Buxgalter' },
    { id:'executive', label:'Menejer (kuzatuvchi)' },
  ],
  // Bosh admin bo'lmagan menejer (masalan HR menejer) faqat shu rollarni
  // yarata/tahrirlay oladi — buxgalter va menejer faqat bosh admin tomonidan
  ROLES_NONHEAD: [
    { id:'worker', label:'Xodim' },
    { id:'recruiter', label:"HR menejer (yollash/bo'shatish huquqi bilan)" },
  ],

  async setWork(status) {
    try {
      await AdminAPI.setWorkStatus(status);
      this.admin.work_status = status;
      localStorage.setItem(LS.ADMIN_USER, JSON.stringify(this.admin));
      document.querySelectorAll('.adm-work-dot').forEach(d => { d.className = 'adm-work-dot ' + status; });
      toast('Holat yangilandi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // STATISTIKA (dashboard)
  // ============================================================
  async viewDashboard() {
    document.body.className = 'admin-body';
    this.root.innerHTML = this.shell('dashboard', this.loadingBlock());
    try {
      const s = await req('/stats', { token: adminToken() });
      const funnel = await req('/analytics/funnel', { token: adminToken() }).catch(() => null);
      let owed = '';
      if (this.admin.role === 'head') {
        const [pr, rb] = await Promise.all([
          req('/payroll', { token: adminToken() }).catch(() => null),
          req('/referral/admin/overview', { token: adminToken() }).catch(() => null),
        ]);
        const line = (path, lab, v) => v > 0 ? `<a class="mg-row" href="#${path}"><span class="mg-t"><b>${lab}</b></span><b class="owed">${fmtSom(v)}</b>${I.arrowRight}</a>` : '';
        const rows = line('/payroll', "Xodimlarga to'lanmagan", (pr && pr.totals && pr.totals.total_unpaid) || 0)
          + line('/bonus', "Mijozlarga to'lanmagan bonus", (rb && rb.total_unpaid) || 0);
        if (rows) owed = `<div class="mg-list" style="margin-bottom:18px">${rows}</div>`;
      }
      // Umumiy tushum/daromad — faqat bosh admin (backend shunga qarab yuboradi)
      const hasFinance = s.totalRevenue !== undefined;
      const content = `
        <h1 class="adm-h1">Statistika</h1>
        <div class="stat-grid">
          ${this.statCard('Bugungi arizalar', s.todayCount || 0)}
          ${this.statCard('Jami arizalar', s.total || 0)}
          ${hasFinance ? this.statCard('Jami tushum', s.totalRevenue || 0, true) + this.statCard('Jami daromad', s.totalIncome || 0, true) : ''}
        </div>
        ${owed}
        ${s.byDay && s.byDay.length ? `<div class="adm-card"><h3 class="adm-card-title">So'nggi 7 kun, arizalar soni</h3><div class="day-chart">${this.renderDayChart(s.byDay)}</div></div>` : ''}
        ${funnel ? this.renderReachCard(funnel) : ''}
        <details class="adm-card ad-more"><summary>Holatlar bo'yicha</summary><div class="status-bars">${this.renderStatusBars(s.byStatus || {}, s.total || 1)}</div></details>
        ${funnel ? this.renderFunnelCard(funnel) : ''}`;
      this.root.innerHTML = this.shell('dashboard', content);
    } catch (e) {
      this.root.innerHTML = this.shell('dashboard', this.errorBlock(e.message));
    }
  },
  statCard(label, value, isCurrency) {
    return `<div class="stat-card"><div class="sc-lab">${label}</div><div class="sc-val">${isCurrency ? fmtSom(value) : value}</div></div>`;
  },
  renderStatusBars(byStatus, total) {
    const order = Object.keys(STATUS_LABEL);
    return order.filter(s => byStatus[s]).map(s => {
      const count = byStatus[s] || 0;
      const pct = Math.round((count/total)*100);
      const c = STATUS_COLOR[s] || {bg:'#eee',fg:'#666'};
      return `<div class="sb-row">
        <div class="sb-label"><span class="sb-dot" style="background:${c.fg}"></span>${STATUS_LABEL[s]||s}</div>
        <div class="sb-track"><div class="sb-fill" style="width:${pct}%;background:${c.fg}"></div></div>
        <div class="sb-count">${count}</div>
      </div>`;
    }).join('') || '<p class="muted-text">Ma\'lumot yo\'q</p>';
  },
  renderDayChart(byDay) {
    const max = Math.max(...byDay.map(d => d.count || 0), 1);
    return byDay.slice(-14).map(d => {
      const v = d.count || 0;
      return `<div class="dc-col"><b>${v}</b>
        <div class="dc-bar-wrap"><div class="dc-bar${v ? '' : ' zero'}" style="height:${Math.round((v / max) * 100)}%"></div></div>
        <div class="dc-label">${esc(d.date || d.day || '')}</div>
      </div>`;
    }).join('');
  },
  renderFunnelCard(f) {
    const rows = f.abandoned_by_step || [], max = Math.max(...rows.map(x => x.count), 1);
    if (!rows.length) return '';
    return `<details class="adm-card ad-more"><summary>Tugallanmagan arizalar (${f.abandoned_in_progress || 0})</summary>
      <p class="muted-text" style="margin-bottom:12px">Mijoz qaysi qadamda to'xtagan</p>
      ${rows.map(x => `<div class="funnel-row">
        <div class="funnel-lab"><span>${esc(x.label)}</span><b>${x.count}</b></div>
        <div class="funnel-track"><div class="funnel-fill" style="width:${Math.round((x.count / max) * 100)}%"></div></div>
      </div>`).join('')}</details>`;
  },

  // Har bir qadamga nechta mijoz yetdi — qayerda ko'p to'xtashayotgani shu yerdan ko'rinadi
  renderReachCard(f) {
    const rows = f.reached_by_step || [];
    const top = (rows[0] && rows[0].count) || 0;
    if (!top) return `
      <div class="adm-card">
        <h3 class="adm-card-title">Qadamlar bo'yicha (so'nggi ${f.reached_days || 30} kun)</h3>
        <p class="muted-text">Hali ma'lumot yig'ilmagan — mijozlar ariza to'ldira boshlagach shu yerda ko'rinadi.</p>
      </div>`;
    let prev = top;
    const html = rows.map((r) => {
      const pct = Math.round((r.count / top) * 100);
      const lost = prev > 0 && r !== rows[0] ? Math.round(((prev - r.count) / prev) * 100) : 0;
      prev = r.count;
      return `<div class="funnel-row">
        <div class="funnel-lab"><span>${esc(r.label)}</span><b>${r.count} <span class="muted-text">(${pct}%)</span>${lost >= 20 ? ` <span class="reach-lost">−${lost}%</span>` : ''}</b></div>
        <div class="funnel-track"><div class="funnel-fill" style="width:${pct}%"></div></div>
      </div>`;
    }).join('');
    return `
      <div class="adm-card">
        <h3 class="adm-card-title">Qadamlar bo'yicha (so'nggi ${f.reached_days || 30} kun, noyob mijozlar)</h3>
        ${html}
        <p class="muted-text" style="margin-top:8px;font-size:12px">Qizil — oldingi qadamdan 20%+ yo'qotish: avval shu qadamni soddalashtiring.</p>
      </div>`;
  },

  // ============================================================
  // ARIZALAR — navbat: kim harakat qilishi kerakligiga qarab
  // ============================================================
  _shown: 60,
  // Robot yoza oladigan muddat: 1 yil, 6 oy, 20 kun
  robotTerm(a) { return /^\s*(1\s*yil|6\s*oy|20\s*kun)/i.test(String(a.duration || '')); },
  robotOn() { const s = this._erspSt; return !!(s && s.configured && !s.dryRun); },

  // Portaldagi shartnoma raqami. ersp_miss — robot uni ro'yxatda ketma-ket necha marta topmagani
  contractNo(a) { return /^\d{4,12}$/.test(a.ersp_contract_id || '') ? String(a.ersp_contract_id) : ''; },
  contractGone(a) { return !!this.contractNo(a) && a.status === 'payment_pending' && a.ersp_miss >= 3; },

  // To'lov portalda ko'rinib, 30 daqiqada ham polis kelmagan: endi xodim qarashi kerak
  policyLate(a) { return Date.now() - (a.portal_paid_at || 0) > 30 * 60e3; },

  // Ariza qaysi navbatda: act — operator ishi, wait — mijoz yoki robot navbati, done — tugagan
  queueOf(a) {
    const st = a.status || 'new', es = a.ersp_status;
    const q = (g, t, c) => ({ g, t, c: c || (g === 'act' ? 'act' : g) });
    if (st === 'completed' || st === 'policy_ready') return q('done', 'Polis tayyor');
    if (st === 'rejected' || st === 'cancelled') return q('done', a.client_deleted ? "Mijoz o'chirdi" : a.cancelled_by === 'client' ? 'Mijoz bekor qildi' : 'Rad etilgan', 'off');
    if (st === 'policy_preparing' && a.portal_paid_at && !this.policyLate(a)) return q('wait', "To'landi, robot polisni olyapti");
    if (st === 'paid' || st === 'policy_preparing') return q('act', "To'landi — polis faylini yuklang");
    if (st === 'payment_pending') {
      const no = this.contractNo(a);
      return this.contractGone(a) ? q('wait', `To'lanmagan, № ${no} portalda yo'q`, 'bad') : q('wait', `Mijoz to'lashi kutilmoqda${no ? ` · № ${no}` : ''}`);
    }
    if (es === 'benefit_needed') return q('wait', 'Mijozdan imtiyoz guvohnomasi kutilmoqda');
    if (es === 'created_no_links') return q('act', "Shartnoma yozildi, to'lov havolasi olinmadi", 'bad');
    if (es === 'price_confirm') return q('wait', 'Mijoz yangi narxni tasdiqlashi kerak');
    if (es === 'owner_needed') return q('wait', (a.owner_ask || {}).why === 'holder' ? "Mijozdan mashina egasi kimligi so'raldi" : 'Mijozdan egasining pasporti kutilmoqda');
    if (es === 'license_needed') return q('wait', 'Mijozdan haydovchilik guvohnomasi kutilmoqda');
    if (es === 'tex_needed') return q('wait', 'Mijozdan texpasportning tiniq rasmi kutilmoqda');
    if (st === 'need_more_info') return q('wait', 'Mijozdan hujjat kutilmoqda');
    if (es === 'price_declined') return q('act', 'Mijoz yangi narxga rozi emas', 'bad');
    if (st === 'approved') return q('act', "To'lov havolasini yuboring");
    if (es === 'queued') return q('wait', 'Robot navbatida turibdi');
    if (es === 'running') return q('wait', 'Robot polisni yozmoqda');
    if (es === 'error' && a.ersp_retry_at && a.ersp_wait === 'down') return q('wait', 'Portal yopiq, ochilishi bilan robot yozadi');
    if (es === 'error' && a.ersp_retry_at) return q('wait', `Portal javob bermadi, robot ${new Date(a.ersp_retry_at).toTimeString().slice(0, 5)} da qayta urinadi`);
    if (es === 'error') return q('act', `Robot to'xtadi: ${a.ersp_error || "noma'lum xato"}`, 'bad');
    if (!this.robotTerm(a)) return q('act', `${a.duration || 'Muddat noma\'lum'} — qo'lda yoziladi`);
    if (es === 'dry_run_ok') return q('act', "Sinovdan o'tdi — polisni yozing");
    if (es === 'dry_run_price_mismatch') return q('act', 'Sinovda narx mos kelmadi');
    const since = es === 'benefit_given' ? a.benefit_given_at : es === 'owner_given' ? a.owner_given_at : es === 'license_given' ? a.license_given_at : es === 'tex_given' ? a.tex_given_at : es === 'price_accepted' ? a.price_consent_at : (a.created_at || a.createdAt);
    const fresh = Date.now() - new Date(since || 0).getTime() < 10 * 60000;
    if ((fresh || a.robot_ok) && this._erspSt && this._erspSt.auto && this.robotOn()) return q('wait', 'Robot polisni yozmoqda');
    return q('act', 'Yangi ariza');
  },
  appNum(a) { return a.app_number || a.number || ('#' + String(a.id || a._id || '').slice(-5)); },
  appPlate(a) { return a.tex_plate || a.old_policy_plate || ''; },
  vehicleName(a) { return ((a.vehicle === 'boshqa' && SUBS.find(s => s.id === a.sub)) || {}).short || (VEHICLES.find(v => v.id === a.vehicle) || {}).name || a.vehicle || ''; },

  async viewApps() {
    document.body.className = 'admin-body';
    this._animateApps = true;
    this._appsSig = null;
    this._shown = 60;
    if (!document.getElementById('admAppsList')) {
      this.root.innerHTML = this.shell('apps', `
        <div class="adm-apps-head">
          <h1 class="adm-h1">Arizalar</h1>
          <button class="btn btn-ghost btn-sm" onclick="Admin.exportAppsCSV()">${I.download} Excel</button>
        </div>
        <div class="q-search">${I.search}
          <input class="inp" id="appsSearch" type="search" aria-label="Ariza qidirish" value="${esc(this._appsSearch || '')}" placeholder="Raqam, ism yoki telefon" oninput="Admin.onAppsSearch(this.value)">
        </div>
        <div class="q-tabs" id="admFilters"></div>
        <div id="admAppsList">${this.loadingBlock()}</div>`);
    }
    await this.loadApps(true);
    this.startPolling();
  },

  startPolling() {
    this.stopPolling();
    this.pollTimer = setInterval(() => {
      if (location.hash.includes('/apps')) this.loadApps(false);
    }, 12000);
  },
  stopPolling() { if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; } },

  async loadApps(showLoad) {
    const box = () => document.getElementById('admAppsList');
    if (showLoad && box() && !this.apps.length) box().innerHTML = this.loadingBlock();
    try {
      const [r, srv] = await Promise.all([
        AdminAPI.allApps(),
        this._erspSt || AdminAPI.erspStatus().catch(() => null),
      ]);
      this.setErsp(srv);
      document.querySelectorAll('.adm-robot').forEach(el => { el.outerHTML = this.robotBadge(); });
      this.apps = (r.items || r.apps || (Array.isArray(r) ? r : []));
      this.renderFilters();
      this.renderApps();
    } catch (e) {
      // Fon yangilanishi uzilsa — ko'rinib turgan ro'yxat saqlanadi
      if (box() && !box().querySelector('.q-list')) box().innerHTML = this.errorBlock(e.message);
    }
  },

  renderFilters() {
    const n = { act: 0, wait: 0, done: 0, all: this.apps.length };
    this.apps.forEach(a => { n[this.queueOf(a).g]++; });
    this._actCount = n.act;
    document.querySelectorAll('.nav-count').forEach(el => { el.textContent = n.act || ''; });
    const box = document.getElementById('admFilters');
    if (!box) return;
    box.innerHTML = [['act', 'Yordam kerak'], ['wait', 'Kutilmoqda'], ['done', 'Tugagan'], ['all', 'Hammasi']].map(([k, lab]) => `
      <button class="${this.filter === k ? 'on' : ''}" aria-pressed="${this.filter === k}" onclick="Admin.setFilter('${k}')">${lab}<i>${n[k]}</i></button>`).join('');
  },
  setFilter(f) { this.filter = f; this._shown = 60; this._animateApps = true; this.renderFilters(); this.renderApps(); },
  onAppsSearch(v) { this._appsSearch = v; this._shown = 60; this._appsSig = null; this.renderApps(); },
  showMore() { this._shown += 60; this._appsSig = null; this.renderApps(); },

  // Tanlangan navbat + qidiruv. Qidirilganda navbatdan qat'i nazar hamma arizadan izlanadi.
  appsList() {
    const q = (this._appsSearch || '').trim().toLowerCase();
    let list = this.apps.slice();
    if (q) {
      const dq = /[a-z]/.test(q) ? '' : q.replace(/\D/g, ''), cq = q.replace(/[\s-]/g, '');
      list = list.filter(a => {
        const hay = [a.client_name, a.region, this.appNum(a), a.id || a._id, a.policy_number].map(x => String(x || '').toLowerCase()).join(' ');
        return hay.includes(q) || this.appPlate(a).toLowerCase().replace(/\s/g, '').includes(cq)
          || (dq && String(a.client_phone || '').replace(/\D/g, '').includes(dq));
      });
    } else if (this.filter !== 'all') list = list.filter(a => this.queueOf(a).g === this.filter);
    return list.sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));
  },

  // Qancha vaqtdan beri kutmoqda (faqat tugamagan arizalar)
  slaAge(a) {
    const t = new Date(a.created_at || a.createdAt || 0).getTime();
    if (!t) return '';
    const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
    if (this.queueOf(a).g === 'done') return `<span class="q-age">${fmtDay(t)}</span>`;
    const txt = m < 60 ? `${m} daq` : m < 1440 ? `${Math.floor(m / 60)} soat` : `${Math.floor(m / 1440)} kun`;
    return `<span class="q-age ${m >= 1440 ? 'late' : m >= 180 ? 'warn' : ''}">${txt}</span>`;
  },

  // === CSV EKSPORT (Excel'da ochiladi) — buxgalteriya uchun ===
  _csvDownload(filename, headers, rows) {
    // Mijoz yozgan matn "=" yoki "+" bilan boshlansa, Excel uni formula deb bajarmasin
    const q = (v) => { let s = String(v == null ? '' : v); if (/^[=@\t]|^[+-](?!\d)/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [headers.map(q).join(',')];
    rows.forEach(r => lines.push(r.map(q).join(',')));
    // BOM — Excel UTF-8 (kirill/lotin) to'g'ri ochishi uchun
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
  exportAppsCSV() {
    const list = this.appsList();
    if (!list.length) return toast('Eksport uchun ariza yo\'q', 'err');
    const headers = ['Sana', 'Mijoz', 'Telefon', 'Avto raqami', 'Avto turi', 'Hudud', 'Muddat', 'Narx', 'Daromad', 'Holat', 'Polis raqami'];
    const rows = list.map(a => [
      fmtDate(a.created_at || a.createdAt), a.client_name || '', a.client_phone || '', this.appPlate(a),
      this.vehicleName(a), a.region || '', a.duration || '',
      a.price || 0, a.income || 0, (STATUS_LABEL[a.status] || a.status || ''), a.policy_number || '',
    ]);
    this._csvDownload(`arizalar_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    toast(`${rows.length} ta ariza eksport qilindi`, 'ok');
  },
  async exportBonusCSV() {
    try {
      const ov = await AdminAPI.refOverview(this._bonusSearch || '');
      const items = ov.items || [];
      if (!items.length) return toast('Eksport uchun ma\'lumot yo\'q', 'err');
      const headers = ['Ism', 'Telefon', 'Balans', 'Jami ishlangan', 'To\'langan', 'Do\'stlar'];
      const rows = items.map(u => [u.name || '', u.phone || '', u.balance || 0, u.total_earned || 0, u.paid_total || 0, u.referral_count || 0]);
      this._csvDownload(`bonuslar_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
      toast(`${rows.length} ta yozuv eksport qilindi`, 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },

  renderApps() {
    const box = document.getElementById('admAppsList');
    if (!box) return;
    const list = this.appsList();
    const q = (this._appsSearch || '').trim();
    // Ma'lumot o'zgarmagan bo'lsa qayta chizmaymiz (yangilanishda miltillamasligi uchun)
    const sig = [this.filter, q, this._shown].concat(list.map(a => `${a.id || a._id}:${this.queueOf(a).t}:${a.price}:${this.slaAge(a)}`)).join('|');
    if (sig === this._appsSig && box.children.length) return;
    this._appsSig = sig;
    if (!list.length) {
      box.innerHTML = q ? this.emptyBlock(I.inbox, 'Topilmadi', 'Boshqa raqam, ism yoki telefon yozib ko\'ring')
        : this.filter === 'act' ? this.emptyBlock(I.checkCircle, 'Hammasi bajarilgan', 'Sizdan ish kutayotgan ariza yo\'q. Yangi ariza kelsa, shu yerda chiqadi')
        : this.emptyBlock(I.inbox, 'Arizalar yo\'q', 'Bu bo\'limda hozircha ariza yo\'q');
      return;
    }
    const anim = this._animateApps ? ' anim' : '';
    this._animateApps = false;
    box.innerHTML = `<div class="q-list${anim}">${list.slice(0, this._shown).map(a => this.appRow(a)).join('')}</div>
      ${list.length > this._shown ? `<button class="btn btn-ghost btn-block" style="margin-top:12px" onclick="Admin.showMore()">Yana ko'rsatish (${list.length - this._shown})</button>` : ''}`;
  },
  appRow(a) {
    const q = this.queueOf(a), plate = this.appPlate(a);
    return `
      <button class="q-row" onclick="Admin.go('/app/${esc(a.id || a._id)}')">
        <span class="q-plate">${plate ? plateTag(plate, true) : `<span class="q-noplate">${esc(this.appNum(a))}</span>`}</span>
        <span class="q-who"><b>${esc(a.client_name || 'Mijoz')}</b><span>${esc(fmtPhone(a.client_phone || ''))}</span></span>
        <span class="q-why ${q.c}">${esc(q.t)}</span>
        <span class="q-end"><b>${fmtSom(a.price || 0)}</b>${this.slaAge(a)}</span>
      </button>`;
  },

  // helper bloklar
  loadingBlock() { return `<div class="load-block"><div class="spinner"></div></div>`; },
  emptyBlock(icon, title, sub) {
    return `<div class="empty-block"><div class="eb-ic">${icon}</div><h3>${title}</h3><p>${sub}</p></div>`;
  },
  errorBlock(msg) {
    return `<div class="empty-block"><div class="eb-ic err">${I.x}</div><h3>Xatolik</h3><p>${esc(msg||'')}</p>
      <button class="btn btn-ghost" onclick="Admin.route()">${I.refresh} Qayta</button></div>`;
  },

  // ============================================================
  // ARIZA SAHIFASI: keyingi qadam → ma'lumot → chat → boshqa amallar
  // ============================================================
  async viewAppDetail(id) {
    // Shu ariza ochiq turibdi — faqat o'zgargan joylari yangilanadi (yozilayotgan xabar o'chib ketmaydi)
    const open = document.getElementById('nextBox');
    const silent = !!(open && this.curAppId === id && this.curApp);
    if (!silent) {
      document.body.className = 'admin-body';
      this.stopPolling();
      this.curApp = null;
      this.root.innerHTML = this.shell('apps', `
        <button class="adm-back" onclick="Admin.go('/apps')">${I.arrowLeft}<span>Arizalar</span></button>
        <div id="admDetail">${this.loadingBlock()}</div>`);
      if (!id) { setHTML('admDetail', this.errorBlock('Ariza topilmadi')); return; }
      this.curAppId = id;
    }
    // Javob kelguncha admin boshqa arizaga o'tgan bo'lsa — eski javobni chizmaymiz. Aks holda
    // bir arizaning ma'lumoti ko'rinib, tugma boshqasiga (curAppId) ta'sir qilardi.
    const stillHere = () => this.curAppId === id && location.hash === `#/app/${id}`;
    try {
      const [r, srv] = await Promise.all([AdminAPI.appDetail(id), AdminAPI.erspStatus().catch(() => this._erspSt || null)]);
      if (!stillHere()) return;
      this.curApp = r.app || r;
      this.setErsp(srv);
      document.querySelectorAll('.adm-robot').forEach(el => { el.outerHTML = this.robotBadge(); });
      if (silent && document.getElementById('nextBox')) return this.paintDetail(this.curApp);
      this.renderAppDetail(this.curApp);
      // Maxfiylik auditi — kim mijoz hujjatlarini ochganini yozib qo'yamiz (fon)
      AdminAPI.logView(id).catch(() => {});
    } catch (e) {
      if (!stillHere()) return;
      if (silent) toast(e.message, 'err'); else setHTML('admDetail', this.errorBlock(e.message));
    }
  },

  renderAppDetail(a) {
    const box = document.getElementById('admDetail');
    if (!box) return;
    const phone = a.client_phone || '';
    box.innerHTML = `
      <div class="ad-head">
        ${this.appPlate(a) ? plateTag(this.appPlate(a)) : `<b class="ad-num">${esc(this.appNum(a))}</b>`}
        <div class="ad-who"><b>${esc(a.client_name || 'Mijoz')}</b><span>${esc(fmtPhone(phone))} · ${fmtDate(a.created_at || a.createdAt)}</span></div>
        ${phone ? `<a class="btn btn-ghost btn-sm" href="tel:${esc(phone)}">${I.phone} Qo'ng'iroq</a>` : ''}
      </div>
      <div id="nextBox"></div>
      <div class="adm-detail-grid">
        <div class="adm-detail-col" id="dataBox"></div>
        <div class="adm-detail-col">
          <div class="adm-card">
            <h3 class="adm-card-title">Mijoz bilan yozishuv</h3>
            <div class="adm-chat" id="admChat">${this.loadingBlock()}</div>
            <div class="adm-chat-canned">
              ${[
                'Assalomu alaykum! Arizangiz ko\'rib chiqilmoqda.',
                'Hujjat rasmi aniq chiqmagan — iltimos, qayta suratga oling.',
                'To\'lov havolasi yuborildi.',
                'Polisingiz tayyor bo\'ldi ✅',
              ].map(t => `<button class="canned-chip" data-t="${esc(t)}" onclick="Admin.insertCanned(this)">${esc(t.length > 26 ? t.slice(0, 26) + '…' : t)}</button>`).join('')}
            </div>
            <div class="adm-chat-input">
              <input class="inp" id="admChatInp" aria-label="Mijozga xabar" placeholder="Mijozga xabar..." onkeydown="if(event.key==='Enter')Admin.sendMsg()">
              <button class="btn btn-primary btn-sm" aria-label="Yuborish" onclick="Admin.sendMsg()">${I.send}</button>
            </div>
          </div>
          <details class="adm-card ad-more"><summary>Boshqa amallar</summary><div id="moreBox"></div></details>
        </div>
      </div>`;
    this.paintDetail(a);
    this.loadAdminChat();
  },
  // Holat o'zgarganda qayta chiziladigan qismlar
  paintDetail(a) {
    setHTML('nextBox', this.renderNext(a));
    setHTML('dataBox', this.renderData(a));
    setHTML('moreBox', this.renderMore(a, a.status || 'new'));
  },

  // === KEYINGI QADAM — operatorga bitta aniq ish ===
  canRobot(a) {
    return this.robotOn() && this.can('change_app_status') && this.robotTerm(a) && !a.ersp_contract_id && !['queued', 'running'].includes(a.ersp_status)
      && ['new', 'in_review', 'assigned', 'approved'].includes(a.status || 'new');
  },
  renderNext(a) {
    const st = a.status || 'new', es = a.ersp_status, q = this.queueOf(a);
    const B = (cls, on, ic, lab) => `<button class="btn ${cls}" onclick="Admin.${on}">${ic} ${lab}</button>`;
    const robot = (lab) => this.canRobot(a) ? B('btn-primary', 'erspRun(false)', I.sparkle, lab) : '';
    const byHand = (main) => B(main ? 'btn-primary' : 'btn-ghost', 'openPaymentLink()', I.card, "To'lov havolasini yuborish");
    const shot = a.ersp_screenshot ? B('btn-ghost', `erspShot('${esc(a.ersp_screenshot)}')`, I.eye, "Robot ekranini ko'rish") : '';
    let title = q.t, text = '', btns = '', ic = I.clock;

    if (this._erspRun === (a.id || a._id)) {
      return `<div class="next wait"><span class="next-ic"><span class="spinner dark"></span></span><div class="next-b"><h2>Robot polisni yozmoqda</h2><p>1–2 daqiqa davom etadi. Sahifani yopmang.</p></div></div>`;
    }
    if (st === 'completed' || st === 'policy_ready') {
      ic = I.checkCircle; text = `Mijozga yuborilgan${a.policy_number ? `. Polis raqami: ${esc(a.policy_number)}` : ''}.`;
    } else if (q.g === 'done') {
      ic = I.x; text = a.reject_reason || a.reason ? `Sabab: ${esc(a.reject_reason || a.reason)}` : '';
    } else if (st === 'policy_preparing' && a.portal_paid_at && !this.policyLate(a)) {
      title = "To'landi, robot polisni olyapti"; text = "To'lov portalda ko'rindi. Polis fayli tayyor bo'lishi bilan mijozga o'zi yuboriladi.";
      btns = B('btn-ghost', 'openFinalize()', I.upload, "Qo'lda yuklash");
    } else if (st === 'paid' || st === 'policy_preparing') {
      ic = I.upload; title = 'Polis faylini yuklang'; text = "To'lov qabul qilindi. Tayyor polisni yuklasangiz, mijozga o'zi yuboriladi.";
      btns = B('btn-primary', 'openFinalize()', I.upload, 'Polisni yuklash');
    } else if (this.contractGone(a)) {
      ic = I.warn; title = "To'lanmagan, shartnoma portalda yo'q";
      text = `Shartnoma № <b>${this.contractNo(a)}</b>. To'lov qayd etilmagan va shartnoma portal ro'yxatida ko'rinmayapti. Kerak bo'lmasa, arizani rad eting. Mijoz to'laganini aytsa, portaldan tekshiring.`;
      btns = B('btn-outline-danger', 'rejectApp()', I.x, 'Rad etish') + B('btn-ghost', 'markPaid()', I.check, "To'landi");
    } else if (st === 'payment_pending') {
      text = this.robotOn() && /^\d{4,12}$/.test(a.ersp_contract_id || '')
        ? "Mijozga to'lov tugmalari yuborilgan. Mijoz to'lasa, robot polisni o'zi olib yuboradi."
        : "Mijozga to'lov tugmalari yuborilgan. Pul tushganini tekshirgach, belgilang.";
      btns = B('btn-primary', 'markPaid()', I.check, "To'landi") + this.payLinks(a);
    } else if (es === 'created_no_links') {
      ic = I.warn; text = "Shartnoma ERSP da bor, robotni qayta ishga tushirmang. Havolani portaldan olib, shu yerdan yuboring.";
      btns = byHand(true) + shot;
    } else if (es === 'price_confirm') {
      const o = a.price_offer || {};
      text = `Portaldagi narx boshqacha chiqdi: ${fmtSom(o.old || a.price)} o'rniga <b>${fmtSom(o.amount)}</b>. Mijoz rozi bo'lsa, robot o'zi davom etadi.`;
    } else if (es === 'benefit_needed') {
      const o = a.benefit_offer || {};
      text = `Egasida imtiyoz bor: ${fmtSom(o.full || a.price)} o'rniga <b>${fmtSom(o.amount)}</b>. Mijoz guvohnoma rasmini yuborsa yoki oddiy narxni tanlasa, robot o'zi davom etadi.`;
    } else if (es === 'owner_needed') {
      text = "Robot egasini topa olmadi. Mijoz ilovada egasining hozirgi pasportini yuborsa, robot o'zi davom etadi.";
    } else if (es === 'license_needed') {
      text = `Portal bazasi ${((a.license_ask || {}).drivers || []).map(d => d.n + '-haydovchi').join(', ')} guvohnomasini bermadi. Mijoz ilovada yoki botda rasmini yuborsa, robot o'zi yozib davom etadi.`;
    } else if (es === 'tex_needed') {
      text = `Mashina portal bazasidan chiqmadi, texpasport rasmida esa bular o'qilmadi: ${((a.tex_ask || {}).miss || []).map(k => (TEX_FIELD[k] || {}).label || k).join(', ').toLowerCase()}. Mijoz ilovada yoki botda tiniq rasm yuborsa, robot o'zi yozib davom etadi.${a.ersp_retry_at ? ` Robot o'zi ham ${new Date(a.ersp_retry_at).toTimeString().slice(0, 5)} da yana urinadi.` : ''}`;
    } else if (st === 'need_more_info') {
      text = "Mijoz hujjatni yuborgach, davom etasiz. Pastdagi yozishuvdan eslatishingiz mumkin.";
    } else if (es === 'price_declined') {
      ic = I.warn; text = "Mijoz bilan bog'laning yoki arizani rad eting.";
      btns = B('btn-outline-danger', 'rejectApp()', I.x, 'Rad etish');
    } else if (st === 'approved') {
      ic = I.card; text = "Polis hali yozilmagan bo'lsa, robot yozadi va havolani o'zi yuboradi.";
      if (!this.canRobot(a)) text = "Click, Payme yoki Paynet havolasini kiriting, mijozga o'zi boradi.";
      btns = robot('Robot yozsin') + byHand(!this.canRobot(a));
    } else if (es === 'error' && a.ersp_retry_at) {
      text = 'Hech narsa qilish shart emas. Kutmasangiz, hozir ishga tushiring.';
      btns = robot('Hozir urinish');
    } else if (es === 'error') {
      ic = I.warn; title = "Robot to'xtadi"; text = esc(a.ersp_error || "Noma'lum xato");
      btns = robot('Qayta urinish') + byHand(!this.canRobot(a)) + shot;
    } else if (!this.robotTerm(a)) {
      ic = I.edit; title = "Qo'lda yoziladi"; text = `Arizada polis muddati aniq emas (${esc(a.duration || "bo'sh")}), robot yoza olmaydi. Polisni portalda yozib, to'lov havolasini yuboring.`;
      btns = byHand(true);
    } else if (q.g === 'wait') {
      text = 'Odatda 1–2 daqiqa. Natija shu yerda o\'zi chiqadi.';
    } else {
      ic = I.inbox; title = es === 'dry_run_price_mismatch' ? q.t : 'Polisni yozish kerak';
      text = this.canRobot(a) ? "Robot shartnomani ERSP da yozadi va mijozga to'lov tugmalarini yuboradi." : this._erspSt && !this._erspSt.configured ? "Robot sozlanmagan. Polisni portalda yozib, to'lov havolasini yuboring." : "Polisni portalda yozib, to'lov havolasini yuboring.";
      btns = robot('Robot yozsin') + byHand(!this.canRobot(a));
    }
    return `<div class="next ${q.c}"><span class="next-ic">${ic}</span><div class="next-b"><h2>${esc(title)}</h2>${text ? `<p>${text}</p>` : ''}${btns ? `<div class="next-btns">${btns}</div>` : ''}</div></div>`;
  },
  payLinks(a) {
    const last = {};
    (Array.isArray(a.payment_links) ? a.payment_links : []).forEach(l => { if (l && /^https:\/\//.test(l.link || '')) last[l.provider] = l.link; });
    return Object.keys(last).map(k => `<a class="btn ${PAY_NAMES[k] ? 'p-' + k : 'btn-ghost'}" href="${esc(last[k])}" target="_blank" rel="noopener">${esc(PAY_NAMES[k] || (k === 'card' ? 'Karta' : k))}</a>`).join('');
  },

  // === MA'LUMOT — bosilsa nusxa olinadi (portalga ko'chirish uchun) ===
  kv(label, value, copy) {
    if (value == null || value === '') return '';
    const v = esc(value);
    return copy ? `<button class="kv" data-c="${v}" title="Nusxa olish" onclick="Admin.copy(this)"><span>${label}</span><b>${v}</b>${I.copy}</button>`
      : `<div class="kv"><span>${label}</span><b>${v}</b></div>`;
  },
  async copy(el) {
    const v = el.getAttribute('data-c');
    try { await navigator.clipboard.writeText(v); el.classList.add('ok'); setTimeout(() => el.classList.remove('ok'), 1200); toast('Nusxa olindi', 'ok'); }
    catch (e) { toast('Nusxa olinmadi — qo\'lda belgilang', 'err'); }
  },
  renderData(a) {
    const drivers = a.drivers || [], photos = this.collectPhotos(a), renew = a.app_type === 'renew';
    const free = /cheklovsiz/i.test(a.duration || '');
    const sec = (t, rows) => rows ? `<h4 class="kv-h">${t}</h4>${rows}` : '';
    return `
      <div class="adm-card">
        <h3 class="adm-card-title">Ariza</h3>
        ${this.kv('Turi', renew ? 'Eski polisni yangilash' : 'Yangi polis')}
        ${this.kv('Muddat', fmtTerm(a.duration))}
        ${this.kv('Narx', fmtSom(a.price || 0))}
        ${a.ersp_premium ? this.kv('ERSP narxi', a.ersp_premium) : ''}
        ${this.kv('ERSP shartnoma', a.ersp_contract_id, true)}
        ${sec('Mashina', [
          this.kv('Davlat raqami', this.appPlate(a), true),
          this.kv('Texpasport', a.tex_seria, true),
          this.kv('Eski polis', [a.old_policy_seria, a.old_policy_number].filter(Boolean).join(' '), true),
          this.kv('Eski polis tugashi', a.old_policy_end ? fmtDay(a.old_policy_end) : ''),
          this.kv('Mashina turi', this.vehicleName(a)),
          this.kv('Hudud', a.region),
          this.kv('Model', a.tex_model), this.kv('Yil', a.tex_year), this.kv('VIN', a.tex_vin, true),
        ].join(''))}
        ${a.docs_purged ? `<p class="muted-text">Hujjat rasmlari va pasport ma'lumotlari maxfiylik uchun o'chirilgan.</p>` : ''}
        ${sec('Egasi', this.kv('Pasport', a.owner_seria, true) + this.kv('JSHSHIR', a.owner_jshshir, true) + this.kv('STIR', a.tex_stir, true))}
        ${(a.driver_licenses||[]).length ? sec('Mijoz yuborgan guvohnomalar', a.driver_licenses.map(l => this.kv(`${+l.n}-haydovchi`, `${l.license}, ${l.date}`, true)).join('')) : ''}
        ${a.docs_purged ? '' : sec('Haydovchilar', drivers.length ? drivers.map((d, i) => `<div class="kv-drv"><i>${i + 1}</i><div>
            ${this.kv('Ism', d.name)}${this.kv('Pasport', d.seria, true)}${this.kv('JSHSHIR', d.jshshir, true)}${d.jshshir ? '' : this.kv("Tug'ilgan sana", d.birth_date, true)}${this.kv('Guvohnoma', d.license, true)}</div></div>`).join('')
          : `<p class="muted-text">${free ? 'Cheklanmagan — istalgan odam haydaydi' : renew ? 'Eski polisdagi haydovchilar qoladi' : 'Kiritilmagan'}</p>`)}
      </div>
      ${photos.length ? `<div class="adm-card">
        <h3 class="adm-card-title">Hujjat rasmlari</h3>
        <div class="detail-photos">${photos.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener" class="dp-thumb"><img src="${esc(p.url)}" alt="${esc(p.label)}" loading="lazy"><span>${esc(p.label)}</span></a>`).join('')}</div>
      </div>` : ''}`;
  },

  collectPhotos(a) {
    const map = [
      ['photo_tex_front','Texpassport old'],
      ['photo_tex_back','Texpassport orqa'],
      ['photo_attorney','Ishonchnoma'],
      ['photo_owner_passport','Egasi pasporti'],
      ['photo_owner_front','Egasi hujjati old'],
      ['photo_owner_back','Egasi hujjati orqa'],
      ['photo_renew_policy','Eski polis'],
      ['photo_benefit','Imtiyoz guvohnomasi'],
    ];
    const out = [];
    map.forEach(([k,lab])=>{ if (a[k]) out.push({ url:`${UPLOADS}/${a[k]}`, label:lab }); });
    (a.driver_licenses||[]).forEach(l => { if (l.photo) out.push({ url:`${UPLOADS}/${l.photo}`, label:`Haydovchi ${l.n} — guvohnoma` }); });
    // haydovchi hujjat rasmlari (har bir haydovchi ichida saqlanadi: d.photo / d.photo_back)
    (a.drivers||[]).forEach((d,i)=>{
      if (d.photo) out.push({ url:`${UPLOADS}/${d.photo}`, label:`Haydovchi ${i+1} — old tomon` });
      if (d.photo_back) out.push({ url:`${UPLOADS}/${d.photo_back}`, label:`Haydovchi ${i+1} — orqa tomon` });
    });
    // umumiy photos massiv
    if (Array.isArray(a.photos)) a.photos.forEach((p,i)=> out.push({ url:`${UPLOADS}/${p}`, label:`Rasm ${i+1}` }));
    return out;
  },

  // === BOSHQA AMALLAR — kamdan-kam kerak bo'ladiganlari yig'ilgan ===
  renderMore(a, st) {
    const b = (on, ic, lab, cls) => `<button class="btn ${cls || 'btn-ghost'} btn-block" onclick="Admin.${on}">${ic} ${lab}</button>`;
    const early = ['new', 'in_review', 'assigned'].includes(st);
    const srv = this._erspSt;
    let h = '';
    if (early) h += b('approveApp()', I.check, 'Tasdiqlandi deb belgilash');
    if (st === 'payment_pending') h += b('openPaymentLink()', I.edit, "To'lov havolasini o'zgartirish");
    if (st === 'completed' || st === 'policy_ready') h += b('openFinalize()', I.refresh, 'Polisni qayta yuklash');
    if (srv && srv.configured && this.robotTerm(a) && this.can('change_app_status') && (early || st === 'approved')) h += b('erspRun(true)', I.shieldCheck, 'Robot sinovi (saqlamaydi)');
    if (a.ersp_screenshot && a.ersp_status !== 'error' && a.ersp_status !== 'created_no_links') h += b(`erspShot('${esc(a.ersp_screenshot)}')`, I.eye, 'Robot skrinshoti');
    if (['approved', 'payment_pending', 'paid', 'policy_preparing', 'policy_ready'].includes(st)) {
      h += b('openGross()', I.shieldCheck, a.gross_status === 'confirmed' ? "Gross'da qayta yozish" : "Gross portalida yozish");
      if (a.gross_status === 'error' && a.gross_error) h += `<div class="gross-inline-err">${I.x} ${esc(a.gross_error)}</div>`;
      else if (a.gross_status === 'confirmed' && a.gross_policy_number) h += `<div class="gross-inline-ok">${I.checkCircle} Gross polisi: ${esc(a.gross_policy_number)}</div>`;
    }
    h += `<div class="field"><label for="stSelect">Holatni qo'lda o'zgartirish</label>
      <select class="inp" id="stSelect" onchange="Admin.changeStatus(this.value)">
        ${Object.keys(STATUS_LABEL).filter(s => s !== 'pending').map(s => `<option value="${s}" ${s === st ? 'selected' : ''}>${STATUS_LABEL[s]}</option>`).join('')}
      </select></div>`;
    if (early || st === 'approved') h += b('rejectApp()', I.x, 'Arizani rad etish', 'btn-outline-danger');
    return h;
  },

  // ERSP robot (online.myinsurance.uz): login/parol faqat serverda, bu yerda ishga tushirish va natija
  async erspRun(dry) {
    const id = this.curAppId;
    if (this._erspRun) return toast('Robot hozir band — natijani kuting', 'err');
    if (!dry && !confirm("ERSP da HAQIQIY shartnoma yaratiladi va mijozga to'lov havolasi yuboriladi.\n\nDavom etasizmi?")) return;
    this._erspRun = id;
    if (this.curApp) this.paintDetail(this.curApp);
    try {
      const r = await AdminAPI.erspCreate(id, dry);
      if (r.busy) toast(r.error, 'err');
      else if (r.partial) toast(r.error, 'err');
      else if (r.priceOffer) toast('Narx boshqacha chiqdi — mijozdan rozilik so\'raldi', 'ok');
      else if (!r.ok) toast(r.error || 'ERSP xatosi', 'err');
      else if (r.dryRun) toast(r.priceOk === false ? 'Sinov o\'tdi, lekin narx ariza narxiga mos kelmadi' : `Sinov o'tdi${r.premium ? ' — narx ' + r.premium : ''}`, r.priceOk === false ? 'err' : 'ok');
      else toast(r.duplicate ? 'Shartnoma allaqachon yaratilgan' : "Shartnoma yaratildi, mijozga to'lov havolasi yuborildi", 'ok');
    } catch (e) {
      toast(e.message, 'err');
    }
    this._erspRun = null;
    if (this.curAppId === id && location.hash === `#/app/${id}`) this.viewAppDetail(id);
  },
  // Skrinshotda mijoz pasport ma'lumotlari ko'rinadi — shuning uchun u faqat admin tokeni bilan olinadi
  async erspShot(name) {
    try {
      const res = await fetch(`${API}/ersp/screenshots/${encodeURIComponent(name)}`, { headers: { Authorization: `Bearer ${adminToken()}` } });
      if (!res.ok) throw new Error(res.status === 404 ? "Skrinshot topilmadi (7 kundan keyin o'chiriladi)" : 'Skrinshotni ochib bo\'lmadi');
      const url = URL.createObjectURL(await res.blob());
      showModal(`<h3 class="modal-title">Robot skrinshoti</h3><div class="ersp-shot"><img src="${url}" alt="ERSP skrinshoti"></div>
        <div class="modal-actions"><button class="btn btn-ghost btn-block" onclick="closeModal()">Yopish</button></div>`);
    } catch (e) { toast(e.message, 'err'); }
  },

  async approveApp() {
    if (!confirm('Arizani tasdiqlaysizmi?')) return;
    try { await AdminAPI.approve(this.curAppId); toast('Tasdiqlandi', 'ok'); this.viewAppDetail(this.curAppId); }
    catch (e) { toast(e.message, 'err'); }
  },
  rejectApp() {
    showModal(`
      <h3 class="modal-title">Arizani rad etish</h3>
      <div class="field"><label>Sabab</label>
        <textarea class="inp" id="rejReason" rows="3" placeholder="Rad etish sababini yozing..."></textarea></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
        <button class="btn btn-danger-solid" id="rejBtn" onclick="Admin.doReject()">Rad etish</button>
      </div>`);
  },
  async doReject() {
    const reason = document.getElementById('rejReason').value.trim();
    if (!reason) return toast('Sababni kiriting', 'err');
    const btn = document.getElementById('rejBtn');
    setLoading(btn, true);
    try { await AdminAPI.reject(this.curAppId, reason); closeModal(); toast('Rad etildi', 'ok'); this.viewAppDetail(this.curAppId); }
    catch (e) { setLoading(btn, false); toast(e.message, 'err'); }
  },
  openPaymentLink() {
    const a = this.curApp;
    showModal(`
      <h3 class="modal-title">To'lov havolasi</h3>
      <div class="field"><label>To'lov turi</label>
        <select class="inp" id="payProvider">
          <option value="payme">Payme</option>
          <option value="click">Click</option>
          <option value="paynet">Paynet</option>
          <option value="card">Bank kartasi</option>
          <option value="sms">SMS to'lov</option>
        </select></div>
      <div class="field"><label>To'lov summasi (so'm)</label>
        <input class="inp" id="payAmount" inputmode="numeric" value="${a.price||0}"></div>
      <div class="field"><label>To'lov havolasi (link)</label>
        <input class="inp" id="payLink" placeholder="https://click.uz/..., payme.uz/... yoki paynet.uz/..." oninput="Admin.detectPayProvider(this.value)"></div>
      <div class="field"><label>Izoh (ixtiyoriy)</label>
        <input class="inp" id="payNote" placeholder="To'lov haqida"></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
        <button class="btn btn-primary" id="payBtn" onclick="Admin.sendPaymentLink()">Yuborish</button>
      </div>`);
  },
  detectPayProvider(link) {
    const sel = document.getElementById('payProvider');
    if (!sel) return;
    if (/payme|paycom/i.test(link)) sel.value = 'payme';
    else if (/click/i.test(link)) sel.value = 'click';
    else if (/paynet/i.test(link)) sel.value = 'paynet';
  },
  async sendPaymentLink() {
    const provider = document.getElementById('payProvider').value;
    const amount = document.getElementById('payAmount').value;
    const link = document.getElementById('payLink').value.trim();
    const note = document.getElementById('payNote').value.trim();
    if (!link) return toast('To\'lov havolasini kiriting', 'err');
    const btn = document.getElementById('payBtn');
    setLoading(btn, true);
    try {
      await AdminAPI.paymentLink(this.curAppId, { provider, amount:Number(amount)||0, link, note });
      closeModal(); toast('To\'lov havolasi yuborildi', 'ok'); this.viewAppDetail(this.curAppId);
    } catch (e) { setLoading(btn, false); toast(e.message, 'err'); }
  },
  async markPaid() {
    if (!confirm('To\'lov amalga oshdi deb belgilaysizmi?')) return;
    try { await AdminAPI.setStatus(this.curAppId, 'paid'); toast('To\'landi deb belgilandi', 'ok'); this.viewAppDetail(this.curAppId); }
    catch (e) { toast(e.message, 'err'); }
  },
  openFinalize() {
    showModal(`
      <h3 class="modal-title">Polisni yuklash</h3>
      <p style="color:var(--ink-2);font-size:13.5px;margin-bottom:14px">Tayyor polis faylini (PDF yoki rasm) yuklang. Mijozga avtomatik yuboriladi.</p>
      <div class="field"><label>Polis raqami (ixtiyoriy)</label>
        <input class="inp" id="finNumber" placeholder="POL-12345"></div>
      <div class="upload-zone" onclick="document.getElementById('finFile').click()" style="margin:12px 0">
        <input type="file" id="finFile" accept="application/pdf,image/*" hidden onchange="Admin.onFinFile(event)">
        <div id="finPreview">
          <div class="uz-ic">${I.upload}</div>
          <div class="uz-title">Polis faylini tanlang</div>
          <div class="uz-hint">PDF yoki rasm</div>
        </div>
      </div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
        <button class="btn btn-primary" id="finBtn" onclick="Admin.doFinalize()">Yakunlash</button>
      </div>`);
  },
  onFinFile(e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    this._finFile = f;
    document.getElementById('finPreview').innerHTML =
      `<div class="uz-ic" style="color:var(--green-600)">${I.checkCircle}</div>
       <div class="uz-title">${esc(f.name)}</div>
       <div class="uz-hint">${(f.size/1024).toFixed(0)} KB · almashtirish uchun bosing</div>`;
  },
  async doFinalize() {
    if (!this._finFile) return toast('Polis faylini tanlang', 'err');
    const btn = document.getElementById('finBtn');
    setLoading(btn, true, 'Yuklanmoqda...');
    try {
      const fd = new FormData();
      fd.append('policy_file', this._finFile, this._finFile.name);
      const num = document.getElementById('finNumber').value.trim();
      if (num) fd.append('policy_number', num);
      await AdminAPI.finalize(this.curAppId, fd);
      this._finFile = null;
      closeModal(); toast('Polis yuklandi va yakunlandi!', 'ok'); this.viewAppDetail(this.curAppId);
    } catch (e) { setLoading(btn, false); toast(e.message, 'err'); }
  },
  async changeStatus(status) {
    try { await AdminAPI.setStatus(this.curAppId, status); toast('Status yangilandi', 'ok'); this.viewAppDetail(this.curAppId); }
    catch (e) { toast(e.message, 'err'); this.viewAppDetail(this.curAppId); }
  },

  // =========================================================================
  // GROSS ROBOT — portalda polisni yarim-avtomatik rasmiylashtirish
  // =========================================================================
  _gross: null,

  async openGross() {
    this._gross = { step: 'loading', captcha: null, data: null, screenshot: null, error: null, fields: null };
    this.renderGross();
    try {
      const [job, st] = await Promise.all([
        GrossAPI.job(this.curAppId),
        GrossAPI.status().catch(() => ({})),
      ]);
      this._gross.fields = job.fields || { passportSeria:'', techSeria:'', plate:'' };
      // Oldingi natija bo'lsa — ko'rsatamiz
      if (job.gross_status === 'pulled' && job.gross_pulled_data) {
        this._gross.data = job.gross_pulled_data;
        this._gross.screenshot = job.gross_screenshot;
        this._gross.step = 'review';
      } else {
        this._gross.step = st && st.has_session ? 'form' : 'login-intro';
      }
    } catch (e) {
      this._gross.step = 'login-intro';
      this._gross.error = e.message;
    }
    this.renderGross();
  },

  renderGross() {
    const g = this._gross || {};
    const shot = g.screenshot ? `<a href="${grossFileUrl(g.screenshot)}" target="_blank" class="gross-shot-link">${I.eye} Robot skrinshotini ko'rish</a>` : '';
    const errBox = g.error ? `<div class="gross-err">${I.x} ${esc(g.error)}${shot}</div>` : '';
    let inner = '';

    if (g.step === 'loading') {
      inner = `<div style="padding:24px;text-align:center">${this.loadingBlock ? this.loadingBlock() : 'Yuklanmoqda...'}</div>`;
    }
    else if (g.step === 'login-intro') {
      inner = `
        <p class="gross-help">Robot osago.gross.uz portaliga kirishi kerak. Portalda CAPTCHA bo'lgani uchun rasmni siz kiritasiz.</p>
        ${errBox}
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Yopish</button>
          ${g.error ? `<button class="btn btn-ghost" onclick="Admin.grossRestart()">${I.refresh} Qaytadan boshlash</button>` : ''}
          <button class="btn btn-primary" id="gConnBtn" onclick="Admin.grossConnect()">Portalga ulanish</button>
        </div>`;
    }
    else if (g.step === 'login') {
      inner = `
        <p class="gross-help">Rasmda ko'rsatilgan CAPTCHA kodini kiriting:</p>
        ${g.captcha ? `<div class="gross-captcha"><img src="${g.captcha}" alt="captcha"></div>` : `<p class="gross-help" style="color:var(--red-600,#b91c1c)">CAPTCHA rasmi topilmadi — kodni portal ko'rsatgan joydan kiriting.</p>`}
        <div class="field"><label>CAPTCHA</label>
          <input class="inp" id="gCaptcha" autocomplete="off" placeholder="Masalan: 4821" onkeydown="if(event.key==='Enter')Admin.grossDoLogin()"></div>
        ${errBox}
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
          <button class="btn btn-ghost" onclick="Admin.grossRestart()">${I.refresh} Qaytadan boshlash</button>
          <button class="btn btn-primary" id="gLoginBtn" onclick="Admin.grossDoLogin()">Kirish</button>
        </div>`;
    }
    else if (g.step === 'form') {
      const f = g.fields || {};
      const sessionLost = g.error && /sessiya|qaytadan kirish/i.test(g.error);
      inner = `
        <p class="gross-help">Robot avval avto raqami va texpassport seriyasini kiritib "Маълумот юклаш" bosadi. Portal qolganini davlat bazasidan o'zi tortadi. Kerak bo'lsa tahrirlang:</p>
        <div class="field"><label>Avto davlat raqami</label>
          <input class="inp" id="gPlate" value="${esc(f.plate||'')}" placeholder="01A234BC"></div>
        <div class="field-row">
          <div class="field"><label>Texpassport seriyasi (3 harf)</label>
            <input class="inp" id="gTech" value="${esc(f.techSeria||'')}" placeholder="AAF"></div>
          <div class="field"><label>Raqami (7 raqam)</label>
            <input class="inp" id="gNum" value="${esc(f.techNumber||'')}" placeholder="1234567"></div>
        </div>
        ${errBox}
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
          <button class="btn btn-ghost" onclick="Admin.grossRestart()">${I.refresh} Qaytadan boshlash</button>
          ${sessionLost ? '' : `<button class="btn btn-primary" id="gLookupBtn" onclick="Admin.grossLookup()">Ma'lumotlarni tortib olish</button>`}
        </div>`;
    }
    else if (g.step === 'review') {
      const d = g.data || {};
      const rows = (d.fields && Object.keys(d.fields).length)
        ? Object.entries(d.fields).map(([k,v])=>`<div class="dr"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')
        : `<pre class="gross-raw">${esc((d.raw||'').slice(0,1500))}</pre>`;
      inner = `
        <p class="gross-help">Portal tortib chiqargan ma'lumotlar. Tekshiring va to'g'ri bo'lsa yakuniy rasmiylashtiring:</p>
        <div class="gross-review detail-rows">${rows}</div>
        ${shot}
        ${errBox}
        <div class="gross-warn">${I.help} Diqqat: "Rasmiylashtirish" bosilgach polis yakuniy rasmiylashtiriladi.</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
          <button class="btn btn-ghost" onclick="Admin.grossLookup()">${I.refresh} Qayta tortish</button>
          <button class="btn btn-primary" id="gConfirmBtn" onclick="Admin.grossConfirm()">${I.checkCircle} Tasdiqlab rasmiylashtirish</button>
        </div>`;
    }
    else if (g.step === 'done') {
      inner = `
        <div class="gross-done">${I.checkCircle}
          <h3>Polis rasmiylashtirildi!</h3>
          ${g.policyNumber ? `<p>Polis raqami: <b>${esc(g.policyNumber)}</b></p>` : ''}
          <p>PDF arizaga biriktirildi va mijozga yuborildi.</p>
        </div>
        <div class="modal-actions">
          <button class="btn btn-primary" onclick="closeModal();Admin.viewAppDetail(Admin.curAppId)">Yopish</button>
        </div>`;
    }

    showModal(`<h3 class="modal-title">${I.shieldCheck} Gross'da rasmiylashtirish</h3>${inner}`);
  },

  async grossConnect() {
    const btn = document.getElementById('gConnBtn') || document.getElementById('gLoginBtn');
    setLoading(btn, true, 'Ulanmoqda...');
    try {
      const r = await GrossAPI.loginStart();
      if (r.already_logged_in) { this._gross.step = 'form'; this._gross.error = null; return this.renderGross(); }
      if (!r.ok) { this._gross.error = r.error || 'Portalga ulanib bo\'lmadi'; this._gross.step = 'login-intro'; return this.renderGross(); }
      this._gross.captcha = r.captcha || null;
      this._gross.error = null;
      this._gross.step = 'login';
      this.renderGross();
    } catch (e) { setLoading(btn, false); this._gross.error = e.message; this.renderGross(); }
  },

  // Noldan qaytadan boshlash — eski sessiyani tozalab, yangi CAPTCHA bilan qayta kirish
  async grossRestart() {
    this._gross = { step: 'loading', captcha: null, data: null, screenshot: null, error: null, fields: this._gross && this._gross.fields };
    this.renderGross();
    try { await GrossAPI.logout(); } catch {}
    this._gross.step = 'login-intro';
    this.renderGross();
    // Darhol yangi CAPTCHA yuklaymiz
    this.grossConnect();
  },

  async grossDoLogin() {
    const captcha = (document.getElementById('gCaptcha')?.value || '').trim();
    const btn = document.getElementById('gLoginBtn');
    setLoading(btn, true, 'Kirilmoqda...');
    try {
      const r = await GrossAPI.loginSubmit(captcha);
      if (r.ok) { this._gross.error = null; this._gross.step = 'form'; toast('Portalga kirildi', 'ok'); return this.renderGross(); }
      // Xato — yangi captcha bo'lsa ko'rsatamiz
      this._gross.captcha = r.captcha || this._gross.captcha;
      this._gross.error = r.error || 'Kirish amalga oshmadi';
      this._gross.step = 'login';
      this.renderGross();
    } catch (e) { setLoading(btn, false); this._gross.error = e.message; this.renderGross(); }
  },

  async grossLookup() {
    // form step'da inputlardan o'qiymiz; review step'da mavjud fields'dan
    const plateEl = document.getElementById('gPlate');
    if (plateEl) {
      this._gross.fields = {
        plate: plateEl.value.trim(),
        techSeria: (document.getElementById('gTech')?.value || '').trim(),
        techNumber: (document.getElementById('gNum')?.value || '').trim(),
        ownerPassport: (this._gross.fields && this._gross.fields.ownerPassport) || '',
      };
    }
    const btn = document.getElementById('gLookupBtn') || document.getElementById('gConfirmBtn');
    setLoading(btn, true, 'Tortilmoqda...');
    try {
      const r = await GrossAPI.lookup(this.curAppId, this._gross.fields);
      if (r.need_login) { this._gross.error = r.error; this._gross.step = 'login-intro'; return this.renderGross(); }
      if (!r.ok) { this._gross.error = r.error || 'Ma\'lumot tortilmadi'; this._gross.screenshot = r.screenshot; this._gross.step = 'form'; return this.renderGross(); }
      this._gross.data = r.data;
      this._gross.screenshot = r.screenshot;
      this._gross.error = null;
      this._gross.step = 'review';
      this.renderGross();
    } catch (e) { setLoading(btn, false); this._gross.error = e.message; this.renderGross(); }
  },

  async grossConfirm() {
    if (!confirm("Polis yakuniy rasmiylashtiriladi. Ma'lumotlar to'g'riligiga ishonchingiz komilmi?")) return;
    const btn = document.getElementById('gConfirmBtn');
    setLoading(btn, true, 'Rasmiylashtirilmoqda...');
    try {
      const r = await GrossAPI.confirm(this.curAppId);
      if (r.need_lookup) { this._gross.error = r.error; this._gross.step = 'form'; return this.renderGross(); }
      if (r.need_login) { this._gross.error = r.error; this._gross.step = 'login-intro'; return this.renderGross(); }
      if (!r.ok) { this._gross.error = r.error || 'Rasmiylashtirish amalga oshmadi'; this._gross.screenshot = r.screenshot; this._gross.step = 'review'; return this.renderGross(); }
      this._gross.policyNumber = r.policyNumber;
      this._gross.step = 'done';
      toast('Polis rasmiylashtirildi!', 'ok');
      this.renderGross();
    } catch (e) { setLoading(btn, false); this._gross.error = e.message; this.renderGross(); }
  },

  // admin chat
  async loadAdminChat() {
    try {
      const r = await AdminAPI.messages(this.curAppId);
      // Backend ro'yxatni `items` da qaytaradi; faqat `messages` o'qilgani uchun
      // chat qutisi doim "Xabarlar yo'q" ko'rsatardi.
      const list = Array.isArray(r) ? r : (r.items || r.messages || []);
      const box = document.getElementById('admChat');
      if (!box) return;
      if (!list.length) { box.innerHTML = `<p class="muted-text" style="text-align:center;padding:20px">Xabarlar yo'q</p>`; return; }
      box.innerHTML = list.map(m => {
        const mine = m.sender === 'admin' || m.from === 'admin' || m.is_admin;
        return `<div class="adm-bubble ${mine?'mine':'them'}">
          <div>${esc(m.message||m.text||'')}</div>
          <span>${fmtTime(m.created_at||m.createdAt)}</span>
        </div>`;
      }).join('');
      box.scrollTop = box.scrollHeight;
    } catch (e) {
      const box = document.getElementById('admChat');
      if (box) box.innerHTML = `<p class="muted-text">${esc(e.message)}</p>`;
    }
  },
  // Tez javob shabloni — matnni chat maydoniga qo'yadi (admin tahrirlab yuborishi mumkin)
  insertCanned(btn) {
    const inp = document.getElementById('admChatInp');
    if (!inp) return;
    inp.value = btn.getAttribute('data-t') || '';
    inp.focus();
  },
  async sendMsg() {
    const inp = document.getElementById('admChatInp');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    try { await AdminAPI.message(this.curAppId, text); this.loadAdminChat(); }
    catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // ISH HAQI (payroll)
  // ============================================================
  async viewPayroll() {
    document.body.className = 'admin-body';
    this.root.innerHTML = this.shell('payroll', this.loadingBlock());
    try {
      const isHead = this.admin.role === 'head';
      const [data, myBonus, rateCfg] = await Promise.all([
        req('/payroll', { token: adminToken() }),
        req('/payroll/my-bonus', { token: adminToken() }).catch(()=>null),
        isHead ? req('/payroll/commission-config', { token: adminToken() }).catch(()=>null) : Promise.resolve(null),
      ]);
      this._payrollPeriod = data.period;
      this._bonusRateCfg = rateCfg ? rateCfg.config : null;
      const content = `
        <h1 class="adm-h1">Ish haqi${data.period ? ` — ${esc(data.period)}` : ''}</h1>
        ${myBonus && !isHead ? `
        <div class="stat-grid">
          ${this.statCard('Joriy oy', fmtSom(myBonus.total||myBonus.amount||0))}
          ${this.statCard('Yakunlangan', (myBonus.completed_count||myBonus.count||0)+' ta')}
          ${this.statCard('Bonus', fmtSom(myBonus.bonus||0))}
        </div>` : ''}
        ${isHead ? `
        <div class="stat-grid">
          ${this.statCard('Jami hisoblangan', fmtSom(data.totals?.total_payroll||0))}
          ${this.statCard("To'lanmagan", fmtSom(data.totals?.total_unpaid||0))}
        </div>` : ''}
        ${this.renderPayrollTable(data, isHead)}
        ${isHead && this._bonusRateCfg ? this.renderBonusRatesCard(this._bonusRateCfg) : ''}`;
      this.root.innerHTML = this.shell('payroll', content);
    } catch (e) {
      this.root.innerHTML = this.shell('payroll', this.errorBlock(e.message));
    }
  },
  renderBonusRatesCard(cfg) {
    const ZONES = [
      ['tsh_yengil', 'Toshkent · Yengil'],
      ['tsh_yuk', 'Toshkent · Yuk'],
      ['other_yengil', 'Viloyat · Yengil'],
      ['other_yuk', 'Viloyat · Yuk'],
    ];
    const ROLES = [['worker','Xodim'],['head','Bosh admin'],['accountant','Buxgalter']];
    return `<div class="adm-card" style="max-width:680px">
      <h3 class="adm-card-title">Xodimlar bonusi (hudud va avto bo'yicha)</h3>
      <p style="color:var(--ink-2);font-size:13px;margin-bottom:14px">Har bir ariza narxidan foiz (%) — hudud va avto turiga qarab, har rol uchun alohida</p>
      <div class="bonus-rates-grid">
        <div class="brg-row brg-head"><span></span>${ROLES.map(([,l])=>`<span>${l}</span>`).join('')}</div>
        ${ZONES.map(([key,label]) => `
        <div class="brg-row${key.startsWith('tsh_') ? ' off' : ''}">
          <span class="brg-lab">${label}</span>
          ${ROLES.map(([rk]) => `<input class="inp" id="bcr_${key}_${rk}" inputmode="numeric" value="${(cfg[key]&&cfg[key][rk])||0}">`).join('')}
        </div>`).join('')}
      </div>
      <button class="btn btn-primary" style="margin-top:14px" onclick="Admin.saveBonusRates()">Saqlash</button>
    </div>`;
  },
  async saveBonusRates() {
    const ZONES = ['tsh_yengil','tsh_yuk','other_yengil','other_yuk'];
    const ROLES = ['worker','head','accountant'];
    const config = {};
    for (const z of ZONES) {
      config[z] = {};
      for (const r of ROLES) {
        const v = Number(document.getElementById(`bcr_${z}_${r}`).value);
        config[z][r] = Math.max(0, Math.min(100, isNaN(v) ? 0 : v));
      }
    }
    try {
      await AdminAPI.bonusRatesSave(config);
      toast('Bonus stavkalari saqlandi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  renderPayrollTable(data, isHead) {
    const rows = data.items || data.admins || data.workers || (Array.isArray(data) ? data : []);
    if (!rows.length) return `<div class="adm-card"><p class="muted-text" style="text-align:center;padding:24px">Ma'lumot yo'q</p></div>`;
    return `<div class="adm-card">
      <h3 class="adm-card-title">Xodimlar bo'yicha</h3>
      <div class="payroll-table ${isHead?'pt-head-mode':''}">
        <div class="pt-head"><span>Xodim</span><span>Arizalar</span><span>Jami</span>${isHead?'<span>To\'lanmagan</span><span></span>':''}</div>
        ${rows.map(w => `<div class="pt-row">
          <div class="pt-name"><div class="pt-av">${initials(w.full_name||w.name)}</div>${esc(w.full_name||w.name||'')}</div>
          <span>${w.completed||w.count||w.completed_count||0} ta</span>
          <b>${fmtSom(w.total_salary||w.total||w.amount||w.salary||0)}</b>
          ${isHead ? `
            <b class="${(w.unpaid||0)>0?'pt-unpaid':'pt-paid'}">${fmtSom(w.unpaid||0)}</b>
            ${(w.unpaid||0)>0 ? `<button class="btn btn-primary btn-sm" onclick="Admin.payrollPay('${w.admin_id}','${esc(w.full_name||'')}',${w.unpaid})">To'landi</button>` : `<span class="pt-ok">${I.checkCircle}</span>`}
          ` : ''}
        </div>`).join('')}
      </div>
    </div>`;
  },
  async payrollPay(adminId, name, unpaid) {
    if (!confirm(`${esc(name)} uchun ${fmtSom(unpaid)} to'lab berdingizmi?`)) return;
    try {
      await req('/payroll/pay', { method:'POST', body:{ admin_id: adminId }, token: adminToken() });
      toast("To'landi deb belgilandi", 'ok');
      this.viewPayroll();
    } catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // XODIMLAR (staff management)
  // ============================================================
  async viewStaff() {
    document.body.className = 'admin-body';
    this.root.innerHTML = this.shell('staff', `
      <div class="adm-apps-head">
        <h1 class="adm-h1">Xodimlar</h1>
        <button class="btn btn-primary btn-sm" onclick="Admin.openStaffForm()">${I.plus} Yangi xodim</button>
      </div>
      <div id="staffPerf"></div>
      <div id="staffList">${this.loadingBlock()}</div>`);
    try {
      const [r, appsR] = await Promise.all([
        AdminAPI.staffList(),
        AdminAPI.allApps().catch(() => ({ items: [] })),
      ]);
      const list = r.items || r.admins || (Array.isArray(r)?r:[]);
      const apps = appsR.items || appsR.apps || (Array.isArray(appsR)?appsR:[]);
      const perf = document.getElementById('staffPerf');
      if (perf) perf.innerHTML = this.renderStaffPerf(apps);
      const box = document.getElementById('staffList');
      if (!list.length) { box.innerHTML = this.emptyBlock(I.users, 'Xodimlar yo\'q', 'Birinchi xodimni qo\'shing'); return; }
      box.innerHTML = `<div class="staff-grid">${list.map(s=>this.staffCard(s)).join('')}</div>`;
    } catch (e) {
      setHTML('staffList', this.errorBlock(e.message));
    }
  },
  // Xodimlar samaradorlik reytingi — yakunlangan polislar soni va o'rtacha vaqti bo'yicha
  renderStaffPerf(apps) {
    const map = {};
    (apps || []).forEach(a => {
      if (a.status !== 'completed' && a.status !== 'policy_ready') return;
      const name = a.completed_by_name || a.approved_by_name || a.last_handled_by_name;
      if (!name) return;
      const m = map[name] || (map[name] = { name, done: 0, sumT: 0, cntT: 0 });
      m.done++;
      const pt = +a.processing_time || 0;
      if (pt > 0) { m.sumT += pt; m.cntT++; }
    });
    const rows = Object.values(map).sort((x, y) => y.done - x.done).slice(0, 8);
    if (!rows.length) return '';
    const fmtDur = (ms) => {
      if (!ms) return '—';
      const h = ms / 3600000;
      if (h < 1) return Math.round(ms / 60000) + ' daq';
      if (h < 24) return h.toFixed(1) + ' soat';
      return (h / 24).toFixed(1) + ' kun';
    };
    return `<div class="adm-card" style="max-width:640px">
      <h3 class="adm-card-title"><span class="ic-i">${I.trophy}</span> Xodimlar samaradorligi (yakunlangan polislar)</h3>
      <div class="bonus-list">
        ${rows.map((m, i) => `<div class="bonus-rank-row">
          <span class="brk-n">#${i + 1}</span>
          <div><b>${esc(m.name)}</b><span>O'rtacha ishlash: ${fmtDur(m.cntT ? m.sumT / m.cntT : 0)}</span></div>
          <div class="brk-c">${m.done} ta polis</div>
        </div>`).join('')}
      </div>
    </div>`;
  },
  staffCard(s) {
    const blocked = s.account_status === 'blocked' || s.account_status === 'suspended';
    const isHead = s.role === 'head';
    // Bosh admin bo'lmagan menejer (masalan HR menejer) faqat xodim/recruiter'ni
    // tahrirlashi/bo'shatishi mumkin — buxgalter/menejer/bosh adminga tegmaydi
    const canManage = this.admin.role === 'head' || ['worker','recruiter'].includes(s.role);
    return `
      <div class="staff-card ${blocked?'blocked':''}">
        <div class="staff-top">
          <div class="staff-av">${initials(s.full_name||s.username)}</div>
          <div class="staff-info">
            <b>${esc(s.full_name||s.username)}</b>
            <span>@${esc(s.username)} · ${this.roleLabel(s.role)}</span>
          </div>
          <span class="staff-status ${blocked?'off':'on'}">${blocked?'Bloklangan':'Faol'}</span>
        </div>
        <div class="staff-stats">
          <div><b>${s.total_apps||0}</b><span>Arizalar</span></div>
          <div><b>${s.confirmed||0}</b><span>Tasdiq</span></div>
          <div><b>${s.commission_percent_base||0}%</b><span>Bonus</span></div>
        </div>
        ${isHead ? `<div class="staff-head-badge">${I.shieldCheck} Bosh administrator</div>` : canManage ? `<div class="staff-actions">
          <button class="btn btn-ghost btn-sm" onclick='Admin.openStaffForm(${JSON.stringify(s).replace(/'/g,"&#39;")})'>${I.edit} Tahrir</button>
          <button class="btn btn-ghost btn-sm ${blocked?'':'staff-block'}" onclick="Admin.toggleStaffStatus('${s.id}','${blocked?'active':'blocked'}')">
            ${blocked?'Faollashtirish':"Bo'shatish"}
          </button>
        </div>` : ''}
      </div>`;
  },
  openStaffForm(staff) {
    const edit = !!staff;
    const s = staff || {};
    showModal(`
      <h3 class="modal-title">${edit?'Xodimni tahrirlash':'Yangi xodim'}</h3>
      <div class="field"><label>F.I.Sh</label>
        <input class="inp" id="sf_name" value="${esc(s.full_name||'')}" placeholder="Familiya Ism"></div>
      <div class="field"><label>Login</label>
        <input class="inp" id="sf_user" value="${esc(s.username||'')}" placeholder="username" ${edit?'disabled':''}></div>
      <div class="field"><label>Parol ${edit?'<span class="opt">(o\'zgartirish uchun)</span>':''}</label>
        <input class="inp" id="sf_pass" type="password" placeholder="${edit?'Bo\'sh qoldiring':'Kamida 6 belgi'}"></div>
      <div class="field"><label>Rol</label>
        <select class="inp" id="sf_role">
          ${(this.admin.role==='head'?this.ROLES:this.ROLES_NONHEAD).map(r=>`<option value="${r.id}" ${s.role===r.id?'selected':''}>${r.label}</option>`).join('')}
        </select></div>
      <div class="field"><label>Qo'shimcha bonus foizi (%) <span class="opt">(ixtiyoriy)</span></label>
        <input class="inp" id="sf_comm" inputmode="numeric" value="${s.commission_percent_base||0}" placeholder="0"></div>
      <div class="modal-actions">
        <button class="btn btn-ghost" onclick="closeModal()">Bekor</button>
        <button class="btn btn-primary" id="sfBtn" onclick="Admin.saveStaff('${edit?s.id:''}')">Saqlash</button>
      </div>`);
  },
  async saveStaff(id) {
    const full_name = document.getElementById('sf_name').value.trim();
    const username = document.getElementById('sf_user').value.trim();
    const password = document.getElementById('sf_pass').value;
    const role = document.getElementById('sf_role').value;
    const commission_percent_base = Number(document.getElementById('sf_comm').value) || 0;
    if (!full_name) return toast('F.I.Sh kiriting', 'err');
    const btn = document.getElementById('sfBtn');
    setLoading(btn, true);
    try {
      if (id) {
        const data = { full_name, role, commission_percent_base };
        if (password) data.password = password;
        await AdminAPI.staffUpdate(id, data);
      } else {
        if (!username) { setLoading(btn,false); return toast('Login kiriting', 'err'); }
        if (password.length < 6) { setLoading(btn,false); return toast('Parol kamida 6 belgi', 'err'); }
        await AdminAPI.staffCreate({ full_name, username, password, role, commission_percent_base });
      }
      closeModal(); toast('Saqlandi', 'ok'); this.viewStaff();
    } catch (e) { setLoading(btn, false); toast(e.message, 'err'); }
  },
  async toggleStaffStatus(id, status) {
    const action = status === 'blocked' ? 'bloklashni' : 'faollashtirishni';
    if (!confirm(`Xodimni ${action} tasdiqlaysizmi?`)) return;
    try { await AdminAPI.staffStatus(id, status); toast('Bajarildi', 'ok'); this.viewStaff(); }
    catch (e) { toast(e.message, 'err'); }
  },


  // ============================================================
  // SOZLAMALAR
  // ============================================================
  // ============================================================
  // XATOLAR — mijoz brauzerida yuz bergan JavaScript xatolari
  // ============================================================
  async viewErrors(days) {
    const d = days || this._errDays || 7;
    this._errDays = d;
    this.root.innerHTML = this.shell('errors', this.loadingBlock());
    try {
      const r = await AdminAPI.clientErrors(d);
      const items = r.items || [];

      const rows = items.length ? items.map((g, i) => {
        const kind = g.kind === 'promise' ? 'Promise' : 'Xato';
        const pages = (g.pages || []).map(p => `<code>${esc(p)}</code>`).join(' ');
        return `<div class="err-row">
          <div class="err-head" onclick="Admin.toggleErr(${i})">
            <span class="err-count">${g.count}</span>
            <div class="err-main">
              <b>${esc(g.message)}</b>
              <span class="err-meta">
                ${kind} · oxirgi ${fmtDate(g.last_seen)}
                ${g.affected ? ` · ${g.affected} mijoz` : ''}
                ${g.devices ? ` · ${g.devices} qurilma` : ''}
              </span>
            </div>
            <span class="err-arrow" id="errArrow${i}">▾</span>
          </div>
          <div class="err-body" id="errBody${i}">
            ${pages ? `<div class="err-line"><span>Sahifa</span>${pages}</div>` : ''}
            ${g.source ? `<div class="err-line"><span>Fayl</span><code>${esc(g.source)}${g.line ? ':' + g.line : ''}</code></div>` : ''}
            ${(g.phones || []).length ? `<div class="err-line"><span>Mijozlar</span>${g.phones.map(p => esc(fmtPhone(p))).join(', ')}</div>` : ''}
            ${g.stack ? `<pre class="err-stack">${esc(g.stack)}</pre>` : ''}
          </div>
        </div>`;
      }).join('') : `<p class="muted-text" style="text-align:center;padding:26px">Bu davrda xato yo'q — yaxshi belgi.</p>`;

      const content = `
        <h1 class="adm-h1">Xatolar</h1>
        <p style="color:var(--ink-2);font-size:13.5px;margin:-6px 0 18px;max-width:62ch">
          Mijoz brauzerida yuz bergan JavaScript xatolari. Bir xil xato bitta qatorga
          yig'iladi. Ma'lumot o'z serverimizda saqlanadi, tashqariga chiqmaydi.
        </p>

        <div class="adm-card" style="max-width:860px">
          <div class="adm-card-title-row">
            <h3 class="adm-card-title">So'nggi ${d} kun — ${items.length} xil xato, jami ${r.total} marta</h3>
            <div style="display:flex;gap:8px;align-items:center">
              <select class="inp" style="width:auto;padding:7px 10px" onchange="Admin.viewErrors(+this.value)">
                <option value="1" ${d===1?'selected':''}>1 kun</option>
                <option value="7" ${d===7?'selected':''}>7 kun</option>
                <option value="30" ${d===30?'selected':''}>30 kun</option>
              </select>
              ${items.length ? `<button class="btn btn-ghost btn-sm" onclick="Admin.clearErrors()">Tozalash</button>` : ''}
            </div>
          </div>
          <div class="err-list">${rows}</div>
        </div>`;
      this.root.innerHTML = this.shell('errors', content);
    } catch (e) {
      this.root.innerHTML = this.shell('errors', this.errorBlock(e.message));
    }
  },

  toggleErr(i) {
    const b = document.getElementById('errBody' + i);
    const a = document.getElementById('errArrow' + i);
    if (!b) return;
    const open = b.classList.toggle('open');
    if (a) a.textContent = open ? '▴' : '▾';
  },

  async clearErrors() {
    if (!confirm("Barcha xato yozuvlari o'chirilsinmi? Bu amalni qaytarib bo'lmaydi.")) return;
    try {
      await AdminAPI.clientErrorsClear();
      toast('Tozalandi', 'ok');
      this.viewErrors(this._errDays);
    } catch (e) { toast(e.message, 'err'); }
  },

  async viewSettings() {
    document.body.className = 'admin-body';
    this.root.innerHTML = this.shell('settings', this.loadingBlock());
    try {
      const [s, backups, reviews, ai] = await Promise.all([
        AdminAPI.settings(),
        AdminAPI.backupList().catch(() => ({ items: [] })),
        AdminAPI.reviewsList().catch(() => ({ items: [] })),
        AdminAPI.aiAdmin().catch(() => null),
      ]);
      const maintenance = !!s.maintenance_mode;
      const renewal = s.renewal_enabled !== false;
      const reqLicense = s.require_driver_license === true;
      const twofa = s.admin_2fa_enabled === true;
      this._backups = backups.items || [];
      const pendingReviews = (reviews.items || []).filter(r => r.status === 'pending');
      const content = `<h1 class="adm-h1">Sozlamalar</h1>` + this.tabs('settings', [['work', 'Ish tartibi'], ['cli', 'Mijozlar'], ['sec', 'Xavfsizlik']], `

        ${this.admin && this.admin.role === 'head' ? `
        <div class="adm-card setting-card" data-g="sec">
          <div class="setting-row">
            <div class="setting-txt">
              <h3><span class="ic-i">${I.lock}</span> Ikki bosqichli kirish (2FA)</h3>
              <p>Yoqilsa, admin login'da paroldan so'ng Telegram'ga yuborilgan 6 xonali kod ham so'raladi. Bosh admin uchun kod bosh admin Telegram'iga, hodimlar uchun ularning ulangan Telegram'iga yuboriladi.</p>
            </div>
            <button class="toggle ${twofa?'on':''}" id="tg2fa" onclick="Admin.toggle2fa(${!twofa})">
              <span class="toggle-knob"></span>
            </button>
          </div>
        </div>

        <div class="adm-card setting-card" data-g="sec">
          <div class="setting-row">
            <div class="setting-txt">
              <h3><span class="ic-i">${I.archive}</span> Hujjatlarni avtomatik o'chirish</h3>
              <p>Doim yoqilgan. Polis berilgandan 1 kun keyin hujjat rasmlari va pasport ma'lumotlari o'chadi. Polis fayli, polis raqami, mashina raqami va telefon qoladi: keyingi yil mijoz shu bilan hujjatsiz yangilaydi.</p>
              <p>Rad etilgan ariza hujjatlari ham 1 kundan keyin o'chadi. 30 kun harakatsiz qolgan, to'lanmagan ariza yopiladi.</p>
            </div>
          </div>
        </div>` : ''}

        <div class="adm-card setting-card" data-g="work">
          <div class="setting-row">
            <div class="setting-txt">
              <h3>Haydovchilik guvohnomasini so'rash</h3>
              <p>Yoqilsa, ariza berishda mijozdan har bir haydovchining guvohnoma seriyasi ham so'raladi</p>
            </div>
            <button class="toggle ${reqLicense?'on':''}" id="tgLicense" onclick="Admin.toggleDriverLicense(${!reqLicense})">
              <span class="toggle-knob"></span>
            </button>
          </div>
        </div>

        <div class="adm-card setting-card" data-g="work">
          <div class="setting-row">
            <div class="setting-txt">
              <h3>Texnik ish rejimi</h3>
              <p>Yoqilsa, mijozlar ilovaga kira olmaydi (faqat texnik xizmat xabari ko'rinadi)</p>
            </div>
            <button class="toggle ${maintenance?'on':''}" id="tgMaint" onclick="Admin.toggleMaintenance(${!maintenance})">
              <span class="toggle-knob"></span>
            </button>
          </div>
          <details class="mini"><summary>Texnik xizmat xabari</summary><input class="inp" id="maintMsg" value="${esc(s.maintenance_message||'')}" placeholder="Ilova vaqtincha texnik xizmatda..."></details>
        </div>

        <div class="adm-card setting-card" data-g="work">
          <div class="setting-row">
            <div class="setting-txt">
              <h3>Polisni yangilash</h3>
              <p>O'chirilsa, mijozlar eski polisni yangilay olmaydi</p>
            </div>
            <button class="toggle ${renewal?'on':''}" id="tgRenew" onclick="Admin.toggleRenewal(${!renewal})">
              <span class="toggle-knob"></span>
            </button>
          </div>
          <details class="mini"><summary>O'chirilgan holatdagi xabar</summary><input class="inp" id="renewMsg" value="${esc(s.renewal_disabled_message||'')}" placeholder="Yangilash vaqtincha mavjud emas"></details>
        </div>

        ${ai ? `<div class="adm-card setting-card" data-g="cli">
          <div class="setting-row">
            <div class="setting-txt">
              <h3>AI operator</h3>
              <p>Bepul. Savollarga javob beradi, arizani to'ldiradi. Kirmagan odam ham yoza oladi. Bugun ${ai.today} ta xabar.</p>
            </div>
            <button class="toggle ${ai.enabled?'on':''}" id="tgAI" aria-label="AI operator" onclick="Admin.toggleAI(${!ai.enabled})"><span class="toggle-knob"></span></button>
          </div>
          ${ai.blocked.map(b => `<div class="kv"><span>${esc(b.name || fmtPhone(b.phone))} — ${fmtDay(b.until)} gacha o'chirilgan</span><b><button class="btn btn-ghost btn-sm" onclick="Admin.unblockAI('${b.id}')">Yoqish</button></b></div>`).join('')}
          ${ai.questions ? this.aiDesk(ai) : ''}
        </div>` : ''}

        <div class="adm-card setting-card" data-g="cli">
          <div class="setting-txt" style="margin-bottom:12px">
            <h3>Yordam — Telegram havolasi</h3>
            <p>Mijoz "Yordam" bo'limida shu Telegram orqali murojaat qiladi (masalan, https://t.me/online_sugurtambot)</p>
          </div>
          <div class="field">
            <label>Telegram havolasi (https://t.me/...)</label>
            <input class="inp" id="supportTg" value="${esc(s.contact_admin_tg_url||'')}" placeholder="https://t.me/online_sugurtambot">
          </div>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="Admin.saveSupportTg()">Saqlash</button>
        </div>

        <div class="adm-card setting-card" data-g="cli">
          <div class="setting-txt" style="margin-bottom:12px">
            <h3>Yangi sharhlar (tasdiqlash kutmoqda) ${pendingReviews.length ? `<span class="flag-badge">${pendingReviews.length}</span>` : ''}</h3>
            <p>Mijozlar polis tayyor bo'lgach avtomatik so'ralgan sharhlar. Tasdiqlansa, pastdagi ro'yxatga qo'shiladi.</p>
          </div>
          <div id="pendingReviewsList">${this.renderPendingReviews(pendingReviews)}</div>
        </div>

        <div class="adm-card setting-card" data-g="cli">
          <div class="setting-txt" style="margin-bottom:12px">
            <h3>Mijoz sharhlari (saytda ko'rinadi)</h3>
            <p>Faqat haqiqiy mijozlardan olingan sharhlarni qo'shing — bosh sahifada ishonch bloki sifatida chiqadi</p>
          </div>
          <div id="testiList">${this.renderTestimonialRows(Array.isArray(s.testimonials) ? s.testimonials : [])}</div>
          <button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="Admin.addTestimonialRow()">+ Sharh qo'shish</button>
          <button class="btn btn-primary btn-sm" style="margin-top:10px" onclick="Admin.saveTestimonials()">Saqlash</button>
        </div>

        <div class="adm-card setting-card" data-g="sec">
          <div class="setting-txt" style="margin-bottom:12px">
            <h3>Zaxira nusxa (backup)</h3>
            <p>Ma'lumotlar bazasi har kuni avtomatik serverning o'z diskiga saqlanadi (oxirgi 14 kun). Tashqi joyga (kompyuteringizga) saqlab qo'yish uchun quyidagidan yuklab oling.</p>
          </div>
          <button class="btn btn-outline btn-sm" id="bkRunBtn" onclick="Admin.backupRun()">${I.refresh} Hozir zaxira olish</button>
          <div id="bkList" style="margin-top:14px">${this.renderBackupList()}</div>
        </div>`);
      this.root.innerHTML = this.shell('settings', content);
    } catch (e) {
      this.root.innerHTML = this.shell('settings', this.errorBlock(e.message));
    }
  },
  // AI bilmagan savollar: bir marta javob yozilsa, keyingi mijozga AI o'zi aytadi
  aiDesk(ai) {
    this._aiQ = ai.questions;
    const q = (x) => `<div class="aq-row"><b>${esc(x.text)}</b>
      <span>${x.phone ? `${esc(x.name || 'Mijoz')}, ${fmtPhone(x.phone)}` : 'Kirmagan mehmon'} · ${fmtDate(x.at)}${x.n > 1 ? ` · ${x.n} marta` : ''}${x.status === 'sent' ? ' · <em>javob kutyapti</em>' : ''}</span>
      <div class="po-act"><button class="btn btn-primary btn-sm" onclick="Admin.aiAnswer('${x.id}')">Javob yozish</button><button class="btn btn-ghost btn-sm" onclick="Admin.aiDrop('${x.id}')">O'chirish</button></div></div>`;
    return `<h4 class="aq-h">AI javob bera olmagan savollar (${ai.questions.length})</h4>
      ${ai.questions.length ? ai.questions.slice(0, 5).map(q).join('') : `<p class="muted-text">Hozircha yo'q.</p>`}
      ${ai.questions.length > 5 ? `<details class="mini"><summary>Yana ${ai.questions.length - 5} ta</summary>${ai.questions.slice(5).map(q).join('')}</details>` : ''}
      <details class="mini"><summary>AI'ga o'rgatilgan javoblar (${ai.learned.length})</summary>
        ${ai.learned.map(l => `<div class="aq-row"><b>${esc(l.keys.join(', '))}</b><span>${esc(l.uz)}</span><div class="po-act"><button class="btn btn-ghost btn-sm" onclick="Admin.aiForget('${esc(l.id)}')">O'chirish</button></div></div>`).join('')}
        <button class="btn btn-outline btn-sm" style="margin-top:10px" onclick="Admin.aiAnswer('')">+ Yangi javob o'rgatish</button></details>`;
  },
  aiAnswer(id) {
    const q = (this._aiQ || []).find(x => x.id === id);
    showModal(`<h3 class="modal-title">${q ? 'Savolga javob' : "AI'ga javob o'rgatish"}</h3>
      ${q ? `<p class="modal-p">${esc(q.text)}</p>` : ''}
      <div class="field"><label for="aqUz">Javob</label><textarea class="inp" id="aqUz" rows="4" maxlength="800"></textarea></div>
      ${q && q.phone ? `<label class="aq-check"><input type="checkbox" id="aqSend" checked> Shu mijozga yuborilsin</label>` : ''}
      ${q ? `<label class="aq-check"><input type="checkbox" id="aqLearn" checked onchange="document.getElementById('aqMore').hidden=!this.checked"> AI eslab qolsin</label>` : ''}
      <div id="aqMore"><div class="field"><label for="aqKeys">Savolda shu so'z bo'lsa, javob beradi (vergul bilan)</label><input class="inp" id="aqKeys" maxlength="300" placeholder="masalan: texosmotr, texnik ko'rik"></div>
      <div class="field"><label for="aqRu">Ruscha javob (ixtiyoriy)</label><textarea class="inp" id="aqRu" rows="2" maxlength="800"></textarea></div></div>
      <p class="err-text" id="aqErr" role="alert"></p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Bekor qilish</button><button class="btn btn-primary" onclick="Admin.aiAnswerYes('${esc(id)}')">Saqlash</button></div>`);
  },
  async aiAnswerYes(id) {
    const v = (x) => { const e = document.getElementById(x); return e ? e.value.trim() : ''; }, on = (x) => { const e = document.getElementById(x); return !!(e && e.checked); };
    try {
      if (id) await AdminAPI.aiResolve(id, { uz: v('aqUz'), ru: v('aqRu'), keys: v('aqKeys'), learn: on('aqLearn'), send: on('aqSend') });
      else await AdminAPI.aiTeach({ uz: v('aqUz'), ru: v('aqRu'), keys: v('aqKeys') });
      closeModal(); toast('Saqlandi', 'ok'); this.viewSettings();
    } catch (e) { document.getElementById('aqErr').textContent = e.message; }
  },
  async aiDrop(id) { try { await AdminAPI.aiDrop(id); this.viewSettings(); } catch (e) { toast(e.message, 'err'); } },
  async aiForget(id) { try { await AdminAPI.aiForget(id); this.viewSettings(); } catch (e) { toast(e.message, 'err'); } },
  renderTestimonialRows(list) {
    if (!list.length) return `<p style="font-size:13px;color:var(--ink-2)">Hali sharh qo'shilmagan</p>`;
    return list.map((t, i) => `
      <div class="testi-row" style="display:flex;gap:8px;margin-top:${i?'10px':'0'};align-items:flex-start">
        <div style="flex:1;display:flex;flex-direction:column;gap:6px">
          <input class="inp testi-name" value="${esc(t.name||'')}" placeholder="Mijoz ismi">
          <input class="inp testi-city" value="${esc(t.city||'')}" placeholder="Shahar (ixtiyoriy)">
          <textarea class="inp testi-text" rows="2" placeholder="Sharh matni">${esc(t.text||'')}</textarea>
        </div>
        <button class="btn btn-outline btn-sm" onclick="this.closest('.testi-row').remove()">${I.x}</button>
      </div>`).join('');
  },
  addTestimonialRow() {
    const wrap = document.getElementById('testiList');
    if (wrap.querySelector('p')) wrap.innerHTML = '';
    wrap.insertAdjacentHTML('beforeend', this.renderTestimonialRows([{}]).replace('margin-top:0', `margin-top:${wrap.children.length?'10px':'0'}`));
  },
  async saveTestimonials() {
    const rows = Array.from(document.querySelectorAll('#testiList .testi-row'));
    const testimonials = rows.map(r => ({
      name: r.querySelector('.testi-name').value.trim(),
      city: r.querySelector('.testi-city').value.trim(),
      text: r.querySelector('.testi-text').value.trim(),
    })).filter(t => t.text);
    try {
      await AdminAPI.setSetting('testimonials', testimonials);
      toast("Sharhlar saqlandi", 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async saveSupportTg() {
    const url = document.getElementById('supportTg').value.trim();
    if (url && !/^https?:\/\//i.test(url)) return toast('Havola https:// bilan boshlanishi kerak', 'err');
    try {
      await AdminAPI.setSetting('contact_admin_tg_url', url);
      toast('Telegram havolasi saqlandi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async toggleMaintenance(enabled) {
    const msg = document.getElementById('maintMsg').value.trim();
    try {
      await AdminAPI.setMaintenance(enabled, msg);
      document.getElementById('tgMaint').className = 'toggle ' + (enabled?'on':'');
      document.getElementById('tgMaint').setAttribute('onclick', `Admin.toggleMaintenance(${!enabled})`);
      toast(enabled?'Texnik rejim yoqildi':'Texnik rejim o\'chirildi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async toggle2fa(enabled) {
    try {
      await AdminAPI.setSetting('admin_2fa_enabled', !!enabled);
      const el = document.getElementById('tg2fa');
      if (el) { el.className = 'toggle ' + (enabled?'on':''); el.setAttribute('onclick', `Admin.toggle2fa(${!enabled})`); }
      toast(enabled ? '2FA yoqildi — keyingi kirishda Telegram kodi so\'raladi' : '2FA o\'chirildi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async toggleAI(on) {
    try { await AdminAPI.setSetting('ai_operator_enabled', on); toast(on ? 'AI operator yoqildi' : "AI operator o'chirildi", 'ok'); this.viewSettings(); }
    catch (e) { toast(e.message, 'err'); }
  },
  async unblockAI(id) {
    try { await AdminAPI.aiUnblock(id); toast('AI bu mijoz uchun yoqildi', 'ok'); this.viewSettings(); }
    catch (e) { toast(e.message, 'err'); }
  },
  async toggleRenewal(enabled) {
    const msg = document.getElementById('renewMsg').value.trim();
    try {
      await AdminAPI.setRenewal(enabled, msg);
      document.getElementById('tgRenew').className = 'toggle ' + (enabled?'on':'');
      document.getElementById('tgRenew').setAttribute('onclick', `Admin.toggleRenewal(${!enabled})`);
      toast(enabled?'Yangilash yoqildi':'Yangilash o\'chirildi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async toggleDriverLicense(enabled) {
    try {
      await AdminAPI.setSetting('require_driver_license', !!enabled);
      const el = document.getElementById('tgLicense');
      el.className = 'toggle ' + (enabled?'on':'');
      el.setAttribute('onclick', `Admin.toggleDriverLicense(${!enabled})`);
      toast(enabled?'Guvohnoma so\'raladi':'Guvohnoma so\'ralmaydi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  renderPendingReviews(items) {
    if (!items.length) return `<p class="muted-text">Hozircha yangi sharh yo'q</p>`;
    return items.map(r => `
      <div class="pending-review-row">
        <div class="prr-stars">${starRow(r.rating, 14)}</div>
        ${r.text ? `<p class="prr-text">"${esc(r.text)}"</p>` : `<p class="prr-text muted-text">Matnsiz, faqat baho</p>`}
        <div class="prr-meta">${esc(r.name||'Mijoz')} · ${fmtPhone(r.phone)} · ${fmtDate(r.createdAt)}</div>
        <div class="prr-actions">
          <button class="btn btn-primary btn-sm" onclick="Admin.reviewApprove('${r._id}')">Tasdiqlash</button>
          <button class="btn btn-ghost btn-sm" onclick="Admin.reviewReject('${r._id}')">Rad etish</button>
        </div>
      </div>`).join('');
  },
  async reviewApprove(id) {
    try {
      await AdminAPI.reviewApprove(id);
      toast('Tasdiqlandi va saytga qo\'shildi', 'ok');
      this.viewSettings();
    } catch (e) { toast(e.message, 'err'); }
  },
  async reviewReject(id) {
    try {
      await AdminAPI.reviewReject(id);
      toast('Rad etildi', 'ok');
      this.viewSettings();
    } catch (e) { toast(e.message, 'err'); }
  },
  renderBackupList() {
    const items = this._backups || [];
    if (!items.length) return `<p class="muted-text">Hozircha zaxira nusxa yo'q</p>`;
    return `<div class="bonus-list">${items.map(b => `
      <div class="bonus-user-row">
        <div><b>${esc(b.name)}</b><span>${fmtDate(b.createdAt)} · ${b.sizeKb} KB</span></div>
        <button class="btn btn-ghost btn-sm" onclick="Admin.backupDownload('${b.name}')">${I.download}</button>
      </div>`).join('')}</div>`;
  },
  async backupRun() {
    const btn = document.getElementById('bkRunBtn');
    setLoading(btn, true, 'Olinmoqda...');
    try {
      await AdminAPI.backupRun();
      toast('Zaxira nusxa olindi', 'ok');
      this.viewSettings();
    } catch (e) {
      setLoading(btn, false);
      toast(e.message, 'err');
    }
  },
  async backupDownload(name) {
    try {
      const blob = await AdminAPI.backupDownload(name);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // BONUSLAR (referral) — bosh admin
  // ============================================================
  async viewBonus() {
    this.root.innerHTML = this.shell('bonus', this.loadingBlock());
    this._bonusSearch = '';
    try {
      const [cfg, ov, rt, po, wh] = await Promise.all([
        AdminAPI.refConfig(), AdminAPI.refOverview(), AdminAPI.refRating(), AdminAPI.payouts().catch(() => null), AdminAPI.wheelList().catch(() => null),
      ]);
      this._refCfg = cfg;
      this._po = po || { open: [], done: [] };
      // Bonus stavkalari: hudud × avto × muddat turi (cheklovli/cheklovsiz).
      // Cheklovsiz polis narxi ikki barobar qimmat — shuning uchun alohida stavka.
      const RATES = [
        ['tsh_yengil_cheklovli',  'Toshkent · Yengil · Cheklovli'],
        ['tsh_yengil_cheklovsiz', 'Toshkent · Yengil · Cheklovsiz'],
        ['tsh_yuk_cheklovli',     'Toshkent · Yuk · Cheklovli'],
        ['tsh_yuk_cheklovsiz',    'Toshkent · Yuk · Cheklovsiz'],
        ['bsh_yengil_cheklovli',  'Viloyat · Yengil · Cheklovli'],
        ['bsh_yengil_cheklovsiz', 'Viloyat · Yengil · Cheklovsiz'],
        ['bsh_yuk_cheklovli',     'Viloyat · Yuk · Cheklovli'],
        ['bsh_yuk_cheklovsiz',    'Viloyat · Yuk · Cheklovsiz'],
      ];
      // Havola limiti polislar SONINI sanaydi — muddat turiga bo'linmaydi
      const LIMITS = [
        ['tsh_yengil', 'Toshkent · Yengil'],
        ['tsh_yuk', 'Toshkent · Yuk'],
        ['bsh_yengil', 'Viloyat · Yengil'],
        ['bsh_yuk', 'Viloyat · Yuk'],
      ];
      // "Toshkent · " / "Viloyat · " qismi alohida — bir xil stavka rejimida yashiriladi
      const zoneLab = (key, lab) => {
        const [zone, ...rest] = lab.split(' · ');
        return `<span class="brr-zone">${zone} · </span>${rest.join(' · ')}`;
      };
      const isBsh = key => key.startsWith('bsh_');
      // Viloyat stavkalari Toshkentnikiga teng bo'lsa (hamma jadvalda) — bitta ro'yxat ko'rsatiladi
      const tables = [cfg.rates, cfg.direct_rates, cfg.first_insurance_rates, cfg.direct_first_insurance_rates, cfg.self_rates];
      const eq = (x, y) => { x = x || { mode:'percent', value:0 }; y = y || { mode:'percent', value:0 }; return x.mode === y.mode && +x.value === +y.value; };
      const sameRates = tables.every(t => RATES.filter(([k]) => !isBsh(k)).every(([k]) => eq(t && t[k], t && t['bsh' + k.slice(3)])))
        && LIMITS.filter(([k]) => !isBsh(k)).every(([k]) => +((cfg.link_limits||{})[k]||0) === +((cfg.link_limits||{})['bsh' + k.slice(3)]||0));
      this._sameRates = sameRates;
      const rateRow = (table, prefix) => ([key, lab]) => {
        const r = (table && table[key]) || { mode:'percent', value:0 };
        return `<div class="bonus-rate-row${isBsh(key) ? ' brr-bsh' : ' brr-tsh'}">
          <span class="brr-lab">${zoneLab(key, lab)}</span>
          <select class="inp brr-mode" id="${prefix}mode_${key}">
            <option value="percent" ${r.mode==='percent'?'selected':''}>Foiz %</option>
            <option value="fixed" ${r.mode==='fixed'?'selected':''}>So'm</option>
          </select>
          <input class="inp brr-val" id="${prefix}val_${key}" inputmode="numeric" value="${r.value||0}">
        </div>`;
      };
      const limitRow = ([key, lab]) => {
        const v = (cfg.link_limits && cfg.link_limits[key]) || 0;
        return `<div class="bonus-limit-row${isBsh(key) ? ' brr-bsh' : ' brr-tsh'}">
          <span class="brr-lab">${zoneLab(key, lab)}</span>
          <input class="inp" id="rlimit_${key}" inputmode="numeric" value="${v}" placeholder="0 = cheklovsiz">
        </div>`;
      };

      const content = `<h1 class="adm-h1">Mijoz bonuslari</h1>` + this.tabs('bonus', [['pay', "To'lash"], ...(wh ? [['wheel', "G'ildirak"]] : []), ['rates', 'Stavkalar'], ['tier', 'Darajalar']], `

        <div class="adm-card setting-card" data-g="rates" style="max-width:640px">
          <div class="setting-row">
            <div class="setting-txt"><h3>Bonus tizimi</h3><p>Mijoz do'stiga sug'urta qildirsa bonus oladi</p></div>
            <button class="toggle ${cfg.enabled?'on':''}" id="tgBonus" onclick="Admin.bonusToggle('enabled',${!cfg.enabled})"><span class="toggle-knob"></span></button>
          </div>
          <div class="setting-row" style="margin-top:10px">
            <div class="setting-txt"><h3>Birinchi sug'urta uchun ham bonus</h3><p>Do'stning birinchi sug'urtasi uchun ham bonus berilsinmi</p></div>
            <button class="toggle ${cfg.first_insurance?'on':''}" id="tgFirst" onclick="Admin.bonusToggle('first_insurance',${!cfg.first_insurance})"><span class="toggle-knob"></span></button>
          </div>
          <div class="setting-row" style="margin-top:10px">
            <div class="setting-txt"><h3>Bonusni chegirma sifatida ishlatish</h3><p>Mijoz bonusini keyingi sug'urtaga chegirma qiladi (faqat karta to'lovda)</p></div>
            <button class="toggle ${cfg.allow_discount?'on':''}" id="tgDisc" onclick="Admin.bonusToggle('allow_discount',${!cfg.allow_discount})"><span class="toggle-knob"></span></button>
          </div>
        </div>

        <div data-g="rates" id="bonusCfg" class="${sameRates ? 'same-rates' : ''}">
        <div class="adm-card setting-card" style="max-width:640px">
          <div class="setting-row">
            <div class="setting-txt"><h3>Viloyatlar uchun ham Toshkent stavkalari</h3><p>Yoqilsa har bir jadvalda faqat bitta ro'yxat qoladi — saqlanganda viloyatga ham shu qiymatlar yoziladi</p></div>
            <button class="toggle ${sameRates?'on':''}" id="tgSameRates" onclick="Admin.toggleSameRates()"><span class="toggle-knob"></span></button>
          </div>
        </div>
        <div class="adm-card setting-card" style="max-width:640px">
          <h3 class="adm-card-title">Taklif havolasi — bonus stavkalari (hudud × avto × muddat)</h3>
          <p style="color:var(--ink-2);font-size:13px;margin-bottom:12px">Mijoz o'z havolasini ulashib do'stini taklif qilsa. Har biri foiz (%) yoki qat'iy so'm summa</p>
          ${RATES.map(rateRow(cfg.rates, 'r')).join('')}

          ${cfg.first_insurance ? `
          <h4 class="bonus-limit-title">Do'stning birinchi sug'urtasi uchun stavka (hudud × avto × muddat)</h4>
          ${RATES.map(rateRow(cfg.first_insurance_rates, 'fi')).join('')}
          ` : ''}

          <h4 class="bonus-limit-title">Bitta do'st raqami uchun necha marta bonus berilsin (hudud × avto)</h4>
          <p style="color:var(--ink-2);font-size:12.5px;margin-bottom:10px">0 = cheklovsiz. Shu limitdan keyin o'sha do'st raqamidan kelgan yangi arizalar uchun havola orqali bonus berilmaydi</p>
          ${LIMITS.map(limitRow).join('')}

          <div class="field" style="margin-top:14px">
            <label>Bonus olish uchun murojaat (Telegram havolasi)</label>
            <input class="inp" id="refContact" value="${esc(cfg.payout_contact||'')}" placeholder="https://t.me/...">
          </div>
          <div class="field" style="margin-top:14px">
            <label>Bonusni yechib olish uchun kutish muddati (kun)</label>
            <input class="inp" id="refWaitDays" inputmode="numeric" value="${cfg.payout_wait_days||0}" placeholder="0 = darhol">
            <p class="hint">Mijoz so'nggi bonus tushgan kundan shuncha kun o'tgach murojaat qila oladi</p>
          </div>
          <button class="btn btn-primary" style="margin-top:14px" onclick="Admin.bonusSaveConfig()">Saqlash</button>
        </div>

        <div class="adm-card setting-card" style="max-width:640px">
          <div class="setting-row">
            <div class="setting-txt"><h3>Boshqa odam uchun — alohida bonus</h3><p>Mijoz ilova ichida "Boshqa odam uchun" bo'limidan to'g'ridan-to'g'ri do'stiga sug'urta qilib bersa</p></div>
            <button class="toggle ${cfg.direct_enabled?'on':''}" id="tgDirect" onclick="Admin.bonusToggle('direct_enabled',${!cfg.direct_enabled})"><span class="toggle-knob"></span></button>
          </div>
          <div style="margin-top:12px">${RATES.map(rateRow(cfg.direct_rates, 'dr')).join('')}</div>
          ${cfg.first_insurance ? `
          <h4 class="bonus-limit-title">Do'stning birinchi sug'urtasi uchun stavka (hudud × avto × muddat)</h4>
          ${RATES.map(rateRow(cfg.direct_first_insurance_rates, 'dfi')).join('')}
          ` : ''}
          <button class="btn btn-primary" style="margin-top:14px" onclick="Admin.bonusSaveConfig()">Saqlash</button>
        </div>

        <div class="adm-card setting-card" style="max-width:640px">
          <div class="setting-row">
            <div class="setting-txt"><h3>O'ziga sug'urta uchun bonus (cashback)</h3><p>Mijoz o'zi uchun polis rasmiylashtirganda ham bonus oladi — har bir polis uchun</p></div>
            <button class="toggle ${cfg.self_enabled?'on':''}" id="tgSelf" onclick="Admin.bonusToggle('self_enabled',${!cfg.self_enabled})"><span class="toggle-knob"></span></button>
          </div>
          ${cfg.self_enabled ? `
          <h4 class="bonus-limit-title">Cashback stavkasi (hudud × avto × muddat)</h4>
          <p style="color:var(--ink-2);font-size:12.5px;margin-bottom:10px">Har bir yakunlangan polis uchun mijoz o'z balansiga shu miqdorda bonus oladi. Foiz (%) yoki qat'iy so'm.</p>
          ${RATES.map(rateRow(cfg.self_rates, 'sf')).join('')}
          <button class="btn btn-primary" style="margin-top:14px" onclick="Admin.bonusSaveConfig()">Saqlash</button>
          ` : ''}
        </div>

        </div>
        ${wh ? this.wheelTab(cfg, wh) : ''}
        ${po ? `<div class="adm-card" data-g="pay">
          <h3 class="adm-card-title">Karta yuborgan mijozlar (${po.open.length})</h3>
          ${po.open.length ? po.open.map(p => this.payoutRow(p)).join('') : `<p class="muted-text" style="padding:6px 0">Hozircha so'rov yo'q. Mijoz karta yuborsa, sizga Telegramda ham xabar keladi.</p>`}
          ${po.done.length ? `<details class="mini"><summary>Yopilgan so'rovlar (${po.done.length})</summary>${po.done.map(p => this.payoutDone(p)).join('')}</details>` : ''}
        </div>
        <div class="adm-card setting-card" data-g="pay" style="max-width:640px">
          <div class="setting-row">
            <div class="setting-txt"><h3>Kartaga to'lash</h3><p>Mijoz bonusni olish uchun karta raqamini o'zi yuboradi</p></div>
            <button class="toggle ${cfg.payout_card?'on':''}" id="tgPayCard" aria-label="Kartaga to'lash" onclick="Admin.bonusToggle('payout_card',${!cfg.payout_card})"><span class="toggle-knob"></span></button>
          </div>
          <div class="po-set">
            <div class="field"><label for="poDays">Necha kun ichida to'laysiz</label><input class="inp" id="poDays" inputmode="numeric" value="${+cfg.payout_days||7}"></div>
            <div class="field"><label for="poMin">Eng kam summa, so'm</label><input class="inp" id="poMin" inputmode="numeric" value="${+cfg.payout_min||0}"></div>
          </div>
          <p class="hint">Mijozga shu muddat aytiladi. Eng kam summa 0 bo'lsa, istalgan bonusni so'rashi mumkin.</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="Admin.payoutSaveSet()">Saqlash</button>
        </div>` : ''}
        <div class="adm-card" data-g="pay">
          <div class="adm-card-title-row">
            <h3 class="adm-card-title">Mijozlardagi bonuslar (<span id="bonusOvCount">${ov.items.length}</span>)</h3>
            <div style="display:flex;align-items:center;gap:10px">
              <span class="bonus-total-unpaid" id="bonusOvUnpaid">${fmtSom(ov.total_unpaid||0)}</span>
              <button class="btn btn-ghost btn-sm" onclick="Admin.exportBonusCSV()"><span class="ic-i">${I.download}</span> Excel</button>
            </div>
          </div>
          <div class="bonus-search">
            <input class="inp" id="bonusSearchInp" placeholder="Ism yoki telefon bo'yicha qidirish..." oninput="Admin.onBonusSearch(this.value)">
          </div>
          <div class="bonus-list" id="bonusOvList">${this.renderBonusOvRows(ov.items)}</div>
        </div>

        <div class="adm-card setting-card" data-g="tier">
          <h3 class="adm-card-title"><span class="ic-i">${I.levels}</span> Darajalar tizimi (viloyat oboroti bo'yicha)</h3>
          <p style="color:var(--ink-2);font-size:13px;margin-bottom:12px">Mijoz darajasi u keltirgan <b>viloyat</b> oboroti bo'yicha ko'tariladi (Toshkent hisobga <b>olinmaydi</b>; taklif havolasi + do'stiga to'g'ridan-to'g'ri qilingan sug'urta <b>birga</b>). Har bir daraja uchun kerakli oborot va shu darajaga birinchi marta erishilganda beriladigan bonusni belgilang (so'm).</p>
          <div class="tier-cfg-head"><span>Daraja</span><span>Kerakli oborot</span><span>Daraja bonusi</span></div>
          ${(cfg.tiers||[]).map(t => `
            <div class="tier-cfg-row">
              <span class="tcr-lab">${tierGem(t.id, 20)} ${esc(t.label||t.id)}</span>
              <input class="inp tcr-min" data-id="${esc(t.id)}" inputmode="numeric" value="${+t.min||0}" ${t.id==='yangi'?'disabled':''}>
              <input class="inp tcr-bonus" data-id="${esc(t.id)}" inputmode="numeric" value="${+t.bonus||0}" ${t.id==='yangi'?'disabled':''}>
            </div>`).join('')}
          <button class="btn btn-primary" style="margin-top:12px" onclick="Admin.saveTiers()">Saqlash</button>
        </div>

        <div class="adm-card" data-g="tier">
          <h3 class="adm-card-title"><span class="ic-i">${I.trophy}</span> Reyting (viloyat oboroti bo'yicha)</h3>
          <div class="bonus-list" id="bonusRtList">${this.renderBonusRtRows(rt.items)}</div>
        </div>`);
      this.root.innerHTML = this.shell('bonus', content);
    } catch (e) {
      this.root.innerHTML = this.shell('bonus', this.errorBlock(e.message));
    }
  },
  tierBadge(tier) {
    if (!tier || !tier.id) return '';
    return `<span class="tier-badge tier-${esc(tier.id)}">${tierGem(tier.id, 14)} ${esc(tier.label||'')}</span>`;
  },
  renderBonusOvRows(items) {
    if (!items.length) return `<p class="muted-text" style="padding:14px">Hozircha to'lanadigan bonus yo'q</p>`;
    return items.map(u => `
      <div class="bonus-user-row">
        <div onclick="Admin.bonusHistory('${u.phone}','${esc(u.name)}')" style="cursor:pointer">
          <b>${esc(u.name)} ${this.tierBadge(u.tier)} ${u.flagged?`<span class="flag-badge" title="Shubhali faoliyat — to'lashdan oldin tarixni tekshiring"><span class="ic-i">${I.warn}</span> Tekshiring</span>`:''}</b>
          <span>${fmtPhone(u.phone)}</span>
        </div>
        <div class="bur-bal">${fmtSom(u.balance)}</div>
        ${u.open ? `<span class="muted-text">Karta yuborgan</span>` : `<div class="bur-act">
          ${this._refCfg && this._refCfg.payout_card ? `<button class="btn btn-primary btn-sm" onclick="Admin.askCard('${u.phone}',this)" ${Date.now() - (u.card_asked_at || 0) < 3 * 86400e3 ? 'disabled' : ''}>${Date.now() - (u.card_asked_at || 0) < 3 * 86400e3 ? "Karta so'ralgan" : "Karta so'rash"}</button>` : ''}
          <button class="btn btn-ghost btn-sm" onclick="Admin.bonusPayout('${u.phone}', ${u.balance})">Naqd berildi</button></div>`}
      </div>`).join('');
  },
  // ---------- KARTAGA TO'LASH ----------
  payoutRow(p) {
    const left = Math.ceil((p.due_at - Date.now()) / 86400e3);
    return `<div class="po-row${p.late ? ' late' : ''}" data-id="${esc(p.id)}">
      <div class="po-row-top"><b>${esc(p.name)}</b><span class="po-sum">${fmtSom(p.amount)}</span></div>
      <div class="po-due">${fmtPhone(p.phone)} · ${p.late ? `<b>Muddati o'tdi (${fmtDay(p.due_at)})</b>` : `${fmtDay(p.due_at)} gacha, ${left} kun qoldi`}</div>
      ${this.kv('Karta raqami', p.card.replace(/(\d{4})(?=\d)/g, '$1 '), true)}
      ${this.kv('Karta egasi', p.holder, true)}
      ${(p.wheel || []).map(w => this.kv(`G'ildirak${w.plate ? ` · ${esc(w.plate)}` : ''}`, `${fmtSom(w.base)}dan ${w.percent}%: ${fmtSom(w.amount)}`)).join('')}
      <div class="po-act">
        <button class="btn btn-primary btn-sm" onclick="Admin.payoutPay('${esc(p.id)}')">${I.upload || I.doc} Chekni yuklash</button>
        <button class="btn btn-ghost btn-sm" onclick="Admin.payoutReject('${esc(p.id)}')">Qaytarish</button>
      </div>
    </div>`;
  },
  // ---------- BONUS G'ILDIRAGI ----------
  wheelTab(cfg, wh) {
    const STATE = { wait: ['Karta yubormagan', 'wait'], open: ['Karta yuborgan', 'open'], paid: ["To'langan", 'ok'], used: ['Chegirmaga ishlatgan', ''] };
    const day = cfg.wheel_until ? new Date(+cfg.wheel_until + 5 * 36e5).toISOString().slice(0, 10) : '';
    return `<div class="adm-card setting-card" data-g="wheel" style="max-width:640px">
        <div class="setting-row">
          <div class="setting-txt"><h3>Bonus g'ildiragi</h3><p>Puli to'lanib, polisi tayyor bo'lgan mijoz bir marta aylantiradi. Yoqilishidan oldin tayyor bo'lgan polislarga chiqmaydi.</p></div>
          <button class="toggle ${cfg.wheel_enabled ? 'on' : ''}" id="tgWheel" aria-label="Bonus g'ildiragi" onclick="Admin.wheelToggle(${!cfg.wheel_enabled})"><span class="toggle-knob"></span></button>
        </div>
        <div class="po-set">
          <div class="field"><label for="whMin">Eng kam foiz</label><input class="inp" id="whMin" inputmode="numeric" value="${+cfg.wheel_min}" oninput="Admin.wheelHint()"></div>
          <div class="field"><label for="whMax">Eng ko'p foiz</label><input class="inp" id="whMax" inputmode="numeric" value="${+cfg.wheel_max}" oninput="Admin.wheelHint()"></div>
          <div class="field"><label for="whUntil">Aksiya tugaydigan kun</label><input class="inp" id="whUntil" type="date" value="${day}"></div>
        </div>
        <p class="hint" id="whHint">${this.wheelCost(+cfg.wheel_min, +cfg.wheel_max)}</p>
        <p class="hint">G'ildirak yoqiq paytda "O'ziga sug'urta uchun bonus (cashback)" berilmaydi: bitta polisga ikki marta to'lanmaydi. Do'stini taklif qilgan mijozning bonusi eskicha qoladi.</p>
        <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="Admin.wheelSave()">Saqlash</button>
      </div>
      <div class="adm-card" data-g="wheel">
        <h3 class="adm-card-title">Yutuqlar (${wh.count})</h3>
        <div class="wh-sum"><div><span>Jami</span><b>${fmtSom(wh.total)}</b></div><div><span>To'lanishi kerak</span><b class="due">${fmtSom(wh.wait + wh.open)}</b></div><div><span>To'langan</span><b>${fmtSom(wh.paid)}</b></div></div>
        ${wh.items.length ? wh.items.map(x => `<div class="bonus-user-row"><div><b>${esc(x.name)}</b><span>${fmtPhone(x.phone)}${x.plate ? ` · ${esc(x.plate)}` : ''}</span><span>${fmtSom(x.base)}dan ${+x.percent}% · ${fmtDay(x.at)}</span></div>
          <div class="wh-r"><b class="bur-bal">${fmtSom(x.amount)}</b><span class="wh-st ${STATE[x.state][1]}">${STATE[x.state][0]}</span></div></div>`).join('') : `<p class="muted-text" style="padding:6px 0">Hali hech kim aylantirmagan.</p>`}
      </div>`;
  },
  wheelCost(a, b) {
    if (!(a > 0 && b > 0)) return 'Foizlarni butun son bilan yozing.';
    const avg = (a + b) / 2, top = Math.max(a, b);
    return `Hamma foiz teng tushadi, o'rtacha ${String(avg).replace('.', ',')}%. 160 000 so'mlik polisdan o'rtacha ${fmtSom(Math.round(1600 * avg))}, eng ko'pi ${fmtSom(1600 * top)} qaytarasiz.`;
  },
  wheelHint() {
    const v = (id) => Math.min(25, +document.getElementById(id).value.replace(/\D/g, '') || 0);
    document.getElementById('whHint').textContent = this.wheelCost(v('whMin'), v('whMax'));
  },
  async wheelToggle(on) {
    if (on && !confirm("Yoqsangiz, shu daqiqadan keyin tayyor bo'lgan har bir polis egasi g'ildirak aylantiradi va yutug'ini sizdan oladi. Yoqilsinmi?")) return;
    if (await this.wheelSave({ wheel_enabled: on })) this.viewBonus();
  },
  async wheelSave(more) {
    const num = (id) => +document.getElementById(id).value.replace(/\D/g, ''), day = document.getElementById('whUntil').value;
    if (!(num('whMin') > 0 && num('whMax') > 0)) { toast('Foizlarni butun son bilan yozing', 'err'); return false; }
    try {
      const { config: c } = await AdminAPI.refSaveConfig({ wheel_min: num('whMin'), wheel_max: num('whMax'), wheel_until: day ? Date.parse(`${day}T23:59:59+05:00`) : 0, ...more });
      document.getElementById('whMin').value = c.wheel_min; document.getElementById('whMax').value = c.wheel_max; this.wheelHint();
      toast('Saqlandi', 'ok');
      return true;
    } catch (e) { toast(e.message, 'err'); return false; }
  },
  payoutDone(p) {
    const mark = p.status === 'rejected' ? `Qaytarilgan: ${esc(p.reason)}` : p.confirmed === 'yes' ? 'Mijoz oldi' : p.confirmed === 'no' ? `<b class="po-bad">Mijoz pul tushmadi dedi</b>` : "To'langan";
    return `<div class="bonus-user-row"><div><b>${esc(p.name)}</b><span>${fmtPhone(p.phone)} · ${esc(p.brand)} •••• ${esc(p.last4)}${p.paid_at ? ` · ${fmtDay(p.paid_at)}` : ''}</span><span>${mark}</span></div>
      <div class="bur-bal">${fmtSom(p.amount)}</div>${p.receipt ? `<a class="btn btn-ghost btn-sm" href="${UPLOADS}/${esc(p.receipt)}" target="_blank" rel="noopener">Chek</a>` : ''}</div>`;
  },
  payoutPay(id) {
    const p = this._po.open.find(x => x.id === id);
    if (!p) return;
    this._poFile = null;
    showModal(`<h3 class="modal-title">Chekni yuklash</h3>
      <p class="modal-p">${esc(p.name)}, ${fmtSom(p.amount)}, ${esc(p.brand)} •••• ${esc(p.last4)}. Pulni o'tkazib bo'lgach, chekni yuklang: u mijozga boradi, bonus balansidan shu summa yechiladi.</p>
      <label class="po-file" id="poFileBox"><input type="file" accept="image/*,application/pdf" onchange="Admin.payoutFile(this)"><span>${I.doc} Chek rasmi yoki PDF tanlang</span></label>
      <p class="err-text" id="poErr" role="alert"></p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Bekor qilish</button><button class="btn btn-primary" id="poBtn" disabled onclick="Admin.payoutPayYes('${esc(id)}','${esc(p.last4)}')">To'landi, yuborish</button></div>`);
  },
  payoutFile(inp) {
    const f = inp.files && inp.files[0];
    if (!f) return;
    this._poFile = f;
    document.querySelector('#poFileBox span').textContent = f.name;
    document.getElementById('poBtn').disabled = false;
  },
  async payoutPayYes(id, last4) {
    const btn = document.getElementById('poBtn'), err = document.getElementById('poErr');
    if (!this._poFile) return;
    err.textContent = '';
    setLoading(btn, true, 'Yuborilmoqda...');
    try {
      const r = await AdminAPI.payoutPay(id, this._poFile, last4);
      closeModal();
      toast(`Chek mijozga yuborildi. Balansi: ${fmtSom(r.balance)}`, 'ok');
      this.viewBonus();
    } catch (e) { setLoading(btn, false); err.textContent = e.message; }
  },
  payoutReject(id) {
    showModal(`<h3 class="modal-title">So'rovni qaytarish</h3><p class="modal-p">Bonus mijozning balansida qoladi. Sababini mijoz ko'radi.</p>
      <div class="field"><label for="poWhy">Sababi</label><input class="inp" id="poWhy" maxlength="200" placeholder="Karta raqami xato, qayta yuboring"></div>
      <p class="err-text" id="poErr" role="alert"></p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Bekor qilish</button><button class="btn btn-primary" onclick="Admin.payoutRejectYes('${esc(id)}')">Qaytarish</button></div>`);
  },
  async payoutRejectYes(id) {
    try { await AdminAPI.payoutReject(id, document.getElementById('poWhy').value.trim()); closeModal(); toast('Mijozga qaytarildi', 'ok'); this.viewBonus(); }
    catch (e) { document.getElementById('poErr').textContent = e.message; }
  },
  async payoutSaveSet() {
    const num = (id) => Math.max(0, Number(document.getElementById(id).value.replace(/\D/g, '')) || 0);
    try {
      const r = await AdminAPI.refSaveConfig({ payout_days: num('poDays'), payout_min: num('poMin') });
      if (r && r.config) { document.getElementById('poDays').value = r.config.payout_days; document.getElementById('poMin').value = r.config.payout_min; }
      toast('Saqlandi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async askCard(phone, btn) {
    btn.disabled = true;
    try { await AdminAPI.askCard(phone); btn.textContent = "Karta so'ralgan"; toast("Mijozga xabar yuborildi", 'ok'); }
    catch (e) { btn.disabled = false; toast(e.message, 'err'); }
  },
  renderBonusRtRows(items) {
    if (!items.length) return `<p class="muted-text" style="padding:14px">Hali taklif yo'q</p>`;
    return items.map(u => `
      <div class="bonus-rank-row" onclick="Admin.bonusHistory('${u.phone}','${esc(u.name)}')" style="cursor:pointer">
        <span class="brk-n">#${u.rank}</span>
        <div><b>${esc(u.name)} ${this.tierBadge(u.tier)}</b><span>${fmtPhone(u.phone)}</span></div>
        <div class="brk-c">${fmtSom(u.turnover||0)} oborot</div>
      </div>`).join('');
  },
  async saveTiers() {
    const tiers = [];
    document.querySelectorAll('.tier-cfg-row').forEach(row => {
      const minEl = row.querySelector('.tcr-min');
      const bonusEl = row.querySelector('.tcr-bonus');
      if (!minEl || !bonusEl) return;
      tiers.push({
        id: minEl.getAttribute('data-id'),
        min: Math.max(0, Math.round(Number(minEl.value) || 0)),
        bonus: Math.max(0, Math.round(Number(bonusEl.value) || 0)),
      });
    });
    try { await AdminAPI.refSaveConfig({ tiers }); toast('Darajalar saqlandi', 'ok'); }
    catch (e) { toast(e.message, 'err'); }
  },
  onBonusSearch(v) {
    this._bonusSearch = v;
    clearTimeout(this._bonusSearchT);
    this._bonusSearchT = setTimeout(() => this.runBonusSearch(v.trim()), 300);
  },
  async runBonusSearch(q) {
    try {
      const [ov, rt] = await Promise.all([ AdminAPI.refOverview(q), AdminAPI.refRating(q) ]);
      const ovList = document.getElementById('bonusOvList');
      const rtList = document.getElementById('bonusRtList');
      const ovCount = document.getElementById('bonusOvCount');
      const ovUnpaid = document.getElementById('bonusOvUnpaid');
      if (ovList) ovList.innerHTML = this.renderBonusOvRows(ov.items);
      if (rtList) rtList.innerHTML = this.renderBonusRtRows(rt.items);
      if (ovCount) ovCount.textContent = ov.items.length;
      if (ovUnpaid) ovUnpaid.textContent = fmtSom(ov.total_unpaid||0);
    } catch (e) { toast(e.message, 'err'); }
  },
  async bonusToggle(key, val) {
    try {
      const patch = {}; patch[key] = val;
      await AdminAPI.refSaveConfig(patch);
      toast('Saqlandi', 'ok');
      // first_insurance yoqilsa/o'chirilsa stavka qatori ko'rinishi o'zgaradi — qayta chizamiz
      if (key === 'first_insurance' || key === 'self_enabled') { this.viewBonus(); return; }
      const id = { payout_card:'tgPayCard', enabled:'tgBonus', allow_discount:'tgDisc', direct_enabled:'tgDirect' }[key];
      const el = document.getElementById(id);
      el.className = 'toggle ' + (val?'on':'');
      el.setAttribute('onclick', `Admin.bonusToggle('${key}',${!val})`);
    } catch (e) { toast(e.message, 'err'); }
  },
  toggleSameRates() {
    this._sameRates = !this._sameRates;
    const box = document.getElementById('bonusCfg'), tg = document.getElementById('tgSameRates');
    if (box) box.classList.toggle('same-rates', this._sameRates);
    if (tg) tg.classList.toggle('on', this._sameRates);
    toast(this._sameRates ? "Viloyat qatorlari yashirildi — «Saqlash»ni bosing" : "Viloyat stavkalari alohida ko'rsatildi", 'ok');
  },
  async bonusSaveConfig() {
    // Stavkalar 8 kalit (hudud × avto × muddat turi), limitlar esa 4 kalit
    const keys = [
      'tsh_yengil_cheklovli','tsh_yengil_cheklovsiz','tsh_yuk_cheklovli','tsh_yuk_cheklovsiz',
      'bsh_yengil_cheklovli','bsh_yengil_cheklovsiz','bsh_yuk_cheklovli','bsh_yuk_cheklovsiz',
    ];
    const limitKeys = ['tsh_yengil','tsh_yuk','bsh_yengil','bsh_yuk'];
    const same = !!this._sameRates;
    // Bir xil stavka rejimida viloyat kaliti Toshkent maydonidan o'qiladi
    const src = k => same && k.startsWith('bsh_') ? 'tsh' + k.slice(3) : k;
    const readRates = (prefix) => {
      const rates = {};
      keys.forEach(k => {
        const modeEl = document.getElementById(prefix+'mode_'+src(k));
        const valEl = document.getElementById(prefix+'val_'+src(k));
        if (!modeEl || !valEl) return;
        rates[k] = { mode: modeEl.value, value: Number(valEl.value) || 0 };
      });
      return rates;
    };
    const rates = readRates('r');
    const direct_rates = readRates('dr');
    const first_insurance_rates = readRates('fi');
    const direct_first_insurance_rates = readRates('dfi');
    const self_rates = readRates('sf');
    const link_limits = {};
    limitKeys.forEach(k => {
      const el = document.getElementById('rlimit_' + src(k));
      if (el) link_limits[k] = Math.max(0, Number(el.value) || 0);
    });
    const payout_contact = document.getElementById('refContact').value.trim();
    if (payout_contact && !/^https?:\/\//i.test(payout_contact)) return toast('Havola https:// bilan boshlanishi kerak', 'err');
    const payout_wait_days = Math.max(0, Number(document.getElementById('refWaitDays').value) || 0);
    const body = { rates, direct_rates, link_limits, payout_contact, payout_wait_days };
    if (Object.keys(first_insurance_rates).length) body.first_insurance_rates = first_insurance_rates;
    if (Object.keys(direct_first_insurance_rates).length) body.direct_first_insurance_rates = direct_first_insurance_rates;
    if (Object.keys(self_rates).length) body.self_rates = self_rates;
    try {
      await AdminAPI.refSaveConfig(body);
      toast('Bonus sozlamalari saqlandi', 'ok');
    } catch (e) { toast(e.message, 'err'); }
  },
  async bonusPayout(phone, balance) {
    if (!confirm(`${fmtSom(balance)} bonusni naqd berdingizmi? Balans 0 ga tushadi, mijozga chek bormaydi.`)) return;
    try {
      await AdminAPI.refPayout(phone);
      toast('To\'landi deb belgilandi', 'ok');
      this.viewBonus();
    } catch (e) { toast(e.message, 'err'); }
  },
  async bonusHistory(phone, name) {
    showModal(`<h3 class="modal-title">${esc(name)} — bonus tarixi</h3><div id="bonusHistBody" style="padding:8px 0">${this.loadingBlock ? this.loadingBlock() : 'Yuklanmoqda...'}</div>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">Yopish</button></div>`);
    try {
      const ub = await ClientAPI.refUser(phone);
      const txs = ub.transactions || [];
      const FLAG_LABELS = {
        ip_match: 'Referrer va do\'stning IP manzili bir xil',
        high_velocity: 'So\'nggi 24 soatda juda ko\'p bonus olgan',
      };
      const rows = txs.length ? txs.map(t => `
        <div class="bx-tx">
          <div><b>${t.type==='earned'?'Bonus qo\'shildi':t.type==='paid'?'To\'lab berildi':t.type==='discount'?'Chegirma':'—'}</b>
            <span>${fmtDate(t.createdAt)}</span>
            ${t.note ? `<span class="bx-tx-note">${esc(plainText(t.note))}</span>` : ''}
            ${t.receipt ? `<a class="bx-tx-note" href="${UPLOADS}/${esc(t.receipt)}" target="_blank" rel="noopener">Chekni ko'rish</a>` : ''}
            ${t.flagged ? `<span class="flag-badge"><span class="ic-i">${I.warn}</span> ${(t.flag_reasons||[]).map(r=>FLAG_LABELS[r]||r).join(', ')}</span>` : ''}</div>
          <div class="bx-amt ${t.amount<0?'neg':''}">${t.amount>0?'+':''}${fmtSom(Math.abs(t.amount))}</div>
        </div>`).join('') : `<p class="muted-text" style="text-align:center;padding:16px">Hozircha tranzaksiya yo'q</p>`;
      const body = document.getElementById('bonusHistBody');
      if (body) body.innerHTML = `
        <div style="display:flex;justify-content:space-between;padding:8px 2px 14px;border-bottom:1px solid var(--line);margin-bottom:6px">
          <span class="muted-text">Balans: <b style="color:var(--ink)">${fmtSom(ub.balance)}</b></span>
          <span class="muted-text">Jami ishlangan: <b style="color:var(--ink)">${fmtSom(ub.total_earned)}</b></span>
        </div>
        ${rows}`;
    } catch (e) {
      const body = document.getElementById('bonusHistBody');
      if (body) body.innerHTML = `<p class="muted-text" style="padding:14px">${esc(e.message)}</p>`;
    }
  },

  // ============================================================
  // OMMAVIY XABAR (BROADCAST)
  // ============================================================
  async viewBroadcast() {
    this.root.innerHTML = this.shell('broadcast', this.loadingBlock());
    try {
      const list = await AdminAPI.broadcastList();
      this._broadcasts = list.items || [];
      const content = `
        <h1 class="adm-h1">Ommaviy xabar</h1>

        <div class="adm-card setting-card" style="max-width:640px">
          <h3 class="adm-card-title">Yangi xabar yuborish</h3>
          <p style="color:var(--ink-2);font-size:13px;margin-bottom:12px">Barcha ro'yxatdan o'tgan mijozlarga yuboriladi (ilova ichi + Telegram)</p>
          <div class="field"><label>Sarlavha</label><input class="inp" id="bcTitle" placeholder="Masalan: Yangi aksiya!"></div>
          <div class="field"><label>Matn</label><textarea class="inp" id="bcMessage" rows="4" placeholder="Xabar matni..."></textarea></div>
          <div class="field"><label>Rasm (ixtiyoriy)</label><input class="inp" type="file" id="bcImage" accept="image/*"></div>
          <div class="field"><label>Qisqa video (ixtiyoriy)</label><input class="inp" type="file" id="bcVideo" accept="video/*"></div>
          <div class="field"><label>Video havolasi (ixtiyoriy)</label><input class="inp" id="bcVideoUrl" placeholder="https://..."></div>
          <button class="btn btn-primary" style="margin-top:14px" id="bcSendBtn" onclick="Admin.broadcastSend()">${I.send} Yuborish</button>
        </div>

        <div class="adm-card" style="max-width:640px">
          <h3 class="adm-card-title">Yuborilgan xabarlar (${this._broadcasts.length})</h3>
          <div id="bcList">${this.renderBroadcastList()}</div>
        </div>`;
      this.root.innerHTML = this.shell('broadcast', content);
    } catch (e) {
      this.root.innerHTML = this.shell('broadcast', this.errorBlock(e.message));
    }
  },
  renderBroadcastList() {
    const list = this._broadcasts || [];
    if (!list.length) return `<p class="muted-text" style="padding:14px">Hozircha xabar yuborilmagan</p>`;
    return list.map(b => `
      <div class="broadcast-row">
        ${b.image ? `<img class="broadcast-thumb" src="${grossFileUrl(b.image)}">` : (b.video ? `<video class="broadcast-thumb" src="${grossFileUrl(b.video)}" muted></video>` : '')}
        <div class="broadcast-info">
          <b>${esc(b.title)}</b>
          <span>${esc((b.message||'').slice(0,80))}${(b.message||'').length>80?'…':''}</span>
          <span class="muted-text">${fmtDate(b.createdAt)} · ${b.sent_count||0} ta mijozga yuborildi</span>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="Admin.broadcastDelete('${b._id}')">${I.x}</button>
      </div>`).join('');
  },
  async broadcastSend() {
    const title = document.getElementById('bcTitle').value.trim();
    const message = document.getElementById('bcMessage').value.trim();
    if (!title || !message) return toast('Sarlavha va matnni kiriting', 'err');
    const imageFile = document.getElementById('bcImage').files[0];
    const videoFile = document.getElementById('bcVideo').files[0];
    const videoUrl = document.getElementById('bcVideoUrl').value.trim();
    const btn = document.getElementById('bcSendBtn');
    setLoading(btn, true, 'Yuborilmoqda...');
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('message', message);
      if (imageFile) fd.append('image', imageFile);
      if (videoFile) fd.append('video', videoFile);
      if (videoUrl) fd.append('video_url', videoUrl);
      await AdminAPI.broadcastSend(fd);
      toast('Xabar yuborilmoqda', 'ok');
      this.viewBroadcast();
    } catch (e) {
      setLoading(btn, false);
      toast(e.message, 'err');
    }
  },
  async broadcastDelete(id) {
    if (!confirm("Bu xabarni o'chirmoqchimisiz? Mijozlar kabinetidan va Telegramdan ham o'chadi.")) return;
    try {
      await AdminAPI.broadcastDelete(id);
      toast("O'chirildi", 'ok');
      this.viewBroadcast();
    } catch (e) { toast(e.message, 'err'); }
  },

  // ============================================================
  // PROFIL
  // ============================================================
  viewProfile() {
    document.body.className = 'admin-body';
    const a = this.admin;
    const content = `
      <h1 class="adm-h1">Profil</h1>
      <div class="adm-card" style="max-width:480px">
        <div class="adm-profile-head">
          <div class="aph-av">${initials(a.full_name||a.username)}</div>
          <div><b>${esc(a.full_name||a.username)}</b><span>${this.roleLabel(a.role)}</span></div>
        </div>
        <div style="margin-top:16px">${this.kv('Login', a.username)}${this.kv('Lavozim', this.roleLabel(a.role))}</div>
        <button class="btn btn-ghost btn-block btn-danger" style="margin-top:20px" onclick="Admin.logout()">${I.logout} Chiqish</button>
      </div>`;
    this.root.innerHTML = this.shell('profile', content);
  },
};
