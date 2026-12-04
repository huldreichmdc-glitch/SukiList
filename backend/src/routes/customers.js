const express = require("express");
const db = require("../config/db");

const router = express.Router();

const CUSTOMER_SELECT = `
  SELECT c.*,
    COALESCE(SUM(CASE WHEN t.type = 'utang'   THEN t.amount END), 0) AS total_utang,
    COALESCE(SUM(CASE WHEN t.type = 'utang' AND t.is_interest = 1 THEN t.amount END), 0) AS total_interest,
    COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount END), 0) AS total_paid,
    COALESCE(SUM(CASE t.type WHEN 'utang' THEN t.amount WHEN 'payment' THEN -t.amount ELSE 0 END), 0) AS balance
  FROM customers c
  LEFT JOIN transactions t ON t.customer_id = c.id
`;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseDueDate(value) {
  if (value === undefined || value === null || value === "") return { value: null };
  if (typeof value !== "string" || !DATE_RE.test(value) || Number.isNaN(Date.parse(value)))
    return { error: "Due date is not valid." };
  return { value };
}

function todayString() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysBetween(fromDate, toDate) {
  const [fy, fm, fd] = fromDate.split("-").map(Number);
  const [ty, tm, td] = toDate.split("-").map(Number);
  return Math.floor((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

function summarizeDue(entries, today, rate = 0) {
  const sorted = [...entries].sort((a, b) => a.id - b.id);
  let paid = sorted.filter((t) => t.type === "payment").reduce((sum, t) => sum + Number(t.amount), 0);
  const charged = sorted
    .filter((t) => t.type === "utang" && t.is_interest)
    .reduce((sum, t) => sum + Number(t.amount), 0);
  let overdueAmount = 0;
  let interest = 0;
  let nextDue = null;
  for (const t of sorted) {
    if (t.type !== "utang") continue;
    const amount = Number(t.amount);
    const covered = Math.min(paid, amount);
    paid -= covered;
    const remaining = Math.round((amount - covered) * 100) / 100;
    if (remaining <= 0.001 || !t.due_date) continue;
    if (t.due_date < today) {
      overdueAmount += remaining;
      const months = Math.ceil(daysBetween(t.due_date, today) / 30);
      interest += remaining * (Number(rate) / 100) * months;
    }
    if (!nextDue || t.due_date < nextDue) nextDue = t.due_date;
  }
  return {
    overdue_amount: Math.round(overdueAmount * 100) / 100,
    interest_amount: Math.max(0, Math.round((interest - charged) * 100) / 100),
    next_due_date: nextDue,
    is_overdue: overdueAmount > 0,
  };
}

async function loadDueMap(userId, ids) {
  if (!ids.length) return new Map();
  const [rateRows] = await db.query("SELECT interest_rate FROM users WHERE id = ?", [userId]);
  const rate = rateRows.length ? Number(rateRows[0].interest_rate) : 0;
  const [rows] = await db.query(
    `SELECT t.id, t.customer_id, t.type, t.amount, t.is_interest, DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date
     FROM transactions t
     JOIN customers c ON c.id = t.customer_id
     WHERE c.user_id = ? AND t.customer_id IN (?) AND t.type IN ('utang', 'payment')`,
    [userId, ids]
  );
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.customer_id)) grouped.set(row.customer_id, []);
    grouped.get(row.customer_id).push(row);
  }
  const today = todayString();
  const result = new Map();
  for (const id of ids) result.set(id, summarizeDue(grouped.get(id) || [], today, rate));
  return result;
}

function withTotalDue(c) {
  return { ...c, interest_amount: Number(c.total_interest || 0), total_due: Number(c.balance) };
}

