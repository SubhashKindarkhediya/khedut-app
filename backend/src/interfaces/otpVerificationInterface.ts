import type { OTP_PURPOSE } from "../constants/app";
import type { commonAttributes } from "./commonInterface";

export interface IOtpVerificationAttributes extends commonAttributes {
    id: string;
    countryCode: string;
    phone: string;
    otpCode: string;
    purpose: OTP_PURPOSE;
    expiresAt: Date;
    attempts: number;
    isVerified: boolean;
    verifiedAt?: Date | null;
}
