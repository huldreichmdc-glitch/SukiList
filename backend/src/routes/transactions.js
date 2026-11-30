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

    const [rows] = await conn.query("SELECT * FROM transactions WHERE id = ? FOR UPDATE", [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Transaction not found." });
    }
    const tx = rows[0];

    if (tx.type === "utang" && tx.product_id && tx.quantity) {
      await conn.query("UPDATE products SET stock = stock + ? WHERE id = ?", [
        tx.quantity,
        tx.product_id,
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
