import { apiFetch } from "../lib/api.js";

export function fetchPosOptions(branchId = "") {
  const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
  return apiFetch(`/api/pos/options${qs}`);
}

export function fetchSales({
  branchId = "",
  paymentStatus = "",
  fulfillmentStatus = "",
  status = "",
  search = "",
  startDate = "",
  endDate = "",
  limit = 50,
} = {}) {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (paymentStatus) params.set("paymentStatus", paymentStatus);
  if (fulfillmentStatus) params.set("fulfillmentStatus", fulfillmentStatus);
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  if (limit) params.set("limit", String(limit));

  const qs = params.toString();
  return apiFetch(`/api/pos/sales${qs ? `?${qs}` : ""}`);
}

export function fetchSale(id) {
  return apiFetch(`/api/pos/sales/${id}`);
}

export function createSale(payload) {
  return apiFetch("/api/pos/sales", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function recordSalePayment(saleId, payload) {
  return apiFetch(`/api/pos/sales/${saleId}/payments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deliverSaleItem(saleId, itemId, payload) {
  return apiFetch(`/api/pos/sales/${saleId}/items/${itemId}/deliver`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function voidSale(saleId, voidReason) {
  return apiFetch(`/api/pos/sales/${saleId}/void`, {
    method: "POST",
    body: JSON.stringify({ voidReason }),
  });
}
