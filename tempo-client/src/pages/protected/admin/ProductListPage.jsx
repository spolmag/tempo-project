import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  fetchProducts,
  setProductActive,
} from "../../../services/adminProducts.js";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  productName,
  // productUnit,
  formatDecimalBaht,
  calcVatBreakdown,
} from "../../../lib/userLabels.js";
import { productErrorMessage } from "../../../lib/productErrors.js";
import { buildTreeList, isProductGroup } from "../../../lib/tree.js";
import ActionModal from "../../../components/ActionModal.jsx";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้าจัดการงานสาขา",
    title: "จัดการสินค้า หนังสือ-อุปกรณ์การเรียน",
    subtitle:
      "จัดการหมวดสินค้า รายการหนังสือ-เครื่องดนตรี-อุปกรณ์เสริม, ราคาทุน, ราคาขาย และ VAT",
    addGroup: "➕ เพิ่มหมวดสินค้าหลัก",
    addProduct: "➕ เพิ่มรายการสินค้า",
    searchPlaceholder: "ค้นหาจากรหัสสินค้า บาร์โค้ด ยี่ห้อ ชื่อสินค้า...",
    allCategories: "ทุกหมวดสินค้า",
    allStatus: "ทุกสถานะ",
    active: "เปิด",
    inactive: "ปิด",
    colCode: "รหัส / บาร์โค้ด",
    colName: "ชื่อหมวด / ชื่อสินค้า",
    colCost: "ราคาทุน (ก่อน VAT)",
    colSelling: "ราคาขาย",
    colOrder: "ลำดับ",
    colStatus: "สถานะ",
    colActions: "จัดการ",
    mainProductBadge: "หมวดสินค้าหลัก",
    subGroupBadge: "หมวดสินค้าย่อย",
    subProductOf: "อยู่ภายใต้",
    highlightedBadge: "ไฮไลท์",
    vatBadge: "VAT",
    noVatBadge: "ยกเว้น VAT",
    inclVatShort: "รวม VAT",
    exclVatShort: "ก่อน VAT",
    addSubGroup: "➕ หมวดย่อย",
    addSubProduct: "➕ สินค้า",
    edit: "แก้ไข",
    deactivate: "ปิดใช้งาน",
    activate: "เปิดใช้งาน",
    cancel: "ยกเลิก",
    processing: "กำลังดำเนินการ...",
    closeButton: "รับทราบ",
    loading: "โหลดรายการสินค้า...",
    empty: "ไม่พบข้อมูลสินค้าในระบบ",
    modal: {
      deactivate: {
        confirmTitle: "ยืนยันปิดสินค้านี้ในระบบ",
        confirmDesc: "คุณต้องการเปลี่ยนสถานะรายการนี้เป็นปิดใช้งาน?",
        confirmBtn: "ปิดรายการนี้ในระบบ",
        successTitle: "สถานะสินค้า - ปิด",
        successDesc: "รายการนี้ถูกเปลี่ยนสถานะเป็น ปิด",
      },
      activate: {
        confirmTitle: "ยืนยันเปิดสินค้านี้ในระบบ",
        confirmDesc: "คุณต้องการเปลี่ยนสถานะรายการนี้เป็นเปิดใช้งาน?",
        confirmBtn: "เปิดรายการนี้ในระบบ",
        successTitle: "สถานะสินค้า - เปิด",
        successDesc: "รายการนี้ถูกเปลี่ยนสถานะเป็น เปิด",
      },
    },
  },
  en: {
    back: "⬅️ Back to dashboard",
    title: "Product & Textbook Management",
    subtitle:
      "Manage product categories, textbooks, instruments, accessories, prices, and VAT",
    addGroup: "➕ Add main category",
    addProduct: "➕ Add product",
    searchPlaceholder: "Search product code, barcode, brand, or name...",
    allCategories: "All categories",
    allStatus: "All status",
    active: "Active",
    inactive: "Inactive",
    colCode: "Code / Barcode",
    colName: "Category / Product name",
    colCost: "Cost (Excl. VAT)",
    colSelling: "Selling price",
    colOrder: "Order",
    colStatus: "Status",
    colActions: "Actions",
    mainProductBadge: "Main category",
    subGroupBadge: "Sub-category",
    subProductOf: "Under",
    highlightedBadge: "Featured",
    vatBadge: "VAT",
    noVatBadge: "No VAT",
    inclVatShort: "Incl. VAT",
    exclVatShort: "Excl. VAT",
    addSubGroup: "➕ Sub-group",
    addSubProduct: "➕ item",
    edit: "Edit",
    deactivate: "Deactivate",
    activate: "Activate",
    cancel: "Cancel",
    processing: "Processing...",
    closeButton: "Got it",
    loading: "Loading products...",
    empty: "No products found",
    modal: {
      deactivate: {
        confirmTitle: "Confirm product deactivation",
        confirmDesc: "Are you sure you want to deactivate this item?",
        confirmBtn: "Deactivate",
        successTitle: "Product deactivated",
        successDesc: "The product status has been set to inactive.",
      },
      activate: {
        confirmTitle: "Confirm product activation",
        confirmDesc: "Are you sure you want to activate this item?",
        confirmBtn: "Activate",
        successTitle: "Product activated",
        successDesc: "The product status has been set to active.",
      },
    },
  },
};

