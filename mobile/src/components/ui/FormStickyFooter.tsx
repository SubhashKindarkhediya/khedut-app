import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { SPACING } from "../../constants";
import { AppButton } from "./AppButton";

interface IFormStickyFooterProps {
    isEditMode?: boolean;
    onSave: () => void;
    onCancel?: () => void;
    loading?: boolean;
    disabled?: boolean;
    saveTitle?: string;
    cancelTitle?: string;
    primaryColor?: string;
}

export const FormStickyFooter = ({ isEditMode = false, onSave, onCancel, loading = false, disabled = false, saveTitle, cancelTitle, primaryColor }: IFormStickyFooterProps) => {
    const { t } = useTranslation();

    if (isEditMode && onCancel) {
        return (
            <View style={styles.editRow}>
                <AppButton title={cancelTitle || t("common.cancel")} variant="outline" onPress={onCancel} disabled={loading} primaryColor={primaryColor} style={styles.cancelCol} />
                <AppButton title={saveTitle || t("common.save")} onPress={onSave} loading={loading} disabled={disabled} primaryColor={primaryColor} style={styles.saveCol} />
            </View>
        );
    }

    return <AppButton title={saveTitle || t("common.save")} onPress={onSave} loading={loading} disabled={disabled} primaryColor={primaryColor} />;
};

const styles = StyleSheet.create({
    editRow: {
        flexDirection: "row",
        gap: SPACING.sm,
    },
    cancelCol: {
        flex: 1,
    },
    saveCol: {
        flex: 1.35,
    },
});
