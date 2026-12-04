import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search, ImagePlus, ShoppingCart, Package, AlertTriangle } from "lucide-react";
import api, { errorMessage } from "../services/api";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import EmptyState from "../components/EmptyState";
import ProductImage from "../components/ProductImage";
import { peso, formatDay, expiryStatus, daysUntil, EXPIRY_WARNING_DAYS } from "../utils";

const EMPTY = { name: "", category: "", price: "", cost_price: "", expiry_date: "", stock: "", low_stock_level: "5" };

function resizeImage(file, max = 480) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the picture."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("That file is not a valid picture."));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [preview, setPreview] = useState(null);
  const [imageData, setImageData] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [sellProduct, setSellProduct] = useState(null);
  const [sellQty, setSellQty] = useState("1");
  const [sellCustomer, setSellCustomer] = useState("");
  const [sellNote, setSellNote] = useState("");
  const [sellSaving, setSellSaving] = useState(false);
  const [sellError, setSellError] = useState("");
  const [customers, setCustomers] = useState([]);

  async function handlePickImage(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose a picture file (JPG, PNG or WEBP).");
      return;
    }
    try {
      setFormError("");
      const data = await resizeImage(file);
      setImageData(data);
      setPreview(data);
      setRemoveImage(false);
    } catch (err) {
      setFormError(err.message);
    }
  }

  function handleRemoveImage() {
    setImageData(null);
    setPreview(null);
    setRemoveImage(true);
  }

  async function loadProducts() {
    try {
      setLoading(true);
      const res = await api.get("/products", {
        params: { search: search || undefined, lowStock: lowOnly ? 1 : undefined },
      });
      setProducts(res.data);
    } catch (err) {
      setMessage(errorMessage(err, "Unable to load products."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProducts();
  }, [search, lowOnly]);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY);
    setPreview(null);
    setImageData(null);
    setRemoveImage(false);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(p) {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      price: String(p.price),
      cost_price: Number(p.cost_price) > 0 ? String(p.cost_price) : "",
      expiry_date: p.expiry_date || "",
      stock: String(p.stock),
      low_stock_level: String(p.low_stock_level),
    });
    setPreview(p.image_url);
    setImageData(null);
    setRemoveImage(false);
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
      const body = {
        ...form,
        price: Number(form.price),
        cost_price: form.cost_price === "" ? 0 : Number(form.cost_price),
        expiry_date: form.expiry_date || null,
        stock: Number(form.stock),
        low_stock_level: Number(form.low_stock_level),
        image: imageData || undefined,
        remove_image: removeImage,
      };
      if (editingId) await api.put(`/products/${editingId}`, body);
      else await api.post("/products", body);

      setFormOpen(false);
      setMessage(editingId ? "Product updated." : "Product added.");
      await loadProducts();
    } catch (err) {
      setFormError(errorMessage(err, "Unable to save product."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p) {
    if (!window.confirm(`Delete "${p.name}"? Past utang records keep the item name.`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      setMessage("Product deleted.");
      await loadProducts();
    } catch (err) {
      setMessage(errorMessage(err, "Unable to delete product."));
    }
  }

  async function openSell(p) {
    setSellProduct(p);
    setSellQty("1");
    setSellCustomer("");
    setSellNote("");
    setSellError("");
    try {
      const res = await api.get("/customers");
      setCustomers(res.data);
    } catch (err) {
      setCustomers([]);
    }
  }

  async function handleSell(e) {
    e.preventDefault();
    const qty = Number(sellQty);
    const total = sellProduct.price * qty;
    try {
      setSellSaving(true);
      setSellError("");
      await api.post("/sales", {
        product_id: sellProduct.id,
        quantity: qty,
        customer_id: sellCustomer ? Number(sellCustomer) : undefined,
        note: sellNote,
      });
      setMessage(`Sold ${qty} × ${sellProduct.name} for ${peso(total)}.`);
      setSellProduct(null);
      await loadProducts();
    } catch (err) {
      setSellError(errorMessage(err, "Unable to save the sale."));
    } finally {
      setSellSaving(false);
    }
  }

  const isExpiring = (p) => p.expiry_date && p.stock > 0 && daysUntil(p.expiry_date) <= EXPIRY_WARNING_DAYS;
  const expiringCount = products.filter(isExpiring).length;
  const shown = expiringOnly ? products.filter(isExpiring) : products;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Products</h1>
          <p className="mt-1 text-gray-600">Your inventory. Click Sell when someone buys an item and pays right away.</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={18} /> Add Product
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search size={17} className="absolute left-3 top-3 text-gray-400" />
          <input
            className="field pl-9"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Show low-stock only
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={expiringOnly} onChange={(e) => setExpiringOnly(e.target.checked)} />
          Expiring soon
        </label>
      </div>

      <Notice message={message} onClose={() => setMessage("")} />

      {expiringCount > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-suki-400 bg-suki-50 px-4 py-2.5 text-sm"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-suki-600" />
          <span>
            <strong>{expiringCount}</strong> {expiringCount === 1 ? "product is" : "products are"} expired or will
            expire within {EXPIRY_WARNING_DAYS} days.
          </span>
        </div>
      )}

      <div className="card mt-5 overflow-x-auto">
        {loading ? (
          <p className="p-5">Loading products...</p>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            text={
              search || lowOnly || expiringOnly
                ? "Nothing matches. Try clearing the search or the low-stock filter."
                : "Add your first product to start tracking prices and stock."
            }
          >
            {!search && !lowOnly && !expiringOnly && (
              <button className="btn btn-primary" onClick={openAdd}>
                <Plus size={18} /> Add Product
              </button>
            )}
          </EmptyState>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f6f2e6] text-gray-600">
              <tr>
                <th className="p-3">Photo</th>
                <th className="p-3">Item</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Profit each</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Expires</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const low = p.stock <= p.low_stock_level;
                return (
                  <tr key={p.id} className="border-t border-[#eee8d8]">
                    <td className="p-3">
                      <ProductImage src={p.image_url} />
                    </td>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-gray-600">{p.category}</td>
                    <td className="p-3">{peso(p.price)}</td>
                    <td className="p-3">
                      {Number(p.cost_price) > 0 ? (
                        <span className={Number(p.price) - Number(p.cost_price) < 0 ? "text-red-700" : "text-leaf-700"}>
                          {peso(Number(p.price) - Number(p.cost_price))}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="p-3">
                      <span className={`badge ${low ? "badge-red" : "badge-green"}`}>
                        {p.stock}
                        {low ? " · low" : ""}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {p.expiry_date ? (
                        <>
                          <p className="text-gray-600">{formatDay(p.expiry_date)}</p>
                          {p.stock > 0 && expiryStatus(p.expiry_date).label !== "OK" && (
                            <span className={`badge ${expiryStatus(p.expiry_date).tone}`}>
                              {expiryStatus(p.expiry_date).label}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        <button
                          className="btn btn-accent px-3 py-1.5"
                          onClick={() => openSell(p)}
                          disabled={p.stock < 1}
                          title={p.stock < 1 ? "Out of stock" : undefined}
                        >
                          <ShoppingCart size={15} /> Sell
                        </button>
                        <button className="btn btn-ghost px-3 py-1.5" onClick={() => openEdit(p)}>
                          <Pencil size={15} /> Edit
                        </button>
                        <button className="btn btn-danger px-3 py-1.5" onClick={() => handleDelete(p)}>
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {sellProduct && (
        <Modal title="Record Sale" onClose={() => setSellProduct(null)}>
          <form onSubmit={handleSell} className="space-y-3">
            <div className="flex items-center gap-3 rounded-lg bg-[#f6f2e6] p-3">
              <ProductImage src={sellProduct.image_url} size={56} />
              <div className="text-sm">
                <p className="font-semibold">{sellProduct.name}</p>
                <p className="text-gray-600">
                  {peso(sellProduct.price)} each · {sellProduct.stock} in stock
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="sell-qty" className="mb-1 block text-sm font-medium">
                Quantity
              </label>
              <input
                id="sell-qty"
                className="field"
                type="number"
                min="1"
                max={sellProduct.stock}
                step="1"
                value={sellQty}
                onChange={(e) => setSellQty(e.target.value)}
                required
              />
            </div>

            <p className="rounded-lg bg-suki-50 px-3 py-2 text-sm font-semibold">
              Total: {peso(sellProduct.price * (Number(sellQty) || 0))}
            </p>

            <div>
              <label htmlFor="sell-customer" className="mb-1 block text-sm font-medium">
                Customer
              </label>
              <select
                id="sell-customer"
                className="field"
                value={sellCustomer}
                onChange={(e) => setSellCustomer(e.target.value)}
              >
                <option value="">Walk-in customer (no profile)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sell-note" className="mb-1 block text-sm font-medium">
                Note (optional)
              </label>
              <input
                id="sell-note"
                className="field"
                value={sellNote}
                onChange={(e) => setSellNote(e.target.value)}
              />
            </div>

            <p className="text-xs text-gray-500">
              Paid right now, so it is not utang. To put it on credit, open the customer's page and
              click Record Utang.
            </p>

            {sellError && <p className="text-sm text-red-600">{sellError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setSellProduct(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={sellSaving}>
                {sellSaving ? "Saving..." : "Save Sale"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {formOpen && (
        <Modal title={editingId ? "Edit Product" : "Add Product"} onClose={() => setFormOpen(false)}>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center gap-4">
              <ProductImage src={preview} size={80} />
              <div className="flex flex-col gap-2">
                <label className="btn btn-ghost cursor-pointer px-3 py-1.5">
                  <ImagePlus size={16} /> {preview ? "Change picture" : "Add picture"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handlePickImage}
                  />
                </label>
                {preview && (
                  <button type="button" className="text-left text-sm font-medium text-red-600" onClick={handleRemoveImage}>
                    Remove picture
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Item name</label>
              <input className="field" name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Category</label>
              <input
                className="field"
                name="category"
                value={form.category}
                onChange={handleChange}
                placeholder="e.g. Beverages, Noodles, Toiletries"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Selling price (₱)</label>
                <input className="field" name="price" type="number" min="0" step="0.01" value={form.price} onChange={handleChange} required />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Cost / puhunan (₱)</label>
                <input className="field" name="cost_price" type="number" min="0" step="0.01" value={form.cost_price} onChange={handleChange} placeholder="What you paid" />
              </div>
            </div>
            {Number(form.cost_price) > 0 && form.price !== "" && (
              <p className="rounded-lg bg-leaf-50 px-3 py-2 text-sm text-leaf-700">
                Profit per item: <strong>{peso(Number(form.price) - Number(form.cost_price))}</strong>
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Stock</label>
                <input className="field" name="stock" type="number" min="0" step="1" value={form.stock} onChange={handleChange} required />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">Low at</label>
                <input className="field" name="low_stock_level" type="number" min="0" step="1" value={form.low_stock_level} onChange={handleChange} />
              </div>
            </div>
            <p className="text-xs text-gray-500">"Low at" is the stock level where the item is flagged as low.</p>
            <div>
              <label className="mb-1 block text-sm font-medium">
                Expiry date <span className="font-normal text-gray-500">(optional)</span>
              </label>
              <input className="field" name="expiry_date" type="date" value={form.expiry_date} onChange={handleChange} />
            </div>
            {formError && <p className="text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Product" : "Save Product"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
