const MESSAGES = {
  th: {
    MISSING_FIELDS:
      "กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน (รหัสสินค้า, หมวดสินค้า, ชื่อสินค้า(ไทย), ชื่อสินค้า(อังกฤษ))",
    INVALID_PRODUCT_CODE:
      "รหัสสินค้าไม่ถูกต้อง (ใช้ A-Z, 0-9, - หรือ _, 2-20 ตัวอักษร)",
    PRODUCT_CODE_TAKEN: "รหัสสินค้านี้มีอยู่ในระบบแล้ว",
    INVALID_BARCODE:
      "บาร์โค้ดไม่ถูกต้อง (ใช้ตัวอักษร, ตัวเลข, ., - หรือ _, ยาว 3-50 ตัวอักษร)",
    BARCODE_TAKEN: "บาร์โค้ดนี้มีอยู่ในระบบแล้ว",
    INVALID_PRODUCT_CATEGORY: "หมวดสินค้าไม่ถูกต้อง",
    INVALID_COST_PRICE: "ราคาทุน ต้องระบุเป็นตัวเลข ตั้งแต่ 0 ขึ้นไป",
    INVALID_SELLING_PRICE: "ราคาขาย ต้องระบุเป็นตัวเลข ตั้งแต่ 0 ขึ้นไป",
    INVALID_SORT_ORDER: "ลำดับการแสดงผล ต้องระบุเป็นตัวเลข ตั้งแต่ 0 ขึ้นไป",
    PARENT_PRODUCT_NOT_FOUND: "ไม่พบหมวดสินค้าหลักที่เลือก",
    CANNOT_PARENT_SELF: "ไม่สามารถเลือกตัวเองเป็นหมวดสินค้าหลักได้",
    CIRCULAR_PRODUCT_HIERARCHY:
      "ไม่สามารถเลือกหมวดสินค้าย่อยของตัวเองมาเป็นหมวดสินค้าหลักได้",
    HAS_ACTIVE_SUBPRODUCTS:
      "ไม่สามารถปิดสถานะหมวดสินค้าหลักที่ยังมีหมวดสินค้าย่อยสถานะเปิดใช้งานอยู่ได้",
    PRODUCT_NOT_FOUND: "ไม่พบข้อมูลสินค้า",
    FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการนี้",
    NETWORK_ERROR: "เกิดปัญหาในการเชื่อมต่อกับเซิร์ฟเวอร์",
    SERVER_ERROR: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง",
    INVALID_MIN_STOCK_QTY:
      "จำนวนแจ้งเตือนสต็อกต่ำ ระบุเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
    INVALID_WARRANTY_MONTHS:
      "ระยะเวลารับประกัน (เดือน) ต้องระบุเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป",
  },
  en: {
    MISSING_FIELDS:
      "Please fill in all required fields (Product code, Category, Thai name, and English name)",
    INVALID_PRODUCT_CODE:
      "Invalid product code (use A-Z, 0-9, - or _, 2-20 characters)",
    PRODUCT_CODE_TAKEN: "This product code is already in use",
    INVALID_BARCODE:
      "Invalid barcode (use letters, digits, ., - or _, 3-50 characters)",
    BARCODE_TAKEN: "This barcode is already assigned to another product",
    INVALID_PRODUCT_CATEGORY: "Invalid product category",
    INVALID_COST_PRICE: "Cost price must be a number of 0 or more",
    INVALID_SELLING_PRICE: "Selling price must be a number of 0 or more",
    INVALID_SORT_ORDER: "Sort number must be a whole number of 0 or more",
    PARENT_PRODUCT_NOT_FOUND: "Selected parent product was not found",
    CANNOT_PARENT_SELF: "A product cannot be the parent of itself",
    CIRCULAR_PRODUCT_HIERARCHY:
      "Cannot select a sub-product of this product as its parent",
    HAS_ACTIVE_SUBPRODUCTS:
      "Cannot deactivate a main product that still have active sub-products",
    PRODUCT_NOT_FOUND: "Product not found",
    FORBIDDEN: "You do not have permission to perform this action",
    NETWORK_ERROR: "Cannot reach the server",
    SERVER_ERROR: "Something went wrong, please try again",
    INVALID_MIN_STOCK_QTY:
      "Minimum stock threshold must be a whole number of 0 or more",
    INVALID_WARRANTY_MONTHS:
      "Warranty duration (months) must be a whole number of 0 or more",
  },
};

export function productErrorMessage(err, lang = "th") {
  const dict = MESSAGES[lang] ?? MESSAGES.th;
  const code = err?.code || "SERVER_ERROR";
  return dict[code] ?? dict.SERVER_ERROR;
}
