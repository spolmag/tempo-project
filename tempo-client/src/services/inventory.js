import { apiFetch } from "../lib/api.js";

export function fetchInventoryOptions(branchId = "") {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  const qs = params.toString();
  return apiFetch(`/api/inventory/options${qs ? `?${qs}` : ""}`);
}

export function fetchInventoryStocks({
  branchId = "",
  zoneId = "",
  category = "",
  purpose = "",
  search = "",
  lowStockOnly = false,
} = {}) {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (zoneId) params.set("zoneId", zoneId);
  if (category) params.set("category", category);
  if (purpose) params.set("purpose", purpose);
  if (search) params.set("search", search);
  if (lowStockOnly) params.set("lowStockOnly", "true");

  const qs = params.toString();
  return apiFetch(`/api/inventory/stocks${qs ? `?${qs}` : ""}`);
}

export function fetchSerialItems({
  branchId = "",
  zoneId = "",
  productId = "",
  purpose = "",
  status = "IN_STOCK",
  search = "",
  limit = 100,
} = {}) {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (zoneId) params.set("zoneId", zoneId);
  if (productId) params.set("productId", productId);
  if (purpose) params.set("purpose", purpose);
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  if (limit) params.set("limit", limit);

  const qs = params.toString();
  return apiFetch(`/api/inventory/serials${qs ? `?${qs}` : ""}`);
}

export function fetchInventoryMovements({
  branchId = "",
  productId = "",
  type = "",
  search = "",
  limit = 50,
} = {}) {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (productId) params.set("productId", productId);
  if (type) params.set("type", type);
  if (search) params.set("search", search);
  if (limit) params.set("limit", String(limit));

  const qs = params.toString();
  return apiFetch(`/api/inventory/movements${qs ? `?${qs}` : ""}`);
}

export function fetchTransferSummary(branchId = "") {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  const qs = params.toString();
  return apiFetch(`/api/inventory/transfers/summary${qs ? `?${qs}` : ""}`);
}

export function receiveStock(payload) {
  return apiFetch("/api/inventory/receive", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function moveStockInBranch(payload) {
  return apiFetch("/api/inventory/move", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function adjustStock(payload) {
  return apiFetch("/api/inventory/adjust", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function registerSerialNumbers(payload) {
  return apiFetch("/api/inventory/serials/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchTransferRequests({
  branchId = "",
  status = "",
  direction = "",
  search = "",
} = {}) {
  const params = new URLSearchParams();
  if (branchId) params.set("branchId", branchId);
  if (status) params.set("status", status);
  if (direction) params.set("direction", direction);
  if (search) params.set("search", search);

  const qs = params.toString();
  return apiFetch(`/api/inventory/transfers${qs ? `?${qs}` : ""}`);
}

export function createTransferRequest(payload) {
  return apiFetch("/api/inventory/transfers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function approveTransferRequest(id, payload = {}) {
  return apiFetch(`/api/inventory/transfers/${id}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function completeTransferRequest(id, payload = {}) {
  return apiFetch(`/api/inventory/transfers/${id}/complete`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function rejectTransferRequest(id, rejectReason = "") {
  return apiFetch(`/api/inventory/transfers/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ rejectReason }),
  });
}

export function cancelTransferRequest(id) {
  return apiFetch(`/api/inventory/transfers/${id}/cancel`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function setBranchMinStock(payload) {
  return apiFetch("/api/inventory/branch-min-stock", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