async function accrueInterest(userId, onlyCustomerId = null) {
  const [rateRows] = await db.query("SELECT interest_rate FROM users WHERE id = ?", [userId]);
  const rate = rateRows.length ? Number(rateRows[0].interest_rate) : 0;
  if (!(rate > 0)) return;

  let sql = `SELECT t.id, t.customer_id, t.type, t.amount, t.is_interest, DATE_FORMAT(t.due_date, '%Y-%m-%d') AS due_date
             FROM transactions t
             JOIN customers c ON c.id = t.customer_id
             WHERE c.user_id = ? AND c.is_walkin = 0 AND t.type IN ('utang', 'payment')`;
  const params = [userId];
  if (onlyCustomerId) {
    sql += " AND t.customer_id = ?";
    params.push(onlyCustomerId);
  }
  const [rows] = await db.query(sql, params);

  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.customer_id)) grouped.set(row.customer_id, []);
    grouped.get(row.customer_id).push(row);
  }

  const today = todayString();
  for (const [customerId, entries] of grouped) {
    if (summarizeDue(entries, today, rate).interest_amount < 0.01) continue;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [locked] = await conn.query(
        "SELECT id FROM customers WHERE id = ? AND user_id = ? AND is_walkin = 0 FOR UPDATE",
        [customerId, userId]
      );
      if (!locked.length) {
        await conn.rollback();
        continue;
      }
      const [fresh] = await conn.query(
        `SELECT id, type, amount, is_interest, DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date
         FROM transactions WHERE customer_id = ? AND type IN ('utang', 'payment')`,
        [customerId]
      );
      const pending = summarizeDue(fresh, today, rate).interest_amount;
      if (pending >= 0.01) {
        await conn.query(
          `INSERT INTO transactions (customer_id, type, item_name, amount, is_interest, note)
           VALUES (?, 'utang', 'Interest charge', ?, 1, ?)`,
          [customerId, pending, `${rate}% per month on overdue utang`]
        );
      }
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      console.error(error);
    } finally {
      conn.release();
    }
  }
}

async function creditLimitProblem(conn, userId, customerId, addAmount) {
  const [users] = await conn.query("SELECT credit_limit, credit_limit_action FROM users WHERE id = ?", [userId]);
  if (!users.length) return null;
  const limit = Number(users[0].credit_limit);
  if (!(limit > 0)) return null;

  const [sums] = await conn.query(
    `SELECT COALESCE(SUM(CASE type WHEN 'utang' THEN amount WHEN 'payment' THEN -amount ELSE 0 END), 0) AS balance
     FROM transactions WHERE customer_id = ?`,
    [customerId]
  );
  const balance = Number(sums[0].balance);
  const newTotal = Math.round((balance + addAmount) * 100) / 100;
  if (newTotal <= limit + 0.001) return null;
  return { limit, balance, new_total: newTotal, action: users[0].credit_limit_action };
}

function creditLimitResponse(problem) {
  const money = (n) => "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const canOverride = problem.action === "warn";
  return {
    code: "CREDIT_LIMIT",
    can_override: canOverride,
    limit: problem.limit,
    balance: problem.balance,
    new_total: problem.new_total,
    message: canOverride
      ? `This would bring the balance to ${money(problem.new_total)}, over the ${money(problem.limit)} credit limit.`
      : `This would bring the balance to ${money(problem.new_total)}, over the ${money(problem.limit)} credit limit. Collect a payment first or raise the limit in Settings.`,
  };
}

function validate(body) {
  if (typeof body.full_name !== "string" || !body.full_name.trim())
    return "Customer name is required.";
  return null;
}

