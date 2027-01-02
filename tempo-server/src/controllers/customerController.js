import prisma from "../lib/prisma.js";

const CUSTOMER_TYPES = ["INDIVIDUAL", "COMPANY"];
const TAX_ID_REGEX = /^\d{13}$/;
const TAX_BRANCH_REGEX = /^\d{5}$/;

function clean(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

function toNum(val) {
  return val !== null && val !== undefined ? Number(val) : null;
}

function cleanDeliveryAddresses(raw) {
  if (!Array.isArray(raw)) return [];
  const cleaned = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const address = clean(item.address);
    const label = clean(item.label);
    if (!address && !label) continue;
    cleaned.push({
      label: label || "ที่อยู่จัดส่ง",
      recipientName: clean(item.recipientName),
      recipientPhone: clean(item.recipientPhone),
      address: address || "",
      isDefault: Boolean(item.isDefault),
    });
  }

  // Guarantee exactly one default when list is non-empty
  if (cleaned.length > 0) {
    let foundDefault = false;
    for (const addr of cleaned) {
      if (addr.isDefault && !foundDefault) {
        foundDefault = true;
      } else {
        addr.isDefault = false;
      }
    }
    if (!foundDefault) cleaned[0].isDefault = true;
  }

  return cleaned;
}

async function generateCustomerCode(tx) {
  const prefix = "CUS-";
  const latest = await tx.customer.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  let nextSeq = 1;
  if (latest?.code) {
    const tail = Number(latest.code.slice(prefix.length));
    if (Number.isInteger(tail) && tail >= 1) {
      nextSeq = tail + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

function readCustomerInput(body, { partial = false } = {}) {
  const data = {};
  const has = (key) => body[key] !== undefined;

  if (!partial || has("type")) {
    const type = clean(body.type) || "INDIVIDUAL";
    if (!CUSTOMER_TYPES.includes(type)) {
      return { error: { code: "INVALID_CUSTOMER_TYPE" } };
    }
    data.type = type;
  }

  if (!partial || has("name")) {
    const name = clean(body.name);
    if (!name) {
      return { error: { code: "MISSING_FIELDS" } };
    }
    data.name = name;
  }

  if (!partial || has("phone")) {
    data.phone = clean(body.phone);
  }

  if (!partial || has("email")) {
    const email = clean(body.email);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { error: { code: "INVALID_EMAIL" } };
    }
    data.email = email ? email.toLowerCase() : null;
  }

  if (!partial || has("lineId")) {
    data.lineId = clean(body.lineId);
  }

  if (!partial || has("taxId")) {
    const rawTaxId = clean(body.taxId);
    if (!rawTaxId) {
      data.taxId = null;
    } else {
      const digits = rawTaxId.replace(/[\s-]/g, "");
      if (!TAX_ID_REGEX.test(digits)) {
        return { error: { code: "INVALID_TAX_ID" } };
      }
      data.taxId = digits;
    }
  }

  if (!partial || has("taxBranchNo")) {
    const rawBranchNo = clean(body.taxBranchNo);
    if (!rawBranchNo) {
      data.taxBranchNo = null;
    } else {
      if (!TAX_BRANCH_REGEX.test(rawBranchNo)) {
        return { error: { code: "INVALID_TAX_BRANCH_NO" } };
      }
      data.taxBranchNo = rawBranchNo;
    }
  }

  if (!partial || has("billingAddress")) {
    data.billingAddress = clean(body.billingAddress);
  }
  if (!partial || has("note")) {
    data.note = clean(body.note);
  }

  return { data };
}

const CUSTOMER_SELECT = {
  id: true,
  code: true,
  type: true,
  name: true,
  phone: true,
  email: true,
  lineId: true,
  taxId: true,
  taxBranchNo: true,
  billingAddress: true,
  deliveryAddresses: {
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      label: true,
      recipientName: true,
      recipientPhone: true,
      address: true,
      isDefault: true,
    },
  },
  note: true,
  userId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: { sales: true },
  },
};

