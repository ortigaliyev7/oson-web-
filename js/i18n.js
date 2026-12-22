/* ============================================================
   TIL (UZ / RU) — o'zbekcha matnni ruschaga almashtiruvchi lug'at
   Butun ilovada emas, asosiy oqim (bosh sahifa, dashboard, ariza
   to'ldirish, holat, navigatsiya) uchun. Lug'atda yo'q matn
   o'zbekcha qoladi (xavfsiz fallback).
   ============================================================ */

const UZ_RU = {
  // Pastki navigatsiya / umumiy
  'Asosiy': 'Главная',
  'Arizalar': 'Заявки',
  'Xabar': 'Уведомления',
  'Profil': 'Профиль',
  'Orqaga': 'Назад',
  'Kirish': 'Войти',
  'Chiqish': 'Выйти',
  'Saqlash': 'Сохранить',
  'Bekor': 'Отмена',
  'Yopish': 'Закрыть',
  'Yuborish': 'Отправить',
  'Davom etish': 'Продолжить',
  "Qaytadan urinib ko'ring": 'Попробуйте ещё раз',

  // Landing
  'Imkoniyatlar': 'Возможности',
  'Qanday ishlaydi': 'Как это работает',
  'Aloqa': 'Контакты',

  // Login / OTP
  'Telefon raqamingiz': 'Ваш номер телефона',
  "Tasdiqlash kodi": 'Код подтверждения',
  'Kodni kiriting': 'Введите код',
  'Kod yuborildi': 'Код отправлен',
  "Ro'yxatdan o'tish": 'Регистрация',

  // Dashboard
  'Yangi ariza': 'Новая заявка',
  "Arizalarim": 'Мои заявки',
  'Bonus': 'Бонус',
  'Yordam': 'Помощь',
  "Ma'lumotlarni tahrirlash": 'Редактировать данные',
  'Ism va aloqa': 'Имя и контакты',
  'Barcha arizalar': 'Все заявки',
  'Savol va aloqa': 'Вопросы и связь',

  // Ariza oqimi (flow)
  'Ariza turi': 'Тип заявки',
  'Yangi polis': 'Новый полис',
  'Yangilash': 'Продление',
  'Texpasport': 'Техпаспорт',
  'Avto turi': 'Тип авто',
  'Yengil avto': 'Легковой авто',
  'Yuk avto': 'Грузовой авто',
  'Hudud': 'Регион',
  'Muddat': "Срок",
  'Haydovchilar': 'Водители',
  "To'lov usuli": 'Способ оплаты',
  'Tasdiqlash': 'Подтверждение',
  'Arizani tasdiqlang': 'Подтвердите заявку',
  "Ma'lumotlarni tekshiring": 'Проверьте данные',
  'Arizani yuborish': 'Отправить заявку',
  'Davlat raqami': 'Гос. номер',
  "To'lov": 'Оплата',
  'Jami narx': 'Итоговая цена',
  "Polis kim uchun?": 'Для кого полис?',
  "O'zim uchun": 'Для себя',
  'Boshqa odam uchun': 'Для другого человека',
  'Avtomobil turi': 'Тип автомобиля',
  'Eski polis': 'Старый полис',
  'Texpassport': 'Техпаспорт',
  'qadam': 'шаг',
  'Operator bilan chat': 'Чат с оператором',

  // Holat sahifasi
  'Ariza holati': 'Статус заявки',
  'Ariza raqami': 'Номер заявки',
  'Holat': 'Статус',
  'Tayyor!': 'Готово!',
  "Polisingiz tayyor — yuklab oling": 'Ваш полис готов — скачайте его',
  'Rad etildi': 'Отклонено',
  'Jarayonda': 'В процессе',
  'Arizangiz ko\'rib chiqilmoqda': 'Ваша заявка рассматривается',
  'Polis hujjati': 'Документ полиса',
  "Yuklab olish": 'Скачать',
  'Jarayon bosqichlari': 'Этапы процесса',
  "Operator bilan bog'lanish": 'Связаться с оператором',
  'Xizmatimizni baholang': 'Оцените наш сервис',

  // Bildirishnomalar
  'Bildirishnomalar': 'Уведомления',
  "Bildirishnoma yo'q": 'Нет уведомлений',

  // Profil
  "Ko'rinish": 'Оформление',
  'Rang': 'Цвет',
  'Til': 'Язык',

  // Bosh sahifa (landing)
  "O'zbekistonda raqamli sug'urta": 'Цифровое страхование в Узбекистане',
  "Avto sug'urta": 'Автостраховка',
  'bir necha daqiqada': 'за несколько минут',
  "Bir surat. Bir to'lov. Polis tayyor.": 'Один снимок. Одна оплата. Полис готов.',
  "Ofisga borib navbatda turmang. Hujjatni suratga oling, biz polisingizni rasmiylashtiramiz va to'g'ridan-to'g'ri sug'urta kompaniyasiga davlat narxida to'laysiz.":
    'Не стойте в очереди в офисе. Сфотографируйте документ — мы оформим ваш полис, а вы оплатите напрямую страховой компании по государственной цене.',
  'Boshlash': 'Начать',
  'daq': 'мин',
  "O'rtacha vaqt": 'Среднее время',
  'ta': '',
  'Barcha hudud': 'Все регионы',
  'Xavfsiz': 'Безопасно',
  "To'lov qabul qilindi": 'Оплата принята',
  'daqiqada': 'минуты',
  'Hammasi bitta ilovada': 'Всё в одном приложении',
  "Sug'urta rasmiylashtirish uchun kerak bo'lgan barcha narsa — qulay va tez": 'Всё необходимое для оформления страховки — удобно и быстро',
  'Telegram orqali kirish': 'Вход через Telegram',
  "Telefon raqamingizni ulang — tasdiqlash kodi avtomatik keladi. SMS to'lovsiz va parolsiz.": 'Привяжите номер телефона — код подтверждения придёт автоматически. Без платных SMS и паролей.',
  'Suratga oling': 'Сфотографируйте',
  "Texpassport rasmini oling — ma'lumotlar avtomatik aniqlanadi. Qo'lda kiritish shart emas.": 'Сделайте фото техпаспорта — данные определятся автоматически. Вводить вручную не нужно.',
  'Tezkor narx': 'Быстрая цена',
  "Avto turi, hudud va muddatni tanlang — narx darhol ko'rsatiladi. Yashirin to'lov yo'q.": 'Выберите тип авто, регион и срок — цена покажется сразу. Скрытых платежей нет.',
  'Bir qadamda yangilash': 'Продление в один шаг',
  "Eski polis rasmini yuklang — qolgan ma'lumotlar saqlanadi.": 'Загрузите фото старого полиса — остальные данные сохранятся.',
  "Qulay to'lov": 'Удобная оплата',
  "Payme, Click yoki bank kartasi orqali to'g'ridan-to'g'ri kompaniyaga.": 'Через Payme, Click или банковскую карту напрямую компании.',
  'PDF polis': 'PDF полис',
  "Tayyor polis PDF formatda. Xohlagan vaqtda yuklab oling va ko'rsating.": 'Готовый полис в формате PDF. Скачивайте и показывайте в любое время.',
  'Jarayon': 'Процесс',
  "To'rt oddiy qadam": 'Четыре простых шага',
  "Arizadan polisgacha — soddalashtirilgan jarayon": 'От заявки до полиса — упрощённый процесс',
  "Ariza to'ldirish": 'Заполнение заявки',
  "Avto ma'lumotlari va hujjat rasmlarini yuboring": 'Отправьте данные авто и фото документов',
  "Payme, Click yoki karta orqali to'lang": 'Оплатите через Payme, Click или картой',
  'Polisni oling': 'Получите полис',
  "Tayyor polisni PDF formatda yuklab oling": 'Скачайте готовый полис в формате PDF',
  'Hoziroq boshlang': 'Начните прямо сейчас',
  "Bir necha daqiqada sug'urta polisingizni rasmiylashtiring. Tez, qulay va ishonchli.": 'Оформите страховой полис за несколько минут. Быстро, удобно и надёжно.',
  'Ariza topshirish': 'Подать заявку',
  "O'zbekistonda avtomobil sug'urtasini onlayn rasmiylashtirish xizmati. «EVAZ» MChJ.": 'Сервис онлайн-оформления автостраховки в Узбекистане. ООО «EVAZ».',
  'Xizmatlar': 'Услуги',
  'Yangi polis': 'Новый полис',
  'Polisni yangilash': 'Продление полиса',
  'Telegram orqali yozish': 'Написать в Telegram',
  'Maxfiylik siyosati': 'Политика конфиденциальности',
  "Farg'ona viloyati, O'zbekiston": 'Ферганская область, Узбекистан',
  'Ariza': 'Заявка',

  // Login qadamlari
  "Sug'urta endi": 'Страховка теперь',
  'oson va tez': 'легко и быстро',
  'Bosh sahifa': 'Главная страница',
  'Tizimga kirish': 'Вход в систему',
  'va': 'и',
  'ni bosing': ' — нажмите эти кнопки',
  'raqamiga yuborilgan': 'отправлен на номер',
  '6 xonali kodni kiriting': 'Введите 6-значный код',
  'Kod olish': 'Получить код',
  'Telefon bilan kirish': 'Вход по телефону',
  'Telefon raqam': 'Номер телефона',
  'Kod Telegram orqali keladi': 'Код придёт через Telegram',

  // Dashboard
  'Assalomu alaykum,': 'Здравствуйте,',
  "Sug'urta polisini rasmiylashtiring": 'Оформите страховой полис',
  "Bir necha daqiqada, ofisga bormasdan": 'За несколько минут, не выходя из дома',
  "3-5 daqiqada to'ldiring": 'Заполните за 3-5 минут',
  "Sug'urta olish uchun shu yerdan boshlang!": 'Начните оформление страховки отсюда!',
  'DAROMAD': 'ДОХОД',
  "Do'stingizni taklif qiling — pul ishlang!": 'Пригласите друга — зарабатывайте!',
  'Bu — sizning shaxsiy daromad manbaingiz': 'Это ваш личный источник дохода',
  "Havolangizni do'stingizga yuboring": 'Отправьте свою ссылку другу',
  "Do'stingiz sug'urta arizasini to'ldiradi": 'Друг заполнит заявку на страховку',
  "To'lov qilib, ariza yakunlangach": 'После оплаты и завершения заявки',
  'sizga bonus tushadi': 'вам придёт бонус',
  'Holatlarni kuzating': 'Отслеживайте статусы',
  'Yangiliklar': 'Новости',
  'Tez yangilash': 'Быстрое продление',
  'Sozlamalar': 'Настройки',
  '100% xavfsiz': '100% безопасно',
  "Ma'lumotlaringiz shifrlangan kanallar orqali himoyalangan": 'Ваши данные защищены зашифрованными каналами',

  // Ariza to'ldirish qadamlari
  'Qanday ariza?': 'Какая заявка?',
  'Yangi polis yoki mavjudini yangilash': 'Новый полис или продление существующего',
  'Birinchi marta rasmiylashtirish': 'Оформление в первый раз',
  'Eski polis asosida tez yangilash': 'Быстрое продление на основе старого полиса',
  'Avtomobil turini tanlang': 'Выберите тип автомобиля',
  "Sug'urta narxi turga bog'liq": 'Цена страховки зависит от типа',
  'Hududingizni tasdiqlang': 'Подтвердите ваш регион',
  "Davlat raqamidan avtomatik aniqlandi — noto'g'ri bo'lsa o'zgartiring": 'Определён автоматически по гос. номеру — если неверно, измените',
  "Avtomobil ro'yxatdan o'tgan hudud": 'Регион регистрации автомобиля',
  "Sug'urta muddati": 'Срок страховки',
  'Muddat va qoplamani tanlang': 'Выберите срок и покрытие',
  "Avtomobil ma'lumotlari": 'Данные автомобиля',
  "Texpassport rasmini oling — ma'lumotlar avtomatik aniqlanadi": 'Сфотографируйте техпаспорт — данные определятся автоматически',
  'Eski polisingiz': 'Ваш старый полис',
  'Mavjud polis rasmini yuklang (1 ta rasm)': 'Загрузите фото текущего полиса (1 фото)',
  'Avtomobil egasi': 'Владелец автомобиля',
  "Qo'shimcha haydovchilar": 'Дополнительные водители',
  "Cheklanmagan sug'urta — avtomobil egasining pasporti (yoki ID kartasi) suratga olinadi": 'Неограниченная страховка — фотографируется паспорт (или ID-карта) владельца',
  "Ixtiyoriy — yangi haydovchi qo'shmoqchi bo'lsangiz, hujjatini yuklang (5 tagacha)": 'Необязательно — если хотите добавить водителя, загрузите его документ (до 5)',
  "Cheklangan sug'urta — har bir haydovchi hujjati suratga olinadi (5 tagacha)": 'Ограниченная страховка — фотографируется документ каждого водителя (до 5)',
  "Haydovchi qo'shish": 'Добавить водителя',
  "To'lov usulini tanlang": 'Выберите способ оплаты',
  "Sug'urta kompaniyasiga to'lov": 'Оплата страховой компании',
  'Mijoz telefon raqami': 'Номер телефона клиента',
  'Mijoz ismi': 'Имя клиента',
  'ixtiyoriy': 'необязательно',
  "Do'stingiz yoki boshqa odam uchun polis — uning raqamini kiriting": 'Полис для друга или другого человека — введите его номер',
  'Yangilash': 'Продление',
  'Avtomobil': 'Автомобиль',
  'Bonus chegirma': 'Бонусная скидка',
  "Yuborish orqali siz ma'lumotlaringiz to'g'riligini tasdiqlaysiz": 'Отправляя, вы подтверждаете достоверность своих данных',

  // Holat sahifasi
  "Iltimos, qaytadan ariza yuboring": 'Пожалуйста, отправьте заявку заново',
  "Arizangiz ko'rib chiqilmoqda": 'Ваша заявка рассматривается',
  'Yuklab olish': 'Скачать',
  "To'lov uchun SMS orqali havola yuborildi — telefoningizni tekshiring": 'Ссылка для оплаты отправлена по SMS — проверьте телефон',
  "To'lovni amalga oshirish": 'Оплатить',
  'Narxni tasdiqlang': 'Подтвердите цену',

  // Ariza oqimi va bosh sahifa (js/flow.js)
  "orqali to'lash": '— оплатить',
  "Mashina raqami o'qildi — endi orqa tomonini oling": 'Номер машины считан — теперь снимите обратную сторону',
  "Pasport seriyasi o'qildi — ID karta bo'lsa, orqa tomonini ham oling": 'Серия паспорта считана — если это ID-карта, снимите и обратную сторону',
  'Amaldagi polis': 'Действующий полис',
  'Tez tugaydi': 'Скоро закончится',
  'Faol': 'Активен',
  'gacha': '(до)',
  'kun qoldi': 'дней осталось',
  'Yakunlangan': 'Завершённые',
  'muddati tugagan': 'срок истёк',
  "Operator qo'shimcha hujjat so'radi — quyidagi tugma orqali bog'laning": 'Оператор запросил документ — свяжитесь по кнопке ниже',
  'Bonus balansi': 'Бонусный баланс',
  "Do'stlarni taklif qiling": 'Пригласите друзей',
  'Ish vaqtimiz hozircha yakunlandi': 'Рабочее время пока закончилось',
  'Hozir ish vaqtimiz tugagan.': 'Сейчас нерабочее время.',
  'Tushunarli': 'Понятно',
  'Polisni yangilash hozircha to\'xtatilgan. Yangi polis rasmiylashtirishingiz mumkin': 'Продление временно приостановлено. Можно оформить новый полис',
  'Eski polisni yangilash': 'Продлить старый полис',
  'Faqat eski polis rasmi kerak': 'Нужно только фото старого полиса',
  'Yangi polis olish': 'Оформить новый полис',
  'Texpasport va pasport rasmi kerak': 'Нужны фото техпаспорта и паспорта',
  'Sug\'urta olamizmi?': 'Оформим страховку?',
  'Boshlangan arizani davom ettirish': 'Продолжить начатую заявку',
  'Do\'stni taklif qiling': 'Пригласите друга',
  'Har bir polis uchun bonus oling': 'Получайте бонус за каждый полис',
  'Yordam kerakmi?': 'Нужна помощь?',
  'Operatorga yozing yoki qo\'ng\'iroq qiling': 'Напишите или позвоните оператору',
  'uydan chiqmasdan': 'не выходя из дома',
  'Hujjatni suratga oling, davlat narxida to\'lang, polisni telefonda oling.': 'Сфотографируйте документ, оплатите по госцене и получите полис на телефон.',
  'Rasmga oling': 'Сфотографируйте',
  'Hujjat rasmini yuboring — ma\'lumotni o\'zimiz o\'qiymiz': 'Отправьте фото документа — данные мы считаем сами',
  'To\'lang': 'Оплатите',
  'To\'g\'ridan-to\'g\'ri sug\'urta kompaniyasiga': 'Напрямую страховой компании',
  'Tayyor polis telefoningizga PDF bo\'lib keladi': 'Готовый полис придёт на телефон в PDF',
  'Toshkent shahri va Toshkent viloyatidan tashqari barcha viloyatlarda ishlaymiz': 'Работаем во всех областях, кроме города Ташкента и Ташкентской области',
  'Toshkent shahri va viloyati avtomobillariga hozircha xizmat ko\'rsatmaymiz': 'Автомобили Ташкента и Ташкентской области пока не обслуживаем',
  'Eski polis rasmini yuklang': 'Загрузите фото старого полиса',
  'Texpasport old tomoni rasmini yuklang': 'Загрузите фото лицевой стороны техпаспорта',
  'Davlat raqamini to\'g\'ri kiriting, masalan 40A123BC': 'Введите госномер верно, например 40A123BC',
  'Texpasport seriyasi va raqamini to\'g\'ri kiriting, masalan AAF1234567': 'Введите серию и номер техпаспорта верно, например AAF1234567',
  'Muddatni tanlang': 'Выберите срок',
  'pasport seriyasini to\'g\'ri kiriting, masalan AA1234567': 'введите серию паспорта верно, например AA1234567',
  'JSHSHIR 14 ta raqam bo\'lishi kerak': 'ПИНФЛ должен содержать 14 цифр',
  'Tashkilot STIR raqamini kiriting (9 ta raqam)': 'Введите ИНН организации (9 цифр)',
  'Kamida bitta haydovchi qo\'shing': 'Добавьте хотя бы одного водителя',
  'Haydovchilar 5 tadan ko\'p bo\'lmasin': 'Не более 5 водителей',
  'Haydovchi': 'Водитель',
  'Har bir haydovchi uchun guvohnoma seriyasini kiriting': 'Укажите серию прав для каждого водителя',
  'Rasm o\'qilmoqda — bir soniya kuting': 'Фото считывается — секунду',
  'Yuklanmoqda...': 'Загрузка...',
  'Rasm o\'qilmoqda...': 'Фото считывается...',
  'Rasmni ochib bo\'lmadi — boshqasini tanlang': 'Не удалось открыть фото — выберите другое',
  'O\'qildi — quyidagi ma\'lumotni tekshiring': 'Считано — проверьте данные ниже',
  'To\'liq o\'qilmadi — bo\'sh joyni hujjatga qarab yozing yoki qayta suratga oling': 'Считано не полностью — заполните пустое по документу или переснимите',
  'Eski polisni suratga oling': 'Сфотографируйте старый полис',
  'Eski polis rasmi': 'Фото старого полиса',
  'Polis raqami (QR-kod tagida)': 'Номер полиса (под QR-кодом)',
  'Mashina raqami': 'Номер машины',
  'Polisingiz hali amal qiladi': 'Ваш полис ещё действует',
  'Tugash sanasi': 'Дата окончания',
  'Tugashiga 30 kundan kam qolganda yangilang — hozir olsangiz, ikki polis ustma-ust tushadi.': 'Продлевайте, когда останется меньше 30 дней — иначе два полиса наложатся.',
  'Sana noto\'g\'ri o\'qilgan — rasmni almashtiraman': 'Дата считана неверно — заменю фото',
  'Texpasportni suratga oling': 'Сфотографируйте техпаспорт',
  'Old tomoni': 'Лицевая сторона',
  'Orqa tomoni': 'Обратная сторона',
  'Texpasport seriyasi va raqami': 'Серия и номер техпаспорта',
  'Yana shu mashina uchunmi?': 'Снова для этой машины?',
  'To\'ldirildi — tekshirib, davom eting': 'Заполнено — проверьте и продолжайте',
  'Yo\'q': 'Нет',
  'Qanday polis kerak?': 'Какой полис нужен?',
  'Kim haydaydi?': 'Кто будет водить?',
  'Aniq haydovchilar': 'Указанные водители',
  '5 kishigacha, arzonroq': 'До 5 человек, дешевле',
  'Istalgan odam': 'Любой человек',
  'Haydovchi cheklanmaydi': 'Без ограничения водителей',
  'Qancha muddatga?': 'На какой срок?',
  'Mashina turi': 'Тип машины',
  'Yengil': 'Легковая',
  'Yuk': 'Грузовая',
  'Davlat narxi': 'Государственная цена',
  'Pasport yoki ID karta (rasmli tomoni)': 'Паспорт или ID-карта (сторона с фото)',
  'ID kartaning orqa tomoni': 'Обратная сторона ID-карты',
  'Pasport seriyasi': 'Серия паспорта',
  'JSHSHIR': 'ПИНФЛ',
  'Haydovchilik guvohnomasi seriyasi': 'Серия водительских прав',
  'Kimlar haydaydi?': 'Кто будет водить?',
  'Mashina kimning nomida?': 'На кого оформлена машина?',
  'Egasi va haydovchilar': 'Владелец и водители',
  'Polisga yoziladigan barcha haydovchilarni kiriting': 'Укажите всех водителей для полиса',
  'Tashkilot avtomobili': 'Автомобиль организации',
  'Tashkilot STIR raqami': 'ИНН организации',
  'Egasi o\'zi ham haydaydi': 'Владелец тоже водит',
  'Eski polisdagi haydovchilar qolsin': 'Оставить водителей из старого полиса',
  'O\'chirish': 'Удалить',
  'Hammasi to\'g\'rimi?': 'Всё верно?',
  'Eski polisdagidek': 'Как в старом полисе',
  'kishi': 'чел.',
  'Hozir to\'lamaysiz. Polis yozilgach to\'lov tugmalari chiqadi': 'Сейчас платить не нужно. Кнопки оплаты появятся после оформления',
  'Paynet ilovasida 2,2% gacha keshbek': 'В приложении Paynet кешбэк до 2,2%',
  '2,2% gacha keshbek': 'Кешбэк до 2,2%',
  'Sizga bonus': 'Ваш бонус',
  'Bonusdan foydalanish': 'Использовать бонус',
  'Balans': 'Баланс',
  'Mijoz telefon raqamini to\'liq kiriting (9 raqam)': 'Введите номер клиента полностью (9 цифр)',
  'Yuborilmoqda...': 'Отправка...',
  'Yuborishda xatolik': 'Ошибка отправки',
  'Ariza qabul qilindi': 'Заявка принята',
  'Arizangiz qabul qilindi. Polis yozilgach shu yerda to\'lov tugmalari chiqadi va sizga xabar beramiz': 'Заявка принята. После оформления здесь появятся кнопки оплаты, и мы вам сообщим',
  'Ariza boshlash': 'Начать заявку',
  'Kamera': 'Камера',
  'Galereya': 'Галерея',
  'Polis seriyasi va raqami': 'Серия и номер полиса',
  'QR-kod tagida': 'под QR-кодом',
  "Polis o'qilmoqda...": 'Полис считывается...',
  "Polis o'qildi — raqamlarni tekshiring": 'Полис считан — проверьте номера',
  "Hammasi o'qilmadi — bo'sh maydonni polisga qarab to'ldiring": 'Считано не всё — заполните пустое поле по полису',
  "Polis seriyasi va raqamini to'g'ri kiriting, masalan EMIL 1234567": 'Введите серию и номер полиса верно, например EMIL 1234567',
  "Davlat raqamini to'g'ri kiriting, masalan 01A123BC": 'Введите госномер верно, например 01A123BC',
  "Sug'urta kompaniyasi hisoblagan haqiqiy narx arizadagidan farq qildi": 'Цена, рассчитанная страховой компанией, отличается от указанной в заявке',
  'Arizada': 'В заявке',
  'Haqiqiy narx': 'Фактическая цена',
  'Mashina egasining pasporti kerak': 'Нужен паспорт владельца машины',
  'Polisni yozish uchun egasining pasporti yetishmayapti': 'Для оформления полиса не хватает паспорта владельца',
  "Eski polisdagi pasport bilan egasi topilmadi. Pasport almashgan bo'lsa, hozirgisini yuboring": 'По паспорту из старого полиса владелец не найден. Если паспорт меняли, отправьте действующий',
  'Yuborilgan pasport mashina egasiniki emas. Texpasportda yozilgan odamning pasportini yuboring': 'Это паспорт не владельца машины. Отправьте паспорт человека, указанного в техпаспорте',
  'Yuborish va davom etish': 'Отправить и продолжить',
  "Pasport seriyasini to'g'ri kiriting, masalan AA1234567": 'Введите серию паспорта правильно, например AA1234567',
  'Roziman, davom etish': 'Согласен, продолжить',
  'Rozi emasman': 'Не согласен',
  'Polis yozilmoqda': 'Полис оформляется',
  'Polisingiz yozilmoqda': 'Ваш полис оформляется',
  'Odatda bir necha daqiqa oladi': 'Обычно занимает несколько минут',
  'Navbatda turibsiz': 'Вы в очереди',
  'Sug\'urta tizimi band ekan, birozdan keyin yana urinamiz': 'Система страховой занята, скоро попробуем ещё раз',
  'Hozir polisingizni yozishni boshlaymiz': 'Сейчас начнём оформлять ваш полис',
  'Ma\'lumotlar tekshirilmoqda': 'Данные проверяются',
  'Biror narsa kerak bo\'lsa, o\'zimiz yozamiz': 'Если что-то понадобится, мы сами напишем',
  'Mashina egasi': 'Владелец машины',
  'Shartnoma': 'Договор',
  'Mashina': 'Машина',
  'Tasbeh': 'Чётки',
  'Qaytadan': 'Сначала',
  'Sahifani yopsangiz ham bo\'ladi, ish to\'xtamaydi': 'Страницу можно закрыть, работа не остановится',
  'Yozib bo\'lgach, shu yerda to\'lov tugmalari chiqadi': 'После оформления здесь появятся кнопки оплаты',
  'To\'lov to\'g\'ridan-to\'g\'ri sug\'urta kompaniyasiga boradi': 'Оплата идёт напрямую страховой компании',
  'Tayyor polis shu sahifada PDF bo\'lib turadi': 'Готовый полис будет на этой странице в PDF',
  "Roziligingiz qabul qilindi. Bir necha daqiqada shu yerda to'lov tugmasi chiqadi": 'Ваше согласие принято. Через несколько минут здесь появится кнопка оплаты',
  'Rahmat! Polis yozilmoqda': 'Спасибо! Полис оформляется',
  'Javobingiz qabul qilindi': 'Ваш ответ принят',
  'Fikringizni yozing': 'Напишите отзыв',

  // STATUS_LABEL qiymatlari (config.js) — mijoz ko'radigan holat nomlari
  'Yangi': 'Новая', "Ko'rib chiqilmoqda": 'На рассмотрении', 'Biriktirildi': 'Назначена',
  'Hujjat kerak': 'Нужен документ', 'Tasdiqlandi': 'Подтверждена', "To'lov kutilmoqda": 'Ожидает оплаты',
  "To'landi": 'Оплачена', 'Polis tayyorlanmoqda': 'Полис готовится', 'Polis tayyor': 'Полис готов',
  'Yakunlandi': 'Завершена', 'Kutilmoqda': 'В ожидании',

  // Avtomobil turlari
  'Yengil avtomobil': 'Легковой автомобиль',
  'Sedan, hatchback, universal, SUV': 'Седан, хэтчбек, универсал, внедорожник',
  'Yuk avtomobili': 'Грузовой автомобиль',
  'Yuk mashinalari va tijorat transporti': 'Грузовики и коммерческий транспорт',
  'Aniqlandi': 'Определено',

  // Hududlar (viloyatlar)
  'Toshkent shahri': 'г. Ташкент',
  'Toshkent viloyati': 'Ташкентская область',
  'Sirdaryo': 'Сырдарья',
  'Jizzax': 'Джизак',
  'Samarqand': 'Самарканд',
  "Farg'ona": 'Фергана',
  'Namangan': 'Наманган',
  'Andijon': 'Андижан',
  'Qashqadaryo': 'Кашкадарья',
  'Surxondaryo': 'Сурхандарья',
  'Buxoro': 'Бухара',
  'Navoiy': 'Навои',
  'Xorazm': 'Хорезм',
  "Qoraqalpog'iston": 'Каракалпакстан',

  // Muddat (duration) kartalar
  'Mashhur': 'Популярно',
  '1 yil': '1 год',
  '6 oy': '6 месяцев',
  '20 kun': '20 дней',
  'Cheklovli': 'С ограничением',
  'Cheklovsiz': 'Без ограничения',

  // Soddalashtirilgan oqim
  'Yana shu avtomobil uchunmi?': 'Снова для этого автомобиля?',
  'Oldingi arizangiz': 'Ваша прошлая заявка',
  "Oldingi arizadagi ma'lumotlar to'ldiriladi — rasm qayta shart emas": 'Данные заполнятся из прошлой заявки — фото заново не нужно',
  "Ha, to'ldirilsin": 'Да, заполнить',
  "Yo'q, boshqa avto": 'Нет, другой авто',
  "Oldingi ma'lumotlar to'ldirildi — tekshiring": 'Данные из прошлой заявки заполнены — проверьте',
  "Oldingi arizadan to'ldirildi — tekshirib, davom eting. Rasm shart emas": 'Заполнено из прошлой заявки — проверьте и продолжайте. Фото не обязательно',
  'Eski polisni yangilaysizmi? Eski polis rasmi bilan tezroq': 'Продлеваете полис? Быстрее — по фото старого полиса',
  "o'zgartirish uchun bosing": 'нажмите, чтобы изменить',
  "o'zgartirish": 'изменить',
  'Cheklovsiz — istalgan haydovchi boshqarishi mumkin': 'Без ограничения — управлять может любой водитель',
  'Qisqa muddat kerakmi? 6 oy yoki 20 kun': 'Нужен короткий срок? 6 месяцев или 20 дней',
  'Raqamni ulash': 'Привязать номер',
  // Telegram Mini App
  "Telegram raqamingizni ulang — bir marta tasdiqlaysiz, keyin avtomatik kirasiz": 'Привяжите номер Telegram — подтвердите один раз, дальше вход автоматический',
  "Raqamingiz faqat kirish va arizalaringizni sizga ko'rsatish uchun ishlatiladi.": 'Номер используется только для входа и показа ваших заявок.',
  'Raqamingiz ulanmoqda...': 'Привязываем ваш номер...',
  // AI operator va namunalar
  'Rasm chiqmayapti': 'Фото не получается', 'Qanday suratga olaman?': 'Как сфотографировать?', 'JSHSHIR qayerda yozilgan?': 'Где найти ПИНФЛ?',
  'Polis raqami qayerda?': 'Где номер полиса?', 'Texpasport raqami qayerda?': 'Где номер техпаспорта?', 'Cheklovli va cheklovsiz farqi nima?': 'Чем отличается полис без ограничения?',
  'Narxi qancha?': 'Сколько стоит?', "To'lov qanday qilinadi?": 'Как оплатить?', 'Qanday hujjatlar kerak?': 'Какие документы нужны?',
  "Qachon tayyor bo'ladi?": 'Когда будет готово?', 'Bu xavfsizmi?': 'Это безопасно?', 'Operator kerak': 'Нужен оператор',
  "O'zingiz yoza olmaysizmi?": "Сложно заполнить самому?",
  "AI operator siz bilan gaplashib, to'ldirib beradi": "ИИ-оператор заполнит всё в переписке",
  "AI operator": "ИИ-оператор",
  "Xabar yozing": "Напишите сообщение",
  "Assalomu alaykum! Men AI operatorman. Savollarimga javob bering, rasmlarni yuboring — arizani o'zim to'ldiraman.": "Здравствуйте! Я ИИ-оператор. Отвечайте на вопросы и присылайте фото — заявку заполню сам.",
  "Mavzudan tashqari xabarlar ko'paygani uchun AI o'chirildi. Yana yoqiladi:": "ИИ отключён из-за сообщений не по теме. Снова включится:",
  "Arizani quyidagi tugmalar bilan o'zingiz davom ettiring.": "Продолжайте заявку сами с помощью кнопок ниже.",
  "Hozir tugmalar orqali davom etamiz — savolingiz bo'lsa, operatorga yozing.": "Сейчас продолжаем кнопками — с вопросами пишите оператору.",
  "Savol yoki javob yozing...": "Вопрос или ответ...",
  "Raqamni shu yerga yozing...": "Впишите номер сюда...",
  "Javob yozilmoqda": "Печатает ответ",
  "Nima qilamiz?": "Что делаем?",
  "Ha": "Да",
  "Boshqa mashina": "Другая машина",
  "Boshqa polis": "Другой полис",
  "Eski polisni suratga oling. Hammasi ko'rinsin, yozuvi tiniq bo'lsin.": "Сфотографируйте старый полис целиком, чтобы текст был чётким.",
  "Polis raqamini yozib yuboring. U QR-kod tagida bo'ladi, masalan: EMIL 1234567": "Напишите номер полиса. Он под QR-кодом, например: EMIL 1234567",
  "Mashina raqamini yozing, masalan: 40A123BC": "Напишите номер машины, например: 40A123BC",
  "Tugashiga 30 kundan kam qolganda yangilaymiz.": "Продлеваем, когда остаётся меньше 30 дней.",
  "Sana noto'g'ri — qayta suratga olaman": "Дата неверна — сниму заново",
  "Texpasportning old tomonini suratga oling.": "Сфотографируйте лицевую сторону техпаспорта.",
  "Texpasport, old tomoni": "Техпаспорт, лицевая сторона",
  "Endi orqa tomonini suratga oling.": "Теперь оборотную сторону.",
  "Texpasport, orqa tomoni": "Техпаспорт, оборот",
  "Texpasport raqamini yozing: 3 ta harf va raqamlar, masalan: AAF1234567": "Напишите номер техпаспорта: 3 буквы и цифры, например: AAF1234567",
  "Mashina yengilmi yoki yuk mashinasimi?": "Машина легковая или грузовая?",
  "Mashinani kim haydaydi?": "Кто водит машину?",
  "Aniq odamlar bo'lsa": "Определённые люди",
  "istalgan odam bo'lsa": "любой человек",
  "pasport yoki ID kartasining rasmli tomonini suratga oling.": "сфотографируйте паспорт или ID-карту, сторону с фото.",
  "Rasmli tomoni": "Сторона с фото",
  "JSHSHIR o'qilmadi. ID karta bo'lsa, orqa tomonini suratga oling.": "ПИНФЛ не прочитан. Если это ID-карта, снимите оборот.",
  "ID karta, orqa tomoni": "ID-карта, оборот",
  "Raqamni o'zim yozaman": "Впишу номер сам",
  "pasport raqamini yozing, masalan: AA1234567": "напишите номер паспорта, например: AA1234567",
  "JSHSHIR raqamini yozing (14 ta raqam)": "напишите ПИНФЛ (14 цифр)",
  "haydovchilik guvohnomasi raqamini yozing, masalan: AF1234567": "напишите номер водительского удостоверения, например: AF1234567",
  "Tashkilot mashinasi ekan. STIR raqamini yozing (9 ta raqam)": "Машина организации. Напишите ИНН (9 цифр)",
  "Mashina egasi": "Владелец машины",
  "Mashina egasi o'zi ham haydaydimi?": "Владелец сам тоже водит?",
  "haydovchi": "водитель",
  "Yana kimdir haydaydimi?": "Кто-то ещё водит?",
  "Ha, qo'shaman": "Да, добавлю",
  "Yo'q, shu yetarli": "Нет, достаточно",
  "Hammasi tayyor. Tekshirib ko'ring, to'g'ri bo'lsa yuboring.": "Всё готово. Проверьте и, если верно, отправляйте.",
  "Egasi": "Владелец",
  "STIR": "ИНН",
  "O'zim o'zgartiraman": "Изменю сам",
  "Rahmat, o'qidim": "Спасибо, прочитал",
  "Rahmat, o'qidim.": "Спасибо, прочитал.",
  "Rasm to'liq o'qilmadi.": "Фото прочитано не полностью.",
  "Avval tanlang: eski polisni yangilaymizmi yoki yangi polis olamizmi?": "Сначала выберите: продлить старый полис или оформить новый?",
  "Cheklovsiz polisga haydovchi yozilmaydi — istalgan odam haydashi mumkin.": "В полис без ограничений водителей не вписывают — водить может любой.",
  "Pasport raqami 2 ta harf va 7 ta raqam bo'ladi, masalan AA1234567": "Номер паспорта — 2 буквы и 7 цифр, например AA1234567",
  "Guvohnoma raqamini to'g'ri kiriting, masalan AF1234567": "Введите номер удостоверения верно, например AF1234567",
  "Raqam to'liq emas yoki xato yozildi.": "Номер неполный или с ошибкой.",
  "Buni hozir tushuna olmadim. Pastdagi tugmadan foydalaning yoki operatorga yozing.": "Сейчас не могу это понять. Используйте кнопку ниже или напишите оператору.",
  "Hozir javob bera olmadim. Pastdagi tugma bilan davom etamiz.": "Сейчас не смог ответить. Продолжим кнопкой ниже.",
  "Ogohlantirish: yana bir marta mavzudan chiqsangiz, AI operator 3 kunga o'chadi.": "Предупреждение: ещё одно сообщение не по теме — и ИИ-оператор отключится на 3 дня.",
  "Iltimos, faqat sug'urta bo'yicha yozing.": "Пожалуйста, пишите только о страховке.",
  "Namuna": "Образец",
  "Namunani ko'rish": "Посмотреть образец",
  "Qanday suratga olinadi?": "Как сфотографировать?",
  "Qiynalyapsizmi? AI operator to'ldirib beradi": "Сложно? ИИ-оператор заполнит за вас",
  "Polis raqami QR-kod tagida yozilgan. Qog'ozning hammasi rasmga tushsin.": "Номер полиса — под QR-кодом. Документ должен войти в кадр целиком.",
  "Old tomonida mashina raqami yozilgan.": "На лицевой стороне — номер машины.",
  "Texpasport raqami: 3 ta harf va raqamlar.": "Номер техпаспорта: 3 буквы и цифры.",
  "Pasportning rasmli beti yoki ID kartaning rasm bor tomoni. Raqami: 2 ta harf va 7 ta raqam.": "Страница паспорта с фото или лицевая сторона ID-карты. Номер: 2 буквы и 7 цифр.",
  "JSHSHIR — 14 ta raqam. ID kartaning orqa tomonida, pasportda esa rasmli betda.": "ПИНФЛ — 14 цифр. На обороте ID-карты, в паспорте — на странице с фото.",
  "Yorug' joyda, hujjatni stolga qo'yib oling": "Положите документ на стол, при хорошем свете",
  "To'rt burchagi ham rasmga sig'sin": "Все четыре угла — в кадре",
  "Barmoq yozuvni yopmasin, yaltirab turmasin": "Палец не закрывает текст, нет бликов",
};

