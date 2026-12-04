import { useState, useMemo } from "react";
import { zoneName, zoneTypeLabel } from "../lib/userLabels.js";
import { buildTreeList, getDescendantId, isZoneGroup } from "../lib/tree.js";

const TEXT = {
  th: {
    modeLabel: "ประเภทข้อมูลที่ต้องการสร้าง / แก้ไข",
    modeGroup: "📁 โซนหลัก / กลุ่มโซน",
    modeGroupDesc:
      "ใช้จัดกลุ่มพื้นที่หรือชั้นเรียน (ไม่ต้องระบุจำนวนนักเรียนสูงสุดต่อคลาส)",
    modeItem: "🚪 ห้องเรียน / พื้นที่ใช้งานจริง",
    modeItemDesc:
      "ห้องเรียนหรือพื้นที่ย่อยสำหรับจัดตารางเรียน (ระบุจำนวนนักเรียนสูงสุดได้)",
    lockedGroupHint:
      "โซนนี้มีห้องหรือโซนย่อยอยู่ภายใต้ จึงเป็นโซนหลัก (ไม่สามารถเปลี่ยนเป็นห้องเดี่ยวได้)",
    infoSectionGroup: "ข้อมูลโซนหลัก / กลุ่มโซน",
    infoSectionItem: "ข้อมูลห้องเรียน / โซนย่อย",
    codeGroup: "รหัสโซน",
    codePlaceHolderGroup: "ต.ย. FL2, PIANO-ZONE, SHOWROOM",
    codeItem: "รหัสห้อง / โซน",
    codePlaceHolderItem: "ต.ย. PIANO-1, DRUM-1, REC-1",
    type: "ประเภทโซน",
    selectTypePlaceholder: "- เลือกประเภทโซน -",
    nameThGroup: "ชื่อโซน (ไทย)",
    nameEnGroup: "ชื่อโซน (อังกฤษ)",
    nameThItem: "ชื่อห้อง / โซน (ไทย)",
    nameEnItem: "ชื่อห้อง / โซน (อังกฤษ)",
    parentIdGroup: "อยู่ภายใต้โซนหลัก (เว้นว่างหากเป็นโซนหลักระดับบนสุด)",
    parentIdItem: "อยู่ภายใต้โซนหลัก",
    noParentGroup: "- เป็นโซนหลักระดับบนสุด -",
    noParentItem: "- ไม่อยู่ภายใต้โซนหลัก -",
    maxCapacity: "จำนวนนักเรียนสูงสุด / คลาส",
    maxCapacityHint: "ต.ย. 1 คน (เรียนเดี่ยว) หรือ 6 คน (เรียนกลุ่ม)",
    description: "รายละเอียดเพิ่มเติม",
    descriptionPlaceHolder: "ต.ย. ห้องเรียนเปียโนเดี่ยว Yamaha U1...",
    cancel: "ยกเลิก",
    saving: "กำลังบันทึก...",
    requiredError: "กรุณาระบุรหัสโซน ชื่อโซน (ไทย) ชื่อโซน (อังกฤษ)",
  },
  en: {
    modeLabel: "Entry Type",
    modeGroup: "📁 Main Zone / Zone Group",
    modeGroupDesc:
      "Folder to group rooms or areas (no student capacity needed)",
    modeItem: "🚪 Classroom / Active Room",
    modeItemDesc:
      "Actual room or area used for scheduling classes (includes capacity)",
    lockedGroupHint:
      "This zone already contains sub-zones/rooms and cannot be switched to a single room.",
    infoSectionGroup: "Main Zone / Group Information",
    infoSectionItem: "Classroom / Room Information",
    codeGroup: "Zone code",
    codePlaceHolderGroup: "e.g. FL2, PIANO-ZONE, SHOWROOM",
    codeItem: "Room / Zone code",
    codePlaceHolderItem: "e.g. PIANO-1, DRUM-1, REC-1",
    type: "Zone type",
    selectTypePlaceholder: "- Select zone type -",
    nameThGroup: "Zone name (Thai)",
    nameEnGroup: "Zone name (English)",
    nameThItem: "Room / Zone name (Thai)",
    nameEnItem: "Room / Zone name (English)",
    parentIdGroup: "Parent zone (leave blank for top-level main zone)",
    parentIdItem: "Under main zone",
    noParentGroup: "-Top-Level Main Zone (No parent)-",
    noParentItem: "-No parent zone-",
    maxCapacity: "Max student capacity",
    maxCapacityHint: "e.g. 1 (Private) or 6 (Group)",
    description: "Description / Details",
    descriptionPlaceHolder: "e.g. Individual piano classroom with Yamaha U1...",
    cancel: "Cancel",
    saving: "Saving...",
    requiredError: "Please fill in zone code, Thai name, and English name",
  },
};

const EMPTY = {
  code: "",
  nameTh: "",
  nameEn: "",
  type: "",
  parentId: "",
  maxCapacity: "",
  description: "",
};

