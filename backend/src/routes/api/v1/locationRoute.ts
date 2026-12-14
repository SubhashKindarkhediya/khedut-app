import { Router } from "express";
import { container } from "tsyringe";
import { LocationController } from "../../../controllers/locationController";
import { locationValidator } from "../../../validations/locationValidator";

const router = Router();
const locationController = container.resolve(LocationController);

router.get("/pincode/:pincode", locationValidator.lookupPincodeValidator, locationController.lookupByPincode);
router.get("/search", locationValidator.searchLocationValidator, locationController.searchOffices);

export default router;
