import { Router } from "express";
import { container } from "tsyringe";
import { AuditLogController } from "../../../controllers/auditLogController";
import { auditLogValidator } from "../../../validations/auditLogValidator";

const router = Router();
const auditLogController = container.resolve(AuditLogController);

router.get("/paginatedRecords", auditLogValidator.getAllWithPaginationValidator, auditLogController.getAllWithPagination);
router.get("/", auditLogValidator.getAllValidator, auditLogController.getAll);
router.get("/:id", auditLogValidator.getByIdValidator, auditLogController.getById);

export default router;
