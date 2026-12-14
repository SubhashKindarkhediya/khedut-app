import type { TAuthenticatedUser, TCustomHeaders } from "../commonType";

declare global {
    namespace Express {
        interface Request {
            user?: TAuthenticatedUser;
            customHeaders?: TCustomHeaders;
            requestId?: string;
        }
    }
}
