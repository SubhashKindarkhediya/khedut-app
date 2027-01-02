import { zodResolver } from "@hookform/resolvers/zod";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Check } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, PhoneContactPicker, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import {
    COLORS,
    CONTACT_TYPE,
    ENTRY_SOURCE,
    EXPENSE_ALLOCATION_SCOPE,
    EXPENSE_SPLIT_MODE,
    FONT_SIZES,
    INCOME_CATEGORY,
    INCOME_KIND,
    ITEM_UNIT,
    META_APPROVAL_STATUS,
    META_MEMBER_TYPE,
    META_RECORD_TYPE,
    PAYMENT_MODE,
    RADIUS,
    SPACING,
    TOUCH_TARGET,
} from "@/constants";
import { BillPhotosField } from "@/modules/farming/BillPhotosField";
import { contactService, cropService, farmService, incomeService, uploadService, userFarmMetaService } from "@/services";
import { showErrorToast, useAppStore } from "@/store";
import type { ICreateIncomePayload, IUpdateIncomePayload } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, formatRupees, getActiveContactsList, getOpenFarmsForYear, getTodayIsoDate, resolveCropAllocationPayload, sanitizeDecimalInput } from "@/utils";
import { incomeFormSchema, type TIncomeFormValues, toRupeePaise } from "@/validations";

const CROP_SALE_CATEGORIES: INCOME_CATEGORY[] = [INCOME_CATEGORY.CROP_SALE, INCOME_CATEGORY.BY_PRODUCT];
const OTHER_INCOME_CATEGORIES: INCOME_CATEGORY[] = [INCOME_CATEGORY.GOVT_SUBSIDY, INCOME_CATEGORY.INSURANCE, INCOME_CATEGORY.RENT_OUT, INCOME_CATEGORY.OTHER];
const ALL_INCOME_CATEGORIES: INCOME_CATEGORY[] = [...CROP_SALE_CATEGORIES, ...OTHER_INCOME_CATEGORIES];

const OTHER_DEFAULT_CATEGORIES = new Set<INCOME_CATEGORY>(OTHER_INCOME_CATEGORIES);

type TPartnerShareMode = "" | "PARTNERSHIP" | "OWNER_ONLY" | "PARTNER_ONLY";

const getDefaultPartnerShareMode = (cat: INCOME_CATEGORY): TPartnerShareMode => {
    if (cat === INCOME_CATEGORY.BY_PRODUCT) {
        return "";
    }
    return OTHER_DEFAULT_CATEGORIES.has(cat) ? "OWNER_ONLY" : "PARTNERSHIP";
};

const PARTNER_SHARE_MODES: ReadonlyArray<"PARTNERSHIP" | "OWNER_ONLY" | "PARTNER_ONLY"> = ["PARTNERSHIP", "OWNER_ONLY", "PARTNER_ONLY"];

const INCOME_UNITS_LIST: ITEM_UNIT[] = [
    ITEM_UNIT.MAN,
    ITEM_UNIT.QUINTAL,
    ITEM_UNIT.KG,
    ITEM_UNIT.TON,
    ITEM_UNIT.BAG,
    ITEM_UNIT.VIGHA,
    ITEM_UNIT.ACRE,
    ITEM_UNIT.LITRE,
    ITEM_UNIT.PIECE,
    ITEM_UNIT.HOUR,
    ITEM_UNIT.DAY,
    ITEM_UNIT.OTHER,
];

const PAYMENT_MODES_LIST = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE] as const;
const MAX_RECEIPT_PHOTOS = 5;
const INCOME_DRAFT_STORAGE_KEY = "khedut_income_form_draft_v1";

