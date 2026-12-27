import { create } from "zustand";

export type TToastType = "success" | "error" | "info";

interface IToastPayload {
    type: TToastType;
    message: string;
    title?: string;
    durationMs?: number;
}

interface IToastState {
    visible: boolean;
    type: TToastType;
    title?: string;
    message: string;
    id: number;
    showToast: (payload: IToastPayload) => void;
    hideToast: () => void;
}

let dismissTimer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<IToastState>((set) => ({
    visible: false,
    type: "info",
    title: undefined,
    message: "",
    id: 0,
    showToast: ({ type, message, title, durationMs }) => {
        if (dismissTimer) {
            clearTimeout(dismissTimer);
            dismissTimer = null;
        }
        const cleanMsg = message.trim();
        if (!cleanMsg) {
            return;
        }
        const nextId = Date.now();
        set({
            visible: true,
            type,
            title,
            message: cleanMsg,
            id: nextId,
        });

        const timeout = durationMs ?? (type === "error" ? 4000 : 3000);
        dismissTimer = setTimeout(() => {
            set((state) => (state.id === nextId ? { ...state, visible: false } : state));
            dismissTimer = null;
        }, timeout);
    },
    hideToast: () => {
        if (dismissTimer) {
            clearTimeout(dismissTimer);
            dismissTimer = null;
        }
        set({ visible: false });
    },
}));

export const showSuccessToast = (message: string, title?: string): void => {
    useToastStore.getState().showToast({ type: "success", message, title });
};

export const showErrorToast = (message: string, title?: string): void => {
    useToastStore.getState().showToast({ type: "error", message, title });
};

export const showInfoToast = (message: string, title?: string): void => {
    useToastStore.getState().showToast({ type: "info", message, title });
};
