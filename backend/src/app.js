require("dotenv").config();
const express = require("express");
const cors = require("cors");
const requireAuth = require("./middleware/auth");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error("JWT_SECRET is missing or too short. Add a long random text to backend/.env (see the README).");
  process.exit(1);
}

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "4mb" }));

app.get("/api/health", (req, res) => {
  res.json({ message: "SukiList API is running" });
});

app.use("/api/auth", require("./routes/auth"));

app.use("/api/products", requireAuth, require("./routes/products"));
app.use("/api/customers", requireAuth, require("./routes/customers"));
app.use("/api/transactions", requireAuth, require("./routes/transactions"));
app.use("/api/sales", requireAuth, require("./routes/sales"));
app.use("/api/dashboard", requireAuth, require("./routes/dashboard"));
app.use("/api/settings", requireAuth, require("./routes/settings"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`SukiList API running on http://localhost:${PORT}`);
});
