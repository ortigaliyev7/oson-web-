/* ============================================================
   XIZMATLAR — hamma imkoniyat bitta ro'yxatda, qidiruv bilan
   YAQIN JOYLAR — zapravka, metan, servis va boshqalar xaritada ochiladi
   AVTO SIGNAL — begona mashina egasiga davlat raqami yoki QR stiker orqali tayyor xabar

   Signalda erkin matn yo'q, telefon raqamlar ikki tomonga ham ko'rinmaydi (server: services/carSignal.js).
   ============================================================ */

const PLACES = [
  ['fuel', 'Benzin', 'coral', 'АЗС бензин'], ['cylinder', 'Metan', 'blue', 'АГНКС метан'], ['cylinder', 'Propan', 'gold', 'АГЗС пропан'], ['bolt', 'Elektr zaryad', '', 'зарядная станция электромобилей'],
  ['inspect', "Texnik ko'rik", 'blue', 'техосмотр'], ['wrench', 'Avtoservis', 'violet', 'автосервис'], ['tire', 'Shinomontaj', 'coral', 'шиномонтаж'], ['drop', 'Moy almashtirish', 'gold', 'замена масла'],
  ['wash', 'Avtomoyka', 'blue', 'автомойка'], ['box', 'Ehtiyot qismlar', 'violet', 'автозапчасти'],
];
const MAPS = { google: (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, yandex: (q) => `https://yandex.uz/maps/?text=${encodeURIComponent(q)}` };
const SIGNAL_KINDS = {
  block: "Yo'lni to'sib qo'ygan", move: "Surib qo'yish kerak", lights: "Chirog'i yoniq qolgan", open: 'Oynasi yoki eshigi ochiq',
  alarm: "Signalizatsiyasi to'xtamayapti", tow: 'Evakuator olib ketyapti', hit: 'Mashinaga shikast yetgan',
};
const SIGNAL_REPLIES = { now: 'Hozir chiqaman', min5: '5 daqiqada chiqaman', thanks: 'Rahmat, xabar oldim', far: 'Uzoqdaman, tez kela olmayman' };
const signalLab = (k) => tt(SIGNAL_KINDS[k]);

Object.assign(App, {
  // ---------- XIZMATLAR ----------
  serviceList() {
    const guest = !this.isAuthed();
    return [
      ["Sug'urta", [
        { ic: I.refresh, t: 'Eski polisni yangilash', x: 'Faqat eski polis rasmi kerak', go: "App.begin('renew')" },
        { ic: I.shieldCheck, cls: 'blue', t: 'Yangi polis olish', x: 'Texpasport va pasport rasmi kerak', go: "App.begin('new')" },
        { ic: I.moto, cls: 'v-boshqa', t: 'Mototsikl, skuter, traktor', x: "Alohida narx, hujjatlar va eslatmalar", go: "App.go('/moto')" },
        { ic: I.users, cls: 'violet', t: "Boshqa sug'urtalar", x: "Yo'lovchi tashish va ish beruvchi", go: "App.go('/other')" },
      ]],
      ["Yo'lda", [
        { ic: I.horn, cls: 'coral', t: 'Avto signal', x: 'Begona mashina egasiga xabar berish', go: "App.go('/signal')" },
        { ic: I.pin, cls: 'blue', t: 'Yaqin joylar', x: 'Zapravka, metan, servis, moyka', go: "App.go('/places')" },
        { ic: I.warn, cls: 'gold', t: "Avariya bo'ldi", x: 'Nima qilish kerak, telefonlar, tayyor xabar', go: "App.go('/accident')" },
      ]],
      ['Mashinam', [
        { ic: I.clock, t: 'Muddatlarni eslatish', x: "Texko'rik, gaz balloni, ishonchnoma: rasmidan o'qiymiz", go: "App.go('/cars')" },
        { ic: I.qr, cls: 'violet', t: 'QR stiker', x: 'Oynaga yopishtiring, sizga xabar bera olishadi', go: 'App.stickerPick()' },
        { ic: I.doc, cls: 'blue', t: 'Jarimalarni tekshirish', x: 'Rasmiy my.gov.uz portalida ochiladi', href: 'https://my.gov.uz/' },
      ]],
      ['Boshqa', [
        { ic: I.gift, cls: 'gold', t: 'Bonus', x: "Do'stingiz 1 yillik polis olsa, sizga bonus", go: "App.go('/bonus')" },
        { ic: `<span class="op-face">${opFace()}</span>`, cls: 'violet', t: 'AI operator', x: 'Savolga darhol javob beradi', go: 'App.openAI()' },
        { ic: I.help, cls: 'violet', t: 'Yordam', x: 'Telefon va Telegram', go: 'App.openSupport()' },
      ]],
    ].map(([h, l]) => [h, guest ? l.filter(s => s.t !== 'QR stiker') : l]);
  },
  viewServices() {
    document.body.className = '';
    this.root.innerHTML = this.topbar('Xizmatlar') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <label class="find">${I.search}<input id="svcQ" type="search" autocomplete="off" placeholder="${tt('Xizmatni qidirish')}" aria-label="${tt('Xizmatni qidirish')}" oninput="App.drawServices(this.value)"></label>
        <div id="svcBox"></div>
      </div></div>${this.bottomNav('services')}`;
    this.drawServices('');
  },
  drawServices(q) {
    const norm = (v) => String(v).toLowerCase().replace(/['’‘`ʻʼ]/g, ''), want = norm(q).trim();
    const hit = (s) => !want || [s.t, s.x, tt(s.t), tt(s.x), toCyr(s.t), toCyr(s.x)].some(v => norm(v).includes(want));
    const html = this.serviceList().map(([h, l]) => [h, l.filter(hit)]).filter(([, l]) => l.length)
      .map(([h, l]) => `${this.sect(h)}<div class="rows">${l.map(s => this.row({ go: s.go, href: s.href, ic: s.ic, cls: s.cls, title: tt(s.t), sub: tt(s.x) })).join('')}</div>`).join('');
    setHTML('svcBox', html || `<div class="empty-block"><div class="eb-ic">${I.search}</div><h3>${tt('Topilmadi')}</h3><p>${tt("Boshqacha yozib ko'ring yoki AI operatordan so'rang.")}</p></div>`);
  },

  // ---------- MOTOTSIKL, SKUTER, TRAKTOR (mehmonga ham ochiq) ----------
  motoLine() {
    return `<div class="rows moto-line">${this.row({ go: "App.go('/moto')", ic: I.moto, cls: 'v-boshqa', title: tt('Mototsikl, skuter, traktor'), sub: tt("1 yilga 60 000 so'mdan") })}</div>`;
  },
  viewMoto(k) {
    document.body.className = '';
    const authed = this.isAuthed(), s = SUBS.find(x => x.id === k) || SUBS[0], sample = { moto: '40123AB', scooter: '40123ABC', tractor: '40123AB' }[s.id];
    const price = (t, c) => fmtSom(getPrice('boshqa', "Farg'ona", `${t} ${c}`)).replace(/\D+$/, '');
    const docs = [[I.texCard, 'Texpasport', 'Ikkala tomoni'], [I.idCard, 'Egasining pasporti', 'Yoki ID karta'], [I.user, 'Haydovchilarning pasporti', "Istalgan odam haydaydigan polisda kerak emas"]];
    this.root.innerHTML = this.topbar('Mototsikl, skuter, traktor', authed ? '/services' : '/') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div class="seg moto-tabs" role="group">${SUBS.map(x => `<button class="v-boshqa${x === s ? ' on' : ''}" aria-pressed="${x === s}" onclick="App.motoTab('${x.id}')">${I[x.id]}<b>${tt(x.short)}</b></button>`).join('')}</div>
        <div class="gs one moto-hero"><div class="gs-t"><b>${tt(s.short)}</b>${plateTag(sample)}<small>${tt("Raqami shunday bo'ladi")}</small></div>${carImg(s.id, true)}</div>
        <div class="big-pick moto-go"><button class="bp-card main" onclick="App.begin('new:${s.id}')"><span class="bp-ico">${I.plus}</span><b>${tt('Yangi polis olish')}</b><i>${tt('Texpasport va pasport rasmi kerak')}</i></button>
          <button class="bp-card" onclick="App.begin('renew')"><span class="bp-ico">${I.refresh}</span><b>${tt('Eski polisni yangilash')}</b><i>${tt('Faqat eski polis rasmi kerak')}</i></button></div>
        ${this.sect("Davlat narxi, so'mda")}
        <div class="ptab" role="table"><div class="ptab-h" role="row"><span role="columnheader">${tt('Muddat')}</span><span role="columnheader">${tt('Aniq haydovchilar')}</span><span role="columnheader">${tt('Istalgan odam')}</span></div>
          ${['1 yil', '6 oy', '20 kun'].map(t => `<div role="row"><span role="rowheader">${tt(t)}</span><b role="cell">${price(t, 'cheklovli')}</b><b role="cell">${price(t, 'cheklovsiz')}</b></div>`).join('')}</div>
        ${this.sect('Kerakli hujjatlar')}
        <div class="moto-docs">${docs.map(([ic, t, x]) => `<div>${ic}<span><b>${tt(t)}</b><i>${tt(x)}</i></span></div>`).join('')}</div>
        ${this.sect('Muddatlarni eslatish')}
        <div class="rows">${this.row({ go: authed ? `App.carForm(false,'${s.id}')` : "App.go('/login')", ic: I.clock, title: tt("Ro'yxatga qo'shish"), sub: tt("Polis, texnik ko'rik va ishonchnoma muddatini eslatamiz") })}</div>
      </div></div>${authed ? this.bottomNav('services') : ''}`;
  },
  motoTab(k) { const y = window.scrollY; history.replaceState(null, '', '#/moto/' + k); this.viewMoto(k); window.scrollTo(0, y); },

  // ---------- YAQIN JOYLAR (mehmonga ham ochiq) ----------
  mapPref(v) {
    if (v) try { localStorage.setItem('oson_map', v); } catch { /* xotira yopiq */ }
    try { return localStorage.getItem('oson_map') === 'yandex' ? 'yandex' : 'google'; } catch { return 'google'; }
  },
  viewPlaces() {
    document.body.className = '';
    const m = this.mapPref(), tab = (k, lab) => `<button class="${m === k ? 'on' : ''}" aria-pressed="${m === k}" onclick="App.mapPref('${k}');App.viewPlaces()" data-raw>${lab}</button>`;
    this.root.innerHTML = this.topbar('Yaqin joylar', this.isAuthed() ? '/services' : '/') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <p class="oth-lead">${tt("Kerakli joyni tanlang, xarita sizga eng yaqinlarini ko'rsatadi.")}</p>
        <div class="places">${PLACES.map(([ic, lab, cls, q]) => `<a href="${MAPS[m](q)}" target="_blank" rel="noopener"><span class="row-ic ${cls}">${I[ic]}</span><b>${tt(lab)}</b></a>`).join('')}</div>
        ${this.sect('Qaysi xaritada ochilsin?')}
        <div class="seg two">${tab('google', 'Google Maps')}${tab('yandex', 'Yandex Maps')}</div>
      </div></div>${this.isAuthed() ? this.bottomNav('services') : ''}`;
  },

  // ---------- AVTO SIGNAL ----------
  signalPicks() {
    return `<div class="sg-picks" role="radiogroup" aria-label="${tt('Nima deymiz?')}">${Object.keys(SIGNAL_KINDS).map(k => `<label><input type="radio" name="sgKind" value="${k}"><span>${signalLab(k)}</span></label>`).join('')}</div>`;
  },
  viewSignal() {
    document.body.className = '';
    clearInterval(this._sgT);
    this.root.innerHTML = this.topbar('Avto signal', '/services') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <div id="sgSend">${this.signalForm()}</div>
        <div id="sgList"></div>
      </div></div>${this.bottomNav('services')}`;
    this.loadSignals();
  },
  signalForm() {
    return `<p class="oth-lead">${tt("Mashina xalaqit beryaptimi? Raqamini yozing, egasiga xabar beramiz. Telefon raqamingiz unga ko'rinmaydi.")}</p>
      <div class="card-form">
        <div class="field"><label for="sgPlate">${tt('Mashina raqami')}</label><input class="inp plate-inp" id="sgPlate" autocapitalize="characters" autocomplete="off" maxlength="12" placeholder="60 A 123 BC" oninput="this.value=this.value.toUpperCase()"></div>
        <b class="sg-h">${tt('Nima deymiz?')}</b>${this.signalPicks()}
        <button class="btn btn-primary btn-block" id="sgBtn" onclick="App.signalSend()">${I.horn} ${tt('Xabar yuborish')}</button>
      </div>`;
  },
  async signalSend(code) {
    const kind = (document.querySelector('input[name=sgKind]:checked') || {}).value, plate = code ? '' : parsePlateInput(document.getElementById('sgPlate').value), btn = document.getElementById('sgBtn');
    if (!code && !plate) return toast(tt("Mashina raqamini to'g'ri yozing, masalan 60A123BC"), 'err');
    if (!kind) return toast(tt('Nima deyishni tanlang'), 'err');
    setLoading(btn, true);
    try {
      const r = code ? await ClientAPI.signalCode(code, kind) : await ClientAPI.signalSend(plate, kind);
      this.signalWait(r.code, code, plate, kind);
      if (!code) this.loadSignals();
    } catch (e) { setLoading(btn, false); toast(tt(e.message), 'err'); }
  },
  // Yuborilgandan keyin: egasining javobi shu yerda chiqadi (10 daqiqa kutamiz)
  signalWait(id, code, plate, kind) {
    const draw = (reply) => setHTML('sgSend', `<div class="card-form sg-done ${reply ? 'got' : ''}"><span class="sg-ic">${reply ? I.checkCircle : I.horn}</span>
      <h2>${reply ? esc(tt(reply)) : tt('Xabar yuborildi')}</h2>
      <p>${plate ? `${plateTag(plate, true)} ` : ''}${signalLab(kind)}</p>
      <p>${reply ? tt('Mashina egasi javob berdi.') : code ? tt("Mashina egasiga xabar bordi. Javob bersa, shu yerda ko'rasiz.") : tt("Mashina egasi Oson Sug'urtamdan foydalansa, xabar unga hozir boradi. Javob bersa, shu yerda ko'rasiz.")}</p>
      ${reply ? '' : `<div class="sg-wait"><i></i><i></i><i></i> ${tt('Javob kutilmoqda')}</div>`}
      ${code ? '' : `<button class="btn btn-ghost btn-block" onclick="App.viewSignal()">${tt('Yana yuborish')}</button>`}</div>`);
    draw(null);
    window.scrollTo(0, 0);
    clearInterval(this._sgT);
    const until = Date.now() + 10 * 60000, box = document.getElementById('sgSend');
    this._sgT = setInterval(async () => {
      if (!box.isConnected || Date.now() > until) { clearInterval(this._sgT); const w = box.querySelector('.sg-wait'); if (w) w.remove(); return; }
      if (document.hidden) return;
      const r = await ClientAPI.signalReplyOf(id).catch(() => null);
      if (r && r.reply && box.isConnected) { clearInterval(this._sgT); draw(r.reply); }
    }, 5000);
  },
  async loadSignals() {
    const r = await ClientAPI.signals().catch(() => null);
    if (!r || !document.getElementById('sgList')) return;
    const line = (s, act) => `<div class="sg-row"><div><b>${plateTag(s.plate, true)}</b><i>${fmtDate(s.at)}</i></div><p>${esc(tt(s.text))}</p>${s.reply ? `<p class="ok">${I.checkCircle} ${esc(tt(s.reply))}</p>` : act ? `<div class="sg-acts">${Object.entries(SIGNAL_REPLIES).map(([k, t]) => `<button onclick="App.signalReply('${esc(s.id)}','${k}',this)">${tt(t)}</button>`).join('')}</div>` : `<p>${tt("Javob hali yo'q")}</p>`}</div>`;
    setHTML('sgList', `${r.got.length ? `${this.sect('Menga kelgan')}<div class="rows">${r.got.map(s => line(s, Date.now() - s.at < 36e5 * 3)).join('')}</div>` : ''}
      ${r.sent.length ? `${this.sect('Men yuborgan')}<div class="rows">${r.sent.map(s => line(s)).join('')}</div>` : ''}
      ${this.sect("Mening mashinam")}
      <div class="rows">${this.row({ go: 'App.stickerPick()', ic: I.qr, cls: 'violet', title: tt('QR stiker'), sub: tt('Oynaga yopishtiring, sizga xabar bera olishadi') })}</div>
      <button class="switch-row" role="switch" aria-checked="${!r.off}" onclick="App.signalOff(${!r.off})"><span>${tt('Menga signal kelsin')}<i>${tt(r.off ? "O'chirilgan: mashinangiz haqida xabar kelmaydi" : 'Kimdir mashinangiz haqida xabar qoldirsa, darhol bilasiz')}</i></span><span class="toggle ${r.off ? '' : 'on'}"><span class="toggle-knob"></span></span></button>`);
  },
  async signalReply(id, k, btn) {
    setLoading(btn, true);
    try { await ClientAPI.signalAnswer(id, k); toast(tt('Javobingiz yuborildi'), 'ok'); } catch (e) { toast(tt(e.message), 'err'); }
    this.loadSignals();
  },
  async signalOff(off) {
    try { await ClientAPI.signalOff(off); } catch (e) { toast(tt(e.message), 'err'); }
    this.loadSignals();
  },

  // Stikerni skaner qilgan odam ko'radigan sahifa: kirish ham, ilova ham shart emas
  async viewScan(code) {
    document.body.className = '';
    clearInterval(this._sgT);
    const c = String(code || '').replace(/[^a-z0-9]/g, '');
    this.root.innerHTML = this.topbar('Mashina egasiga xabar', '', this.langSwitch()) + `
      <div class="app-shell scan"><div class="wrap app-main app-view"><div id="sgSend">${this.loadingBlock()}</div>
        <button class="scan-ad" onclick="App.go('/')"><span class="logo-mark">${logoMarkSVG()}</span><span><b>Oson Sug'urtam</b>${tt("Avto sug'urta uydan chiqmasdan")}</span>${I.chev}</button></div></div>`;
    try {
      await ClientAPI.signalCodeInfo(c);
      setHTML('sgSend', `<p class="oth-lead">${tt("Nima bo'lganini tanlang, egasiga darhol xabar boradi. Telefon raqamlar ko'rinmaydi.")}</p>
        <div class="card-form">${this.signalPicks()}<button class="btn btn-primary btn-block" id="sgBtn" onclick="App.signalSend('${c}')">${I.horn} ${tt('Xabar yuborish')}</button></div>`);
    } catch (e) { setHTML('sgSend', this.emptyBlock(I.qr, tt(e.message), tt("Egasi stikerni yangilagan yoki mashinani ro'yxatdan olib tashlagan."))); }
  },

  // ---------- QR STIKER ----------
  async stickerPick() {
    const list = this._cars || await this.loadCars().catch(() => this.carsLocal() || []);
    if (list.length === 1) return this.go('/sticker/' + list[0].plate);
    if (!list.length) { toast(tt("Avval mashinangizni qo'shing"), ''); return this.go('/cars'); }
    showModal(`<h3 class="modal-title">${tt('Qaysi mashina uchun?')}</h3><div class="rows">${list.slice(0, 20).map(c => `<button class="row" onclick="closeModal();App.go('/sticker/${esc(c.plate)}')"><span class="row-b">${plateTag(c.plate, true)}</span><span class="row-go">${I.chev}</span></button>`).join('')}</div>`);
  },
  viewSticker(plate) {
    document.body.className = '';
    const p = cleanPlateText(plate);
    this.root.innerHTML = this.topbar('QR stiker', '/signal') + `
      <div class="app-shell"><div class="wrap app-main app-view">
        <p class="oth-lead">${tt("Chop etib, old oynaga ichkaridan yopishtiring. Mashinangiz xalaqit bersa, odam kodni skaner qiladi va xabar darhol sizga keladi. Raqamingiz unga ko'rinmaydi.")}</p>
        <div id="stBox">${this.loadingBlock()}</div></div></div>${this.bottomNav('services')}`;
    this.drawSticker(p);
  },
  async drawSticker(plate, fresh) {
    try {
      const { code } = await ClientAPI.sticker(plate, fresh);
      const cv = stickerCanvas(`https://osugurta.uz/#/s/${code}`), url = cv.toDataURL('image/png');
      this._sticker = cv;
      setHTML('stBox', `<div class="st-pic"><img src="${url}" alt="${tt('QR stiker')}" width="600" height="760"></div>
        <button class="btn btn-primary btn-block" onclick="App.stickerSave(this)">${I.download} ${tt('Saqlash yoki yuborish')}</button>
        ${this.tg() ? `<p class="car-note">${tt("Saqlanmasa, rasmni bosib turing yoki ekranni suratga oling.")}</p>` : ''}
        <button class="flow-alt" onclick="App.stickerFresh('${esc(plate)}')">${tt('Yangi kod olish')}</button>`);
    } catch (e) { setHTML('stBox', this.errorBlock(e.message)); }
  },
  stickerFresh(plate) {
    showModal(`<h3 class="modal-title">${tt('Yangi kod olasizmi?')}</h3><p class="modal-p">${tt("Eski stiker ishlamay qoladi, yangisini chop etib yopishtirish kerak bo'ladi.")}</p>
      <div class="modal-actions"><button class="btn btn-ghost" onclick="closeModal()">${tt('Bekor qilish')}</button><button class="btn btn-primary" onclick="closeModal();App.drawSticker('${esc(plate)}',true)">${tt('Yangi kod olish')}</button></div>`);
  },
  async stickerSave(btn) {
    setLoading(btn, true);
    const blob = await new Promise(ok => this._sticker.toBlob(ok, 'image/png')), file = new File([blob], 'oson-stiker.png', { type: 'image/png' });
    setLoading(btn, false);
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(tt('Rasm saqlandi'), 'ok');
  },
});

