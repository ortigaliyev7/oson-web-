/* ============================================================
   AVTOMOBILLARIM — bosh sahifadagi suriladigan kartalar, ro'yxat va bitta mashina, muhim muddatlar, bir bosishda va avto yangilash
   AVARIYA YORDAMI — qadamlar, telefonlar, tayyor xabar
   BOSHQA SUG'URTALAR — so'rov operatorga boradi

   Bu yerda pasport yoki rasm so'ralmaydi: faqat davlat raqami, nomi va sanalar.
   Ro'yxat telefonda ham saqlanadi, internet bo'lmaganda ham ochiladi.
   ============================================================ */

const CAR_DATES = [['inspect', "Texnik ko'rik", 'inspect'], ['tint', 'Tonirovka ruxsati', 'tint'], ['attorney', 'Ishonchnoma', 'sign'], ['oil', 'Moy almashtirish', 'drop'],
  ['gas', 'Gaz balloni tekshiruvi', 'cylinder'], ['license', 'Haydovchilik guvohnomasi', 'idCard'], ['tex', 'Texpasport', 'texCard']];
const CAR_SHORT = { policy: "Sug'urta", inspect: "Texko'rik", tint: 'Tonirovka', attorney: 'Ishonchnoma', oil: 'Moy', gas: 'Gaz balloni', license: 'Guvohnoma', tex: 'Texpasport' };
// Hujjat necha oyga beriladi: bugun olingan bo'lsa, bir bosishda (server va bot: services/garage.js TERMS). Avtobus ko'rikdan yiliga 2 marta o'tadi
const DATE_CHIPS = { inspect: [12], tint: [12], gas: [36, 24], attorney: [12, 24, 36], license: [120], tex: [60] };
const GAS_NAME = { 36: 'Metan', 24: 'Propan' }; // ballon sinovi: metan 3 yilda, propan 2 yilda bir (lex.uz 2813673, 77-band)
const dateChips = (k, c) => (k === 'inspect' && c.vehicle === 'avtobus' ? [6] : DATE_CHIPS[k] || []);
// Umumiy muddatga tushmaydigan hollar
const DATE_NOTE = {
  inspect: "Taksi va avtobus 6 oyda bir, 11–14 yillik shaxsiy mashina 2 yilda bir ko'rikdan o'tadi.",
  gas: "Hujjatda boshqa sana yozilgan bo'lsa, o'shani kiriting.",
  attorney: 'Muddati yozilmagan ishonchnoma 1 yil amal qiladi.',
  tex: "2026-yil 1-apreldan oldin berilgan texpasportda muddat yo'q.",
};
// Moy yurilgan yo'l bo'yicha: necha kilometrdan keyin almashtiriladi va bir oyda necha km yuriladi. Traktorda motosoat (server: services/oil.js)
const OIL = {
  km: { u: 'km', add: [5000, 7000, 10000], per: [1000, 2000, 3000, 5000], eg: '120 000', now: 'Hozirgi probeg, km', next: 'Qaysi kilometrda almashtirasiz?', goes: 'Bir oyda necha km yurasiz?' },
  truck: { u: 'km', add: [10000, 15000, 20000], per: [2000, 5000, 8000, 12000], eg: '250 000', now: 'Hozirgi probeg, km', next: 'Qaysi kilometrda almashtirasiz?', goes: 'Bir oyda necha km yurasiz?' },
  moto: { u: 'km', add: [1000, 2000, 3000], per: [300, 500, 1000, 2000], eg: '12 000', now: 'Hozirgi probeg, km', next: 'Qaysi kilometrda almashtirasiz?', goes: 'Bir oyda necha km yurasiz?' },
  soat: { u: 'soat', add: [125, 250, 500], per: [50, 100, 200, 300], eg: '1 200', now: 'Hozirgi motosoat', next: 'Qaysi motosoatda almashtirasiz?', goes: 'Bir oyda necha soat ishlaydi?' },
};
const oilSet = (c) => { const p = carPic(c); return p === 'tractor' ? OIL.soat : p === 'moto' || p === 'scooter' ? OIL.moto : p === 'truck' || p === 'bus' ? OIL.truck : OIL.km; };
const spaced = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const digits = (id) => { const el = document.getElementById(id); return el ? +el.value.replace(/\D/g, '') || 0 : 0; };
// Mototsikl va skuterda oyna ham, gaz balloni ham yo'q: bu qatorlar faqat sanasi avval kiritilgan bo'lsa ko'rinadi
const carKinds = (c) => CAR_DATES.filter(([k]) => !(['tint', 'gas'].includes(k) && ['moto', 'scooter'].includes(carPic(c)) && !c.dates[k]));
// Hujjatda faqat tekshirilgan yoki berilgan sana bo'lsa, tugashi shu qoida bilan hisoblanadi (server: services/docDate.js)
const DATE_WHY = { gas3: 'Metan balloni 3 yilda bir tekshiriladi', gas2: 'Propan balloni 2 yilda bir tekshiriladi', tint1: 'Ruxsatnoma 1 yilga beriladi', license10: 'Guvohnoma 10 yilga beriladi', tex5: 'Texpasport 5 yilga beriladi', attorney_years: "Muddati ishonchnomadagi yillar bo'yicha hisoblandi" };
const carPicKey = (c) => (c.vehicle === 'boshqa' ? 'boshqa:' + carPic(c) : c.vehicle || 'yengil');
const CAR_KIND = Object.fromEntries([['policy', "Sug'urta polisi"], ...CAR_DATES]);
const CARS_KEY = 'oson_cars';
const INSURER_TEL = '+998712051919';
const NOTICE_PDF = 'https://myinsurance.uz/files/europrotocol_uz.pdf';
const OTHER_INS = [
  { id: 'osgop', ic: 'bus', t: "Yo'lovchi tashish (OSGOP)", x: 'Taksi, avtobus va mikroavtobus egalari uchun', f: [['Mashina raqami', '60A123BC'], ["O'rindiqlar soni", '4']] },
  { id: 'osgor', ic: 'users', t: 'Ish beruvchi (OSGOR)', x: 'Ishchisi bor tashkilotlar uchun', f: [['Tashkilot STIR raqami', '301234567'], ['Ishchilar soni', '5']] },
];