function getLang() {
  return localStorage.getItem('oson_lang') || 'uz';
}
function setLangPref(l) {
  localStorage.setItem('oson_lang', l === 'ru' || l === 'uzc' ? l : 'uz');
  cyrSwitch();
}
// Berilgan o'zbekcha matnni joriy til bo'yicha almashtiradi (topilmasa o'zbekcha qoladi)
function tt(uzText) {
  if (getLang() !== 'ru') return uzText;
  return UZ_RU[uzText] || uzText;
}

/* ============================================================
   KIRILL YOZUVI ('uzc')
   Matnlar bitta — lotincha. Kirill tanlansa, sahifada chiqqan har bir matn joyida
   o'giriladi (yangi qo'shilgani ham), shuning uchun alohida tarjima yuritilmaydi.
   Raqam aralash kodlar (40A123BC), havolalar va [data-raw] ichidagilar tegilmaydi.
   ============================================================ */
const CYR_KEEP = /^(?:AI|Click|Payme|Paynet|Telegram|Instagram|PDF|QR|SMS|Excel|GPS|VIN|ID|EMIL|UZ|osugurta|uz|com|https?|www)$/i;
const CYR_WORDS = { jshshir: 'ЖШШИР', stir: 'СТИР', osago: 'ОСАГО', mchj: 'МЧЖ', sentabr: 'сентябр', oktabr: 'октябр' };
const CYR_ONE = { a:'а',b:'б',d:'д',e:'е',f:'ф',g:'г',h:'ҳ',i:'и',j:'ж',k:'к',l:'л',m:'м',n:'н',o:'о',p:'п',q:'қ',r:'р',s:'с',t:'т',u:'у',v:'в',x:'х',y:'й',z:'з',c:'с',w:'в',
  "o'":'ў',"g'":'ғ',sh:'ш',ch:'ч',yo:'ё',yu:'ю',ya:'я',ye:'е' };
