import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import {
  getPosOptions,
  listSales,
  getSale,
  createSale,
  recordSalePayment,
  deliverSaleItem,
  voidSale,
} from "../controllers/posController.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN", "MANAGER", "STAFF"));

router.get("/options", getPosOptions);
router.get("/sales", listSales);
router.get("/sales/:id", getSale);

router.post("/sales", createSale);
router.post("/sales/:id/payments", recordSalePayment);
router.post("/sales/:id/items/:itemId/deliver", deliverSaleItem);
router.post("/sales/:id/void", voidSale);

export default router;
