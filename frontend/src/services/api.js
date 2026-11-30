import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

// Pull a readable message out of any failed request.
export function errorMessage(err, fallback = "Something went wrong.") {
  return err.response?.data?.message || fallback;
}

export default api;