// Chop etiladigan stiker: QR kod va ikki tilda yozuv. Davlat raqami yozilmaydi
function stickerCanvas(link) {
  const W = 1200, H = 1520, cv = document.createElement('canvas'), g = cv.getContext('2d'), q = qrMatrix(link), n = q.length;
  cv.width = W; cv.height = H;
  const box = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
  const text = (t, y, size, color, weight = 700) => { let s = size; do { g.font = `${weight} ${s}px Sora, Inter, Arial, sans-serif`; s -= 2; } while (g.measureText(t).width > W - 160 && s > 20); g.fillStyle = color; g.fillText(t, W / 2, y); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#0F6E56'; box(20, 20, W - 40, H - 40, 70);
  g.textAlign = 'center';
  text('Mashinam xalaqit beryaptimi?', 150, 72, '#fff');
  text('Мешает машина?', 228, 50, '#CDEBE1', 600);
  const s = Math.floor(900 / n), side = s * n, x0 = (W - side) / 2, y0 = 325;
  g.fillStyle = '#fff'; box(x0 - 52, y0 - 52, side + 104, side + 104, 48);
  g.fillStyle = '#0B1F18';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q[y][x]) g.fillRect(x0 + x * s, y0 + y * s, s, s);
  const b = y0 + side + 52;
  text('Kodni skaner qiling, menga xabar boradi', b + 78, 50, '#fff');
  text('Отсканируйте код, я получу сообщение', b + 138, 38, '#CDEBE1', 600);
  text('osugurta.uz', b + 196, 36, '#fff', 600);
  return cv;
}

