import { zodResolver } from "@hookform/resolvers/zod";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Camera, Check, Image as ImageIcon, Trash2, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, PhoneContactPicker, ScreenWrapper } from "@/components/ui";
import { resolveServerFileUrl } from "@/configs/env";
import {
    COLORS,
    CONTACT_TYPE,
    ENTRY_SOURCE,
    EXPENSE_ALLOCATION_SCOPE,
    EXPENSE_CATEGORY,
    EXPENSE_KIND,
    EXPENSE_SPLIT_MODE,
    FONT_SIZES,
    ITEM_UNIT,
    META_MEMBER_TYPE,
    PAYMENT_MODE,
    RADIUS,
    ROUTES,
    SPACING,
    TOUCH_TARGET,
} from "@/constants";
import { contactService, cropService, expenseService, farmService, uploadService, userFarmMetaService } from "@/services";
import { useAppStore } from "@/store";
import type { ICreateExpensePayload, IUpdateExpensePayload } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, formatRupees, getActiveContactsList, getOpenFarmsForYear, getTodayIsoDate, sanitizeDecimalInput } from "@/utils";
import { expenseFormSchema, type TExpenseFormValues, toRupeePaise } from "@/validations";

const EXPENSE_CATEGORIES_LIST: EXPENSE_CATEGORY[] = [
    EXPENSE_CATEGORY.SEED,
    EXPENSE_CATEGORY.FERTILIZER,
    EXPENSE_CATEGORY.PESTICIDE,
    EXPENSE_CATEGORY.DIESEL,
    EXPENSE_CATEGORY.EQUIPMENT,
    EXPENSE_CATEGORY.RENT,
    EXPENSE_CATEGORY.ELECTRICITY,
    EXPENSE_CATEGORY.TRANSPORT,
    EXPENSE_CATEGORY.LABOUR,
    EXPENSE_CATEGORY.OTHER,
];

const OTHER_DEFAULT_CATEGORIES = new Set<EXPENSE_CATEGORY>([
    EXPENSE_CATEGORY.DIESEL,
    EXPENSE_CATEGORY.RENT,
    EXPENSE_CATEGORY.ELECTRICITY,
    EXPENSE_CATEGORY.TRANSPORT,
    EXPENSE_CATEGORY.LAND_RENT,
    EXPENSE_CATEGORY.LABOUR,
    EXPENSE_CATEGORY.OTHER,
]);

const ITEM_UNITS_LIST: ITEM_UNIT[] = [
    ITEM_UNIT.BAG,
    ITEM_UNIT.KG,
    ITEM_UNIT.LITRE,
    ITEM_UNIT.MAN,
    ITEM_UNIT.QUINTAL,
    ITEM_UNIT.VIGHA,
    ITEM_UNIT.ACRE,
    ITEM_UNIT.GRAM,
    ITEM_UNIT.ML,
    ITEM_UNIT.PIECE,
    ITEM_UNIT.HOUR,
    ITEM_UNIT.DAY,
    ITEM_UNIT.OTHER,
];

const PAYMENT_MODES_LIST = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE] as const;
const MAX_BILL_PHOTOS = 5;
const EXPENSE_DRAFT_STORAGE_KEY = "khedut_expense_form_draft_v1";

