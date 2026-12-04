const express = require("express");
const db = require("../config/db");

const router = express.Router();

const round2 = (n) => Math.round(n * 100) / 100;

function settingsOf(row) {
  return {
    interest_rate: Number(row.interest_rate),
    credit_limit: Number(row.credit_limit),
    credit_limit_action: row.credit_limit_action,
  };
}

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT interest_rate, credit_limit, credit_limit_action FROM users WHERE id = ?",
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ message: "Account not found." });
    res.json(settingsOf(rows[0]));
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

    const limit = Number(req.body.credit_limit);
    if (!Number.isFinite(limit) || limit < 0 || limit > 99999999)
      return res.status(400).json({ message: "Credit limit must be 0 or more." });

    const action = req.body.credit_limit_action;
    if (action !== "warn" && action !== "block")
      return res.status(400).json({ message: "Choose whether to warn or block." });

    await db.query(
      "UPDATE users SET interest_rate = ?, credit_limit = ?, credit_limit_action = ? WHERE id = ?",
      [round2(rate), round2(limit), action, req.user.id]
    );
    res.json({
      message: "Settings saved.",
      interest_rate: round2(rate),
      credit_limit: round2(limit),
      credit_limit_action: action,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to save settings." });
  }
});

module.exports = router;
