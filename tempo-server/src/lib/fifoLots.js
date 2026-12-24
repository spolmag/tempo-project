function round2(num) {
  return Math.round(num * 100) / 100;
}

// Create a new batch lot when receiving stock
export async function createReceiveLot(
  tx,
  {
    stockId,
    branchId,
    zoneId,
    productId,
    purpose,
    lotCode = null,
    unitCost = 0,
    quantity,
    receivedAt = new Date(),
  },
) {
  return tx.inventoryLot.create({
    data: {
      stockId,
      branchId,
      zoneId,
      productId,
      purpose,
      lotCode,
      unitCost: round2(Number(unitCost) || 0),
      initialQty: quantity,
      quantity,
      receivedAt,
    },
  });
}

// Move lots from sourceStock -> targetStock using exact serial lots + FIFO for remaining qty
export async function transferLotsFifo(
  tx,
  {
    sourceStockId,
    targetStockId,
    targetBranchId,
    targetZoneId,
    productId,
    targetPurpose,
    quantity,
    serialNumbers = [],
  },
) {
  let remaining = quantity;
  let totalMovedCost = 0;

  // Map of serialNumber -> destination lotId & unitCost to update at the end
  const serialLotUpdates = [];
  // Serial without a link source lot yet (assigned during the FIFO loop below)
  const unlinkedSerials = [];

  // 1. If serials were specified, deduct from their exact source lots first
  if (serialNumbers.length > 0) {
    const serialItems = await tx.inventorySerialItem.findMany({
      where: {
        productId,
        serialNumber: { in: serialNumbers },
      },
      include: { lot: true },
    });

    const byLotId = new Map();
    for (const item of serialItems) {
      if (
        item.lot &&
        item.lot.stockId === sourceStockId &&
        item.lot.quantity > 0
      ) {
        const entry = byLotId.get(item.lot.id) ?? {
          lot: item.lot,
          serials: [],
        };
        entry.serials.push(item.serialNumber);
        byLotId.set(item.lot.id, entry);
      } else {
        unlinkedSerials.push(item.serialNumber);
      }
    }

    for (const { lot, serials } of byLotId.values()) {
      const take = Math.min(serials.length, lot.quantity, remaining);
      if (take <= 0) continue;

      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { quantity: { decrement: take } },
      });

      const destLot = await tx.inventoryLot.create({
        data: {
          stockId: targetStockId,
          branchId: targetBranchId,
          zoneId: targetZoneId,
          productId,
          purpose: targetPurpose,
          lotCode: lot.lotCode,
          unitCost: lot.unitCost,
          initialQty: take,
          quantity: take,
          receivedAt: lot.receivedAt,
        },
      });

      for (const sn of serials.slice(0, take)) {
        serialLotUpdates.push({
          serialNumber: sn,
          lotId: destLot.id,
          unitCost: lot.unitCost,
        });
      }
      for (const sn of serials.slice(take)) {
        unlinkedSerials.push(sn);
      }

      totalMovedCost += Number(lot.unitCost) * take;
      remaining -= take;
    }
  }

  // 2. Deduct any remaining quantity using FIFO (oldest receivedAt first)
  if (remaining > 0) {
    const sourceLots = await tx.inventoryLot.findMany({
      where: {
        stockId: sourceStockId,
        quantity: { gt: 0 },
      },
      orderBy: [{ receivedAt: "asc" }, { createdAt: "asc" }],
    });

    for (const lot of sourceLots) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, lot.quantity);

      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { quantity: { decrement: take } },
      });

      const destLot = await tx.inventoryLot.create({
        data: {
          stockId: targetStockId,
          branchId: targetBranchId,
          zoneId: targetZoneId,
          productId,
          purpose: targetPurpose,
          lotCode: lot.lotCode,
          unitCost: lot.unitCost,
          initialQty: take,
          quantity: take,
          receivedAt: lot.receivedAt,
        },
      });

      // Attached any unlinked serials to this destination lot
      const assignCount = Math.min(unlinkedSerials.length, take);
      for (let i = 0; i < assignCount; i++) {
        const sn = unlinkedSerials.shift();
        serialLotUpdates.push({
          serialNumber: sn,
          lotId: destLot.id,
          unitCost: lot.unitCost,
        });
      }

      totalMovedCost += Number(lot.unitCost) * take;
      remaining -= take;
    }
  }

  // 3. Update lotId & unitCost on moved serial items
  for (const upd of serialLotUpdates) {
    await tx.inventorySerialItem.update({
      where: {
        productId_serialNumber: {
          productId,
          serialNumber: upd.serialNumber,
        },
      },
      data: {
        lotId: upd.lotId,
        unitCost: upd.unitCost,
      },
    });
  }

  const totalCost = round2(totalMovedCost);
  const weightedUnitCost = quantity > 0 ? round2(totalCost / quantity) : null;

  return { totalCost, weightedUnitCost };
}

