import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export const useKeyboardVisible = (enabled = true): boolean => {
    const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

    useEffect(() => {
        if (!enabled) {
            setIsKeyboardOpen(false);
            return;
        }

        const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
        const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

        const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
        const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, [enabled]);

    return isKeyboardOpen;
};
