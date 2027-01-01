package uz.osugurta.app;

import android.content.Context;

/** Ilovaning o'z yozuvlari. Til saytda tanlangani bo'yicha: uz, uzc (kirill) yoki ru. */
final class Til {
    private Til() {}

    static final int INTERNET_YOQ = 0, INTERNET_MATN = 1, QAYTA = 2, ESKI = 3, ESKI_MATN = 4, YANGILASH = 5,
            KAMERA_RUXSAT = 6, SOZLAMA = 7, BEKOR = 8, FAYL_OCHILMOQDA = 9, FAYL_XATO = 10, ILOVA_YOQ = 11, ULASHISH = 12, JOY_RUXSAT = 13;

    private static final String[][] SOZ = {
        {"Internet yo'q", "Интернет йўқ", "Нет интернета"},
        {"Ulanish paydo bo'lishi bilan sahifa o'zi ochiladi.", "Уланиш пайдо бўлиши билан саҳифа ўзи очилади.", "Страница откроется сама, как только появится связь."},
        {"Qayta urinish", "Қайта уриниш", "Повторить"},
        {"Telefondagi brauzer qismi eskirgan", "Телефондаги браузер қисми эскирган", "Устарел системный браузер"},
        {"Play Market'da «Android System WebView»ni yangilang, keyin ilovani qayta oching.", "Play Market'да «Android System WebView»ни янгиланг, кейин иловани қайта очинг.", "Обновите «Android System WebView» в Play Маркете и откройте приложение снова."},
        {"Yangilash", "Янгилаш", "Обновить"},
        {"Hujjatni suratga olish uchun sozlamalarda kameraga ruxsat bering.", "Ҳужжатни суратга олиш учун созламаларда камерага рухсат беринг.", "Чтобы сфотографировать документ, разрешите доступ к камере в настройках."},
        {"Sozlamalar", "Созламалар", "Настройки"},
        {"Bekor qilish", "Бекор қилиш", "Отмена"},
        {"Fayl ochilmoqda", "Файл очилмоқда", "Открываем файл"},
        {"Fayl ochilmadi. Internetni tekshirib, qayta urining.", "Файл очилмади. Интернетни текшириб, қайта уриниб кўринг.", "Файл не открылся. Проверьте интернет и попробуйте ещё раз."},
        {"Buni ochadigan ilova topilmadi", "Буни очадиган илова топилмади", "Нет приложения, чтобы открыть это"},
        {"Yuborish", "Юбориш", "Отправить"},
        {"Joylashuvni yuborish uchun sozlamalarda ruxsat bering.", "Жойлашувни юбориш учун созламаларда рухсат беринг.", "Чтобы отправить местоположение, разрешите доступ в настройках."},
    };

    static String ol(Context c, int qaysi) {
        String t = c.getSharedPreferences("ilova", Context.MODE_PRIVATE).getString("til", "");
        if (t.isEmpty()) t = "ru".equals(c.getResources().getConfiguration().locale.getLanguage()) ? "ru" : "uz";
        return SOZ[qaysi]["ru".equals(t) ? 2 : "uzc".equals(t) ? 1 : 0];
    }

    static void saqla(Context c, String til) {
        if ("uz".equals(til) || "uzc".equals(til) || "ru".equals(til))
            c.getSharedPreferences("ilova", Context.MODE_PRIVATE).edit().putString("til", til).apply();
    }
}
