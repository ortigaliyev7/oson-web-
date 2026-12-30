/* ============================================================
   AI OPERATOR — arizani suhbat orqali to'ldirish

   Ikki qatlam:
   • YO'L KO'RSATUVCHI (shu fayl) — nima yetishmayotganini biladi, bittalab so'raydi,
     rasm va tugmalarni ko'rsatadi. AI'siz ham ishlaydi (o'chirilgan, bloklangan, xato).
   • AI (o'z serverimizdagi bepul qoidalar) — erkin gapni tushunib, amallar qaytaradi. Har bir amal shu
     yerda tekshirib qo'llanadi; arizani faqat mijozning o'zi "Yuborish"ni bosib yuboradi.

   Kirmagan mehmon ham gaplashadi va arizani to'ldiradi; kirish faqat yuborish, ariza holati,
   polislar va bonus uchun kerak. Bilmagan savolini operatorga (odamga) yuboradi.

   Pasport, JSHSHIR, davlat raqami, polis raqami serverga yozishmada ketmaydi: [PASPORT_1] kabi
   belgiga almashtiriladi, qiymati shu telefonda qoladi.
   ============================================================ */

const AI_CODES = [ // tartib muhim: uzunroq/aniqroq naqsh oldin
  ['JSHSHIR', /(?<!\d)[3-6](?:[\s-]?\d){13}(?!\d)/g],
  ['MASHINA', /(?<![\dA-ZА-ЯЁ])(?:\d{2}[\s-]?[A-ZА-Я][\s-]?\d{3}[\s-]?[A-ZА-Я]{2}|\d{2}[\s-]?(?!000)\d{3}[\s-]?(?!(?:so|сў|су)(?![A-ZА-ЯЁ]))[A-ZА-Я]{2,3})(?![\dA-ZА-ЯЁ])/gi],
  ['PASPORT', /(?<![A-ZА-ЯЁ])[A-ZА-Я]{2}[\s-]?\d(?:[\s-]?\d){6}(?!\d)/gi],
  ['HUJJAT',  /(?<![A-ZА-ЯЁ])(?!(?:polis|полис|raqam|рақам|nomer|номер|seriya|серия)[\s-])[A-ZА-Я]{3,5}[\s-]?(?:№\s?)?\d(?:[\s-]?\d){5,7}(?!\d)/gi],
  ['SANA',    /(?<!\d)\d{2}[./-]\d{2}[./-](?:19|20)\d{2}(?!\d)/g],
  ['RAQAM',   /\+?\d(?:[\s()-]?\d){6,}/g],
];
const AI_FIELD_KIND = { passport: 'PASPORT', jshshir: 'JSHSHIR', birth: 'SANA', plate: 'MASHINA', policy: 'HUJJAT', tex: 'HUJJAT', stir: 'RAQAM' };