function cyrWord(w) {
  if (CYR_KEEP.test(w)) return w;
  const low = w.toLowerCase().replace(/[‘’ʻʼ`]/g, "'");
  if (CYR_WORDS[low]) return w[0] === w[0].toUpperCase() ? CYR_WORDS[low][0].toUpperCase() + CYR_WORDS[low].slice(1) : CYR_WORDS[low];
  const caps = w.length > 1 && w === w.toUpperCase();
  let out = '', pos = 0;
  for (const m of low.matchAll(/yo(?!')|yu|ya|ye|[og]'|sh|ch|[a-z]|'/g)) {
    const prev = low[pos - 1] || '';
    let c = m[0] === "'" ? (pos + 1 < low.length ? 'ъ' : '') : m[0] === 'e' && (!prev || /[aeiou]/.test(prev)) ? 'э' : CYR_ONE[m[0]];
    pos = m.index + m[0].length;
    if (caps || w[m.index] !== low[m.index]) c = c.toUpperCase();
    out += c;
  }
  return out;
}
function toCyr(text) {
  return String(text).replace(/\b\d{2} (?:[A-Z] \d{3} [A-Z]{2}|\d{3} [A-Z]{3})\b|\b[A-Z]{2,5} \d{6,8}\b|\S*(?:@|:\/\/|\.uz|\.com)\S*|[A-Za-z0-9][A-Za-z0-9'‘’ʻʼ`]*/g, (w) =>
    /@|:\/\/|\.uz|\.com/.test(w) || /\d/.test(w) || !/[A-Za-z]/.test(w) ? w : cyrWord(w));
}
let _cyrObs = null;
function cyrNode(n) {
  if (n.nodeType === 3) {
    const p = n.parentElement;
    if (!p || !/[A-Za-z]/.test(n.data) || p.closest('[data-raw],script,style,textarea')) return;
    const v = toCyr(n.data);
    if (v !== n.data) n.data = v;
  } else if (n.nodeType === 1 && !n.closest('[data-raw]')) {
    for (const a of ['placeholder', 'aria-label', 'title']) {
      const old = n.getAttribute(a);
      if (old && /[A-Za-z]/.test(old)) { const v = toCyr(old); if (v !== old) n.setAttribute(a, v); }
    }
    n.childNodes.forEach(cyrNode);
  }
}
function cyrSwitch() {
  const on = getLang() === 'uzc';
  document.documentElement.lang = getLang() === 'ru' ? 'ru' : on ? 'uz-Cyrl' : 'uz';
  if (!on) { if (_cyrObs) _cyrObs.disconnect(); _cyrObs = null; return; }
  if (_cyrObs) return;
  _cyrObs = new MutationObserver((list) => list.forEach((m) => {
    if (m.type === 'childList') m.addedNodes.forEach(cyrNode); else cyrNode(m.target);
  }));
  _cyrObs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder'] });
  cyrNode(document.body);
}
document.addEventListener('DOMContentLoaded', () => { if (document.getElementById('app') && !/admin/.test(location.pathname)) cyrSwitch(); });
