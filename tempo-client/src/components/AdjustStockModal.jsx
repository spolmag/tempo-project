import { useState, useEffect } from "react";
import { adjustStock, fetchSerialItems } from "../services/inventory.js";
import {
  productName,
  productUnit,
  stockPurposeLabel,
  zoneName,
} from "../lib/userLabels.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "⚖️ ปรับยอดสต็อก / ตัดจำหน่าย (เฉพาะแอดมินผู้ดูแลระบบ)",
    availableLabel: "จำนวนในสต็อก",
    directionLabel: "ประเภทการปรับยอด",
    decreaseBtn: "➖ ตัดสต็อก / ชำรุด / สูญหาย",
    increaseBtn: "➕ เพิ่มสต็อก / ตรวจพบนับเกิน",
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
  },
  en: {
    title: "⚖️ Stock Adjustment / Write-Off (Admin)",
    availableLabel: "Available",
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
      "Check S/N(s) above to write off registered units, or leave unchecked to adjust to adjust unregistered bulk stock(unregistered:",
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
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

export default function AdjustStockModal({ stock, lang, onClose, onSuccess }) {
  if (!stock) return null;
  return (
    <AdjustStockModalInner
      key={stock.id}
      stock={stock}
      lang={lang}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function AdjustStockModalInner({ stock, lang, onClose, onSuccess }) {
  const t = TEXT[lang] ?? TEXT.th;
  const tracking = stock.product.serialTracking; // "NONE" | "AT_SALE" | "ALWAYS"

  const [direction, setDirection] = useState("DECREASE");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState(
    stock.product.costPrice !== null && stock.product.costPrice !== undefined
      ? String(stock.product.costPrice)
      : "",
  );
  const [note, setNote] = useState("");

  // Serials for DECREASE (pick from existing IN_STOCK)
  const [existingSerials, setExistingSerials] = useState([]);
  const [loadingSerials, setLoadingSerials] = useState(tracking !== "NONE");
  const [selectedSerials, setSelectedSerials] = useState([]);

  // Serials for INCREASE (type/scan new S/N)
  const [newSerialText, setNewSerialText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (tracking === "NONE") return;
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
  }, [stock, tracking]);

  const unRegisteredQty = Math.max(0, stock.quantity - existingSerials.length);
  const maxBulkDecrease = Math.min(stock.availableQty, unRegisteredQty);

  const parsedNewSerials = newSerialText
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  function toggleSerials(sn) {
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
      branchId: stock.branchId,
      zoneId: stock.zoneId,
      productId: stock.productId,
      purpose: stock.purpose,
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
          <h3 className="text-base font-bold text-slate-100">{t.title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Stock Summary */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1">
          <p className="font-semibold text-slate-100">
            <span className="font-mono text-amber-300 mr-1.5">
              {stock.product.code}
            </span>
            {productName(stock.product, lang)}
          </p>
          <p className="text-slate-400">
            {stock.branch.code}/{stock.zone.code} ({zoneName(stock.zone, lang)})
            • {stockPurposeLabel(stock.purpose, lang)} • {t.availableLabel}:{" "}
            <strong className="text-emerald-300">
              {stock.availableQty} {productUnit(stock.product, lang)}
            </strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          {/* Direction Toggle */}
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

          {/* DECREASE Serial Picker (ALWAYS 8 AT_SALE) */}
          {direction === "DECREASE" && tracking !== "NONE" && (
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
                          onChange={() => toggleSerials(item.serialNumber)}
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
          {direction === "INCREASE" && tracking !== "NONE" && (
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
                  direction === "DECREASE"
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
