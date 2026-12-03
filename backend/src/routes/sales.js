const express = require("express");
const db = require("../config/db");

const router = express.Router();

async function getWalkinCustomerId(conn, userId) {
  await conn.query("SELECT id FROM users WHERE id = ? FOR UPDATE", [userId]);
  const [rows] = await conn.query(
    "SELECT id FROM customers WHERE user_id = ? AND is_walkin = 1 LIMIT 1",
    [userId]
  );
  if (rows.length) return rows[0].id;

  const [result] = await conn.query(
    "INSERT INTO customers (user_id, full_name, is_walkin) VALUES (?, 'Walk-in customer', 1)",
    [userId]
  );
  return result.insertId;
}

router.get("/", async (req, res) => {
  try {
    let sql = `SELECT t.id, t.item_name, t.quantity, t.amount, t.note, t.created_at,
                      c.id AS customer_id, c.full_name AS customer_name, c.is_walkin
               FROM transactions t
               JOIN customers c ON c.id = t.customer_id
               WHERE c.user_id = ? AND t.type = 'sale'`;
    if (req.query.walkin === "1") sql += " AND c.is_walkin = 1";
    sql += " ORDER BY t.created_at DESC, t.id DESC LIMIT 200";

    const [sales] = await db.query(sql, [req.user.id]);

    const [[totals]] = await db.query(
      `SELECT
         COALESCE(SUM(t.amount), 0) AS total,
         COALESCE(SUM(CASE WHEN DATE(t.created_at) = CURDATE() THEN t.amount END), 0) AS today_total
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ? AND t.type = 'sale'`,
      [req.user.id]
    );

    res.json({ sales, total: totals.total, today_total: totals.today_total });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load sales." });
  }
});

router.post("/", async (req, res) => {
  const { product_id, quantity, item_name, amount, customer_id, note } = req.body;
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    let customerId;
    if (customer_id) {
      customerId = Number(customer_id);
      if (!Number.isInteger(customerId) || customerId < 1) {
        await conn.rollback();
        return res.status(400).json({ message: "Invalid customer ID." });
      }
      const [customers] = await conn.query(
        "SELECT id FROM customers WHERE id = ? AND user_id = ? AND is_walkin = 0",
        [customerId, req.user.id]
      );
      if (!customers.length) {
        await conn.rollback();
        return res.status(404).json({ message: "Customer not found." });
      }
    } else {
      customerId = await getWalkinCustomerId(conn, req.user.id);
    }

    if (product_id) {
      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        await conn.rollback();
        return res.status(400).json({ message: "Quantity must be a whole number of 1 or more." });
      }

      const [products] = await conn.query(
        "SELECT id, name, price, cost_price, stock FROM products WHERE id = ? AND user_id = ? FOR UPDATE",
        [Number(product_id), req.user.id]
      );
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

      const total = Math.round(Number(product.price) * qty * 100) / 100;
      await conn.query("UPDATE products SET stock = stock - ? WHERE id = ?", [qty, product.id]);
      await conn.query(
        `INSERT INTO transactions (customer_id, type, product_id, item_name, quantity, amount, unit_cost, note)
         VALUES (?, 'sale', ?, ?, ?, ?, ?, ?)`,
        [
          customerId,
          product.id,
          product.name,
          qty,
          total,
          Number(product.cost_price) > 0 ? Number(product.cost_price) : null,
          note || null,
        ]
      );
    } else {
      const total = Number(amount);
      if (typeof item_name !== "string" || !item_name.trim() || !Number.isFinite(total) || total <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Enter an item name and an amount above 0." });
      }
      await conn.query(
        `INSERT INTO transactions (customer_id, type, item_name, amount, note)
         VALUES (?, 'sale', ?, ?, ?)`,
        [customerId, item_name.trim(), total, note || null]
      );
    }

    await conn.commit();
    res.status(201).json({ message: "Sale recorded." });
  } catch (error) {
    await conn.rollback();
    console.error(error);
    res.status(500).json({ message: "Failed to record sale." });
  } finally {
    conn.release();
  }
});

module.exports = router;