// Assign in-place registered serial numbers to the oldest lots with unlinked capacity
export async function assignSerialsToOldestLots(tx, stockId, serialNumbers) {
  const lots = await tx.inventoryLot.findMany({
    where: { stockId, quantity: { gt: 0 } },
    orderBy: [{ receivedAt: "asc" }, { createdAt: "asc" }],
    include: {
      _count: {
        select: {
          serialItems: { where: { status: "IN_STOCK" } },
        },
      },
    },
  });

  const assignments = [];
  let idx = 0;

  for (const lot of lots) {
    const freeSlots = Math.max(0, lot.quantity - lot._count.serialItems);
    for (let i = 0; i < freeSlots && idx < serialNumbers.length; i++) {
      assignments.push({
        serialNumber: serialNumbers[idx],
        lotId: lot.id,
        unitCost: lot.unitCost,
      });
      idx++;
    }
    if (idx >= serialNumbers.length) break;
  }

  // Fallback if all slots were already linked
  while (idx < serialNumbers.length) {
    const fallbackLot = lots[lots.length - 1];
    assignments.push({
      serialNumber: serialNumbers[idx],
      lotId: fallbackLot?.id ?? null,
      unitCost: fallbackLot?.unitCost ?? null,
    });
    idx++;
  }

  return assignments;
}

// Deduct lots using exact serial lots + FIFO without creating destination lotS (for write-offs / sales)
export async function deductLotsFifo(
  tx,
  { sourceStockId, productId, quantity, serialNumbers = [] },
) {
  let remaining = quantity;
  let totalDeductedCost = 0;

  // 1. Deduct from exact source lots of specified serial numbers first
  if (serialNumbers.length > 0) {
    const serialItems = await tx.inventorySerialItem.findMany({
      where: {
        productId,
        serialNumber: { in: serialNumbers },
      },
      include: { lot: true },
    });

    const byLotId = new Map();
    for (const item of serialItems) {
      if (
        item.lot &&
        item.lot.stockId === sourceStockId &&
        item.lot.quantity > 0
      ) {
        const entry = byLotId.get(item.lot.id) ?? { lot: item.lot, count: 0 };
        entry.count += 1;
        byLotId.set(item.lot.id, entry);
      }
    }

    for (const { lot, count } of byLotId.values()) {
      const take = Math.min(count, lot.quantity, remaining);
      if (take <= 0) continue;

      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { quantity: { decrement: take } },
      });

      totalDeductedCost += Number(lot.unitCost) * take;
      remaining -= take;
    }
  }

  // 2. Deduct any remaining quantity using FIFO (oldest receivedAt first)
  if (remaining > 0) {
    const sourceLots = await tx.inventoryLot.findMany({
      where: {
        stockId: sourceStockId,
        quantity: { gt: 0 },
      },
      orderBy: [{ receivedAt: "asc" }, { createdAt: "asc" }],
    });

    for (const lot of sourceLots) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, lot.quantity);

      await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { quantity: { decrement: take } },
      });

      totalDeductedCost += Number(lot.unitCost) * take;
      remaining -= take;
    }
  }

  const totalCost = round2(totalDeductedCost);
  const weightedUnitCost = quantity > 0 ? round2(totalCost / quantity) : null;

  return { totalCost, weightedUnitCost };
}
