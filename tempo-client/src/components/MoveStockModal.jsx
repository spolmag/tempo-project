import { useState, useEffect, useMemo } from "react";
import {
  STOCK_PURPOSES,
  stockPurposeLabel,
  zoneName,
  productName,
  productUnit,
} from "../lib/userLabels.js";
import { buildTreeList, isZoneGroup } from "../lib/tree.js";
import { fetchSerialItems, moveStockInBranch } from "../services/inventory.js";
import { inventoryErrorMessage } from "../lib/inventoryErrors.js";

const TEXT = {
  th: {
    title: "🔄 ย้ายโซน / เปลี่ยนสถานะสินค้าในสาขา",
    fromInfo: "โซนต้นทาง",
    available: "จำนวนพร้อมย้าย",
    toZone: "โซนปลายทาง",
    selectZone: "-- เลือกโซน / ห้องปลายทาง --",
    toPurpose: "วัตถุประสงค์การย้าย",
    quantity: "จำนวน",
    selectExistingSerials: "เลือกหมายเลขเครื่องจากโซนต้นทาง",
    loadingSerials: "โหลดรายการหมายเลขเครื่อง...",
    noExistingSerials: "ไม่มีหมายเลขเครื่องบันทึกในโซนนี้",
    newSerialsLabel: "ระบุหมายเลขเครื่องที่จะย้าย (1 หมายเลขต่อ 1 รายการ)",
    newSerialsPlaceholder: "พิมพ์หรือสแกนหมายเลขเครื่อง ต.ย.:\nF310-88912",
    note: "หมายเหตุการย้าย",
    cancel: "ยกเลิก",
    submit: "ยืนยันการย้ายสินค้า",
    saving: "กำลังดำเนินการ...",
  },
  en: {
    title: "🔄 Move Stock / Change Purpose (Same Branch)",
    fromInfo: "Source zone",
    available: "Available",
    toZone: "Destination Zone / Room",
    selectZone: "-- Select destination zone --",
    toPurpose: "Destination Purpose",
    quantity: "Quantity to Move",
    selectExistingSerials: "Select existing Serial Number(s) in source zone",
    loadingSerials: "Loading serial numbers...",
    noExistingSerials: "No registered serial numbers in this source zone",
    newSerialsLabel:
      "Enter new Serial Number(s) to register (1 serial per line)",
    newSerialsPlaceholder: "Type or scan S/N from the instrument:\nF310-88912",
    note: "Movement Note",
    cancel: "Cancel",
    submit: "Confirm Move",
    saving: "Moving...",
  },
};
//

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

function parseSerialInput(text) {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export default function MoveStockModal({
  stock, // InventoryStock row being moved (null = closed)
  lang,
  zones = [],
  onClose,
  onSuccess,
}) {
  if (!stock) return null;

  return (
    <MoveStockModalInner
      key={stock.id}
      stock={stock}
      lang={lang}
      zones={zones}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function MoveStockModalInner({ stock, lang, zones, onClose, onSuccess }) {
  const t = TEXT[lang] ?? TEXT.th;

  // Initialize directly from `stock` - no synchronous setState in useEffect
  const [toZoneId, setToZoneId] = useState(stock.zoneId);
  const [toPurpose, setToPurpose] = useState(
    stock.purpose === "FOR_SALE" ? "EQUIPMENT" : "FOR_SALE",
  );
  const [quantity, setQuantity] = useState("1");
  const [existingSerials, setExistingSerials] = useState([]);
  const [loadingSerials, setLoadingSerials] = useState(
    stock.product.serialTracking !== "NONE",
  );
  const [selectedSerials, setSelectedSerials] = useState([]);
  const [newSerialText, setNewSerialText] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  useEffect(() => {
    if (stock.product.serialTracking === "NONE") return;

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
  }, [stock]);

  if (!stock) return null;

  const tracking = stock.product.serialTracking;
  const parseNewSerials = parseSerialInput(newSerialText);
  const combinedSerials = [...selectedSerials, ...parseNewSerials];
  const requiresSerial =
    tracking === "ALWAYS" ||
    (tracking === "AT_SALE" && toPurpose === "EQUIPMENT");

  function toggleSerial(sn) {
    setSelectedSerials((prev) =>
      prev.includes(sn) ? prev.filter((item) => item !== sn) : [...prev, sn],
    );
  }

  function handleZoneChange(nextZoneId) {
    setToZoneId(nextZoneId);
    const z = zones.find((item) => item.id === nextZoneId);
    if (z?.type === "CLASSROOM" || z?.type === "OFFICE") {
      setToPurpose("EQUIPMENT");
    } else if (z?.type === "STOCK_ROOM" || z?.type === "SHOWROOM") {
      setToPurpose("FOR_SALE");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const useSerialList = tracking !== "NONE" && combinedSerials.length > 0;
      await moveStockInBranch({
        branchId: stock.branchId,
        productId: stock.productId,
        fromZoneId: stock.zoneId,
        fromPurpose: stock.purpose,
        toZoneId,
        toPurpose,
        quantity: useSerialList ? combinedSerials.length : Number(quantity),
        serialNumbers: tracking === "NONE" ? [] : combinedSerials,
        note: note.trim() || undefined,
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
              {stock.product.code} - {productName(stock.product, lang)}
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

        {/* Source Summary Banner */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-slate-500">{t.fromInfo}: </span>
            <span className="font-semibold text-slate-200">
              {stock.zone.code} - {zoneName(stock.zone, lang)}
            </span>
            <span className="mx-2 text-slate-600">•</span>
            <span className="text-amber-300">
              {stockPurposeLabel(stock.purpose, lang)}
            </span>
          </div>
          <div className="font-semibold text-emerald-300">
            {t.available}: {stock.availableQty}{" "}
            {productUnit(stock.product, lang)}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-5" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.toZone} <span className="text-amber-400">*</span>
              </span>
              <select
                value={toZoneId}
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
                {t.toPurpose} <span className="text-amber-400">*</span>
              </span>
              <select
                value={toPurpose}
                onChange={(e) => setToPurpose(e.target.value)}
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

          {/* Quantity input (show when serials are not strictly required) */}
          {!requiresSerial && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.quantity} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="1"
                max={stock.availableQty}
                step="1"
                disabled={combinedSerials.length > 0}
                value={
                  combinedSerials.length > 0 ? combinedSerials.length : quantity
                }
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputClass} disabled:opacity-50`}
              />
            </label>
          )}

          {/* Existing Serial Checkboxes (for ALWAYS or AT_SALE) */}
          {tracking !== "NONE" && (
            <div className="space-y-2">
              <span className="block text-xs text-slate-400">
                {t.selectExistingSerials}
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
                    const checked = selectedSerials.includes(item.serialNumber);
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
          )}

          {/* Register New Serials on-the-fly for AT_SALE items recieved in bulk*/}
          {tracking === "AT_SALE" && (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.newSerialsLabel}
                {requiresSerial && selectedSerials.length === 0 && (
                  <span className="text-amber-400">*</span>
                )}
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
