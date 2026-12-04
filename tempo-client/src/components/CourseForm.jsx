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
import {
  buildTreeList,
  getDescendantId,
  isCourseGroup,
  isProductGroup,
} from "../lib/tree.js";

const EMPTY = {
  code: "",
  parentId: "",
  nameTh: "",
  nameEn: "",
  descriptionTh: [""],
  descriptionEn: [""],
  classType: "",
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
    modeLabel: "ประเภทข้อมูลที่ต้องการสร้าง / แก้ไข",
    modeGroup: "📁 หมวดวิชาหลัก / หมวดย่อย",
    modeGroupDesc:
      "ใช้จัดกลุ่มหลักสูตร (ไม่ต้องระบุจำนวนครั้ง ค่าเรียน ค่าสอนครู หรือหนังสือเรียน)",
    modeItem: "🎵 คอร์สเรียนที่เปิดสอน",
    modeItemDesc:
      "คอร์สเรียนจริงสำหรับลงทะเบียนนักเรียน (ระบุรูปแบบคลาส ค่าเรียน ค่าสอน และหนังสือเรียน)",
    lockedGroupHint:
      "รายการนี้มีคอร์สย่อยอยู่ภายใต้ จึงเป็นหมวดวิชาหลัก (ไม่สามารถเปลี่ยนเป็นคอร์สเดี่ยวได้)",
    basicInfoGroup: "ข้อมูลหมวดวิชา (หลัก / ย่อย)",
    basicInfoItem: "ข้อมูลพื้นฐานของคอร์สเรียน",
    codeGroup: "รหัสหมวดวิชา",
    codeHintGroup: "ต.ย. PIANO, PIANO-PRI, GUITAR",
    codeItem: "รหัสคอร์ส",
    codeHintItem: "ต.ย. PIANO-PRI-1, PIANO-PRI-2, GUITAR-SHORT",
    parentIdGroup: "อยู่ภายใต้หมวดวิชาหลัก (เว้นว่างหากเป็นหมวดหลักระดับบนสุด)",
    parentIdItem: "อยู่ในหมวดวิชา",
    noParentGroup: "-เป็นหมวดวิชาหลักระดับบนสุด-",
    noParentItem: "-ไม่อยู่ภายใต้หมวดวิชา-",
    nameThGroup: "ชื่อหมวดวิชา (ไทย)",
    nameEnGroup: "ชื่อหมวดวิชา (อังกฤษ)",
    nameThItem: "ชื่อคอร์ส (ไทย)",
    nameEnItem: "ชื่อคอร์ส (อังกฤษ)",
    classAndSchedule: "รูปแบบการเรียน, จำนวนชั่วโมงเรียน",
    classType: "รูปแบบคลาสเรียน",
    selectClassTypePlaceholder: "- เลือกรูปแบบคลาสเรียน -",
    totalLessons: "จำนวนครั้งที่เรียนทั้งหมด",
    totalLessonHint: "ต.ย. 4 หรือ 12 ครั้ง",
    lessonDurationMin: "เวลาเรียนต่อครั้ง (นาที)",
    lessonDurationHint: "ต.ย. 30 หรือ 60 นาที",
    feesSection: "ค่าเรียน & ค่าสอนครู",
    tuitionFee: "ค่าเรียน (บาท)",
    tuitionFeeUnit: "รูปแบบการเก็บค่าเรียน",
    fullTimeTeachingFee: "ค่าสอนครูประจำ (บาท)",
    partTimeTeachingFee: "ค่าสอนครูพาร์ทไทม์ (บาท)",
    teachingFeeUnit: "รูปแบบการจ่ายค่าตอบแทนครู",
    feeHint: "ระบุจำนวนเงินเต็มบาท",
    textbookSection: "หนังสือเรียนที่ใช้ในคอร์สนี้",
    textbooksHint:
      "เลือกเฉพาะรายการหนังสือเรียนย่อยจากเมนูด้านล่าง (เลือกได้หลายเล่ม หรือเว้นว่างได้)",
    selectTextbookPlaceholder: "-- เลือกหนังสือเรียนเพื่อเพิ่มในคอร์สนี้ --",
    noTextbooks: "ยังไม่มีข้อมูลหนังสือเรียนในระบบ",
    noSelectedTextbooks: "ยังไม่ได้เลือกหนังสือเรียนสำหรับคอร์สนี้",
    removeTextbook: "เอาออก",
    displaySection: "การแสดงบนหน้าเวป (/courses)",
    isHighlighted: "ไฮไลท์ (แสดงบนส่วนบนสุดของหน้า)",
    sortOrder: "ลำดับการแสดงผล",
    sortOrderHint: "เรียงตามลำดับตัวเลขน้อย-มาก (หากไม่ระบุจะบันทึกเป็น 999)",
    descriptionSection: "รายละเอียด (แสดงเป็นหัวข้อบนหน้าเวป)",
    descriptionTh: "รายละเอียด (ไทย)",
    descriptionEn: "รายละเอียด (อังกฤษ)",
    bulletPlaceholderTh: "ต.ย. เปียโนขั้นพื้นฐานสำหรับเด็ก",
    bulletPlaceholderEn: "e.g. Primary piano course for children",
    addBullet: "เพิ่มรายละเอียด",
    removeBullet: "ลบ",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก...",
  },
  en: {
    modeLabel: "Entry Type",
    modeGroup: "📁 Curriculum / Course Group",
    modeGroupDesc:
      "Folder to organize courses (no lessons, tuition, teacher fees, or textbooks needed)",
    modeItem: "🎵 Active Course Item",
    modeItemDesc:
      "Actual course for student enrollment (includes class format, fees, and textbooks)",
    lockedGroupHint:
      "This group already contains sub-courses and cannot be switched to a single course item.",
    basicInfoGroup: "Course Group Information",
    basicInfoItem: "Basic course information",
    codeGroup: "Group code",
    codeHintGroup: "e.g. PIANO, PIANO-PRI, GUITAR",
    codeItem: "Course code",
    codeHintItem: "e.g. PIANO-PRI-1, PIANO-PRI-2, GUITAR-SHORT",
    parentIdGroup: "Parent group (leave blank for top-level main group)",
    parentIdItem: "Under course group",
    noParentGroup: "-Top-Level Main Group-",
    noParentItem: "-No parent group-",
    nameThGroup: "Group name (Thai)",
    nameEnGroup: "Group name (English)",
    nameThItem: "Course name (Thai)",
    nameEnItem: "Course name (English)",
    classAndSchedule: "Class format & lesson structure",
    classType: "Class type",
    selectClassTypePlaceholder: "- Select class type -",
    totalLessons: "Total lessons per course",
    totalLessonHint: "e.g. 4 or 12 lessons",
    lessonDurationMin: "Lesson duration (minutes)",
    lessonDurationHint: "e.g. 30 or 60 mins",
    feesSection: "Tuition & teacher teaching fees",
    tuitionFee: "Course tuition fee (THB)",
    tuitionFeeUnit: "Tuition billing cycle",
    fullTimeTeachingFee: "Full-time teacher fee (THB)",
    partTimeTeachingFee: "Part-time teacher fee (THB)",
    teachingFeeUnit: "Teaching fee unit",
    feeHint: "Whole baht amount",
    textbookSection: "Course textbooks",
    textbooksHint:
      "Select one or more leaf textbooks from the dropdown below (optional)",
    selectTextbookPlaceholder: "-- Select a textbook to add to this course --",
    noTextbooks: "No active textbooks available in the system",
    noSelectedTextbooks: "No textbooks selected for this course yet",
    removeTextbook: "Remove",
    displaySection: "Public page display (/courses)",
    isHighlighted: "Highlight this course (pin to top of /courses)",
    sortOrder: "Display sort order",
    sortOrderHint: "Lower numbers appear first (defaults to 999 if blank)",
    descriptionSection: "Description bullets (show on /courses)",
    descriptionTh: "Description bullets (Thai)",
    descriptionEn: "Description bullets (English)",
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
  initialMode = "item", // "group" | "item"
  lockedGroup = false,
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
      textbookIds: Array.isArray(merged.textbookIds) ? merged.textbookIds : [],
    };
  });

  // Build indented tree of parent options:
  // Exclude current course & its descendants, AND only allow Course Group nodes as parents!
  const parentOptions = useMemo(() => {
    const excluded = getDescendantId(availableCourses, currentCourseId);
    const fullTree = buildTreeList(availableCourses);
    return fullTree.filter((c) => !excluded.has(c.id) && isCourseGroup(c));
  }, [availableCourses, currentCourseId]);

  // Build tree of textbooks (Group folders + Leaf books)
  const orderedTextbooks = useMemo(
    () => buildTreeList(availableTextbooks),
    [availableTextbooks],
  );

  // Selected textbook objects for displaying tags/cards
  const selectedTextbooks = useMemo(() => {
    const map = new Map(orderedTextbooks.map((b) => [b.id, b]));
    return values.textbookIds.map((id) => map.get(id)).filter(Boolean);
  }, [orderedTextbooks, values.textbookIds]);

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

  function handleAddTextbook(e) {
    const bookId = e.target.value;
    if (!bookId) return;
    setValues((v) => {
      const current = Array.isArray(v.textbookIds) ? v.textbookIds : [];
      if (current.includes(bookId)) return v;
      return { ...v, textbookIds: [...current, bookId] };
    });
  }

  function removeTextbook(bookId) {
    setValues((v) => ({
      ...v,
      textbookIds: (v.textbookIds || []).filter((id) => id !== bookId),
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const toNullableInt = (val) =>
      val !== "" && val !== null ? Number(val) : null;

    onSubmit({
      code: values.code,
      parentId: values.parentId || null,
      isGroup,
      nameTh: values.nameTh,
      nameEn: values.nameEn,
      descriptionTh: values.descriptionTh
        .map((line) => line.trim())
        .filter(Boolean),
      descriptionEn: values.descriptionEn
        .map((line) => line.trim())
        .filter(Boolean),
      classType: isGroup ? "PRIVATE" : values.classType,
      totalLessons: isGroup ? null : toNullableInt(values.totalLessons),
      lessonDurationMin: isGroup
        ? null
        : toNullableInt(values.lessonDurationMin),
      tuitionFee: isGroup ? null : toNullableInt(values.tuitionFee),
      tuitionFeeUnit: isGroup ? "PER_MONTH" : values.tuitionFeeUnit,
      fullTimeTeachingFee: isGroup
        ? null
        : toNullableInt(values.fullTimeTeachingFee),
      partTimeTeachingFee: isGroup
        ? null
        : toNullableInt(values.partTimeTeachingFee),
      teachingFeeUnit: isGroup ? "PER_CLASS" : values.teachingFeeUnit,
      textbookIds: isGroup ? [] : values.textbookIds,
      isHighlighted: Boolean(values.isHighlighted),
      sortOrder: values.sortOrder !== "" ? Number(values.sortOrder) : 999,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* 0. Mode Selector: Course Group vs Active Course Item */}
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
              {parentOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {"\u00A0\u00A0\u00A0".repeat(c.depth)}
                  {c.depth > 0 ? "↳ " : "📁 "}
                  {c.code} — {courseName(c, lang)}
                </option>
              ))}
            </select>
          </Field>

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

      {/* 2. Class format & Schedule (Only for Leaf Course Items) */}
      {!isGroup && (
        <Section title={t.classAndSchedule}>
          <div className="grid sm:grid-cols-3 gap-5">
            <Field label={t.classType} required>
              <select
                name="classType"
                value={values.classType}
                onChange={setField}
                className={inputClass}
              >
                <option value="" disabled>
                  {t.selectClassTypePlaceholder}
                </option>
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
      )}

      {/* 3. Tuition & Teacher Fees (Only for Leaf Course Items) */}
      {!isGroup && (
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
      )}

      {/* 4. Course Textbooks Dropdown Selector (Only for Leaf Course Items) */}
      {!isGroup && (
        <Section title={t.textbookSection}>
          <p className="text-xs text-slate-400">{t.textbooksHint}</p>

          {orderedTextbooks.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-500">
              {t.noTextbooks}
            </p>
          ) : (
            <div className="space-y-3">
              {/* Dropdown Select: Group folders are disabled, only leaf books can be picked */}
              <select
                value=""
                onChange={handleAddTextbook}
                className={inputClass}
              >
                <option value="">{t.selectTextbookPlaceholder}</option>
                {orderedTextbooks.map((book) => {
                  const bookIsGroup = isProductGroup(book);
                  const alreadySelected = values.textbookIds.includes(book.id);
                  const priceStr = formatDecimalBaht(book.sellingPrice);

                  return (
                    <option
                      key={book.id}
                      value={book.id}
                      disabled={bookIsGroup || alreadySelected}
                    >
                      {"\u00A0\u00A0\u00A0".repeat(book.depth)}
                      {book.depth > 0 ? "↳ " : ""}
                      {bookIsGroup ? "📁 " : "📚 "}
                      {book.code} — {productName(book, lang)}
                      {!bookIsGroup && priceStr ? ` (${priceStr})` : ""}
                      {alreadySelected ? " ✓" : ""}
                    </option>
                  );
                })}
              </select>

              {/* Selected Textbooks List */}
              {selectedTextbooks.length === 0 ? (
                <p className="rounded-xl border border-slate-800/80 bg-slate-950/40 px-4 py-3 text-xs text-slate-500">
                  {t.noSelectedTextbooks}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {selectedTextbooks.map((book) => {
                    const priceStr = formatDecimalBaht(book.sellingPrice);
                    return (
                      <div
                        key={book.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-mono font-bold text-amber-400 mr-1.5">
                            📚 {book.code}
                          </span>
                          <span className="font-medium text-slate-100">
                            {productName(book, lang)}
                          </span>
                          {priceStr && (
                            <span className="ml-2 text-[11px] font-semibold text-emerald-300">
                              ({priceStr})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeTextbook(book.id)}
                          className="px-2 py-1 rounded-lg border border-red-500/30 text-[11px] text-red-300 hover:bg-red-500/20 transition cursor-pointer shrink-0"
                        >
                          ✕ {t.removeTextbook}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Section>
      )}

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
