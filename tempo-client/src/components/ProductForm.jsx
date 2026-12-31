import { useState, useMemo } from "react";
import {
  PRODUCT_CATEGORIES,
  productCategoryLabel,
  SERIAL_TRACKING_MODES,
  serialTrackingLabel,
  productName,
  formatDecimalBaht,
  calcVatBreakdown,
} from "../lib/userLabels.js";
import { buildTreeList, getDescendantId, isProductGroup } from "../lib/tree.js";

const EMPTY = {
  code: "",
  barcode: "",
  parentId: "",
  category: "",
  serialTracking: "NONE",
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
  minStockQty: "",
  warrantyMonths: "",
  sortOrder: "",
};

const TEXT = {
  th: {
    modeLabel: "ประเภทข้อมูลที่ต้องการสร้าง / แก้ไข",
    modeGroup: "📁 หมวดสินค้าหลัก / หมวดย่อย",
    modeGroupDesc:
      "ใช้จัดกลุ่มสินค้า (ไม่ต้องระบุบาร์โค้ด ยี่ห้อ หน่วยนับ หรือราคา)",
    modeItem: "📦 รายการสินค้า / หนังสือเรียน",
    modeItemDesc:
      "สินค้าจริงสำหรับขายหรือผูกกับคอร์สเรียน (ระบุบาร์โค้ด ราคา และ VAT)",
    lockedGroupHint:
      "รายการนี้มีสินค้าย่อยอยู่ภายใต้ จึงเป็นหมวดสินค้า (ไม่สามารถเปลี่ยนเป็นรายการสินค้าเดี่ยวได้)",
    basicInfoGroup: "ข้อมูลหมวดสินค้า (หลัก / ย่อย)",
    basicInfoItem: "ข้อมูลพื้นฐานสินค้า",
    codeGroup: "รหัสหมวดสินค้า",
    codeHintGroup: "ต.ย. PN-PRIMARY-BK, INS-GUITAR, ACC-CABLE",
    codeItem: "รหัสสินค้า",
    codeHintItem: "ต.ย. PN-PRIMARY-BK-1, INS-YAM-F310, ACC-TUNER",
    barcode: "บาร์โค้ด (สแกน หรือพิมพ์)",
    barcodeHint: "ไม่จำเป็นต้องระบุ (ต.ย. ISBN หรือ EAN-13 สำหรับเครื่องสแกน)",
    category: "หมวดสินค้า",
    selectCategoryPlaceholder: "- เลือกหมวดสินค้า -",
    serialTracking: "การบันทึกหมายเลขเครื่อง (Serial Number)",
    serialTrackingHint:
      "กำหนดวิธีตรวจรับและตัดสต็อกสินค้าชิ้นนี้ในระบบคลังสินค้า",
    brand: "ยี่ห้อ / สำนักพิมพ์",
    brandHint: "ระบุยี่ห้อสินค้า หรือสำนักพิมพ์",
    parentIdGroup:
      "อยู่ภายใต้หมวดสินค้าหลัก (เว้นว่างหากเป็นหมวดหลักระดับบนสุด)",
    parentIdItem: "อยู่ในหมวดสินค้า",
    noParentGroup: "-เป็นหมวดสินค้าหลักระดับบนสุด-",
    noParentItem: "-ไม่อยู่ภายใต้หมวดย่อย-",
    nameThGroup: "ชื่อหมวดสินค้า (ไทย)",
    nameEnGroup: "ชื่อหมวดสินค้า (อังกฤษ)",
    nameThItem: "ชื่อสินค้า (ไทย)",
    nameEnItem: "ชื่อสินค้า (อังกฤษ)",
    pricingSection: "หน่วยนับ, ราคาไม่รวม VAT, มูลค่า VAT",
    unitTh: "หน่วยนับ (ไทย)",
    unitThHint: "ต.ย. เล่ม, ชิ้น, ชุด, ตัว, หลัง",
    unitEn: "หน่วยนับ (อังกฤษ)",
    unitEnHint: "e.g. book, pcs, set",
    costPrice: "ราคาทุน ไม่รวม VAT (บาท)",
    sellingPrice: "ราคาขาย ไม่รวม VAT (บาท)",
    priceHint: "ทศนิยมไม่เกิน 2 ตำแหน่ง",
    isVat: "มีภาษีมูลค่าเพิ่ม VAT",
    vatPreview: "รวม VAT",
    vatAmountLabel: "VAT",
    descriptionSection: "รายละเอียด (แสดงเป็นหัวข้อบนหน้าเวป)",
    descriptionTh: "รายละเอียด (ไทย)",
    descriptionEn: "รายละเอียด (อังกฤษ)",
    bulletPlaceholderTh: "ต.ย. หนังสือเรียนวิชาเปียโนพื้นฐานสำหรับเด็ก Book 1",
    bulletPlaceholderEn: "e.g. Primary Piano Book 1",
    addBullet: "เพิ่มรายละเอียด",
    removeBullet: "ลบ",
    displaySection: "ลำดับการแสดงบนหน้าเวป",
    isHighlighted: "ไฮไลท์ (แสดงที่ส่วนบนสุดของหน้าเวป)",
    sortOrder: "ลำดับสำหรับแสดงผล",
    sortOrderHint:
      "แสดงเรียงลำดับตามตัวเลขน้อยไปมาก (ค่าเริ่มต้น 999 หากไม่ระบุ)",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก...",
    minStockQty: "จำนวนแจ้งเตือนสต็อกต่ำ",
    minStockQtyHint:
      "แจ้งเตือนสต็อกต่ำเมื่อสต็อกสินค้าขายต่ำกว่าหรือเท่ากับจำนวนนี้ (ไม่บังคับ)",
    warrantyMonths: "ระยะเวลารับประกัน (เดือน)",
    warrantyMonthsHint:
      "ต.ย. สินค้าอิเล็กโทรนิกส์ - 12 เดือน อะคูสติกเปียโน - 24 เดือน",
  },
  en: {
    modeLabel: "Entry Type",
    modeGroup: "📁 Main / Sub-Category Group",
    modeGroupDesc:
      "Folder to organize products (no barcode, brand, unit, or price needed)",
    modeItem: "📦 Product / Textbook Item",
    modeItemDesc:
      "Actual item sold or linked to courses (includes barcode, price, and VAT)",
    lockedGroupHint:
      "This group already contains sub-items and cannot be switched to a single product item.",
    basicInfoGroup: "Category / Group Information",
    basicInfoItem: "Basic product / textbook information",
    codeGroup: "Category code",
    codeHintGroup: "e.g. PN-PRIMARY-BK, INS-GUITAR, ACC-CABLE",
    codeItem: "Product code",
    codeHintItem: "e.g. PN-PRIMARY-BK-1, INS-YAM-F310, ACC-TUNER",
    barcode: "Barcode (scan or type)",
    barcodeHint: "Optional (e.g. ISBN or EAN-13 for barcode scanner)",
    category: "Product category",
    selectCategoryPlaceholder: "- Select product category -",
    serialTracking: "Serial Number Tracking",
    serialTrackingHint:
      "Controls how serial numbers are recorded when receiving, moving, or selling",
    brand: "Brand / Publisher",
    brandHint: "Brand or publisher of this product",
    parentIdGroup: "Parent category (leave blank for top-level main category)",
    parentIdItem: "Under category / group",
    noParentGroup: "-Top-Level Main Category-",
    noParentItem: "-No parent group-",
    nameThGroup: "Category name (Thai)",
    nameEnGroup: "Category name (English)",
    nameThItem: "Product name (Thai)",
    nameEnItem: "Product name (English)",
    pricingSection: "Counting units, pre-VAT prices & VAT setting",
    unitTh: "Unit (Thai)",
    unitThHint: "e.g. เล่ม, ชิ้น, ชุด, ตัว, หลัง",
    unitEn: "Unit (English)",
    unitEnHint: "e.g. book, pcs, set",
    costPrice: "Cost price excl. VAT (THB)",
    sellingPrice: "Selling price excl. VAT (THB)",
    priceHint: "Up to 2 decimal places",
    isVat: "Subject to VAT",
    vatPreview: "Incl. VAT",
    vatAmountLabel: "VAT",
    descriptionSection: "Description bullets (show on /products)",
    descriptionTh: "Description bullets (Thai)",
    descriptionEn: "Description bullets (English)",
    bulletPlaceholderTh: "ต.ย. หนังสือเรียนวิชาเปียโนพื้นฐานสำหรับเด็ก Book 1",
    bulletPlaceholderEn: "e.g. Primary Piano Book 1",
    addBullet: "Add bullet point",
    removeBullet: "Remove",
    displaySection: "Public page display (/products)",
    isHighlighted: "Highlight this item (pin to the top of /products)",
    sortOrder: "Display sort order",
    sortOrderHint: "Lower numbers appear first (defaults to 999 if blank)",
    cancel: "Cancel",
    saving: "Saving...",
    minStockQty: "Low-Stock Alert Threshold",
    minStockQtyHint:
      "Highlights stock in red when branch FOR_SALE qty ≤ this number (optional)",
    warrantyMonths: "Default Warranty (Months)",
    warrantyMonthsHint:
      "e.g. Electronics instrument - 12 months, Acoustic Piano - 24 months",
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
  initialMode = "item", // "group" | "item"
  lockedGroup = false,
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

  const [mode, setMode] = useState(lockedGroup ? "group" : initialMode);
  const isGroup = mode === "group";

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

  // Build indented tree of parent options:
  // Exclude current product & its descendants, AND only allow Group/Category nodes as parents!
  const parentOptions = useMemo(() => {
    const excluded = getDescendantId(availableProducts, currentProductId);
    const fullTree = buildTreeList(availableProducts);
    return fullTree.filter((p) => !excluded.has(p.id) && isProductGroup(p));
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
          next.serialTracking = "NONE";
        } else if (value === "INSTRUMENT") {
          next.unitTh = "ชิ้น";
          next.unitEn = "pcs";
          next.isVat = true;
          next.serialTracking = "AT_SALE";
        } else if (value === "ACCESSORY") {
          next.unitTh = "ชิ้น";
          next.unitEn = "pcs";
          next.isVat = true;
          next.serialTracking = "NONE";
        } else {
          next.unitTh = "ชิ้น";
          next.unitEn = "pcs";
          next.serialTracking = "NONE";
        }
      }

      // If user picks a parent category, inherit its category automatically
      if (name === "parentId" && value) {
        const parentNode = availableProducts.find((p) => p.id === value);
        if (parentNode?.category) {
          next.category = parentNode.category;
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
      isGroup,
      barcode: isGroup ? null : values.barcode.trim() || null,
      parentId: values.parentId || null,
      category: values.category,
      serialTracking: isGroup ? "NONE" : values.serialTracking || "NONE",
      brand: isGroup ? null : values.brand.trim() || null,
      nameTh: values.nameTh,
      nameEn: values.nameEn,
      descriptionTh: values.descriptionTh
        .map((line) => line.trim())
        .filter(Boolean),
      descriptionEn: values.descriptionEn
        .map((line) => line.trim())
        .filter(Boolean),
      unitTh: isGroup ? "-" : values.unitTh.trim() || "ชิ้น",
      unitEn: isGroup ? "-" : values.unitEn.trim() || "pcs",
      costPrice: isGroup ? null : toNullableDecimal(values.costPrice),
      sellingPrice: isGroup ? null : toNullableDecimal(values.sellingPrice),
      isVat: isGroup ? false : Boolean(values.isVat),
      minStockQty:
        !isGroup && values.minStockQty !== "" && values.minStockQty !== null
          ? Number(values.minStockQty)
          : null,
      warrantyMonths:
        !isGroup &&
        values.warrantyMonths !== "" &&
        values.warrantyMonths !== null
          ? Number(values.warrantyMonths)
          : null,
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
      {/* 0. Mode Selector: Category/Group vs Product Item */}
      <Section title={t.modeLabel}>
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode("group")}
            className={`text-left rounded-xl border p-4 transition cursor-pointer ${
              isGroup
                ? "border-amber-400 bg-amber-400/10 text-slate-100"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
            }`}
          >
            <p className="text-sm font-semibold text-amber-300">
              {t.modeGroup}
            </p>
            <p className="text-xs text-slate-400 mt-1">{t.modeGroupDesc}</p>
          </button>

          <button
            type="button"
            disabled={lockedGroup}
            onClick={() => !lockedGroup && setMode("item")}
            className={`text-left rounded-xl border p-4 transition ${
              !isGroup
                ? "border-amber-400 bg-amber-400/10 text-slate-100 cursor-pointer"
                : lockedGroup
                  ? "border-slate-800/60 bg-slate-950/40 text-slate-600 cursor-not-allowed"
                  : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 cursor-pointer"
            }`}
          >
            <p className="text-sm font-semibold text-emerald-300">
              {t.modeItem}
            </p>
            <p className="text-xs text-slate-400 mt-1">{t.modeItemDesc}</p>
          </button>
        </div>
        {lockedGroup && (
          <p className="text-xs text-amber-400/90">{t.lockedGroupHint}</p>
        )}
      </Section>

      {/* 1. Basic info */}
      <Section title={isGroup ? t.basicInfoGroup : t.basicInfoItem}>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field
            label={isGroup ? t.codeGroup : t.codeItem}
            required
            hint={isGroup ? t.codeHintGroup : t.codeHintItem}
          >
            <input
              name="code"
              value={values.code}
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
              <option value="" disabled>
                {t.selectCategoryPlaceholder}
              </option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {productCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          </Field>

          {!isGroup && (
            <>
              <Field label={t.barcode} hint={t.barcodeHint}>
                <input
                  name="barcode"
                  value={values.barcode}
                  onChange={setField}
                  className={inputClass}
                  autoComplete="off"
                />
              </Field>

              <Field label={t.brand} hint={t.brandHint}>
                <input
                  name="brand"
                  value={values.brand}
                  onChange={setField}
                  className={inputClass}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field
                  label={t.serialTracking}
                  required
                  hint={t.serialTrackingHint}
                >
                  <select
                    name="serialTracking"
                    value={values.serialTracking}
                    onChange={setField}
                    className={inputClass}
                  >
                    {SERIAL_TRACKING_MODES.map((m) => (
                      <option key={m} value={m}>
                        {serialTrackingLabel(m, lang)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </>
          )}

          <div className="sm:col-span-2">
            <Field label={isGroup ? t.parentIdGroup : t.parentIdItem}>
              <select
                name="parentId"
                value={values.parentId}
                onChange={setField}
                className={inputClass}
              >
                <option value="">
                  {isGroup ? t.noParentGroup : t.noParentItem}
                </option>
                {parentOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {"\u00A0\u00A0\u00A0".repeat(p.depth)}
                    {p.depth > 0 ? "↳ " : "📁 "}
                    {p.code} — {productName(p, lang)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label={isGroup ? t.nameThGroup : t.nameThItem} required>
            <input
              name="nameTh"
              value={values.nameTh}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={isGroup ? t.nameEnGroup : t.nameEnItem} required>
            <input
              name="nameEn"
              value={values.nameEn}
              onChange={setField}
              className={inputClass}
            />
          </Field>
        </div>
      </Section>

      {/* 2. Units, Pre-VAT Prices & VAT (Only shown for Leaf Product Items!) */}
      {!isGroup && (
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
                <p className="text-xs text-emerald-300 mt-1.5">
                  {t.vatAmountLabel} {vatRate}%:{" "}
                  {formatDecimalBaht(sellingBreakdown.vatAmount)} •{" "}
                  {t.vatPreview}:{" "}
                  <span className="font-semibold">
                    {formatDecimalBaht(sellingBreakdown.totalAmount)}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label={t.minStockQty} hint={t.minStockQtyHint}>
              <input
                type="number"
                min="0"
                step="1"
                name="minStockQty"
                placeholder="e.g. 5"
                value={values.minStockQty}
                onChange={setField}
                className={inputClass}
              />
            </Field>

            <Field label={t.warrantyMonths} hint={t.warrantyMonthsHint}>
              <input
                type="number"
                min="0"
                step="1"
                name="warrantyMonths"
                placeholder="e.g. 12"
                value={values.warrantyMonths}
                onChange={setField}
                className={inputClass}
              />
            </Field>
          </div>

          <div className="pt-4 border-t border-slate-800/80">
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
      )}

      {/* 3. Bullet-Point Description */}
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
