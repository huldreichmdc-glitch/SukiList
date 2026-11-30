require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "4mb" })); // pictures arrive as base64 text and are saved in MySQL

app.get("/api/health", (req, res) => {
  res.json({ message: "SukiList API is running" });
});

app.use("/api/products", require("./routes/products"));
app.use("/api/customers", require("./routes/customers"));
app.use("/api/transactions", require("./routes/transactions"));
app.use("/api/dashboard", require("./routes/dashboard"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`SukiList API running on http://localhost:${PORT}`);
});