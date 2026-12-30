/* ============================================================
   API client — barcha backend so'rovlari
   ============================================================ */

function clientToken() { return localStorage.getItem(LS.CLIENT_TOKEN); }
function adminToken()  { return localStorage.getItem(LS.ADMIN_TOKEN); }

async function req(path, { method = 'GET', body = null, token = null, isForm = false, timeout = 15000 } = {}) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  let payload = body;
  if (body && !isForm) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout); // default 15s; sekin amallar uzunroq beradi
  try {
    res = await fetch(`${API}${path}`, { method, headers, body: payload, signal: ctrl.signal });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === 'AbortError') {
      throw new Error("Server javob bermayapti. Internetni tekshirib, qaytadan urinib ko'ring.");
    }
    throw new Error("Internetga ulanishda xatolik. Qaytadan urinib ko'ring.");
  }
  clearTimeout(timer);
  let data = null;
  const text = await res.text();
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    // Token bilan yuborilgan so'rov 401 qaytarsa — sessiya tugagan/yaroqsiz
    if (res.status === 401 && token) {
      try { window.dispatchEvent(new CustomEvent('oson:session-expired')); } catch (e) {}
    }
    const msg = (data && (data.message || data.error)) || `Xatolik (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/* ---------- MIJOZ AUTH ----------
   Mijoz ma'lumotiga oid har bir so'rov token bilan ketadi. Telefon raqami
   URL'da turadi, lekin u sir emas — server token egasi shu telefonning
   egasi ekanini tekshiradi. */
function deviceId() {
  try {
    let v = localStorage.getItem('oson_dev');
    if (!v) localStorage.setItem('oson_dev', v = Math.random().toString(36).slice(2, 12) + Date.now().toString(36));
    return v;
  } catch (e) { return ''; }
}
const ClientAPI = {
  sendCode: (phone) => req('/user-auth/send-code', { method:'POST', body:{ phone } }),
  verify:   (phone, code) => req('/user-auth/verify', { method:'POST', body:{ phone, code } }),
  startSession: () => req('/user-auth/start-session', { method:'POST', body:{} }),
  telegramWebApp: (initData) => req('/user-auth/telegram-webapp', { method:'POST', body:{ initData } }),
  checkSession: (token) => req('/user-auth/session/' + encodeURIComponent(token)),
  // doc — qaysi hujjat (tex_front, owner_passport...): o'qilmay qolsa adminga aniq xabar borishi uchun.
  // Token ixtiyoriy: mijoz kirgan bo'lsa, xabarda kimligi ko'rinadi.
  ocr: (dataUrl, type, doc) => {
    const fd = new FormData();
    fd.append('image', dataURLtoBlob(dataUrl), 'photo.jpg');
    fd.append('type', type || 'texpassport');
    if (doc) fd.append('doc', doc);
    return req('/ocr', { method:'POST', body: fd, isForm:true, token: clientToken() || null, timeout: 45000 });
  },
  // Hujjat rasmidan amal qilish muddati: rasm serverda saqlanmaydi
  ocrDate: (dataUrl, kind, plate) => {
    const fd = new FormData();
    fd.append('image', dataURLtoBlob(dataUrl), 'photo.jpg');
    fd.append('kind', kind); fd.append('plate', plate || '');
    return req('/ocr/date', { method:'POST', body: fd, isForm:true, token: clientToken() || null, timeout: 45000 });
  },
  // Kirmagan mehmon ham yozadi: qurilma belgisi (tasodifiy) faqat xabarlar sonini cheklash uchun
  aiStatus: () => req('/ai-operator/status', { token: clientToken() || null }),
  aiChat:   (body) => req('/ai-operator/chat', { method:'POST', body: { ...body, device: deviceId() }, token: clientToken() || null, timeout: 20000 }),
  aiHuman:  (body) => req('/ai-operator/human', { method:'POST', body, token: clientToken() }),
  settings: () => req('/settings'),
  statsPublic: () => req('/stats/public'),
  saveDraftServer: (phone, step) => req(`/client/${encodeURIComponent(phone)}/draft`, { method:'POST', body:{ step }, token: clientToken() }),
  clearDraftServer: (phone) => req(`/client/${encodeURIComponent(phone)}/draft`, { method:'DELETE', token: clientToken() }),
  me:       () => req('/user-auth/me', { token: clientToken() }),
  updateMe: (data) => req('/user-auth/me', { method:'PATCH', body:data, token: clientToken() }),

  myApps:   (phone) => req(`/apps/client/${encodeURIComponent(phone)}`, { token: clientToken() }),
  appDetail:(id) => req(`/apps/${id}`, { token: clientToken() }),
  messages: (id) => req(`/apps/${id}/messages`, { token: clientToken() }),
  priceConsent: (id, amount, accept) => req(`/apps/${id}/price-consent`, { method:'POST', body:{ amount, accept }, token: clientToken() }),
  ownerPassport: (id, p) => {
    const fd = new FormData();
    fd.append('owner_seria', p.seria); fd.append('owner_jshshir', p.jshshir);
    if (p.photo) fd.append('photo_owner_passport', dataURLtoBlob(p.photo), 'egasi.jpg');
    return req(`/apps/${id}/owner-passport`, { method:'POST', body: fd, isForm: true, token: clientToken(), timeout: 60000 });
  },
  // Mijozning o'z arizasi ustidagi amali: cancel, delete, retry, owner-same
  appAction: (id, act) => req(`/apps/${id}/${act}`, { method:'POST', body:{}, token: clientToken(), timeout: 30000 }),
  driverLicense: (id, list) => {
    const fd = new FormData();
    fd.append('items', JSON.stringify(list.map(x => ({ n: x.n, license: x.license, date: x.date }))));
    list.forEach(x => { if (x.photo) fd.append(`photo_license_${x.n}`, dataURLtoBlob(x.photo), 'guvohnoma.jpg'); });
    return req(`/apps/${id}/driver-license`, { method:'POST', body: fd, isForm: true, token: clientToken(), timeout: 90000 });
  },
  // Bazada topilmagan haydovchi, mashina yoki eski polis: hujjatga qarab tekshirilgan qiymatlar
  check: (id, values) => req(`/apps/${id}/check`, { method:'POST', body:{ values }, token: clientToken(), timeout: 30000 }),
  // Robot qayta so'ragan texpasport: bitta tomonining rasmi (photo, side) yoki yozilgan ma'lumot (values)
  texPhoto: (id, { photo, side, values }) => {
    const fd = new FormData();
    if (photo) { fd.append('side', side); fd.append('photo_tex', dataURLtoBlob(photo), 'texpasport.jpg'); }
    if (values) fd.append('values', JSON.stringify(values));
    return req(`/apps/${id}/tex-photo`, { method:'POST', body: fd, isForm: true, token: clientToken(), timeout: 90000 });
  },
  benefit: (id, photo) => {
    const fd = new FormData();
    fd.append('use', photo ? '1' : '0');
    if (photo) fd.append('photo_benefit', dataURLtoBlob(photo), 'guvohnoma.jpg');
    return req(`/apps/${id}/benefit`, { method:'POST', body: fd, isForm: true, token: clientToken(), timeout: 60000 });
  },
  // `text` + `client_phone` — eski backend (#64 gacha) shularni o'qiydi; yangisi `message` va
  // tokenni ishlatadi (telefonni e'tiborsiz qoldiradi). Ikkalasi bilan ham ishlashi uchun hammasini yuboramiz.
  sendMessage: (id, message, phone) => req(`/apps/${id}/client-message`, { method:'POST', body:{ text: message, message, client_phone: phone }, token: clientToken() }),

  // Taklif bonusi (mijoz)
  refConfig:   () => req('/referral/config'),
  refUser:     (phone) => req(`/referral/user/${encodeURIComponent(phone)}`, { token: clientToken() }),

  // Mashinalarim: muddatlar, yangilash
  cars:      () => req('/garage', { token: clientToken() }),
  saveCar:   (plate, body) => req(`/garage/${encodeURIComponent(plate)}`, { method:'PUT', body, token: clientToken() }),
  removeCar: (plate) => req(`/garage/${encodeURIComponent(plate)}`, { method:'DELETE', token: clientToken() }),
  renewCars: (plates) => req('/garage/renew', { method:'POST', body:{ plates }, token: clientToken(), timeout: 60000 }),

  // Avto signal va QR stiker
  signals:        () => req('/signal', { token: clientToken() }),
  signalSend:     (plate, kind) => req('/signal', { method:'POST', body:{ plate, kind }, token: clientToken() }),
  signalAnswer:   (id, reply) => req(`/signal/${encodeURIComponent(id)}/reply`, { method:'POST', body:{ reply }, token: clientToken() }),
  signalOff:      (off) => req('/signal/off', { method:'PUT', body:{ off }, token: clientToken() }),
  signalReplyOf:  (code) => req(`/signal/r/${encodeURIComponent(code)}`),
  signalCodeInfo: (code) => req(`/signal/c/${encodeURIComponent(code)}`),
  signalCode:     (code, kind) => req(`/signal/c/${encodeURIComponent(code)}`, { method:'POST', body:{ kind } }),
  sticker:        (plate, fresh) => req('/signal/sticker', { method:'POST', body:{ plate, fresh: !!fresh }, token: clientToken() }),

  // Bonusni kartaga olish
  payoutRequest: (card, holder, sure) => req('/referral/payout', { method:'POST', body:{ card, holder, sure }, token: clientToken() }),
  payoutCancel:  () => req('/referral/payout', { method:'DELETE', token: clientToken() }),
  payoutConfirm: (id, ok) => req(`/referral/payout/${id}/confirm`, { method:'POST', body:{ ok }, token: clientToken() }),

  // Bonus g'ildiragi: natija serverdan keladi, takror so'rov ham o'shani qaytaradi
  wheelSpin: (id) => req(`/referral/wheel/${encodeURIComponent(id)}`, { method:'POST', body:{}, token: clientToken() }),

  // Web Push (brauzer bildirishnomasi)
  vapidPublic: () => req('/client/vapid-public'),
  webPushSubscribe: (phone, sub) => req(`/client/${encodeURIComponent(phone)}/web-push-subscribe`, { method:'POST', body:{ subscription: sub }, token: clientToken() }),

  notifications: (phone) => req(`/client/${encodeURIComponent(phone)}/notifications`, { token: clientToken() }),
  markRead: (phone) => req(`/client/${encodeURIComponent(phone)}/notifications/mark-read`, { method:'POST', token: clientToken() }),

  // Ariza yuborish (multipart FormData)
  // Token ixtiyoriy: backend uni ariza tizimga kirgan mijozdan kelganini bilish uchun ishlatadi (avto-rejimlar uchun)
  submitApp: (formData) => req('/apps', { method:'POST', body: formData, isForm: true, token: clientToken() || null, timeout: 120000 }),

  // Mijoz sharhi (polis tayyor bo'lgach)
  submitReview: (data) => req('/reviews', { method:'POST', body: data }),
};

/* ---------- ADMIN AUTH ---------- */
const AdminAPI = {
  login: (username, password) => req('/auth/login', { method:'POST', body:{ username, password } }),
  // Bosh admin: Telegram orqali kirish
  tgStart: () => req('/auth/tg/start', { method:'POST', body:{} }),
  tgCheck: (id) => req('/auth/tg/check', { method:'POST', body:{ id } }),
  tgWebApp: (initData) => req('/auth/tg/webapp', { method:'POST', body:{ initData } }),
  login2fa: (challenge, code) => req('/auth/login/2fa', { method:'POST', body:{ challenge, code } }),
  me:    () => req('/auth/me', { token: adminToken() }),
  setWorkStatus: (status) => req('/auth/work-status', { method:'PATCH', body:{ status }, token: adminToken() }),

  aiAdmin:   () => req('/ai-operator/admin', { token: adminToken() }),
  aiUnblock: (id) => req(`/ai-operator/unblock/${id}`, { method:'POST', token: adminToken() }),
  aiResolve: (id, body) => req(`/ai-operator/questions/${id}`, { method:'POST', body, token: adminToken() }),
  aiDrop:    (id) => req(`/ai-operator/questions/${id}`, { method:'DELETE', token: adminToken() }),
  aiTeach:   (body) => req('/ai-operator/learned', { method:'POST', body, token: adminToken() }),
  aiForget:  (id) => req(`/ai-operator/learned/${id}`, { method:'DELETE', token: adminToken() }),

  allApps:  () => req('/apps?limit=5000', { token: adminToken(), timeout: 30000 }),
  appDetail:(id) => req(`/apps/${id}`, { token: adminToken() }),
  approve:  (id) => req(`/apps/${id}/approve`, { method:'POST', token: adminToken() }),
  reject:   (id, reason) => req(`/apps/${id}/reject`, { method:'POST', body:{ reason }, token: adminToken() }),
  paymentLink: (id, payload) => req(`/apps/${id}/payment-link`, { method:'POST', body: payload, token: adminToken() }),
  setStatus: (id, status) => req(`/apps/${id}/status`, { method:'PATCH', body:{ status }, token: adminToken() }),
  message:   (id, message) => req(`/apps/${id}/message`, { method:'POST', body:{ text: message, message }, token: adminToken() }),
  // finalize multipart (policy_file)
  finalize:  (id, formData) => req(`/apps/${id}/finalize`, { method:'POST', body: formData, isForm:true, token: adminToken() }),
  messages:  (id) => req(`/apps/${id}/messages`, { token: adminToken() }),
  // ERSP robot (online.myinsurance.uz): holat va shartnoma yaratish. Robot 1-2 daqiqa ishlashi mumkin
  erspStatus: () => req('/ersp/status', { token: adminToken() }),
  erspCreate: (id, dryRun) => req(`/ersp/apps/${id}/create`, { method:'POST', body: dryRun ? { dryRun: true } : {}, token: adminToken(), timeout: 180000 }),
  logView:   (id) => req(`/apps/${id}/log-view`, { method:'POST', token: adminToken() }),

  // --- Xodimlar boshqaruvi ---
  staffList:   () => req('/admins', { token: adminToken() }),
  staffCreate: (data) => req('/admins', { method:'POST', body:data, token: adminToken() }),
  staffUpdate: (id, data) => req(`/admins/${id}`, { method:'PATCH', body:data, token: adminToken() }),
  staffStatus: (id, status) => req(`/admins/${id}/account-status`, { method:'PATCH', body:{ status }, token: adminToken() }),
  staffDelete: (id) => req(`/admins/${id}`, { method:'DELETE', token: adminToken() }),

  // --- Sozlamalar ---
  settings:        () => req('/settings/admin', { token: adminToken() }),
  setMaintenance:  (enabled, message) => req('/settings/maintenance', { method:'POST', body:{ enabled, message }, token: adminToken() }),
  setRenewal:      (enabled, message) => req('/settings/renewal-toggle', { method:'POST', body:{ enabled, message }, token: adminToken() }),
  setSetting:      (key, value) => req('/settings', { method:'PATCH', body:{ [key]: value }, token: adminToken() }),

  // --- Xodim bonus stavkalari (hudud x avto) ---
  bonusRatesConfig:    () => req('/payroll/commission-config', { token: adminToken() }),
  bonusRatesSave:      (config) => req('/payroll/commission-config', { method:'PUT', body:{ config }, token: adminToken() }),

  // --- Referral bonus (admin) ---
  refConfig:     () => req('/referral/admin/config', { token: adminToken() }),
  refSaveConfig: (cfg) => req('/referral/admin/config', { method:'PATCH', body: cfg, token: adminToken() }),
  refOverview:   (q) => req('/referral/admin/overview' + (q ? `?q=${encodeURIComponent(q)}` : ''), { token: adminToken() }),
  refRating:     (q) => req('/referral/admin/rating' + (q ? `?q=${encodeURIComponent(q)}` : ''), { token: adminToken() }),
  payouts:       () => req('/referral/admin/payouts', { token: adminToken() }),
  payoutPay:     (id, file, last4) => {
    const fd = new FormData();
    fd.append('last4', last4 || ''); fd.append('receipt', file);
    return req(`/referral/admin/payouts/${id}/pay`, { method:'POST', body: fd, isForm:true, token: adminToken(), timeout: 60000 });
  },
  payoutReject:  (id, reason) => req(`/referral/admin/payouts/${id}/reject`, { method:'POST', body:{ reason }, token: adminToken() }),
  wheelList:     () => req('/referral/admin/wheel', { token: adminToken() }),
  lostDiscounts: () => req('/referral/admin/discounts', { token: adminToken() }),
  discountReturn: (id) => req(`/referral/admin/discounts/${encodeURIComponent(id)}/return`, { method:'POST', token: adminToken() }),
  askCard:       (phone) => req(`/referral/admin/ask-card/${encodeURIComponent(phone)}`, { method:'POST', token: adminToken() }),
  refPayout:     (phone) => req(`/referral/admin/payout/${encodeURIComponent(phone)}`, { method:'POST', token: adminToken() }),

  // --- Ommaviy xabar (broadcast) ---
  broadcastList:   () => req('/broadcast/admin', { token: adminToken() }),
  broadcastSend:   (formData) => req('/broadcast/admin', { method:'POST', body: formData, isForm:true, token: adminToken(), timeout: 60000 }),
  broadcastDelete: (id) => req(`/broadcast/admin/${id}`, { method:'DELETE', token: adminToken() }),

  // --- Zaxira nusxa (backup) ---
  backupList: () => req('/backup/list', { token: adminToken() }),
  backupRun:  () => req('/backup/run', { method:'POST', token: adminToken(), timeout: 30000 }),
  backupDownload: async (name) => {
    const res = await fetch(`${API_BASE}/api/backup/download/${encodeURIComponent(name)}`, {
      headers: { Authorization: `Bearer ${adminToken()}` },
    });
    if (!res.ok) throw new Error('Yuklab bo\'lmadi (' + res.status + ')');
    return res.blob();
  },

  // --- Brauzer xatolari (monitoring) ---
  clientErrors:      (days) => req('/client-errors/admin?days=' + (days || 7), { token: adminToken() }),
  clientErrorsClear: () => req('/client-errors/admin', { method:'DELETE', token: adminToken() }),

  // --- Mijoz sharhlari (moderatsiya) ---
  reviewsList:   () => req('/reviews/admin', { token: adminToken() }),
  reviewApprove: (id) => req(`/reviews/admin/${id}/approve`, { method:'POST', token: adminToken() }),
  reviewReject:  (id) => req(`/reviews/admin/${id}/reject`, { method:'POST', token: adminToken() }),
};

/* ---------- GROSS ROBOT (osago.gross.uz) ---------- */
// Gross amallari brauzer avtomatlashtirish (proksi orqali) — sekin, uzun timeout kerak
const GROSS_TIMEOUT = 120000; // 120s
const GrossAPI = {
  status:      () => req('/gross/status', { token: adminToken() }),
  check:       () => req('/gross/check', { method:'POST', token: adminToken(), timeout: GROSS_TIMEOUT }),
  loginStart:  () => req('/gross/login/start', { method:'POST', token: adminToken(), timeout: GROSS_TIMEOUT }),
  loginSubmit: (captcha) => req('/gross/login/submit', { method:'POST', body:{ captcha }, token: adminToken(), timeout: GROSS_TIMEOUT }),
  logout:      () => req('/gross/logout', { method:'POST', token: adminToken(), timeout: GROSS_TIMEOUT }),
  job:         (id) => req(`/gross/apps/${id}/job`, { token: adminToken() }),
  lookup:      (id, fields) => req(`/gross/apps/${id}/lookup`, { method:'POST', body: fields, token: adminToken(), timeout: GROSS_TIMEOUT }),
  confirm:     (id) => req(`/gross/apps/${id}/confirm`, { method:'POST', token: adminToken(), timeout: GROSS_TIMEOUT }),
};

// Skrinshot/upload yo'lini to'liq URL ga aylantirish
function grossFileUrl(p) {
  if (!p) return '';
  if (/^(https?:|data:)/.test(p)) return p;
  return `${API_BASE}${p.startsWith('/') ? '' : '/'}${p}`;
}
