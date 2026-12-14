import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, KeyRound } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, FadeInSlide, OtpBoxInput, ScreenWrapper } from "@/components/ui";
import { COLORS, DEFAULT_COUNTRY_CODE, FONT_SIZES, OTP_PURPOSE, RADIUS, ROUTES, SPACING } from "@/constants";
import { authService } from "@/services";
import { useAppStore, useAuthStore } from "@/store";
import { extractApiErrorMessage } from "@/utils";
import { type TVerifyOtpFormValues, verifyOtpSchema } from "@/validations";

export default function VerifyOtpScreen() {
    const { t } = useTranslation();
    const params = useLocalSearchParams<{ phone?: string; mockOtp?: string }>();
    const phone = params.phone || "";
    const [visibleMockOtp, setVisibleMockOtp] = useState<string | undefined>(params.mockOtp);
    const [cooldown, setCooldown] = useState(30);

    const language = useAppStore((state) => state.language);
    const setSession = useAuthStore((state) => state.setSession);
    const lastAutoSubmittedRef = useRef("");

    const {
        control,
        handleSubmit,
        setValue,
        watch,
        formState: { errors },
    } = useForm<TVerifyOtpFormValues>({
        resolver: zodResolver(verifyOtpSchema),
        defaultValues: {
            otpCode: "",
        },
    });

    const otpCodeValue = watch("otpCode");

    useEffect(() => {
        if (cooldown <= 0) {
            return;
        }
        const timer = setInterval(() => {
            setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    const verifyOtpMutation = useMutation({
        mutationFn: async (values: TVerifyOtpFormValues) => {
            return authService.verifyOtp({
                countryCode: DEFAULT_COUNTRY_CODE,
                phone,
                otpCode: values.otpCode,
                purpose: OTP_PURPOSE.LOGIN,
                language,
            });
        },
        onSuccess: async (data) => {
            await setSession({
                accessToken: data.accessToken,
                refreshToken: data.refreshToken,
                user: data.user,
            });

            if (data.isProfileComplete) {
                router.replace(ROUTES.TABS_HOME);
            } else {
                router.replace(ROUTES.AUTH_PROFILE_SETUP);
            }
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const resendOtpMutation = useMutation({
        mutationFn: async () => {
            return authService.sendOtp({
                countryCode: DEFAULT_COUNTRY_CODE,
                phone,
                purpose: OTP_PURPOSE.LOGIN,
            });
        },
        onSuccess: (data) => {
            setCooldown(30);
            if (data.mockOtp) {
                setVisibleMockOtp(data.mockOtp);
            }
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const onSubmit = (values: TVerifyOtpFormValues) => {
        lastAutoSubmittedRef.current = values.otpCode;
        verifyOtpMutation.mutate(values);
    };

    const { mutate: submitOtp, isPending: isVerifyingOtp } = verifyOtpMutation;

    useEffect(() => {
        if (otpCodeValue.length < 6) {
            lastAutoSubmittedRef.current = "";
            return;
        }

        if (otpCodeValue.length === 6 && otpCodeValue !== lastAutoSubmittedRef.current && !isVerifyingOtp) {
            lastAutoSubmittedRef.current = otpCodeValue;
            submitOtp({ otpCode: otpCodeValue });
        }
    }, [otpCodeValue, isVerifyingOtp, submitOtp]);

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <Pressable onPress={() => router.back()} style={styles.backBtn}>
                <ArrowLeft size={20} color={COLORS.primary} />
                <Text style={styles.backText}>{t("auth.changePhone")}</Text>
            </Pressable>

            <FadeInSlide delay={40}>
                <View style={styles.header}>
                    <View style={styles.iconCircle}>
                        <KeyRound size={30} color={COLORS.primary} />
                    </View>
                    <Text style={styles.title}>{t("auth.otpTitle")}</Text>
                    <Text style={styles.subtitle}>{t("auth.otpSubtitle", { phone: `${DEFAULT_COUNTRY_CODE} ${phone}` })}</Text>
                </View>
            </FadeInSlide>

            <FadeInSlide delay={110}>
                <AppCard>
                    {visibleMockOtp ? (
                        <Pressable onPress={() => setValue("otpCode", visibleMockOtp, { shouldValidate: true })} style={styles.mockOtpPill}>
                            <Text style={styles.mockOtpText}>{t("auth.mockOtpHint", { otp: visibleMockOtp })}</Text>
                        </Pressable>
                    ) : null}

                    <Controller
                        control={control}
                        name="otpCode"
                        render={({ field: { onChange, value } }) => (
                            <OtpBoxInput label={t("auth.otpLabel")} value={value} onChangeText={onChange} error={errors.otpCode?.message ? t(errors.otpCode.message) : undefined} />
                        )}
                    />

                    <AppButton title={t("auth.verifyOtp")} onPress={handleSubmit(onSubmit)} loading={verifyOtpMutation.isPending} style={styles.verifyBtn} />

                    <View style={styles.resendRow}>
                        {cooldown > 0 ? (
                            <Text style={styles.cooldownText}>{t("auth.resendIn", { seconds: cooldown })}</Text>
                        ) : (
                            <Pressable onPress={() => resendOtpMutation.mutate()} disabled={resendOtpMutation.isPending}>
                                <Text style={styles.resendLink}>{t("auth.resendOtp")}</Text>
                            </Pressable>
                        )}
                    </View>
                </AppCard>
            </FadeInSlide>
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingTop: SPACING.md,
    },
    backBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.xs,
        paddingVertical: SPACING.sm,
        alignSelf: "flex-start",
    },
    backText: {
        fontSize: FONT_SIZES.md,
        fontWeight: "600",
        color: COLORS.primary,
    },
    header: {
        alignItems: "center",
        marginVertical: SPACING.xl,
    },
    iconCircle: {
        width: 64,
        height: 64,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primaryTint,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
    },
    title: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    mockOtpPill: {
        backgroundColor: COLORS.accentTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        marginBottom: SPACING.md,
        alignItems: "center",
        borderWidth: 1,
        borderColor: COLORS.accent,
    },
    mockOtpText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.warning,
    },
    verifyBtn: {
        marginTop: SPACING.sm,
    },
    resendRow: {
        alignItems: "center",
        marginTop: SPACING.lg,
    },
    cooldownText: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
    },
    resendLink: {
        fontSize: FONT_SIZES.md,
        fontWeight: "700",
        color: COLORS.primary,
    },
});
