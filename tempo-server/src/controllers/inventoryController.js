import prisma from "../lib/prisma.js";
import {
  createReceiveLot,
  transferLotsFifo,
  assignSerialsToOldestLots,
  deductLotsFifo,
} from "../lib/fifoLots.js";

const STOCK_PURPOSE = ["FOR_SALE", "EQUIPMENT"];
const SERIAL_STATUSES = ["IN_STOCK", "IN_TRANSIT", "SOLD", "WRITTEN_OFF"];
const SERIAL_REGEX = /^[A-Za-z0-9._/-]{2,60}$/;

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

function serializeDecimal(val) {
  return val !== null && val !== undefined ? Number(val) : null;
}

// Verify branch exists & user is allowed to write to this branch
// ADMIN can write to any active branch; MANAGER/STAFF must be assigned to the branch
async function verifyBranchWriteAccess(user, branchId) {
  if (!branchId) {
    return { error: { status: 400, code: "MISSING_BRANCH" } };
  }

  const branch = await prisma.branch.findUnique({
    where: { id: branchId },
    select: {
      id: true,
      code: true,
      nameTh: true,
      nameEn: true,
      isActive: true,
    },
  });

  if (!branch || !branch.isActive) {
    return { error: { status: 403, code: "BRANCH_FORBIDDEN" } };
  }

  if (user.role === "ADMIN") {
    return { branch };
  }

  const access = await prisma.userBranch.findUnique({
    where: {
      userId_branchId: {
        userId: user.id,
        branchId,
      },
    },
  });

  if (!access) {
    return { error: { status: 403, code: "BRANCH_FORBIDDEN" } };
  }

  return { branch };
}

