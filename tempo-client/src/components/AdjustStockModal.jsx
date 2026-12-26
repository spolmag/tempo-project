import { useState, useEffect, useMemo } from "react";
import { adjustStock, fetchSerialItems } from "../services/inventory.js";
import {
  STOCK_PURPOSES,
  stockPurposeLabel,
  branchName,
  zoneName,
  productName,
  productUnit,
  serialTrackingShortLabel,
} from "../lib/userLabels.js";
import { buildTreeList, isZoneGroup } from "../lib/tree.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "⚖️ ปรับยอดสต็อก / ตัดจำหน่าย (เฉพาะแอดมินผู้ดูแลระบบ)",
    standaloneTitle: "⚖️ ปรับยอดสต็อก / พบสินค้าเกิน (เฉพาะแอดมินผู้ดูแลระบบ)",
    standaloneHint:
      "สำหรับปรับเพิ่มสต็อกสินค้าที่ตรวจพบจำนวนเพิ่มจากสต็อกปกติ (การปรับลดสต็อกสินค้า ให้คลิกเลือก ⚖️ ปรับยอดจากแถวของสินค้ารุ่นนั้นๆ)",
    availableLabel: "จำนวนในสต็อก",
    zoneLabel: "โซน / ห้อง",
    selectZone: "-- เลือกโซน / ห้อง --",
    productLabel: "ค้นหา-เลือกสินค้า",
    productSearchPlaceholder:
      "พิมพ์รหัสสินค้า, ชื่อสินค้า, บาร์โค้ด, ยี่ห้อ...",
    noProductMatch: "ไม่พบสินค้าที่ตรงกับคำค้นหา",
    purposeLabel: "วัตถุประสงค์สต็อก",
    directionLabel: "ประเภทการปรับยอด",
    decreaseBtn: "➖ ตัดสต็อก / ชำรุด / สูญหาย",
    increaseBtn: "➕ เพิ่มสต็อก / เช็คพบสินค้าเพิ่ม",
    qtyLabel: "จำนวนที่ต้องการปรับ",
    unitCostLabel: "ราคาทุนต่อหน่วย (ไม่บังคับระบุ)",
    unitCostHint: "ไม่ต้องระบุ กรณีใช้ราคาทุนสินค้าในระบบ",
    selectSerialsLabel: "เลือกหมายเลขเครื่องที่ต้องการตัดจำหน่าย",
    loadingSerials: "โหลดหมายเลขเครื่อง...",
    noSerials: "ไม่มีสินค้าระบุหมายเลขเครื่องในโซนนี้",
    atSaleDecreaseHint:
      "เลือกหมายเลขเครื่องในรายการเพื่อตัดจำหน่าย หรือไม่เลือกในกรณีตัดแบบไม่ระบุหมายเลขเครื่อง",
    addSerialsLabel: "หมายเลขเครื่องที่พบเพิ่ม (1 หมายเลขเครื่องต่อ 1 บรรทัด)",
    addSerialsOptionalHint:
      "ไม่บังคับสำหรับสินค้าที่รับเข้าได้แบบไม่ต้องระบุหมายเลขเครื่อง",
    addSerialsPlaceholder:
      "พิมพ์หรือสแกนหมายเลขเครื่อง (1 หมายเลขเครื่องต่อ 1 บรรทัด)",
    noteLabel: "เหตุผลการปรับสต็อก (ต้องระบุ)",
    notePlaceholderDecrease: "ต.ย. สินค้าแตกหัก-ชำรุด, หนังสือโดนน้ำ",
    notePlaceholderIncrease: "ต.ย. พบสินค้าเกินจากการเช็คสต็อก",
    cancel: "ยกเลิก",
    submitDecrease: "ยืนยันตัดสต็อก",
    submitIncrease: "ยืนยันเพิ่มสต็อก",
    saving: "กำลังบันทึก...",
    auditWarning:
      "การปรับยอดสต็อกจะถูกบันทึกในระบบเพื่อการตรวจสอบ (Audit) กรุณาตรวจสอบความถูกต้องของสินค้า จำนวน และหมายเลขเครื่องก่อนยืนยันปรับสต็อก",
  },
  en: {
    title: "⚖️ Stock Adjustment / Write-Off (Admin)",
    standaloneTitle: "⚖️ Add Found / Zero-Qty Stock (Admin)",
    standaloneHint:
      "Use this to add 0-qty or newly found stock into a zone. (To decrease/write off existing stock, click ⚖️ Adjust on that stock row.)",
    availableLabel: "Available",
    zoneLabel: "Target Zone / Room",
    selectZone: "-- Select zone / room --",
    productLabel: "Search & Select Product",
    productSearchPlaceholder: "Type code, barcode, brand, or product name...",
    noProductMatch: "No matching products found",
    purposeLabel: "Stock purpose",
    directionLabel: "Adjustment Type",
    decreaseBtn: "➖ Decrease / Write-Off",
    increaseBtn: "➕ Increase / Found Stock",
    qtyLabel: "Quantity to adjust",
    unitCostLabel: "Unit Cost (Optional)",
    unitCostHint: "Leave blank to use product's default cost price",
    selectSerialsLabel: "Select Serial Number(s) to write off",
    loadingSerials: "Loading serial numbers...",
    noSerials: "No registered serial numbers in this zone",
    atSaleDecreaseHint:
      "Check S/N(s) above to write off registered units, or leave unchecked to adjust unregistered bulk stock(unregistered:",
    addSerialsLabel: "New Serial Number(s) found (1 per line)",
    addSerialsOptionalHint:
      "Optional for AT_SALE items (leave blank for bulk stock)",
    addSerialsPlaceholder: "Type or scan S/N, one per line",
    noteLabel: "Audit Reason (Required)",
    notePlaceholderDecrease:
      "e.g. Water-damaged books / Broken instrument write-off",
    notePlaceholderIncrease: "e.g. Monthly stocktake found extra unit",
    cancel: "Cancel",
    submitDecrease: "Confirm Write-Off",
    submitIncrease: "Confirm Add Stock",
    saving: "Saving...",
    auditWarning:
      "All stock adjustments are permanently logged for audit purposes. Please verify the product, quantity, and serial numbers before confirming.",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

export default function AdjustStockModal({
  open = false,
  stock = null,
  branch = null,
  zones = [],
  products = [],
  lang,
  onClose,
  onSuccess,
}) {
  const isOpen = Boolean(stock) || Boolean(open && branch);
  if (!isOpen) return null;

  return (
    <AdjustStockModalInner
      key={stock ? stock.id : `standalone-${branch?.id ?? "none"}`}
      stock={stock}
      branch={branch}
      zones={zones}
      products={products}
      lang={lang}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function AdjustStockModalInner({
  stock,
  branch,
  zones,
  products,
  lang,
  onClose,
  onSuccess,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const isRowMode = Boolean(stock);

  // Standalone mode pickers
  const [zoneId, setZoneId] = useState(stock?.zoneId ?? "");
  const [productId, setProductId] = useState(stock?.productId ?? "");
  const [productQuery, setProductQuery] = useState("");
  const [purpose, setPurpose] = useState(stock?.purpose ?? "FOR_SALE");

  // Row mode default to DECREASE; Standalone mode is always INCREASE
  const [direction, setDirection] = useState(
    isRowMode ? "DECREASE" : "INCREASE",
  );
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState(
    stock?.product?.costPrice !== null &&
      stock?.product?.costPrice !== undefined
      ? String(stock.product.costPrice)
      : "",
  );
  const [note, setNote] = useState("");

  // Serials for DECREASE (row mode only)
  const [existingSerials, setExistingSerials] = useState([]);
  const [loadingSerials, setLoadingSerials] = useState(
    isRowMode && stock.product.serialTracking !== "NONE",
  );
  const [selectedSerials, setSelectedSerials] = useState([]);

  // Serials for INCREASE (type/scan new S/Ns)
  const [newSerialText, setNewSerialText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  const leafProducts = useMemo(
    () =>
      products.filter((p) => !p.isGroup && (p._count?.subProducts ?? 0) === 0),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return leafProducts.slice(0, 40);
    return leafProducts
      .filter((p) =>
        [p.code, p.barcode, p.brand, p.nameTh, p.nameEn]
          .filter(Boolean)
          .some((val) => val.toLowerCase().includes(q)),
      )
      .slice(0, 40);
  }, [leafProducts, productQuery]);

  const activeProduct = useMemo(
    () =>
      isRowMode
        ? stock.product
        : (leafProducts.find((p) => p.id === productId) ?? null),
    [isRowMode, stock, leafProducts, productId],
  );

  const tracking = activeProduct?.serialTracking ?? "NONE";

  useEffect(() => {
    if (!isRowMode || tracking === "NONE") return;
    let cancelled = false;
    fetchSerialItems({
      branchId: stock.branchId,
      zoneId: stock.zoneId,
      productId: stock.productId,
      purpose: stock.purpose,
      status: "IN_STOCK",
    })
      .then((data) => {
        if (!cancelled) setExistingSerials(data.serialItems ?? []);
      })
      .catch(() => {
        if (!cancelled) setExistingSerials([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSerials(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isRowMode, stock, tracking]);

  const unRegisteredQty = isRowMode
    ? Math.max(0, stock.quantity - existingSerials.length)
    : 0;
  const maxBulkDecrease = isRowMode
    ? Math.min(stock.availableQty, unRegisteredQty)
    : 0;

  const parsedNewSerials = newSerialText
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  function handleSelectProduct(p) {
    setProductId(p.id);
    setUnitCost(
      p.costPrice !== null && p.costPrice !== undefined
        ? String(p.costPrice)
        : "",
    );
    setNewSerialText("");
    setError("");
  }

  function toggleSerial(sn) {
    setSelectedSerials((prev) =>
      prev.includes(sn) ? prev.filter((item) => item !== sn) : [...prev, sn],
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    const serialNumbers =
      tracking === "NONE"
        ? []
        : direction === "DECREASE"
          ? selectedSerials
          : parsedNewSerials;

    const payload = {
      branchId: isRowMode ? stock.branchId : branch.id,
      zoneId: isRowMode ? stock.zoneId : zoneId,
      productId: isRowMode ? stock.productId : productId,
      purpose: isRowMode ? stock.purpose : purpose,
      direction,
      quantity:
        serialNumbers.length > 0 ? serialNumbers.length : Number(quantity),
      serialNumbers,
      ...(direction === "INCREASE" && unitCost !== ""
        ? { unitCost: Number(unitCost) }
        : {}),
      note: note.trim(),
    };

    try {
      await adjustStock(payload);
      onSuccess();
    } catch (err) {
      setError(inventoryErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const showQtyInput =
    tracking === "NONE" ||
    (tracking === "AT_SALE" &&
      ((direction === "DECREASE" && selectedSerials.length === 0) ||
        (direction === "INCREASE" && parsedNewSerials.length === 0)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              {isRowMode ? t.title : t.standaloneTitle}
            </h3>
            {!isRowMode && branch && (
              <p className="text-xs text-amber-400 mt-0.5">
                🏫 {branch.code} — {branchName(branch, lang)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Audit Warning Banner */}
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
          <span className="shrink-0">⚠️</span>
          <p className="leading-relaxed">{t.auditWarning}</p>
        </div>

        {/* Row Mode: Locked Stock Summary */}
        {isRowMode ? (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1">
            <p className="font-semibold text-slate-100">
              <span className="font-mono text-amber-300 mr-1.5">
                {stock.product.code}
              </span>
              {productName(stock.product, lang)}
            </p>
            <p className="text-slate-400">
              {stock.branch.code}/{stock.zone.code} (
              {zoneName(stock.zone, lang)}){" • "}
              {stockPurposeLabel(stock.purpose, lang)} • {t.availableLabel}:{" "}
              <strong className="text-emerald-300">
                {stock.availableQty} {productUnit(stock.product, lang)}
              </strong>
            </p>
          </div>
        ) : (
          <p className="mt-3 text-[11px] text-slate-400 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5">
            💡 {t.standaloneHint}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          {/* Standalone Mode: Zone + Product + Purpose Pickers */}
          {!isRowMode && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1.5">
                    {t.zoneLabel} <span className="text-amber-400">*</span>
                  </span>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">{t.selectZone}</option>
                    {orderedZones.map((z) => {
                      const isGroup = isZoneGroup(z);
                      return (
                        <option key={z.id} value={z.id} disabled={isGroup}>
                          {"\u00A0\u00A0\u00A0".repeat(z.depth)}
                          {z.depth > 0 ? "↳ " : ""}
                          {isGroup ? "📁 " : "🚪 "}
                          {z.code} — {zoneName(z, lang)}
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1.5">
                    {t.purposeLabel} <span className="text-amber-400">*</span>
                  </span>
                  <select
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className={inputClass}
                  >
                    {STOCK_PURPOSES.map((p) => (
                      <option key={p} value={p}>
                        {stockPurposeLabel(p, lang)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div>
                <span className="block text-xs text-slate-400 mb-1.5">
                  {t.productLabel} <span className="text-amber-400">*</span>
                </span>
                <input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder={t.productSearchPlaceholder}
                  className={inputClass}
                />
                <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 divide-y divide-slate-800/60">
                  {filteredProducts.length === 0 ? (
                    <p className="text-xs text-slate-500 px-3 py-3 text-center">
                      {t.noProductMatch}
                    </p>
                  ) : (
                    filteredProducts.map((p) => {
                      const selected = p.id === productId;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectProduct(p)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                            selected
                              ? "bg-amber-400/15 text-amber-200"
                              : "text-slate-300 hover:bg-slate-900"
                          }`}
                        >
                          <div className="truncate">
                            <span className="font-mono font-bold text-amber-400 mr-1.5">
                              {p.code}
                            </span>
                            <span>{productName(p, lang)}</span>
                            {p.brand && (
                              <span className="text-slate-500 ml-1.5">
                                ({p.brand})
                              </span>
                            )}
                          </div>
                          {p.serialTracking !== "NONE" && (
                            <span className="text-[10px] text-amber-300/80 shrink-0">
                              {serialTrackingShortLabel(p.serialTracking, lang)}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}

          {/* Row Mode: Direction Toggle */}
          {isRowMode && (
            <div>
              <span className="block text-xs text-slate-400 mb-2">
                {t.directionLabel}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDirection("DECREASE");
                    setError("");
                  }}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    direction === "DECREASE"
                      ? "border-red-500/60 bg-red-500/15 text-red-300"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t.decreaseBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection("INCREASE");
                    setError("");
                  }}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    direction === "INCREASE"
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {t.increaseBtn}
                </button>
              </div>
            </div>
          )}

          {/* DECREASE Serial Picker (Row mode only, ALWAYS / AT_SALE) */}
          {isRowMode && direction === "DECREASE" && tracking !== "NONE" && (
            <div>
              <span className="block text-xs text-slate-400 mb-2">
                {t.selectSerialsLabel}{" "}
                {selectedSerials.length > 0 && `(${selectedSerials.length})`}
              </span>
              {loadingSerials ? (
                <p className="text-xs text-slate-500">{t.loadingSerials}</p>
              ) : existingSerials.length === 0 ? (
                <p className="text-xs text-slate-500 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                  {t.noSerials}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                  {existingSerials.map((item) => {
                    const checked = selectedSerials.includes(item.serialNumber);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-mono cursor-pointer transition ${
                          checked
                            ? "border-red-500/60 bg-red-500/15 text-red-200"
                            : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSerial(item.serialNumber)}
                          className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-red-400 focus:ring-red-400"
                        />
                        <span>{item.serialNumber}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {tracking === "AT_SALE" && (
                <p className="text-[11px] text-slate-500 mt-1.5">
                  {t.atSaleDecreaseHint} {unRegisteredQty}
                </p>
              )}
            </div>
          )}

          {/* INCREASE New Serials Input (ALWAYS / AT_SALE) */}
          {direction === "INCREASE" && activeProduct && tracking !== "NONE" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.addSerialsLabel}{" "}
                {tracking === "ALWAYS" && (
                  <span className="text-amber-400">*</span>
                )}
                {parsedNewSerials.length > 0 && ` (${parsedNewSerials.length})`}
              </span>
              <textarea
                rows={3}
                value={newSerialText}
                onChange={(e) => setNewSerialText(e.target.value)}
                placeholder={t.addSerialsPlaceholder}
                className={`${inputClass} font-mono text-xs`}
              />
              {tracking === "AT_SALE" && (
                <span className="block text-[11px] text-slate-500 mt-1">
                  {t.addSerialsOptionalHint}
                </span>
              )}
            </label>
          )}

          {/* Quantity Input */}
          {showQtyInput && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.qtyLabel} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="1"
                max={
                  direction === "DECREASE" && isRowMode
                    ? tracking === "AT_SALE"
                      ? Math.max(1, maxBulkDecrease)
                      : stock.availableQty
                    : undefined
                }
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {/* Unit Cost Input (INCREASE only) */}
          {direction === "INCREASE" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.unitCostLabel}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder={t.unitCostHint}
                className={inputClass}
              />
            </label>
          )}

          {/* Mandatory Reason / Note */}
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.noteLabel} <span className="text-amber-400">*</span>
            </span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                direction === "DECREASE"
                  ? t.notePlaceholderDecrease
                  : t.notePlaceholderIncrease
              }
              className={inputClass}
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2 rounded-xl text-xs font-semibold disabled:opacity-50 transition cursor-pointer ${
                direction === "DECREASE"
                  ? "bg-red-500 text-white hover:bg-red-400"
                  : "bg-emerald-400 text-slate-950 hover:bg-emerald-300"
              }`}
            >
              {submitting
                ? t.saving
                : direction === "DECREASE"
                  ? t.submitDecrease
                  : t.submitIncrease}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
