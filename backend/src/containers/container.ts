import "../models/mongodb";
import "../models/psql";
import { container } from "tsyringe";
import { DI_TOKENS } from "../constants/diTokens";
import { AuditLogService } from "../services/Concrete/auditLogService";
import { AuthService } from "../services/Concrete/authService";
import { CacheService } from "../services/Concrete/cacheService";
import { ContactService } from "../services/Concrete/contactService";
import { CropService } from "../services/Concrete/cropService";
import { EquipmentExpenseService } from "../services/Concrete/equipmentExpenseService";
import { EquipmentRentalService } from "../services/Concrete/equipmentRentalService";
import { EquipmentReportService } from "../services/Concrete/equipmentReportService";
import { EquipmentService } from "../services/Concrete/equipmentService";
import { ExpenseService } from "../services/Concrete/expenseService";
import { FarmService } from "../services/Concrete/farmService";
import { FarmYearService } from "../services/Concrete/farmYearService";
import { IncomeService } from "../services/Concrete/incomeService";
import { LabourService } from "../services/Concrete/labourService";
import { LocationService } from "../services/Concrete/locationService";
import { MandiService } from "../services/Concrete/mandiService";
import { MandiSyncService } from "../services/Concrete/mandiSyncService";
import { MockSmsProvider } from "../services/Concrete/mockSmsProvider";
import { OtpVerificationService } from "../services/Concrete/otpVerificationService";
import { PaymentService } from "../services/Concrete/paymentService";
import { ReportService } from "../services/Concrete/reportService";
import { SettlementService } from "../services/Concrete/settlementService";
import { UserEquipmentMetaService } from "../services/Concrete/userEquipmentMetaService";
import { UserFarmMetaService } from "../services/Concrete/userFarmMetaService";
import { UserService } from "../services/Concrete/userService";
import type { IAuditLogService } from "../services/Contracts/IAuditLogService";
import type { IAuthService } from "../services/Contracts/IAuthService";
import type { ICacheService } from "../services/Contracts/ICacheService";
import type { IContactService } from "../services/Contracts/IContactService";
import type { ICropService } from "../services/Contracts/ICropService";
import type { IEquipmentExpenseService } from "../services/Contracts/IEquipmentExpenseService";
import type { IEquipmentRentalService } from "../services/Contracts/IEquipmentRentalService";
import type { IEquipmentReportService } from "../services/Contracts/IEquipmentReportService";
import type { IEquipmentService } from "../services/Contracts/IEquipmentService";
import type { IExpenseService } from "../services/Contracts/IExpenseService";
import type { IFarmService } from "../services/Contracts/IFarmService";
import type { IFarmYearService } from "../services/Contracts/IFarmYearService";
import type { IIncomeService } from "../services/Contracts/IIncomeService";
import type { ILabourService } from "../services/Contracts/ILabourService";
import type { ILocationService } from "../services/Contracts/ILocationService";
import type { IMandiService } from "../services/Contracts/IMandiService";
import type { IMandiSyncService } from "../services/Contracts/IMandiSyncService";
import type { IOtpVerificationService } from "../services/Contracts/IOtpVerificationService";
import type { IPaymentService } from "../services/Contracts/IPaymentService";
import type { IReportService } from "../services/Contracts/IReportService";
import type { ISettlementService } from "../services/Contracts/ISettlementService";
import type { ISmsProvider } from "../services/Contracts/ISmsProvider";
import type { IUserEquipmentMetaService } from "../services/Contracts/IUserEquipmentMetaService";
import type { IUserFarmMetaService } from "../services/Contracts/IUserFarmMetaService";
import type { IUserService } from "../services/Contracts/IUserService";

container.register<IUserService>(DI_TOKENS.UserService, {
    useClass: UserService,
});

container.register<IOtpVerificationService>(DI_TOKENS.OtpVerificationService, {
    useClass: OtpVerificationService,
});

container.register<ISmsProvider>(DI_TOKENS.SmsProvider, {
    useClass: MockSmsProvider,
});

container.register<IAuthService>(DI_TOKENS.AuthService, {
    useClass: AuthService,
});

container.register<IFarmYearService>(DI_TOKENS.FarmYearService, {
    useClass: FarmYearService,
});

container.register<ILocationService>(DI_TOKENS.LocationService, {
    useClass: LocationService,
});

container.register<IContactService>(DI_TOKENS.ContactService, {
    useClass: ContactService,
});

container.register<IFarmService>(DI_TOKENS.FarmService, {
    useClass: FarmService,
});

container.register<IEquipmentService>(DI_TOKENS.EquipmentService, {
    useClass: EquipmentService,
});

container.register<ICropService>(DI_TOKENS.CropService, {
    useClass: CropService,
});

container.register<ICacheService>(DI_TOKENS.CacheService, {
    useToken: CacheService,
});

container.register<IUserFarmMetaService>(DI_TOKENS.UserFarmMetaService, {
    useClass: UserFarmMetaService,
});

container.register<IUserEquipmentMetaService>(DI_TOKENS.UserEquipmentMetaService, {
    useClass: UserEquipmentMetaService,
});

container.register<IEquipmentRentalService>(DI_TOKENS.EquipmentRentalService, {
    useClass: EquipmentRentalService,
});

container.register<IEquipmentExpenseService>(DI_TOKENS.EquipmentExpenseService, {
    useClass: EquipmentExpenseService,
});

container.register<IEquipmentReportService>(DI_TOKENS.EquipmentReportService, {
    useClass: EquipmentReportService,
});

container.register<IAuditLogService>(DI_TOKENS.AuditLogService, {
    useClass: AuditLogService,
});

container.register<IPaymentService>(DI_TOKENS.PaymentService, {
    useClass: PaymentService,
});

container.register<IExpenseService>(DI_TOKENS.ExpenseService, {
    useClass: ExpenseService,
});

container.register<IIncomeService>(DI_TOKENS.IncomeService, {
    useClass: IncomeService,
});

container.register<ILabourService>(DI_TOKENS.LabourService, {
    useClass: LabourService,
});

container.register<ISettlementService>(DI_TOKENS.SettlementService, {
    useClass: SettlementService,
});

container.register<IReportService>(DI_TOKENS.ReportService, {
    useClass: ReportService,
});

container.register<IMandiService>(DI_TOKENS.MandiService, {
    useClass: MandiService,
});

container.register<IMandiSyncService>(DI_TOKENS.MandiSyncService, {
    useToken: MandiSyncService,
});

export { container };
