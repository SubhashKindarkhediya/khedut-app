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

/**
 * Sanitizes decimal number input by preserving a single decimal point
 * and stripping redundant leading zeros (e.g. "050" -> "50", "0.5" -> "0.5").
 */
export const sanitizeDecimalInput = (text: string): string => {
    const cleaned = text.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    const singleDot = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
    return singleDot.replace(/^0+(?=\d)/, "");
};