export default function ExpenseFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const params = useLocalSearchParams<{
        id?: string;
        defaultFarmId?: string;
        defaultCropId?: string;
        defaultCategory?: EXPENSE_CATEGORY;
    }>();
    const expenseId = params.id;
    const isEditMode = Boolean(expenseId);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const hydratedRecordIdRef = useRef<string | null>(null);

    const { data: farms = [], isLoading: isLoadingFarms } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: existingExpense, isLoading: isLoadingExpense } = useQuery({
        queryKey: ["expense", expenseId],
        queryFn: () => expenseService.getById(expenseId as string),
        enabled: isEditMode && Boolean(expenseId),
    });

    const effectiveFarmYearId = existingExpense?.farmYearId || activeFarmYear?.id || "";

    const { data: crops = [], isLoading: isLoadingCrops } = useQuery({
        queryKey: ["crops", effectiveFarmYearId],
        queryFn: () => cropService.getAll({ farmYearId: effectiveFarmYearId }),
        enabled: Boolean(effectiveFarmYearId),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const {
        control,
        handleSubmit,
        reset,
        getValues,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TExpenseFormValues>({
        resolver: zodResolver(expenseFormSchema),
        defaultValues: {
            isEditMode,
            farmYearId: effectiveFarmYearId,
            farmId: params.defaultFarmId || "",
            expenseDate: getTodayIsoDate(),
            kind: params.defaultCategory && OTHER_DEFAULT_CATEGORIES.has(params.defaultCategory) ? EXPENSE_KIND.OTHER : EXPENSE_KIND.PURCHASE,
            category: params.defaultCategory || EXPENSE_CATEGORY.SEED,
            allocationScope: params.defaultCropId ? EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP : EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP,
            splitMode: EXPENSE_SPLIT_MODE.FULL,
            cropIds: params.defaultCropId ? [params.defaultCropId] : [],
            customAllocations: {},
            itemName: "",
            qty: "",
            unit: ITEM_UNIT.BAG,
            rate: "",
            totalAmount: "",
            contactId: "",
            newShopName: "",
            newShopPhone: "",
            paymentChoice: "FULL",
            paidAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            paidByContactId: "",
            paymentReferenceNo: "",
            attachmentUrls: [],
            notes: "",
        },
    });

    // Hydrate edit values once per record ID
    useEffect(() => {
        if (!existingExpense || hydratedRecordIdRef.current === existingExpense.id) {
            return;
        }
        hydratedRecordIdRef.current = existingExpense.id;
        const allocCropIds = (existingExpense.allocations || []).map((a) => a.cropId);
        const allocMap: Record<string, string> = {};
        for (const a of existingExpense.allocations || []) {
            allocMap[a.cropId] = String(Number(a.allocatedAmount));
        }
        const loadedPhotos =
            existingExpense.attachmentUrls && existingExpense.attachmentUrls.length > 0 ? existingExpense.attachmentUrls : existingExpense.attachmentUrl ? [existingExpense.attachmentUrl] : [];

        reset({
            isEditMode: true,
            farmYearId: existingExpense.farmYearId,
            farmId: existingExpense.farmId || "",
            expenseDate: String(existingExpense.expenseDate).slice(0, 10),
            kind: existingExpense.kind,
            category: existingExpense.category,
            allocationScope: existingExpense.allocationScope,
            splitMode: existingExpense.splitMode,
            cropIds: allocCropIds,
            customAllocations: allocMap,
            itemName: existingExpense.itemName,
            qty: existingExpense.qty !== null && existingExpense.qty !== undefined ? String(Number(existingExpense.qty)) : "",
            unit: existingExpense.unit || "",
            rate: existingExpense.rate !== null && existingExpense.rate !== undefined ? String(Number(existingExpense.rate)) : "",
            totalAmount: String(Number(existingExpense.totalAmount)),
            contactId: existingExpense.contactId || "",
            newShopName: "",
            newShopPhone: "",
            paymentChoice: "FULL",
            paidAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            paidByContactId: "",
            paymentReferenceNo: "",
            attachmentUrls: loadedPhotos,
            notes: existingExpense.notes || "",
        });
    }, [existingExpense, reset]);

    // Recover draft & pending Android camera image if OS killed activity during camera capture
    useEffect(() => {
        if (isEditMode) {
            return;
        }
        let isActive = true;
        const recoverDraftAndPendingCamera = async () => {
            let baseAttachmentUrls: string[] = [];
            try {
                const rawDraft = await AsyncStorage.getItem(EXPENSE_DRAFT_STORAGE_KEY);
                if (rawDraft && isActive) {
                    const parsedDraft = JSON.parse(rawDraft) as Partial<TExpenseFormValues>;
                    baseAttachmentUrls = Array.isArray(parsedDraft.attachmentUrls) ? parsedDraft.attachmentUrls : [];
                    reset({ ...getValues(), ...parsedDraft, isEditMode: false });
                }
            } catch {
                // Ignore corrupt draft
            }

            if (Platform.OS === "android" && typeof ImagePicker.getPendingResultAsync === "function") {
                try {
                    const pending = await ImagePicker.getPendingResultAsync();
                    const list = Array.isArray(pending) ? pending : pending ? [pending] : [];
                    const assets: Array<{ uri: string; mimeType?: string | null; fileName?: string | null }> = [];
                    for (const item of list) {
                        if (item && !("code" in item) && !item.canceled && Array.isArray(item.assets)) {
                            assets.push(...item.assets);
                        }
                    }
                    if (assets.length > 0 && isActive) {
                        setIsUploadingPhoto(true);
                        const uploadedUrls: string[] = [];
                        for (const asset of assets.slice(0, MAX_BILL_PHOTOS - baseAttachmentUrls.length)) {
                            const uploaded = await uploadService.uploadImage({
                                uri: asset.uri,
                                mimeType: asset.mimeType,
                                fileName: asset.fileName,
                            });
                            uploadedUrls.push(uploaded.url);
                        }
                        if (isActive && uploadedUrls.length > 0) {
                            const nextUrls = [...baseAttachmentUrls, ...uploadedUrls].slice(0, MAX_BILL_PHOTOS);
                            setValue("attachmentUrls", nextUrls);
                            await AsyncStorage.setItem(EXPENSE_DRAFT_STORAGE_KEY, JSON.stringify({ ...getValues(), attachmentUrls: nextUrls }));
                        }
                    }
                } catch {
                    // Ignore pending camera error silently
                } finally {
                    if (isActive) {
                        setIsUploadingPhoto(false);
                    }
                }
            }
        };
        void recoverDraftAndPendingCamera();
        return () => {
            isActive = false;
        };
    }, [isEditMode, getValues, reset, setValue]);

    // Auto fallback to GENERAL if farmYear has 0 crops on create
    useEffect(() => {
        if (!isEditMode && !isLoadingCrops && crops.length === 0) {
            setValue("allocationScope", EXPENSE_ALLOCATION_SCOPE.GENERAL);
            setValue("splitMode", EXPENSE_SPLIT_MODE.NONE);
            setValue("cropIds", []);
        }
    }, [isEditMode, isLoadingCrops, crops.length, setValue]);

    const selectedKind = watch("kind");
    const selectedCategory = watch("category");
    const selectedFarmId = watch("farmId");
    const selectedScope = watch("allocationScope");
    const selectedSplitMode = watch("splitMode");
    const selectedCropIds = watch("cropIds");
    const customAllocations = watch("customAllocations");
    const currentQty = watch("qty");
    const selectedUnit = watch("unit");
    const currentRate = watch("rate");
    const currentTotal = watch("totalAmount");
    const currentAttachmentUrls = watch("attachmentUrls");
    const selectedContactId = watch("contactId");
    const selectedPaymentChoice = watch("paymentChoice");
    const currentPaidAmount = watch("paidAmount");

    const { data: farmMetas = [] } = useQuery({
        queryKey: ["userFarmMetas", selectedFarmId, effectiveFarmYearId],
        queryFn: () => userFarmMetaService.getAll({ farmId: selectedFarmId, farmYearId: effectiveFarmYearId }),
        enabled: Boolean(selectedFarmId) && Boolean(effectiveFarmYearId) && !isEditMode,
    });

    const filteredCrops = useMemo(() => {
        if (!selectedFarmId) {
            return crops;
        }
        return crops.filter((crop) => crop.farmId === selectedFarmId);
    }, [crops, selectedFarmId]);

    const selectableFarms = useMemo(() => getOpenFarmsForYear(farms, effectiveFarmYearId, existingExpense?.farmId), [farms, effectiveFarmYearId, existingExpense?.farmId]);

    const farmOptions = useMemo(() => {
        const list = [{ label: t("expenses.allFarmsOptional"), value: "" }];
        for (const farm of selectableFarms) {
            list.push({
                label: `${farm.name} (${Number(farm.areaValue)} ${t(`farms.areaUnits.${farm.areaUnit}`)})`,
                value: farm.id,
            });
        }
        return list;
    }, [selectableFarms, t]);

    const unitOptions = useMemo(() => {
        const opts = [{ label: "-", value: "" }];
        for (const u of ITEM_UNITS_LIST) {
            opts.push({ label: t(`expenses.units.${u}`), value: u });
        }
        return opts;
    }, [t]);

    const effectiveTotalPaise = useMemo(() => {
        const explicit = toRupeePaise(currentTotal);
        if (explicit > 0) {
            return explicit;
        }
        const q = Number(currentQty || 0);
        const r = Number(currentRate || 0);
        return q > 0 && r > 0 ? Math.round(q * r * 100) : 0;
    }, [currentTotal, currentQty, currentRate]);

    const isCreditPurchase = selectedKind === EXPENSE_KIND.PURCHASE && (isEditMode ? effectiveTotalPaise > toRupeePaise(existingExpense?.paidAmount || 0) : selectedPaymentChoice !== "FULL");

    const shopOptions = useMemo(() => {
        const opts: Array<{ label: string; value: string; subtitle?: string; badge?: string; isAction?: boolean; isMuted?: boolean }> = [];
        if (!isCreditPurchase) {
            opts.push({ label: t("expenses.noShopOptional"), value: "", isMuted: true });
        }
        opts.push({ label: t("expenses.newShopOption"), value: "__NEW__", isAction: true });
        const sortedContacts = [...getActiveContactsList(contacts, existingExpense?.contactId)]
            .filter((c) => !c.isSelf)
            .sort((a, b) => {
                const aIsShop = a.contactType === CONTACT_TYPE.SHOP ? 0 : 1;
                const bIsShop = b.contactType === CONTACT_TYPE.SHOP ? 0 : 1;
                return aIsShop - bIsShop || a.name.localeCompare(b.name);
            });
        for (const c of sortedContacts) {
            opts.push({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
                badge: t(`contacts.types.${c.contactType}`),
            });
        }
        return opts;
    }, [contacts, isCreditPurchase, t, existingExpense?.contactId]);

    const paidByOptions = useMemo(() => {
        const partnerIds = new Set(
            farmMetas
                .filter((m) => m.memberType === META_MEMBER_TYPE.PARTNER || m.memberType === META_MEMBER_TYPE.MANAGER)
                .map((m) => m.contactId)
                .filter(Boolean),
        );
        const selfContact = contacts.find((c) => c.isSelf);
        const opts = [{ label: selfContact ? `${t("expenses.paidBySelf")} (${selfContact.name})` : t("expenses.paidBySelf"), value: "" }];
        for (const c of contacts) {
            if (!c.isSelf && partnerIds.has(c.id)) {
                opts.push({ label: c.name, value: c.id });
            }
        }
        return opts;
    }, [contacts, farmMetas, t]);

    const farmNameById = useMemo(() => new Map(farms.map((f) => [f.id, f.name])), [farms]);

    const customSumPaise = useMemo(() => {
        return selectedCropIds.reduce((sum, id) => sum + toRupeePaise(customAllocations[id]), 0);
    }, [selectedCropIds, customAllocations]);

    const handlePickBillPhoto = async (sourceType: "camera" | "gallery") => {
        const remainingSlots = MAX_BILL_PHOTOS - currentAttachmentUrls.length;
        if (remainingSlots <= 0) {
            Alert.alert(t("common.error"), t("expenses.maxPhotosReached"));
            return;
        }
        try {
            if (sourceType === "camera") {
                const perm = await ImagePicker.requestCameraPermissionsAsync();
                if (!perm.granted) {
                    Alert.alert(t("expenses.permissionDeniedTitle"), t("expenses.cameraPermissionDenied"));
                    return;
                }
            } else {
                const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (!perm.granted) {
                    Alert.alert(t("expenses.permissionDeniedTitle"), t("expenses.galleryPermissionDenied"));
                    return;
                }
            }

            if (!isEditMode) {
                await AsyncStorage.setItem(EXPENSE_DRAFT_STORAGE_KEY, JSON.stringify(getValues()));
            }

            const result =
                sourceType === "camera"
                    ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.75 })
                    : await ImagePicker.launchImageLibraryAsync({
                          mediaTypes: ["images"],
                          quality: 0.75,
                          allowsMultipleSelection: true,
                          selectionLimit: remainingSlots,
                      });

            if (result.canceled || !result.assets?.length) {
                return;
            }

            setIsUploadingPhoto(true);
            const uploadedUrls: string[] = [];
            for (const asset of result.assets.slice(0, remainingSlots)) {
                const uploaded = await uploadService.uploadImage({
                    uri: asset.uri,
                    mimeType: asset.mimeType,
                    fileName: asset.fileName,
                });
                uploadedUrls.push(uploaded.url);
            }
            const nextUrls = [...currentAttachmentUrls, ...uploadedUrls].slice(0, MAX_BILL_PHOTOS);
            setValue("attachmentUrls", nextUrls);
            if (!isEditMode) {
                await AsyncStorage.setItem(EXPENSE_DRAFT_STORAGE_KEY, JSON.stringify({ ...getValues(), attachmentUrls: nextUrls }));
            }
        } catch (error) {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        } finally {
            setIsUploadingPhoto(false);
        }
    };

    const removePhotoAt = (indexToRemove: number) => {
        const nextUrls = currentAttachmentUrls.filter((_, idx) => idx !== indexToRemove);
        setValue("attachmentUrls", nextUrls);
        if (!isEditMode) {
            void AsyncStorage.setItem(EXPENSE_DRAFT_STORAGE_KEY, JSON.stringify({ ...getValues(), attachmentUrls: nextUrls }));
        }
    };

    const handleQtyOrRateChange = (nextQtyStr: string, nextRateStr: string) => {
        const q = Number(nextQtyStr || 0);
        const r = Number(nextRateStr || 0);
        if (q > 0 && r > 0) {
            const total = Number((q * r).toFixed(2));
            setValue("totalAmount", String(total), { shouldValidate: true });
        }
    };

    const toggleCropSelection = (cropId: string) => {
        if (selectedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP) {
            setValue("cropIds", [cropId], { shouldValidate: true });
            const pickedCrop = crops.find((c) => c.id === cropId);
            if (pickedCrop && !selectedFarmId) {
                setValue("farmId", pickedCrop.farmId);
            }
            return;
        }
        const exists = selectedCropIds.includes(cropId);
        const updated = exists ? selectedCropIds.filter((id) => id !== cropId) : [...selectedCropIds, cropId];
        setValue("cropIds", updated, { shouldValidate: true });
    };

    const switchScope = (scope: EXPENSE_ALLOCATION_SCOPE) => {
        setValue("allocationScope", scope, { shouldValidate: true });
        if (scope === EXPENSE_ALLOCATION_SCOPE.GENERAL) {
            setValue("splitMode", EXPENSE_SPLIT_MODE.NONE);
            setValue("cropIds", []);
        } else if (scope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP) {
            setValue("splitMode", EXPENSE_SPLIT_MODE.FULL);
            if (selectedCropIds.length > 1) {
                setValue("cropIds", [selectedCropIds[0]]);
            }
        } else {
            setValue("splitMode", selectedSplitMode === EXPENSE_SPLIT_MODE.NONE || selectedSplitMode === EXPENSE_SPLIT_MODE.FULL ? EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA : selectedSplitMode);
        }
    };

    const saveMutation = useMutation({
        mutationFn: async (values: TExpenseFormValues) => {
            const q = values.qty ? Number(values.qty) : null;
            const r = values.rate ? Number(values.rate) : null;
            const explicitTotal = values.totalAmount ? Number(values.totalAmount) : undefined;

            const isMulti = values.allocationScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && values.cropIds.length > 1;
            const resolvedScope =
                values.allocationScope === EXPENSE_ALLOCATION_SCOPE.GENERAL
                    ? EXPENSE_ALLOCATION_SCOPE.GENERAL
                    : values.cropIds.length === 1
                      ? EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP
                      : EXPENSE_ALLOCATION_SCOPE.MULTI_CROP;

            const resolvedSplitMode =
                resolvedScope === EXPENSE_ALLOCATION_SCOPE.GENERAL ? EXPENSE_SPLIT_MODE.NONE : resolvedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP ? EXPENSE_SPLIT_MODE.FULL : values.splitMode;

            const allocationPayload =
                isMulti && resolvedSplitMode === EXPENSE_SPLIT_MODE.CUSTOM
                    ? {
                          allocations: values.cropIds.map((cropId) => ({
                              cropId,
                              allocatedAmount: Number(values.customAllocations[cropId] || 0),
                          })),
                      }
                    : resolvedScope !== EXPENSE_ALLOCATION_SCOPE.GENERAL
                      ? { cropIds: values.cropIds }
                      : {};

            const shopPayload =
                values.contactId === "__NEW__"
                    ? {
                          contactName: values.newShopName.trim(),
                          contactType: values.kind === EXPENSE_KIND.PURCHASE ? CONTACT_TYPE.SHOP : CONTACT_TYPE.OTHER,
                          ...(values.newShopPhone.trim() ? { contactPhone: values.newShopPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : { contactId: null };

            if (isEditMode && expenseId) {
                if (Number(existingExpense?.paidAmount || 0) > 0 && explicitTotal !== undefined && toRupeePaise(explicitTotal) < toRupeePaise(existingExpense?.paidAmount)) {
                    throw new Error(t("expenses.minTotalEditHint", { amount: formatRupees(existingExpense?.paidAmount) }));
                }
                const updatePayload: IUpdateExpensePayload = {
                    farmYearId: effectiveFarmYearId,
                    farmId: values.farmId || null,
                    expenseDate: values.expenseDate,
                    kind: values.kind,
                    category: values.category,
                    allocationScope: resolvedScope,
                    splitMode: resolvedSplitMode,
                    ...allocationPayload,
                    ...shopPayload,
                    itemName: values.itemName.trim(),
                    qty: q,
                    unit: values.unit ? (values.unit as ITEM_UNIT) : null,
                    rate: r,
                    ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                    attachmentUrls: values.attachmentUrls,
                    attachmentUrl: values.attachmentUrls[0] ?? null,
                    notes: values.notes.trim() || null,
                };
                return expenseService.update(expenseId, updatePayload);
            }

            const totalPaise = toRupeePaise(explicitTotal ?? (q && r ? q * r : 0));
            const paidAmount = values.paymentChoice === "FULL" ? totalPaise / 100 : values.paymentChoice === "PARTIAL" ? Number(values.paidAmount || 0) : 0;

            const createPayload: ICreateExpensePayload = {
                farmYearId: effectiveFarmYearId,
                farmId: values.farmId || null,
                expenseDate: values.expenseDate,
                kind: values.kind,
                category: values.category,
                allocationScope: resolvedScope,
                splitMode: resolvedSplitMode,
                ...allocationPayload,
                ...(values.contactId === "__NEW__"
                    ? {
                          contactName: values.newShopName.trim(),
                          contactType: values.kind === EXPENSE_KIND.PURCHASE ? CONTACT_TYPE.SHOP : CONTACT_TYPE.OTHER,
                          ...(values.newShopPhone.trim() ? { contactPhone: values.newShopPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : {}),
                itemName: values.itemName.trim(),
                qty: q,
                unit: values.unit ? (values.unit as ITEM_UNIT) : null,
                rate: r,
                ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                paidAmount,
                paymentMode: values.paymentMode,
                ...(paidAmount > 0 && values.paidByContactId ? { paidByContactId: values.paidByContactId } : {}),
                ...(paidAmount > 0 && values.paymentReferenceNo.trim() ? { paymentReferenceNo: values.paymentReferenceNo.trim() } : {}),
                source: ENTRY_SOURCE.MANUAL,
                attachmentUrls: values.attachmentUrls,
                attachmentUrl: values.attachmentUrls[0] ?? null,
                notes: values.notes.trim() || null,
            };

            return expenseService.create(createPayload);
        },
        onSuccess: async () => {
            if (!isEditMode) {
                await AsyncStorage.removeItem(EXPENSE_DRAFT_STORAGE_KEY);
            }
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["expenses"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                ...(expenseId ? [queryClient.invalidateQueries({ queryKey: ["expense", expenseId] })] : []),
            ]);
            router.back();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            Alert.alert(t("common.error"), msg);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => expenseService.remove(expenseId as string),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["expenses"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] })]);
            router.replace(ROUTES.FARMING_EXPENSES);
        },
        onError: (error) => {
            Alert.alert(t("common.error"), extractApiErrorMessage(error));
        },
    });

    const confirmDelete = () => {
        Alert.alert(t("actions.delete"), t("expenses.deleteConfirm", { name: existingExpense?.itemName || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    const handleCloseScreen = () => {
        if (!isEditMode) {
            void AsyncStorage.removeItem(EXPENSE_DRAFT_STORAGE_KEY);
        }
        router.back();
    };

    const isLoadingInitial = isLoadingFarms || (isEditMode && isLoadingExpense);
    const isSystemManaged = Boolean(existingExpense?.refType);
    const isFormReady = !isLoadingInitial && Boolean(effectiveFarmYearId) && !isSystemManaged;
    const pendingPreviewRupees =
        selectedPaymentChoice === "UNPAID" ? effectiveTotalPaise / 100 : selectedPaymentChoice === "PARTIAL" ? Math.max(0, (effectiveTotalPaise - toRupeePaise(currentPaidAmount)) / 100) : 0;

    return (
        <ScreenWrapper
            scrollable
            contentContainerStyle={styles.container}
            footer={
                isFormReady ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={handleCloseScreen}
                        onSave={handleSubmit(
                            (values) => saveMutation.mutate(values),
                            (formErrors) => {
                                const firstKey = extractFirstFormError(formErrors);
                                Alert.alert(t("common.error"), firstKey ? t(firstKey) : t("validation.amountInvalid"));
                            },
                        )}
                        loading={saveMutation.isPending || deleteMutation.isPending || isUploadingPhoto}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={handleCloseScreen} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("expenses.editTitle") : t("expenses.addExpense")}</Text>
                {isEditMode && !isSystemManaged ? (
                    <Pressable onPress={confirmDelete} hitSlop={8} style={styles.deleteBtn}>
                        <Trash2 size={20} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {isLoadingInitial ? (
                <View style={styles.centerLoader}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : !effectiveFarmYearId ? (
                <AppCard>
                    <Text style={styles.guardText}>{t("crops.needYearFirst")}</Text>
                </AppCard>
            ) : isSystemManaged ? (
                <AppCard>
                    <Text style={styles.guardText}>{t("expenses.systemManagedNote")}</Text>
                </AppCard>
            ) : (
                <>
                    {/* Section 1: Kind, Category, Date, Item Name */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("expenses.itemSectionTitle")}</Text>

                        <Text style={styles.fieldLabel}>{t("expenses.kindLabel")}</Text>
                        <View style={styles.kindRow}>
                            {[EXPENSE_KIND.PURCHASE, EXPENSE_KIND.OTHER].map((k) => {
                                const isActive = selectedKind === k;
                                return (
                                    <Pressable key={k} onPress={() => setValue("kind", k, { shouldValidate: true })} style={[styles.kindPill, isActive && styles.kindPillActive]}>
                                        <Text style={[styles.kindPillText, isActive && styles.kindPillTextActive]}>{t(`expenses.kinds.${k}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>
                        <Text style={styles.hintText}>{t(`expenses.kindHints.${selectedKind}`)}</Text>

                        <Text style={styles.fieldLabel}>{t("expenses.categoryLabel")}</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chipsScrollContent}>
                            {EXPENSE_CATEGORIES_LIST.map((cat) => {
                                const isActive = selectedCategory === cat;
                                return (
                                    <Pressable
                                        key={cat}
                                        onPress={() => {
                                            setValue("category", cat);
                                            if (OTHER_DEFAULT_CATEGORIES.has(cat)) {
                                                setValue("kind", EXPENSE_KIND.OTHER);
                                            } else {
                                                setValue("kind", EXPENSE_KIND.PURCHASE);
                                            }
                                        }}
                                        style={[styles.chip, isActive && styles.chipActive]}
                                    >
                                        <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{t(`expenses.categories.${cat}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        <Controller
                            control={control}
                            name="expenseDate"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppDatePicker
                                    label={t("expenses.dateLabel")}
                                    placeholder={t("crops.datePlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChange={onChange}
                                    allowClear={false}
                                    error={errors.expenseDate?.message ? t(errors.expenseDate.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="itemName"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput
                                    label={t("expenses.itemNameLabel")}
                                    placeholder={t("expenses.itemNamePlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={onChange}
                                    containerStyle={styles.lastField}
                                    error={errors.itemName?.message ? t(errors.itemName.message) : undefined}
                                />
                            )}
                        />
                    </AppCard>

                    {/* Section 2: Allocation Scope (1 Crop / Multi Crop / General) */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("expenses.allocationSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="farmId"
                            render={({ field: { onChange, value } }) => (
                                <AppSelect
                                    label={t("expenses.farmOptionalLabel")}
                                    value={value}
                                    options={farmOptions}
                                    onChange={(nextFarmId) => {
                                        onChange(nextFarmId);
                                        if (nextFarmId) {
                                            const validCropIds = selectedCropIds.filter((cId) => crops.find((c) => c.id === cId)?.farmId === nextFarmId);
                                            setValue("cropIds", validCropIds);
                                        }
                                    }}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("expenses.scopeLabel")}</Text>
                        <View style={styles.scopeRow}>
                            {[EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL].map((scope) => {
                                const isActive = selectedScope === scope;
                                return (
                                    <Pressable key={scope} onPress={() => switchScope(scope)} style={[styles.scopePill, isActive && styles.scopePillActive]}>
                                        <Text style={[styles.scopePillText, isActive && styles.scopePillTextActive]}>{t(`expenses.scopes.${scope}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {selectedScope === EXPENSE_ALLOCATION_SCOPE.GENERAL ? (
                            <Text style={styles.hintBox}>{t("expenses.generalHint")}</Text>
                        ) : (
                            <>
                                <Text style={styles.fieldLabel}>{selectedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP ? t("expenses.multiCropSelectLabel") : t("expenses.cropSelectLabel")}</Text>

                                {filteredCrops.length === 0 ? (
                                    <Text style={styles.hintBox}>{t("crops.emptyTitle")}</Text>
                                ) : (
                                    <View style={styles.cropSelectList}>
                                        {filteredCrops.map((crop) => {
                                            const isSelected = selectedCropIds.includes(crop.id);
                                            return (
                                                <Pressable key={crop.id} onPress={() => toggleCropSelection(crop.id)} style={[styles.cropOptionRow, isSelected && styles.cropOptionRowActive]}>
                                                    <View style={[styles.checkBox, isSelected && styles.checkBoxActive]}>{isSelected ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                                                    <View style={styles.cropOptionTextCol}>
                                                        <Text style={[styles.cropOptionTitle, isSelected && styles.cropOptionTitleActive]}>
                                                            {crop.cropName}
                                                            {crop.variety ? ` (${crop.variety})` : ""}
                                                        </Text>
                                                        <Text style={styles.cropOptionSub}>
                                                            {farmNameById.get(crop.farmId) || ""}
                                                            {crop.areaValue ? ` • ${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : ""}
                                                        </Text>
                                                    </View>

                                                    {selectedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP &&
                                                    selectedCropIds.length > 1 &&
                                                    selectedSplitMode === EXPENSE_SPLIT_MODE.CUSTOM &&
                                                    isSelected ? (
                                                        <TextInput
                                                            style={styles.customSplitInput}
                                                            keyboardType="decimal-pad"
                                                            placeholder="₹"
                                                            placeholderTextColor={COLORS.textMuted}
                                                            value={customAllocations[crop.id] || ""}
                                                            onChangeText={(txt) =>
                                                                setValue(
                                                                    "customAllocations",
                                                                    {
                                                                        ...customAllocations,
                                                                        [crop.id]: sanitizeDecimalInput(txt),
                                                                    },
                                                                    { shouldValidate: true },
                                                                )
                                                            }
                                                        />
                                                    ) : null}
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                )}

                                {errors.cropIds?.message ? <Text style={styles.errorText}>{t(errors.cropIds.message)}</Text> : null}

                                {selectedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && selectedCropIds.length > 1 ? (
                                    <View style={styles.splitSection}>
                                        <Text style={styles.fieldLabel}>{t("expenses.splitModeLabel")}</Text>
                                        <View style={styles.scopeRow}>
                                            {[EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM].map((mode) => {
                                                const isActive = selectedSplitMode === mode;
                                                return (
                                                    <Pressable
                                                        key={mode}
                                                        onPress={() => setValue("splitMode", mode, { shouldValidate: true })}
                                                        style={[styles.scopePill, isActive && styles.scopePillActive]}
                                                    >
                                                        <Text style={[styles.scopePillText, isActive && styles.scopePillTextActive]}>{t(`expenses.splitModes.${mode}`)}</Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        {selectedSplitMode === EXPENSE_SPLIT_MODE.CUSTOM ? (
                                            <Text style={[styles.splitSumText, customSumPaise === effectiveTotalPaise && effectiveTotalPaise > 0 ? styles.splitSumMatch : styles.splitSumMismatch]}>
                                                {t("expenses.customSplitSum", {
                                                    sum: formatRupees(customSumPaise / 100),
                                                    total: formatRupees(effectiveTotalPaise / 100),
                                                })}
                                            </Text>
                                        ) : null}
                                        {typeof errors.customAllocations?.message === "string" ? <Text style={styles.errorText}>{t(errors.customAllocations.message)}</Text> : null}
                                    </View>
                                ) : null}
                            </>
                        )}
                    </AppCard>

                    {/* Section 3: Qty, Unit, Rate, Total */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("expenses.amountSectionTitle")}</Text>

                        <View style={styles.twoCols}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="qty"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.qtyLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(txt) => {
                                                const clean = sanitizeDecimalInput(txt);
                                                onChange(clean);
                                                handleQtyOrRateChange(clean, currentRate);
                                            }}
                                            error={errors.qty?.message ? t(errors.qty.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="unit"
                                    render={({ field: { onChange, value } }) => <AppSelect label={t("expenses.unitLabel")} value={value} options={unitOptions} onChange={onChange} />}
                                />
                            </View>
                        </View>

                        <Text style={styles.rateNoteBox}>{selectedUnit ? t("expenses.rateUnitNote", { unit: t(`expenses.units.${selectedUnit}`) }) : t("expenses.rateGenericNote")}</Text>

                        <View style={styles.twoCols}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="rate"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.rateLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(txt) => {
                                                const clean = sanitizeDecimalInput(txt);
                                                onChange(clean);
                                                handleQtyOrRateChange(currentQty, clean);
                                            }}
                                            containerStyle={styles.lastField}
                                            error={errors.rate?.message ? t(errors.rate.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="totalAmount"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.totalAmountLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            containerStyle={styles.lastField}
                                            error={errors.totalAmount?.message ? t(errors.totalAmount.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                        </View>

                        {Number(currentQty || 0) > 0 && Number(currentRate || 0) > 0 ? (
                            <Text style={styles.calcFormulaLine}>
                                {t("expenses.qtyRateCalcPreview", {
                                    qty: currentQty,
                                    unit: selectedUnit ? t(`expenses.units.${selectedUnit}`) : "",
                                    rate: formatRupees(currentRate),
                                    total: formatRupees(Number(currentQty) * Number(currentRate)),
                                })}
                            </Text>
                        ) : null}

                        {isEditMode && Number(existingExpense?.paidAmount || 0) > 0 ? (
                            <Text style={styles.hintText}>{t("expenses.minTotalEditHint", { amount: formatRupees(existingExpense?.paidAmount) })}</Text>
                        ) : null}
                    </AppCard>

                    {/* Section 4: Shop / Contact */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("expenses.shopSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="contactId"
                            render={({ field: { onChange, value } }) => (
                                <AppSelect
                                    label={isCreditPurchase ? t("expenses.shopRequiredLabel") : t("expenses.shopSelectLabel")}
                                    value={value}
                                    options={shopOptions}
                                    onChange={onChange}
                                    searchable
                                    containerStyle={selectedContactId === "__NEW__" ? undefined : styles.lastField}
                                    error={errors.contactId?.message ? t(errors.contactId.message) : undefined}
                                />
                            )}
                        />

                        {selectedContactId === "__NEW__" ? (
                            <>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(matched) => {
                                        setValue("contactId", matched.id, { shouldValidate: true });
                                        setValue("newShopName", "");
                                        setValue("newShopPhone", "");
                                    }}
                                    onPick={({ name, phone }) => {
                                        setValue("newShopName", name, { shouldValidate: true });
                                        setValue("newShopPhone", phone, { shouldValidate: true });
                                    }}
                                />

                                <Controller
                                    control={control}
                                    name="newShopName"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.newShopNameLabel")}
                                            placeholder="દા.ત. પટેલ એગ્રો સેન્ટર"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={onChange}
                                            error={errors.newShopName?.message ? t(errors.newShopName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newShopPhone"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.newShopPhoneLabel")}
                                            placeholder="10 અંકનો નંબર"
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={onChange}
                                            containerStyle={styles.lastField}
                                            error={errors.newShopPhone?.message ? t(errors.newShopPhone.message) : undefined}
                                        />
                                    )}
                                />
                            </>
                        ) : null}
                    </AppCard>

                    {/* Section 5: Payment (Create Mode Only; Edit payments from Detail screen) */}
                    {!isEditMode ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("expenses.paymentSectionTitle")}</Text>

                            <View style={styles.scopeRow}>
                                {(["FULL", "PARTIAL", "UNPAID"] as const).map((choice) => {
                                    const isActive = selectedPaymentChoice === choice;
                                    return (
                                        <Pressable
                                            key={choice}
                                            onPress={() => setValue("paymentChoice", choice, { shouldValidate: true })}
                                            style={[styles.scopePill, isActive && styles.scopePillActive]}
                                        >
                                            <Text style={[styles.scopePillText, isActive && styles.scopePillTextActive]}>{t(`expenses.paymentChoices.${choice}`)}</Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {selectedPaymentChoice === "PARTIAL" ? (
                                <Controller
                                    control={control}
                                    name="paidAmount"
                                    render={({ field: { onChange, onBlur, value } }) => (
                                        <AppInput
                                            label={t("expenses.paidAmountLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onBlur={onBlur}
                                            onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            error={errors.paidAmount?.message ? t(errors.paidAmount.message) : undefined}
                                        />
                                    )}
                                />
                            ) : null}

                            {selectedPaymentChoice !== "UNPAID" ? (
                                <>
                                    <Text style={styles.fieldLabel}>{t("expenses.paymentModeLabel")}</Text>
                                    <View style={styles.modesRow}>
                                        {PAYMENT_MODES_LIST.map((mode) => {
                                            const isActive = watch("paymentMode") === mode;
                                            return (
                                                <Pressable key={mode} onPress={() => setValue("paymentMode", mode)} style={[styles.modePill, isActive && styles.modePillActive]}>
                                                    <Text style={[styles.modeText, isActive && styles.modeTextActive]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>

                                    {paidByOptions.length > 1 ? (
                                        <Controller
                                            control={control}
                                            name="paidByContactId"
                                            render={({ field: { onChange, value } }) => <AppSelect label={t("expenses.paidByLabel")} value={value} options={paidByOptions} onChange={onChange} />}
                                        />
                                    ) : null}

                                    <Controller
                                        control={control}
                                        name="paymentReferenceNo"
                                        render={({ field: { onChange, onBlur, value } }) => (
                                            <AppInput
                                                label={t("expenses.referenceNoLabel")}
                                                placeholder="UPI / Bill No."
                                                value={value}
                                                onBlur={onBlur}
                                                onChangeText={onChange}
                                                containerStyle={styles.lastField}
                                            />
                                        )}
                                    />
                                </>
                            ) : null}

                            {selectedPaymentChoice !== "FULL" ? <Text style={styles.pendingBanner}>{t("expenses.pendingPreview", { amount: formatRupees(pendingPreviewRupees) })}</Text> : null}
                        </AppCard>
                    ) : null}

                    {/* Section 6: Multiple Bill Photos & Notes */}
                    <AppCard style={styles.card}>
                        <Text style={styles.fieldLabel}>{t("expenses.billPhotosLabel")}</Text>

                        {currentAttachmentUrls.length > 0 ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photosStrip} contentContainerStyle={styles.photosStripContent}>
                                {currentAttachmentUrls.map((photoPath, idx) => (
                                    <View key={photoPath} style={styles.photoThumbCard}>
                                        <Image source={{ uri: resolveServerFileUrl(photoPath) || undefined }} style={styles.photoThumbSquare} resizeMode="cover" />
                                        <Pressable onPress={() => removePhotoAt(idx)} style={styles.photoRemoveBadge} hitSlop={8}>
                                            <X size={13} color={COLORS.textOnPrimary} />
                                        </Pressable>
                                    </View>
                                ))}
                            </ScrollView>
                        ) : null}

                        {isUploadingPhoto ? (
                            <View style={styles.uploadingBox}>
                                <ActivityIndicator size="small" color={COLORS.primary} />
                                <Text style={styles.uploadingText}>{t("expenses.uploadingPhoto")}</Text>
                            </View>
                        ) : currentAttachmentUrls.length < MAX_BILL_PHOTOS ? (
                            <View style={styles.photoButtonsRow}>
                                <Pressable onPress={() => void handlePickBillPhoto("camera")} style={styles.photoPickBtn}>
                                    <Camera size={18} color={COLORS.primary} />
                                    <Text style={styles.photoPickBtnText}>{t("expenses.takePhoto")}</Text>
                                </Pressable>
                                <Pressable onPress={() => void handlePickBillPhoto("gallery")} style={styles.photoPickBtn}>
                                    <ImageIcon size={18} color={COLORS.primary} />
                                    <Text style={styles.photoPickBtnText}>{t("expenses.pickFromGallery")}</Text>
                                </Pressable>
                            </View>
                        ) : null}

                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { onChange, onBlur, value } }) => (
                                <AppInput
                                    label={t("expenses.notesLabel")}
                                    placeholder={t("expenses.notesPlaceholder")}
                                    value={value}
                                    onBlur={onBlur}
                                    onChangeText={onChange}
                                    multiline
                                    numberOfLines={2}
                                    containerStyle={styles.lastField}
                                />
                            )}
                        />
                    </AppCard>
                </>
            )}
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
        gap: SPACING.sm,
        marginBottom: SPACING.md,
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
    deleteBtn: {
        width: TOUCH_TARGET.smallHeight,
        height: TOUCH_TARGET.smallHeight,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
    },
    centerLoader: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
    },
    guardText: {
        fontSize: FONT_SIZES.md,
        color: COLORS.textSecondary,
        textAlign: "center",
        lineHeight: 22,
    },
    card: {
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.md,
        fontWeight: "800",
        color: COLORS.textPrimary,
        marginBottom: SPACING.sm + 2,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "600",
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    kindRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    kindPill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 10,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    kindPillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    kindPillText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    kindPillTextActive: {
        color: COLORS.primary,
    },
    hintText: {
        fontSize: 12,
        color: COLORS.textSecondary,
        marginTop: 6,
        marginBottom: SPACING.md,
    },
    hintBox: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        backgroundColor: COLORS.background,
        padding: SPACING.sm + 2,
        borderRadius: RADIUS.md,
        marginTop: SPACING.xs,
    },
    chipsScroll: {
        flexGrow: 0,
        marginBottom: SPACING.md,
    },
    chipsScrollContent: {
        flexDirection: "row",
        gap: SPACING.xs,
    },
    chip: {
        paddingHorizontal: SPACING.md,
        paddingVertical: 7,
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    chipActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    chipText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "600",
        color: COLORS.textSecondary,
    },
    chipTextActive: {
        color: COLORS.primary,
        fontWeight: "700",
    },
    rateNoteBox: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "600",
        color: COLORS.warning,
        backgroundColor: COLORS.warningTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        borderRadius: RADIUS.sm,
        marginBottom: SPACING.sm,
    },
    calcFormulaLine: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        borderRadius: RADIUS.sm,
        marginTop: SPACING.sm,
    },
    uploadingBox: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: SPACING.sm,
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.md,
        paddingVertical: SPACING.md,
        marginBottom: SPACING.md,
    },
    uploadingText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.primary,
    },
    photoButtonsRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginBottom: SPACING.md,
    },
    photoPickBtn: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        minHeight: TOUCH_TARGET.smallHeight,
        backgroundColor: COLORS.primaryTint,
        borderWidth: 1,
        borderColor: "#B7DFC2",
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm,
    },
    photoPickBtnText: {
        fontSize: FONT_SIZES.xs + 1,
        fontWeight: "700",
        color: COLORS.primary,
    },
    photosStrip: {
        flexGrow: 0,
        marginBottom: SPACING.sm,
    },
    photosStripContent: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    photoThumbCard: {
        width: 104,
        height: 104,
        borderRadius: RADIUS.md,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: COLORS.border,
        position: "relative",
        backgroundColor: COLORS.surfaceMuted,
    },
    photoThumbSquare: {
        width: "100%",
        height: "100%",
    },
    photoRemoveBadge: {
        position: "absolute",
        top: 5,
        right: 5,
        width: 24,
        height: 24,
        borderRadius: RADIUS.pill,
        backgroundColor: "rgba(185, 28, 28, 0.92)",
        alignItems: "center",
        justifyContent: "center",
    },
    scopeRow: {
        flexDirection: "row",
        gap: SPACING.xs,
        marginBottom: SPACING.sm,
    },
    scopePill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 4,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    scopePillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    scopePillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
        textAlign: "center",
    },
    scopePillTextActive: {
        color: COLORS.primary,
    },
    cropSelectList: {
        gap: SPACING.xs,
    },
    cropOptionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 10,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    cropOptionRowActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    checkBox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: COLORS.textMuted,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: COLORS.surface,
    },
    checkBoxActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primary,
    },
    cropOptionTextCol: {
        flex: 1,
    },
    cropOptionTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    cropOptionTitleActive: {
        color: COLORS.primary,
    },
    cropOptionSub: {
        fontSize: 11,
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    customSplitInput: {
        width: 82,
        height: 36,
        borderWidth: 1.5,
        borderColor: COLORS.primary,
        borderRadius: RADIUS.sm,
        backgroundColor: COLORS.surface,
        paddingHorizontal: 8,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
        textAlign: "right",
    },
    splitSection: {
        marginTop: SPACING.md,
    },
    splitSumText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        marginTop: 4,
    },
    splitSumMatch: {
        color: COLORS.success,
    },
    splitSumMismatch: {
        color: COLORS.danger,
    },
    twoCols: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    col: {
        flex: 1,
    },
    lastField: {
        marginBottom: 0,
    },
    modesRow: {
        flexDirection: "row",
        gap: SPACING.xs,
        marginBottom: SPACING.md,
    },
    modePill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 9,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.background,
    },
    modePillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    modeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    modeTextActive: {
        color: COLORS.primary,
    },
    pendingBanner: {
        marginTop: SPACING.sm,
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.danger,
        backgroundColor: COLORS.dangerTint,
        padding: SPACING.sm,
        borderRadius: RADIUS.md,
        textAlign: "center",
    },
    errorText: {
        marginTop: SPACING.xs,
        fontSize: FONT_SIZES.xs,
        color: COLORS.danger,
    },
});
