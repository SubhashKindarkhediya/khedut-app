import { injectable } from "tsyringe";
import { logger } from "../../configs/logger";
import type { APP_LANGUAGE } from "../../constants/app";
import type { ISmsProvider, ISmsSendResult } from "../Contracts/ISmsProvider";

@injectable()
export class MockSmsProvider implements ISmsProvider {
    async sendOtp(phone: string, countryCode: string, otpCode: string, language?: APP_LANGUAGE): Promise<ISmsSendResult> {
        logger.info(`[MockSmsProvider] Sending OTP ${otpCode} to ${countryCode}${phone} (lang=${language ?? "gu"})`);
        return {
            sent: true,
            provider: "mock",
        };
    }
}