const humanDay = (d) => String(d || '').split('-').reverse().join('.');
const dayTone = (n) => (n < 0 ? 'late' : n <= 7 ? 'late' : n <= 30 ? 'soon' : 'ok');
const dayText = (n) => (n < 0 ? tt("Muddati o'tgan") : n === 0 ? tt('Bugun tugaydi') : n === 1 ? tt('Ertaga tugaydi') : `${n} ${tt('kun qoldi')}`);

Object.assign(App, {
  // ---------- RO'YXAT ----------
  carsLocal() {
    try { const c = JSON.parse(localStorage.getItem(CARS_KEY)); return c && c.phone === this.user.phone && Array.isArray(c.items) ? c.items : null; } catch { return null; }
  },
  async loadCars() {
    const r = await ClientAPI.cars();
    this._cars = r.items || [];
    try { localStorage.setItem(CARS_KEY, JSON.stringify({ phone: this.user.phone, items: this._cars })); } catch { /* xotira to'la */ }
    return this._cars;
  },
  // Avval telefondagi nusxa, keyin yangisi: sahifa darhol ochiladi, internet bo'lmasa ham ko'rinadi
  async withCars(boxId, draw) {
    const had = this._cars || this.carsLocal(), here = () => document.getElementById(boxId);
    if (had) { this._cars = had; draw(had); }
    try {
      const fresh = await this.loadCars();
      if (here()) draw(fresh);
    } catch (e) {
      const box = here();
      if (!box) return;
      if (had) box.insertAdjacentHTML('afterbegin', `<div class="hint-row warn">${I.warn}<span>${tt("Internet yo'q. Oxirgi saqlangan ma'lumot ko'rsatilmoqda.")}</span></div>`);
      else box.innerHTML = this.errorBlock(e.message);
    }
  },

  viewCars(plate) {
    document.body.className = '';
    if (plate) return this.viewCar(plate);
    this.root.innerHTML = this.topbar('Avtomobillarim', '/dashboard') + `
      <div class="app-shell"><div class="wrap app-main app-view"><div id="carsBox">${this.loadingBlock()}</div></div></div>${this.bottomNav('dashboard')}`;
    this.withCars('carsBox', (list) => setHTML('carsBox', this.carsHTML(list)));
  },
  carsHTML(list) {
    const add = `<button class="btn btn-ghost btn-block" onclick="App.carForm()">${I.plus} ${tt("Avtomobil qo'shish")}</button>`;
    if (!list.length) return this.addSlide() + `<p class="car-note">${tt("Muddat tugashiga 30, 7 va 1 kun qolganda hamda oxirgi kuni shu yerga va Telegramga xabar yuboramiz.")}</p>`;
    const ready = list.filter(c => c.renew && !c.closed);
    return `${list.length > 5 ? `<label class="find">${I.search}<input type="search" autocomplete="off" placeholder="${tt('Raqami yoki nomi')}" aria-label="${tt('Raqami yoki nomi')}" oninput="App.carsFind(this.value)"></label>` : ''}
      ${ready.length > 1 ? `<button class="btn btn-primary btn-block car-all" onclick="App.renewSheet()">${I.refresh} ${tt('Hammasini yangilash')} (${ready.length})</button>` : ''}
      ${list.map(c => this.carCard(c)).join('')}${add}
      <p class="car-note">${tt("Muddat tugashiga 30, 7 va 1 kun qolganda hamda oxirgi kuni shu yerga va Telegramga xabar yuboramiz.")}</p>`;
  },
  carsFind(q) {
    const w = cleanPlateText(q);
    document.querySelectorAll('#carsBox .car-card').forEach(el => { el.hidden = !!w && !el.dataset.q.includes(w); });
  },
  // Mashinaning hozirgi holati bitta gapda: ochiq ariza, eng yaqin muddat yoki "Hammasi joyida"
  carState(c) {
    if (c.open) return this.appState((this._mine || []).find(a => String(a.id) === String(c.open.id)) || c.open);
    const all = [...(c.policy ? [['policy', c.policy.days]] : []), ...CAR_DATES.filter(([k]) => c.dates[k]).map(([k]) => [k, c.dates[k].days])].sort((a, b) => a[1] - b[1]);
    if (!all.length) return ['Muddatlarni kiriting', 'none'];
    const [k, n] = all[0];
    if (n > 30) return c.policy ? ['Hammasi joyida', 'ok'] : ['Polis muddatini kiriting', 'none'];
    return [`${tt(CAR_SHORT[k])}: ${k === 'oil' ? this.oilText(c.dates.oil).toLowerCase() : dayText(n).toLowerCase()}`, dayTone(n)];
  },
  // Moy: qolgan yo'l kunma-kun oylik yurishga qarab kamayib boradi. Faqat sana kiritilgan eski yozuvda kun ko'rinadi
  oilText({ days: n, oil }) { return oil ? (n > 0 && oil.left > 0 ? `~${spaced(oil.left)} ${tt(oil.u)} ${tt('qoldi')}` : tt('Vaqti keldi')) : n < 0 ? tt("Vaqti o'tgan") : n === 0 ? tt('Bugun') : n === 1 ? tt('Ertaga') : `${n} ${tt('kun qoldi')}`; },
  carSlide(c, eager) {
    const [t, tone] = this.carState(c);
    return `<div class="gs" role="button" tabindex="0" onclick="App.go('/cars/${esc(c.plate)}')" onkeydown="if(event.key==='Enter')this.click()">
      <div class="gs-t"><b${c.model ? ' data-raw' : ''}>${c.model ? esc(c.model) : tt(vehShort(c.vehicle, c.sub))}</b>${plateTag(c.plate, true)}</div>
      <span class="gs-p ${tone}">${tt(t)}</span>${carImg(c, eager)}</div>`;
  },
  addSlide() {
    return `<div class="gs add" role="button" tabindex="0" onclick="App.carForm()" onkeydown="if(event.key==='Enter')this.click()">
      <div class="gs-t"><b>${tt("Avtomobil qo'shing")}</b><i>${tt("Raqamini yozing, muddatlarni o'zimiz eslatamiz")}</i></div><span class="gs-plus">${I.plus}</span>${carImg('kobalt')}</div>`;
  },
  // Bosh sahifada tanlangan mashina: nima qilish kerakligi va muddatlar
  homeCar(c) {
    const p = c.policy, plate = esc(c.plate), has = (k) => carKinds(c).some(x => x[0] === k), third = has('tint') ? 'tint' : 'attorney', small = ['attorney', 'oil', 'gas', 'license'].filter(k => k !== third && has(k));
    let act = '';
    const box = (tone, t, x, go, btn, ic) => `<div class="act ${tone}"><div><b>${t}</b>${x ? `<span>${x}</span>` : ''}</div><button class="btn btn-primary" onclick="${go}">${ic || ''}${tt(btn)}</button></div>`;
    if (c.open) { if (!(this._homeTop || new Set()).has(String(c.open.id))) act = box('wait', tt(this.carState(c)[0]), tt('Yangi polis'), `App.go('/status/${esc(c.open.id)}')`, 'Ochish'); }
    else if (c.renew && !c.closed) act = box(dayTone(p.days), p.days < 0 ? tt('Polis muddati tugagan') : `${tt("Sug'urta")}: ${dayText(p.days).toLowerCase()}`, c.renew.price ? fmtSom(c.renew.price) : '', `App.renewSheet('${plate}')`, 'Yangilash', I.refresh);
    else if (!c.closed && p && p.days <= 30) act = box(dayTone(p.days), p.days < 0 ? tt('Polis muddati tugagan') : `${tt("Sug'urta")}: ${dayText(p.days).toLowerCase()}`, tt('Eski polis rasmi yetadi'), "App.begin('renew')", 'Yangilash', I.refresh);
    const g = (k, d) => {
      const n = d ? d.days : 0, tone = d ? dayTone(n) : 'none', len = d ? Math.max(0, Math.min(1, n / 365)) * 125.7 : 0;
      return `<button class="gz ${tone}" onclick="${k === 'policy' && p && p.ours && p.id ? `App.go('/status/${esc(p.id)}')` : `App.dateSheet('${k}','${plate}')`}">
        <span class="gz-a"><svg viewBox="0 0 100 54" aria-hidden="true"><path d="M10 49a40 40 0 0 1 80 0"/>${len > 1 ? `<path class="v" d="M10 49a40 40 0 0 1 80 0" stroke-dasharray="${len.toFixed(1)} 200"/>` : ''}</svg>
          <b>${!d ? I.plus : n < 0 ? '!' : n}</b></span><span class="gz-l">${tt(CAR_SHORT[k])}</span><i>${!d ? tt('Sana kiriting') : n < 0 ? tt("Muddati o'tgan") : tt('kun qoldi')}</i></button>`;
    };
    const cell = (k) => { const d = c.dates[k], tone = d ? dayTone(d.days) : 'none'; return `<button class="tl ${tone}" onclick="App.dateSheet('${k}','${plate}')"><span>${I[CAR_DATES.find(x => x[0] === k)[2]]}</span><div><b>${tt(CAR_SHORT[k])}</b><i>${d ? (k === 'oil' ? this.oilText(d) : dayText(d.days)) : tt(k === 'oil' ? 'Probegni kiriting' : 'Sana kiriting')}</i></div></button>`; };
    return `${act}<div class="gzs">${g('policy', p && { days: p.days })}${g('inspect', c.dates.inspect)}${g(third, c.dates[third])}</div><div class="tls">${small.map(cell).join('')}</div>`;
  },
  // Bitta qatorlik karta: raqam, nomi, holati va rasmi. Tugma faqat yangilash vaqti kelganda
  carCard(c) {
    const [t, tone] = this.carState(c);
    return `<div class="car-card" role="button" tabindex="0" data-q="${esc(cleanPlateText(c.plate + (c.model || '')))}" onclick="App.go('/cars/${esc(c.plate)}')">
      <div class="cc-in"><div>${c.model ? `<b data-raw>${esc(c.model)}</b>` : `<b>${tt(vehShort(c.vehicle, c.sub))}</b>`}${plateTag(c.plate, true)}<span class="days ${tone}">${tt(t)}</span></div>${carImg(c)}</div>
      ${c.renew && !c.closed ? `<button class="btn btn-primary btn-block" onclick="event.stopPropagation();App.renewSheet('${esc(c.plate)}')">${I.refresh} ${tt('Polisni yangilash')}</button>` : ''}
    </div>`;
  },

  // ---------- BITTA MASHINA ----------
  viewCar(plate) {
    const p = String(plate).toUpperCase().replace(/[^A-Z0-9]/g, '');
    this.root.innerHTML = this.topbar('Avtomobil', (this._cars || []).length > 1 ? '/cars' : '/dashboard') + `
      <div class="app-shell"><div class="wrap app-main app-view"><div id="carBox">${this.loadingBlock()}</div></div></div>${this.bottomNav('dashboard')}`;
    this.withCars('carBox', (list) => this.drawCar(list.find(c => c.plate === p)));
  },
  drawCar(c) {
    if (!c) return setHTML('carBox', this.emptyBlock(I.car, tt('Mashina topilmadi'), tt("U ro'yxatdan olib tashlangan bo'lishi mumkin."), tt('Avtomobillarim'), "App.go('/cars')"));
    this._car = c;
    const p = c.policy, plate = esc(c.plate), buy = !c.open && !c.closed && !(p && p.ours && p.days >= 30);
    setHTML('carBox', `
      <div class="gs one"><div class="gs-t"><b${c.model ? ' data-raw' : ''}>${c.model ? esc(c.model) : tt(vehShort(c.vehicle, c.sub))}</b>${plateTag(c.plate)}</div>
        <button class="gs-edit" aria-label="${tt("Ma'lumotlarni tahrirlash")}" onclick="App.carForm(true)">${I.edit}</button>${carImg(c, true)}</div>
      ${this.sect("Sug'urta polisi")}
      <div class="card-form car-pol">
        ${p ? `<div class="car-line ${dayTone(p.days)}"><span>${till(humanDay(p.end))}</span><b>${dayText(p.days)}</b></div>` : `<p>${tt('Polis muddati hali kiritilmagan.')}</p>`}
        ${c.open ? `<button class="btn btn-ghost btn-block" onclick="App.go('/status/${esc(c.open.id)}')">${tt('Arizani ochish')} ${I.arrowRight}</button>`
          : c.renew && !c.closed ? `<button class="btn btn-primary btn-block" onclick="App.renewSheet('${plate}')">${I.refresh} ${tt('Polisni yangilash')}</button>`
          : buy ? `<button class="btn btn-primary btn-block" onclick="${p ? "App.begin('renew')" : "App.go('/dashboard')"}">${tt("Sug'urta olish")}</button>` : ''}
        ${p && p.ours && p.id ? `<button class="btn btn-ghost btn-block" onclick="App.go('/status/${esc(p.id)}')">${I.pdf} ${tt('Polisni ochish')}</button>` : ''}
        ${!p || !p.ours ? this.carDate('policy', p && { day: p.end, days: p.days }) : ''}
        ${c.closed ? `<p>${tt("Toshkent shahri va viloyati raqamlariga hozircha polis yozmaymiz, faqat muddatini eslatamiz.")}</p>` : ''}
      </div>
      ${c.can_auto ? `<button class="switch-row" role="switch" aria-checked="${c.auto}" onclick="App.carAuto(${!c.auto})">
        <span>${tt('Avto yangilash')}<i>${tt(c.auto ? "Yoqilgan. Tugashiga 7 kun qolganda yangi polisni yozib, to'lov tugmasini yuboramiz." : "Yangi polisni o'zimiz yozib, to'lov tugmasini yuboramiz")}</i></span><span class="toggle ${c.auto ? 'on' : ''}"><span class="toggle-knob"></span></span></button>` : ''}
      ${this.sect('Muddatlar')}
      <div class="rows">${carKinds(c).map(([k]) => this.carDate(k, c.dates[k])).join('')}</div>
      <p class="car-note">${tt("Muddat tugashiga 30, 7 va 1 kun qolganda hamda oxirgi kuni eslatamiz.")}</p>
      <div class="rows sg-one">${this.row({ go: `App.go('/sticker/${plate}')`, ic: I.qr, cls: 'violet', title: tt('QR stiker'), sub: tt('Mashina xalaqit bersa, sizga xabar bera olishadi') })}</div>
      <button class="flow-alt danger" onclick="App.carRemoveAsk()">${tt("Ro'yxatdan olib tashlash")}</button>`);
  },
  carDate(k, d) {
    const ic = I[(CAR_DATES.find(x => x[0] === k) || [])[2]] || '';
    return `<button class="drow" onclick="App.dateSheet('${k}','${esc(this._car.plate)}')"><span>${ic}${tt(k === 'policy' ? 'Polis tugash sanasi' : CAR_KIND[k])}</span>${d ? `<b>${d.oil ? `${spaced(d.oil.next)} ${tt(d.oil.u)}` : humanDay(d.day)}<i class="${dayTone(d.days)}">${k === 'oil' ? this.oilText(d) : dayText(d.days)}</i></b>` : `<b class="add">${tt("Qo'shish")}</b>`}</button>`;
  },
  // Sana oynasi: hujjat rasmi, bugun olingan bo'lsa tayyor muddat yoki telefonning o'z kalendari. Moy uchun alohida oyna
  dateSheet(k, plate) {
    const c = (this._cars || this.carsLocal() || []).find(x => x.plate === plate);
    if (!c) return;
    this._car = c;
    if (k === 'oil') return this.oilSheet(c);
    const d = k === 'policy' ? c.policy && { day: c.policy.end } : c.dates[k], chips = dateChips(k, c);
    showModal(`<h3 class="modal-title">${tt(k === 'policy' ? "Sug'urta polisi" : CAR_KIND[k])}</h3><p class="modal-p">${plateTag(plate, true)}</p>
      <div class="ds-shot"><p>${tt("Hujjatni suratga oling, muddatini o'zimiz topamiz")}</p>${this.uzCamButton('', `App.datePhoto('${k}',event)`, 'dsFile')}
        <input type="file" id="dsFile" accept="image/*" hidden onchange="App.datePhoto('${k}',event)"><div id="dsSt" class="hint-row" aria-live="polite"></div></div>
      ${chips.length ? `<div class="ds-today"><p class="ds-lab">${tt("Bugun olgan bo'lsangiz")}</p><div class="ds-chips n${chips.length}">${chips.map(m => `<button type="button" onclick="App.dateChip(${m},this)">${k === 'gas' ? `${tt(GAS_NAME[m])}, ` : ''}${tt(m < 12 ? `${m} oy` : `${m / 12} yil`)}</button>`).join('')}</div></div>` : ''}
      <div class="field"><label for="dsDay">${tt('Tugash sanasi')}</label><input class="inp" type="date" id="dsDay" value="${d ? esc(d.day) : ''}" min="2020-01-01" max="2055-12-31">${DATE_NOTE[k] ? `<p class="ds-note">${tt(DATE_NOTE[k])}</p>` : ''}</div>
      <div class="modal-actions">${d ? `<button class="btn btn-ghost" onclick="App.dateSave('${k}',true)">${tt("O'chirish")}</button>` : `<button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button>`}<button class="btn btn-primary" onclick="App.dateSave('${k}')">${tt('Saqlash')}</button></div>`);
  },
  // Hujjat rasmidan tugash sanasi: rasm serverda saqlanmaydi, sana maydonga yoziladi, mijoz ko'rib "Saqlash"ni bosadi
  datePhoto(k, e) {
    const f = e.target.files && e.target.files[0], c = this._car, inp = document.getElementById('dsDay');
    if (!f || !inp) return;
    const st = (cls, ic, html) => { const el = document.getElementById('dsSt'); if (el) { el.className = 'hint-row ' + cls; el.innerHTML = `${ic}<span>${html}</span>`; } };
    st('wait', '<span class="spinner"></span>', tt("Rasm o'qilmoqda..."));
    compressImage(f, 2000, 0.86, async (url) => {
      let r = null;
      if (url) try { r = await ClientAPI.ocrDate(url, k, c.plate); } catch (err) { r = { error: err.message }; }
      if (!inp.isConnected) return; // oyna yopilgan yoki boshqasi ochilgan
      if (e.target.value) e.target.value = '';
      const warn = r && r.ok ? [r.other_plate && `${tt('Hujjatdagi raqam boshqa')}: ${esc(fmtPlate(r.plate))}`, CAR_KIND[r.looks] && `${tt("Bu boshqa hujjatga o'xshaydi")}: ${tt(CAR_KIND[r.looks])}`].filter(Boolean).join('. ') : '';
      const back = r && r.given ? `${tt('Hujjatdagi sana')}: ${humanDay(r.given)}. ` : '';
      if (r && r.ok && r.day) {
        inp.value = r.day; inp.classList.add('ocr-filled');
        const gone = Date.parse(r.day) < Date.now() - 864e5 ? `${tt("Muddati o'tgan")}. ` : '';
        return r.sure && !warn ? st(gone ? 'bad' : 'ok', gone ? I.warn : I.check, `${gone}${tt("O'qildi")}: <b>${humanDay(r.day)}</b>. ${tt("To'g'ri bo'lsa, saqlang")}`)
          : st('bad', I.warn, `${warn ? `${warn}. ` : ''}${back}${DATE_WHY[r.note] ? `${tt(DATE_WHY[r.note])}. ` : ''}${tt('Sanani hujjatga qarab tekshiring')}`);
      }
      st('bad', I.warn, r && r.ok ? `${warn ? `${warn}. ` : ''}${back}${tt("Tugash sanasi topilmadi, uni o'zingiz yozing")}` : tt(r && r.error ? r.error : "Sanani topa olmadik. Yorug' joyda qayta suratga oling yoki sanani o'zingiz yozing"));
    });
  },
  dateChip(m, el) {
    if (el) [...el.parentNode.children].forEach(x => x.classList.toggle('on', x === el));
    const t = new Date(Date.now() + 5 * 36e5), day = t.getUTCDate();
    t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + m);
    t.setUTCDate(Math.min(day, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()));
    document.getElementById('dsDay').value = t.toISOString().slice(0, 10);
  },
  // ---------- MOY: KILOMETR BO'YICHA ----------
  oilSheet(c) {
    const S = oilSet(c), o = (c.dates.oil || {}).oil, was = o && o.u === S.u ? o : null;
    this._oil = { S, was, per: was ? was.per : 0, byHand: false };
    const chip = (n, fn, on) => `<button type="button" data-n="${n}" class="${on ? 'on' : ''}" onclick="App.${fn}(${n})">${fn === 'oilAdd' ? '+' : ''}${spaced(n)}</button>`;
    const inp = (id, lab, v) => `<label for="${id}">${tt(lab)}</label><input class="inp" id="${id}" inputmode="numeric" autocomplete="off" maxlength="11" placeholder="${tt('Masalan')}: ${id === 'olKm' ? S.eg : spaced(+S.eg.replace(/ /g, '') + S.add[1])}" value="${v ? spaced(v) : ''}" oninput="App.oilType(this)">`;
    showModal(`<h3 class="modal-title">${tt('Moy almashtirish')}</h3><p class="modal-p">${plateTag(c.plate, true)}</p>
      <div class="field ol-top">${inp('olKm', S.now, was && was.km)}${was ? `<p class="ds-note">${humanDay(was.at)} ${tt('da yozilgan. Hozirgisini kiriting')}</p>` : ''}</div>
      <div class="field">${inp('olNext', S.next, was && was.next)}<div class="ds-chips add" id="olAdd">${S.add.map(n => chip(n, 'oilAdd')).join('')}</div></div>
      <p class="ds-lab ol-lab">${tt(S.goes)}</p><div class="ds-chips n4" id="olPer">${S.per.map(n => chip(n, 'oilPer', was && was.per === n)).join('')}</div>
      <p class="ol-res" id="olRes" aria-live="polite"></p>
      <div class="modal-actions">${c.dates.oil ? `<button class="btn btn-ghost" onclick="App.dateSave('oil',true)">${tt("O'chirish")}</button>` : `<button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button>`}<button class="btn btn-primary" onclick="App.oilSave()">${tt('Saqlash')}</button></div>`);
    this.oilShow();
  },
  oilType(el) { const n = el.value.replace(/\D/g, '').slice(0, 7); el.value = n ? spaced(+n) : ''; if (el.id === 'olNext') this._oil.add = 0; this.oilShow(); },
  oilAdd(n) {
    const km = digits('olKm');
    if (!km) { document.getElementById('olKm').focus(); return toast(tt(this._oil.S.u === 'km' ? 'Avval hozirgi probegni yozing' : 'Avval hozirgi motosoatni yozing'), 'err'); }
    this._oil.add = n;
    this.oilShow();
  },
  oilPer(n) { this._oil.per = n; this._oil.byHand = true; this.oilShow(); },
  // Tugmalar holati va natija: necha km qoldi, taxminan qaysi kuni. Hisob serverdagidek (services/oil.js)
  oilShow() {
    const o = this._oil, km = digits('olKm'), res = document.getElementById('olRes'), today = new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
    if (o.add && km) document.getElementById('olNext').value = spaced(km + o.add); // probeg tuzatilsa, tanlangan masofa saqlanadi
    const next = digits('olNext'), days = o.was ? Math.round((Date.parse(today) - Date.parse(o.was.at)) / 864e5) : 0;
    if (o.was && !o.byHand) o.per = km > o.was.km && days >= 14 ? Math.min(o.S.u === 'km' ? 30000 : 720, Math.max(o.S.u === 'km' ? 100 : 5, Math.round((km - o.was.km) / days * 30))) : o.was.per;
    document.querySelectorAll('#olAdd button').forEach(x => x.classList.toggle('on', !!km && next - km === +x.dataset.n));
    document.querySelectorAll('#olPer button').forEach(x => x.classList.toggle('on', o.per === +x.dataset.n));
    if (!km || !(next > km) || !o.per) { res.textContent = ''; return; }
    const from = o.was && o.was.km === km ? Date.parse(o.was.at) : Date.parse(today), at = from + Math.round((next - km) / o.per * 30) * 864e5, cap = Date.parse(today) + 365 * 864e5;
    const own = o.was && !o.byHand && o.per !== o.was.per ? `${tt('Oyiga')} ~${spaced(o.per)} ${tt(o.S.u)}. ` : '';
    res.innerHTML = `${own}${tt('Moy vaqti taxminan')} <b>${humanDay(new Date(Math.min(at, cap)).toISOString().slice(0, 10))}</b>${at > cap ? `. ${tt('Kam yurilsa ham, moy yiliga bir marta yangilanadi')}` : ''}`;
  },
  oilSave() {
    const o = this._oil, km = digits('olKm'), next = digits('olNext'), bad = (id, t) => { const el = document.getElementById(id); if (el) el.focus(); toast(tt(t), 'err'); }, isKm = o.S.u === 'km';
    if (!km) return bad('olKm', isKm ? 'Hozirgi probegni yozing' : 'Hozirgi motosoatni yozing');
    if (!next) return bad('olNext', isKm ? 'Qaysi kilometrda almashtirishni yozing' : 'Qaysi motosoatda almashtirishni yozing');
    if (next <= km) return bad('olNext', isKm ? "Keyingi almashtirish hozirgi probegdan katta bo'lishi kerak" : "Keyingi almashtirish hozirgi motosoatdan katta bo'lishi kerak");
    if (!o.per) return bad('', isKm ? 'Bir oyda necha km yurishingizni tanlang' : 'Bir oyda necha soat ishlashini tanlang');
    closeModal();
    return this.carSave({ oil: { km, next, per: o.per, u: o.S.u } }, "Saqlandi, o'zimiz eslatamiz");
  },
  dateSave(k, drop) {
    const inp = document.getElementById('dsDay'), v = drop ? '' : inp.value;
    if (!drop && (!v || v < '2020-01-01' || v > '2055-12-31')) return toast(tt("Sanani to'liq kiriting"), 'err');
    closeModal();
    return this.carSave(k === 'policy' ? { policy_end: v } : { dates: { [k]: v } }, v ? "Saqlandi, o'zimiz eslatamiz" : "Sana o'chirildi");
  },
  async carSave(body, msg) {
    const plate = this._car.plate;
    try {
      const r = await ClientAPI.saveCar(plate, body);
      this._cars = (this._cars || []).map(c => (c.plate === plate && r.item ? r.item : c));
      if (document.getElementById('carBox')) this.drawCar(r.item);
      this.drawHome();
      this.loadCars().then(() => this.drawHome()).catch(() => {});
      toast(tt(msg || 'Saqlandi'), 'ok');
      return true;
    } catch (e) { toast(tt(e.message), 'err'); if (document.getElementById('carBox')) this.drawCar(this._car); return false; }
  },
  carAuto(on) {
    if (!on) return this.carSave({ auto: false }, "Avto yangilash o'chirildi");
    const c = this._car;
    showModal(`<h3 class="modal-title">${I.refresh} ${tt('Avto yangilash')}</h3>
      <ol class="g-steps"><li>${tt("Polis tugashiga 7 kun qolganda yangisini o'zimiz yozamiz: muddati va haydovchilari eskisidek bo'ladi.")}</li>
        <li>${tt("To'lov tugmasi shu ilovaga va Telegramga keladi.")}</li><li>${tt("Pul o'zi yechilmaydi. To'lamasangiz, polis olinmaydi va hech narsa to'lamaysiz.")}</li></ol>
      <p class="modal-p">${plateTag(c.plate, true)} ${tt("Shu mashina uchun saqlangan polis ma'lumotim bilan yangi polis yozilishiga roziman.")}</p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-primary" onclick="closeModal();App.carSave({auto:true},'Avto yangilash yoqildi')">${tt('Roziman')}</button></div>`);
  },
  carForm(edit, sub) {
    const c = edit ? this._car : { sub: sub || '', vehicle: sub ? 'boshqa' : 'yengil' }, veh = carPicKey(c);
    showModal(`<h3 class="modal-title">${tt(edit ? 'Avtomobil' : "Avtomobil qo'shish")}</h3>
      ${edit ? `<p class="modal-p">${plateTag(c.plate)}</p>` : `<div class="field"><label for="cf_plate">${tt('Mashina raqami')}</label><input class="inp" id="cf_plate" autocapitalize="characters" autocomplete="off" maxlength="12" placeholder="${sub === 'scooter' ? '60 123 ABC' : sub ? '60 123 AB' : '60A123BC'}" oninput="this.value=this.value.toUpperCase()"></div>`}
      <div class="field"><label for="cf_model">${tt('Mashina nomi')}</label><input class="inp" id="cf_model" maxlength="40" value="${esc(c.model || '')}" placeholder="${{ moto: 'Yamaha YBR 125', scooter: 'Honda Dio', tractor: 'MTZ 80' }[sub] || 'Cobalt'}"></div>
      <div class="field"><label for="cf_veh">${tt('Mashina turi')}</label><select class="inp" id="cf_veh">${VEH_PICK.map(v => `<option value="${v.id}"${v.id === veh ? ' selected' : ''}>${tt(v.short)}</option>`).join('')}</select></div>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-primary" id="cfBtn" onclick="App.carFormSave(${!!edit})">${tt('Saqlash')}</button></div>`);
  },
  async carFormSave(edit) {
    const val = (id) => document.getElementById(id).value.trim(), body = { model: val('cf_model'), ...vehSplit(val('cf_veh')) };
    if (edit) { closeModal(); return this.carSave(body); }
    const plate = parsePlateInput(val('cf_plate'));
    if (!plate) return toast(tt("Mashina raqamini to'g'ri yozing, masalan 60A123BC"), 'err');
    const btn = document.getElementById('cfBtn');
    setLoading(btn, true);
    try {
      await ClientAPI.saveCar(plate, body);
      this._cars = null; localStorage.removeItem(CARS_KEY);
      closeModal();
      this.go('/cars/' + plate);
    } catch (e) { setLoading(btn, false); toast(tt(e.message), 'err'); }
  },
  carRemoveAsk() {
    showModal(`<h3 class="modal-title">${tt("Ro'yxatdan olib tashlaymizmi?")}</h3>
      <p class="modal-p">${plateTag(this._car.plate, true)} ${tt("Sanalar o'chadi va eslatmalar to'xtaydi. Polis va arizalaringiz joyida qoladi.")}</p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-danger-solid" onclick="App.carRemove()">${tt('Olib tashlash')}</button></div>`);
  },
  async carRemove() {
    closeModal();
    try {
      await ClientAPI.removeCar(this._car.plate);
      this._cars = null; localStorage.removeItem(CARS_KEY);
      this.go('/cars');
    } catch (e) { toast(tt(e.message), 'err'); }
  },

  // ---------- BIR BOSISHDA YANGILASH (bitta yoki hamma mashina) ----------
  renewSheet(plate) {
    const list = (this._cars || []).filter(c => c.renew && !c.closed && (!plate || c.plate === plate));
    if (!list.length) return;
    this._renew = new Set(list.map(c => c.plate));
    showModal(`<h3 class="modal-title">${I.refresh} ${tt('Polisni yangilash')}</h3>
      <div class="rn-list">${list.map(c => `<label class="rn-row">${list.length > 1 ? `<input type="checkbox" checked onchange="App.renewPick('${esc(c.plate)}',this.checked)">` : ''}${plateTag(c.plate, true)}
        <span>${esc(this.termText(c.renew.duration))}${c.renew.for_other ? `<i>${esc(c.renew.for_other)}</i>` : ''}</span><b>${c.renew.price ? fmtSom(c.renew.price) : ''}</b></label>`).join('')}</div>
      ${list.length > 1 ? `<div class="rn-sum"><span>${tt('Jami')}</span><b id="rnSum"></b></div>` : ''}
      <p class="modal-p">${tt("Hujjat kerak emas: muddat va haydovchilar eski polisdagidek qoladi. To'lov tugmasi shu yerga va Telegramga keladi.")}</p>
      <p class="modal-p sm">${tt("Yuborish bilan shaxsiy ma'lumotlarim ishlatilishiga rozilik beraman.")} <a href="privacy-policy.html" target="_blank" rel="noopener">${tt('Maxfiylik siyosati')}</a></p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-primary" id="rnBtn" onclick="App.renewGo(this)">${tt('Yangilash')}</button></div>`);
    this.renewSum();
  },
  renewPick(p, on) { if (on) this._renew.add(p); else this._renew.delete(p); this.renewSum(); },
  renewSum() {
    const el = document.getElementById('rnSum'), btn = document.getElementById('rnBtn');
    if (el) el.textContent = fmtSom((this._cars || []).filter(c => this._renew.has(c.plate)).reduce((s, c) => s + ((c.renew || {}).price || 0), 0));
    if (btn) btn.disabled = !this._renew.size;
  },
  async renewGo(btn) {
    setLoading(btn, true);
    try {
      const { results } = await ClientAPI.renewCars([...this._renew]);
      this.loadCars().catch(() => {});
      if (results.length === 1 && results[0].ok) { closeModal(); return this.go('/status/' + results[0].id); }
      showModal(`<h3 class="modal-title">${tt(results.some(r => r.ok) ? 'Arizalar yuborildi' : "Yuborib bo'lmadi")}</h3>
        <div class="rn-list">${results.map(r => `<div class="rn-row">${plateTag(r.plate, true)}<span class="${r.ok ? 'ok' : 'err'}">${esc(tt(r.ok ? 'Yozilmoqda' : r.error))}</span></div>`).join('')}</div>
        <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal();App.go('/apps')">${tt('Arizalarim')}</button></div>`);
    } catch (e) { setLoading(btn, false); toast(tt(e.message), 'err'); }
  },

  // ---------- AVARIYA YORDAMI (mehmonga ham ochiq) ----------
  viewAccident() {
    document.body.className = '';
    const authed = this.isAuthed(), cars = authed ? this._cars || this.carsLocal() || [] : [];
    const call = (tel, lab, cls) => `<a class="acc-call ${cls || ''}" href="tel:${tel}">${I.phone}<b>${tel === INSURER_TEL ? '+998 71 205 19 19' : tel}</b><span>${tt(lab)}</span></a>`;
    const shots = ["Ikki mashinaning umumiy ko'rinishi", 'Ikkala davlat raqami', 'Shikastlangan joylar yaqindan', "Yo'l belgilari va g'ildirak izlari", 'Ikkinchi haydovchining polisi va guvohnomasi'];
    this.root.innerHTML = this.topbar("Avariya bo'ldi", authed ? '/services' : '/') + `
      <div class="app-shell"><div class="wrap app-main app-view acc">
        <div class="acc-calls">${call('103', "Jarohat bo'lsa", 'red')}${call('102', "Yo'l harakati xodimi")}${call(INSURER_TEL, "My Insurance: polis bizdan olingan bo'lsa", 'wide')}</div>
        ${this.sect('Nima qilish kerak?')}
        <ol class="g-steps"><li>${tt("To'xtang, avariya chirog'ini yoqing. Mashinani siljitmang.")}</li><li>${tt("Odamlar yaxshimi, tekshiring. Jarohat bo'lsa, 103 ga qo'ng'iroq qiling.")}</li>
          <li>${tt("102 orqali yo'l harakati xodimini chaqiring.")}</li><li>${tt("Hamma narsani suratga oling (ro'yxat pastda).")}</li><li>${tt("Sug'urta kompaniyasiga darhol xabar bering.")}</li></ol>
        ${this.sect('Suratga oling')}
        <div class="card-form acc-list">${shots.map(s => `<label><input type="checkbox"><span>${tt(s)}</span></label>`).join('')}</div>
        ${this.sect('Tayyor xabar')}
        <div class="card-form">
          <p>${tt("Mashina raqami, vaqt va joyingiz bilan xabar tayyorlaymiz. Uni sug'urta kompaniyasiga, yaqinlaringizga yoki ikkinchi haydovchiga yuboring.")}</p>
          ${cars.length > 1 ? `<select class="inp" id="accCar" aria-label="${tt('Mashina raqami')}">${cars.map(c => `<option value="${esc(c.plate)}">${esc(fmtPlate(c.plate))}</option>`).join('')}</select>` : ''}
          <button class="btn btn-primary btn-block" id="accShare" onclick="App.accidentShare(this)">${I.pin} ${tt('Joyim bilan yuborish')}</button>
        </div>
        <details class="acc-euro"><summary>${tt('Xodimsiz rasmiylashtirish mumkinmi?')}</summary>
          <p>${tt("Shularning hammasi to'g'ri kelsagina mumkin:")}</p>
          <ul>${['faqat ikki mashina to\'qnashgan', 'hech kim jarohat olmagan', 'boshqa narsa buzilmagan', 'ikkala mashinada OSAGO bor', "bittasi aybini to'liq tan olgan, bahs yo'q"].map(x => `<li>${tt(x)}</li>`).join('')}</ul>
          <p>${tt("Unda xabarnoma to'ldiriladi va ikkala haydovchi 4 soat ichida tibbiy ko'rikdan o'tadi. Shubha bo'lsa, 102 ni chaqiring.")}</p>
          <a class="btn btn-ghost btn-block" href="${NOTICE_PDF}" target="_blank" rel="noopener">${I.pdf} ${tt('Xabarnoma blankasi (PDF)')}</a></details>
      </div></div>${authed ? this.bottomNav('services') : ''}`;
    if (authed && !this._cars) this.loadCars().then((l) => { if (l.length > 1 && !cars.length && document.getElementById('accShare')) this.viewAccident(); }).catch(() => {});
  },
  async accidentShare(btn) {
    setLoading(btn, true);
    const sel = document.getElementById('accCar'), cars = this._cars || [], plate = sel ? sel.value : (cars[0] || {}).plate;
    const app = (this._mine || []).filter(a => parsePlateInput(a.tex_plate) === plate && a.policy_number && policyExpiry(a) > Date.now())[0];
    const pos = await new Promise((ok) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => ok(p.coords), () => ok(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }) : ok(null)));
    setLoading(btn, false);
    const map = pos ? `https://maps.google.com/?q=${pos.latitude.toFixed(5)},${pos.longitude.toFixed(5)}` : '';
    const text = [tt("Yo'l-transport hodisasi yuz berdi."), plate && `${tt('Mashina raqami')}: ${fmtPlate(plate)}`, app && `${tt('OSAGO polisi')}: ${app.policy_number}`,
      `${tt('Vaqti')}: ${new Date().toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}`, map && `${tt('Joyi')}: ${map}`].filter(Boolean).join('\n');
    if (!pos) toast(tt("Joyingiz aniqlanmadi, xabarga o'zingiz yozib qo'ying"), '');
    this.shareText(text);
  },
  async shareText(text) {
    const tg = this.tg();
    if (tg && tg.openTelegramLink) return tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(text)}`);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    showModal(`<h3 class="modal-title">${tt('Tayyor xabar')}</h3><textarea class="inp" id="shTxt" rows="6" readonly data-raw>${esc(text)}</textarea>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Yopish')}</button><button class="btn btn-primary" onclick="App.copyShare()">${I.copy} ${tt('Nusxa olish')}</button></div>`);
  },
  copyShare() {
    const t = document.getElementById('shTxt');
    t.select();
    (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy')).then(() => { closeModal(); toast(tt('Nusxa olindi'), 'ok'); });
  },
  // Tayyor polisni fayl qilib yuborish (Telegram, WhatsApp va boshqa ilovalarga)
  async sharePolicy(btn, url, plate) {
    setLoading(btn, true);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('yuklanmadi');
      const file = new File([await r.blob()], `polis-${plate || 'osago'}.pdf`, { type: 'application/pdf' });
      setLoading(btn, false);
      if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast(tt('PDF yuklab olindi'), 'ok');
    } catch (e) { setLoading(btn, false); if (e.name !== 'AbortError') toast(tt("Polisni yuborib bo'lmadi, uni yuklab olib yuboring"), 'err'); }
  },

  // ---------- BOSHQA SUG'URTALAR ----------
  viewOther() {
    document.body.className = '';
    this.root.innerHTML = this.topbar("Boshqa sug'urtalar", '/services') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <p class="oth-lead">${tt("OSAGO'dan tashqari bu ikki majburiy sug'urtani ham rasmiylashtiramiz. So'rov qoldiring, operator narxini aytadi.")}</p>
        ${OTHER_INS.map((o, i) => `<div class="card-form oth"><div class="oth-h"><span class="row-ic blue">${I[o.ic]}</span><div><b>${tt(o.t)}</b><p>${tt(o.x)}</p></div></div>
          <div class="oth-f">${o.f.map(([lab, ph], k) => `<div class="field"><label for="o${i}_${k}">${tt(lab)}</label><input class="inp" id="o${i}_${k}" maxlength="40" autocomplete="off" placeholder="${ph}"></div>`).join('')}</div>
          <button class="btn btn-primary btn-block" onclick="App.otherSend(${i},this)">${tt("So'rov yuborish")}</button></div>`).join('')}
      </div></div>${this.bottomNav('services')}`;
  },
  async otherSend(i, btn) {
    const o = OTHER_INS[i], v = o.f.map((_, k) => document.getElementById(`o${i}_${k}`).value.trim());
    if (v.some(x => !x)) return toast(tt("Ikkala maydonni ham to'ldiring"), 'err');
    setLoading(btn, true);
    try {
      await ClientAPI.aiHuman({ qid: '', text: `So'rov. ${o.t}. ${o.f.map(([lab], k) => `${lab}: ${v[k]}`).join('. ')}` });
      btn.closest('.oth').innerHTML = `<div class="oth-ok">${I.checkCircle}<div><b>${tt("So'rov yuborildi")}</b><p>${tt('Operator javobi shu ilovaga va Telegramga keladi.')}</p></div></div>`;
    } catch (e) { setLoading(btn, false); toast(tt(e.message), 'err'); }
  },
});
