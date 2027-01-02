import { Router } from "express";
import { container } from "tsyringe";
import { EquipmentRentalController } from "../../../controllers/equipmentRentalController";
import { equipmentRentalValidator } from "../../../validations/equipmentRentalValidator";

const router = Router();
const equipmentRentalController = container.resolve(EquipmentRentalController);

router.get("/paginatedRecords", equipmentRentalValidator.getAllWithPaginationValidator, equipmentRentalController.getAllWithPagination);
router.get("/", equipmentRentalValidator.getAllValidator, equipmentRentalController.getAll);
router.get("/:id", equipmentRentalValidator.getByIdValidator, equipmentRentalController.getById);
router.post("/", equipmentRentalValidator.createValidator, equipmentRentalController.create);
router.put("/:id", equipmentRentalValidator.updateValidator, equipmentRentalController.update);
router.delete("/:id", equipmentRentalValidator.deleteValidator, equipmentRentalController.delete);

export default router;
