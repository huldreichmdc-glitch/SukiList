import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import RecoveryCodeBox from "../components/RecoveryCodeBox";
import { useAuth } from "../context/AuthContext";
import api, { errorMessage } from "../services/api";

export default function ForgotPasswordPage() {
  const { user, loading } = useAuth();
  const [form, setForm] = useState({ email: "", code: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCode, setNewCode] = useState("");

  if (loading) return null;
  if (user && !newCode) return <Navigate to="/app" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("The two passwords do not match.");
      return;
    }
    try {
      setSaving(true);
      const res = await api.post("/auth/forgot-password", {
        email: form.email,
        recovery_code: form.code,
        new_password: form.password,
      });
      setNewCode(res.data.recovery_code);
    } catch (err) {
      setError(errorMessage(err, "Unable to reset the password. Is the backend running?"));
    } finally {
      setSaving(false);
    }
  }

  if (newCode) {
    return (
      <AuthLayout
        title="Password reset"
        subtitle="Your password was changed. Your old recovery code no longer works."
        footer={
          <Link to="/login" className="font-semibold text-leaf-700 hover:underline">
            Go to sign in
          </Link>
        }
      >
        <RecoveryCodeBox code={newCode} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and the recovery code you saved when you signed up."
      footer={
        <Link to="/login" className="font-semibold text-leaf-700 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            className="field"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            required
          />
        </div>
        <div>
          <label htmlFor="code" className="mb-1 block text-sm font-medium">
            Recovery code
          </label>
          <input
            id="code"
            className="field font-mono uppercase"
            placeholder="XXXX-XXXX-XXXX"
            autoComplete="off"
            value={form.code}
            onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
            required
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            New password
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          />
        </div>
        <div>
          <label htmlFor="confirm" className="mb-1 block text-sm font-medium">
            Confirm new password
          </label>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm((prev) => ({ ...prev, confirm: e.target.value }))}
          />
        </div>
        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-primary w-full py-3" disabled={saving}>
          {saving ? "Resetting..." : "Reset password"}
        </button>
      </form>
    </AuthLayout>
  );
}
