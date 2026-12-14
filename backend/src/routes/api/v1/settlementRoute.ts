import { Router } from "express";
import { container } from "tsyringe";
import { SettlementController } from "../../../controllers/settlementController";
import { settlementValidator } from "../../../validations/settlementValidator";

const router = Router();
const settlementController = container.resolve(SettlementController);

router.get("/calculate", settlementValidator.calculateValidator, settlementController.calculate);
router.post("/syncLeaseRent", settlementValidator.syncLeaseRentValidator, settlementController.syncLeaseRent);
router.get("/paginatedRecords", settlementValidator.getAllWithPaginationValidator, settlementController.getAllWithPagination);
router.get("/", settlementValidator.getAllValidator, settlementController.getAll);
router.get("/:id", settlementValidator.getByIdValidator, settlementController.getById);
router.post("/", settlementValidator.createValidator, settlementController.create);
router.put("/:id", settlementValidator.updateValidator, settlementController.update);
router.delete("/:id", settlementValidator.deleteValidator, settlementController.delete);

export default router;
