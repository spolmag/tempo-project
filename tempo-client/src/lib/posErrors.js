const MESSAGES = {
  th: {
    MISSING_BRANCH: "กรุณาเลือกสาขาที่ทำรายการ",
    BRANCH_FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการในสาขานี้",
    MISSING_FIELDS: "กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน",
    EMPTY_CART: "กรุณาเพิ่มรายการสินค้าอย่างน้อย 1 รายการ",
    PRODUCT_NOT_FOUND: "ไม่พบข้อมูลสินค้า หรือสินค้าถูกปิดการขาย",
    ZONE_NOT_FOUND: "ไม่พบโซนสินค้าที่ระบุ",
    ZONE_REQUIRED_FOR_DELIVERY: "กรุณาเลือกโซนจ่ายสินค้า",
    CANNOT_USE_GROUP_ZONE:
      "ไม่สามารถตัดสต็อกจากหมวดโซนหลัก กรุณาเลือกห้อง/โซนย่อย",
    INVALID_QUANTITY: "จำนวนสินค้า ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป",
    INVALID_PRICE: "ราคาขายต่อหน่วยไม่ถูกต้อง",
    INVALID_DISCOUNT: "ส่วนลด ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
    INVALID_WARRANTY_MONTHS:
      "ระยะเวลารับประกัน (เดือน) ต้องระบุเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
    INSUFFICIENT_STOCK: "สินค้าในโซนที่เลือกมีจำนวนไม่เพียงพอ",
    SERIAL_NUMBERS_REQUIRED:
      "กรุณาระบุหมายเลขเครื่องสินค้าให้ครบตามจำนวนส่งมอบ",
    SERIAL_NOT_ALLOWED_FOR_PRODUCT: "สินค้านี้ไม่ต้องระบุหมายเลขเครื่อง",
    DUPLICATE_SERIAL_NUMBERS: "พบหมายเลขเครื่องซ้ำกันในรายการ",
    INVALID_SERIAL_NUMBER: "รูปแบบหมายเลขเครื่องไม่ถูกต้อง",
    SERIAL_NOT_FOUND: "ไม่พบหมายเลขเครื่องนี้ในระบบ",
    SERIAL_NOT_IN_SOURCE_ZONE:
      "ไม่พบสินค้าหมายเลขเครื่องนี้ในโซนที่ระบุ หรือสินค้าอาจจะถูกขายไปแล้ว",
    EXCEEDS_UNREGISTERED_QUANTITY:
      "จำนวนหมายเลขเครื่องที่ระบุใหม่เกินกว่าจำนวนสินค้าที่ยังไม่ได้ลงหมายเลขเครื่อง",
    INVALID_PAYMENT_METHOD: "กรุณาเลือกวิธีการชำระเงิน",
    INVALID_PAYMENT_AMOUNT: "ยอดชำระ ต้องเป็นตัวเลขมากกว่า 0",
    PAYMENT_EXCEEDS_BALANCE: "ยอดชำระเงิน เกินกว่ายอดคงเหลือของบิล",
    INSUFFICIENT_CASH_RECEIVED: "ยอดชำระ น้อยกว่ายอดตามบิล",
    SALE_NOT_FOUND: "ไม่พบรายการขายรายการนี้",
    SALE_ITEM_NOT_FOUND: "ไม่พบสินค้าในรายการขายนี้",
    SALE_ALREADY_VOIDED: "รายการขายนี้ถูกยกเลิกแล้ว",
    SALE_ALREADY_PAID: "รายการขายนี้ชำระเงินครบถ้วนแล้ว",
    ITEM_ALREADY_DELIVERED: "สินค้าตามรายการถูกส่งมอบครบแล้ว",
    VOID_REASON_REQUIRED: "กรุณาระบุเหตุผลการยกเลิกรายการขาย",
    FORBIDDEN: "ท่านไม่มีสิทธิ์ทำรายการนี้ (เฉพาะผู้จัดการ-ผู้ดูแลระบบ)",
    NETWORK_ERROR: "ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์",
    SERVER_ERROR: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
  },
  en: {
    MISSING_BRANCH: "Please select a branch",
    BRANCH_FORBIDDEN:
      "You do not have permission to create sales in this branch",
    MISSING_FIELDS: "Please fill in all required fields",
    EMPTY_CART: "Please add at least 1 product to the cart",
    PRODUCT_NOT_FOUND: "Product not found or inactive",
    ZONE_NOT_FOUND: "Selected stock zone was not found",
    ZONE_REQUIRED_FOR_DELIVERY:
      "Please select a stock zone for immediate delivery",
    CANNOT_USE_GROUP_ZONE: "Cannot deduct stock from a parent group zone",
    INVALID_QUANTITY: "Quantity must be a whole number of at least 1",
    INVALID_PRICE: "Invalid unit selling price",
    INVALID_DISCOUNT: "Discount must be 0 or greater",
    INVALID_WARRANTY_MONTHS:
      "Warranty months must be a whole number of 0 or more",
    INSUFFICIENT_STOCK: "Insufficient available stock in the selected zone",
    SERIAL_NUMBERS_REQUIRED:
      "Please provide exact Serial Number(s) for all delivered units",
    SERIAL_NOT_ALLOWED_FOR_PRODUCT:
      "Serial numbers are not enabled for this product",
    DUPLICATE_SERIAL_NUMBERS: "Duplicate serial numbers found in your entry",
    INVALID_SERIAL_NUMBER: "Invalid serial number format",
    SERIAL_NOT_FOUND: "Serial number not found in inventory",
    SERIAL_NOT_IN_SOURCE_ZONE:
      "Serial number is not available in the selected FOR_SALE zone",
    EXCEEDS_UNREGISTERED_QUANTITY:
      "New serial count exceeds unregistered bulk stock",
    INVALID_PAYMENT_METHOD: "Please select a valid payment method",
    INVALID_PAYMENT_AMOUNT: "Payment amount must be greater than 0",
    PAYMENT_EXCEEDS_BALANCE: "Payment amount exceeds the remaining balance due",
    INSUFFICIENT_CASH_RECEIVED: "Cash received is less than the payment amount",
    SALE_NOT_FOUND: "Sales order not found",
    SALE_ITEM_NOT_FOUND: "Sales order item not found",
    SALE_ALREADY_VOIDED: "This sales order has already been voided",
    SALE_ALREADY_PAID: "This sales order is already fully paid",
    ITEM_ALREADY_DELIVERED: "This item has already been fully delivered",
    VOID_REASON_REQUIRED: "Please enter a reason for voiding this sale",
    FORBIDDEN:
      "You do not have permission to perform this action (Admin/Manager only)",
    NETWORK_ERROR: "Cannot connect to the server",
    SERVER_ERROR: "Something went wrong, please try again",
  },
};

export function posErrorMessage(err, lang = "th") {
  const dict = MESSAGES[lang] ?? MESSAGES.th;
  const code = err?.code || "SERVER_ERROR";
  return dict[code] ?? dict.SERVER_ERROR;
}
