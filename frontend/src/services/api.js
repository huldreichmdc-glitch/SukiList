import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

export function assetUrl(path) {
  if (!path) return null;
  return api.defaults.baseURL.replace(/\/api\/?$/, "") + path;
}

export function errorMessage(err, fallback = "Something went wrong.") {
  return err.response?.data?.message || fallback;
}

export default api;