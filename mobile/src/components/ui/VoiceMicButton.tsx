import type { ExpoSpeechRecognitionErrorEvent, ExpoSpeechRecognitionResultEvent, ExpoSpeechRecognitionModule as SpeechRecognitionModuleType } from "expo-speech-recognition";
import { Mic, Square } from "lucide-react-native";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Linking, Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from "react-native";
import { COLORS, RADIUS } from "../../constants";
import { showErrorToast } from "../../store";

interface IVoiceMicButtonProps {
    value?: string;
    onChangeText?: (text: string) => void;
    onFocusInput?: () => void;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
}

let cachedSpeechModule: typeof SpeechRecognitionModuleType | null | undefined;
let activeMicId: string | null = null;
let activeForceStop: (() => void) | null = null;

const loadSpeechModule = async (): Promise<typeof SpeechRecognitionModuleType | null> => {
    if (cachedSpeechModule !== undefined) {
        return cachedSpeechModule;
    }
    try {
        const mod = await import("expo-speech-recognition");
        cachedSpeechModule = mod.ExpoSpeechRecognitionModule;
        return cachedSpeechModule;
    } catch {
        cachedSpeechModule = null;
        return null;
    }
};

const resolveSpeechLocale = (lang?: string): string => {
    const normalized = (lang || "").toLowerCase();
    if (normalized.startsWith("gu")) {
        return "gu-IN";
    }
    if (normalized.startsWith("hi")) {
        return "hi-IN";
    }
    return "en-IN";
};

export const VoiceMicButton = ({ value = "", onChangeText, onFocusInput, disabled = false, style }: IVoiceMicButtonProps) => {
    const { t, i18n } = useTranslation();
    const instanceId = useId();
    const [isListening, setIsListening] = useState(false);

    const baseTextRef = useRef("");
    const valueRef = useRef(value);
    const onChangeTextRef = useRef(onChangeText);
    const listenersRef = useRef<Array<{ remove: () => void }>>([]);

    valueRef.current = value;
    onChangeTextRef.current = onChangeText;

    const cleanupSession = (abortNative: boolean, speechModule?: typeof SpeechRecognitionModuleType | null) => {
        for (const sub of listenersRef.current) {
            try {
                sub.remove();
            } catch {
                // Ignore listener cleanup errors
            }
        }
        listenersRef.current = [];
        if (activeMicId === instanceId) {
            activeMicId = null;
            activeForceStop = null;
        }
        if (abortNative && speechModule) {
            try {
                speechModule.abort();
            } catch {
                // Ignore native abort errors
            }
        }
        setIsListening(false);
    };

    useEffect(() => {
        return () => {
            const wasActive = activeMicId === instanceId;
            for (const sub of listenersRef.current) {
                try {
                    sub.remove();
                } catch {
                    // Ignore listener cleanup errors
                }
            }
            listenersRef.current = [];
            if (wasActive) {
                activeMicId = null;
                activeForceStop = null;
                if (cachedSpeechModule) {
                    try {
                        cachedSpeechModule.abort();
                    } catch {
                        // Ignore unmount abort errors
                    }
                }
            }
        };
    }, [instanceId]);

    const handleToggleVoice = async () => {
        if (disabled || !onChangeTextRef.current) {
            return;
        }

        const speechModule = await loadSpeechModule();
        if (!speechModule) {
            showErrorToast(t("voice.devBuildRequiredMessage"), t("voice.unavailableTitle"));
            return;
        }

        if (isListening) {
            try {
                speechModule.stop();
            } catch {
                cleanupSession(true, speechModule);
            }
            return;
        }

        if (!speechModule.isRecognitionAvailable()) {
            showErrorToast(t("voice.serviceUnavailableMessage"), t("voice.unavailableTitle"));
            return;
        }

        try {
            let permission = await speechModule.getPermissionsAsync();
            if (!permission.granted) {
                permission = await speechModule.requestPermissionsAsync();
            }
            if (!permission.granted) {
                if (!permission.canAskAgain) {
                    Alert.alert(t("voice.permissionTitle"), t("voice.permissionMessage"), [
                        { text: t("common.cancel"), style: "cancel" },
                        { text: t("phoneBook.openSettingsBtn"), onPress: () => void Linking.openSettings() },
                    ]);
                } else {
                    showErrorToast(t("voice.permissionMessage"), t("voice.permissionTitle"));
                }
                return;
            }
        } catch {
            showErrorToast(t("voice.permissionMessage"), t("voice.permissionTitle"));
            return;
        }

        if (activeMicId && activeMicId !== instanceId) {
            activeForceStop?.();
        }

        onFocusInput?.();
        baseTextRef.current = valueRef.current.trim();
        cleanupSession(false);

        activeMicId = instanceId;
        activeForceStop = () => cleanupSession(true, speechModule);

        const resultSub = speechModule.addListener("result", (event: ExpoSpeechRecognitionResultEvent) => {
            const transcript = event.results?.[0]?.transcript?.trim() || "";
            if (!transcript || !onChangeTextRef.current) {
                return;
            }
            const nextText = baseTextRef.current ? `${baseTextRef.current} ${transcript}` : transcript;
            onChangeTextRef.current(nextText);
        });

        const endSub = speechModule.addListener("end", () => {
            cleanupSession(false);
        });

        const errorSub = speechModule.addListener("error", (event: ExpoSpeechRecognitionErrorEvent) => {
            cleanupSession(false);
            if (event.error === "aborted" || event.error === "no-speech" || event.error === "speech-timeout") {
                return;
            }
            if (event.error === "not-allowed") {
                showErrorToast(t("voice.permissionMessage"), t("voice.permissionTitle"));
                return;
            }
            if (event.error === "language-not-supported") {
                showErrorToast(t("voice.languageNotSupportedMessage"), t("voice.unavailableTitle"));
                return;
            }
            if (event.error === "service-not-allowed") {
                showErrorToast(t("voice.serviceUnavailableMessage"), t("voice.unavailableTitle"));
            }
        });

        listenersRef.current = [resultSub, endSub, errorSub];

        try {
            setIsListening(true);
            speechModule.start({
                lang: resolveSpeechLocale(i18n.language),
                interimResults: true,
                maxAlternatives: 1,
                continuous: false,
            });
        } catch {
            cleanupSession(true, speechModule);
            showErrorToast(t("voice.serviceUnavailableMessage"), t("voice.unavailableTitle"));
        }
    };

    return (
        <Pressable
            onPress={() => void handleToggleVoice()}
            disabled={disabled}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={isListening ? t("voice.listeningHint") : t("voice.tapToSpeak")}
            style={[styles.micBtn, isListening && styles.micBtnListening, disabled && styles.micBtnDisabled, style]}
        >
            {isListening ? (
                <>
                    <Square size={12} color={COLORS.danger} fill={COLORS.danger} />
                    <Text style={styles.listeningLabel}>{t("voice.listeningShort")}</Text>
                </>
            ) : (
                <Mic size={16} color={COLORS.primary} />
            )}
        </Pressable>
    );
};

const styles = StyleSheet.create({
    micBtn: {
        minWidth: 32,
        height: 32,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.primaryTint,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 8,
        gap: 4,
    },
    micBtnListening: {
        backgroundColor: COLORS.dangerTint,
        borderWidth: 1,
        borderColor: COLORS.danger,
        paddingHorizontal: 10,
    },
    micBtnDisabled: {
        opacity: 0.45,
    },
    listeningLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.danger,
    },
});
