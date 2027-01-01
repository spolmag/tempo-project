import prisma from "../lib/prisma.js";
import { deductLotsFifo, createReceiveLot } from "../lib/fifoLots.js";

const PAYMENT_METHODS = ["CASH", "CREDIT_CARD", "BANK_TRANSFER"];
const SERIAL_REGEX = /^[A-Za-z0-9._/-]{2,60}$/;
const VAT_RATE = Number(process.env.VAT_RATE ?? 7);

function clean(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

function serialLizeDecimal(val) {
  return val !== null && val !== undefined ? Number(val) : null;
}

function addMonths(date, months) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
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

class PosError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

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
      phone: true,
      addressTh: true,
      addressEn: true,
      taxId: true,
      taxBranchNo: true,
      isVatRegistered: true,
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
      userId_branchId: { userId: user.id, branchId },
    },
  });

  if (!access) {
    return { error: { status: 403, code: "BRANCH_FORBIDDEN" } };
  }

  return { branch };
}

async function generateSequenceNo(tx, model, field, prefix) {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const fullPrefix = `${prefix}-${ym}-`;

  const latest = await tx[model].findFirst({
    where: { [field]: { startsWith: fullPrefix } },
    orderBy: { [field]: "desc" },
    select: { [field]: true },
  });

  let nextSeq = 1;
  if (latest?.[field]) {
    const tail = Number(latest[field].slice(fullPrefix.length));
    if (Number.isInteger(tail) && tail >= 1) {
      nextSeq = tail + 1;
    }
  }

  return `${fullPrefix}${String(nextSeq).padStart(4, "0")}`;
}

const SALE_SELECT = {
  id: true,
  orderNo: true,
  branchId: true,
  status: true,
  paymentStatus: true,
  fulfillmentStatus: true,
  isTaxInvoice: true,
  subtotal: true,
  discountAmount: true,
  vatRate: true,
  vatAmount: true,
  totalAmount: true,
  paidAmount: true,
  balanceDue: true,
  customerId: true,
  customerName: true,
  customerPhone: true,
  customerTaxId: true,
  customerAddress: true,
  deliveryName: true,
  deliveryPhone: true,
  deliveryAddress: true,
  note: true,
  soldById: true,
  voidedAt: true,
  voidedById: true,
  voidReason: true,
  createdAt: true,
  updatedAt: true,
  branch: {
    select: {
      id: true,
      code: true,
      nameTh: true,
      nameEn: true,
      phone: true,
      addressTh: true,
      addressEn: true,
      taxId: true,
      taxBranchNo: true,
      isVatRegistered: true,
    },
  },
  customer: {
    select: { id: true, code: true, type: true, name: true, phone: true },
  },
  items: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      productId: true,
      zoneId: true,
      quantity: true,
      deliveredQty: true,
      unitPrice: true,
      discountAmount: true,
      isVat: true,
      vatAmount: true,
      lineTotal: true,
      unitCost: true,
      serialNumbers: true,
      warrantyMonths: true,
      warrantyStartAt: true,
      warrantyExpAt: true,
      deliveredAt: true,
      deliveredById: true,
      note: true,
      product: {
        select: {
          id: true,
          code: true,
          brand: true,
          nameTh: true,
          nameEn: true,
          unitTh: true,
          unitEn: true,
          category: true,
          serialTracking: true,
          warrantyMonths: true,
        },
      },
      zone: {
        select: { id: true, code: true, nameTh: true, nameEn: true },
      },
    },
  },
  payments: {
    orderBy: { paidAt: "asc" },
    select: {
      id: true,
      receiptNo: true,
      amount: true,
      receivedAmount: true,
      changeAmount: true,
      paymentMethod: true,
      paymentRef: true,
      note: true,
      paidAt: true,
      receivedById: true,
    },
  },
};

function serializeSale(sale) {
  if (!sale) return null;
  return {
    ...sale,
    subtotal: serialLizeDecimal(sale.subtotal),
    discountAmount: serialLizeDecimal(sale.discountAmount),
    vatRate: serialLizeDecimal(sale.vatRate),
    vatAmount: serialLizeDecimal(sale.vatAmount),
    totalAmount: serialLizeDecimal(sale.totalAmount),
    paidAmount: serialLizeDecimal(sale.paidAmount),
    balanceDue: serialLizeDecimal(sale.balanceDue),
    items: (sale.items ?? []).map((item) => ({
      ...item,
      unitPrice: serialLizeDecimal(item.unitPrice),
      discountAmount: serialLizeDecimal(item.discountAmount),
      vatAmount: serialLizeDecimal(item.vatAmount),
      lineTotal: serialLizeDecimal(item.lineTotal),
      unitCost: serialLizeDecimal(item.unitCost),
    })),
    payments: (sale.payments ?? []).map((p) => ({
      ...p,
      amount: serialLizeDecimal(p.amount),
      receivedAmount: serialLizeDecimal(p.receivedAmount),
      changeAmount: serialLizeDecimal(p.changeAmount),
    })),
  };
}

