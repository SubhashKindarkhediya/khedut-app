import type { APP_LANGUAGE } from "../../constants/app";

export interface ISmsSendResult {
    sent: boolean;
    provider: string;
}

export interface ISmsProvider {
    sendOtp(phone: string, countryCode: string, otpCode: string, language?: APP_LANGUAGE): Promise<ISmsSendResult>;
}