router.get("/", async (req, res) => {
  try {
    const { search, hasBalance } = req.query;
    await accrueInterest(req.user.id);
    let sql = CUSTOMER_SELECT + " WHERE c.user_id = ? AND c.is_walkin = 0";
    const params = [req.user.id];

    if (search) {
      sql += " AND c.full_name LIKE ?";
      params.push(`%${search}%`);
    }
    sql += " GROUP BY c.id";
    if (hasBalance === "1") sql += " HAVING balance > 0";
    sql += " ORDER BY balance DESC, c.full_name ASC";

    const [rows] = await db.query(sql, params);
    const dueMap = await loadDueMap(req.user.id, rows.map((r) => r.id));
    const withDue = rows.map((r) => withTotalDue({ ...r, ...dueMap.get(r.id) }));
    if (req.query.overdue === "1") return res.json(withDue.filter((r) => r.is_overdue));
    res.json(withDue);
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

    await accrueInterest(req.user.id, id);
    const [customers] = await db.query(
      CUSTOMER_SELECT + " WHERE c.id = ? AND c.user_id = ? AND c.is_walkin = 0 GROUP BY c.id",
      [id, req.user.id]
    );
    if (!customers.length) return res.status(404).json({ message: "Customer not found." });

    const [transactions] = await db.query(
      `SELECT id, customer_id, type, product_id, item_name, quantity, amount, note, created_at, is_interest,
              DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date
       FROM transactions WHERE customer_id = ? ORDER BY created_at DESC, id DESC`,
      [id]
    );
    const dueMap = await loadDueMap(req.user.id, [id]);
    res.json({ ...withTotalDue({ ...customers[0], ...dueMap.get(id) }), transactions });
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
      "INSERT INTO customers (user_id, full_name, phone, address, notes) VALUES (?, ?, ?, ?, ?)",
      [req.user.id, full_name.trim(), phone || null, address || null, notes || null]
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
      "UPDATE customers SET full_name = ?, phone = ?, address = ?, notes = ? WHERE id = ? AND user_id = ? AND is_walkin = 0",
      [full_name.trim(), phone || null, address || null, notes || null, id, req.user.id]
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

    const [result] = await db.query("DELETE FROM customers WHERE id = ? AND user_id = ? AND is_walkin = 0", [
      id,
      req.user.id,
    ]);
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
  const entryType = req.body.type === "sale" ? "sale" : "utang";
  const due = entryType === "utang" ? parseDueDate(req.body.due_date) : { value: null };
  if (due.error) return res.status(400).json({ message: due.error });
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [customers] = await conn.query(
      "SELECT id FROM customers WHERE id = ? AND user_id = ? AND is_walkin = 0 FOR UPDATE",
      [customerId, req.user.id]
    );
    if (!customers.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Customer not found." });
    }

    async function blockedByLimit(addAmount) {
      if (entryType !== "utang") return false;
      const problem = await creditLimitProblem(conn, req.user.id, customerId, addAmount);
      if (!problem) return false;
      if (problem.action === "warn" && req.body.override === true) return false;
      await conn.rollback();
      res.status(409).json(creditLimitResponse(problem));
      return true;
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

      const total = Number(product.price) * qty;
      if (await blockedByLimit(total)) return;
      await conn.query("UPDATE products SET stock = stock - ? WHERE id = ?", [qty, product.id]);
      await conn.query(
        `INSERT INTO transactions (customer_id, type, product_id, item_name, quantity, amount, unit_cost, due_date, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          customerId,
          entryType,
          product.id,
          product.name,
          qty,
          total,
          Number(product.cost_price) > 0 ? Number(product.cost_price) : null,
          due.value,
          note || null,
        ]
      );
    } else {
      const total = Number(amount);
      if (typeof item_name !== "string" || !item_name.trim() || !Number.isFinite(total) || total <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: "Enter an item name and an amount above 0." });
      }
      if (await blockedByLimit(total)) return;
      await conn.query(
        `INSERT INTO transactions (customer_id, type, item_name, amount, due_date, note)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [customerId, entryType, item_name.trim(), total, due.value, note || null]
      );
    }

    await conn.commit();
    res.status(201).json({ message: entryType === "sale" ? "Purchase recorded." : "Utang recorded." });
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

  try {
    await accrueInterest(req.user.id, customerId);
  } catch (error) {
    console.error(error);
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [customers] = await conn.query(
      "SELECT id FROM customers WHERE id = ? AND user_id = ? AND is_walkin = 0 FOR UPDATE",
      [customerId, req.user.id]
    );
    if (!customers.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Customer not found." });
    }

    const [rows] = await conn.query(
      `SELECT COALESCE(SUM(CASE type WHEN 'utang' THEN amount WHEN 'payment' THEN -amount ELSE 0 END), 0) AS balance
       FROM transactions WHERE customer_id = ?`,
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
module.exports.todayString = todayString;
module.exports.summarizeDue = summarizeDue;
module.exports.accrueInterest = accrueInterest;
