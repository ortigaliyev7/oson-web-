/* ============================================================
   ARIZA OQIMI — mijoz uchun eng qisqa yo'l
   Yangilash:   eski polis → muddat → tasdiq            (3 qadam)
   Yangi polis: texpasport → muddat → odamlar → tasdiq  (4 qadam)

   Qoidalar:
   • hududni so'ramaymiz — davlat raqamidan aniqlanadi (config.js: regionFromPlate)
   • to'lov usulini so'ramaymiz — polis yozilgach Click, Payme va Paynet tugmalari birga chiqadi
   • rasm asosiy; o'qilgan ma'lumot maydonda ko'rinadi, o'qilmagani qo'lda yoziladi
   ============================================================ */

const PASSPORT_RE = /^[A-Z]{2}\d{7}$/;
const JSHSHIR_RE  = /^[3-6]\d{13}$/;
// Haydovchiga pasport raqami va tug'ilgan sana yetadi (ID kartaning orqa tomoni kerak emas)
function birthOk(v) {
  const m = String(v || '').match(/^(\d{2})\.(\d{2})\.((?:19|20)\d{2})$/);
  const t = m && new Date(+m[3], +m[2] - 1, +m[1]), age = t && (Date.now() - t) / 31557600e3;
  return !!m && t.getDate() === +m[1] && t.getMonth() === +m[2] - 1 && age >= 16 && age <= 100;
}
const fmtBirth = (v) => { const g = String(v || '').replace(/\D/g, '').slice(0, 8); return [g.slice(0, 2), g.slice(2, 4), g.slice(4)].filter(Boolean).join('.'); };
// O'tgan haqiqiy sana (KK.OO.YYYY)
const dayOk = (v) => { const [d, m, y] = String(v || '').split('.').map(Number), t = new Date(y, m - 1, d); return /^\d{2}\.\d{2}\.\d{4}$/.test(v || '') && y >= 1970 && t.getDate() === d && t.getMonth() === m - 1 && t <= new Date(); };
const birthOfPin = (p) => (JSHSHIR_RE.test(cleanCode(p)) ? `${p.slice(1, 3)}.${p.slice(3, 5)}.${/^[34]/.test(p) ? 19 : 20}${p.slice(5, 7)}` : '');
const driverOk = (p) => PASSPORT_RE.test(cleanCode(p.seria)) && (JSHSHIR_RE.test(cleanCode(p.jshshir)) || birthOk(p.birth));
const cleanCode   = (v) => policyLat(v).replace(/[^A-Z0-9]/g, '');
// Texpasport seriyasi: 3 harf; traktor va mototsiklda 2 harf ham bo'ladi
const texOk       = (v, plate) => (isMotoPlate(plate) ? /^[A-Z]{2,3}\d{6,8}$/ : /^[A-Z]{3}\d{6,8}$/).test(cleanCode(v));
const EARLY_DAYS  = 30; // eski polis tugashiga shundan ko'p qolsa, yangilash hali erta (serverda ham shunday)

