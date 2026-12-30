/* ============================================================
   ANIQ CHIQMAGAN YOZUVLAR (hamma hujjat uchun bitta qoida)
   Rasmdan o'qilmagan maydon qizil turadi: qayta suratga olinadi yoki qo'lda yoziladi.
   O'qilgan, lekin aniq chiqmagan maydon sariq turadi: mijoz hujjatga qarab tasdiqlaydi yoki to'g'rilaydi,
   shungacha keyingi qadamga o'tilmaydi. To'g'ri o'qilgani haqida hech narsa so'ralmaydi.

   Qayerda ekani (s): 'old' — eski polis, 'tex' — texpasport, 'owner' yoki 0..4 — odam,
   'askOwn', 'askLic0'.., 'askChk' — robot so'raganda ariza sahifasida chiqadigan kartalar.
   o.chk — sariq turganlari, o.alt — boshqa rasmda boshqacha chiqqani, o.src — qiymat qayerdan olingani
   ============================================================ */
const DOC_K = {
  num: ['Polis raqami', v => !!parsePolicyInput(v), v => { const p = parsePolicyInput(v); return p ? p.seria + p.number : ''; }, 'policy'],
  plate: ['Mashina raqami', v => !!parsePlateInput(v), v => parsePlateInput(v) || '', 'plate'],
  seria: ['Pasport raqami', v => PASSPORT_RE.test(cleanCode(v)), cleanCode, 'passport'],
  jshshir: ['JSHSHIR', v => JSHSHIR_RE.test(cleanCode(v)), cleanCode, 'jshshir'],
  birth: ["Tug'ilgan sanasi", v => birthOk(v), v => String(v || ''), 'birth'],
  tech: ['Texpasport raqami', (v, o) => texOk(v, parsePlateInput(o.plate)), cleanCode, 'tex'],
  license: ['Guvohnoma raqami', v => PASSPORT_RE.test(cleanCode(v)), cleanCode, 'license'],
  date: ['Berilgan sana', v => dayOk(v), v => String(v || ''), ''],
};

