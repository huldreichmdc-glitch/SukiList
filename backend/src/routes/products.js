const express = require("express");
const db = require("../config/db");

const router = express.Router();

function validate(body) {
  const { name, category, price, stock, low_stock_level } = body;
  if (typeof name !== "string" || !name.trim()) return "Product name is required.";
  if (!Number.isFinite(Number(price)) || Number(price) < 0) return "Price must be 0 or more.";
  if (!Number.isInteger(Number(stock)) || Number(stock) < 0) return "Stock must be a whole number, 0 or more.";
  if (
    low_stock_level !== undefined &&
    (!Number.isInteger(Number(low_stock_level)) || Number(low_stock_level) < 0)
  )
    return "Low-stock level must be a whole number, 0 or more.";
  return null;
}

router.get("/", async (req, res) => {
  try {
    const { search, category, lowStock } = req.query;
    let sql = "SELECT * FROM products WHERE 1 = 1";
    const params = [];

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
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load products." });
  }
});

router.post("/", async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ message: problem });

    const { name, category, price, stock, low_stock_level } = req.body;
    const [result] = await db.query(
      `INSERT INTO products (name, category, price, stock, low_stock_level)
       VALUES (?, ?, ?, ?, ?)`,
      [
        name.trim(),
        (category || "General").trim(),
        Number(price),
        Number(stock),
        low_stock_level === undefined || low_stock_level === "" ? 5 : Number(low_stock_level),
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

    const { name, category, price, stock, low_stock_level } = req.body;
    const [result] = await db.query(
      `UPDATE products
       SET name = ?, category = ?, price = ?, stock = ?, low_stock_level = ?
       WHERE id = ?`,
      [
        name.trim(),
        (category || "General").trim(),
        Number(price),
        Number(stock),
        low_stock_level === undefined || low_stock_level === "" ? 5 : Number(low_stock_level),
        id,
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

    const [result] = await db.query("DELETE FROM products WHERE id = ?", [id]);
    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Product not found." });
    res.json({ message: "Product deleted." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to delete product." });
  }
});

module.exports = router;
