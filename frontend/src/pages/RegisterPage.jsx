import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../services/api";

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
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
  if (user) return <Navigate to="/app" replace />;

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
      await register({
        full_name: form.full_name,
        store_name: form.store_name,
        email: form.email,
        password: form.password,
      });
    } catch (err) {
      setError(errorMessage(err, "Unable to create the account. Is the backend running?"));
      setSaving(false);
    }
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
