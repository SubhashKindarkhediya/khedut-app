import { Router } from "express";
import { container } from "tsyringe";
import { EquipmentReportController } from "../../../controllers/equipmentReportController";
import { equipmentReportValidator } from "../../../validations/equipmentReportValidator";

const router = Router();
const equipmentReportController = container.resolve(EquipmentReportController);

router.get("/dashboard", equipmentReportValidator.dashboardValidator, equipmentReportController.dashboard);
router.get("/byEquipment", equipmentReportValidator.byEquipmentValidator, equipmentReportController.byEquipment);
router.get("/partyLedger", equipmentReportValidator.partyLedgerValidator, equipmentReportController.partyLedger);
router.get("/driverLedger", equipmentReportValidator.driverLedgerValidator, equipmentReportController.driverLedger);

export default router;
