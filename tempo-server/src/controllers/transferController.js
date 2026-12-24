import crypto from "crypto";
import prisma from "../lib/prisma.js";
import { transferLotsFifo, deductLotsFifo } from "../lib/fifoLots.js";

const STOCK_PURPOSE = ["FOR_SALE", "EQUIPMENT"];
const SERIAL_REGEX = /^[A-Za-z0-9._/-]{2,60}$/;
const TRANSFER_STATUSES = [
  "PENDING_APPROVAL",
  "APPROVED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

const TRANSFER_SELECT = {
  id: true,
  requestNo: true,
  status: true,
  productId: true,
  quantity: true,
  serialNumbers: true,
  sourceBranchId: true,
  sourceZoneId: true,
  sourcePurpose: true,
  targetBranchId: true,
  targetZoneId: true,
  targetPurpose: true,
  reason: true,
  rejectReason: true,
  receivedQty: true,
  discrepancyAction: true,
  discrepancyNote: true,
  requestedById: true,
  targetApprovedById: true,
  targetApprovedAt: true,
  sourceApprovedById: true,
  sourceApprovedAt: true,
  completedById: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  product: {
    select: {
      id: true,
      code: true,
      brand: true,
      category: true,
      serialTracking: true,
      nameTh: true,
      nameEn: true,
      unitTh: true,
      unitEn: true,
    },
  },
  sourceBranch: {
    select: { id: true, code: true, nameTh: true, nameEn: true },
  },
  sourceZone: {
    select: { id: true, code: true, nameTh: true, nameEn: true },
  },
  targetBranch: {
    select: { id: true, code: true, nameTh: true, nameEn: true },
  },
  targetZone: {
    select: { id: true, code: true, nameTh: true, nameEn: true },
  },
};

function clean(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function cleanSerialList(raw) {
  if (!Array.isArray(raw)) return { list: [], hasDuplicates: false };
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const sn = item.trim().toUpperCase();
    if (!sn) continue;
    list.push(sn);
    seen.add(sn);
  }
  return { list, hasDuplicates: seen.size !== list.length };
}

function generateRequestNo() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `TRF-${yyyy}${mm}${dd}-${rand}`;
}

async function hasBranchAccess(user, branchId) {
  if (!branchId) return false;
  if (user.role === "ADMIN") return true;
  const link = await prisma.userBranch.findUnique({
    where: {
      userId_branchId: { userId: user.id, branchId },
    },
  });
  return Boolean(link);
}

async function isBranchManagerOrAdmin(user, branchId) {
  if (user.role === "ADMIN") return true;
  if (user.role !== "MANAGER") return false;
  return hasBranchAccess(user, branchId);
}

