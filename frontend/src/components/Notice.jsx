import { Info, X } from "lucide-react";

export default function Notice({ message, onClose }) {
  if (!message) return null;

  return (
    <div
      role="status"
      className="fade-in mt-4 flex items-start gap-2 rounded-lg border border-leaf-100 bg-leaf-50 px-4 py-2.5 text-sm text-leaf-700"
    >
      <Info size={18} className="mt-0.5 shrink-0" />
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss message"
        className="rounded p-0.5 hover:bg-leaf-100"
      >
        <X size={16} />
      </button>
    </div>
  );
}
