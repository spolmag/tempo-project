// Keys match the values of the Prisma Role enum
export const ROLE_LABELS = {
  th: {
    ADMIN: "ผู้ดูแลระบบ",
    MANAGER: "ผู้จัดการ",
    STAFF: "พนักงาน",
    TEACHER: "ครู",
    STUDENT: "นักเรียน",
    PARENT: "ผู้ปกครอง",
    CUSTOMER: "ลูกค้า",
  },
  en: {
    ADMIN: "Admin",
    MANAGER: "Manager",
    STAFF: "Staff",
    TEACHER: "Teacher",
    STUDENT: "Student",
    PARENT: "Parent",
    CUSTOMER: "Customer",
  },
};

export const TEACHER_TYPE_LABELS = {
  th: {
    FULL_TIME: "ครูประจำ (Full-time)",
    PART_TIME: "ครูพาร์ทไทม์ (Part-time)",
  },
  en: {
    FULL_TIME: "Full-time teacher",
    PART_TIME: "Part-time teacher",
  },
};

export const ZONE_TYPE_LABELS = {
  RECEPTION: { th: "ประชาสัมพันธ์", en: "Reception" },
  SHOWROOM: { th: "โชว์รูม", en: "Showroom" },
  STOCK_ROOM: { th: "ห้องสต็อกสินค้า", en: "Stock room" },
  CLASSROOM: { th: "ห้องเรียน", en: "Classroom" },
  OFFICE: { th: "ออฟฟิส", en: "Office" },
  OTHER: { th: "อื่นๆ", en: "Other" },
};

export function roleLabel(role, lang) {
  return ROLE_LABELS[lang]?.[role] ?? role;
}

// Name in the selected language, falling back to the other language, then email
export function userName(user, lang) {
  if (!user) return "";
  return (
    (lang === "th" ? user.fullNameTh : user.fullNameEn) ||
    user.fullNameEn ||
    user.fullNameTh ||
    user.email
  );
}

export function teacherTypeLabel(type, lang = "th") {
  return TEACHER_TYPE_LABELS[lang]?.[type] ?? type;
}

// Branch name in the selected language, falling back to the other language, then code
export function branchName(branch, lang = "th") {
  if (!branch) return "";
  return (
    (lang === "th" ? branch.nameTh : branch.nameEn) ||
    branch.nameTh ||
    branch.nameEn ||
    ""
  );
}

export function zoneTypeLabel(type, lang = "th") {
  return ZONE_TYPE_LABELS[type]?.[lang] ?? type;
}

export function zoneName(zone, lang = "th") {
  if (!zone) return "-";
  return lang === "th" ? zone.nameTh : zone.nameEn;
}

export const CLASS_TYPES = ["PRIVATE", "GROUP"];

export const CLASS_TYPE_LABELS = {
  th: {
    PRIVATE: "เรียนเดี่ยว",
    GROUP: "เรียนกลุ่ม",
  },
  en: {
    PRIVATE: "Private Class",
    GROUP: "Group Class",
  },
};

export function classTypeLabel(type, lang = "th") {
  return CLASS_TYPE_LABELS[lang]?.[type] ?? type;
}

export function courseName(course, lang = "th") {
  if (!course) return "-";
  return lang === "th" ? course.nameTh : course.nameEn;
}

export const TUITION_FEE_UNITS = ["PER_MONTH", "PER_COURSE"];

export const TUITION_FEE_UNIT_LABELS = {
  th: {
    PER_MONTH: "ต่อเดือน",
    PER_COURSE: "ต่อคอร์ส",
  },
  en: {
    PER_MONTH: "Monthly",
    PER_COURSE: "One-time",
  },
};

export function tuitionFeeUnitLabel(unit, lang = "th") {
  return TUITION_FEE_UNIT_LABELS[lang]?.[unit] ?? unit;
}

export const TEACHING_FEE_UNITS = [
  "PER_CLASS",
  "PER_STUDENT_CLASS",
  "PER_STUDENT_MONTH",
];

export const TEACHING_FEE_UNIT_LABELS = {
  th: {
    PER_CLASS: "ต่อคลาส",
    PER_STUDENT_CLASS: "ต่อหัวนักเรียน / คลาส",
    PER_STUDENT_MONTH: "ต่อหัวนักเรียน / เดือน",
  },
  en: {
    PER_CLASS: "Per class",
    PER_STUDENT_CLASS: "Per student / class",
    PER_STUDENT_MONTH: "Per student / month",
  },
};

export function teachingFeeUnitLabel(unit, lang = "th") {
  return TEACHING_FEE_UNIT_LABELS[lang]?.[unit] ?? unit;
}

export function formatBaht(amount) {
  if (amount === null || amount === undefined || amount === "") return null;
  const num = Number(amount);
  if (Number.isNaN(num)) return null;
  return `${num.toLocaleString("en-US")}`;
}