// GET /api/inventory/transfers/summary?branchId=
// Return count of active transfers (PENDING_APPROVAL + APPROVED) for the red badge
export async function getTransferSummary(req, res) {
  try {
    const branchId =
      clean(req.query.branchId) || clean(req.headers["x-branch-id"]);

    const where = {
      status: { in: ["PENDING_APPROVAL", "APPROVED"] },
    };

    if (branchId) {
      where.OR = [{ sourceBranchId: branchId }, { targetBranchId: branchId }];
    }

    const activeCount = await prisma.stockTransferRequest.count({ where });

    res.json({ activeCount });
  } catch (err) {
    console.error("getTransferSummary error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// GET /api/inventory/transfers?branchId=&status=&direction=&search=
export async function listTransferRequests(req, res) {
  try {
    const branchId = clean(req.query.branchId);
    const status = clean(req.query.status);
    const direction = clean(req.query.direction); // "INCOMING" | "OUTGOING"
    const q = clean(req.query.search);

    const andConditions = [];

    if (status && TRANSFER_STATUSES.includes(status)) {
      andConditions.push({ status });
    }

    if (branchId) {
      if (direction === "INCOMING") {
        andConditions.push({ targetBranchId: branchId });
      } else if (direction === "OUTGOING") {
        andConditions.push({ sourceBranchId: branchId });
      } else {
        andConditions.push({
          OR: [{ sourceBranchId: branchId }, { targetBranchId: branchId }],
        });
      }
    }

    if (q) {
      andConditions.push({
        OR: [
          { requestNo: { contains: q, mode: "insensitive" } },
          { reason: { contains: q, mode: "insensitive" } },
          {
            product: {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { barcode: { contains: q, mode: "insensitive" } },
                { brand: { contains: q, mode: "insensitive" } },
                { nameTh: { contains: q, mode: "insensitive" } },
                { nameEn: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const transfers = await prisma.stockTransferRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      select: TRANSFER_SELECT,
    });

    res.json({ transfers });
  } catch (err) {
    console.error("listTransferRequests error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/transfers
// Create a new inter-branch transfer request (Target Branch ask Source Branch for stock)
export async function createTransferRequest(req, res) {
  try {
    const body = req.body ?? {};
    const targetBranchId =
      clean(body.targetBranchId) || clean(req.headers["x-branch-id"]);
    const targetZoneId = clean(body.targetZoneId);
    const targetPurpose = clean(body.targetPurpose) || "FOR_SALE";
    const sourceBranchId = clean(body.sourceBranchId);
    const sourceZoneId = clean(body.sourceZoneId);
    const sourcePurpose = clean(body.sourcePurpose) || "FOR_SALE";
    const productId = clean(body.productId);
    const reason = clean(body.reason);
    const quantity = Number(body.quantity);

    if (
      !targetBranchId ||
      !targetZoneId ||
      !sourceBranchId ||
      !productId ||
      !STOCK_PURPOSE.includes(targetPurpose) ||
      !STOCK_PURPOSE.includes(sourcePurpose)
    ) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    if (sourceBranchId === targetBranchId) {
      return res.status(400).json({ code: "SAME_BRANCH_TRANSFER" });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ code: "INVALID_QUANTITY" });
    }

    // Requester must have access to the Target (requesting) Branch
    const allowed = await hasBranchAccess(req.user, targetBranchId);
    if (!allowed) {
      return res.status(403).json({ code: "BRANCH_FORBIDDEN" });
    }

    // 2. Verify both branch are active
    const [sourceBranch, targetBranch] = await Promise.all([
      prisma.branch.findUnique({
        where: { id: sourceBranchId },
        select: { id: true, isActive: true },
      }),
      prisma.branch.findUnique({
        where: { id: targetBranchId },
        select: { id: true, isActive: true },
      }),
    ]);

    if (!sourceBranch?.isActive || !targetBranch?.isActive) {
      return res.status(400).json({ code: "BRANCH_FORBIDDEN" });
    }

    // 3. Verify targetZone is an active leaf zone in targetBranch
    const targetZone = await prisma.zone.findUnique({
      where: { id: targetZoneId },
      select: {
        id: true,
        branchId: true,
        isGroup: true,
        isActive: true,
        _count: { select: { subZones: true } },
      },
    });
    if (
      !targetZone ||
      !targetZone.isActive ||
      targetZone.branchId !== targetBranchId
    ) {
      return res.status(400).json({ code: "ZONE_NOT_FOUND" });
    }
    if (targetZone.isGroup || targetZone._count.subZones > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_ZONE" });
    }

    // 4. Verify product is an active leaf product
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        isGroup: true,
        isActive: true,
        _count: { select: { subProducts: true } },
      },
    });
    if (!product || !product.isActive) {
      return res.status(400).json({ code: "PRODUCT_NOT_FOUND" });
    }
    if (product.isGroup || product._count.subProducts > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_PRODUCT" });
    }

    // 5. Verify sourceBranch has enough available stock
    const sourceStocks = await prisma.inventoryStock.findMany({
      where: {
        branchId: sourceBranchId,
        productId,
        purpose: sourcePurpose,
        ...(sourceZoneId ? { zoneId: sourceZoneId } : {}),
      },
      select: { quantity: true, reservedQty: true },
    });

    const totalAvailable = sourceStocks.reduce(
      (sum, row) => sum + Math.max(0, row.quantity - row.reservedQty),
      0,
    );

    if (totalAvailable < quantity) {
      return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
    }

    // 6. Auto-approve target side if requester is Target Branch Manager or Admin
    const autoApproveTarget = await isBranchManagerOrAdmin(
      req.user,
      targetBranchId,
    );

    const transfer = await prisma.stockTransferRequest.create({
      data: {
        requestNo: generateRequestNo(),
        status: "PENDING_APPROVAL",
        productId,
        quantity,
        sourceBranchId,
        sourceZoneId: sourceZoneId || null,
        sourcePurpose,
        targetBranchId,
        targetZoneId,
        targetPurpose,
        reason,
        requestedById: req.user.id,
        ...(autoApproveTarget
          ? {
              targetApprovedById: req.user.id,
              targetApprovedAt: new Date(),
            }
          : {}),
      },
      select: TRANSFER_SELECT,
    });

    res.status(201).json({ transfer });
  } catch (err) {
    console.error("createTransferRequest error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/transfers/:id/approve
// Dual manager approval (Target Manager + Source Manager)
// When both have approved, stock is reserved and serials move to IN_TRANSIT
export async function approveTransferRequest(req, res) {
  try {
    const { id } = req.params;
    const body = req.body ?? {};
    const requestedSide = clean(body.side); // Optional: "SOURCE" | "TARGET" (useful for ADMIN)

    const transfer = await prisma.stockTransferRequest.findUnique({
      where: { id },
      include: {
        product: {
          select: {
            id: true,
            serialTracking: true,
            costPrice: true,
          },
        },
      },
    });

    if (!transfer) {
      return res.status(404).json({ code: "TRANSFER_NOT_FOUND" });
    }
    if (transfer.status !== "PENDING_APPROVAL") {
      return res.status(400).json({ code: "INVALID_TRANSFER_STATUS" });
    }

    const [canApproveSource, canApproveTarget] = await Promise.all([
      isBranchManagerOrAdmin(req.user, transfer.sourceBranchId),
      isBranchManagerOrAdmin(req.user, transfer.targetBranchId),
    ]);

    if (!canApproveSource && !canApproveTarget) {
      return res.status(403).json({ code: "MANAGER_APPROVAL_REQUIRED" });
    }

    // Determine which side this approval applies to
    let side = requestedSide;
    if (!side) {
      if (canApproveTarget && !transfer.targetApprovedById) {
        side = "TARGET";
      } else if (canApproveSource && !transfer.sourceApprovedById) {
        side = "SOURCE";
      }
    }

    if (side !== "SOURCE" && side !== "TARGET") {
      return res.status(400).json({ code: "ALREADY_APPROVED_BY_SIDE" });
    }
    if (side === "TARGET" && !canApproveTarget) {
      return res.status(403).json({ code: "MANAGER_APPROVAL_REQUIRED" });
    }
    if (side === "SOURCE" && !canApproveSource) {
      return res.status(403).json({ code: "MANAGER_APPROVAL_REQUIRED" });
    }
    if (side === "TARGET" && transfer.targetApprovedById) {
      return res.status(400).json({ code: "ALREADY_APPROVED_BY_SIDE" });
    }
    if (side === "SOURCE" && transfer.sourceApprovedById) {
      return res.status(400).json({ code: "ALREADY_APPROVED_BY_SIDE" });
    }

    // Prepare updated fields for this approval step
    let nextSourceZoneId = transfer.sourceZoneId;
    let nextSerialNumbers = transfer.serialNumbers ?? [];

    if (side === "SOURCE") {
      nextSourceZoneId = clean(body.sourceZoneId) || transfer.sourceZoneId;
      if (!nextSourceZoneId) {
        return res.status(400).json({ code: "SOURCE_ZONE_REQUIRED" });
      }

      const sourceZone = await prisma.zone.findUnique({
        where: { id: nextSourceZoneId },
        select: {
          id: true,
          branchId: true,
          isGroup: true,
          isActive: true,
          _count: { select: { subZones: true } },
        },
      });
      if (
        !sourceZone ||
        !sourceZone.isActive ||
        sourceZone.branchId !== transfer.sourceBranchId
      ) {
        return res.status(400).json({ code: "ZONE_NOT_FOUND" });
      }
      if (sourceZone.isGroup || sourceZone._count.subZones > 0) {
        return res.status(400).json({ code: "CANNOT_USE_GROUP_ZONE" });
      }

      // Validate serial numbers supplied by Source Manager
      const { list: parsedSerials, hasDuplicates } = cleanSerialList(
        body.serialNumbers,
      );
      if (hasDuplicates) {
        return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
      }
      for (const sn of parsedSerials) {
        if (!SERIAL_REGEX.test(sn)) {
          return res
            .status(400)
            .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
        }
      }

      const tracking = transfer.product.serialTracking;
      const requiresSerial =
        tracking === "ALWAYS" ||
        (tracking === "AT_SALE" && transfer.targetPurpose === "EQUIPMENT");

      if (tracking === "NONE" && parsedSerials.length > 0) {
        return res.status(400).json({ code: "SERIAL_NOT_ALLOWED_FOR_PRODUCT" });
      }
      if (requiresSerial && parsedSerials.length !== transfer.quantity) {
        return res.status(400).json({ code: "SERIAL_COUNT_MISMATCH" });
      }
      if (
        tracking === "AT_SALE" &&
        parsedSerials.length > 0 &&
        parsedSerials.length !== transfer.quantity
      ) {
        return res.status(400).json({ code: "SERIAL_COUNT_MISMATCH" });
      }

      nextSerialNumbers = tracking === "NONE" ? [] : parsedSerials;
    }

    const willBeFullyApproved =
      (side === "TARGET" && Boolean(transfer.sourceApprovedById)) ||
      (side === "SOURCE" && Boolean(transfer.targetApprovedById));

    const now = new Date();
    const approvalPatch =
      side === "TARGET"
        ? { targetApprovedById: req.user.id, targetApprovedAt: now }
        : {
            sourceApprovedById: req.user.id,
            sourceApprovedAt: now,
            sourceZoneId: nextSourceZoneId,
            serialNumbers: nextSerialNumbers,
          };

    // If only one manager has approved so far, just record their approval
    if (!willBeFullyApproved) {
      const updated = await prisma.stockTransferRequest.update({
        where: { id },
        data: approvalPatch,
        select: TRANSFER_SELECT,
      });
      return res.json({ transfer: updated });
    }

    // Both manager have now approved => Reserve stock & mark serials IN_TRANSIT
    if (!nextSourceZoneId) {
      return res.status(400).json({ code: "SOURCE_ZONE_REQUIRED" });
    }

    const sourceStock = await prisma.inventoryStock.findUnique({
      where: {
        branchId_zoneId_productId_purpose: {
          branchId: transfer.sourceBranchId,
          zoneId: nextSourceZoneId,
          productId: transfer.productId,
          purpose: transfer.sourcePurpose,
        },
      },
    });

    const availableQty = sourceStock
      ? sourceStock.quantity - sourceStock.reservedQty
      : 0;
    if (!sourceStock || availableQty < transfer.quantity) {
      return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
    }

    // Verify serial items before reserving
    const existingSerialsToTransit = [];
    const newSerialsToRegister = [];

    if (nextSerialNumbers.length > 0) {
      const foundSerials = await prisma.inventorySerialItem.findMany({
        where: {
          productId: transfer.productId,
          serialNumber: { in: nextSerialNumbers },
        },
      });
      const foundMap = new Map(foundSerials.map((s) => [s.serialNumber, s]));

      for (const sn of nextSerialNumbers) {
        const item = foundMap.get(sn);
        if (item) {
          if (
            item.status !== "IN_STOCK" ||
            item.branchId !== transfer.sourceBranchId ||
            item.zoneId !== nextSourceZoneId ||
            item.purpose !== transfer.sourcePurpose
          ) {
            return res.status(400).json({
              code: "SERIAL_NOT_IN_SOURCE_ZONE",
              serialNumber: sn,
            });
          }
          existingSerialsToTransit.push(sn);
        } else {
          if (transfer.product.serialTracking !== "AT_SALE") {
            return res
              .status(400)
              .json({ code: "SERIAL_NOT_FOUND", serialNumber: sn });
          }
          newSerialsToRegister.push(sn);
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.inventoryStock.update({
        where: { id: sourceStock.id },
        data: { reservedQty: { increment: transfer.quantity } },
      });

      if (existingSerialsToTransit.length > 0) {
        await tx.inventorySerialItem.updateMany({
          where: {
            productId: transfer.productId,
            serialNumber: { in: existingSerialsToTransit },
          },
          data: {
            status: "IN_TRANSIT",
            updatedById: req.user.id,
          },
        });
      }

      if (newSerialsToRegister.length > 0) {
        await tx.inventorySerialItem.createMany({
          data: newSerialsToRegister.map((sn) => ({
            productId: transfer.productId,
            serialNumber: sn,
            status: "IN_TRANSIT",
            purpose: transfer.sourcePurpose,
            branchId: transfer.sourceBranchId,
            zoneId: nextSourceZoneId,
            unitCost: transfer.product.costPrice,
            createdById: req.user.id,
            updatedById: req.user.id,
          })),
        });
      }

      return tx.stockTransferRequest.update({
        where: { id },
        data: {
          ...approvalPatch,
          status: "APPROVED",
        },
        select: TRANSFER_SELECT,
      });
    });

    res.json({ transfer: updated });
  } catch (err) {
    console.error("approveTranferRequest error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/transfers/:id/complete
// Target Branch confirms physical receipt (supports exact count OR shortage handling)
export async function completeTransferRequest(req, res) {
  try {
    const { id } = req.params;
    const body = req.body ?? {};

    const transfer = await prisma.stockTransferRequest.findUnique({
      where: { id },
      include: {
        product: { select: { costPrice: true } },
      },
    });

    if (!transfer) {
      return res.status(404).json({ code: "TRANSFER_NOT_FOUND" });
    }
    if (transfer.status !== "APPROVED") {
      return res.status(400).json({ code: "INVALID_TRANSFER_STATUS" });
    }
    if (!transfer.sourceZoneId) {
      return res.status(400).json({ code: "SOURCE_ZONE_REQUIRED" });
    }

    // Must belong to Target Branch (or be ADMIN) to confirm receipt
    const allowed = await hasBranchAccess(req.user, transfer.targetBranchId);
    if (!allowed) {
      return res.status(403).json({ code: "BRANCH_FORBIDDEN" });
    }

    // Parse actual received quantity & serials
    const hasSerials = transfer.serialNumbers.length > 0;
    let receivedSerials = transfer.serialNumbers;
    let missingSerials = [];
    let receivedQty =
      body.receivedQty !== undefined &&
      body.receivedQty !== null &&
      body.receivedQty !== ""
        ? Number(body.receivedQty)
        : transfer.quantity;

    if (hasSerials) {
      if (body.receivedSerialNumbers !== undefined) {
        const { list: parsed, hasDuplicates } = cleanSerialList(
          body.receivedSerialNumbers,
        );
        if (hasDuplicates) {
          return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
        }
        const approvedSet = new Set(transfer.serialNumbers);
        for (const sn of parsed) {
          if (!approvedSet.has(sn)) {
            return res
              .status(400)
              .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
          }
        }
        receivedSerials = parsed;
        receivedQty = parsed.length;
      }
      const receivedSet = new Set(receivedSerials);
      missingSerials = transfer.serialNumbers.filter(
        (sn) => !receivedSet.has(sn),
      );
    }

    // Must receive at least 1 and no more than approved quantity
    if (
      !Number.isInteger(receivedQty) ||
      receivedQty < 1 ||
      receivedQty > transfer.quantity
    ) {
      return res.status(400).json({ code: "INVALID_RECEIVED_QUANTITY" });
    }

    const shortageQty = transfer.quantity - receivedQty;
    const discrepancyAction =
      shortageQty > 0 ? clean(body.discrepancyAction) : null;
    const discrepancyNote =
      shortageQty > 0 ? clean(body.discrepancyNote) : null;

    if (
      shortageQty > 0 &&
      !["RETURN_TO_SOURCE", "WRITE_OFF"].includes(discrepancyAction)
    ) {
      return res.status(400).json({ code: "DISCREPANCY_ACTION_REQUIRED" });
    }

    // How much leaves source stock:
    // - RETURN_TO_SOURCE: only receivedQty leaves source (missing units stay in source)
    // - WRITE_OFF or full receipt: full transfer.quantity leaves source
    const sourceQtyDecrement =
      shortageQty > 0 && discrepancyAction === "RETURN_TO_SOURCE"
        ? receivedQty
        : transfer.quantity;

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update source stock (always release full transfer.quantity from reservedQty)
      const sourceStock = await tx.inventoryStock.update({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId: transfer.sourceBranchId,
            zoneId: transfer.sourceZoneId,
            productId: transfer.productId,
            purpose: transfer.sourcePurpose,
          },
        },
        data: {
          quantity: { decrement: sourceQtyDecrement },
          reservedQty: { decrement: transfer.quantity },
        },
      });

      // 2. Add actually received quantity to target branch zone stock
      const targetStock = await tx.inventoryStock.upsert({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId: transfer.targetBranchId,
            zoneId: transfer.targetZoneId,
            productId: transfer.productId,
            purpose: transfer.targetPurpose,
          },
        },
        create: {
          branchId: transfer.targetBranchId,
          zoneId: transfer.targetZoneId,
          productId: transfer.productId,
          purpose: transfer.targetPurpose,
          quantity: receivedQty,
        },
        update: {
          quantity: { increment: receivedQty },
        },
      });

      // 3. Move received IN_TRANSIT serials to target branch & handle missing serials
      if (receivedSerials.length > 0) {
        await tx.inventorySerialItem.updateMany({
          where: {
            productId: transfer.productId,
            serialNumber: { in: receivedSerials },
          },
          data: {
            status: "IN_STOCK",
            branchId: transfer.targetBranchId,
            zoneId: transfer.targetZoneId,
            purpose: transfer.targetPurpose,
            updatedById: req.user.id,
          },
        });
      }

      if (missingSerials.length > 0) {
        await tx.inventorySerialItem.updateMany({
          where: {
            productId: transfer.productId,
            serialNumber: { in: missingSerials },
          },
          data:
            discrepancyAction === "WRITE_OFF"
              ? {
                  status: "WRITTEN_OFF",
                  note:
                    discrepancyNote ||
                    `Lost/damaged in transit (${transfer.requestNo})`,
                  updatedById: req.user.id,
                }
              : {
                  status: "IN_STOCK",
                  updatedById: req.user.id,
                },
        });
      }

      // 4. Move FIFO batch lots (preserves original unitCost & receivedAt)
      const { weightedUnitCost } = await transferLotsFifo(tx, {
        sourceStockId: sourceStock.id,
        targetStockId: targetStock.id,
        targetBranchId: transfer.targetBranchId,
        targetZoneId: transfer.targetZoneId,
        productId: transfer.productId,
        targetPurpose: transfer.targetPurpose,
        quantity: receivedQty,
        serialNumbers: receivedSerials,
      });

      // 5. Write TRANSFER_OUT and TRANSFER_IN audit movements for receivedQty
      const movementNote = discrepancyNote
        ? `${transfer.reason ? `${transfer.reason} | ` : ""}${discrepancyNote}`
        : transfer.reason;

      const baseMovement = {
        productId: transfer.productId,
        quantity: receivedQty,
        serialNumbers: receivedSerials,
        fromBranchId: transfer.sourceBranchId,
        fromZoneId: transfer.sourceZoneId,
        fromPurpose: transfer.sourcePurpose,
        toBranchId: transfer.targetBranchId,
        toZoneId: transfer.targetZoneId,
        toPurpose: transfer.targetPurpose,
        unitCost: weightedUnitCost ?? transfer.product.costPrice,
        referenceCode: transfer.requestNo,
        note: movementNote,
        createdById: req.user.id,
      };

      await tx.inventoryMovement.createMany({
        data: [
          { ...baseMovement, type: "TRANSFER_OUT" },
          { ...baseMovement, type: "TRANSFER_IN" },
        ],
      });

      // 6. If shortage is WRITE_OFF, deduct missing FIFO lots & log ADJUSTMENT loss
      if (shortageQty > 0 && discrepancyAction === "WRITE_OFF") {
        const { weightedUnitCost: lossUnitCost } = await deductLotsFifo(tx, {
          sourceStockId: sourceStock.id,
          productId: transfer.productId,
          quantity: shortageQty,
          serialNumbers: missingSerials,
        });

        await tx.inventoryMovement.create({
          data: {
            type: "ADJUSTMENT",
            productId: transfer.productId,
            quantity: shortageQty,
            serialNumbers: missingSerials,
            fromBranchId: transfer.sourceBranchId,
            fromZoneId: transfer.sourceZoneId,
            fromPurpose: transfer.sourcePurpose,
            unitCost: lossUnitCost ?? transfer.product.costPrice,
            referenceCode: transfer.requestNo,
            note: discrepancyNote || "Lost/damaged in transit (Write-off)",
            createdById: req.user.id,
          },
        });
      }

      // 7. Mark transfer COMPLETED with receipt audit fields
      return tx.stockTransferRequest.update({
        where: { id },
        data: {
          status: "COMPLETED",
          receivedQty,
          discrepancyAction,
          discrepancyNote,
          completedById: req.user.id,
          completedAt: new Date(),
        },
        select: TRANSFER_SELECT,
      });
    });

    res.json({ transfer: updated });
  } catch (err) {
    console.error("completeTransferRequest error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// Helper to release reserved stock & IN_TRANSIT serials when rejecting/cancelling an APPROVED transfer
async function releaseApprovedReservation(tx, transfer, actorId) {
  if (transfer.status !== "APPROVED" || !transfer.sourceZoneId) return;

  await tx.inventoryStock.update({
    where: {
      branchId_zoneId_productId_purpose: {
        branchId: transfer.sourceBranchId,
        zoneId: transfer.sourceZoneId,
        productId: transfer.productId,
        purpose: transfer.sourcePurpose,
      },
    },
    data: {
      reservedQty: { decrement: transfer.quantity },
    },
  });

  if (transfer.serialNumbers.length > 0) {
    await tx.inventorySerialItem.updateMany({
      where: {
        productId: transfer.productId,
        serialNumber: { in: transfer.serialNumbers },
        status: "IN_TRANSIT",
      },
      data: {
        status: "IN_STOCK",
        updatedById: actorId,
      },
    });
  }
}

// POST /api/inventory/transfers/:id/reject
export async function rejectTransferRequest(req, res) {
  try {
    const { id } = req.params;
    const rejectReason = clean(req.body?.rejectReason);

    const transfer = await prisma.stockTransferRequest.findUnique({
      where: { id },
    });
    if (!transfer) {
      return res.status(404).json({ code: "TRANSFER_NOT_FOUND" });
    }
    if (!["PENDING_APPROVAL", "APPROVED"].includes(transfer.status)) {
      return res.status(400).json({ code: "INVALID_TRANSFER_STATUS" });
    }

    const [canSource, canTarget] = await Promise.all([
      isBranchManagerOrAdmin(req.user, transfer.sourceBranchId),
      isBranchManagerOrAdmin(req.user, transfer.targetBranchId),
    ]);
    if (!canSource && !canTarget) {
      return res.status(403).json({ code: "MANAGER_APPROVAL_REQUIRED" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await releaseApprovedReservation(tx, transfer, req.user.id);
      return tx.stockTransferRequest.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectReason,
        },
        select: TRANSFER_SELECT,
      });
    });

    res.json({ transfer: updated });
  } catch (err) {
    console.error("rejectTransferRequest error", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/transfers/:id/cancel
export async function cancelTransferRequest(req, res) {
  try {
    const { id } = req.params;

    const transfer = await prisma.stockTransferRequest.findUnique({
      where: { id },
    });
    if (!transfer) {
      return res.status(404).json({ code: "TRANSFER_NOT_FOUND" });
    }
    if (!["PENDING_APPROVAL", "APPROVED"].includes(transfer.status)) {
      return res.status(400).json({ code: "INVALID_TRANSFER_STATUS" });
    }

    const isTargetManager = await isBranchManagerOrAdmin(
      req.user,
      transfer.targetBranchId,
    );
    const isRequester = transfer.requestedById === req.user.id;

    if (!isRequester && !isTargetManager) {
      return res.status(403).json({ code: "FORBIDDEN" });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await releaseApprovedReservation(tx, transfer, req.user.id);
      return tx.stockTransferRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
        select: TRANSFER_SELECT,
      });
    });

    res.json({ transfer: updated });
  } catch (err) {
    console.error("cancelTransferRequest error", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}
