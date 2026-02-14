/**
 * LuxeParts Authentication Middleware
 * Verifies JSON Web Tokens (JWT) to secure protected API routes.
 */
const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  // 1. Extract the Authorization header safely
  const authHeader = req.header("Authorization");

  // 2. Validate the presence and format of the Bearer token
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Access Denied",
      message: "A valid Bearer token is required for authentication.",
    });
  }

  try {
    // 3. Safely extract and verify the token payload
    const token = authHeader.split(" ")[1];
    const verified = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Attach the verified user payload (id, email) to the request object for the controllers
    req.user = verified;
    next();
  } catch (err) {
    console.error("JWT Verification Error:", err.message);

    // Distinguish between expired tokens and completely invalid ones
    const message =
      err.name === "TokenExpiredError"
        ? "Your session has expired. Please log in again."
        : "Invalid authentication token.";

    res.status(403).json({ error: "Forbidden", message });
  }
};
