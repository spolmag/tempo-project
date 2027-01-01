import { useState, useEffect } from "react";
import { fetchSerialItems } from "../services/inventory.js";
import {
  recordSalePayment,
  deliverSaleItem,
  voidSale,
} from "../services/pos.js";
import {
  PAYMENT_METHODS,
  paymentMethodLabel,
  productName,
  productUnit,
  zoneName,
  formatDecimalBaht,
} from "../lib/userLabels.js";
import { posErrorMessage } from "../lib/posErrors.js";

const TEXT = {
  th: {
    snSelectLabel: "เลือกหมายเลขเครื่องสินค้าในโซนนี้",
    snLoading: "โหลดหมายเลขเครื่อง...",
    snNoneInZone: "ไม่มีบันทึกหมายเลขเครื่องสินค้าในโซนนี้",
    snScanNewPlaceholder: "พิมพ์หรือสแกนหมายเลขเครื่อง",
    snAddBtn: "เพิ่มหมายเลขเครื่อง",
    payTitle: "💵 บันทึกการชำระเงิน",
    payTotal: "ยอดรวมบิล",
    payPaid: "ชำระแล้ว",
    payBalance: "ยอดคงเหลือ",
    payAmount: "ยอดชำระ (บาท)",
    payMethod: "ช่องทางชำระ",
    payCashReceived: "รับเงินสด (บาท)",
    payChange: "เงินทอน",
    payRef: "เลขที่อ้างอิงสลิป / เลขที่อนุมัติบัตรเครดิต (ไม่บังคับ)",
    payNote: "หมายเหตุ ต.ย. มัดจำสินค้า 30%, งวดที่ 2/3 ชำระวันส่งสินค้า",
    paySubmit: "ออกใบเสร็จรับเงิน",
    paySaving: "บันทึก...",
    deliverTitle: "🚚 ส่งมอบสินค้า & ตัดสต็อก",
    deliverRemaining: "ค้างส่งสินค้า",
    deliverZone: "เลือกโซนสต็อกสินค้า (สินค้าสำหรับขาย)",
    deliverNoStock: "ไม่มีสต็อกสินค้าพร้อมขาย (กรุณารับสินค้าเข้าคลังก่อน)",
    deliverQty: "จำนวนส่งมอบสินค้า",
    deliverWarranty: "ระยะเวลารับประกัน (เดือน)",
    deliverSubmit: "ยืนยันส่งมอบสินค้า & ตัดสต็อก",
    deliverSaving: "บันทึก...",
    voidTitle: "❌ ยกเลิกใบสั่งขาย",
    voidWarn:
      "การยกเลิกบิล ระบบจะคืนสต็อกสินค้า หมายเลขเครื่อง ล็อตรับเข้าสินค้า ต้นทุนของสินค้าที่ส่งมอบแล้วกลับเข้าคลังโดยอัตโนมัติ",
    voidReason: "เหตุผลการยกเลิก",
    voidPlaceholder: "ต.ย. ลูกค้ายกเลิก, ทำรายการผิดสาขา",
    voidSubmit: "ยืนยันยกเลิกบิล",
    voidSaving: "ยกเลิกบิล...",
    cancel: "ยกเลิก",
    customerLabel: "ลูกค้า",
    deliverToLabel: "ที่จัดส่ง",
    backToEdit: "⬅️ กลับไปแก้ไข",
    confirmStepTitle: "ตรวจสอบความถูกต้องก่อนยืนยัน",
    confirmPayBtn: "✅ ยืนยันออกใบเสร็จรับเงิน",
    confirmDeliverBtn: "✅ ยืนยันส่งมอบ & ตัดสต็อก",
  },
  en: {
    snSelectLabel: "Select Serial Number(s) in this zone",
    snLoading: "Loading serial numbers...",
    snNoneInZone: "No registered serial numbers in this zone",
    snScanNewPlaceholder: "Scan or type new S/N (AT_SALE bulk stock)",
    snAddBtn: "Add S/N",
    payTitle: "💵 Record Payment Receipt",
    payTotal: "Order Total",
    payPaid: "Paid",
    payBalance: "Balance Due",
    payAmount: "Payment Amount (THB)",
    payMethod: "Payment Method",
    payCashReceived: "Cash Tendered (THB)",
    payChange: "Change",
    payRef: "Slip Ref / Card Approval Code (Optional)",
    payNote: "Receipt Note (e.g. 30% deposit, Payment 2/3, Paid on delivery)",
    paySubmit: "Issue Receipt",
    paySaving: "Saving...",
    deliverTitle: "🚚 Deliver Item & Deduct Stock",
    deliverRemaining: "Pending Delivery",
    deliverZone: "Source FOR_SALE zone",
    deliverNoStock: "No FOR_SALE stock available in this branch yet",
    deliverQty: "Quantity to Deliver Now",
    deliverWarranty: "Warranty Duration (Months)",
    deliverSubmit: "Confirm Delivery",
    deliverSaving: "Delivering...",
    voidTitle: "❌ Void Sales Order",
    voidWarn:
      "Voiding this order will automatically restore any delivered stock, FIFO lots, and serial numbers back to IN_STOCK",
    voidReason: "Void Reason",
    voidPlaceholder: "e.g. Customer cancelled / Wrong branch",
    voidSubmit: "Confirm Void",
    voidSaving: "Voiding...",
    cancel: "Cancel",
    customerLabel: "Customer",
    deliverToLabel: "Deliver to",
    backToEdit: "⬅️ Back to edit",
    confirmStepTitle: "Please review details before confirming",
    confirmPayBtn: "✅ Confirm & Issue Receipt",
    confirmDeliverBtn: "✅ Confirm Delivery & Deduct Stock",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

export function SerialPickerField({
  branchId,
  zoneId,
  product,
  quantity,
  selectedSerials = [],
  onChange,
  lang,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const [availableSerials, setAvailableSerials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [manualSn, setManualSn] = useState("");

  useEffect(() => {
    if (
      !branchId ||
      !zoneId ||
      !product?.id ||
      product.serialTracking === "NONE"
    ) {
      return;
    }

    let cancelled = false;
    fetchSerialItems({
      branchId,
      zoneId,
      productId: product.id,
      purpose: "FOR_SALE",
      status: "IN_STOCK",
      limit: 100,
    })
      .then((data) => {
        if (!cancelled) {
          setAvailableSerials(
            (data.serialItems ?? []).map((s) => s.serialNumber),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableSerials([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [branchId, zoneId, product?.id, product?.serialTracking]);

  if (!product || product.serialTracking === "NONE" || !zoneId) return null;

  const isExact = selectedSerials.length === Number(quantity);

  function toggleSn(sn) {
    if (selectedSerials.includes(sn)) {
      onChange(selectedSerials.filter((s) => s !== sn));
    } else {
      onChange([...selectedSerials, sn]);
    }
  }

  function handleAddManual() {
    const sn = manualSn.trim().toUpperCase();
    if (!sn || selectedSerials.includes(sn)) return;
    onChange([...selectedSerials, sn]);
    setManualSn("");
  }

  const customSerials = selectedSerials.filter(
    (sn) => !availableSerials.includes(sn),
  );

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{t.snSelectLabel}</span>
        <span
          className={`font-mono font-bold ${
            isExact ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          S/N: {selectedSerials.length} / {quantity}
        </span>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">{t.snLoading}</p>
      ) : availableSerials.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
          {availableSerials.map((sn) => {
            const active = selectedSerials.includes(sn);
            return (
              <button
                key={sn}
                type="button"
                onClick={() => toggleSn(sn)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                  active
                    ? "border-emerald-400 bg-emerald-400/15 text-emerald-200 font-bold"
                    : "border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-400/50"
                }`}
              >
                {active ? "✓ " : ""}
                {sn}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">{t.snNoneInZone}</p>
      )}

      {product.serialTracking === "AT_SALE" && (
        <div className="space-y-2 pt-1 border-t border-slate-800/80">
          <div className="flex gap-2">
            <input
              value={manualSn}
              onChange={(e) => setManualSn(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddManual();
                }
              }}
              placeholder={t.snScanNewPlaceholder}
              className="flex-1 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={handleAddManual}
              className="px-3 py-1.5 rounded-lg bg-amber-400/15 border border-amber-400/40 text-xs font-semibold text-amber-300 hover:bg-amber-400/25 cursor-pointer"
            >
              {t.snAddBtn}
            </button>
          </div>

          {customSerials.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {customSerials.map((sn) => (
                <button
                  key={sn}
                  type="button"
                  onClick={() => toggleSn(sn)}
                  className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/40 text-[11px] font-mono text-sky-200 cursor-pointer"
                >
                  + {sn} ✕
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RecordPaymentModal({ sale, lang, onClose, onSuccess }) {
  const t = TEXT[lang] ?? TEXT.th;
  const [amount, setAmount] = useState(String(sale.balanceDue ?? ""));
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [receivedAmount, setReceivedAmount] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const numericAmount = Number(amount) || 0;
  const numericReceived = Number(receivedAmount) || 0;
  const changePreview =
    paymentMethod === "CASH" &&
    receivedAmount !== "" &&
    numericReceived >= numericAmount
      ? Math.round((numericReceived - numericAmount) * 100) / 100
      : null;

  async function handleSubmit(e) {
    e.preventDefault();

    if (!confirming) {
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        setError(posErrorMessage({ code: "INVALID_PAYMENT_AMOUNT" }, lang));
        return;
      }
      if (numericAmount > Number(sale.balanceDue) + 0.01) {
        setError(posErrorMessage({ code: "PAYMENT_EXCEEDS_BALANCE" }, lang));
        return;
      }
      if (
        paymentMethod === "CASH" &&
        receivedAmount !== "" &&
        numericReceived < numericAmount
      ) {
        setError(posErrorMessage({ code: "INSUFFICIENT_CASH_RECEIVED" }, lang));
        return;
      }
      setError("");
      setConfirming(true);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const data = await recordSalePayment(sale.id, {
        amount: Number(amount),
        paymentMethod,
        ...(paymentMethod === "CASH" && receivedAmount !== ""
          ? { receivedAmount: Number(receivedAmount) }
          : {}),
        paymentRef: paymentRef.trim() || undefined,
        note: note.trim() || undefined,
      });
      onSuccess(data);
    } catch (err) {
      setConfirming(false);
      setError(posErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">{t.payTitle}</h3>
            <p className="text-xs font-mono text-amber-400 mt-0.5">
              {sale.orderNo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
          <div>
            <p className="text-slate-500">{t.payTotal}</p>
            <p className="font-semibold text-slate-200 mt-0.5">
              {formatDecimalBaht(sale.totalAmount)} ฿
            </p>
          </div>
          <div>
            <p className="text-slate-500">{t.payPaid}</p>
            <p className="font-semibold text-emerald-300 mt-0.5">
              {formatDecimalBaht(sale.paidAmount)} ฿
            </p>
          </div>
          <div>
            <p className="text-slate-500">{t.payBalance}</p>
            <p className="font-semibold text-amber-400 mt-0.5">
              {formatDecimalBaht(sale.balanceDue)} ฿
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          <fieldset
            disabled={confirming}
            className="space-y-4 disabled:opacity-60"
          >
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.payAmount} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="0.01"
                max={sale.balanceDue}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={inputClass}
              />
            </label>

            <div>
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.payMethod}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`py-2 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                      paymentMethod === m
                        ? "border-amber-400 bg-amber-400/15 text-amber-300"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    {paymentMethodLabel(m, lang)}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "CASH" && (
              <label className="block">
                <span className="block text-xs text-slate-400 mb-1.5">
                  {t.payCashReceived}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                  className={inputClass}
                />
                {changePreview !== null && (
                  <p className="text-xs text-emerald-300 font-semibold mt-1">
                    {t.payChange}: {formatDecimalBaht(changePreview)} ฿
                  </p>
                )}
              </label>
            )}

            {paymentMethod !== "CASH" && (
              <label className="block">
                <span className="block text-xs text-slate-400 mb-1.5">
                  {t.payRef}
                </span>
                <input
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className={inputClass}
                />
              </label>
            )}

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.payNote}
              </span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass}
              />
            </label>
          </fieldset>

          {confirming && (
            <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3.5 text-xs text-amber-200 space-y-1">
              <p className="font-bold">⚠️ {t.confirmStepTitle}</p>
              <p>
                {paymentMethodLabel(paymentMethod, lang)} —{" "}
                <strong className="text-emerald-300">
                  {formatDecimalBaht(numericAmount)} ฿
                </strong>
                {changePreview !== null &&
                  ` (${t.payChange}: ${formatDecimalBaht(changePreview)} ฿)`}
              </p>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => (confirming ? setConfirming(false) : onClose())}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              {confirming ? t.backToEdit : t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-400 text-slate-950 text-xs font-bold hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting
                ? t.paySaving
                : confirming
                  ? t.confirmPayBtn
                  : t.paySubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DeliverSaleItemModal({
  sale,
  item,
  products,
  lang,
  onClose,
  onSuccess,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const remainingQty = item.quantity - item.deliveredQty;
  const catalogProduct = products.find((p) => p.id === item.productId);
  const zoneStocks = catalogProduct?.zoneStocks ?? [];
  const hasWarranty =
    Number(item.warrantyMonths) > 0 || Number(item.product.warrantyMonths) > 0;

  const [zoneId, setZoneId] = useState(zoneStocks[0]?.zoneId ?? "");
  const [quantity, setQuantity] = useState(String(remainingQty));
  const [serialNumbers, setSerialNumbers] = useState([]);
  const [warrantyMonths, setWarrantyMonths] = useState(
    item.warrantyMonths !== null && item.warrantyMonths !== undefined
      ? String(item.warrantyMonths)
      : "",
  );
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const selectedZoneStock = zoneStocks.find((zs) => zs.zoneId === zoneId);
  const numericQty = Number(quantity);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!confirming) {
      if (!zoneId) {
        setError(posErrorMessage({ code: "ZONE_REQUIRED_FOR_DELIVERY" }, lang));
        return;
      }
      if (
        !Number.isInteger(numericQty) ||
        numericQty < 1 ||
        numericQty > remainingQty
      ) {
        setError(posErrorMessage({ code: "INVALID_QUANTITY" }, lang));
        return;
      }
      if (
        item.product.serialTracking !== "NONE" &&
        serialNumbers.length !== numericQty
      ) {
        setError(posErrorMessage({ code: "SERIAL_NUMBERS_REQUIRED" }, lang));
        return;
      }
      setError("");
      setConfirming(true);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const data = await deliverSaleItem(sale.id, item.id, {
        zoneId,
        quantity: numericQty,
        serialNumbers,
        warrantyMonths:
          hasWarranty && warrantyMonths !== "" ? Number(warrantyMonths) : null,
      });
      onSuccess(data);
    } catch (err) {
      setConfirming(false);
      setError(posErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const hasCustomer = Boolean(sale.customerName || sale.customerPhone);
  const hasDelivery = Boolean(
    sale.deliveryName || sale.deliveryPhone || sale.deliveryAddress,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              {t.deliverTitle}
            </h3>
            <p className="text-xs font-mono text-amber-400 mt-0.5">
              {sale.orderNo} — {item.product.code}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Item, Customer & Delivery Summary */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-1">
          <p className="font-semibold text-slate-100">
            {productName(item.product, lang)}
          </p>
          <p className="text-slate-400">
            {t.deliverRemaining}:{" "}
            <strong className="text-amber-300">
              {remainingQty} {productUnit(item.product, lang)}
            </strong>
          </p>
          {hasCustomer && (
            <p className="text-slate-300 pt-1.5 border-t border-slate-800/80">
              👤 {t.customerLabel}: {sale.customerName || "-"}
              {sale.customerPhone && ` (${sale.customerPhone})`}
            </p>
          )}
          {hasDelivery && (
            <p className="text-sky-300/90">
              🚚 {t.deliverToLabel}: {sale.deliveryName || "-"}
              {sale.deliveryPhone && ` (${sale.deliveryPhone})`}
              {sale.deliveryAddress && ` — ${sale.deliveryAddress}`}
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          <fieldset
            disabled={confirming}
            className="space-y-4 disabled:opacity-60"
          >
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.deliverZone} <span className="text-amber-400">*</span>
              </span>
              {zoneStocks.length === 0 ? (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2.5">
                  {t.deliverNoStock}
                </p>
              ) : (
                <select
                  value={zoneId}
                  onChange={(e) => {
                    setZoneId(e.target.value);
                    setSerialNumbers([]);
                  }}
                  className={inputClass}
                >
                  {zoneStocks.map((zs) => (
                    <option key={zs.zoneId} value={zs.zoneId}>
                      🚪 {zs.zone.code} — {zoneName(zs.zone, lang)} (
                      {zs.availableQty} {productUnit(item.product, lang)})
                    </option>
                  ))}
                </select>
              )}
            </label>

            <div
              className={`grid ${hasWarranty ? "sm:grid-cols-2" : "grid-cols-1"} gap-4`}
            >
              <label className="block">
                <span className="block text-xs text-slate-400 mb-1.5">
                  {t.deliverQty} <span className="text-amber-400">*</span>
                </span>
                <input
                  type="number"
                  min="1"
                  max={remainingQty}
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={inputClass}
                />
              </label>

              {hasWarranty && (
                <label className="block">
                  <span className="block text-xs text-slate-400 mb-1.5">
                    {t.deliverWarranty}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(e.target.value)}
                    className={inputClass}
                  />
                </label>
              )}
            </div>

            <SerialPickerField
              key={`${sale.branchId}:${zoneId}:${item.productId}`}
              branchId={sale.branchId}
              zoneId={zoneId}
              product={item.product}
              quantity={Number(quantity) || 1}
              selectedSerials={serialNumbers}
              onChange={setSerialNumbers}
              lang={lang}
            />
          </fieldset>

          {confirming && (
            <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-3.5 text-xs text-amber-200 space-y-1">
              <p className="font-bold">⚠️ {t.confirmStepTitle}</p>
              <p>
                🚪{" "}
                {selectedZoneStock
                  ? `${selectedZoneStock.zone.code} — ${zoneName(selectedZoneStock.zone, lang)}`
                  : "-"}{" "}
                •{" "}
                <strong className="text-emerald-300">
                  ×{numericQty} {productUnit(item.product, lang)}
                </strong>
              </p>
              {serialNumbers.length > 0 && (
                <p className="font-mono text-[11px] text-amber-300">
                  S/N: {serialNumbers.join(", ")}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => (confirming ? setConfirming(false) : onClose())}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              {confirming ? t.backToEdit : t.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || !zoneId}
              className="px-5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting
                ? t.deliverSaving
                : confirming
                  ? t.confirmDeliverBtn
                  : t.deliverSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function VoidSaleModal({ sale, lang, onClose, onSuccess }) {
  const t = TEXT[lang] ?? TEXT.th;
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const data = await voidSale(sale.id, reason.trim());
      onSuccess(data);
    } catch (err) {
      setError(posErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const hasCustomer = Boolean(sale.customerName || sale.customerPhone);
  const hasDelivery = Boolean(
    sale.deliveryName || sale.deliveryPhone || sale.deliveryAddress,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-red-300">{t.voidTitle}</h3>
            <p className="text-xs font-mono text-amber-400 mt-0.5">
              {sale.orderNo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 px-2 py-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Order, Customer & Delivery Summary */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span>{t.payTotal}</span>
            <strong className="text-slate-100">
              {formatDecimalBaht(sale.totalAmount)} ฿
            </strong>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>{t.payPaid}:</span>
            <strong className="text-emerald-300">
              {formatDecimalBaht(sale.paidAmount)} ฿
            </strong>
          </div>
          {hasCustomer && (
            <p className="text-slate-300 pt-1.5 border-t border-slate-800/80">
              👤 {t.customerLabel}: {sale.customerName || "-"}
              {sale.customerPhone && ` (${sale.customerPhone})`}
            </p>
          )}
          {hasDelivery && (
            <p className="text-sky-300/90">
              🚚 {t.deliverToLabel}: {sale.deliveryName || "-"}
              {sale.deliveryPhone && ` (${sale.deliveryPhone})`}
              {sale.deliveryAddress && ` — ${sale.deliveryAddress}`}
            </p>
          )}
        </div>

        <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200 leading-relaxed">
          ⚠️ {t.voidWarn}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.voidReason} <span className="text-amber-400">*</span>
            </span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t.voidPlaceholder}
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
              className="px-5 py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-400 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? t.voidSaving : t.voidSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
