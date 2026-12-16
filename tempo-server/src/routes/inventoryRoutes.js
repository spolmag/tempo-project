import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import {
  getInventoryOptions,
  listInventoryStocks,
  listSerialItems,
  listInventoryMovements,
  receiveStock,
  moveStockInBranch,
  registerSerialNumbers,
} from "../controllers/inventoryController.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN", "MANAGER", "STAFF"));

router.get("/options", getInventoryOptions);
router.get("/stocks", listInventoryStocks);
router.get("/serials", listSerialItems);
router.get("/movements", listInventoryMovements);

router.post("/receive", receiveStock);
router.post("/move", moveStockInBranch);
router.post("/serials/register", registerSerialNumbers);

export default router;
