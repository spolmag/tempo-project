import { useState, useEffect } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import ProductForm from "../../../components/ProductForm.jsx";
import ActionModal from "../../../components/ActionModal.jsx";
import {
  fetchProduct,
  fetchProductFormOptions,
  updateProduct,
} from "../../../services/adminProducts.js";
import { productName } from "../../../lib/userLabels.js";
import { productErrorMessage } from "../../../lib/productErrors.js";
import { isProductGroup } from "../../../lib/tree.js";

const TEXT = {
  th: {
    back: "⬅️ กลับไปหน้ารายการสินค้า",
    title: "แก้ไขข้อมูลสินค้า, หนังสือ-อุปกรณ์การเรียน",
    save: "บันทึกการแก้ไข",
    loading: "กำลังโหลดข้อมูล...",
    successTitle: "บันทึกการแก้ไขข้อมูลสำเร็จ",
    successMessage: "ข้อมูลสินค้าอัพเดทในระบบแล้ว",
    closeButton: "รับทราบ - กลับไปหน้ารายการสินค้า",
  },
  en: {
    back: "⬅️ Back to products",
    title: "Edit product / textbook",
    save: "Save changes",
    loading: "Loading...",
    successTitle: "Changes saved successfully",
    successMessage: "The product information has been updated.",
    closeButton: "Got it, back to products",
  },
};

function toFormValues(p) {
  return {
    code: p.code ?? "",
    barcode: p.barcode ?? "",
    parentId: p.parentId ?? "",
    category: p.category ?? "TEXTBOOK",
    serialTracking: p.serialTracking ?? "NONE",
    brand: p.brand ?? "",
    nameTh: p.nameTh ?? "",
    nameEn: p.nameEn ?? "",
    descriptionTh:
      Array.isArray(p.descriptionTh) && p.descriptionTh.length > 0
        ? p.descriptionTh
        : [""],
    descriptionEn:
      Array.isArray(p.descriptionEn) && p.descriptionEn.length > 0
        ? p.descriptionEn
        : [""],
    unitTh: p.unitTh ?? "ชิ้น",
    unitEn: p.unitEn ?? "pcs",
    costPrice: p.costPrice ?? "",
    sellingPrice: p.sellingPrice ?? "",
    isVat: Boolean(p.isVat),
    minStockQty: p.minStockQty ?? "",
    warrantyMonths: p.warrantyMonths ?? "",
    isHighlighted: Boolean(p.isHighlighted),
    sortOrder: p.sortOrder ?? 999,
  };
}

export default function ProductEditPage({ lang }) {
  const t = TEXT[lang] ?? TEXT.th;
  const { id } = useParams();
  const navigate = useNavigate();

  const [target, setTarget] = useState(null);
  const [availableProducts, setAvailableProducts] = useState([]);
  const [vatRate, setVatRate] = useState(7);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [updatedProduct, setUpdatedProduct] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchProduct(id), fetchProductFormOptions()])
      .then(([productData, optionsData]) => {
        if (cancelled) return;
        setTarget(productData.product);
        setAvailableProducts(optionsData.products ?? []);
        if (optionsData.vatRate !== undefined) {
          setVatRate(optionsData.vatRate);
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(productErrorMessage(err, lang));
      });
    return () => {
      cancelled = true;
    };
  }, [id, lang]);

  async function handleSubmit(values) {
    setSubmitting(true);
    setSubmitError("");
    try {
      const data = await updateProduct(id, values);
      setUpdatedProduct(data.product || { ...target, ...values });
    } catch (err) {
      setSubmitError(productErrorMessage(err, lang));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/admin/products"
        className="text-xs text-slate-400 hover:text-amber-400 transition"
      >
        {t.back}
      </Link>

      <h1 className="text-2xl font-bold text-slate-100 mt-3">{t.title}</h1>
      {target && (
        <p className="text-sm text-amber-400 font-medium mt-1">
          {target.code} — {productName(target, lang)}
        </p>
      )}
      <div className="mb-6" />

      {loadError ? (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3">
          {loadError}
        </div>
      ) : !target ? (
        <p className="text-slate-500">{t.loading}</p>
      ) : (
        <ProductForm
          key={target.id}
          lang={lang}
          currentProductId={target.id}
          initialMode={isProductGroup(target) ? "group" : "item"}
          lockedGroup={(target._count?.subProducts ?? 0) > 0}
          initialValues={toFormValues(target)}
          availableProducts={availableProducts}
          vatRate={vatRate}
          submitting={submitting}
          error={submitError}
          submitLabel={t.save}
          onSubmit={handleSubmit}
          onCancel={() => navigate("/admin/products")}
        />
      )}

      <ActionModal
        open={Boolean(updatedProduct)}
        variant="success"
        title={t.successTitle}
        badge={updatedProduct?.code}
        heading={productName(updatedProduct, lang)}
        message={t.successMessage}
        confirmLabel={t.closeButton}
        onConfirm={() => navigate("/admin/products")}
      />
    </div>
  );
}
