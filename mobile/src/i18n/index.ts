import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { appStorage } from "../configs/storage";
import { APP_LANGUAGE, STORAGE_KEYS } from "../constants";
import en from "./locales/en.json";
import gu from "./locales/gu.json";
import hi from "./locales/hi.json";

const resources = {
    gu: { translation: gu },
    hi: { translation: hi },
    en: { translation: en },
};

if (i18n.isInitialized) {
    i18n.addResourceBundle(APP_LANGUAGE.GU, "translation", gu, true, true);
    i18n.addResourceBundle(APP_LANGUAGE.HI, "translation", hi, true, true);
    i18n.addResourceBundle(APP_LANGUAGE.EN, "translation", en, true, true);
} else {
    void i18n.use(initReactI18next).init({
        resources,
        lng: APP_LANGUAGE.GU,
        fallbackLng: APP_LANGUAGE.EN,
        interpolation: {
            escapeValue: false,
        },
    });
}

export const isValidAppLanguage = (value: unknown): value is APP_LANGUAGE => {
    return value === APP_LANGUAGE.GU || value === APP_LANGUAGE.HI || value === APP_LANGUAGE.EN;
};

export const applyAppLanguage = async (language: APP_LANGUAGE): Promise<void> => {
    await i18n.changeLanguage(language);
    await appStorage.setItem(STORAGE_KEYS.APP_LANGUAGE, language);
};

export default i18n;
