import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ChevronDown, ChevronUp, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppCard, AppDatePicker, AppInput, AppSelect, FormStickyFooter, type ISelectOption, PhoneContactPicker, ScreenWrapper, ViewingOldYearBanner } from "@/components/ui";
import {
    COLORS,
    COMMON_STATUS,
    CONTACT_TYPE,
    DEFAULT_COUNTRY_CODE,
    DRIVER_FEE_TYPE,
    EQUIPMENT_META_TYPE,
    FONT_SIZES,
    PAYMENT_DIRECTION,
    PAYMENT_MODE,
    PAYMENT_TARGET_TYPE,
    RADIUS,
    RENTAL_BILLING_UNIT,
    RENTAL_DRIVER_FEE_TYPE,
    SPACING,
    TOUCH_TARGET,
} from "@/constants";
import { contactService, equipmentRentalService, equipmentService, paymentService, userEquipmentMetaService } from "@/services";
import { showErrorToast, showSuccessToast, useAppStore } from "@/store";
import type { ICreateEquipmentRentalPayload, IUpdateEquipmentRentalPayload } from "@/types";
import { extractApiErrorMessage, extractFirstFormError, formatRupees, getActiveContactsList, getTodayIsoDate, sanitizeDecimalInput } from "@/utils";
import { equipmentRentalFormSchema, type TEquipmentRentalFormValues, toRupeePaise } from "@/validations";

const BILLING_UNITS_LIST: RENTAL_BILLING_UNIT[] = [
    RENTAL_BILLING_UNIT.VIGHA,
    RENTAL_BILLING_UNIT.HOUR,
    RENTAL_BILLING_UNIT.DAY,
    RENTAL_BILLING_UNIT.TRIP,
    RENTAL_BILLING_UNIT.PIECE,
    RENTAL_BILLING_UNIT.FIXED,
    RENTAL_BILLING_UNIT.ACRE,
];

const DRIVER_FEE_TYPES_LIST: RENTAL_DRIVER_FEE_TYPE[] = [RENTAL_DRIVER_FEE_TYPE.NONE, RENTAL_DRIVER_FEE_TYPE.PERCENT, RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT, RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP];

const PAYMENT_MODES_LIST: PAYMENT_MODE[] = [PAYMENT_MODE.CASH, PAYMENT_MODE.UPI, PAYMENT_MODE.BANK, PAYMENT_MODE.CHEQUE];

const mapMetaFeeTypeToRental = (feeType: DRIVER_FEE_TYPE): RENTAL_DRIVER_FEE_TYPE => {
    if (feeType === DRIVER_FEE_TYPE.PERCENT) {
        return RENTAL_DRIVER_FEE_TYPE.PERCENT;
    }
    if (feeType === DRIVER_FEE_TYPE.FIXED_PER_UNIT) {
        return RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT;
    }
    if (feeType === DRIVER_FEE_TYPE.FIXED_PER_TRIP) {
        return RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP;
    }
    return RENTAL_DRIVER_FEE_TYPE.NONE;
};

const mapRentalFeeToMeta = (feeType: RENTAL_DRIVER_FEE_TYPE): DRIVER_FEE_TYPE => {
    if (feeType === RENTAL_DRIVER_FEE_TYPE.PERCENT) {
        return DRIVER_FEE_TYPE.PERCENT;
    }
    if (feeType === RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT) {
        return DRIVER_FEE_TYPE.FIXED_PER_UNIT;
    }
    if (feeType === RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP) {
        return DRIVER_FEE_TYPE.FIXED_PER_TRIP;
    }
    return DRIVER_FEE_TYPE.NONE;
};

