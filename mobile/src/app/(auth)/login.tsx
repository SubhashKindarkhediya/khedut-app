import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, Text, View } from "react-native";

const APP_LOGO = require("../../../assets/icon.png");

import { AppButton, AppCard, AppInput, FadeInSlide, LanguageToggle, ScreenWrapper } from "@/components/ui";
import { COLORS, DEFAULT_COUNTRY_CODE, FONT_SIZES, OTP_PURPOSE, RADIUS, ROUTES, SPACING } from "@/constants";
import { authService } from "@/services";
import { showErrorToast } from "@/store";
import { extractApiErrorMessage } from "@/utils";
import { sendOtpSchema, type TSendOtpFormValues } from "@/validations";

export default function LoginScreen() {
    const { t } = useTranslation();

    const {
        control,
        handleSubmit,
        formState: { errors },
    } = useForm<TSendOtpFormValues>({
        resolver: zodResolver(sendOtpSchema),
        defaultValues: {
            phone: "",
        },
    });

    const sendOtpMutation = useMutation({
        mutationFn: async (values: TSendOtpFormValues) => {
            return authService.sendOtp({
                countryCode: DEFAULT_COUNTRY_CODE,
                phone: values.phone,
                purpose: OTP_PURPOSE.LOGIN,
            });
        },
        onSuccess: (data) => {
            router.push({
                pathname: ROUTES.AUTH_VERIFY_OTP,
                params: {
                    phone: data.phone,
                    ...(data.mockOtp ? { mockOtp: data.mockOtp } : {}),
                },
            });
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const onSubmit = (values: TSendOtpFormValues) => {
        sendOtpMutation.mutate(values);
    };

    return (
        <ScreenWrapper scrollable contentContainerStyle={styles.container}>
            <View style={styles.topRow}>
                <LanguageToggle compact />
            </View>

            <FadeInSlide delay={40}>
                <View style={styles.hero}>
                    <View style={styles.logoCircle}>
                        <Image source={APP_LOGO} style={styles.logoImg} resizeMode="cover" />
                    </View>
                    <Text style={styles.appName}>{t("common.brandName")}</Text>
                    <Text style={styles.tagline}>{t("common.appTagline")}</Text>
                </View>
            </FadeInSlide>

            <FadeInSlide delay={120}>
                <AppCard style={styles.card}>
                    <Text style={styles.cardTitle}>{t("auth.loginTitle")}</Text>
                    <Text style={styles.cardSubtitle}>{t("auth.loginSubtitle")}</Text>

                    <Controller
                        control={control}
                        name="phone"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <AppInput
                                label={t("auth.phoneLabel")}
                                placeholder={t("auth.phonePlaceholder")}
                                prefixText={DEFAULT_COUNTRY_CODE}
                                keyboardType="phone-pad"
                                maxLength={10}
                                value={value}
                                onBlur={onBlur}
                                onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ""))}
                                error={errors.phone?.message ? t(errors.phone.message) : undefined}
                            />
                        )}
                    />

                    <AppButton title={t("auth.sendOtp")} onPress={handleSubmit(onSubmit)} loading={sendOtpMutation.isPending} style={styles.submitBtn} />
                </AppCard>
            </FadeInSlide>
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        justifyContent: "space-between",
        paddingBottom: SPACING.xxl,
    },
    topRow: {
        alignItems: "flex-end",
        paddingTop: SPACING.sm,
    },
    hero: {
        alignItems: "center",
        marginVertical: SPACING.xl,
    },
    logoCircle: {
        width: 76,
        height: 76,
        borderRadius: RADIUS.xl,
        backgroundColor: COLORS.primary,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: SPACING.md,
        overflow: "hidden",
        borderWidth: 1.5,
        borderColor: COLORS.primary,
    },
    logoImg: {
        width: "100%",
        height: "100%",
    },
    appName: {
        fontSize: FONT_SIZES.xxl,
        fontWeight: "800",
        color: COLORS.primary,
        marginBottom: SPACING.xs,
    },
    tagline: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    card: {
        marginTop: SPACING.md,
    },
    cardTitle: {
        fontSize: FONT_SIZES.xl,
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    cardSubtitle: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textSecondary,
        marginBottom: SPACING.lg,
    },
    submitBtn: {
        marginTop: SPACING.sm,
    },
});
