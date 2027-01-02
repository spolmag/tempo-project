import { useState, useEffect } from "react";
import {
  fetchCustomer,
  createCustomer,
  updateCustomer,
} from "../services/customer.js";
import {
  CUSTOMER_TYPES,
  customerTypeLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  fulfillmentStatusLabel,
  saleStatusLabel,
  branchName,
  productName,
  formatDecimalBaht,
} from "../lib/userLabels.js";
import { customerErrorMessage } from "../lib/customerErrors.js";
import { formatDateTime } from "../lib/date.js";

const TEXT = {
  th: {
    createTitle: "➕ เพิ่มลูกค้าใหม่",
    editTitle: "✏️ แก้ไขข้อมูลลูกค้า",
    typeLabel: "ประเภทลูกค้า",
    nameLabel: "ชื่อ-นามสกุล / ชื่อบริษัท",
    phoneLabel: "เบอร์โทรศัพท์",
    emailLabel: "อีเมล",
    lineIdLabel: "LINE ID",
    taxIdLabel: "เลชประจำตัวผู้เสียภาษี (13 หลัก)",
    taxBranchNoLabel: "รหัสสาขา (5 หลัก เช่น 00000 = สำนักงานใหญ่)",
    billingAddressLabel: "ที่อยู่สำหรับออกใบเสร็จ / ใบกำกับภาษี",
    deliverSection: "ข้อมูลสถานที่จัดส่งเนิ่มต้น (ไม่บังคับ)",
    useBillingBtn: "📋 ใช้ข้อมูลเดียวกับที่อยู่ในใบเสร็จ",
    deliveryNameLabel: "ชื่อผู้รับสินค้า",
    deliveryPhoneLabel: "เบอร์โทรผู้รับสินค้า",
    deliveryAddressLabel: "ที่อยู่จัดส่งสินค้า",
    noteLabel: "หมายเหตุ",
    saveCreate: "บันทึกข้อมูลลูกค้า",
    saveEdit: "บันทึกการแก้ไข",
    saving: "กำลังบันทึก...",
    cancel: "ยกเลิก",
    historyTitle: "📋 ข้อมูลลูกค้า & ประวัติการซื้อ",
    loadingHistory: "กำลังโหลดข้อมูลลูกค้า...",
    statOrders: "บิลทั้งหมด (สถานะปกติ)",
    statSpent: "ยอดซื้อสะสม",
    statPaid: "ชำระแล้ว",
    statBalance: "ยอดค้างชำระ",
    billingInfo: "ข้อมูลออกบิล / ใบกำกับภาษี",
    deliveryInfo: "ที่อยู่จัดส่งเริ่มต้น",
    salesHistory: "รายการใบสั่งขาย",
    noSalesYet: "ยังไม่มีประวัติการสั่งซื้อของลูกค้ารายนี้",
    warrantyExp: "หมดประกัน",
    close: "ปิด",
  },
  en: {
    createTitle: "➕ Add New Customer",
    editTitle: "✏️ Edit Customer",
    typeLabel: "Customer Type",
    nameLabel: "Full Name / Company Name",
    phoneLabel: "Phone",
    emailLabel: "Email",
    lineIdLabel: "LINE ID",
    taxIdLabel: "TAX ID (13 digits)",
    taxBranchNoLabel: "TAX Branch No. (5 digits, e.g. 00000 = Head Office)",
    billingAddressLabel: "Billing / Tax Invoice Address",
    deliverSection: "Default Delivery Destination (Optional)",
    useBillingBtn: "📋 Use Billing Address",
    deliveryNameLabel: "Recipient Name",
    deliveryPhoneLabel: "Recipient Phone",
    deliveryAddressLabel: "Recipient Address",
    noteLabel: "Note",
    saveCreate: "Save Customer",
    saveEdit: "Save Changes",
    saving: "Saving...",
    cancel: "Cancel",
    historyTitle: "📋 Customer Profile & Sales History",
    loadingHistory: "Loading customer history...",
    statOrders: "Active Orders",
    statSpent: "Total Spent",
    statPaid: "Total Paid",
    statBalance: "Balance Due",
    billingInfo: "Billing / Tax Invoice Info",
    deliveryInfo: "Default Delivery Info",
    salesHistory: "Sales Orders",
    noSalesYet: "No sales orders recored for this customer yet",
    warrantyExp: "Warranty exp",
    close: "Close",
  },
};

const inputClass =
  "w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-amber-400";

export function CustomerFormModal({
  customer = null,
  lang,
  onClose,
  onSuccess,
}) {
  const t = TEXT[lang] ?? TEXT.th;
  const isEditing = Boolean(customer?.id);

  const [values, setValues] = useState({
    type: customer?.type ?? "INDIVIDUAL",
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    lineId: customer?.lineId ?? "",
    taxId: customer?.taxId ?? "",
    taxBranchNo: customer?.taxBranchNo ?? "",
    billingAddress: customer?.billingAddress ?? "",
    deliveryName: customer?.deliveryName ?? "",
    deliveryPhone: customer?.deliveryPhone ?? "",
    deliveryAddress: customer?.deliveryAddress ?? "",
    note: customer?.note ?? "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
}