// Shared transaction helper to deliver a SaleItem from a branch FOR_SALE zone
// Deducts InventoryStock + FIFO lots, marks/creates SOLD serials, logs SALE movement
async function deliverSaleItemTx(
  tx,
  {
    sale,
    saleItem,
    product,
    branchId,
    zoneId,
    quantity,
    serialNumbers,
    warrantyMonths,
    userId,
    now,
  },
) {
  if (!zoneId) {
    throw new PosError(400, "ZONE_REQUIRED_FOR_DELIVERY");
  }

  const zone = await tx.zone.findUnique({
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
    throw new PosError(400, "ZONE_NOT_FOUND");
  }
  if (zone.isGroup || zone._count.subZones > 0) {
    throw new PosError(400, "CANNOT_USE_GROUP_ZONE");
  }

  const stock = await tx.inventoryStock.findUnique({
    where: {
      branchId_zoneId_productId_purpose: {
        branchId,
        zoneId,
        productId: product.id,
        purpose: "FOR_SALE",
      },
    },
  });

  const availableQty = stock ? stock.quantity - stock.reservedQty : 0;
  if (!stock || quantity > availableQty) {
    throw new PosError(400, "INSUFFICIENT_STOCK", {
      productCode: product.code,
    });
  }

  // Validate serial numbers accordng to product.serialTracking
  const tracking = product.serialTracking;
  let existingSerials = [];
  let newSerials = [];

  if (tracking === "NONE") {
    if (serialNumbers.length > 0) {
      throw new PosError(400, "SERIAL_NOT_ALLOWED_FOR_PRODUCT");
    }
  } else {
    // Both ALWAYS and AT_SALE require exact serial numbers at delivery/sale
    if (serialNumbers.length !== quantity) {
      throw new PosError(400, "SERIAL_NUMBERS_REQUIRED", {
        productCode: product.code,
      });
    }

    const foundSerials = await tx.inventorySerialItem.findMany({
      where: {
        productId: product.id,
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
          item.zoneId !== zoneId ||
          item.purpose !== "FOR_SALE"
        ) {
          throw new PosError(400, "SERIAL_NOT_IN_SOURCE_ZONE", {
            serialNumber: sn,
          });
        }
        existingSerials.push(sn);
      } else {
        if (tracking !== "AT_SALE") {
          throw new PosError(400, "SERIAL_NOT_FOUND", { serialNumber: sn });
        }
        newSerials.push(sn);
      }
    }

    if (newSerials.length > 0) {
      const registeredCount = await tx.inventorySerialItem.count({
        where: {
          branchId,
          zoneId,
          productId: product.id,
          purpose: "FOR_SALE",
          status: "IN_STOCK",
        },
      });
      const unregisteredBulk = Math.max(0, stock.quantity - registeredCount);
      if (newSerials.length > unregisteredBulk) {
        throw new PosError(400, "EXCEEDS_UNREGISTERED_QUANTITY");
      }
    }
  }

  // 1. Deduct stock quantity
  await tx.inventoryStock.update({
    where: { id: stock.id },
    data: { quantity: { decrement: quantity } },
  });

  // 2. Deduct FIFO lots (specific lots for existingSerials, oldest lots for remainder)
  const { weightedUnitCost } = await deductLotsFifo(tx, {
    sourceStockId: stock.id,
    productId: product.id,
    quantity,
    serialNumbers: existingSerials,
  });

  const resolvedUnitCost =
    weightedUnitCost ??
    (product.costPrice !== null ? Number(product.costPrice) : null);

  // 3. Calculate warranty expiry from delivery date
  const resolvedWarrantyMonths =
    warrantyMonths !== undefined ? warrantyMonths : saleItem.warrantyMonths;
  const warrantyStartAt =
    resolvedWarrantyMonths && resolvedWarrantyMonths > 0 ? now : null;
  const warrantyExpAt =
    warrantyStartAt && resolvedWarrantyMonths > 0
      ? addMonths(warrantyStartAt, resolvedWarrantyMonths)
      : null;

  // 4. Mark existing serials as SOLD & create newly scaned AT_SALE serials as SOLD
  if (existingSerials.length > 0) {
    await tx.inventorySerialItem.updateMany({
      where: {
        productId: product.id,
        serialNumber: { in: existingSerials },
      },
      data: {
        status: "SOLD",
        saleItemId: saleItem.id,
        soldAt: now,
        warrantyExpAt,
        updatedById: userId,
      },
    });
  }

  if (newSerials.length > 0) {
    await tx.inventorySerialItem.createMany({
      data: newSerials.map((sn) => ({
        productId: product.id,
        serialNumber: sn,
        status: "SOLD",
        purpose: "FOR_SALE",
        branchId,
        zoneId,
        saleItemId: saleItem.id,
        unitCost: resolvedUnitCost,
        soldAt: now,
        warrantyExpAt,
        note: `POS ${sale.orderNo}`,
        createdById: userId,
        updatedById: userId,
      })),
    });
  }

  // 5. Log SALE movement
  await tx.inventoryMovement.create({
    data: {
      type: "SALE",
      productId: product.id,
      quantity,
      serialNumbers,
      fromBranchId: branchId,
      fromZoneId: zoneId,
      fromPurpose: "FOR_SALE",
      unitCost: resolvedUnitCost,
      referenceCode: sale.orderNo,
      note: sale.customerName ? `Customer: ${sale.customerName}` : null,
      createdById: userId,
    },
  });

  // 6. Update SaleItem delivery & warranty info
  const mergedSerials = [...(saleItem.serialNumbers ?? []), ...serialNumbers];
  await tx.saleItem.update({
    where: { id: saleItem.id },
    data: {
      zoneId,
      deliveredQty: { increment: quantity },
      serialNumbers: mergedSerials,
      unitCost: resolvedUnitCost,
      warrantyMonths: resolvedWarrantyMonths,
      warrantyStartAt: saleItem.warrantyStartAt ?? warrantyStartAt,
      warrantyExpAt: saleItem.warrantyExpAt ?? warrantyExpAt,
      deliveredAt: now,
      deliveredById: userId,
    },
  });
}

function computeFulfillmentStatus(items) {
  const allDelivered = items.every((i) => i.deliveredQty >= i.quantity);
  if (allDelivered) return "DELIVERED";
  const anyDelivered = items.some((i) => i.deliveredQty > 0);
  return anyDelivered ? "PARTIAL" : "PENDING";
}

function computePaymentStatus(paidAmount, totalAmount) {
  if (paidAmount <= 0) return "UNPAID";
  if (paidAmount + 0.005 >= totalAmount) return "PAID";
  return "PARTIAL";
}

// ================================================================================
// GET /api/pos/options?branchId=...
// ================================================================================
export async function getPosOptions(req, res) {
  try {
    const branchId =
      clean(req.query.branchId) || clean(req.headers["x-branch-id"]);

    const [branches, zones, rawProducts, rawStocks] = await Promise.all([
      prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { code: "asc" },
        select: {
          id: true,
          code: true,
          nameTh: true,
          nameEn: true,
          isVatRegistered: true,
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
              _count: { select: { subZones: true } },
            },
          })
        : Promise.resolve([]),
      prisma.product.findMany({
        where: { isActive: true, isGroup: false },
        orderBy: [
          { isHighlighted: "desc" },
          { sortOrder: "asc" },
          { code: "asc" },
        ],
        select: {
          id: true,
          code: true,
          barcode: true,
          category: true,
          brand: true,
          nameTh: true,
          nameEn: true,
          unitTh: true,
          unitEn: true,
          sellingPrice: true,
          isVat: true,
          serialTracking: true,
          warrantyMonths: true,
        },
      }),
      branchId
        ? prisma.inventoryStock.findMany({
            where: {
              branchId,
              purpose: "FOR_SALE",
              quantity: { gt: 0 },
            },
            select: {
              productId: true,
              zoneId: true,
              quantity: true,
              reservedQty: true,
              zone: {
                select: { id: true, code: true, nameTh: true, nameEn: true },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const stockByProduct = new Map();
    for (const s of rawStocks) {
      const avail = Math.max(0, s.quantity - s.reservedQty);
      if (avail <= 0) continue;
      const list = stockByProduct.get(s.productId) ?? [];
      list.push({
        zoneId: s.zoneId,
        zone: s.zone,
        availableQty: avail,
      });
      stockByProduct.set(s.productId, list);
    }

    const products = rawProducts.map((p) => {
      const zoneStocks = stockByProduct.get(p.id) ?? [];
      const totalAvailableQty = zoneStocks.reduce(
        (sum, z) => sum + z.availableQty,
        0,
      );
      return {
        ...p,
        sellingPrice: serialLizeDecimal(p.sellingPrice),
        totalAvailableQty,
        zoneStocks,
      };
    });

    res.json({
      vatRate: VAT_RATE,
      paymentMethods: PAYMENT_METHODS,
      branches,
      zones,
      products,
    });
  } catch (err) {
    console.error("getPosOptins error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// ================================================================================
// GET /api/pos/sales?branchId=&paymentStatus=&fulfillmentStatus=&status=&search=&limit=
// ================================================================================
export async function listSales(req, res) {
  try {
    const {
      branchId,
      paymentStatus,
      fulfillmentStatus,
      status,
      startDate,
      endDate,
      customerId,
    } = req.query;
    const q = clean(req.query.search);
    const limit = Math.min(Number(req.query.limit) || 50, 200);

    const andConditions = [];
    if (branchId) andConditions.push({ branchId });
    if (["UNPAID", "PARTIAL", "PAID"].includes(paymentStatus)) {
      andConditions.push({ paymentStatus });
    }
    if (["PENDING", "PARTIAL", "DELIVERED"].includes(fulfillmentStatus)) {
      andConditions.push({ fulfillmentStatus });
    }
    if (["ACTIVE", "VOIDED"].includes(status)) {
      andConditions.push({ status });
    }

    if (startDate || endDate) {
      const createdAtFilter = {};
      if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(startDate))) {
        createdAtFilter.gte = new Date(`${startDate}T00:00:00.000+07:00`);
      }
      if (endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(endDate))) {
        createdAtFilter.lte = new Date(`${endDate}T23:59:59.999+07:00`);
      }
      if (Object.keys(createdAtFilter).length > 0) {
        andConditions.push({ createdAt: createdAtFilter });
      }
    }
    if (customerId) andConditions.push({ customerId });
    if (q) {
      andConditions.push({
        OR: [
          { orderNo: { contains: q, mode: "insensitive" } },
          { customerName: { contains: q, mode: "insensitive" } },
          { customerPhone: { contains: q, mode: "insensitive" } },
          { deliveryName: { contains: q, mode: "insensitive" } },
          { deliveryPhone: { contains: q, mode: "insensitive" } },
          {
            payments: {
              some: { receiptNo: { contains: q, mode: "insensitive" } },
            },
          },
          {
            items: {
              some: {
                OR: [
                  { serialNumbers: { has: q.toUpperCase() } },
                  {
                    product: {
                      OR: [
                        { code: { contains: q, mode: "insensitive" } },
                        { nameTh: { contains: q, mode: "insensitive" } },
                        { nameEn: { contains: q, mode: "insensitive" } },
                      ],
                    },
                  },
                ],
              },
            },
          },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const sales = await prisma.sale.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      select: SALE_SELECT,
    });

    res.json({ sales: sales.map(serializeSale) });
  } catch (err) {
    console.error("listSales error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// ================================================================================
// GET /api/pos/sales/:id
// ================================================================================
export async function getSale(req, res) {
  try {
    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
      select: SALE_SELECT,
    });

    if (!sale) {
      return res.status(404).json({ code: "SALE_NOT_FOUND" });
    }

    res.json({ sale: serializeSale(sale) });
  } catch (err) {
    console.error("getSale error :", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// ================================================================================
// POST /api/pos/sales
// Create s Sales Order / Walk-in POS Sale (with optional immediate delivery & payment)
// ================================================================================
export async function createSale(req, res) {
  try {
    const body = req.body || {};
    const branchId = clean(body.branchId) || clean(req.headers["x-branch-id"]);

    const branchCheck = await verifyBranchWriteAccess(req.user, branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }
    const branch = branchCheck.branch;

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ code: "EMPTY_CART" });
    }

    // Load all products referenced in cart
    const productIds = [
      ...new Set(rawItems.map((i) => clean(i.productId)).filter(Boolean)),
    ];
    if (productIds.length === 0) {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true, isGroup: false },
      select: {
        id: true,
        code: true,
        sellingPrice: true,
        costPrice: true,
        isVat: true,
        serialTracking: true,
        warrantyMonths: true,
      },
    });
    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const effectiveVatRate = branch.isVatRegistered ? VAT_RATE : 0;

    // Validate and compute line-item pricing (VAT-inclusive retial price + back-calculated VAT)
    const preparedItems = [];
    let subtotal = 0;
    let totalDiscount = 0;
    let totalVat = 0;
    let grandTotal = 0;

    for (const raw of rawItems) {
      const productId = clean(raw.productId);
      const product = productMap.get(productId);
      if (!product) {
        return res.status(400).json({ code: "PRODUCT_NOT_FOUND" });
      }

      const quantity = Number(raw.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({ code: "INVALID_QUANTITY" });
      }

      const itemIsVat = Boolean(branch.isVatRegistered && product.isVat);

      const defaultUnitPrice =
        product.sellingPrice !== null
          ? itemIsVat
            ? round2(
                Number(product.sellingPrice) * (1 + effectiveVatRate / 100),
              )
            : Number(product.sellingPrice)
          : NaN;

      const rawPrice =
        raw.unitPrice !== undefined &&
        raw.unitPrice !== null &&
        raw.unitPrice !== ""
          ? Number(raw.unitPrice)
          : defaultUnitPrice;

      if (!Number.isFinite(rawPrice) || rawPrice < 0) {
        return res.status(400).json({ code: "INVALID_PRICE" });
      }
      const unitPrice = round2(rawPrice);

      const rawDiscount =
        raw.discountAmount !== undefined &&
        raw.discountAmount !== null &&
        raw.discountAmount !== ""
          ? Number(raw.discountAmount)
          : 0;
      if (!Number.isFinite(rawDiscount) || rawDiscount < 0) {
        return res.status(400).json({ code: "INVALID_DISCOUNT" });
      }

      const lineGross = round2(unitPrice * quantity);
      const discountAmount = round2(Math.min(rawDiscount, lineGross));
      const lineTotal = round2(lineGross - discountAmount); // Exact Incl. VAT total
      const netExcVat = itemIsVat
        ? round2(lineTotal / (1 + effectiveVatRate / 100))
        : lineTotal;
      const vatAmount = itemIsVat ? round2(lineTotal - netExcVat) : 0;

      const deliverNow = raw.deliverNow !== false;
      const zoneId = clean(raw.zoneId);

      const { list: serialNumbers, hasDuplicates } = cleanSerialList(
        raw.serialNumbers,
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

      let warrantyMonths = product.warrantyMonths ?? null;
      if (
        raw.warrantyMonths !== undefined &&
        raw.warrantyMonths !== null &&
        raw.warrantyMonths !== ""
      ) {
        const wm = Number(raw.warrantyMonths);
        if (!Number.isInteger(wm) || wm < 0) {
          return res.status(400).json({ code: "INVALID_WARRANTY_MONTHS" });
        }
        warrantyMonths = wm;
      }

      subtotal = round2(subtotal + lineGross);
      totalDiscount = round2(totalDiscount + discountAmount);
      totalVat = round2(totalVat + vatAmount);
      grandTotal = round2(grandTotal + lineTotal);

      preparedItems.push({
        product,
        quantity,
        unitPrice,
        discountAmount,
        isVat: itemIsVat,
        vatAmount,
        lineTotal,
        deliverNow,
        zoneId,
        serialNumbers,
        warrantyMonths,
        note: clean(raw.note),
      });
    }

    // Validate optional initial payment (supports 0฿ pay-on-delivery, deposit, or full payment)
    let initialPayment = null;
    if (body.payment && Number(body.payment.amount) > 0) {
      const amount = round2(Number(body.payment.amount));
      const paymentMethod = clean(body.payment.paymentMethod);

      if (!PAYMENT_METHODS.includes(paymentMethod)) {
        return res.status(400).json({ code: "INVALID_PAYMENT_METHOD" });
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ code: "INVALID_PAYMENT_AMOUNT" });
      }
      if (amount > grandTotal + 0.01) {
        return res.status(400).json({ code: "PAYMENT_EXCEEDS_BALANCE" });
      }

      let receivedAmount = null;
      let changeAmount = null;
      if (
        paymentMethod === "CASH" &&
        body.payment.receivedAmount !== undefined &&
        body.payment.receivedAmount !== null &&
        body.payment.receivedAmount !== ""
      ) {
        receivedAmount = round2(Number(body.payment.receivedAmount));
        if (!Number.isFinite(receivedAmount) || receivedAmount < amount) {
          return res.status(400).json({ code: "INSUFFICIENT_CASH_RECEIVED" });
        }
        changeAmount = round2(receivedAmount - amount);
      }

      initialPayment = {
        amount: Math.min(amount, grandTotal),
        receivedAmount,
        changeAmount,
        paymentMethod,
        paymentRef: clean(body.payment.paymentRef),
        note: clean(body.payment.note),
      };
    }

    const paidAmount = initialPayment ? initialPayment.amount : 0;
    const balanceDue = round2(Math.max(0, grandTotal - paidAmount));
    const paymentStatus = computePaymentStatus(paidAmount, grandTotal);

    const now = new Date();

    const createdSaleId = await prisma.$transaction(async (tx) => {
      const orderNo = await generateSequenceNo(
        tx,
        "sale",
        "orderNo",
        `SO-${branch.code}`,
      );

      const sale = await tx.sale.create({
        data: {
          orderNo,
          branchId,
          status: "ACTIVE",
          paymentStatus,
          fulfillmentStatus: "PENDING",
          isTaxInvoice: Boolean(branch.isVatRegistered && totalVat > 0),
          subtotal,
          discountAmount: totalDiscount,
          vatRate: effectiveVatRate,
          vatAmount: totalVat,
          totalAmount: grandTotal,
          paidAmount,
          balanceDue,
          customerId: clean(body.customerId),
          customerName: clean(body.customerName),
          customerPhone: clean(body.customerPhone),
          customerTaxId: clean(body.customerTaxId),
          customerAddress: clean(body.customerAddress),
          deliveryName: clean(body.deliveryName),
          deliveryPhone: clean(body.deliveryPhone),
          deliveryAddress: clean(body.deliveryAddress),
          note: clean(body.note),
          soldById: req.user.id,
        },
      });

      const finalItems = [];
      for (const item of preparedItems) {
        const saleItem = await tx.saleItem.create({
          data: {
            saleId: sale.id,
            productId: item.product.id,
            zoneId: item.deliverNow ? item.zoneId : null,
            quantity: item.quantity,
            deliveredQty: 0,
            unitPrice: item.unitPrice,
            discountAmount: item.discountAmount,
            isVat: item.isVat,
            vatAmount: item.vatAmount,
            lineTotal: item.lineTotal,
            warrantyMonths: item.warrantyMonths,
            note: item.note,
          },
        });

        if (item.deliverNow) {
          await deliverSaleItemTx(tx, {
            sale,
            saleItem,
            product: item.product,
            branchId,
            zoneId: item.zoneId,
            quantity: item.quantity,
            serialNumbers: item.serialNumbers,
            warrantyMonths: item.warrantyMonths,
            userId: req.user.id,
            now,
          });
          finalItems.push({
            quantity: item.quantity,
            deliveredQty: item.quantity,
          });
        } else {
          finalItems.push({ quantity: item.quantity, deliveredQty: 0 });
        }
      }

      const fulfillmentStatus = computeFulfillmentStatus(finalItems);
      await tx.sale.update({
        where: { id: sale.id },
        data: { fulfillmentStatus },
      });

      if (initialPayment) {
        const receiptNo = await generateSequenceNo(
          tx,
          "salePayment",
          "receiptNo",
          `RC-${branch.code}`,
        );
        await tx.salePayment.create({
          data: {
            receiptNo,
            saleId: sale.id,
            branchId,
            amount: initialPayment.amount,
            receivedAmount: initialPayment.receivedAmount,
            changeAmount: initialPayment.changeAmount,
            paymentMethod: initialPayment.paymentMethod,
            paymentRef: initialPayment.paymentRef,
            note: initialPayment.note,
            paidAt: now,
            receivedById: req.user.id,
          },
        });
      }

      return sale.id;
    });

    const fullSale = await prisma.sale.findUnique({
      where: { id: createdSaleId },
      select: SALE_SELECT,
    });

    return res.status(201).json({ sale: serializeSale(fullSale) });
  } catch (err) {
    if (err instanceof PosError) {
      return res.status(err.status).json({ code: err.code, ...err.extra });
    }
    console.error("createSale error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// ===============================================================================
// POST /api/pos/sales/:id/payments
// Record an additional payment tranche (2x/3x special payment, balance on delivery)
// ===============================================================================
export async function recordSalePayment(req, res) {
  try {
    const { id } = req.params;
    const body = req.body ?? {};

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: { branch: { select: { id: true, code: true } } },
    });

    if (!sale) {
      return res.status(404).json({ code: "SALE_NOT_FOUND" });
    }
    if (sale.status === "VOIDED") {
      return res.status(400).json({ code: "SALE_ALREADY_VOIDED" });
    }

    const branchCheck = await verifyBranchWriteAccess(req.user, sale.branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    const currentBalance = round2(Number(sale.balanceDue));
    if (currentBalance <= 0) {
      return res.status(400).json({ code: "SALE_ALREADY_PAID" });
    }

    const paymentMethod = clean(body.paymentMethod);
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ code: "INVALID_PAYMENT_METHOD" });
    }

    const amount = round2(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ code: "INVALID_PAYMENT_AMOUNT" });
    }
    if (amount > currentBalance + 0.01) {
      return res.status(400).json({ code: "PAYMENT_EXCEEDS_BALANCE" });
    }

    const appliedAmount = Math.min(amount, currentBalance);

    let receivedAmount = null;
    let changeAmount = null;
    if (
      paymentMethod === "CASH" &&
      body.receivedAmount !== undefined &&
      body.receivedAmount !== null &&
      body.receivedAmount !== ""
    ) {
      receivedAmount = round2(Number(body.receivedAmount));
      if (!Number.isFinite(receivedAmount) || receivedAmount < appliedAmount) {
        return res.status(400).json({ code: "INSUFFICIENT_CASH_RECEIVED" });
      }
      changeAmount = round2(receivedAmount - appliedAmount);
    }

    const nextPaid = round2(Number(sale.paidAmount) + appliedAmount);
    const nextBalance = round2(
      Math.max(0, Number(sale.totalAmount) - nextPaid),
    );
    const nextPaymentStatus = computePaymentStatus(
      nextPaid,
      Number(sale.totalAmount),
    );

    const payment = await prisma.$transaction(async (tx) => {
      const receiptNo = await generateSequenceNo(
        tx,
        "salePayment",
        "receiptNo",
        `RC-${sale.branch.code}`,
      );

      const created = await tx.salePayment.create({
        data: {
          receiptNo,
          saleId: sale.id,
          branchId: sale.branchId,
          amount: appliedAmount,
          receivedAmount,
          changeAmount,
          paymentMethod,
          paymentRef: clean(body.paymentRef),
          note: clean(body.note),
          paidAt: new Date(),
          receivedById: req.user.id,
        },
      });

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          paidAmount: nextPaid,
          balanceDue: nextBalance,
          paymentStatus: nextPaymentStatus,
        },
      });

      return created;
    });

    const fullSale = await prisma.sale.findUnique({
      where: { id: sale.id },
      select: SALE_SELECT,
    });

    return res.status(201).json({
      payment: {
        ...payment,
        amount: serialLizeDecimal(payment.amount),
        receivedAmount: serialLizeDecimal(payment.receivedAmount),
        changeAmount: serialLizeDecimal(payment.changeAmount),
      },
      sale: serializeSale(fullSale),
    });
  } catch (err) {
    console.error("recordPayment error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// ====================================================================
// POST /api/pos/sales/:id/items/:itemId/deliver
// Deliver a pending/partial SaleItem later (e.g. piano arrives or delivery team dispatches)
// ====================================================================
export async function deliverSaleItem(req, res) {
  try {
    const { id, itemId } = req.params;
    const body = req.body || {};

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                code: true,
                costPrice: true,
                serialTracking: true,
                warrantyMonths: true,
              },
            },
          },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({ code: "SALE_NOT_FOUND" });
    }
    if (sale.status === "VOIDED") {
      return res.status(400).json({ code: "SALE_ALREADY_VOIDED" });
    }

    const branchCheck = await verifyBranchWriteAccess(req.user, sale.branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    const saleItem = sale.items.find((i) => i.id === itemId);
    if (!saleItem) {
      return res.status(404).json({ code: "SALE_ITEM_NOT_FOUND" });
    }

    const remainingQty = saleItem.quantity - saleItem.deliveredQty;
    if (remainingQty <= 0) {
      return res.status(400).json({ code: "ITEM_ALREADY_DELIVERED" });
    }

    const quantity =
      body.quantity !== undefined && body.quantity !== ""
        ? Number(body.quantity)
        : remainingQty;
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > remainingQty
    ) {
      return res.status(400).json({ code: "INVALID_QUANTITY" });
    }

    const zoneId = clean(body.zoneId);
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

    let warrantyMonths = saleItem.warrantyMonths;
    if (
      body.warrantyMonths !== undefined &&
      body.warrantyMonths !== null &&
      body.warrantyMonths !== ""
    ) {
      const wm = Number(body.warrantyMonths);
      if (!Number.isInteger(wm) || wm < 0) {
        return res.status(400).json({ code: "INVALID_WARRANTY_MONTHS" });
      }
      warrantyMonths = wm;
    }

    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await deliverSaleItemTx(tx, {
        sale,
        saleItem,
        product: saleItem.product,
        branchId: sale.branchId,
        zoneId,
        quantity,
        serialNumbers,
        warrantyMonths,
        userId: req.user.id,
        now,
      });

      const updatedItems = await tx.saleItem.findMany({
        where: { saleId: sale.id },
        select: { quantity: true, deliveredQty: true },
      });

      await tx.sale.update({
        where: { id: sale.id },
        data: { fulfillmentStatus: computeFulfillmentStatus(updatedItems) },
      });
    });

    const fullSale = await prisma.sale.findUnique({
      where: { id: sale.id },
      select: SALE_SELECT,
    });

    return res.json({ sale: serializeSale(fullSale) });
  } catch (err) {
    if (err instanceof PosError) {
      return res.status(err.status).json({ code: err.code, ...err.extra });
    }
    console.error("deliverSaleItem error:", err);
    return res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// =====================================================================
// POST /api/pos/sales/:id/void
// ADMIN or Branch MANAGER only: Void sale & restore delivered stock + serials
// =====================================================================
export async function voidSale(req, res) {
  try {
    if (!["ADMIN", "MANAGER"].includes(req.user.role)) {
      return res.status(403).json({ code: "FORBIDDEN" });
    }

    const { id } = req.params;
    const voidReason = clean(req.body?.voidReason);
    if (!voidReason) {
      return res.status(400).json({ code: "VOID_REASON_REQUIRED" });
    }

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: { select: { id: true, costPrice: true } },
          },
        },
      },
    });

    if (!sale) {
      return res.status(404).json({ code: "SALE_NOT_FOUND" });
    }
    if (sale.status === "VOIDED") {
      return res.status(400).json({ code: "SALE_ALREADY_VOIDED" });
    }

    const branchCheck = await verifyBranchWriteAccess(req.user, sale.branchId);
    if (branchCheck.error) {
      return res
        .status(branchCheck.error.status)
        .json({ code: branchCheck.error.code });
    }

    await prisma.$transaction(async (tx) => {
      // Restore any-delivered stock & serials back to their original zone
      for (const item of sale.items) {
        if (item.deliveredQty <= 0 || !item.zoneId) continue;

        const restoredStock = await tx.inventoryStock.upsert({
          where: {
            branchId_zoneId_productId_purpose: {
              branchId: sale.branchId,
              zoneId: item.zoneId,
              productId: item.productId,
              purpose: "FOR_SALE",
            },
          },
          create: {
            branchId: sale.branchId,
            zoneId: item.zoneId,
            productId: item.productId,
            purpose: "FOR_SALE",
            quantity: item.deliveredQty,
          },
          update: {
            quantity: { increment: item.deliveredQty },
          },
        });

        const restoreCost =
          item.unitCost !== null
            ? Number(item.unitCost)
            : item.product.costPrice !== null
              ? Number(item.product.costPrice)
              : 0;

        const restoredLot = await createReceiveLot(tx, {
          stockId: restoredStock.id,
          branchId: sale.branchId,
          zoneId: item.zoneId,
          productId: item.productId,
          purpose: "FOR_SALE",
          lotCode: `VOID-${sale.orderNo}`,
          unitCost: restoreCost,
          quantity: item.deliveredQty,
        });

        if (item.serialNumbers.length > 0) {
          await tx.inventorySerialItem.updateMany({
            where: {
              productId: item.productId,
              serialNumber: { in: item.serialNumbers },
            },
            data: {
              status: "IN_STOCK",
              branchId: sale.branchId,
              zoneId: item.zoneId,
              purpose: "FOR_SALE",
              lotId: restoredLot.id,
              saleItemId: null,
              soldAt: null,
              warrantyExpAt: null,
              note: `Voided ${sale.orderNo}: ${voidReason}`,
              updatedById: req.user.id,
            },
          });
        }

        await tx.inventoryMovement.create({
          data: {
            type: "ADJUSTMENT",
            productId: item.productId,
            quantity: item.deliveredQty,
            serialNumbers: item.serialNumbers,
            toBranchId: sale.branchId,
            toZoneId: item.zoneId,
            toPurpose: "FOR_SALE",
            unitCost: restoreCost,
            referenceCode: `VOID-${sale.orderNo}`,
            note: `Void Sale: ${voidReason}`,
            createdById: req.user.id,
          },
        });
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "VOIDED",
          voidedAt: new Date(),
          voidedById: req.user.id,
          voidReason,
        },
      });
    });

    const fullSale = await prisma.sale.findUnique({
      where: { id: sale.id },
      select: SALE_SELECT,
    });

    return res.json({ sale: serializeSale(fullSale) });
  } catch (err) {
    console.error("voidSale error:", err);
    return res.status(500).json({ code: "SERVER_ERROR" });
  }
}
