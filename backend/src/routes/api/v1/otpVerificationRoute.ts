import { Router } from "express";
import { container } from "tsyringe";
import { OtpVerificationController } from "../../../controllers/otpVerificationController";
import { otpVerificationValidator } from "../../../validations/otpVerificationValidator";

const router = Router();
const otpVerificationController = container.resolve(OtpVerificationController);

router.get("/paginatedRecords", otpVerificationValidator.getAllWithPaginationValidator, otpVerificationController.getAllWithPagination);
router.get("/", otpVerificationValidator.getAllValidator, otpVerificationController.getAll);
router.get("/:id", otpVerificationValidator.getByIdValidator, otpVerificationController.getById);
router.post("/", otpVerificationValidator.createValidator, otpVerificationController.create);
router.put("/:id", otpVerificationValidator.updateValidator, otpVerificationController.update);
router.delete("/:id", otpVerificationValidator.deleteValidator, otpVerificationController.delete);

export default router;