// GET /api/inventory/options?branchId=...
// Returns all active branches, zones for the selected branch, and active products
export async function getInventoryOptions(req, res) {
  try {
    const branchId =
      clean(req.query.branchId) || clean(req.headers["x-branch-id"]);

    const [branches, zones, rawProducts] = await Promise.all([
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          nameTh: true,
          nameEn: true,
        },
      }),
      branchId
        ? prisma.zone.findMany({
            where: { branchId, isActive: true },
            orderBy: { code: "asc" },
            select: {
              id: true,
              branchId: true,
              parentId: true,
              code: true,
              nameTh: true,
              nameEn: true,
              type: true,
              isGroup: true,
              maxCapacity: true,
              _count: { select: { subZones: true } },
            },
          })
        : Promise.resolve([]),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: [
          { isHighlighted: "desc" },
          { sortOrder: "asc" },
          { code: "asc" },
        ],
        select: {
          id: true,
          code: true,
          barcode: true,
          parentId: true,
          category: true,
          isGroup: true,
          serialTracking: true,
          brand: true,
          nameTh: true,
          nameEn: true,
          unitTh: true,
          unitEn: true,
          costPrice: true,
          sellingPrice: true,
          isVat: true,
          isHighlighted: true,
          sortOrder: true,
          _count: { select: { subProducts: true } },
        },
      }),
    ]);

    const products = rawProducts.map((p) => ({
      ...p,
      costPrice: serializeDecimal(p.costPrice),
      sellingPrice: serializeDecimal(p.sellingPrice),
    }));

    res.json({
      branches,
      zones,
      products,
      purposes: STOCK_PURPOSE,
    });
  } catch (err) {
    console.error("getInventoryOptions error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// GET /api/inventory/stocks?branchId=&zoneId=&category=&purpose=&search=&lowStockOnly=
// Staff can view stock in their own branch OR any other branch
export async function listInventoryStocks(req, res) {
  try {
    const { branchId, zoneId, category, purpose, search } = req.query;

    const where = {
      quantity: { gt: 0 },
    };

    if (branchId) where.branchId = branchId;
    if (zoneId) where.zoneId = zoneId;
    if (purpose && STOCK_PURPOSE.includes(purpose)) where.purpose = purpose;

    const productWhere = {};
    if (category) productWhere.category = category;

    const q = clean(search);
    if (q) {
      productWhere.OR = [
        { code: { contains: q, mode: "insensitive" } },
        { barcode: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { nameTh: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
      ];
    }

    if (Object.keys(productWhere).length > 0) {
      where.product = productWhere;
    }

    const rawStocks = await prisma.inventoryStock.findMany({
      where,
      orderBy: [
        { branch: { code: "asc" } },
        { zone: { code: "asc" } },
        { product: { code: "asc" } },
      ],
      select: {
        id: true,
        branchId: true,
        zoneId: true,
        productId: true,
        purpose: true,
        quantity: true,
        reservedQty: true,
        updatedAt: true,
        branch: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        zone: {
          select: {
            id: true,
            code: true,
            nameTh: true,
            nameEn: true,
            type: true,
            parent: {
              select: { id: true, code: true, nameTh: true, nameEn: true },
            },
          },
        },
        product: {
          select: {
            id: true,
            code: true,
            barcode: true,
            category: true,
            serialTracking: true,
            brand: true,
            nameTh: true,
            nameEn: true,
            unitTh: true,
            unitEn: true,
            costPrice: true,
            sellingPrice: true,
            isVat: true,
            minStockQty: true,
          },
        },
        lots: {
          where: { quantity: { gt: 0 } },
          orderBy: [{ receivedAt: "asc" }, { createdAt: "asc" }],
          select: {
            id: true,
            lotCode: true,
            unitCost: true,
            initialQty: true,
            quantity: true,
            receivedAt: true,
          },
        },
      },
    });

    // Calculate total FOR_SALE available qty per (branchId, productId) across ALL zones
    const branchTotals = await prisma.inventoryStock.groupBy({
      by: ["branchId", "productId"],
      where: {
        purpose: "FOR_SALE",
        quantity: { gt: 0 },
        ...(branchId ? { branchId } : {}),
      },
      _sum: { quantity: true, reservedQty: true },
    });

    const branchForSaleMap = new Map();
    for (const row of branchTotals) {
      const avail = Math.max(
        0,
        (row._sum.quantity ?? 0) - (row._sum.reservedQty ?? 0),
      );
      branchForSaleMap.set(`${row.branchId}:${row.productId}`, avail);
    }

    // Load per-branch minStockQty overrides (if any)
    const branchSettings = await prisma.branchProductSetting.findMany({
      where: branchId ? { branchId } : {},
      select: { branchId: true, productId: true, minStockQty: true },
    });

    const branchMinMap = new Map(
      branchSettings.map((bs) => [
        `${bs.branchId}:${bs.productId}`,
        bs.minStockQty,
      ]),
    );

    let stocks = rawStocks.map((s) => {
      const lots = (s.lots ?? []).map((l) => ({
        ...l,
        unitCost: Number(l.unitCost),
      }));
      const totalCost =
        Math.round(
          lots.reduce((sum, l) => sum + l.quantity * l.unitCost, 0) * 100,
        ) / 100;
      const avgUnitCost =
        s.quantity > 0
          ? Math.round((totalCost / s.quantity) * 100) / 100
          : null;

      const key = `${s.branchId}:${s.productId}`;
      const branchAvailableQty = branchForSaleMap.get(key) ?? 0;
      const hasBranchMinOverride = branchMinMap.has(key);
      const branchMinStockQty = hasBranchMinOverride
        ? branchMinMap.get(key)
        : null;
      const effectiveMinStockQty = hasBranchMinOverride
        ? branchMinStockQty
        : s.product.minStockQty;

      const isLowStock = Boolean(
        s.purpose === "FOR_SALE" &&
        effectiveMinStockQty !== null &&
        effectiveMinStockQty !== undefined &&
        effectiveMinStockQty > 0 &&
        branchAvailableQty <= effectiveMinStockQty,
      );

      return {
        ...s,
        availableQty: Math.max(0, s.quantity - s.reservedQty),
        branchAvailableQty,
        branchMinStockQty,
        hasBranchMinOverride,
        effectiveMinStockQty,
        isLowStock,
        lots,
        totalCost,
        avgUnitCost,
        product: {
          ...s.product,
          costPrice: serializeDecimal(s.product.costPrice),
          sellingPrice: serializeDecimal(s.product.sellingPrice),
        },
      };
    });

    if (req.query.lowStockOnly === "true") {
      stocks = stocks.filter((s) => s.isLowStock);
    }

    // Flag active products with effectiveMinStockQty > 0 that hit 0 FOR_SALE stock in this branch
    let outOfStockProducts = [];
    if (branchId && purpose !== "EQUIPMENT") {
      const trackedProducts = await prisma.product.findMany({
        where: {
          isActive: true,
          isGroup: false,
          ...(category ? { category } : {}),
          OR: [
            { minStockQty: { gt: 0 } },
            {
              branchSettings: {
                some: { branchId, minStockQty: { gt: 0 } },
              },
            },
          ],
        },
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          brand: true,
          nameTh: true,
          nameEn: true,
          unitTh: true,
          unitEn: true,
          minStockQty: true,
        },
      });

      outOfStockProducts = trackedProducts
        .map((p) => {
          const key = `${branchId}:${p.id}`;
          const hasBranchMinOverride = branchMinMap.has(key);
          const effectiveMinStockQty = hasBranchMinOverride
            ? branchMinMap.get(key)
            : p.minStockQty;
          return {
            ...p,
            effectiveMinStockQty,
            hasBranchMinOverride,
          };
        })
        .filter(
          (p) =>
            p.effectiveMinStockQty !== null &&
            p.effectiveMinStockQty > 0 &&
            (branchForSaleMap.get(`${branchId}:${p.id}`) ?? 0) === 0,
        );
    }

    res.json({ stocks, outOfStockProducts });
  } catch (err) {
    console.error("listInventoryStock error :", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// GET /api/inventory/serials?branchId=&zoneId=&productId=&purpose=&status=&search=&limit=
export async function listSerialItems(req, res) {
  try {
    const {
      branchId,
      zoneId,
      productId,
      purpose,
      status = "IN_STOCK",
    } = req.query;
    const q = clean(req.query.search);
    const limit = Math.min(Number(req.query.limit) || 100, 200);

    const andConditions = [];
    if (branchId) andConditions.push({ branchId });
    if (zoneId) andConditions.push({ zoneId });
    if (productId) andConditions.push({ productId });
    if (purpose && STOCK_PURPOSE.includes(purpose)) {
      andConditions.push({ purpose });
    }
    if (status && status !== "ALL" && SERIAL_STATUSES.includes(status)) {
      andConditions.push({ status });
    }

    if (q) {
      andConditions.push({
        OR: [
          { serialNumber: { contains: q, mode: "insensitive" } },
          { note: { contains: q, mode: "insensitive" } },
          {
            lot: {
              lotCode: { contains: q, mode: "insensitive" },
            },
          },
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

    const rawSerials = await prisma.inventorySerialItem.findMany({
      where,
      take: limit,
      orderBy: [{ updatedAt: "desc" }, { serialNumber: "asc" }],
      select: {
        id: true,
        productId: true,
        serialNumber: true,
        status: true,
        purpose: true,
        branchId: true,
        zoneId: true,
        lotId: true,
        unitCost: true,
        soldAt: true,
        warrantyExpAt: true,
        note: true,
        createdAt: true,
        updatedAt: true,
        product: {
          select: {
            id: true,
            code: true,
            nameTh: true,
            nameEn: true,
            brand: true,
          },
        },
        branch: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        zone: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        lot: {
          select: { id: true, lotCode: true, receivedAt: true },
        },
      },
    });

    const serialItems = rawSerials.map((item) => ({
      ...item,
      unitCost: serializeDecimal(item.unitCost),
    }));

    res.json({ serialItems });
  } catch (err) {
    console.error("listSerialItems error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// GET /api/inventory/movements?branchId=&productId=&type=&limit=50
export async function listInventoryMovements(req, res) {
  try {
    const { branchId, productId, type } = req.query;
    const q = clean(req.query.search);
    const limit = Math.min(Number(req.query.limit) || 50, 200);

    const andConditions = [];
    if (branchId) {
      andConditions.push({
        OR: [
          { type: "TRANSFER_OUT", fromBranchId: branchId },
          { type: "TRANSFER_IN", toBranchId: branchId },
          {
            type: { notIn: ["TRANSFER_OUT", "TRANSFER_IN"] },
            OR: [{ fromBranchId: branchId }, { toBranchId: branchId }],
          },
        ],
      });
    }
    if (productId) andConditions.push({ productId });
    if (type) andConditions.push({ type });

    if (q) {
      andConditions.push({
        OR: [
          { referenceCode: { contains: q, mode: "insensitive" } },
          { note: { contains: q, mode: "insensitive" } },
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

    const rawMovements = await prisma.inventoryMovement.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        productId: true,
        quantity: true,
        serialNumbers: true,
        fromBranchId: true,
        fromZoneId: true,
        fromPurpose: true,
        toBranchId: true,
        toZoneId: true,
        toPurpose: true,
        unitCost: true,
        referenceCode: true,
        note: true,
        createdById: true,
        createdAt: true,
        product: {
          select: {
            id: true,
            code: true,
            nameTh: true,
            nameEn: true,
            unitTh: true,
            unitEn: true,
          },
        },
        fromBranch: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        fromZone: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        toBranch: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        toZone: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
      },
    });

    const movements = rawMovements.map((m) => ({
      ...m,
      unitCost: serializeDecimal(m.unitCost),
    }));

    res.json({ movements });
  } catch (err) {
    console.error("listInventoryMovements error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/receive
// Receive stock into a specify Leaf Zone + Purpose (FOR_SALE or EQUIPMENT)
export async function receiveStock(req, res) {
  try {
    const body = req.body ?? {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);
    const zoneId = clean(body.zoneId);
    const productId = clean(body.productId);
    const purpose = clean(body.purpose) || "FOR_SALE";
    const referenceCode = clean(body.referenceCode);
    const note = clean(body.note);

    // 1. Check user permission on this branch
    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    if (!zoneId || !productId || !STOCK_PURPOSE.includes(purpose)) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    // 2. Verify Zone is an active leaf Zone in this branch
    const zone = await prisma.zone.findUnique({
      where: { id: zoneId },
      select: {
        id: true,
        branchId: true,
        isGroup: true,
        isActive: true,
        _count: { select: { subZones: true } },
      },
    });

    if (!zone || !zone.isActive || zone.branchId !== branchId) {
      return res.status(400).json({ code: "ZONE_NOT_FOUND" });
    }
    if (zone.isGroup || zone._count.subZones > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_ZONE" });
    }

    // 3. Verify Product is an active Leaf Product
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        code: true,
        isGroup: true,
        isActive: true,
        serialTracking: true,
        costPrice: true,
        _count: { select: { subProducts: true } },
      },
    });

    if (!product || !product.isActive) {
      return res.status(400).json({ code: "PRODUCT_NOT_FOUND" });
    }
    if (product.isGroup || product._count.subProducts > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_PRODUCT" });
    }

    // 4. Validate Quantity & Serial Numbers based on product.serialTracking
    const { list: serialNumbers, hasDuplicates } = cleanSerialList(
      body.serialNumbers,
    );
    if (hasDuplicates) {
      return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
    }

    for (const sn of serialNumbers) {
      if (!SERIAL_REGEX.test(sn)) {
        return res
          .status(400)
          .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
      }
    }

    let quantity = Number(body.quantity);

    if (product.serialTracking === "ALWAYS") {
      if (serialNumbers.length === 0) {
        return res.status(400).json({ code: "SERIAL_NUMBERS_REQUIRED" });
      }
      quantity = serialNumbers.length;
    } else if (product.serialTracking === "NONE") {
      if (serialNumbers.length > 0) {
        return res.status(400).json({ code: "SERIAL_NOT_ALLOWED_FOR_PRODUCT" });
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    } else {
      // AT_SALE: can receive bulk quantity OR with serial numbers
      if (serialNumbers.length > 0) {
        quantity = serialNumbers.length;
      } else if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    }

    // OPtional unitCost (defaults to product.costPrice if not provided)
    let unitCost =
      product.costPrice !== null ? Number(product.costPrice) : null;
    if (
      body.unitCost !== undefined &&
      body.unitCost !== null &&
      body.unitCost !== ""
    ) {
      const parsedCost = Number(body.unitCost);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        return res.status(400).json({ code: "INVALID_UNIT_COST" });
      }
      unitCost = Math.round(parsedCost * 100) / 100;
    }

    // Check if any serial number already exists for this product
    if (serialNumbers.length > 0) {
      const existingSerials = await prisma.inventorySerialItem.findMany({
        where: {
          productId,
          serialNumber: { in: serialNumbers },
        },
        select: { serialNumber: true },
      });

      if (existingSerials.length > 0) {
        return res.status(409).json({
          code: "SERIAL_NUMBER_ALREADY_EXISTS",
          serialNumbers: existingSerials.map((s) => s.serialNumber),
        });
      }
    }

    // 6. Execute Receive inside a transaction (creates a new FIFO InventoryLot)
    const resolvedCost = unitCost ?? 0;

    const result = await prisma.$transaction(async (tx) => {
      const stock = await tx.inventoryStock.upsert({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId,
            zoneId,
            productId,
            purpose,
          },
        },
        create: {
          branchId,
          zoneId,
          productId,
          purpose,
          quantity,
        },
        update: {
          quantity: { increment: quantity },
        },
      });

      const lot = await createReceiveLot(tx, {
        stockId: stock.id,
        branchId,
        zoneId,
        productId,
        purpose,
        lotCode: referenceCode,
        unitCost: resolvedCost,
        quantity,
      });

      if (serialNumbers.length > 0) {
        await tx.inventorySerialItem.createMany({
          data: serialNumbers.map((sn) => ({
            productId,
            serialNumber: sn,
            status: "IN_STOCK",
            purpose,
            branchId,
            zoneId,
            lotId: lot.id,
            unitCost: resolvedCost,
            note,
            createdById: req.user.id,
            updatedById: req.user.id,
          })),
        });
      }

      const movement = await tx.inventoryMovement.create({
        data: {
          type: "RECEIVE",
          productId,
          quantity,
          serialNumbers,
          toBranchId: branchId,
          toZoneId: zoneId,
          toPurpose: purpose,
          unitCost: resolvedCost,
          referenceCode,
          note,
          createdById: req.user.id,
        },
      });

      return { stock, lot, movement };
    });

    res.status(201).json(result);
  } catch (err) {
    console.error("receiveStock error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/move
// Move stock within the SAME branch (zone A -> zone B and/or FOR_SALE <-> EQUIPMENT)
export async function moveStockInBranch(req, res) {
  try {
    const body = req.body ?? {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);
    const productId = clean(body.productId);
    const fromZoneId = clean(body.fromZoneId);
    const fromPurpose = clean(body.fromPurpose);
    const toZoneId = clean(body.toZoneId);
    const toPurpose = clean(body.toPurpose);
    const note = clean(body.note);

    // 1. Check user permissionon this branch
    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    if (
      !productId ||
      !fromZoneId ||
      !toZoneId ||
      !STOCK_PURPOSE.includes(fromPurpose) ||
      !STOCK_PURPOSE.includes(toPurpose)
    ) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    if (fromZoneId === toZoneId && fromPurpose === toPurpose) {
      return res.status(400).json({ code: "SAME_SOURCE_AND_DESTINATION" });
    }

    // 2. Verify destination zone is an active Leaf zone in the same branch
    const toZone = await prisma.zone.findUnique({
      where: { id: toZoneId },
      select: {
        id: true,
        branchId: true,
        isGroup: true,
        isActive: true,
        _count: { select: { subZones: true } },
      },
    });

    if (!toZone || !toZone.isActive || toZone.branchId !== branchId) {
      return res.status(400).json({ code: "ZONE_NOT_FOUND" });
    }
    if (toZone.isGroup || toZone._count.subZones > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_ZONE" });
    }

    // 3. Check source stock availability
    const sourceStock = await prisma.inventoryStock.findUnique({
      where: {
        branchId_zoneId_productId_purpose: {
          branchId,
          zoneId: fromZoneId,
          productId,
          purpose: fromPurpose,
        },
      },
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

    if (!sourceStock) {
      return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
    }

    const availableQty = sourceStock.quantity - sourceStock.reservedQty;
    const { list: serialNumbers, hasDuplicates } = cleanSerialList(
      body.serialNumbers,
    );
    if (hasDuplicates) {
      return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
    }

    for (const sn of serialNumbers) {
      if (!SERIAL_REGEX.test(sn)) {
        return res
          .status(400)
          .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
      }
    }

    const tracking = sourceStock.product.serialTracking;
    let quantity = Number(body.quantity);

    // 4. Validate serial rules:
    if (
      tracking === "ALWAYS" ||
      (tracking === "AT_SALE" && toPurpose === "EQUIPMENT")
    ) {
      if (serialNumbers.length === 0) {
        return res.status(400).json({ code: "SERIAL_NUMBERS_REQUIRED" });
      }
      quantity = serialNumbers.length;
    } else if (tracking === "NONE") {
      if (serialNumbers.length > 0) {
        return res.status(400).json({ code: "SERIAL_NOT_ALLOWED_FOR_PRODUCT" });
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    } else {
      // AT_SALE moving to FOR_SALE: optional serials or bulk quantity
      if (serialNumbers.length > 0) {
        quantity = serialNumbers.length;
      } else if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    }

    if (quantity > availableQty) {
      return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
    }

    // 5. Verify serial items if serialNumbers were provided
    let existingSerialsToMove = [];
    let newSerialsToRegister = [];

    if (serialNumbers.length > 0) {
      const foundSerials = await prisma.inventorySerialItem.findMany({
        where: {
          productId,
          serialNumber: { in: serialNumbers },
        },
      });

      const foundMap = new Map(foundSerials.map((s) => [s.serialNumber, s]));

      for (const sn of serialNumbers) {
        const item = foundMap.get(sn);
        if (item) {
          if (
            item.status !== "IN_STOCK" ||
            item.branchId !== branchId ||
            item.zoneId !== fromZoneId ||
            item.purpose !== fromPurpose
          ) {
            return res.status(400).json({
              code: "SERIAL_NOT_IN_SOURCE_ZONE",
              serialNumber: sn,
            });
          }
          existingSerialsToMove.push(sn);
        } else {
          if (tracking !== "AT_SALE") {
            return res.status(400).json({
              code: "SERIAL_NOT_FOUND",
              serialNumber: sn,
            });
          }
          newSerialsToRegister.push(sn);
        }
      }
    }

    // 6. Execute move inside transaction
    const result = await prisma.$transaction(async (tx) => {
      const updatedSource = await tx.inventoryStock.update({
        where: { id: sourceStock.id },
        data: {
          quantity: { decrement: quantity },
        },
      });

      const updatedTarget = await tx.inventoryStock.upsert({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId,
            zoneId: toZoneId,
            productId,
            purpose: toPurpose,
          },
        },
        create: {
          branchId,
          zoneId: toZoneId,
          productId,
          purpose: toPurpose,
          quantity,
        },
        update: {
          quantity: { increment: quantity },
        },
      });

      if (existingSerialsToMove.length > 0) {
        await tx.inventorySerialItem.updateMany({
          where: {
            productId,
            serialNumber: { in: existingSerialsToMove },
          },
          data: {
            zoneId: toZoneId,
            purpose: toPurpose,
            updatedById: req.user.id,
          },
        });
      }

      if (newSerialsToRegister.length > 0) {
        await tx.inventorySerialItem.createMany({
          data: newSerialsToRegister.map((sn) => ({
            productId,
            serialNumber: sn,
            status: "IN_STOCK",
            purpose: toPurpose,
            branchId,
            zoneId: toZoneId,
            unitCost: sourceStock.product.costPrice,
            note,
            createdById: req.user.id,
            updatedById: req.user.id,
          })),
        });
      }

      const { weightedUnitCost } = await transferLotsFifo(tx, {
        sourceStockId: sourceStock.id,
        targetStockId: updatedTarget.id,
        targetBranchId: branchId,
        targetZoneId: toZoneId,
        productId,
        targetPurpose: toPurpose,
        quantity,
        serialNumbers,
      });

      const movement = await tx.inventoryMovement.create({
        data: {
          type: "INTERNAL_MOVE",
          productId,
          quantity,
          serialNumbers,
          fromBranchId: branchId,
          fromZoneId,
          fromPurpose,
          toBranchId: branchId,
          toZoneId,
          toPurpose,
          unitCost: weightedUnitCost,
          note,
          createdById: req.user.id,
        },
      });

      return { updatedSource, updatedTarget, movement };
    });

    res.json(result);
  } catch (err) {
    console.error("moveStockInBranch error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/serials/register
// Register serial numbers for existing bulk (AT_SALE) stock without moving zones
export async function registerSerialNumbers(req, res) {
  try {
    const body = req.body ?? {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);
    const zoneId = clean(body.zoneId);
    const productId = clean(body.productId);
    const purpose = clean(body.purpose);
    const note = clean(body.note);

    // 1. Check user permission on this branch
    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    if (!zoneId || !productId || !STOCK_PURPOSE.includes(purpose)) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    // 2. Validate serial numbers list
    const { list: serialNumbers, hasDuplicates } = cleanSerialList(
      body.serialNumbers,
    );
    if (serialNumbers.length === 0) {
      return res.status(400).json({ code: "SERIAL_NUMBERS_REQUIRED" });
    }
    if (hasDuplicates) {
      return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
    }
    for (const sn of serialNumbers) {
      if (!SERIAL_REGEX.test(sn)) {
        return res
          .status(400)
          .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
      }
    }

    // 3. Check stock row and product serial tracking mode
    const stock = await prisma.inventoryStock.findUnique({
      where: {
        branchId_zoneId_productId_purpose: {
          branchId,
          zoneId,
          productId,
          purpose,
        },
      },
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

    if (!stock || stock.quantity <= 0) {
      return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
    }
    if (stock.product.serialTracking === "NONE") {
      return res.status(400).json({ code: "SERIAL_NOT_ALLOWED_FOR_PRODUCT" });
    }

    // 4. Count how many unit in this zone/purpose are still unregistered bulk stock
    const registeredCount = await prisma.inventorySerialItem.count({
      where: {
        branchId,
        zoneId,
        productId,
        purpose,
        status: "IN_STOCK",
      },
    });

    const unregisteredQty = stock.quantity - registeredCount;
    if (serialNumbers.length > unregisteredQty) {
      return res.status(400).json({
        code: "EXCEEDS_UNREGISTERED_QUANTITY",
        unregisteredQty: Math.max(0, unregisteredQty),
      });
    }

    // 5. Ensure none of these serial numbers already exist anywhere for this product
    const existingSerials = await prisma.inventorySerialItem.findMany({
      where: {
        productId,
        serialNumber: { in: serialNumbers },
      },
      select: { serialNumber: true },
    });

    if (existingSerials.length > 0) {
      return res.status(409).json({
        code: "SERIAL_NUMBER_ALREADY_EXISTS",
        serialNumbers: existingSerials.map((s) => s.serialNumber),
      });
    }

    // 6. Create the serial records and link each to the oldest available lot
    await prisma.$transaction(async (tx) => {
      const assignments = await assignSerialsToOldestLots(
        tx,
        stock.id,
        serialNumbers,
      );

      await tx.inventorySerialItem.createMany({
        data: assignments.map((a) => ({
          productId,
          serialNumber: a.serialNumber,
          status: "IN_STOCK",
          purpose,
          branchId,
          zoneId,
          lotId: a.lotId,
          unitCost: a.unitCost ?? stock.product.costPrice,
          note,
          createdById: req.user.id,
          updatedById: req.user.id,
        })),
      });
    });

    res.status(201).json({
      registeredCount: serialNumbers.length,
      serialNumbers,
    });
  } catch (err) {
    console.error("registerSerialNumbers error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/inventory/adjust
// ADMIN ONLY: Manual stock adjustment (DECREASE / Write-Off or INCREASE / Found Stock)
export async function adjustStock(req, res) {
  try {
    // 1. Strict ADMIN-only permission check
    if (req.user.role !== "ADMIN") {
      return res.status(403).json({ code: "FORBIDDEN" });
    }

    const body = req.body ?? {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);
    const zoneId = clean(body.zoneId);
    const productId = clean(body.productId);
    const purpose = clean(body.purpose);
    const direction = clean(body.direction); // "DECEASE" | "INCREASE"
    const note = clean(body.note);

    if (
      !branchId ||
      !zoneId ||
      !productId ||
      !STOCK_PURPOSE.includes(purpose) ||
      !["DECREASE", "INCREASE"].includes(direction)
    ) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    // Mandatory audit reason for every manual adjustment
    if (!note) {
      return res.status(400).json({ code: "ADJUSTMENT_NOTE_REQUIRED" });
    }

    // 2. Verify branch, zone, and product
    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    const [zone, product] = await Promise.all([
      prisma.zone.findUnique({
        where: { id: zoneId },
        select: {
          id: true,
          branchId: true,
          isGroup: true,
          isActive: true,
          _count: { select: { subZones: true } },
        },
      }),
      prisma.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          isGroup: true,
          isActive: true,
          serialTracking: true,
          costPrice: true,
          _count: { select: { subProducts: true } },
        },
      }),
    ]);

    if (!zone || !zone.isActive || zone.branchId !== branchId) {
      return res.status(400).json({ code: "ZONE_NOT_FOUND" });
    }
    if (zone.isGroup || zone._count.subZones > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_ZONE" });
    }
    if (!product || !product.isActive) {
      return res.status(400).json({ code: "PRODUCT_NOT_FOUND" });
    }
    if (product.isGroup || product._count.subProducts > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_PRODUCT" });
    }

    // 3. Validate serial numbers & quantity
    const { list: serialNumbers, hasDuplicates } = cleanSerialList(
      body.serialNumbers,
    );
    if (hasDuplicates) {
      return res.status(400).json({ code: "DUPLICATE_SERIAL_NUMBERS" });
    }
    for (const sn of serialNumbers) {
      if (!SERIAL_REGEX.test(sn)) {
        return res
          .status(400)
          .json({ code: "INVALID_SERIAL_NUMBER", serialNumber: sn });
      }
    }

    const tracking = product.serialTracking;
    let quantity = Number(body.quantity);

    if (tracking === "ALWAYS") {
      if (serialNumbers.length === 0) {
        return res.status(400).json({ code: "SERIAL_NUMBERS_REQUIRED" });
      }
      quantity = serialNumbers.length;
    } else if (tracking === "NONE") {
      if (serialNumbers.length > 0) {
        return res.status(400).json({ code: "SERIAL_NOT_ALLOWED_FOR_PRODUCT" });
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    } else {
      // AT_SALE: serials optional, or bulk quantity
      if (serialNumbers.length > 0) {
        quantity = serialNumbers.length;
      } else if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }
    }

    // =========================================================================
    // CASE A: DECREASE (Write-Off / Damaged / Lost / Count down)
    // =========================================================================
    if (direction === "DECREASE") {
      const stock = await prisma.inventoryStock.findUnique({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId,
            zoneId,
            productId,
            purpose,
          },
        },
      });

      const availableQty = stock ? stock.quantity - stock.reservedQty : 0;
      if (!stock || quantity > availableQty) {
        return res.status(400).json({ code: "INSUFFICIENT_STOCK" });
      }

      if (serialNumbers.length > 0) {
        const foundSerials = await prisma.inventorySerialItem.findMany({
          where: {
            productId,
            serialNumber: { in: serialNumbers },
          },
        });
        const foundMap = new Map(foundSerials.map((s) => [s.serialNumber, s]));

        for (const sn of serialNumbers) {
          const item = foundMap.get(sn);
          if (
            !item ||
            item.status !== "IN_STOCK" ||
            item.branchId !== branchId ||
            item.zoneId !== zoneId ||
            item.purpose !== purpose
          ) {
            return res.status(400).json({
              code: "SERIAL_NOT_IN_SOURCE_ZONE",
              serialNumber: sn,
            });
          }
        }
      } else if (tracking === "AT_SALE") {
        // Prevent bulk Write-off from exceeding unregistered bulk units
        const registeredCount = await prisma.inventorySerialItem.count({
          where: {
            branchId,
            zoneId,
            productId,
            purpose,
            status: "IN_STOCK",
          },
        });
        const unregisteredQty = Math.max(0, stock.quantity - registeredCount);
        if (quantity > unregisteredQty) {
          return res.status(400).json({ code: "SERIAL_NUMBERS_REQUIRED" });
        }
      }

      const result = await prisma.$transaction(async (tx) => {
        const updatedStock = await tx.inventoryStock.update({
          where: { id: stock.id },
          data: { quantity: { decrement: quantity } },
        });

        if (serialNumbers.length > 0) {
          await tx.inventorySerialItem.updateMany({
            where: {
              productId,
              serialNumber: { in: serialNumbers },
            },
            data: {
              status: "WRITTEN_OFF",
              note,
              updatedById: req.user.id,
            },
          });
        }

        const { weightedUnitCost } = await deductLotsFifo(tx, {
          sourceStockId: stock.id,
          productId,
          quantity,
          serialNumbers,
        });

        const movement = await tx.inventoryMovement.create({
          data: {
            type: "ADJUSTMENT",
            productId,
            quantity,
            serialNumbers,
            fromBranchId: branchId,
            fromZoneId: zoneId,
            fromPurpose: purpose,
            unitCost: weightedUnitCost ?? product.costPrice,
            note,
            createdById: req.user.id,
          },
        });

        return { stock: updatedStock, movement };
      });

      return res.json(result);
    }

    // =========================================================================
    // CASE B: INCREASE (Found Stock / Count Up)
    // =========================================================================
    let unitCost = product.costPrice !== null ? Number(product.costPrice) : 0;
    if (
      body.unitCost !== undefined &&
      body.unitCost !== null &&
      body.unitCost !== ""
    ) {
      const parsedCost = Number(body.unitCost);
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        return res.status(400).json({ code: "INVALID_UNIT_COST" });
      }
      unitCost = Math.round(parsedCost * 100) / 100;
    }

    // Check existing serial:
    // - IN_STOCK / IN_TRANSIT / SOLD -> still BLOCK (409)
    // - WRITTEN_OFF -> allow Admin to RESTORE back to IN_STOCK
    let serialsToRestore = [];
    let serialsToCreate = [...serialNumbers];

    if (serialNumbers.length > 0) {
      const existingSerials = await prisma.inventorySerialItem.findMany({
        where: {
          productId,
          serialNumber: { in: serialNumbers },
        },
        select: { serialNumber: true, status: true },
      });

      const blockedSerials = existingSerials.filter(
        (s) => s.status !== "WRITTEN_OFF",
      );
      if (blockedSerials.length > 0) {
        return res.status(409).json({
          code: "SERIAL_NUMBER_ALREADY_EXISTS",
          serialNumbers: blockedSerials.map((s) => s.serialNumber),
        });
      }

      const restoreSet = new Set(existingSerials.map((s) => s.serialNumber));
      serialsToRestore = serialNumbers.filter((sn) => restoreSet.has(sn));
      serialsToCreate = serialNumbers.filter((sn) => !restoreSet.has(sn));
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedStock = await tx.inventoryStock.upsert({
        where: {
          branchId_zoneId_productId_purpose: {
            branchId,
            zoneId,
            productId,
            purpose,
          },
        },
        create: {
          branchId,
          zoneId,
          productId,
          purpose,
          quantity,
        },
        update: {
          quantity: { increment: quantity },
        },
      });

      const lot = await createReceiveLot(tx, {
        stockId: updatedStock.id,
        branchId,
        zoneId,
        productId,
        purpose,
        lotCode: "ADJ-IN",
        unitCost,
        quantity,
      });

      if (serialsToRestore.length > 0) {
        await tx.inventorySerialItem.updateMany({
          where: {
            productId,
            serialNumber: { in: serialsToRestore },
          },
          data: {
            status: "IN_STOCK",
            purpose,
            branchId,
            zoneId,
            lotId: lot.id,
            unitCost,
            note,
            updatedById: req.user.id,
          },
        });
      }
      if (serialsToCreate.length > 0) {
        await tx.inventorySerialItem.createMany({
          data: serialsToCreate.map((sn) => ({
            productId,
            serialNumber: sn,
            status: "IN_STOCK",
            purpose,
            branchId,
            zoneId,
            lotId: lot.id,
            unitCost,
            note,
            createdById: req.user.id,
            updatedById: req.user.id,
          })),
        });
      }

      const movement = await tx.inventoryMovement.create({
        data: {
          type: "ADJUSTMENT",
          productId,
          quantity,
          serialNumbers,
          toBranchId: branchId,
          toZoneId: zoneId,
          toPurpose: purpose,
          unitCost,
          referenceCode: "ADJ-IN",
          note,
          createdById: req.user.id,
        },
      });

      return { stock: updatedStock, lot, movement };
    });

    return res.status(201).json(result);
  } catch (err) {
    console.error("adjustStock error :", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// PUT /api/inventory/branch-min-stock
// ADMIN or Branch MANAGER: Set or clear a branch-specific minStockQty override
export async function setBranchMinStock(req, res) {
  try {
    if (!["ADMIN", "MANAGER"].includes(req.user.role)) {
      return res.status(403).json({ code: "FORBIDDEN" });
    }

    const body = req.body ?? {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);
    const productId = clean(body.productId);

    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    if (!productId) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        isGroup: true,
        isActive: true,
        minStockQty: true,
        _count: { select: { subProducts: true } },
      },
    });

    if (!product || !product.isActive) {
      return res.status(400).json({ code: "PRODUCT_NOT_FOUND" });
    }
    if (product.isGroup || product._count.subProducts > 0) {
      return res.status(400).json({ code: "CANNOT_USE_GROUP_PRODUCT" });
    }

    // Blank / null clears the branch override and falls back to Product.minStockQty
    if (
      body.minStockQty === null ||
      body.minStockQty === "" ||
      body.minStockQty === undefined
    ) {
      await prisma.branchProductSetting.deleteMany({
        where: { branchId, productId },
      });
      return res.json({
        branchId,
        productId,
        minStockQty: null,
        effectiveMinStockQty: product.minStockQty,
        isOverride: false,
      });
    }

    const num = Number(body.minStockQty);
    if (!Number.isInteger(num) || num < 0) {
      return res.status(400).json({ code: "INVALID_MIN_STOCK_QTY" });
    }

    const setting = await prisma.branchProductSetting.upsert({
      where: {
        branchId_productId: { branchId, productId },
      },
      create: {
        branchId,
        productId,
        minStockQty: num,
        updatedById: req.user.id,
      },
      update: {
        minStockQty: num,
        updatedById: req.user.id,
      },
    });

    return res.json({
      branchId,
      productId,
      minStockQty: setting.minStockQty,
      effectiveMinStockQty: setting.minStockQty,
      isOverride: true,
    });
  } catch (err) {
    console.error("setBranchMinStock error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}
