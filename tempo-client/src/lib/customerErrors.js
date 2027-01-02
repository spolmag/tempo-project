const MESSAGES = {
  th: {
    MISSING_FIELDS:
      "กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน (ชื่อลูกค้า / ชื่อบริษัท)",
    INVALID_CUSTOMER_TYPE: "ประเภทลูกค้าไม่ถูกต้อง",
    INVALID_EMAIL: "รูปแบบอีเมลไม่ถูกต้อง",
    INVALID_TAX_ID: "เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก",
    INVALID_TAX_BRANCH_NO:
      "รหัสสาขา (ภ.พ.20) ต้องเป็นตัวเลข 5 หลัก (ต.ย. 00000)",
    CUSTOMER_NOT_FOUND: "ไม่พบข้อมูลลูกค้าในระบบ",
    FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการนี้",
    NETWORK_ERROR: "ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์",
    SERVER_ERROR: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง",
  },
  en: {
    MISSING_FIELDS:
      "Please fill in all required fields (Customer / Company name)",
    INVALID_CUSTOMER_TYPE: "Invalid customer type",
    INVALID_EMAIL: "Invalid email format",
    INVALID_TAX_ID: "Tax ID must be exactly 13 digits",
    INVALID_TAX_BRANCH_NO:
      "Tax branch No. must be exactly 5 digits (e.g. 00000)",
    CUSTOMER_NOT_FOUND: "Customer not found",
    FORBIDDEN: "You do not have permission to perform this action",
    NETWORK_ERROR: "Cannot connect to the server",
    SERVER_ERROR: "Something went wrong, please try again",
  },
};

export function customerErrorMessage(err, lang = "th") {
  const dict = MESSAGES[lang] ?? MESSAGES.th;
  const code = err?.code || "SERVER ERROR";
  return dict[code] ?? dict.SERVER_ERROR;
}
