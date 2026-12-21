import { useState, useEffect, useMemo } from "react";
import {
  stockPurposeLabel,
  zoneName,
  productName,
  productUnit,
} from "../lib/userLabels.js";
import { buildTreeList, isZoneGroup } from "../lib/tree.js";
import {
  fetchInventoryOptions,
  fetchSerialItems,
  approveTransferRequest,
} from "../services/inventory.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "✅ อนุมัติโอนสินค้าออก",
    requestNo: "เลขที่คำขอโอน",
    route: "เส้นทาง",
    quantity: "จำนวนขอโอน",
    sourceZone: "โซนตัดสต็อกสินค้า",
    selectZone: "-- เลือกโซน --",
    loadingZones: "โหลดโซนต้นทาง...",
    existingSerials: "เลือกสินค้าจากหมายเลขเครื่อง",
    loadingSerials: "โหลดหมายเลขเครื่อง...",
    noExistingSerials: "ไม่มีบันทึกหมายเลขเครื่องในโซนนี้",
    newSerialsLabel: "หรือระบุหมายเลขเครื่องใหม่ (1 หมายเลขเครื่อง / แถว)",
    newSerialsPlaceholder:
      "พิมพ์หรือสแกนหมายเลขเครื่อง (1 หมายเลขเครื่อง / แถว)",
    serialCountHint: "จำนวนหมายเลขเครื่องที่เลือก",
    serialMustMatchHint: "ต้องระบุให้ครบตามจำนวนขอโอน",
    cancel: "ยกเลิก",
    submit: "ยืนยันอนุมัติโอนสินค้า",
    saving: "อนุมัติ...",
  },
  en: {
    title: "✅ Approve Outgoing Transfer (Source Branch)",
    requestNo: "Request No.",
    route: "Route",
    quantity: "Requested Quantity",
    sourceZone: "Source Zone to Deduct From",
    selectZone: "-- Select source zone --",
    loadingZones: "Loading source branch zones...",
    existingSerials: "Select Serial Number(s) from Source Zone",
    loadingSerials: "Loading serial numbers...",
    noExistingSerials: "No registered serial numbers in this source zone",
    newSerialsLabel: "Or enter new Serial Number(s) from bulk lot (1 per line)",
    newSerialsPlaceholder: "Type or scan S/N, one per line",
    serialCountHint: "Selected / entered S/N count",
    serialMustMatchHint: "Must match the requested quantity",
    cancel: "Cancel",
    submit: "Confirm Source Approval",
    saving: "Approving...",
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

export default function ApproveTransferModal({
  transfer, // StockTransferRequest row (null = closed)
  lang,
  onClose,
  onSuccess,
}) {
  if (!transfer) return null;

  return (
    <ApproveTransferModalInner
      key={transfer.id}
      transfer={transfer}
      lang={lang}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function ApproveTransferModalInner({ transfer, lang, onClose, onSuccess }) {
  const t = TEXT[lang] ?? TEXT.th;
  const tracking = transfer.product.serialTracking;

  const [sourceZones, setSourceZones] = useState([]);
  const [loadingZones, setLoadingZones] = useState(true);
  const [sourceZoneId, setSourceZoneId] = useState(transfer.sourceZoneId ?? "");

  const [existingSerials, setExistingSerials] = useState([]);
  const [loadingSerials, setLoadingSerials] = useState(
    Boolean(transfer.sourceZoneId && tracking !== "NONE"),
  );
  const [selectedSerials, setSelectedSerials] = useState([]);
  const [newSerialText, setNewSerialText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Load source branch zones
  useEffect(() => {
    let cancelled = false;
    fetchInventoryOptions(transfer.sourceBranchId)
      .then((data) => {
        if (!cancelled) setSourceZones(data.zones ?? []);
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
  }, [transfer.sourceBranchId, lang]);

  // load IN_STOCK serial items for the chosen sourceZoneId
  useEffect(() => {
    if (!sourceZoneId || tracking === "NONE") return;

    let cancelled = false;
    fetchSerialItems({
      branchId: transfer.sourceBranchId,
      zoneId: sourceZoneId,
      productId: transfer.productId,
      purpose: transfer.sourcePurpose,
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
  }, [
    sourceZoneId,
    tracking,
    transfer.sourceBranchId,
    transfer.productId,
    transfer.sourcePurpose,
  ]);

  const orderedZones = useMemo(() => buildTreeList(sourceZones), [sourceZones]);

  const parseNewSerials = parseSerialInput(newSerialText);
  const combinedSerials = [...selectedSerials, ...parseNewSerials];
  const requiresSerial =
    tracking === "ALWAYS" ||
    (tracking === "AT_SALE" && transfer.targetPurpose === "EQUIPMENT");

  function handleZoneChange(nextZoneId) {
    setSourceZoneId(nextZoneId);
    setSelectedSerials([]);
    setExistingSerials([]);
    if (nextZoneId && tracking !== "NONE") {
      setLoadingSerials(true);
    } else {
      setLoadingSerials(false);
    }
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

    try {
      await approveTransferRequest(transfer.id, {
        side: "SOURCE",
        sourceZoneId,
        serialNumbers: tracking === "NONE" ? [] : combinedSerials,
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
            <p className="text-xs text-amber-400 font-mono mt-0.5">
              {t.requestNo}: {transfer.requestNo}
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

        {/* Summary Banner */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1.5">
          <p className="font-semibold text-slate-100">
            <span className="font-mono text-amber-300 mr-1.5">
              {transfer.product.code}
            </span>
            {productName(transfer.product, lang)}
            <span className="ml-2 text-emerald-300 font-bold">
              ×{transfer.quantity} {productUnit(transfer.product, lang)}
            </span>
          </p>
          <p className="text-slate-300">
            {t.route}:{" "}
            <span className="text-slate-200">
              {transfer.sourceBranch.code} (
              {stockPurposeLabel(transfer.sourcePurpose, lang)})
            </span>
            <span className="mx-1.5 text-amber-400">➔</span>
            <span className="text-amber-300">
              {transfer.targetBranch.code} / {transfer.targetZone.code} (
              {stockPurposeLabel(transfer.targetPurpose, lang)})
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-5" noValidate>
          {/* Source zone select */}
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.sourceZone} <span className="text-amber-400"> *</span>
            </span>
            {loadingZones ? (
              <p className="text-xs text-slate-500 py-2">{t.loadingZones}</p>
            ) : (
              <select
                value={sourceZoneId}
                onChange={(e) => handleZoneChange(e.target.value)}
                className={inputClass}
              >
                <option value="">{t.selectZone}</option>
                {orderedZones.map((z) => {
                  const isGruop = isZoneGroup(z);
                  return (
                    <option key={z.id} value={z.id} disabled={isGruop}>
                      {"\u00A0\u00A0\u00A0".repeat(z.depth)}
                      {z.depth > 0 ? "↳ " : ""}
                      {isGruop ? "📁 " : "🚪 "}
                      {z.code} — {zoneName(z, lang)}
                    </option>
                  );
                })}
              </select>
            )}
          </label>

          {/* Serial Selection for ALWAYS or AT_SALE */}
          {tracking !== "NONE" && sourceZoneId && (
            <div className="space-y-3">
              <div>
                <span className="block text-xs text-slate-400 mb-1.5">
                  {t.existingSerials}
                  {requiresSerial && <span className="text-amber-400">*</span>}
                </span>
                {loadingSerials ? (
                  <p className="text-xs text-slate-500">{t.loadingSerials}</p>
                ) : existingSerials.length === 0 ? (
                  <p className="rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5 text-xs text-slate-500">
                    {t.noExistingSerials}
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                    {existingSerials.map((item) => {
                      const checked = selectedSerials.includes(
                        item.serialNumber,
                      );
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-mono cursor-pointer transition ${
                            checked
                              ? "border-amber-400 bg-amber-400/10 text-amber-200"
                              : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSerial(item.serialNumber)}
                            className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-amber-400 focus:ring-amber-400"
                          />
                          <span>{item.serialNumber}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {tracking === "AT_SALE" && (
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1.5">
                    {t.newSerialsLabel}
                  </span>
                  <textarea
                    rows={3}
                    value={newSerialText}
                    onChange={(e) => setNewSerialText(e.target.value)}
                    placeholder={t.newSerialsPlaceholder}
                    className={`${inputClass} font-mono text-xs`}
                  />
                </label>
              )}

              <p className="text-xs text-amber-400/90">
                {t.serialCountHint}{" "}
                <strong>
                  {combinedSerials.length} / {transfer.quantity}
                </strong>
                {requiresSerial && ` (${t.serialMustMatchHint})`}
              </p>
            </div>
          )}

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
              className="px-5 py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-semibold text-sm hover:bg-emerald-300 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? t.saving : t.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
