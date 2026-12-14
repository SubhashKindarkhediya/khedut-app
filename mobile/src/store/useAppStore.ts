import { create } from "zustand";
import { appStorage } from "../configs/storage";
import { APP_LANGUAGE, STORAGE_KEYS } from "../constants";
import { applyAppLanguage, isValidAppLanguage } from "../i18n";
import { farmYearService } from "../services";
import type { IFarmYear } from "../types";

interface IAppState {
    language: APP_LANGUAGE;
    farmYears: IFarmYear[];
    activeFarmYear: IFarmYear | null;
    isLoadingFarmYears: boolean;

    hydrateLanguage: () => Promise<void>;
    setLanguage: (language: APP_LANGUAGE) => Promise<void>;
    setFarmYears: (years: IFarmYear[]) => void;
    setActiveFarmYear: (farmYear: IFarmYear | null) => Promise<void>;
    loadFarmYears: () => Promise<void>;
    resetAppState: () => void;
}

export const useAppStore = create<IAppState>((set, get) => ({
    language: APP_LANGUAGE.GU,
    farmYears: [],
    activeFarmYear: null,
    isLoadingFarmYears: false,

    hydrateLanguage: async () => {
        const storedLang = await appStorage.getItem(STORAGE_KEYS.APP_LANGUAGE);
        const targetLang = isValidAppLanguage(storedLang) ? storedLang : APP_LANGUAGE.GU;
        await applyAppLanguage(targetLang);
        set({ language: targetLang });
    },

    setLanguage: async (language) => {
        await applyAppLanguage(language);
        set({ language });
    },

    setFarmYears: (years) => {
        const currentActive = get().activeFarmYear;
        const matchedCurrent = (currentActive && years.find((y) => y.id === currentActive.id)) || years.find((y) => y.isCurrent) || years[0] || null;
        set({ farmYears: years, activeFarmYear: matchedCurrent });
    },

    setActiveFarmYear: async (farmYear) => {
        set({ activeFarmYear: farmYear });
        if (farmYear) {
            await appStorage.setItem(STORAGE_KEYS.ACTIVE_FARM_YEAR_ID, farmYear.id);
        } else {
            await appStorage.removeItem(STORAGE_KEYS.ACTIVE_FARM_YEAR_ID);
        }
    },

    loadFarmYears: async () => {
        set({ isLoadingFarmYears: true });
        try {
            const years = await farmYearService.getAll();
            const storedId = await appStorage.getItem(STORAGE_KEYS.ACTIVE_FARM_YEAR_ID);
            const active = (storedId && years.find((y) => y.id === storedId)) || years.find((y) => y.isCurrent) || years[0] || null;
            set({ farmYears: years, activeFarmYear: active });
        } finally {
            set({ isLoadingFarmYears: false });
        }
    },

    resetAppState: () => {
        set({
            farmYears: [],
            activeFarmYear: null,
            isLoadingFarmYears: false,
        });
    },
}));
