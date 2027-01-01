import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { fetchPosOptions, fetchSales, createSale } from "../../services/pos.js";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  PAYMENT_METHODS,
  paymentMethodLabel,
  PAYMENT_STATUSES,
  paymentStatusLabel,
  FULFILLMENT_STATUSES,
  fulfillmentStatusLabel,
  SALE_STATUSES,
  saleStatusLabel,
  branchName,
  zoneName,
  productName,
  productUnit,
  formatDecimalBaht,
  calcVatBreakdown,
} from "../../lib/userLabels.js";
import { posErrorMessage } from "../../lib/posErrors.js";
import { formatDateTime } from "../../lib/date.js";
import ActionModal from "../../components/ActionModal.jsx";
import {
  SerialPickerField,
  RecordPaymentModal,
  DeliverSaleItemModal,
  VoidSaleModal,
} from "../../components/PosOrderActionModals.jsx";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้าจัดการงานสาขา",
    title: "ขายสินค้า & ใบสั่งขาย",
    subtitle:
      "เปิดบิลขายหน้าร้าน, รับมัดจำสินค้า, เงื่อนไขแบ่งชำระ จัดการการส่งมอบสินค้า",
    readOnlyBadge: "ดูข้อมูลต่างสาขา (สำหรับดู-เช็คข้อมูลเท่านั้น)",
    tabNew: "🛒 เปิดบิลขายใหม่",
    tabOrders: "📋 รายการใบสั่งขาย",
    allBranches: "ทุกสาขา",
    allCategories: "ทุกหมวดสินค้า",
    catalogSearch: "ค้นหาจากรหัสสินค้า, บาร์โค้ด, ชื่อสินค้า...",
    inStock: "พร้อมขาย",
    outOfStockPreorder: "0 (สั่งจอง / รับสินค้าภายหลัง)",
    exclVatShort: "ก่อน VAT",
    warrantyShort: "ประกัน",
    monthUnit: "เดือน",
    cartTitle: "รายการสินค้า",
    cartEmpty: "คลิกเลือกรายการสินค้าด้านซ้ายเพื่อเพิ่มลงในรายการขาย",
    qty: "จำนวน",
    priceInclVat: "ราคา/หน่วย (รวม VAT)",
    discount: "ส่วนลด (บาท)",
    warrantyMonths: "รับประกัน (เดือน)",
    deliverNow: "📦 ส่งมอบสินค้าทันที (ตัดสต็อก)",
    deliverLater: "🗓️ ส่งมอบสินค้าในภายหลัง (มัดจำ / จัดส่ง)",
    selectZone: "โซนจ่ายสินค้า",
    noZoneStock: "ไม่มีสต็อกพร้อมขาย (เปลี่ยนเงื่อนไขเป็นส่งมอบภายหลัง)",
    customerName: "ชื่อลูกค้า",
    customerPhone: "เบอร์โทรศัพท์",
    customerTaxId: "เลขผู้เสียภาษี (13 หลัก)",
    customerAddress: "ที่อยู่สำหรับออกบิล / ที่อยู่จัดส่งสินค้า",
    billingSection:
      "ข้อมูลลูกค้า / ออกใบเสร็จ - ใบกำกับภาษี (ไม่บังคับสำหรับการขายหน้าร้าน)",
    deliverySection:
      "สถานที่จัดส่งสินค้า (ไม่บังคับ - เฉพาะสำหรับสินค้าจัดส่งภายหลัง)",
    useBillingBtn: "📋 ใช้ข้อมูลเดียวกับที่อยู่ใบเสร็จ",
    deliveryName: "ผู้รับสินค้า",
    deliveryPhone: "เบอร์โทรผู้รับ",
    deliveryAddress:
      "ที่อยู่จัดส่งสินค้า (บ้านเลขที่ / คอนโด / ชั้น / จุดสังเกต)",
    deliverToLabel: "รายละเอียดการจัดส่ง",
    orderNote: "หมายเหตุใบสั่งขาย",
    subtotal: "ยอดรวมก่อนส่วนลด",
    totalDiscount: "ส่วนลด",
    netBeforeVat: "มูลค่าสินค้าก่อน VAT",
    vat: "VAT",
    grandTotal: "ยอดสุทธิ",
    paymentSection: "การชำระเงิน",
    payModeFull: "ชำระเต็มจำนวน",
    payModePartial: "มัดจำ / แบ่งงวดชำระ",
    payModeLater: "ชำระวันส่งมอบ (0 ฿)",
    payAmountLabel: "ยอดชำระครั้งนี้ (บาท)",
    cashReceivedLabel: "รับเงินสดมา (บาท)",
    changeLabel: "เงินทอน",
    paymentRefLabel: "เลขอ้างอิงสลิป / บัตร (ไม่บังคับ)",
    paymentNoteLabel: "หมายเหตุใบเสร็จ (ต.ย. มัดจำ 30%, งวดที่ 1/3)",
    submitSale: "✅ ยืนยันเปิดใบสั่งขาย",
    submittingSale: "กำลังบันทึกเปิดบิล...",
    confirmSoTitle: "ยืนยันเปิดใบสั่งขาย (SO)",
    confirmSoBtn: "ยืนยันเปิดบิล",
    cancel: "ยกเลิก",
    saleCreateBanner: "เปิดใบสั่งขายสำเร็จ:",
    viewOrderBtn: "ดูรายการใบสั่งขาย ➔",
    orderSearch:
      "ค้นหาจากเลขที่ใบสั่งขาย-SO, เลขที่ใบเสร็จ-RC, ชื่อลูกค้า, โทรศัพท์, หมายเลขเครื่อง...",
    startDateLabel: "ตั้งแต่วันที่",
    endDateLabel: "ถึงวันที่",
    clearDatesBtn: "ล้างวันที่",
    allPayStatus: "ทุกสถานะชำระเงิน",
    allFulfillStatus: "ทุกสถานะการส่งสินค้า",
    allSaleStatus: "ทุกสถานะบิล",
    loading: "โหลดข้อมูล...",
    emptyOrders: "ไม่พบรายการใบสั่งขายตามเงื่อนไขที่ระบุ",
    deliveredTag: "ส่งแล้ว",
    pendingTag: "รอส่ง",
    receiptsHeading: "ใบเสร็จรับเงิน",
    noReceiptsYet: "ยังไม่มีรายการชำระเงิน (ชำระวันส่งสินค้า)",
    paidLabel: "ชำระแล้ว",
    balanceLabel: "ยอดคงเหลือ",
    recordPayBtn: "💵 รับชำระเงิน",
    deliverItemBtn: "🚚 ส่งสินค้า",
    voidBtn: "❌ ยกเลิก",
    warrantyExpLabel: "หมดประกัน",
    voidReasonLabel: "เหตุผลการยกเลิก",
    addToCartBtn: "➕ เพิ่มลงใบสั่งขาย",
  },
  en: {
    back: "⬅️ Back to dashboard",
    title: "POS Sales & Orders",
    subtitle:
      "Walk-in POS checkout, sales deposit, 2-3x partial payments, and deferred deliver",
    readOnlyBadge: "Cross-branch view only (read-only)",
    tabNew: "🛒 New Sale / Order",
    tabOrders: "📋 Sales Orders",
    allBranches: "All branches",
    allCategories: "All categories",
    catalogSearch: "Search code, barcode, brand, or product name...",
    inStock: "In Stock",
    outOfStockPreorder: "0 (Pre-order / Deliver Later)",
    exclVatShort: "Excl. VAT",
    warrantyShort: "Warranty",
    monthUnit: "mo",
    cartTitle: "Order Cart",
    cartEmpty: "Click a product on the left to add it to this order",
    qty: "Qty",
    priceInclVat: "Unit Price (Incl. VAT)",
    discount: "Discount (THB)",
    warrantyMonths: "Warranty (mo)",
    deliverNow: "📦 Deliver Now (Deduct Stock)",
    deliverLater: "🗓️ Deliver Later (Deposit / Home delivery)",
    selectZone: "Stock Zone",
    noZoneStock: "No stock in branch (switch to Deliver Later)",
    customerName: "Customer Name",
    customerPhone: "Phone",
    customerTaxId: "Tax ID (13 digits)",
    customerAddress: "Billing / Deliver Address",
    billingSection: "Billing / Tax Invoice Info (Optional for walk-in)",
    deliverySection: "Delivery Destination (Optional / For home delivery)",
    useBillingBtn: "📋 Use billing address",
    deliveryName: "Recipient Name",
    deliveryPhone: "Recipient Phone",
    deliveryAddress: "Delivery Address (House / Condo / Floor / Landmark)",
    deliverToLabel: "Deliver to",
    orderNote: "Order Note",
    subtotal: "Subtotal",
    totalDiscount: "Discount",
    netBeforeVat: "Value Before VAT",
    vat: "VAT",
    grandTotal: "Grand Total",
    paymentSection: "Initial Payment",
    payModeFull: "Full Payment",
    payModePartial: "Deposit / Partial",
    payModeLater: "Pay Later (0 ฿)",
    payAmountLabel: "Amount to Pay Now (THB)",
    cashReceivedLabel: "Cash Tendered (THB)",
    changeLabel: "Change",
    paymentRefLabel: "Slip Ref / Approval Code (Optional)",
    paymentNoteLabel: "Receipt Note (e.g. 30% Deposit, Payment 1/3)",
    submitSale: "✅ Confirm Sales Order",
    submittingSale: "Creating Order...",
    confirmSoTitle: "Confirm New Sales Order (SO)",
    confirmSoBtn: "Confirm & Create Order",
    cancel: "Cancel",
    saleCreateBanner: "Sales Order created:",
    viewOrderBtn: "View Sales Orders ➔",
    orderSearch: "Search SO No., Receipt RC, Customer, phone, or S/N...",
    startDateLabel: "From date",
    endDateLabel: "To date",
    clearDatesBtn: "Clear dates",
    allPayStatus: "All payment statuses",
    allFulfillStatus: "All delivery statuses",
    allSaleStatus: "All order statuses",
    loading: "Loading...",
    emptyOrders: "No sales order found matching your filters",
    deliveredTag: "Delivered",
    pendingTag: "Pending",
    receiptsHeading: "Payment Receipts",
    noReceiptsYet: "No payments recorded yet (Pay on delivery)",
    paidLabel: "Paid",
    balanceLabel: "Balance Due",
    recordPayBtn: "💵 Record Payment",
    deliverItemBtn: "🚚 Delivery",
    voidBtn: "❌ Void",
    warrantyExpLabel: "Warranty exp",
    voidReasonLabel: "Void reason",
    addToCartBtn: "➕ Add to cart",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";
const selectClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500/60";

const VALID_TABS = ["new", "orders"];

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export default function PosPage({ lang, user, currentBranch }) {
  const t = TEXT[lang] ?? TEXT.th;
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const tab = VALID_TABS.includes(rawTab) ? rawTab : "new";

  const [branches, setBranches] = useState([]);
  const [products, setProducts] = useState([]);
  const [vatRate, setVatRate] = useState(7);
  const [selectedBranchId, setSelectedBranchId] = useState(
    currentBranch?.id ?? "",
  );
  const [reloadKey, setReloadKey] = useState(0);

  // Catalog filter
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("");

  // Cart & Checkout state
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    taxId: "",
    address: "",
    deliveryName: "",
    deliveryPhone: "",
    deliveryAddress: "",
    note: "",
  });
  const [payMode, setPayMode] = useState("FULL"); // FULL | PARTIAL | LATER
  const [partialAmount, setPartialAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [cashReceived, setCashReceived] = useState("");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [confirmCheckout, setConfirmCheckout] = useState(false);
  const [submittingSale, setSubmittingSale] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [lastCreatedSale, setLastCreatedSale] = useState(null);

  // Order tab state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilters, setOrderFilters] = useState({
    paymentStatus: "",
    fulfillmentStatus: "",
    status: "",
    startDate: "",
    endDate: "",
    search: "",
  });

  // Modals on Orders tab
  const [payTarget, setPayTarget] = useState(null);
  const [deliverTarget, setDeliverTarget] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);

  // Load POS options (branches + products with live branch stock)
  useEffect(() => {
    let cancelled = false;
    fetchPosOptions(selectedBranchId)
      .then((data) => {
        if (cancelled) return;
        setBranches(data.branches ?? []);
        setProducts(data.products ?? []);
        if (data.vatRate !== undefined) setVatRate(Number(data.vatRate));
      })
      .catch((err) => {
        if (!cancelled) setCheckoutError(posErrorMessage(err, lang));
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBranchId, reloadKey, lang]);

  // Debounce orders search
  useEffect(() => {
    const q = orderSearch.trim();
    if (q === orderFilters.search) return;
    const timer = setTimeout(() => {
      setOrderFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [orderSearch, orderFilters.search]);

  // Load Sales Orders when on "orders" tab
  useEffect(() => {
    if (tab !== "orders") return;
    let cancelled = false;
    fetchSales({
      branchId: selectedBranchId,
      paymentStatus: orderFilters.paymentStatus,
      fulfillmentStatus: orderFilters.fulfillmentStatus,
      status: orderFilters.status,
      startDate: orderFilters.startDate,
      endDate: orderFilters.endDate,
      search: orderFilters.search,
      limit: 60,
    })
      .then((data) => {
        if (!cancelled) {
          setOrders(data.sales ?? []);
          setOrdersError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setOrdersError(posErrorMessage(err, lang));
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, selectedBranchId, orderFilters, reloadKey, lang]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || currentBranch,
    [branches, selectedBranchId, currentBranch],
  );

  const canWriteBranch = Boolean(
    selectedBranchId &&
    (user?.role === "ADMIN" || selectedBranchId === currentBranch?.id),
  );

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogCategory && p.category !== catalogCategory) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.brand && p.brand.toLowerCase().includes(q)) ||
        p.nameTh.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q)
      );
    });
  }, [products, catalogSearch, catalogCategory]);

  // Live Cart Calculations (VAT-inclusive retail price + back-calculated VAT)
  const branchIsVat = Boolean(selectedBranch?.isVatRegistered);
  const cartTotals = useMemo(() => {
    const lineCalcs = cart.map((line) => {
      const qty = Math.max(1, Number(line.quantity) || 1);
      const price = Math.max(0, Number(line.unitPrice) || 0);
      const gross = round2(price * qty);
      const disc = round2(
        Math.min(Math.max(0, Number(line.discountAmount) || 0), gross),
      );
      const lineTotal = round2(gross - disc);
      const isVat = Boolean(branchIsVat && line.product.isVat);
      const netExclVat = isVat
        ? round2(lineTotal / (1 + vatRate / 100))
        : lineTotal;
      const vatAmt = isVat ? round2(lineTotal - netExclVat) : 0;

      return { gross, disc, netExclVat, vatAmt, lineTotal, isVat };
    });

    let subtotal = 0;
    let totalDiscount = 0;
    let totalNetExclVat = 0;
    let totalVat = 0;
    let grandTotal = 0;

    for (const c of lineCalcs) {
      subtotal = round2(subtotal + c.gross);
      totalDiscount = round2(totalDiscount + c.disc);
      totalNetExclVat = round2(totalNetExclVat + c.netExclVat);
      totalVat = round2(totalVat + c.vatAmt);
      grandTotal = round2(grandTotal + c.lineTotal);
    }

    return {
      subtotal,
      totalDiscount,
      totalNetExclVat,
      totalVat,
      grandTotal,
      lineCalcs,
    };
  }, [cart, branchIsVat, vatRate]);

  const effectivePayAmount =
    payMode === "FULL"
      ? cartTotals.grandTotal
      : payMode === "PARTIAL"
        ? round2(Number(partialAmount) || 0)
        : 0;

  const cashChangePreview =
    payMode !== "LATER" &&
    paymentMethod === "CASH" &&
    cashReceived !== "" &&
    Number(cashReceived) >= effectivePayAmount
      ? round2(Number(cashReceived) - effectivePayAmount)
      : null;

  function handleTabChange(nextTab) {
    if (nextTab === tab) return;
    if (nextTab === "orders") setOrdersLoading(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === "new") next.delete("tab");
        else next.set("tab", nextTab);
        return next;
      },
      { replace: true },
    );
  }

  function handleBranchChange(nextId) {
    setSelectedBranchId(nextId);
    setCart([]);
    setLastCreatedSale(null);
    if (tab === "orders") setOrdersLoading(true);
  }

  function addToCart(product) {
    setCheckoutError("");
    setLastCreatedSale(null);

    const firstZone = product.zoneStocks?.[0]?.zoneId ?? "";
    const hasStock = Boolean(firstZone);

    const priceBreakdown = calcVatBreakdown(
      product.sellingPrice,
      branchIsVat && product.isVat,
      vatRate,
    );
    const defaultInclVatPrice = priceBreakdown
      ? String(priceBreakdown.totalAmount)
      : "0";

    setCart((prev) => {
      // If NONE serial tracking and already in cart with same deliverNow, increment qty
      if (product.serialTracking === "NONE") {
        const idx = prev.findIndex(
          (l) => l.product.id === product.id && l.deliverNow === hasStock,
        );
        if (idx !== -1) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
          return copy;
        }
      }

      return [
        ...prev,
        {
          key: `${product.id}-${Date.now()}-${Math.random()}`,
          product,
          quantity: 1,
          unitPrice: defaultInclVatPrice,
          discountAmount: "0",
          warrantyMonths:
            product.warrantyMonths !== null &&
            product.warrantyMonths !== undefined
              ? String(product.warrantyMonths)
              : "",
          deliverNow: hasStock,
          zoneId: firstZone,
          serialNumbers: [],
        },
      ];
    });
  }

  function updateCartLine(key, patch) {
    setCart((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  function removeCartLine(key) {
    setCart((prev) => prev.filter((line) => line.key !== key));
  }

  function handleUseBillingAddress() {
    setCustomer((c) => ({
      ...c,
      deliveryName: c.name,
      deliveryPhone: c.phone,
      deliveryAddress: c.address,
    }));
  }

  function handleCheckout(e) {
    e.preventDefault();
    if (!canWriteBranch || cart.length === 0) return;
    setCheckoutError("");
    setConfirmCheckout(true);
  }

  async function executeCheckout() {
    setSubmittingSale(true);
    setCheckoutError("");

    try {
      const payload = {
        branchId: selectedBranchId,
        customerName: customer.name.trim() || undefined,
        customerPhone: customer.phone.trim() || undefined,
        customerTaxId: customer.taxId.trim() || undefined,
        customerAddress: customer.address.trim() || undefined,
        deliveryName: customer.deliveryName.trim() || undefined,
        deliveryPhone: customer.deliveryPhone.trim() || undefined,
        deliveryAddress: customer.deliveryAddress.trim() || undefined,
        note: customer.note.trim() || undefined,
        items: cart.map((line) => ({
          productId: line.product.id,
          quantity: Number(line.quantity),
          unitPrice: Number(line.unitPrice),
          discountAmount: Number(line.discountAmount) || 0,
          deliverNow: line.deliverNow,
          zoneId: line.deliverNow ? line.zoneId : null,
          serialNumbers: line.deliverNow ? line.serialNumbers : [],
          warrantyMonths:
            line.warrantyMonths !== "" ? Number(line.warrantyMonths) : null,
        })),
        payment:
          payMode !== "LATER" && effectivePayAmount > 0
            ? {
                amount: effectivePayAmount,
                paymentMethod,
                ...(paymentMethod === "CASH" && cashReceived !== ""
                  ? { receivedAmount: Number(cashReceived) }
                  : {}),
                paymentRef: paymentRef.trim() || undefined,
                note: paymentNote.trim() || undefined,
              }
            : null,
      };

      const data = await createSale(payload);
      setConfirmCheckout(false);
      setLastCreatedSale(data.sale);
      setCart([]);
      setCustomer({
        name: "",
        phone: "",
        taxId: "",
        address: "",
        deliveryName: "",
        deliveryPhone: "",
        deliveryAddress: "",
        note: "",
      });
      setPayMode("FULL");
      setPartialAmount("");
      setCashReceived("");
      setPaymentRef("");
      setPaymentNote("");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setConfirmCheckout(false);
      setCheckoutError(posErrorMessage(err, lang));
    } finally {
      setSubmittingSale(false);
    }
  }

  function triggerReload() {
    if (tab === "orders") setOrdersLoading(true);
    setReloadKey((k) => k + 1);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/dashboard"
        className="text-xs text-slate-400 hover:text-amber-400 transition"
      >
        {t.back}
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mt-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{t.title}</h1>
          <p className="text-sm text-slate-400 mt-1">{t.subtitle}</p>
        </div>
        {selectedBranchId && !canWriteBranch && (
          <span className="text-xs px-3 py-1.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
            👀 {t.readOnlyBadge}
          </span>
        )}
      </div>

      {/* Tabs + Branch Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
          <button
            type="button"
            onClick={() => handleTabChange("new")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "new"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabNew}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("orders")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "orders"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabOrders}
          </button>
        </div>

        <select
          value={selectedBranchId}
          onChange={(e) => handleBranchChange(e.target.value)}
          className={selectClass}
        >
          {tab === "orders" && <option value="">{t.allBranches}</option>}
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              🏫 {b.code} — {branchName(b, lang)}
            </option>
          ))}
        </select>
      </div>

      {/* ====================TAB 1: NEW SALE / ORDER ==================== */}
      {tab === "new" && (
        <>
          {lastCreatedSale && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5 text-sm text-emerald-200">
              <div>
                <span className="font-semibold">{t.saleCreateBanner}</span>{" "}
                <span className="font-mono font-bold text-amber-300">
                  {lastCreatedSale.orderNo}
                </span>
                {lastCreatedSale.payments?.[0]?.receiptNo && (
                  <span className="ml-2 font-mono text-xs text-emerald-300">
                    ({lastCreatedSale.payments[0].receiptNo})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleTabChange("orders")}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold hover:bg-emerald-300 cursor-pointer"
              >
                {t.viewOrderBtn}
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left: Product Catalog (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={t.catalogSearch}
                    className={`${selectClass} w-full pr-10`}
                  />
                  {catalogSearch && (
                    <button
                      type="button"
                      onClick={() => setCatalogSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                      title="Clear search"
                    >
                      X
                    </button>
                  )}
                </div>
                <select
                  value={catalogCategory}
                  onChange={(e) => setCatalogCategory(e.target.value)}
                  className={selectClass}
                >
                  <option value="">{t.allCategories}</option>
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {productCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
                {filteredProducts.map((p) => {
                  const hasStock = p.totalAvailableQty > 0;
                  const isVatItem = Boolean(branchIsVat && p.isVat);
                  const priceBreakdown = calcVatBreakdown(
                    p.sellingPrice,
                    isVatItem,
                    vatRate,
                  );

                  return (
                    <div
                      key={p.id}
                      className="w-full rounded-xl border border-slate-800 bg-slate-900/70 hover:border-slate-700 p-3.5 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-amber-400">
                              {p.code}
                            </span>
                            {p.brand && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {p.brand}
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-slate-100 mt-0.5 truncate">
                            {productName(p, lang)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-emerald-300">
                            {priceBreakdown
                              ? `${formatDecimalBaht(priceBreakdown.totalAmount)} ฿`
                              : "-"}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {isVatItem && priceBreakdown
                              ? `${t.exclVatShort} ${formatDecimalBaht(priceBreakdown.base)} ฿`
                              : "No VAT"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-800/70 text-[11px]">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span
                            className={
                              hasStock
                                ? "text-emerald-400"
                                : "text-amber-300/80"
                            }
                          >
                            {hasStock
                              ? `📦 ${t.inStock}: ${p.totalAvailableQty} ${productUnit(p, lang)}`
                              : `🗓️ ${t.outOfStockPreorder}`}
                          </span>
                          {p.warrantyMonths > 0 && (
                            <span className="text-slate-400">
                              🛡️ {t.warrantyShort} {p.warrantyMonths}{" "}
                              {t.monthUnit}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!canWriteBranch}
                          onClick={() => addToCart(p)}
                          className="px-3 py-1 rounded-lg border border-amber-400/50 bg-amber-400/15 text-amber-300 text-xs font-semibold hover:bg-amber-400 hover:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
                        >
                          {t.addToCartBtn}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Cart + Customer + Payment (7 cols) */}
            <form
              onSubmit={handleCheckout}
              noValidate
              className="lg:col-span-7 space-y-5"
            >
              {/* Cart Box */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-100">
                  🛒 {t.cartTitle} ({cart.length})
                </h2>

                {cart.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    {t.cartEmpty}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {cart.map((line, idx) => {
                      const calc = cartTotals.lineCalcs[idx];
                      const zones = line.product.zoneStocks ?? [];
                      const hasWarranty =
                        Number(line.product.warrantyMonths) > 0;
                      return (
                        <div
                          key={line.key}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs text-amber-400 mr-2">
                                {line.product.code}
                              </span>
                              <span className="text-sm font-semibold text-slate-100">
                                {productName(line.product, lang)}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeCartLine(line.key)}
                              className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>

                          <div
                            className={`grid grid-cols-2 ${
                              hasWarranty ? "sm:grid-cols-4" : "sm:grid-cols-3"
                            } gap-2.5`}
                          >
                            <label className="block">
                              <span className="block text-[11px] text-slate-400 mb-1">
                                {t.qty}
                              </span>
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={line.quantity}
                                onChange={(e) =>
                                  updateCartLine(line.key, {
                                    quantity: Math.max(
                                      1,
                                      Number(e.target.value) || 1,
                                    ),
                                  })
                                }
                                className={inputClass}
                              />
                            </label>
                            <label className="block">
                              <span className="block text-[11px] text-slate-400 mb-1">
                                {t.priceInclVat}
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={line.unitPrice}
                                onChange={(e) =>
                                  updateCartLine(line.key, {
                                    unitPrice: e.target.value,
                                  })
                                }
                                className={inputClass}
                              />
                            </label>
                            <label className="block">
                              <span className="block text-[11px] text-slate-400 mb-1">
                                {t.discount}
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={line.discountAmount}
                                onChange={(e) =>
                                  updateCartLine(line.key, {
                                    discountAmount: e.target.value,
                                  })
                                }
                                className={inputClass}
                              />
                            </label>
                            {hasWarranty && (
                              <label className="block">
                                <span className="block text-[11px] text-slate-400 mb-1">
                                  {t.warrantyMonths}
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={line.warrantyMonths}
                                  onChange={(e) =>
                                    updateCartLine(line.key, {
                                      warrantyMonths: e.target.value,
                                    })
                                  }
                                  className={inputClass}
                                />
                              </label>
                            )}
                          </div>

                          {/* Deliver Now vs Deliver Later */}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartLine(line.key, {
                                  deliverNow: true,
                                  zoneId: line.zoneId || zones[0]?.zoneId || "",
                                })
                              }
                              className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                line.deliverNow
                                  ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                                  : "border-slate-800 bg-slate-900 text-slate-400"
                              }`}
                            >
                              {t.deliverNow}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartLine(line.key, {
                                  deliverNow: false,
                                  serialNumbers: [],
                                })
                              }
                              className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                !line.deliverNow
                                  ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
                                  : "border-slate-800 bg-slate-900 text-slate-400"
                              }`}
                            >
                              {t.deliverLater}
                            </button>
                          </div>

                          {line.deliverNow && (
                            <div className="space-y-2.5">
                              {zones.length === 0 ? (
                                <p className="text-xs text-amber-300">
                                  ⚠️ {t.noZoneStock}
                                </p>
                              ) : (
                                <label className="block">
                                  <span className="block text-[11px] text-slate-400 mb-1">
                                    {t.selectZone}
                                  </span>
                                  <select
                                    value={line.zoneId}
                                    onChange={(e) =>
                                      updateCartLine(line.key, {
                                        zoneId: e.target.value,
                                        serialNumbers: [],
                                      })
                                    }
                                    className={inputClass}
                                  >
                                    {zones.map((zs) => (
                                      <option key={zs.zoneId} value={zs.zoneId}>
                                        🚪 {zs.zone.code} —{" "}
                                        {zoneName(zs.zone, lang)} (
                                        {zs.availableQty}{" "}
                                        {productUnit(line.product, lang)})
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                              <SerialPickerField
                                key={`${selectedBranchId}:${line.zoneId}:${line.product.id}`}
                                branchId={selectedBranchId}
                                zoneId={line.zoneId}
                                product={line.product}
                                quantity={line.quantity}
                                selectedSerials={line.serialNumbers}
                                onChange={(sns) =>
                                  updateCartLine(line.key, {
                                    serialNumbers: sns,
                                  })
                                }
                                lang={lang}
                              />
                            </div>
                          )}

                          <div className="flex justify-end gap-4 text-xs pt-1 border-t border-slate-800/80">
                            {calc.isVat && (
                              <span className="text-slate-400">
                                VAT: {formatDecimalBaht(calc.vatAmt)} ฿
                              </span>
                            )}
                            <span className="font-bold text-emerald-300">
                              {formatDecimalBaht(calc.lineTotal)} ฿
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Billing & Delivery Info */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <div className="space-y-3">
                  <h2 className="text-xs font-semibold text-slate-300">
                    👤 {t.billingSection}
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      value={customer.name}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, name: e.target.value }))
                      }
                      placeholder={t.customerName}
                      className={inputClass}
                    />
                    <input
                      value={customer.phone}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, phone: e.target.value }))
                      }
                      placeholder={t.customerPhone}
                      className={inputClass}
                    />
                    <input
                      value={customer.taxId}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, taxId: e.target.value }))
                      }
                      placeholder={t.customerTaxId}
                      className={inputClass}
                    />
                    <input
                      value={customer.note}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, note: e.target.value }))
                      }
                      placeholder={t.orderNote}
                      className={inputClass}
                    />
                    <input
                      value={customer.address}
                      onChange={(e) =>
                        setCustomer((c) => ({ ...c, address: e.target.value }))
                      }
                      placeholder={t.customerAddress}
                      className={`${inputClass} sm:col-span-2`}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold text-slate-300">
                      🚚 {t.deliverySection}
                    </h2>
                    <button
                      type="button"
                      onClick={handleUseBillingAddress}
                      className="px-2.5 py-1 rounded-lg border border-amber-400/40 bg-amber-400/10 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/20 transition cursor-pointer"
                    >
                      {t.useBillingBtn}
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      value={customer.deliveryName}
                      onChange={(e) =>
                        setCustomer((c) => ({
                          ...c,
                          deliveryName: e.target.value,
                        }))
                      }
                      placeholder={t.deliveryName}
                      className={inputClass}
                    />
                    <input
                      value={customer.deliveryPhone}
                      onChange={(e) =>
                        setCustomer((c) => ({
                          ...c,
                          deliveryPhone: e.target.value,
                        }))
                      }
                      placeholder={t.deliveryPhone}
                      className={inputClass}
                    />
                    <input
                      value={customer.deliveryAddress}
                      onChange={(e) =>
                        setCustomer((c) => ({
                          ...c,
                          deliveryAddress: e.target.value,
                        }))
                      }
                      placeholder={t.deliveryAddress}
                      className={`${inputClass} sm:col-span-2`}
                    />
                  </div>
                </div>
              </div>

              {/* Totals & Initial Payment */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-400">
                    <span>{t.subtotal}</span>
                    <span>
                      {formatDecimalBaht(cartTotals.subtotal) ?? "0"} ฿
                    </span>
                  </div>
                  {cartTotals.totalDiscount > 0 && (
                    <div className="flex justify-between text-red-300">
                      <span>{t.totalDiscount}</span>
                      <span>
                        -{formatDecimalBaht(cartTotals.totalDiscount)} ฿
                      </span>
                    </div>
                  )}
                  {branchIsVat && cartTotals.totalVat > 0 && (
                    <>
                      <div className="flex justify-between text-xs text-slate-500 pt-1">
                        <span>{t.netBeforeVat}</span>
                        <span>
                          {formatDecimalBaht(cartTotals.totalNetExclVat) ?? "0"}{" "}
                          ฿
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>
                          {t.vat} ({vatRate}%)
                        </span>
                        <span>
                          {formatDecimalBaht(cartTotals.totalVat) ?? "0"} ฿
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-lg font-bold text-amber-400 pt-2 border-t border-slate-800">
                    <span>{t.grandTotal}</span>
                    <span>
                      {formatDecimalBaht(cartTotals.grandTotal) ?? "0"} ฿
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <p className="text-xs font-semibold text-slate-300">
                    💵 {t.paymentSection}
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "FULL", label: t.payModeFull },
                      { id: "PARTIAL", label: t.payModePartial },
                      { id: "LATER", label: t.payModeLater },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPayMode(opt.id)}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          payMode === opt.id
                            ? "border-amber-400 bg-amber-400/15 text-amber-300"
                            : "border-slate-800 bg-slate-950 text-slate-400"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {payMode !== "LATER" && (
                    <div className="space-y-3">
                      {payMode === "PARTIAL" && (
                        <label className="block">
                          <span className="block text-[11px] text-slate-400 mb-1">
                            {t.payAmountLabel}
                          </span>
                          <input
                            type="number"
                            min="0.01"
                            max={cartTotals.grandTotal}
                            step="0.01"
                            value={partialAmount}
                            onChange={(e) => setPartialAmount(e.target.value)}
                            className={inputClass}
                          />
                        </label>
                      )}

                      <div className="grid grid-cols-3 gap-2">
                        {PAYMENT_METHODS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`py-2 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                              paymentMethod === m
                                ? "border-emerald-400 bg-emerald-400/15 text-emerald-300"
                                : "border-slate-800 bg-slate-950 text-slate-400"
                            }`}
                          >
                            {paymentMethodLabel(m, lang)}
                          </button>
                        ))}
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        {paymentMethod === "CASH" ? (
                          <div>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={cashReceived}
                              onChange={(e) => setCashReceived(e.target.value)}
                              placeholder={t.cashReceivedLabel}
                              className={inputClass}
                            />
                            {cashChangePreview !== null && (
                              <p className="text-xs font-semibold text-emerald-300 mt-1">
                                {t.changeLabel}:{" "}
                                {formatDecimalBaht(cashChangePreview)} ฿
                              </p>
                            )}
                          </div>
                        ) : (
                          <input
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                            placeholder={t.paymentRefLabel}
                            className={inputClass}
                          />
                        )}

                        <input
                          value={paymentNote}
                          onChange={(e) => setPaymentNote(e.target.value)}
                          placeholder={t.paymentNoteLabel}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {checkoutError && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submittingSale || !canWriteBranch || cart.length === 0
                  }
                  className="w-full py-3 rounded-xl bg-linear-to-r from-amber-500 to-amber-600 text-slate-950 text-sm font-bold hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 transition cursor-pointer"
                >
                  {submittingSale ? t.submittingSale : t.submitSale}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* ==================== TAB 2: SALES ORDERS ==================== */}
      {tab === "orders" && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-60">
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={t.orderSearch}
                className={`${selectClass} w-full pr-10`}
              />
              {orderSearch && (
                <button
                  type="button"
                  onClick={() => setOrderSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                  title="Clear search"
                >
                  X
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label={t.startDateLabel}
                value={orderFilters.startDate}
                onChange={(e) => {
                  setOrdersLoading(true);
                  setOrderFilters((f) => ({ ...f, startDate: e.target.value }));
                }}
                className={selectClass}
              />
              <span className="text-xs text-slate-500">—</span>
              <input
                type="date"
                aria-label={t.endDateLabel}
                value={orderFilters.endDate}
                onChange={(e) => {
                  setOrdersLoading(true);
                  setOrderFilters((f) => ({ ...f, endDate: e.target.value }));
                }}
                className={selectClass}
              />
              {(orderFilters.startDate || orderFilters.endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setOrdersLoading(true);
                    setOrderFilters((f) => ({
                      ...f,
                      startDate: "",
                      endDate: "",
                    }));
                  }}
                  className="px-2.5 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-semibold text-red-300 hover:bg-red-500/20 transition cursor-pointer"
                >
                  ✕ {t.clearDatesBtn}
                </button>
              )}
            </div>

            <select
              value={orderFilters.paymentStatus}
              onChange={(e) => {
                setOrdersLoading(true);
                setOrderFilters((f) => ({
                  ...f,
                  paymentStatus: e.target.value,
                }));
              }}
              className={selectClass}
            >
              <option value="">{t.allPayStatus}</option>
              {PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {paymentStatusLabel(st, lang)}
                </option>
              ))}
            </select>
            <select
              value={orderFilters.fulfillmentStatus}
              onChange={(e) => {
                setOrdersLoading(true);
                setOrderFilters((f) => ({
                  ...f,
                  fulfillmentStatus: e.target.value,
                }));
              }}
              className={selectClass}
            >
              <option value="">{t.allFulfillStatus}</option>
              {FULFILLMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {fulfillmentStatusLabel(st, lang)}
                </option>
              ))}
            </select>
            <select
              value={orderFilters.status}
              onChange={(e) => {
                setOrdersLoading(true);
                setOrderFilters((f) => ({ ...f, status: e.target.value }));
              }}
              className={selectClass}
            >
              <option value="">{t.allSaleStatus}</option>
              {SALE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {saleStatusLabel(st, lang)}
                </option>
              ))}
            </select>
          </div>

          {ordersError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {ordersError}
            </div>
          )}

          {ordersLoading ? (
            <p className="text-sm text-slate-500 py-10 text-center">
              {t.loading}
            </p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">
              {t.emptyOrders}
            </p>
          ) : (
            <div className="space-y-4">
              {orders.map((sale) => {
                const isVoided = sale.status === "VOIDED";
                const canWriteOrder =
                  !isVoided &&
                  (user?.role === "ADMIN" ||
                    sale.branchId === currentBranch?.id);
                const canVoid =
                  !isVoided &&
                  (user?.role === "ADMIN" ||
                    (user?.role === "MANAGER" &&
                      sale.branchId === currentBranch?.id));

                return (
                  <div
                    key={sale.id}
                    className={`rounded-2xl border p-5 space-y-4 ${
                      isVoided
                        ? "border-red-500/30 bg-red-500/5 opacity-70"
                        : "border-slate-800 bg-slate-900/70"
                    }`}
                  >
                    {/* Order Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-800">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-sm font-bold text-amber-400">
                            {sale.orderNo}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              sale.paymentStatus === "PAID"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : sale.paymentStatus === "PARTIAL"
                                  ? "bg-amber-400/15 text-amber-300"
                                  : "bg-red-500/15 text-red-300"
                            }`}
                          >
                            {paymentStatusLabel(sale.paymentStatus, lang)}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              sale.fulfillmentStatus === "DELIVERED"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-sky-500/15 text-sky-300"
                            }`}
                          >
                            {fulfillmentStatusLabel(
                              sale.fulfillmentStatus,
                              lang,
                            )}
                          </span>
                          {isVoided && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300">
                              {saleStatusLabel("VOIDED", lang)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {formatDateTime(sale.createdAt, lang)}
                          {sale.customerName && ` • 👤 ${sale.customerName}`}
                          {sale.customerPhone && ` ${sale.customerPhone}`}
                        </p>
                        {(sale.deliveryName ||
                          sale.deliveryPhone ||
                          sale.deliveryAddress) && (
                          <p className="text-[11px] text-sky-300/80 mt-0.5">
                            🚚 {t.deliverToLabel}: {sale.deliveryName}
                            {sale.deliveryPhone && ` (${sale.deliveryPhone})`}
                            {sale.deliveryAddress &&
                              ` — ${sale.deliveryAddress}`}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-base font-bold text-slate-100">
                          {formatDecimalBaht(sale.totalAmount)} ฿
                        </p>
                        <p className="text-xs text-slate-400">
                          {t.paidLabel}:{" "}
                          <span className="text-emerald-300 font-semibold">
                            {formatDecimalBaht(sale.paidAmount)} ฿
                          </span>
                          {sale.balanceDue > 0 && (
                            <>
                              {" • "}
                              {t.balanceLabel}:{" "}
                              <span className="text-amber-400 font-bold">
                                {formatDecimalBaht(sale.balanceDue)} ฿
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Items List */}
                    <div className="space-y-2">
                      {sale.items.map((item) => {
                        const pendingQty = item.quantity - item.deliveredQty;
                        return (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-950/60 border border-slate-800/80 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="text-slate-100 font-semibold">
                                <span className="font-mono text-amber-300 mr-1.5">
                                  {item.product.code}
                                </span>
                                {productName(item.product, lang)}{" "}
                                <span className="text-emerald-300">
                                  ×{item.quantity}
                                </span>
                              </p>
                              <div className="flex flex-wrap gap-3 text-[11px] text-slate-400 mt-0.5">
                                <span>
                                  {pendingQty === 0
                                    ? `✅ ${t.deliveredTag} (${item.deliveredQty}/${item.quantity})`
                                    : `🗓️ ${t.pendingTag}: ${pendingQty}/${item.quantity}`}
                                </span>
                                {item.serialNumbers?.length > 0 && (
                                  <span className="font-mono text-amber-300/90">
                                    S/N: {item.serialNumbers.join(", ")}
                                  </span>
                                )}
                                {item.warrantyExpAt && (
                                  <span className="text-emerald-300/80">
                                    🛡️ {t.warrantyExpLabel}:{" "}
                                    {formatDateTime(item.warrantyExpAt, lang)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-slate-200">
                                {formatDecimalBaht(item.lineTotal)} ฿
                              </span>
                              {canWriteOrder && pendingQty > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeliverTarget({ sale, item })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-sky-400/50 text-sky-300 hover:bg-sky-400/10 text-xs font-semibold cursor-pointer"
                                >
                                  {t.deliverItemBtn}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Receipt + Order Actions */}
                    <div className="flex flex-wrap items-end justify-between gap-4 pt-2 border-t border-slate-800/80">
                      <div className="space-y-1 text-xs">
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                          {t.receiptsHeading} ({sale.payments.length})
                        </p>
                        {sale.payments.length === 0 ? (
                          <p className="text-slate-500">{t.noReceiptsYet}</p>
                        ) : (
                          sale.payments.map((p) => (
                            <p key={p.id} className="text-slate-300">
                              <span className="font-mono text-amber-300 mr-1.5">
                                {p.receiptNo}
                              </span>
                              {paymentMethodLabel(p.paymentMethod, lang)} •{" "}
                              <strong className="text-emerald-300">
                                {formatDecimalBaht(p.amount)} ฿
                              </strong>
                              {p.note && (
                                <span className="text-slate-400">
                                  {" "}
                                  ({p.note})
                                </span>
                              )}
                            </p>
                          ))
                        )}
                        {isVoided && sale.voidReason && (
                          <p className="text-red-300">
                            {t.voidReasonLabel}: {sale.voidReason}
                          </p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {canWriteOrder && sale.balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => setPayTarget(sale)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-400 text-slate-950 text-xs font-bold hover:bg-emerald-300 transition cursor-pointer"
                          >
                            {t.recordPayBtn}
                          </button>
                        )}
                        {canVoid && (
                          <button
                            type="button"
                            onClick={() => setVoidTarget(sale)}
                            className="px-3.5 py-2 rounded-xl border border-red-500/40 text-red-300 text-xs font-semibold hover:bg-red-500/10 transition cursor-pointer"
                          >
                            {t.voidBtn}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Confirm New SO Modal */}
      <ActionModal
        open={confirmCheckout}
        variant="warning"
        title={t.confirmSoTitle}
        badge={`${cart.length} ${lang === "th" ? "รายการ" : "item(s)"}`}
        heading={`${t.grandTotal}: ${formatDecimalBaht(cartTotals.grandTotal) ?? "0"} ฿`}
        message={
          payMode === "LATER"
            ? t.payModeLater
            : `${paymentMethodLabel(paymentMethod, lang)} — ${formatDecimalBaht(effectivePayAmount) ?? "0"} ฿`
        }
        cancelLabel={t.cancel}
        confirmLabel={t.confirmSoBtn}
        busy={submittingSale}
        busyLabel={t.submittingSale}
        onCancel={() => setConfirmCheckout(false)}
        onConfirm={executeCheckout}
      />

      {/* Order Action Modals */}
      {payTarget && (
        <RecordPaymentModal
          key={payTarget.id}
          sale={payTarget}
          lang={lang}
          onClose={() => setPayTarget(null)}
          onSuccess={() => {
            setPayTarget(null);
            triggerReload();
          }}
        />
      )}

      {deliverTarget && (
        <DeliverSaleItemModal
          key={deliverTarget.item.id}
          sale={deliverTarget.sale}
          item={deliverTarget.item}
          products={products}
          lang={lang}
          onClose={() => setDeliverTarget(null)}
          onSuccess={() => {
            setDeliverTarget(null);
            triggerReload();
          }}
        />
      )}

      {voidTarget && (
        <VoidSaleModal
          key={voidTarget.id}
          sale={voidTarget}
          lang={lang}
          onClose={() => setVoidTarget(null)}
          onSuccess={() => {
            setVoidTarget(null);
            triggerReload();
          }}
        />
      )}
    </div>
  );
}
