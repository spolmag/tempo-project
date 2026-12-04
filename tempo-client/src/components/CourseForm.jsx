import { useState, useMemo } from "react";
import {
  CLASS_TYPES,
  classTypeLabel,
  TUITION_FEE_UNITS,
  tuitionFeeUnitLabel,
  TEACHING_FEE_UNITS,
  teachingFeeUnitLabel,
  courseName,
  productName,
  formatDecimalBaht,
} from "../lib/userLabels.js";
import { buildTreeList, getDescendantId } from "../lib/tree.js";

const EMPTY = {
  code: "",
  parentId: "",
  nameTh: "",
  nameEn: "",
  descriptionTh: [""],
  descriptionEn: [""],
  classType: "PRIVATE",
  totalLessons: "",
  lessonDurationMin: "",
  tuitionFee: "",
  tuitionFeeUnit: "PER_MONTH",
  fullTimeTeachingFee: "",
  partTimeTeachingFee: "",
  teachingFeeUnit: "PER_CLASS",
  textbookIds: [],
  isHighlighted: false,
  sortOrder: "",
};

const TEXT = {
  th: {
    basicInfo: "ข้อมูลพื้นฐานของคอร์ส",
    code: "รหัสคอร์ส",
    codeHint: "ต.ย. PIANO-PRI, PIANO-PRI-1, GUITAR-SHORT",
    parentId: "คอร์สหลัก (เว้นว่างหากคอร์สนี้เป็นคอร์สหลัก)",
    noParent: "-คอร์สหลัก-",
    nameTh: "ชื่อคอร์ส (ไทย)",
    nameEn: "ชื่อคอร์ส (อังกฤษ)",
    classAndSchedule: "รูปแบบการเรียน, จำนวนชั่วโมงเรียน",
    classType: "รูปแบบคลาสเรียน",
    totalLessons: "จำนวนชั่วโมงเรียนทั้งหมด",
    totalLessonHint: "ไม่ต้องระบุได้กรณีเป็นคอร์สหลัก",
    lessonDurationMin: "เวลาเรียนต่อครั้ง (นาที)",
    lessonDurationHint: "ต.ย. 30 หรือ 60 นาที",
    feesSection: "ค่าเรียน & ค่าสอนครู",
    tuitionFee: "ค่าเรียน (บาท)",
    tuitionFeeUnit: "รูปแบบการเก็บค่าเรียน",
    fullTimeTeachingFee: "ค่าสอนครูประจำ (บาท)",
    partTimeTeachingFee: "ค่าสอนครูพาร์ทไทม์ (บาท)",
    teachingFeeUnit: "รูปแบบการจ่ายค่าตอบแทนครู",
    feeHint: "เว้นว่างได้กรณีเป็นคอร์สหลัก",
    textbookSection: "หนังสือเรียน",
    textbooksHint:
      "ระบุหนังสือเรียนที่ใช้ในคอร์สนี้ เว้นว่างได้กรณีที่เป็นคอร์สหลัก",
    noTextbooks: "ยังไม่มีข้อมูลหนังสือเรียน",
    displaySection: "การแสดงบนหน้าเวป (/courses)",
    isHighlighted: "ไฮไลท์ (แสดงบนส่วนบนสุดของหน้า)",
    sortOrder: "ลำดับการแสดงผล",
    sortOrderHint: "เรียงตามลำดับตัวเลขน้อย-มาก (หากไม่ระบุจะบันทึกเป็น 999)",
    descriptionSection: "รายละเอียดคอร์ส (แสดงเป็นหัวข้อบนหน้าเวป)",
    descriptionTh: "รายละเอียดคอร์ส (ไทย)",
    descriptionEn: "รายละเอียดคอร์ส (อังกฤษ)",
    bulletPlaceholderTh: "ต.ย. เปียโนขั้นพื้นฐานสำหรับเด็ก",
    bulletPlaceholderEn: "e.g. Primary piano course for children",
    addBullet: "เพิ่มรายละเอียดคอร์ส",
    removeBullet: "ลบ",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก...",
  },
  en: {
    basicInfo: "Basic course information",
    code: "Course code",
    codeHint: "e.g. PIANO-PRI, PIANO-PRI-1, GUITAR-SHORT",
    parentId: "Parent course (leave blank for main course)",
    noParent: "-Main Course (no parent)-",
    nameTh: "Course name (Thai)",
    nameEn: "Course name (English)",
    classAndSchedule: "Class format & lesson structure",
    classType: "Class type",
    totalLessons: "Total lesson per course",
    totalLessonHint: "Optional for main curriculum header courses",
    lessonDurationMin: "Lesson duration (minutes)",
    lessonDurationHint: "e.g. 30 or 60 mins",
    feesSection: "Tuition & teacher teaching fees",
    tuitionFee: "Course tution fee (THB)",
    tuitionFeeUnit: "Tuition billing cycle",
    fullTimeTeachingFee: "Full-time teacher fee (THB)",
    partTimeTeachingFee: "Part-time teacher fee (THB)",
    teachingFeeUnit: "Teaching fee unit",
    feeHint: "Whole baht amount (optional for main header course)",
    textbookSection: "Course textbooks",
    textbooksHint: "Select one or more textbooks use in this course (optional)",
    noTextbooks: "No active textbooks available in the system",
    displaySection: "Public page display (/courses)",
    isHighlighted: "Highlight this course (pin to top of /courses)",
    sortOrder: "Display sort order",
    sortOrderHint: "Lower number appear first (default to 999 if leave blank)",
    descriptionSection: "Course description bullet (show on /course)",
    descriptionTh: "Descripyion bullets (Thai)",
    descriptionEn: "Descripyion bullets (English)",
    bulletPlaceholderTh: "ต.ย. เปียโนขั้นพื้นฐานสำหรับเด็ก",
    bulletPlaceholderEn: "e.g. Primary piano course for children",
    addBullet: "Add bullet point",
    removeBullet: "Remove",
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

export default function CourseForm({
  lang,
  initialValues,
  availableCourses = [],
  availableTextbooks = [],
  currentCourseId = null,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onCancel,
}) {
  const t = TEXT[lang] ?? TEXT.th;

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
      textbookIds: Array.isArray(merged.textbookIds) ? merged.textbookIds : [],
    };
  });

  //   Build indented tree of parent options, excluding current course and its decendants
  const parentOptions = useMemo(() => {
    const excluded = getDescendantId(availableCourses, currentCourseId);
    const allowed = availableCourses.filter((c) => !excluded.has(c.id));
    return buildTreeList(allowed);
  }, [availableCourses, currentCourseId]);

  const orderedTextbooks = useMemo(
    () => buildTreeList(availableTextbooks),
    [availableTextbooks],
  );

  function setField(e) {
    const { name, value, type, checked } = e.target;

    setValues((v) => ({
      ...v,
      [name]:
        type === "checkbox"
          ? checked
          : name === "code"
            ? value.toUpperCase()
            : value,
    }));
  }

  function setBullets(field, nextList) {
    setValues((v) => ({
      ...v,
      [field]: nextList,
    }));
  }

  function toggleTextbook(bookId) {
    setValues((v) => {
      const current = Array.isArray(v.textbookIds) ? v.textbookIds : [];
      const exists = current.includes(bookId);
      const nextIds = exists
        ? current.filter((id) => id !== bookId)
        : [...current, bookId];
      return { ...v, textbookIds: nextIds };
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const toNullableInt = (val) =>
      val !== "" && val !== null ? Number(val) : null;

    onSubmit({
      code: values.code,
      parentId: values.parentId || null,
      nameTh: values.nameTh,
      nameEn: values.nameEn,
      descriptionTh: values.descriptionTh
        .map((line) => line.trim())
        .filter(Boolean),
      descriptionEn: values.descriptionEn
        .map((line) => line.trim())
        .filter(Boolean),
      classType: values.classType,
      totalLessons: toNullableInt(values.totalLessons),
      lessonDurationMin: toNullableInt(values.lessonDurationMin),
      tuitionFee: toNullableInt(values.tuitionFee),
      tuitionFeeUnit: values.tuitionFeeUnit,
      fullTimeTeachingFee: toNullableInt(values.fullTimeTeachingFee),
      partTimeTeachingFee: toNullableInt(values.partTimeTeachingFee),
      teachingFeeUnit: values.teachingFeeUnit,
      textbookIds: values.textbookIds,
      isHighlighted: Boolean(values.isHighlighted),
      sortOrder: values.sortOrder !== "" ? Number(values.sortOrder) : 999,
    });
  }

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

          <Field label={t.parentId}>
            <select
              name="parentId"
              value={values.parentId}
              onChange={setField}
              className={inputClass}
            >
              <option value="">{t.noParent}</option>
              {parentOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {"\u00A0\u00A0\u00A0".repeat(c.depth)}
                  {c.depth > 0 ? "↳ " : ""}
                  {c.code} — {courseName(c, lang)}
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

      {/* 2. Class format & Schedule */}
      <Section title={t.classAndSchedule}>
        <div className="grid sm:grid-cols-3 gap-5">
          <Field label={t.classType} required>
            <select
              name="classType"
              value={values.classType}
              onChange={setField}
              className={inputClass}
            >
              {CLASS_TYPES.map((type) => (
                <option key={type} value={type}>
                  {classTypeLabel(type, lang)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t.totalLessons} hint={t.totalLessonHint}>
            <input
              type="number"
              min="1"
              step="1"
              name="totalLessons"
              value={values.totalLessons}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.lessonDurationMin} hint={t.lessonDurationHint}>
            <input
              type="number"
              min="1"
              step="1"
              name="lessonDurationMin"
              value={values.lessonDurationMin}
              onChange={setField}
              className={inputClass}
            />
          </Field>
        </div>
      </Section>

      {/* 3. Tuition & Teacher Fees */}
      <Section title={t.feesSection}>
        <div className="grid sm:grid-cols-3 gap-5">
          <Field label={t.tuitionFee} hint={t.feeHint}>
            <input
              type="number"
              min="0"
              step="1"
              name="tuitionFee"
              value={values.tuitionFee}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.tuitionFeeUnit} required>
            <select
              name="tuitionFeeUnit"
              value={values.tuitionFeeUnit}
              onChange={setField}
              className={inputClass}
            >
              {TUITION_FEE_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {tuitionFeeUnitLabel(unit, lang)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t.fullTimeTeachingFee} hint={t.feeHint}>
            <input
              type="number"
              min="0"
              step="1"
              name="fullTimeTeachingFee"
              value={values.fullTimeTeachingFee}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.partTimeTeachingFee} hint={t.feeHint}>
            <input
              type="number"
              min="0"
              step="1"
              name="partTimeTeachingFee"
              value={values.partTimeTeachingFee}
              onChange={setField}
              className={inputClass}
            />
          </Field>

          <Field label={t.teachingFeeUnit} required>
            <select
              name="teachingFeeUnit"
              value={values.teachingFeeUnit}
              onChange={setField}
              className={inputClass}
            >
              {TEACHING_FEE_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {teachingFeeUnitLabel(unit, lang)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Section>

      {/* 4. Course Textbooks */}
      <Section title={t.textbookSection}>
        <p className="text-xs text-slate-400">{t.textbooksHint}</p>
        {orderedTextbooks.length === 0 ? (
          <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-500">
            {t.noTextbooks}
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
            {orderedTextbooks.map((book) => {
              const checked = values.textbookIds.includes(book.id);
              const priceStr = formatDecimalBaht(book.sellingPrice);
              return (
                <label
                  key={book.id}
                  style={{ marginLeft: `${book.depth * 14}px` }}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs cursor-pointer select-none transition ${
                    checked
                      ? "border-amber-400/60 bg-amber-400/10 text-slate-100"
                      : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTextbook(book.id)}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-950 text-amber-400 focus:ring-amber-400 shrink-0"
                    />
                    <div className="truncate">
                      <span className="font-mono font-bold text-amber-400 mr-1.5">
                        {book.depth > 0 ? `↳ ${book.code}` : book.code}
                      </span>
                      <span className="font-medium">
                        {productName(book, lang)}
                      </span>
                    </div>
                  </div>
                  {priceStr && (
                    <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                      {priceStr}
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </Section>

      {/* 5. Bullet-Point Description */}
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

      {/* 6. Display & Sorting */}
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