export default function IncomeFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const params = useLocalSearchParams<{
        id?: string;
        defaultFarmId?: string;
        defaultCropId?: string;
        defaultCategory?: INCOME_CATEGORY;
    }>();
    const incomeId = params.id;
    const isEditMode = Boolean(incomeId);
    const [isUploadingPendingPhoto, setIsUploadingPendingPhoto] = useState(false);
    const hydratedRecordIdRef = useRef<string | null>(null);

    const { data: farms = [], isLoading: isLoadingFarms } = useQuery({
        queryKey: ["farms"],
        queryFn: () => farmService.getAll(),
    });

    const { data: existingIncome, isLoading: isLoadingIncome } = useQuery({
        queryKey: ["income", incomeId],
        queryFn: () => incomeService.getById(incomeId as string),
        enabled: isEditMode && Boolean(incomeId),
    });

    const effectiveFarmYearId = existingIncome?.farmYearId || activeFarmYear?.id || "";

    const { data: crops = [], isLoading: isLoadingCrops } = useQuery({
        queryKey: ["crops", effectiveFarmYearId],
        queryFn: () => cropService.getAll({ farmYearId: effectiveFarmYearId }),
        enabled: Boolean(effectiveFarmYearId),
    });

    const { data: contacts = [], isLoading: isLoadingContacts } = useQuery({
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
    } = useForm<TIncomeFormValues>({
        resolver: zodResolver(incomeFormSchema),
        defaultValues: {
            isEditMode,
            farmYearId: effectiveFarmYearId,
            farmId: params.defaultFarmId || "",
            incomeDate: getTodayIsoDate(),
            kind: params.defaultCategory && OTHER_DEFAULT_CATEGORIES.has(params.defaultCategory) ? INCOME_KIND.OTHER : INCOME_KIND.CROP_SALE,
            category: params.defaultCategory || INCOME_CATEGORY.CROP_SALE,
            allocationScope: EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP,
            splitMode: EXPENSE_SPLIT_MODE.FULL,
            cropIds: params.defaultCropId ? [params.defaultCropId] : [],
            customAllocations: {},
            title: "",
            qty: "",
            unit: ITEM_UNIT.MAN,
            rate: "",
            totalAmount: "",
            contactId: "",
            newBuyerName: "",
            newBuyerPhone: "",
            paymentChoice: "FULL",
            receivedAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            receivedByContactId: "",
            paymentReferenceNo: "",
            attachmentUrls: [],
            notes: "",
            hasFarmPartners: false,
            partnerShareMode: getDefaultPartnerShareMode(params.defaultCategory || INCOME_CATEGORY.CROP_SALE),
            partnerOnlyContactId: "",
        },
    });

    useEffect(() => {
        if (effectiveFarmYearId && !isEditMode) {
            setValue("farmYearId", effectiveFarmYearId);
        }
    }, [effectiveFarmYearId, isEditMode, setValue]);

    useEffect(() => {
        if (isEditMode && existingIncome && !isLoadingContacts && hydratedRecordIdRef.current !== existingIncome.id) {
            hydratedRecordIdRef.current = existingIncome.id;
            const customMap: Record<string, string> = {};
            const cropIds = (existingIncome.allocations || []).map((a) => {
                customMap[a.cropId] = String(Number(a.allocatedAmount));
                return a.cropId;
            });
            let hydratedShareMode: TPartnerShareMode = "PARTNERSHIP";
            let hydratedPartnerContactId = "";
            const overrides = existingIncome.partnerShareOverrides;
            if (Array.isArray(overrides) && overrides.length > 0) {
                const selfIdSet = new Set(contacts.filter((c) => c.isSelf).map((c) => c.id));
                if (overrides.length === 1) {
                    if (selfIdSet.has(overrides[0].contactId)) {
                        hydratedShareMode = "OWNER_ONLY";
                    } else {
                        hydratedShareMode = "PARTNER_ONLY";
                        hydratedPartnerContactId = overrides[0].contactId;
                    }
                }
            }
            reset({
                isEditMode: true,
                farmYearId: existingIncome.farmYearId,
                farmId: existingIncome.farmId || "",
                incomeDate: String(existingIncome.incomeDate).slice(0, 10),
                kind: existingIncome.kind,
                category: existingIncome.category,
                allocationScope: existingIncome.allocationScope,
                splitMode: existingIncome.splitMode,
                cropIds,
                customAllocations: customMap,
                title: existingIncome.title,
                qty: existingIncome.qty != null ? String(Number(existingIncome.qty)) : "",
                unit: existingIncome.unit || "",
                rate: existingIncome.rate != null ? String(Number(existingIncome.rate)) : "",
                totalAmount: String(Number(existingIncome.totalAmount)),
                contactId: existingIncome.contactId || "",
                newBuyerName: "",
                newBuyerPhone: "",
                paymentChoice: "FULL",
                receivedAmount: String(Number(existingIncome.receivedAmount || 0)),
                paymentMode: PAYMENT_MODE.CASH,
                receivedByContactId: "",
                paymentReferenceNo: "",
                attachmentUrls: existingIncome.attachmentUrls?.length ? existingIncome.attachmentUrls : existingIncome.attachmentUrl ? [existingIncome.attachmentUrl] : [],
                notes: existingIncome.notes || "",
                hasFarmPartners: false,
                partnerShareMode: hydratedShareMode,
                partnerOnlyContactId: hydratedPartnerContactId,
            });
        }
    }, [isEditMode, existingIncome, isLoadingContacts, contacts, reset]);

    // Recover draft & Android pending camera result after process restart
    useEffect(() => {
        if (isEditMode) {
            return;
        }
        let isActive = true;
        const recoverDraftAndPendingCamera = async () => {
            try {
                const rawDraft = await AsyncStorage.getItem(INCOME_DRAFT_STORAGE_KEY);
                if (rawDraft && isActive) {
                    const parsed = JSON.parse(rawDraft) as Partial<TIncomeFormValues>;
                    reset({ ...getValues(), ...parsed, isEditMode: false });
                }
            } catch {
                // Ignore corrupted draft silently
            }

            if (Platform.OS === "android") {
                try {
                    const pendingResult = await ImagePicker.getPendingResultAsync();
                    if (pendingResult && !("canceled" in pendingResult && pendingResult.canceled) && "assets" in pendingResult && pendingResult.assets?.length) {
                        if (isActive) {
                            setIsUploadingPendingPhoto(true);
                        }
                        const uploadedUrls: string[] = [];
                        for (const asset of pendingResult.assets) {
                            const uploaded = await uploadService.uploadImage({
                                uri: asset.uri,
                                mimeType: asset.mimeType,
                                fileName: asset.fileName,
                            });
                            uploadedUrls.push(uploaded.url);
                        }
                        if (isActive && uploadedUrls.length > 0) {
                            const existingUrls = getValues("attachmentUrls") || [];
                            const nextUrls = [...existingUrls, ...uploadedUrls].slice(0, MAX_RECEIPT_PHOTOS);
                            setValue("attachmentUrls", nextUrls);
                            await AsyncStorage.setItem(INCOME_DRAFT_STORAGE_KEY, JSON.stringify({ ...getValues(), attachmentUrls: nextUrls }));
                        }
                    }
                } catch {
                    // Ignore pending camera error silently
                } finally {
                    if (isActive) {
                        setIsUploadingPendingPhoto(false);
                    }
                }
            }
        };
        void recoverDraftAndPendingCamera();
        return () => {
            isActive = false;
        };
    }, [isEditMode, getValues, reset, setValue]);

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
    const currentReceivedAmount = watch("receivedAmount");
    const selectedPartnerShareMode = watch("partnerShareMode");
    const selectedPartnerOnlyContactId = watch("partnerOnlyContactId");

    const { data: farmMetas = [] } = useQuery({
        queryKey: ["userFarmMetas", selectedFarmId, effectiveFarmYearId],
        queryFn: () => userFarmMetaService.getAll({ farmId: selectedFarmId, farmYearId: effectiveFarmYearId }),
        enabled: Boolean(selectedFarmId) && Boolean(effectiveFarmYearId),
    });

    const ownerContactId = useMemo(() => contacts.find((c) => c.isSelf)?.id || farmMetas.find((m) => m.memberType === META_MEMBER_TYPE.OWNER && m.contactId)?.contactId || "", [contacts, farmMetas]);

    const partnerCandidates = useMemo(() => {
        const map = new Map<string, { contactId: string; name: string }>();
        const contactNameMap = new Map(contacts.map((c) => [c.id, c.name]));
        for (const meta of farmMetas) {
            if (meta.status !== META_APPROVAL_STATUS.ACCEPTED || meta.metaType !== META_RECORD_TYPE.MEMBERSHIP || meta.isSelfMeta || meta.memberType === META_MEMBER_TYPE.OWNER || !meta.contactId) {
                continue;
            }
            if (Number(meta.incomeSharePct) <= 0 && Number(meta.expenseSharePct) <= 0) {
                continue;
            }
            if (!map.has(meta.contactId)) {
                map.set(meta.contactId, {
                    contactId: meta.contactId,
                    name: contactNameMap.get(meta.contactId) || t(`partnerMeta.memberTypes.${meta.memberType}`, { defaultValue: meta.memberType }),
                });
            }
        }
        return Array.from(map.values());
    }, [farmMetas, contacts, t]);

    const hasFarmPartners = Boolean(selectedFarmId) && partnerCandidates.length > 0 && Boolean(ownerContactId);

    useEffect(() => {
        setValue("hasFarmPartners", hasFarmPartners, { shouldValidate: false });
    }, [hasFarmPartners, setValue]);

    useEffect(() => {
        if (!hasFarmPartners || selectedPartnerShareMode !== "PARTNER_ONLY") {
            return;
        }
        const stillValid = partnerCandidates.some((p) => p.contactId === selectedPartnerOnlyContactId);
        if (!stillValid) {
            setValue("partnerOnlyContactId", partnerCandidates.length === 1 ? partnerCandidates[0].contactId : "");
        }
    }, [hasFarmPartners, selectedPartnerShareMode, partnerCandidates, selectedPartnerOnlyContactId, setValue]);

    const filteredCrops = useMemo(() => {
        if (!selectedFarmId) {
            return crops;
        }
        return crops.filter((crop) => crop.farmId === selectedFarmId);
    }, [crops, selectedFarmId]);

    const displayedCategories = useMemo(() => {
        if (selectedKind === INCOME_KIND.CROP_SALE) {
            return CROP_SALE_CATEGORIES;
        }
        return OTHER_INCOME_CATEGORIES;
    }, [selectedKind]);

    const selectableFarms = useMemo(() => getOpenFarmsForYear(farms, effectiveFarmYearId, existingIncome?.farmId), [farms, effectiveFarmYearId, existingIncome?.farmId]);

    const farmOptions = useMemo(() => {
        const list = [{ label: t("incomes.allFarmsOptional"), value: "" }];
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
        for (const u of INCOME_UNITS_LIST) {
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

    const isCreditSale = selectedKind === INCOME_KIND.CROP_SALE && (isEditMode ? effectiveTotalPaise > toRupeePaise(existingIncome?.receivedAmount || 0) : selectedPaymentChoice !== "FULL");

    const buyerOptions = useMemo(() => {
        const opts: Array<{ label: string; value: string; subtitle?: string; badge?: string; isAction?: boolean; isMuted?: boolean }> = [];
        if (!isCreditSale) {
            opts.push({ label: t("incomes.noBuyerOptional"), value: "", isMuted: true });
        }
        opts.push({ label: t("incomes.newBuyerOption"), value: "__NEW__", isAction: true });
        const sortedContacts = [...getActiveContactsList(contacts, existingIncome?.contactId)]
            .filter((c) => !c.isSelf)
            .sort((a, b) => {
                const aIsBuyer = a.contactType === CONTACT_TYPE.BUYER ? 0 : 1;
                const bIsBuyer = b.contactType === CONTACT_TYPE.BUYER ? 0 : 1;
                return aIsBuyer - bIsBuyer || a.name.localeCompare(b.name);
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
    }, [contacts, isCreditSale, t, existingIncome?.contactId]);

    const receivedByOptions = useMemo(() => {
        const partnerIds = new Set(
            farmMetas
                .filter((m) => m.memberType === META_MEMBER_TYPE.PARTNER || m.memberType === META_MEMBER_TYPE.MANAGER)
                .map((m) => m.contactId)
                .filter(Boolean),
        );
        const selfContact = contacts.find((c) => c.isSelf);
        const opts = [{ label: selfContact ? `${t("incomes.receivedBySelf")} (${selfContact.name})` : t("incomes.receivedBySelf"), value: "" }];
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

    const handleKindSwitch = (kind: INCOME_KIND) => {
        setValue("kind", kind);
        let nextCat = selectedCategory;
        if (kind === INCOME_KIND.CROP_SALE && !CROP_SALE_CATEGORIES.includes(selectedCategory)) {
            nextCat = INCOME_CATEGORY.CROP_SALE;
            setValue("category", nextCat);
        } else if (kind === INCOME_KIND.OTHER && !OTHER_INCOME_CATEGORIES.includes(selectedCategory)) {
            nextCat = INCOME_CATEGORY.GOVT_SUBSIDY;
            setValue("category", nextCat);
        }
        if (!isEditMode) {
            setValue("partnerShareMode", getDefaultPartnerShareMode(nextCat), { shouldValidate: false });
            setValue("partnerOnlyContactId", "", { shouldValidate: false });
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
        const exists = selectedCropIds.includes(cropId);
        if (selectedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP) {
            if (exists) {
                setValue("cropIds", [], { shouldValidate: true });
                return;
            }
            setValue("cropIds", [cropId], { shouldValidate: true });
            const pickedCrop = crops.find((c) => c.id === cropId);
            if (pickedCrop && !selectedFarmId) {
                setValue("farmId", pickedCrop.farmId);
            }
            return;
        }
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

    const handlePhotosChange = (nextUrls: string[]) => {
        setValue("attachmentUrls", nextUrls);
        if (!isEditMode) {
            void AsyncStorage.setItem(INCOME_DRAFT_STORAGE_KEY, JSON.stringify({ ...getValues(), attachmentUrls: nextUrls }));
        }
    };

    const handleBeforeLaunchPicker = async () => {
        if (!isEditMode) {
            await AsyncStorage.setItem(INCOME_DRAFT_STORAGE_KEY, JSON.stringify(getValues()));
        }
    };

    const saveMutation = useMutation({
        mutationFn: async (values: TIncomeFormValues) => {
            const q = values.qty ? Number(values.qty) : null;
            const r = values.rate ? Number(values.rate) : null;
            const explicitTotal = values.totalAmount ? Number(values.totalAmount) : undefined;
            const allocationPayload = resolveCropAllocationPayload(values.allocationScope, values.splitMode, values.cropIds, values.customAllocations);

            const buyerPayload =
                values.contactId === "__NEW__"
                    ? {
                          contactName: values.newBuyerName.trim(),
                          contactType: values.kind === INCOME_KIND.CROP_SALE ? CONTACT_TYPE.BUYER : CONTACT_TYPE.OTHER,
                          ...(values.newBuyerPhone.trim() ? { contactPhone: values.newBuyerPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : { contactId: null };

            const resolvedPartnerShareOverrides =
                !hasFarmPartners || values.partnerShareMode === "PARTNERSHIP"
                    ? null
                    : !values.partnerShareMode || values.partnerShareMode === "OWNER_ONLY"
                      ? [{ contactId: ownerContactId, sharePct: 100 }]
                      : [{ contactId: values.partnerOnlyContactId, sharePct: 100 }];

            if (isEditMode && incomeId) {
                if (Number(existingIncome?.receivedAmount || 0) > 0 && explicitTotal !== undefined && toRupeePaise(explicitTotal) < toRupeePaise(existingIncome?.receivedAmount)) {
                    throw new Error(t("incomes.minTotalEditHint", { amount: formatRupees(existingIncome?.receivedAmount) }));
                }
                const updatePayload: IUpdateIncomePayload = {
                    farmYearId: effectiveFarmYearId,
                    farmId: values.farmId || null,
                    incomeDate: values.incomeDate,
                    kind: values.kind,
                    category: values.category,
                    ...allocationPayload,
                    ...buyerPayload,
                    title: values.title.trim(),
                    qty: q,
                    unit: values.unit ? (values.unit as ITEM_UNIT) : null,
                    rate: r,
                    ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                    partnerShareOverrides: resolvedPartnerShareOverrides,
                    attachmentUrls: values.attachmentUrls,
                    attachmentUrl: values.attachmentUrls[0] ?? null,
                    notes: values.notes.trim() || null,
                };
                return incomeService.update(incomeId, updatePayload);
            }

            const totalPaise = toRupeePaise(explicitTotal ?? (q && r ? q * r : 0));
            const receivedAmount = values.paymentChoice === "FULL" ? totalPaise / 100 : values.paymentChoice === "PARTIAL" ? Number(values.receivedAmount || 0) : 0;

            const createPayload: ICreateIncomePayload = {
                farmYearId: effectiveFarmYearId,
                farmId: values.farmId || null,
                incomeDate: values.incomeDate,
                kind: values.kind,
                category: values.category,
                ...allocationPayload,
                ...(values.contactId === "__NEW__"
                    ? {
                          contactName: values.newBuyerName.trim(),
                          contactType: values.kind === INCOME_KIND.CROP_SALE ? CONTACT_TYPE.BUYER : CONTACT_TYPE.OTHER,
                          ...(values.newBuyerPhone.trim() ? { contactPhone: values.newBuyerPhone.trim() } : {}),
                      }
                    : values.contactId
                      ? { contactId: values.contactId }
                      : {}),
                title: values.title.trim(),
                qty: q,
                unit: values.unit ? (values.unit as ITEM_UNIT) : null,
                rate: r,
                ...(explicitTotal !== undefined ? { totalAmount: explicitTotal } : {}),
                receivedAmount,
                ...(receivedAmount > 0 && values.receivedByContactId ? { receivedByContactId: values.receivedByContactId } : {}),
                paymentMode: values.paymentMode,
                paymentReferenceNo: values.paymentReferenceNo.trim() || null,
                source: ENTRY_SOURCE.MANUAL,
                partnerShareOverrides: resolvedPartnerShareOverrides,
                attachmentUrls: values.attachmentUrls,
                attachmentUrl: values.attachmentUrls[0] ?? null,
                notes: values.notes.trim() || null,
            };
            return incomeService.create(createPayload);
        },
        onSuccess: async () => {
            if (!isEditMode) {
                await AsyncStorage.removeItem(INCOME_DRAFT_STORAGE_KEY).catch(() => undefined);
            }
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["incomes"] }),
                queryClient.invalidateQueries({ queryKey: ["income", incomeId] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
                queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
                queryClient.invalidateQueries({ queryKey: ["settlementCalculate"] }),
                queryClient.invalidateQueries({ queryKey: ["pendingDues"] }),
            ]);
            router.back();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            showErrorToast(msg);
        },
    });

    const handleCancelBack = () => {
        if (!isEditMode) {
            void AsyncStorage.removeItem(INCOME_DRAFT_STORAGE_KEY).catch(() => undefined);
        }
        router.back();
    };

    const previewPendingPaise = useMemo(() => {
        if (selectedPaymentChoice === "FULL") {
            return 0;
        }
        if (selectedPaymentChoice === "UNPAID") {
            return effectiveTotalPaise;
        }
        return Math.max(0, effectiveTotalPaise - toRupeePaise(currentReceivedAmount));
    }, [selectedPaymentChoice, effectiveTotalPaise, currentReceivedAmount]);

    const categoryChipsToRender = isEditMode ? ALL_INCOME_CATEGORIES : displayedCategories;
    const isFormReady = !(isEditMode && (isLoadingIncome || isLoadingContacts)) && !isLoadingFarms;

    return (
        <ScreenWrapper
            scrollable
            contentContainerStyle={styles.container}
            footer={
                isFormReady ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={handleCancelBack}
                        onSave={handleSubmit(
                            (values) => saveMutation.mutate(values),
                            (formErrors) => {
                                const firstKey = extractFirstFormError(formErrors);
                                showErrorToast(firstKey ? t(firstKey) : t("validation.amountInvalid"));
                            },
                        )}
                        loading={saveMutation.isPending || isUploadingPendingPhoto}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={handleCancelBack} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.title}>{isEditMode ? t("incomes.editTitle") : t("incomes.addIncome")}</Text>
            </View>

            {!isEditMode ? <ViewingOldYearBanner /> : null}

            {(isEditMode && isLoadingIncome) || isLoadingFarms ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : (
                <>
                    {/* Section 1: Income Type & Title */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("incomes.itemSectionTitle")}</Text>

                        <Text style={styles.fieldLabel}>{t("incomes.kindLabel")}</Text>
                        <View style={styles.kindRow}>
                            {[INCOME_KIND.CROP_SALE, INCOME_KIND.OTHER].map((kind) => {
                                const isActive = selectedKind === kind;
                                return (
                                    <Pressable key={kind} onPress={() => handleKindSwitch(kind)} style={[styles.kindPill, isActive && styles.kindPillActive]}>
                                        <Text style={[styles.kindTitle, isActive && styles.kindTitleActive]}>{t(`incomes.kinds.${kind}`)}</Text>
                                        <Text style={[styles.kindHint, isActive && styles.kindHintActive]}>{t(`incomes.kindHints.${kind}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Text style={styles.fieldLabel}>{t("incomes.categoryLabel")}</Text>
                        <View style={styles.categoryWrap}>
                            {categoryChipsToRender.map((cat) => {
                                const isSelected = selectedCategory === cat;
                                return (
                                    <Pressable
                                        key={cat}
                                        onPress={() => {
                                            setValue("category", cat);
                                            setValue("kind", OTHER_DEFAULT_CATEGORIES.has(cat) ? INCOME_KIND.OTHER : INCOME_KIND.CROP_SALE);
                                            if (!isEditMode) {
                                                setValue("partnerShareMode", getDefaultPartnerShareMode(cat), { shouldValidate: false });
                                                setValue("partnerOnlyContactId", "", { shouldValidate: false });
                                            }
                                        }}
                                        style={[styles.catChip, isSelected && styles.catChipActive]}
                                    >
                                        <Text style={[styles.catChipText, isSelected && styles.catChipTextActive]}>{t(`incomes.categories.${cat}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <View style={styles.fieldSpacing}>
                            <Controller
                                control={control}
                                name="incomeDate"
                                render={({ field: { value, onChange } }) => (
                                    <AppDatePicker
                                        label={t("incomes.dateLabel")}
                                        value={value}
                                        onChange={onChange}
                                        allowClear={false}
                                        error={errors.incomeDate?.message ? t(errors.incomeDate.message) : undefined}
                                    />
                                )}
                            />
                        </View>

                        <Controller
                            control={control}
                            name="title"
                            render={({ field: { value, onChange, onBlur } }) => (
                                <AppInput
                                    label={t("incomes.titleLabel")}
                                    placeholder={t("incomes.titlePlaceholder")}
                                    value={value}
                                    onChangeText={onChange}
                                    onBlur={onBlur}
                                    error={errors.title?.message ? t(errors.title.message) : undefined}
                                />
                            )}
                        />
                    </AppCard>

                    {/* Section 2: Crop & Farm Allocation */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("incomes.allocationSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="farmId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("incomes.farmOptionalLabel")}
                                    value={value}
                                    options={farmOptions}
                                    onChange={(nextFarm) => {
                                        onChange(nextFarm);
                                        if (nextFarm) {
                                            const kept = selectedCropIds.filter((id) => crops.find((c) => c.id === id)?.farmId === nextFarm);
                                            setValue("cropIds", kept);
                                        }
                                    }}
                                />
                            )}
                        />

                        <Text style={styles.fieldLabel}>{t("incomes.scopeLabel")}</Text>
                        <View style={styles.scopeRow}>
                            {[EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP, EXPENSE_ALLOCATION_SCOPE.MULTI_CROP, EXPENSE_ALLOCATION_SCOPE.GENERAL].map((scope) => {
                                const isActive = selectedScope === scope;
                                return (
                                    <Pressable key={scope} onPress={() => switchScope(scope)} style={[styles.scopeTab, isActive && styles.scopeTabActive]}>
                                        <Text style={[styles.scopeText, isActive && styles.scopeTextActive]}>{t(`incomes.scopes.${scope}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {selectedScope === EXPENSE_ALLOCATION_SCOPE.GENERAL ? (
                            <View style={styles.generalHintBox}>
                                <Text style={styles.generalHintText}>{t("incomes.generalHint")}</Text>
                            </View>
                        ) : (
                            <View style={styles.cropsBox}>
                                <Text style={styles.fieldLabel}>{selectedScope === EXPENSE_ALLOCATION_SCOPE.SINGLE_CROP ? t("incomes.cropSelectLabel") : t("incomes.multiCropSelectLabel")}</Text>

                                {filteredCrops.length === 0 ? (
                                    <Text style={styles.noCropsNote}>{t("crops.emptyTitle")}</Text>
                                ) : (
                                    filteredCrops.map((crop) => {
                                        const isChecked = selectedCropIds.includes(crop.id);
                                        return (
                                            <Pressable key={crop.id} onPress={() => toggleCropSelection(crop.id)} style={[styles.cropCheckRow, isChecked && styles.cropCheckRowActive]}>
                                                <View style={[styles.checkBox, isChecked && styles.checkBoxActive]}>{isChecked ? <Check size={13} color={COLORS.textOnPrimary} /> : null}</View>
                                                <View style={styles.cropCheckTextCol}>
                                                    <Text style={styles.cropCheckName}>{crop.cropName}</Text>
                                                    <Text style={styles.cropCheckSub}>
                                                        {farmNameById.get(crop.farmId) || ""} • {t(`crops.seasons.${crop.seasonType}`)}
                                                        {crop.areaValue ? ` • ${Number(crop.areaValue)} ${t(`farms.areaUnits.${crop.areaUnit}`)}` : ""}
                                                    </Text>
                                                </View>
                                            </Pressable>
                                        );
                                    })
                                )}
                                {errors.cropIds?.message ? <Text style={styles.errorText}>{t(errors.cropIds.message)}</Text> : null}

                                {selectedScope === EXPENSE_ALLOCATION_SCOPE.MULTI_CROP && selectedCropIds.length > 1 ? (
                                    <View style={styles.splitSection}>
                                        <Text style={styles.fieldLabel}>{t("incomes.splitModeLabel")}</Text>
                                        <View style={styles.scopeRow}>
                                            {[EXPENSE_SPLIT_MODE.PROPORTIONAL_AREA, EXPENSE_SPLIT_MODE.EQUAL, EXPENSE_SPLIT_MODE.CUSTOM].map((mode) => {
                                                const isActive = selectedSplitMode === mode;
                                                return (
                                                    <Pressable
                                                        key={mode}
                                                        onPress={() => setValue("splitMode", mode, { shouldValidate: true })}
                                                        style={[styles.scopeTab, isActive && styles.scopeTabActive]}
                                                    >
                                                        <Text style={[styles.scopeText, isActive && styles.scopeTextActive]} numberOfLines={1}>
                                                            {t(`expenses.splitModes.${mode}`)}
                                                        </Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        {selectedSplitMode === EXPENSE_SPLIT_MODE.CUSTOM ? (
                                            <View style={styles.customSplitList}>
                                                {selectedCropIds.map((cropId) => {
                                                    const c = crops.find((item) => item.id === cropId);
                                                    return (
                                                        <View key={cropId} style={styles.customSplitRow}>
                                                            <Text style={styles.customSplitName} numberOfLines={1}>
                                                                {c?.cropName || cropId}
                                                            </Text>
                                                            <View style={styles.customSplitInputWrap}>
                                                                <Text style={styles.rupeeSmall}>₹</Text>
                                                                <TextInput
                                                                    style={styles.customSplitInput}
                                                                    keyboardType="decimal-pad"
                                                                    placeholder="0"
                                                                    placeholderTextColor={COLORS.textMuted}
                                                                    value={customAllocations[cropId] || ""}
                                                                    onChangeText={(txt) =>
                                                                        setValue("customAllocations", { ...customAllocations, [cropId]: sanitizeDecimalInput(txt) }, { shouldValidate: true })
                                                                    }
                                                                />
                                                            </View>
                                                        </View>
                                                    );
                                                })}
                                                <Text style={[styles.splitSumHint, customSumPaise === effectiveTotalPaise ? { color: COLORS.success } : { color: COLORS.danger }]}>
                                                    {t("expenses.customSplitSum", {
                                                        sum: formatRupees(customSumPaise / 100),
                                                        total: formatRupees(effectiveTotalPaise / 100),
                                                    })}
                                                </Text>
                                                {typeof errors.customAllocations?.message === "string" ? <Text style={styles.errorText}>{t(errors.customAllocations.message)}</Text> : null}
                                            </View>
                                        ) : null}
                                    </View>
                                ) : null}
                            </View>
                        )}

                        {hasFarmPartners ? (
                            <View style={styles.partnerShareBox}>
                                <Text style={styles.fieldLabel}>{t("incomes.partnerShareLabel")}</Text>
                                <View style={styles.partnerModesRow}>
                                    {PARTNER_SHARE_MODES.map((mode) => {
                                        const isActive = selectedPartnerShareMode === mode;
                                        return (
                                            <Pressable
                                                key={mode}
                                                onPress={() => {
                                                    setValue("partnerShareMode", mode, { shouldValidate: true });
                                                    if (mode !== "PARTNER_ONLY") {
                                                        setValue("partnerOnlyContactId", "", { shouldValidate: false });
                                                    } else if (partnerCandidates.length === 1) {
                                                        setValue("partnerOnlyContactId", partnerCandidates[0].contactId, { shouldValidate: true });
                                                    }
                                                }}
                                                style={[styles.partnerModeChip, isActive && styles.partnerModeChipActive]}
                                            >
                                                <Text style={[styles.partnerModeText, isActive && styles.partnerModeTextActive]}>{t(`incomes.partnerShareModes.${mode}`)}</Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>

                                {!selectedPartnerShareMode ? (
                                    <Text style={styles.partnerPromptText}>{t("incomes.partnerSharePrompt")}</Text>
                                ) : (
                                    <Text style={styles.partnerHintText}>{t("incomes.partnerShareHint")}</Text>
                                )}

                                {errors.partnerShareMode?.message ? <Text style={styles.errorText}>{t(errors.partnerShareMode.message)}</Text> : null}

                                {selectedPartnerShareMode === "PARTNER_ONLY" && partnerCandidates.length > 1 ? (
                                    <View style={styles.partnerPickerWrap}>
                                        <Text style={styles.partnerPickerLabel}>{t("incomes.partnerShareSelectPartner")}</Text>
                                        <View style={styles.partnerModesRow}>
                                            {partnerCandidates.map((p) => {
                                                const picked = selectedPartnerOnlyContactId === p.contactId;
                                                return (
                                                    <Pressable
                                                        key={p.contactId}
                                                        onPress={() => setValue("partnerOnlyContactId", p.contactId, { shouldValidate: true })}
                                                        style={[styles.partnerModeChip, picked && styles.partnerModeChipActive]}
                                                    >
                                                        <Text style={[styles.partnerModeText, picked && styles.partnerModeTextActive]}>{p.name}</Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>
                                    </View>
                                ) : null}
                                {errors.partnerOnlyContactId?.message ? <Text style={styles.errorText}>{t(errors.partnerOnlyContactId.message)}</Text> : null}
                            </View>
                        ) : null}
                    </AppCard>

                    {/* Section 3: Qty, Unit, Rate, Total & Weighbridge / Bill Photos */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("incomes.amountSectionTitle")}</Text>

                        <View style={styles.row}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="qty"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("expenses.qtyLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            value={value}
                                            onChangeText={(txt) => {
                                                const sanitized = sanitizeDecimalInput(txt);
                                                onChange(sanitized);
                                                handleQtyOrRateChange(sanitized, currentRate);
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
                                    render={({ field: { value, onChange } }) => <AppSelect label={t("expenses.unitLabel")} value={value} options={unitOptions} onChange={onChange} />}
                                />
                            </View>
                        </View>

                        <View style={styles.rateNoteBox}>
                            <Text style={styles.rateNoteText}>{selectedUnit ? t("expenses.rateUnitNote", { unit: t(`expenses.units.${selectedUnit}`) }) : t("expenses.rateGenericNote")}</Text>
                        </View>

                        <View style={styles.row}>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="rate"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("expenses.rateLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onChangeText={(txt) => {
                                                const sanitized = sanitizeDecimalInput(txt);
                                                onChange(sanitized);
                                                handleQtyOrRateChange(currentQty, sanitized);
                                            }}
                                            error={errors.rate?.message ? t(errors.rate.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                            <View style={styles.col}>
                                <Controller
                                    control={control}
                                    name="totalAmount"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("incomes.totalAmountLabel")}
                                            placeholder="0"
                                            keyboardType="decimal-pad"
                                            prefixText="₹"
                                            value={value}
                                            onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                            error={errors.totalAmount?.message ? t(errors.totalAmount.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                        </View>

                        {isEditMode && Number(existingIncome?.receivedAmount || 0) > 0 ? (
                            <Text style={styles.minEditHint}>{t("incomes.minTotalEditHint", { amount: formatRupees(existingIncome?.receivedAmount) })}</Text>
                        ) : null}

                        <BillPhotosField
                            label={t("incomes.billPhotosLabel")}
                            urls={currentAttachmentUrls}
                            onChange={handlePhotosChange}
                            maxPhotos={MAX_RECEIPT_PHOTOS}
                            onBeforeLaunchPicker={handleBeforeLaunchPicker}
                            isUploadingExternal={isUploadingPendingPhoto}
                        />
                    </AppCard>

                    {/* Section 4: Buyer / Trader */}
                    <AppCard style={styles.card}>
                        <Text style={styles.sectionTitle}>{t("incomes.buyerSectionTitle")}</Text>

                        <Controller
                            control={control}
                            name="contactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={isCreditSale ? t("incomes.buyerRequiredLabel") : t("incomes.buyerSelectLabel")}
                                    value={value}
                                    options={buyerOptions}
                                    onChange={onChange}
                                    searchable
                                    error={errors.contactId?.message ? t(errors.contactId.message) : undefined}
                                />
                            )}
                        />

                        {selectedContactId === "__NEW__" ? (
                            <View style={styles.newBuyerBox}>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(matched) => {
                                        setValue("contactId", matched.id, { shouldValidate: true });
                                        setValue("newBuyerName", "");
                                        setValue("newBuyerPhone", "");
                                    }}
                                    onPick={({ name, phone }) => {
                                        setValue("newBuyerName", name, { shouldValidate: true });
                                        setValue("newBuyerPhone", phone, { shouldValidate: true });
                                    }}
                                />

                                <Controller
                                    control={control}
                                    name="newBuyerName"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("incomes.newBuyerNameLabel")}
                                            placeholder={t("incomes.newBuyerNameLabel")}
                                            value={value}
                                            onChangeText={onChange}
                                            error={errors.newBuyerName?.message ? t(errors.newBuyerName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newBuyerPhone"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("incomes.newBuyerPhoneLabel")}
                                            placeholder="9876543210"
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                            error={errors.newBuyerPhone?.message ? t(errors.newBuyerPhone.message) : undefined}
                                        />
                                    )}
                                />
                            </View>
                        ) : null}
                    </AppCard>

                    {/* Section 5: Receipt Details (Create Mode Only) */}
                    {!isEditMode ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.sectionTitle}>{t("incomes.paymentSectionTitle")}</Text>

                            <View style={styles.scopeRow}>
                                {(["FULL", "PARTIAL", "UNPAID"] as const).map((choice) => {
                                    const isActive = selectedPaymentChoice === choice;
                                    return (
                                        <Pressable
                                            key={choice}
                                            onPress={() => {
                                                setValue("paymentChoice", choice, { shouldValidate: true });
                                                if (choice === "FULL") {
                                                    setValue("receivedAmount", "");
                                                }
                                            }}
                                            style={[styles.scopeTab, isActive && styles.scopeTabActive]}
                                        >
                                            <Text style={[styles.scopeText, isActive && styles.scopeTextActive]} numberOfLines={1}>
                                                {t(`incomes.paymentChoices.${choice}`)}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {selectedPaymentChoice === "PARTIAL" ? (
                                <View style={styles.fieldSpacing}>
                                    <Controller
                                        control={control}
                                        name="receivedAmount"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("incomes.receivedAmountLabel")}
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                                prefixText="₹"
                                                value={value}
                                                onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                                error={errors.receivedAmount?.message ? t(errors.receivedAmount.message) : undefined}
                                            />
                                        )}
                                    />
                                    {effectiveTotalPaise > 0 ? <Text style={styles.pendingHint}>{t("incomes.pendingPreview", { amount: formatRupees(previewPendingPaise / 100) })}</Text> : null}
                                </View>
                            ) : null}

                            {selectedPaymentChoice !== "UNPAID" ? (
                                <>
                                    <Text style={[styles.fieldLabel, { marginTop: SPACING.md }]}>{t("expenses.paymentModeLabel")}</Text>
                                    <Controller
                                        control={control}
                                        name="paymentMode"
                                        render={({ field: { value, onChange } }) => (
                                            <View style={styles.modesRow}>
                                                {PAYMENT_MODES_LIST.map((mode) => {
                                                    const isSelected = value === mode;
                                                    return (
                                                        <Pressable key={mode} onPress={() => onChange(mode)} style={[styles.modePill, isSelected && styles.modePillActive]}>
                                                            <Text style={[styles.modeText, isSelected && styles.modeTextActive]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        )}
                                    />

                                    {receivedByOptions.length > 1 ? (
                                        <View style={styles.fieldSpacing}>
                                            <Controller
                                                control={control}
                                                name="receivedByContactId"
                                                render={({ field: { value, onChange } }) => (
                                                    <AppSelect label={t("incomes.receivedByLabel")} value={value} options={receivedByOptions} onChange={onChange} />
                                                )}
                                            />
                                        </View>
                                    ) : null}

                                    <View style={styles.fieldSpacing}>
                                        <Controller
                                            control={control}
                                            name="paymentReferenceNo"
                                            render={({ field: { value, onChange } }) => (
                                                <AppInput label={t("incomes.referenceNoLabel")} placeholder="UPI Ref / Weighbridge Slip No." value={value} onChangeText={onChange} />
                                            )}
                                        />
                                    </View>
                                </>
                            ) : null}
                        </AppCard>
                    ) : null}

                    {/* Section 6: Notes & Submit */}
                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} multiline numberOfLines={3} value={value} onChangeText={onChange} />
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
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.sm + 2,
        marginBottom: SPACING.md,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.border,
        gap: SPACING.sm,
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
        fontSize: FONT_SIZES.xl,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    center: {
        paddingVertical: SPACING.xxl,
        alignItems: "center",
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
        fontWeight: "700",
        color: COLORS.textPrimary,
        marginBottom: 8,
    },
    fieldSpacing: {
        marginTop: SPACING.sm + 2,
    },
    kindRow: {
        flexDirection: "row",
        gap: SPACING.sm,
        marginBottom: SPACING.md,
    },
    kindPill: {
        flex: 1,
        padding: SPACING.sm + 2,
        borderRadius: RADIUS.md,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    kindPillActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    kindTitle: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    kindTitleActive: {
        color: COLORS.primary,
    },
    kindHint: {
        fontSize: 11,
        color: COLORS.textSecondary,
        marginTop: 3,
        lineHeight: 15,
    },
    kindHintActive: {
        color: COLORS.textPrimary,
    },
    categoryWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: SPACING.sm,
    },
    catChip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    catChipActive: {
        backgroundColor: COLORS.primary,
        borderColor: COLORS.primary,
    },
    catChipText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    catChipTextActive: {
        color: COLORS.textOnPrimary,
    },
    scopeRow: {
        flexDirection: "row",
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: 3,
        gap: 4,
    },
    scopeTab: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 8,
        borderRadius: RADIUS.sm,
    },
    scopeTabActive: {
        backgroundColor: COLORS.surface,
        elevation: 1,
    },
    scopeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    scopeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    generalHintBox: {
        backgroundColor: COLORS.primaryTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm + 2,
        marginTop: SPACING.sm,
    },
    generalHintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.primary,
        fontWeight: "700",
        lineHeight: 18,
    },
    partnerShareBox: {
        marginTop: SPACING.md,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    partnerModesRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 4,
    },
    partnerModeChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    partnerModeChipActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    partnerModeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    partnerModeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    partnerHintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textMuted,
        marginTop: 6,
    },
    partnerPromptText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.accent,
        fontWeight: "700",
        marginTop: 6,
    },
    partnerPickerWrap: {
        marginTop: SPACING.sm,
    },
    partnerPickerLabel: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginBottom: 4,
    },
    cropsBox: {
        marginTop: SPACING.md,
    },
    noCropsNote: {
        fontSize: FONT_SIZES.sm,
        color: COLORS.textMuted,
        fontStyle: "italic",
    },
    cropCheckRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: SPACING.sm,
        padding: SPACING.sm + 2,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginBottom: SPACING.xs + 2,
    },
    cropCheckRowActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primaryTint,
    },
    checkBox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: COLORS.surface,
    },
    checkBoxActive: {
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primary,
    },
    cropCheckTextCol: {
        flex: 1,
    },
    cropCheckName: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    cropCheckSub: {
        fontSize: 11,
        color: COLORS.textSecondary,
        marginTop: 1,
    },
    splitSection: {
        marginTop: SPACING.md,
    },
    customSplitList: {
        marginTop: SPACING.sm,
        gap: 8,
    },
    customSplitRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    customSplitName: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    customSplitInputWrap: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        paddingHorizontal: SPACING.sm,
        width: 120,
        height: 40,
    },
    rupeeSmall: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginRight: 4,
    },
    customSplitInput: {
        flex: 1,
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    splitSumHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        marginTop: 4,
    },
    row: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    col: {
        flex: 1,
    },
    rateNoteBox: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.sm,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
        marginBottom: SPACING.sm,
    },
    rateNoteText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    minEditHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.warning,
        marginTop: 4,
    },
    newBuyerBox: {
        marginTop: SPACING.sm,
        paddingTop: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceMuted,
    },
    pendingHint: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "800",
        color: COLORS.warning,
        marginTop: 4,
    },
    modesRow: {
        flexDirection: "row",
        gap: 6,
    },
    modePill: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 8,
        borderRadius: RADIUS.md,
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    modePillActive: {
        backgroundColor: COLORS.primaryTint,
        borderColor: COLORS.primary,
    },
    modeText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    modeTextActive: {
        color: COLORS.primary,
        fontWeight: "800",
    },
    errorText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.danger,
        marginTop: 4,
    },
});
