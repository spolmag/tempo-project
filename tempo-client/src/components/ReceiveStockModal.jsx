import { useState, useMemo } from "react";
import {
  STOCK_PURPOSES,
  stockPurposeLabel,
  serialTrackingShortLabel,
  branchName,
  zoneName,
  productName,
} from "../lib/userLabels.js";
import { buildTreeList, isProductGroup, isZoneGroup } from "../lib/tree.js";
import { receiveStock } from "../services/inventory.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "➕ รับสินค้าเข้าคลัง",
    branch: "สาขาที่รับเข้า",
    product: "สินค้า / หนังสือเรียน",
    selectProduct: "-- เลือกรายการสินค้า --",
    zone: "โซน / ห้องที่จัดเก็บ",
    selectZone: "-- เลือกโซนรับสินค้า --",
    purpose: "วัตถุประสงค์การรับ",
    quantity: "จำนวนรับเข้า",
    serialsRequired: "หมายเลขเครื่อง (บังคับ - 1 หมายเลข / 1 บรรทัด)",
    serialsOptional: "หมายเลขเครื่อง (ไม่บังคับ - เว้นว่างกรณีรับเข้าเป็นล็อต)",
    serialsPlaceholder: "พิมพ์หรือสแกนหมายเลขเครื่อง ต.ย.:N2145214, N2145215",
    serialCountHint: "จำนวนที่นับได้จากหมายเลขเครื่อง:",
    unitCost: "ราคาทุนต่อหน่วย (เว้นว่างกรณีใช้ราคาทุนในระบบ)",
    referenceCode: "เลขที่เอกสารอ้างอิง (PO / Invoice)",
    referencePlaceholder: "ต.ย. PO-2026-001",
    note: "หมายเหตุ",
    cancel: "ยกเลิก",
    submit: "ยืนยันรับสินค้า",
    saving: "บันทึกข้อมูล...",
  },
  en: {
    title: "➕ Receive Stock",
    branch: "Receiving Branch",
    product: "Product / Textbook",
    selectProduct: "-- Select product item --",
    zone: "Storage Zone / Room",
    selectZone: "-- Select leaf zone / shelf --",
    purpose: "Usage Purpose",
    quantity: "Quantity to Receive",
    serialsRequired: "Serial Numbers (Required - 1 serial per line)",
    serialsOptional:
      "Serial Numbers (Optional at receive - leave blank for bulk lot)",
    serialsPlaceholder:
      "Type or scan S/N, one per line: e.g. N2145214, N2145215",
    serialCountHint: "Count from S/N list:",
    unitCost: "Unit cost (THB - leave blank to use default product cost)",
    referenceCode: "Reference No. (PO / Invoice)",
    referencePlaceholder: "e.g. PO-2026-001",
    note: "Note",
    cancel: "Cancel",
    submit: "Confirm Receive",
    saving: "Saving...",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

function parseSerialInput(text) {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export default function ReceiveStockModal({
  open,
  lang,
  branch,
  zones = [],
  products = [],
  onClose,
  onSuccess,
}) {
  const t = TEXT[lang] ?? TEXT.th;

  const [productId, setProductId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [purpose, setPurpose] = useState("FOR_SALE");
  const [quantity, setQuantity] = useState("1");
  const [serialText, setSerialText] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const orderedProducts = useMemo(() => buildTreeList(products), [products]);
  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId],
  );

  const tracking = selectedProduct?.serialTracking ?? "NONE";
  const parseSerials = useMemo(
    () => parseSerialInput(serialText),
    [serialText],
  );

  if (!open) return null;

  function handleZoneChange(nextZoneId) {
    setZoneId(nextZoneId);
    const z = zones.find((item) => item.id === nextZoneId);
    if (z?.type === "CLASSROOM" || z?.type === "OFFICE") {
      setPurpose("EQUIPMENT");
    } else if (z?.type === "STOCK_ROOM" || z?.type === "SHOWROOM") {
      setPurpose("FOR_SALE");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const payload = {
        branchId: branch?.id,
        zoneId,
        productId,
        purpose,
        quantity:
          tracking === "ALWAYS" ||
          (tracking === "AT_SALE" && parseSerials.length > 0)
            ? parseSerials.length
            : Number(quantity),
        serialNumbers: tracking === "NONE" ? [] : parseSerials,
        unitCost: unitCost !== "" ? Number(unitCost) : undefined,
        referenceCode: referenceCode.trim() || undefined,
        note: note.trim() || undefined,
      };

      await receiveStock(payload);
      onSuccess();
    } catch (err) {
      setError(inventoryErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-100">{t.title}</h2>
            {branch && (
              <p className="text-xs text-amber-400 mt-0.5">
                {t.branch}: {branch.code} - {branchName(branch, lang)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 text-sm px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-5" noValidate>
          {/* Product select */}
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.product} <span className="text-amber-400">*</span>
            </span>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                setSerialText("");
              }}
              className={inputClass}
            >
              <option value="">{t.selectProduct}</option>
              {orderedProducts.map((p) => {
                const isGroup = isProductGroup(p);
                return (
                  <option key={p.id} value={p.id} disabled={isGroup}>
                    {"\u00A0\u00A0\u00A0".repeat(p.depth)}
                    {p.depth > 0 ? "↳ " : ""}
                    {isGroup ? "📁 " : "📦 "}
                    {p.code} - {productName(p, lang)}
                    {!isGroup
                      ? `[${serialTrackingShortLabel(p.serialTracking, lang)}]`
                      : ""}
                  </option>
                );
              })}
            </select>
          </label>

          {/* Zone & Purpose */}
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.zone} <span className="text-amber-400">*</span>
              </span>
              <select
                value={zoneId}
                onChange={(e) => handleZoneChange(e.target.value)}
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
                      {z.code} - {zoneName(z, lang)}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.purpose}
                <span className="text-amber-400">*</span>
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

          {/* Quantity (Hidden when ALWAYS, or disabled when AT_SALE has serials typed) */}
          {tracking !== "ALWAYS" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.quantity} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="1"
                step="1"
                disabled={tracking === "AT_SALE" && parseSerials.length > 0}
                value={
                  tracking === "AT_SALE" && parseSerials.length > 0
                    ? parseSerials.length
                    : quantity
                }
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputClass} disabled:opacity-50`}
              />
            </label>
          )}

          {/* Serial Number Textarea (Show for ALWAYS and AT_SALE) */}
          {selectedProduct && tracking !== "NONE" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {tracking === "ALWAYS" ? t.serialsRequired : t.serialsOptional}
                {tracking === "ALWAYS" && (
                  <span className="text-amber-400">*</span>
                )}
              </span>
              <textarea
                rows={4}
                value={serialText}
                onChange={(e) => setSerialText(e.target.value)}
                placeholder={t.serialsPlaceholder}
                className={`${inputClass} font-mono text-xs`}
              />
              <span className="block text-xs text-amber-400/90 mt-1">
                {t.serialCountHint} <strong>{parseSerials.length}</strong>
              </span>
            </label>
          )}

          {/* Optional Cost & Reference */}
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.unitCost}
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
                placeholder={
                  selectedProduct?.costPrice != null
                    ? String(selectedProduct.costPrice)
                    : ""
                }
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.referenceCode}
              </span>
              <input
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder={t.referencePlaceholder}
                className={inputClass}
              />
            </label>
          </div>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.note}
            </span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={inputClass}
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? t.saving : t.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
