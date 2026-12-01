const express = require("express");
const db = require("../config/db");

const router = express.Router();

const round = (n) => Math.round(n * 100) / 100;

router.get("/", async (req, res) => {
  try {
    const userId = req.user.id;

    const [[totals]] = await db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN t.type = 'utang'   THEN t.amount END), 0) AS total_utang,
         COALESCE(SUM(CASE WHEN t.type = 'sale'    THEN t.amount END), 0) AS total_cash_sales,
         COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount END), 0) AS total_collected
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ?`,
      [userId]
    );

    const [lowStock] = await db.query(
      `SELECT id, name, category, price, stock, low_stock_level
       FROM products
       WHERE user_id = ? AND stock <= low_stock_level
       ORDER BY stock ASC, name ASC`,
      [userId]
    );

    const [topDebtors] = await db.query(
      `SELECT c.id, c.full_name,
         SUM(CASE t.type WHEN 'utang' THEN t.amount WHEN 'payment' THEN -t.amount ELSE 0 END) AS balance
       FROM customers c
       JOIN transactions t ON t.customer_id = c.id
       WHERE c.user_id = ?
       GROUP BY c.id
       HAVING balance > 0
       ORDER BY balance DESC
       LIMIT 5`,
      [userId]
    );

    const [[counts]] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM customers WHERE user_id = ? AND is_walkin = 0) AS total_customers,
         (SELECT COUNT(*) FROM products WHERE user_id = ?) AS total_products`,
      [userId, userId]
    );

    const [recent] = await db.query(
      `SELECT t.*, c.full_name
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ?
       ORDER BY t.created_at DESC, t.id DESC
       LIMIT 6`,
      [userId]
    );

    res.json({
      total_sales: round(totals.total_utang + totals.total_cash_sales),
      total_utang: totals.total_utang,
      total_cash_sales: totals.total_cash_sales,
      total_collected: totals.total_collected,
      total_collectibles: round(totals.total_utang - totals.total_collected),
      total_customers: counts.total_customers,
      total_products: counts.total_products,
      low_stock_count: lowStock.length,
      low_stock: lowStock,
      top_debtors: topDebtors,
      recent_transactions: recent,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load dashboard." });
  }
});

module.exports = router;
