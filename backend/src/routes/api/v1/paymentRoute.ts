import { Router } from "express";
import { container } from "tsyringe";
import { PaymentController } from "../../../controllers/paymentController";
import { paymentValidator } from "../../../validations/paymentValidator";

const router = Router();
const paymentController = container.resolve(PaymentController);

router.get("/paginatedRecords", paymentValidator.getAllWithPaginationValidator, paymentController.getAllWithPagination);
router.get("/", paymentValidator.getAllValidator, paymentController.getAll);
router.get("/:id", paymentValidator.getByIdValidator, paymentController.getById);
router.post("/", paymentValidator.createValidator, paymentController.create);
router.put("/:id", paymentValidator.updateValidator, paymentController.update);
router.delete("/:id", paymentValidator.deleteValidator, paymentController.delete);

export default router;
