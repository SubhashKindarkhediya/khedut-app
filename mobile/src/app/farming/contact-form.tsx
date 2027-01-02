import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { Archive, ArrowLeft, RotateCcw, Trash2 } from "lucide-react-native";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppButton, AppCard, AppInput, AppSelect, FormStickyFooter, PhoneContactPicker, ScreenWrapper } from "@/components/ui";
import { COLORS, COMMON_STATUS, CONTACT_TYPE, DEFAULT_COUNTRY_CODE, FONT_SIZES, RADIUS, SPACING, TOUCH_TARGET } from "@/constants";
import { contactService } from "@/services";
import { useAuthStore } from "@/store";
import { extractApiErrorMessage, extractFirstFormError } from "@/utils";
import { contactFormSchema, type TContactFormValues } from "@/validations";

const CONTACT_TYPE_LIST = [
    CONTACT_TYPE.PARTNER,
    CONTACT_TYPE.LANDOWNER,
    CONTACT_TYPE.TENANT,
    CONTACT_TYPE.SHOP,
    CONTACT_TYPE.BUYER,
    CONTACT_TYPE.DRIVER,
    CONTACT_TYPE.WORKER,
    CONTACT_TYPE.OTHER,
] as const;

export default function ContactFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const user = useAuthStore((state) => state.user);
    const params = useLocalSearchParams<{ id?: string; defaultType?: CONTACT_TYPE }>();
    const contactId = params.id;
    const isEditMode = Boolean(contactId);
    const initialContactType = params.defaultType && CONTACT_TYPE_LIST.includes(params.defaultType) ? params.defaultType : "";

    const { data: existingContact, isLoading: isLoadingContact } = useQuery({
        queryKey: ["contact", contactId],
        queryFn: () => contactService.getById(contactId as string),
        enabled: isEditMode,
    });

    const { data: allContacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
        enabled: !isEditMode,
    });

    const {
        control,
        handleSubmit,
        reset,
        setValue,
        formState: { errors },
    } = useForm<TContactFormValues>({
        resolver: zodResolver(contactFormSchema),
        defaultValues: {
            name: "",
            contactType: initialContactType,
            phone: "",
            village: user?.village || "",
            notes: "",
        },
    });

    useEffect(() => {
        if (existingContact) {
            reset({
                name: existingContact.name,
                contactType: existingContact.contactType,
                phone: existingContact.phone || "",
                village: existingContact.village || "",
                notes: existingContact.notes || "",
            });
        }
    }, [existingContact, reset]);

    const saveMutation = useMutation({
        mutationFn: async (values: TContactFormValues) => {
            const payload = {
                name: values.name.trim(),
                contactType: values.contactType as CONTACT_TYPE,
                phone: values.phone.trim() || null,
                village: values.village.trim() || null,
                notes: values.notes.trim() || null,
            };

            if (isEditMode && contactId) {
                return contactService.update(contactId, payload);
            }
            return contactService.create(payload);
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["contacts"] });
            if (contactId) {
                await queryClient.invalidateQueries({ queryKey: ["contact", contactId] });
            }
            router.back();
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const isArchived = existingContact?.status === COMMON_STATUS.INACTIVE;

    const archiveMutation = useMutation({
        mutationFn: () =>
            contactService.update(contactId as string, {
                status: isArchived ? COMMON_STATUS.ACTIVE : COMMON_STATUS.INACTIVE,
            }),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["contacts"] });
            await queryClient.invalidateQueries({ queryKey: ["contact", contactId] });
            router.back();
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => contactService.remove(contactId as string),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["contacts"] });
            router.back();
        },
        onError: (error) => {
            if (!isArchived) {
                Alert.alert(t("contacts.cannotDeleteArchiveTitle"), t("contacts.cannotDeleteArchiveSub"), [
                    { text: t("common.cancel"), style: "cancel" },
                    { text: t("contacts.archiveBtn"), onPress: () => archiveMutation.mutate() },
                ]);
                return;
            }
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const confirmDelete = () => {
        Alert.alert(t("actions.delete"), t("contacts.deleteConfirm", { name: existingContact?.name || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    const typeOptions = CONTACT_TYPE_LIST.map((typeKey) => ({
        label: t(`contacts.types.${typeKey}`),
        value: typeKey,
    }));

    const isFormReady = !(isEditMode && isLoadingContact);

    return (
        <ScreenWrapper
            scrollable
            contentContainerStyle={styles.container}
            footer={
                isFormReady ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={() => router.back()}
                        onSave={handleSubmit(
                            (values) => saveMutation.mutate(values),
                            (formErrors) => {
                                const firstKey = extractFirstFormError(formErrors);
                                Alert.alert(t("common.error"), firstKey ? t(firstKey) : t("validation.contactNameRequired"));
                            },
                        )}
                        loading={saveMutation.isPending || deleteMutation.isPending || archiveMutation.isPending}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("contacts.editTitle") : t("contacts.addTitle")}</Text>
                {isEditMode && !existingContact?.isSelf ? (
                    <Pressable onPress={confirmDelete} hitSlop={8} style={styles.deleteIconBtn}>
                        <Trash2 size={20} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {isEditMode && isLoadingContact ? (
                <View style={styles.centerLoader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <AppCard>
                    {!isEditMode ? (
                        <PhoneContactPicker
                            variant="primary"
                            style={styles.phonePickerRight}
                            existingContacts={allContacts}
                            onPick={({ name, phone }) => {
                                setValue("name", name, { shouldValidate: true });
                                setValue("phone", phone, { shouldValidate: true });
                            }}
                        />
                    ) : null}

                    <Controller
                        control={control}
                        name="name"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <AppInput
                                label={t("contacts.nameLabel")}
                                placeholder={t("contacts.namePlaceholder")}
                                value={value}
                                onBlur={onBlur}
                                onChangeText={onChange}
                                error={errors.name?.message ? t(errors.name.message) : undefined}
                            />
                        )}
                    />

                    <Controller
                        control={control}
                        name="contactType"
                        render={({ field: { onChange, value } }) => (
                            <AppSelect
                                label={t("contacts.typeLabel")}
                                placeholder={t("common.selectPlaceholder")}
                                value={value}
                                options={typeOptions}
                                onChange={onChange}
                                modalTitle={t("contacts.typeLabel")}
                                error={errors.contactType?.message ? t(errors.contactType.message) : undefined}
                            />
                        )}
                    />

                    <Controller
                        control={control}
                        name="phone"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <AppInput
                                label={t("contacts.phoneLabel")}
                                placeholder={t("contacts.phonePlaceholder")}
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

                    <Controller
                        control={control}
                        name="village"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <AppInput label={t("contacts.villageLabel")} placeholder={t("contacts.villagePlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} />
                        )}
                    />

                    <Controller
                        control={control}
                        name="notes"
                        render={({ field: { onChange, onBlur, value } }) => (
                            <AppInput label={t("contacts.notesLabel")} placeholder={t("contacts.notesPlaceholder")} value={value} onBlur={onBlur} onChangeText={onChange} multiline numberOfLines={3} />
                        )}
                    />
                </AppCard>
            )}
            {isEditMode && !isLoadingContact && !existingContact?.isSelf ? (
                <AppButton
                    title={isArchived ? t("contacts.restoreBtn") : t("contacts.archiveBtn")}
                    variant="outline"
                    icon={isArchived ? <RotateCcw size={16} color={COLORS.primary} /> : <Archive size={16} color={COLORS.primary} />}
                    onPress={() => archiveMutation.mutate()}
                    loading={archiveMutation.isPending}
                    style={styles.archiveBtn}
                />
            ) : null}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    container: {
        paddingBottom: SPACING.xxl,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: SPACING.md,
        paddingBottom: SPACING.sm + 2,
        gap: SPACING.sm,
        marginBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
    },
    backBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    title: {
        flex: 1,
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    deleteIconBtn: {
        padding: SPACING.xs,
    },
    archiveBtn: {
        marginTop: SPACING.md,
    },
    phonePickerRight: {
        alignSelf: "flex-end",
    },
    centerLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
});
