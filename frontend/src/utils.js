export const peso = (amount) =>
  "₱" +
  Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

export const formatDay = (value) =>
  new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const pad = (n) => String(n).padStart(2, "0");

export const toDateInput = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const addDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInput(d);
};

export const isPastDue = (value) => String(value).slice(0, 10) < toDateInput(new Date());

export const daysUntil = (value) => {
  const target = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return Math.round((target - start) / 86400000);
};

export const EXPIRY_WARNING_DAYS = 30;

export const expiryStatus = (value) => {
  if (!value) return null;
  const days = daysUntil(value);
  if (days < 0) return { tone: "badge-red", label: "Expired" };
  if (days === 0) return { tone: "badge-red", label: "Expires today" };
  if (days <= EXPIRY_WARNING_DAYS) return { tone: "badge-amber", label: `${days} day${days === 1 ? "" : "s"} left` };
  return { tone: "badge-green", label: "OK" };
};
