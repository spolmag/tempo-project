import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchInventoryOptions,
  fetchInventoryStocks,
  fetchInventoryMovements,
  fetchSerialItems,
  registerSerialNumbers,
  fetchTransferSummary,
  fetchTransferRequests,
  approveTransferRequest,
  completeTransferRequest,
  rejectTransferRequest,
  cancelTransferRequest,
  setBranchMinStock,
} from "../../services/inventory.js";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  STOCK_PURPOSES,
  stockPurposeLabel,
  TRANSFER_STATUSES,
  transferStatusLabel,
  serialTrackingShortLabel,
  movementTypeLabel,
  serialItemStatusLabel,
  branchName,
  zoneName,
  productName,
  productUnit,
  formatDecimalBaht,
  SERIAL_ITEM_STATUSES,
} from "../../lib/userLabels.js";
import { downloadCsv, csvDateStamp } from "../../lib/csv.js";
import { buildTreeList, isZoneGroup } from "../../lib/tree.js";
import { inventoryErrorMessage } from "../../lib/inventoryErrors.js";
import { formatDateTime } from "../../lib/date.js";
import ReceiveStockModal from "../../components/ReceiveStockModal.jsx";
import MoveStockModal from "../../components/MoveStockModal.jsx";
import RequestTransferModal from "../../components/RequestTransferModal.jsx";
import ApproveTransferModal from "../../components/ApproveTransferModal.jsx";
import AdjustStockModal from "../../components/AdjustStockModal.jsx";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้าจัดการงานสาขา",
    title: "คลังสินค้า & ทรัพย์สินสาขา",
    subtitle:
      "ตรวจสอบสต็อกสินค้าทุกสาขา รับสินค้าเข้าคลัง ย้ายโซน และขอโอนย้ายสินค้าข้ามสาขา",
    receiveBtn: "➕ รับสินค้าเข้าคลัง",
    readOnlyBadge: "ดูสต็อกต่างสาขา (ไม่สามารถแก้ไขสต็อกสาขานี้ได้)",
    tabStocks: "📦 สินค้าในสต็อก",
    tabTransfers: "🚚 โอนย้ายต่างสาขา",
    tabMovements: "📜 ประวัติการเคลื่อนไหว",
    allBranches: "ทุกสาขา",
    allZones: "ทุกโซน / ห้อง",
    allCategories: "ทุกหมวดสินค้า",
    allPurposes: "ทุกวัตถุประสงค์",
    allTransferStatuses: "ทุกสถานะคำขอ",
    allDirections: "โอนเข้า-โอนออก",
    dirIncoming: "📥 โอนเข้า",
    dirOutgoing: "📤 โอนออก",
    badgeIncoming: "📥 โอนเข้า",
    badgeOutgoing: "📤 โอนออก",
    searchPlaceholder: "ค้นหาจากรหัสสินค้า บาร์โค้ด ยี่ห้อ หรือชื่อสินค้า...",
    transferSearchPlaceholder:
      "ค้นหาจากเลขที่คำขอโอน, รหัสสินค้า, บาร์โค้ด, ยี้ห้อ, ชื่อสินค้า...",
    movementSearchPlaceholder:
      "ค้นหาจากเลขที่เอกสาร, รหัสสินค้า, บาร์โค้ด, ยี้ห้อ, ชื่อสินค้า...",
    summaryTotalCost: "มูลค่าต้นทุนรวม",
    summaryTotalUnits: "จำนวนสินค้ารวม",
    summaryRows: "รายการสต๊อก",
    loading: "กำลังโหลดข้อมูลคลังสินค้า...",
    emptyStocks: "ไม่พบรายการสินค้าตามเงื่อนไขที่ระบุ",
    emptyTransfers: "ยังไม่มีรายการขอโอนย้ายต่างสาขา",
    emptyMovements: "ยังไม่มีประวัติความเคลื่อนไหวในสาขานี้",
    colBranchZone: "สาขา / โซนจัดเก็บ",
    colProduct: "สินค้า / รหัส",
    colPurpose: "วัตถุประสงค์",
    colQty: "คงเหลือ (พร้อมใช้)",
    colTotalCost: "ต้นทุนรวม",
    colActions: "จัดการ",
    reservedLabel: "จอง",
    avgCostShort: "ราคาต้นทุนเฉลี่ย",
    lotCountLabel: "ล็อต",
    lotModalTitle: "รายละเอียดต้นทุนแยกตามล็อต",
    lotColCode: "เลขที่อ้างอิง / PO",
    lotColDate: "วันที่รับเข้า",
    lotColQty: "คงเหลือ",
    lotColUnitCost: "ราคาทุน/หน่วย",
    lotColSubtotal: "ต้นทุนรวม",
    lotNoCode: "ไม่ระบุเลขที่เอกสาร",
    lotEmpty: "ไม่พบข้อมูลล็อตสินค้า",
    viewSerials: "S/N",
    moveBtn: "🔄 ย้าย",
    requestTransferBtn: "🚚 ขอโอน",
    colRequestNo: "เลขที่คำขอ / วันที่",
    colApprovals: "การอนุมัติ (2 สาขา)",
    colTransferStatus: "สถานะ",
    targetMgrLabel: "ผจก.ปลายทาง",
    sourceMgrLabel: "ผจก.ต้นทาง",
    approveTargetBtn: "✅ อนุมัติ (ปลายทาง)",
    approveSourceBtn: "✅ อนุมัติ (ต้นทาง)",
    completeTransferBtn: "📦 ยืนยันรับของ",
    rejectBtn: "ปฏิเสธ",
    cancelRequestBtn: "ยกเลิก",
    shortageReceivedBadge: "รับจริง",
    shortageReturnedTag: "ยอดคืนต้นทาง",
    shortageWriteOffTag: "ตัดสูญหาย/ชำรุด",
    receiptModalTitle: "📦 ยืนยันการรับสินค้าโอน",
    receiptApprovedQty: "จำนวนที่ได้รับอนุมัติโอน",
    receiptActualQty: "จำนวนรับจริง",
    receiptSerialsLabel: "เลือกหมายเลขเครื่องที่ได้รับจริง",
    receiptOverageHint:
      "💡 หากได้รับสินค้าเกินจำนวนอนุมัติ ให้รับตามยอดอนุมัติเท่านั้น ส่งคืนสินค้าส่วนที่เกินหรือเปิดคำขอโอนเพิ่มใหม่",
    receiptShortageBanner: "จำนวนสินค้าขาด",
    receiptActionLabel: "การจัดการกับสินค้าส่วนที่ขาด",
    receiptActionReturn:
      "สาขาต้นทางนับผิด / ส่งไม่ครบ (คืนยอดส่วนต่างกลับเข้าสต็อกสาขาต้นทาง)",
    receiptActionWriteOff:
      "สินค้าสูญหายหรือชำรุดระหว่างจัดส่ง (ตัดยอดสต็อกสินค้าจากสาขาต้นทาง)",
    receiptNoteLabel: "หมายเหตุส่วนต่าง (ควรระบุ)",
    receiptNotePlaceholder: "ต.ย. ต้นทางส่งขาด 1 ชิ้น",
    confirmReceiptSubmit: "ยีนยันรับสินค้า",
    confirmReceiptSaving: "กำลังบันทึก...",
    colTime: "วัน / เวลา",
    colType: "ประเภทรายการ",
    colFromTo: "ต้นทาง ➔ ปลายทาง",
    colRefNote: "เอกสารอ้างอิง / หมายเหตุ",
    serialModalTitle: "หมายเลขเครื่อง (Serial Numbers)",
    serialModalLoading: "กำลังโหลดหมายเลขเครื่อง...",
    serialModalEmpty: "ไม่มีหมายเลขเครื่องบันทึกในโซนนี้",
    unregisteredHint: "สินค้าที่ยังไม่ได้ลงทะเบียน S/N:",
    addSerialsLabel: "➕ เพิ่มหมายเลขเครื่อง (1 หมายเลขต่อ 1 บรรทัด)",
    addSerialsPlaceholder: "พิมพ์หรือสแกนหมายเลขเครื่อง",
    saveSerials: "บันทึกหมายเลขเครื่อง",
    savingSerials: "กำลังบันทึก...",
    rejectModalTitle: "ปฏิเสธคำขอโอนย้ายสินค้า",
    rejectReasonLabel: "เหตุผลที่ไม่อนุมัติ (ไม่บังคับ)",
    rejectReasonPlaceholder: "ต.ย. สินค้าติดจองลูกค้าหน้าร้าน",
    confirmRejectBtn: "ยืนยันไม่อนุมัติ",
    cancelLabel: "ยกเลิก",
    close: "ปิด",
    adjustBtn: "⚖️ ปรับยอด",
    headerAdjustBtn: "⚖️ ปรับเพิ่มสต๊อก",
    tabSerials: "🏷️ ค้นหา S/N",
    allSerialStatuses: "ทุกสถานะ S/N",
    serialSearchPlaceholder:
      "สแกนหรือพิมพ์หมายเลขเครื่อง, รหัสสินค้า, ยี่ห้อ, เลข PO",
    emptySerials: "ไม่พบหมายเลขเครื่องที่ตรงกับเงื่อนไข",
    colSerialNo: "หมายเลขเครื่อง / ล็อต",
    colLocation: "สาขา / โซน / ประภท",
    colSerialStatus: "สถานะ",
    colCostWarranty: "ราคาทุน / การรับประกัน",
    colSerialNote: "หมายเหตุ / อัพเดทล่าสุด",
    warrantyUntil: "ระยะเวลารับประกัน",
    lowStockOnlyBtn: "⚠️ จำนวนสต็อกต่ำ",
    lowStockBadge: "จำนวนสต็อกต่ำ",
    branchTotalShort: "ยอดรวมสาขา",
    outOfStockTitle: "สินค้าหมดสต็อก (0) ที่ตั้งค่าแจ้งเตือนไว้สำหรับสาขานี้",
    minShort: "ขั้นต่ำ",
    exportCsvBtn: "📥 ส่งออก CSV",
    minStockBtn: "🎯 แจ้งเตือนสต็อกต่ำ",
    minStockModalTitle: "ตั้งค่าแจ้งเตือนสต็อกต่ำ *สำหรับสาขานี้",
    minStockGlobalLabel: "ใช้ค่าเริ่มต้นของสินค้า",
    minStockNone: "ไม่ได้ตั้งค่า",
    minStockInputLabel:
      "กำหนดจำนวนขั้นต่ำสำหรับสาขานี้ (เว้นว่าง = ใช้ค่าเริ่มต้น, 0 = ไม่ต้องแจ้งเตือน)",
    minStockPlaceholder: "เว้นว่างเพื่อใช้ค่าเริ่มต้น หรือระบุตัวเลขจำนวนเต็ม",
    minStockSave: "บันทึกค่า *เฉพาะสาขานี้",
    minStockSaving: "บันทึก...",
    minStockClearBtn: "กลับไปใช้ค่าเริ่มต้น",
    minStockBranchTag: "เฉพาะสาขา",
  },
  en: {
    back: "⬅️ Back to dashboard",
    title: "Inventory & Branch Assets",
    subtitle:
      "View stock across branches, receive stock, move items, and manage inter-branch transfers",
    receiveBtn: "➕ Receive Stock",
    readOnlyBadge: "Cross-branch view only (read-only)",
    tabStocks: "📦 Stock On Hand",
    tabTransfers: "🚚 Branch Transfers",
    tabMovements: "📜 Movement History",
    allBranches: "All branches",
    allZones: "All zones / rooms",
    allCategories: "All categories",
    allPurposes: "All purposes",
    allTransferStatuses: "All statuses",
    allDirections: "All directions (In + Out)",
    dirIncoming: "📥 Incoming (Requesting)",
    dirOutgoing: "📤 Outgoing (Sending)",
    badgeIncoming: "📥 Incoming",
    badgeOutgoing: "📤 Outgoing",
    searchPlaceholder: "Search code, barcode, brand, or product name...",
    transferSearchPlaceholder:
      "Search request no, code, barcode, brand, or product name...",
    movementSearchPlaceholder:
      "Search ref code, code, barcode, brand, or product name...",
    summaryTotalCost: "Total Cost Value",
    summaryTotalUnits: "Total Units",
    summaryRows: "Stock Rows",
    loading: "Loading inventory...",
    emptyStocks: "No stock found matching your filters",
    emptyTransfers: "No inter-branch transfer requests found",
    emptyMovements: "No inventory movements recorded yet",
    colBranchZone: "Branch / Zone",
    colProduct: "Product / Code",
    colPurpose: "Purpose",
    colQty: "On Hand (Available)",
    colTotalCost: "Total Cost",
    colActions: "Actions",
    reservedLabel: "Reserved",
    avgCostShort: "Avg",
    lotCountLabel: "lot(s)",
    lotModalTitle: "FIFO Batch Lot Cost Breakdown",
    lotColCode: "Lot / PO Ref",
    lotColDate: "Received At",
    lotColQty: "Remaining",
    lotColUnitCost: "Unit Cost",
    lotColSubtotal: "Subtotal",
    lotNoCode: "No ref code",
    lotEmpty: "No active batch lot found",
    viewSerials: "S/N",
    moveBtn: "🔄 Move",
    requestTransferBtn: "🚚 Request",
    colRequestNo: "Request No. / Date",
    colApprovals: "Dual Approval",
    colTransferStatus: "Status",
    targetMgrLabel: "Target Mgr",
    sourceMgrLabel: "Source Mgr",
    approveTargetBtn: "✅ Approve (Target)",
    approveSourceBtn: "✅ Approve (Source)",
    completeTransferBtn: "📦 Confirm Receipt",
    rejectBtn: "Reject",
    cancelRequestBtn: "Cancel",
    shortageReceivedBadge: "Received",
    shortageReturnedTag: "Returned to Source",
    shortageWriteOffTag: "Written Off",
    receiptModalTitle: "📦 Confirm Transfer Receipt",
    receiptApprovedQty: "Approved Quantity",
    receiptActualQty: "Actual Received Quantity",
    receiptSerialsLabel: "Check Serial Number(s) actually received",
    receiptOverageHint:
      "💡 Received more than approved? Confirm only the approved quantity, then return the extra unit(s) or submit a new transfer request.",
    receiptShortageBanner: "Shortage detected",
    receiptActionLabel: "How should the missing unit(s) be handled?",
    receiptActionReturn:
      "Source branch miscounted (return missing qty back to source stock)",
    receiptActionWriteOff:
      "Lost or demaged in transit (write off missing qty as adjustment)",
    receiptNoteLabel: "Discrepancy Note (Recommended)",
    receiptNotePlaceholder: "e.g. Only 9 books arrived in the box",
    confirmReceiptSubmit: "Confirm Receipt",
    confirmReceiptSaving: "Confirming...",
    colTime: "Date / Time",
    colType: "Type",
    colFromTo: "From ➔ To",
    colRefNote: "Ref / Note",
    serialModalTitle: "Registered Serial Numbers",
    serialModalLoading: "Loading serial numbers...",
    serialModalEmpty: "No registered serial numbers in this zone",
    unregisteredHint: "Unregistered bulk units:",
    addSerialsLabel: "➕ Register Serial Numbers (1 per line)",
    addSerialsPlaceholder:
      "Type or scan S/N, one per line:\nF310-001\nF310-002",
    saveSerials: "Save Serial Numbers",
    savingSerials: "Saving...",
    rejectModalTitle: "Reject Transfer Request",
    rejectReasonLabel: "Rejection Reason (Optional)",
    rejectReasonPlaceholder: "e.g. Reserved for walk-in customer",
    confirmRejectBtn: "Confirm Reject",
    cancelLabel: "Cancel",
    close: "Close",
    adjustBtn: "⚖️ Adjust",
    headerAdjustBtn: "⚖️ Adjust / Add Stock",
    tabSerials: "🏷️ S/N Lookup",
    allSerialStatuses: "All S/N statuses",
    serialSearchPlaceholder:
      "Scan or type Serial Number, product code, brand, or PO ref...",
    emptySerials: "No serial numbers found matching your filters",
    colSerialNo: "Serial No. / Lot",
    colLocation: "Branch / Zone / Purpose",
    colSerialStatus: "Status",
    colCostWarranty: "Unit Cost / Warranty",
    colSerialNote: "Note / Updated",
    warrantyUntil: "Warranty",
    lowStockOnlyBtn: "⚠️ Low Stock",
    lowStockBadge: "Low Stock",
    branchTotalShort: "Branch total",
    outOfStockTitle: "Out-of-Stock (0) Tracked Products in This Branch",
    minShort: "Min",
    exportCsvBtn: "📥 Export CSV",
    minStockBtn: "🎯 Min",
    minStockModalTitle: "Branch-Specific Low-Stock Threshold",
    minStockGlobalLabel: "Product Global Default",
    minStockNone: "Not set",
    minStockInputLabel:
      "Threshold for this branch (blank = use default, 0 = disable alert)",
    minStockPlaceholder: "Leave blank for default, or enter whole number",
    minStockSave: "Save Branch Override",
    minStockSaving: "Saving...",
    minStockClearBtn: "Reset to default",
    minStockBranchTag: "Branch",
  },
};

const selectClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500/60";

const VALID_TABS = ["stocks", "transfers", "movements", "serials"];

export default function InventoryPage({ lang, user, currentBranch }) {
  const t = TEXT[lang] ?? TEXT.th;

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const tab = VALID_TABS.includes(rawTab) ? rawTab : "stocks";

  const [branches, setBranches] = useState([]);
  const [zones, setZones] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedBranchId, setSelectedBranchId] = useState(
    currentBranch?.id ?? "",
  );

  // Stock tab search & filters
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    zoneId: "",
    category: "",
    purpose: "",
    search: "",
    lowStockOnly: false,
  });

  // Transfer tab search & filters
  const [transferSearch, setTransferSearch] = useState("");
  const [transferFilters, setTransferFilters] = useState({
    status: "",
    direction: "",
    search: "",
  });

  // Movements tab search
  const [movementSearch, setMovementSearch] = useState("");
  const [movementFilters, setMovementFilters] = useState({
    search: "",
  });

  // Serials tab search & filters
  const [serialSearch, setSerialSearch] = useState("");
  const [serialFilters, setSerialFilters] = useState({
    status: "",
    search: "",
  });
  const [serialItems, setSerialItems] = useState([]);

  const [stocks, setStocks] = useState([]);
  const [outOfStockProducts, setOutOfStockProducts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [activeTransferCount, setActiveTransferCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [busyTransferId, setBusyTransferId] = useState(null);

  // Phase 1 Modals
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState(null);
  const [serialTarget, setSerialTarget] = useState(null);
  const [lotTarget, setLotTarget] = useState(null);

  // Phase 2 Modals
  const [transferStockTarget, setTransferStockTarget] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [minStockTarget, setMinStockTarget] = useState(null);

  // Debounce stock search
  useEffect(() => {
    const q = search.trim();
    if (q === filters.search) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filters.search]);

  // Debounce transfer search
  useEffect(() => {
    const q = transferSearch.trim();
    if (q === transferFilters.search) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setTransferFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [transferSearch, transferFilters.search]);

  // Debounce movement search
  useEffect(() => {
    const q = movementSearch.trim();
    if (q === movementFilters.search) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setMovementFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [movementSearch, movementFilters.search]);

  // Debounce serial search
  useEffect(() => {
    const q = serialSearch.trim();
    if (q === serialFilters.search) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setSerialFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [serialSearch, serialFilters.search]);

  // Load red badge count (PENDING_APPROVAL + APPROVED) on mount, tab switch, or reload
  useEffect(() => {
    let cancelled = false;
    fetchTransferSummary(currentBranch?.id ?? "")
      .then((data) => {
        if (!cancelled) setActiveTransferCount(Number(data.activeCount) || 0);
      })
      .catch(() => {
        if (!cancelled) setActiveTransferCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [currentBranch?.id, tab, reloadKey]);

  // Load branches, zones (for selectedBranchId), and active products
  useEffect(() => {
    let cancelled = false;
    fetchInventoryOptions(selectedBranchId)
      .then((data) => {
        if (cancelled) return;
        setBranches(data.branches ?? []);
        setZones(data.zones ?? []);
        setProducts(data.products ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(inventoryErrorMessage(err, lang));
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBranchId, lang]);

  // Load Stocks, Transfers, or Movements depending on active tab
  useEffect(() => {
    let cancelled = false;

    const request =
      tab === "stocks"
        ? fetchInventoryStocks({
            branchId: selectedBranchId,
            zoneId: filters.zoneId,
            category: filters.category,
            purpose: filters.purpose,
            search: filters.search,
            lowStockOnly: filters.lowStockOnly,
          })
        : tab === "transfers"
          ? fetchTransferRequests({
              branchId: selectedBranchId,
              status: transferFilters.status,
              direction: transferFilters.direction,
              search: transferFilters.search,
            })
          : tab === "serials"
            ? fetchSerialItems({
                branchId: selectedBranchId,
                status: serialFilters.status || "ALL",
                search: serialFilters.search,
                limit: 100,
              })
            : fetchInventoryMovements({
                branchId: selectedBranchId,
                search: movementFilters.search,
                limit: 80,
              });

    request
      .then((data) => {
        if (cancelled) return;
        if (tab === "stocks") {
          setStocks(data.stocks ?? []);
          setOutOfStockProducts(data.outOfStockProducts ?? []);
        } else if (tab === "transfers") {
          setTransfers(data.transfers ?? []);
        } else if (tab === "serials") {
          setSerialItems(data.serialItems ?? []);
        } else {
          setMovements(data.movements ?? []);
        }
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(inventoryErrorMessage(err, lang));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    tab,
    selectedBranchId,
    filters,
    transferFilters,
    movementFilters,
    serialFilters,
    reloadKey,
    lang,
  ]);

  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  // Dynamic FIFO valuation summary across all rows currently matching the filters
  const stockSummary = useMemo(() => {
    let totalCost = 0;
    let totalUnits = 0;

    for (const s of stocks) {
      totalUnits += Number(s.quantity) || 0;
      const rowCost = Number(s.totalCost);
      if (Number.isFinite(rowCost)) {
        totalCost += rowCost;
      }
    }

    return {
      rowCount: stocks.length,
      totalUnits,
      totalCost: Math.round(totalCost * 100) / 100,
    };
  }, [stocks]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || currentBranch,
    [branches, selectedBranchId, currentBranch],
  );

  const canWriteSelectedBranch = Boolean(
    selectedBranchId &&
    (user?.role === "ADMIN" || selectedBranchId === currentBranch?.id),
  );

  function handleBranchSwitch(nextBranchId) {
    setLoading(true);
    setSelectedBranchId(nextBranchId);
    setFilters((f) => ({ ...f, zoneId: "" }));
  }

  function updateFilters(patch) {
    setLoading(true);
    setFilters((f) => ({ ...f, ...patch }));
  }

  function updateTransferFilters(patch) {
    setLoading(true);
    setTransferFilters((f) => ({ ...f, ...patch }));
  }

  function updateSerialFilters(patch) {
    setLoading(true);
    setSerialFilters((f) => ({ ...f, ...patch }));
  }

  function handleTabChange(nextTab) {
    if (nextTab === tab) return;
    setLoading(true);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === "stocks") {
          next.delete("tab");
        } else {
          next.set("tab", nextTab);
        }
        return next;
      },
      { replace: true },
    );
  }

  function triggerReload() {
    setLoading(true);
    setReloadKey((k) => k + 1);
  }

  async function runTransferAction(transferId, actionFn) {
    setBusyTransferId(transferId);
    setError("");
    try {
      await actionFn();
      triggerReload();
    } catch (err) {
      setError(inventoryErrorMessage(err, lang));
    } finally {
      setBusyTransferId(null);
    }
  }

  const activeCount =
    tab === "stocks"
      ? stocks.length
      : tab === "transfers"
        ? transfers.length
        : tab === "serials"
          ? serialItems.length
          : movements.length;

  const canExport = !loading && activeCount > 0;

  function handleExportCsv() {
    if (!canExport) return;

    const branchTag = selectedBranchId
      ? selectedBranch?.code || "BRANCH"
      : "ALL";
    const dateTag = csvDateStamp();

    if (tab === "stocks") {
      const headers =
        lang === "th"
          ? [
              "รหัสสาขา",
              "สาขา",
              "รหัสโซน",
              "โซน",
              "รหัสสินค้า",
              "ชื่อสินค้า",
              "ยี่ห้อ",
              "หมวดสินค้า",
              "วัตถุประสงค์",
              "หน่วยนับ",
              "คงเหลือรวม",
              "จอง",
              "พร้อมใช้",
              "สต็อกขั้นต่ำ",
              "แจ้งเตือนสต็อกต่ำ",
              "ต้นทุนเฉลี่ย (บาท)",
              "ต้นทุนรวม FIFO (บาท)",
              "จำนวนล็อต",
            ]
          : [
              "Branch Code",
              "Branch",
              "Zone Code",
              "Zone",
              "Product Code",
              "Product Name",
              "Brand",
              "Category",
              "Purpose",
              "Unit",
              "On Hand",
              "Reserved",
              "Available",
              "Min Stock",
              "Low Stock",
              "AVG Unit Cost (THB)",
              "Total FIFO Cost (THB)",
              "Active Lots",
            ];

      const rows = stocks.map((s) => [
        s.branch.code,
        branchName(s.branch, lang),
        s.zone.code,
        zoneName(s.zone, lang),
        s.product.code,
        productName(s.product, lang),
        s.product.brand || "",
        productCategoryLabel(s.product.category, lang),
        stockPurposeLabel(s.purpose, lang),
        productUnit(s.product, lang),
        s.quantity,
        s.reservedQty,
        s.availableQty,
        s.effectiveMinStockQty ?? "",
        s.isLowStock ? (lang === "th" ? "ใช่" : "Yes") : "",
        s.avgUnitCost ?? "",
        s.totalCost ?? "",
        s.lots?.length ?? 0,
      ]);

      downloadCsv(
        `inventory-stocks-${branchTag}-${dateTag}.csv`,
        headers,
        rows,
      );
      return;
    }

    if (tab === "transfers") {
      const headers =
        lang === "th"
          ? [
              "เลขที่คำขอ",
              "วันที่สร้าง",
              "สถานะ",
              "สาขาต้นทาง",
              "โซนต้นทาง",
              "สาขาปลายทาง",
              "โซนปลายทาง",
              "รหัสสินค้า",
              "ชื่อสินค้า",
              "จำนวนอนุมัติ",
              "จำนวนรับจริง",
              "การจัดการส่วนต่าง",
              "หมายเหตุส่วนต่าง",
              "หมายเลขเครื่อง",
              "เหตุผล",
              "เหตุผลปฏิเสธ",
            ]
          : [
              "Request No",
              "Created At",
              "Status",
              "Source Branch",
              "Source Zone",
              "Target Branch",
              "Target Zone",
              "Product Code",
              "Product Name",
              "Approved Qty",
              "Received Qty",
              "Discrepancy Action",
              "Discrepancy Note",
              "Serial Numbers",
              "Reason",
              "Reject Reason",
            ];

      const rows = transfers.map((tr) => [
        tr.requestNo,
        formatDateTime(tr.createdAt, lang),
        transferStatusLabel(tr.status, lang),
        tr.sourceBranch.code,
        tr.sourceZone?.code || "",
        tr.targetBranch.code,
        tr.targetZone.code,
        tr.product.code,
        productName(tr.product, lang),
        tr.quantity,
        tr.receivedQty ?? "",
        tr.discrepancyAction || "",
        tr.discrepancyNote || "",
        (tr.serialNumbers ?? []).join(" | "),
        tr.reason || "",
        tr.rejectReason || "",
      ]);

      downloadCsv(
        `inventory-transfers-${branchTag}-${dateTag}.csv`,
        headers,
        rows,
      );
      return;
    }

    if (tab === "serials") {
      const headers =
        lang === "th"
          ? [
              "หมายเลขเครื่อง",
              "สถานะ",
              "เลขล็อต / PO",
              "รหัสสินค้า",
              "ชื่อสินค้า",
              "ยี่ห้อ",
              "สาขา",
              "โซน",
              "วัตถุประสงค์",
              "ราคาทุน (บาท)",
              "หมดประกัน",
              "หมายเหตุ",
              "อัพเดทล่าสุด",
            ]
          : [
              "Serial Number",
              "Status",
              "Lot / PO",
              "Product Code",
              "Product Name",
              "Brand",
              "Branch",
              "Zone",
              "Purpose",
              "Unit Cost (THB)",
              "Warranty Exp",
              "Note",
              "Updated At",
            ];

      const rows = serialItems.map((item) => [
        item.serialNumber,
        serialItemStatusLabel(item.status, lang),
        item.lot?.lotCode || "",
        item.product.code,
        productName(item.product, lang),
        item.product.brand || "",
        item.branch?.code || "",
        item.zone?.code || "",
        stockPurposeLabel(item.purpose, lang),
        item.unitCost ?? "",
        item.warrantyExpAt ? formatDateTime(item.warrantyExpAt, lang) : "",
        item.note || "",
        formatDateTime(item.updatedAt, lang),
      ]);

      downloadCsv(
        `inventory-serials-${branchTag}-${dateTag}.csv`,
        headers,
        rows,
      );
      return;
    }

    // tab === "movements"
    const headers =
      lang === "th"
        ? [
            "วัน - เวลา",
            "ประเภทรายการ",
            "เอกสารอ้างอิง",
            "รหัสสินค้า",
            "ชื่อสินค้า",
            "จำนวน",
            "ราคาทุน/หน่วย (บาท)",
            "หมายเลขเครื่อง",
            "ต้นทาง",
            "ปลายทาง",
            "หมายเหตุ",
          ]
        : [
            "Date / Time",
            "Type",
            "Ref Code",
            "Product Code",
            "Product Name",
            "Quantity",
            "Unit Cost (THB)",
            "Serial Numbers",
            "From",
            "To",
            "Note",
          ];

    const rows = movements.map((m) => [
      formatDateTime(m.createdAt, lang),
      movementTypeLabel(m.type, lang),
      m.referenceCode || "",
      m.product.code,
      productName(m.product, lang),
      m.quantity,
      m.unitCost ?? "",
      (m.serialNumbers ?? []).join(" | "),
      m.fromZone
        ? `${m.fromBranch?.code}/${m.fromZone.code} (${stockPurposeLabel(m.fromPurpose, lang)})`
        : m.type === "RECEIVE"
          ? "Supplier"
          : "-",
      m.toZone
        ? `${m.toBranch?.code}/${m.toZone.code} (${stockPurposeLabel(m.toPurpose, lang)})`
        : "-",
      m.note || "",
    ]);

    downloadCsv(
      `inventory-movements-${branchTag}-${dateTag}.csv`,
      headers,
      rows,
    );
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

        <div className="flex items-center gap-3">
          {selectedBranchId && !canWriteSelectedBranch && (
            <span className="text-xs px-3 py-1.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
              👀 {t.readOnlyBadge}
            </span>
          )}
          {canWriteSelectedBranch && (
            <button
              type="button"
              onClick={() => setReceiveOpen(true)}
              className="px-5 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase text-slate-950 bg-linear-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 transition cursor-pointer"
            >
              {t.receiveBtn}
            </button>
          )}
          {user?.role === "ADMIN" && selectedBranchId && (
            <button
              type="button"
              onClick={() => setAdjustOpen(true)}
              className="px-4 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase text-amber-300 border border-amber-500/40 hover:bg-amber-500/10 transition cursor-pointer"
            >
              {t.headerAdjustBtn}
            </button>
          )}
        </div>
      </div>

      {/* Tabs + Branch Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
          <button
            type="button"
            onClick={() => handleTabChange("stocks")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "stocks"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabStocks}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("transfers")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "transfers"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>{t.tabTransfers}</span>
            {activeTransferCount > 0 && (
              <span
                className={`font-bold ${
                  tab === "transfers" ? "text-red-700" : "text-red-400"
                }`}
              >
                ({activeTransferCount})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("movements")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "movements"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabMovements}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("serials")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "serials"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabSerials}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!canExport}
            onClick={handleExportCsv}
            className="px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs font-semibold text-slate-200 hover:border-amber-400/60 hover:text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {t.exportCsvBtn}
          </button>

          <select
            value={selectedBranchId}
            onChange={(e) => handleBranchSwitch(e.target.value)}
            className={selectClass}
          >
            <option value="">{t.allBranches}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                🏫 {b.code} — {branchName(b, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stock Tab Filters */}
      {tab === "stocks" && (
        <div className="flex flex-wrap gap-3 mb-5">
          <div className="relative flex-1 min-w-60">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`${selectClass} w-full pr-10`}
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Clear search"
              >
                X
              </button>
            )}
          </div>

          {selectedBranchId && (
            <select
              value={filters.zoneId}
              onChange={(e) => updateFilters({ zoneId: e.target.value })}
              className={selectClass}
            >
              <option value="">{t.allZones}</option>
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
          )}

          <select
            value={filters.category}
            onChange={(e) => updateFilters({ category: e.target.value })}
            className={selectClass}
          >
            <option value="">{t.allCategories}</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {productCategoryLabel(cat, lang)}
              </option>
            ))}
          </select>

          <select
            value={filters.purpose}
            onChange={(e) => updateFilters({ purpose: e.target.value })}
            className={selectClass}
          >
            <option value="">{t.allPurposes}</option>
            {STOCK_PURPOSES.map((p) => (
              <option key={p} value={p}>
                {stockPurposeLabel(p, lang)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              updateFilters({ lowStockOnly: !filters.lowStockOnly })
            }
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              filters.lowStockOnly
                ? "border-red-500/60 bg-red-500/15 text-red-300"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.lowStockOnlyBtn}
          </button>
        </div>
      )}

      {/* Dynamic Total Cost Summary (updates with table filters) */}
      {tab === "stocks" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-wider text-amber-300/80">
              {t.summaryTotalCost}
            </p>
            <p className="text-xl font-bold text-amber-400 mt-1">
              {loading
                ? "..."
                : `${formatDecimalBaht(stockSummary.totalCost) ?? "0"} ฿`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {t.summaryTotalUnits}
            </p>
            <p className="text-xl font-bold text-slate-100 mt-1">
              {loading
                ? "..."
                : stockSummary.totalUnits.toLocaleString("en-US")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {t.summaryRows}
            </p>
            <p className="text-xl font-bold text-slate-100 mt-1">
              {loading ? "..." : stockSummary.rowCount.toLocaleString("en-US")}
            </p>
          </div>
        </div>
      )}

      {/* Transfers Tab Filters + Product Search */}
      {tab === "transfers" && (
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-60">
            <input
              value={transferSearch}
              onChange={(e) => setTransferSearch(e.target.value)}
              placeholder={t.transferSearchPlaceholder}
              className={`${selectClass} w-full pr-10`}
            />
            {transferSearch && (
              <button
                onClick={() => setTransferSearch("")}
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Clear search"
              >
                X
              </button>
            )}
          </div>

          <select
            value={transferFilters.status}
            onChange={(e) => updateTransferFilters({ status: e.target.value })}
            className={selectClass}
          >
            <option value="">{t.allTransferStatuses}</option>
            {TRANSFER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {transferStatusLabel(st, lang)}
              </option>
            ))}
          </select>

          {selectedBranchId && (
            <select
              value={transferFilters.direction}
              onChange={(e) =>
                updateTransferFilters({ direction: e.target.value })
              }
              className={selectClass}
            >
              <option value="">{t.allDirections}</option>
              <option value="INCOMING">{t.dirIncoming}</option>
              <option value="OUTGOING">{t.dirOutgoing}</option>
            </select>
          )}
        </div>
      )}

      {/* Movements Tab Product / Ref Search */}
      {tab === "movements" && (
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-60">
            <input
              value={movementSearch}
              onChange={(e) => setMovementSearch(e.target.value)}
              placeholder={t.movementSearchPlaceholder}
              className={`${selectClass} w-full pr-10`}
            />
            {movementSearch && (
              <button
                onClick={() => setMovementSearch("")}
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Clear search"
              >
                X
              </button>
            )}
          </div>
        </div>
      )}

      {/* Serials Tab Global S/N Search + Status Filter */}
      {tab === "serials" && (
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="relative flex-1 min-w-60">
            <input
              value={serialSearch}
              onChange={(e) => setSerialSearch(e.target.value)}
              placeholder={t.serialSearchPlaceholder}
              className={`${selectClass} w-full pr-10`}
            />
            {serialSearch && (
              <button
                onClick={() => setSerialSearch("")}
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition cursor-pointer"
                title="Clear search"
              >
                X
              </button>
            )}
          </div>

          <select
            value={serialFilters.status}
            onChange={(e) => updateSerialFilters({ status: e.target.value })}
            className={selectClass}
          >
            <option value="">{t.allSerialStatuses}</option>
            {SERIAL_ITEM_STATUSES.map((st) => (
              <option key={st} value={st}>
                {serialItemStatusLabel(st, lang)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Out-of-Stock (0 qty) Alert Banner for tracked Products */}
      {tab === "stocks" && !loading && outOfStockProducts.length > 0 && (
        <div className="mb-5 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3.5">
          <p className="text-xs font-bold text-red-300 mb-2">
            🚨 {t.outOfStockTitle} ({outOfStockProducts.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {outOfStockProducts.map((p) => {
              const canEditMin =
                selectedBranchId &&
                (user?.role === "ADMIN" ||
                  (user?.role === "MANAGER" &&
                    selectedBranchId === currentBranch?.id));

              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!canEditMin}
                  onClick={() =>
                    canEditMin &&
                    setMinStockTarget({
                      branchId: selectedBranchId,
                      branch: selectedBranch,
                      productId: p.id,
                      product: p,
                      branchMinStockQty: p.hasBranchMinOverride
                        ? p.effectiveMinStockQty
                        : null,
                      hasBranchMinOverride: p.hasBranchMinOverride,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-slate-950/30 px-2.5 py-1 text-xs text-red-200 ${
                    canEditMin ? "hover:border-amber-400/60 cursor-pointer" : ""
                  }`}
                >
                  <span className="font-mono font-bold text-amber-300">
                    {p.code}
                  </span>
                  <span>{productName(p, lang)}</span>
                  <span className="text-[10px] text-red-300/80">
                    (0 / {t.minShort} {p.effectiveMinStockQty})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {/* Main Content Table */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-x-auto">
        {tab === "stocks" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-slate-500 uppercase border-b border-slate-800">
                <th className="px-5 py-3 font-semibold">{t.colBranchZone}</th>
                <th className="px-5 py-3 font-semibold">{t.colProduct}</th>
                <th className="px-5 py-3 font-semibold">{t.colPurpose}</th>
                <th className="px-5 py-3 font-semibold">{t.colQty}</th>
                <th className="px-5 py-3 font-semibold">{t.colTotalCost}</th>
                <th className="px-5 py-3 font-semibold text-right">
                  {t.colActions}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.loading}
                  </td>
                </tr>
              ) : stocks.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.emptyStocks}
                  </td>
                </tr>
              ) : (
                stocks.map((s) => {
                  const canMoveRow =
                    user?.role === "ADMIN" || s.branchId === currentBranch?.id;
                  const lotCount = s.lots?.length ?? 0;

                  return (
                    <tr
                      key={s.id}
                      className={`border-b border-slate-800/60 last:border-0 transition ${
                        s.isLowStock
                          ? "bg-red-500/10 hover:bg-red-500/15"
                          : "hover:bg-slate-800/30 "
                      }`}
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-xs font-mono font-bold text-amber-400">
                          {s.branch.code} / {s.zone.code}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {zoneName(s.zone, lang)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-amber-300">
                            {s.product.code}
                          </span>
                          <p className="font-semibold text-slate-100">
                            {productName(s.product, lang)}
                          </p>
                          {s.product.brand && (
                            <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 border border-slate-700">
                              {s.product.brand}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {productCategoryLabel(s.product.category, lang)}
                          {s.product.serialTracking !== "NONE" && (
                            <>
                              {" • "}
                              <span className="text-amber-300/80">
                                {serialTrackingShortLabel(
                                  s.product.serialTracking,
                                  lang,
                                )}
                              </span>
                            </>
                          )}
                        </p>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                            s.purpose === "FOR_SALE"
                              ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                              : "bg-sky-500/10 text-sky-300 border border-sky-500/20"
                          }`}
                        >
                          {stockPurposeLabel(s.purpose, lang)}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-bold text-slate-100">
                          {s.availableQty}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            {productUnit(s.product, lang)}
                          </span>
                        </p>
                        {s.reservedQty > 0 && (
                          <p className="text-[11px] text-amber-400 mt-0.5">
                            ({t.reservedLabel}: {s.reservedQty} / {s.quantity})
                          </p>
                        )}
                        {s.isLowStock && (
                          <p className="mt-1">
                            <span className="inline-flex items-center gap-1 rounded-md bg-red-500/20 border border-red-500/40 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                              ⚠️ {t.lowStockBadge} ({t.branchTotalShort}:{" "}
                              {s.branchAvailableQty}/{s.effectiveMinStockQty}
                              {s.hasBranchMinOverride
                                ? ` • ${t.minStockBranchTag}`
                                : ""}
                              )
                            </span>
                          </p>
                        )}
                      </td>

                      {/* Exact FIFO Total Cost + Clickable Lot Breakdown */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {lotCount > 0 ? (
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-amber-300">
                                {formatDecimalBaht(s.totalCost)} ฿
                              </p>
                              <button
                                type="button"
                                onClick={() => setLotTarget(s)}
                                className="rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition cursor-pointer"
                              >
                                {lotCount} {t.lotCountLabel}
                              </button>
                            </div>
                            {s.avgUnitCost !== null && (
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {t.avgCostShort}:{" "}
                                {formatDecimalBaht(s.avgUnitCost)} ฿
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-600">-</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2 whitespace-nowrap">
                          {s.product.serialTracking !== "NONE" && (
                            <button
                              type="button"
                              onClick={() => setSerialTarget(s)}
                              className="px-3 py-1.5 rounded-lg text-xs text-slate-200 border border-slate-700 hover:border-amber-400/60 transition cursor-pointer"
                            >
                              🏷️ {t.viewSerials}
                            </button>
                          )}
                          {s.purpose === "FOR_SALE" &&
                            (user?.role === "ADMIN" ||
                              (user?.role === "MANAGER" &&
                                s.branchId === currentBranch?.id)) && (
                              <button
                                type="button"
                                onClick={() => setMinStockTarget(s)}
                                className={`px-3 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                                  s.hasBranchMinOverride
                                    ? "text-amber-300 border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20"
                                    : "text-slate-300 border-slate-700 hover:border-amber-400/60"
                                }`}
                              >
                                {t.minStockBtn}
                                {s.effectiveMinStockQty !== null &&
                                s.effectiveMinStockQty !== undefined
                                  ? ` (${s.effectiveMinStockQty})`
                                  : ""}
                              </button>
                            )}
                          {canMoveRow && s.availableQty > 0 && (
                            <button
                              type="button"
                              onClick={() => setMoveTarget(s)}
                              className="px-3 py-1.5 rounded-lg text-xs text-amber-300 border border-amber-500/40 hover:bg-amber-500/10 transition cursor-pointer"
                            >
                              {t.moveBtn}
                            </button>
                          )}
                          {user?.role === "ADMIN" && (
                            <button
                              type="button"
                              onClick={() => setAdjustTarget(s)}
                              className="px-3 py-1.5 rounded-lg text-xs text-red-300 border border-red-500/30 hover:bg-red-500/10 transition cursor-pointer"
                            >
                              {t.adjustBtn}
                            </button>
                          )}
                          {currentBranch &&
                            s.branchId !== currentBranch.id &&
                            s.availableQty > 0 && (
                              <button
                                type="button"
                                onClick={() => setTransferStockTarget(s)}
                                className="px-3 py-1.5 rounded-lg text-xs text-sky-300 border border-sky-500/40 hover:bg-sky-500/10 transition cursor-pointer"
                              >
                                {t.requestTransferBtn}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : tab === "transfers" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-slate-500 uppercase border-b border-slate-800">
                <th className="px-5 py-3 font-semibold">{t.colRequestNo}</th>
                <th className="px-5 py-3 font-semibold">{t.colProduct}</th>
                <th className="px-5 py-3 font-semibold">{t.colFromTo}</th>
                <th className="px-5 py-3 font-semibold">{t.colApprovals}</th>
                <th className="px-5 py-3 font-semibold">
                  {t.colTransferStatus}
                </th>
                <th className="px-5 py-3 font-semibold text-right">
                  {t.colActions}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.loading}
                  </td>
                </tr>
              ) : transfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.emptyTransfers}
                  </td>
                </tr>
              ) : (
                transfers.map((tr) => {
                  const busy = busyTransferId === tr.id;
                  const isAdmin = user?.role === "ADMIN";
                  const isManager = user?.role === "MANAGER";

                  const canApproveTarget =
                    tr.status === "PENDING_APPROVAL" &&
                    !tr.targetApprovedById &&
                    (isAdmin ||
                      (isManager && tr.targetBranchId === currentBranch?.id));

                  const canApproveSource =
                    tr.status === "PENDING_APPROVAL" &&
                    !tr.sourceApprovedById &&
                    (isAdmin ||
                      (isManager && tr.sourceBranchId === currentBranch?.id));

                  const canComplete =
                    tr.status === "APPROVED" &&
                    (isAdmin || tr.targetBranchId === currentBranch?.id);

                  const canReject =
                    ["PENDING_APPROVAL", "APPROVED"].includes(tr.status) &&
                    (isAdmin ||
                      (isManager &&
                        (tr.sourceBranchId === currentBranch?.id ||
                          tr.targetBranchId === currentBranch?.id)));

                  const canCancel =
                    ["PENDING_APPROVAL", "APPROVED"].includes(tr.status) &&
                    (tr.requestedById === user?.id ||
                      isAdmin ||
                      (isManager && tr.targetBranchId === currentBranch?.id));

                  const hasShortage =
                    tr.status === "COMPLETED" &&
                    tr.receivedQty !== null &&
                    tr.receivedQty !== undefined &&
                    tr.receivedQty < tr.quantity;

                  const rowBgClass =
                    tr.status === "PENDING_APPROVAL"
                      ? "bg-amber-500/10 hover:bg-amber-500/15"
                      : tr.status === "APPROVED"
                        ? "bg-sky-500/10 hover:bg-sky-500/15"
                        : "opacity-60 hover:opacity-90";

                  return (
                    <tr
                      key={tr.id}
                      className={`border-b border-slate-800/60 last:border-0 transition ${rowBgClass}`}
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-amber-400">
                          {tr.requestNo}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateTime(tr.createdAt, lang)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-100">
                          <span className="font-mono text-xs text-amber-300 mr-1.5">
                            {tr.product.code}
                          </span>
                          {productName(tr.product, lang)}{" "}
                          <span className="text-emerald-300 font-bold">
                            ×{tr.quantity}
                          </span>
                        </p>
                        {hasShortage && (
                          <p className="text-[11px] text-amber-300 mt-0.5">
                            ⚠️ {t.shortageReceivedBadge}: {tr.receivedQty}/
                            {tr.quantity} (
                            {tr.discrepancyAction === "WRITE_OFF"
                              ? t.shortageWriteOffTag
                              : t.shortageReturnedTag}
                            ) {tr.discrepancyNote && `${tr.discrepancyNote}`}
                          </p>
                        )}
                        {tr.serialNumbers?.length > 0 && (
                          <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                            S/N: {tr.serialNumbers.join(", ")}
                          </p>
                        )}
                        {tr.reason && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {tr.reason}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-300">
                        {selectedBranchId && (
                          <span
                            className={`inline-block mb-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              tr.targetBranchId === selectedBranchId
                                ? "bg-emerald-500/10 text-emerald-300"
                                : "bg-sky-500/10 text-sky-300"
                            }`}
                          >
                            {tr.targetBranchId === selectedBranchId
                              ? t.badgeIncoming
                              : t.badgeOutgoing}
                          </span>
                        )}
                        <p>
                          {tr.sourceBranch.code}
                          {tr.sourceZone ? `/${tr.sourceZone.code}` : ""}
                          <span className="mx-1.5 text-amber-400">➔</span>
                          {tr.targetBranch.code}/{tr.targetZone.code}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {stockPurposeLabel(tr.sourcePurpose, lang)} ➔{" "}
                          {stockPurposeLabel(tr.targetPurpose, lang)}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-xs whitespace-nowrap space-y-1">
                        <p>
                          {tr.targetApprovedById ? "✅" : "⏳"}{" "}
                          <span className="text-slate-300">
                            {t.targetMgrLabel}
                          </span>
                        </p>
                        <p>
                          {tr.sourceApprovedById ? "✅" : "⏳"}{" "}
                          <span className="text-slate-300">
                            {t.sourceMgrLabel}
                          </span>
                        </p>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                            tr.status === "COMPLETED"
                              ? "bg-emerald-500/10 text-emerald-300"
                              : tr.status === "APPROVED"
                                ? "bg-sky-500/10 text-sky-300"
                                : tr.status === "PENDING_APPROVAL"
                                  ? "bg-amber-400/10 text-amber-300"
                                  : "bg-red-500/10 text-red-300"
                          }`}
                        >
                          {transferStatusLabel(tr.status, lang)}
                        </span>
                        {tr.rejectReason && (
                          <p className="text-[11px] text-red-300/80 mt-1">
                            {tr.rejectReason}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end flex-wrap gap-2 whitespace-nowrap">
                          {canApproveTarget && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runTransferAction(tr.id, () =>
                                  approveTransferRequest(tr.id, {
                                    side: "TARGET",
                                  }),
                                )
                              }
                              className="px-3 py-1.5 rounded-lg text-xs text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/10 disabled:opacity-50 transition cursor-pointer"
                            >
                              {t.approveTargetBtn}
                            </button>
                          )}

                          {canApproveSource && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setApproveTarget(tr)}
                              className="px-3 py-1.5 rounded-lg text-xs text-amber-300 border border-amber-500/40 hover:bg-amber-500/10 disabled:opacity-50 transition cursor-pointer"
                            >
                              {t.approveSourceBtn}
                            </button>
                          )}

                          {canComplete && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setCompleteTarget(tr)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
                            >
                              {t.completeTransferBtn}
                            </button>
                          )}

                          {canReject && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setRejectTarget(tr)}
                              className="px-3 py-1.5 rounded-lg text-xs text-red-300 border border-red-500/30 hover:bg-red-500/10 disabled:opacity-50 transition cursor-pointer"
                            >
                              {t.rejectBtn}
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runTransferAction(tr.id, () =>
                                  cancelTransferRequest(tr.id),
                                )
                              }
                              className="px-3 py-1.5 rounded-lg text-xs text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
                            >
                              {t.cancelRequestBtn}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : tab === "serials" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-slate-500 uppercase border-b border-slate-800">
                <th className="px-5 py-3 font-semibold">{t.colSerialNo}</th>
                <th className="px-5 py-3 font-semibold">{t.colProduct}</th>
                <th className="px-5 py-3 font-semibold">{t.colLocation}</th>
                <th className="px-5 py-3 font-semibold">{t.colSerialStatus}</th>
                <th className="px-5 py-3 font-semibold">{t.colCostWarranty}</th>
                <th className="px-5 py-3 font-semibold">{t.colSerialNote}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.loading}
                  </td>
                </tr>
              ) : serialItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.emptySerials}
                  </td>
                </tr>
              ) : (
                serialItems.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-slate-800/60 last:border-0"
                  >
                    <td className="px-5 py-4 whitespace-nowrap">
                      <p className="font-mono text-xs font-bold text-amber-400">
                        🏷️ {item.serialNumber}
                      </p>
                      {item.lot?.lotCode && (
                        <p className="font-mono text-[11px] text-slate-500 mt-0.5">
                          PO: {item.lot.lotCode}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-amber-300">
                          {item.product.code}
                        </span>
                        <p className="font-semibold text-slate-100">
                          {productName(item.product, lang)}
                        </p>
                        {item.product.brand && (
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 border border-slate-700">
                            {item.product.brand}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs whitespace-nowrap">
                      {item.branch ? (
                        <p className="font-mono text-slate-200">
                          {item.branch.code}
                          {item.zone ? `/${item.zone.code}` : ""}
                        </p>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                      {item.zone && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {zoneName(item.zone, lang)} •{" "}
                          {stockPurposeLabel(item.purpose, lang)}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          item.status === "IN_STOCK"
                            ? "bg-emerald-500/10 text-emerald-300"
                            : item.status === "IN_TRANSIT"
                              ? "bg-sky-500/10 text-sky-300"
                              : item.status === "SOLD"
                                ? "bg-purple-500/10 text-purple-300"
                                : "bg-red-500/10 text-red-300"
                        }`}
                      >
                        {serialItemStatusLabel(item.status, lang)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-xs whitespace-nowrap">
                      <p className="text-slate-200 font-medium">
                        {item.unitCost !== null
                          ? `${formatDecimalBaht(item.unitCost)} ฿`
                          : "-"}
                      </p>
                      {item.warrantyExpAt && (
                        <p className="text-[11px] text-emerald-300/80 mt-0.5">
                          {t.warrantyUntil}:{" "}
                          {formatDateTime(item.warrantyExpAt, lang)}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-xs text-slate-400">
                      {item.note && (
                        <p className="text-slate-300">{item.note}</p>
                      )}
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatDateTime(item.updatedAt, lang)}
                      </p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wider text-slate-500 uppercase border-b border-slate-800">
                <th className="px-5 py-3 font-semibold">{t.colTime}</th>
                <th className="px-5 py-3 font-semibold">{t.colType}</th>
                <th className="px-5 py-3 font-semibold">{t.colProduct}</th>
                <th className="px-5 py-3 font-semibold">{t.colFromTo}</th>
                <th className="px-5 py-3 font-semibold">{t.colRefNote}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.loading}
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    {t.emptyMovements}
                  </td>
                </tr>
              ) : (
                movements.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b border-slate-800/60 last:border-0"
                  >
                    <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                      {formatDateTime(m.createdAt, lang)}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className="inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-400/10 text-amber-300 border border-amber-400/20">
                        {movementTypeLabel(m.type, lang)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-100">
                        <span className="font-mono text-xs text-amber-300 mr-1.5">
                          {m.product.code}
                        </span>
                        {productName(m.product, lang)}{" "}
                        <span className="text-emerald-300 font-bold">
                          ×{m.quantity}
                        </span>
                      </p>
                      {Array.isArray(m.serialNumbers) &&
                        m.serialNumbers.length > 0 && (
                          <p className="font-mono text-[11px] text-slate-400 mt-0.5">
                            S/N: {m.serialNumbers.join(", ")}
                          </p>
                        )}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-300">
                      {m.fromZone ? (
                        <span>
                          {m.fromBranch?.code}/{m.fromZone.code} (
                          {stockPurposeLabel(m.fromPurpose, lang)})
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          {m.type === "RECEIVE" ? "Supplier" : "-"}
                        </span>
                      )}
                      <span className="mx-1.5 text-amber-400">➔</span>
                      {m.toZone ? (
                        <span>
                          {m.toBranch?.code}/{m.toZone.code} (
                          {stockPurposeLabel(m.toPurpose, lang)})
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400">
                      {m.referenceCode && (
                        <p className="font-mono text-slate-200">
                          {m.referenceCode}
                        </p>
                      )}
                      {m.note && <p className="mt-0.5">{m.note}</p>}
                      {!m.referenceCode && !m.note && "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal 1: Receive Stock */}
      {receiveOpen && (
        <ReceiveStockModal
          open={receiveOpen}
          lang={lang}
          branch={selectedBranch}
          zones={zones}
          products={products}
          onClose={() => setReceiveOpen(false)}
          onSuccess={() => {
            setReceiveOpen(false);
            triggerReload();
          }}
        />
      )}

      {/* Modal 2: Move Stock within Same Branch */}
      <MoveStockModal
        stock={moveTarget}
        lang={lang}
        zones={zones}
        onClose={() => setMoveTarget(null)}
        onSuccess={() => {
          setMoveTarget(null);
          triggerReload();
        }}
      />

      {/* Modal 2.5: Admin Stock Adjustment / Write-Off */}
      <AdjustStockModal
        open={adjustOpen}
        stock={adjustTarget}
        branch={selectedBranch}
        zones={zones}
        products={products}
        lang={lang}
        onClose={() => {
          setAdjustTarget(null);
          setAdjustOpen(false);
        }}
        onSuccess={() => {
          setAdjustTarget(null);
          setAdjustOpen(false);
          triggerReload();
        }}
      />

      {/* Modal 3: Quick Serial Number Viewer & In-Place Registration */}
      {serialTarget && (
        <SerialListModal
          key={serialTarget.id}
          stock={serialTarget}
          lang={lang}
          t={t}
          canWrite={
            user?.role === "ADMIN" ||
            serialTarget.branchId === currentBranch?.id
          }
          onClose={() => setSerialTarget(null)}
        />
      )}

      {/* Modal 4. FIFO Lot Cost Breakdown */}
      {lotTarget && (
        <LotListModal
          stock={lotTarget}
          lang={lang}
          t={t}
          onClose={() => setLotTarget(null)}
        />
      )}

      {/* Modal 5: Request Inter-Branch Transfer */}
      <RequestTransferModal
        stock={transferStockTarget}
        targetBranch={currentBranch}
        lang={lang}
        onClose={() => setTransferStockTarget(null)}
        onSuccess={() => {
          setTransferStockTarget(null);
          if (currentBranch?.id && selectedBranchId !== currentBranch.id) {
            setSelectedBranchId(currentBranch.id);
            setFilters((f) => ({ ...f, zoneId: "" }));
          }
          handleTabChange("transfers");
          triggerReload();
        }}
      />

      {/* Modal 6: Source Manager Approval */}
      <ApproveTransferModal
        transfer={approveTarget}
        lang={lang}
        onClose={() => setApproveTarget(null)}
        onSuccess={() => {
          setApproveTarget(null);
          triggerReload();
        }}
      />

      {/* Modal 7: Confirm transfer receipt (with shortage handling) */}
      {completeTarget && (
        <ConfirmReceiptModal
          key={completeTarget.id}
          transfer={completeTarget}
          lang={lang}
          t={t}
          onClose={() => setCompleteTarget(null)}
          onSuccess={() => {
            setCompleteTarget(null);
            triggerReload();
          }}
        />
      )}

      {/* Modal 8: Reject Transfer with Reason */}
      {rejectTarget && (
        <RejectTransferModal
          key={rejectTarget.id}
          transfer={rejectTarget}
          t={t}
          busy={busyTransferId === rejectTarget.id}
          onClose={() => setRejectTarget(null)}
          onConfirm={(reason) =>
            runTransferAction(rejectTarget.id, async () => {
              await rejectTransferRequest(rejectTarget.id, reason);
              setRejectTarget(null);
            })
          }
        />
      )}

      {/* Modal 9: Branch-Specific Min Stock Override */}
      {minStockTarget && (
        <BranchMinStockModal
          key={`${minStockTarget.branchId}:${minStockTarget.productId}`}
          target={minStockTarget}
          lang={lang}
          t={t}
          onClose={() => setMinStockTarget(null)}
          onSuccess={() => {
            setMinStockTarget(null);
            triggerReload();
          }}
        />
      )}
    </div>
  );
}

function ConfirmReceiptModal({ transfer, lang, t, onClose, onSuccess }) {
  const hasSerials = (transfer.serialNumbers?.length ?? 0) > 0;

  const [receivedQty, setReceivedQty] = useState(String(transfer.quantity));
  const [checkedSerials, setCheckedSerials] = useState(
    () => transfer.serialNumbers ?? [],
  );
  const [discrepancyAction, setDiscrepancyAction] =
    useState("RETURN_TO_SOURCE");
  const [discrepancyNote, setDiscrepancyNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const effectiveQty = hasSerials ? checkedSerials.length : Number(receivedQty);
  const isShortage =
    Number.isInteger(effectiveQty) &&
    effectiveQty >= 1 &&
    effectiveQty < transfer.quantity;
  const shortageQty = isShortage ? transfer.quantity - effectiveQty : 0;

  function toggleSerial(sn) {
    setCheckedSerials((prev) =>
      prev.includes(sn) ? prev.filter((item) => item !== sn) : [...prev, sn],
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await completeTransferRequest(transfer.id, {
        receivedQty: effectiveQty,
        ...(hasSerials ? { receivedSerialNumbers: checkedSerials } : {}),
        ...(isShortage
          ? {
              discrepancyAction,
              discrepancyNote: discrepancyNote.trim() || undefined,
            }
          : {}),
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
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              {t.receiptModalTitle}
            </h3>
            <p className="text-xs font-mono text-amber-400 mt-0.5">
              {transfer.requestNo}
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

        {/* Summary */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs space-y-1">
          <p className="font-semibold text-slate-100">
            <span className="font-mono text-amber-300 mr-1.5">
              {transfer.product.code}
            </span>
            {productName(transfer.product, lang)}
          </p>
          <p className="text-slate-400">
            {t.receiptApprovedQty}:{" "}
            <strong className="text-emerald-300">
              {transfer.quantity} {productUnit(transfer.product, lang)}
            </strong>{" "}
            • {transfer.sourceBranch.code} ➔ {transfer.targetBranch.code}/
            {transfer.targetZone.code}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          {hasSerials ? (
            <div>
              <span className="block text-xs text-slate-400 mb-2">
                {t.receiptSerialsLabel} ({checkedSerials.length}/
                {transfer.quantity})
              </span>
              <div className="grid sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {transfer.serialNumbers.map((sn) => {
                  const checked = checkedSerials.includes(sn);
                  return (
                    <label
                      key={sn}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-mono cursor-pointer transition ${
                        checked
                          ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-200"
                          : "border-red-500/30 bg-red-500/5 text-slate-400 line-through"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSerial(sn)}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-emerald-400 focus:ring-emerald-400 "
                      />
                      <span>{sn}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : (
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1.5">
                {t.receiptActualQty} <span className="text-amber-400">*</span>
              </span>
              <input
                type="number"
                min="1"
                max={transfer.quantity}
                step="1"
                value={receivedQty}
                onChange={(e) => setReceivedQty(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </label>
          )}

          {/* Shortage Handling Section (only show when received < approved)*/}
          {isShortage && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
              <p className="text-xs font-semibold text-amber-300">
                ⚠️ {t.receiptShortageBanner}: {shortageQty}{" "}
                {productUnit(transfer.product, lang)}
              </p>

              <div className="space-y-2">
                <span className="block text-xs text-slate-300">
                  {t.receiptActionLabel}
                </span>
                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="discrepancyAction"
                    value="RETURN_TO_SOURCE"
                    checked={discrepancyAction === "RETURN_TO_SOURCE"}
                    onChange={(e) => setDiscrepancyAction(e.target.value)}
                    className="mt-0.5 text-amber-400 focus:ring-amber-400"
                  />
                  <span>{t.receiptActionReturn}</span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="discrepancyAction"
                    value="WRITE_OFF"
                    checked={discrepancyAction === "WRITE_OFF"}
                    onChange={(e) => setDiscrepancyAction(e.target.value)}
                    className="mt-0.5 text-red-400 focus:ring-red-400"
                  />
                  <span>{t.receiptActionWriteOff}</span>
                </label>
              </div>

              <label className="block">
                <span className="block text-xs text-slate-300 mb-1">
                  {t.receiptNoteLabel}
                </span>
                <input
                  value={discrepancyNote}
                  onChange={(e) => setDiscrepancyNote(e.target.value)}
                  placeholder={t.receiptNotePlaceholder}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
                />
              </label>
            </div>
          )}

          <p className="text-[11px] text-slate-500">{t.receiptOverageHint}</p>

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
              {t.cancelLabel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-emerald-400 text-slate-950 text-xs font-semibold hover:bg-emerald-300 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? t.confirmReceiptSaving : t.confirmReceiptSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LotListModal({ stock, lang, t, onClose }) {
  const lots = stock.lots ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              📦 {t.lotModalTitle}
            </h3>
            <p className="text-xs text-amber-400 mt-0.5">
              {stock.product.code} — {productName(stock.product, lang)} (
              {stock.branch.code}/{stock.zone.code})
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

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">
          {lots.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {t.lotEmpty}
            </p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
                  <th className="px-4 py-2.5 font-semibold">{t.lotColCode}</th>
                  <th className="px-4 py-2.5 font-semibold">{t.lotColDate}</th>
                  <th className="px-4 py-2.5 font-semibold text-right">
                    {t.lotColQty}
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-right">
                    {t.lotColUnitCost}
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-right">
                    {t.lotColSubtotal}
                  </th>
                </tr>
              </thead>
              <tbody>
                {lots.map((l) => {
                  const subtotal =
                    Math.round(l.quantity * l.unitCost * 100) / 100;
                  return (
                    <tr
                      key={l.id}
                      className="border-b border-slate-800/60 last:border-0"
                    >
                      <td className="px-4 py-2.5 font-mono text-slate-200">
                        {l.lotCode || (
                          <span className="text-slate-500 font-sans">
                            {t.lotNoCode}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                        {formatDateTime(l.receivedAt, lang)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-100">
                        {l.quantity}{" "}
                        <span className="text-slate-500 font-normal">
                          / {l.initialQty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-300">
                        {formatDecimalBaht(l.unitCost)} ฿
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-amber-300">
                        {formatDecimalBaht(subtotal)} ฿
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-800 bg-slate-900/60">
                  <td
                    colSpan={2}
                    className="px-4 py-2.5 font-semibold text-slate-300"
                  >
                    {t.colTotalCost}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-100">
                    {stock.quantity}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-400">
                    {stock.avgUnitCost !== null
                      ? `${formatDecimalBaht(stock.avgUnitCost)} ฿`
                      : "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-amber-400">
                    {formatDecimalBaht(stock.totalCost)} ฿
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div className="flex justify-end mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}

function SerialListModal({ stock, lang, t, canWrite, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [serialText, setSerialText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchSerialItems({
      branchId: stock.branchId,
      zoneId: stock.zoneId,
      productId: stock.productId,
      purpose: stock.purpose,
      status: "IN_STOCK",
    })
      .then((data) => {
        if (!cancelled) setItems(data.serialItems ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [stock, reloadCount]);

  const unregisteredQty = Math.max(0, stock.quantity - items.length);

  async function handleRegister(e) {
    e.preventDefault();
    const serialNumbers = serialText
      .split(/[\n,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    if (serialNumbers.length === 0) return;

    setSubmitting(true);
    setError("");
    try {
      await registerSerialNumbers({
        branchId: stock.branchId,
        zoneId: stock.zoneId,
        productId: stock.productId,
        purpose: stock.purpose,
        serialNumbers,
      });
      setSerialText("");
      setLoading(true);
      setReloadCount((c) => c + 1);
    } catch (err) {
      setError(inventoryErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              🏷️ {t.serialModalTitle}
            </h3>
            <p className="text-xs text-amber-400 mt-0.5">
              {stock.product.code} — {productName(stock.product, lang)} (
              {stock.zone.code})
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

        {!loading && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-xs">
            <span className="text-slate-400">
              {t.unregisteredHint}{" "}
              <strong className="text-amber-300">{unregisteredQty}</strong> /{" "}
              {stock.quantity}
            </span>
            <span className="text-emerald-300 font-semibold">
              S/N: {items.length}
            </span>
          </div>
        )}

        {!loading && canWrite && unregisteredQty > 0 && (
          <form
            onSubmit={handleRegister}
            className="mt-4 space-y-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5"
          >
            <label className="block">
              <span className="block text-xs font-medium text-amber-300 mb-1.5">
                {t.addSerialsLabel}
              </span>
              <textarea
                rows={3}
                value={serialText}
                onChange={(e) => setSerialText(e.target.value)}
                placeholder={t.addSerialsPlaceholder}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
              />
            </label>

            {error && (
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !serialText.trim()}
                className="px-4 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 transition disabled:opacity-50 cursor-pointer"
              >
                {submitting ? t.savingSerials : t.saveSerials}
              </button>
            </div>
          </form>
        )}

        <div className="mt-4">
          {loading ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {t.serialModalLoading}
            </p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              {t.serialModalEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between px-4 py-2.5 text-xs"
                >
                  <span className="font-mono font-semibold text-amber-300">
                    {item.serialNumber}
                  </span>
                  <span className="text-slate-400">
                    {serialItemStatusLabel(item.status, lang)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex justify-end mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}

function RejectTransferModal({ transfer, t, busy, onClose, onConfirm }) {
  const [reason, setReason] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    onConfirm(reason.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <h3 className="text-base font-bold text-slate-100">
          {t.rejectModalTitle}
        </h3>
        <p className="text-xs font-mono text-amber-400 mt-1">
          {transfer.requestNo}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          <label className="block">
            <span className="block text-xs text-slate-400 mb-1.5">
              {t.rejectReasonLabel}
            </span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t.rejectReasonPlaceholder}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
            />
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition cursor-pointer"
            >
              {t.cancelLabel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-red-500 text-white text-xs font-semibold hover:bg-red-400 disabled:opacity-50 transition cursor-pointer"
            >
              {t.confirmRejectBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function BranchMinStockModal({ target, lang, t, onClose, onSuccess }) {
  const [minQty, setMinQty] = useState(
    target.hasBranchMinOverride && target.branchMinStockQty !== null
      ? String(target.branchMinStockQty)
      : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function saveValue(nextValue) {
    setSubmitting(true);
    setError("");
    try {
      await setBranchMinStock({
        branchId: target.branchId,
        productId: target.productId,
        minStockQty: nextValue,
      });
      onSuccess();
    } catch (err) {
      setError(inventoryErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = minQty.trim();
    saveValue(trimmed === "" ? null : Number(trimmed));
  }

  const globalMin = target.product?.minStockQty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-100">
              🎯 {t.minStockModalTitle}
            </h3>
            <p className="text-xs text-amber-400 mt-0.5">
              {target.branch?.code} — {target.product.code} (
              {productName(target.product, lang)})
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

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs text-slate-400 flex items-center justify-between">
          <span>{t.minStockGlobalLabel}:</span>
          <strong className="text-slate-200">
            {globalMin !== null && globalMin !== undefined
              ? globalMin
              : t.minStockNone}
          </strong>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4" noValidate>
          <label className="block">
            <span className="block text-xs text-slate-300 mb-1.5">
              {t.minStockInputLabel}
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={minQty}
              onChange={(e) => setMinQty(e.target.value)}
              placeholder={t.minStockPlaceholder}
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400"
            />
          </label>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
            {target.hasBranchMinOverride ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => saveValue(null)}
                className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
              >
                {t.minStockClearBtn}
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300 hover:bg-slate-800 transition cursor-pointer"
              >
                {t.cancelLabel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 disabled:opacity-50 transition cursor-pointer"
              >
                {submitting ? t.minStockSaving : t.minStockSave}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