export const PRODUCT_CATEGORIES = [
  "TEXTBOOK",
  "INSTRUMENT",
  "ACCESSORY",
  "OTHER",
];

export const PRODUCT_CATEGORY_LABELS = {
  th: {
    TEXTBOOK: "หนังสือเรียน",
    INSTRUMENT: "เครื่องดนตรี",
    ACCESSORY: "อุปกรณ์เสริม",
    OTHER: "อื่นๆ",
  },
  en: {
    TEXTBOOK: "Textbook",
    INSTRUMENT: "Instrument",
    ACCESSORY: "Accessory",
    OTHER: "Other",
  },
};

export function productCategoryLabel(category, lang = "th") {
  return PRODUCT_CATEGORY_LABELS[lang]?.[category] ?? category;
}

export function productName(product, lang = "th") {
  if (!product) return "-";
  return lang === "th" ? product.nameTh : product.nameEn;
}

export function productUnit(product, lang = "th") {
  if (!product) return "";
  return (
    (lang === "th" ? product.unitTh : product.unitEn) ||
    product.unitTh ||
    product.unitEn ||
    ""
  );
}

// Format Decimal?number baht (shows up to 2 decimal places when satang exists)
export function formatDecimalBaht(amount) {
  if (amount === null || amount === undefined || amount === "") return null;
  const num = Number(amount);
  if (Number.isNaN(num)) return null;
  return `${num.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

// Calculate Pre-VAT, VAT amount, and Net (Incl. VAT) from a Pre-Vat price
export function calcVatBreakdown(preVatAmount, isVat = false, vatRate = 7) {
  if (
    preVatAmount === null ||
    preVatAmount === undefined ||
    preVatAmount === ""
  ) {
    return null;
  }
  const base = Number(preVatAmount);
  if (!Number.isFinite(base)) return null;
  const rate = isVat ? Number(vatRate || 0) : 0;
  const vatAmount = Math.round(base * rate) / 100;
  const totalAmount = Math.round((base + vatAmount) * 100) / 100;
  return {
    base,
    vatRate: rate,
    vatAmount,
    totalAmount,
  };
}

export const SERIAL_TRACKING_MODES = ["NONE", "AT_SALE", "ALWAYS"];

export const SERIAL_TRACKING_LABELS = {
  th: {
    NONE: "ไม่ต้องระบุหมายเลขเครื่อง (ระบุเฉพาะจำนวนรับ/จำนวนขาย)",
    AT_SALE: "รับเข้าเป็นล็อต ระบุหมายเลขเครื่องในการขาย/โอนเป็นอุปกรณ์",
    ALWAYS: "ต้องระบุหมายเลขเครื่องตั้งแต่ขั้นตอนการรับเข้าคลัง",
  },
  en: {
    NONE: "No serial number (Track by quantity only)",
    AT_SALE: "Bulk receive / Require Serial at sale or equipment assignment",
    ALWAYS: "Always require Serial Number (Strict tracking at receive)",
  },
};

export const SERIAL_TRACKING_SHORT_LABELS = {
  th: {
    NONE: "No S/N",
    AT_SALE: "S/N-LOT",
    ALWAYS: "S/N",
  },
  en: {
    NONE: "No S/N",
    AT_SALE: "S/N-LOT",
    ALWAYS: "S/N",
  },
};

export function serialTrackingLabel(mode, lang = "th") {
  return SERIAL_TRACKING_LABELS[lang]?.[mode] ?? mode;
}

export function serialTrackingShortLabel(mode, lang = "th") {
  return SERIAL_TRACKING_SHORT_LABELS[lang]?.[mode] ?? mode;
}

export const STOCK_PURPOSES = ["FOR_SALE", "EQUIPMENT"];

export const STOCK_PURPOSE_LABELS = {
  th: {
    FOR_SALE: "สต็อกขาย",
    EQUIPMENT: "อุปกรณ์/ทรัพย์สิน",
  },
  en: {
    FOR_SALE: "For sale",
    EQUIPMENT: "Equipment / Asset",
  },
};

export function stockPurposeLabel(purpose, lang = "th") {
  return STOCK_PURPOSE_LABELS[lang]?.[purpose] ?? purpose;
}

export const MOVEMENT_TYPE_LABELS = {
  th: {
    RECEIVE: "รับเข้าคลัง",
    INTERNAL_MOVE: "ย้ายโซน/เปลี่ยนสถานะสินค้า",
    TRANSFER_OUT: "โอนออกต่างสาขา",
    TRANSFER_IN: "รับโอนจากสาขาอื่น",
    SALE: "ขาย",
    ADJUSTMENT: "ปรับปรุงสต็อก",
  },
  en: {
    RECEIVE: "Stock Receive",
    INTERNAL_MOVE: "Internal Branch Move",
    TRANSFER_OUT: "Transfer Out",
    TRANSFER_IN: "Transfer In",
    SALE: "Sale",
    ADJUSTMENT: "Stock Adjustment",
  },
};

export function movementTypeLabel(type, lang = "th") {
  return MOVEMENT_TYPE_LABELS[lang]?.[type] ?? type;
}

export const SERIAL_ITEM_STATUSES = [
  "IN_STOCK",
  "IN_TRANSIT",
  "SOLD",
  "WRITTEN_OFF",
];

export const SERIAL_ITEM_STATUS_LABELS = {
  th: {
    IN_STOCK: "อยู่ในคลัง",
    IN_TRANSIT: "อยู่ระหว่างการโอนย้าย",
    SOLD: "ขาย",
    WRITTEN_OFF: "ตัดจำหน่าย/ชำรุด",
  },
  en: {
    IN_STOCK: "In Stock",
    IN_TRANSIT: "In Transit",
    SOLD: "Sold",
    WRITTEN_OFF: "Written Off",
  },
};

export function serialItemStatusLabel(status, lang = "th") {
  return SERIAL_ITEM_STATUS_LABELS[lang]?.[status] ?? status;
}

export const TRANSFER_STATUSES = [
  "PENDING_APPROVAL",
  "APPROVED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
];

export const TRANSFER_STATUS_LABELS = {
  th: {
    PENDING_APPROVAL: "รออนุมัติ",
    APPROVED: "อนุมัติ / อยู่ระหว่างการจัดส่ง",
    COMPLETED: "โอนย้ายสินค้าเรียบร้อย",
    REJECTED: "ไม่อนุมัติ",
    CANCELLED: "ยกเลิก",
  },
  en: {
    PENDING_APPROVAL: "Pending Approval",
    APPROVED: "Approved / In Transit",
    COMPLETED: "Completed",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
  },
};

export function transferStatusLabel(status, lang = "th") {
  return TRANSFER_STATUS_LABELS[lang]?.[status] ?? status;
}

export const PAYMENT_METHODS = ["CASH", "CREDIT_CARD", "BANK_TRANSFER"];

export const PAYMENT_METHOD_LABELS = {
  th: {
    CASH: "💵 เงินสด",
    CREDIT_CARD: "💳 บัตรเครดิต",
    BANK_TRANSFER: "🏦 โอนเงิน",
  },
  en: {
    CASH: "💵 Cash",
    CREDIT_CARD: "💳 Credit Card",
    BANK_TRANSFER: "🏦 Bank Transfer",
  },
};

export function paymentMethodLabel(method, lang = "th") {
  return PAYMENT_METHOD_LABELS[lang]?.[method] ?? method;
}

export const PAYMENT_STATUSES = ["UNPAID", "PARTIAL", "PAID"];

export const PAYMENT_STATUS_LABELS = {
  th: {
    UNPAID: "ยังไม่ชำระ",
    PARTIAL: "ชำระบางส่วน",
    PAID: "ชำระครบแล้ว",
  },
  en: {
    UNPAID: "Unpaid",
    PARTIAL: "Partial Paid",
    PAID: "Paid",
  },
};

export function paymentStatusLabel(status, lang = "th") {
  return PAYMENT_STATUS_LABELS[lang]?.[status] ?? status;
}

export const FULFILLMENT_STATUSES = ["PENDING", "PARTIAL", "DELIVERED"];

export const FULFILLMENT_STATUS_LABELS = {
  th: {
    PENDING: "รอส่งมอบ",
    PARTIAL: "ส่งมอบบางส่วน",
    DELIVERED: "ส่งมอบครบแล้ว",
  },
  en: {
    PENDING: "Pending Delivery",
    PARTIAL: "Partial Delivery",
    DELIVERED: "Delivered",
  },
};

export function fulfillmentStatusLabel(status, lang = "th") {
  return FULFILLMENT_STATUS_LABELS[lang]?.[status] ?? status;
}

export const SALE_STATUSES = ["ACTIVE", "VOIDED"];

export const SALE_STATUS_LABELS = {
  th: {
    ACTIVE: "ปกติ",
    VOIDED: "ยกเลิก",
  },
  en: {
    ACTIVE: "Active",
    VOIDED: "Voided",
  },
};

export function saleStatusLabel(status, lang = "th") {
  return SALE_STATUS_LABELS[lang]?.[status] ?? status;
}

export const CUSTOMER_TYPES = ["INDIVIDUAL", "COMPANY"];

export const CUSTOMER_TYPE_LABELS = {
  th: {
    INDIVIDUAL: "👤 บุคคลธรรมดา",
    COMPANY: "🏢 บริษัท / นิติบุคคล",
  },
  en: {
    INDIVIDUAL: "👤 Individual",
    COMPANY: "🏢 Company / Org",
  },
};

export function customerTypeLabel(type, lang = "th") {
  return CUSTOMER_TYPE_LABELS[lang]?.[type] ?? type;
}
