import { apiFetch } from "../lib/api.js";

export function fetchCustomers({
  search = "",
  type = "",
  status = "",
  limit = 100,
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (limit) params.set("limit", limit);

  const qs = params.toString();
  return apiFetch(`/api/customers${qs ? `?${qs}` : ""}`);
}

export function fetchCustomer(id) {
  return apiFetch(`/api/customers/${id}`);
}

export function createCustomer(payload) {
  return apiFetch("/api/customers", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateCustomer(id, payload) {
  return apiFetch(`/api/customers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function setCustomerActive(id, isActive) {
  return apiFetch(`/api/customers/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}
