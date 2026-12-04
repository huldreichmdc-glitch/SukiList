const express = require("express");
const db = require("../config/db");

const router = express.Router();

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const LIST_COLUMNS = `id, name, category, price, cost_price, stock, low_stock_level, created_at,
  DATE_FORMAT(expiry_date, '%Y-%m-%d') AS expiry_date,
  (image_data IS NOT NULL) AS has_image, image_version`;

function withImageUrl(row) {
  const { has_image, image_version, ...rest } = row;
  return {
    ...rest,
    image_url: has_image ? `/api/products/${row.id}/image?v=${image_version}` : null,
  };
}

function validate(body) {
  const { name, category, price, stock, low_stock_level } = body;
  if (typeof name !== "string" || !name.trim()) return "Product name is required.";
  if (!Number.isFinite(Number(price)) || Number(price) < 0) return "Price must be 0 or more.";
  if (
    body.cost_price !== undefined &&
    body.cost_price !== "" &&
    (!Number.isFinite(Number(body.cost_price)) || Number(body.cost_price) < 0)
  )
    return "Cost price must be 0 or more.";
  if (expiryOf(body).error) return expiryOf(body).error;
  if (!Number.isInteger(Number(stock)) || Number(stock) < 0) return "Stock must be a whole number, 0 or more.";
  if (
    low_stock_level !== undefined &&
    (!Number.isInteger(Number(low_stock_level)) || Number(low_stock_level) < 0)
  )
    return "Low-stock level must be a whole number, 0 or more.";
  return null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function expiryOf(body) {
  const value = body.expiry_date;
  if (value === undefined || value === null || value === "") return { value: null };
  if (typeof value !== "string" || !DATE_RE.test(value) || Number.isNaN(Date.parse(value)))
    return { error: "Expiry date is not valid." };
  return { value };
}

function costOf(body) {
  return body.cost_price === undefined || body.cost_price === "" ? 0 : Number(body.cost_price);
}

function parseImage(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!match) throw new Error("Picture must be a JPG, PNG or WEBP image.");

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error("Picture is too big (max 2 MB).");
  return { buffer, type: match[1] };
}

router.get("/", async (req, res) => {
  try {
    const { search, category, lowStock } = req.query;
    let sql = `SELECT ${LIST_COLUMNS} FROM products WHERE user_id = ?`;
    const params = [req.user.id];

    if (search) {
      sql += " AND name LIKE ?";
      params.push(`%${search}%`);
    }
    if (category) {
      sql += " AND category = ?";
      params.push(category);
    }
    if (lowStock === "1") {
      sql += " AND stock <= low_stock_level";
    }
    sql += " ORDER BY name ASC";

    const [rows] = await db.query(sql, params);
    res.json(rows.map(withImageUrl));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load products." });
  }
});

router.get("/:id/image", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).end();

    const [rows] = await db.query(
      "SELECT image_data, image_type FROM products WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );
    if (!rows.length || !rows[0].image_data) return res.status(404).end();

    res.set({
      "Content-Type": rows[0].image_type || "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
    });
    res.send(rows[0].image_data);
  } catch (error) {
    console.error(error);
    res.status(500).end();
  }
});

router.post("/", async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ message: problem });

    const { name, category, price, stock, low_stock_level, image } = req.body;

    let picture = null;
    if (image) {
      try {
        picture = parseImage(image);
      } catch (e) {
        return res.status(400).json({ message: e.message });
      }
    }

    const [result] = await db.query(
      `INSERT INTO products
         (user_id, name, category, price, cost_price, expiry_date, stock, low_stock_level, image_data, image_type, image_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        name.trim(),
        (category || "General").trim(),
        Number(price),
        costOf(req.body),
        expiryOf(req.body).value,
        Number(stock),
        low_stock_level === undefined || low_stock_level === "" ? 5 : Number(low_stock_level),
        picture ? picture.buffer : null,
        picture ? picture.type : null,
        picture ? 1 : 0,
      ]
    );
    res.status(201).json({ message: "Product added.", id: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to add product." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1)
      return res.status(400).json({ message: "Invalid product ID." });
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ message: problem });

    const { name, category, price, stock, low_stock_level, image, remove_image } = req.body;

    let imageSql = "";
    const imageParams = [];
    if (image) {
      let picture;
      try {
        picture = parseImage(image);
      } catch (e) {
        return res.status(400).json({ message: e.message });
      }
      imageSql = ", image_data = ?, image_type = ?, image_version = image_version + 1";
      imageParams.push(picture.buffer, picture.type);
    } else if (remove_image) {
      imageSql = ", image_data = NULL, image_type = NULL, image_version = image_version + 1";
    }

    const [result] = await db.query(
      `UPDATE products
       SET name = ?, category = ?, price = ?, cost_price = ?, expiry_date = ?, stock = ?, low_stock_level = ?${imageSql}
       WHERE id = ? AND user_id = ?`,
      [
        name.trim(),
        (category || "General").trim(),
        Number(price),
        costOf(req.body),
        expiryOf(req.body).value,
        Number(stock),
        low_stock_level === undefined || low_stock_level === "" ? 5 : Number(low_stock_level),
        ...imageParams,
        id,
        req.user.id,
      ]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Product not found." });
    res.json({ message: "Product updated." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update product." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1)
      return res.status(400).json({ message: "Invalid product ID." });

    const [result] = await db.query("DELETE FROM products WHERE id = ? AND user_id = ?", [
      id,
      req.user.id,
    ]);
    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Product not found." });
    res.json({ message: "Product deleted." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to delete product." });
  }
});

module.exports = router;
