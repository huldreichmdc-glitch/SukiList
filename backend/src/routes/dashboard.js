const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [[totals]] = await db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN type = 'utang'   THEN amount END), 0) AS total_sales,
        COALESCE(SUM(CASE WHEN type = 'payment' THEN amount END), 0) AS total_collected
      FROM transactions
    `);

    const [lowStock] = await db.query(
      `SELECT id, name, category, price, stock, low_stock_level
       FROM products WHERE stock <= low_stock_level ORDER BY stock ASC, name ASC`
    );

    const [topDebtors] = await db.query(`
      SELECT c.id, c.full_name,
        SUM(CASE WHEN t.type = 'utang' THEN t.amount ELSE -t.amount END) AS balance
      FROM customers c
      JOIN transactions t ON t.customer_id = c.id
      GROUP BY c.id
      HAVING balance > 0
      ORDER BY balance DESC
      LIMIT 5
    `);

    const [[counts]] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM customers) AS total_customers,
        (SELECT COUNT(*) FROM products)  AS total_products
    `);

    const [recent] = await db.query(`
      SELECT t.*, c.full_name
      FROM transactions t
      JOIN customers c ON c.id = t.customer_id
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 6
    `);

    res.json({
      total_sales: totals.total_sales,
      total_collected: totals.total_collected,
      total_collectibles: totals.total_sales - totals.total_collected,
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