// QR kod: bayt rejimi, 4-versiya (33×33), M daraja — 62 baytgacha havola uchun yetarli. Tashqi kutubxona kerak emas
function qrMatrix(text) {
  const N = 33, DATA = 64, bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > 62) throw new Error('QR: havola uzun');
  const bits = [];
  const put = (v, len) => { for (let i = len - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach(b => put(b, 8));
  for (let i = 0; i < 4 && bits.length < DATA * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; data.length < DATA; p++) data.push(p % 2 ? 0x11 : 0xEC);
  // Rid–Solomon: ikki blok, har birida 32 ma'lumot va 18 tuzatish bayti
  const exp = [], log = [];
  for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
  const mul = (a, b) => (a && b ? exp[(log[a] + log[b]) % 255] : 0);
  let gen = [1];
  for (let i = 0; i < 18; i++) { const next = Array(gen.length + 1).fill(0); gen.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, exp[i]); }); gen = next; }
  const blocks = [data.slice(0, 32), data.slice(32)], ecc = blocks.map(d => { const r = [...d, ...Array(18).fill(0)]; for (let i = 0; i < 32; i++) { const c = r[i]; if (c) gen.forEach((v, j) => { r[i + j] ^= mul(v, c); }); } return r.slice(32); });
  const all = [];
  for (let i = 0; i < 32; i++) blocks.forEach(b => all.push(b[i]));
  for (let i = 0; i < 18; i++) ecc.forEach(b => all.push(b[i]));
  // Doimiy naqshlar
  const M = Array.from({ length: N }, () => Array(N).fill(0)), F = Array.from({ length: N }, () => Array(N).fill(false));
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) { M[y][x] = v ? 1 : 0; F[y][x] = true; } };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(26 + dx, 26 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = (mask) => { // M daraja kodi 00
    let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412, bit = (i) => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, N - 15 + i, bit(i));
    set(8, N - 8, 1);
  };
  format(0);
  let i = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - v : v;
      if (!F[y][x]) { M[y][x] = i < all.length * 8 ? (all[i >> 3] >> (7 - (i & 7))) & 1 : 0; i++; }
    }
  }
  // 8 ta niqobdan skaner eng oson o'qiydigani tanlanadi
  const masks = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];
  const flip = (m) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!F[y][x] && masks[m](x, y) === 0) M[y][x] ^= 1; };
  const score = () => {
    let s = 0, dark = 0;
    const run = (get) => { for (let a = 0; a < N; a++) { let c = -1, n = 0; for (let b = 0; b < N; b++) { const v = get(a, b); if (v === c) { n++; if (n === 5) s += 3; else if (n > 5) s++; } else { c = v; n = 1; } } } };
    run((a, b) => M[a][b]); run((a, b) => M[b][a]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dark += M[y][x]; if (x < N - 1 && y < N - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) s += 3; }
    return s + Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10;
  };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const v = score(); if (v < low) { low = v; best = m; } flip(m); }
  flip(best); format(best);
  return M;
}
