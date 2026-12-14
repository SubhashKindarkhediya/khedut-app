import { Router } from "express";
import { container } from "tsyringe";
import { ContactController } from "../../../controllers/contactController";
import { contactValidator } from "../../../validations/contactValidator";

const router = Router();
const contactController = container.resolve(ContactController);

router.get("/paginatedRecords", contactValidator.getAllWithPaginationValidator, contactController.getAllWithPagination);
router.get("/", contactValidator.getAllValidator, contactController.getAll);
router.get("/:id", contactValidator.getByIdValidator, contactController.getById);
router.post("/", contactValidator.createValidator, contactController.create);
router.put("/:id", contactValidator.updateValidator, contactController.update);
router.delete("/:id", contactValidator.deleteValidator, contactController.delete);

export default router;
