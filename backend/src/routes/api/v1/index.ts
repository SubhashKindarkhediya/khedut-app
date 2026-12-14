import { Router } from "express";
import { jwtAuth } from "../../../middlewares/jwtAuth";
import auditLogRoute from "./auditLogRoute";
import authRoute from "./authRoute";
import contactRoute from "./contactRoute";
import cropRoute from "./cropRoute";
import expenseRoute from "./expenseRoute";
import farmRoute from "./farmRoute";
import farmYearRoute from "./farmYearRoute";
import incomeRoute from "./incomeRoute";
import labourRoute from "./labourRoute";
import locationRoute from "./locationRoute";
import otpVerificationRoute from "./otpVerificationRoute";
import paymentRoute from "./paymentRoute";
import reportRoute from "./reportRoute";
import settlementRoute from "./settlementRoute";
import userFarmMetaRoute from "./userFarmMetaRoute";
import userRoute from "./userRoute";

const router = Router();

router.use("/user", jwtAuth, userRoute);
router.use("/otpVerification", jwtAuth, otpVerificationRoute);
router.use("/auth", authRoute);
router.use("/farmYear", jwtAuth, farmYearRoute);
router.use("/location", jwtAuth, locationRoute);
router.use("/contact", jwtAuth, contactRoute);
router.use("/farm", jwtAuth, farmRoute);
router.use("/crop", jwtAuth, cropRoute);
router.use("/userFarmMeta", jwtAuth, userFarmMetaRoute);
router.use("/auditLog", jwtAuth, auditLogRoute);
router.use("/expense", jwtAuth, expenseRoute);
router.use("/payment", jwtAuth, paymentRoute);
router.use("/income", jwtAuth, incomeRoute);
router.use("/labour", jwtAuth, labourRoute);
router.use("/settlement", jwtAuth, settlementRoute);
router.use("/report", jwtAuth, reportRoute);

export default router;
