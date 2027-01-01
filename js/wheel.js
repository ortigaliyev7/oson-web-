/* ============================================================
   BONUS G'ILDIRAGI — polis puli to'langach mijoz bir marta aylantiradi

   Natijani server tanlaydi (services/wheel.js), sahifa faqat uni ko'rsatadi. Bo'laklar soni va kengligi haqiqiy
   ehtimolga teng: har bir foizga bitta bir xil bo'lak. Karta va chek: App.payoutCard (app.js).
   ============================================================ */

const wheelRange = (w) => (getLang() === 'ru' ? `от ${w.min}% до ${w.max}%` : `${w.min}% dan ${w.max}% gacha`);
// Muddat: 2 kundan sozlamadagi kungacha
const payIn = (days) => { const t = days > 2 ? `2–${days}` : days; return getLang() === 'ru' ? `в течение ${t} дней` : `${t} kun ichida`; };
const payPlan = (days) => (getLang() === 'ru' ? `Отправьте номер карты: переведём деньги ${payIn(days)} и пришлём чек.` : `Karta raqamini yuborasiz, ${payIn(days)} pulni o'tkazib, chekini beramiz.`);

// Foizlar g'ildirakda aralash turadi: yonma-yon turgani tartib bilan kelmasin
function wheelOrder(min, max) {
  const n = max - min + 1, gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let k = Math.max(1, Math.round(n * 0.38));
  while (gcd(k, n) !== 1) k++;
  return Array.from({ length: n }, (_, i) => min + (i * k) % n);
}
function wheelSvg(min, max) {
  const list = wheelOrder(min, max), n = list.length, step = 360 / n, R = 150, xy = (a, r) => { const t = (a - 90) * Math.PI / 180; return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`; };
  const TONE = [['#0F6E56', '#fff'], ['#F2BE3C', '#3A2C00'], ['#E1F5EE', '#0B543F']], tone = (i) => TONE[i === n - 1 && n % 3 === 1 ? 1 : i % 3]; // yonma-yon ikki bo'lak bir xil rangda bo'lmasin
  return `<div class="wh" role="img" aria-label="${tt("Bonus g'ildiragi")}" data-raw>
    <div id="whTurn"><svg viewBox="-160 -160 320 320"><circle r="158" fill="#0B543F"/>${list.map((p, i) => `<g transform="rotate(${(i * step).toFixed(3)})"><path fill="${tone(i)[0]}" d="M0 0L${xy(-step / 2, R)}A${R} ${R} 0 0 1 ${xy(step / 2, R)}Z"/>
      <text fill="${tone(i)[1]}" y="-110" text-anchor="middle" font-size="${n > 16 ? 15 : 20}" font-weight="700">${p}%</text></g>`).join('')}</svg></div>
    <svg class="wh-top" viewBox="-160 -160 320 320"><circle r="30" fill="#fff"/><circle r="9" fill="#0F6E56"/><path fill="#C2410C" stroke="#fff" stroke-width="3" stroke-linejoin="round" d="M-15 -168H15L0 -134Z"/></svg>
  </div>`;
}

const WHEEL_MARK = `<svg viewBox="-34 -34 68 68" aria-hidden="true"><circle r="32" fill="#0B543F"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<path transform="rotate(${i * 40})" fill="${['#0F6E56', '#F2BE3C', '#E1F5EE'][i % 3]}" d="M0 0L-9.92 -27.25A29 29 0 0 1 9.92 -27.25Z"/>`).join('')}<circle r="7" fill="#fff"/></svg>`;

Object.assign(App, {
  // Bosh sahifa va kirish sahifasidagi xabar: faqat aksiya ishlayotganda, foizi va kuni g'ildirak sozlamasidan
  async wheelNote() {
    let w;
    try { w = (await ClientAPI.refConfig()).wheel; } catch (e) { return; }
    const box = document.getElementById('wheelNote');
    if (!box || !w || !w.on) return;
    const ru = getLang() === 'ru', to = w.until ? fmtDay(w.until) : '';
    box.innerHTML = `${WHEEL_MARK}<span><b>${ru ? `Возвращаем бонус ${wheelRange(w)}` : `${wheelRange(w)} bonus beriladi`}</b>
      <i>${tt("O'zingizga polis olsangiz, to'lovdan keyin g'ildirak aylantirasiz. Yutgan pulingiz kartangizga o'tadi.")}</i>
      <u>${to ? (ru ? `До ${to}. ` : `${to} gacha. `) : ''}${tt('Qoidalar')}</u></span>`;
    box.hidden = false;
  },
  wheelCard(a) {
    const w = a.wheel;
    if (!w) return '';
    return w.open ? `<section class="spin" id="spinBox">
        <h3>${tt('Pulingizning bir qismini qaytaramiz')}</h3>
        <p>${getLang() === 'ru' ? `Крутите колесо: ${wheelRange(w)} от ваших ${fmtSom(w.base)} вернём на карту.` : `G'ildirakni aylantiring: to'lagan ${fmtSom(w.base)}ingizning ${wheelRange(w)} qismini kartangizga o'tkazamiz.`}</p>
        <div class="spin-w">${wheelSvg(w.min, w.max)}</div>
        <button class="btn btn-primary btn-block btn-lg" id="spinBtn" onclick="App.wheelSpin('${esc(a._id || a.id)}')">${tt('Aylantirish')}</button>
        <p class="spin-n">${tt('Bir marta aylanadi. Hamma foizning ehtimoli teng.')} <a href="#/aksiya">${tt('Qoidalar')}</a></p>
      </section>` : `<section class="spin won" id="spinBox">${this.wheelWon(w)}</section>`;
  },
  wheelWon(w) {
    return `<div class="spin-r"><b data-raw>${+w.percent}%</b><div><strong>${fmtSom(w.amount)}</strong><span>${getLang() === 'ru' ? `возвращаем с вашей оплаты ${fmtSom(w.base)}` : `to'lagan ${fmtSom(w.base)}ingizdan qaytadi`}</span></div></div>
      <div id="spinPay"></div>`;
  },
  async wheelSpin(id) {
    const btn = document.getElementById('spinBtn'), g = document.getElementById('whTurn');
    setLoading(btn, true);
    let w;
    try { w = (await ClientAPI.wheelSpin(id)).wheel; } catch (e) { setLoading(btn, false); return toast(tt(e.message), 'err'); }
    if (this._shown) this._shown.wheel = w;
    const list = wheelOrder(w.min, w.max), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (g) {
      if (!calm) g.classList.add('go');
      g.style.transform = `rotate(${(calm ? 0 : 1800) - list.indexOf(w.percent) * 360 / list.length}deg)`; // yutgan bo'lak ko'rsatkich ostida to'xtaydi
      if (!calm) await new Promise(ok => setTimeout(ok, 5200));
    }
    const box = document.getElementById('spinBox');
    if (!box || !btn.isConnected) return; // mijoz boshqa sahifaga o'tgan: natija arizasida turadi
    box.classList.add('won');
    box.querySelectorAll('h3,p,#spinBtn').forEach(x => x.remove());
    box.insertAdjacentHTML('beforeend', `<div role="status">${this.wheelWon(w)}</div>`);
    this.wheelPay(w);
  },
  // Yutuq ostida: karta yuborish, so'rov holati yoki chek
  async wheelPay(w) {
    if (!w || w.open || !document.getElementById('spinPay')) return;
    const say = (t) => setHTML('spinPay', `<p class="spin-n">${t}</p>`);
    if (w.state === 'used') return say(tt('Bu bonusni keyingi polisga chegirma qilib ishlatgansiz.'));
    if (w.state === 'paid' && !w.payout) return say(tt('Bu bonus sizga berilgan.'));
    try {
      const [cfg, ub] = await Promise.all([ClientAPI.refConfig(), ClientAPI.refUser(this.user.phone)]);
      if (w.state === 'wait' && ub.payout && ub.payout.status === 'open') return say(tt("Avvalgi bonusingiz hali o'tkazilmoqda. U tushgach, bunisini ham kartaga so'raysiz."));
      if (w.state === 'wait' && !cfg.payout_card) return say(tt("Bonus balansingizga qo'shildi."));
      setHTML('spinPay', this.payoutCard(cfg, { ...ub, payout: w.payout, ...(w.state === 'paid' ? { balance: 0 } : {}) }));
    } catch (e) { say(`${tt("Bonus balansingizga qo'shildi.")} <a href="#/bonus">${tt("Bonus bo'limi")}</a>`); }
  },

  // Aksiya shartlari: kirmagan odamga ham ochiq, aksiya tugagach ham joyida qoladi
  async viewAksiya() {
    document.body.className = '';
    this.root.innerHTML = this.topbar("Aksiya qoidalari", this.isAuthed() ? '/bonus' : '/', this.langSwitch()) + `<div class="app-shell"><div class="wrap app-main app-view"><div id="akBox">${this.loadingBlock()}</div></div></div>`;
    let cfg;
    try { cfg = await ClientAPI.refConfig(); } catch (e) { return setHTML('akBox', this.errorBlock(e.message)); }
    const w = cfg.wheel, ru = getLang() === 'ru';
    if (!w || !w.since) return setHTML('akBox', this.emptyBlock(I.gift, tt("Hozir bunday aksiya yo'q"), ''));
    const n = w.max - w.min + 1, sum = 160000, part = (p) => fmtSom(sum * p / 100), row = (t, x) => `<h3>${t}</h3><p>${x}</p>`;
    const from = fmtDay(w.since), to = w.until ? fmtDay(w.until) : '';
    setHTML('akBox', `<div class="card-form rules">${ru ? [
      row('Кто участвует', 'Клиент, который оформил в Oson Sug\'urtam полис для себя и оплатил его. За каждый полис, готовый во время акции, колесо крутится один раз. Если полис оформлен для другого человека, колеса нет.'),
      row('Сколько вернём', `Вернём ${wheelRange(w)} от суммы, которую вы заплатили. На колесе ${n} вариантов, вероятность у всех одинаковая. Процент случайно выбирает сервер, потом он не меняется.`),
      row('Пример', `Полис за ${fmtSom(sum)}: вернём от ${part(w.min)} до ${part(w.max)}.`),
      row('Как получить', `В заявке отправьте номер карты. Переведём деньги ${payIn(+cfg.payout_days || 7)}, чек появится в заявке и в Telegram.`),
      row('Срок акции', to ? `С ${from} по ${to}.` : `С ${from}. Дату окончания напишем на этой странице.`),
      row('Кто платит', 'Деньги возвращает ООО «G`ULOMOV MURODULLO» из своих средств. Цена полиса и условия страхования не меняются.'),
      row('Организатор', 'ООО «G`ULOMOV MURODULLO»'),
    ].join('') : [
      row('Kim qatnashadi', "Oson Sug'urtamda o'zi uchun polis yozdirib, pulini to'lagan mijoz. Aksiya vaqtida tayyor bo'lgan har bir polisga g'ildirak bir marta aylanadi. Boshqa odam uchun yozdirilgan polisga g'ildirak chiqmaydi."),
      row('Qancha qaytadi', `To'lagan pulingizning ${wheelRange(w)} qismi. G'ildirakda ${n} ta foiz bor, hammasining ehtimoli teng. Foizni server tasodifiy tanlaydi, keyin u o'zgarmaydi.`),
      row('Misol', `${fmtSom(sum)}lik polisda ${part(w.min)}dan ${part(w.max)}gacha qaytadi.`),
      row('Qanday olinadi', `Arizangizda karta raqamini yuborasiz. Pulni ${payIn(+cfg.payout_days || 7)} o'tkazamiz, cheki arizada va Telegramda chiqadi.`),
      row('Aksiya vaqti', to ? `${from} dan ${to} gacha.` : `${from} dan boshlangan. Tugash kunini shu sahifada yozamiz.`),
      row("Pulni kim to'laydi", "«G`ULOMOV MURODULLO» MChJ o'z hisobidan qaytaradi. Polis narxi va sug'urta shartlari o'zgarmaydi."),
      row('Tashkilotchi', FIRMA),
    ].join('')}<p><a href="tel:${SUPPORT_TEL}" data-raw>+998 90 777 24 77</a></p></div>`);
  },
});
