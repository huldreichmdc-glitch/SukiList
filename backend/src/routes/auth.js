const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const requireAuth = require("../middleware/auth");

const router = express.Router();

const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map();

function isBlocked(key) {
  const entry = failures.get(key);
  return Boolean(entry) && entry.resetAt > Date.now() && entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key) {
  const now = Date.now();
  if (failures.size > 5000) {
    for (const [k, v] of failures) {
      if (v.resetAt < now) failures.delete(k);
    }
  }
  const entry = failures.get(key);
  if (!entry || entry.resetAt < now) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function publicUser(row) {
  return { id: row.id, full_name: row.full_name, store_name: row.store_name, email: row.email };
}

router.post("/register", async (req, res) => {
  try {
    const { full_name, store_name, email, password } = req.body;

    if (typeof full_name !== "string" || !full_name.trim() || full_name.trim().length > 150)
      return res.status(400).json({ message: "Enter your name (up to 150 characters)." });
    if (store_name !== undefined && store_name !== null && store_name !== "") {
      if (typeof store_name !== "string" || store_name.trim().length > 150)
        return res.status(400).json({ message: "Store name must be 150 characters or less." });
    }
    if (typeof email !== "string" || !EMAIL_PATTERN.test(email.trim()) || email.trim().length > 190)
      return res.status(400).json({ message: "Enter a valid email address." });
    if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72)
      return res.status(400).json({ message: "Password must be 8 to 72 characters." });

    const cleanEmail = email.trim().toLowerCase();
    const cleanStore = typeof store_name === "string" && store_name.trim() ? store_name.trim() : null;
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    try {
      const [result] = await db.query(
        "INSERT INTO users (full_name, store_name, email, password_hash) VALUES (?, ?, ?, ?)",
        [full_name.trim(), cleanStore, cleanEmail, passwordHash]
      );
      const user = {
        id: result.insertId,
        full_name: full_name.trim(),
        store_name: cleanStore,
        email: cleanEmail,
      };
      return res.status(201).json({ token: signToken(user.id), user });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY")
        return res.status(409).json({ message: "An account with this email already exists." });
      throw error;
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create the account." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const key = `${req.ip}|${email}`;

    if (isBlocked(key))
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    const user = rows[0];
    const matches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

    if (!user || !matches) {
      recordFailure(key);
      return res.status(401).json({ message: "Incorrect email or password." });
    }

    failures.delete(key);
    res.json({ token: signToken(user.id), user: publicUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to sign in." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT id, full_name, store_name, email FROM users WHERE id = ?",
      [req.user.id]
    );
    if (!rows.length) return res.status(401).json({ message: "Account not found." });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load the account." });
  }
});

module.exports = router;
