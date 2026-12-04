import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import ProductForm from "../../../components/ProductForm.jsx";
import ActionModal from "../../../components/ActionModal.jsx";
import {
  fetchProductFormOptions,
  createProduct,
} from "../../../services/adminProducts.js";
import { productName } from "../../../lib/userLabels.js";
import { productErrorMessage } from "../../../lib/productErrors.js";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้ารายการสินค้า",
    title: "เพิ่มสินค้า, หนังสือ-อุปกรณ์การเรียนใหม่",
    subtitle:
      "สร้างหมวดสินค้าหลัก, เพิ่มสินค้าย่อย กำหนดราคาทุน, ราคาขายและ VAT",
    submit: "สร้างสินค้า",
    loading: "กำลังโหลด...",
    successTitle: "สร้างสินค้าใหม่สำเร็จ",
    successMessage: "บันทึกข้อมูลสินค้าใหม่ลงในระบบแล้ว",
    closeButton: "รับทราบ-กลับไปหน้ารายการสินค้า",
  },
  en: {
    back: "⬅️ Back to products",
    title: "Add new product / textbook",
    subtitle:
      "Create a main product group or sub-product with cost/selling prices and VAT",
    submit: "Create product",
    loading: "Loading...",
    successTitle: "Product created successfully",
    successMessage: "The new product has been saved to the system.",
    closeButton: "Got it, back to products",
  },
};

export default function ProductCreatePage({ lang }) {
  const t = TEXT[lang] ?? TEXT.th;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialParentId = searchParams.get("parentId") || "";
  const initialParentCode = searchParams.get("parentCode") || "";
  const initialCategory = searchParams.get("category") || "";
  const initialMode =
    searchParams.get("mode") || (initialParentId ? "item" : "group");

  const [availableProducts, setAvailableProducts] = useState([]);
  const [vatRate, setVatRate] = useState(7);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [createdProduct, setCreatedProduct] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchProductFormOptions()
      .then((data) => {
        if (!cancelled) {
          setAvailableProducts(data.products ?? []);
          if (data.vatRate !== undefined) setVatRate(data.vatRate);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(productErrorMessage(err, lang));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  async function handleSubmit(values) {
    setSubmitting(true);
    setSubmitError("");
    try {
      const data = await createProduct(values);
      setCreatedProduct(data.product || values);
    } catch (err) {
      setSubmitError(productErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const isTextbook = initialCategory === "TEXTBOOK";
  const defaultIsVat =
    initialCategory === "INSTRUMENT" || initialCategory === "ACCESSORY";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/admin/products"
        className="text-xs text-slate-400 hover:text-amber-400 transition"
      >
        {t.back}
      </Link>
      <h1 className="text-2xl font-bold text-slate-100 mt-3">{t.title}</h1>
      <p className="text-sm text-slate-400 mt-1 mb-6">{t.subtitle}</p>

      {loadError ? (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3">
          {loadError}
        </div>
      ) : loading ? (
        <p className="text-slate-500">{t.loading}</p>
      ) : (
        <ProductForm
          lang={lang}
          initialMode={initialMode}
          initialValues={{
            parentId: initialParentId,
            code: initialParentCode ? `${initialParentCode}-` : "",
            category: initialCategory,
            unitTh: isTextbook ? "เล่ม" : "ชิ้น",
            unitEn: isTextbook ? "book" : "pcs",
            isVat: defaultIsVat,
          }}
          availableProducts={availableProducts}
          vatRate={vatRate}
          submitLabel={t.submit}
          submitting={submitting}
          error={submitError}
          onSubmit={handleSubmit}
          onCancel={() => navigate("/admin/products")}
        />
      )}

      <ActionModal
        open={Boolean(createdProduct)}
        variant="success"
        title={t.successTitle}
        badge={createdProduct?.code}
        heading={productName(createdProduct, lang)}
        message={t.successMessage}
        confirmLabel={t.closeButton}
        onConfirm={() => navigate("/admin/products")}
      />
    </div>
  );
}
