import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useParams } from "react-router-dom";
import { ArrowLeft, ShoppingBasket, ShoppingCart, Banknote, Trash2, Receipt, Printer, AlertTriangle, MessageSquare } from "lucide-react";
import api, { errorMessage } from "../services/api";
import Modal from "../components/Modal";
import ReminderModal from "../components/ReminderModal";
import { useAuth } from "../context/AuthContext";
import Notice from "../components/Notice";
import EmptyState from "../components/EmptyState";
import { peso, formatDate, formatDay, isPastDue, addDays } from "../utils";

export default function CustomerDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [customer, setCustomer] = useState(null);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [mode, setMode] = useState("product");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [itemName, setItemName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [limitWarning, setLimitWarning] = useState(null);
  const [reminderOpen, setReminderOpen] = useState(false);

  async function load() {
    try {
      const [c, p] = await Promise.all([api.get(`/customers/${id}`), api.get("/products")]);
      setCustomer(c.data);
      setProducts(p.data);
    } catch (err) {
      setError(errorMessage(err, "Unable to load customer."));
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  function openModal(type) {
    setModal(type);
    setFormError("");
    setMode("product");
    setProductId("");
    setQuantity("1");
    setItemName("");
    setAmount(type === "payment" && customer ? String(customer.balance) : "");
    setNote("");
    setDueDate("");
    setLimitWarning(null);
  }

  const selected = products.find((p) => String(p.id) === productId);

  async function handleSubmit(e, override = false) {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      setLimitWarning(null);

      if (modal === "utang" || modal === "sale") {
        if (mode === "product") {
          await api.post(`/customers/${id}/utang`, {
            type: modal,
            product_id: Number(productId),
            quantity: Number(quantity),
            due_date: modal === "utang" ? dueDate || undefined : undefined,
            override: override || undefined,
            note,
          });
        } else {
          await api.post(`/customers/${id}/utang`, {
            type: modal,
            item_name: itemName,
            amount: Number(amount),
            due_date: modal === "utang" ? dueDate || undefined : undefined,
            override: override || undefined,
            note,
          });
        }
        setMessage(modal === "sale" ? "Purchase recorded." : "Utang recorded.");
      } else {
        await api.post(`/customers/${id}/payments`, { amount: Number(amount), note });
        setMessage("Payment recorded.");
      }
      setModal(null);
      await load();
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === "CREDIT_LIMIT" && data.can_override) setLimitWarning(data);
      else setFormError(errorMessage(err, "Unable to save."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(t) {
    if (!window.confirm("Remove this entry? If it used an item from your inventory, the stock is returned.")) return;
    try {
      await api.delete(`/transactions/${t.id}`);
      setMessage("Entry removed.");
      await load();
    } catch (err) {
      setMessage(errorMessage(err, "Unable to remove entry."));
    }
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!customer) return <p>Loading customer...</p>;

  return (
    <div>
      <Link to="/app/customers" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-leaf-700">
        <ArrowLeft size={16} /> All customers
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">{customer.full_name}</h1>
          <p className="mt-1 text-gray-600">
            {[customer.phone, customer.address].filter(Boolean).join(" · ") || "No contact details"}
          </p>
          {customer.notes && <p className="mt-1 text-sm italic text-gray-500">{customer.notes}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/app/customers/${id}/statement`} className="btn btn-ghost">
            <Printer size={18} /> Statement
          </Link>
          {customer.balance > 0 && (
            <button
              className={`btn ${customer.is_overdue ? "btn-danger" : "btn-ghost"}`}
              onClick={() => setReminderOpen(true)}
            >
              <MessageSquare size={18} /> Send reminder
            </button>
          )}
          <button className="btn btn-accent" onClick={() => openModal("utang")}>
            <ShoppingBasket size={18} /> Record Utang
          </button>
          <button className="btn btn-ghost" onClick={() => openModal("sale")}>
            <ShoppingCart size={18} /> Record Paid Purchase
          </button>
          <button
            className="btn btn-primary"
            onClick={() => openModal("payment")}
            disabled={customer.balance <= 0}
          >
            <Banknote size={18} /> Record Payment
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-gray-600">Total utang</p>
          <p className="mt-1 text-2xl font-bold">{peso(customer.total_utang)}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-gray-600">Total paid</p>
          <p className="mt-1 text-2xl font-bold text-leaf-700">{peso(customer.total_paid)}</p>
        </div>
        <div className="rounded-2xl bg-suki-400 p-5 text-[#3a2300]">
          <p className="text-sm font-medium">Remaining balance</p>
          <p className="mt-1 text-2xl font-bold">{peso(customer.balance)}</p>
        </div>
      </div>

      {customer.is_overdue && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <span>
            <strong>{peso(customer.overdue_amount)}</strong> is past its due date.
            {customer.interest_amount > 0 && (
              <>
                {" "}
                Interest of <strong>{peso(customer.interest_amount)}</strong> has been added to the balance.
              </>
            )}
          </span>
        </div>
      )}
      {!customer.is_overdue && customer.next_due_date && customer.balance > 0 && (
        <p className="mt-4 text-sm text-gray-600">Next due date: {formatDay(customer.next_due_date)}</p>
      )}

      <Notice message={message} onClose={() => setMessage("")} />

      <section className="card mt-6 overflow-x-auto">
        <h2 className="p-5 pb-3 text-lg font-bold">Transaction history</h2>
        {customer.transactions.length === 0 ? (
          <EmptyState
            compact
            icon={Receipt}
            title="No records yet"
            text="Utang, payments and paid purchases for this customer will appear here."
          />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f6f2e6] text-gray-600">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Details</th>
                <th className="p-3">Type</th>
                <th className="p-3">Due</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {customer.transactions.map((t) => (
                <tr key={t.id} className="border-t border-[#eee8d8]">
                  <td className="p-3 whitespace-nowrap">{formatDate(t.created_at)}</td>
                  <td className="p-3">
                    {t.type === "payment"
                      ? "Payment"
                      : `${t.quantity ? t.quantity + " × " : ""}${t.item_name}`}
                    {t.note && <span className="text-gray-500"> · {t.note}</span>}
                  </td>
                  <td className="p-3">
                    <span
                      className={`badge ${
                        t.is_interest
                          ? "badge-amber"
                          : t.type === "utang"
                          ? "badge-red"
                          : t.type === "payment"
                          ? "badge-green"
                          : "badge-gray"
                      }`}
                    >
                      {t.is_interest ? "Interest" : t.type === "utang" ? "Utang" : t.type === "payment" ? "Payment" : "Paid purchase"}
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {t.type === "utang" && t.due_date ? (
                      <span className={isPastDue(t.due_date) && customer.balance > 0 ? "font-semibold text-red-700" : "text-gray-600"}>
                        {formatDay(t.due_date)}
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td
                    className={`p-3 text-right font-semibold ${
                      t.type === "utang"
                        ? "text-red-700"
                        : t.type === "payment"
                        ? "text-leaf-700"
                        : "text-gray-600"
                    }`}
                  >
                    {t.type === "utang" ? "+" : t.type === "payment" ? "−" : ""}
                    {peso(t.amount)}
                  </td>
                  <td className="p-3 text-right">
                    {!t.is_interest && (
                      <button
                        className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                        onClick={() => handleRemove(t)}
                        aria-label="Remove entry"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {reminderOpen && (
        <ReminderModal customer={customer} storeName={user.store_name} onClose={() => setReminderOpen(false)} />
      )}

      {modal && (
        <Modal
          title={{ utang: "Record Utang", sale: "Record Paid Purchase", payment: "Record Payment" }[modal]}
          onClose={() => setModal(null)}
        >
          <form onSubmit={handleSubmit} className="space-y-3">
            {modal === "utang" || modal === "sale" ? (
              <>
                {modal === "sale" && (
                  <p className="rounded-lg bg-leaf-50 px-3 py-2 text-sm text-leaf-700">
                    Paid in full right now. This lowers your stock and counts as a sale, but it does
                    not add to the balance.
                  </p>
                )}
                <div className="flex gap-2 rounded-lg bg-[#f6f2e6] p-1 text-sm font-medium">
                  {[
                    ["product", "From inventory"],
                    ["manual", "Other item"],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setMode(value)}
                      className={`flex-1 rounded-md py-1.5 ${mode === value ? "bg-white shadow-sm" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {mode === "product" ? (
                  <>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Product</label>
                      <select
                        className="field"
                        value={productId}
                        onChange={(e) => setProductId(e.target.value)}
                        required
                      >
                        <option value="">Choose an item...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id} disabled={p.stock < 1}>
                            {p.name} - {peso(p.price)} ({p.stock} in stock)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Quantity</label>
                      <input
                        className="field"
                        type="number"
                        min="1"
                        max={selected ? selected.stock : undefined}
                        step="1"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value)}
                        required
                      />
                    </div>
                    {selected && (
                      <p className="rounded-lg bg-suki-50 px-3 py-2 text-sm font-semibold">
                        Total: {peso(selected.price * (Number(quantity) || 0))}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Item / description</label>
                      <input
                        className="field"
                        value={itemName}
                        onChange={(e) => setItemName(e.target.value)}
                        placeholder="e.g. Bigas 2 kilo"
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium">Amount (₱)</label>
                      <input
                        className="field"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        required
                      />
                    </div>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="text-sm text-gray-600">
                  Current balance: <strong>{peso(customer.balance)}</strong>
                </p>
                <div>
                  <label className="mb-1 block text-sm font-medium">Amount paid (₱)</label>
                  <input
                    className="field"
                    type="number"
                    min="0.01"
                    max={customer.balance}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                  />
                  <p className="mt-1 text-xs text-gray-500">Enter less than the balance for a partial payment.</p>
                </div>
              </>
            )}

            {modal === "utang" && (
              <div>
                <label className="mb-1 block text-sm font-medium">Due date (optional)</label>
                <input
                  className="field"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <div className="mt-2 flex gap-2 text-xs">
                  {[7, 15, 30].map((days) => (
                    <button
                      key={days}
                      type="button"
                      className="rounded-full border border-[#d9d4c7] px-2.5 py-1 hover:bg-[#f3efe4]"
                      onClick={() => setDueDate(addDays(days))}
                    >
                      +{days} days
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-medium">Note (optional)</label>
              <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            {limitWarning && (
              <div className="rounded-lg border border-suki-400 bg-suki-50 px-3 py-2 text-sm">
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle size={16} className="text-suki-600" /> Credit limit warning
                </p>
                <p className="mt-1">{limitWarning.message}</p>
                <button
                  type="button"
                  className="btn btn-accent mt-2"
                  onClick={() => handleSubmit(null, true)}
                  disabled={saving}
                >
                  Record anyway
                </button>
              </div>
            )}
            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
