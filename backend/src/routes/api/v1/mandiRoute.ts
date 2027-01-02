import { Router } from "express";
import { container } from "tsyringe";
import { USER_TYPE } from "../../../constants/app";
import { MandiController } from "../../../controllers/mandiController";
import { authorizeRoles } from "../../../middlewares/authorizeRoles";
import { mandiValidator } from "../../../validations/mandiValidator";

const router = Router();
const mandiController = container.resolve(MandiController);

// Master data
router.get("/districts", mandiController.getDistricts);
router.get("/yards", mandiValidator.getYardsValidator, mandiController.getYards);
router.get("/commodities", mandiValidator.getCommoditiesValidator, mandiController.getCommodities);
router.get("/commodities/categories", mandiController.getCommodityCategories);

// Prices, comparisons, and trends
router.get("/prices/yards", mandiValidator.getPricesByYardsValidator, mandiController.getPricesByYards);
router.get("/prices/history", mandiValidator.getHistoryValidator, mandiController.getPriceHistory);
router.get("/my-crops/prices", mandiValidator.getMyCropsPricesValidator, mandiController.getMyCropPrices);
router.get("/yards/:yardId", mandiValidator.getYardByIdValidator, mandiController.getYardById);
router.get("/yards/:yardId/prices", mandiValidator.getYardPricesValidator, mandiController.getYardPrices);
router.get("/commodities/:commodityId/compare", mandiValidator.compareCommodityValidator, mandiController.compareCommodityPrices);

// User preferences & favorites
router.get("/preferences", mandiController.getPreferences);
router.put("/preferences", mandiValidator.updatePreferencesValidator, mandiController.updatePreferences);
router.put("/preferences/favorites/yard/:yardId", mandiValidator.toggleFavoriteYardValidator, mandiController.toggleFavoriteYard);
router.put("/preferences/favorites/commodity/:commodityId", mandiValidator.toggleFavoriteCommodityValidator, mandiController.toggleFavoriteCommodity);

// Admin sync management
router.post("/admin/sync", authorizeRoles(USER_TYPE.ADMIN, USER_TYPE.SUB_ADMIN), mandiValidator.triggerSyncValidator, mandiController.triggerSync);
router.get("/admin/sync-logs", authorizeRoles(USER_TYPE.ADMIN, USER_TYPE.SUB_ADMIN), mandiValidator.getSyncLogsValidator, mandiController.getSyncLogs);

export default router;