const AI_SHOW = ['status', 'policies', 'pay', 'bonus', 'payout', 'login', 'human', 'offer_human', 'garage', 'accident', 'other', 'signal', 'places'];
// Javob ostida tegishli sahifani ochadigan tugma
const AI_PAGES = { garage: ['Avtomobillarim', '/cars'], accident: ['Avariya yordami', '/accident'], other: ["Boshqa sug'urtalar", '/other'], signal: ['Avto signal', '/signal'], places: ['Yaqin joylar', '/places'] };
// Operator yuzi (chizma)
function opFace() {
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M9 25v-3a15 15 0 0 1 30 0v3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><rect x="5" y="23" width="7" height="12" rx="3.5" fill="currentColor"/><rect x="36" y="23" width="7" height="12" rx="3.5" fill="currentColor"/><rect x="13" y="16" width="22" height="22" rx="9" fill="#fff"/><circle cx="20" cy="26" r="2.2" fill="#3B2597"/><circle cx="28" cy="26" r="2.2" fill="#3B2597"/><path d="M20 31.5c1.2 1.4 2.5 2 4 2s2.800-.6 4-2" fill="none" stroke="#3B2597" stroke-width="2" stroke-linecap="round"/><path d="M39.500 35c0 5-4 7.500-10 7.500" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><circle cx="28" cy="42.500" r="2.500" fill="currentColor"/></svg>`;
}

Object.assign(App, {
  // text — bosh sahifadagi oynada yozilgan savol: sahifa ochilgach o'zi yuboriladi
  openAI(text) {
    this._aiFirst = String(text || '').trim();
    closeModal();
    if (document.getElementById('aiMsgs')) return this.aiFirst();
    this.go('/ai');
  },
  // Kirish sahifasi, bosh sahifa va kirgandan keyingi sahifadagi qator: savol shu yerda yoziladi, javobi AI sahifasida
  aiLine() {
    return `<form class="op-ask" onsubmit="event.preventDefault();App.openAI(this.q.value)">
      <button type="button" class="op-face" onclick="App.openAI()" aria-label="${tt('AI operator')}">${opFace()}</button>
      <input name="q" maxlength="600" autocomplete="off" enterkeyhint="send" placeholder="${tt("AI operatordan so'rang")}" aria-label="${tt("AI operatordan so'rang")}">
      <button class="op-send" aria-label="${tt('Yuborish')}">${I.send}</button></form>`;
  },

  // ---------- SAHIFA ----------
  viewAI() {
    const who = (this.user && this.user.phone) || '';
    // Mehmon kirgach suhbati va to'ldirgani davom etadi; boshqa odam kirsa yangi suhbat
    if (this._ai && !this._ai.who && who) { this._ai.who = who; this._ai.on = false; }
    if (!this._ai || this._ai.who !== who) this._ai = { who, msgs: [], codes: {}, n: 0, on: false, blocked: 0, busy: false, asked: '', last: '' };
    if (!who && this.draft && this.draft._ownerPhone) this.draft = null; // shu telefondan avval kirgan odamning qoralamasi mehmonga ko'rinmaydi
    document.body.className = 'no-scroll';
    this.root.innerHTML = this.topbar('AI operator', who ? '/dashboard' : '/', '') + `
      <div class="chat-shell ai-shell">
        <div class="ai-note" id="aiNote" hidden></div>
        <div class="chat-messages" id="aiMsgs" role="log" aria-live="polite"></div>
        <div class="ai-chips" id="aiChips"></div>
        <form class="chat-input-bar" onsubmit="event.preventDefault();App.aiSend()">
          <input class="chat-inp" id="aiInp" maxlength="600" autocomplete="off" enterkeyhint="send" aria-label="${tt('Xabar yozing')}">
          <button class="chat-send" aria-label="${tt('Yuborish')}">${I.send}</button>
        </form>
      </div>`;
    const S = this._ai;
    const fresh = !S.msgs.length;
    if (fresh) this.aiSay(tt("Assalomu alaykum! Men AI operatorman. Savolingizga javob beraman, sug'urtani ham o'zim rasmiylashtiraman: siz rasm yuborasiz, qolganini men to'ldiraman.") + ' ' + tt("Hujjatlaringiz bizda saqlanmaydi. Polis tayyor bo'lgach, 1–2 kunda o'chiramiz."));
    S.asked = '';
    if (this._aiFirst && !this.draft) { S.ask = this.aiAsk(); S.asked = S.ask.id; this.aiPaint(); } else this.aiStep();
    this.aiState().then(() => { if (this._aiFirst) this.aiFirst(); else if (fresh) this.aiHello(); });
  },
  aiFirst() {
    const t = this._aiFirst;
    this._aiFirst = '';
    if (t) this.aiSend(t);
  },
  // Kirgan mijozga birinchi gap: kutib turgan ish bo'lsa, o'zi aytadi
  async aiHello() {
    const S = this._ai;
    if (!this.isAuthed() || this.draft) return;
    const list = await this.aiMine();
    if (!list || this._ai !== S || this.draft || S.msgs.length > 2 || S.busy) return;
    const wait = list.find(a => this.aiWaits(a));
    const old = !wait && savedPolicies(list).find(a => { const n = daysLeft(policyExpiry(a)); return n >= 0 && n < EARLY_DAYS; });
    if (wait) this.aiSay(this.aiAppText(wait), { acts: [['Arizani ochish', `App.go('/status/${wait.id}')`]] });
    else if (old) this.aiSay(`${fmtPlate(old.tex_plate)}: ${tt('polis tugashiga')} ${daysLeft(policyExpiry(old))} ${tt('kun qoldi')}. ${tt('Hujjatsiz yangilab beraman.')}`, { acts: [['Polisni yangilash', `App.aiRenew('${old.id}')`]] });
    else return;
    this.aiPaint();
  },
  async aiMine() {
    try {
      const r = await ClientAPI.myApps(this.user.phone);
      this._mine = ((r && r.items) || (Array.isArray(r) ? r : [])).slice().sort((a, b) => (+b.createdAt || 0) - (+a.createdAt || 0));
      return this._mine;
    } catch (e) { return null; }
  },
  aiRenew(id) {
    this.begin('renew', true, (this._mine || []).find(x => x.id === id));
    this._ai.asked = '';
    this.aiStep();
  },
  // Mijozdan javob yoki to'lov kutilayotgan ariza
  aiWaits(a) {
    return { price: 'Narxni tasdiqlashingiz kerak.', owner: 'Mashina egasining pasporti kerak.', benefit: "Imtiyoz bo'yicha guvohnoma rasmi kerak.", license: 'Haydovchilik guvohnomasi rasmi kerak.', tex: 'Texpasportning tiniq rasmi kerak.', check: "Ma'lumotini hujjatga qarab tekshirib bering.",
      info: "Hujjat yetishmayapti, arizani ochib ko'ring.", pay: "Polis yozildi, to'lovingiz kutilmoqda.", paid_check: "To'lovingiz tekshirilmoqda, polis shu yerga keladi." }[a.wait] || '';
  },
  aiAppText(a) {
    const name = a.tex_plate ? fmtPlate(a.tex_plate) : String(a.app_number || tt('Arizangiz')), exp = policyExpiry(a);
    const text = this.aiWaits(a) ? tt(this.aiWaits(a))
      : a.status === 'rejected' && a.cancelled_by === 'client' ? tt("arizani o'zingiz bekor qilgansiz.")
      : a.status === 'rejected' ? tt('ariza rad etilgan. Sababi ariza ichida yozilgan.')
      : DONE_STATUSES.includes(a.status) ? `${tt('polis tayyor')}${exp ? `, ${till(fmtDay(exp))}` : ''}.`
      : tt("polisingiz yozilmoqda. Tayyor bo'lsa, o'zimiz xabar beramiz.");
    return `${name}: ${text}`;
  },
  async aiState() {
    const S = this._ai;
    try {
      const r = await ClientAPI.aiStatus();
      S.on = !!r.on; S.blocked = r.blocked_until || 0;
    } catch (e) { S.on = false; }
    this.aiBar();
  },
  aiBar() {
    const S = this._ai, note = document.getElementById('aiNote'), inp = document.getElementById('aiInp');
    if (!note) return;
    const free = S.on && !(S.blocked > Date.now());
    note.hidden = free; this.aiChips();
    note.innerHTML = S.blocked > Date.now()
      ? `${tt("Mavzudan tashqari xabarlar ko'paygani uchun AI o'chirildi. Yana yoqiladi:")} <b>${fmtDay(S.blocked)}</b>. ${tt("Arizani quyidagi tugmalar bilan o'zingiz davom ettiring.")}`
      : tt("Hozir tugmalar orqali davom etamiz. Savolingiz bo'lsa, operatorga yozing.");
    inp.placeholder = free ? tt('Savol yoki javob yozing...') : tt('Raqamni shu yerga yozing...');
  },
  aiSay(text, opt) { this._ai.msgs.push({ text, ...(opt || {}) }); if (this._ai.msgs.length > 80) this._ai.msgs.shift(); },
  aiPaint() {
    const box = document.getElementById('aiMsgs');
    if (!box) return;
    const S = this._ai;
    box.innerHTML = S.msgs.map(m => `<div class="chat-bubble ${m.me ? 'mine' : 'them'}" ${m.me ? 'data-raw' : ''}>${m.img ? `<img src="${m.img}" alt="">` : ''}${esc(m.text)}</div>`
        + (m.acts ? `<div class="ai-acts">${m.acts.map(([lab, act]) => /^(tel:|https:)/.test(act) ? `<a href="${esc(act)}" ${/^tel/.test(act) ? '' : 'target="_blank" rel="noopener"'}>${tt(lab)}</a>` : `<button onclick="${act}">${tt(lab)}</button>`).join('')}</div>` : '')).join('')
      + (S.busy ? `<div class="chat-bubble them ai-dots" aria-label="${tt('Javob yozilmoqda')}"><i></i><i></i><i></i></div>` : '')
      + `<div id="aiAsk">${S.busy ? '' : (S.ask && S.ask.html) || ''}</div>`;
    this.aiChips();
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  },
  // Tayyor savollar: yozish shart emas, bosilsa javob chiqadi. Hozirgi qadamga tegishlisi birinchi turadi
  aiChips() {
    const box = document.getElementById('aiChips'), S = this._ai, a = S.ask || {}, id = String(a.id || '');
    if (!box) return;
    const list = [];
    if (/^p-/.test(id)) list.push('Rasm chiqmayapti', 'Qanday suratga olaman?');
    if (a.field === 'jshshir') list.push('JSHSHIR qayerda yozilgan?');
    if (a.field === 'policy') list.push('Polis raqami qayerda?');
    if (a.field === 'tex') list.push('Texpasport raqami qayerda?');
    if (/duration|cover|summary/.test(id)) list.push("Cheklovli va cheklovsiz farqi nima?");
    if (this.isAuthed()) list.push('Arizam qayerda?');
    list.push('Narxi qancha?', "To'lov qanday qilinadi?", 'Qanday hujjatlar kerak?', 'Qachon tayyor bo\'ladi?', 'Bu xavfsizmi?', 'Bonusni qanday olaman?', "Avariya bo'lsa nima qilaman?", 'Hujjatlarim saqlanadimi?', 'Operator kerak');
    box.hidden = !this.aiFree();
    const key = list.join('|') + getLang();
    if (box.dataset.key === key) return;
    box.dataset.key = key; this._chips = list; box.scrollLeft = 0;
    box.innerHTML = list.map((t, i) => `<button type="button" onclick="App.aiChip(${i})">${tt(t)}</button>`).join('');
  },
  aiChip(i) {
    const t = tt(this._chips[i]);
    this.aiSend(getLang() === 'uzc' ? toCyr(t) : t);
  },

  // ---------- NAVBATDAGI SAVOL ----------
  // { id, text, html, field, person } — ariza holatidan hisoblanadi, shuning uchun istalgan joydan davom etadi
  aiAsk() {
    const d = this.draft, S = this._ai;
    const btns = (list) => `<div class="ai-btns">${list.map(([lab, act, main]) => `<button class="btn ${main ? 'btn-primary' : 'btn-outline'}" onclick="${act}">${tt(lab)}</button>`).join('')}</div>`;
    const pick = (field, list, person) => btns(list.map(([lab, v]) => [lab, `App.aiPick('${field}','${v}','${person || ''}')`, true]));
    const shot = (id, title, url, handler, kind) => this.photoBox(id, title, url, handler, kind) + `<div id="${id}St" class="hint-row"></div>`;
    const type = (field, text, kind, person, more) => ({ id: field + (person || ''), field, person, text, html: (kind ? `<div class="ai-sample">${docSample(kind)}</div>` : '') + (more || '') });
    if (!d || !d.app_type) return { id: 'start', text: tt('Nima qilamiz?'), html: btns([['Eski polisni yangilash', "App.aiPick('start','renew')", true], ['Yangi polis olish', "App.aiPick('start','new')", true]]) };

    // Rasmda chiqmagan yozuv: qo'lda yoziladi yoki shu tugma bilan qayta suratga olinadi
    const again = (s) => (this.aiCanRetake(s) ? btns([['Qayta suratga olaman', `App.aiRetake(${typeof s === 'number' ? s : `'${s}'`})`]]) : '');
    // O'qilgan, lekin aniq chiqmagan yozuv: bittalab tasdiqlatiladi, xatosi shu yerga yozib yuboriladi
    const check = (s, who) => {
      const x = this.docChk(s)[0], { o } = this.docPart(s), [k, , kind] = x, alt = (o.alt || {})[k], show = (v) => this.docShow(k, kind, v), key = typeof s === 'number' ? s : `'${s}'`;
      return { id: `chk-${s}-${k}`, field: DOC_K[kind][3], person: s === 'owner' ? 'owner' : typeof s === 'number' ? String(s + 1) : undefined,
        text: `${who ? who + '. ' : ''}${alt ? `${this.docLabel(x)}. ${tt("Rasmlarda har xil chiqdi. Hujjatga qarang, qaysi biri to'g'ri?")}` : `${this.docLabel(x)}: ${show(o[k])}. ${tt("Rasmda aniq chiqmadi. To'g'rimi? Xato bo'lsa, to'g'risini yozib yuboring.")}`}`,
        yes: () => { this.docPick(s, k, 0); this.aiStep(); }, no: () => this.aiRetake(s),
        html: alt ? btns([[show(o[k]), `App.docPick(${key},'${k}',0);App.aiStep()`, true], [show(alt), `App.docPick(${key},'${k}',1);App.aiStep()`, true]])
          : btns([["To'g'ri", 'App.aiYes(true)', true], ...(this.aiCanRetake(s) ? [['Qayta suratga olaman', `App.aiRetake(${key})`]] : [])]) };
    };
    if (S.again !== undefined && typeof S.again === 'number' && !(d.drivers || [])[S.again]) S.again = undefined;
    if (S.again !== undefined) {
      const s = S.again, bad = [...this.docNeed(s), ...this.docChk(s)].map(x => x[0]), mine = btns([["O'zim yozaman", 'App._ai.again=undefined;App.aiStep()']]);
      const who = typeof s === 'number' ? `${s + 1}-${tt('haydovchi')}` : tt('Mashina egasi'), k = typeof s === 'number' ? s : "'owner'";
      const [id, text, html] = s === 'old' ? ['old', tt("Eski polisning birinchi betini yaqinroqdan suratga oling."), shot('oldShot', 'Eski polis rasmi', '', 'App.onOldPolicy(event)', 'policy')]
        : s === 'tex' ? (bad[0] === 'seria' ? ['texB', tt('Texpasportning orqa tomonini yaqinroqdan suratga oling.'), shot('texB', 'Texpasport, orqa tomoni', '', "App.onTexPhoto('back',event)", 'texback')]
          : ['texA', tt('Texpasportning old tomonini yaqinroqdan suratga oling.'), shot('texA', 'Texpasport, old tomoni', '', "App.onTexPhoto('front',event)", 'tex')])
        : bad[0] === 'jshshir' ? ['back' + s, `${who}: ${tt('JSHSHIR yozilgan tomonini yaqinroqdan suratga oling.')}`, shot(`p${s}B`, 'ID karta, orqa tomoni', '', `App.onPersonPhoto(${k},'back',event)`, 'idback')]
          : ['front' + s, `${who}: ${tt('pasport yoki ID kartasining rasmli tomonini yaqinroqdan suratga oling.')}`, shot(`p${s}A`, 'Rasmli tomoni', '', `App.onPersonPhoto(${k},'front',event)`, 'passport')];
      return { id: 'p-again-' + id, text, html: html + mine };
    }
    const renew = this.isRenew();
    if (this._prefillOffer && !d._prefilled && !d.texPhotoData && !renew) {
      return { id: 'prefill', yes: () => { this.applyPrefill(); this.aiStep(); }, no: () => { this._prefillOffer = null; this.aiStep(); },
        text: `${tt('Yana shu mashina uchunmi?')} ${fmtPlate(this._prefillOffer.tex_plate)}`,
        html: btns([['Ha', 'App.aiYes(true)', true], ["Yo'q", 'App.aiYes(false)']]) };
    }
    if (renew && this._saved && !d.renewOf && !d.oldPolicyData) {
      return { id: 'saved', text: tt('Polisingiz bizda bor. Qaysi mashinani yangilaymiz? Hujjat kerak emas.'),
        html: btns([...this._saved.map((a, i) => [fmtPlate(a.tex_plate), `App.pickSaved(${i});App.aiStep()`, true]), ['Boshqa mashina', 'App._saved=null;App.aiStep()']]) };
    }
    const closed = () => ({ id: 'closed', text: tt("Toshkent shahri va viloyati avtomobillariga hozircha xizmat ko'rsatmaymiz"), html: btns([['Boshqa mashina', 'App.aiRestart()', true]]) });
    if (renew) {
      const op = d.oldPolicy || {};
      if (!d.oldPolicyData && !d.renewOf) return { id: 'p-old', text: tt("Eski polisning birinchi betini yaqinroqdan suratga oling."), html: shot('oldShot', 'Eski polis rasmi', '', 'App.onOldPolicy(event)', 'policy') };
      if (!parsePolicyInput(op.num)) return type('policy', tt("Polis raqamini yozib yuboring. U QR-kod tagida bo'ladi, masalan: EMIL 1234567"), 'policy', undefined, again('old'));
      if (!parsePlateInput(op.plate)) return type('plate', tt('Mashina raqamini yozing, masalan: 40A123BC'), '', undefined, again('old'));
      if (this.docChk('old').length) return check('old');
      if (this.regionClosed()) return closed();
      if (this.tooEarly()) return { id: 'early', text: `${tt('Polisingiz hali amal qiladi')}. ${tt('Tugash sanasi')}: ${fmtDay(op.end)}. ${tt('Tugashiga 30 kundan kam qolganda yangilaymiz.')}`,
        html: btns([['Boshqa polis', 'App.aiRestart()', true], ["Sana noto'g'ri, qayta suratga olaman", 'delete App.draft.oldPolicyData;delete App.draft.renewOf;App.draft.oldPolicy={};App.aiStep()']]) };
    } else {
      const t = d.tex || {};
      if (!d.texPhotoData && !d._prefilled) return { id: 'p-texA', text: tt('Texpasportning old tomonini suratga oling.'), html: shot('texA', 'Texpasport, old tomoni', '', "App.onTexPhoto('front',event)", 'tex') };
      if (parsePlateInput(t.plate) && this.regionClosed()) return closed();
      if ((!texOk(t.seria, parsePlateInput(t.plate)) || !parsePlateInput(t.plate)) && !d.texBackPhotoData && !d._prefilled) return { id: 'p-texB', text: tt('Endi orqa tomonini suratga oling.'), html: shot('texB', 'Texpasport, orqa tomoni', '', "App.onTexPhoto('back',event)", 'texback') };
      if (!parsePlateInput(t.plate)) return type('plate', tt('Mashina raqamini yozing, masalan: 40A123BC'), '', undefined, again('tex'));
      if (this.regionClosed()) return closed();
      if (!texOk(t.seria, parsePlateInput(t.plate))) return type('tex', tt('Texpasport raqamini yozing: 3 ta harf va raqamlar, masalan: AAF1234567'), 'texback', undefined, again('tex'));
      if (this.docChk('tex').length) return check('tex');
    }
    if (!d.vehicle) return { id: 'vehicle', text: tt('Mashinangiz qaysi turda?'), html: pick('vehicle', VEH_PICK.filter(v => vehicleFits(vehSplit(v.id).vehicle, parsePlateInput(this.plate()))).map(v => [(VEHICLES.find(x => x.id === v.id && v.id === 'avtobus') || {}).name || v.short, v.id])) };
    if (!renew && d.vehicle === 'boshqa' && d.org === undefined && !d._prefilled) return { id: 'org', text: tt('Kimning nomida?'), html: btns([['Odam nomida', 'App.draft.org=false;App.aiStep()', true], ['Tashkilot nomida', 'App.draft.org=true;App.aiStep()', true]]) };
    if (!d.duration) {
      const p = (c) => fmtSom(getPrice(d.vehicle, d.region, '1 yil ' + c));
      return { id: 'coverage', text: `${tt('Mashinani kim haydaydi?')} ${tt('Polisga yozilgan odamlar haydasa, 1 yilga')} ${p('cheklovli')}. ${tt('Istalgan odam haydasa')}, ${p('cheklovsiz')}.`,
        html: pick('coverage', [['Aniq haydovchilar', 'cheklovli'], ['Istalgan odam', 'cheklovsiz']]) };
    }
    const person = (key, who) => {
      const p = key === 'owner' ? (d.owner || {}) : d.drivers[key], own = key === 'owner', k = own ? "'owner'" : key;
      const sOk = PASSPORT_RE.test(cleanCode(p.seria)), jOk = key === 'owner' ? JSHSHIR_RE.test(cleanCode(p.jshshir)) : JSHSHIR_RE.test(cleanCode(p.jshshir)) || birthOk(p.birth);
      const front = own ? p.photo : p._frontData, back = own ? p.photoBack : p._backData, n = own ? 'owner' : String(key + 1);
      if (own && d._ownSkip && this.ownerNoPass()) return null;
      if (!(sOk && jOk)) {
        const att = d.attOk || this.isUnlimited() ? '' : btns([['Ishonchnoma bor', 'App.draft._attAsk=true;App.aiStep()']]);
        if (!front && own && this.ownerNoPass()) return { id: 'p-ownpass', person: n, text: `${who}: ${tt("pasporti bo'lsa, rasmli tomonini suratga oling.")}`,
          html: shot('pownerA', 'Rasmli tomoni', '', "App.onPersonPhoto('owner','front',event)", 'passport') + btns([["Pasporti yo'q, davom etish", 'App.draft._ownSkip=true;App.aiStep()']]) };
        if (!front) return { id: 'p-front' + n, person: n, text: `${who}: ${tt('pasport yoki ID kartasining rasmli tomonini suratga oling.')}`, html: shot(`p${key}A`, 'Rasmli tomoni', '', `App.onPersonPhoto(${k},'front',event)`, 'passport') + att };
        if (own && !jOk && !back && !p._noBack) return { id: 'p-back' + n, person: n, text: `${who}: ${tt("JSHSHIR o'qilmadi. ID karta bo'lsa, orqa tomonini suratga oling.")}`,
          html: shot(`p${key}B`, 'ID karta, orqa tomoni', '', `App.onPersonPhoto(${k},'back',event)`, 'idback') + btns([["Raqamni o'zim yozaman", `App.person(${k})._noBack=true;App.aiStep()`]]) };
        if (!sOk) return type('passport', `${who}: ${tt('pasport raqamini yozing, masalan: AA1234567')}`, 'passport', n, again(key));
        if (!own) return type('birth', `${who}: ${tt("tug'ilgan sanasini yozing, masalan: 25.03.1990")}`, '', n, again(key));
        return type('jshshir', `${who}: ${tt('JSHSHIR raqamini yozing (14 ta raqam)')}`, 'idback', n, again(key));
      }
      if (this.docChk(key).length) return check(key, who);
      if (this.needLicense() && (!own || this.ownerDrives()) && !String(p.license || '').trim()) return type('license', `${who}: ${tt('haydovchilik guvohnomasi raqamini yozing, masalan: AF1234567')}`, '', n);
      return null;
    };
    if (d._attAsk && !d.attOk && !this.isUnlimited()) return { id: 'p-att', text: tt("Ishonchnomani to'liq suratga oling. Egasi va haydovchilarni undan o'zim yozaman."),
      html: shot('att', "Ishonchnomaning to'liq rasmi", '', 'App.onAttorney(event)', 'attorney') + btns([['Pasport bilan davom etaman', 'App.draft._attAsk=false;App.aiStep()']]) };
    if (!renew && this.isCompany()) {
      if (!/^\d{9}$/.test(cleanCode((d.tex || {}).stir))) return type('stir', tt(d.vehicle === 'boshqa' ? 'Tashkilot STIR raqamini yozing (9 ta raqam)' : 'Tashkilot mashinasi ekan. STIR raqamini yozing (9 ta raqam)'));
    } else if (!renew) {
      const q = person('owner', tt('Mashina egasi'));
      if (q) return q;
    }
    if (!this.isUnlimited() && (!renew || this.newDrivers())) {
      if (!renew && !this.isCompany() && !d._odAsked && !d._prefilled) return { id: 'owner_drives', text: tt("Mashina egasi o'zi ham haydaydimi?"), yes: () => this.aiPick('owner_drives', 'ha'), no: () => this.aiPick('owner_drives', 'yoq'), html: btns([['Ha', 'App.aiYes(true)', true], ["Yo'q", 'App.aiYes(false)', true]]) };
      d.drivers = d.drivers || [];
      if (!this.allDrivers().length) d.drivers.push({});
      for (let i = 0; i < d.drivers.length; i++) { const q = person(i, `${i + 1}-${tt('haydovchi')}`); if (q) return q; }
      if (!d._drvDone && this.allDrivers().length < 5) return { id: 'more' + this.allDrivers().length, text: tt("Yana kimdir haydaydimi?"), yes: () => { this.aiDo({ type: 'add_driver' }); this.aiStep(); }, no: () => { this.draft._drvDone = true; this.aiStep(); },
        html: btns([["Ha, qo'shaman", 'App.aiYes(true)', true], ["Yo'q, shu yetarli", 'App.aiYes(false)', true]]) };
    }
    return this.aiSummary();
  },
  aiSummary() {
    const d = this.draft, renew = this.isRenew(), row = (a, b) => `<div class="kv2"><span>${tt(a)}</span><b>${b}</b></div>`;
    d.price = getPrice(d.vehicle, d.region, d.duration);
    if (d.forSelf === undefined) d.forSelf = true;
    const raw = (v) => `<span data-raw>${esc(v)}</span>`;
    const who = this.isUnlimited() ? tt('Istalgan odam') : renew && !this.newDrivers() ? tt('Eski polisdagidek')
      : this.allDrivers().map(p => raw(cleanCode(p.seria))).join('<br>');
    return { id: 'summary', text: tt("Hammasi tayyor. Tekshirib ko'ring, to'g'ri bo'lsa yuboring."), html: `
      <div class="ai-sum">
        ${plateTag(this.plate())}
        ${row('Hudud', esc(tt(d.region)))}
        ${renew ? row('Eski polis', raw((d.oldPolicy || {}).num || '')) : row('Texpasport', raw(cleanCode((d.tex || {}).seria)))}
        ${renew ? '' : this.seriaInfo()}
        ${renew ? '' : this.isCompany() ? row('STIR', raw((d.tex || {}).stir)) : row('Egasi', raw(cleanCode((d.owner || {}).seria) || cleanCode((d.owner || {}).jshshir)))}
        ${row('Mashina turi', tt(vehShort(d.vehicle, d.sub)))}
        ${row('Muddat', tt(d.duration.replace(/ \S+$/, '')))}
        ${row('Kim haydaydi?', who)}
        ${row("To'lov", fmtSom(d.price))}
        <p>${tt("Hozir to'lamaysiz. Polis yozilgach to'lov tugmalari chiqadi")}</p>
        ${payBrands()}
        ${this.isAuthed() ? '' : `<p>${tt("Yuborish uchun Telegram orqali bitta tugma bilan kirasiz. To'ldirganlaringiz saqlanib turadi.")}</p>`}
        <button class="btn btn-primary btn-block btn-lg" id="submitBtn" onclick="App.aiSubmit()">${tt(this.isAuthed() ? 'Arizani yuborish' : 'Kirish va yuborish')}</button>
        ${this.isAuthed() ? `<button class="flow-alt" onclick="App.go('/new/confirm')">${I.edit} ${tt("O'zim o'zgartiraman")}</button>` : ''}
      </div>` };
  },
  // Savol o'zgargan bo'lsa yozadi, keyin oynani yangilaydi
  aiStep() {
    const S = this._ai;
    if (!document.getElementById('aiMsgs')) return;
    if (this.draft) this.saveDraft();
    S.ask = this.aiAsk();
    if (S.asked !== S.ask.id) { S.asked = S.ask.id; this.aiSay(S.ask.text); }
    this.aiPaint();
  },
  aiSubmit() {
    if (this._ai.busy) return;
    const bad = this.flowSteps().map(s => this.stepProblem(s)).find(Boolean);
    if (bad) return toast(bad, 'err');
    if (!this.isAuthed()) return this.aiLogin();
    this.submitApplication().then(() => { if (!this.draft) this._ai = null; });
  },

  aiLogin() {
    try { sessionStorage.setItem('oson_intent', 'ai'); } catch (e) {}
    this.go('/login');
  },

  // ---------- TUGMALAR ----------
  aiYes(yes) {
    const a = this._ai.ask;
    if (!a || !a.yes) return;
    this.aiSay(yes ? tt('Ha') : tt("Yo'q"), { me: true });
    (yes ? a.yes : a.no)();
  },
  aiPick(field, value, person) {
    const e = field === 'start' ? this.aiDo({ type: 'start', value }) : this.aiDo({ type: 'set', field, value, person });
    if (e) this.aiSay(e);
    this.aiStep();
  },
  aiRestart() {
    this.clearDraft();
    this._prefillOffer = null;
    this._ai.asked = ''; this._ai.again = undefined;
    this.aiStep();
  },
  // Xira chiqqan rasm qaytadan so'raladi. O'qilgan yozuvlari turadi: yangi rasmdan faqat chiqmagani to'ladi yoki solishtiriladi
  aiCanRetake(s) {
    const d = this.draft || {}, p = s === 'owner' ? d.owner || {} : typeof s === 'number' ? (d.drivers || [])[s] || {} : {};
    return !!(s === 'old' ? d.oldPolicyData : s === 'tex' ? d.texPhotoData || d.texBackPhotoData : s === 'owner' ? p.photo || p.photoBack : p._frontData);
  },
  aiRetake(s = 'old') {
    const d = this.draft;
    if (!d) return;
    this._ai.asked = '';
    this._ai.again = s;
    this.aiStep();
  },
  // Rasm o'qib bo'lingach takePhoto shu yerga xabar beradi
  aiPhotoDone(box, ok, dataUrl) {
    if (!document.getElementById('aiMsgs')) return;
    this.aiSay('', { me: true, img: dataUrl });
    const plate = parsePlateInput(this.plate());
    this._ai.again = undefined;
    if (ok && ok.ask) { /* savolning o'zida raqamlar ko'rinadi */ }
    else if (ok && ok.short) this.aiSay(ok.short);
    else if (box === 'oldShot' && ok === true) this.aiSay(`${tt("Rahmat, o'qidim")}: ${this.draft.oldPolicy.num}, ${fmtPlate(plate)}.`);
    else if (box === 'oldShot') { if (!parsePolicyInput(this.draft.oldPolicy.num) || !plate) this.aiSay(tt('Rasm xira chiqdi.')); }
    else if (box.startsWith('tex') && plate) this.aiSay(`${tt("Rahmat, o'qidim")}: ${fmtPlate(plate)}.`);
    else if (ok && ok.bad) this.aiSay(tt(ok.bad) + '.');
    else if (box === 'att') this.aiSay(`${tt(ok)}.`);
    else this.aiSay(ok ? tt("Rahmat, o'qidim.") : tt("Rasm to'liq o'qilmadi."));
    this.aiStep();
  },

  // ---------- AMALLAR (tugma ham, AI ham shu yerdan o'tadi) ----------
  // '' — bajarildi, matn — nima xato
  aiDo(a) {
    let d = this.draft;
    if (a.type === 'start') {
      const type = a.value === 'new' ? 'new' : a.value === 'renew' ? 'renew' : '';
      if (!type) return '';
      if (d && d.app_type === type && (this.plate() || d.oldPolicyData || d.texPhotoData)) return ''; // to'ldirilganini o'chirmaymiz
      this.begin(type, true);
      return '';
    }
    if (a.type === 'restart') { this.clearDraft(); this._prefillOffer = null; this._ai.asked = ''; return ''; }
    if (a.type === 'open_form') { setTimeout(() => this.go(this.draft ? '/new/confirm' : this.isAuthed() ? '/dashboard' : '/'), 1500); return ''; }
    if (a.type === 'show_summary') { if (d) { d._drvDone = true; this._ai.asked = ''; } return ''; }
    if (!d) return a.type === 'set' ? tt('Avval tanlang: eski polisni yangilaymizmi yoki yangi polis olamizmi?') : '';
    if (a.type === 'change_drivers') { if (this.isRenew()) { d.changeDrivers = true; d._drvDone = false; } return ''; }
    if (a.type === 'add_driver') {
      if (this.isUnlimited()) return tt("Cheklovsiz polisga haydovchi yozilmaydi, mashinani istalgan odam hayday oladi.");
      if (this.allDrivers().length >= 5) return tt("Haydovchilar 5 tadan ko'p bo'lmasin");
      if (this.isRenew()) d.changeDrivers = true;
      d.drivers = d.drivers || [];
      const last = d.drivers[d.drivers.length - 1];
      if (!last || last.seria || last.jshshir || last._frontData) d.drivers.push({});
      d._drvDone = false;
      return '';
    }
    if (a.type === 'remove_driver') {
      const i = +a.person - 1;
      if (!d.drivers || !d.drivers[i]) return '';
      d.drivers.splice(i, 1);
      return '';
    }
    if (a.type !== 'set') return '';
    const v = String(a.value || '').trim(), code = this._ai.codes[v] || (/^\[/.test(v) ? '' : v), setTex = (k, x) => { d.tex = d.tex || {}; d.tex[k] = x; };
    switch (a.field) {
      case 'policy': {
        const x = parsePolicyInput(code);
        if (!this.isRenew()) return '';
        if (!x) return tt("Polis seriyasi va raqamini to'g'ri kiriting, masalan EMIL 1234567");
        d.oldPolicy = d.oldPolicy || {}; d.oldPolicy.num = `${x.seria} ${x.number}`; delete d.oldPolicy.end; delete d.renewOf;
        this.docTyped('old', 'num');
        return '';
      }
      case 'plate': {
        const x = parsePlateInput(code);
        if (!x) return tt("Davlat raqamini to'g'ri kiriting, masalan 40A123BC");
        if (this.isRenew()) { d.oldPolicy = d.oldPolicy || {}; d.oldPolicy.plate = x; delete d.renewOf; this.docTyped('old', 'plate'); } else { setTex('plate', x); this.docTyped('tex', 'plate'); }
        this.applyPlate(x);
        return '';
      }
      case 'tex': {
        if (this.isRenew()) return '';
        const x = cleanCode(code);
        if (!texOk(x, parsePlateInput(this.plate()))) return tt("Texpasport seriyasi va raqamini to'g'ri kiriting, masalan AAF1234567");
        setTex('seria', x); this.docTyped('tex', 'seria'); return '';
      }
      case 'stir': {
        const x = cleanCode(code);
        if (!/^\d{9}$/.test(x)) return tt("Tashkilot STIR raqamini kiriting (9 ta raqam)");
        setTex('stir', x); return '';
      }
      case 'passport': case 'jshshir': case 'birth': case 'license': {
        const who = a.person && a.person !== 'none' ? a.person : (this._ai.ask && this._ai.ask.person) || (this.isRenew() ? '1' : 'owner');
        let p;
        if (who === 'owner') { if (this.isRenew()) return ''; p = this.person('owner'); }
        else {
          d.drivers = d.drivers || [];
          if (+who - 1 > d.drivers.length || +who > 5) return '';
          if (this.isRenew() && !this.newDrivers()) d.changeDrivers = true;
          p = d.drivers[+who - 1] = d.drivers[+who - 1] || {};
        }
        const x = cleanCode(code);
        if (a.field === 'passport') { if (!PASSPORT_RE.test(x)) return tt("Pasport raqami 2 ta harf va 7 ta raqam bo'ladi, masalan AA1234567"); p.seria = x; }
        else if (a.field === 'birth') { const y = fmtBirth(code); if (!birthOk(y)) return tt("Tug'ilgan sanani to'g'ri kiriting, masalan 25.03.1990"); p.birth = y; }
        else if (a.field === 'jshshir') { if (!JSHSHIR_RE.test(x)) return tt("JSHSHIR 14 ta raqam bo'lishi kerak"); p.jshshir = x; }
        else { if (!/^[A-Z]{2}\d{6,8}$/.test(x)) return tt("Guvohnoma raqamini to'g'ri kiriting, masalan AF1234567"); p.license = x; }
        this.docTyped(who === 'owner' ? 'owner' : +who - 1, { passport: 'seria' }[a.field] || a.field);
        return '';
      }
      case 'vehicle': if (PRICES[vehSplit(v).vehicle]) { const o = vehSplit(v); if (!vehicleFits(o.vehicle, parsePlateInput(this.plate()))) return tt('Mashina turi raqamiga mos emas'); Object.assign(d, o); d._vehicleByHand = true; } return '';
      case 'coverage': case 'term': {
        const [term, cov] = d.duration ? d.duration.match(/^(.*) (\S+)$/).slice(1) : [d._term || '1 yil', ''];
        if (a.field === 'term') { if (['1 yil', '6 oy', '20 kun'].includes(v)) { d._term = v; if (cov) d.duration = `${v} ${cov}`; } }
        else if (['cheklovli', 'cheklovsiz'].includes(v)) d.duration = `${term} ${v}`;
        this._ai.asked = this._ai.asked === 'summary' ? '' : this._ai.asked;
        return '';
      }
      case 'owner_drives':
        d.ownerDrives = v === 'ha'; d._odAsked = true;
        if (d.ownerDrives) d.drivers = (d.drivers || []).filter(x => x.seria || x.jshshir || x._frontData);
        return '';
    }
    return '';
  },

  // ---------- KO'RSATIB BERADIGAN AMALLAR ----------
  // Javob ostidagi tugmalar: ariza holati, polis, to'lov, bonus, jonli operator
  tgLink() { return (this.appSettings && this.appSettings.contact_admin_tg_url) || BOT_LINK; },
  async aiShow(a, r) {
    const login = (why) => this.aiSay(tt(why), { acts: [['Telegram orqali kirish', 'App.aiLogin()']] });
    const people = [["Qo'ng'iroq qilish", 'tel:+998907772477'], ['Telegramda yozish', this.tgLink()]];
    if (a.type === 'human') {
      this.aiSay(tt('Operator: +998 90 777 24 77'), { acts: this.isAuthed() ? [...people, ['Savolimni yozib qoldiraman', 'App.aiToHuman()']] : people });
    } else if (a.type === 'offer_human') {
      this._ai.msgs[this._ai.msgs.length - 1].acts = this.isAuthed() && r.qid ? [['Operatorga yuborish', `App.aiHuman('${esc(r.qid)}')`]] : people;
    } else if (AI_PAGES[a.type]) {
      const [lab, to] = AI_PAGES[a.type], last = this._ai.msgs[this._ai.msgs.length - 1];
      if (last && !last.me) last.acts = [...(last.acts || []), [lab, `App.go('${to}')`]];
    } else if (a.type === 'login') {
      if (!this.isAuthed()) login('Kirish tugmasi shu yerda:');
    } else if (!this.isAuthed()) {
      login(a.type === 'bonus' || a.type === 'payout' ? "Bonusingizni ko'rish uchun kiring." : "Arizangizni ko'rish uchun kiring.");
    } else if (a.type === 'bonus' || a.type === 'payout') {
      const ub = await ClientAPI.refUser(this.user.phone).catch(() => null);
      this.aiSay(ub ? `${tt('Bonus balansingiz')}: ${fmtSom(ub.balance)}` : tt("Balansingiz bonus bo'limida."), { acts: [["Bonus bo'limi", "App.go('/bonus')"]] });
    } else {
      const list = await this.aiMine();
      if (!list) return this.aiSay(tt("Hozir ko'ra olmadim, birozdan keyin so'rang."));
      const ready = list.filter(x => ['policy_ready', 'completed'].includes(x.status));
      const show = a.type === 'policies' ? ready : a.type === 'pay' ? list.filter(x => x.wait === 'pay') : list.filter(x => !DONE_STATUSES.includes(x.status)).concat(list.filter(x => DONE_STATUSES.includes(x.status)).slice(0, 1));
      if (!show.length) { if (a.type !== 'pay') this.aiSay(tt(a.type === 'policies' ? "Sizda hali tayyor polis yo'q." : "Sizda hali ariza yo'q.")); return; }
      show.slice(0, 3).forEach(x => this.aiSay(this.aiAppText(x), { acts: [[a.type === 'policies' ? 'Polisni ochish' : 'Arizani ochish', `App.go('/status/${esc(x.id)}')`]] }));
    }
  },
  aiToHuman() {
    this._ai.toHuman = true;
    this.aiSay(tt("Savolingizni bitta xabarda yozing, operatorga yetkazaman. Javobi shu ilovaga va Telegramga keladi."));
    this.aiPaint();
    const inp = document.getElementById('aiInp');
    if (inp) inp.focus();
  },
  async aiHuman(qid, text) {
    const S = this._ai;
    if (S.busy) return;
    S.busy = true; this.aiPaint();
    let ok = false, msg = '';
    try { await ClientAPI.aiHuman({ qid: qid || '', text: text || '' }); ok = true; } catch (e) { msg = e.message; }
    S.busy = false;
    if (ok) S.msgs.forEach(m => { if (m.acts && m.acts.some(([, x]) => x === `App.aiHuman('${qid}')`)) delete m.acts; });
    this.aiSay(ok ? tt("Operatorga yubordim. Javobi shu ilovaga va Telegramga keladi.") : tt(msg));
    this.aiPaint();
  },

  // ---------- YOZISHMA ----------
  aiMask(text) {
    const S = this._ai, found = [];
    let out = String(text);
    AI_CODES.forEach(([kind, re]) => {
      out = out.replace(re, (m) => {
        const tag = `[${kind}_${++S.n}]`;
        S.codes[tag] = m.trim();
        found.push({ kind, tag });
        return tag;
      });
    });
    return { text: out, found };
  },
  // Operator gapidagi raqamlar (misollar ham) belgisiz yopiladi — AI ularni mijozniki deb olmasin
  aiHide(text) { return AI_CODES.reduce((s, [, re]) => s.replace(re, '…'), String(text || '')); },
  async aiSend(ready) {
    const S = this._ai, inp = document.getElementById('aiInp'), text = (ready || inp.value).trim();
    if (!text || S.busy) return;
    if (this._reading > 0) return toast(tt("Rasm o'qilyapti, bir soniya kuting"), 'err');
    if (!ready) inp.value = '';
    const m = this.aiMask(text);
    const history = S.msgs.slice(-10).filter(x => x.text).map(x => ({ me: !!x.me, text: x.me ? x.masked || this.aiHide(x.text) : this.aiHide(x.text) }));
    this.aiSay(text, { me: true, masked: m.text });
    if (S.toHuman && !ready) { S.toHuman = false; return this.aiHuman('', text); }
    const ask = S.ask || {};
    const rest = m.text.replace(/\[[A-Z]+_\d+\]/g, '').replace(/[\s.,;:№#-]/g, '');

    // 1) So'ralgan raqamning o'zi yozilgan — AI shart emas
    if (ask.field && rest.length < 12) {
      const want = AI_FIELD_KIND[ask.field], hit = ask.field === 'license' ? m.found.find(f => f.kind === 'PASPORT' || f.kind === 'HUJJAT') : m.found.find(f => f.kind === want);
      if (hit || (m.found.length && !this.aiFree())) {
        let err = '';
        if (hit) err = this.aiDo({ type: 'set', field: ask.field, value: hit.tag, person: ask.person });
        else err = `${tt("Raqam to'liq emas yoki xato yozildi.")} ${ask.text}`;
        // Pasport va JSHSHIR (yoki tug'ilgan sana) birga yozilgan bo'lsa — hammasini olamiz
        if (['passport', 'jshshir', 'birth'].includes(ask.field)) for (const other of ['passport', 'jshshir', ...(ask.person === 'owner' ? [] : ['birth'])]) {
          const second = other !== ask.field && m.found.find(f => f.kind === AI_FIELD_KIND[other]);
          if (second && !this.aiDo({ type: 'set', field: other, value: second.tag, person: ask.person }) && !hit) err = '';
        }
        if (err) this.aiSay(err);
        return this.aiStep();
      }
    }
    // 2) Ha / yo'q
    const w = text.toLowerCase().replace(/[^a-zа-яёўқғҳ]/g, '');
    if (ask.yes && /^(ha|xa|haa|ҳа|ха|да|da|yoq|йўқ|йук|йоқ|нет|net)$/.test(w)) {
      S.msgs.pop();
      return this.aiYes(/^(ha|xa|haa|ҳа|ха|да|da)$/.test(w));
    }
    // 3) AI
    if (!this.aiFree()) {
      this.aiSay(tt("Buni hozir tushuna olmadim. Pastdagi tugmadan foydalaning yoki operatorga yozing."), { acts: [["Qo'ng'iroq qilish", 'tel:+998907772477'], ['Telegramda yozish', this.tgLink()]] });
      return this.aiPaint();
    }
    S.busy = true; this.aiPaint();
    const draft = this.draft;
    let r = null, fail = '';
    try { r = await ClientAPI.aiChat({ text: m.text, history, state: this.aiInfo() }); }
    catch (e) {
      const c = (e.data && e.data.code) || '';
      if (c === 'blocked') S.blocked = e.data.blocked_until;
      else if (c === 'off') S.on = false;
      fail = c === 'limit' ? e.message : c === 'blocked' ? '' : tt("Hozir javob bera olmadim. Pastdagi tugma bilan davom etamiz.");
    }
    if (this._ai !== S) return;
    if (r) {
      if (r.id) S.last = r.id;
      const cyr = r.lang === 'uz_cyr', say = (t) => this.aiSay(cyr ? toCyr(t) : t);
      if (r.reply) say(r.reply);
      if (r.topic === 'offtopic') {
        if (r.blocked_until) S.blocked = r.blocked_until;
        else say(r.left === 1 ? tt("Ogohlantirish: yana bir marta mavzudan chiqsangiz, AI operator 3 kunga o'chadi.") : tt("Iltimos, faqat sug'urta bo'yicha yozing."));
      } else if (this.draft === draft) {
        const errs = [...new Set((r.actions || []).map(a => this.aiDo(a)).filter(Boolean))];
        errs.forEach(say);
        for (const a of (r.actions || []).filter(x => AI_SHOW.includes(x.type))) await this.aiShow(a, r);
      }
    } else if (fail) this.aiSay(fail);
    S.busy = false;
    if (this._ai !== S) return;
    this.aiBar();
    this.aiStep();
  },
  aiFree() { const S = this._ai; return S.on && !(S.blocked > Date.now()); },
  // AI'ga ketadigan holat: shaxsiy raqamlarsiz, faqat "bor / yo'q"
  aiInfo() {
    const d = this.draft, a = this._ai.ask || {};
    const last = this._ai.last || '';
    if (!d || !d.app_type) return { last, asking: a.text || '', price: `yengil, 1 yil cheklovli — ${getPrice('yengil', "Farg'ona", '1 yil cheklovli')} so'm`, other_price: `1 yil cheklovsiz — ${getPrice('yengil', "Farg'ona", '1 yil cheklovsiz')} so'm` };
    const renew = this.isRenew(), t = d.tex || {}, op = d.oldPolicy || {}, has = [];
    const add = (c, n) => { if (c) has.push(n); };
    add(d.oldPolicyData, 'eski polis rasmi'); add(renew && parsePolicyInput(op.num), 'eski polis raqami'); add(parsePlateInput(this.plate()), 'mashina raqami');
    add(d.texPhotoData, 'texpasport rasmi'); add(texOk(t.seria, parsePlateInput(t.plate)), 'texpasport raqami');
    const pers = (p, n) => { p = p || {}; add(PASSPORT_RE.test(cleanCode(p.seria)), n + ' pasporti'); add(JSHSHIR_RE.test(cleanCode(p.jshshir)), n + ' JSHSHIRi'); };
    if (!renew) pers(d.owner, 'egasi');
    (d.drivers || []).forEach((p, i) => pers(p, `${i + 1}-haydovchi`));
    const alt = d.duration && (/cheklovsiz/.test(d.duration) ? d.duration.replace('cheklovsiz', 'cheklovli') : d.duration.replace('cheklovli', 'cheklovsiz'));
    const veh = d.vehicle || 'yengil';
    return {
      last, type: renew ? 'eski polisni yangilash' : 'yangi polis', asking: this.aiHide(a.text), filled: has.join(', '), region: d.region || '', vehicle: d.vehicle || 'aniqlanmagan',
      duration: d.duration || 'tanlanmagan', price: `${getPrice(veh, d.region, d.duration || '1 yil cheklovli')} so'm (${d.duration || '1 yil cheklovli'})`,
      other_price: `${getPrice(veh, d.region, alt || '1 yil cheklovsiz')} so'm (${alt || '1 yil cheklovsiz'})`,
      drivers: this.isUnlimited() ? 'kerak emas' : renew && !this.newDrivers() ? 'eski polisdagidek' : String(this.allDrivers().length),
      owner_drives: d.ownerDrives === undefined ? '' : d.ownerDrives ? 'ha' : 'yoq',
    };
  },
});