// GET /api/customers?search=&type=&status=&limit=
export async function listCustomers(req, res) {
  try {
    const { type, status } = req.query;
    const q = clean(req.query.search);
    const limit = Math.min(Number(req.query.limit) || 100, 300);

    const where = {};
    if (type && CUSTOMER_TYPES.includes(type)) where.type = type;
    if (status === "active") where.isActive = true;
    if (status === "inactive") where.isActive = false;

    if (q) {
      where.OR = [
        { code: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { lineId: { contains: q, mode: "insensitive" } },
        { taxId: { contains: q, mode: "insensitive" } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      select: CUSTOMER_SELECT,
    });

    res.json({ customers });
  } catch (err) {
    console.error("listCustomers error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// GET /api/customers/:id (includes full Sales History & Spend Stats)
export async function getCustomer(req, res) {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      select: CUSTOMER_SELECT,
    });

    if (!customer) {
      return res.status(404).json({ code: "CUSTOMER_NOT_FOUND" });
    }

    const rawSales = await prisma.sale.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        orderNo: true,
        status: true,
        paymentStatus: true,
        fulfillmentStatus: true,
        totalAmount: true,
        paidAmount: true,
        balanceDue: true,
        createdAt: true,
        branch: {
          select: { id: true, code: true, nameTh: true, nameEn: true },
        },
        items: {
          select: {
            id: true,
            quantity: true,
            deliveredQty: true,
            lineTotal: true,
            serialNumbers: true,
            warrantyExpAt: true,
            product: {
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
            paymentMethod: true,
            paidAt: true,
          },
        },
      },
    });

    let activeOrders = 0;
    let totalSpent = 0;
    let totalPaid = 0;
    let totalBalanceDue = 0;

    const sales = rawSales.map((s) => {
      const totalAmount = toNum(s.totalAmount) ?? 0;
      const paidAmount = toNum(s.paidAmount) ?? 0;
      const balanceDue = toNum(s.balanceDue) ?? 0;

      if (s.status === "ACTIVE") {
        activeOrders += 1;
        totalSpent = round2(totalSpent + totalAmount);
        totalPaid = round2(totalPaid + paidAmount);
        totalBalanceDue = round2(totalBalanceDue + balanceDue);
      }

      return {
        ...s,
        totalAmount,
        paidAmount,
        balanceDue,
        items: s.items.map((i) => ({ ...i, lineTotal: toNum(i.lineTotal) })),
        payments: s.payments.map((p) => ({ ...p, amount: toNum(p.amount) })),
      };
    });

    res.json({
      customer,
      stats: {
        totalOrders: sales.length,
        activeOrders,
        totalSpent,
        totalPaid,
        totalBalanceDue,
      },
      sales,
    });
  } catch (err) {
    console.error("getCustomer error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// POST /api/customers
export async function createCustomer(req, res) {
  try {
    const { data, error } = readCustomerInput(req.body || {});
    if (error) return res.status(400).json(error);

    const customer = await prisma.$transaction(async (tx) => {
      const code = await generateCustomerCode(tx);
      const addresses = cleanDeliveryAddresses(req.body?.deliveryAddresses);
      return tx.customer.create({
        data: {
          ...data,
          code,
          createdById: req.user.id,
          updatedById: req.user.id,
          ...(addresses.length > 0
            ? { deliveryAddresses: { create: addresses } }
            : {}),
        },
        select: CUSTOMER_SELECT,
      });
    });

    res.status(201).json({ customer });
  } catch (err) {
    console.error("createCustomer error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// PATCH /api/customers/:id
export async function updateCustomer(req, res) {
  try {
    const { id } = req.params;
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ code: "CUSTOMER_NOT_FOUND" });
    }

    const { data, error } = readCustomerInput(req.body || {}, {
      partial: true,
    });
    if (error) return res.status(400).json(error);

    const hasAddresses = req.body?.deliveryAddresses !== undefined;
    const addresses = hasAddresses
      ? cleanDeliveryAddresses(req.body.deliveryAddresses)
      : null;

    const customer = await prisma.$transaction(async (tx) => {
      if (hasAddresses) {
        await tx.customerDeliveryAddress.deleteMany({
          where: { customerId: id },
        });
      }
      return tx.customer.update({
        where: { id },
        data: {
          ...data,
          updatedById: req.user.id,
          ...(hasAddresses && addresses.length > 0
            ? { deliveryAddresses: { create: addresses } }
            : {}),
        },
        select: CUSTOMER_SELECT,
      });
    });

    res.json({ customer });
  } catch (err) {
    console.error("updateCustomer error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}

// PATCH /api/customers/:id/status (ADMIN & MANAGER only)
export async function setCustomerStatus(req, res) {
  try {
    const { id } = req.params;
    const { isActive } = req.body || {};

    if (typeof isActive !== "boolean") {
      return res.status(400).json({ code: "MISSING_FIELDS" });
    }

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ code: "CUSTOMER_NOT_FOUND" });
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        isActive,
        updatedById: req.user.id,
      },
      select: CUSTOMER_SELECT,
    });

    res.json({ customer });
  } catch (err) {
    console.error("setCustomerStatus error:", err);
    res.status(500).json({ code: "SERVER_ERROR" });
  }
}
