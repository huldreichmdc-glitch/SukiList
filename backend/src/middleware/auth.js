const jwt = require("jsonwebtoken");

module.exports = function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Please sign in." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    req.user = { id: payload.id };
    next();
  } catch (error) {
    return res.status(401).json({ message: "Your session expired. Please sign in again." });
  }
};
