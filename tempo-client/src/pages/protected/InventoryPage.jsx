import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  fetchInventoryOptions,
  fetchInventoryStocks,
  fetchInventoryMovements,
  fetchSerialItems,
  registerSerialNumbers,
} from "../../services/inventory.js";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  STOCK_PURPOSES,
  stockPurposeLabel,
  serialTrackingShortLabel,
  movementTypeLabel,
  serialItemStatusLabel,
  branchName,
  zoneName,
  productName,
  productUnit,
  formatDecimalBaht,
} from "../../lib/userLabels.js";
import { buildTreeList, isZoneGroup } from "../../lib/tree.js";
import { inventoryErrorMessage } from "../../lib/inventoryErrors.js";
import { formatDateTime } from "../../lib/date.js";
import ReceiveStockModal from "../../components/ReceiveStockModal.jsx";
import MoveStockModal from "../../components/MoveStockModal.jsx";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้าจัดการงานสาขา",
    title: "คลังสินค้า & ทรัพย์สินสาขา",
    subtitle:
      "ตรวจสอบสต๊อกสินค้าทุกสาขา, รับสินค้าเข้าคลัง-โอนย้าย/เปลี่ยนสถานะสินค้าในสาขา",
    receiveBtn: "➕ รับสินค้าเข้าคลัง",
    readOnlyBadge: "ดูสต็อกต่างสาขา (ไม่สามารถแก้ไขข้อมูลสต็อกต่างสาขาได้)",
    tabStocks: "📦 สินค้าในสต็อก",
    tabMovements: "📜 ประวัติการเคลื่อนไหว",
    allBranches: "ทุกสาขา",
    allZones: "ทุกโซน / ห้อง",
    allCategories: "ทุกหมวดสินค้า",
    allPurposes: "ทุกวัตถุประสงค์",
    searchPlaceholder: "ค้นหาจากรหัสสินค้า, บาร์โค้ด, ยี่ห้อ, ชื่อสินค้า...",
    loading: "โหลดข้อมูลคลังสินค้า...",
    emptyStocks: "ไม่พบรายการสินค้าตามเงื่อนไขที่ระบุ",
    emptyMovements: "ยังไม่มีประวัติความเคลื่อนไหวในสาขานี้",
    colBranchZone: "สาขา / โซนจัดเก็บ",
    colProduct: "สินค้า / รหัส",
    colPurpose: "วัตถุประสงค์",
    colQty: "คงเหลือ (พร้อมใช้)",
    colPrice: "ราคาขาย (ก่อน VAT)",
    colActions: "จัดการ",
    reservedLabel: "จอง",
    viewSerials: "S/N",
    moveBtn: "🔄 ย้าย",
    colTime: "วัน / เวลา",
    colType: "ประเภทรายการ",
    colFromTo: "ต้นทาง ➔ ปลายทาง",
    colRefNote: "เอกสารอ้างอิง / หมายเหตุ",
    serialModalTitle: "หมายเลขเครื่อง",
    serialModalLoading: "โหลดหมายเลขเครื่อง...",
    serialModalEmpty: "ไม่มีหมายเลขเครื่องบันทึกในโซนนี้",
    close: "ปิด",
    unregisteredHint: "สินค้าที่ยังไม่ได้บันทึกหมายเลขเครื่อง",
    addSerialsLabel: "➕ บันทึกหมายเลขเครื่อง (1 หมายเลขต่อ 1 บรรทัด)",
    addSerialsPlaceholder: "พิมพ์หรือสแกนหมายเลขเครื่อง",
    saveSerials: "บันทึกหมายเลขเครื่อง",
    savingSerials: "กำลังบันทึก...",
  },
  en: {
    back: "⬅️ Back to dashboard",
    title: "Inventory & Branch Assets",
    subtitle:
      "View stock across branches, receive new stock, and move items within your branch",
    receiveBtn: "➕ Receive Stock",
    readOnlyBadge: "Cross-branch view only (read-only)",
    tabStocks: "📦 Stock On Hand",
    tabMovements: "📜 Movement History",
    allBranches: "All branches",
    allZones: "All zones / rooms",
    allCategories: "All categories",
    allPurposes: "All purposes",
    searchPlaceholder: "Search code, barcode, brand, or product name...",
    loading: "Loading inventory...",
    emptyStocks: "No stock found matching your filters",
    emptyMovements: "No inventory movements recorded yet",
    colBranchZone: "Branch / Zone",
    colProduct: "Product / Code",
    colPurpose: "Purpose",
    colQty: "On hand (Available)",
    colPrice: "Price (Excl. VAT)",
    colActions: "Actions",
    reservedLabel: "Reserved",
    viewSerials: "S/N",
    moveBtn: "🔄 Move",
    colTime: "Date / Time",
    colType: "Type",
    colFromTo: "From ➔ To",
    colRefNote: "Ref / Note",
    serialModalTitle: "Registered Serial Numbers",
    serialModalLoading: "Loading serial numbers...",
    serialModalEmpty: "No registered serial numbers in this zone",
    close: "Close",
    unregisteredHint: "๊Unregistered bulk unit",
    addSerialsLabel: "➕ Register Serial Numbers (1 per line)",
    addSerialsPlaceholder: "Type or scan S/N",
    saveSerials: "Save Serial Numbers",
    savingSerials: "Saving...",
  },
};

const selectClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500/60";

export default function InventoryPage({ lang, user, currentBranch }) {
  const t = TEXT[lang] ?? TEXT.th;

  const [tab, setTab] = useState("stocks");
  const [branches, setBranches] = useState([]);
  const [zones, setZones] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedBranchId, setSelectedBranchId] = useState(
    currentBranch?.id ?? "",
  );
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    zoneId: "",
    category: "",
    purpose: "",
    search: "",
  });

  const [stocks, setStocks] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Modals
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState(null);
  const [serialTarget, setSerialTarget] = useState(null);

  // Debounce search text info filters.search
  useEffect(() => {
    const q = search.trim();
    if (q === filters.search) return;
    const timer = setTimeout(() => {
      setLoading(true);
      setFilters((f) => ({ ...f, search: q }));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filters.search]);

  // Load branches, zones (for selectedBranchId)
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

  // Load stocks or Movements depending on active tab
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
          })
        : fetchInventoryMovements({
            branchId: selectedBranchId,
            limit: 80,
          });

    request
      .then((data) => {
        if (cancelled) return;
        if (tab === "stocks") {
          setStocks(data.stocks ?? []);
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
  }, [tab, selectedBranchId, filters, reloadKey, lang]);

  const orderedZones = useMemo(() => buildTreeList(zones), [zones]);

  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || currentBranch,
    [branches, selectedBranchId, currentBranch],
  );

  // User can write to the selected branch if ADMIN, or if it matches their active branch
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

  function handleTabChange(nextTab) {
    if (nextTab === tab) return;
    setLoading(true);
    setTab(nextTab);
  }

  function triggerReload() {
    setLoading(true);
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
            onClick={() => handleTabChange("movements")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              tab === "movements"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.tabMovements}
          </button>
        </div>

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

      {/* Stock Tab filters */}
      {tab === "stocks" && (
        <div className="flex flex-wrap gap-3 mb-6">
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
                <th className="px-5 py-3 font-semibold">{t.colPrice}</th>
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
                  const priceStr = formatDecimalBaht(s.product.sellingPrice);

                  return (
                    <tr
                      key={s.id}
                      className="border-b border-slate-800/60 last:border-0"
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
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap text-slate-300">
                        {priceStr ? `${priceStr}` : "-"}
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
                          {canMoveRow && s.availableQty > 0 && (
                            <button
                              type="button"
                              onClick={() => setMoveTarget(s)}
                              className="px-3 py-1.5 rounded-lg text-xs text-amber-300 border border-amber-500/40 hover:bg-amber-500/10 transition cursor-pointer"
                            >
                              {t.moveBtn}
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
                        <span className="text-slate-500">Supplier</span>
                      )}
                      <span className="mx-1.5 text-amber-400">➔</span>
                      {m.toZone ? (
                        <span>
                          {m.toBranch?.code}/{m.toZone?.code} (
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

      {/* Modal 3: Quick Serial Number Viewer */}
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

        {/* Registered vs Unregistered Summary */}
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

        {/* Quick Register Form (only shown when unregistered bulk units exist & user can write) */}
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
