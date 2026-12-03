const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1)
    return res.status(400).json({ message: "Invalid transaction ID." });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT t.* FROM transactions t
       JOIN customers c ON c.id = t.customer_id
       WHERE t.id = ? AND c.user_id = ? FOR UPDATE`,
      [id, req.user.id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Transaction not found." });
    }
    const tx = rows[0];

    if (tx.is_interest) {
      await conn.rollback();
      return res.status(400).json({ message: "Interest charges are added automatically and can't be removed." });
    }

    if ((tx.type === "utang" || tx.type === "sale") && tx.product_id && tx.quantity) {
      await conn.query("UPDATE products SET stock = stock + ? WHERE id = ? AND user_id = ?", [
        tx.quantity,
        tx.product_id,
        req.user.id,
      ]);
    }
    await conn.query("DELETE FROM transactions WHERE id = ?", [id]);

    await conn.commit();
    res.json({ message: "Entry removed." });
  } catch (error) {
    await conn.rollback();
    console.error(error);
    res.status(500).json({ message: "Failed to remove entry." });
  } finally {
    conn.release();
  }
});

module.exports = router;
