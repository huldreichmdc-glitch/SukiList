import { useEffect, useState } from "react";
import api, { errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import PasswordInput from "../components/PasswordInput";
import RecoveryCodeBox from "../components/RecoveryCodeBox";
import { peso } from "../utils";

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();

  const [rate, setRate] = useState("");
  const [limit, setLimit] = useState("");
  const [action, setAction] = useState("block");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");

  const [rcPassword, setRcPassword] = useState("");
  const [rcSaving, setRcSaving] = useState(false);
  const [rcError, setRcError] = useState("");
  const [rcCode, setRcCode] = useState("");

  useEffect(() => {
    api
      .get("/settings")
      .then((res) => {
        setRate(String(res.data.interest_rate));
        setLimit(String(res.data.credit_limit));
        setAction(res.data.credit_limit_action);
      })
      .catch((err) => setError(errorMessage(err, "Unable to load settings.")))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      const res = await api.put("/settings", {
        interest_rate: Number(rate || 0),
        credit_limit: Number(limit || 0),
        credit_limit_action: action,
      });
      setRate(String(res.data.interest_rate));
      setLimit(String(res.data.credit_limit));
      setAction(res.data.credit_limit_action);
      setMessage("Settings saved.");
    } catch (err) {
      setError(errorMessage(err, "Unable to save settings."));
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError("");
    if (pw.next.length < 8) {
      setPwError("New password must be at least 8 characters.");
      return;
    }
    if (pw.next !== pw.confirm) {
      setPwError("The two new passwords do not match.");
      return;
    }
    try {
      setPwSaving(true);
      await api.post("/auth/change-password", {
        current_password: pw.current,
        new_password: pw.next,
      });
      setPw({ current: "", next: "", confirm: "" });
      setMessage("Password changed.");
    } catch (err) {
      setPwError(errorMessage(err, "Unable to change the password."));
    } finally {
      setPwSaving(false);
    }
  }

  async function handleRecovery(e) {
    e.preventDefault();
    setRcError("");
    try {
      setRcSaving(true);
      const res = await api.post("/auth/recovery-code", { password: rcPassword });
      setRcCode(res.data.recovery_code);
      setRcPassword("");
      await refreshUser();
    } catch (err) {
      setRcError(errorMessage(err, "Unable to create a recovery code."));
    } finally {
      setRcSaving(false);
    }
  }

  const example = 1000 * (Number(rate) / 100) * 2;

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Settings</h1>
      <p className="mt-1 text-gray-600">Choose how your store handles credit, late payments and your account.</p>

      <Notice message={message} onClose={() => setMessage("")} />

      <form onSubmit={handleSave} className="card mt-6 max-w-lg p-6">
        <h2 className="text-lg font-bold">Credit limit</h2>
        <p className="mt-1 text-sm text-gray-600">
          The most a single customer can owe you at one time. Set 0 for no limit.
        </p>

        <label htmlFor="limit" className="mt-5 mb-1 block text-sm font-medium">
          Limit per customer (₱)
        </label>
        <input
          id="limit"
          className="field"
          type="number"
          min="0"
          step="0.01"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          disabled={loading}
        />

        <p className="mt-4 mb-1 text-sm font-medium">When new utang goes over the limit</p>
        <div className="flex gap-2 rounded-lg bg-[#f6f2e6] p-1 text-sm font-medium">
          {[
            ["block", "Block it"],
            ["warn", "Warn me"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setAction(value)}
              className={`flex-1 rounded-md py-1.5 ${action === value ? "bg-white shadow-sm" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          {action === "block"
            ? "The utang is not saved. Collect a payment or raise the limit first."
            : "You see a warning and can still choose to record it."}
        </p>

        <h2 className="mt-8 text-lg font-bold">Interest on overdue utang</h2>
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

      <form onSubmit={handleChangePassword} className="card mt-6 max-w-lg p-6">
        <h2 className="text-lg font-bold">Change password</h2>

        <label htmlFor="pw-current" className="mt-4 mb-1 block text-sm font-medium">
          Current password
        </label>
        <PasswordInput
          id="pw-current"
          autoComplete="current-password"
          value={pw.current}
          onChange={(e) => setPw((prev) => ({ ...prev, current: e.target.value }))}
        />

        <label htmlFor="pw-new" className="mt-4 mb-1 block text-sm font-medium">
          New password
        </label>
        <PasswordInput
          id="pw-new"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={pw.next}
          onChange={(e) => setPw((prev) => ({ ...prev, next: e.target.value }))}
        />

        <label htmlFor="pw-confirm" className="mt-4 mb-1 block text-sm font-medium">
          Confirm new password
        </label>
        <PasswordInput
          id="pw-confirm"
          autoComplete="new-password"
          value={pw.confirm}
          onChange={(e) => setPw((prev) => ({ ...prev, confirm: e.target.value }))}
        />

        {pwError && <p className="mt-3 text-sm text-red-600">{pwError}</p>}
        <div className="mt-5 flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={pwSaving}>
            {pwSaving ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>

      <section className="card mt-6 max-w-lg p-6">
        <h2 className="text-lg font-bold">Recovery code</h2>
        <p className="mt-1 text-sm text-gray-600">
          {user && user.has_recovery
            ? "You have a recovery code. If you lost it, create a new one. The old code stops working."
            : "You do not have a recovery code yet. Create one so you can reset your password if you forget it."}
        </p>

        {rcCode ? (
          <div className="mt-4">
            <RecoveryCodeBox code={rcCode} />
          </div>
        ) : (
          <form onSubmit={handleRecovery} className="mt-4">
            <label htmlFor="rc-password" className="mb-1 block text-sm font-medium">
              Your password
            </label>
            <PasswordInput
              id="rc-password"
              autoComplete="current-password"
              value={rcPassword}
              onChange={(e) => setRcPassword(e.target.value)}
            />
            {rcError && <p className="mt-3 text-sm text-red-600">{rcError}</p>}
            <div className="mt-5 flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={rcSaving || !rcPassword}>
                {rcSaving ? "Creating..." : user && user.has_recovery ? "Create a new code" : "Create recovery code"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
