import { useState, useMemo } from "react";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  productName,
  formatDecimalBaht,
  calcVatBreakdown,
} from "../lib/userLabels";
import { buildTreeList, getDescendantId } from "../lib/tree.js";

const EMPTY = {
  code: "",
  barcode: "",
  parentId: "",
  category: "TEXTBOOK",
  brand: "",
  nameTh: "",
  nameEn: "",
  descriptionTh: [""],
  descriptionEn: [""],
  unitTh: "เล่ม",
  unitEn: "book",
  costPrice: "",
  sellingPrice: "",
  isVat: false,
  isHighlighted: false,
  sortOrder: "",
};

const TEXT = {
  th: {
    basicInfo: "ข้อมูลพื้นฐานสินค้า",
    code: "รหัสสินค้า",
    codeHint: "ต.ย. PIANO-PRE-1, INS-YAM-F310, ACC-TUNER",
    barcode: "บาร์โค้ด (สแกน หรือพิมพ์)",
    barcodeHint: "ไม่กำหนดต้องระบุ (ต.ย. ISBN หรือ EAN-13 สำหรับเครื่องสแกน)",
    category: "หมวดสินค้า",
    brand: "ยี่ห้อ / สำนักพิมพ์",
    brandHint: "ระบุยี่ห้อสินค้า, สำนักพิมพ์",
    parentId: "หมวดสินค้าหลัก (ไม่ต้องเลือกในกรณีสินค้านี้เป็นหมวดสินค้าหลัก)",
    noParent: "-เป็นหมวดสินค้าหลัก-",
    nameTh: "ชื่อสินค้า (ไทย)",
    nameEn: "Product name (English)",
    pricingSection: "หน่วยนับ, ราคาไม่รวม VAT, มูลค่า VAT",
    unitTh: "หน่วยนับ (ไทย)",
    unitThHint: "ต.ย. เล่ม, ชิ้น, ชุด, ตัว, หลัง",
    unitEn: "Unit (English)",
    unitEnHint: "e.g. book, pcs, set",
    costPrice: "ราคาทุน ไม่รวม VAT (บาท)",
    sellingPrice: "ราคาขาย ไม่รวม VAT (บาท)",
    priceHint: "ทศนิยม 2 ตำแหน่ง (ไม่ต้องระบุราคากรณีเป็นหมวดสินค้าหลัก)",
    isVat: "มีภาษีมูลค่าเพิ่ม VAT",
    vatPreview: "รวม VAT",
    vatAmountLabel: "VAT",
    descriptionSection: "รายละเอียดสินค้า (แสดงเป็นหัวข้อบนหน้าเวป)",
    descriptionTh: "รายละเอียดสินค้า (ไทย)",
    descriptionEn: "Description bullets (English)",
    bulletPlaceholderTh: "ต.ย. หนังสือเรียนวิชาเปียโนพื้นฐานสำหรับเด็ก book 1",
    bulletPlaceholderEn: "e.g. Primery Piano Book 1",
    addBullet: "เพิ่มรายละเอียดสินค้า",
    removeBullet: "ลบ",
    displaySection: "ลำดับการแสดงบนหน้าเวป",
    isHighlighted: "สินค้าไฮไลท์ (แสดงที่ส่วนบนสุดของหน้าเวป)",
    sortOrder: "ลำดับสำหรับแสดงสินค้า",
    sortOrderHint: "แสดงเรียงลำดับตามตัวเลข (ค่าจะระบุเป็น 999 กรณีไม่ระบุ)",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก...",
  },
  en: {
    basicInfo: "Basic product / textbook information",
    code: "Product code",
    codeHint: "e.g. PIANO-PRE-1, INS-YAM-F310, ACC-TUNER",
    barcode: "Barcode (scan or type)",
    barcodeHint: "Optional (e.g. ISBN or EAN-13 for barcode scanner)",
    category: "Product category",
    brand: "Brand / Publisher",
    brandHint: "Brand or Publisher of product",
    parentId: "Parent product / group (leave blank for main item)",
    noParent: "-Main Product (no parent)",
    nameTh: "Product name (Thai)",
    nameEn: "Product name (English)",
    pricingSection: "Counting units, pre-VAT prices & VAT setting",
    unitThai: "Unit (Thai)",
    unitThHint: "ต.ย. เล่ม, ชิ้น, ชุด, ตัว, หลัง",
    unitEn: "Unit (English)",
    unitEnHint: "e.g. book, pcs, set",
    costPrice: "Cost price excl. VAT (THB)",
    sellingPrice: "Selling price excl. VAT (THB)",
    priceHint: "Up to 2 decimal places (optional for main group headers)",
    isVat: "Subject to VAT",
    vatPreview: "Incl. VAT",
    vatAmountLabel: "VAT",
    descriptionSection: "Product description bullets (show on /products)",
    descriptionTh: "Description bullets (Thai)",
    descriptionEn: "Description bullets (English)",
    bulletPlaceholderTh: "ต.ย. หนังสือเรียนวิชาเปียโนพื้นฐานสำหรับเด็ก book 1",
    bulletPlaceholderen: "e.g. Primery Piano Book 1",
    addBullet: "Add bullet point",
    removeBullet: "Remove",
    displaySection: "Public page display (/products)",
    isHighlighted: "Highlight this product (pin to the top of /products)",
    sortOrder: "Display sort order",
    sortOrderHint: "Lower number appear first (default to 999 if blank)",
    cancel: "Cancel",
    saving: "Saving...",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
      <h2 className="text-sm font-semibold text-slate-200">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, required, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs text-slate-400 mb-1.5">
        {label}
        {required && <span className="text-amber-400 ml-1"> *</span>}
      </span>
      {children}
      {hint && (
        <span className="block text-xs text-slate-500 mt-1">{hint}</span>
      )}
    </label>
  );
}

