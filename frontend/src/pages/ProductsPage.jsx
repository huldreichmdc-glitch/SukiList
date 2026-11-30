import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Search, Package, ImagePlus } from "lucide-react";
import api, { errorMessage, assetUrl } from "../services/api";
import Modal from "../components/Modal";
import { peso } from "../utils";

const EMPTY = { name: "", category: "", price: "", stock: "", low_stock_level: "5" };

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

function Thumb({ src, size = 44 }) {
  return src ? (
    <img
      src={src}
      alt=""
      style={{ width: size, height: size }}
      className="rounded-lg border border-[#e8e2d2] object-cover"
    />
  ) : (
    <div
      style={{ width: size, height: size }}
      className="flex items-center justify-center rounded-lg bg-[#f3efe4] text-gray-400"
    >
      <Package size={size * 0.5} />
    </div>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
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

  async function handlePickImage(e) {
    const file = e.target.files[0];
    e.target.value = ""; // allow choosing the same file again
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
      stock: String(p.stock),
      low_stock_level: String(p.low_stock_level),
    });
    setPreview(assetUrl(p.image_url));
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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Products</h1>
          <p className="mt-1 text-gray-600">Your inventory: prices and stock on the shelf.</p>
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
      </div>

      {message && (
        <p className="mt-4 rounded-lg bg-leaf-50 px-4 py-2 text-sm text-leaf-700" role="status">
          {message}
        </p>
      )}

      <div className="card mt-5 overflow-x-auto">
        {loading ? (
          <p className="p-5">Loading products...</p>
        ) : products.length === 0 ? (
          <p className="p-5 text-gray-600">No products found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[#f6f2e6] text-gray-600">
              <tr>
                <th className="p-3">Photo</th>
                <th className="p-3">Item</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const low = p.stock <= p.low_stock_level;
                return (
                  <tr key={p.id} className="border-t border-[#eee8d8]">
                    <td className="p-3">
                      <Thumb src={assetUrl(p.image_url)} />
                    </td>
                    <td className="p-3 font-medium">{p.name}</td>
                    <td className="p-3 text-gray-600">{p.category}</td>
                    <td className="p-3">{peso(p.price)}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          low ? "bg-red-50 text-red-700" : "bg-leaf-50 text-leaf-700"
                        }`}
                      >
                        {p.stock}
                        {low ? " · low" : ""}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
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

      {formOpen && (
        <Modal title={editingId ? "Edit Product" : "Add Product"} onClose={() => setFormOpen(false)}>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center gap-4">
              <Thumb src={preview} size={80} />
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
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-sm font-medium">Price (₱)</label>
                <input className="field" name="price" type="number" min="0" step="0.01" value={form.price} onChange={handleChange} required />
              </div>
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