import { useState, useEffect, useMemo } from "react";
import {
  STOCK_PURPOSES,
  stockPurposeLabel,
  branchName,
  zoneName,
  productName,
  productUnit,
} from "../lib/userLabels.js";
import { buildTreeList, isZoneGroup } from "../lib/tree.js";
import {
  fetchInventoryOptions,
  createTransferRequest,
} from "../services/inventory.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "🚚 ขอโอนสินค้าต่างสาขา",
    sourceLabel: "สาขาต้นทาง",
    targetLabel: "สาขาปลายทาง",
    available: "พร้อมโอน",
    targetZone: "โซน / ห้องที่จะรับเข้า",
    selectZone: "-- เลือกโซนปลายทาง --",
    loadingZones: "กำลังโหลดโซนสาขาปลายทาง...",
    targetPurpose: "วัตถุประสงค์การโอน",
    quantity: "จำนวนขอโอน",
    reason: "เหตุผลการโอน",
    reasonPlaceholder: "ต.ย. ลูกค้าสั่งซื้อ / นำมาใช้ในห้องเรียน",
    cancel: "ยกเลิก",
    submit: "ส่งคำขอโอน",
    saving: "กำลังส่งคำขอ...",
  },
  en: {
    title: "🚚 Request Inter-Branch Stock Transfer",
    sourceLabel: "Source Branch (Sender)",
    targetLabel: "Target Branch (Requester)",
    available: "Available",
    targetZone: "Destination Zone / Room (Your Branch)",
    selectZone: "-- Select destination zone --",
    loadingZones: "Loading destination branch zones...",
    targetPurpose: "Destination Usage Purpose",
    quantity: "Quantity to Request",
    reason: "Reason for transfer",
    reasonPlaceholder: "e.g. Customer order / Classroom replacement",
    cancel: "Cancel",
    submit: "Submit Transfer Request",
    saving: "Submitting...",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

export default function RequestTransferModal({
  stock, // Source branch InventoryStock row (null = closed)
  targetBranch, // User active requesting branch
  lang,
  onClose,
  onSuccess,
}) {
  if (!stock || !targetBranch) return null;

  return (
    <RequestTransferModalInner
      key={`${stock.id}-${targetBranch.id}`}
      stock={stock}
      targetBranch={targetBranch}
      lang={lang}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function RequestTransferModalInner({
  stock,
  targetBranch,
  lang,
  onClose,
  onSuccess,
}) {
  const t = TEXT[lang] ?? TEXT.th;

  const [targetZones, setTargetZones] = useState([]);
  const [loadingZones, setLoadingZones] = useState(true);
  const [targetZoneId, setTargetZoneId] = useState("");
  const [targetPurpose, setTargetPurpose] = useState(stock.purpose);
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchInventoryOptions(targetBranch.id)
      .then((data) => {
        if (!cancelled) setTargetZones(data.zones ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(inventoryErrorMessage(err, lang));
      })
      .finally(() => {
        if (!cancelled) setLoadingZones(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetBranch.id, lang]);

  const orderedTargetZones = useMemo(
    () => buildTreeList(targetZones),
    [targetZones],
  );

  function handleZoneChange(nextZoneId) {
    setTargetZoneId(nextZoneId);
    const z = targetZones.find((item) => item.id === nextZoneId);
    if (z?.type === "CLASSROOM" || z?.type === "OFFICE") {
      setTargetPurpose("EQUIPMENT");
    } else if (z?.type === "STOCK_ROOM" || z?.type === "SHOWROOM") {
      setTargetPurpose("FOR_SALE");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      await createTransferRequest({
        sourceBranchId: stock.branchId,
        sourceZoneId: stock.zoneId,
        sourcePurpose: stock.purpose,
        targetBranchId: targetBranch.id,
        targetZoneId,
        targetPurpose,
        productId: stock.productId,
        quantity: Number(quantity),
        reason: reason.trim() || undefined,
      });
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
            <p className="text-xs text-amber-400 mt-1">
              {stock.product.code} — {productName(stock.product, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 text-sm px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Route Summary Banner */}
        <div className="mt-4 grid sm:grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
          <div>
            <p className="text-slate-500">{t.sourceLabel}</p>
            <p className="font-semibold text-slate-200 mt-0.5">
              {stock.branch.code} — {branchName(stock.branch, lang)}
            </p>
            <p className="text-slate-400 mt-0.5">
              {stock.zone.code} ({stockPurposeLabel(stock.purpose, lang)}) •{" "}
              <span className="text-emerald-300 font-semibold">
                {t.available}: {stock.availableQty}{" "}
                {productUnit(stock.product, lang)}
              </span>
            </p>
          </div>
          <div>
            <p className="text-slate-500">{t.targetLabel}</p>
            <p className="font-semibold text-amber-300 mt-0.5">
              🏫 {targetBranch.code} — {branchName(targetBranch, lang)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-5" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.targetZone} <span className="text-amber-400">*</span>
              </span>
              {loadingZones ? (
                <p className="text-xs text-slate-500 py-2.5">
                  {t.loadingZones}
                </p>
              ) : (
                <select
                  value={targetZoneId}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{t.selectZone}</option>
                  {orderedTargetZones.map((z) => {
                    const isGroup = isZoneGroup(z);
                    return (
                      <option key={z.id} value={z.id} disabled={isGroup}>
                        {"\u00A0\u00A0\u00A0".repeat(z.depth)}
                        {z.depth > 0 ? "↳ " : ""}
                        {isGroup ? "📁 " : "🚪"}
                        {z.code} — {zoneName(z, lang)}
                      </option>
                    );
                  })}
                </select>
              )}
            </label>

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.targetPurpose} <span className="text-amber-400">*</span>
              </span>
              <select
                value={targetPurpose}
                onChange={(e) => setTargetPurpose(e.target.value)}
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

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.quantity} <span className="text-amber-400">*</span>
            </span>
            <input
              type="number"
              min="1"
              max={stock.availableQty}
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.reason}
            </span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t.reasonPlaceholder}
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
              disabled={submitting || loadingZones}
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
