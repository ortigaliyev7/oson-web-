// Sayt ilova ichida ochilganda qo'shiladigan qism: telefonning "Ulashish" oynasi, "Orqaga" tugmasi va kirishni davom ettirish.
// Sayt kodi o'zgarmaydi, bu fayl faqat ilovada ishlaydi.
(function () {
  if (window.__osonOrqaga || !window.OsonIlova) return;
  var ilova = window.OsonIlova, yubor = function (x) { ilova.postMessage(JSON.stringify(x)); };

  // Ilova allaqachon o'rnatilgan: "Ilovani o'rnatish" taklifi chiqmaydi
  try { Object.defineProperty(navigator, 'standalone', { get: function () { return true; }, configurable: true }); } catch (e) {}

  // Ulashish: matn, havola yoki fayl (polis PDF, QR stiker)
  navigator.canShare = function (d) { return !!d && (d.files ? d.files.length === 1 : !!(d.text || d.url)); };
  navigator.share = function (d) {
    if (!navigator.canShare(d)) return Promise.reject(new TypeError('share'));
    if (!d.files) {
      var matn = d.text || '';
      yubor({ t: 'ulash', matn: d.url && matn.indexOf(d.url) < 0 ? (matn ? matn + ' ' : '') + d.url : matn });
      return Promise.resolve();
    }
    return new Promise(function (ok, yoq) {
      var r = new FileReader(), f = d.files[0];
      r.onerror = function () { yoq(new Error('fayl')); };
      r.onload = function () { yubor({ t: 'fayl', nom: f.name, tur: f.type, b64: String(r.result).split(',')[1] || '' }); ok(); };
      r.readAsDataURL(f);
    });
  };
  // Nusxa olish: WebView'da brauzer ruxsati har doim ham berilmaydi
  try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (s) { yubor({ t: 'nusxa', matn: String(s) }); return Promise.resolve(); } }, configurable: true }); } catch (e) {}

  // Kirgan mijozga mehmon sahifasi emas, asosiy sahifa ochiladi
  try {
    if (/^(#\/?)?$/.test(location.hash) && /^\/(index\.html)?$/.test(location.pathname) && !location.search && localStorage.getItem('oson_client_token')) history.replaceState(null, '', '#/dashboard');
  } catch (e) {}

  // Telefonning "Orqaga" tugmasi: 'ok' — sahifa o'zi bajardi, 'chiq' — bosh sahifadamiz, ilova yopiladi
  window.__osonOrqaga = function () {
    try {
      var x = document.querySelector('#cam-root .cam-cancel');
      if (x) { x.click(); return 'ok'; }
      var m = document.getElementById('modal-root');
      if (m && m.classList.contains('show')) { closeModal(); return 'ok'; }
      var yol = (location.hash || '#/').slice(2).split('/')[0];
      if (!yol || yol === 'dashboard') return 'chiq';
      var b = document.querySelector('.app-back');
      if (b) b.click(); else App.go(App.isAuthed() ? '/dashboard' : '/');
      return 'ok';
    } catch (e) { return ''; }
  };

  // Telegram'ga o'tganda xotirasi kam telefon ilovani yopib qo'yishi mumkin. Kirish kaliti saqlanadi,
  // qaytganda mijoz boshidan boshlamaydi: Telegram'dagi tasdiq kutib turgan joydan davom etadi.
  var KALIT = 'oson_ilova_kirish', oqi = function () {
    try { var s = JSON.parse(localStorage.getItem(KALIT) || 'null'); return s && s.k && Date.now() - s.v < 9 * 60000 ? s : null; } catch (e) { return null; }
  }, ochir = function () { try { localStorage.removeItem(KALIT); } catch (e) {} };
  document.addEventListener('DOMContentLoaded', function () {
    if (typeof App === 'undefined' || !App.pollSession || !App.prepTelegramLogin) return;
    var davom = oqi(), poll = App.pollSession, prep = App.prepTelegramLogin, bekor = App.cancelTelegramLogin, tugat = App.finishLogin;
    App.pollSession = function () {
      var s = oqi();
      if (this.sessionToken && !(s && s.k === this.sessionToken)) try { localStorage.setItem(KALIT, JSON.stringify({ k: this.sessionToken, v: Date.now(), n: sessionStorage.getItem('oson_intent') || '' })); } catch (e) {}
      return poll.apply(this, arguments);
    };
    App.prepTelegramLogin = function () {
      var s = davom; davom = null;
      if (!s || this.isAuthed()) return prep.apply(this, arguments);
      this.sessionToken = s.k;
      try { if (s.n) sessionStorage.setItem('oson_intent', s.n); } catch (e) {}      // "Yangi polis" bosib kirgan bo'lsa, o'sha ariza ochiladi
      var men = this;
      return Promise.resolve().then(function () { men.renderTelegramWaiting(); men.pollSession(); });
    };
    App.cancelTelegramLogin = function () { ochir(); return bekor.apply(this, arguments); };
    App.finishLogin = function () { ochir(); return tugat.apply(this, arguments); };
  });
})();