const inputClass =
  "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-amber-500/60 disabled:opacity-50";

function Field({ label, required, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-slate-400 mb-1.5">
        {label}
        {required && <span className="text-amber-400"> *</span>}
      </span>
      {children}
      {hint && (
        <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>
      )}
    </label>
  );
}

export default function ZoneForm({
  lang,
  currentZoneId = null,
  initialValues,
  initialMode = "item", // "group" | "item"
  lockedGroup = false,
  availableZones = [],
  zoneTypes = [
    "CLASSROOM",
    "RECEPTION",
    "SHOWROOM",
    "STOCK_ROOM",
    "OFFICE",
    "OTHER",
  ],
  submitting,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const [mode, setMode] = useState(lockedGroup ? "group" : initialMode);
  const isGroup = mode === "group";

  const [values, setValues] = useState({ ...EMPTY, ...initialValues });
  const [localError, setLocalError] = useState("");

  // Build hierarchical parent options:
  // Exclude currentZoneId & its descendants, AND only allow Group zones as parents!
  const parentOptions = useMemo(() => {
    const excluded = getDescendantId(availableZones, currentZoneId);
    const fullTree = buildTreeList(availableZones);
    return fullTree.filter((z) => !excluded.has(z.id) && isZoneGroup(z));
  }, [availableZones, currentZoneId]);

  function setField(e) {
    const { name, value } = e.target;
    setValues((v) => {
      const next = {
        ...v,
        [name]: name === "code" ? value.toUpperCase() : value,
      };

      // Inherit zone type automatically when picking a parent zone
      if (name === "parentId" && value) {
        const parentNode = availableZones.find((z) => z.id === value);
        if (parentNode?.type) {
          next.type = parentNode.type;
        }
      }

      return next;
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    setLocalError("");

    if (
      !values.code.trim() ||
      !values.type ||
      !values.nameTh.trim() ||
      !values.nameEn.trim()
    ) {
      setLocalError(t.requiredError);
      return;
    }

    onSubmit({
      ...values,
      code: values.code.trim().toUpperCase(),
      parentId: values.parentId || null,
      isGroup,
      maxCapacity:
        !isGroup && values.type === "CLASSROOM" && values.maxCapacity !== ""
          ? Number(values.maxCapacity)
          : null,
    });
  }

  const showError = localError || error;

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* 0. Mode Selector: Main Zone Group vs Classroom / Active Room */}
      <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-xs font-bold tracking-wider uppercase text-amber-400">
          {t.modeLabel}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
      </section>

      {/* 1. Basic Zone / Room Info */}
      <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-xs font-bold tracking-wider uppercase text-amber-400">
          {isGroup ? t.infoSectionGroup : t.infoSectionItem}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={isGroup ? t.codeGroup : t.codeItem} required>
            <input
              name="code"
              value={values.code}
              onChange={setField}
              placeholder={
                isGroup ? t.codePlaceHolderGroup : t.codePlaceHolderItem
              }
              className={`${inputClass} uppercase`}
            />
          </Field>

          <Field label={t.type} required>
            <select
              name="type"
              value={values.type}
              onChange={setField}
              className={inputClass}
            >
              <option value="" disabled>
                {t.selectTypePlaceholder}
              </option>
              {zoneTypes.map((zt) => (
                <option key={zt} value={zt}>
                  {zoneTypeLabel(zt, lang)}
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

          <div
            className={
              !isGroup && values.type === "CLASSROOM" ? "" : "sm:col-span-2"
            }
          >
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
                {parentOptions.map((pz) => (
                  <option key={pz.id} value={pz.id}>
                    {"\u00A0\u00A0".repeat(pz.depth)}
                    {pz.depth > 0 ? "↳ " : "📁 "}
                    {pz.code} - {zoneName(pz, lang)}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {!isGroup && values.type === "CLASSROOM" && (
            <Field label={t.maxCapacity} hint={t.maxCapacityHint}>
              <input
                type="number"
                min="1"
                step="1"
                name="maxCapacity"
                value={values.maxCapacity}
                onChange={setField}
                className={inputClass}
              />
            </Field>
          )}
        </div>

        <Field label={t.description}>
          <textarea
            rows={2}
            name="description"
            value={values.description}
            onChange={setField}
            placeholder={t.descriptionPlaceHolder}
            className={inputClass}
          />
        </Field>
      </section>

      {showError && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl px-4 py-3">
          {showError}
        </div>
      )}

      {/* Action */}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-full text-xs font-semibold text-slate-300 border border-slate-700 hover:border-slate-500 transition cursor-pointer"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 rounded-full text-xs font-bold tracking-wider uppercase text-slate-950 bg-linear-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 transition cursor-pointer"
        >
          {submitting ? t.saving : submitLabel}
        </button>
      </div>
    </form>
  );
}
