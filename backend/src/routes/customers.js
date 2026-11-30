const express = require("express");
const db = require("../config/db");

const router = express.Router();

const CUSTOMER_SELECT = `
  SELECT c.*,
    COALESCE(SUM(CASE WHEN t.type = 'utang'   THEN t.amount END), 0) AS total_utang,
    COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount END), 0) AS total_paid,
    COALESCE(SUM(CASE WHEN t.type = 'utang' THEN t.amount ELSE -t.amount END), 0) AS balance
  FROM customers c
  LEFT JOIN transactions t ON t.customer_id = c.id
`;

function validate(body) {
  if (typeof body.full_name !== "string" || !body.full_name.trim())
    return "Customer name is required.";
  return null;
}

router.get("/", async (req, res) => {
  try {
    const { search, hasBalance } = req.query;
    let sql = CUSTOMER_SELECT + " WHERE 1 = 1";
    const params = [];

    if (search) {
      sql += " AND c.full_name LIKE ?";
      params.push(`%${search}%`);
    }
    sql += " GROUP BY c.id";
    if (hasBalance === "1") sql += " HAVING balance > 0";
    sql += " ORDER BY balance DESC, c.full_name ASC";

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load customers." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1)
      return res.status(400).json({ message: "Invalid customer ID." });

    const [customers] = await db.query(CUSTOMER_SELECT + " WHERE c.id = ? GROUP BY c.id", [id]);
    if (!customers.length) return res.status(404).json({ message: "Customer not found." });

    const [transactions] = await db.query(
      "SELECT * FROM transactions WHERE customer_id = ? ORDER BY created_at DESC, id DESC",
      [id]
    );
    res.json({ ...customers[0], transactions });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load customer." });
  }
});

router.post("/", async (req, res) => {
  try {
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ message: problem });

    const { full_name, phone, address, notes } = req.body;
    const [result] = await db.query(
      "INSERT INTO customers (full_name, phone, address, notes) VALUES (?, ?, ?, ?)",
      [full_name.trim(), phone || null, address || null, notes || null]
    );
    res.status(201).json({ message: "Customer added.", id: result.insertId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to add customer." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1)
      return res.status(400).json({ message: "Invalid customer ID." });
    const problem = validate(req.body);
    if (problem) return res.status(400).json({ message: problem });

    const { full_name, phone, address, notes } = req.body;
    const [result] = await db.query(
      "UPDATE customers SET full_name = ?, phone = ?, address = ?, notes = ? WHERE id = ?",
      [full_name.trim(), phone || null, address || null, notes || null, id]
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Customer not found." });
    res.json({ message: "Customer updated." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to update customer." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1)
      return res.status(400).json({ message: "Invalid customer ID." });

    const [result] = await db.query("DELETE FROM customers WHERE id = ?", [id]);
    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Customer not found." });
    res.json({ message: "Customer deleted." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to delete customer." });
  }
});

router.post("/:id/utang", async (req, res) => {
  const customerId = Number(req.params.id);
  if (!Number.isInteger(customerId) || customerId < 1)
    return res.status(400).json({ message: "Invalid customer ID." });

  const { product_id, quantity, item_name, amount, note } = req.body;
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [customers] = await conn.query("SELECT id FROM customers WHERE id = ?", [customerId]);
    if (!customers.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Customer not found." });
    }

    if (product_id) {
      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        await conn.rollback();
        return res.status(400).json({ message: "Quantity must be a whole number of 1 or more." });
      }

  
      const [products] = await conn.query("SELECT id, name, price, stock FROM products WHERE id = ? FOR UPDATE", [
        Number(product_id),
      ]);
      if (!products.length) {
        await conn.rollback();
        return res.status(404).json({ message: "Product not found." });
      }
      const product = products[0];
      if (product.stock < qty) {
        await conn.rollback();
        return res
          .status(400)
          .json({ message: `Not enough stock. Only ${product.stock} left of ${product.name}.` });
      }

      const total = Number(product.price) * qty;
      await conn.query("UPDATE products SET stock = stock - ? WHERE id = ?", [qty, product.id]);
      await conn.query(
        `INSERT INTO transactions (customer_id, type, product_id, item_name, quantity, amount, note)
         VALUES (?, 'utang', ?, ?, ?, ?, ?)`,
        [customerId, product.id, product.name, qty, total, note || null]
      );
    } else {
      const total = Number(amount);
      if (typeof item_name !== "string" || !item_name.trim() || !Number.isFinite(total) || total <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Enter an item name and an amount above 0." });
      }
      await conn.query(
        `INSERT INTO transactions (customer_id, type, item_name, amount, note)
         VALUES (?, 'utang', ?, ?, ?)`,
        [customerId, item_name.trim(), total, note || null]
      );
    }

    await conn.commit();
    res.status(201).json({ message: "Utang recorded." });
  } catch (error) {
    await conn.rollback();
    console.error(error);
    res.status(500).json({ message: "Failed to record utang." });
  } finally {
    conn.release();
  }
});

router.post("/:id/payments", async (req, res) => {
  const customerId = Number(req.params.id);
  if (!Number.isInteger(customerId) || customerId < 1)
    return res.status(400).json({ message: "Invalid customer ID." });

  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0)
    return res.status(400).json({ message: "Payment must be above 0." });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT COALESCE(SUM(CASE WHEN type = 'utang' THEN amount ELSE -amount END), 0) AS balance
       FROM transactions WHERE customer_id = ? FOR UPDATE`,
      [customerId]
    );
    const balance = Number(rows[0].balance);

    if (amount > balance + 0.001) {
      await conn.rollback();
      return res.status(400).json({
        message: `Payment is more than the balance (₱${balance.toFixed(2)}).`,
      });
    }

    await conn.query(
      "INSERT INTO transactions (customer_id, type, amount, note) VALUES (?, 'payment', ?, ?)",
      [customerId, amount, req.body.note || (Math.abs(amount - balance) < 0.001 ? "Fully paid" : "Partial payment")]
    );

    await conn.commit();
    res.status(201).json({ message: "Payment recorded." });
  } catch (error) {
    await conn.rollback();
    console.error(error);
    res.status(500).json({ message: "Failed to record payment." });
  } finally {
    conn.release();
  }
});

module.exports = router;