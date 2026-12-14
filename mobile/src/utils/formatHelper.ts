/**
 * Formats an INR currency amount in Indian numbering format (e.g., ₹1,25,000).
 */
export const formatRupees = (amount: number | string | null | undefined): string => {
    const numeric = typeof amount === "string" ? Number(amount) : (amount ?? 0);
    if (Number.isNaN(numeric)) {
        return "₹0";
    }
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    }).format(numeric);
};
