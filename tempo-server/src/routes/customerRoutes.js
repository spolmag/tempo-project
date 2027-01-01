import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  setCustomerStatus,
} from "../controllers/customerController.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN", "MANAGER", "STAFF"));

router.get("/", listCustomers);
router.get("/:id", getCustomer);
router.post("/", createCustomer);
router.patch("/:id", updateCustomer);
router.patch("/:id/status", requireRole("ADMIN", "MANAGER"), setCustomerStatus);

export default router;
