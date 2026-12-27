const MESSAGES = {
  th: {
    MISSING_BRANCH: "กรุณาเลือกสาขาที่ต้องการทำรายการ",
    BRANCH_FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการสต็อกที่สาขานี้",
    MISSING_FIELDS: "กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน",
    ZONE_NOT_FOUND: "ไม่พบโซน/ห้องที่เลือกในสาขานี้",
    CANNOT_USE_GROUP_ZONE:
      "ไม่สามารถรับหรือย้ายสินค้าเข้าโซนหลักได้ กรุณาเลือกห้องหรือชั้นวางย่อยสำหรับรับสินค้า",
    PRODUCT_NOT_FOUND: "ไม่พบสินค้าที่เลือกในระบบ",
    CANNOT_USE_GROUP_PRODUCT:
      "ไม่สามารถรับสินค้าที่เป็นหมวดหมู่หลัก กรุณาเลือกรายการสินค้าย่อย",
    DUPLICATE_SERIAL_NUMBERS: "พบหมายเลขเครื่องซ้ำกันในรายการที่กรอก",
    INVALID_SERIAL_NUMBER:
      "รูปแบบหมายเลขเครื่องไม่ถูกต้อง (ใช้ A-Z, 0-9, ., _, /, -, 2-60 ตัวอักษร)",
    SERIAL_NUMBERS_REQUIRED: "สินค้ารายการนี้กำหนดให้ต้องระบุหมายเลขเครื่อง",
    SERIAL_NOT_ALLOWED_FOR_PRODUCT:
      "สินค้ารายการนี้กำหนดให้ไม่ต้องระบุหมายเลขเครื่อง",
    INVALID_QUANTITY: "จำนวนสินค้า ต้องเป็นตัวเลขจำนวนเต็มตั้งแต่ 1 ขึ้นไป",
    INVALID_UNIT_COST: "ราคาทุนต่อหน่วย ต้องระบุเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
    SERIAL_NUMBER_ALREADY_EXISTS:
      "มีหมายเลขเครื่องนี้บันทึกในระบบแล้ว ไม่สามารถรับเข้าซ้ำได้",
    SAME_SOURCE_AND_DESTINATION: "โซนต้นทางและโซนปลายทางจะต้องเป็นคนละโซน",
    INSUFFICIENT_STOCK: "จำนวนสินค้าที่โซนต้นทางไม่เพียงพอ",
    SERIAL_NOT_IN_SOURCE_ZONE:
      "ไม่พบหมายเลขเครื่อง/สถานะสินค้าที่ระบุในโซนต้นทาง",
    SERIAL_NOT_FOUND: "ไม่พบหมายเลขเครื่องที่ระบุในสต็อกสินค้า",
    EXCEEDS_UNREGISTERED_QUANTITY:
      "จำนวนหมายเลขเครื่องที่กรอก เกินจำนวนสินค้าที่ยังไม่ได้ระบุหมายเลขเครื่อง",
    FORBIDDEN: "ท่านไม่มีสิทธิ์ในการทำรายการนี้",
    NETWORK_ERROR: "เกิดปัญหาในการเชื่อมต่อกับเซิร์ฟเวอร์",
    SERVER_ERROR: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง",
    SAME_BRANCH_TRANSFER:
      "ไม่สามารถขอโอนย้ายข้ามสาขาภายในสาขาเดียวกันได้ (กรุณาใช้ปุ่มย้ายในสาขาแทน)",
    TRANSFER_NOT_FOUND: "ไม่พบคำขอโอนย้ายสินค้านี้ในระบบ",
    INVALID_TRANSFER_STATUS:
      "สถานะของคำขอโอนย้ายไม่อยู่ในเงื่อนไขที่ทำรายการนี้ได้",
    MANAGER_APPROVAL_REQUIRED:
      "รายการนี้ต้องได้รับการอนุมัติจากผู้จัดการสาขา หรือผู้ดูแลระบบเท่านั้น",
    ALREADY_APPROVED_BY_SIDE: "สาขาฝั่งนี้ได้กดอนุมัติคำขอนี้ไปแล้ว",
    SOURCE_ZONE_REQUIRED: "กรุณาระบุโซนต้นทางที่จะตัดสต็อกสินค้าออก",
    SERIAL_COUNT_MISMATCH:
      "จำนวนหมายเลขเครื่อง (S/N) ที่ระบุไม่ตรงกับจำนวนสินค้าที่ขอโอน",
    INVALID_RECEIVED_QUANTITY:
      "จำนวนรับสินค้าต้องอยู่ระหว่าง 1 ถึงจำนวนที่ได้รับอนุมัติโอน (หากไม่ได้รับสินค้าเลย กรุณาปฏิเสธหรือยกเลิกคำขอโอน)",
    DISCREPANCY_ACTION_REQUIRED:
      "กรุณาระบุการจัดการสินค้าส่วนต่างที่ได้รับไม่ครบ",
    ADJUSTMENT_NOTE_REQUIRED: "กรุณาระบุเหตุผลในการปรับยอดหรือตัดจำหน่ายสินค้า",
    INVALID_MIN_STOCK_QTY: "จำนวนสต็อกขั้นต่ำ ต้องเป็นจำนวนตั้งแต่ 0 ขึ้นไป",
  },
  en: {
    MISSING_BRANCH: "Please select a branch",
    BRANCH_FORBIDDEN: "You do not have write permission of this branch",
    MISSING_FIELDS: "Please fill in all required fields",
    ZONE_NOT_FOUND: "Selected zone/room was not found in this branch",
    CANNOT_USE_GROUP_ZONE:
      "Cannot place stock in a main group folder. Please select a leaf room or shelf",
    PRODUCT_NOT_FOUND: "Selected product was not found",
    CANNOT_USE_GROUP_PRODUCT:
      "Cannot receive a category group folder. Please select a leaf product item",
    DUPLICATE_SERIAL_NUMBERS:
      "Duplicate serial number found in your input list",
    INVALID_SERIAL_NUMBER:
      "Invalid serial number format (use A-Z, 0-9, ., _, /, -, 2-60 characters)",
    SERIAL_NUMBERS_REQUIRED:
      "Serial number(s) are required for this product/operation",
    SERIAL_NOT_ALLOWED_FOR_PRODUCT:
      "This product is configured not to use serial numbers",
    INVALID_QUANTITY: "Quantity must be a whole number of at least 1",
    INVALID_UNIT_COST: "Unit cost must be a number of 0 or more",
    SERIAL_NUMBER_ALREADY_EXISTS:
      "One or more serial numbers already exist in the system",
    SAME_SOURCE_AND_DESTINATION:
      "Destination and purpose cannot be identical to the source",
    INSUFFICIENT_STOCK: "Not enough available stock in the source zone",
    SERIAL_NOT_IN_SOURCE_ZONE:
      "The specified serial number is not currently in this source zone/purpose",
    SERIAL_NOT_FOUND: "The specified serial number was not found in stock",
    EXCEEDS_UNREGISTERED_QUANTITY:
      "The number of serial numbers exceeds the remaining unregistered stock in this zone",
    FORBIDDEN: "You do not have permission to perform this action",
    NETWORK_ERROR: "Cannot reach the server",
    SERVER_ERROR: "Something went wrong, please try again",
    SAME_BRANCH_TRANSFER:
      "Source and target branch cannot be the same (use same-branch Move instead)",
    TRANSFER_NOT_FOUND: "Transfer request was not found",
    INVALID_TRANSFER_STATUS:
      "This action is not allowed for the current transfer status",
    MANAGER_APPROVAL_REQUIRED:
      "Only a Branch Manager or Admin can perform this approval",
    ALREADY_APPROVED_BY_SIDE:
      "This branch side has already approved the request",
    SOURCE_ZONE_REQUIRED: "Please select the source zone to deduct stock from",
    SERIAL_COUNT_MISMATCH:
      "The number of serial numbers does not match the requested quantity",
    INVALID_RECEIVED_QUANTITY:
      "Received quantity must be between 1 and approved quantity (if 0 arrived, reject or cancel the request)",
    DISCREPANCY_ACTION_REQUIRED:
      "Please select how to handle the missing/shortage quantity",
    ADJUSTMENT_NOTE_REQUIRED: "Please enter a reason for this stock adjustment",
    INVALID_MIN_STOCK_QTY:
      "Minimum stock threshold must be a whole number of 0 or more",
  },
};

export function inventoryErrorMessage(err, lang = "th") {
  const dict = MESSAGES[lang] ?? MESSAGES.th;
  const code = err?.code || "SERVER_ERROR";
  return dict[code] ?? dict.SERVER_ERROR;
}