export default function EquipmentRentalFormScreen() {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { id, equipmentId: initialEquipmentId, partyContactId: initialPartyContactId } = useLocalSearchParams<{ id?: string; equipmentId?: string; partyContactId?: string }>();
    const isEditMode = Boolean(id);
    const activeFarmYear = useAppStore((state) => state.activeFarmYear);

    const [formErrorBanner, setFormErrorBanner] = useState<string | null>(null);
    const lastAppliedEquipMetaRef = useRef<string>("");
    const rateTouchedManuallyRef = useRef<boolean>(false);

    const { data: existingRental, isLoading: isLoadingExisting } = useQuery({
        queryKey: ["equipmentRental", id],
        queryFn: () => equipmentRentalService.getById(id as string),
        enabled: isEditMode,
    });

    const { data: equipments = [] } = useQuery({
        queryKey: ["equipments"],
        queryFn: () => equipmentService.getAll(),
    });

    const { data: contacts = [] } = useQuery({
        queryKey: ["contacts"],
        queryFn: () => contactService.getAll(),
    });

    const { data: allDriverMetas = [] } = useQuery({
        queryKey: ["userEquipmentMetas", "ALL_DRIVERS"],
        queryFn: () => userEquipmentMetaService.getAll({ metaType: EQUIPMENT_META_TYPE.DRIVER, isActive: COMMON_STATUS.ACTIVE }),
    });

    const {
        control,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<TEquipmentRentalFormValues>({
        resolver: zodResolver(equipmentRentalFormSchema),
        defaultValues: {
            isEditMode,
            farmYearId: activeFarmYear?.id || "",
            equipmentId: initialEquipmentId || "",
            attachedEquipmentId: "",
            partyContactId: initialPartyContactId || "",
            newPartyName: "",
            newPartyPhone: "",
            driverContactId: "",
            newDriverName: "",
            newDriverPhone: "",
            rentalDate: getTodayIsoDate(),
            workTitle: "",
            village: "",
            billingUnit: RENTAL_BILLING_UNIT.VIGHA,
            hours: "",
            minutes: "",
            qty: "",
            rate: "",
            totalAmount: "",
            driverFeeType: RENTAL_DRIVER_FEE_TYPE.NONE,
            driverFeeRate: "",
            paymentChoice: "FULL",
            receivedAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            receivedByContactId: "",
            notes: "",
        },
    });

    const watchedEquipId = watch("equipmentId");
    const watchedBillingUnit = watch("billingUnit") as RENTAL_BILLING_UNIT;
    const watchedHours = watch("hours");
    const watchedMinutes = watch("minutes");
    const watchedQty = watch("qty");
    const watchedRate = watch("rate");
    const watchedTotal = watch("totalAmount");
    const watchedPartyId = watch("partyContactId");
    const watchedDriverId = watch("driverContactId");
    const watchedDriverFeeType = watch("driverFeeType");
    const watchedDriverFeeRate = watch("driverFeeRate");
    const watchedPaymentChoice = watch("paymentChoice");
    const watchedFarmYearId = watch("farmYearId") || activeFarmYear?.id;

    const { data: equipmentContext } = useQuery({
        queryKey: ["userEquipmentContext", watchedEquipId, watchedFarmYearId],
        queryFn: () => userEquipmentMetaService.getContext({ equipmentId: watchedEquipId, farmYearId: watchedFarmYearId || undefined }),
        enabled: Boolean(watchedEquipId),
    });

    useEffect(() => {
        if (!isEditMode && !watchedEquipId && equipments.length === 1) {
            setValue("equipmentId", equipments[0].id);
        }
    }, [isEditMode, watchedEquipId, equipments, setValue]);

    useEffect(() => {
        if (!isEditMode || !existingRental) {
            return;
        }
        const totalMins = existingRental.durationMinutes || 0;
        const hrs = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        rateTouchedManuallyRef.current = true;
        lastAppliedEquipMetaRef.current = existingRental.equipmentId;

        reset({
            isEditMode: true,
            farmYearId: existingRental.farmYearId || activeFarmYear?.id || "",
            equipmentId: existingRental.equipmentId,
            attachedEquipmentId: existingRental.attachedEquipmentId || "",
            partyContactId: existingRental.partyContactId,
            newPartyName: "",
            newPartyPhone: "",
            driverContactId: existingRental.driverContactId || "",
            newDriverName: "",
            newDriverPhone: "",
            rentalDate: String(existingRental.rentalDate).slice(0, 10),
            workTitle: existingRental.workTitle,
            village: existingRental.village || "",
            billingUnit: existingRental.billingUnit,
            hours: existingRental.billingUnit === RENTAL_BILLING_UNIT.HOUR && hrs > 0 ? String(hrs) : "",
            minutes: existingRental.billingUnit === RENTAL_BILLING_UNIT.HOUR && mins > 0 ? String(mins) : "",
            qty: existingRental.qty !== null && existingRental.qty !== undefined ? String(Number(existingRental.qty)) : "",
            rate: existingRental.rate !== null && existingRental.rate !== undefined ? String(Number(existingRental.rate)) : "",
            totalAmount: String(Number(existingRental.totalAmount || 0)),
            driverFeeType: existingRental.driverFeeType || RENTAL_DRIVER_FEE_TYPE.NONE,
            driverFeeRate: existingRental.driverFeeRate !== null && existingRental.driverFeeRate !== undefined ? String(Number(existingRental.driverFeeRate)) : "",
            paymentChoice: "FULL",
            receivedAmount: "",
            paymentMode: PAYMENT_MODE.CASH,
            receivedByContactId: "",
            notes: existingRental.notes || "",
        });
    }, [isEditMode, existingRental, activeFarmYear?.id, reset]);

    const rateCardByUnit = useMemo(() => {
        const map = new Map<RENTAL_BILLING_UNIT, number>();
        const cards = (equipmentContext?.records || []).filter(
            (r) => r.metaType === EQUIPMENT_META_TYPE.RATE_CARD && r.isActive === COMMON_STATUS.ACTIVE && r.billingUnit && r.defaultRate !== null && r.defaultRate !== undefined,
        );
        const sorted = [...cards].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
        for (const card of sorted) {
            const unit = card.billingUnit as RENTAL_BILLING_UNIT;
            if (!map.has(unit)) {
                map.set(unit, Number(card.defaultRate));
            }
        }
        return map;
    }, [equipmentContext]);

    const recalcTotal = (unit: RENTAL_BILLING_UNIT, hrsStr: string, minsStr: string, qtyStr: string, rateStr: string) => {
        const rateNum = Number(rateStr || 0);
        if (!rateNum || rateNum <= 0) {
            return;
        }
        let qtyVal = 0;
        if (unit === RENTAL_BILLING_UNIT.HOUR) {
            const totalMins = Math.round(Number(hrsStr || 0) * 60 + Number(minsStr || 0));
            qtyVal = totalMins / 60;
        } else if (unit !== RENTAL_BILLING_UNIT.FIXED) {
            qtyVal = Number(qtyStr || 0);
        }
        if (qtyVal > 0) {
            const total = Math.round(qtyVal * rateNum * 100) / 100;
            setValue("totalAmount", String(total));
        }
    };

    const [showDriverFeeEditor, setShowDriverFeeEditor] = useState(false);
    const [driverPayNow, setDriverPayNow] = useState(false);

    // Auto-fill Rate Card (matching selected unit) when creating a rental for an equipment
    useEffect(() => {
        if (isEditMode || !watchedEquipId || !equipmentContext?.records) {
            return;
        }
        if (lastAppliedEquipMetaRef.current === watchedEquipId) {
            return;
        }
        lastAppliedEquipMetaRef.current = watchedEquipId;

        const records = equipmentContext.records;
        const rateCards = records.filter((r) => r.metaType === EQUIPMENT_META_TYPE.RATE_CARD && r.isActive === COMMON_STATUS.ACTIVE);
        const primaryRate = rateCards.find((r) => r.isPrimary) ?? rateCards[0];

        let targetUnit = watchedBillingUnit;
        if (!rateCardByUnit.has(targetUnit) && primaryRate?.isPrimary && primaryRate.billingUnit) {
            targetUnit = primaryRate.billingUnit;
            setValue("billingUnit", targetUnit);
        }

        const matchedRate = rateCardByUnit.get(targetUnit);
        if (matchedRate !== undefined && !rateTouchedManuallyRef.current) {
            const rateStr = String(matchedRate);
            setValue("rate", rateStr);
            const rateNum = Number(rateStr);
            const qtyVal = targetUnit === RENTAL_BILLING_UNIT.HOUR ? Math.round(Number(watchedHours || 0) * 60 + Number(watchedMinutes || 0)) / 60 : Number(watchedQty || 0);
            if (qtyVal > 0 && rateNum > 0) {
                setValue("totalAmount", String(Math.round(qtyVal * rateNum * 100) / 100));
            }
        }
    }, [isEditMode, watchedEquipId, equipmentContext, rateCardByUnit, watchedBillingUnit, watchedHours, watchedMinutes, watchedQty, setValue]);

    const effectiveQty = useMemo(() => {
        if (watchedBillingUnit === RENTAL_BILLING_UNIT.HOUR) {
            const totalMins = Math.round(Number(watchedHours || 0) * 60 + Number(watchedMinutes || 0));
            return totalMins > 0 ? totalMins / 60 : 0;
        }
        return Number(watchedQty || 0);
    }, [watchedBillingUnit, watchedHours, watchedMinutes, watchedQty]);

    const effectiveTotalNumber = useMemo(() => {
        const explicit = Number(watchedTotal || 0);
        if (explicit > 0) {
            return explicit;
        }
        const rateNum = Number(watchedRate || 0);
        return effectiveQty > 0 && rateNum > 0 ? Math.round(effectiveQty * rateNum * 100) / 100 : 0;
    }, [watchedTotal, watchedRate, effectiveQty]);

    const driverCommissionPreview = useMemo(() => {
        if (!watchedDriverId || watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.NONE) {
            return 0;
        }
        const feeRate = Number(watchedDriverFeeRate || 0);
        if (feeRate <= 0) {
            return 0;
        }
        if (watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.PERCENT) {
            return Math.round(((effectiveTotalNumber * feeRate) / 100) * 100) / 100;
        }
        if (watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT) {
            return effectiveQty > 0 ? Math.round(effectiveQty * feeRate * 100) / 100 : 0;
        }
        return Math.round(feeRate * 100) / 100;
    }, [watchedDriverId, watchedDriverFeeType, watchedDriverFeeRate, effectiveTotalNumber, effectiveQty]);

    const activeContacts = useMemo(() => getActiveContactsList(contacts).filter((c) => !c.isSelf), [contacts]);

    const equipmentOptions: ISelectOption[] = useMemo(
        () =>
            equipments.map((e) => ({
                label: e.name,
                value: e.id,
                ...(e.brandModel ? { subtitle: e.brandModel } : {}),
                badge: t(`equipment.categories.${e.category}`),
            })),
        [equipments, t],
    );

    const partyOptions: ISelectOption[] = useMemo(() => {
        const sorted = [...activeContacts].sort((a, b) => {
            const aBuyer = a.contactType === CONTACT_TYPE.BUYER ? 0 : 1;
            const bBuyer = b.contactType === CONTACT_TYPE.BUYER ? 0 : 1;
            return aBuyer - bBuyer || a.name.localeCompare(b.name);
        });
        return [
            { label: t("equipment.newPartyOption"), value: "__NEW__", isAction: true },
            ...sorted.map((c) => ({
                label: c.name,
                value: c.id,
                ...(c.phone ? { subtitle: c.phone } : {}),
            })),
        ];
    }, [activeContacts, t]);

    const { equipDriverIds, primaryEquipDriverContactId } = useMemo(() => {
        const drivers = (equipmentContext?.records || []).filter((r) => r.metaType === EQUIPMENT_META_TYPE.DRIVER && r.isActive === COMMON_STATUS.ACTIVE && r.contactId);
        const primary = drivers.find((r) => r.isPrimary) ?? drivers[0];
        return {
            equipDriverIds: new Set(drivers.map((r) => r.contactId as string)),
            primaryEquipDriverContactId: primary?.contactId || "",
        };
    }, [equipmentContext]);

    const primaryEquipDriverContact = useMemo(() => activeContacts.find((c) => c.id === primaryEquipDriverContactId) ?? null, [activeContacts, primaryEquipDriverContactId]);

    const driverOptions: ISelectOption[] = useMemo(() => {
        const allDriverIds = new Set(allDriverMetas.map((r) => r.contactId).filter((cid): cid is string => Boolean(cid)));
        const getRank = (cId: string, contactType: CONTACT_TYPE) => {
            if (cId === primaryEquipDriverContactId) {
                return 0;
            }
            if (equipDriverIds.has(cId)) {
                return 1;
            }
            if (allDriverIds.has(cId) || contactType === CONTACT_TYPE.DRIVER) {
                return 2;
            }
            return 3;
        };
        const sorted = [...activeContacts].sort((a, b) => {
            const rankDiff = getRank(a.id, a.contactType) - getRank(b.id, b.contactType);
            return rankDiff !== 0 ? rankDiff : a.name.localeCompare(b.name);
        });
        return [
            { label: t("equipment.selfOrNoDriverOption"), value: "", isMuted: true },
            { label: t("equipment.newDriverOption"), value: "__NEW__", isAction: true },
            ...sorted.map((c) => {
                const isPrimaryDriver = c.id === primaryEquipDriverContactId;
                const isDriverContact = equipDriverIds.has(c.id) || allDriverIds.has(c.id) || c.contactType === CONTACT_TYPE.DRIVER;
                const badge = isPrimaryDriver ? t("equipment.primaryDriverBadge") : isDriverContact ? t("equipment.metaTypes.DRIVER") : undefined;
                return {
                    label: c.name,
                    value: c.id,
                    ...(c.phone ? { subtitle: c.phone } : {}),
                    ...(badge ? { badge } : {}),
                };
            }),
        ];
    }, [activeContacts, allDriverMetas, equipDriverIds, primaryEquipDriverContactId, t]);

    const partnerReceiverOptions = useMemo(() => {
        const partners = (equipmentContext?.records || []).filter((r) => r.metaType === EQUIPMENT_META_TYPE.PARTNER && r.contactId);
        const selfContact = contacts.find((c) => c.isSelf);
        const base = [{ label: selfContact ? `${t("incomes.receivedBySelf")} (${selfContact.name})` : t("incomes.receivedBySelf"), value: "" }];
        for (const p of partners) {
            const c = contacts.find((x) => x.id === p.contactId);
            if (c && !c.isSelf) {
                base.push({ label: c.name, value: c.id });
            }
        }
        return base;
    }, [equipmentContext, contacts, t]);

    const saveMutation = useMutation({
        mutationFn: async (values: TEquipmentRentalFormValues) => {
            const isHour = values.billingUnit === RENTAL_BILLING_UNIT.HOUR;
            const totalMinutes = isHour ? Math.round(Number(values.hours || 0) * 60 + Number(values.minutes || 0)) : null;
            const computedQty = isHour && totalMinutes && totalMinutes > 0 ? Math.round((totalMinutes / 60) * 1000) / 1000 : values.qty ? Number(values.qty) : null;
            const rateNum = values.rate ? Number(values.rate) : null;
            const totalAmt = Number(values.totalAmount || 0) > 0 ? Number(values.totalAmount) : effectiveTotalNumber;

            if (isEditMode && existingRental) {
                const receivedPaise = toRupeePaise(existingRental.receivedAmount);
                if (toRupeePaise(totalAmt) < receivedPaise) {
                    throw new Error(t("equipment.minTotalEditHint", { amount: formatRupees(existingRental.receivedAmount) }));
                }
            }

            let resolvedDriverId: string | null = values.driverContactId || null;
            if (values.driverContactId === "__NEW__") {
                const createdDriver = await contactService.create({
                    name: values.newDriverName.trim(),
                    phone: values.newDriverPhone.trim() || null,
                    contactType: CONTACT_TYPE.DRIVER,
                });
                resolvedDriverId = createdDriver.id;
                try {
                    await userEquipmentMetaService.create({
                        equipmentId: values.equipmentId,
                        metaType: EQUIPMENT_META_TYPE.DRIVER,
                        contactId: createdDriver.id,
                        driverFeeType: mapRentalFeeToMeta(values.driverFeeType),
                        driverFeeValue: values.driverFeeType !== RENTAL_DRIVER_FEE_TYPE.NONE && values.driverFeeRate ? Number(values.driverFeeRate) : 0,
                        isPrimary: false,
                        isActive: COMMON_STATUS.ACTIVE,
                    });
                } catch {
                    // Driver contact was already saved; ignore duplicate meta link errors
                }
            }

            const hasDriverFeeRate = Boolean(values.driverFeeRate && Number(values.driverFeeRate) > 0);
            const resolvedDriverFeeType = resolvedDriverId && hasDriverFeeRate ? values.driverFeeType : RENTAL_DRIVER_FEE_TYPE.NONE;
            const resolvedDriverFeeRate = resolvedDriverId && resolvedDriverFeeType !== RENTAL_DRIVER_FEE_TYPE.NONE && hasDriverFeeRate ? Number(values.driverFeeRate) : null;

            const basePayload: Omit<ICreateEquipmentRentalPayload, "receivedAmount" | "receivedByContactId" | "paymentMode"> = {
                farmYearId: values.farmYearId || activeFarmYear?.id || null,
                equipmentId: values.equipmentId,
                attachedEquipmentId: values.attachedEquipmentId || null,
                ...(values.partyContactId === "__NEW__"
                    ? {
                          partyContactName: values.newPartyName.trim(),
                          partyContactPhone: values.newPartyPhone.trim() || null,
                          partyContactType: CONTACT_TYPE.BUYER,
                      }
                    : { partyContactId: values.partyContactId }),
                driverContactId: resolvedDriverId,
                rentalDate: values.rentalDate.trim(),
                workTitle: values.workTitle.trim(),
                village: values.village.trim() || null,
                billingUnit: values.billingUnit as RENTAL_BILLING_UNIT,
                durationMinutes: isHour && totalMinutes && totalMinutes > 0 ? totalMinutes : null,
                qty: values.billingUnit === RENTAL_BILLING_UNIT.FIXED ? null : computedQty,
                rate: rateNum,
                totalAmount: totalAmt,
                driverFeeType: resolvedDriverFeeType,
                driverFeeRate: resolvedDriverFeeRate,
                notes: values.notes.trim() || null,
            };

            if (isEditMode && id) {
                const updatePayload: IUpdateEquipmentRentalPayload = basePayload;
                return equipmentRentalService.update(id, updatePayload);
            }

            const initialReceived = values.paymentChoice === "FULL" ? totalAmt : values.paymentChoice === "PARTIAL" ? Number(values.receivedAmount || 0) : 0;

            const createPayload: ICreateEquipmentRentalPayload = {
                ...basePayload,
                receivedAmount: initialReceived,
                ...(initialReceived > 0
                    ? {
                          paymentMode: values.paymentMode,
                          ...(values.receivedByContactId ? { receivedByContactId: values.receivedByContactId } : {}),
                      }
                    : {}),
            };
            const createdRental = await equipmentRentalService.create(createPayload);

            const actualDriverFee = Number(createdRental.driverFeeAmount || driverCommissionPreview || 0);
            if (driverPayNow && resolvedDriverId && actualDriverFee > 0) {
                try {
                    await paymentService.create({
                        targetType: PAYMENT_TARGET_TYPE.EQUIPMENT_DRIVER,
                        targetId: resolvedDriverId,
                        direction: PAYMENT_DIRECTION.OUT,
                        amount: actualDriverFee,
                        paymentDate: values.rentalDate.trim(),
                        paymentMode: PAYMENT_MODE.CASH,
                        ...(values.farmYearId || activeFarmYear?.id ? { farmYearId: values.farmYearId || activeFarmYear?.id } : {}),
                        notes: values.workTitle.trim(),
                    });
                } catch {
                    // Rental already saved; payout can be recorded later in Driver Account
                }
            }

            return createdRental;
        },
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentRental", id] }),
                queryClient.invalidateQueries({ queryKey: ["equipmentReport"] }),
                queryClient.invalidateQueries({ queryKey: ["contacts"] }),
                queryClient.invalidateQueries({ queryKey: ["userEquipmentMetas"] }),
                queryClient.invalidateQueries({ queryKey: ["userEquipmentContext"] }),
            ]);
            showSuccessToast(isEditMode ? t("common.updated") : t("common.saved"));
            router.back();
        },
        onError: (error) => {
            const msg = error instanceof Error && !("response" in error) ? error.message : extractApiErrorMessage(error);
            setFormErrorBanner(msg);
            showErrorToast(msg);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => equipmentRentalService.remove(id as string),
        onSuccess: async () => {
            await Promise.all([queryClient.invalidateQueries({ queryKey: ["equipmentRentals"] }), queryClient.invalidateQueries({ queryKey: ["equipmentReport"] })]);
            showSuccessToast(t("common.deleted"));
            router.back();
        },
        onError: (error) => {
            showErrorToast(extractApiErrorMessage(error));
        },
    });

    const handleFormSubmit = handleSubmit(
        (values) => {
            setFormErrorBanner(null);
            saveMutation.mutate(values);
        },
        (formErrors) => {
            const key = extractFirstFormError(formErrors);
            const msg = key ? t(key) : null;
            setFormErrorBanner(msg);
            if (msg) {
                showErrorToast(msg);
            }
        },
    );

    const handleDelete = () => {
        Alert.alert(t("actions.delete"), t("equipment.deleteRentalConfirm", { title: existingRental?.workTitle || "" }), [
            { text: t("common.no"), style: "cancel" },
            { text: t("common.yes"), style: "destructive", onPress: () => deleteMutation.mutate() },
        ]);
    };

    const handlePickDriver = (driverId: string) => {
        setValue("driverContactId", driverId);
        setDriverPayNow(false);
        if (!driverId) {
            setValue("driverFeeType", RENTAL_DRIVER_FEE_TYPE.NONE);
            setValue("driverFeeRate", "");
            setShowDriverFeeEditor(false);
            return;
        }
        if (driverId === "__NEW__") {
            setValue("driverFeeType", RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP);
            setValue("driverFeeRate", "");
            setShowDriverFeeEditor(true);
            return;
        }
        const meta = (equipmentContext?.records || []).find((r) => r.metaType === EQUIPMENT_META_TYPE.DRIVER && r.contactId === driverId);
        if (meta) {
            const mapped = mapMetaFeeTypeToRental(meta.driverFeeType);
            setValue("driverFeeType", mapped);
            setValue("driverFeeRate", mapped !== RENTAL_DRIVER_FEE_TYPE.NONE && meta.driverFeeValue ? String(Number(meta.driverFeeValue)) : "");
            setShowDriverFeeEditor(false);
        } else {
            // Driver not pre-configured on this equipment: default to fixed per-trip ₹ and open input ready to type
            setValue("driverFeeType", RENTAL_DRIVER_FEE_TYPE.FIXED_PER_TRIP);
            setValue("driverFeeRate", "");
            setShowDriverFeeEditor(true);
        }
    };

    return (
        <ScreenWrapper
            padded={false}
            footer={
                !isLoadingExisting ? (
                    <FormStickyFooter
                        isEditMode={isEditMode}
                        onCancel={() => router.back()}
                        saveTitle={isEditMode ? t("common.save") : t("equipment.addRental")}
                        onSave={handleFormSubmit}
                        loading={saveMutation.isPending}
                        primaryColor={COLORS.equipmentPrimary}
                    />
                ) : undefined
            }
        >
            <View style={styles.header}>
                <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                    <ArrowLeft size={22} color={COLORS.textPrimary} />
                </Pressable>
                <Text style={styles.headerTitle} numberOfLines={1}>
                    {isEditMode ? t("equipment.editRental") : t("equipment.addRental")}
                </Text>
                {isEditMode ? (
                    <Pressable onPress={handleDelete} style={styles.deleteIconBtn} hitSlop={8}>
                        <Trash2 size={18} color={COLORS.danger} />
                    </Pressable>
                ) : null}
            </View>

            {isLoadingExisting ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.equipmentPrimary} />
                </View>
            ) : (
                <ScrollView style={styles.flexOne} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <ViewingOldYearBanner />

                    {formErrorBanner ? (
                        <View style={styles.errorBanner}>
                            <Text style={styles.errorBannerText}>{formErrorBanner}</Text>
                        </View>
                    ) : null}

                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="equipmentId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("equipment.selectEquipment")}
                                    value={value}
                                    options={equipmentOptions}
                                    onChange={(val) => {
                                        rateTouchedManuallyRef.current = false;
                                        lastAppliedEquipMetaRef.current = "";
                                        setValue("rate", "");
                                        onChange(val);
                                    }}
                                    error={errors.equipmentId?.message ? t(errors.equipmentId.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="partyContactId"
                            render={({ field: { value, onChange } }) => (
                                <AppSelect
                                    label={t("equipment.partyLabel")}
                                    value={value}
                                    options={partyOptions}
                                    onChange={onChange}
                                    searchable
                                    error={errors.partyContactId?.message ? t(errors.partyContactId.message) : undefined}
                                />
                            )}
                        />

                        {watchedPartyId === "__NEW__" ? (
                            <>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(c) => {
                                        setValue("partyContactId", c.id, { shouldValidate: true });
                                        setValue("newPartyName", "");
                                        setValue("newPartyPhone", "");
                                    }}
                                    onPick={(picked) => {
                                        setValue("newPartyName", picked.name, { shouldValidate: true });
                                        setValue("newPartyPhone", picked.phone, { shouldValidate: true });
                                    }}
                                />
                                <Controller
                                    control={control}
                                    name="newPartyName"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyNameLabel")}
                                            placeholder={t("contacts.namePlaceholder")}
                                            value={value}
                                            onChangeText={onChange}
                                            enableVoice
                                            error={errors.newPartyName?.message ? t(errors.newPartyName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newPartyPhone"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyPhoneLabel")}
                                            placeholder={t("contacts.phonePlaceholder")}
                                            prefixText={DEFAULT_COUNTRY_CODE}
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                            error={errors.newPartyPhone?.message ? t(errors.newPartyPhone.message) : undefined}
                                        />
                                    )}
                                />
                                <Text style={styles.hintText}>{t("equipment.newPhoneHint")}</Text>
                            </>
                        ) : null}

                        <Controller
                            control={control}
                            name="rentalDate"
                            render={({ field: { value, onChange } }) => (
                                <AppDatePicker
                                    label={t("equipment.rentalDateLabel")}
                                    value={value}
                                    onChange={onChange}
                                    allowClear={false}
                                    error={errors.rentalDate?.message ? t(errors.rentalDate.message) : undefined}
                                />
                            )}
                        />

                        <Controller
                            control={control}
                            name="workTitle"
                            render={({ field: { value, onChange } }) => (
                                <AppInput
                                    label={t("equipment.workTitleLabel")}
                                    placeholder={t("equipment.workTitlePlaceholder")}
                                    value={value}
                                    onChangeText={onChange}
                                    enableVoice
                                    error={errors.workTitle?.message ? t(errors.workTitle.message) : undefined}
                                />
                            )}
                        />

                        <AppSelect
                            label={t("equipment.driverOptionalLabel")}
                            labelAccessory={
                                watchedDriverId && watchedDriverId !== "__NEW__" && equipDriverIds.has(watchedDriverId) ? (
                                    <View style={styles.ratePrefillBadge}>
                                        <Text style={styles.ratePrefillBadgeText}>{t("equipment.defaultEquipDriverNote")}</Text>
                                    </View>
                                ) : !watchedDriverId && primaryEquipDriverContact ? (
                                    <Pressable onPress={() => handlePickDriver(primaryEquipDriverContact.id)} style={styles.quickDriverChip} hitSlop={4}>
                                        <Text style={styles.quickDriverChipText}>{t("equipment.quickPickDefaultDriver", { name: primaryEquipDriverContact.name })}</Text>
                                    </Pressable>
                                ) : undefined
                            }
                            value={watchedDriverId}
                            options={driverOptions}
                            onChange={handlePickDriver}
                            searchable
                        />

                        {watchedDriverId === "__NEW__" ? (
                            <>
                                <PhoneContactPicker
                                    existingContacts={contacts}
                                    onSelectExistingContact={(c) => {
                                        handlePickDriver(c.id);
                                        setValue("newDriverName", "");
                                        setValue("newDriverPhone", "");
                                    }}
                                    onPick={(picked) => {
                                        setValue("newDriverName", picked.name, { shouldValidate: true });
                                        setValue("newDriverPhone", picked.phone, { shouldValidate: true });
                                    }}
                                />
                                <Controller
                                    control={control}
                                    name="newDriverName"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyNameLabel")}
                                            placeholder={t("equipment.driverNamePlaceholder")}
                                            value={value}
                                            onChangeText={onChange}
                                            enableVoice
                                            error={errors.newDriverName?.message ? t(errors.newDriverName.message) : undefined}
                                        />
                                    )}
                                />
                                <Controller
                                    control={control}
                                    name="newDriverPhone"
                                    render={({ field: { value, onChange } }) => (
                                        <AppInput
                                            label={t("equipment.newPartyPhoneLabel")}
                                            placeholder={t("contacts.phonePlaceholder")}
                                            prefixText={DEFAULT_COUNTRY_CODE}
                                            keyboardType="phone-pad"
                                            maxLength={10}
                                            value={value}
                                            onChangeText={(txt) => onChange(txt.replace(/[^0-9]/g, ""))}
                                            error={errors.newDriverPhone?.message ? t(errors.newDriverPhone.message) : undefined}
                                        />
                                    )}
                                />
                                <Text style={styles.hintText}>{t("equipment.newPhoneHint")}</Text>
                            </>
                        ) : null}

                        {watchedDriverId ? (
                            <View style={styles.driverFeeInlineBox}>
                                <View style={styles.driverSummaryRow}>
                                    <View style={styles.flexOne}>
                                        <Text style={styles.driverSummaryTitle}>{t("equipment.driverSummaryLabel")}</Text>
                                        <Text style={styles.driverSummaryValue}>
                                            {watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.NONE
                                                ? t("equipment.driverNoPerTripFeeShort")
                                                : `${t(`equipment.driverFeeTypes.${watchedDriverFeeType}`)} (${
                                                      watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.PERCENT ? `${watchedDriverFeeRate || 0}%` : formatRupees(watchedDriverFeeRate || 0)
                                                  })${driverCommissionPreview > 0 ? ` = ${formatRupees(driverCommissionPreview)}` : ""}`}
                                        </Text>
                                    </View>
                                    <Pressable onPress={() => setShowDriverFeeEditor((prev) => !prev)} style={styles.driverToggleBtn} hitSlop={6}>
                                        <Text style={styles.driverToggleBtnText}>{showDriverFeeEditor ? t("common.done") : t("equipment.changeDriverFeeBtn")}</Text>
                                        {showDriverFeeEditor ? <ChevronUp size={15} color={COLORS.equipmentPrimary} /> : <ChevronDown size={15} color={COLORS.equipmentPrimary} />}
                                    </Pressable>
                                </View>

                                {showDriverFeeEditor ? (
                                    <>
                                        <View style={styles.pillsRow}>
                                            {DRIVER_FEE_TYPES_LIST.map((feeType) => {
                                                const isSelected = watchedDriverFeeType === feeType;
                                                return (
                                                    <Pressable key={feeType} onPress={() => setValue("driverFeeType", feeType)} style={[styles.pill, isSelected && styles.pillActive]}>
                                                        <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`equipment.driverFeeTypes.${feeType}`)}</Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>

                                        {watchedDriverFeeType !== RENTAL_DRIVER_FEE_TYPE.NONE ? (
                                            <Controller
                                                control={control}
                                                name="driverFeeRate"
                                                render={({ field: { value, onChange } }) => (
                                                    <AppInput
                                                        label={
                                                            watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.PERCENT
                                                                ? t("equipment.driverFeeRatePercentLabel")
                                                                : watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.FIXED_PER_UNIT
                                                                  ? t("equipment.driverFeeRateUnitLabel")
                                                                  : t("equipment.driverFeeRateTripLabel")
                                                        }
                                                        placeholder="0"
                                                        keyboardType="decimal-pad"
                                                        prefixText={watchedDriverFeeType === RENTAL_DRIVER_FEE_TYPE.PERCENT ? "%" : "₹"}
                                                        value={value}
                                                        onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                                    />
                                                )}
                                            />
                                        ) : null}

                                        {driverCommissionPreview > 0 ? (
                                            <View style={styles.driverPreviewBox}>
                                                <Text style={styles.driverPreviewText}>{t("equipment.driverCommissionPreview", { amount: formatRupees(driverCommissionPreview) })}</Text>
                                            </View>
                                        ) : null}
                                    </>
                                ) : null}

                                {!isEditMode && driverCommissionPreview > 0 ? (
                                    <View style={styles.driverPayNowBlock}>
                                        <Text style={styles.driverSummaryTitle}>{t("equipment.driverPaidNowQuestion", { amount: formatRupees(driverCommissionPreview) })}</Text>
                                        <View style={styles.pillsRow}>
                                            <Pressable onPress={() => setDriverPayNow(false)} style={[styles.pill, !driverPayNow && styles.pillActive]}>
                                                <Text style={[styles.pillText, !driverPayNow && styles.pillTextActive]}>{t("equipment.driverKeepPendingChoice")}</Text>
                                            </Pressable>
                                            <Pressable onPress={() => setDriverPayNow(true)} style={[styles.pill, driverPayNow && styles.pillActive]}>
                                                <Text style={[styles.pillText, driverPayNow && styles.pillTextActive]}>{t("equipment.driverPaidNowChoice")}</Text>
                                            </Pressable>
                                        </View>
                                        <Text style={styles.hintText}>{driverPayNow ? t("equipment.driverPaidNowNote") : t("equipment.driverKeepPendingNote")}</Text>
                                    </View>
                                ) : null}
                            </View>
                        ) : null}

                        <Controller
                            control={control}
                            name="village"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("equipment.villageLabel")} placeholder={t("contacts.villagePlaceholder")} value={value} onChangeText={onChange} enableVoice />
                            )}
                        />
                    </AppCard>

                    <AppCard style={styles.card}>
                        <Text style={styles.fieldLabel}>{t("equipment.billingUnitLabel")}</Text>
                        <Text style={styles.hintText}>{t("equipment.billingUnitHint")}</Text>
                        <View style={styles.pillsRow}>
                            {BILLING_UNITS_LIST.map((unit) => {
                                const isSelected = watchedBillingUnit === unit;
                                return (
                                    <Pressable
                                        key={unit}
                                        onPress={() => {
                                            setValue("billingUnit", unit);
                                            if (!isEditMode) {
                                                const savedCardRate = rateCardByUnit.get(unit);
                                                if (savedCardRate !== undefined) {
                                                    rateTouchedManuallyRef.current = false;
                                                    const nextRateStr = String(savedCardRate);
                                                    setValue("rate", nextRateStr);
                                                    recalcTotal(unit, watchedHours, watchedMinutes, watchedQty, nextRateStr);
                                                    return;
                                                }
                                                if (!rateTouchedManuallyRef.current) {
                                                    setValue("rate", "");
                                                }
                                            }
                                            recalcTotal(unit, watchedHours, watchedMinutes, watchedQty, watchedRate);
                                        }}
                                        style={[styles.pill, isSelected && styles.pillActive]}
                                    >
                                        <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`equipment.billingUnits.${unit}`)}</Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        {watchedBillingUnit === RENTAL_BILLING_UNIT.FIXED ? (
                            <View style={styles.previewBanner}>
                                <Text style={styles.previewText}>{t("equipment.fixedAmountHint")}</Text>
                            </View>
                        ) : null}

                        {watchedBillingUnit === RENTAL_BILLING_UNIT.HOUR ? (
                            <View style={styles.twoColRow}>
                                <View style={styles.flexOne}>
                                    <Controller
                                        control={control}
                                        name="hours"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("equipment.hoursLabel")}
                                                placeholder="0"
                                                keyboardType="numeric"
                                                value={value}
                                                onChangeText={(txt) => {
                                                    const clean = txt.replace(/[^0-9]/g, "");
                                                    onChange(clean);
                                                    recalcTotal(RENTAL_BILLING_UNIT.HOUR, clean, watchedMinutes, watchedQty, watchedRate);
                                                }}
                                            />
                                        )}
                                    />
                                </View>
                                <View style={styles.flexOne}>
                                    <Controller
                                        control={control}
                                        name="minutes"
                                        render={({ field: { value, onChange } }) => (
                                            <AppInput
                                                label={t("equipment.minutesLabel")}
                                                placeholder="0"
                                                keyboardType="numeric"
                                                maxLength={2}
                                                value={value}
                                                onChangeText={(txt) => {
                                                    const clean = txt.replace(/[^0-9]/g, "");
                                                    const clamped = Number(clean) > 59 ? "59" : clean;
                                                    onChange(clamped);
                                                    recalcTotal(RENTAL_BILLING_UNIT.HOUR, watchedHours, clamped, watchedQty, watchedRate);
                                                }}
                                            />
                                        )}
                                    />
                                </View>
                            </View>
                        ) : watchedBillingUnit !== RENTAL_BILLING_UNIT.FIXED ? (
                            <Controller
                                control={control}
                                name="qty"
                                render={({ field: { value, onChange } }) => (
                                    <AppInput
                                        label={t("equipment.qtyLabelDynamic", { unit: t(`equipment.billingUnits.${watchedBillingUnit}`) })}
                                        placeholder="0"
                                        keyboardType="decimal-pad"
                                        value={value}
                                        onChangeText={(txt) => {
                                            const clean = sanitizeDecimalInput(txt);
                                            onChange(clean);
                                            recalcTotal(watchedBillingUnit, watchedHours, watchedMinutes, clean, watchedRate);
                                        }}
                                        error={errors.qty?.message ? t(errors.qty.message) : undefined}
                                    />
                                )}
                            />
                        ) : null}

                        {watchedBillingUnit !== RENTAL_BILLING_UNIT.FIXED ? (
                            <>
                                <Controller
                                    control={control}
                                    name="rate"
                                    render={({ field: { value, onChange } }) => {
                                        const savedCardRate = rateCardByUnit.get(watchedBillingUnit);
                                        const isDefaultRateActive = !isEditMode && savedCardRate !== undefined;
                                        const isUnchangedFromCard = isDefaultRateActive && Number(value || 0) === savedCardRate;
                                        return (
                                            <AppInput
                                                label={t("equipment.rateLabel")}
                                                labelAccessory={
                                                    isDefaultRateActive ? (
                                                        <View style={isUnchangedFromCard ? styles.ratePrefillBadge : styles.rateModifiedBadge}>
                                                            <Text style={isUnchangedFromCard ? styles.ratePrefillBadgeText : styles.rateModifiedBadgeText}>
                                                                {isUnchangedFromCard ? t("equipment.ratePrefillHint") : t("equipment.rateModifiedHint", { rate: formatRupees(savedCardRate) })}
                                                            </Text>
                                                        </View>
                                                    ) : undefined
                                                }
                                                placeholder="0"
                                                keyboardType="decimal-pad"
                                                prefixText="₹"
                                                value={value}
                                                onChangeText={(txt) => {
                                                    rateTouchedManuallyRef.current = true;
                                                    const clean = sanitizeDecimalInput(txt);
                                                    onChange(clean);
                                                    recalcTotal(watchedBillingUnit, watchedHours, watchedMinutes, watchedQty, clean);
                                                }}
                                                error={errors.rate?.message ? t(errors.rate.message) : undefined}
                                            />
                                        );
                                    }}
                                />
                                <Text style={styles.hintText}>{t("equipment.rateUnitHint", { unit: t(`equipment.billingUnits.${watchedBillingUnit}`) })}</Text>
                            </>
                        ) : null}

                        {watchedBillingUnit === RENTAL_BILLING_UNIT.HOUR && (Number(watchedHours || 0) > 0 || Number(watchedMinutes || 0) > 0) ? (
                            <View style={styles.previewBanner}>
                                <Text style={styles.previewText}>
                                    {t("equipment.timePreview", {
                                        hours: Number(watchedHours || 0),
                                        minutes: Number(watchedMinutes || 0),
                                        total: formatRupees(effectiveTotalNumber),
                                    })}
                                </Text>
                            </View>
                        ) : null}

                        {watchedBillingUnit !== RENTAL_BILLING_UNIT.HOUR && watchedBillingUnit !== RENTAL_BILLING_UNIT.FIXED && Number(watchedQty || 0) > 0 && Number(watchedRate || 0) > 0 ? (
                            <View style={styles.previewBanner}>
                                <Text style={styles.previewText}>
                                    {t("expenses.qtyRateCalcPreview", {
                                        qty: watchedQty,
                                        unit: t(`equipment.billingUnits.${watchedBillingUnit}`),
                                        rate: formatRupees(watchedRate),
                                        total: formatRupees(Number(watchedQty) * Number(watchedRate)),
                                    })}
                                </Text>
                            </View>
                        ) : null}

                        <Controller
                            control={control}
                            name="totalAmount"
                            render={({ field: { value, onChange } }) => (
                                <AppInput
                                    label={t("equipment.totalAmountLabel")}
                                    labelAccessory={
                                        watchedBillingUnit !== RENTAL_BILLING_UNIT.FIXED ? (
                                            <View style={styles.ratePrefillBadge}>
                                                <Text style={styles.ratePrefillBadgeText}>{t("equipment.totalEditableHint")}</Text>
                                            </View>
                                        ) : undefined
                                    }
                                    placeholder="0"
                                    keyboardType="decimal-pad"
                                    prefixText="₹"
                                    value={value}
                                    onChangeText={(txt) => onChange(sanitizeDecimalInput(txt))}
                                    error={errors.totalAmount?.message ? t(errors.totalAmount.message) : undefined}
                                />
                            )}
                        />
                    </AppCard>

                    {!isEditMode ? (
                        <AppCard style={styles.card}>
                            <Text style={styles.fieldLabel}>{t("expenses.paymentSectionTitle")}</Text>
                            <View style={styles.pillsRow}>
                                {(["FULL", "PARTIAL", "UNPAID"] as const).map((choice) => {
                                    const isSelected = watchedPaymentChoice === choice;
                                    const labelKey = choice === "FULL" ? "expenses.paymentChoices.FULL" : choice === "PARTIAL" ? "expenses.paymentChoices.PARTIAL" : "expenses.paymentChoices.UNPAID";
                                    return (
                                        <Pressable key={choice} onPress={() => setValue("paymentChoice", choice)} style={[styles.pill, isSelected && styles.pillActive]}>
                                            <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(labelKey)}</Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            {watchedPaymentChoice === "PARTIAL" ? (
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
                            ) : null}

                            {watchedPaymentChoice !== "UNPAID" ? (
                                <>
                                    <Text style={styles.fieldLabel}>{t("expenses.paymentModeLabel")}</Text>
                                    <Controller
                                        control={control}
                                        name="paymentMode"
                                        render={({ field: { value, onChange } }) => (
                                            <View style={styles.pillsRow}>
                                                {PAYMENT_MODES_LIST.map((mode) => {
                                                    const isSelected = value === mode;
                                                    return (
                                                        <Pressable key={mode} onPress={() => onChange(mode)} style={[styles.pill, isSelected && styles.pillActive]}>
                                                            <Text style={[styles.pillText, isSelected && styles.pillTextActive]}>{t(`expenses.paymentModes.${mode}`)}</Text>
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        )}
                                    />

                                    {partnerReceiverOptions.length > 1 ? (
                                        <Controller
                                            control={control}
                                            name="receivedByContactId"
                                            render={({ field: { value, onChange } }) => (
                                                <AppSelect label={t("incomes.receivedByLabel")} value={value} options={partnerReceiverOptions} onChange={onChange} />
                                            )}
                                        />
                                    ) : null}
                                </>
                            ) : null}
                        </AppCard>
                    ) : null}

                    <AppCard style={styles.card}>
                        <Controller
                            control={control}
                            name="notes"
                            render={({ field: { value, onChange } }) => (
                                <AppInput label={t("expenses.notesLabel")} placeholder={t("expenses.notesPlaceholder")} multiline numberOfLines={3} value={value} onChangeText={onChange} enableVoice />
                            )}
                        />
                    </AppCard>
                </ScrollView>
            )}
        </ScreenWrapper>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md,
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
    headerTitle: {
        flex: 1,
        fontSize: FONT_SIZES.lg,
        fontWeight: "800",
        color: COLORS.textPrimary,
    },
    deleteIconBtn: {
        width: 36,
        height: 36,
        borderRadius: RADIUS.pill,
        backgroundColor: COLORS.dangerTint,
        justifyContent: "center",
        alignItems: "center",
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    content: {
        padding: SPACING.md,
        paddingBottom: SPACING.xl,
        gap: SPACING.md,
    },
    errorBanner: {
        backgroundColor: COLORS.dangerTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        borderWidth: 1,
        borderColor: COLORS.danger,
    },
    errorBannerText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.danger,
    },
    card: {
        padding: SPACING.md,
        gap: SPACING.sm,
    },
    newContactBox: {
        backgroundColor: COLORS.surfaceMuted,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        gap: SPACING.sm,
    },
    fieldLabel: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    hintText: {
        fontSize: FONT_SIZES.xs,
        color: COLORS.textSecondary,
        lineHeight: 18,
    },
    ratePrefillBadge: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    ratePrefillBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    rateModifiedBadge: {
        backgroundColor: COLORS.warningTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    rateModifiedBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.warning,
    },
    pillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: SPACING.xs,
    },
    pill: {
        borderRadius: RADIUS.pill,
        borderWidth: 1,
        borderColor: COLORS.border,
        backgroundColor: COLORS.surfaceMuted,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 7,
    },
    pillActive: {
        backgroundColor: COLORS.equipmentPrimary,
        borderColor: COLORS.equipmentPrimary,
    },
    pillText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
    },
    pillTextActive: {
        color: COLORS.textOnPrimary,
    },
    twoColRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    flexOne: {
        flex: 1,
    },
    previewBanner: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
    },
    previewText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    driverPreviewBox: {
        backgroundColor: COLORS.infoBlueTint,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
    },
    driverPreviewText: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.infoBlue,
    },
    quickDriverChip: {
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderWidth: 1,
        borderColor: COLORS.equipmentPrimary,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 2,
    },
    quickDriverChipText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    driverFeeInlineBox: {
        backgroundColor: COLORS.surfaceMuted,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        padding: SPACING.sm,
        gap: SPACING.sm,
    },
    driverSummaryRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: SPACING.sm,
    },
    driverSummaryTitle: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.textSecondary,
        marginBottom: 2,
    },
    driverSummaryValue: {
        fontSize: FONT_SIZES.sm,
        fontWeight: "700",
        color: COLORS.textPrimary,
    },
    driverToggleBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: COLORS.equipmentPrimaryTint,
        borderRadius: RADIUS.pill,
        paddingHorizontal: SPACING.sm + 2,
        paddingVertical: 6,
    },
    driverToggleBtnText: {
        fontSize: FONT_SIZES.xs,
        fontWeight: "700",
        color: COLORS.equipmentPrimary,
    },
    driverPayNowBlock: {
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: SPACING.xs + 2,
        gap: SPACING.xs,
    },
});
