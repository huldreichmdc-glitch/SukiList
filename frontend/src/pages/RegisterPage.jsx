import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import RecoveryCodeBox from "../components/RecoveryCodeBox";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/api";

export default function RegisterPage() {
  const { user, loading, register, startSession } = useAuth();
  const [created, setCreated] = useState(null);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    store_name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (loading) return null;
  if (user && !created) return <Navigate to="/app" replace />;

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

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
      const result = await register({
        full_name: form.full_name,
        store_name: form.store_name,
        email: form.email,
        password: form.password,
      });
      setCreated(result);
      setSaving(false);
    } catch (err) {
      setError(errorMessage(err, "Unable to create the account. Is the backend running?"));
      setSaving(false);
    }
  }

  if (created) {
    return (
      <AuthLayout
        title="Account created"
        subtitle="One last step before you start."
        footer="Keep this code private. Anyone with it and your email can reset your password."
      >
        <div className="space-y-4">
          <RecoveryCodeBox code={created.recoveryCode} />
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={saved}
              onChange={(e) => setSaved(e.target.checked)}
            />
            I saved my recovery code.
          </label>
          <button
            type="button"
            className="btn btn-primary w-full py-3"
            disabled={!saved}
            onClick={() => {
              startSession(created.user);
              setCreated(null);
            }}
          >
            Continue to my store
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Your products, customers and utang stay private to your account."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-leaf-700 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="full_name" className="mb-1 block text-sm font-medium">
            Your name
          </label>
          <input
            id="full_name"
            name="full_name"
            className="field"
            autoComplete="name"
            value={form.full_name}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="store_name" className="mb-1 block text-sm font-medium">
            Store name <span className="font-normal text-gray-500">(optional)</span>
          </label>
          <input
            id="store_name"
            name="store_name"
            className="field"
            placeholder="e.g. Tindahan ni Aling Puring"
            value={form.store_name}
            onChange={handleChange}
          />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            name="email"
            className="field"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            Password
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
            Confirm password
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
          {saving ? "Creating account..." : "Sign up"}
        </button>
      </form>
    </AuthLayout>
  );
}
