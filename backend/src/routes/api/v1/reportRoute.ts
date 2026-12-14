import { Router } from "express";
import { container } from "tsyringe";
import { ReportController } from "../../../controllers/reportController";
import { reportValidator } from "../../../validations/reportValidator";

const router = Router();
const reportController = container.resolve(ReportController);

router.get("/dashboard", reportValidator.dashboardValidator, reportController.dashboard);
router.get("/cropProfitLoss", reportValidator.cropProfitLossValidator, reportController.cropProfitLoss);
router.get("/expenseBreakdown", reportValidator.expenseBreakdownValidator, reportController.expenseBreakdown);
router.get("/pendingDues", reportValidator.pendingDuesValidator, reportController.pendingDues);
router.get("/partyLedger", reportValidator.partyLedgerValidator, reportController.partyLedger);

export default router;