const selectClass =
  "bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500/60";

export default function ProductListPage({ lang }) {
  const t = TEXT[lang] ?? TEXT.th;

  const [products, setProducts] = useState([]);
  const [vatRate, setVatRate] = useState(7);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    status: "",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [confirmAction, setConfirmAction] = useState(null);
  const [resultModal, setResultModal] = useState(null);

  useEffect(() => {
    const q = search.trim();
    if (q === filters.search) return;

    const timer = setTimeout(() => {
      setLoading(true);
      setFilters((f) => ({ ...f, search: q }));
    }, 300);

    return () => clearTimeout(timer);
  }, [search, filters.search]);

  useEffect(() => {
    let cancelled = false;
    fetchProducts(filters)
      .then((data) => {
        if (!cancelled) {
          setProducts(data.products ?? []);
          if (data.vatRate !== undefined) setVatRate(data.vatRate);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(productErrorMessage(err, lang));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, lang]);

  const orderedProducts = useMemo(() => buildTreeList(products), [products]);

  function updateFilters(patch) {
    setLoading(true);
    setFilters((f) => ({ ...f, ...patch }));
  }

  function replaceProduct(updated) {
    setProducts((list) =>
      list.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
    );
  }

  async function executeConfirmedAction() {
    if (!confirmAction) return;
    const { type, product: targetProduct } = confirmAction;

    setBusyId(targetProduct.id);
    setError("");

    try {
      const nextActive = type === "activate";
      const data = await setProductActive(targetProduct.id, nextActive);
      replaceProduct(data.product);
      setConfirmAction(null);
      setResultModal({ type, product: data.product });
    } catch (err) {
      setConfirmAction(null);
      setError(productErrorMessage(err, lang));
    } finally {
      setBusyId(null);
    }
  }

  const confirmText = confirmAction ? t.modal[confirmAction.type] : null;
  const resultText = resultModal ? t.modal[resultModal.type] : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/dashboard"
        className="text-xs text-slate-400 hover:text-amber-400 transition"
      >
        {t.back}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 mt-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{t.title}</h1>
          <p className="text-sm text-slate-400 mt-1">{t.subtitle}</p>
        </div>
        <Link
          to={`/admin/products/new?mode=group${
            filters.category ? `&category=${filters.category}` : ""
          }`}
          className="px-5 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase text-slate-950 bg-linear-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 transition"
        >
          {t.addGroup}
        </Link>
      </div>

      {/* Filters & Search: Search input first, then Category select, then Status select */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-64">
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
              className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 flex items-center justify-center text-xs font-bold transition"
              title="Clear search"
            >
              X
            </button>
          )}
        </div>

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
          value={filters.status}
          onChange={(e) => updateFilters({ status: e.target.value })}
          className={selectClass}
        >
          <option value="">{t.allStatus}</option>
          <option value="active">{t.active}</option>
          <option value="inactive">{t.inactive}</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3 mb-4">
          {error}
        </div>
      )}

      {/* Table (7 columns - Category column removed!) */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] tracking-wider text-slate-500 uppercase border-b border-slate-800">
              <th className="px-5 py-3 font-semibold">{t.colCode}</th>
              <th className="px-5 py-3 font-semibold">{t.colName}</th>
              <th className="px-5 py-3 font-semibold">{t.colCost}</th>
              <th className="px-5 py-3 font-semibold">{t.colSelling}</th>
              <th className="px-5 py-3 font-semibold">{t.colOrder}</th>
              <th className="px-5 py-3 font-semibold">{t.colStatus}</th>
              <th className="px-5 py-3 font-semibold text-right">
                {t.colActions}
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-5 py-10 text-center text-slate-500"
                >
                  {t.loading}
                </td>
              </tr>
            ) : orderedProducts.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="px-5 py-10 text-center text-slate-500"
                >
                  {t.empty}
                </td>
              </tr>
            ) : (
              orderedProducts.map((p) => {
                const busy = busyId === p.id;
                const isSub = p.depth > 0;
                const isGroup = isProductGroup(p);
                const costStr = formatDecimalBaht(p.costPrice);
                const sellingBreakdown = calcVatBreakdown(
                  p.sellingPrice,
                  p.isVat,
                  vatRate,
                );
                // const unitStr = productUnit(p, lang);

                return (
                  <tr
                    key={p.id}
                    className={`border-b border-slate-800/60 last:border-0 ${
                      isGroup
                        ? "bg-slate-900/90"
                        : isSub
                          ? "bg-slate-950/35"
                          : ""
                    }`}
                  >
                    {/* 1. Code & Barcode */}
                    <td className="px-5 py-4 font-mono text-xs whitespace-nowrap">
                      <div style={{ paddingLeft: `${p.depth * 20}px` }}>
                        <p
                          className={`font-bold ${
                            isGroup
                              ? "text-amber-400"
                              : isSub
                                ? "text-emerald-300/90"
                                : "text-amber-300"
                          }`}
                        >
                          {isSub ? "↳ " : ""}
                          {isGroup ? "📁 " : "📦 "}
                          {p.code}
                        </p>
                        {!isGroup && p.barcode && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            🏷️ {p.barcode}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* 2. Name, Category Badge & Parent */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          className={`font-semibold ${
                            isGroup ? "text-amber-200" : "text-slate-100"
                          }`}
                        >
                          {productName(p, lang)}
                        </p>
                        {!isGroup && p.brand && (
                          <span className="inline-flex items-center rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300 border border-slate-700">
                            {p.brand}
                          </span>
                        )}
                        {p.isHighlighted && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 text-[11px] font-medium">
                            ⭐ {t.highlightedBadge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                        <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] text-slate-400">
                          {productCategoryLabel(p.category, lang)}
                        </span>
                        <span>•</span>
                        <span>
                          {p.parent
                            ? `${t.subProductOf}: ${productName(p.parent, lang)}`
                            : isGroup
                              ? t.mainProductBadge
                              : "-"}
                        </span>
                      </div>
                    </td>

                    {/* 3. Cost price (Excl. VAT) */}
                    <td className="px-5 py-4 text-slate-300">
                      {!isGroup && costStr ? (
                        <span className="text-xs text-slate-300">
                          {costStr}
                        </span>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* 4. Selling Price, VAT & Unit */}
                    <td className="px-5 py-4 text-slate-300">
                      {!isGroup && sellingBreakdown ? (
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-emerald-300">
                              {formatDecimalBaht(sellingBreakdown.totalAmount)}
                            </p>
                            {/* {unitStr && unitStr !== "-" && (
                              <span className="text-xs text-slate-400">
                                / {unitStr}
                              </span>
                            )} */}
                            {/* <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                p.isVat
                                  ? "bg-amber-400/15 text-amber-300"
                                  : "bg-slate-800 text-slate-400"
                              }`}
                            >
                              {p.isVat
                                ? `${t.vatBadge} ${vatRate}%`
                                : t.noVatBadge}
                            </span> */}
                          </div>
                          {p.isVat && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {t.exclVatShort}:{" "}
                              {formatDecimalBaht(sellingBreakdown.base)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600">-</span>
                      )}
                    </td>

                    {/* 5. Sort Order */}
                    <td className="px-5 py-4 font-mono text-xs text-slate-400">
                      {p.sortOrder ?? 999}
                    </td>

                    {/* 6. Status */}
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          p.isActive
                            ? "bg-emerald-500/10 text-emerald-300"
                            : "bg-slate-700/40 text-slate-400"
                        }`}
                      >
                        {p.isActive ? t.active : t.inactive}
                      </span>
                    </td>

                    {/* 7. Actions */}
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2 whitespace-nowrap">
                        {isGroup && (
                          <>
                            <Link
                              to={`/admin/products/new?mode=group&parentId=${p.id}&parentCode=${encodeURIComponent(p.code)}&category=${p.category}`}
                              className="px-2.5 py-1.5 rounded-lg text-xs text-amber-300 border border-amber-500/30 hover:bg-amber-500/10 transition"
                            >
                              {t.addSubGroup}
                            </Link>
                            <Link
                              to={`/admin/products/new?mode=item&parentId=${p.id}&parentCode=${encodeURIComponent(p.code)}&category=${p.category}`}
                              className="px-2.5 py-1.5 rounded-lg text-xs text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/10 transition"
                            >
                              {t.addSubProduct}
                            </Link>
                          </>
                        )}
                        <Link
                          to={`/admin/products/${p.id}/edit`}
                          className="px-3 py-1.5 rounded-lg text-xs text-slate-200 border border-slate-700 hover:border-amber-500/60 transition"
                        >
                          {t.edit}
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: p.isActive ? "deactivate" : "activate",
                              product: p,
                            })
                          }
                          disabled={busy}
                          className={`px-3 py-1.5 rounded-lg text-xs border disabled:opacity-50 transition ${
                            p.isActive
                              ? "text-red-300 border-red-500/30 hover:bg-red-500/10"
                              : "text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
                          }`}
                        >
                          {p.isActive ? t.deactivate : t.activate}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Step 1. Confirm Action Modal */}
      <ActionModal
        open={Boolean(confirmAction && confirmText)}
        variant={confirmAction?.type === "deactivate" ? "danger" : "warning"}
        title={confirmText?.confirmTitle}
        badge={confirmAction?.product.code}
        heading={productName(confirmAction?.product, lang)}
        message={confirmText?.confirmDesc}
        cancelLabel={t.cancel}
        confirmLabel={confirmText?.confirmBtn}
        busy={busyId === confirmAction?.product.id}
        busyLabel={t.processing}
        onCancel={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
      />

      {/* Step 2. Success Result Modal */}
      <ActionModal
        open={Boolean(resultModal && resultText)}
        variant="success"
        title={resultText?.successTitle}
        badge={resultModal?.product.code}
        heading={productName(resultModal?.product, lang)}
        message={resultText?.successDesc}
        confirmLabel={t.closeButton}
        onConfirm={() => setResultModal(null)}
      />
    </div>
  );
}
