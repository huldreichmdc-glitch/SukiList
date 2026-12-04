const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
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
  return {
    id: row.id,
    full_name: row.full_name,
    store_name: row.store_name,
    email: row.email,
    has_recovery: Boolean(row.recovery_hash),
  };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRecoveryCode() {
  const bytes = crypto.randomBytes(12);
  let raw = "";
  for (const b of bytes) raw += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return raw.match(/.{4}/g).join("-");
}

function normalizeCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCode(code) {
  return bcrypt.hash(normalizeCode(code), BCRYPT_ROUNDS);
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72;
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
    const recoveryCode = makeRecoveryCode();
    const recoveryHash = await hashCode(recoveryCode);

    try {
      const [result] = await db.query(
        "INSERT INTO users (full_name, store_name, email, password_hash, recovery_hash) VALUES (?, ?, ?, ?, ?)",
        [full_name.trim(), cleanStore, cleanEmail, passwordHash, recoveryHash]
      );
      const user = {
        id: result.insertId,
        full_name: full_name.trim(),
        store_name: cleanStore,
        email: cleanEmail,
        has_recovery: true,
      };
      return res.status(201).json({ token: signToken(user.id), user, recovery_code: recoveryCode });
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
      "SELECT id, full_name, store_name, email, recovery_hash FROM users WHERE id = ?",
      [req.user.id]
    );
    if (!rows.length) return res.status(401).json({ message: "Account not found." });
    res.json(publicUser(rows[0]));
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to load the account." });
  }
});

router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const current = typeof req.body.current_password === "string" ? req.body.current_password : "";
    const next = req.body.new_password;
    const key = `pw|${req.user.id}`;

    if (isBlocked(key))
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });
    if (!validPassword(next))
      return res.status(400).json({ message: "New password must be 8 to 72 characters." });

    const [rows] = await db.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length) return res.status(401).json({ message: "Account not found." });

    if (!(await bcrypt.compare(current, rows[0].password_hash))) {
      recordFailure(key);
      return res.status(400).json({ message: "Your current password is not correct." });
    }
    if (await bcrypt.compare(next, rows[0].password_hash))
      return res.status(400).json({ message: "Choose a password different from your current one." });

    failures.delete(key);
    await db.query("UPDATE users SET password_hash = ? WHERE id = ?", [
      await bcrypt.hash(next, BCRYPT_ROUNDS),
      req.user.id,
    ]);
    res.json({ message: "Password changed." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to change the password." });
  }
});

router.post("/recovery-code", requireAuth, async (req, res) => {
  try {
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const key = `rc|${req.user.id}`;

    if (isBlocked(key))
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });

    const [rows] = await db.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
    if (!rows.length) return res.status(401).json({ message: "Account not found." });

    if (!(await bcrypt.compare(password, rows[0].password_hash))) {
      recordFailure(key);
      return res.status(400).json({ message: "Your password is not correct." });
    }

    failures.delete(key);
    const code = makeRecoveryCode();
    await db.query("UPDATE users SET recovery_hash = ? WHERE id = ?", [await hashCode(code), req.user.id]);
    res.json({ recovery_code: code });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create a recovery code." });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const code = normalizeCode(req.body.recovery_code);
    const key = `reset|${req.ip}|${email}`;

    if (isBlocked(key))
      return res.status(429).json({ message: "Too many failed attempts. Try again in 15 minutes." });
    if (!validPassword(req.body.new_password))
      return res.status(400).json({ message: "New password must be 8 to 72 characters." });

    const [rows] = await db.query("SELECT id, recovery_hash FROM users WHERE email = ?", [email]);
    const user = rows[0];
    const matches = await bcrypt.compare(code, user && user.recovery_hash ? user.recovery_hash : DUMMY_HASH);

    if (!user || !user.recovery_hash || !matches) {
      recordFailure(key);
      return res.status(401).json({ message: "The email or recovery code is not correct." });
    }

    failures.delete(key);
    const newCode = makeRecoveryCode();
    await db.query("UPDATE users SET password_hash = ?, recovery_hash = ? WHERE id = ?", [
      await bcrypt.hash(req.body.new_password, BCRYPT_ROUNDS),
      await hashCode(newCode),
      user.id,
    ]);
    res.json({ message: "Password reset.", recovery_code: newCode });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to reset the password." });
  }
});

module.exports = router;
