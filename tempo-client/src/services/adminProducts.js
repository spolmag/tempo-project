import { apiFetch } from "../lib/api.js";

export function fetchProductFormOptions() {
  return apiFetch("/api/admin/products/options");
}

export function fetchProducts({
  search = "",
  category = "",
  status = "",
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (category) params.set("category", category);
  if (status) params.set("status", status);

  const qs = params.toString();
  return apiFetch(`/api/admin/products${qs ? `?${qs}` : ""}`);
}

export function fetchProduct(id) {
  return apiFetch(`/api/admin/products/${id}`);
}

export function createProduct(payload) {
  return apiFetch("/api/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(id, payload) {
  return apiFetch(`/api/admin/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function setProductActive(id, isActive) {
  return apiFetch(`/api/admin/products/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}