Object.assign(App, {
  // ---------- BOSHLASH ----------
  // type: 'renew' — eski polisni yangilash, 'new' — yangi polis
  // stay=true — AI operator ichida: qoralama ochiladi, sahifa almashmaydi
  // from — bizda yozilgan polis (ro'yxatdagi ariza): raqami va mashinasi tayyor, hujjat so'ralmaydi
  // Kirmagan mehmon AI operator bilan arizani to'ldira oladi, faqat yuborishda kiradi
  // type: 'new', 'renew' yoki turi oldindan tanlangan 'new:moto' (Mototsikl sahifasidan)
  begin(type, stay, from) {
    if (!this.isAuthed() && !stay) {
      try { sessionStorage.setItem('oson_intent', type); } catch (e) {}
      return this.go('/login');
    }
    if (type === 'renew' && this.appSettings && this.appSettings.renewal_enabled === false) {
      return toast(tt("Polisni yangilash hozircha to'xtatilgan. Yangi polis rasmiylashtirishingiz mumkin"), 'err');
    }
    const sub = (type.match(/^new:(\w+)$/) || [])[1];
    this.draft = { app_type: type === 'renew' ? 'renew' : 'new', drivers: [], ...(SUBS.some(s => s.id === sub) ? { vehicle: 'boshqa', sub } : {}) };
    this._prefillOffer = null;
    this._reading = 0;
    this.saveDraft();
    this.adEvent('InitiateCheckout');
    this._saved = null;
    if (from && this.applySaved(from, stay)) return;
    if (this.isAuthed()) { if (type !== 'renew') this.offerPrefill(); else this.offerSaved(); }
    if (stay) return;
    const first = '/new/' + this.flowSteps()[0];
    if (location.hash === '#' + first) this.route(); else this.go(first);
  },
  // Kirishdan oldin tanlangan niyat (bosh sahifadagi katta tugmalar)
  afterLogin() {
    let intent = '';
    try { intent = sessionStorage.getItem('oson_intent') || ''; sessionStorage.removeItem('oson_intent'); } catch (e) {}
    if (intent === 'ai') this.go('/ai'); else if (intent) this.begin(intent); else this.go('/dashboard');
  },
  // Ikki tanlov — bosh sahifa va kirishdan oldingi sahifada bir xil
  bigChoice() {
    const b = (type, cls, ic, t, x) => `<button class="bp-card ${cls}" onclick="App.begin('${type}')"><span class="bp-ico">${ic}</span><b>${tt(t)}</b><i>${tt(x)}</i></button>`;
    return `<div class="big-pick">${b('renew', 'main', I.refresh, 'Eski polisni yangilash', 'Faqat eski polis rasmi kerak')}${b('new', '', I.plus, 'Yangi polis olish', 'Texpasport va pasport rasmi kerak')}</div>`;
  },

  // ---------- QADAMLAR ----------
  isRenew() { return !!this.draft && this.draft.app_type === 'renew'; },
  isUnlimited() { return /cheklovsiz/i.test((this.draft && this.draft.duration) || ''); },
  // Tashkilot avtomobili (40 123 ABC): egasi — yuridik shaxs, pasport o'rniga STIR.
  // Skuter va traktor raqamidan egasi bilinmaydi, uni mijoz aytadi (draft.org)
  isCompany() {
    const p = parsePlateInput(this.plate()) || '';
    return this.draft && this.draft.vehicle === 'boshqa' ? !!this.draft.org && !isCarPlate(p) : /^\d{5}[A-Z]{3}$/.test(p);
  },
  plate() {
    const d = this.draft || {};
    return this.isRenew() ? (d.oldPolicy || {}).plate || '' : (d.tex || {}).plate || '';
  },
  flowSteps() {
    if (!this.isRenew()) return ['tex', 'duration', 'drivers', 'confirm'];
    return this.newDrivers() ? ['oldpolicy', 'duration', 'drivers', 'confirm'] : ['oldpolicy', 'duration', 'confirm'];
  },
  // Yangilashda haydovchilar eski polisdan olinadi. Mijoz o'zgartirmoqchi bo'lsa yoki
  // eski polis cheklovsiz bo'lib, unda haydovchi yozilmagan bo'lsa — ro'yxat so'raladi
  newDrivers() {
    const d = this.draft;
    return !this.isUnlimited() && !!(d.changeDrivers || (d.oldPolicy || {}).unlimited);
  },
  changeDrivers(on) {
    this.draft.changeDrivers = on;
    if (on) return this.editStep('drivers');
    this.draft.drivers = [];
    delete this.draft._back;
    this.saveDraft();
    this.go('/new/confirm');
  },
  editStep(step) {
    if (!this.draft) return;
    this.draft._back = 'confirm';
    this.saveDraft();
    this.go('/new/' + step);
  },
  takeBack(step) {
    const back = this.draft && this.draft._back;
    if (!back) return null;
    delete this.draft._back;
    this.saveDraft();
    return back !== step ? back : null;
  },
  flowNext(step) {
    const steps = this.flowSteps();
    const back = this.takeBack(step);
    // Tasdiqdan tahrirga kirilgan bo'lsa — o'sha yerga qaytamiz (kerakli ma'lumot yetishmasa tasdiq o'zi yo'naltiradi)
    this.go('/new/' + (back || steps[Math.min(steps.indexOf(step) + 1, steps.length - 1)]));
  },
  flowPrev(step) {
    const steps = this.flowSteps();
    const back = this.takeBack(step);
    const i = steps.indexOf(step);
    this.go(back ? '/new/' + back : i > 0 ? '/new/' + steps[i - 1] : '/dashboard');
  },
  viewFlow(step) {
    if (!this.draft) return this.go('/dashboard');
    document.body.className = '';
    window.scrollTo(0, 0);
    const steps = this.flowSteps();
    if (!steps.includes(step)) return this.go('/new/' + (step === 'vehicle' || step === 'payment' ? 'duration' : steps[0]));
    // Oldingi qadam to'ldirilmagan bo'lsa (havola orqali kirish, eski qoralama) — o'sha qadamdan boshlaymiz
    const missing = steps.slice(0, steps.indexOf(step)).find(s => this.stepProblem(s));
    if (missing) return this.go('/new/' + missing);
    return { tex: () => this.flowTex(), oldpolicy: () => this.flowOldPolicy(), duration: () => this.flowDuration(),
      drivers: () => this.flowDrivers(), confirm: () => this.flowConfirm() }[step]();
  },
  // Qadamda nima yetishmayotganini bitta gap bilan qaytaradi ('' — hammasi joyida)
  stepProblem(step) {
    const d = this.draft, x = this.isRenew();
    if (step === 'oldpolicy') {
      if (!d.oldPolicyData && !d.renewOf) return tt('Eski polis rasmini yuklang');
      if (!parsePolicyInput((d.oldPolicy || {}).num)) return tt("Polis seriyasi va raqamini to'g'ri kiriting, masalan EMIL 1234567");
    }
    if (step === 'tex') {
      if (!d.texPhotoData && !d._prefilled) return tt('Texpasport old tomoni rasmini yuklang');
    }
    if (step === 'tex' || step === 'oldpolicy') {
      if (!parsePlateInput(this.plate())) return tt("Davlat raqamini to'g'ri kiriting, masalan 40A123BC");
      if (this.regionClosed()) return tt("Toshkent shahri va viloyati avtomobillariga hozircha xizmat ko'rsatmaymiz");
    }
    if (step === 'tex' && !texOk((d.tex || {}).seria, parsePlateInput(this.plate()))) return tt("Texpasport seriyasi va raqamini to'g'ri kiriting, masalan AAF1234567");
    if (step === 'duration' && (!d.vehicle || !d.duration)) return tt('Muddatni tanlang');
    if (step === 'duration' && !vehicleFits(d.vehicle, parsePlateInput(this.plate()))) return tt('Mashina turi raqamiga mos emas');
    if (step === 'drivers') {
      const need = (p, who, driver) => {
        if (!PASSPORT_RE.test(cleanCode(p.seria))) return `${who}: ${tt("pasport seriyasini to'g'ri kiriting, masalan AA1234567")}`;
        if (driver) return driverOk(p) ? '' : `${who}: ${tt("tug'ilgan sanasini to'g'ri kiriting, masalan 25.03.1990")}`;
        if (!JSHSHIR_RE.test(cleanCode(p.jshshir))) return `${who}: ${tt("JSHSHIR 14 ta raqam bo'lishi kerak")}`;
        return '';
      };
      if (!x && !this.isCompany() && !this.ownerNoPass()) {
        const e = need(d.owner || {}, tt('Avtomobil egasi'));
        if (e) return e;
      }
      if (!x && this.isCompany() && !/^\d{9}$/.test(cleanCode((d.tex || {}).stir))) return tt("Tashkilot STIR raqamini kiriting (9 ta raqam)");
      if (!this.isUnlimited()) {
        const list = this.allDrivers();
        if (!list.length) return tt("Kamida bitta haydovchi qo'shing");
        if (list.length > 5) return tt("Haydovchilar 5 tadan ko'p bo'lmasin");
        for (let i = 0; i < d.drivers.length; i++) {
          const e = need(d.drivers[i], `${tt('Haydovchi')} ${i + 1}`, true);
          if (e) return e;
        }
        if (this.needLicense() && list.some(p => !String(p.license || '').trim())) return tt('Har bir haydovchi uchun guvohnoma seriyasini kiriting');
      }
    }
    return '';
  },
  tryNext(step) {
    if (this._reading > 0) return toast(tt("Rasm o'qilmoqda — bir soniya kuting"), 'err');
    const e = this.stepProblem(step);
    if (e) return toast(e, 'err');
    if (step === 'oldpolicy' && this.tooEarly()) return this.warnEarly();
    this.saveDraft();
    this.flowNext(step);
  },
  flowHeader(step, title) {
    const steps = this.flowSteps(), i = steps.indexOf(step);
    return `
      ${this.topbar(this.isRenew() ? 'Polisni yangilash' : 'Yangi polis', `App.flowPrev('${step}')`, `<span class="flow-n">${i + 1}/${steps.length}</span>`)}
      <div class="app-shell"><div class="wrap app-main app-view flow">
        <div class="flow-dots">${steps.map((s, n) => `<i class="${n <= i ? 'on' : ''}"></i>`).join('')}</div>
        <h2 class="flow-q">${tt(title)}</h2>
        ${['oldpolicy', 'tex', 'drivers'].includes(step) ? this.docNote() : ''}`;
  },
  // Hujjat so'raladigan har bir joyda: saqlanmasligi (qoidasi serverda, services/docRetention.js)
  docNote() {
    return `<div class="doc-note">${I.lock}<span>${tt("Hujjatlaringiz bizda saqlanmaydi.")} <a href="privacy-policy.html" target="_blank" rel="noopener">${tt('Batafsil')}</a></span></div>`;
  },
  nextBtn(step, label) {
    return `<div class="flow-foot"><button class="btn btn-primary btn-block btn-lg" onclick="App.tryNext('${step}')">${label || tt('Davom etish')} ${I.arrowRight}</button></div>
      <button class="flow-alt ai-help" onclick="App.openAI()">${I.sparkle} ${tt("AI operator to'ldirib bersin")}</button></div></div>`;
  },

  // ---------- HUDUD (davlat raqamidan) ----------
  applyPlate(plate) {
    const d = this.draft, p = parsePlateInput(plate);
    d.region = (p && regionFromPlate(p)) || '';
    // Raqam shakli mashina turiga to'g'ri kelmasa: traktor raqamida tur aniq, mashina raqamida qaytadan so'raladi
    if (p && (d.vehicle || isMotoPlate(p)) && !vehicleFits(d.vehicle || 'yengil', p)) d.vehicle = isMotoPlate(p) ? 'boshqa' : '';
    const el = document.getElementById('plateInfo');
    if (el) el.innerHTML = this.plateInfo();
  },
  regionClosed() { return !!(this.draft && (REGIONS.find(r => r.name === this.draft.region) || {}).closed); },
  plateInfo() {
    const d = this.draft;
    if (!d.region) return '';
    return this.regionClosed()
      ? `<div class="hint-row bad">${I.x}<span>${tt("Toshkent shahri va viloyati avtomobillariga hozircha xizmat ko'rsatmaymiz")}</span></div>`
      : `<div class="hint-row ok">${I.pin}<span>${esc(tt(d.region))}</span></div>`;
  },

  // ---------- RASM + OCR (hamma hujjat uchun bitta yo'l) ----------
  photoBox(id, title, dataUrl, handler, kind) {
    return `
      <div class="shot ${dataUrl ? 'has' : ''} ${kind === 'policy' ? 'pol' : ''} ${kind === 'policy' && this.policyDoubt() ? 'again' : ''}" id="${id}">
        <input type="file" id="${id}File" accept="image/*" hidden onchange="${handler}">
        ${kind === 'policy' ? policyGuide() : ''}
        <div class="shot-pic">${dataUrl ? `<img src="${dataUrl}" alt="">` : kind ? docSample(kind) : I.camera}</div>
        <div class="shot-b">
          <b>${tt(title)}</b>
          ${kind && kind !== 'policy' ? `<button type="button" class="smp-btn" onclick="App.showSample('${kind}')">${tt("Namunani ko'rish")}</button>` : ''}
        </div>
        ${this.uzCamButton('', handler, id + 'File', kind)}
      </div>`;
  },
  // Rasmni siqib qoralamaga yozadi, keyin o'qiydi. save(dataUrl), read(fields, text) — hujjatga xos qismi
  takePhoto(e, { box, max = 1800, type, doc, save, read }) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const draft = this.draft;
    const status = (cls, html) => {
      const el = document.getElementById(box + 'St');
      if (el) { el.className = 'hint-row ' + cls; el.innerHTML = html; }
    };
    const spin = (txt) => status('wait', `<span class="spinner"></span><span>${tt(txt)}</span>`);
    spin('Yuklanmoqda...');
    this._reading = (this._reading || 0) + 1;
    compressImage(f, max, 0.84, async (dataUrl) => {
      const done = () => { this._reading = Math.max(0, this._reading - 1); };
      if (this.draft !== draft) return done(); // shu orada yangi ariza boshlangan
      if (!dataUrl) { done(); return status('bad', `${I.warn}<span>${tt("Rasmni ochib bo'lmadi — boshqasini tanlang")}</span>`); }
      save(dataUrl);
      this.saveDraft();
      const el = document.getElementById(box);
      if (el) { el.classList.add('has'); el.querySelector('.shot-pic').innerHTML = `<img src="${dataUrl}" alt="">`; }
      spin("Rasm o'qilmoqda...");
      let r = null;
      try { r = await ClientAPI.ocr(dataUrl, type, doc); } catch (err) { /* o'qilmasa qo'lda yoziladi */ }
      done();
      if (this.draft !== draft) return;
      const ok = read((r && r.fields) || {});
      this.saveDraft();
      if (document.getElementById('aiMsgs')) return this.aiPhotoDone(box, ok, dataUrl);
      if (ok && ok.bad) return status('bad', `${I.warn}<span>${tt(ok.bad)}</span>`);
      if (typeof ok === 'string') return status('ok', `${I.check}<span>${tt(ok)}</span>`);
      status(ok ? 'ok' : 'bad', ok
        ? `${I.check}<span>${tt("O'qildi — quyidagi ma'lumotni tekshiring")}</span>`
        : `${I.warn}<span>${tt("To'liq o'qilmadi — bo'sh joyni hujjatga qarab yozing yoki qayta suratga oling")}</span>`);
    });
  },
  // Qoralama va maydonga birga yozadi
  put(obj, key, id, v) {
    if (!v) return;
    obj[key] = v;
    const inp = document.getElementById(id);
    if (inp) { inp.value = v; inp.classList.add('ocr-filled'); }
  },
  // cls — qo'shimcha klass, masalan 'need': bo'sh, qo'lda yozilishi kerak bo'lgan maydon qizil miltillaydi
  inputRow(id, label, value, ph, oninput, extra, cls) {
    return `<div class="field"><label for="${id}">${tt(label)}</label>
      <input class="inp${cls ? ' ' + cls : ''}" id="${id}" placeholder="${ph}" autocomplete="off" autocapitalize="characters" ${extra || ''} value="${esc(value || '')}" oninput="${oninput}"></div>`;
  },

  // ---------- 1-QADAM: ESKI POLIS ----------
  flowOldPolicy() {
    const d = this.draft, op = d.oldPolicy = d.oldPolicy || {};
    this.root.innerHTML = this.flowHeader('oldpolicy', 'Eski polisni suratga oling') + `
      <div id="prefillSlot"></div>
      ${this.photoBox('oldShot', 'Eski polis rasmi', d.oldPolicyData, 'App.onOldPolicy(event)', 'policy')}
      <div id="oldShotSt" class="hint-row ${this.policyDoubt() ? 'bad' : ''}">${this.policyDoubt() ? `${I.warn}<span>${tt(this.policyRetake())}</span>` : ''}</div>
      <div class="card-form">
        ${this.inputRow('op_num', 'Polis raqami (QR-kod tagida)', op.num, 'EMIL 1234567', "App.oldField('num',this.value)", 'onblur="App.policyMarks()"', this.policyDoubt('num') ? 'need' : '')}
        ${this.inputRow('op_plate', 'Mashina raqami', op.plate, '40A123BC', "App.oldField('plate',this.value)", 'onblur="App.policyMarks()"', this.policyDoubt('plate') ? 'need' : '')}
        <div id="plateInfo">${this.plateInfo()}</div>
      </div>` + this.nextBtn('oldpolicy');
    this.renderSaved();
  },
  // Bizda yozilgan polislar: rasm ham, pasport ham kerak emas, mijoz faqat tasdiqlaydi
  async offerSaved() {
    const draft = this.draft;
    try {
      const r = await ClientAPI.myApps(this.user.phone);
      const list = savedPolicies((r && r.items) || r || []).slice(0, 3);
      if (!list.length || this.draft !== draft || draft.renewOf || draft.oldPolicyData) return;
      this._saved = list;
      this.renderSaved();
    } catch (e) { /* ixtiyoriy */ }
  },
  renderSaved() {
    if (document.getElementById('aiMsgs')) return this._ai.busy || this._reading ? null : this.aiStep();
    const slot = document.getElementById('prefillSlot'), d = this.draft;
    if (!slot || !d || !this.isRenew()) return;
    slot.innerHTML = !this._saved || d.renewOf || d.oldPolicyData ? '' : `
      <div class="prefill-card saved-list">
        <div class="pf-top">${tt('Polisingiz bizda bor')}</div>
        <p>${tt("Hujjat kerak emas, mashinani tanlang.")}</p>
        ${this._saved.map((a, i) => `<button class="saved-row" onclick="App.pickSaved(${i})">${plateTag(a.tex_plate, true)}
          <span class="sr-when">${a.for_other && a.client_name ? `${esc(a.client_name)}, ` : ''}${till(fmtDay(policyExpiry(a)))}</span><b>${tt('Yangilash')}</b></button>`).join('')}
      </div>
      <p class="saved-or">${tt("Boshqa mashina bo'lsa, eski polisini suratga oling:")}</p>`;
  },
  pickSaved(i) { const a = (this._saved || [])[i]; if (a) this.applySaved(a); },
  renewSaved(id) {
    const a = (this._mine || []).find(x => (x.id || x._id) === id);
    this.begin('renew', false, a);
  },
  // true — polis qo'llandi va mijoz kerakli sahifaga o'tkazildi
  applySaved(a, stay) {
    const d = this.draft, num = parsePolicyInput(a.policy_number), plate = parsePlateInput(a.tex_plate);
    if (!num || !plate) return false;
    d.renewOf = a.id || a._id;
    d.oldPolicy = { num: `${num.seria} ${num.number}`, plate, end: +a.policy_end_date || undefined };
    if (a.vehicle) { d.vehicle = a.vehicle; d.sub = a.sub || ''; }
    if (DURATIONS.some(x => x.id === a.duration)) d.duration = a.duration;
    if (a.for_other && a.client_phone) { d.forSelf = false; d.otherPhoneRaw = String(a.client_phone).replace(/\D/g, '').slice(-9); d.otherName = a.client_name || ''; }
    this._saved = null;
    this.applyPlate(plate);
    this.saveDraft();
    if (stay || document.getElementById('aiMsgs')) return true;
    if (this.tooEarly()) { this.go('/new/oldpolicy'); this.warnEarly(); return true; }
    this.go('/new/' + (d.duration && d.vehicle ? 'confirm' : 'duration'));
    return true;
  },
  oldField(k, v) {
    this.draft.oldPolicy = this.draft.oldPolicy || {};
    this.draft.oldPolicy[k] = v;
    delete this.draft.renewOf; // qo'lda o'zgartirilgan polis bizdagi yozuvga mos kelmaydi
    if (k === 'num') delete this.draft.oldPolicy.end; // boshqa polis — sanasi noma'lum
    this.policyClear(k);
    if (k === 'plate') this.applyPlate(v);
    if (k === 'seria') this.showSeriaInfo();
    this.saveDraftSoon();
  },
  // Rasmdan topilmagan joylar ('num', 'plate'): faqat shular qizil turadi va qayta suratga olish so'raladi.
  // To'g'ri raqam turgan maydon qizarmaydi
  policyOk(k) { const op = (this.draft || {}).oldPolicy || {}; return !!(k === 'num' ? parsePolicyInput(op.num) : parsePlateInput(op.plate)); },
  policyDoubt(k) {
    const d = this.draft || {}, l = (d.oldPolicyData && (d.oldPolicy || {}).doubt || []).filter(x => !this.policyOk(x));
    return k ? l.includes(k) : l.length > 0;
  },
  // Topilgan, lekin rasm xiraroq bo'lgan holat: yordamchi bir marta "to'g'rimi?" deb so'raydi
  policyAsk() {
    const d = this.draft || {};
    return !!(d.oldPolicyData && ((d.oldPolicy || {}).check || []).length && this.policyOk('num') && this.policyOk('plate'));
  },
  policyRetake() { return "Rasm xira chiqdi. Birinchi betini yaqinroqdan qayta oling yoki qizil joyni o'zingiz yozing"; },
  // Maydon to'g'rilandi (k) yoki hammasi tasdiqlandi (k yo'q)
  policyClear(k) {
    const op = (this.draft || {}).oldPolicy;
    if (!op) return;
    if (!k) op.doubt = op.check = [];
    else if (this.policyOk(k)) ['doubt', 'check'].forEach(n => { op[n] = (op[n] || []).filter(x => x !== k); });
    this.policyMarks(k);
  },
  // typing: hozir yozilayotgan maydon. U qizarmaydi, chala qoldirilsa (onblur) yana qizaradi
  policyMarks(typing) {
    const on = this.policyDoubt(), box = document.getElementById('oldShot'), st = document.getElementById('oldShotSt');
    if (box) box.classList.toggle('again', on);
    ['num', 'plate'].forEach(k => { const el = document.getElementById('op_' + k); if (el) el.classList.toggle('need', this.policyDoubt(k) && !(k === typing && el.value)); });
    if (!on && st && st.classList.contains('bad')) { st.className = 'hint-row'; st.innerHTML = ''; }
  },
  onOldPolicy(e) {
    const d = this.draft;
    this.takePhoto(e, {
      box: 'oldShot', max: 2000, type: 'policy', doc: 'old_policy',
      save: (u) => { d.oldPolicyData = u; this.policyClear(); }, // yangi rasm o'qilguncha eski qizil belgi turmaydi
      read: (f) => {
        // Yangi rasm — eski rasmdan qolgan ma'lumot aralashib ketmasin
        d.oldPolicy = { num: '', plate: '' };
        delete d.renewOf;
        ['op_num', 'op_plate'].forEach(id => { const i = document.getElementById(id); if (i) i.value = ''; });
        this.put(d.oldPolicy, 'num', 'op_num', f.policy_seria);
        this.put(d.oldPolicy, 'plate', 'op_plate', f.policy_plate);
        if (f.policy_end) d.oldPolicy.end = f.policy_end;
        if (typeof f.policy_unlimited === 'boolean') {
          d.oldPolicy.unlimited = f.policy_unlimited;
          d.duration = `1 yil ${f.policy_unlimited ? 'cheklovsiz' : 'cheklovli'}`;
        }
        this.applyPlate(f.policy_plate);
        d.oldPolicy.check = String(f.policy_doubt || '').split(',').filter(Boolean);
        d.oldPolicy.doubt = ['num', 'plate'].filter(k => !this.policyOk(k));
        this.policyMarks();
        return d.oldPolicy.doubt.length ? { bad: this.policyRetake() } : true;
      },
    });
  },
  tooEarly() {
    const end = (this.draft.oldPolicy || {}).end;
    return !!end && end - Date.now() > EARLY_DAYS * 86400e3;
  },
  warnEarly() {
    showModal(`<h3 class="modal-title">${tt('Polisingiz hali amal qiladi')}</h3>
      <p class="modal-p">${tt('Tugash sanasi')}: <b>${fmtDay(this.draft.oldPolicy.end)}</b>. ${tt("Tugashiga 30 kundan kam qolganda yangilang — hozir olsangiz, ikki polis ustma-ust tushadi.")}</p>
      <div class="modal-actions"><button class="btn btn-primary btn-block" onclick="closeModal();App.clearDraft();App.go('/dashboard')">${tt('Tushunarli')}</button></div>
      ${this.draft.renewOf ? '' : `<button class="flow-alt" onclick="closeModal()">${tt("Sana noto'g'ri o'qilgan — rasmni almashtiraman")}</button>`}`);
  },

  // ---------- 1-QADAM: TEXPASPORT ----------
  flowTex() {
    const d = this.draft, t = d.tex = d.tex || {};
    this.root.innerHTML = this.flowHeader('tex', 'Texpasportni suratga oling') + `
      <div id="prefillSlot"></div>
      ${this.photoBox('texA', 'Old tomoni', d.texPhotoData, "App.onTexPhoto('front',event)", 'tex')}
      <div id="texASt" class="hint-row"></div>
      ${this.photoBox('texB', 'Orqa tomoni', d.texBackPhotoData, "App.onTexPhoto('back',event)", 'texback')}
      <div id="texBSt" class="hint-row"></div>
      <div class="card-form">
        ${this.inputRow('t_plate', 'Mashina raqami', t.plate, '40A123BC', "App.texField('plate',this.value)")}
        <div id="plateInfo">${this.plateInfo()}</div>
        ${this.inputRow('t_seria', 'Texpasport seriyasi va raqami', t.seria, 'AAF1234567', "App.texField('seria',this.value)")}
        <div id="seriaInfo">${this.seriaInfo()}</div>
      </div>` + this.nextBtn('tex');
    this.renderPrefillOffer();
  },
  // Rasmda G harfi ko'pincha H bo'lib o'qiladi: ikkalasidan biri bo'lsa, mijoz guvohnomaga qarab tasdiqlaydi
  seriaInfo() {
    const c = cleanCode((this.draft.tex || {}).seria);
    if (!texOk(c) || !/[GH]/.test(c.slice(0, 3))) return '';
    return `<div class="hint-row">${I.info || I.card}<span>${tt("G va H harflari o'xshash. Guvohnomaga qarab, harflarni tekshiring")}: <b>${esc(c.slice(0, 3))}</b></span></div>`;
  },
  showSeriaInfo() { const el = document.getElementById('seriaInfo'); if (el) el.innerHTML = this.seriaInfo(); },
  texField(k, v) {
    this.draft.tex = this.draft.tex || {};
    this.draft.tex[k] = v;
    if (k === 'plate') this.applyPlate(v);
    if (k === 'seria') this.showSeriaInfo();
    this.saveDraftSoon();
  },
  onTexPhoto(side, e) {
    const d = this.draft, back = side === 'back';
    this.takePhoto(e, {
      box: back ? 'texB' : 'texA', type: 'texpassport', doc: back ? 'tex_back' : 'tex_front',
      save: (u) => { if (back) d.texBackPhotoData = u; else d.texPhotoData = u; },
      read: (f) => {
        const t = d.tex = d.tex || {};
        // Ikkinchi rasm birinchisidan o'qilganini buzmaydi — faqat bo'sh joyni to'ldiradi
        if (!parsePlateInput(t.plate)) this.put(t, 'plate', 't_plate', f.tex_plate);
        if (!texOk(t.seria, parsePlateInput(t.plate))) this.put(t, 'seria', 't_seria', f.tex_seria);
        this.showSeriaInfo();
        ['year', 'vin', 'stir'].forEach(k => { if (!t[k] && f['tex_' + k]) t[k] = f['tex_' + k]; });
        if (f.tex_vehicle && !d._vehicleByHand) { d.vehicle = f.tex_vehicle; if (f.tex_sub) d.sub = f.tex_sub; }
        this.applyPlate(t.plate);
        const plate = parsePlateInput(t.plate), full = plate && texOk(t.seria, plate);
        if (full && back) { const a = document.getElementById('texASt'); if (a) a.innerHTML = ''; }
        if (!full && plate && !back && !d.texBackPhotoData) return "Mashina raqami o'qildi — endi orqa tomonini oling";
        return !!full;
      },
    });
  },

  // Takroriy mijoz: oldingi arizadagi mashina va odamlar bilan to'ldirish taklifi
  async offerPrefill() {
    const draft = this.draft;
    try {
      const r = await ClientAPI.myApps(this.user.phone);
      const list = ((r && r.items) || []).filter(a => a.tex_plate && !(REGIONS.find(x => x.name === regionFromPlate(a.tex_plate)) || {}).closed);
      if (!list.length) return;
      const full = await ClientAPI.appDetail(list[0].id || list[0]._id);
      const a = full && (full.app || full);
      if (!a || !a.tex_plate || !texOk(a.tex_seria, parsePlateInput(a.tex_plate)) || this.draft !== draft || draft._prefilled) return;
      this._prefillOffer = a;
      this.renderPrefillOffer();
    } catch (e) { /* ixtiyoriy */ }
  },
  renderPrefillOffer() {
    if (document.getElementById('aiMsgs')) return this._ai.busy || this._reading ? null : this.aiStep();
    const slot = document.getElementById('prefillSlot'), a = this._prefillOffer, d = this.draft;
    if (!slot) return;
    slot.innerHTML = !a || !d || d._prefilled ? '' : `
      <div class="prefill-card">
        <div class="pf-top">${tt('Yana shu mashina uchunmi?')}</div>
        <div class="pf-what">${plateTag(a.tex_plate, true)}</div>
        <div class="pf-acts">
          <button class="btn btn-primary" onclick="App.applyPrefill()">${tt("Ha, to'ldirilsin")}</button>
          <button class="btn btn-ghost" onclick="App._prefillOffer=null;App.renderPrefillOffer()">${tt("Yo'q")}</button>
        </div>
      </div>`;
  },
  applyPrefill() {
    const a = this._prefillOffer, d = this.draft;
    if (!a || !d) return;
    d.tex = { plate: a.tex_plate || '', seria: a.tex_seria || '', model: a.tex_model || '', year: a.tex_year || '', vin: a.tex_vin || '', stir: a.tex_stir || '' };
    d.vehicle = a.vehicle || '';
    d.sub = a.sub || '';
    d.org = d.vehicle === 'boshqa' && !!a.tex_stir;
    d.owner = { seria: a.owner_seria || '', jshshir: a.owner_jshshir || '' };
    const same = (x) => cleanCode(x.seria) && cleanCode(x.seria) === cleanCode(d.owner.seria);
    const list = (Array.isArray(a.drivers) ? a.drivers : []).map(x => ({ jshshir: x.jshshir || '', birth: x.birth_date || birthOfPin(x.jshshir), seria: x.seria || '', name: x.name || '', license: x.license || '' }));
    d.ownerDrives = !list.length || list.some(same);
    d.drivers = list.filter(x => !same(x) && (x.seria || x.jshshir));
    d._prefilled = true;
    this.applyPlate(d.tex.plate);
    this.saveDraft();
    if (document.getElementById('aiMsgs')) return; // AI operator o'zi davom ettiradi
    this.flowTex();
    toast(tt("To'ldirildi — tekshirib, davom eting"), 'success');
  },

  // ---------- 2-QADAM: MUDDAT VA NARX ----------
  flowDuration() {
    const d = this.draft;
    // Faqat raqamga mos turlar chiqadi: mashina raqamida traktor, traktor raqamida mashina yo'q
    const types = VEH_PICK.filter(v => vehicleFits(vehSplit(v.id).vehicle, parsePlateInput(this.plate())));
    if (!types.some(v => vehSplit(v.id).vehicle === d.vehicle)) Object.assign(d, vehSplit(types[0].id));
    if (d.vehicle === 'boshqa' && !d.sub) d.sub = carPic({ vehicle: 'boshqa', model: (d.tex || {}).model, plate: this.plate() });
    if (!DURATIONS.some(x => x.id === d.duration)) d.duration = '1 yil cheklovli';
    this.saveDraft();
    const [term, cov] = d.duration.match(/^(.*) (\S+)$/).slice(1);
    const seg = (name, items, cur) => `<div class="seg ${name}" role="group">${items.map(([v, lab, sub, ic]) =>
      `<button class="v-${v.replace(/\s|:.*/g, '')}${cur === v ? ' on' : ''}" aria-pressed="${cur === v}" onclick="App.pickPlan('${name.split(' ')[0]}','${v}')">${ic || ''}<b>${tt(lab)}</b>${sub ? `<i>${tt(sub)}</i>` : ''}</button>`).join('')}</div>`;
    this.root.innerHTML = this.flowHeader('duration', 'Qanday polis kerak?') + `
      <div class="q-lab">${tt('Kim haydaydi?')}</div>
      ${seg('cov', [['cheklovli', 'Aniq haydovchilar', '5 kishigacha, arzonroq'], ['cheklovsiz', 'Istalgan odam', 'Haydovchi cheklanmaydi']], cov)}
      <div class="q-lab">${tt('Qancha muddatga?')}</div>
      ${seg('term', [['1 yil', '1 yil'], ['6 oy', '6 oy'], ['20 kun', '20 kun']], term)}
      <div class="q-lab">${tt('Mashina turi')}</div>
      ${seg(types.length > 3 ? 'veh two' : 'veh', types.map(v => { const o = vehSplit(v.id); return [v.id, v.short, '', vehIcon(o.vehicle, o.sub)]; }), vehKey(d))}
      <div class="price-box"><span>${tt('Davlat narxi')}</span><b>${fmtSom(getPrice(d.vehicle, d.region, d.duration))}</b></div>` + this.nextBtn('duration');
  },
  pickPlan(name, v) {
    const d = this.draft;
    const [term, cov] = d.duration.match(/^(.*) (\S+)$/).slice(1);
    if (name === 'veh') { Object.assign(d, vehSplit(v)); d._vehicleByHand = true; }
    else d.duration = name === 'cov' ? `${term} ${v}` : `${v} ${cov}`;
    const y = window.scrollY;
    this.flowDuration();
    window.scrollTo(0, y);
  },

  // ---------- 3-QADAM: EGASI VA HAYDOVCHILAR ----------
  needLicense() { return !!(this.appSettings && this.appSettings.require_driver_license); },
  ownerDrives() {
    const d = this.draft;
    if (this.isRenew() || this.isCompany() || this.isUnlimited()) return false;
    // Eski qoralamada haydovchilar allaqachon kiritilgan bo'lsa — egasini o'zimizcha qo'shmaymiz
    return d.ownerDrives === undefined ? !(d.drivers || []).some(x => x.seria || x._frontData) : d.ownerDrives;
  },
  allDrivers() {
    const d = this.draft, list = [];
    if (this.isUnlimited()) return list;
    if (this.ownerDrives()) list.push({ ...(d.owner || {}), _frontData: (d.owner || {}).photo, _backData: (d.owner || {}).photoBack });
    return list.concat(d.drivers || []);
  },
  // key: 'owner' yoki haydovchi tartib raqami
  person(key) {
    const d = this.draft;
    if (key === 'owner') return (d.owner = d.owner || {});
    return d.drivers[key];
  },
  // ---------- ISHONCHNOMA: egasi va hamma haydovchi bitta rasmdan ----------
  // Egasining JSHSHIRi ishonchnomada bor, pasporti ko'pincha yo'q: bo'lmasa ham davom etiladi
  ownerNoPass() {
    const o = this.draft.owner || {};
    return !!this.draft.attOk && !cleanCode(o.seria) && JSHSHIR_RE.test(cleanCode(o.jshshir));
  },
  attorneyBox() {
    const d = this.draft;
    if (!d.attOk && !d.attPhoto && !d._attOpen) return `<button class="switch-row att-open" onclick="App.draft._attOpen=true;App.redrawDrivers()">
      <span>${tt('Ishonchnoma bormi?')}<i>${tt("Haydovchilarni undan o'zimiz yozamiz")}</i></span>${I.arrowRight}</button>`;
    return `<div class="person"><div class="person-h"><b>${tt('Ishonchnoma')}</b></div>
      ${this.photoBox('att', "Ishonchnomaning to'liq rasmi", d.attPhoto, 'App.onAttorney(event)', 'attorney')}
      <div id="attSt" class="hint-row"></div></div>`;
  },
  onAttorney(e) {
    const d = this.draft;
    this.takePhoto(e, { box: 'att', max: 2200, type: 'id_card', doc: 'attorney', save: (u) => { d.attPhoto = u; }, read: (f) => this.applyAttorney(f) });
  },
  applyAttorney(f) {
    const d = this.draft, a = f.attorney, plate = parsePlateInput(this.plate()) || '';
    const no = (bad) => { d.attPhoto = ''; d._attOpen = true; return { bad }; };
    if (!a) return no(f.doc_type === 'attorney' ? "Ishonchnoma to'liq o'qilmadi. Tekis joyga qo'yib, hamma yozuvi ko'rinadigan qilib oling" : "Bu ishonchnomaga o'xshamaydi. Hujjatni to'liq suratga oling");
    // Bitta belgi xato o'qilgan bo'lishi mumkin, ikkitasi — boshqa mashina
    if (a.plate && plate && (a.plate.length !== plate.length || [...a.plate].filter((c, i) => c !== plate[i]).length > 1)) return no('Bu ishonchnoma boshqa mashinaga berilgan');
    d.attOk = true;
    if (!this.isRenew() && !this.isCompany() && a.owner && a.owner.jshshir) {
      const o = d.owner = d.owner || {};
      if (!cleanCode(o.seria) || cleanCode(o.jshshir) === a.owner.jshshir) Object.assign(o, { jshshir: a.owner.jshshir, seria: o.seria || a.owner.seria || '', _att: true });
    }
    if (!this.isUnlimited()) {
      d.drivers = (d.drivers || []).filter(x => x.seria || x.jshshir || x._frontData);
      if (!d.drivers.length) { d.ownerDrives = false; d._odAsked = true; }
      for (const p of a.people) {
        const all = this.allDrivers();
        if (all.length >= 5) break;
        if (all.some(x => (p.jshshir && cleanCode(x.jshshir) === p.jshshir) || (p.seria && cleanCode(x.seria) === p.seria))) continue;
        d.drivers.push({ seria: p.seria, jshshir: p.jshshir, birth: birthOfPin(p.jshshir), name: p.name, _att: true });
      }
    }
    if (!document.getElementById('aiMsgs')) this.redrawDrivers();
    if (a.expired) return { bad: "Ishonchnoma o'qildi, lekin uning muddati tugagan" };
    return "O'qildi. Egasi va haydovchilarni tekshiring";
  },
  personCard(key, title) {
    const p = this.person(key), own = key === 'owner', k = own ? `'owner'` : key;
    const front = own ? p.photo : p._frontData, back = own ? p.photoBack : p._backData;
    // Ishonchnomadan to'liq o'qilgan odamning rasmi kerak emas
    const done = p._att && !front && PASSPORT_RE.test(cleanCode(p.seria)) && JSHSHIR_RE.test(cleanCode(p.jshshir));
    const note = done || front || !p._att || cleanCode(p.seria) ? '' : own ? "Pasporti bo'lsa, suratga oling. Bo'lmasa, shunday davom eting" : '';
    return `
      <div class="person">
        <div class="person-h"><b>${esc(title)}${p.name ? `<i data-raw>${esc(p.name)}</i>` : ''}</b>${own ? '' : `<button class="driver-del" onclick="App.delDriver(${key})" aria-label="${tt("O'chirish")}">${I.x}</button>`}</div>
        ${done ? '' : this.photoBox(`p${key}A`, 'Pasport yoki ID karta (rasmli tomoni)', front, `App.onPersonPhoto(${k},'front',event)`, 'passport')}
        <div id="p${key}ASt" class="hint-row">${note ? `<span>${tt(note)}</span>` : ''}</div>
        <div id="p${key}Back" ${p._needBack || back ? '' : 'hidden'}>
          ${this.photoBox(`p${key}B`, 'ID kartaning orqa tomoni', back, `App.onPersonPhoto(${k},'back',event)`, 'idback')}
          <div id="p${key}BSt" class="hint-row"></div>
        </div>
        <div class="field-row">
          ${this.inputRow(`p${key}_seria`, 'Pasport seriyasi', p.seria, 'AA1234567', `App.personField(${k},'seria',this.value)`)}
          ${own ? '' : this.inputRow(`p${key}_birth`, "Tug'ilgan sanasi", p.birth, '25.03.1990', `this.value=fmtBirth(this.value);App.personField(${k},'birth',this.value)`, 'inputmode="numeric" maxlength="10"')}
          ${!own ? '' : this.inputRow(`p${key}_jshshir`, 'JSHSHIR', p.jshshir, '14 raqam', `App.personField(${k},'jshshir',this.value)`, 'inputmode="numeric" maxlength="14"')}
        </div>
        ${this.needLicense() && (!own || this.ownerDrives()) ? this.inputRow(`p${key}_license`, 'Haydovchilik guvohnomasi seriyasi', p.license, 'AF1234567', `App.personField(${k},'license',this.value)`) : ''}
      </div>`;
  },
  personField(key, k, v) { this.person(key)[k] = v; this.saveDraftSoon(); },
  onPersonPhoto(key, side, e) {
    const p = this.person(key), own = key === 'owner', back = side === 'back';
    this.takePhoto(e, {
      box: `p${key}${back ? 'B' : 'A'}`, type: 'id_card', doc: own ? 'owner_passport' : 'driver_doc',
      save: (u) => { p[own ? (back ? 'photoBack' : 'photo') : (back ? '_backData' : '_frontData')] = u; },
      read: (f) => {
        if (f.doc_type === 'attorney') { // pasport o'rniga ishonchnoma yuborilgan
          const slot = own ? (back ? 'photoBack' : 'photo') : (back ? '_backData' : '_frontData');
          this.draft.attPhoto = p[slot]; p[slot] = '';
          const r = this.applyAttorney(f);
          if (r.bad && !document.getElementById('aiMsgs')) this.redrawDrivers();
          return r;
        }
        if (!back) {
          // Old tomon almashtirildi — boshqa odamning hujjati bo'lishi mumkin. Ishonchnomadagi JSHSHIR qoladi: ID kartaning old tomonida u yo'q
          const keep = p._att && JSHSHIR_RE.test(cleanCode(p.jshshir)) && (!f.jshshir || f.jshshir === cleanCode(p.jshshir));
          if (!keep) { p._att = false; p.name = ''; }
          p.seria = ''; if (!keep) p.jshshir = p.birth = '';
          ['seria', ...(keep ? [] : ['jshshir', 'birth'])].forEach(x => { const i = document.getElementById(`p${key}_${x}`); if (i) i.value = ''; });
        }
        if (!PASSPORT_RE.test(cleanCode(p.seria)) && PASSPORT_RE.test(f.pasport || '')) this.put(p, 'seria', `p${key}_seria`, f.pasport);
        if (!JSHSHIR_RE.test(cleanCode(p.jshshir)) && JSHSHIR_RE.test(f.jshshir || '')) this.put(p, 'jshshir', `p${key}_jshshir`, f.jshshir);
        if (!own && !birthOk(p.birth)) this.put(p, 'birth', `p${key}_birth`, birthOfPin(p.jshshir) || (birthOk(f.birth_date) ? f.birth_date : ''));
        if (f.license && !p.license) this.put(p, 'license', `p${key}_license`, f.license);
        const full = own ? PASSPORT_RE.test(cleanCode(p.seria)) && JSHSHIR_RE.test(cleanCode(p.jshshir)) : driverOk(p);
        if (!full && f.license && !p.seria) return { bad: 'Bu haydovchilik guvohnomasi. Pasport yoki ID kartani suratga oling' };
        // Egasining JSHSHIRi ID kartada orqa tomonda — faqat kerak bo'lsa so'raymiz
        if (own && !full && !back) { p._needBack = true; const b = document.getElementById(`p${key}Back`); if (b) b.hidden = false; }
        if (own && !full && !back && p.seria) return "Pasport seriyasi o'qildi — ID karta bo'lsa, orqa tomonini ham oling";
        if (full && back) { const a = document.getElementById(`p${key}ASt`); if (a) a.innerHTML = ''; }
        return full;
      },
    });
  },
  flowDrivers() {
    const d = this.draft, renew = this.isRenew(), unlimited = this.isUnlimited(), company = this.isCompany();
    d.drivers = d.drivers || [];
    const od = this.ownerDrives();
    if (!renew && !unlimited) d.ownerDrives = od;
    if (!unlimited && !od && !d.drivers.length) d.drivers.push({});
    const total = d.drivers.length + (od ? 1 : 0);
    this.root.innerHTML = this.flowHeader('drivers', renew ? 'Kimlar haydaydi?' : unlimited ? 'Mashina kimning nomida?' : 'Egasi va haydovchilar') + `
      ${renew ? `<p class="flow-sub">${tt("Polisga yoziladigan barcha haydovchilarni kiriting")}</p>` : ''}
      ${unlimited ? '' : this.attorneyBox()}
      ${!renew && d.vehicle === 'boshqa' ? `
        <button class="switch-row" role="switch" aria-checked="${company}" onclick="App.draft.org=${!company};App.redrawDrivers()">
          <span>${tt('Tashkilot nomida')}</span><span class="toggle ${company ? 'on' : ''}"><span class="toggle-knob"></span></span>
        </button>` : ''}
      ${renew ? '' : company
        ? `<div class="person"><div class="person-h"><b>${tt(d.vehicle === 'boshqa' ? 'Tashkilot' : 'Tashkilot avtomobili')}</b></div>
            ${this.inputRow('t_stir', 'Tashkilot STIR raqami', (d.tex || {}).stir, '123456789', "App.texField('stir',this.value)", 'inputmode="numeric" maxlength="9"')}</div>`
        : this.personCard('owner', tt('Avtomobil egasi'))}
      ${!renew && !unlimited && !company ? `
        <button class="switch-row" role="switch" aria-checked="${od}" onclick="App.setOwnerDrives(${!od})">
          <span>${tt("Egasi o'zi ham haydaydi")}</span><span class="toggle ${od ? 'on' : ''}"><span class="toggle-knob"></span></span>
        </button>` : ''}
      ${unlimited ? '' : d.drivers.map((x, i) => this.personCard(i, `${tt('Haydovchi')} ${i + 1}`)).join('')}
      ${!unlimited && total < 5 ? `<button class="btn btn-outline btn-block" onclick="App.addDriver()">${I.plus} ${tt("Haydovchi qo'shish")}</button>` : ''}
      ${renew && !(d.oldPolicy || {}).unlimited ? `<button class="flow-alt" onclick="App.changeDrivers(false)">${tt('Eski polisdagi haydovchilar qolsin')}</button>` : ''}` + this.nextBtn('drivers');
  },
  redrawDrivers() {
    this.saveDraft();
    const y = window.scrollY;
    this.flowDrivers();
    window.scrollTo(0, y);
  },
  setOwnerDrives(on) {
    const d = this.draft;
    d.ownerDrives = on;
    if (on) d.drivers = d.drivers.filter(x => x.seria || x.jshshir || x._frontData); // bo'sh kartani olib tashlaymiz
    this.redrawDrivers();
  },
  addDriver() {
    if (this.allDrivers().length >= 5) return;
    this.draft.drivers.push({});
    this.redrawDrivers();
  },
  delDriver(i) { this.draft.drivers.splice(i, 1); this.redrawDrivers(); },

  // ---------- OXIRGI QADAM: TASDIQ ----------
  flowConfirm() {
    const d = this.draft, renew = this.isRenew();
    d.price = getPrice(d.vehicle, d.region, d.duration);
    if (d.forSelf === undefined) d.forSelf = true;
    if (!d.forSelf) d.bonus_used = 0;
    this.saveDraft();
    const row = (lab, val, step) => `<div class="sum-row"><span>${tt(lab)}</span><b>${val}</b>${step
      ? `<button class="sum-edit" onclick="App.${step === 'drivers' && renew ? 'changeDrivers(true)' : `editStep('${step}')`}" aria-label="${tt("o'zgartirish")}">${I.edit}</button>` : ''}</div>`;
    const who = this.isUnlimited() ? tt('Istalgan odam')
      : renew && !this.newDrivers() ? tt('Eski polisdagidek') : `${this.allDrivers().length} ${tt('kishi')}`;
    this.root.innerHTML = this.flowHeader('confirm', "Hammasi to'g'rimi?") + `
      <div class="summary-card">
        <div class="sum-plate">${plateTag(this.plate())}<span>${esc(tt(d.region))}</span></div>
        ${renew ? row('Eski polis', esc((d.oldPolicy || {}).num || ''), 'oldpolicy') : ''}
        ${row('Mashina turi', tt(vehShort(d.vehicle, d.sub)), 'duration')}
        ${row('Muddat', tt(d.duration.replace(/ \S+$/, '')), 'duration')}
        ${row('Kim haydaydi?', esc(who), this.isUnlimited() ? '' : 'drivers')}
        ${d.bonus_used ? row('Bonus chegirma', `−${fmtSom(d.bonus_used)}`) : ''}
        <div class="sum-total"><span>${tt("To'lov")}</span><b>${fmtSom(Math.max(0, d.price - (d.bonus_used || 0)))}</b></div>
      </div>
      <div id="bonusDiscount"></div>

      <div class="q-lab">${tt('Polis kim uchun?')}</div>
      <div class="seg" role="group">
        <button class="${d.forSelf ? 'on' : ''}" onclick="App.setForSelf(true)"><b>${tt("O'zim uchun")}</b></button>
        <button class="${d.forSelf ? '' : 'on'}" onclick="App.setForSelf(false)"><b>${tt('Boshqa odam uchun')}</b></button>
      </div>
      ${d.forSelf ? '' : `
        <div class="card-form">
          <div class="field"><label for="otherPhone">${tt('Mijoz telefon raqami')}</label>
            <div class="phone-input"><span class="phone-prefix">+998</span>
              <input id="otherPhone" type="tel" inputmode="numeric" maxlength="9" placeholder="901234567" value="${esc(d.otherPhoneRaw || '')}" oninput="App.onOtherPhone(this)"></div></div>
          <div class="field"><label for="otherName">${tt('Mijoz ismi')}</label>
            <input class="inp" id="otherName" value="${esc(d.otherName || '')}" oninput="App.draft.otherName=this.value;App.saveDraftSoon()"></div>
          <div class="hint-row">${I.info || I.card}<span>${tt("Holati, to'lov tugmasi va tayyor polis sizda ham ko'rinadi")}</span></div>
          <div id="directBonusPreview"></div>
        </div>`}

      <div class="hint-row info">${I.card}<span>${tt("Hozir to'lamaysiz. Polis yozilgach to'lov tugmalari chiqadi")}</span></div>
      ${payBrands()}
      <div class="flow-foot"><button class="btn btn-primary btn-block btn-lg" id="submitBtn" onclick="App.submitApplication()">${tt('Arizani yuborish')}</button>
        <p class="consent">${tt("Yuborsangiz, ma'lumotlaringiz polis yozish uchun ishlatilishiga rozi bo'lasiz.")} <a href="privacy-policy.html" target="_blank" rel="noopener">${tt('Maxfiylik siyosati')}</a></p></div>
      </div></div>`;
    this.renderBonusDiscount();
    this.renderDirectBonusPreview();
  },
  async renderDirectBonusPreview() {
    const d = this.draft, box = document.getElementById('directBonusPreview');
    if (!box) return;
    try {
      const est = await ClientAPI.refEstimate(d.region, d.vehicle, d.price, 'direct', d.duration);
      if (box.isConnected && est.enabled && est.amount) {
        box.innerHTML = `<div class="hint-row gold">${I.gift}<span>${tt('Sizga bonus')}: <b>${fmtSom(est.amount)}</b></span></div>`;
      }
    } catch (e) { /* ixtiyoriy */ }
  },
  // Bonus balansi bo'lsa — chegirma taklifi (server uni faqat karta to'lovida qabul qiladi)
  async renderBonusDiscount() {
    const d = this.draft, box = document.getElementById('bonusDiscount');
    if (!box || !d.forSelf) return;
    try {
      const [cfg, ub] = await Promise.all([this._refCfg || ClientAPI.refConfig(), ClientAPI.refUser(this.user.phone)]);
      this._refCfg = cfg;
      if (!box.isConnected || !cfg.enabled || !cfg.allow_discount) return;
      const free = ub.available === undefined ? ub.balance : ub.available; // kartaga so'ralgani chegirmaga ketmaydi
      if (!(free > 0)) return;
      const on = (d.bonus_used || 0) > 0;
      box.innerHTML = `<button class="switch-row" role="switch" aria-checked="${on}" onclick="App.toggleBonusUse(${!on},${+free})">
        <span>${tt('Bonusdan foydalanish')}<i>${tt('Balans')}: ${fmtSom(free)}</i></span><span class="toggle ${on ? 'on' : ''}"><span class="toggle-knob"></span></span></button>`;
    } catch (e) { /* ixtiyoriy */ }
  },
  toggleBonusUse(on, balance) {
    this.draft.bonus_used = on ? Math.min(balance, this.draft.price || 0) : 0;
    this.flowConfirm();
  },
  setForSelf(v) { this.draft.forSelf = v; const y = window.scrollY; this.flowConfirm(); window.scrollTo(0, y); },
  onOtherPhone(el) {
    el.value = el.value.replace(/\D/g, '').slice(0, 9);
    this.draft.otherPhoneRaw = el.value;
    this.saveDraftSoon();
  },

  // ---------- YUBORISH ----------
  buildForm() {
    const d = this.draft, fd = new FormData(), me = this.user, renew = this.isRenew(), unlimited = this.isUnlimited();
    const phone = d.forSelf === false ? '+998' + d.otherPhoneRaw : me.phone;
    const put = (o) => Object.entries(o).forEach(([k, v]) => fd.append(k, v == null ? '' : String(v)));
    const pic = (k, u, name) => { if (u) fd.append(k, dataURLtoBlob(u), name); };
    const t = renew ? {} : (d.tex || {}), own = renew || this.isCompany() ? {} : (d.owner || {});
    const drivers = renew && !this.newDrivers() ? [] : this.allDrivers();
    put({
      client_phone: phone,
      client_name: d.forSelf === false ? d.otherName || '' : me.name || me.full_name || '',
      app_type: d.app_type, vehicle: d.vehicle, sub: d.vehicle === 'boshqa' ? d.sub || '' : '', region: d.region, duration: d.duration, price: d.price || 0,
      pay_method: d.bonus_used > 0 ? 'card' : '',
      owner_doc: unlimited ? 'passport' : '', privacy_consent: 1,
      driver_count: drivers.length,
      drivers: JSON.stringify(drivers.map(p => ({
        jshshir: cleanCode(p.jshshir), birth_date: birthOk(p.birth) ? p.birth : '', seria: cleanCode(p.seria), name: p.name || '', license: cleanCode(p.license), doc_type: p._backData ? 'id' : 'bio',
      }))),
      tex_plate: parsePlateInput(t.plate) || '', tex_seria: cleanCode(t.seria), tex_model: t.model, tex_year: t.year, tex_vin: t.vin, tex_stir: this.isCompany() ? t.stir : '',
      owner_seria: cleanCode(own.seria), owner_jshshir: cleanCode(own.jshshir),
    });
    // Taklif: boshqa odam uchun — men taklif qilganman; o'zim uchun — havola (?ref=) egasi
    const ref = d.forSelf === false ? me.phone : localStorage.getItem('oson_ref');
    if (ref && ref !== phone) put({ referred_by: ref, referred_via: d.forSelf === false ? 'direct' : 'link' });
    if (d.bonus_used > 0) put({ bonus_used: d.bonus_used });
    if (renew) {
      const op = parsePolicyInput((d.oldPolicy || {}).num);
      put({ renew_of: d.renewOf || '', old_policy_seria: op.seria, old_policy_number: op.number, old_policy_plate: parsePlateInput(this.plate()) });
      pic('photo_renew_policy', d.oldPolicyData, 'policy.jpg');
    } else {
      pic('photo_tex_front', d.texPhotoData, 'tex_front.jpg');
      pic('photo_tex_back', d.texBackPhotoData, 'tex_back.jpg');
      pic('photo_owner_passport', own.photo, 'owner_passport.jpg');
      if (unlimited) pic('photo_owner_front', own.photo, 'owner_front.jpg');
      pic('photo_owner_back', own.photoBack, 'owner_back.jpg');
    }
    if (drivers.length) pic('photo_attorney', d.attPhoto, 'ishonchnoma.jpg');
    drivers.forEach((p, i) => {
      pic('driver_photo_' + i, p._frontData, `doc_${i}_front.jpg`);
      pic('driver_photo_back_' + i, p._backData, `doc_${i}_back.jpg`);
    });
    return fd;
  },
  async submitApplication() {
    const d = this.draft, btn = document.getElementById('submitBtn');
    if (d.forSelf === false && !/^\d{9}$/.test(d.otherPhoneRaw || '')) return toast(tt("Mijoz telefon raqamini to'liq kiriting (9 raqam)"), 'err');
    setLoading(btn, true, tt('Yuborilmoqda...'));
    try {
      const res = await ClientAPI.submitApp(this.buildForm());
      const id = (res && (res.id || (res.app && res.app.id))) || '';
      this.clearDraft();
      this.adEvent('Lead');
      this.go(id ? '/status/' + id : '/apps');
    } catch (e) {
      setLoading(btn, false);
      toast(e.message || tt('Yuborishda xatolik'), 'err');
    }
  },
});
