import { Router } from "express";
import { container } from "tsyringe";
import { UserFarmMetaController } from "../../../controllers/userFarmMetaController";
import { userFarmMetaValidator } from "../../../validations/userFarmMetaValidator";

const router = Router();
const userFarmMetaController = container.resolve(UserFarmMetaController);

router.get("/paginatedRecords", userFarmMetaValidator.getAllWithPaginationValidator, userFarmMetaController.getAllWithPagination);
router.get("/context", userFarmMetaValidator.getByUserAndFarmValidator, userFarmMetaController.getByUserAndFarm);
router.post("/transfer", userFarmMetaValidator.transferValidator, userFarmMetaController.transfer);
router.post("/carryForwardYear", userFarmMetaValidator.carryForwardValidator, userFarmMetaController.carryForwardYear);
router.get("/", userFarmMetaValidator.getAllValidator, userFarmMetaController.getAll);
router.get("/:id", userFarmMetaValidator.getByIdValidator, userFarmMetaController.getById);
router.post("/", userFarmMetaValidator.createValidator, userFarmMetaController.create);
router.patch("/:id/status", userFarmMetaValidator.statusUpdateValidator, userFarmMetaController.statusUpdate);
router.put("/:id", userFarmMetaValidator.updateValidator, userFarmMetaController.update);
router.patch("/:id", userFarmMetaValidator.updateValidator, userFarmMetaController.update);
router.delete("/:id", userFarmMetaValidator.deleteValidator, userFarmMetaController.delete);

export default router;
