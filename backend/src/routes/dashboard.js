const express = require("express");
const db = require("../config/db");
const { summarizeDue, todayString, accrueInterest } = require("./customers");

const router = express.Router();

const round = (n) => Math.round(n * 100) / 100;

router.get("/", async (req, res) => {
  try {
    const userId = req.user.id;
    await accrueInterest(userId);

    const [[totals]] = await db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN t.type = 'utang'   THEN t.amount END), 0) AS total_utang,
         COALESCE(SUM(CASE WHEN t.type = 'utang' AND t.is_interest = 1 THEN t.amount END), 0) AS total_interest_charged,
         COALESCE(SUM(CASE WHEN t.type = 'sale'    THEN t.amount END), 0) AS total_cash_sales,
         COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount END), 0) AS total_collected
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ?`,
      [userId]
    );

    const [[profit]] = await db.query(
      `SELECT
         COALESCE(SUM(CASE WHEN t.unit_cost IS NOT NULL AND t.quantity IS NOT NULL
                           THEN t.amount - t.unit_cost * t.quantity END), 0) AS total_profit,
         COALESCE(SUM(CASE WHEN t.unit_cost IS NOT NULL AND t.quantity IS NOT NULL
                                AND t.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
                           THEN t.amount - t.unit_cost * t.quantity END), 0) AS month_profit,
         COALESCE(SUM(CASE WHEN t.unit_cost IS NOT NULL AND t.quantity IS NOT NULL
                           THEN t.amount END), 0) AS tracked_sales,
         COALESCE(SUM(t.amount), 0) AS all_sales
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ? AND t.type IN ('utang', 'sale') AND t.is_interest = 0`,
      [userId]
    );

    const [dueRows] = await db.query(
      `SELECT t.id, t.customer_id, c.full_name, t.type, t.amount, t.is_interest,
              DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date
       FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE c.user_id = ? AND c.is_walkin = 0 AND t.type IN ('utang', 'payment')`,
      [userId]
    );
    const byCustomer = new Map();
    for (const row of dueRows) {
      if (!byCustomer.has(row.customer_id))
        byCustomer.set(row.customer_id, { name: row.full_name, entries: [] });
      byCustomer.get(row.customer_id).entries.push(row);
    }
    const [rateRows] = await db.query("SELECT interest_rate FROM users WHERE id = ?", [userId]);
    const rate = rateRows.length ? Number(rateRows[0].interest_rate) : 0;
    const today = todayString();
    const overdue = [];
    for (const [id, info] of byCustomer) {
      const due = summarizeDue(info.entries, today, rate);
      if (due.is_overdue) {
        const charged = info.entries
          .filter((t) => t.type === "utang" && t.is_interest)
          .reduce((sum, t) => sum + Number(t.amount), 0);
        overdue.push({
          id,
          full_name: info.name,
          overdue_amount: due.overdue_amount,
          interest_amount: round(charged),
          next_due_date: due.next_due_date,
        });
      }
    }
    overdue.sort((a, b) => b.overdue_amount - a.overdue_amount);

    const [expiring] = await db.query(
      `SELECT id, name, category, stock, DATE_FORMAT(expiry_date, '%Y-%m-%d') AS expiry_date,
              DATEDIFF(expiry_date, CURDATE()) AS days_left
       FROM products
       WHERE user_id = ? AND expiry_date IS NOT NULL AND stock > 0
         AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
       ORDER BY expiry_date ASC, name ASC`,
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
      total_sales: round(totals.total_utang + totals.total_cash_sales - totals.total_interest_charged),
      total_utang: round(totals.total_utang - totals.total_interest_charged),
      total_interest_charged: totals.total_interest_charged,
      total_cash_sales: totals.total_cash_sales,
      total_collected: totals.total_collected,
      total_collectibles: round(totals.total_utang - totals.total_collected),
      total_profit: round(Number(profit.total_profit)),
      month_profit: round(Number(profit.month_profit)),
      profit_coverage: Number(profit.all_sales) > 0 ? round(Number(profit.tracked_sales) / Number(profit.all_sales)) : 0,
      overdue_count: overdue.length,
      overdue_total: round(overdue.reduce((sum, c) => sum + c.overdue_amount, 0)),
      overdue_interest: round(overdue.reduce((sum, c) => sum + c.interest_amount, 0)),
      overdue_customers: overdue.slice(0, 5),
      total_customers: counts.total_customers,
      total_products: counts.total_products,
      expiring_count: expiring.length,
      expiring: expiring.slice(0, 8),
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