/* ---------- NAMUNALAR (chizma, haqiqiy hujjat emas) ----------
   Sariq ramka — kerakli raqam turgan joy. */
function docSample(kind) {
  const L = (x, y, w, o) => `<rect x="${x}" y="${y}" width="${w}" height="4" rx="2" fill="#0F6E56" opacity="${o || .22}"/>`;
  const card = `<rect x="3" y="3" width="154" height="98" rx="9" fill="#fff" stroke="#7BC6AF" stroke-width="2"/>`;
  const mark = (x, y, w, h, t, s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#FFF3C4" stroke="#E0A106" stroke-width="2.5"/><text x="${x + w / 2}" y="${y + h / 2 + (s || 10) * .36}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="${s || 10}" fill="#0E1A16">${t}</text>`;
  const face = (x, y) => `<rect x="${x}" y="${y}" width="36" height="44" rx="4" fill="#E1F5EE"/><circle cx="${x + 18}" cy="${y + 17}" r="8" fill="#7BC6AF"/><path d="M${x + 5} ${y + 44}c0-9 6-15 13-15s13 6 13 15z" fill="#7BC6AF"/>`;
  const qr = (x, y) => `<rect x="${x}" y="${y}" width="34" height="34" rx="3" fill="#0E1A16"/><path d="M${x + 4} ${y + 4}h9v9h-9zM${x + 21} ${y + 4}h9v9h-9zM${x + 4} ${y + 21}h9v9h-9zM${x + 17} ${y + 17}h5v5h-5zM${x + 25} ${y + 25}h5v5h-5z" fill="#fff"/>`;
  const body = {
    policy: `<rect x="3" y="3" width="154" height="98" rx="5" fill="#fff" stroke="#7BC6AF" stroke-width="2"/>${L(14, 14, 62, .5)}${L(14, 25, 48)}${L(14, 46, 56)}${L(14, 57, 62)}${L(14, 79, 118)}${L(14, 90, 96)}${qr(107, 11)}${mark(86, 50, 66, 17, 'EMIL 1234567', 8.5)}`,
    tex: `${card}${L(48, 13, 64, .5)}${mark(16, 27, 84, 20, '40 A 123 BC', 11)}${L(16, 58, 100)}${L(16, 70, 82)}${L(16, 82, 110)}`,
    texnum: `${card}${L(16, 14, 104)}${L(16, 26, 62, .5)}${mark(16, 34, 128, 18, 'ABC12345678901234', 10.5)}${L(16, 59, 70, .5)}${mark(16, 67, 88, 18, 'ABCD123456', 10.5)}${L(16, 91, 96)}`,
    texname: `${card}${L(48, 13, 64, .5)}${L(16, 26, 92)}${mark(16, 36, 78, 18, 'COBALT', 11)}${L(16, 61, 110)}${mark(16, 71, 84, 18, '15.03.2020', 10.5)}${L(16, 95, 60)}`,
    texback: `${card}${L(16, 15, 110)}${L(16, 27, 92)}${L(16, 39, 118)}${L(16, 51, 70)}${mark(42, 70, 78, 20, 'AAF1234567', 11)}`,
    passport: `${card}${L(48, 12, 64, .5)}${face(13, 25)}${L(58, 28, 60)}${L(58, 40, 44)}${mark(58, 52, 76, 18, 'AA1234567', 11)}${L(13, 80, 130)}${L(13, 90, 130)}`,
    license: `${card}${L(13, 11, 90, .5)}${face(13, 22)}${mark(58, 24, 88, 18, '4a. 15.03.2020', 10)}${L(58, 50, 60)}${mark(58, 62, 88, 18, '5. AF1234567', 10)}${L(13, 88, 120)}`,
    attorney: `<rect x="3" y="3" width="154" height="98" rx="5" fill="#fff" stroke="#7BC6AF" stroke-width="5"/>${L(48, 14, 64, .5)}${L(16, 27, 128)}${L(16, 37, 128)}${L(16, 47, 92)}${mark(16, 57, 128, 17, 'JSHSHIR 30101901234567', 9)}${L(16, 81, 128)}${L(16, 90, 80)}`,
    idback: `${card}${L(16, 14, 60)}${mark(16, 27, 112, 19, '30101901234567', 11)}${L(16, 56, 74)}${L(16, 78, 128, .4)}${L(16, 88, 128, .4)}`,
  }[kind];
  return body ? `<svg class="smp" viewBox="0 0 160 104" role="img" aria-label="${tt('Namuna')}" data-raw>${body}</svg>` : '';
}
// Eski polisni qanday suratga olish: uzoqdan butun varaq xira chiqadi, faqat birinchi beti yaqindan olinsa ikkala raqam tiniq bo'ladi.
// Harakat CSS da (.pg-*), 7 soniyada qaytadan boshlanadi
function policyGuide() {
  const L = (x, y, w, o) => `<rect x="${x}" y="${y}" width="${w}" height="2.6" rx="1.3" fill="#0F6E56" opacity="${o || .2}"/>`;
  const mark = (c, x, y, w, t) => `<g class="pg-m ${c}"><rect x="${x}" y="${y}" width="${w}" height="10" rx="2.5" fill="#FFF3C4" stroke="#E0A106" stroke-width="1.3"/><text x="${x + w / 2}" y="${y + 7.3}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="6.2" fill="#0E1A16">${t}</text></g>`;
  const tick = (c, x, y) => `<g class="pg-t ${c}"><circle cx="${x}" cy="${y}" r="4.6" fill="#1D9E75"/><path d="M${x - 2} ${y}l1.5 1.6 2.7-3" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const corner = (x, y, a, b) => `M${x + 22 * a} ${y}H${x}V${y + 22 * b}`;
  const qr = `<rect x="130" y="37" width="20" height="20" rx="1.5" fill="#0E1A16"/><path d="M132 39h5.500v5.500h-5.500zM142.500 39h5.500v5.500h-5.500zM132 49.500h5.500v5.500h-5.500zM140 47h3v3h-3zM144.500 51.500h3v3h-3z" fill="#fff"/>`;
  const cell = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#7BC6AF" stroke-width=".8"/>`;
  const page1 = `<rect x="60" y="30" width="100" height="140" rx="2" fill="#fff" stroke="#BFE3D6"/>${L(66, 38, 34, .5)}${L(66, 43, 28, .4)}<circle cx="114" cy="46" r="7.500" fill="#E1F5EE" stroke="#7BC6AF"/>${qr}${mark('m1', 106, 60, 48, 'EMIL 1234567')}
    ${L(76, 76, 68, .4)}${L(68, 82, 84)}${L(68, 88, 76)}${cell(66, 96, 88, 24)}${cell(66, 96, 40, 24)}${L(69, 100, 22)}${L(69, 111, 30)}${L(110, 100, 34)}${mark('m2', 109, 107, 42, '40A123BC')}${L(68, 127, 84)}${cell(66, 134, 88, 28)}${L(70, 140, 40)}${L(70, 147, 34)}${L(70, 154, 42)}`;
  const page2 = `<rect x="160" y="30" width="100" height="140" rx="2" fill="#fff" stroke="#BFE3D6"/>${Array.from({ length: 17 }, (_, i) => L(168, 40 + i * 7, i % 4 === 3 ? 52 : 82)).join('')}`;
  return `<div class="pol-guide"><svg viewBox="0 0 320 200" role="img" aria-label="${tt('Faqat birinchi betini, yaqinroqdan oling')}" data-raw>
      <rect width="320" height="200" fill="#DDF1EA"/>
      <g class="pg-z"><g class="pg-p">${page1}${page2}</g>${tick('t1', 157, 59)}${tick('t2', 154, 106)}</g>
      <path class="pg-f" d="${corner(14, 12, 1, 1)}${corner(306, 12, -1, 1)}${corner(14, 188, 1, -1)}${corner(306, 188, -1, -1)}" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="pg-no"><circle cx="160" cy="100" r="22" fill="#D92D20"/><path d="M152 92l16 16M168 92l-16 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
      <rect class="pg-w" width="320" height="200" fill="#fff"/>
    </svg>
    <p><b>${tt('Faqat birinchi betini, yaqinroqdan oling')}</b><span>${tt("Ikki joy aniq ko'rinsa yetadi: QR-kod tagidagi polis raqami va mashina raqami")}</span></p></div>`;
}
// Texpasportni qanday suratga olish: uzoqdan karta kichik va yozuvi xira, yaqindan esa kadrni to'ldiradi. Harakati policyGuide niki bilan bir xil
function texGuide() {
  const L = (x, y, w, o) => `<rect x="${x}" y="${y}" width="${w}" height="2.4" rx="1.2" fill="#0F6E56" opacity="${o || .2}"/>`;
  const row = (y, label, w, t) => `<text x="107" y="${y}" font-family="Inter,sans-serif" font-weight="600" font-size="4.6" fill="#0F6E56">${tt(label)}</text><rect x="106" y="${y + 2.4}" width="${w}" height="10" rx="2.5" fill="#FFF3C4" stroke="#E0A106" stroke-width="1.3"/><text x="${106 + w / 2}" y="${y + 9.7}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="6.2" fill="#0E1A16" data-raw>${t}</text>`;
  const tick = (c, x, y) => `<g class="pg-t ${c}"><circle cx="${x}" cy="${y}" r="4.6" fill="#1D9E75"/><path d="M${x - 2} ${y}l1.5 1.6 2.7-3" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const corner = (x, y, a, b) => `M${x + 22 * a} ${y}H${x}V${y + 22 * b}`;
  return `<div class="pol-guide"><svg viewBox="0 0 320 200" role="img" aria-label="${tt("Yaqinroqdan, yorug' joyda oling")}">
      <rect width="320" height="200" fill="#DDF1EA"/>
      <g class="pg-z tx"><rect x="100" y="62" width="120" height="76" rx="5" fill="#fff" stroke="#7BC6AF" stroke-width="1.2"/>${L(107, 69, 66, .4)}${L(107, 74, 88)}
        ${row(84, 'Kuzov raqami', 78, 'ABC12345678901234')}${row(104, 'Dvigatel raqami', 52, 'ABCD123456')}${L(107, 123, 96)}${L(107, 129, 74)}${tick('t1', 184, 87)}${tick('t2', 158, 107)}</g>
      <path class="pg-f" d="${corner(14, 12, 1, 1)}${corner(306, 12, -1, 1)}${corner(14, 188, 1, -1)}${corner(306, 188, -1, -1)}" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="pg-no"><circle cx="160" cy="100" r="22" fill="#D92D20"/><path d="M152 92l16 16M168 92l-16 16" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>
      <rect class="pg-w" width="320" height="200" fill="#fff"/>
    </svg>
    <p><b>${tt("Yaqinroqdan, yorug' joyda oling")}</b><span>${tt("Karta ramkani to'ldirsin, yozuvi aniq ko'rinsin, yaltiramasin")}</span></p></div>`;
}
const SAMPLE_TIPS = {
  policy: "Polis raqami QR-kod tagida yozilgan. Faqat birinchi beti kerak, uni yaqinroqdan oling.",
  tex: 'Old tomonida mashina raqami yozilgan.',
  texback: 'Texpasport raqami: 3 ta harf va raqamlar.',
  texnum: 'Orqa tomonida kuzov raqami va dvigatel raqami yozilgan. Kartani yaqinroqdan oling.',
  texname: 'Old tomonida mashina rusumi va berilgan sanasi yozilgan. Kartani yaqinroqdan oling.',
  passport: "Pasportning rasmli beti yoki ID kartaning rasm bor tomoni. Raqami: 2 ta harf va 7 ta raqam.",
  license: "Haydovchilik guvohnomasining old tomoni. Berilgan sanasi 4a-bandda, raqami 5-bandda.",
  attorney: "Notarius bergan ishonchnoma. Hamma yozuvi rasmga tushsin: egasi va haydovchilar shundan o'qiladi.",
  idback: 'JSHSHIR 14 ta raqam bo\'ladi. ID kartada orqa tomonida, pasportda rasmli betida yozilgan.',
};
App.showSample = function (kind) {
  const tip = (ok, t) => `<li class="${ok ? '' : 'no'}">${ok ? I.check : I.x}<span>${tt(t)}</span></li>`;
  showModal(`<h3 class="modal-title">${tt('Qanday suratga olinadi?')}</h3>
    <div class="smp-big">${docSample(kind)}</div>
    <p class="modal-p">${tt(SAMPLE_TIPS[kind] || '')}</p>
    <ul class="smp-tips">${tip(1, "Yorug' joyda, hujjatni stolga qo'yib oling")}${tip(1, "To'rt burchagi ham rasmga sig'sin")}${tip(0, "Barmoq yozuvni yopmasin, yaltirab turmasin")}</ul>
    <div class="modal-actions"><button class="btn btn-primary btn-block" onclick="closeModal()">${tt('Tushunarli')}</button></div>`);
};
