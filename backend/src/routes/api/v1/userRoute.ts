import { Router } from "express";
import { container } from "tsyringe";
import { UserController } from "../../../controllers/userController";
import { userValidator } from "../../../validations/userValidator";

const router = Router();
const userController = container.resolve(UserController);

router.get("/paginatedRecords", userValidator.getAllWithPaginationValidator, userController.getAllWithPagination);
router.get("/", userValidator.getAllValidator, userController.getAll);
router.get("/:id", userValidator.getByIdValidator, userController.getById);
router.post("/", userValidator.createValidator, userController.create);
router.put("/:id", userValidator.updateValidator, userController.update);
router.delete("/:id", userValidator.deleteValidator, userController.delete);

export default router;
