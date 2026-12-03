import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, ShoppingCart } from "lucide-react";
import api, { errorMessage } from "../services/api";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import EmptyState from "../components/EmptyState";
import { peso, formatDate } from "../utils";

export default function SalesPage() {
  const [data, setData] = useState({ sales: [], total: 0, today_total: 0 });
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [walkinOnly, setWalkinOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [mode, setMode] = useState("product");
  const [customerId, setCustomerId] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [itemName, setItemName] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    try {
      const [s, p, c] = await Promise.all([
        api.get("/sales", { params: { walkin: walkinOnly ? 1 : undefined } }),
        api.get("/products"),
        api.get("/customers"),
      ]);
      setData(s.data);
      setProducts(p.data);
      setCustomers(c.data);
    } catch (err) {
      setMessage(errorMessage(err, "Unable to load sales."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [walkinOnly]);

  function openForm() {
    setMode("product");
    setCustomerId("");
    setProductId("");
    setQuantity("1");
    setItemName("");
    setAmount("");
    setNote("");
    setFormError("");
    setFormOpen(true);
  }

  const selected = products.find((p) => String(p.id) === productId);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");
      const base = { customer_id: customerId ? Number(customerId) : undefined, note };
      if (mode === "product") {
        await api.post("/sales", { ...base, product_id: Number(productId), quantity: Number(quantity) });
      } else {
        await api.post("/sales", { ...base, item_name: itemName, amount: Number(amount) });
      }
      setFormOpen(false);
      setMessage("Sale recorded.");
      await load();
    } catch (err) {
      setFormError(errorMessage(err, "Unable to save the sale."));
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(sale) {
    if (!window.confirm("Remove this sale? If it used an item from your inventory, the stock is returned.")) return;
    try {
      await api.delete(`/transactions/${sale.id}`);
      setMessage("Sale removed.");
      await load();
    } catch (err) {
      setMessage(errorMessage(err, "Unable to remove the sale."));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Sales</h1>
          <p className="mt-1 text-gray-600">Paid purchases, including customers without a profile.</p>
        </div>
        <button className="btn btn-primary" onClick={openForm}>
          <Plus size={18} /> Record Sale
        </button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-leaf-700 p-5 text-white">
          <p className="text-sm font-medium opacity-90">Paid sales today</p>
          <p className="mt-1 text-2xl font-bold">{peso(data.today_total)}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-gray-600">All paid sales</p>
          <p className="mt-1 text-2xl font-bold">{peso(data.total)}</p>
        </div>
      </div>

      <label className="mt-5 flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={walkinOnly} onChange={(e) => setWalkinOnly(e.target.checked)} />
        Show walk-in customers only
      </label>

      <Notice message={message} onClose={() => setMessage("")} />

      <div className="card mt-5 overflow-x-auto">
        {loading ? (
          <p className="p-5">Loading sales...</p>
        ) : data.sales.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No paid sales yet"
            text={
              walkinOnly
                ? "No walk-in sales so far. Untick the filter to see every sale."
                : "Record a sale when someone buys something and pays right away."
            }
          >
            {!walkinOnly && (
              <button className="btn btn-primary" onClick={openForm}>
                <Plus size={18} /> Record Sale
              </button>
            )}
          </EmptyState>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f6f2e6] text-gray-600">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Item</th>
                <th className="p-3">Customer</th>
                <th className="p-3 text-right">Amount</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {data.sales.map((s) => (
                <tr key={s.id} className="border-t border-[#eee8d8]">
                  <td className="p-3 whitespace-nowrap">{formatDate(s.created_at)}</td>
                  <td className="p-3">
                    {s.quantity ? `${s.quantity} × ` : ""}
                    {s.item_name}
                    {s.note && <span className="text-gray-500"> · {s.note}</span>}
                  </td>
                  <td className="p-3">
                    {s.is_walkin ? (
                      <span className="italic text-gray-500">Walk-in customer</span>
                    ) : (
                      <Link to={`/app/customers/${s.customer_id}`} className="font-medium text-leaf-700 hover:underline">
                        {s.customer_name}
                      </Link>
                    )}
                  </td>
                  <td className="p-3 text-right font-semibold">{peso(s.amount)}</td>
                  <td className="p-3 text-right">
                    <button
                      className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      onClick={() => handleRemove(s)}
                      aria-label="Remove sale"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {formOpen && (
        <Modal title="Record Sale" onClose={() => setFormOpen(false)}>
          <form onSubmit={handleSubmit} className="space-y-3">
            <p className="rounded-lg bg-leaf-50 px-3 py-2 text-sm text-leaf-700">
              Paid right now. This lowers your stock and counts as a sale, but it is not utang.
            </p>

            <div>
              <label htmlFor="sale-customer" className="mb-1 block text-sm font-medium">
                Customer
              </label>
              <select
                id="sale-customer"
                className="field"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Walk-in customer (no profile)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>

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
                  <label htmlFor="sale-product" className="mb-1 block text-sm font-medium">
                    Product
                  </label>
                  <select
                    id="sale-product"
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
                  <label htmlFor="sale-qty" className="mb-1 block text-sm font-medium">
                    Quantity
                  </label>
                  <input
                    id="sale-qty"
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
                  <label htmlFor="sale-item" className="mb-1 block text-sm font-medium">
                    Item / description
                  </label>
                  <input
                    id="sale-item"
                    className="field"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Bigas 2 kilo"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="sale-amount" className="mb-1 block text-sm font-medium">
                    Amount (₱)
                  </label>
                  <input
                    id="sale-amount"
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

            <div>
              <label htmlFor="sale-note" className="mb-1 block text-sm font-medium">
                Note (optional)
              </label>
              <input id="sale-note" className="field" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save Sale"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
