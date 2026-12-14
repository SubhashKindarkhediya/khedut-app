import { Router } from "express";
import { container } from "tsyringe";
import { AuthController } from "../../../controllers/authController";
import { jwtAuth } from "../../../middlewares/jwtAuth";
import { authValidator } from "../../../validations/authValidator";

const router = Router();
const authController = container.resolve(AuthController);

router.post("/sendOtp", authValidator.sendOtpValidator, authController.sendOtp);
router.post("/verifyOtp", authValidator.verifyOtpValidator, authController.verifyOtp);
router.post("/refreshToken", authValidator.refreshTokenValidator, authController.refreshToken);
router.get("/me", jwtAuth, authController.getMe);

export default router;
