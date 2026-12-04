import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, Search, Users, MessageSquare } from "lucide-react";
import api, { errorMessage } from "../services/api";
import Modal from "../components/Modal";
import ReminderModal from "../components/ReminderModal";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import EmptyState from "../components/EmptyState";
import { peso, formatDay } from "../utils";

const EMPTY = { full_name: "", phone: "", address: "", notes: "" };

export default function CustomersPage() {
  const { user } = useAuth();
  const [reminderFor, setReminderFor] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [hasBalance, setHasBalance] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  async function loadCustomers() {
    try {
      setLoading(true);
      const res = await api.get("/customers", {
        params: { search: search || undefined, hasBalance: hasBalance ? 1 : undefined,
          overdue: overdueOnly ? 1 : undefined },
      });
      setCustomers(res.data);
    } catch (err) {
      setMessage(errorMessage(err, "Unable to load customers."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();
  }, [search, hasBalance, overdueOnly]);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(c) {
    setEditingId(c.id);
    setForm({
      full_name: c.full_name,
      phone: c.phone || "",
      address: c.address || "",
      notes: c.notes || "",
    });
    setFormError("");
    setFormOpen(true);
  }

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSave(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      if (editingId) await api.put(`/customers/${editingId}`, form);
      else await api.post("/customers", form);
      setFormOpen(false);
      setMessage(editingId ? "Customer updated." : "Customer added.");
      await loadCustomers();
    } catch (err) {
      setFormError(errorMessage(err, "Unable to save customer."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c) {
    if (!window.confirm(`Delete ${c.full_name} and all of their utang records? This cannot be undone.`)) return;
    try {
      await api.delete(`/customers/${c.id}`);
      setMessage("Customer deleted.");
      await loadCustomers();
    } catch (err) {
      setMessage(errorMessage(err, "Unable to delete customer."));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Customers</h1>
          <p className="mt-1 text-gray-600">Your suki and how much each one still owes.</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={18} /> Add Customer
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search size={17} className="absolute left-3 top-3 text-gray-400" />
          <input
            className="field pl-9"
            placeholder="Search customer name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={hasBalance} onChange={(e) => setHasBalance(e.target.checked)} />
          Only those with balance
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
          Overdue only
        </label>
      </div>

      <Notice message={message} onClose={() => setMessage("")} />

      <div className="card mt-5 overflow-x-auto">
        {loading ? (
          <p className="p-5">Loading customers...</p>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No customers found"
            text={
              search || hasBalance || overdueOnly
                ? "Nothing matches. Try clearing the search or the balance filter."
                : "Add your first suki to start recording utang and payments."
            }
          >
            {!search && !hasBalance && !overdueOnly && (
              <button className="btn btn-primary" onClick={openAdd}>
                <Plus size={18} /> Add Customer
              </button>
            )}
          </EmptyState>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f6f2e6] text-gray-600">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Total Utang</th>
                <th className="p-3">Paid</th>
                <th className="p-3">Balance</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-t border-[#eee8d8]">
                  <td className="p-3">
                    <Link to={`/app/customers/${c.id}`} className="font-semibold text-leaf-700 hover:underline">
                      {c.full_name}
                    </Link>
                    {c.address && <p className="text-xs text-gray-500">{c.address}</p>}
                  </td>
                  <td className="p-3 text-gray-600">{c.phone || "-"}</td>
                  <td className="p-3">{peso(c.total_utang)}</td>
                  <td className="p-3">{peso(c.total_paid)}</td>
                  <td className="p-3">
                    <span className={`badge ${c.balance > 0 ? "badge-amber" : "badge-green"}`}>
                      {c.balance > 0 ? peso(c.balance) : "Paid up"}
                    </span>
                    {c.is_overdue && (
                      <span className="badge badge-red ml-2">
                        Overdue {peso(c.overdue_amount)}
                        {c.interest_amount > 0 ? ` + ${peso(c.interest_amount)} interest` : ""}
                      </span>
                    )}
                    {!c.is_overdue && c.balance > 0 && c.next_due_date && (
                      <p className="mt-1 text-xs text-gray-500">Due {formatDay(c.next_due_date)}</p>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      {c.is_overdue && (
                        <button className="btn btn-danger px-3 py-1.5" onClick={() => setReminderFor(c)}>
                          <MessageSquare size={15} /> Remind
                        </button>
                      )}
                      <button className="btn btn-ghost px-3 py-1.5" onClick={() => openEdit(c)}>
                        <Pencil size={15} /> Edit
                      </button>
                      <button className="btn btn-danger px-3 py-1.5" onClick={() => handleDelete(c)}>
                        <Trash2 size={15} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {reminderFor && (
        <ReminderModal customer={reminderFor} storeName={user.store_name} onClose={() => setReminderFor(null)} />
      )}

      {formOpen && (
        <Modal title={editingId ? "Edit Customer" : "Add Customer"} onClose={() => setFormOpen(false)}>
          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Full name</label>
              <input className="field" name="full_name" value={form.full_name} onChange={handleChange} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Phone</label>
                <input className="field" name="phone" value={form.phone} onChange={handleChange} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Address</label>
                <input className="field" name="address" value={form.address} onChange={handleChange} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Notes</label>
              <textarea className="field" name="notes" rows="2" value={form.notes} onChange={handleChange} />
            </div>
            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Customer" : "Save Customer"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