function BulletListEditor({
  label,
  items,
  placeholder,
  addLabel,
  removeLabel,
  onChange,
}) {
  function updateItem(index, value) {
    const next = [...items];
    next[index] = value;
    onChange(next);
  }

  function addItem() {
    onChange([...items, ""]);
  }

  function removeItem(index) {
    if (items.length <= 1) {
      onChange([""]);
      return;
    }
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2.5">
      <span className="block text-xs text-slate-400">{label}</span>
      <div className="space-y-2">
        {items.map((text, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="text-amber-400 text-sm select-none">•</span>
            <input
              value={text}
              onChange={(e) => updateItem(idx, e.target.value)}
              placeholder={placeholder}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => removeItem(idx)}
              className="px-2.5 py-2 rounded-lg border border-slate-800 text-xs text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors cursor-pointer shrink-0"
            >
              {removeLabel}
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={addItem}
        className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
      >
        {addLabel}
      </button>
    </div>
  );
}

export default function ProductForm({
  lang,
  initialValues,
  availableProducts = [],
  currentProductId = null,
  vatRate = 7,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onCancel,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const isEditing = Boolean(currentProductId);

  const [values, setValues] = useState(() => {
    const merged = { ...EMPTY, ...initialValues };
    return {
      ...merged,
      descriptionTh:
        Array.isArray(merged.descriptionTh) && merged.descriptionTh.length > 0
          ? merged.descriptionTh
          : [""],
      descriptionEn:
        Array.isArray(merged.descriptionEn) && merged.descriptionEn.length > 0
          ? merged.descriptionEn
          : [""],
    };
  });

  // Build indented tree of parent options, excluding current product and its descendants
  const parentOptions = useMemo(() => {
    const excluded = getDescendantId(availableProducts, currentProductId);
    const allowed = availableProducts.filter((p) => !excluded.has(p.id));
    return buildTreeList(allowed);
  }, [availableProducts, currentProductId]);

  function setField(e) {
    const { name, value, type, checked } = e.target;

    setValues((v) => {
      const next = {
        ...v,
        [name]:
          type === "checkbox"
            ? checked
            : name === "code"
              ? value.toUpperCase()
              : value,
      };

      // Smart defaults when switching category on a new product
      if (name === "category" && !isEditing) {
        if (value === "TEXTBOOK") {
          next.unitTh = "เล่ม";
          next.unitEn = "book";
          next.isVat = false;
        } else if (value === "INSTRUMENT" || value === "ACCESSORY") {
          next.unitTh = "ชิ้น";
          next.unitEn = "pcs";
          next.isVat = true;
        } else {
          next.unitTh = "ชิ้น";
          next.unitEn = "pcs";
        }
      }

      return next;
    });
  }

  function setBullets(field, nextList) {
    setValues((v) => ({
      ...v,
      [field]: nextList,
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const toNullableDecimal = (val) =>
      val !== "" && val !== null && val !== undefined ? Number(val) : null;

    onSubmit({
      code: values.code,
      barcode: values.barcode.trim() || null,
      parentId: values.parentId || null,
      category: values.category,
      brand: values.brand.trim() || null,
      nameTh: values.nameTh,
      nameEn: values.nameEn,
      descriptionTh: values.descriptionTh
        .map((line) => line.trim())
        .filter(Boolean),
      descriptionEn: values.descriptionEn
        .map((line) => line.trim())
        .filter(Boolean),
      unitTh: values.unitTh.trim() || "ชิ้น",
      unitEn: values.unitEn.trim() || "pcs",
      costPrice: toNullableDecimal(values.costPrice),
      sellingPrice: toNullableDecimal(values.sellingPrice),
      isVat: Boolean(values.isVat),
      isHighlighted: Boolean(values.isHighlighted),
      sortOrder: values.sortOrder !== "" ? Number(values.sortOrder) : 999,
    });
  }

  const costBreakdown = calcVatBreakdown(
    values.costPrice,
    values.isVat,
    vatRate,
  );
  const sellingBreakdown = calcVatBreakdown(
    values.sellingPrice,
    values.isVat,
    vatRate,
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* 1. Basic info */}
      <Section title={t.basicInfo}>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={t.code} required hint={t.codeHint}>
            <input
              name="code"
              value={values.code}
              onChange={setField}
              className={inputClass}
              autoComplete="off"
            />
          </Field>

          <Field label={t.barcode} hint={t.barcodeHint}>
            <input
              name="barcode"
              value={values.barcode}
              onChange={setField}
              className={inputClass}
              autoComplete="off"
            />
          </Field>

          <Field label={t.category} required>
            <select
              name="category"
              value={values.category}
              onChange={setField}
              className={inputClass}
            >
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {productCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t.brand} hint={t.brandHint}>
            <input
              name="brand"
              value={values.brand}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.parentId}>
            <select
              name="parentId"
              value={values.parentId}
              onChange={setField}
              className={inputClass}
            >
              <option value="">{t.noParent}</option>
              {parentOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {"\u00A0\u00A0\u00A0".repeat(p.depth)}
                  {p.depth > 0 ? "↳ " : ""}
                  {p.code} — {productName(p, lang)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t.nameTh} required>
            <input
              name="nameTh"
              value={values.nameTh}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.nameEn} required>
            <input
              name="nameEn"
              value={values.nameEn}
              onChange={setField}
              className={inputClass}
            />
          </Field>
        </div>
      </Section>

      {/* 2. Units, Pre-VAT Prices & VAT */}
      <Section title={t.pricingSection}>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label={t.unitTh} required hint={t.unitThHint}>
            <input
              name="unitTh"
              value={values.unitTh}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.unitEn} required hint={t.unitEnHint}>
            <input
              name="unitEn"
              value={values.unitEn}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <div>
            <Field label={t.costPrice} hint={t.priceHint}>
              <input
                type="number"
                min="0"
                step="0.01"
                name="costPrice"
                value={values.costPrice}
                onChange={setField}
                className={inputClass}
              />
            </Field>
            {values.isVat && costBreakdown && (
              <p className="text-xs text-amber-300/90 mt-1.5">
                {t.vatAmountLabel} {vatRate}%:{" "}
                {formatDecimalBaht(costBreakdown.vatAmount)} • {t.vatPreview}:{" "}
                <span className="font-semibold">
                  {formatDecimalBaht(costBreakdown.totalAmount)}
                </span>
              </p>
            )}
          </div>

          <div>
            <Field label={t.sellingPrice} hint={t.priceHint}>
              <input
                type="number"
                min="0"
                step="0.01"
                name="sellingPrice"
                value={values.sellingPrice}
                onChange={setField}
                className={inputClass}
              />
            </Field>
            {values.isVat && sellingBreakdown && (
              <p className="text-xs text-amber-300/90 mt-1.5">
                {t.vatAmountLabel} {vatRate}%:{" "}
                {formatDecimalBaht(sellingBreakdown.vatAmount)} • {t.vatPreview}
                :{" "}
                <span className="font-semibold">
                  {formatDecimalBaht(sellingBreakdown.totalAmount)}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="pt-1">
          <label className="inline-flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              name="isVat"
              checked={values.isVat}
              onChange={setField}
              className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-amber-400 focus:ring-amber-400"
            />
            <span className="text-sm font-medium text-slate-200">
              🧾 {t.isVat} ({vatRate}%)
            </span>
          </label>
        </div>
      </Section>

      {/* 3. Bullet-Point Descriptio */}
      <Section title={t.descriptionSection}>
        <div className="grid sm:grid-cols-2 gap-6">
          <BulletListEditor
            label={t.descriptionTh}
            items={values.descriptionTh}
            placeholder={t.bulletPlaceholderTh}
            addLabel={t.addBullet}
            removeLabel={t.removeBullet}
            onChange={(next) => setBullets("descriptionTh", next)}
          />
          <BulletListEditor
            label={t.descriptionEn}
            items={values.descriptionEn}
            placeholder={t.bulletPlaceholderEn}
            addLabel={t.addBullet}
            removeLabel={t.removeBullet}
            onChange={(next) => setBullets("descriptionEn", next)}
          />
        </div>
      </Section>

      {/* 4. Display & Sorting */}
      <Section title={t.displaySection}>
        <div className="grid sm:grid-cols-2 gap-5 items-start">
          <Field label={t.sortOrder} hint={t.sortOrderHint}>
            <input
              type="number"
              min="0"
              step="1"
              name="sortOrder"
              placeholder="999"
              value={values.sortOrder}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <div className="pt-2 sm:pt-7">
            <label className="inline-flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                name="isHighlighted"
                checked={values.isHighlighted}
                onChange={setField}
                className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-amber-400 focus:ring-amber-400"
              />
              <span className="text-sm font-medium text-slate-200">
                ⭐ {t.isHighlighted}
              </span>
            </label>
          </div>
        </div>
      </Section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-semibold text-sm hover:bg-amber-300 transition-colors disabled:opacity-60 cursor-pointer"
        >
          {submitting ? t.saving : submitLabel}
        </button>
      </div>
    </form>
  );
}