Object.assign(App, {
  // Shu joydagi maydonlar: { o — qiymatlar, f: [[kalit, maydon id, turi, rasmi olinganmi]] }
  docPart(s) {
    const d = this.draft || {}, m = String(s).match(/^askLic(\d)$/);
    if (s === 'old') { const o = d.oldPolicy || {}, on = !!d.oldPolicyData && !d.renewOf; return { o, st: 'oldShot', f: [['num', 'op_num', 'num', on], ['plate', 'op_plate', 'plate', on]] }; }
    if (s === 'tex') return { o: d.tex || {}, st: d.texBackPhotoData ? 'texB' : 'texA', f: [['plate', 't_plate', 'plate', !!(d.texPhotoData || d.texBackPhotoData)], ['seria', 't_seria', 'tech', !!d.texBackPhotoData]] };
    if (s === 'askOwn') { const o = this._own || {}; return { o, f: [['seria', 'own_seria', 'seria', !!o.photo], ['jshshir', 'own_jshshir', 'jshshir', !!(o.photo && o.back)]] }; }
    if (m) { const o = ((this._lic || {}).list || [])[+m[1]] || {}; return { o, f: [['license', `lic${m[1]}_no`, 'license', !!o.photo], ['date', `lic${m[1]}_date`, 'date', true]] }; }
    if (s === 'askChk') { const o = this._chk || {}; return { o, f: (o.fields || []).map(k => [k, 'chk_' + k, k, !!o.tried && (k !== 'jshshir' || !!o.pin)]) }; }
    const own = s === 'owner'; if (own ? !d.owner : !(d.drivers || [])[s]) return { o: {}, f: [] };
    const o = (own ? d.owner : (d.drivers || [])[s]) || {}, front = own ? o.photo : o._frontData, back = own ? o.photoBack : o._backData, id = `p${s}_`;
    const lic = this.needLicense && d.vehicle && this.needLicense() && (!own || this.ownerDrives()) ? [['license', id + 'license', 'license', false]] : [];
    return { o, f: [['seria', id + 'seria', 'seria', !!front], own ? ['jshshir', id + 'jshshir', 'jshshir', !!back] : ['birth', id + 'birth', 'birth', !!front && !JSHSHIR_RE.test(cleanCode(o.jshshir))], ...lic], st: id.slice(0, -1) + 'A' };
  },
  // 'need' — o'qilmagan (qizil), 'chk' — aniq chiqmagan (sariq), '' — joyida
  docCls(s, k) {
    const { o, f } = this.docPart(s), x = f.find(i => i[0] === k);
    if (!x) return '';
    return !DOC_K[x[2]][1](o[k], o) ? (x[3] ? 'need' : '') : (o.chk || []).includes(k) ? 'chk' : '';
  },
  docNeed(s) { return this.docPart(s).f.filter(x => this.docCls(s, x[0]) === 'need'); },
  docChk(s) { return this.docPart(s).f.filter(x => this.docCls(s, x[0]) === 'chk'); },
  docLabel(x) { return tt(DOC_K[x[2]][0]); },
  docShow(k, type, v) { return type === 'plate' ? fmtPlate(parsePlateInput(v) || v) : String(v || ''); },
  // Sariq yozuvlar tagidagi bitta savol. Ikki rasmda har xil chiqqan bo'lsa, ikkalasi tugma bo'ladi
  // Robot so'ragan kartalarda (ask...) alohida tasdiq tugmasi yo'q: hammasini "yuborish" tugmasi tasdiqlaydi, faqat ikki xil chiqqani so'raladi
  docAsk(s) { const { o } = this.docPart(s); return this.docChk(s).filter(x => !/^ask/.test(s) || (o.alt || {})[x[0]]); },
  docTwo(s) { return this.docAsk(s).length > 0; },
  docBtn(s) { const p = s === 'askChk' && this._chk; return tt(this.docChk(s).length && !this.docNeed(s).length && !(p && p.kind === 'driver' && !p.jshshir) ? "Hammasi to'g'ri, davom etish" : 'Yuborish va davom etish'); },
  docSoft(f) { return String(f.doubt || '').split(',').map(k => ({ pasport: 'seria', birth_date: 'birth', license_date: 'date', tex_plate: 'plate', tex_seria: 'tech' })[k] || k); },
  docStatus(status, r) {
    if (r && r.bad) return status('bad', `${I.warn}<span>${esc(r.bad)}</span>`);
    if (r && r.ask) return r.row ? status('', '') : status('ask', `${I.warn}<span>${esc(r.ask)}</span>`); // row: savol maydon tagida turibdi
    status(r ? 'ok' : 'bad', r ? `${I.check}<span>${tt(typeof r === 'string' ? r : "O'qildi. Pastdagi ma'lumotni tekshirib oling")}</span>`
      : `${I.warn}<span>${tt("Hammasi o'qilmadi. Bo'sh joyni hujjatga qarab yozing yoki qayta suratga oling")}</span>`);
  },
  docRow(s) {
    const list = this.docAsk(s), { o } = this.docPart(s), key = typeof s === 'number' ? s : `'${s}'`;
    return `<div class="chk-row" id="chkRow_${s}" ${list.length ? '' : 'hidden'}>${list.length ? this.docRowIn(list, o, key) : ''}</div>`;
  },
  docRowIn(list, o, key) {
    const two = list.find(x => (o.alt || {})[x[0]]);
    if (two) {
      const [k, , type] = two, val = (v, i) => `<button type="button" class="btn btn-outline" data-raw onclick="App.docPick(${key},'${k}',${i})">${esc(this.docShow(k, type, v))}</button>`;
      return `<p>${I.warn}<span>${this.docLabel(two)}: ${tt("rasmlarda har xil chiqdi. Hujjatga qarang, qaysi biri to'g'ri?")}</span></p><div class="chk-two">${val(o[k], 0)}${val(o.alt[k], 1)}</div>`;
    }
    return `<p>${I.warn}<span>${tt("Sariq joy rasmda aniq chiqmadi. Hujjatga qarang: xato bo'lsa, to'g'rilang yoki qayta suratga oling.")}</span></p>
      <button type="button" class="btn btn-outline btn-block" onclick="App.docYes(${key})">${tt("To'g'ri yozilgan")}</button>`;
  },
  docYes(s) {
    const { o } = this.docPart(s);
    this.docChk(s).forEach(x => { (o.src = o.src || {})[x[0]] = 'hand'; });
    o.chk = []; o.alt = {};
    this.docMarks(s); this.saveDraftSoon();
  },
  docPick(s, k, alt) {
    const { o, f } = this.docPart(s), x = f.find(i => i[0] === k);
    if (!x) return;
    if (alt) this.put(o, k, x[1], o.alt[k]);
    this.docTyped(s, k);
    if (k === 'plate' && s !== 'askChk') this.applyPlate(o.plate);
    if (s === 'tex') this.showSeriaInfo();
    this.saveDraftSoon();
  },
  // Mijoz maydonga o'zi yozdi: endi uning so'zi
  docTyped(s, k) {
    const { o } = this.docPart(s);
    (o.src = o.src || {})[k] = 'hand';
    o.chk = (o.chk || []).filter(x => x !== k);
    if (o.alt) delete o.alt[k];
    this.docMarks(s, k);
  },
  // typing: hozir yozilayotgan maydon qizarmaydi, chala qoldirilsa (onblur) yana qizaradi
  docMarks(s, typing) {
    const part = this.docPart(s);
    part.f.forEach(([k, id]) => {
      const el = document.getElementById(id), c = this.docCls(s, k);
      if (!el) return;
      el.classList.toggle('need', c === 'need' && !(k === typing && !!el.value));
      el.classList.toggle('chk', c === 'chk');
      if (c) el.classList.remove('ocr-filled');
    });
    const row = document.getElementById('chkRow_' + s), list = this.docAsk(s), btn = document.querySelector(`[data-ask="${s}"]`);
    if (btn && !btn.disabled) btn.textContent = this.docBtn(s);
    if (row) { row.hidden = !list.length; row.innerHTML = list.length ? this.docRowIn(list, part.o, typeof s === 'number' ? s : `'${s}'`) : ''; }
    const st = part.st && document.getElementById(part.st + 'St');
    if (st && st.classList.contains('bad') && !this.docNeed(s).length) { st.className = 'hint-row'; st.innerHTML = ''; }
  },
  // Bitta rasmdan chiqqan yozuvlar. vals: { kalit: qiymat }, soft: aniq chiqmaganlari, src: qaysi rasm.
  // whole — shu rasmda hujjatning hammasi bo'ladi (pasport, eski polis): boshqa hujjat suratga olingan bo'lsa, avvalgisi aralashib ketmaydi
  docFill(s, vals, soft, src, whole) {
    const { o, f } = this.docPart(s), from = o.src = o.src || {}, alt = o.alt = o.alt || {}, had = { ...from };
    let chk = new Set((o.chk || []).filter(k => o[k]));
    const ok = (x, v) => !!v && DOC_K[x[2]][1](v, o), same = (x, a, b) => DOC_K[x[2]][2](a) === DOC_K[x[2]][2](b);
    const both = f.filter(x => ok(x, vals[x[0]]) && ok(x, o[x[0]])), agree = both.some(x => same(x, vals[x[0]], o[x[0]]));
    const other = !agree && both.some(x => !soft.includes(x[0]) && !chk.has(x[0]));
    f.forEach(x => {
      const [k, id] = x, v = vals[k], cur = o[k], weak = soft.includes(k);
      const set = (val, w) => { this.put(o, k, id, val); from[k] = src; delete alt[k]; if (w) chk.add(k); else chk.delete(k); };
      if (!ok(x, v)) { // bu rasmda chiqmadi: avvalgi rasmdagisi qoladi, lekin shu hujjatniki ekani noma'lum bo'lsa tekshirtiramiz
        if (!whole || !ok(x, cur)) return;
        if (other) { o[k] = ''; chk.delete(k); delete alt[k]; delete from[k]; const i = document.getElementById(id); if (i) i.value = ''; } else if (!agree && had[k] !== 'hand') chk.add(k);
      } else if (!ok(x, cur) || whole && had[k] !== 'hand' || had[k] === src) set(v, weak && !(ok(x, cur) && same(x, cur, v) && had[k] !== src));
      else if (same(x, cur, v)) { if (!weak || had[k] !== src) { chk.delete(k); delete alt[k]; } } // ikki rasmda bir xil chiqdi
      else if (chk.has(k) && !weak) set(v, false);
      else if (chk.has(k) || !weak) { chk.add(k); alt[k] = v; }
    });
    o.chk = [...chk];
    this.docMarks(s);
  },
  // Rasm tagidagi gap: faqat chiqmagan yozuvning nomi aytiladi. Ikkinchi marta ham chiqmasa, qo'lda yozish taklif qilinadi
  docBad(s) {
    const need = this.docNeed(s), again = (this.docPart(s).o.bad || 0) > 1;
    return !need.length ? '' : `${tt("O'qilmadi")}: ${need.map(x => this.docLabel(x)).join(', ')}. ${tt(again ? "Rasm yana chiqmadi, qizil joyga hujjatga qarab o'zingiz yozing" : "Yaqinroqdan qayta suratga oling yoki qizil joyga o'zingiz yozing")}`;
  },
  docSay(s, good) {
    const { o } = this.docPart(s);
    if (this.docNeed(s).length) { o.bad = (o.bad || 0) + 1; return { bad: this.docBad(s), short: `${tt("O'qilmadi")}: ${this.docNeed(s).map(x => this.docLabel(x)).join(', ')}.` }; }
    o.bad = 0;
    return this.docChk(s).length ? { ask: tt("Rasm xiraroq chiqdi. Sariq joyni hujjatga qarab tekshiring"), row: this.docTwo(s) } : good === undefined ? true : good;
  },
  // Sahifa qayta ochilganda ham o'sha gap turadi
  docHint(s, id, note) {
    const bad = this.docBad(s);
    return `<div id="${id}" class="hint-row ${bad ? 'bad' : ''}">${bad ? `${I.warn}<span>${esc(bad)}</span>` : note || ''}</div>`;
  },
  // Keyingi qadamga o'tishdan oldin: tasdiqlanmagan sariq joy qolganmi
  docStop(s, who) {
    return this.docChk(s).length ? `${who ? who + ': ' : ''}${tt("sariq joyni hujjatga qarab tekshiring va tasdiqlang")}`.replace(/^./, c => c.toUpperCase()) : '';
  },

  // ---------- BAZADA TOPILMAGAN HAYDOVCHI, MASHINA YOKI ESKI POLIS ----------
  // Arizada turgani sariq ko'rinadi: mijoz hujjatga qarab tekshiradi, xatosini to'g'rilaydi yoki qayta suratga oladi. Serverda services/checkAsk.js
  checkAskCard(a, id) {
    const q = a.check_ask, on = this._chk && this._chk.id === id && this._chk.at === q.at;
    const p = on ? this._chk : (this._chk = { id, at: q.at, kind: q.kind, fields: q.fields.map(x => x[0]), chk: q.fields.filter(x => x[1]).map(x => x[0]), ...Object.fromEntries(q.fields) });
    const T = {
      driver: [`${q.n}-${tt('haydovchi')} ${tt('bazada topilmadi')}`, q.old ? "Eski polisdagi pasport bo'yicha topilmadi, pasport almashgan bo'lishi mumkin. Hozirgisini suratga oling yoki yozing"
        : q.fields.some(x => x[0] === 'jshshir' && x[1]) ? "Hujjatga qarab tekshiring. Xato bo'lsa, to'g'rilang yoki qayta suratga oling" : "Hujjatga qarab tekshiring. Hammasi to'g'ri bo'lsa, JSHSHIRni ham yozing, u bilan aniq topiladi",
        q.old ? 'Pasport yoki ID karta (rasmli tomoni)' : 'JSHSHIR yozilgan tomoni', q.old ? 'passport' : 'idback'],
      car: [tt('Mashina bazada topilmadi'), "Texpasportga qarab tekshiring. Xato bo'lsa, to'g'rilang yoki qayta suratga oling", 'Texpasport', 'tex'],
      policy: [tt('Eski polis bazada topilmadi'), "Eski polisga qarab tekshiring. Xato bo'lsa, to'g'rilang yoki qayta suratga oling", 'Eski polis rasmi', ''],
    }[q.kind];
    const F = { seria: ['Pasport seriyasi', 'AA1234567'], birth: ["Tug'ilgan sanasi", '25.03.1990', 'inputmode="numeric" maxlength="10"'], jshshir: ['JSHSHIR', '14 raqam', 'inputmode="numeric" maxlength="14"'],
      num: ['Polis raqami (QR-kod tagida)', 'EMIL 1234567'], plate: ['Mashina raqami', '40A123BC'], tech: ['Texpasport seriyasi va raqami', 'AAF1234567'] };
    return `<section class="own-ask" id="chkAsk">
      <h3>${T[0]}</h3>
      <p>${tt(T[1])}</p>
      ${p.fields.map(k => this.inputRow('chk_' + k, F[k][0], p[k], F[k][1], `App.checkTyped('${k}',this)`, F[k][2], this.docCls('askChk', k))).join('')}
      ${this.docRow('askChk')}
      ${this.photoBox('chkA', T[2], p.photo, 'App.onCheckPhoto(event)', T[3])}
      <div id="chkASt" class="hint-row" role="status"></div>
      <button class="btn btn-primary btn-block" data-ask="askChk" onclick="App.sendCheck(this)">${this.docBtn('askChk')}</button>
    </section>`;
  },
  checkTyped(k, el) {
    if (k === 'birth') el.value = fmtBirth(el.value);
    this._chk[k] = el.value;
    this.docTyped('askChk', k);
  },
  onCheckPhoto(e) {
    const f = e.target.files && e.target.files[0], p = this._chk;
    if (!f || !p) return;
    const status = (cls, html) => { const el = document.getElementById('chkASt'); if (el) { el.className = 'hint-row ' + cls; el.innerHTML = html; } };
    status('wait', `<span class="spinner"></span><span>${tt("Rasm o'qilmoqda...")}</span>`);
    compressImage(f, 2000, 0.84, async (url) => {
      if (this._chk !== p) return;
      if (!url) return status('bad', `${I.warn}<span>${tt("Rasm ochilmadi. Boshqasini tanlang")}</span>`);
      p.photo = url;
      const el = document.getElementById('chkA');
      if (el) { el.classList.add('has'); el.querySelector('.shot-pic').innerHTML = `<img src="${url}" alt="">`; }
      const [type, doc] = { driver: ['id_card', 'driver_doc'], car: ['texpassport', 'tex_front'], policy: ['policy', 'old_policy'] }[p.kind];
      const r = await ClientAPI.ocr(url, type, doc).catch(() => null), o = (r && r.fields) || {}, soft = [...this.docSoft(o), ...String(o.policy_doubt || '').split(',')];
      if (this._chk !== p || p.photo !== url) return;
      const pin = JSHSHIR_RE.test(o.jshshir || '') ? o.jshshir : '', sure = pin && !soft.includes('jshshir');
      const vals = { driver: { seria: o.pasport, birth: sure ? birthOfPin(pin) : o.birth_date, jshshir: pin }, car: { plate: o.tex_plate, tech: o.tex_seria }, policy: { num: o.policy_seria, plate: o.policy_plate } }[p.kind];
      const any = p.fields.some(k => vals[k] && DOC_K[k][1](vals[k], { ...p, ...vals }));
      p.tried = true;
      this.docFill('askChk', vals, sure ? soft.filter(k => k !== 'birth') : soft, 'photo');
      this.docStatus(status, any ? this.docSay('askChk') : false);
    });
  },
  async sendCheck(btn) {
    const p = this._chk;
    if (!p) return;
    const mark = (k, text) => { const el = document.getElementById('chk_' + k); if (el) { el.classList.add('need'); el.focus(); } toast(text, 'err'); };
    const wrong = p.fields.find(k => (String(p[k] || '').trim() || k !== 'jshshir') && !DOC_K[k][1](p[k], p));
    if (wrong) { p.tried = true; return mark(wrong, `${this.docLabel([wrong, '', wrong])}: ${tt('hujjatdagidek yozing, masalan')} ${document.getElementById('chk_' + wrong).placeholder}`); }
    if (this.docTwo('askChk')) return toast(this.docStop('askChk'), 'err');
    setLoading(btn, true);
    try {
      await ClientAPI.check(p.id, Object.fromEntries(p.fields.map(k => [k, String(p[k] || '').trim()])));
      this._chk = null;
      toast(tt('Rahmat! Polis yozilmoqda'), 'success');
    } catch (e) {
      setLoading(btn, false);
      const k = e.data && e.data.k;
      if (k === 'jshshir') p.pin = p.tried = true;
      if (k) mark(k, tt(e.message)); else toast(tt(e.message), 'err');
      if (e.status !== 409) return;
    }
    if (location.hash === `#/status/${p.id}`) this.viewStatus(p.id);
  },
});
