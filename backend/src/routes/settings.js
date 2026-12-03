const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT interest_rate FROM users WHERE id = ?", [req.user.id]);
    res.json({ interest_rate: rows.length ? Number(rows[0].interest_rate) : 0 });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load settings." });
  }
});

router.put("/", async (req, res) => {
  try {
    const rate = Number(req.body.interest_rate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100)
      return res.status(400).json({ message: "Interest rate must be between 0 and 100." });

    await db.query("UPDATE users SET interest_rate = ? WHERE id = ?", [
      Math.round(rate * 100) / 100,
      req.user.id,
    ]);
    res.json({ message: "Settings saved.", interest_rate: Math.round(rate * 100) / 100 });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to save settings." });
  }
});

module.exports = router;
