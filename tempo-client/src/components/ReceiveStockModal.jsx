import { useState, useMemo } from "react";
import {
  STOCK_PURPOSES,
  stockPurposeLabel,
  branchName,
  zoneName,
  productName,
  productCategoryLabel,
} from "../lib/userLabels.js";
import { buildTreeList, isProductGroup, isZoneGroup } from "../lib/tree.js";
import { receiveStock } from "../services/inventory.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "➕ รับสินค้าเข้าคลัง",
    branch: "สาขาที่รับเข้า",
    product: "สินค้า / หนังสือเรียน",
    searchProductPlaceholder:
      "พิมพ์รหัสสินค้า, บาร์โค้ด, ยี่ห้อ หรือชื่อสินค้า...",
    noProductMatch: "ไม่พบสินค้าที่ตรงกับคำค้นหา",
    clearProduct: "เปลี่ยนสินค้า",
    zone: "โซน / ห้องที่จัดเก็บ",
    selectZone: "-- เลือกโซนรับสินค้า --",
    purpose: "วัตถุประสงค์การรับ",
    quantity: "จำนวนรับเข้า",
    serialsRequired: "หมายเลขเครื่อง (บังคับ - 1 หมายเลข / 1 บรรทัด)",
    serialsOptional: "หมายเลขเครื่อง (ไม่บังคับ - เว้นว่างกรณีรับเข้าเป็นล็อต)",
    serialsPlaceholder:
      "พิมพ์หรือสแกนหมายเลขเครื่อง 1 บรรทัดต่อ 1 เครื่อง\nN2145214\nN2145215",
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
    searchProductPlaceholder:
      "Search by code, barcode, brand, or product name...",
    noProductMatch: "No matching products found",
    clearProduct: "Change",
    zone: "Storage Zone / Room",
    selectZone: "-- Select leaf zone / shelf --",
    purpose: "Usage Purpose",
    quantity: "Quantity to Receive",
    serialsRequired: "Serial Numbers (Required - 1 serial per line)",
    serialsOptional:
      "Serial Numbers (Optional at receive - leave blank for bulk lot)",
    serialsPlaceholder: "Type or scan S/N, one per line:\nN2145214\nN2145215",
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
  const [productQuery, setProductQuery] = useState("");
  const [productMenuOpen, setProductMenuOpen] = useState(false);

  const [zoneId, setZoneId] = useState("");
  const [purpose, setPurpose] = useState("FOR_SALE");
  const [quantity, setQuantity] = useState("1");
  const [serialText, setSerialText] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [referenceCode, setReferenceCode] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Only keep leaf products (exclude category folders)
  const leafProducts = useMemo(
    () => products.filter((p) => !isProductGroup(p)),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return leafProducts.slice(0, 30);
    return leafProducts
      .filter((p) => {
        const haystack = [p.code, p.barcode, p.brand, p.nameTh, p.nameEn]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 30);
  }, [leafProducts, productQuery]);

  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  const selectedProduct = useMemo(
    () => leafProducts.find((p) => p.id === productId) || null,
    [leafProducts, productId],
  );

  const tracking = selectedProduct?.serialTracking ?? "NONE";
  const parsedSerials = useMemo(
    () => parseSerialInput(serialText),
    [serialText],
  );

  if (!open) return null;

  function handleSelectProduct(p) {
    setProductId(p.id);
    setProductQuery("");
    setProductMenuOpen(false);
    setSerialText("");
  }

  function handleClearProduct() {
    setProductId("");
    setProductQuery("");
    setSerialText("");
    setProductMenuOpen(true);
  }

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
          (tracking === "AT_SALE" && parsedSerials.length > 0)
            ? parsedSerials.length
            : Number(quantity),
        serialNumbers: tracking === "NONE" ? [] : parsedSerials,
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
                {t.branch}: {branch.code} — {branchName(branch, lang)}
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
          {/* Searchable Product Picker */}
          <div className="relative">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.product} <span className="text-amber-400">*</span>
            </span>

            {selectedProduct ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-400/10 px-3.5 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-100 truncate">
                    <span className="font-mono text-xs text-amber-300 mr-2">
                      {selectedProduct.code}
                    </span>
                    {productName(selectedProduct, lang)}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {productCategoryLabel(selectedProduct.category, lang)}
                    {selectedProduct.brand ? ` • ${selectedProduct.brand}` : ""}
                    {selectedProduct.barcode
                      ? ` • ${selectedProduct.barcode}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearProduct}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition shrink-0 cursor-pointer"
                >
                  {t.clearProduct}
                </button>
              </div>
            ) : (
              <>
                <input
                  value={productQuery}
                  onFocus={() => setProductMenuOpen(true)}
                  onBlur={() =>
                    setTimeout(() => setProductMenuOpen(false), 150)
                  }
                  onChange={(e) => {
                    setProductQuery(e.target.value);
                    setProductMenuOpen(true);
                  }}
                  placeholder={t.searchProductPlaceholder}
                  className={inputClass}
                  autoComplete="off"
                />
                {productMenuOpen && (
                  <div className="absolute z-20 mt-1.5 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950 shadow-2xl divide-y divide-slate-800/70">
                    {filteredProducts.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-slate-500">
                        {t.noProductMatch}
                      </p>
                    ) : (
                      filteredProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectProduct(p);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-slate-800/80 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-slate-100 truncate">
                              <span className="font-mono text-xs text-amber-400 mr-2">
                                {p.code}
                              </span>
                              {productName(p, lang)}
                            </p>
                            {p.brand && (
                              <span className="text-[11px] text-slate-400 shrink-0">
                                {p.brand}
                              </span>
                            )}
                          </div>
                          {p.barcode && (
                            <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                              {p.barcode}
                            </p>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>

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
                      {z.code} — {zoneName(z, lang)}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.purpose} <span className="text-amber-400">*</span>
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

          {/* Quantity (Hidden when ALWAYS, or auto-locked to S/N count when AT_SALE has serials typed) */}
          {tracking !== "ALWAYS" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.quantity} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="1"
                step="1"
                disabled={tracking === "AT_SALE" && parsedSerials.length > 0}
                value={
                  tracking === "AT_SALE" && parsedSerials.length > 0
                    ? parsedSerials.length
                    : quantity
                }
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputClass} disabled:opacity-50`}
              />
            </label>
          )}

          {/* Serial Number Textarea (Shown for ALWAYS and AT_SALE) */}
          {selectedProduct && tracking !== "NONE" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {tracking === "ALWAYS" ? t.serialsRequired : t.serialsOptional}
                {tracking === "ALWAYS" && (
                  <span className="text-amber-400"> *</span>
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
                {t.serialCountHint} <strong>{parsedSerials.length}</strong>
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
