import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import Notice from "../components/Notice";
import { peso } from "../utils";

export default function SettingsPage() {
  const [rate, setRate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/settings")
      .then((res) => setRate(String(res.data.interest_rate)))
      .catch((err) => setError(errorMessage(err, "Unable to load settings.")))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      const res = await api.put("/settings", { interest_rate: Number(rate || 0) });
      setRate(String(res.data.interest_rate));
      setMessage("Settings saved.");
    } catch (err) {
      setError(errorMessage(err, "Unable to save settings."));
    } finally {
      setSaving(false);
    }
  }

  const example = 1000 * (Number(rate) / 100) * 2;

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Settings</h1>
      <p className="mt-1 text-gray-600">Choose how your store handles late payments.</p>

      <Notice message={message} onClose={() => setMessage("")} />

      <form onSubmit={handleSave} className="card mt-6 max-w-lg p-6">
        <h2 className="text-lg font-bold">Interest on overdue utang</h2>
        <p className="mt-1 text-sm text-gray-600">
          Added to the customer's balance automatically, every month, on the unpaid amount that is past its due
          date. Utang without a due date never earns interest. Set 0 to turn interest off.
        </p>

        <label htmlFor="rate" className="mt-5 mb-1 block text-sm font-medium">
          Interest per month (%)
        </label>
        <input
          id="rate"
          className="field"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          disabled={loading}
        />

        {Number(rate) > 0 && (
          <p className="mt-3 rounded-lg bg-suki-50 px-3 py-2 text-sm">
            Example: {peso(1000)} unpaid for 2 months past due adds <strong>{peso(example)}</strong> interest.
          </p>
        )}

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={saving || loading}>
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
