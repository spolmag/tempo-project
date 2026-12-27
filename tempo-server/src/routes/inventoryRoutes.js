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
  adjustStock,
  setBranchMinStock,
} from "../controllers/inventoryController.js";
import {
  getTransferSummary,
  listTransferRequests,
  createTransferRequest,
  approveTransferRequest,
  completeTransferRequest,
  rejectTransferRequest,
  cancelTransferRequest,
} from "../controllers/transferController.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN", "MANAGER", "STAFF"));

router.get("/options", getInventoryOptions);
router.get("/stocks", listInventoryStocks);
router.get("/serials", listSerialItems);
router.get("/movements", listInventoryMovements);

router.post("/receive", receiveStock);
router.post("/move", moveStockInBranch);
router.post("/adjust", adjustStock);
router.post("/serials/register", registerSerialNumbers);

// Inter-Branch Stock transfers
router.get("/transfers/summary", getTransferSummary);
router.get("/transfers", listTransferRequests);
router.post("/transfers", createTransferRequest);
router.post("/transfers/:id/approve", approveTransferRequest);
router.post("/transfers/:id/complete", completeTransferRequest);
router.post("/transfers/:id/reject", rejectTransferRequest);
router.post("/transfers/:id/cancel", cancelTransferRequest);

router.put("/branch-min-stock", setBranchMinStock);

export default router;
